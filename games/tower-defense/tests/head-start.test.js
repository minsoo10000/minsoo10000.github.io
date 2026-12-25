'use strict';
// A head start: how much may be passed, that it is no present, and that the ordinary adventure is untouched.
const assert = require('assert/strict');
const LG = require('../src/engine.js'), LGS = require('../src/save.js');
const { playGame } = require('../tools/bot.js');

// a third of what was cleared, never more than three stages
assert.deepEqual([-1, 0, 1, 2, 3, 5, 6, 8, 9, 10, 40, 1e9].map(LG.headStart), [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 3]);
assert.equal(LG.headChain(0), null);
assert.equal(LG.headChain(99).n, 3);

// the gold is what a full defence of those stages earns, permanent upgrades included
for (const level of [0, 5]) {
  const meta = {}; LG.META_KEYS.forEach(k => { meta[k] = level; });
  let chain = { n: 0, gold: 0, lives: 0, bag: [] }, sum = 0;
  for (let i = 0; i < 3; i++) {
    const st = LG.createGame(LG.stageAt(i), { seed: 77 + i, chain, rules: LG.ADVENTURE_RULES, meta }), given = st.gold - (i ? chain.gold : 0);
    assert.ok(playGame(st.map, 900 + i, 'good', { state: st }).win);
    assert.equal(st.stats.leaked, 0);
    sum += given + st.stats.earned; chain = LG.chainCarry(st);
  }
  assert.equal(LG.headGold(3, { meta }), sum, 'gold at upgrade level ' + level);
}

// it begins in an empty garden, as strong shadows as that stage always has, with one recipe pick for each stage begun
const st = LG.createGame('s1-4', { seed: 5, chain: LG.headChain(3), rules: LG.ADVENTURE_RULES });
const usual = LG.createGame('s1-4', { seed: 5, chain: { n: 3, gold: 0, lives: 0, bag: [] }, rules: LG.ADVENTURE_RULES });
assert.equal(st.hpMul, usual.hpMul);
assert.equal(st.lives, st.maxLives);
assert.equal(st.hand.length + st.towers.length + st.summons, 0);
const names = new Set();
for (let i = 0; i < 3; i++) { assert.equal(st.pages.length, 3); const r = LG.takePage(st, i); assert.ok(r.ok); names.add(r.type); }
assert.equal(st.pages, null); assert.equal(names.size, 3); assert.equal(LG.knownRecipes(st).length, 6);
assert.equal(LG.takePage(usual, 0).ok, true); assert.equal(usual.pages, null, 'an ordinary stage still shows one');

// the mark stays with the adventure, through a save and into the next stage; ordinary adventures have none
const back = LG.deserialize(LG.serialize(st)); assert.equal(back.head, 3);
assert.equal(LG.chainCarry(back).head, 3); assert.equal(LG.chainCarry(back).pages, undefined);
const next = LG.createGame('s1-5', { seed: 6, chain: LG.chainCarry(back), rules: LG.ADVENTURE_RULES });
assert.equal(next.head, 3); LG.takePage(next, 0); assert.equal(next.pages, null);
assert.equal(usual.head, undefined); assert.equal(LG.chainCarry(usual).head, undefined);
const kept = LGS.migrate(JSON.stringify(Object.assign(LGS.migrate(null), { bestStage: 9, headBest: 11 }))); assert.equal(kept.headBest, 11);
console.log('PASS head start: amount, gold, recipes, saves');
