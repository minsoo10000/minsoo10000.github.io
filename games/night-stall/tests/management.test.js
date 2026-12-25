'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/engine');
function shift(s,manage=()=>{}){while(s.phase==='playing'){manage(s);E.step(s);}return s;}
const fresh=()=>E.create(12,1,{}, {quality:3});
test('staffing roles are complementary; hiring both or helping the missing role clears opening',()=>{
 const base=shift(fresh());A.equal(base.served,0);A.equal(base.revenue,0);
 for(const [role,post]of [['service','cook'],['cook','service']]){const s=fresh();A.ok(E.hire(s,role));A.ok(E.focus(s,post));shift(s);A.ok(s.stars>=1);A.equal(s.ops.wages,12);A.ok(s.revenue>49);A.ok(Math.abs(s.coins-8-s.revenue)<1e-6);A.ok(E.choosePlan(s,'compact'));const n=E.next(s);A.ok(n);A.equal(n.ops.wages,0);A.ok(E.restore(E.boundary(n)));}
});

test('paid crew limited, controls isolated, goal and pacing valid at campaign boundaries',()=>{
 const s=fresh();s.coins=100;for(const id of ['service','cook','cook'])A.ok(E.hire(s,id));A.equal(s.ops.wages,60);A.equal(s.coins,40);A.equal(E.hire(s,'service'),false);A.equal(E.interact(s),false);
 const d=E.create(12,1,{}, {quality:3,mode:'daily'});A.equal(d.quality,3);A.equal(E.hire(d,'service'),true);A.equal(E.restore(E.boundary(d)).mode,'daily');A.ok(E.goal(d)>0);A.equal(E.create(12,1,{}, {quality:2,mode:'daily'}).quality,1);
 let last=0;for(let n=1;n<=100;n++){const z=E.create(9,n,{}, {quality:3}),t=E.goal(z);if(n%8!==1)A.ok(t>last,'the target rises, night '+n);last=t;}
 for(const n of [8,48,49,100]){const z=E.create(9,n,{}, {quality:3});z.coins=500;E.hire(z,'service');shift(z);A.ok(E.restore({...E.boundary(z),lanterns:3}));}
});
