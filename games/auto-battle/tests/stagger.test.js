'use strict';
const A=require('node:assert/strict'),T=require('../src/engine'),S=require('../src/save'),B=require('../tools/bot');
function guard(recipe){const s=T.newRun('F1.s24h0.k.-.'+recipe);s.phase='fight';s.wave=1;s.waveT=0;s.spawnQ=[{at:0,t:'guard',boss:true,x:T.FIREX+80,y:T.FIREY}];T.step(s);s.skills={};s.order=[];s.cd={};s.pendPicks=0;s.phase='fight';s.offer=null;s.flareCd=0;s.m.crit=0;s.hp=s.maxHp=100000;s.boss.slamT=12;s.boss.wind=0;s.boss.sc=0;s.boss.armor=0;return s;}
for(let w=0;w<=6;w++){let k=T.staggerKey(3,24,0,'k',{},w);A.equal(T.parseKey(k).tactics,1);A.equal(T.parseKey(k).balance,1);A.equal(T.parseKey(k).week,w);A.equal(T.newRun(k).seedKey,T.freeKey(3,24,0,'k',{},w));}
A.equal(T.parseKey('D20261220.b2'),null);A.equal(T.parseKey('F1.s24h0.k.-.b3'),null);
let late=guard('b2');A.equal(T.flareSituation(late).staggerWindow,true);T.flare(late);A.equal(late.boss.exposed,90);A.equal(late.boss.slamT,0);A.ok(late.ev.some(e=>e.k==='stagger'));
let early=guard('b2');early.boss.slamT=16;T.flare(early);A.equal(early.boss.exposed,undefined);A.equal(early.boss.slamT,0);
let old=guard('b1');T.flare(old);A.equal(old.boss.exposed,undefined);
let auto=guard('b2');T.setAuto(auto,true);auto.warns=[{k:'circle',c:'slam',x:auto.boss.x,y:auto.boss.y,r:95,T:40,t:36,e:auto.boss}];T.step(auto);A.equal(auto.boss.slamT,0);A.equal(auto.boss.exposed,undefined);
for (let i=0;i<8;i++){T.step(late);T.step(early);T.step(old)}
A.ok(late.dmgDone>early.dmgDone);A.equal(early.dmgDone,old.dmgDone);A.equal(late.boss.exposed,82);
for(let i=0;i<82;i++)T.step(late);A.equal(late.boss.exposed,0);A.equal(T.flareSituation(late).exposed,0);
let saved=S.defaults();S.startJourney(saved,'k',4);A.equal(S.journeyNext(S.migrate(JSON.stringify(saved))).tactics,1);
let first=B.play(T.staggerKey(77,1,0,'k',{},4),{});A.ok(first.won);A.ok(T.verify(T.shareCode(first)).ok);S.recordRun(saved,T.summary(first),{});A.equal(S.journeyNext(S.migrate(JSON.stringify(saved))).tactics,1);
delete saved.journey.tactics;A.equal(S.journeyNext(S.migrate(JSON.stringify(saved))).tactics,0);
for(const r of ['b1','b2']){let st=B.play('F99.s24h0.k.h100d100f4.'+r,{sharp:true});A.ok(T.verify(T.shareCode(st)).ok);A.ok(!T.replay(st.key,st.log,null,false,st.carry).bad);console.log(r,st.won,st.t,st.hurt,st.dmgDone)}
for (const raw of ['broken-json','null','[]','{}','{"camp":{},"gold":-1}']) A.equal(S.readBackup(JSON.stringify({data:{[S.KEY]:raw}})).ok,false);
console.log('b2 stagger: explicit key, late/early/auto, 30% bounded damage, 3s decay, save/old recipe/replay PASS');
