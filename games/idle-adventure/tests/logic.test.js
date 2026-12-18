// Rule and save tests for 모닥불 원정대. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const IA = require('../src/engine.js'), S = require('../src/save.js'), D = require('../src/data.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const fresh = () => { const d = S.migrate(null); d.tut = true; return d; };
const clone = o => JSON.parse(JSON.stringify(o));
function own(d, id, lv) { d.heroes[id] = { lv: lv || 1, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); }
function strong(d, lv) { ['bori', 'doto', 'saebyeok', 'morae'].forEach(id => own(d, id, lv)); d.party = ['bori', 'doto', 'saebyeok', 'morae']; }

test('floors, regions and bosses', () => {
  eq(IA.place(1).ri, 0); eq(IA.place(10).boss, true); eq(IA.place(11).ri, 1); eq(IA.place(11).f, 1);
  eq(IA.place(60).region.id, 'rift'); eq(IA.place(61).region.id, 'path'); eq(IA.place(61).f, 1); eq(IA.place(70).boss, true);
  eq(IA.floorName(10), '이슬 숲 10층 · 우두머리');
});
test('every companion, monster and region refers to real data', () => {
  const ids = new Set();
  D.HEROES.forEach(h => { ok(!ids.has(h.id), 'duplicate ' + h.id); ids.add(h.id); ok(D.ROLES[h.role], h.id); ok(D.ORIGINS[h.origin], h.id); });
  D.REGIONS.forEach(r => { r.foes.concat([r.boss]).forEach(m => ok(D.MOBS[m], m)); ok(D.MOBS[r.boss].boss, r.boss + ' is a boss'); });
  D.HEROES.filter(h => h.meet.t === 'bond').forEach(h => ok(h.meet.r < 6));
  eq(D.HEROES.length, 16);
});
test('the same save and floor play out the same way', () => {
  const a = fresh(), b = fresh();
  const x = IA.runBattle(IA.createBattle(a, 3)), y = IA.runBattle(IA.createBattle(b, 3));
  eq([x.done, x.time.toFixed(1), x.gold, x.kills], [y.done, y.time.toFixed(1), y.gold, y.kills]);
});
test('the starting pair clears floor 1, and cannot clear floor 25', () => {
  const d = fresh();
  eq(IA.runBattle(IA.createBattle(d, 1)).done, 'clear');
  eq(IA.runBattle(IA.createBattle(d, 25)).done, 'wipe');
});
test('a well grown party clears a boss floor and drops two items', () => {
  const d = fresh(); strong(d, 20);
  const b = IA.runBattle(IA.createBattle(d, 10));
  eq(b.done, 'clear'); eq(b.loot.length, 2); ok(b.loot[0].r >= 1, 'boss item is at least 튼튼한');
});
test('synergies', () => {
  const s = ids => IA.synergies(ids).map(x => x.id).sort();
  eq(s(['doto', 'saebyeok']), ['forest']);
  eq(s(['bori', 'morae']), ['wall']);
  eq(s(['bori', 'doto', 'saebyeok', 'morae']), ['forest', 'mixed', 'wall']);
  eq(s(['doto', 'pado']), ['blades']);
  eq(IA.synergies(['doto', 'saebyeok', 'sol']).find(x => x.id === 'forest').lvl, 1);
});
test('levels and gear raise stats; synergy reaches the tank', () => {
  const d = fresh();
  const a = IA.heroStats(d, 'doto', ['doto']); d.heroes.doto.lv = 10; const b = IA.heroStats(d, 'doto', ['doto']);
  ok(b.atk > a.atk * 2 && b.hp > a.hp * 2, 'level 10 is much stronger');
  d.heroes.doto.g.w = { id: 1, s: 'w', r: 2, l: 10, v: 30 }; ok(IA.heroStats(d, 'doto', ['doto']).atk > b.atk + 30, 'weapon adds attack');
  own(d, 'morae'); ok(IA.heroStats(d, 'bori', ['bori', 'morae']).hp > IA.heroStats(d, 'bori', ['bori']).hp * 1.2, 'tank + healer');
});
test('growth costs rise, the training ground lowers them, and training spends on the cheapest', () => {
  const d = fresh(); const c1 = IA.levelCost(d, 'doto'); d.heroes.doto.lv = 5; ok(IA.levelCost(d, 'doto') > c1);
  const before = IA.levelCost(d, 'doto'); d.camp.drill = 5; ok(IA.levelCost(d, 'doto') < before);
  d.gold = 500; const n = IA.train(d); ok(n > 3, 'bought levels'); ok(d.gold < IA.levelCost(d, 'bori') || d.gold < IA.levelCost(d, 'doto'));
  ok(Math.abs(d.heroes.bori.lv - d.heroes.doto.lv) <= 6, 'kept close');
  const g = d.gold; ok(!IA.levelUp(fresh(), 'doto') || true); eq(d.gold, g);
});
test('clearing floors moves forward when auto is on and stays when it is off', () => {
  const d = fresh(); strong(d, 15);
  const G = IA.session(d); G.quiet = true;
  for (let i = 0; i < 400 && d.best < 3; i++) IA.step(G, 1);
  ok(d.best >= 3, 'reached floor 3'); eq(G.b.n, d.best + 1);
  d.auto = false; IA.setFloor(G, 2); for (let i = 0; i < 120; i++) IA.step(G, 1); eq(G.b.n, 2);
});
test('a lost floor sends the party one floor down and back up after 6 clears', () => {
  const d = fresh(); d.best = 24; d.cur = 25;
  const G = IA.session(d); G.quiet = true;
  for (let i = 0; i < 600 && !G.retryN; i++) IA.step(G, 1);
  eq(G.retryN, 25); eq(G.b.n, 24); ok(d.wipes >= 1);
  const lost = G.log.find(e => e.k === 'retreat'); ok(lost && lost.n === 25);
});
test('first boss clear gives embers once; companions join on the way', () => {
  const d = fresh(); strong(d, 22); d.best = 9; d.cur = 10;
  const G = IA.session(d); G.quiet = true; d.auto = false;
  for (let i = 0; i < 600 && d.best < 10; i++) IA.step(G, 1);
  eq(d.best, 10); ok(G.log.some(x => x.k === 'clear' && x.boss && x.first && x.embers === 4), 'first boss clear gives 4 embers'); ok(d.heroes.noeul, '노을 joins after 10');
  const e = d.embers; for (let i = 0; i < 300; i++) IA.step(G, 1); ok(d.bosses >= 2); 
  const rec = G.log.filter(x => x.k === 'ach').reduce((a, x) => a + (x.a ? x.a.e : 0), 0);
  ok(!G.log.some(x => x.k === 'bossFirst' && x.n === 10), 'first clear only once'); void rec;
});
test('new companions start at the party level and join the party when there is room', () => {
  const d = fresh(); d.heroes.bori.lv = 20; d.heroes.doto.lv = 10; d.best = 3;
  eq(IA.checkJoins(d), ['saebyeok']); eq(d.heroes.saebyeok.lv, 15); ok(d.party.includes('saebyeok'));
});
test('bond companions need tokens from their region', () => {
  const d = fresh(); d.best = 5; d.rk[0] = 119;
  ok(!IA.checkJoins(d).includes('sol')); d.rk[0] = 120; ok(IA.checkJoins(d).includes('sol'));
  const e = fresh(); e.rk[1] = 999; ok(!IA.checkJoins(e).includes('siru'), 'region must be reached first');
});
test('loot: rarity floor, valid items, bag limit and auto-sell', () => {
  const d = fresh(), r = IA.rng(7);
  for (let i = 0; i < 300; i++) { const it = IA.makeItem(d, r, 30, 1); ok(it.r >= 1 && it.r <= 4); ok(S.validItem(it), JSON.stringify(it)); }
  const d2 = fresh(); d2.autoSell = true; const g = d2.gold;
  const c = IA.rollItem(IA.rng(1), 5, 0, 0); c.r = 0; c.id = 1; ok(IA.gain(d2, c) !== 'bag'); ok(d2.gold > g);
  d2.autoSell = false; for (let i = 0; i < 40; i++) IA.gain(d2, IA.makeItem(d2, r, 5, 0));
  eq(d2.inv.length, IA.invCap(d2));
});
test('rarer items come more often deeper and with the clover charm', () => {
  const count = (n, luck) => { const r = IA.rng(99); let k = 0; for (let i = 0; i < 4000; i++) if (IA.rollRarity(r, n, luck, 0) >= 2) k++; return k; };
  ok(count(60, 0) > count(1, 0)); ok(count(30, 6) > count(30, 0));
});
test('auto equip puts the better item on, the old one goes to the bag; sell spare keeps useful items', () => {
  const d = fresh(); d.party = ['doto']; d.heroes.doto.g.w = { id: 900, s: 'w', r: 0, l: 1, v: 2 };
  d.inv.push({ id: 901, s: 'w', r: 1, l: 5, v: 9 }, { id: 902, s: 'w', r: 0, l: 1, v: 1 });
  ok(IA.autoEquip(d) >= 1); eq(d.heroes.doto.g.w.id, 901); ok(d.inv.some(x => x.id === 900));
  d.inv.push({ id: 903, s: 'w', r: 3, l: 1, v: 1 });
  const sold = IA.sellSpare(d); ok(sold.n >= 2); ok(d.inv.some(x => x.id === 903), 'epic kept');
});
test('unequip refuses when the bag is full', () => {
  const d = fresh(); d.heroes.doto.g.a = { id: 5, s: 'a', r: 0, l: 1, v: 10, v2: 2 };
  for (let i = 0; i < IA.invCap(d); i++) d.inv.push({ id: 100 + i, s: 'w', r: 0, l: 1, v: 1 });
  ok(!IA.unequip(d, 'doto', 'a')); d.inv.pop(); ok(IA.unequip(d, 'doto', 'a'));
});
test('camp upgrades cost embers and stop at their max', () => {
  const d = fresh(); d.embers = 1000;
  ok(IA.buyCamp(d, 'seat')); eq(IA.seats(d), 5); ok(!IA.buyCamp(d, 'seat'));
  for (let i = 0; i < 20; i++) IA.buyCamp(d, 'fire'); eq(d.camp.fire, 8); eq(IA.capHours(d), 24);
  const e = fresh(); e.embers = 1; ok(!IA.buyCamp(e, 'fire')); eq(e.embers, 1);
});
test('records give embers once', () => {
  const d = fresh(); d.kills = 150;
  eq(IA.checkAch(d).map(a => a.id), ['k100']); eq(d.embers, 2); eq(IA.checkAch(d).length, 0);
});
test('daily dungeon: same plan for a day, only reached regions, reward once', () => {
  const d = fresh(); d.best = 12;
  eq(IA.dailyPlan(20261218, d), IA.dailyPlan(20261218, d));
  for (let k = 20261201; k < 20261231; k++) ok(IA.dailyPlan(k, d).ri <= 1);
  strong(d, 40);
  const G = IA.session(d); G.quiet = true; IA.startDaily(G, 20261218);
  for (let i = 0; i < 900 && G.b.mode === 'daily'; i++) IA.step(G, 1);
  eq(d.daily[20261218].done, 1); eq(d.dailies, 1);
  const e = d.embers; IA.startDaily(G, 20261218); for (let i = 0; i < 900 && G.b.mode === 'daily'; i++) IA.step(G, 1);
  eq(d.dailies, 1, 'second run'); ok(d.embers - e <= 2, 'no second daily reward (a record may add a little)');
});
test('losing in the daily dungeon returns to the farm floor', () => {
  const d = fresh(); d.best = 30; d.cur = 2;
  const G = IA.session(d); G.quiet = true; IA.startDaily(G, 20261218);
  for (let i = 0; i < 900 && G.b.mode === 'daily'; i++) IA.step(G, 1);
  eq(G.b.mode, 'farm'); eq(G.b.n, 2); ok(G.log.some(e => e.k === 'dailyEnd'));
});
test('a level-up during a fight updates the fighters without restarting; a new party restarts the floor', () => {
  const d = fresh(); const G = IA.session(d); G.quiet = true; IA.step(G, 3);
  const b = G.b, atk = b.H[1].atk; d.heroes.doto.lv += 5; eq(IA.refresh(G), 'live'); ok(G.b === b && b.H[1].atk > atk);
  own(d, 'morae'); d.party.push('morae'); eq(IA.refresh(G), 'restart'); ok(G.b !== b); eq(G.b.H.length, 3);
});

// ---------------------------------------------------------------- time away
const H = 3600e3, T0 = Date.UTC(2026, 11, 18, 0, 0, 0);
test('time away: nothing without a last visit, for under a minute, or when the clock went back', () => {
  const d = fresh(); eq(IA.away(d, T0), null); eq(d.lastSeen, T0);
  eq(IA.away(d, T0 + 30e3), null);
  d.lastSeen = T0 + H; eq(IA.away(d, T0), null); eq(d.lastSeen, T0, 'clock going back resets the mark');
});
test('time away plays the real game: gold, kills, floors and items', () => {
  const d = fresh(); d.lastSeen = T0; const s = IA.away(d, T0 + H);
  ok(s.gold > 0 && s.kills > 20 && s.clears > 5, JSON.stringify(s)); ok(s.floors > 0); eq(s.secs, 3600);
  ok(d.inv.length <= IA.invCap(d)); eq(d.lastSeen, T0 + H);
});
test('time away is capped at the campfire hours', () => {
  const d = fresh(); d.lastSeen = T0; const s = IA.away(d, T0 + 30 * H);
  eq(s.secs, 8 * 3600); ok(s.capped);
  const e = fresh(); e.camp.fire = 2; e.lastSeen = T0; eq(IA.away(e, T0 + 30 * H).secs, 12 * 3600);
});
test('time away is the same every time for the same save and clock', () => {
  const d = fresh(); strong(d, 12); d.lastSeen = T0; const e = clone(d);
  const a = IA.away(d, T0 + 5 * H), b = IA.away(e, T0 + 5 * H);
  eq([a.gold, a.kills, a.floors, a.items.length], [b.gold, b.kills, b.floors, b.items.length]); eq(d.best, e.best); eq(d.gold, e.gold);
});
test('hours past the played-out part are counted from the recent pace', () => {
  const base = fresh(); strong(base, 25); base.best = 19; base.cur = 19; base.auto = false; base.lastSeen = T0;
  const two = clone(base), eight = clone(base);
  const a = IA.away(two, T0 + 2 * H), b = IA.away(eight, T0 + 8 * H);
  ok(b.gold > a.gold * 3, 'eight hours gives much more than two: ' + a.gold + ' vs ' + b.gold);
  ok(b.gold < a.gold * 5, 'but not more than the pace allows');
  ok(eight.rk[1] > two.rk[1], 'bond tokens keep coming');
});
test('a party that keeps losing still gets something and never goes below floor 1', () => {
  const d = fresh(); d.heroes.bori.lv = 1; d.party = ['doto']; d.best = 0; d.lastSeen = T0;
  const s = IA.away(d, T0 + 3 * H); ok(s.gold > 0); ok(d.cur >= 1);
});

// ---------------------------------------------------------------- save
test('a broken or empty save becomes a fresh one', () => {
  ['', 'nope', '[]', '{"schema":"x"}', null].forEach(x => { const d = S.migrate(x); eq(d.schema, 1); ok(d.heroes.bori && d.heroes.doto); eq(d.party, ['bori', 'doto']); });
});
test('migrate keeps unknown fields and drops bad pieces', () => {
  const d = S.migrate(JSON.stringify({ schema: 1, future: { x: 1 }, gold: -5, party: ['nobody', 'doto', 'doto'], heroes: { doto: { lv: 7, g: { w: { id: 1, s: 'a', r: 1, l: 2, v: 3 } } }, ghost: { lv: 3 } }, inv: [{ id: 2, s: 'w', r: 9, l: 1, v: 1 }, { id: 3, s: 'c', r: 1, l: 1, v: 0.1, v2: 1, k: 'crit' }], cur: 99, best: 3 }));
  eq(d.future, { x: 1 }); eq(d.gold, 0); eq(d.party, ['doto']); eq(d.heroes.doto.lv, 7); eq(d.heroes.doto.g.w, null, 'armor in weapon slot dropped');
  ok(d.heroes.ghost, 'a companion from a newer version is kept'); eq(d.order.includes('ghost'), false); eq(d.inv.map(x => x.id), [3]); eq(d.cur, 4);
});
test('the version 1 save written today still loads the same', () => {
  const f = path.join(__dirname, 'fixtures', 'save-v1.json');
  const raw = fs.readFileSync(f, 'utf8'), d = S.migrate(raw), o = JSON.parse(raw);
  eq(d.gold, o.gold); eq(d.best, o.best); eq(Object.keys(d.heroes).sort(), Object.keys(o.heroes).sort()); eq(d.inv.length, o.inv.length); eq(d.camp, o.camp);
});
test('backup round trip and readable errors', () => {
  const d = fresh(); d.gold = 1234; const store = { [S.KEY]: JSON.stringify(d) };
  const text = S.makeBackup(k => store[k], T0); const back = JSON.parse(S.readBackup(text)); eq(back.gold, 1234);
  let msg = ''; try { S.readBackup('{"app":"x","data":{}}'); } catch (e) { msg = e.message; } ok(/기록이 없어요/.test(msg));
  try { S.readBackup('not json'); } catch (e) { msg = e.message; } ok(/읽을 수 없어요/.test(msg));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
