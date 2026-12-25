// The heaviest pictures are eased for new walls (key prefix 8); walls and codes already out there (7, 6) stay exactly as they were.
'use strict';
const A = require('node:assert/strict'), B = require('../src/engine.js'), S = require('../src/save.js');
const raw = n => B.partyJourneyKey(n, B.BASE_POOL, {}), old = n => B.newGame(B.allBricksKey(raw(n))), now = n => B.newGame(B.evenKey(raw(n)));
const hp = st => st.ents.reduce((s, e) => s + (B.FOES[e.t].kind === 'm' ? e.hp + e.shield : 0), 0);
const board = st => st.ents.map(e => [e.id, e.t, e.col, e.row, e.star]);
// how much a wall holds beside the strength of its stage: a boss counts, since it is part of the wall
const weight = (st, n) => hp(st) / (Math.pow(1 + 0.35 * (n - 1), 1.9) * Math.pow(1.095, n - 1));
let worst = 0, before = 0;
for (let n = 1; n <= 80; n++) {
  const a = old(n), b = now(n);
  A.equal(b.even, 1); A.equal(b.allBricks, 1); A.deepEqual(board(a), board(b), 'same picture on stage ' + n); A.ok(hp(b) <= hp(a));
  if (n % 10 === 0 || weight(a, n) < 71) A.equal(hp(a), hp(b), 'an ordinary wall or a boss is untouched: ' + n);
  if (n > 5) { worst = Math.max(worst, weight(b, n)); before = Math.max(before, weight(a, n)); }
}
A.ok(before > 140 && worst < 100, 'no wall towers over the others: ' + before + ' -> ' + worst);
for (const n of [29, 38]) A.ok(hp(now(n)) < hp(old(n)) * 0.75, 'stage ' + n);
// prefix 8 belongs to picture-wall journeys only
for (const bad of ['8', '88' + raw(2), '87' + raw(2), '8' + B.dailyKey(20261223), '8' + B.weeklyKey(20261228), '8' + B.journeyKey(3, B.BASE_POOL)]) A.equal(B.newGame(bad), null, bad);
A.equal(B.evenKey(B.allBricksKey(raw(3))), '8' + raw(3)); A.equal(B.evenKey(B.evenKey(raw(3))), B.evenKey(raw(3))); A.equal(B.allBricksKey(B.evenKey(raw(3))), B.evenKey(raw(3)));
// a stage already under way finishes on its old wall, and the journey goes on with the eased ones; codes of both kinds check out
for (const make of [B.allBricksKey, B.evenKey]) {
  const st = B.newGame(make(raw(1)));
  for (let i = 0; i < 80 && !st.over; i++) { if (st.phase === 'pick') B.input(st, 'X'); else B.shoot(st, 25 + (i * 37) % 130); }
  A.equal(st.cause, 'clear'); A.deepEqual(B.summary(B.replay(st.key, st.log.join(''))), B.summary(st));
  const c = B.verify(B.shareCode(st)); A.ok(c.ok); A.equal(c.key, st.key);
  const d = S.defaults(); S.recordRun(d, B.summary(st), { journey: true }); A.ok(d.journey.key.startsWith('862.')); A.equal(B.newGame(d.journey.key).stageNo, 2);
}
// a waiting next stage saved before this change moves over with everything it carries
{ const k = B.partyKeyOf(B.allBricksKey(raw(29))); A.equal(k, '8' + raw(29)); A.equal(B.partyKeyOf(k), k); }
console.log('PASS even walls: 29 and 38 eased, bosses and light walls untouched, old walls and codes exact');
