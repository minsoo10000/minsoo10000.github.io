// Menders' heals fade, so a crowd of them can't stretch a round until everything leaks.
// Run: node tests/heal-fade.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const { round, edge, FULL, OFF } = require('../tools/heal-rounds.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
// one shadow that never dies or arrives, with n Menders beside it that all heal every 2.2 s; returns the size of each heal
function heals(st, n, sec) {
  const o = LG.spawnEnemy(st, 'blot', 0, 100, 2), out = [];
  const near = Array.from({ length: n }, () => LG.spawnEnemy(st, 'mender', 0, 100, 2));
  [o].concat(near).forEach(e => { e.speed = 0; });
  for (let t = 0; t < sec; t += LG.DT) {
    o.hp = 1; LG.step(st, LG.DT); st.events.length = 0;
    if (o.hp > 1.0001) out.push({ at: st.time, part: (o.hp - 1) / o.maxHp });
  }
  return { out, o };
}
const adventure = rules => LG.createGame(0, { seed: 7, rules: rules || LG.ADVENTURE_RULES, chain: { n: 0, gold: 0, lives: 0, bag: [] } });

test('the first heal is a full one, then each is smaller, half after 3 s, and they stop after about 13 s', () => {
  const { out } = heals(adventure(), 1, 40);
  assert.ok(Math.abs(out[0].part - LG.ENEMIES.mender.heal) < 1e-9, 'first ' + out[0].part);
  out.forEach((h, i) => { if (i) assert.ok(h.part < out[i - 1].part, 'heal ' + i); });
  out.forEach(h => assert.ok(Math.abs(h.part / out[0].part - Math.pow(0.5, (h.at - out[0].at) / LG.TUNE.healHalf)) < 1e-9));
  assert.ok(out[out.length - 1].at - out[0].at < 13.1);
});
test('Menders that arrive later cannot start it over', () => {
  const st = adventure(), { o } = heals(st, 1, 20);
  const late = LG.spawnEnemy(st, 'mender', 0, 100, 2); late.speed = 0; late.healCd = 0.01;
  o.hp = 1; LG.step(st, LG.DT);
  assert.strictEqual(o.hp, 1);
});
test('a run saved before this keeps going with the fade, and saving in the middle changes nothing', () => {
  const st = adventure(11); heals(st, 2, 4);
  const back = LG.deserialize(LG.serialize(st));
  for (let i = 0; i < 300; i++) { LG.step(st, LG.DT); LG.step(back, LG.DT); }
  assert.strictEqual(LG.fingerprint(back), LG.fingerprint(st));
  const old = JSON.parse(LG.serialize(st)); old.enemies.forEach(e => { delete e.healAt; });
  const o = LG.deserialize(JSON.stringify(old)); o.enemies.forEach(e => { e.hp = 1; });
  for (let i = 0; i < 300; i++) LG.step(o, LG.DT);
  assert.ok(o.enemies.some(e => e.healAt > 0));
});
test("today's and this week's runs heal as before, so their codes still replay", () => {
  for (const st of [LG.dailyGame(20261225, 8), LG.weeklyGame(202652, 8)]) {
    const { out, o } = heals(st, 1, 30);
    assert.ok(out.length >= 12 && out.every(h => Math.abs(h.part - LG.ENEMIES.mender.heal) < 1e-9));
    assert.strictEqual(o.healAt, undefined);
  }
});
test('a round with 20 or 40 Menders together ends in time instead of dragging on until they leak', () => {
  for (const menders of [20, 40]) {
    const hp = edge('slowing', menders) * 0.2;
    const was = round('slowing', menders, hp, FULL.half), now = round('slowing', menders, hp, LG.TUNE.healHalf);
    assert.ok(was.time > 90 && was.leaked > 0, 'the old rule shows the problem: ' + JSON.stringify(was));
    assert.ok(now.time < 60 && now.leaked === 0, menders + ' Menders now: ' + JSON.stringify(now));
  }
});
test('a few Menders still matter', () => {
  const hp = edge('damage', 5) * 0.35;
  const now = round('damage', 5, hp, LG.TUNE.healHalf), none = round('damage', 5, hp, OFF.half);
  assert.ok(now.time > none.time + 2, now.time + ' vs ' + none.time);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
