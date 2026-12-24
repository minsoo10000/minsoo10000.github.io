// The witness observes the actual mover at its first collision, without replacing it.
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const B = require('../src/engine.js');
let source = fs.readFileSync(require.resolve('../src/engine.js'), 'utf8');
function inject(needle, replacement) { assert.equal(source.split(needle).length, 2); source = source.replace(needle, replacement); }
inject('if (rawX < R) {', "if ((rawX < R || rawX > W - R) && !st._contact) st._contact = {kind:'wall', id:null, x:nx, y:b.y, axis:'x'}; if (rawX < R) {");
inject('e = solidHit(st, nx, b.y, orbs);', "e = solidHit(st, nx, b.y, orbs); if (e && !st._contact) st._contact = {kind:'brick', id:e.id, x:nx, y:b.y, axis:'x'};");
inject('if (rawY < R) {', "if (rawY < R && !st._contact) st._contact = {kind:'wall', id:null, x:b.x, y:ny, axis:'y'}; if (rawY < R) {");
inject('e = solidHit(st, b.x, ny, orbs);', "e = solidHit(st, b.x, ny, orbs); if (e && !st._contact) st._contact = {kind:'brick', id:e.id, x:b.x, y:ny, axis:'y'};");
const ctx = {module:{exports:{}}, console}; vm.runInNewContext(source, ctx); const W = ctx.module.exports;
let cases=0;
for (const key of [B.freeKeyF(12345,B.BASE_POOL,'meadow',{}), B.dailyKey('20261218'), B.journeyKeyR(7,B.BASE_POOL)].filter(k=>typeof k==='string')) {
  const original = B.newGame(key); if (!original) continue;
  for (const type of ['n','heavy']) for (let angle=0;angle<B.AIMS;angle+=3) {
    const st = B.clone(original); st.balls=1;st.specials=type==='n'?[]:[type];st.phase='aim';
    const before=JSON.stringify(st), preview=B.aimPreview(st,angle,1);
    assert.equal(JSON.stringify(st),before,'preview must not mutate score, RNG, log, inventory or state');
    const actual=W.clone(st);assert.equal(W.input(actual,W.aimCode(angle)),true);
    for(let i=0;i<1500&&!actual._contact&&actual.phase==='fly';i++)W.stepVolley(actual);
    assert(actual._contact,'actual collision exists'); assert(preview.first,'preview collision exists');
    for(const k of ['kind','id','axis']) assert.equal(preview.first[k],actual._contact[k],k+' angle '+angle+' type '+type);
    for(const k of ['x','y']) assert(Math.abs(preview.first[k]-actual._contact[k])<1e-10,k+' actual first contact');
    assert.equal(preview.points.length,2,'default exposes no later contacts');cases++;
  }
}
const st=B.newGame(B.freeKeyF(75,B.BASE_POOL,'meadow',{}));
assert.equal(B.aimPreview(st,-1,1),null);assert.equal(B.aimPreview(st,999,1),null);
const p=B.aimPreview(st,0,3);assert(p.points.length<=4,'existing upgraded guide remains bounded');
// Sweep removes the brick that would have been directly above the launcher.
const sweep=B.newGame(B.freeKeyF(777,B.BASE_POOL,'meadow',{}));
sweep.det=1;sweep.sweep=1;sweep.balls=1;sweep.specials=[];sweep.ents=[{id:777,t:'slime',col:3,row:5,w:1,h:1,hp:3,max:3}];sweep.lx=140;B.rebuild(sweep);
const noSweep=B.clone(sweep);noSweep.sweep=0;
assert.equal(B.aimPreview(noSweep,90,1).first.id,777);
const sweepBefore=JSON.stringify(sweep), afterSweep=B.aimPreview(sweep,90,1);
assert.equal(JSON.stringify(sweep),sweepBefore,'pending sweep projection is wholly read-only');
assert.equal(afterSweep.first.kind,'wall');
const realSweep=W.clone(sweep);assert.equal(W.input(realSweep,W.aimCode(90)),true);
for(let i=0;i<1500&&!realSweep._contact&&realSweep.phase==='fly';i++)W.stepVolley(realSweep);
assert(realSweep.ents.find(e=>e.id===777).dead,'the same real prelaunch sweep clears the brick');
for(const k of ['kind','id','axis','x','y'])assert.equal(realSweep._contact[k],afterSweep.first[k]);
// A surviving boss may first lose shield, then HP, before collision.
const br=B.clone(sweep);br.ents=[{id:778,t:'boss',col:3,row:5,w:1,h:1,hp:200,max:200,shield:10}];B.rebuild(br);
const beforeBoss=JSON.stringify(br), bossPreview=B.aimPreview(br,90,1);
assert.equal(JSON.stringify(br),beforeBoss,'forecast must not damage the live boss');
assert.equal(bossPreview.first.id,778);assert.equal(bossPreview.first.hp,180);assert.equal(bossPreview.first.shield,0);
const liveBoss=W.clone(br);assert.equal(W.input(liveBoss,W.aimCode(90)),true);
assert.equal(liveBoss.ents[0].hp,bossPreview.first.hp);assert.equal(liveBoss.ents[0].shield,bossPreview.first.shield);
for(let i=0;i<1500&&!liveBoss._contact&&liveBoss.phase==='fly';i++)W.stepVolley(liveBoss);
for(const k of ['kind','id','axis','x','y'])assert.equal(liveBoss._contact[k],bossPreview.first[k]);
console.log('PASS read-only exact first-contact cases',cases);
// The brick at the end of a bank shot: named as soon as the line reaches it, and only then. The first contact stays what it was.
{
  const st=B.newGame(B.allBricksKey(B.partyJourneyKey(1,B.BASE_POOL,{}))),live=st.ents.filter(e=>!e.dead&&B.FOES[e.t].kind!=='o');live.slice(3).forEach(e=>{e.dead=true;});st.ents=st.ents.filter(e=>!e.dead);B.rebuild(st);
  let direct=0,banked=0;for(let k=5;k<=175;k++){const one=B.aimPreview(st,k,1),four=B.aimPreview(st,k,4);assert.deepEqual(four.first,one.first);
    if(one.struck!=null){assert.equal(one.struck,one.first.id);assert.equal(four.struck,one.struck);direct++;}else if(four.struck!=null){assert(st.ents.some(e=>e.id===four.struck));assert.equal(four.first.kind,'wall');banked++;}}
  assert(direct>0&&banked>direct,'four bounces show far more ways in: '+direct+' / '+banked);console.log('PASS the last bricks can be lined up off the walls',direct,banked);
}
