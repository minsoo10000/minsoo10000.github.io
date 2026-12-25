// Calling the next wave early must never cost what the waves under way would have paid: the fox's lantern and the
// clear gold come once for each wave, when that wave's last shadow is gone. Run: node tests/early-call.test.js
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } }

const clearGold = n => 20 + n * 3;
function garden(o = {}) {
  const st = LG.createGame(LG.stageAt(o.stage == null ? 2 : o.stage), { seed: 5, rules: o.rules || LG.ADVENTURE_RULES, chain: { n: 0, gold: 0, lives: 0, bag: [] } });
  st.lives = st.maxLives = 1e6;
  for (let i = 0; i < (o.foxes == null ? 1 : o.foxes); i++) { st.hand.push({ t: 'fox', g: 3, s: 0 }); const a = LG.autoTile(st, 'fox', 3); LG.place(st, st.hand.length - 1, a.x, a.y); }
  st.hand.length = 0; st.events.length = 0;
  return st;
}
// every shadow of the wave out and standing still, out of the foxes' way
function hold(st) { for (const e of st.enemies) { e.speed = 0; e.dist = -0.3; e.hp = e.maxHp = 1e12; } }
function out(st, log) { while (st.queue.length) { LG.step(st, LG.DT); hold(st); take(st, log); } }
function take(st, log) { for (const e of st.events) if (e.k === 'clear' || e.k === 'gift') log.push(e); st.events.length = 0; }
function fell(st, pick, log) { st.enemies = st.enemies.filter(e => !pick(e)); LG.step(st, LG.DT); hold(st); take(st, log); }
const gifts = log => log.filter(e => e.k === 'gift').length, clears = log => log.filter(e => e.k === 'clear').map(e => e.n);
// calls `n` waves on top of each other; returns one picker per wave
function pile(st, n, log) {
  const at = [];
  for (let i = 0; i < n; i++) { at.push(st.nextId); assert.ok(LG.callWave(st).ok); out(st, log); }
  at.push(Infinity);
  return at.slice(0, n).map((a, i) => e => e.id >= a && e.id < at[i + 1]);
}

test('one wave at a time: one lantern and its gold, as before', () => {
  const st = garden(), log = [];
  for (let n = 1; n <= 3; n++) { pile(st, 1, log); const g = st.gold; fell(st, () => true, log); assert.strictEqual(st.gold - g, clearGold(n)); }
  assert.strictEqual(gifts(log), 3); assert.deepStrictEqual(clears(log), [1, 2, 3]); assert.strictEqual(st.hand.length, 3);
});
test('the next wave called with shadows still out: a lantern for each wave, the first as soon as its own shadows are gone', () => {
  const st = garden(), log = [], [a, b] = pile(st, 2, log);
  assert.strictEqual(gifts(log), 0, 'nothing before a wave is over');
  let g = st.gold; fell(st, a, log);
  assert.deepStrictEqual([gifts(log), clears(log), st.gold - g], [1, [1], clearGold(1)]); assert.ok(st.enemies.length > 0, 'wave 2 is still walking');
  g = st.gold; fell(st, b, log);
  assert.deepStrictEqual([gifts(log), clears(log), st.gold - g], [2, [1, 2], clearGold(2)]);
  for (let i = 0; i < 120; i++) { LG.step(st, LG.DT); take(st, log); }
  assert.strictEqual(gifts(log), 2, 'and never twice');
});
test('five waves on top of each other, all gone at once: five lanterns; three foxes bring fifteen', () => {
  for (const foxes of [1, 3]) {
    const st = garden({ foxes }), log = []; pile(st, 5, log);
    const g = st.gold; fell(st, () => true, log);
    assert.strictEqual(gifts(log), 5 * foxes); assert.strictEqual(st.hand.length, 5 * foxes);
    assert.deepStrictEqual(clears(log), [1, 2, 3, 4, 5]); assert.strictEqual(st.gold - g, [1, 2, 3, 4, 5].reduce((s, n) => s + clearGold(n), 0));
  }
});
test('a later wave that falls first waits for the one before it, then both pay', () => {
  const st = garden(), log = [], [a, b] = pile(st, 2, log);
  fell(st, b, log); assert.strictEqual(gifts(log), 0);
  fell(st, a, log); assert.deepStrictEqual([gifts(log), clears(log)], [2, [1, 2]]);
});
test('a wave can finish while the next one is still coming out', () => {
  const st = garden(), log = [], [a] = pile(st, 1, log), last = st.nextId;
  LG.callWave(st); for (let i = 0; i < 40; i++) { LG.step(st, LG.DT); hold(st); take(st, log); }
  assert.ok(st.queue.length > 0 && a({ id: last - 1 }));
  fell(st, e => e.id < last, log);
  assert.deepStrictEqual([gifts(log), clears(log)], [1, [1]]); assert.ok(st.queue.length > 0);
  fell(st, () => true, log); assert.strictEqual(gifts(log), 1, 'wave 2 is not over while shadows are still due');
});
test('the small ones from a splitting shadow and a lord\'s helpers belong to the wave they came from', () => {
  const st = garden(), log = [], [a, b] = pile(st, 2, log);
  for (const [type, act] of [['split', e => LG.damage(st, e, 1e15, { pierce: true })], ['lord', e => { e.summonCd = 0; LG.step(st, LG.DT); take(st, log); st.enemies = st.enemies.filter(x => x !== e); }]]) {
    const old = st.enemies.find(a), p = LG.spawnEnemy(st, type, 0, 1, 2); p.w = old.w; p.speed = 0;
    const from = st.nextId; act(p); const kids = st.enemies.filter(e => e.id >= from);
    assert.ok(kids.length >= 2, type); kids.forEach(e => assert.strictEqual(e.w, old.w, type));
  }
  fell(st, e => a(e), log); assert.strictEqual(gifts(log), 0, 'its small ones are still out');
  fell(st, e => !b(e) || e.type === 'mite', log); fell(st, e => e.w === 1, log); assert.strictEqual(gifts(log), 1);
});
test('the last waves of a stage called together: every lantern comes and goes along to the next stage, one win', () => {
  const st = garden(), log = [], total = LG.totalWaves(st); st.wave = st.rewarded = total - 3;
  let wins = 0; const ws = pile(st, 3, log);
  fell(st, ws[2], log); assert.strictEqual(st.result, null, 'not won while older shadows are out');
  st.enemies = []; LG.step(st, LG.DT); wins = st.events.filter(e => e.k === 'win').length; take(st, log);
  assert.strictEqual(st.result, 'win'); assert.strictEqual(wins, 1); assert.strictEqual(gifts(log), 3);
  assert.strictEqual(LG.chainCarry(st).bag.length, 4, 'the fox and its three lanterns');
});
test('leaving and coming back with lanterns still to come: the same ones come, once', () => {
  const st = garden({ foxes: 2 }), log = [], [a] = pile(st, 3, log); fell(st, a, log);
  const back = LG.deserialize(LG.serialize(st)), log2 = [];
  fell(st, () => true, log); fell(back, () => true, log2);
  assert.strictEqual(gifts(log2), 4); assert.deepStrictEqual(back.hand, st.hand); assert.strictEqual(back.hand.length, 6);
  const again = LG.deserialize(LG.serialize(back)), log3 = []; for (let i = 0; i < 60; i++) LG.step(again, LG.DT); take(again, log3);
  assert.strictEqual(gifts(log3), 0);
});
test('an adventure saved in the middle by the version before this: nothing is paid early, everything when the path is clear', () => {
  const st = garden(), log = []; pile(st, 3, log);
  const old = JSON.parse(LG.serialize(st)); old.enemies.forEach(e => { delete e.w; });
  const back = LG.deserialize(JSON.stringify(old)), log2 = []; LG.step(back, LG.DT); take(back, log2);
  assert.strictEqual(gifts(log2), 0);
  fell(back, () => true, log2); assert.deepStrictEqual([gifts(log2), clears(log2)], [3, [1, 2, 3]]);
});
test("today's and this week's runs pay exactly as before, so their codes still replay", () => {
  for (const st of [LG.dailyGame(20261225, 9), LG.weeklyGame(202652, 9)]) {
    st.lives = 1e6; const log = []; pile(st, 3, log);
    assert.ok(st.enemies.every(e => !('w' in e)));
    fell(st, () => true, log); assert.deepStrictEqual(clears(log), [3]);
  }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
