// Everybody on the street comes on foot: nobody appears, jumps or vanishes in the middle, and food is waited for.
'use strict';
const test = require('node:test'), A = require('node:assert/strict');
globalThis.NSTContent = require('../src/content.js'); globalThis.NSTEcon = require('../src/economy.js'); globalThis.NSTEngine = require('../src/engine.js'); require('../src/stage.js');
const E = globalThis.NSTEngine, content = globalThis.NSTContent;
function shift({ night = 1, crew = {}, stalls = 1, size = [390, 560], errands = 0, lv = {}, watch }) {
  const s = E.create(7, night, {}, { quality: 3 }); Object.assign(s.lv, lv);
  while (s.stations.length < stalls) s.stations.push({ ...s.stations[0], id: content.menuIds[s.stations.length], uid: s.stations.length + 1, stock: 4 });
  const p = globalThis.NSTStage.place(s, ...size), old = new Map(), out = { jumps: [], popped: [], lag: [], waits: 0, frames: 0, carried: 0, leak: 0, sold: 0, walls: 0, empty: 0 };
  for (let i = 0; s.phase === 'playing' && i < 60 * 80; i++) {
    if (i === 120) for (const k in crew) for (let n = 0; n < crew[k]; n++) { s.coins += 100; A.ok(E.hire(s, k)); }
    if (errands && i % errands === 0 && s.customers.length) E.errand(s, s.customers[0].id);
    E.step(s); const v = globalThis.NSTStage.follow(s, ...size); out.frames++; const now = new Map();
    const add = (id, a) => { now.set(id, a); const o = old.get(id); if (o) { const d = Math.hypot(a.x - o.x, a.y - o.y); if (d > (id === 'owner' && s.ops.errand ? 60 : 13)) out.jumps.push([id, i, Math.round(d)]); } else if (i && a.x > 0 && a.x < p.W) out.popped.push([id, i, Math.round(a.x)]); old.set(id, { x: a.x, y: a.y }); };
    add('owner', v.owner); [...v.crew.cook, ...v.crew.service].forEach(a => add(a.role + a.id, a)); for (const [id, a] of v.guests) add('g' + id, a); for (const a of v.gone) add('g' + a.q.id, a);
    for (const id of [...old.keys()]) if (!now.has(id)) { const o = old.get(id); if (o.x > 0 && o.x < p.W) out.popped.push([id, i, 'gone', Math.round(o.x)]); old.delete(id); }
    for (const a of v.gone) if (a.happy && !a.hold) out.empty++;
    for (const a of [v.owner, ...v.crew.cook, ...v.crew.service, ...v.guests.values(), ...v.gone]) if (!(a.ghost > 0) && v.world.walls.some(w => a.x > w[0] + 4 && a.x < w[2] - 4 && a.y > w[1] + 4 && a.y < w[3] - 4)) out.walls++;
    A.ok(globalThis.NSTStage.due(s) >= 0 && globalThis.NSTStage.due(s) <= s.revenue + 1e-9);
    for (const q of v.tossed) if (q.f && !q.seen) { q.seen = 1; out.sold++; out.lag.push(q.at - q.f.t); }
    if ([v.owner, ...v.crew.service].some(a => a.job && a.leg === 'pot' && a.act === 'work') || (v.need.length && v.owner.act === 'work')) out.waits++;
    if ([v.owner, ...v.crew.service].some(a => a.carry)) out.carried++; out.leak = Math.max(out.leak, v.dishes.length - s.ops.ready.length); if (watch) watch(s, v);
  }
  out.lag.sort((a, b) => a - b); return out;
}
for (const [name, o] of Object.entries({ 'first night alone': {}, 'three waiters': { crew: { service: 3 }, night: 12, stalls: 3, lv: { fire: 6, staff: 8, sign: 6 } }, 'cook and waiter': { crew: { cook: 1, service: 1 }, night: 5, stalls: 2, lv: { fire: 3, staff: 2, sign: 2 } }, 'cooks only': { crew: { cook: 3 }, night: 20, stalls: 5, lv: { fire: 12, staff: 20, sign: 20 } }, 'busy owner': { errands: 200, night: 3, stalls: 2 }, 'wide screen': { crew: { cook: 1, service: 2 }, night: 30, stalls: 4, size: [1280, 640], lv: { fire: 10, staff: 14, sign: 15 } } })) test('nobody pops in or out: ' + name, () => {
  const r = shift(o); if (process.env.SHOW) console.log(name, JSON.stringify({ ...r, jumps: r.jumps.length + ' ' + r.jumps.slice(0, 5).join('/'), popped: r.popped.length + ' ' + r.popped.slice(0, 5).join('/'), lag: [r.lag[r.lag.length >> 1], r.lag[Math.floor(r.lag.length * .9)], r.lag.at(-1)].map(x => x && +x.toFixed(2)) }));
  A.deepEqual(r.jumps, []); A.deepEqual(r.popped, []); A.equal(r.empty, 0, 'nobody who paid leaves without the dish'); A.equal(r.walls, 0, 'nobody stands in a stall or the counter'); A.ok(r.sold > 5); A.ok(r.lag.at(-1) <= 8); A.ok(r.lag[r.lag.length >> 1] < 3.2, 'the picture keeps up with the till'); if (o.crew?.service) { A.ok(r.waits > r.frames * .05, 'a server waits by the pot'); A.ok(r.carried > r.frames * .1, 'servers carry food'); } A.ok(r.leak <= 14);
});
