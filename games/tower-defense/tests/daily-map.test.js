// Tests for rules 3: today's challenge is played on a new map made from the date.
// Run: node tests/daily-map.test.js (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');
const { playGame } = require('../tools/bot.js');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
function days(from, to, step) {
  const out = [];
  for (let d = new Date(from[0], from[1] - 1, from[2]); d <= new Date(to[0], to[1] - 1, to[2]); d.setDate(d.getDate() + (step || 1))) out.push(LG.dayKey(d));
  return out;
}
const ALL = days([2026, 12, 18], [2045, 12, 31]);

console.log("today's map");
test('every day from Dec 2026 to 2045 gets a map that passes every check (no fallback map)', () => {
  const L = LG.GEN_LIMITS;
  for (const day of ALL) {
    const m = LG.getMap('g' + day), s = m.stats;
    assert.ok(m && m.gen && m.tries < 60, day + ' fell back');
    const lim = m.paths.length > 1 ? L.fork : L.single;
    s.lens.forEach(l => assert.ok(l >= lim[0] && l <= lim[1], day + ' path length ' + l));
    assert.ok(s.tiles <= L.tiles && s.build >= L.build && s.near >= L.near, day + ' ' + JSON.stringify(s));
  }
});
test('paths are straight tile runs from the edge of the garden to the lantern, and never touch themselves', () => {
  for (const day of ALL) {
    const m = LG.getMap('g' + day), g = LG.mapGeo('g' + day);
    const goal = m.paths[0][m.paths[0].length - 1];
    m.paths.forEach(wp => {
      const s = wp[0];
      assert.ok(s[1] === -1 || s[0] === -1 || s[0] === LG.COLS, day + ' entry not on an edge');
      assert.deepStrictEqual(wp[wp.length - 1], goal, day + ' paths end at the same lantern');
      for (let i = 1; i < wp.length; i++) assert.ok(wp[i][0] === wp[i - 1][0] || wp[i][1] === wp[i - 1][1], day + ' diagonal step');
    });
    assert.ok(goal[0] >= 0 && goal[0] < LG.COLS && goal[1] >= 0 && goal[1] < LG.ROWS);
    // a path tile has at most 2 path neighbours (3 where two paths meet), so no two stretches run side by side
    let junctions = 0;
    for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (g.grid[y][x] === '#') {
      let n = 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const r = g.grid[y + d[1]]; if (r && r[x + d[0]] === '#') n++; });
      assert.ok(n <= 3, day + ' crowded path at ' + x + ',' + y);
      if (n === 3) junctions++;
    }
    assert.ok(junctions <= m.paths.length - 1, day + ' paths run side by side');
  }
});
test('the same date always makes the same map (frozen snapshot), and days differ', () => {
  const snap = JSON.parse(fx('daily-maps-snapshot.json'));
  for (const d in snap) {
    const m = LG.getMap('g' + d);
    assert.deepStrictEqual({ name: m.name, hpMul: m.hpMul, theme: m.theme, paths: m.paths, deco: m.deco }, snap[d], d);
  }
  const seen = new Set(days([2027, 1, 1], [2027, 12, 31]).map(d => JSON.stringify(LG.getMap('g' + d).paths)));
  assert.ok(seen.size > 300, 'only ' + seen.size + ' different path layouts in 2027');
});
test('map ids: only real dates make a map; campaign maps still work by number', () => {
  assert.strictEqual(LG.getMap('g20270230'), undefined);
  assert.strictEqual(LG.getMap('g2027'), undefined);
  assert.strictEqual(LG.getMap('x20270101'), undefined);
  assert.strictEqual(LG.getMap(0), LG.MAPS[0]);
  assert.strictEqual(LG.getMap(9), undefined);
});

console.log('rules 3 daily');
test("a new daily run is played on that day's map; rules 2 and 1 keep the campaign map", () => {
  const st = LG.dailyGame(20270315);
  assert.strictEqual(st.rules, 3); assert.strictEqual(st.map, 'g20270315');
  for (const r of [1, 2]) assert.strictEqual(typeof LG.dailyGame(20270315, r).map, 'number');
});
test('rules 3 daily always has the spark tower; the mod and the other towers are the same as rules 2', () => {
  for (const day of days([2027, 1, 1], [2040, 12, 31], 5)) {
    const a = LG.dailyRule(day, 2), b = LG.dailyRule(day, 3);
    assert.ok(b.towers.indexOf('spark') >= 0, day);
    assert.deepStrictEqual(b.mod, a.mod); assert.strictEqual(b.seed, a.seed);
    assert.ok(b.towers.filter(t => a.towers.indexOf(t) < 0).length <= 1, day);
  }
});
test('rules 3 daily: wave 10 has two brutes instead of the Shadow Lord; rules 2 and weekly unchanged', () => {
  const st = LG.dailyGame(20270315), w10 = LG.wavePreview(st, 10);
  assert.ok(w10.some(g => g.type === 'brute' && g.count === 2) && !w10.some(g => g.type === 'lord'));
  assert.ok(LG.wavePreview(LG.dailyGame(20270315, 2), 10).some(g => g.type === 'lord'));
  assert.ok(LG.wavePreview(LG.weeklyGame(202711), 10).some(g => g.type === 'lord'));
  assert.ok(LG.wavePreview(st, 20).some(g => g.type === 'lord'));
});

console.log('LG3 share codes');
const code3 = fx('share-lg3-daily-20261218.txt').trim();
test("a saved LG3 code re-simulates on that day's map to the same score", () => {
  const v = LG.verifyShare(code3);
  assert.ok(v.ok); assert.strictEqual(v.rules, 3); assert.strictEqual(v.day, 20261218);
  assert.strictEqual(v.score, 12); assert.strictEqual(v.rule.map, 'g20261218');
});
test('a faked LG3 score is caught, and LG3 is only for daily codes', () => {
  const p = code3.split('-'); p[2] = '40';
  const body = p.slice(0, -1).join('-');
  const forged = body + '-' + (LG.hashSeed(body) >>> 0).toString(36);
  const v = LG.verifyShare(forged);
  assert.strictEqual(v.ok, false); assert.strictEqual(v.score, 12);
  const wk = 'LG3-w202711-1-0.c';
  assert.strictEqual(LG.parseShare(wk + '-' + (LG.hashSeed(wk) >>> 0).toString(36)), null);
});
test('a new daily run makes an LG3 code', () => {
  const st = LG.dailyGame(20261218); st.log.push([0, 'c']);
  assert.ok(/^LG3-d20261218-/.test(LG.shareCode(st)));
});
test('a run on a generated map survives save and continue', () => {
  const st = LG.dailyGame(20270704);
  playGame(st.map, 7, 'good', { state: st, endless: true, stopAt: 3 });
  const back = LG.deserialize(LG.serialize(st));
  assert.strictEqual(back.map, 'g20270704'); assert.strictEqual(back.rules, 3);
  assert.strictEqual(LG.serialize(back), LG.serialize(st));
});
test('an in-progress rules-2 daily run saved before this update still loads on its campaign map', () => {
  const st = LG.dailyGame(20261218, 2); const s = JSON.parse(LG.serialize(st));
  const back = LG.deserialize(JSON.stringify(s));
  assert.strictEqual(back.map, st.map); assert.strictEqual(back.rules, 2);
});

console.log('fair days');
test('the good bot gets past wave 15 on sample days (one run each)', () => {
  for (const day of [20261218, 20270101, 20310707, 20351111, 20400229]) {
    const st = LG.dailyGame(day);
    const r = playGame(st.map, 7, 'good', { state: st, endless: true, stopAt: 16 });
    assert.ok(r.wave >= 16, day + ' reached only wave ' + r.wave);
  }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
