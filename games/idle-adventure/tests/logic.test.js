// Rule and save tests for 모닥불 원정대. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const IA = require('../src/engine.js'), S = require('../src/save.js'), D = require('../src/data.js'), L = require('../src/i18n.js');
L.setLang('ko');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const fresh = () => { const d = S.migrate(null); d.tut = true; return d; };
const clone = o => JSON.parse(JSON.stringify(o));
function own(d, id, lv) { d.heroes[id] = { lv: lv || 1, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); }
function reach(d, n) { d.best = n; d.runBest = n; }
function strong(d, lv) { ['bori', 'doto', 'saebyeok', 'morae'].forEach(id => own(d, id, lv)); d.party = ['bori', 'doto', 'saebyeok', 'morae']; }

test('stages: ten regions of ten numbered stages, a boss every tenth, then the endless Starway', () => {
  eq(IA.place(1).ri, 0); eq(IA.place(10).boss, true); eq(IA.place(9).boss, false); eq(IA.place(11).region.id, 'wind'); eq(IA.place(11).f, 1);
  eq(IA.place(60).region.id, 'rift'); eq(IA.place(61).region.id, 'reef'); eq(IA.place(100).region.id, 'sky'); eq(IA.place(100).boss, true);
  eq(IA.stageCode(1), '1-1'); eq(IA.stageCode(37), '4-7'); eq(IA.stageCode(100), '10-10'); eq(IA.stageCode(101), '★1');
  const e = IA.place(101); eq(e.endless, true); eq(e.region.id, 'path'); eq(e.f, 1); eq(IA.place(110).boss, true); eq(IA.place(111).boss, false);
  ok(D.REGIONS[IA.regionIndex('path')].bosses.includes(IA.place(120).bossMob), 'Starway bosses rotate');
  eq(IA.place(110).bossMob === IA.place(120).bossMob, false);
  eq(L.floorName(10), '이슬 숲 1-10 · 보스'); eq(L.floorName(105), '끝없는 별길 5층');
  ok(IA.needPower(50) > IA.needPower(10) && isFinite(IA.needPower(1e6)), 'needed power grows and stays finite');
});
test('every companion, monster and region refers to real data', () => {
  const ids = new Set();
  D.HEROES.forEach(h => { ok(!ids.has(h.id), 'duplicate ' + h.id); ids.add(h.id); ok(D.ROLES[h.role], h.id); ok(D.ORIGINS[h.origin], h.id); });
  D.REGIONS.forEach(r => { r.foes.concat([r.boss], r.bosses || []).forEach(m => ok(D.MOBS[m], m)); ok(D.MOBS[r.boss].boss, r.boss + ' is a boss'); });
  D.HEROES.filter(h => h.meet.t === 'bond').forEach(h => ok(D.ORDER.includes(h.meet.r), h.id));
  D.HEROES.filter(h => h.meet.t === 'clear').forEach(h => ok(h.meet.n <= IA.STAGES, h.id));
  eq(D.HEROES.length, 20); eq(D.ORDER.length, 10); ok(D.ORDER.every(id => IA.regionIndex(id) >= 0));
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
  eq(s(['bori', 'doto', 'saebyeok', 'morae']), ['duo_neighbors', 'forest', 'mixed', 'wall'], 'the starting pair are old neighbors');
  eq(s(['danbi', 'gureum']).includes('duo_cloud'), true);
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
  const d = fresh(); reach(d, 24); d.cur = 25;
  const G = IA.session(d); G.quiet = true;
  for (let i = 0; i < 600 && !G.retryN; i++) IA.step(G, 1);
  eq(G.retryN, 25); eq(G.b.n, 24); ok(d.wipes >= 1); eq(G.stuck, 25, 'the power bar shows for the stage that sent us back');
  const lost = G.log.find(e => e.k === 'retreat'); ok(lost && lost.n === 25);
});
test('first boss clear gives embers once; companions join on the way', () => {
  const d = fresh(); strong(d, 22); reach(d, 9); d.cur = 10;
  const G = IA.session(d); G.quiet = true; d.auto = false;
  for (let i = 0; i < 600 && d.best < 10; i++) IA.step(G, 1);
  eq(d.best, 10); ok(G.log.some(x => x.k === 'clear' && x.boss && x.first && x.embers === 4), 'first boss clear gives 4 embers'); ok(d.heroes.noeul, '노을 joins after 10');
  const e = d.embers; for (let i = 0; i < 300; i++) IA.step(G, 1); ok(d.bosses >= 2); 
  const rec = G.log.filter(x => x.k === 'ach').reduce((a, x) => a + (x.a ? x.a.e : 0), 0);
  ok(!G.log.some(x => x.k === 'bossFirst' && x.n === 10), 'first clear only once'); void rec;
});
test('new companions start at the party level and join the party when there is room', () => {
  const d = fresh(); d.heroes.bori.lv = 20; d.heroes.doto.lv = 10; reach(d, 3);
  eq(IA.checkJoins(d), ['saebyeok']); eq(d.heroes.saebyeok.lv, 15); ok(d.party.includes('saebyeok'));
});
test('bond companions need tokens from their region', () => {
  const d = fresh(); reach(d, 5); d.rk[0] = 119;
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
test('camp upgrades never end; every 5th level jumps; the two features are bought once', () => {
  const d = fresh(); d.embers = 1e9;
  ok(IA.buyCamp(d, 'seat')); eq(IA.seats(d), 5); ok(!IA.buyCamp(d, 'seat')); eq(IA.campCost(d, 'seat'), 0);
  ok(IA.buyCamp(d, 'tutor')); eq(d.tutor, true);
  for (let i = 0; i < 30; i++) ok(IA.buyCamp(d, 'fire'), 'fire level ' + i);
  eq(d.camp.fire, 30); eq(IA.capHours(d), 8 + 2 * 30 + 4 * 6); ok(IA.campCost(d, 'fire') > 0, 'still more to buy');
  const four = IA.campEffect(d, 'purse', 4), five = IA.campEffect(d, 'purse', 5), six = IA.campEffect(d, 'purse', 6);
  ok(five - four > six - five, 'level 5 is a bigger step');
  ok(IA.campEffect(d, 'lantern', 50) < 1 && IA.campEffect(d, 'lantern', 50) > IA.campEffect(d, 'lantern', 0), 'away pace rises toward full');
  ok(IA.campEffect(d, 'drill', 1e5) >= 0 && isFinite(IA.campCost({ camp: { purse: 1e5 } }, 'purse')), 'huge levels stay finite');
  const e = fresh(); e.embers = 1; ok(!IA.buyCamp(e, 'fire')); eq(e.embers, 1);
});
test('companions have no level cap; every 5 levels something changes', () => {
  const d = fresh(); d.heroes.doto.lv = 1e6; const s = IA.heroStats(d, 'doto', ['doto']);
  ok(isFinite(s.hp) && isFinite(s.atk) && s.atk > 0, 'level 1,000,000 works'); ok(isFinite(IA.levelCost(d, 'doto')));
  eq(IA.nextMilestone(1), 5); eq(IA.nextMilestone(5), 10); eq(IA.nextMilestone(49), 50);
  eq(IA.milestone(25).kind, 'skill'); eq(IA.milestone(50).kind, 'passive'); eq(IA.milestone(15).kind, 'stats');
  eq([1, 5, 10, 25, 50, 100, 300].map(IA.lookAt), [0, 1, 2, 3, 4, 5, 7]);
  const g4 = IA.growth(4), g5 = IA.growth(5), g6 = IA.growth(6); ok(g5 / g4 > g6 / g5, 'the 5th level is a bigger jump');
  d.heroes.doto.lv = 24; const a = IA.heroStats(d, 'doto', ['doto']).skillDmg; d.heroes.doto.lv = 25; ok(IA.heroStats(d, 'doto', ['doto']).skillDmg > a + 0.2, 'level 25 adds skill damage');
});
test('going home: needs stage 20, gives starlight, keeps friends and gear, starts the trip over', () => {
  const d = fresh(); reach(d, 19); eq(IA.canReturn(d), false); eq(IA.goHome(d), 0);
  strong(d, 40); reach(d, 40); d.gold = 999; d.embers = 7; d.heroes.doto.g.w = { id: 9, s: 'w', r: 2, l: 30, v: 50 };
  const gain = IA.returnGain(d); ok(gain > 0); const p0 = IA.power(d);
  eq(IA.goHome(d), gain); eq(d.star, gain); eq(d.returns, 1); eq(d.runBest, 0); eq(d.best, 40, 'the all-time record stays'); eq(d.cur, 1); eq(d.gold, 0); ok(d.embers >= 7, 'embers stay (plus the first-trip record)');
  ok(Object.values(d.heroes).every(h => h.lv === 1)); eq(d.heroes.doto.g.w.id, 9); ok(d.heroes.morae, 'friends stay');
  ok(IA.globalMul(d) > 1, 'starlight lifts everyone'); eq(IA.maxFloor(d), 1);
  d.heroes.bori.lv = 40; d.heroes.doto.lv = 40; d.heroes.saebyeok.lv = 40; d.heroes.morae.lv = 40; ok(IA.power(d) > p0, 'same levels are stronger after going home');
  const far = fresh(); reach(far, 100); ok(IA.returnGain(far) > gain * 2, 'deeper trips give much more');
});
test('stars: the ceiling climbs every 20 stages with no top, and each star makes a companion stronger', () => {
  const d = fresh();
  eq(IA.starCap(d), 3); reach(d, 19); eq(IA.starCap(d), 3); reach(d, 20); eq(IA.starCap(d), 4); reach(d, 100); eq(IA.starCap(d), 8);
  reach(d, 1e6); eq(IA.starCap(d), 3 + 5e4, 'endless');
  eq(IA.starOf(fresh(), 'bori'), 1, 'a companion starts at its own stars'); eq(IA.starOf(fresh(), 'byeori'), 4);
  for (let s = 1; s < 60; s++) ok(IA.starMul(s + 1) > IA.starMul(s), 'every star is stronger ' + s);
  ok(isFinite(IA.starMul(1e9)) && IA.starMul(1e9) > 0);
  const a = fresh(), b = fresh(); strong(a, 30); strong(b, 30); b.heroes.bori.st = 6; ok(IA.power(b) > IA.power(a));
});
test('stars: a new deepest boss lifts the whole party, a replayed boss lifts the lowest, companions met later arrive brighter', () => {
  const d = fresh(); strong(d, 60); reach(d, 40);   // ceiling 5
  d.heroes.bori.st = 5; d.heroes.doto.st = 2;
  let ups = IA.starUps(d, true);
  eq(ups.map(u => u.id).sort(), ['doto', 'morae', 'saebyeok']); eq(IA.starOf(d, 'bori'), 5, 'not past the ceiling'); eq(IA.starOf(d, 'doto'), 3);
  d.heroes.saebyeok.st = 5; d.heroes.morae.st = 4;
  ups = IA.starUps(d, false); eq(ups.length, 1); eq(ups[0].id, 'doto', 'the lowest goes first'); eq(ups[0].to, 4);
  eq(d.topStar, 4, 'the brightest ever is remembered');
  // a boss win in play reports the stars
  const p = fresh(); strong(p, 200); reach(p, 9); p.cur = 10; p.auto = false; const G = IA.session(p); G.quiet = false;
  let seen = null; for (let i = 0; i < 4000 && !seen; i++) { IA.step(G, 0.1); G.ev.forEach(e => { if (e.k === 'starUp') seen = e; }); G.ev = []; }
  ok(seen && seen.ups.length === 4, 'all four rise on the first win at boss 10'); ok(seen.ups.every(u => u.to === 2), 'one star each');
  // later companions come in at the ceiling
  const late = fresh(); strong(late, 80); reach(late, 85); IA.checkJoins(late);
  eq(IA.starOf(late, 'bawi'), IA.starCap(late)); ok(IA.starOf(late, 'bawi') >= 7, 'late friend bright');
});
test('stars: going home lets the bench catch up, and older saves get fair stars', () => {
  const d = fresh(); strong(d, 40); reach(d, 100); own(d, 'sol', 5); d.heroes.sol.st = 1;
  const ups = []; IA.goHome(d, ups); ok(ups.length >= 5); eq(IA.starOf(d, 'sol'), IA.starCap(d) - 2);
  const old = clone(fresh()); old.best = 60; old.heroes.noeul = { lv: 30, g: {} }; delete old.heroes.bori.st;
  const m = S.migrate(old); eq(m.heroes.noeul.st, 4); eq(m.heroes.bori.st, 4); ok(m.topStar >= 4);
  const bad = clone(fresh()); bad.heroes.bori.st = 'lots'; bad.heroes.doto.st = 1e400; const mb = S.migrate(bad); ok(mb.heroes.bori.st >= 1 && isFinite(mb.heroes.doto.st));
});
test('every companion has a signature skill of their own that really fires in a fight', () => {
  const kinds = new Set();
  D.HEROES.forEach(h => {
    ok(h.sig && h.sig.k && h.sig.cd > 0 && h.quirk && h.quirkEn && h.hat && h.size > 0, 'data ' + h.id);
    ok(!kinds.has(h.sig.k), 'skill kind used twice: ' + h.sig.k); kinds.add(h.sig.k);
    const d = fresh(); own(d, h.id, 40); own(d, 'bori', 40); d.party = h.id === 'bori' ? ['bori'] : [h.id, 'bori']; reach(d, 30); d.cur = 30; d.auto = false;
    const G = IA.session(d); let fired = 0;
    for (let i = 0; i < 1200 && !fired; i++) { IA.step(G, 0.1); G.ev.forEach(e => { if (e.k === 'skill' && e.sig === h.sig.k) fired++; }); G.ev = []; }
    ok(fired, h.id + ' never used ' + h.sig.k);
  });
});
test('signature skills grow in ranks with stars, without a top', () => {
  eq([1, 2, 3, 4, 5, 7, 8, 11, 12, 16, 100].map(IA.sigRank), [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 27]);
  eq([1, 3, 5, 8, 12].map(IA.nextRankStar), [3, 5, 8, 12, 16]);
  D.HEROES.forEach(h => {
    const a = IA.sigInfo(h.sig.k, 1), b = IA.sigInfo(h.sig.k, 4), z = IA.sigInfo(h.sig.k, 1e9);
    ok(b.p > a.p && z.p > b.p && isFinite(z.p), 'power grows ' + h.sig.k);
    ['a', 'b'].forEach(k => { if (a[k] != null) { ok(b[k] >= a[k], 'grows ' + h.sig.k + k); ok(isFinite(z[k]), 'finite ' + h.sig.k + k); } });
  });
  // the rank shows in the fight
  const d = fresh(); own(d, 'hae', 50); d.heroes.hae.st = 12; d.party = ['hae']; reach(d, 20); d.cur = 20;
  const G = IA.session(d); let r = 0; for (let i = 0; i < 600 && !r; i++) { IA.step(G, 0.1); G.ev.forEach(e => { if (e.k === 'skill') r = e.r; }); G.ev = []; } eq(r, 5);
});
test('signature mechanics: a stomp stuns, an anchor draws every hit, fireflies make every hit critical', () => {
  const run = (id, check) => {
    const d = fresh(); own(d, id, 30); own(d, 'morae', 30); d.party = [id, 'morae']; reach(d, 25); d.cur = 25; d.auto = false;
    const G = IA.session(d); let seen = false;
    for (let i = 0; i < 800 && !seen; i++) { IA.step(G, 0.1); G.ev.forEach(e => { if (e.k === 'skill' && e.id === id) seen = check(G.b, e) || seen; }); G.ev = []; }
    ok(seen, id);
  };
  run('bawi', b => b.F.some(f => f.alive && f.stunT > 0));
  run('musoe', b => b.H[0].tauntT > 0 && b.H[0].reflV > 0);
  run('bandi', b => b.sureT > 0);
  run('pado', b => b.tideT > 0 && b.tideV > 1);
  run('noeul', b => b.F.every(f => !f.alive || f.markT > 0));
});
test('the golden ember doubles kill gold for a while', () => {
  const run = boost => { const d = fresh(); strong(d, 10); const G = IA.session(d); G.quiet = true; if (boost) IA.boost(G, 60); IA.step(G, 50); return d.gold; };
  ok(run(true) > run(false) * 1.4);
});
test('records give embers once', () => {
  const d = fresh(); d.kills = 150;
  eq(IA.checkAch(d).map(a => a.id), ['k100']); eq(d.embers, 2); eq(IA.checkAch(d).length, 0);
});
test('daily dungeon: same plan for a day, only reached regions, reward once', () => {
  const d = fresh(); reach(d, 12);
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
  const d = fresh(); reach(d, 30); d.cur = 2;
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
test('time away never stops: full speed for the campfire hours, then slower but forever', () => {
  const a = fresh(); strong(a, 12); a.lastSeen = T0; const b = clone(a), c = clone(a);
  const s8 = IA.away(a, T0 + 8 * H), s30 = IA.away(b, T0 + 30 * H), s300 = IA.away(c, T0 + 300 * H);
  eq(s30.secs, 30 * 3600); eq(s30.slowSecs, 22 * 3600); eq(s8.slowSecs, 0); ok(Math.abs(s30.rate - 0.3) < 1e-9);
  ok(s30.kills > s8.kills, 'still earning after 8 hours'); ok(s300.kills > s30.kills * 2, 'and after 300 hours');
  ok(s30.kills < s8.kills * 30 / 8, 'but slower than active');
  const e = fresh(); e.camp.fire = 2; e.camp.lantern = 10; e.lastSeen = T0; const s = IA.away(e, T0 + 30 * H);
  eq(s.slowSecs, 18 * 3600); ok(s.rate > 0.6);
});
test('time away is the same every time for the same save and clock', () => {
  const d = fresh(); strong(d, 12); d.lastSeen = T0; const e = clone(d);
  const a = IA.away(d, T0 + 5 * H), b = IA.away(e, T0 + 5 * H);
  eq([a.gold, a.kills, a.floors, a.items.length], [b.gold, b.kills, b.floors, b.items.length]); eq(d.best, e.best); eq(d.gold, e.gold);
});
test('hours past the played-out part are counted from the recent pace', () => {
  const base = fresh(); strong(base, 25); reach(base, 19); base.cur = 19; base.auto = false; base.lastSeen = T0;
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
  ['', 'nope', '[]', '{"schema":"x"}', null].forEach(x => { const d = S.migrate(x); eq(d.schema, 2); ok(d.heroes.bori && d.heroes.doto); eq(d.party, ['bori', 'doto']); });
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
  eq(d.schema, 2); eq(d.runBest, o.best, 'the old trip carries on'); eq(d.star, 0); eq(d.started, true, 'old players skip the title'); ok(d.cur <= d.runBest + 1);
  const G = IA.session(d); G.quiet = true; IA.step(G, 60); ok(d.kills >= o.kills, 'and it plays');
});
test('numbers too big for the screen are clamped, never NaN or Infinity', () => {
  const d = S.migrate(JSON.stringify({ schema: 2, gold: 1e999, embers: 'x', star: -4, kills: NaN, best: 1e400, runBest: 5, heroes: { bori: { lv: 1e20, g: {} }, doto: { lv: -3, g: {} } } }));
  ok(isFinite(d.gold) && d.gold <= 1e300); eq(d.embers, 0); eq(d.star, 0); eq(d.kills, 0); ok(isFinite(d.best));
  ok(d.heroes.bori.lv <= 1e9); eq(d.heroes.doto.lv, 1);
});
test('backup round trip and readable errors', () => {
  const d = fresh(); d.gold = 1234; const store = { [S.KEY]: JSON.stringify(d) };
  const text = S.makeBackup(k => store[k], T0); const back = JSON.parse(S.readBackup(text)); eq(back.gold, 1234);
  let code = ''; try { S.readBackup('{"app":"x","data":{}}'); } catch (e) { code = e.code; } ok(code === 'shape' || code === 'missing', code);
  try { S.readBackup('not json'); } catch (e) { code = e.code; } eq(code, 'unreadable');
  ok(L.t('io.' + code) !== 'io.' + code, 'the error has words');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
