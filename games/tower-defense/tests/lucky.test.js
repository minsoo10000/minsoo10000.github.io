// Tests for rules 7 lucky summons: the jackpot chance and its permanent upgrade (no top),
// the grade a lucky summon lands on, LG7 share codes, and rules 6 summons staying exactly as they were.
// Run: node tests/lucky.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
function game(rules, opts) { return LG.createGame(LG.stageAt(3), Object.assign({ seed: 9, rules: rules }, opts)); }
function free(st) {
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y)) return [x, y];
  return null;
}
function draws(st, n) {
  const out = [];
  st.gold = 1e12;
  for (let i = 0; i < n; i++) { st.hand.length = 0; LG.summon(st); out.push(st.events.filter(e => e.k === 'draw').pop()); st.events.length = 0; }
  return out;
}

test('the jackpot starts at 1% and the upgrade raises it with no top, staying under 50%', () => {
  const at = L => LG.luckyChance({ meta: { lucky: L } });
  assert.strictEqual(LG.luckyChance({ meta: null }), 0.01);
  assert.ok(Math.abs(at(0) - 0.01) < 1e-12);
  let prev = at(0);
  for (const L of [1, 5, 10, 50, 100, 1000, 1e6]) { const p = at(L); assert.ok(p > prev && p < 0.5, L + ' ' + p); prev = p; }
  assert.ok(LG.META_KEYS.includes('lucky'));
});
test('a lucky summon lands one grade below the best non-legend lantern, at least ★3', () => {
  const st = game(7);
  assert.strictEqual(LG.luckyGrade(st), 3);
  st.hand.push({ t: LG.TOWER_ORDER[0], g: 7, s: 0 });
  assert.strictEqual(LG.luckyGrade(st), 6);
  st.hand.length = 0;
  st.hand.push({ t: LG.LEGEND_ORDER[0], g: 9, s: 0 });
  assert.strictEqual(LG.luckyGrade(st), 3, 'legends do not count');
});
test('rules 7 with a high upgrade gives lucky summons that say so', () => {
  const st = game(7, { meta: { lucky: 1e6 } });
  const ev = draws(st, 60), lucky = ev.filter(e => e.lucky);
  assert.ok(lucky.length >= 10 && lucky.length <= 40, 'about half of the 50 after the first ten: ' + lucky.length);
  assert.ok(ev.slice(0, 10).every(e => !e.lucky), 'the first ten summons of a run are never lucky');
  lucky.forEach(e => assert.ok(e.g >= 3 && !e.pity));
});
test('rules 6 never rolls a jackpot, and its summons are the same as before', () => {
  const a = draws(game(6, { meta: { lucky: 1e6 } }), 80), b = draws(game(6), 80);
  assert.ok(a.every(e => !e.lucky));
  assert.deepStrictEqual(a.map(e => e.type + e.g), b.map(e => e.type + e.g), 'the upgrade does not touch rules 6');
});
test('a rules-7 daily run makes an LG7 code that checks out', () => {
  const st = LG.dailyGame(20261218, 7);
  st.gold = 5000;
  LG.summon(st); LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y);
  let g = 0;
  while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const code = LG.shareCode(st);
  assert.ok(/^LG7-d20261218-\d+-/.test(code), code);
  const v = LG.verifyShare(code);
  assert.ok(v.ok && v.rules === 7, JSON.stringify(v));
});
test('a rules-7 save comes back as rules 7 with its meta upgrade', () => {
  const st = game(7, { meta: { lucky: 4 } });
  const back = LG.deserialize(LG.serialize(st));
  assert.strictEqual(back.rules, 7); assert.strictEqual(back.meta.lucky, 4);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
