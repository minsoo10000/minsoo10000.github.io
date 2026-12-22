import test from 'node:test'; import A from 'node:assert/strict'; import {readFileSync, existsSync} from 'node:fs';
import * as S from '../sky-engine.js'; import * as Old from '../flight-engine.js'; import {bundle} from '../tools/build.js';
// a patient player: catches `skill` of what comes, picks the first gift, spends coins evenly
function fly(rec, seed, skill = .8) {
  const s = S.create({seed, levels: rec.levels, craft: rec.craft, id: rec.next, first: rec.flights === 0}); rec.next++; let calm = 0, longest = 0, picks = 0, aim = -1, on = true;
  while (s.phase !== 'landed') {
    if (s.phase === 'pick') { S.pick(s, 0); picks++; continue; }
    const o = S.near(s); if (o && o.thing.n !== aim) { aim = o.thing.n; on = ((aim * 7919 + seed) % 100) / 100 < skill; }
    if (o && on && o.sweet) { S.tap(s); calm = 0; } const ev = S.step(s); calm = ev.some(e => ['catch', 'miss', 'stop'].includes(e.type)) ? 0 : calm + S.STEP; longest = Math.max(longest, calm); A.ok(s.t < 120, 'a flight always lands');
  }
  S.settle(rec, s); return {s, picks, longest};
}
const spend = r => { for (;;) { const n = S.canUnlock(r); if (n) S.choose(r, n); const k = S.KEYS.slice().sort((a, b) => S.price(a, r.levels[a]) - S.price(b, r.levels[b]))[0]; if (!S.buy(r, k)) return; } };
test('flights stay brisk however strong the plane is', () => {
  for (const seed of [11, 222, 3333]) { const r = S.empty(); for (let i = 0; i < 25; i++) { const f = fly(r, seed + i); A.ok(f.s.t > 12 && f.s.t < 80, `flight ${i + 1}: ${f.s.t}`); A.ok(f.longest < 4.2, `${f.longest}s without anything to do`); if (i === 0) A.ok(f.picks >= 1, 'the first flight already reaches a gift'); spend(r); } A.ok(r.best > 9000 && r.unlocked >= 4); }
});
test('the same seed and the same taps give the same flight', () => { const a = fly(S.empty(), 5).s, b = fly(S.empty(), 5).s; A.deepEqual(a, b); });
test('tapping early costs nothing and one thing is caught once', () => { const s = S.create({seed: 3}); A.deepEqual(S.tap(s), [{type: 'whiff'}]); A.equal(s.combo, 0); while (!S.near(s)?.sweet) S.step(s); const n = S.near(s).thing.n, e = S.tap(s)[0]; A.equal(e.grade, 'perfect'); A.ok(!s.things.some(t => t.n === n)); });
test('each gift changes the flight', () => {
  const run = k => { const s = S.create({seed: 9}); if (k) s.gifts[k] = 1; while (s.phase === 'flying' && s.t < 9) { const o = S.near(s); if (o?.sweet && o.thing.n % 3) S.tap(s); S.step(s); } return JSON.stringify([s.dist, s.alt, s.coins, s.combo, s.dash]); };
  const plain = run(); for (const k of ['gust', 'feather', 'bag', 'echo', 'trail', 'birds', 'warm']) A.notEqual(run(k), plain, k);
  const w = S.create({seed: 1}); const r0 = S.reach(w).open; w.gifts.wide = 1; A.ok(S.reach(w).open > r0); const p = S.create({seed: 1}); p.phase = 'pick'; p.offer = ['rocket', 'net', 'ribbon']; A.equal(S.pick(p, 0), 'rocket'); A.ok(p.dash > 0); A.equal(S.pick(p, 0), null);
  for (const k of S.GIFT_ORDER) for (const l of ['en', 'ko']) A.ok(S.GIFTS[k][l][0] && S.GIFTS[k][l][1]);
});
test('upgrades have no ceiling and every level helps', () => { for (const [k, f] of [['launcher', 'cruise'], ['pilot', 'auto'], ['rider', 'wind']]) for (const n of [0, 12, 60]) A.ok(S.stats({[k]: n + 1})[f] > S.stats({[k]: n})[f], k + n); A.ok(S.stats({wing: 41}).sink < S.stats({wing: 40}).sink); const r = {...S.empty(), coins: 1e12}; for (let i = 0; i < 40; i++) A.ok(S.buy(r, 'launcher')); A.equal(r.levels.launcher, 40); });
test('saves from every earlier version keep coins, levels, planes and best', () => {
  for (const version of [1, 2, 3]) { const v = {version, coins: 321, levels: {launcher: 12, wing: 5, pilot: 3, rider: 2}, flights: 14, best: 5000, craft: 3, unlocked: 4, next: 15, settled: 14, checkpoint: null, last: null}; if (version === 1) delete v.craft, delete v.unlocked; const was = Old.readRecord(structuredClone(v)), r = S.readRecord(v); for (const k of ['coins', 'levels', 'flights', 'best', 'craft', 'unlocked', 'next', 'settled']) A.deepEqual(r[k], was[k], version + ' ' + k); A.equal(r.version, 4); A.ok(r.stops >= 6); A.deepEqual(S.readRecord(JSON.parse(JSON.stringify(r))), r); }
  A.equal(S.readRecord({version: 9, coins: 1}), null); A.equal(S.readRecord(null), null);
});
test('a flight left in the air under the old rules is landed and paid once', () => {
  const run = Old.create(77, {launcher: 3, wing: 2, pilot: 1, rider: 1}, 8, 1, .6, .5, true, true, true, true); for (let i = 0; i < 600; i++) Old.step(run);
  const v = {...Old.empty(), version: 3, coins: 100, levels: {launcher: 3, wing: 2, pilot: 1, rider: 1}, flights: 7, best: 900, craft: 1, unlocked: 1, next: 9, settled: 7, checkpoint: Old.snapshot(run)};
  const r = S.readRecord(v); A.ok(r.landedOld.dist > run.distance); A.equal(r.coins, 100 + r.landedOld.coins); A.equal(r.settled, 8); A.equal(r.checkpoint, null); delete r.landedOld; A.equal(S.readRecord(JSON.parse(JSON.stringify(r))).coins, r.coins);
});
test('a saved flight goes on exactly, and pays once', () => { const r = S.empty(), s = S.create({seed: 4, id: 1}); for (let i = 0; i < 300; i++) S.step(s); r.checkpoint = structuredClone(s); r.next = 2; const back = S.readRecord(JSON.parse(JSON.stringify(r))).checkpoint; for (const x of [s, back]) while (x.phase !== 'landed') x.phase === 'pick' ? S.pick(x, 1) : S.step(x); A.deepEqual(back, s); A.ok(S.settle(r, s)); A.equal(S.settle(r, s), null); r.checkpoint = {...s, phase: 'flying'}; A.equal(S.readRecord(r).checkpoint, null, 'a paid flight is not resumed'); });
test('the offline list holds every file the page loads, and the portal build parses', () => {
  const at = p => new URL('../' + p, import.meta.url), sw = readFileSync(at('sw.js'), 'utf8'), hub = readFileSync(at('../sw.js'), 'utf8');
  const need = new Set(['style.css', 'home.js', 'sky-app.js']); for (const f of need) if (f.endsWith('.js')) for (const m of readFileSync(at(f), 'utf8').matchAll(/from '\.\/([\w.-]+)'/g)) need.add(m[1]);
  for (const f of need) { A.ok(existsSync(at(f)), f); A.ok(sw.includes(`'${f}'`), 'own list: ' + f); A.ok(hub.includes(`./skiffstamp/${f}'`), 'box list: ' + f); } A.ok(sw.includes("'../music.js'")); new Function(bundle());
});
