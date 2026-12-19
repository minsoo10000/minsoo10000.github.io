// Presentation contracts; no engine/save mutations, external dependencies or frame timing rules.
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict'), path = require('path');
const source = fs.readFileSync(path.join(__dirname, '../src/finish.js'), 'utf8');
const calls = [], props = {}, stack = [];
const grad = {addColorStop(...args) {calls.push(['stop', ...args]);}};
const ctx = new Proxy({
  save() {stack.push({...props}); calls.push(['save']);},
  restore() {assert(stack.length); const old = stack.pop(); for(const k of Object.keys(props)) delete props[k]; Object.assign(props, old); calls.push(['restore']);},
  createLinearGradient() {return grad;},
  createRadialGradient() {return grad;},
}, {get(t,k) {if(k in t)return t[k]; if(k in props)return props[k]; return (...args)=>calls.push([k,...args]);}, set(t,k,v) {props[k]=v;return true;}});
let originals = 0, layers = 0;
const world = {BBArt: {foe() {originals++;}, ball() {originals++;}, rr(...args) {calls.push(['rr',...args.slice(1)]);}, circ(...args) {calls.push(['circ',...args.slice(1)]);}}};
world.document = {createElement() {layers++; return {getContext() {return ctx;}};}};
world.window = world;
vm.runInNewContext(source, world);
assert(world.BBFinish); const start = JSON.stringify(props);
for (const w of [8, 16, 36, 60]) {
  world.BBFinish.tile(ctx, 0.5, 0.5, w, 22, '#68b9a2', w<20);
  assert.equal(stack.length, 0);
}
const tileCalls = calls.length; assert(tileCalls < 230, "bounded per-tile material work");
world.BBFinish.surface(ctx, 300, 480, 'meadow', '#293f46');
const cached = Object.create(ctx); Object.defineProperty(cached,'canvas',{value:{width:600,height:960}});
world.BBFinish.surface(cached, 300, 480, 'meadow', '#293f46');
world.BBFinish.surface(cached, 300, 480, 'meadow', '#293f46');
assert.equal(layers,1,'static surface reuses one cached layer');
world.BBFinish.surface(cached, 300, 480, 'meadow', '#303234');
assert.equal(layers,2,'theme change invalidates layer once');
world.BBFinish.launcher(ctx, 100, 475, 4, true, 0.5);
world.BBArt.foe(ctx,'golem',0,0,30,30,0,{},'meadow');
world.BBArt.ball(ctx,'ice',40,60,5,0,1);
assert.equal(originals,2,'keeps the existing creature and ball variant drawing');
assert.equal(stack.length,0); assert.equal(JSON.stringify(props),start,'render state is contained');
for (const call of calls) for(const n of call.slice(1)) if(typeof n==='number')assert(Number.isFinite(n),'finite paint geometry');
assert(calls.some(c=>c[0]==='stop'),'deliberate light gradient');
assert(!/Math\.random|localStorage|fetch\(|Date\.|setTimeout|requestAnimationFrame|BB\./.test(source),'finish has no simulation, storage, network or animation scheduler');
assert(calls.length-tileCalls<950,'bounded cached background artwork');
const ui=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
assert(ui.includes('if (st.ents.length <= 220)'),'dense wall skips decorative fill pass');
assert(ui.includes('fx.release = calm() ? 0 : 1'));
assert(ui.includes('fx.returned = calm() ? 0 : 1'));
assert(ui.includes("if (!st.over && st.phase === 'aim') A.returned()"));
assert(ui.includes('var k = aimK; aimK = -1; if (k >= 0) fire(k)'),'release still forwards unchanged aim code');
console.log('presentation contracts PASS');

const shapes = ['crate','golem','bomb','slime'].map(t=>world.BBFinish.material(t).shape);
assert.equal(new Set(shapes).size,4,'material cues differ by silhouette, not just colour');
for (const type of ['crate','golem','beetle','boss','bomb','imp','slime','unknown']) {
  const m=world.BBFinish.material(type); assert(Number.isFinite(m.gravity));
  for(const life of [0,.5,1]) world.BBFinish.fragment(ctx,{x:10,y:20,sz:3,life,c:m.color,shape:m.shape,spin:3});
}
assert.equal(stack.length,0,'material effects restore canvas state');
assert.equal(JSON.stringify(props),start,'material paint state contained');
assert(ui.includes('if (calm()) return;'),'reduced motion suppresses transient fragments');
assert(ui.includes('pt.life -= pt.shape ? .045 : .03'),'material fragments are shorter, not lingering');
console.log('material silhouette and bounded lifetime PASS');
