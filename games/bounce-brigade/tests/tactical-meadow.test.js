'use strict';
const assert=require('node:assert/strict'),B=require('../src/engine.js'),S=require('../src/save.js'),bot=require('../tools/bot.js');
const key=n=>B.tacticalJourneyKey(n,B.BASE_POOL);
for(let n=1;n<=10;n++) {
  const s=B.newGame(key(n));assert.equal(s.tactical,1);assert.equal(s.balanced,1);assert.equal(s.stageNo,n);
  assert.deepEqual(B.clone(s),B.clone(B.newGame(key(n))));
  B.shoot(s,50);assert.deepEqual(B.clone(s),B.clone(B.replay(s.key,s.log.join(''))));
  const d=S.defaults();d.run={key:s.key,log:s.log.join(''),journey:true};d.journey={key:s.key,n};
  const back=S.migrate(JSON.parse(JSON.stringify(d)));assert.equal(back.run.key,s.key);
  assert.deepEqual(B.clone(s),B.clone(B.replay(back.run.key,back.run.log)));
  const fake=B.clone(s);fake.over=true;fake.cause='clear';assert.ok(B.nextChainKey(fake).startsWith(n===10?'T11.':'B'+(n+1)+'.'));
}
assert.equal(B.parseKey('B11'+key(1).slice(2)),null);assert.equal(B.parseKey('B0'+key(1).slice(2)),null);
for(const n of [11,20,80])assert.equal(key(n),B.journeyKey(n,B.BASE_POOL));
for(const n of [2,3,4,5,6,7,8,9]) {
  const s=B.newGame(key(n));for(const t of ['bomb','beetle','golem']) assert.ok(s.ents.some(e=>e.t===t),n+' contains '+t);
  const old=B.newGame(B.balancedJourneyKey(n,B.BASE_POOL));
  assert.equal(s.rs,old.rs,'no extra random draws');assert.equal(s.ents.length,old.ents.length);
  const hp=x=>x.ents.reduce((z,e)=>z+e.hp+e.shield,0);assert.ok(hp(s)<=hp(old)+9,'no sudden durability increase');
}
// This mechanic is a choice, not forced: normal shots can still hurt the boss.
const boss=B.newGame(key(10));B.shoot(boss,90);const leader=boss.ents.find(e=>e.id===boss.boss),relays=boss.ents.filter(e=>e.relay);
assert.ok(leader);assert.equal(relays.length,3);assert.ok(relays.every(e=>e.w===2&&e.h===2));
const ball={type:'n',w:1,hits:0};const oldHp=leader.hp;
boss.volley={mult:1,hits:0,dmg:0,kills:0,balls:[],firstDone:false};boss.power=1;
B.hitBy(boss,ball,leader);assert.equal(leader.hp,oldHp-1,'boss never immune');
const before=leader.hp;boss.power=relays[0].hp;B.hitBy(boss,ball,relays[0]);
assert.equal(leader.hp,before-Math.max(1,Math.round(leader.max*.08)));assert.equal(boss.events.filter(e=>e.k==='relay').length,1);
B.hitBy(boss,ball,relays[0]);assert.equal(leader.hp,before-Math.max(1,Math.round(leader.max*.08)),'fuse never pays twice');
for(const profile of ['novice','casual','careful'])for(const seed of [1,7,19]){
 const s=bot.play(key(1),profile,seed);assert.equal(s.cause,'clear');assert.ok(s.shots<=12);assert.ok(B.verify(B.shareCode(s)).ok);
}
const angles=[25,65,115,155].map(aim=>{const s=B.newGame(key(2));B.shoot(s,aim);return [s.score,s.kills,s.hearts,s.lx];});
assert.ok(new Set(angles.map(JSON.stringify)).size>1,'bank angle changes actual outcomes');
console.log('PASS tactical meadow: continuity, fuse choice, no repeat damage, versioned saves/replays, entry difficulty, angle outcomes');
