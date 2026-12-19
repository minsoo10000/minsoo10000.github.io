'use strict';
const assert=require('node:assert/strict');
const IA=require('../src/engine.js'),S=require('../src/save.js'),D=require('../src/data.js');
function fixture(role='tank'){
 const d=S.migrate(null);d.created=123456;d.started=true;d.skillSynthN=0;
 const ids=D.HEROES.filter(h=>h.role===role).map(h=>h.id);
 for(const id of ids){d.heroes[id]={lv:15,st:5,g:{w:null,a:null,c:null}};if(!d.order.includes(id))d.order.push(id);d.copies[id]=4;}
 d.party=ids.slice(0,3);d.gold=450;d.best=40;d.runBest=40;return {d,ids};
}
const copy=x=>JSON.parse(JSON.stringify(x));
let count=0;
function test(n,fn){fn();count++;console.log('PASS',n);}
test('two different donors, same role/stars, target third, no mixed or missing copies',()=>{
 const {d,ids}=fixture(),t=ids[0],m=ids.slice(1,3);
 assert(IA.canSkillSynth(d,t,m));
 for(const bad of [[],[m[0]],[m[0],m[0]],[t,m[0]],[m[0],'doto'],m.concat(ids[3])])assert.equal(IA.canSkillSynth(d,t,bad),false);
 const e=copy(d);e.heroes[m[1]].st=6;assert.equal(IA.canSkillSynth(e,t,m),false);
 e.heroes[m[1]].st=5;e.copies[m[0]]=0;assert.equal(IA.canSkillSynth(e,t,m),false);
 d.heroes[t].st=1e9;assert.equal(IA.canSkillSynth(d,t,m),false);
});
test('preview is four real same-role skills, pure API and deterministic order/cancel/reload',()=>{
 for(const role of D.ROLE_IDS){
  const {d,ids}=fixture(role),t=ids[0],m=ids.slice(1,3),before=copy(d);
  const c=IA.skillChoices(d,t,m);assert.equal(c.choices.length,4);assert.deepEqual(d,before);
  assert.deepEqual(c,IA.skillChoices(d,t,m.slice().reverse()));
  for(const x of c.choices)assert.equal(IA.HERO[x.source].role,role);
  assert.deepEqual(c.choices.slice(0,3).map(x=>x.from),[t].concat(m.slice().sort()));
  if(ids.length===3)assert(c.choices[3].rank>Math.max(...c.choices.slice(0,3).map(x=>x.rank)));
  const w=IA.prepareSkillSynth(d,t,m);assert.equal(d.skillRevision,1);
  const re=S.migrate(JSON.stringify(d));assert.deepEqual(re.skillWait,w);
  assert.deepEqual(re.copies,before.copies);assert.equal(re.heroes[t].st,5);
  IA.cancelSkillSynth(re);assert.equal(re.skillWait,null);assert.deepEqual(IA.prepareSkillSynth(re,t,m),w);
 }
});
test('only final confirmation consumes two memories, grants exactly one star and replaces one active skill',()=>{
 const {d,ids}=fixture(),target=ids[0],m=ids.slice(1,3);
 d.gift[target]={k:'heart',t:3};d.awake[target]=2;d.shiny[target]=2;d.bond[target]=8;
 const before=copy(d),w=IA.prepareSkillSynth(d,target,m);
 assert.equal(IA.chooseSkill(d,w.serial,99),false);assert.equal(IA.chooseSkill(d,w.serial+1,0),false);
 assert(IA.chooseSkill(d,w.serial,1));
 assert.equal(d.heroes[target].st,6);assert.equal(d.heroes[m[0]].st,5);assert.equal(d.heroes[m[1]].st,5);
 assert.equal(d.copies[m[0]],3);assert.equal(d.copies[m[1]],3);assert.equal(d.copies[target],4);
 assert.deepEqual(d.gift,before.gift);assert.deepEqual(d.awake,before.awake);assert.deepEqual(d.bond,before.bond);
 assert.deepEqual(d.order,before.order);assert.deepEqual(d.party,before.party);assert.deepEqual(d.heroes[target].g,before.heroes[target].g);
 assert.equal(IA.equippedSkill(d,target).hero.sig.k,IA.HERO[w.choices[1].source].sig.k);
 assert.equal(d.topStar,6);assert.equal(d.skillSynthN,1);assert.equal(d.skillWait,null);
 const once=copy(d);assert.equal(IA.chooseSkill(d,w.serial,1),false);assert.deepEqual(d,once);
});
test('pending recipe cannot spend against changed rank or inventory, unknown/tampered options rejected',()=>{
 const {d,ids}=fixture(),t=ids[0],m=ids.slice(1,3);
 const w=IA.prepareSkillSynth(d,t,m);
 const a=copy(d);a.heroes[m[0]].st++;assert.equal(IA.chooseSkill(a,w.serial,1),false);
 const b=copy(d);b.copies[m[0]]=0;assert.equal(IA.chooseSkill(b,w.serial,1),false);
 const c=copy(d);c.skillWait.choices[0].source='doto';assert.equal(S.migrate(c).skillWait,null);assert.equal(IA.chooseSkill(c,w.serial,0),false);
 const e=copy(d);e.skillWait.choices[3].rank=9999;assert.equal(IA.chooseSkill(e,w.serial,3),false);
});
test('legacy passive talents, pending claim and saved assets remain; malformed additive fields cleaned',()=>{
 const {d,ids}=fixture();d.gift[ids[0]]={k:'blade',t:4};d.giftWait={id:ids[0],k:'heart',t:2};
 const e=S.migrate(d);assert.deepEqual(e.gift,d.gift);assert.deepEqual(e.giftWait,d.giftWait);
 assert.equal(IA.canSkillSynth(e,ids[0],ids.slice(1,3)),false);assert(IA.keepGift(e,true));
 assert.deepEqual(e.gift[ids[0]],{k:'heart',t:2});assert(IA.canSkillSynth(e,ids[0],ids.slice(1,3)));
 const b=copy(d);b.skill={bori:{source:'doto',rank:2},doto:{source:'pado',rank:0}};b.skillWait={choices:[]};
 const z=S.migrate(b);assert.deepEqual(z.skill,{});assert.equal(z.skillWait,null);
});
test('new backups select canonical progress; intentionally supplied old backups still migrate',()=>{
 const {d,ids}=fixture(), target=ids[0];
 const legacy=JSON.stringify(d), w=IA.prepareSkillSynth(d,target,ids.slice(1,3));
 assert(IA.chooseSkill(d,w.serial,1));
 const raw=JSON.stringify(d), both={[S.KEY]:raw,[S.LEGACY_KEY]:legacy};
 assert.notEqual(S.KEY,S.LEGACY_KEY);
 const backup=S.makeBackup(key=>both[key],Date.UTC(2026,11,19));
 assert.deepEqual(Object.keys(JSON.parse(backup).data),[S.KEY]);
 assert.equal(JSON.parse(S.readBackup(backup)).heroes[target].st,6);
 assert.equal(JSON.parse(S.readBackup(JSON.stringify({data:both}))).heroes[target].st,6);
 const old=S.makeBackup(key=>key===S.LEGACY_KEY?legacy:null);
 assert.deepEqual(Object.keys(JSON.parse(old).data),[S.LEGACY_KEY]);
 assert.equal(JSON.parse(S.readBackup(old)).heroes[target].st,5);
 assert.throws(()=>S.readBackup(JSON.stringify({data:{[S.KEY]:'invalid',[S.LEGACY_KEY]:legacy}})),e=>e.code==='unreadable');
});
test('equipped active signature and cooldown are live combat inputs, refresh does not reroll battle',()=>{
 const {d,ids}=fixture();const target=ids[0],w=IA.prepareSkillSynth(d,target,ids.slice(1,3));
 const G=IA.session(d,{at:Date.UTC(2026,11,19)}),b=G.b,seed=b.rng,phase=b.phase,oldTick=b.tick;
 assert(IA.chooseSkill(d,w.serial,1));IA.refresh(G);
 const h=b.H.find(h=>h.id===target),eq=IA.equippedSkill(d,target);
 assert.equal(G.b,b);assert.equal(b.rng,seed);assert.equal(b.phase,phase);assert.equal(b.tick,oldTick);
 assert.equal(h.sig,eq.hero.sig.k);assert.equal(h.sr,eq.rank);assert.equal(h.cdMax,eq.hero.sig.cd*IA.heroStats(d,target,d.party).cdMul);
 const a=IA.session(S.migrate(JSON.stringify(d)),{at:Date.UTC(2026,11,19)}),c=IA.session(S.migrate(JSON.stringify(d)),{at:Date.UTC(2026,11,19)});
 for(let i=0;i<50;i++){IA.step(a,.1);IA.step(c,.1);}
 assert.deepEqual(JSON.parse(JSON.stringify(a.b)),JSON.parse(JSON.stringify(c.b)));
});
test('canonical endgame save keeps new gear, old gifts, learned and pending skill together',()=>{
 const {d,ids}=fixture(),t=ids[0],m=ids.slice(1,3);
 const oldRank=(id,r,l)=>({id,s:'w',r,l,v:200+r});
 d.best=d.runBest=1000;d.cur=1001;d.inv=[oldRank(9005,5,201),oldRank(9006,6,501)];
 d.heroes[t].g.w=oldRank(9007,7,801);d.gift[t]={k:'heart',t:3};d.skill[t]={source:m[0],rank:8};
 const choice=IA.prepareSkillSynth(d,t,m);assert(choice);
 const raw=JSON.stringify(d),backup=S.makeBackup(k=>k===S.KEY?raw:null),clean=JSON.parse(S.readBackup(backup));
 assert.equal(S.KEY,'idle-adventure:v2');assert.equal(clean.schema,4);assert.equal(clean.cur,1001);assert.deepEqual(clean.inv,d.inv);
 assert.deepEqual(clean.heroes[t].g.w,d.heroes[t].g.w);assert.deepEqual(clean.gift,d.gift);
 assert.deepEqual(clean.skill,d.skill);assert.deepEqual(clean.skillWait,choice);
 assert(IA.chooseSkill(clean,choice.serial,1));assert.equal(clean.heroes[t].st,6);assert.deepEqual(clean.heroes[t].g.w,d.heroes[t].g.w);
 assert.deepEqual(clean.gift,d.gift);assert.equal(IA.chooseSkill(clean,choice.serial,1),false);
});
console.log(count+' synthesis choice groups passed');
