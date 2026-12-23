// The Tour picture observes authoritative work, never invents a delivery behind a paid counter.
'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
globalThis.NSTContent=require('../src/content');globalThis.NSTEcon=require('../src/economy');globalThis.NSTEngine=require('../src/engine');require('../src/stage');
const E=NSTEngine,V=NSTStage;
for(const [w,h]of [[390,560],[1280,640]])test('actors, carried plates and sales share the same logical positions '+w,()=>{
 const s=E.create(12,1,{}, {quality:3});s.coins=100;E.hire(s,'cook');E.hire(s,'service');let carried=0,working=0,seen=0;const previous=new Map;
 for(let i=0;i<7200;i++){E.step(s);const v=V.follow(s,w,h),p=V.place(s,w,h);A.equal(V.due(s),0);A.equal(v.dishes.length,s.ops.ready.length);
  for(const actor of s.ops.flow.actors){const a=actor.role==='owner'?v.owner:v.crew[actor.role].find(a=>a.id===actor.id),at=p.map(actor);A.equal(a.x,at.x);A.equal(a.y,at.y);A.equal(a.carry,actor.carry?.menu||null);if(a.carry)carried++;if(actor.job?.phase==='cooking')working++;const old=previous.get(actor.id);if(old)A.ok(Math.hypot(a.x-old.x,a.y-old.y)<15);previous.set(actor.id,{x:a.x,y:a.y});}
  for(const q of v.tossed)if(!q.seen){q.seen=true;seen++;A.equal(q.at,q.f.t);A.ok(q.f.who>0);}
 }
 A.ok(carried>100&&working>100);A.ok(seen>15);A.equal(s.served,seen);A.equal(V.follow(s,w,h).dishes.some(q=>q.state==='shelf'),false,'no magical counter shelf or self pickup');
});
