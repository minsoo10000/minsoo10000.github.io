// Checks the hub's game list (games/games.js): every entry is complete and safe to render.
// Run: node tests/hub-list.test.js   (no packages needed)
'use strict';
const assert = require('assert');
const path = require('path');
global.window = {};
require(path.join(__dirname, '..', '..', 'games.js'));
const GAMES = window.GAMES;
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const store = { 'lantern-garden:v1': { stars: { 0: 3, 1: 2 }, cleared: { 0: true }, daily: {} }, 'diceDungeon.v1': { best: 7 }, 'idle-adventure:v1': { best: 23 }, 'ember-keeper:v1': { cleared: 12 }, 'bounce-brigade:v1': { stageTop: 31 } };
const read = k => store[k] || null;

test('the list has at least the two released games', () => {
  assert.ok(Array.isArray(GAMES));
  assert.deepStrictEqual(GAMES.filter(g => !g.soon).map(g => g.id).slice(0, 2), ['lantern', 'dice']);
});
test('ids are unique letters and every playable game has name, href, cat, tag, icon and declared backup policy', () => {
  const seen = new Set();
  for (const g of GAMES) {
    assert.ok(/^[a-z][a-z0-9]*$/i.test(g.id), 'id ' + g.id); assert.ok(!seen.has(g.id), 'duplicate ' + g.id); seen.add(g.id);
    assert.ok(g.name, g.id + ' name');
    if (g.soon) continue;
    assert.ok(/^(https:\/\/|\/|[a-z0-9-]+\/)/i.test(g.href), g.id + ' href ' + g.href);
    assert.ok(g.cat && g.tag && g.tag.length <= 40, g.id + ' cat/tag');
    assert.ok(Array.isArray(g.keys), g.id + ' keys');
    if (g.id === 'nightstall') assert.deepStrictEqual(g.keys, ['gamebox:gift:stall', 'nst.director.save', 'nst.management.save', 'nst.save'], 'Night Stall saves are in the hub backup');
    else assert.ok(g.keys.length, g.id + ' keys');
    assert.ok(/^<[a-z]/.test(g.icon) && !/<script|on[a-z]+=|href=/i.test(g.icon), g.id + ' icon is plain svg');
  }
});
test('personal bests read from each game save', () => {
  const by = Object.fromEntries(GAMES.map(g => [g.id, g]));
  assert.strictEqual(by.lantern.best(read), '별 5개');
  assert.strictEqual(by.dice.best(read), '최고 7층');
  assert.strictEqual(by.lantern.best(() => null), '');
  assert.strictEqual(by.dice.best(() => null), '');
  assert.strictEqual(by.company.best(read), '최고 23단계');
  assert.strictEqual(by.company.bestEn(read), 'Best: stage 23');
  assert.strictEqual(by.company.best(() => null), '');
  assert.strictEqual(by.ember.best(read), '최고 12단계');
  assert.strictEqual(by.ember.best(() => null), '');
  assert.strictEqual(by.bounce.best(read), '최고 31단계');
  assert.strictEqual(by.bounce.best(() => null), '');
});
test("today's challenge link opens the daily once the first map is cleared", () => {
  const t = GAMES[0].today(read);
  assert.strictEqual(t.href, 'tower-defense/index.html#daily');
  assert.ok(GAMES[0].today(() => null).text.includes('첫 지도'));
});
test('old save keys are still backed up', () => {
  const keys = [].concat(...GAMES.map(g => g.keys || []));
  for (const k of ['lantern-garden:v1', 'lantern-garden:v1:run', 'diceDungeon.v1', 'diceDungeon.run']) assert.ok(keys.includes(k), k);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
