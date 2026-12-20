'use strict';
const A=require('node:assert/strict'), crypto=require('node:crypto'),E=require('../src/engine'),S=require('../src/save'),B=require('../tools/bot'),legacy=require('./cadence-legacy.json');
for(const row of legacy){const s=E.newRun(row.key);for(let n=0;n<1500&&!s.over;n++){if(s.phase==='offer')E.pick(s,0);else{if(s.t%197===0&&E.canFlare(s))E.flare(s);E.step(s)}}A.equal(crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex'),row.sha,row.key)}

for(const stage of [1,7,16]) {
 const q=E.newRun(E.staggerKey(99,stage,0,'k',{})), raw=JSON.stringify(q);
 q.ro=()=>{throw Error('preview consumed offer RNG')};q.rc=()=>{throw Error('preview consumed combat RNG')};
 const cmp=E.choiceCombat(q,'armor');A.equal(cmp.after.armor,cmp.before.armor+1);A.equal(cmp.after.hp,cmp.before.hp+15);
 for(const id of [...E.SK_IDS,...E.RELIC_IDS])E.choiceCombat(q,id);
 A.equal(JSON.stringify(q),raw);A.equal(E.choiceCombat(q,'missing'),null);
}

let previewChecks=0;
for(let seed=1;seed<=12;seed++)for(const stage of [7,9,16]){
 const key=E.cadenceKey(seed,stage,0,'k',{}),st=E.newRun(key);A.equal(st.phase,'offer');
 for(let i=0;i<st.offer.ch.length;i++){
  const id=st.offer.ch[i],pr=E.choiceCombat(st,id),actual=E.newRun(key);E.pick(actual,i);A.ok(pr);
  const m=actual.m;A.deepEqual(pr.after,{armor:m.armor,regen:m.regen,hp:actual.maxHp,burst:m.flareCd/E.TPS,taken:m.taken,dmg:m.dmg,cdr:m.cdr,crit:m.crit,area:m.area});previewChecks++;
 }
}
A.ok(previewChecks>=108);console.log('PASS real offered-choice stats108 against actual application');
const defs=JSON.stringify(E.FOES), bosses=JSON.stringify(E.BOSSES);
for(const stage of [1,2,7,9,24]) {
 const states=['b2','b4'].map(recipe=>{const s=E.newRun(E.freeKey(17,stage,0,'k',{})+'.'+recipe);while(s.phase!=='fight'){if(s.phase==='offer')E.pick(s,0);else E.step(s)}return s;});
 const value=q=>q.reduce((v,e)=>{const d=e.boss?E.BOSSES[e.t]:E.FOES[e.reward||e.t];return [v[0]+(e.elite?20:d.xp),v[1]+(e.elite?0:d.gold||0)];},[0,0]);
 A.deepEqual(value(states[0].spawnQ).map(v=>Math.round(v*100)),value(states[1].spawnQ).map(v=>Math.round(v*100)),'authored foes cannot mint extra enemy XP/gold');
}

for(let w=0;w<=6;w++){const k=E.cadenceKey(77,2,0,'k',{h:1},w),p=E.parseKey(k);A.equal(p.cadence,1);A.equal(p.tactics,1);A.equal(p.week,w);A.equal(E.newRun(k).seedKey,E.freeKey(77,2,0,'k',{h:1},w))}
A.equal(E.parseKey('D20261221.b4'),null);A.equal(E.parseKey('F1.s1h0.k.-.b3'),null);
function battle(stage,which){
 const s=E.newRun(E.cadenceKey(11,stage,0,'k',{}));
 while(s.phase!=='fight'){if(s.phase==='offer')E.pick(s,0);else E.step(s)}
 // Isolated real-route opponents, so target timing is the only differing input.
 s.spawnQ=s.spawnQ.filter(x=>x.pressure);s.skills={};s.order=[];s.cd={};s.hp=s.maxHp=1000;s.revives=0;s.flareCd=0;
 let fired=false;while(s.waveT<290&&!s.over){const e=s.enemies.find(e=>e.pressure===which&&e.slamT>0);if(e&&!fired&&e.slamT<=2){E.flare(s);fired=true}E.step(s)}
 return {s,fired};
}
const early=battle(2,'lead'),late=battle(2,'pair'),none=battle(2,'none');
A.ok(early.fired&&late.fired);A.ok(late.s.hp>early.s.hp);A.ok(early.s.hp>none.s.hp);A.equal(late.s.pressure.blocked,1);
const heavy=battle(1,'heavy'),miss=battle(1,'none');A.ok(heavy.fired);A.ok(heavy.s.hp>miss.s.hp);A.ok(miss.s.pressure.heavy>0);A.equal(heavy.s.pressure.heavy,0);
for(const stage of [1,2,7,8,9,24])for(let seed=1;seed<=3;seed++){
 const s=B.play(E.cadenceKey(seed,stage,0,'k',{}),{sharp:true});A.ok(s.over);const rr=E.replay(s.key,s.log,null,false,s.carry);A.ok(!rr.bad);A.deepEqual(E.summary(rr.st),E.summary(s));A.ok(E.verify(E.shareCode(s)).ok);
}
A.equal(JSON.stringify(E.FOES),defs);A.equal(JSON.stringify(E.BOSSES),bosses);
const d=S.defaults();S.startJourney(d,'k',0);A.equal(S.journeyNext(S.migrate(JSON.stringify(d))).cadence,1);
delete d.journey.cadence;A.equal(S.journeyNext(S.migrate(JSON.stringify(d))).cadence,0);
let st=B.play(E.cadenceKey(41,1,0,'k',{}),{sharp:true});A.ok(st.won);const fresh=S.defaults();S.startJourney(fresh,'k',0);S.recordRun(fresh,E.summary(st),{});A.equal(S.journeyNext(S.migrate(JSON.stringify(fresh))).cadence,1);
console.log('PASS b4 route: 20 frozen legacy states, seven weeks, actual lead/follow timing tradeoff, heavy interrupt,18 completed replay checks, migration, global immutability');


