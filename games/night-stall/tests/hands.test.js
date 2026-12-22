'use strict';
const A = require('node:assert/strict'), { test } = require('node:test'), E = require('../src/engine'), C = require('../src/economy');
const night = (n = 1, meta = {}) => E.create(12, n, meta, { quality: 3 }), run = (s, sec) => { for (let i = 0; i < sec * 60 && s.phase === 'playing'; i++) E.step(s); };
test('a tapped guest gets the owner: cooked if needed, served once, a fifth more in tips', () => {
  const s = night(); run(s, .1); s.ops.ready = []; s.customers = s.customers.slice(0, 1); s.spawn = 99; const c = s.customers[0]; A.ok(c); const cash = s.revenue, price = E.price(s, c.menu);
  A.equal(E.errand(s, c.id), true); A.equal(E.errand(s, c.id), false, 'one errand per guest'); A.equal(E.errand(s, 9999), false);
  while (s.ops.errand && s.phase === 'playing') E.step(s);
  A.equal(s.ops.cared, 1); A.ok(!s.customers.includes(c)); const got = s.revenue - cash; A.ok(got >= price * 1.2 - 1e-9 && got < price * 1.6, String(got)); A.ok(Math.abs(s.coins - 20 - s.revenue) < 1e-9);
});
test('a guest who is being looked after does not walk away; several items are carried one by one', () => {
  const s = night(12); run(s, .5); s.customers = [{ id: 77, menu: 'odeng', items: ['odeng', 'odeng', 'odeng'], original: 3, set: false, counter: 0, left: 1, age: 3 }]; s.spawn = 99;
  E.errand(s, 77); run(s, 12); A.equal(s.lost, 0); A.equal(s.ops.cared, 3); A.equal(s.served >= 1, true);
});
test('the owner cannot be in two places: no help bonus while away on an errand', () => {
  const s = night(); run(s, 2); E.focus(s, 'service'); const near = E.serviceInterval(s); s.ops.errand = { id: 1, menu: 'odeng', start: s.time, cook: s.time, at: s.time + 1 }; A.ok(E.serviceInterval(s) > near);
});
test('one button spends only what there is, at the normal prices', () => {
  for (const coins of [0, 19, 40, 500, 1e5]) { const s = night(9); s.coins = coins; const got = E.invest(s); A.ok(s.coins >= 0); let left = coins; const z = night(9); z.coins = coins; for (const [id, n] of Object.entries(got)) for (let i = 0; i < n; i++) { left -= id === 'tteok' ? 40 : E.quote(z, id); if (id !== 'tteok') z.lv[id]++; } A.ok(Math.abs(left - s.coins) < 1e-6); A.equal(E.investPlan(s)?.ready, false); }
  const daily = E.create(9, 7, {}, { mode: 'daily' }); daily.coins = 500; A.deepEqual(E.invest(daily), {});
});
test('last night’s crew returns at tonight’s prices and only as far as the money goes', () => {
  const s = night(2); s.coins = 40; A.equal(E.rehire(s, { cook: 1, service: 2 }), 2); A.deepEqual(s.ops.crew, { cook: 0, service: 2 }); A.equal(s.coins, 8); A.ok(E.restore(E.boundary(s)));
});
test('gulls and coins answer to a finger whatever the owner is doing', () => {
  const s = night(10); E.focus(s, 'cook'); s.gulls = [{ x: 1, y: 1, age: 0, menu: 'odeng' }]; s.pickups = [{ x: 1, y: 1, value: 5 }]; const cash = s.coins; A.ok(E.shoo(s, 0)); A.ok(E.grab(s, 0)); A.equal(s.coins, cash + 5); A.equal(E.shoo(s, 0), false); A.equal(E.grab(s, 0), false);
});
test('a night can be closed early once all three stars are in', () => {
  const s = night(3); run(s, 25); s.revenue = E.goal(s) * 2.2; A.equal(E.closeOpening(s), true); A.equal(s.stars, 3); const b = night(8); run(b, 25); b.revenue = E.goal(b) * 3; A.equal(E.canCloseOpening(b), false, 'the big guest is still hungry');
});
test('pacing: a first tour ends around a quarter in, boosts carry later tours further', () => {
  const tour = (seed, meta) => { let s = E.create(seed, 1, meta, { quality: 3 }); for (;;) { while (s.phase === 'playing') { if (s.frame % 90 === 0) { E.focus(s, E.bottleneck(s) === 'idle' ? 'balanced' : E.bottleneck(s)); if (s.time < 2) while (E.hire(s, s.ops.crew.service <= s.ops.crew.cook ? 'service' : 'cook')); } if (s.frame % 600 === 30) E.invest(s); if (s.frame % 240 === 0) { const q = s.customers.slice().sort((a, b) => a.left - b.left)[0]; if (q) E.errand(s, q.id); } if (s.night > 1 && E.canCloseOpening(s)) E.closeOpening(s); else E.step(s); } if (s.night === 1) E.choosePlan(s, 'compact'); if (!s.lanterns || s.night >= 48) return s.night; if (s.rumorChoice) E.choose(s, s.rumorChoice[0]); E.invest(s); s = E.next(s); } };
  const first = [3, 12, 40].map(x => tour(x, {})), later = [3, 12, 40].map(x => tour(x, { startCoins: 9, sauce: 9, regulars: 9, arms: 8 })), avg = a => a.reduce((x, y) => x + y) / a.length;
  A.ok(avg(first) >= 9 && avg(first) <= 24, 'first ' + first); A.ok(avg(later) >= avg(first) + 12, 'later ' + later);
});
