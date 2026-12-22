// Rules 13, wonder lanterns: recipes drawn for every adventure, a page after each stage, and twelve lanterns that each
// change the fight. Older rules must not notice any of it. Run: node tests/wonder.test.js
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } }
const game = (o = {}) => LG.createGame(o.map || LG.stageAt(2), Object.assign({ seed: 5, rules: 13, chain: Object.assign({ n: 0, gold: 0, lives: 0, bag: [] }, o.chain) }, o.opts));
function put(st, t, g) { st.hand.push({ t, g, s: 0 }); const a = LG.autoTile(st, t, g); return LG.place(st, st.hand.length - 1, a.x, a.y).tower; }
function run(st, sec, on) { for (let i = 0; i < sec * 60 && !st.result; i++) { LG.step(st, LG.DT); if (on) st.events.forEach(on); st.events.length = 0; } }
function wave(st, n, mul) { st.lives = st.maxLives = 1e6; st.hpMul = mul || 1; st.wave = st.rewarded = n - 1; LG.callWave(st); }

test('recipes: three known, every first kind used once among them, twelve different results, new every adventure', () => {
  const seen = new Set();
  for (let s = 1; s < 60; s++) {
    const rb = LG.drawRecipes(s * 977);
    assert.strictEqual(rb.length, 12); assert.strictEqual(new Set(rb.map(r => r.out)).size, 12);
    assert.strictEqual(new Set(rb.map(r => [r.a, r.b].sort().join())).size, 12, 'every pair is its own recipe');
    const on = rb.filter(r => r.on); assert.strictEqual(on.length, 3);
    assert.deepStrictEqual(on.flatMap(r => [r.a, r.b]).sort(), LG.TOWER_ORDER.slice().sort());
    seen.add(on.map(r => r.a + r.b + r.out).sort().join());
  }
  assert.ok(seen.size > 50, 'almost every adventure starts differently');
  assert.deepStrictEqual(LG.drawRecipes(42), LG.drawRecipes(42));
});
test('merging: both parts at two stars or more, the higher star stays, parts and twins feed it, older rules unchanged', () => {
  const st = game(), r = LG.knownRecipes(st)[0], M = (a, b) => LG.mergeResult(a, b, st);
  assert.strictEqual(M({ t: r.a, g: 1 }, { t: r.b, g: 4 }), null);
  assert.deepStrictEqual([M({ t: r.a, g: 2 }, { t: r.b, g: 5 }).t, M({ t: r.a, g: 2 }, { t: r.b, g: 5 }).g], [r.out, 5]);
  assert.strictEqual(M({ t: r.out, g: 3 }, { t: r.a, g: 3 }).g, 4);
  assert.strictEqual(M({ t: r.out, g: 3 }, { t: r.a, g: 2 }), null);
  assert.strictEqual(M({ t: r.out, g: 3 }, { t: r.out, g: 3 }).g, 4);
  const off = st.rb.find(x => !x.on); assert.strictEqual(M({ t: off.a, g: 3 }, { t: off.b, g: 3 }), null, 'an unknown page does nothing');
  assert.strictEqual(M({ t: 'fox', g: 5 }, { t: 'bell', g: 9 }), null);
  assert.strictEqual(M({ t: 'fox', g: 6 }, { t: 'bell', g: 6 }).legend, 1);
  const old = game({ opts: { rules: 12 } });
  assert.strictEqual(LG.mergeResult({ t: 'spark', g: 1 }, { t: 'frost', g: 1 }, old).t, 'ember');
  assert.ok(!old.rb && !old.pages);
});
test('the first wonder is always within six summons', () => {
  for (let k = 1; k < 80; k++) {
    const st = game({ opts: { seed: k * 31 } }); st.gold = 1e6; const have = {};
    for (let i = 0; i < 6; i++) { const it = LG.summon(st).item; have[it.t] = (have[it.t] || 0) + Math.pow(2, it.g - 1); }
    assert.ok(LG.knownRecipes(st).some(r => have[r.a] >= 2 && have[r.b] >= 2), 'seed ' + k);
  }
});
test('pages: three to pick from after a stage, the pick is known and brings a part, then power when all are known; carried and saved', () => {
  let st = game({ chain: { n: 1, bag: [], rb: ['fox', 'bell', 'honey'], rseed: 99 } });
  assert.strictEqual(st.pages.length, 3); assert.ok(st.pages.every(p => !p.up && ['fox', 'bell', 'honey'].indexOf(p.t) < 0));
  st = LG.deserialize(LG.serialize(st)); assert.strictEqual(st.pages.length, 3, 'still there after a reload');
  const want = st.pages[1].t, r = LG.takePage(st, 1);
  assert.ok(r.ok && st.pages === null && LG.recipe13(st, want).on && st.hand[st.hand.length - 1].t === r.gift && r.g >= 2);
  assert.ok(!LG.takePage(st, 0).ok, 'one pick only');
  const next = LG.chainCarry(st); assert.ok(next.rb.indexOf(want) >= 0 && next.rb.length === 4 && next.rseed === st.rseed);
  const all = game({ chain: { n: 30, bag: [], rb: LG.UNIQUE_ORDER.slice(), rseed: 99 } }); assert.ok(all.pages.every(p => p.up));
  const t = all.pages[0].t, b4 = LG.gradeLv(all, { type: t, g: 3, lvl: 2 }); LG.takePage(all, 0); const af = LG.gradeLv(all, { type: t, g: 3, lvl: 2 });
  assert.ok((af.dmg || af.dpsMax) > (b4.dmg || b4.dpsMax) * 1.35);
});
test('ice jail freezes, and what falls frozen shatters its neighbours', () => {
  const st = game(); put(st, 'icejail', 3); put(st, 'mortar', 5); let frozen = 0, shatter = 0; wave(st, 5, 4);
  for (let i = 0; i < 40 * 60; i++) { LG.step(st, LG.DT); frozen = Math.max(frozen, st.enemies.filter(e => e.frz > 0).length); shatter += st.events.filter(e => e.k === 'shatter').length; st.events.length = 0; }
  assert.ok(frozen >= 1 && shatter >= 1, frozen + ' ' + shatter);
});
test('starfall reaches the whole path; the noon sun too, and it keeps heating', () => {
  const st = game(); const t = put(st, 'starfall', 3); let stars = 0; wave(st, 3); run(st, 14, e => { if (e.k === 'wonder') stars = Math.max(stars, e.n); }); assert.ok(stars >= 5 && t.dealt > 0);
  const s2 = game(); const sun = put(s2, 'bigsun', 3); wave(s2, 3, 60); run(s2, 2.5); const d1 = sun.dealt; run(s2, 2.5); assert.ok(sun.beam && sun.dealt - d1 > d1 * 1.7, 'the second half burns much more: ' + d1 + ' then ' + (sun.dealt - d1));
});
test('bees hatch from fallen shadows and wait for the next wave', () => {
  const st = game(); put(st, 'beequeen', 3); put(st, 'spark', 5); wave(st, 2); run(st, 40); assert.ok(st.shots.filter(s => s.bee).length > 0); assert.strictEqual(st.enemies.length, 0);
});
test('goblin fire runs the path backwards; the whirlpool pulls back; nobody is held forever', () => {
  const st = game(); put(st, 'goblin', 2); wave(st, 2, 50); let seen = 0; run(st, 10); const d = st.walk.length ? st.walk[0].d : -1; run(st, 1); if (d > 0 && st.walk.length) seen = d - st.walk[0].d; assert.ok(seen > 1, 'walks back');
  const s2 = game(); for (let i = 0; i < 5; i++) { put(s2, 'whirl', 2); put(s2, 'icejail', 2); put(s2, 'goblin', 2); } wave(s2, 4, 1e6); run(s2, 150); assert.ok(s2.stats.leaked > 0, 'fifteen control lanterns cannot hold a wave for ever');
});
test('the scythe finishes the weak and keeps its souls through moves, merges and stages', () => {
  const st = game(); const t = put(st, 'reaper', 4); put(st, 'spark', 4); wave(st, 4, 2); run(st, 60); assert.ok(t.sl > 0, 'souls');
  const c = LG.chainCarry(st); assert.strictEqual(c.bag.find(b => b.t === 'reaper').sl, t.sl);
});
test('thorns are planted while resting; the pot doubles gold; the fox brings a lantern; the bell speeds its neighbours', () => {
  const st = game(); put(st, 'thorn', 2); run(st, 12); assert.ok(st.traps.length >= 4);
  const h = game(); put(h, 'honey', 4); put(h, 'spark', 6); wave(h, 5); let jack = 0; run(h, 60, e => { if (e.k === 'jackpot') jack++; }); assert.ok(jack > 0);
  const f = game(); put(f, 'fox', 2); put(f, 'spark', 5); wave(f, 1); run(f, 40); assert.strictEqual(f.hand.length, 1);
  const b = game(); const sp = put(b, 'spark', 3), r0 = LG.effLv(b, sp).rate; b.hand.push({ t: 'bell', g: 3, s: 0 });
  let done = false; for (let x = sp.x - 1; x <= sp.x + 1 && !done; x++) for (let y = sp.y - 1; y <= sp.y + 1 && !done; y++) if (LG.canPlace(b, 0, x, y) === null && !LG.towerAt(b, x, y)) done = LG.place(b, 0, x, y).ok;
  assert.ok(done && LG.effLv(b, sp).rate < r0 * 0.75);
});
test('a fight saved in the middle goes on exactly the same', () => {
  const st = game(); LG.UNIQUE_ORDER.slice(0, 8).forEach(k => put(st, k, 3)); wave(st, 5, 3); run(st, 9);
  const a = LG.deserialize(LG.serialize(st)), b = LG.deserialize(LG.serialize(st)); run(a, 8); run(b, 8);
  assert.strictEqual(LG.fingerprint(a), LG.fingerprint(b)); run(st, 8); assert.strictEqual(LG.fingerprint(st), LG.fingerprint(a));
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
