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

for(const scene of [{night:12,crew:['service','service','service'],lv:{fire:6,staff:8,sign:6}},{night:20,crew:['cook','cook','cook'],lv:{fire:12,staff:20,sign:20}},{night:30,crew:['cook','service','service'],lv:{fire:10,staff:14,sign:15}},{night:41,crew:['cook','service'],lv:{fire:4,staff:3,sign:4}},{night:48,crew:['cook','service'],lv:{fire:12,staff:14,sign:5}}])test('late/crowded physical picture and handoff geometry: '+scene.night,()=>{
 const s=E.create(7,scene.night,{}, {quality:3});s.coins=1000;Object.assign(s.lv,scene.lv);scene.crew.forEach(role=>E.hire(s,role));let carried=0;
 for(let i=0;i<4800;i++){E.step(s);const v=V.follow(s,1280,640),p=V.place(s,1280,640);A.equal(V.due(s),0);A.ok(v.dishes.length<=E.displayCapacity(s));for(const actor of s.ops.flow.actors){const drawn=actor.role==='owner'?v.owner:v.crew[actor.role].find(a=>a.id===actor.id);A.ok([drawn.x,drawn.y,drawn.artId].every(Number.isFinite));const at=p.map(actor);A.equal(drawn.x,at.x);A.equal(drawn.y,at.y);if(actor.carry)carried++;if(actor.job?.phase==='handoff'){const c=s.customers.find(c=>c.id===actor.job.customer);if(c)A.ok(Math.hypot(c.table.x-actor.x,c.table.y-actor.y)<=100);}}}
 if(!scene.crew.includes('cook'))A.equal(s.ops.flow.produced,0);else if(!scene.crew.includes('service'))A.equal(s.revenue,0);else A.ok(carried>0);
 A.ok(s.ops.flow.delivered<=s.ops.flow.produced);
});

test('the count of the big regular steps aside from an order that hangs over the head',()=>{
 for(const [w,h]of [[390,340],[540,480],[1280,640]]){let over=0,frames=0,plain=0;
  for(const night of [16,24]){const s=E.create(12,night,{}, {quality:3});s.coins=4000;Object.assign(s.lv,{fire:14,taste:12,sign:11});E.hire(s,'cook');E.hire(s,'service');
   for(let i=0;i<3000&&s.boss;i++){E.step(s);const v=V.follow(s,w,h),p=V.place(s,w,h);if(!v.boss)continue;const at=V.bossSpot(s,p,v,v.boss.x,v.boss.y,false);if(i<120)continue;frames++;
    const lies=(X,Y)=>[...v.guests.values()].some(a=>!a.held&&Math.abs(a.x-X)<46+(a.count>1?74:54)*(p.crowd?.4:.5)-6&&a.y-(p.crowd?96:120)<Y-96&&a.y-(p.crowd?54:68)>Y-128);
    A.ok(at.x>=40&&at.x<=p.W-40,'inside the picture');over+=lies(at.x,at.y);plain+=lies(v.boss.x,v.boss.y);}
  }
  A.ok(plain>frames*.4,'the street is full enough to matter');A.ok(over<frames*.03,`${over} of ${frames} pictures at ${w}`);
 }
});
