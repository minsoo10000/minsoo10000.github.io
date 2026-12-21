'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),E=require('../src/engine'),S=require('../src/save');
const opening=(seed=12)=>E.create(seed,1,{}, {quality:3});
test('optional first-shift close is guarded, uses ordinary settlement, and pays only what was earned',()=>{
 const s=opening();A.equal(E.closeOpening(s),false);
 while(!E.canCloseOpening(s)&&s.phase==='playing')E.step(s);
 A.ok(s.time>=45&&s.time<s.duration);const {revenue,coins,served,lanterns}=s;
 A.equal(E.closeOpening(s),true);A.equal(s.phase,'result');A.equal(s.stars,1);A.equal(s.rumorChoice,null);A.equal(s.coins,coins);A.equal(s.revenue,revenue);A.equal(s.lanterns,lanterns);A.equal(s.served,served);A.equal(E.closeOpening(s),false);A.equal(s.plan,null);
 A.equal(E.choosePlan(s,'compact'),true);A.equal(E.next(s).night,2);A.equal(E.canCloseOpening(E.next(s)),false);
});
test('ignoring offer preserves ordinary timing and baseline; Daily and historical engine modes cannot use it',()=>{
 const s=opening();let offered=false;while(s.phase==='playing'){offered||=E.canCloseOpening(s);E.step(s);}A.equal(offered,true);A.equal(s.time,120);A.equal(s.served,29);
 for(const context of [{quality:2},{quality:1},{quality:3,mode:'daily'}]){const r=E.create(12,1,{},context);r.revenue=1000;r.time=60;A.equal(E.closeOpening(r),false);}
});
test('equipment spending is separate from wages and gameplay funds, bounded and optional in existing saves',()=>{
 const s=opening();s.coins=100;A.equal(E.buy(s,'fire'),true);A.equal(s.ops.equipmentSpend,undefined,'preopening purchases not counted as this shift spending');E.step(s);const cash=s.coins;A.equal(E.buy(s,'fire'),true);A.equal(s.ops.equipmentSpend,cash-s.coins);
 const expense=s.ops.equipmentSpend;A.equal(E.hire(s,'cook'),true);A.equal(s.ops.equipmentSpend,expense);A.equal(s.ops.wages,12);
 const data={v:1,stats:{best:0,nights:0},pending:{tour:E.boundary(s),revenue:0,served:0,lost:0,stars:0}};A.equal(S.valid(data,E.restore),true);data.pending.equipmentSpend=expense;A.equal(S.valid(data,E.restore),true);data.pending.equipmentSpend=-1;A.equal(S.valid(data,E.restore),false);
});
