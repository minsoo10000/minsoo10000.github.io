// Tests for the random-lantern rules (rules 4): summon, pity, merge with no top star, recipes and their level gates,
// endless kind upgrades (milestones, great success, 1-of-3 picks), carry-over, light shards and permanent upgrades,
// LG4 share codes, save schema 4 and extreme values. Run: node tests/random.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const LGS = require('../src/save.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
const first = () => LG.createGame(LG.stageAt(0), { seed: 7, rules: 4 });
const free = st => { for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y)) return [x, y]; return null; };

console.log('summon');
test('a summon costs gold, gives a base lantern and is the same for the same seed', () => {
  const a = first(), b = first();
  a.gold = b.gold = 10000;
  const c0 = LG.summonCost(a);
  const ra = LG.summon(a), rb = LG.summon(b);
  assert.ok(ra.ok && rb.ok);
  assert.strictEqual(a.gold, 10000 - c0);
  assert.deepStrictEqual(a.hand, b.hand);
  assert.ok(!LG.TOWERS[a.hand[0].t].special && a.allowed.indexOf(a.hand[0].t) >= 0);
  assert.ok(LG.summonCost(a) > c0, 'each summon costs a little more');
});
test('summon cost keeps growing and stays finite after a million summons', () => {
  const st = first(); st.summons = 1e6;
  const c = LG.summonCost(st);
  assert.ok(Number.isFinite(c) && c > 1e5);
});
test('every 10th summon is at least two stars, and the counter says when', () => {
  const st = first(); st.gold = 1e9;
  for (let i = 1; i <= 30; i++) {
    const left = LG.pityLeft(st);
    const r = LG.summon(st);
    if (i % LG.PITY === 0) { assert.ok(r.item.g >= 2, 'summon ' + i); assert.strictEqual(left, 1); }
  }
  const evs = st.events.filter(e => e.k === 'draw');
  assert.strictEqual(evs.length, 30);
  assert.strictEqual(evs.filter(e => e.pity).length, 3);
  assert.ok(evs.every(e => e.type && e.g >= 1), 'draw events carry kind and stars');
});
test('the summon event does not clash with the lord summoning minions', () => {
  const st = first(); st.gold = 1e4; LG.summon(st);
  assert.ok(st.events.every(e => e.k !== 'summon'));
});

console.log('placing and merging');
test('place from the hand, then a twin merges into one more star, with no top', () => {
  const st = first();
  const [x, y] = free(st);
  st.hand.push({ t: 'spark', g: 1, s: 40 });
  assert.ok(LG.place(st, 0, x, y).ok);
  let g = 1;
  for (let k = 0; k < 40; k++) {
    st.hand.push({ t: 'spark', g: g, s: 40 });
    const r = LG.place(st, 0, x, y);
    assert.ok(r.ok && r.merged && r.merged.merge, 'merge ' + k);
    g++;
  }
  assert.strictEqual(st.towers.length, 1);
  assert.strictEqual(st.towers[0].g, 41);
  assert.ok(Number.isFinite(LG.effLv(st, st.towers[0]).dmg), 'damage stays a number at ★41');
});
test('different stars or unrelated kinds do not merge', () => {
  const st = first();
  assert.strictEqual(LG.mergeResult({ t: 'spark', g: 1 }, { t: 'spark', g: 2 }, st), null);
  assert.strictEqual(LG.mergeResult({ t: 'spark', g: 2 }, { t: 'needle', g: 2 }, st), null);
  const [x, y] = free(st);
  st.hand.push({ t: 'spark', g: 1, s: 40 }, { t: 'spark', g: 2, s: 40 });
  LG.place(st, 0, x, y);
  assert.strictEqual(LG.canPlace(st, 0, x, y), 'nomerge');
});
test('a recipe makes a special lantern and is remembered once', () => {
  const st = first();
  const r = LG.RECIPES.find(q => !q.gate);
  st.allowed = Array.from(new Set(st.allowed.concat([r.a, r.b])));
  const [x, y] = free(st);
  st.hand.push({ t: r.a, g: 2, s: 80 }, { t: r.b, g: 2, s: 80 });
  LG.place(st, 0, x, y);
  const res = LG.place(st, 0, x, y);
  assert.ok(res.ok && res.merged.recipe === r.id);
  assert.strictEqual(st.towers[0].type, r.out);
  assert.strictEqual(st.towers[0].g, 2);
  assert.deepStrictEqual(st.recipes, [r.id]);
  assert.ok(st.events.some(e => e.k === 'recipe' && e.id === r.id));
});
test('gated recipes open only when both kinds reach the level', () => {
  const st = first();
  const r = LG.RECIPES.find(q => q.gate >= 5);
  assert.strictEqual(LG.mergeResult({ t: r.a, g: 1 }, { t: r.b, g: 1 }, st), null);
  st.kup[r.a] = r.gate; st.pv++;
  assert.strictEqual(LG.mergeResult({ t: r.a, g: 1 }, { t: r.b, g: 1 }, st), null);
  st.kup[r.b] = r.gate; st.pv++;
  assert.ok(LG.mergeResult({ t: r.a, g: 1 }, { t: r.b, g: 1 }, st));
  assert.ok(LG.RECIPES.every(q => LG.TOWERS[q.out] && LG.TOWERS[q.out].special), 'every recipe makes a special lantern');
});
test('move a lantern and sell one from the hand', () => {
  const st = first();
  const [x, y] = free(st);
  st.hand.push({ t: 'spark', g: 1, s: 40 }, { t: 'spark', g: 1, s: 50 });
  const t = LG.place(st, 0, x, y).tower;
  const g0 = st.gold;
  assert.ok(LG.sellHand(st, 0).ok);
  assert.strictEqual(st.gold, g0 + 35);
  st.hand.length = 0;
  let to = null;
  for (let yy = 0; yy < LG.ROWS && !to; yy++) for (let xx = 0; xx < LG.COLS && !to; xx++) if ((xx !== x || yy !== y) && LG.isBuildable(st.map, xx, yy)) to = [xx, yy];
  assert.ok(LG.move(st, t.id, to[0], to[1]).ok);
  assert.ok(LG.towerAt(st, to[0], to[1]));
});

console.log('merging in the hand');
test('two twins waiting in the hand merge into one more star without touching the field', () => {
  const st = first(); st.hand = [{ t: 'spark', g: 2, s: 40 }, { t: 'needle', g: 1, s: 20 }, { t: 'spark', g: 2, s: 50 }];
  assert.strictEqual(LG.canMergeHand(st, 0, 1), 'nomerge');
  const r = LG.mergeHand(st, 0, 2);
  assert.ok(r.ok && r.index === 1);
  assert.deepStrictEqual(st.hand, [{ t: 'needle', g: 1, s: 20 }, { t: 'spark', g: 3, s: 90 }]);
  assert.strictEqual(st.towers.length, 0);
  assert.ok(st.events.some(e => e.k === 'merge' && e.hand && e.g === 3));
});
test('a recipe works in the hand too and goes in the recipe book once', () => {
  const st = first(); st.hand = [{ t: 'spark', g: 1, s: 20 }, { t: 'frost', g: 1, s: 20 }, { t: 'frost', g: 1, s: 20 }, { t: 'spark', g: 1, s: 20 }];
  assert.ok(LG.mergeHand(st, 1, 0).ok);
  assert.strictEqual(st.hand[0].t, 'ember');
  assert.ok(LG.mergeHand(st, 2, 1).ok);
  assert.deepStrictEqual(st.recipes, ['r-ember']);
  assert.strictEqual(st.events.filter(e => e.k === 'recipe').length, 1);
});
test('a hand merge is in the replay: a daily with one checks out', () => {
  const day = 20261219, st = LG.dailyGame(day, 4);
  st.gold = 1e6;
  let i = 0; while (i++ < 40) { LG.summon(st); const h = st.hand; let done = false;
    for (let a = 0; a < h.length && !done; a++) for (let b = 0; b < h.length && !done; b++) if (a !== b && LG.canMergeHand(st, a, b) === null) { LG.mergeHand(st, a, b); done = true; }
    if (st.log.some(m => m[1] === 'h')) break; }
  assert.ok(st.log.some(m => m[1] === 'h'), 'made a hand merge');
  const [x, y] = free(st); LG.place(st, 0, x, y);
  let g = 0;
  while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const v = LG.verifyShare(LG.shareCode(st));
  assert.ok(v.ok, JSON.stringify(v));
});

console.log('kind upgrades');
test('upgrades never fail, sometimes jump two levels, and have no cap', () => {
  const st = first(); st.gold = 1e15;
  let greats = 0, last = 0;
  for (let i = 0; i < 400; i++) {
    const r = LG.kindUpgrade(st, 'spark');
    assert.ok(r.ok);
    assert.ok(r.lvl === last + 1 || r.lvl === last + 2);
    if (r.great) greats++;
    last = r.lvl;
  }
  assert.ok(greats > 10 && greats < 90, 'great successes about 10%: ' + greats);
  assert.ok(st.kup.spark > 400);
  assert.ok(Number.isFinite(LG.kindDmg(st, 'spark')) && LG.kindDmg(st, 'spark') > 100);
});
test('each upgrade reports damage before and after and makes every lantern of the kind fire', () => {
  const st = first(); st.gold = 1e6;
  const [x, y] = free(st);
  st.hand.push({ t: 'spark', g: 1, s: 40 }); LG.place(st, 0, x, y);
  st.towers[0].cd = 5; st.events.length = 0;
  LG.kindUpgrade(st, 'spark');
  const e = st.events.find(q => q.k === 'kup');
  assert.ok(e && e.after > e.before, 'damage grows');
  assert.strictEqual(st.towers[0].cd, 0);
  assert.ok(st.events.some(q => q.k === 'kupfx'));
});
test('a milestone every 5 levels names an ability, and every 10 asks for a pick of 3', () => {
  const st = first(); st.gold = 1e9;
  const seen = [];
  while (st.kup.frost === undefined || st.kup.frost < 30) { st.events.length = 0; LG.kindUpgrade(st, 'frost'); const e = st.events.find(q => q.k === 'kup'); if (e.ms) seen.push([e.ms, e.ab]); }
  assert.ok(seen.length >= 5, 'milestones seen: ' + JSON.stringify(seen));
  seen.filter(s => s[0] <= 30).forEach(s => assert.strictEqual(s[1], LG.KUP_ABIL.frost[s[0] / 5 - 1][0]));
  assert.ok(LG.kupPicks(st, 'frost') >= 3);
  assert.ok(LG.pickBranch(st, 'frost', 0).ok && LG.pickBranch(st, 'frost', 2).ok);
  assert.ok(!LG.pickBranch(st, 'frost', 9).ok, 'only three choices');
  assert.strictEqual(LG.nextMilestone(31), 35);
  assert.ok(LG.kupTitle(10) !== LG.kupTitle(0) && LG.kupTitle(50).indexOf('★1') === 0, 'titles grow and become stars past Lv50');
});

console.log('the adventure');
test('a cleared stage carries every lantern, the gold and the upgrades', () => {
  const st = first(); st.gold = 1e5;
  LG.kindUpgrade(st, 'spark'); LG.kindUpgrade(st, 'spark');
  const [x, y] = free(st);
  st.hand.push({ t: 'spark', g: 3, s: 200 }); LG.place(st, 0, x, y);
  st.hand.push({ t: 'needle', g: 1, s: 40 });
  const c = LG.chainCarry(st);
  assert.strictEqual(c.n, 1);
  assert.strictEqual(c.bag.length, 2);
  assert.strictEqual(c.bag[0].g, 3, 'strongest first');
  assert.strictEqual(c.kup.spark, st.kup.spark);
  const nx = LG.createGame(LG.nextStage(st.map), { seed: 1, rules: 4, chain: c });
  assert.strictEqual(nx.chain, 1);
  assert.strictEqual(nx.hand.length, 2);
  assert.strictEqual(nx.kup.spark, st.kup.spark);
  assert.ok(nx.gold >= c.gold);
});
test('light shards grow with distance and never run out; permanent upgrades have no cap', () => {
  assert.strictEqual(LG.runShards(0), 0);
  assert.strictEqual(LG.runShards(15), 440);
  assert.strictEqual(LG.runShards(60), 2880);
  for (let n = 1; n < 500; n++) assert.ok(LG.runShards(n) > LG.runShards(n - 1));
  assert.ok(Number.isFinite(LG.runShards(1e9)));
  assert.deepStrictEqual([0, 1, 2, 3].map(LG.metaCost), [8, 12, 16, 20]);
  assert.ok(Number.isFinite(LG.metaCost(1e9)));
  const strong = LG.createGame(LG.stageAt(0), { seed: 3, rules: 4, meta: { pow: 1e6, gold: 1e6, life: 1e6, luck: 1e6, bounty: 1e6 } });
  assert.ok(Number.isFinite(strong.gold) && Number.isFinite(strong.lives) && strong.lives > 20);
  strong.gold = 1e9; LG.summon(strong);
  assert.ok(strong.hand[0].g >= 1);
});
test('chapters never run out: stage 1000-5 is a real map with finite health', () => {
  const st = LG.createGame('s1000-5', { seed: 2, rules: 4 });
  assert.ok(st && !st.result);
  assert.strictEqual(LG.nextStage('s1000-10'), 's1001-1');
});

console.log('share codes and saves');
test('a rules-4 daily run makes an LG4 code that checks out, and a tampered one does not', () => {
  const day = 20261218, st = LG.dailyGame(day, 4);
  st.gold = 5000;
  LG.summon(st); LG.summon(st); LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y);
  LG.kindUpgrade(st, st.allowed.find(k => !LG.TOWERS[k].special));
  let g = 0;
  while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const code = LG.shareCode(st);
  assert.ok(/^LG4-d20261218-\d+-/.test(code), code);
  const v = LG.verifyShare(code);
  assert.ok(v.ok && v.rules === 4, JSON.stringify(v));
  const parts = code.split('-'); parts[2] = String(+parts[2] + 5);
  assert.ok(!LG.verifyShare(parts.join('-')).ok);
});
test('schema 3 saves gain shards, permanent upgrades, a run slot and a recipe book', () => {
  const d = LGS.migrate({ schema: 3, stars: { 0: 3 }, cleared: { 0: true, 's1-2': true }, weekly: {}, codex: { steam: 20261201 } });
  assert.strictEqual(d.schema, 4);
  assert.strictEqual(d.shards, 0);
  assert.deepStrictEqual(d.meta, {});
  assert.strictEqual(d.run, null);
  assert.strictEqual(d.bestStage, -1);
  assert.deepStrictEqual(d.recipes, {});
  assert.strictEqual(d.codex.steam, 20261201, 'old data kept');
});
test('broken or huge numbers in a save are made safe', () => {
  const d = LGS.migrate({ schema: 4, shards: -5, meta: { pow: 'x', gold: 1e300, luck: -1, life: 2.7 } });
  assert.strictEqual(d.shards, 0);
  assert.deepStrictEqual(d.meta, { pow: 0, gold: 1e300, luck: 0, life: 2 });
  const e = LGS.migrate({ schema: 4, shards: Infinity });
  assert.ok(Number.isFinite(e.shards));
});
test('a run saved in the middle of a stage comes back the same', () => {
  const st = first(); st.gold = 9999;
  LG.summon(st); LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y);
  LG.kindUpgrade(st, 'spark'); LG.callWave(st);
  for (let i = 0; i < 300; i++) LG.step(st, LG.DT);
  const back = LG.deserialize(LG.serialize(st));
  for (let i = 0; i < 600; i++) { LG.step(st, LG.DT); LG.step(back, LG.DT); }
  assert.strictEqual(back.gold, st.gold);
  assert.strictEqual(back.stats.kills, st.stats.kills);
  assert.deepStrictEqual(back.kup, st.kup);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
