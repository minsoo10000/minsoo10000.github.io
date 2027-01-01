import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardLayout, cellAt, toScreen, screenSide } from '../render.mjs';
import { W, H } from '../core.mjs';

test('what is drawn and what is pressed agree, upright and turned', () => {
  for (const [w, h] of [[390, 560], [320, 340], [430, 640], [560, 340], [1000, 780], [1600, 900]]) {
    const L = boardLayout(w, h);
    assert.ok(L.width <= w && L.height <= h, `${w}x${h}`);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [a, b] = toScreen(L, x, y);
      assert.deepEqual(cellAt(L, (a + 0.5) * L.cell, (b + 0.5) * L.cell), { x, y });
    }
    assert.equal(cellAt(L, -1, 0), null);
    assert.equal(cellAt(L, L.width + 1, 0), null);
  }
});
test('cells stay large on a phone held either way', () => {
  assert.ok(boardLayout(390, 560).cell >= 35);
  assert.ok(boardLayout(560, 380).cell >= 34 && boardLayout(560, 380).turned);
});
test('the announced sides turn with the field', () => {
  assert.deepEqual([0, 1, 2, 3].map(d => screenSide({ turned: false }, d)), [0, 1, 2, 3]);
  assert.deepEqual([0, 1, 2, 3].map(d => screenSide({ turned: true }, d)), [3, 2, 1, 0]);
});
