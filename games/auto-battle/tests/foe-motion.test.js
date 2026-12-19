'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8');
const code=src.slice(src.indexOf('  function foePose('),src.indexOf('  function drawFoe('));
const box={};vm.createContext(box);vm.runInContext(code+';this.pose=foePose;',box);
const base={x:100,y:100,ox:99,oy:100,id:4,t:'rat',r:12,flash:0,wind:0,cs:0,ct:0,slamT:0,frz:0};
const snapshot=JSON.stringify(base);
const normal=box.pose(base,1,false), walk=box.pose(base,1.2,false);
assert.notDeepEqual(normal,walk,'walk cycle articulates silhouette');
for(const [key,value] of [['wind',16],['cs',30],['slamT',24],['ct',20],['flash',5]]) {
  const e={...base,[key]:value}, before=JSON.stringify(e), p=box.pose(e,1,false);
  assert.equal(JSON.stringify(e),before,'pose cannot change the simulation');
  assert(Object.values(p).every(Number.isFinite));
  assert(Math.abs(p.lean)<=.33 && p.sx>=.8 && p.sx<=1.2 && p.sy>=.8 && p.sy<=1.2);
  assert.notDeepEqual(p,normal,key+' is visible in the silhouette');
}
const a=box.pose({...base,wind:22},1,false), b=box.pose({...base,wind:1},1,false);
assert(a.lean<0 && b.lean>0,'anticipation settles away then commits toward fire');
for(const t of [0,1,55])for(const e of [base,{...base,flash:5,wind:1},{...base,ct:4}]) {
  assert.deepEqual(JSON.parse(JSON.stringify(box.pose(e,t,true))),{lean:0,sx:1,sy:1,lift:0,step:0},'calm suppresses whole-body deformation');
}
assert.equal(JSON.stringify(base),snapshot);
assert(!/Math.random|Date|localStorage|requestAnimationFrame|setTimeout/.test(code));
assert(src.includes('ctx.translate(x, y + r * .6)'),'body pivots about grounded feet');
assert(src.includes('fn(r, calmMode ? e.id : t + e.id, e)'),'calm also freezes existing wings');
console.log('read-only foe motion: walking, anticipation, charge, recoil, calm, bounded pose PASS');
