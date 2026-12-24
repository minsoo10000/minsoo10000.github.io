// The "attack speed" level pick must do something for the lens, whose beam has no shot rate.
// Run: node tests/beam-pick.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const day = LG.dailyGame(20261225, LG.ADVENTURE_RULES);
const adventure = () => LG.createGame(0, { seed: 7, rules: LG.ADVENTURE_RULES, chain: { n: 0, gold: 0, lives: 0, bag: [] } });
function levels(st, type, picks) { st.kup[type] = 10; st.kbr[type] = picks; st.pv++; return LG.effLv(st, { type, g: 1, lvl: 0, x: 0, y: 0 }); }
const strength = l => l.dpsMax != null ? l.dpsMax : l.dmg / (l.rate || 1);

LG.TOWER_ORDER.forEach(type => LG.KUP_BRANCH.forEach((b, i) => {
  const st = adventure(), before = levels(st, type, []), after = levels(st, type, [i]);
  if (b[2].range) assert.ok(after.range > before.range, type + ' ' + i);
  else assert.ok(strength(after) > strength(before) * 1.14 || (after.rate && after.rate < before.rate), type + ' pick ' + i + ' changed nothing');
}));
const st = adventure(), a = levels(st, 'lens', []), b = levels(st, 'lens', [1]);
assert.ok(Math.abs(b.dpsMax / a.dpsMax - 1.15) < 1e-9 && Math.abs(b.dpsMin / a.dpsMin - 1.15) < 1e-9);
// share codes of the daily and weekly runs replay move for move, so nothing changes there
assert.strictEqual(LG.beamPick(day), false);
assert.deepStrictEqual(levels(day, 'lens', [1]), levels(day, 'lens', []));
console.log('beam pick: every level pick helps every lantern; daily runs keep the old numbers');
