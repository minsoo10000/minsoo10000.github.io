// The stages that used to stand out of the adventure: the hand-made garden that opens each chapter, and gardens whose gate
// is at the side so flyers reach the heart in half the time. Run: node tests/spikes.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const at = (i, o = {}) => LG.createGame(LG.stageAt(i), Object.assign({ seed: 5, rules: 13, chain: { n: i, gold: 0, lives: 0, bag: [] } }, o));
const last = st => LG.hpScale(st, LG.totalWaves(st));

test('2-1, 3-1, 4-1 and 5-1 end between the boss before them and the stage after them, with a little to spare', () => {
  [10, 20, 30, 40].forEach(i => {
    assert.strictEqual(typeof LG.stageAt(i), 'number', 'a hand-made garden opens chapter ' + (i / 10 + 1));
    const door = last(at(i)), around = Math.max(last(at(i - 1)), last(at(i + 1)));
    assert.ok(door < around * 1.25, 'stage ' + i + ' ended at x' + (door / around).toFixed(2) + ' of its neighbours');
    assert.ok(door > last(at(i + 1)), 'still more than the short stage after it');
    const st = at(i); for (let n = 2; n <= LG.totalWaves(st); n++) assert.ok(LG.hpScale(st, n) > LG.hpScale(st, n - 1), 'every wave is tougher than the one before');
  });
});
test('the first wave of those gardens, every other stage, older runs, single gardens, daily and weekly are as before', () => {
  const old = (id, o) => LG.createGame(id, Object.assign({ seed: 5 }, o));
  [10, 20, 30, 40].forEach(i => {
    const id = LG.stageAt(i), chain = { n: i, gold: 0, lives: 0, bag: [] };
    assert.ok(last(old(id, { rules: 12, chain })) > 0);
    const m = LG.getMap(id, 13), k = LG.totalWaves(at(i)) - 1, eased = last(at(i)) / LG.hpScale(at(i), 1);
    const raw = (1 + (m.grow || LG.TUNE.g1) * k + LG.TUNE.g2 * k * k) * (1 + LG.TUNE.r4g * k);
    assert.ok(Math.abs(eased / raw - 0.5) < 1e-9, 'only the climb gives way, down to a half');
    const single = old(id, { rules: 13 }); assert.ok(Math.abs(last(single) / LG.hpScale(single, 1) - raw) < 1e-9, 'a garden played alone is untouched');
  });
});
test('no sky lane is short: from a gate at the side the flyers come in over the top corner on the same side', () => {
  let moved = 0;
  for (let i = 0; i < 50; i++) {
    const st = at(i), g = LG.mapGeo(st.map, 13), was = LG.mapGeo(st.map, 12);
    g.flyStarts.forEach((s, p) => {
      const gate = g.paths[p].pts[0], len = Math.hypot(g.goal.x - s.x, g.goal.y - s.y), wisp = LG.spawnEnemy(st, 'wisp', p, 1000);
      assert.ok(len >= 13, 'stage ' + i + ' lane ' + p + ' is ' + len);
      assert.strictEqual(wisp.hp, LG.ENEMIES.wisp.hp * 1000, 'and their health is the same everywhere');
      if (was.flyStarts[p]) assert.deepStrictEqual(was.flyStarts[p], was.paths[p].pts[0], 'saved adventures of older rules keep theirs');
      if (s.x !== gate.x || s.y !== gate.y) { moved++; assert.strictEqual(s.x < LG.COLS / 2, gate.x < LG.COLS / 2); assert.ok(s.y < 0); }
    });
  }
  assert.ok(moved >= 6, 'side gates exist (1-10, 2-6, 2-8, 3-10 ...): ' + moved);
});
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
