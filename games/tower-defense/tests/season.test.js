// Seasons from the game box calendar (../season.js): a small gift in the adventure only, never in shared runs.
// Run: node tests/season.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const stage = LG.stageAt(0);
const game = season => LG.createGame(stage, { seed: 3, rules: 6, season });
const sea = (stat, mult) => ({ id: 'x', key: 'winter-2026', stat, mult });

console.log('seasons');
test('bad or missing seasons are ignored', () => {
  assert.strictEqual(LG.cleanSeason(null), null);
  assert.strictEqual(LG.cleanSeason(sea('nope', 1.1)), null);
  assert.strictEqual(LG.cleanSeason(sea('gold', 9)), null);
  assert.strictEqual(LG.cleanSeason(sea('gold', 0.5)), null);
  assert.strictEqual(game(undefined).sea, undefined);
  assert.deepStrictEqual(LG.cleanSeason(sea('gold', 1.2)), { id: 'x', key: 'winter-2026', stat: 'gold', mult: 1.2 });
});
test('daily and weekly runs never take a season, so share codes stay the same for everyone', () => {
  const d = LG.dailyGame(20261218, 6), d2 = LG.createGame(d.map, { seed: 1, rules: 6, daily: 20261218, season: sea('gold', 1.2) });
  assert.ok(!d.sea && !d2.sea);
});
test('a health season gives more lights', () => {
  assert.ok(game(sea('hp', 1.1)).maxLives > game(undefined).maxLives);
});
test('a gold season pays more for the same wave', () => {
  const a = game(undefined), b = game(sea('gold', 1.2));
  for (const st of [a, b]) { st.rewarded = 0; st.wave = 10; st.queue = []; st.enemies = []; const g = st.gold; LG.step(st, LG.DT); st.paid = st.gold - g; }
  assert.ok(b.paid > a.paid, b.paid + ' vs ' + a.paid);
});
test('a speed season makes lanterns shoot more often', () => {
  const a = game(undefined), b = game(sea('speed', 1.1));
  const t = { type: 'ember', g: 1, lvl: 0 };
  assert.ok(LG.gradeLv(b, t).rate < LG.gradeLv(a, t).rate);
});
test('a luck season counts as extra luck', () => {
  assert.ok(LG.luckChance(game(sea('luck', 1.2))) > LG.luckChance(game(undefined)));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
