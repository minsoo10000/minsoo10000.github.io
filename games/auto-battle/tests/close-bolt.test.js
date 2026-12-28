'use strict';
// b6 rules: a bolt hits a foe that was pushed right into the fire. Every earlier key, and every code made with one, stays exactly as it was.
const A = require('node:assert/strict'), crypto = require('node:crypto'), E = require('../src/engine'), B = require('../tools/bot');
const wave = st => { let n = 0; while (st.phase !== 'fight' && n++ < 400) st.phase === 'offer' ? E.pick(st, 0) : E.step(st); };

// runs of the b5 rules, frozen before b6 existed (the last two had a foe stuck in the fire)
const OLD = { 'F17.s6h0.k.-.b5': 'c3ccf4601c16d33a74bd', 'F23.s12h0.k.-.w3.b5': 'a4c2e703b0d9e5a3b715', 'D20261228': '03047fbaaf630247668c', 'D20261230': '794112e12f50aa8a17ee', 'F2697598659.s6h0.k.-.w6.b5': 'c6739f611e6f00bcd0d0', 'F264075459.s2h0.k.-.w2.b5': '82dd7b8887c49f408522' };
for (const key in OLD) {
  const s = E.newRun(key); A.ok(!s.aim, key);
  for (let n = 0; n < 6000 && !s.over; n++) { if (s.phase === 'offer') E.pick(s, 0); else { if (s.t % 197 === 0 && E.canFlare(s)) E.flare(s); E.step(s); } }
  A.equal(crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 20), OLD[key], key + ' changed');
}
A.ok(!E.newRun('D' + (E.AIM_FROM - 1)).aim && E.newRun('D' + E.AIM_FROM).aim, 'the daily fire changes only from its date on');

// a foe standing anywhere in or near the fire is hit by the bolt aimed at it
function misses(mk) {
  let miss = 0;
  for (let d = 0; d <= 16; d++) for (let k = 0; k < 24; k++) {
    const st = E.newRun(mk(5, 1, 0, 'k', {})); wave(st); for (let n = 0; !st.enemies.length && n < 400; n++) E.step(st);
    const e = st.enemies[0]; st.enemies = [e]; st.spawnQ = []; st.shots = []; st.cd.bolt = 0; st.hp = st.maxHp = 1e9; e.hp = e.maxHp = 1e6; e.spd = 0; e.r = E.FOES.rat.r;
    e.x = E.FIREX + d * Math.cos(k * Math.PI / 12); e.y = E.FIREY + d * Math.sin(k * Math.PI / 12);
    for (let n = 0; n < 12; n++) E.step(st);
    if (e.hp === 1e6) miss++;
  }
  return miss;
}
A.equal(misses(E.aimKey), 0); A.ok(misses(E.deepKey) > 0, 'the older rules did miss');

// the run this was found on: the fire never went out here, and a rat in the middle kept the stage from ever ending
function found(key) { const s = E.newRun(key); for (let n = 0; n < 9000 && !s.over; n++) { s.hp = s.maxHp; if (s.phase === 'offer') E.pick(s, 0); else E.step(s); } return s; }
A.ok(!found('F1441322916.s1h0.k.a21.w5.b5').over); A.ok(found('F1441322916.s1h0.k.a21.w5.b6').won);

// new runs replay and verify from their own code, carried stages too
let carry = null;
for (let stage = 1; stage <= 4; stage++) {
  const r = B.play(E.aimKey(stage * 41, stage, 0, 'k', {}), { carry, sharp: true }), v = E.verify(E.shareCode(r));
  A.ok(r.aim && r.deep && r.cadence && r.tactics && r.balance); A.ok(v.ok, 'stage ' + stage + ' ' + v.why); if (!r.won) break; carry = E.summary(r).next;
}
console.log('PASS b6: a foe in the fire is hit; b5 runs, earlier days and their codes unchanged');
