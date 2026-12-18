'use strict';
const assert = require('node:assert/strict'), T = require('../src/engine.js');
const st = T.newRun('F1.s1h0.k.-'); st.phase = 'fight'; st.flareCd = 0;
let before = JSON.stringify(st); let p = T.flareSituation(st);
assert.equal(JSON.stringify(st), before); assert.equal(p.blocks, 0); assert.equal(p.nearby, 0); assert.equal(p.ready, true);
st.enemies = [{hp: 10, r: 5, x: T.FIREX + 20, y: T.FIREY, cs: 1}, {hp: 0, r:5, x:T.FIREX, y:T.FIREY,ct:1}];
st.warns = [{k:'attack', fn:'ice', x:T.FIREX-100,y:T.FIREY,T:20,t:10}, {k:'spawn',fn:'ice',T:1,t:0}];
before = JSON.stringify(st); p = T.flareSituation(st);
assert.equal(JSON.stringify(st), before); assert.equal(p.blocks, 2); assert.equal(p.nearby, 1); assert.equal(p.direction, 'right');
// A nearer non-interruptible cue is not the nearest interrupt target.
st.warns.unshift({k:'attack', fn:'other', x:T.FIREX-1,y:T.FIREY,T:1,t:0});
st.enemies.unshift({hp: 10, r: 5, x: T.FIREX - 90, y: T.FIREY, ct: 1});
for (let pass = 0; pass < 2; pass++) {
  p = T.flareSituation(st); assert.equal(p.blocks, 3); assert.equal(p.direction, 'right');
  st.enemies.reverse(); st.warns.reverse();
}
// Equal distances use a stable coordinate tie-break rather than array order.
st.enemies.push({hp: 10, r: 5, x: T.FIREX - 20, y: T.FIREY, ct: 1});
assert.equal(T.flareSituation(st).direction, 'left');
st.enemies.reverse(); assert.equal(T.flareSituation(st).direction, 'left');
st.autoFlare = true; assert.equal(T.flareSituation(st).ready, false);
st.autoFlare = false; st.flareCd = 31; assert.equal(T.flareSituation(st).cooldown, 2);
st.phase = 'offer'; assert.equal(T.flareSituation(st).ready, false);
console.log('flare snapshot readiness/direction/density/no-mutation PASS');
