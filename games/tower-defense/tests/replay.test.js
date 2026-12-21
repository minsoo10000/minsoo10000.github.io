// Tests for the replay features of rules 2: tower combos, weekly rules, LG2 share codes,
// the result-screen report and save schema 3. Run: node tests/replay.test.js (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');
const LGS = require('../src/save.js');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
// first buildable tiles of a map, in reading order
function tiles(map, n) {
  const out = [];
  for (let y = 0; y < LG.ROWS && out.length < n; y++)
    for (let x = 0; x < LG.COLS && out.length < n; x++) if (LG.isBuildable(map, x, y)) out.push([x, y]);
  return out;
}
// two buildable tiles next to each other
function pair(map) {
  const t = tiles(map, 200);
  for (const a of t) for (const b of t) if ((a[0] !== b[0] || a[1] !== b[1]) && Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1) return [a, b];
  throw new Error('no adjacent tiles');
}
function rich(opts) { const st = LG.createGame(0, Object.assign({ endless: true, seed: 5 }, opts)); st.gold = 99999; st.allowed = LG.TOWER_ORDER.slice(); return st; }

console.log('save schema 3');
test('a schema-2 save gains weekly, codex and shake and keeps its data', () => {
  const d = LGS.migrate({ schema: 2, stars: { 0: 3 }, daily: { 20261218: { best: 9 } }, sound: true });
  assert.strictEqual(d.schema, LGS.SCHEMA);
  assert.deepStrictEqual(d.weekly, {});
  assert.deepStrictEqual(d.codex, {});
  assert.strictEqual(d.shake, true);
  assert.deepStrictEqual(d.stars, { 0: 3 });
  assert.strictEqual(d.daily[20261218].best, 9);
});
test('the launch v1 save reaches the current schema in one go', () => {
  const d = LGS.migrate(fx('save-v1.json'));
  assert.strictEqual(d.schema, LGS.SCHEMA);
  assert.deepStrictEqual(d.codex, {});
  assert.strictEqual(d.futureField, 'keep me');
});
test('missing auto preference waits for opt-in, and explicit on/off choices are kept', () => {
  assert.strictEqual(LGS.migrate({ schema: 3, sound: true }).autoWave, false);
  assert.strictEqual(LGS.migrate(fx('save-v1.json')).autoWave, false);
  assert.strictEqual(LGS.migrate({ schema: 4, autoWave: false }).autoWave, false);
  assert.strictEqual(LGS.migrate({ schema: 4, autoWave: true }).autoWave, true);
  assert.strictEqual(LGS.defaults().autoWave, false);
});
test('old weekly records are trimmed to two years', () => {
  const d = LGS.defaults(); for (let i = 0; i < 150; i++) d.weekly[200001 + i] = { best: i };
  LGS.trimDaily(d);
  assert.ok(Object.keys(d.weekly).length <= 104);
});

console.log('combos');
test('frost next to spark gives the spark a chill and is found once', () => {
  const st = rich(); const [a, b] = pair(st.map);
  LG.build(st, 'spark', a[0], a[1]); LG.build(st, 'frost', b[0], b[1]);
  const spark = LG.towerAt(st, a[0], a[1]);
  assert.ok(spark.fx && spark.fx.chill > 0, 'spark is chilled');
  assert.deepStrictEqual(st.found, ['steam']);
  assert.strictEqual(st.events.filter(e => e.k === 'combo').length, 1);
  assert.deepStrictEqual(LG.towerCombos(st, spark), ['steam']);
});
test('selling a tower removes its combo but the find is kept', () => {
  const st = rich(); const [a, b] = pair(st.map);
  LG.build(st, 'spark', a[0], a[1]); LG.build(st, 'frost', b[0], b[1]);
  LG.sell(st, LG.towerAt(st, b[0], b[1]).id);
  assert.strictEqual(LG.towerAt(st, a[0], a[1]).fx, null);
  assert.deepStrictEqual(st.links, []);
  assert.deepStrictEqual(st.found, ['steam']);
});
test('the build panel preview names the combo a tile would make', () => {
  const st = rich(); const [a, b] = pair(st.map);
  LG.build(st, 'mortar', a[0], a[1]);
  assert.deepStrictEqual(LG.combosAt(st, 'frost', b[0], b[1]), ['icenut']);
});
test('rules 1 (old runs and LG1 codes) never make combos', () => {
  const st = rich({ rules: 1 }); const [a, b] = pair(st.map);
  LG.build(st, 'spark', a[0], a[1]); LG.build(st, 'frost', b[0], b[1]);
  assert.ok(!LG.towerAt(st, a[0], a[1]).fx);
  assert.deepStrictEqual(st.found, []);
  assert.deepStrictEqual(LG.combosAt(st, 'frost', b[0], b[1]), []);
});
test('an old saved run without a rules field loads as rules 1', () => {
  const st = rich(); const s = JSON.parse(LG.serialize(st)); delete s.rules;
  assert.strictEqual(LG.deserialize(JSON.stringify(s)).rules, 1);
});
test('combo effects survive save and load', () => {
  const st = rich(); const [a, b] = pair(st.map);
  LG.build(st, 'spark', a[0], a[1]); LG.build(st, 'frost', b[0], b[1]);
  const back = LG.deserialize(LG.serialize(st));
  assert.deepStrictEqual(LG.towerAt(back, a[0], a[1]).fx, LG.towerAt(st, a[0], a[1]).fx);
  assert.deepStrictEqual(back.links, st.links);
});
test('the bonfire combo is capped', () => {
  const st = rich(); const t = tiles(st.map, 200);
  const c = t.find(p => t.filter(q => Math.abs(q[0] - p[0]) <= 1 && Math.abs(q[1] - p[1]) <= 1).length >= 5);
  t.filter(q => Math.abs(q[0] - c[0]) <= 1 && Math.abs(q[1] - c[1]) <= 1).forEach(q => LG.build(st, 'spark', q[0], q[1]));
  st.towers.forEach(tw => assert.ok(!tw.fx || tw.fx.dmg <= 1.06 + 1e-9, 'dmg ' + (tw.fx && tw.fx.dmg)));
});
test('every combo uses real towers and has a Korean description', () => {
  assert.strictEqual(LG.COMBOS.length, 9);
  LG.COMBOS.forEach(c => { assert.ok(LG.TOWERS[c.a] && LG.TOWERS[c.b], c.id); assert.ok(c.name && c.desc, c.id); });
});

console.log('weekly rule');
test('week keys follow ISO weeks, Monday first', () => {
  const k = (y, m, d) => LG.weekKey(new Date(y, m - 1, d));
  assert.strictEqual(k(2026, 12, 18), 202651);
  assert.strictEqual(k(2027, 1, 1), 202653);
  assert.strictEqual(k(2027, 1, 4), 202701);
  assert.strictEqual(k(2024, 12, 30), 202501);
  assert.strictEqual(k(2040, 2, 29), 204009);
  assert.ok(LG.validWeekKey(202653) && !LG.validWeekKey(202654) && !LG.validWeekKey(202600) && !LG.validWeekKey('abc'));
});
test('every week from now to 2040 has a playable rule', () => {
  for (let y = 2026; y <= 2040; y++) for (let w = 1; w <= 52; w++) {
    const r = LG.weeklyRule(y * 100 + w);
    assert.ok(LG.MAPS[r.map] && r.mod && r.mod.mut, y * 100 + w);
  }
});
test('weekly rules are frozen (snapshot)', () => {
  const snap = JSON.parse(fx('rules-snapshot.json'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(LG.weeklyRule(202651))), snap.weeklyRule202651);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(LG.weeklyRule(204009))), snap.weeklyRule204009);
  assert.deepStrictEqual(LG.COMBOS.map(c => ({ id: c.id, a: c.a, b: c.b, fx: c.fx, cap: c.cap || null })), snap.combos);
});
test('mutators change gold, lives, counts, bounty and range', () => {
  const m = id => LG.WEEK_MODS.find(x => x.id === id).mut;
  const base = LG.createGame(0, { endless: true, seed: 1 });
  assert.strictEqual(LG.createGame(0, { endless: true, seed: 1, mut: m('glass') }).lives, 5);
  assert.strictEqual(LG.createGame(0, { endless: true, seed: 1, mut: m('glass') }).gold, base.gold + 250);
  const sw = LG.createGame(0, { endless: true, seed: 1, mut: m('swarm') }); LG.callWave(sw);
  const nb = LG.createGame(0, { endless: true, seed: 1 }); LG.callWave(nb);
  assert.ok(sw.queue.length > nb.queue.length, 'swarm sends more');
  const fog = rich({ mut: m('fog') }); const t = tiles(fog.map, 1)[0]; LG.build(fog, 'needle', t[0], t[1]);
  const tw = LG.towerAt(fog, t[0], t[1]);
  assert.ok(Math.abs(LG.effLv(fog, tw).range - LG.TOWERS.needle.levels[0].range * 0.85) < 1e-9);
});

test('rules-2 endless, daily and weekly runs open with 3 gentle waves', () => {
  const hard = ['shell', 'mender', 'split', 'brute', 'lord'];
  for (const st of [LG.weeklyGame(202746), LG.dailyGame(20271022), LG.createGame(2, { endless: true, seed: 8 })])
    for (let n = 1; n <= 3; n++) { st.wave = n - 1; LG.callWave(st); assert.ok(!st.queue.some(q => hard.includes(q.type)), 'wave ' + n); st.queue.length = 0; }
});
test('rules-2 campaign enemies have 10% more health; rules 1 and endless unchanged', () => {
  const r1 = LG.createGame(3, { rules: 1 }), r2 = LG.createGame(3, {}), e = LG.createGame(3, { endless: true });
  assert.ok(Math.abs(LG.hpScale(r2, 4) / LG.hpScale(r1, 4) - 1.1) < 1e-9);
  assert.strictEqual(LG.hpScale(e, 4), LG.hpScale(LG.createGame(3, { endless: true, rules: 1 }), 4));
});

console.log('LG2 share codes');
const dailyCode = fx('share-lg2-daily-20261219.txt').trim();
const weeklyCode = fx('share-lg2-weekly-202651.txt').trim();
test('a saved LG2 daily code still verifies', () => {
  const v = LG.verifyShare(dailyCode);
  assert.ok(v.ok, JSON.stringify({ s: v.score, c: v.claimed }));
  assert.strictEqual(v.kind, 'd'); assert.strictEqual(v.rules, 2); assert.strictEqual(v.day, 20261219);
});
test('a saved LG2 weekly code still verifies', () => {
  const v = LG.verifyShare(weeklyCode);
  assert.ok(v.ok, JSON.stringify({ s: v.score, c: v.claimed }));
  assert.strictEqual(v.kind, 'w'); assert.strictEqual(v.week, 202651); assert.strictEqual(v.rule.mod.id, 'glass');
});
test('the LG1 launch code still verifies under rules 1', () => {
  const v = LG.verifyShare(fx('share-20261218.txt').trim());
  assert.ok(v.ok); assert.strictEqual(v.rules, 1);
});
test('a raised score is rejected even with a fixed check', () => {
  const p = weeklyCode.split('-'); p[2] = String(+p[2] + 50);
  const body = p.slice(0, -1).join('-');
  // rebuild the check so only the re-simulation can catch it
  const forged = body + '-' + (LG.hashSeed(body) >>> 0).toString(36);
  const v = LG.verifyShare(forged);
  assert.ok(!v.ok, 'forged score passed');
});
test('a broken check or a bad week is rejected', () => {
  assert.strictEqual(LG.verifyShare(weeklyCode.slice(0, -1) + 'z').ok, false);
  assert.strictEqual(LG.parseShare(weeklyCode.replace('w202651', 'w202699')), null);
});
test('a rules-2 daily run still makes an LG2 code (new runs make LG3, see daily-map tests)', () => {
  const st = LG.dailyGame(20261218, 2); st.log.push([0, 'c']);
  assert.ok(/^LG2-d20261218-/.test(LG.shareCode(st)));
  assert.ok(/^LG1-20261218-/.test(LG.shareCode(Object.assign(LG.dailyGame(20261218, 1), { log: [[0, 'c']] }))));
});

console.log('result screen report');
test('runReport names the leak and the worst wave', () => {
  const st = LG.createGame(0, { seed: 3 });
  for (let i = 0; i < 60 * 60 * 6 && !st.result; i++) { if (!st.enemies.length && !st.queue.length && LG.canCallWave(st)) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const r = LG.runReport(st);
  assert.strictEqual(st.result, 'lose');
  assert.ok(r.topLeak && LG.ENEMIES[r.topLeak], 'top leak type');
  assert.ok(r.worstWave >= 1 && r.worstWaveN >= 1);
  assert.strictEqual(r.lostLives, st.maxLives);
  assert.ok(r.left >= 1);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
