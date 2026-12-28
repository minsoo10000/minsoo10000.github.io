// Where the game itself puts a lantern: it looks at the sky lane as well as the path, by who is still to come.
// Run: node tests/auto-sky.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const { playGame } = require('../tools/bot.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const at = (i, o = {}) => LG.createGame(LG.stageAt(i), Object.assign({ seed: 5, rules: 13, chain: { n: i, gold: 0, lives: 0, bag: [] } }, o));
// how much of the path and of the flyers' straight way a tile reaches
function reach(st, type, p) {
  const geo = LG.mapGeo(st.map, 13), r = LG.gradeLv(st, { type, g: 1, lvl: 0 }).range, near = q => Math.hypot(q.x - p.x - .5, q.y - p.y - .5) <= r;
  let path = 0, sky = 0;
  geo.paths.forEach(l => { for (let d = 0; d <= l.total; d += .25) path += near(LG.pathPos(l, d)); });
  geo.flyStarts.forEach(s => { const L = Math.hypot(geo.goal.x - s.x, geo.goal.y - s.y); for (let d = 0; d <= L; d += .25) sky += near({ x: s.x + (geo.goal.x - s.x) * d / L, y: s.y + (geo.goal.y - s.y) * d / L }); });
  return { path, sky };
}
function bestPath(st, type) {
  let best = null;
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y, 13)) { const n = reach(st, type, { x, y }).path; if (!best || n > best.n) best = { x, y, n }; }
  return best;
}
const flying = st => { let f = 0; for (let n = st.wave + 1; n <= LG.totalWaves(st); n++) LG.wavePreview(st, n).forEach(g => { if (g.flying) f += g.count; }); return f; };

test('with no flyers left to come a lantern goes where it reaches the most path, as before', () => {
  let seen = 0;
  for (let i = 0; i < 20; i++) {
    const st = at(i); if (flying(st)) continue;
    seen++; const a = LG.autoTile(st, 'spark', 1), b = bestPath(st, 'spark');
    assert.deepStrictEqual([a.x, a.y], [b.x, b.y], 'stage ' + i);
  }
  assert.ok(seen >= 3, 'stages without flyers: ' + seen);
  const day = LG.dailyGame(20261219, 9), t = LG.autoTile(day, 'spark', 1); assert.ok(t, 'endless gardens keep the path rule');
});
test('with flyers ahead a lantern that shoots well at them also reaches the sky lane; one that does not keeps to the path', () => {
  let better = 0, all = 0;
  for (let i = 4; i < 30; i++) {
    const st = at(i); if (!flying(st)) continue;
    const a = LG.autoTile(st, 'spark', 1), old = bestPath(st, 'spark'), now = reach(st, 'spark', a), was = reach(st, 'spark', old);
    all++; assert.ok(now.sky >= was.sky, 'stage ' + i + ' lost sky'); if (now.sky > was.sky) better++;
    assert.ok(now.path > 0, 'stage ' + i + ': still reaches the path');
    const m = LG.autoTile(st, 'mortar', 1), g = bestPath(st, 'mortar'); assert.deepStrictEqual([m.x, m.y], [g.x, g.y]);
  }
  assert.ok(better >= all / 3, better + ' of ' + all);
});
test('someone who leaves every lantern where the game puts it gets past the first boss about as often as not', () => {
  // twelve adventures, same seeds: before, eleven or twelve of them ended in chapter 1
  let through = 0;
  for (let k = 0; k < 12; k++) {
    let chain = { n: 0, gold: 0, lives: 0, bag: [] }, i = 0;
    for (; i < 10; i++) {
      const st = LG.createGame(LG.stageAt(i), { seed: 81 * 7919 + k * 977 + i, chain, rules: 13 });
      if (!playGame(LG.stageAt(i), 81 * 31 + k * 577 + i, 'auto', { state: st }).win) break;
      chain = LG.chainCarry(st);
    }
    if (i === 10) through++;
  }
  assert.ok(through >= 4, through + ' of 12');
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
