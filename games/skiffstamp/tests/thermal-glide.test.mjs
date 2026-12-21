import test from 'node:test';
import A from 'node:assert/strict';
import {create,step,snapshot,restore,reward,thermalTarget,groundSpeed,STEP} from '../flight-engine.js';

const upper={pilot:4,wing:4,rider:4,launcher:4};
const sample=(seed,craft,glide,l=upper)=>{
 const s=create(seed,l,1,craft,1,.8,true,glide);let drop=0,held=0,exits=0;
 while(s.phase==='flying'){
  let prior=s.vertical,lift=s.lift,d=s.distance;step(s);
  A.ok(Math.abs(s.distance-d-groundSpeed(s)*STEP)<1e-9);
  if(s.time>1&&s.altitude>1&&s.altitude<359)drop=Math.max(drop,prior-s.vertical);
  const t=thermalTarget(s);if(t&&s.distance>t.x+20&&s.lift>3)held++;
  if(lift>1&&s.lift<=1)exits++;
 }
 return {s,drop,held,exits};
};
test('useful lift is not abandoned past its center, exits remain real, and physics limits airborne downward jerk',()=>{
 for(const seed of [42,109,870])for(const craft of [0,2,5]){
  const old=sample(seed,craft,false),now=sample(seed,craft,true);
  A.ok(old.drop>.7&&now.drop<old.drop*.67,JSON.stringify({seed,craft,old:old.drop,now:now.drop}));
  A.ok(now.held>30&&now.exits>=2&&now.s.climbs>=2);
  A.ok(now.s.time<180&&now.s.altitude===0);
  A.ok(now.s.distance>old.s.distance*.8&&now.s.distance<old.s.distance*1.2);
  A.ok(reward(now.s,true)>reward(old.s,true)*.78&&reward(now.s,true)<reward(old.s,true)*1.22);
 }
});
test('new glide resumes exactly using carried lift, and checkpoints without the marker keep the old arc',()=>{
 for(const glide of [false,true]){
  const a=create(42,upper,4,2,1,.8,true,glide);
  while(a.distance<229)step(a);
  A.ok(a.lift>2);const raw=snapshot(a),b=restore(raw);A.deepEqual(a,b);
  A.equal(Object.hasOwn(raw,'glide'),glide);
  for(let i=0;i<600;i++){A.deepEqual(step(a),step(b));A.deepEqual(a,b);}
  A.equal(restore({...raw,glide:2}),null);
 }
});
test('real speed distinguishes craft and unchanged max-tier bounds still enforce landing',()=>{
 const slower=create(42,{},1,0,1,.8,true),faster=create(42,{},1,5,1,.8,true);
 for(let i=0;i<200;i++){step(slower);step(faster)}
 A.ok(groundSpeed(faster)>groundSpeed(slower)*1.25);
 for(const seed of [42,109,870]){const {s}=sample(seed,5,true,{pilot:12,wing:12,rider:12,launcher:12});A.ok(s.time<=180&&s.distance<15000&&s.phase==='landed');}
});
