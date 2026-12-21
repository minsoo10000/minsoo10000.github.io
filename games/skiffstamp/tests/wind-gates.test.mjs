import test from 'node:test';
import A from 'node:assert/strict';
import {create,step,windGate,catchWind,WIND_GATES,restore,snapshot,reward,empty,settle,readRecord} from '../flight-engine.js';
const all={launcher:4,wing:4,pilot:4,rider:4};
const fly=(seed,upgrades={},craft=0,timing='pass')=>{
 const s=create(seed,upgrades,1,craft,1,.8,true,true,true);let catches=0,actions=[];
 while(s.phase==='flying'){
  const g=windGate(s);
  if(g&&(timing==='spam'||timing==='good'&&g.open||timing==='perfect'&&g.perfect)){const event=catchWind(s);if(event){catches++;actions.push(s.time)}}
  step(s);A.ok(restore(snapshot(s)),`checkpoint accepted ${seed} ${timing} ${s.distance}`);
 }
 return{s,catches,actions};
};
test('timing is a real one-use decision; early presses cannot spend or stack a gate',()=>{
 const s=create(42,{},1,0,.5,.5,true,true,true),before=snapshot(s);
 for(let i=0;i<50;i++)A.equal(catchWind(s),null);A.deepEqual(s,before);
 while(s.distance<130)step(s);const good=catchWind(s);A.equal(good.quality,'perfect');const next=snapshot(s);
 for(let i=0;i<100;i++)A.equal(catchWind(s),null);A.deepEqual(s,next);
 A.equal(s.aerial.index,1);A.equal(s.aerial.grades[0],'perfect');
});
test('skip and input-free marked launches keep every old physical step and reward exactly',()=>{
 for(const seed of [42,109,870])for(const craft of [0,2,5])for(const upgrades of [{},all]){
  const old=create(seed,upgrades,1,craft,1,.8,true,true),now=create(seed,upgrades,1,craft,1,.8,true,true,true);
  while(old.phase==='flying'){step(old);step(now);const {aerial,...rest}=now;A.deepEqual(rest,old)}
  A.equal(reward(now),reward(old));A.ok(now.aerial.grades.every(g=>g==='miss'));
 }
});
test('successful choices produce measured physical range, but spam is only a good early catch',()=>{
 for(const seed of [42,109,870]){
  const pass=fly(seed),good=fly(seed,{},0,'good'),perfect=fly(seed,{},0,'perfect'),spam=fly(seed,{},0,'spam');
  A.equal(good.s.distance,spam.s.distance);A.equal(reward(good.s),reward(spam.s));
  A.ok(good.s.distance>pass.s.distance*1.06);A.ok(perfect.s.distance>good.s.distance*1.04);
  A.ok(perfect.s.distance<pass.s.distance*1.25,'beginner timing cannot inflate the first flight more than 25%');
  A.ok(perfect.actions.every((t,i)=>!i||t-perfect.actions[i-1]>4));
 }
});
test('success is a smooth finite lift pulse and real speed, never a coin multiplier',()=>{
 const s=create(42,{},1,0,1,.8,true,true,true);while(s.distance<140)step(s);
 const old=snapshot(s),cash=reward(s);A.equal(catchWind(s).quality,'perfect');A.ok(Math.abs(s.speed-old.speed-1.8)<1e-8);A.equal(reward(s),cash);
 const control=restore(old);for(let i=0;i<61;i++){step(s);step(control)}
 A.equal(s.aerial.burst,0);A.ok(s.altitude>control.altitude+3);A.ok(s.distance>control.distance);
});
test('a resumed active catch is byte-identical, cannot be claimed twice, and settles once',()=>{
 const r=empty(),s=create(42,{},r.next++,0,1,.8,true,true,true);while(s.distance<130)step(s);catchWind(s);for(let i=0;i<20;i++)step(s);
 const saved=snapshot(s),resumed=restore(saved);A.deepEqual(resumed,s);A.equal(catchWind(resumed),null);
 while(s.phase==='flying'){A.deepEqual(step(s),step(resumed));A.deepEqual(s,resumed)}
 r.checkpoint=saved;const earned=settle(r,s),coins=r.coins;A.ok(earned);A.equal(settle(r,resumed),null);A.equal(r.coins,coins);A.ok(readRecord(r));
});
test('unknown or corrupt active rules fail closed and legacy snapshots still have no marker',()=>{
 const s=create(42,{},1,0,.5,.5,true,true,true);for(const a of [null,{...s.aerial,version:2},{...s.aerial,index:81},{...s.aerial,grades:['perfect']},{...s.aerial,burst:1.01},{...s.aerial,burst:1,quality:null},{...s.aerial,index:1,grades:['miss']}])A.equal(restore({...s,aerial:a}),null);
 const legacy=create(42,{},1,0,.5,.5,true,true);A.ok(restore(legacy));A.equal(Object.hasOwn(restore(legacy),'aerial'),false);
});
test('all upgraded tiers stay bounded under perfect play and never run out of visible gates early',()=>{
 for(const seed of [42,109,870])for(const craft of [0,2,5])for(const level of [4,12]){
  const upgrades=Object.fromEntries(['launcher','wing','pilot','rider'].map(k=>[k,level])),{s,actions}=fly(seed,upgrades,craft,'perfect');
  A.ok(s.time<=180&&s.distance<30000&&s.altitude===0);A.ok(s.aerial.index<WIND_GATES.length);
  A.ok(actions.length>=4);A.ok(actions.every((t,i)=>!i||t-actions[i-1]>1.8));
 }
});

test('new active records carry a future-safe version; old cached clients cannot silently drop timing state',async()=>{
 const {execFileSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
 const root=fileURLToPath(new URL('../../..',import.meta.url));
 const source=execFileSync('git',['-C',root,'show','53eb3e00bdacaaf989caa89e3eafae7e19675bbd:games/skiffstamp/flight-engine.js'],{encoding:'utf8'});
 const old=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const r=empty(),s=create(42,{},r.next++,0,.5,.5,true,true,true);r.version=2;r.checkpoint=snapshot(s);
 A.ok(readRecord(r));A.equal(old.readRecord(r),null);
 A.equal(readRecord({...r,version:3}),null);A.equal(readRecord({...r,version:1}),null);
 const legacy=empty();A.deepEqual(readRecord(legacy),old.readRecord(legacy));
});
