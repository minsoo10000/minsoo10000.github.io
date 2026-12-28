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
  E.errand(s, 77); run(s, 80); A.equal(s.lost, 0); A.equal(s.ops.cared, 3); A.equal(s.served >= 1, true);
});
test('the owner cannot be in two places: no help bonus while away on an errand', () => {
  const s = night(); run(s, 2); E.focus(s, 'service'); const near = E.serviceInterval(s); s.ops.errand = { id: 1, menu: 'odeng', start: s.time, cook: s.time, at: s.time + 1 }; A.ok(E.serviceInterval(s) > near);
});
test('one button spends only what there is, at the normal prices', () => {
  for (const coins of [0, 19, 40, 500, 1e5]) { const s = night(9); s.coins = coins; for (const role of ['cook', 'service']) s.ops.crew[role] = 1; const got = E.invest(s); A.ok(s.coins >= 0); let left = coins; const z = night(9); z.coins = coins; for (const [id, n] of Object.entries(got)) for (let i = 0; i < n; i++) { left -= id === 'tteok' ? 40 : E.quote(z, id); if (id !== 'tteok') z.lv[id]++; } A.ok(Math.abs(left - s.coins) < 1e-6); A.equal(E.investPlan(s)?.ready, false); }
  const daily = E.create(9, 7, {}, { mode: 'daily' }); daily.coins = 500; A.deepEqual(E.invest(daily), {});
});
test('the one button hires the missing helper before any equipment, but never for the last moments of a night', () => {
  const first = E.create(4, 1, {}, { quality: 3 }); A.equal(E.investPlan(first).id, 'hire-cook'); A.deepEqual(E.invest(first), { 'hire-cook': 1 }); A.equal(first.coins, 8); A.equal(E.investPlan(first).id, 'hire-service');
  const rich = night(4); rich.coins = 400; const got = E.invest(rich); A.equal(got['hire-cook'], 1); A.equal(got['hire-service'], 1); A.deepEqual(rich.ops.crew, { cook: 1, service: 1 }, 'more hands stay the player’s choice'); A.ok(got.tteok || got.taste);
  const late = night(4); late.time = late.duration - 5; late.coins = 400; A.equal(E.invest(late)['hire-cook'], undefined);
});
test('the one button offers a third helper once guests pile up, on the slow side, and never in the daily night', () => {
  const busy = mode => { const s = E.create(12, 5, {}, { quality: 3, ...(mode ? { mode } : {}) }); s.coins = 200; s.time = 30; for (const role of ['cook', 'service']) s.ops.crew[role] = 1; s.ops.stalled.cook = 9; s.ops.stalled.service = 2; return s; };
  const calm = busy(); A.equal(E.investPlan(calm).role, undefined, 'nobody waits long: equipment first');
  const s = busy(); s.served = 10; s.lost = 3; A.equal(E.investPlan(s).id, 'hire-cook'); A.equal(E.invest(s)['hire-cook'], 1); A.deepEqual(s.ops.crew, { cook: 2, service: 1 }); A.equal(E.investPlan(s).role, undefined, 'three is the most');
  const hall = busy(); hall.served = 10; hall.lost = 3; hall.ops.stalled.service = 20; A.equal(E.investPlan(hall).id, 'hire-service');
  const late = busy(); late.lost = 9; late.time = late.duration - 25; A.equal(E.investPlan(late).role, undefined, 'not worth it so late');
  const daily = busy('daily'); daily.lost = 9; A.equal(E.investPlan(daily).role, undefined);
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
test('ordinary hands-on opening can earn its target and paid automation survives further shifts',()=>{
 let s=night();while(s.phase==='playing'){if(!s.ops.errand&&s.customers.length)E.errand(s,s.customers[0].id);if(s.coins>=E.quote(s,'taste'))E.buy(s,'taste');E.step(s);}A.ok(s.stars>=1);A.ok(E.choosePlan(s,'compact'));
 let n=E.next(s);A.ok(n);A.equal(n.night,2);A.ok(n.coins>=0);n.coins+=100;E.hire(n,'cook');E.hire(n,'service');run(n,120);A.ok(n.served>10);A.ok(n.ops.flow.delivered>10);A.ok(E.restore(E.boundary(n)));
});
test('the one button keeps the wages for one cook and one server, so the next night never opens empty-handed', () => {
  const s = night(4); for (const role of ['cook', 'service']) s.ops.crew[role] = 1; s.time = s.duration - 5; s.coins = 200; E.invest(s); A.ok(s.coins >= E.WAGES, 'late in a night'); while (s.phase === 'playing') E.step(s);
  s.coins = 300; E.invest(s); A.ok(s.coins >= E.WAGES, 'between nights'); A.equal(E.investPlan(s).ready, false); A.ok(E.investPlan(s).short > 0);
  if (s.rumorChoice) E.choose(s, s.rumorChoice[0]); const n = E.next(s); A.equal(E.rehire(n, { cook: 1, service: 1 }), 2);
});
test('an idle owner covers the side without a helper; an owner who is busy is left alone', () => {
  const s = night(); A.equal(E.cover(s), false, 'nobody hired: the guests are his'); E.hire(s, 'cook'); A.equal(E.cover(s), true); A.equal(s.ops.focus, 'service'); A.equal(E.cover(s), false);
  const t = night(2); t.coins = 100; E.hire(t, 'service'); E.cover(t); A.equal(t.ops.focus, 'cook'); const u = night(2); u.coins = 100; E.hire(u, 'cook'); E.hire(u, 'service'); A.equal(E.cover(u), false);
  const v = night(3); v.coins = 100; E.hire(v, 'cook'); v.ops.errand = { id: 1 }; A.equal(E.cover(v), false);
});
test('a first tour on the one button alone earns every night', () => {
  let s = night(); for (let n = 1; n <= 4; n++) { for (let i = 0; s.phase === 'playing'; i++) { if (i % 60 === 0) { E.invest(s); E.cover(s); } E.step(s); } A.ok(s.stars >= 1, 'night ' + n + ': ' + s.revenue); E.invest(s); const crew = { ...s.ops.crew }; if (s.night === 1) E.choosePlan(s, 'compact'); else if (s.rumorChoice) E.choose(s, s.rumorChoice[0]); s = E.next(s); E.rehire(s, crew); E.cover(s); }
});
test('every permanent boost does something past the first night',()=>{const E=require('../src/engine');const at=meta=>E.create(1,9,meta,{quality:3});const base=at({});for(const id of ['startCoins','sauce'])assert.ok(E.price(at({[id]:3}),'odeng')>E.price(base,'odeng')*1.15,id);assert.ok(E.displayCapacity(at({arms:3}))>E.displayCapacity(base));});
test('the permanent boost that carries a tour furthest is listed first',()=>{const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/desk.js'),'utf8');assert.match(src,/ids = \['sauce', 'regulars', 'startCoins', 'arms'\]/);});
