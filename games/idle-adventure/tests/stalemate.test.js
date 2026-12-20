'use strict';
const A = require('node:assert/strict');
const X = require('../src/engine');
const { at, cases, stalled } = require('./long-fights');

function check({ d, seconds, winTick, reward, next }) {
  const away = { ...structuredClone(d), lastSeen: at - seconds * 1000 };
  const before = structuredClone(d), g = X.session(d, { at }), b = g.b;
  let last = 0, maxGap = 0, prompted = false;
  for (let tick = 1; tick <= seconds * 10 && !b.done; tick++) {
    X.step(g, 0.1);
    if (g.ev.some(e => e.k === 'hit' && e.side === 'f')) {
      maxGap = Math.max(maxGap, tick - last);
      last = tick;
      A.equal(X.slowFight(b), false);
    }
    if (X.slowFight(b)) prompted = true;
    g.ev = [];
  }
  A.ok(prompted);
  A.equal(b.done, winTick ? 'clear' : null);
  if (winTick) {
    A.equal(Math.round(b.time * 10), winTick);
    A.equal(maxGap, b.n === 19 ? 910 : 1515);
  } else {
    A.deepEqual(b.F.filter(f => f.alive).map(f => f.hp), [3062]);
    A.equal(X.slowFight(b), true);
    A.equal(X.slowFight({ ...b, mode: 'daily' }), false);
  }
  const summary = X.away(away, at);
  A.equal(summary.regroupFloor, winTick ? 0 : 20);
  for (const save of [d, away]) {
    A.equal(save.cur, next);
    A.equal(save.wipes, before.wipes);
    A.equal(save.clears, before.clears + Number(!!winTick));
    A.equal(save.gold, before.gold + reward);
    A.equal(save.bosses, before.bosses);
    A.equal(save.star, before.star);
    A.equal(save.best, Math.max(before.best, winTick ? b.n : 0));
  }
  const settled = structuredClone(away);
  A.equal(X.away(away, at), null);
  A.deepEqual(away, settled);
  if (!winTick) {
    const bonus = X.doubleAway(away, summary, at);
    A.equal(bonus.gold, reward);
    const paid = structuredClone(away);
    A.equal(X.doubleAway(away, summary, at), null);
    A.equal(X.away(away, at), null);
    A.deepEqual(away, paid);
  }
  console.log('PASS live + away', b.n, b.done || 'manual choice', Math.round(b.time * 10), reward);
}
const all = cases();
all.forEach(check);
for (const interval of [30, 90]) check({ ...all[0], d: stalled(interval) });
