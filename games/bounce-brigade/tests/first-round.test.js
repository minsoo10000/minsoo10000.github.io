'use strict';
const assert = require('node:assert/strict');
const B = require('../src/engine.js'), S = require('../src/save.js');
const bot = require('../tools/bot.js');
const key = B.journeyKey(1, B.BASE_POOL), fresh = () => B.newGame(key);
const monsters = s => s.ents.filter(e => B.FOES[e.t].kind === 'm');
assert.match(key, /^I1\./);
assert.equal(B.parseKey(key).opening, 1);
assert.equal(B.newGame('I2' + key.slice(2)), null, 'opening key must not change later rounds');
const first = fresh(), old = B.newGame(B.journeyKeyT(1, B.BASE_POOL));
assert.equal(first.ents.length, old.ents.length, 'variety does not pack in extra targets');
assert.equal(first.rs, old.rs, 'opening variety consumes no extra randomness');
assert.equal(first.rp, old.rp);
assert.equal(first.rb, old.rb);
assert.equal(first.spawnLeft, old.spawnLeft);
assert.equal(first.waves, old.waves);
assert.ok(monsters(old).every(e => e.hp === 1 && e.shield === 0), 'old T board stays exact one-hit rules');
assert.ok(monsters(first).filter(e => e.row >= 2).every(e => e.hp === 1 && e.shield === 0), 'lower three rows stay welcoming');
for (const [type, hp, shield] of [['beetle',1,1], ['golem',2,0]]) {
  const marked = monsters(first).filter(e => e.t === type);
  assert.equal(marked.length, 6, type + ' appears often enough to see');
  assert.ok(marked.every(e => e.hp === hp && e.shield === shield && e.row < 2));
  assert.equal(new Set(marked.map(e => Math.floor(e.col / 10))).size, 3, type + ' spread across left, middle and right');
}
const oldById = new Map(old.ents.map(e => [e.id, e]));
const newBombPositions = monsters(first).filter(e => e.t === 'bomb' && oldById.get(e.id).t !== 'bomb');
assert.equal(newBombPositions.length, 5, 'five newly explosive positions versus the seeded T board');
assert.equal(monsters(first).filter(e => e.t === 'bomb').length - monsters(old).filter(e => e.t === 'bomb').length, 4, 'net four more explosive bricks');
assert.ok(newBombPositions.every(e => e.row < 2 && e.hp === 1 && e.shield === 0));
assert.equal(new Set(newBombPositions.map(e => Math.floor(e.col / 10))).size, 3, 'new explosive bricks across all thirds');
assert.equal(monsters(first).filter(e => e.t === 'bomb' && e.row < 2).length, 9, 'upper rows have nine explosive bricks in total');
assert.deepEqual(first.ents.filter(e => e.star || e.sprout || e.bombc).map(e => [e.id,e.star,e.sprout,e.bombc]), old.ents.filter(e => e.star || e.sprout || e.bombc).map(e => [e.id,e.star,e.sprout,e.bombc]), 'existing reward and bomb-cell mechanics unchanged');
assert.equal(new Set(first.ents.map(e => e.t)).size, 6, 'six visibly distinct, functional target families');
assert.ok(first.ents.some(e => e.star) && first.ents.some(e => e.bombc));
assert.deepEqual(B.clone(first), B.clone(fresh()), 'same opening key reconstructs exactly');
for (const n of [2,3,5,6,10,20,80]) {
  assert.equal(B.journeyKey(n,B.BASE_POOL), B.journeyKeyT(n,B.BASE_POOL));
  assert.deepEqual(B.clone(B.newGame(B.journeyKey(n,B.BASE_POOL))), B.clone(B.newGame(B.journeyKeyT(n,B.BASE_POOL))));
}
const game = fresh();
for (const aim of [45, 130, 80]) {
  if (game.phase === 'pick') B.input(game,'X');
  else B.shoot(game,aim);
}
const save = S.defaults(); save.run = {key,log:game.log.join(''),journey:true}; save.journey = {key,n:1};
const restored = S.migrate(JSON.parse(JSON.stringify(save)));
assert.equal(restored.journey.key,key);
assert.deepEqual(B.clone(B.replay(restored.run.key,restored.run.log)),B.clone(game),'new opening resumes instead of resetting');
const legacySave = S.defaults(); legacySave.run = {key:old.key,log:'',journey:true}; legacySave.journey = {key:old.key,n:1};
assert.equal(S.migrate(legacySave).journey.key,old.key,'legacy active journey is not silently upgraded');
for (const profile of ['novice','casual','careful']) {
  for (const seed of [1,7,19]) {
    const played = bot.play(key,profile,seed);
    assert.equal(played.cause,'clear',profile + ' can finish the opening');
    assert.ok(played.shots <= 12,profile + ' finishes without tutorial grind: ' + played.shots);
    assert.ok(played.hearts >= 2,profile + ' keeps at least two hearts');
    assert.ok(B.verify(B.shareCode(played)).ok,'new I1 share code verifies');
    assert.match(B.nextChainKey(played),/^T2\./,'second round uses unchanged rules');
  }
}
console.log('PASS varied first round: target behavior, spread, gentle entry, old/new saves, deterministic replay and round-2 parity');
