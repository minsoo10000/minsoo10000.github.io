'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const state = (id, rules, options = {}) => LG.createGame(id, Object.assign({ seed: 741, rules, chain: { n: Math.max(0, LG.stageIndex(id)), gold: 200, lives: 14, bag: [] } }, options));
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok ' + name); }

test('rules 10 introduces the first wisps in four, then eight, without adding enemies or random draws', () => {
  for (let n = 1; n <= 8; n++) {
    const old = state('s1-5', 9), next = state('s1-5', 10);
    const before = next.rng, summonBefore = next.srng;
    const a = LG.wavePlan(old, n), b = LG.wavePlan(next, n);
    const count = plan => plan.groups.reduce((sum, g) => sum + g.count, 0);
    assert.strictEqual(count(a), count(b), 'total enemies in wave ' + n);
    assert.strictEqual(next.rng, before); assert.strictEqual(next.srng, summonBefore);
    assert.strictEqual(b.tier, a.tier);
    const wisps = b.groups.filter(g => g.type === 'wisp').reduce((sum, g) => sum + g.count, 0);
    assert.ok(wisps <= (n <= 3 ? 4 : n <= 6 ? 6 : 8), 'gentle air pack ' + n);
    if (n === 2 || n === 3) { assert.strictEqual(wisps, 4); assert.strictEqual(b.mod, null); assert.ok(b.groups.some(g => g.type === 'dart' && g.count > 0)); }
  }
});

test('the difficulty step is bounded, not a free victory; boss type, stage economy and carry stay intact', () => {
  const old = state('s1-5', 9), next = state('s1-5', 10), previous = state('s1-4', 10);
  for (let n = 1; n <= 8; n++) assert.ok(Math.abs(LG.hpScale(next, n) / LG.hpScale(old, n) - 0.82) < 1e-12);
  assert.ok(LG.hpScale(next, 1) > LG.hpScale(previous, 1) * 1.2);
  assert.ok(LG.hpScale(next, 1) < LG.hpScale(previous, 1) * 1.4);
  assert.deepStrictEqual(LG.wavePlan(next, 5), LG.wavePlan(old, 5));
  for (const [id, factor] of [["s1-6", 0.90], ["s1-7", 0.95]]) for (let n = 1; n <= LG.totalWaves(state(id, 9)); n++) {
    assert.ok(Math.abs(LG.hpScale(state(id, 10), n) / LG.hpScale(state(id, 9), n) - factor) < 1e-12);
    assert.deepStrictEqual(LG.wavePlan(state(id, 10), n), LG.wavePlan(state(id, 9), n));
  }
  assert.strictEqual(next.gold, old.gold); assert.strictEqual(next.lives, old.lives);
  assert.strictEqual(LG.summonCost(next), LG.summonCost(old));
  assert.deepStrictEqual(LG.chainCarry(next), LG.chainCarry(old));
});

test('all other campaign stages, endless play, daily and weekly waves retain their exact balance', () => {
  for (const id of [0, 's1-2', 's1-3', 's1-4', 's1-8', 's1-10', 1, 's2-5', 3, 's6-10', 's10-5']) {
    const a = state(id, 9), b = state(id, 10);
    for (let n = 1; n <= LG.totalWaves(a); n++) { assert.deepStrictEqual(LG.wavePlan(a, n), LG.wavePlan(b, n)); assert.strictEqual(LG.hpScale(a, n), LG.hpScale(b, n)); }
  }
  for (const [a, b] of [[LG.dailyGame(20261219, 9), LG.dailyGame(20261219, 10)], [LG.weeklyGame(202652, 9), LG.weeklyGame(202652, 10)], [state('s1-5', 9, { endless: true }), state('s1-5', 10, { endless: true })]]) {
    for (let n = 1; n <= 40; n++) { assert.deepStrictEqual(LG.wavePlan(a, n), LG.wavePlan(b, n)); assert.strictEqual(LG.hpScale(a, n), LG.hpScale(b, n)); }
  }
});

test('a saved active rules 9 run is not upgraded; a new rules 10 run resumes deterministically', () => {
  for (const rules of [8, 9, 10]) {
    const a = state('s1-5', rules); LG.summon(a); const tile = LG.autoTile(a, a.hand[0].t, a.hand[0].g); LG.place(a, 0, tile.x, tile.y); LG.callWave(a);
    for (let i = 0; i < 80; i++) LG.step(a, LG.DT);
    const b = LG.deserialize(LG.serialize(a)); assert.ok(b); assert.strictEqual(b.rules, rules);
    for (let i = 0; i < 300; i++) { LG.step(a, LG.DT); LG.step(b, LG.DT); }
    assert.strictEqual(LG.serialize(a), LG.serialize(b), 'rules ' + rules);
  }
});
console.log(passed + ' first-flight balance checks passed');
