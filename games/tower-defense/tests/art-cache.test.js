// The procedural art is deliberately independent from simulation, replay and audio namespaces.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LG = require('../src/engine');
let allocations = 0, draws = 0;
const noop = () => {};
const gradient = { addColorStop: noop };
const mockCtx = new Proxy({
  drawImage: () => { draws++; },
  createLinearGradient: () => gradient, createRadialGradient: () => gradient
}, {
  get(obj,k) { return k in obj ? obj[k] : noop; },
  set(obj,k,v) { obj[k]=v; return true; }
});
const window = { LG, LGA: { audio: true } };
const sandbox = { window, document: { createElement(tag) {
  assert.equal(tag, 'canvas'); allocations++;
  return {getContext: () => mockCtx};
}} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/garden-art.js'),'utf8'), sandbox);
assert.equal(window.LGA.audio, true, 'art leaves the existing audio namespace intact');
const ART = window.LGArt;
const st = LG.createGame('s1-5',{rules: 10, seed: 21});
const before = LG.serialize(st);
for (const [id, size] of [[0,18],['s1-5',36],['s5-10',58],[LG.dailyGame(20261219, 9).map, 4]]) {
  ART.map(mockCtx,id,size,{thumb:size<10});
}
ART.title(mockCtx,340,214);
assert.equal(allocations,0,'scenery is painted into the caller’s reusable bitmap');
const kinds = ['spark','mortar','frost','needle','lens','hive'];
for (let lvl of [0,1,2])
  for (let aim of [0,Math.PI])
    for (let base of [false,true])
      for (let t of kinds) ART.body(mockCtx,t,lvl,aim,0,0,18,base);
const populated = allocations;
assert.equal(populated,48,'six types, three levels and two pedestal states; only mortar and lens use two facing sprites');
assert.equal(draws,72,'each lantern body needs one bitmap draw');
for (let j=0;j<300;j++) ART.body(mockCtx,kinds[j%6],2+j,Math.PI*(j%2),40,80,20+j%40,Boolean(j%2));
assert.equal(allocations,populated,'size, arbitrary levels and board density cannot grow the body cache');
ART.glaze(mockCtx, '#f8cc99',20,20,30,.4);
ART.glaze(mockCtx, '#f8cc99',70,70,40,.7);
assert.equal(allocations,populated+1,'the light palette is reused across sizes and alpha');
assert.equal(LG.serialize(st),before,'the art never mutates simulation state');
console.log('bounded enamel sprite and light caches, read-only geometry, and audio separation PASS');
