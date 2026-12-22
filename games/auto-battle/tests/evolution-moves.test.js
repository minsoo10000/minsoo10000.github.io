'use strict';
// b5 rules: evolution comes by itself at total Lv 3 with its combo, and every evolved weapon has a move of its own.
const A = require('node:assert/strict'), crypto = require('node:crypto'), E = require('../src/engine'), B = require('../tools/bot');
const wave = st => { let n = 0; while (st.phase !== 'fight' && n++ < 400) st.phase === 'offer' ? E.pick(st, 0) : E.step(st); };

// earlier rules are untouched: the same key gives the same fight as before the b5 rules existed
const OLD = { 'F17.s6h0.k.-.b4': 'a9dc4bb59efb7eb34789', 'F23.s12h0.k.-.w3.b4': 'dd08e63c29cd6557404a', 'D20261220': '27c8a2c4eaa74f406ba2', 'D20261222': 'deae6464f5e64750be65' };
for (const key in OLD) {
  const s = E.newRun(key); A.ok(!s.deep, key);
  for (let n = 0; n < 4000 && !s.over; n++) { if (s.phase === 'offer') E.pick(s, 0); else { if (s.t % 197 === 0 && E.canFlare(s)) E.flare(s); E.step(s); } }
  A.equal(crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 20), OLD[key], key + ' changed');
}
A.ok(E.newRun('D' + E.DEEP_FROM).deep, 'the daily fire uses the new rules from its date on');

// each evolution fires its move and hurts something with it
for (const id of Object.keys(E.EVO)) {
  const st = E.newRun(E.deepKey(5, 9, 0, 'k', {})); wave(st);
  st.skills = { [id]: 6 }; st.order = [id]; st.evo = { [id]: 1 }; st.hp = st.maxHp = 1e6;
  let moves = 0, hits = 0;
  for (let n = 0; n < 900 && !st.over; n++) {
    if (st.phase === 'offer') { E.pick(st, 0); continue; }
    st.ev = []; E.step(st);
    moves += st.ev.filter(e => e.k === 'move' && e.id === id).length; hits += st.ev.filter(e => e.k === 'hit' && e.src === id).length;
  }
  A.ok(moves >= 2, id + ' used its move ' + moves + ' times'); A.ok(hits > 0, id + ' hits');
  A.ok(E.EVO[id].d, id + ' says what its move does');
}

// evolution comes when a wave ends, without a chest, and carries over to the next stage at Lv 3
let evolved = 0, first = [];
for (let seed = 1; seed <= 6; seed++) {
  let carry = null, at = 0;
  for (let stage = 1; stage <= 9 && !at; stage++) {
    const r = B.play(E.deepKey(seed * 77 + stage, stage, 0, 'k', {}), { carry }); if (!r.won) break;
    carry = E.summary(r).next; A.ok(E.parseCarry(carry), 'carry reads back: ' + carry);
    if (Object.keys(r.evo).length) at = stage;
    const code = E.shareCode(r), v = E.verify(code); A.ok(v.ok, 'b5 stage verifies: ' + v.why); A.equal(v.score, r.score);
  }
  if (at) { evolved++; first.push(at); }
}
A.ok(evolved >= 5, 'evolution seen in ' + evolved + ' of 6 journeys'); A.ok(Math.max(...first) <= 8, 'first evolution by stage ' + first);

// a wave never drags: the fire heats up once every foe has come in, and cools for the next wave
{
  const st = E.newRun(E.deepKey(9, 20, 0, 'k', {})); wave(st); st.hp = st.maxHp = 1e9; let top = 1, told = 0;
  for (let n = 0; n < 2400 && st.wave === 1 && !st.over; n++) { if (st.phase === 'offer') { E.pick(st, 0); continue; } st.ev = []; E.step(st); st.enemies.forEach(e => { e.hp = Math.max(e.hp, 1e6); }); if (st.spawnQ.length) A.ok(!(st.hot > 1), 'not while foes still come in'); top = Math.max(top, st.hot); told += st.ev.filter(e => e.k === 'hot').length; }
  A.ok(top > 2, 'heat ' + top); A.equal(told, 1, 'told once a wave');
}
console.log('PASS evolution moves: 7 moves, first evolution at stage', first.join(', '), '· old keys unchanged · waves heat up');
