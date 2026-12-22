'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/engine');
function shift(s,manage=()=>{}){while(s.phase==='playing'){manage(s);E.step(s);}return s;}
const fresh=()=>E.create(12,1,{}, {quality:3});
test('two deterministic management strategies clear opening and persist investments',()=>{
 const base=shift(fresh()),service=fresh();A.ok(E.hire(service,'service'));shift(service);
 const menu=fresh();shift(menu,s=>{if(s.coins>=40&&!s.stations.some(z=>z.id==='tteok')){A.ok(E.buy(s,'tteok'));A.ok(E.policy(s,'premium'));}});
 A.equal(base.served,29);A.equal(service.ops.wages,12);A.ok(service.served>base.served);A.ok(service.revenue-service.ops.wages>base.revenue);A.ok(menu.mastery.tteok>0);A.equal(service.stars,3);A.equal(menu.stars,3);
 for(const [run,plan] of [[service,'compact'],[menu,'tray']]){A.ok(E.choosePlan(run,plan));let next=E.next(run);for(let i=0;i<2;i++){next=E.restore(E.boundary(next));A.equal(next.quality,3);A.equal(next.ops.wages,0);A.ok(shift(next).stars);A.ok(E.choose(next,next.rumorChoice[0]));next=E.next(next);}}
});
test('paid crew limited, controls isolated, goal and pacing valid at campaign boundaries',()=>{
 const s=fresh();s.coins=100;for(const id of ['service','cook','cook'])A.ok(E.hire(s,id));A.equal(s.ops.wages,60);A.equal(s.coins,40);A.equal(E.hire(s,'service'),false);A.equal(E.interact(s),false);
 const d=E.create(12,1,{}, {quality:3,mode:'daily'});A.equal(d.quality,3);A.equal(E.hire(d,'service'),true);A.equal(E.restore(E.boundary(d)).mode,'daily');A.ok(E.goal(d)>0);A.equal(E.create(12,1,{}, {quality:2,mode:'daily'}).quality,1);
 let last=0;for(let n=1;n<=100;n++){const z=E.create(9,n,{}, {quality:3}),t=E.goal(z);if(n%8!==1)A.ok(t>last,'the target rises, night '+n);last=t;}
 for(const n of [8,48,49,100]){const z=E.create(9,n,{}, {quality:3});z.coins=500;E.hire(z,'service');shift(z);A.ok(E.restore({...E.boundary(z),lanterns:3}));}
});
