// The turned garden (src/view.js): on wide screens the picture lies on its side, the rules never notice.
'use strict';
const assert = require('assert'), path = require('path');
const LG = globalThis.LG = require('../src/engine.js');
require('../src/view.js');
const V = globalThis.LGView;
let n = 0; const test = (name, f) => { f(); n++; console.log('  ok  ' + name); };

test('upright: same numbers as the rules', () => {
  V.setWide(false);
  assert.deepStrictEqual([V.COLS, V.ROWS], [LG.COLS, LG.ROWS]);
  assert.strictEqual(V.mapGeo(0), LG.mapGeo(0));
  const st = { towers: [] }; assert.strictEqual(V.state(st), st);
});
test('turned: every tile keeps its kind, and a tap goes back to the tile it came from', () => {
  V.setWide(true);
  assert.deepStrictEqual([V.COLS, V.ROWS], [LG.ROWS, LG.COLS]);
  const g = LG.mapGeo(0), w = V.mapGeo(0);
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) {
    const s = V.tile(x, y), back = V.tile(s.x, s.y);
    assert.deepStrictEqual(back, { x, y });
    assert.strictEqual(w.grid[s.y][s.x], g.grid[y][x]);
    assert.strictEqual(V.isBuildable(0, s.x, s.y), LG.isBuildable(0, x, y));
  }
});
test('turned: a shadow at any distance along the path is drawn on the mirrored spot', () => {
  V.setWide(true);
  const a = LG.mapGeo(0).paths[0], b = V.mapGeo(0).paths[0];
  assert.strictEqual(b.total, a.total);
  for (let d = 0; d < a.total; d += 0.7) {
    const p = LG.pathPos(a, d), q = V.pathPos(b, d);
    assert.deepStrictEqual([q.x, q.y, q.dx, q.dy], [p.y, p.x, p.dy, p.dx]);
  }
});
test('turned: lanterns, shadows and shots are copies; the run itself is untouched', () => {
  V.setWide(true);
  const st = { lives: 3, towers: [{ id: 1, x: 2, y: 5, cx: 2.5, cy: 5.5, aim: 0 }], enemies: [{ id: 9, x: 1, y: 4, dx: 0, dy: 1, hp: 5 }], shots: [{ k: 'arc', sx: 1, sy: 2, tx: 3, ty: 4 }] };
  const before = JSON.stringify(st), v = V.state(st);
  assert.deepStrictEqual([v.towers[0].x, v.towers[0].cy, v.enemies[0].dx, v.shots[0].tx, v.lives], [5, 2.5, 1, 4, 3]);
  assert.ok(Math.abs(v.towers[0].aim - Math.PI / 2) < 1e-9, 'aiming right becomes aiming down');
  assert.strictEqual(JSON.stringify(st), before);
  assert.strictEqual(v.towers[0].asRules, st.towers[0]);
});
test('turned: events with a place are mirrored, the others pass through', () => {
  V.setWide(true);
  const e = V.event({ k: 'lskill', x: 1, y: 2, pts: [3, 4, 5, 6] });
  assert.deepStrictEqual([e.x, e.y, e.pts, e.k], [2, 1, [4, 3, 6, 5], 'lskill']);
  const w = { k: 'wave', n: 3 }; assert.strictEqual(V.event(w), w);
  V.setWide(false);
});
console.log('\n' + n + ' passed, 0 failed');
