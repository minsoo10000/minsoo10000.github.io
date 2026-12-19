'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/render.js'),'utf8');
const seal=source.slice(source.indexOf('  function combatSeal('),source.indexOf('  function outcomeSeal('));
const recorded=[],props={},stack=[];
const g=new Proxy({
 save(){stack.push({...props});},
 restore(){const p=stack.pop();assert(p);for(const k of Object.keys(props))delete props[k];Object.assign(props,p);}
},{get(t,k){if(k in t)return t[k];return (...a)=>recorded.push([k,...a]);},set(t,k,v){props[k]=v;return true;}});
const box={};vm.createContext(box);vm.runInContext(seal+';this.paint=combatSeal',box);
const outputs=[];
for(const kind of ['block','interrupt','perfect']) {
 recorded.length=0;box.paint(g,kind,100,120,11,.8);
 assert.equal(stack.length,0);assert.deepEqual(props,{});
 assert(recorded.some(r=>r[0]==='stroke'));assert(recorded.some(r=>r[0]==='fill'));
 for(const row of recorded)for(const n of row.slice(1))if(typeof n==='number')assert(Number.isFinite(n));
 outputs.push(JSON.stringify(recorded));
}
assert.equal(new Set(outputs).size,3,'success shape differs without depending on colour');
const enqueue=source.slice(source.indexOf('  function outcomeSeal('),source.indexOf('  // ------------------------------------------------------------ events'));
const q={fx:[],calmMode:false};vm.createContext(q);vm.runInContext(enqueue+';this.enqueue=outcomeSeal',q);
for(let i=0;i<200;i++)q.enqueue('block',i,20);
assert.equal(q.fx.length,20,'outcome queue bounded');
const prior=q.fx.length;q.enqueue('perfect',NaN,20);q.enqueue('block',1,Infinity);assert.equal(q.fx.length,prior);
q.calmMode=true;q.enqueue('perfect',20,30);assert.equal(q.fx.at(-1).T,14);
assert(source.includes("case 'guard': outcomeSeal('interrupt', e.x, e.y)"));
assert(source.includes("case 'perfect': outcomeSeal('perfect', FX, FY)"));
assert(source.includes("case 'block': outcomeSeal('block', e.x, e.y)"));
assert(source.includes("calmMode?11:10+2*easeOut(q)"),'calm outcome remains static in size');
assert(!/Math.random|localStorage|fetch\(|setTimeout|requestAnimationFrame/.test(seal+enqueue));
console.log('distinct shape, finite contained paint, actual-event wiring, calm and bounded queue PASS');
