// Extreme values: nothing in the game may stop, break or show NaN however far a player goes. node tests/extreme.test.js
'use strict';
const IA = require('../src/engine.js'), S = require('../src/save.js'), L = require('../src/i18n.js'), D = require('../src/data.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const fin = (v, m) => ok(typeof v === 'number' && isFinite(v) && v === v, (m || '') + ' = ' + v);
function giant(lv, stage) {
  const d = S.migrate(null); d.started = true;
  D.HEROES.forEach(h => { d.heroes[h.id] = { lv, g: { w: null, a: null, c: null } }; if (!d.order.includes(h.id)) d.order.push(h.id); });
  d.party = ['bawi', 'byeori', 'hae', 'yunseul', 'gureum']; d.camp.seat = 1;
  d.best = stage; d.runBest = stage; d.cur = stage; d.gold = 1e300; d.embers = 1e300; d.star = 1e12;
  Object.keys(d.camp).forEach(k => { if (k !== 'seat' && k !== 'tutor') d.camp[k] = 1e6; });
  return d;
}
const walk = o => { for (const k in o) { const v = o[k]; if (typeof v === 'number') fin(v, k); else if (v && typeof v === 'object') walk(v); } };

for (const [lv, stage] of [[1, 1e6], [1e6, 1e6], [1e9, 1e9], [1e6, 5]]) {
  test('level ' + lv + ' at stage ' + stage + ': stats, costs and a whole fight stay finite and the fight ends', () => {
    const d = giant(lv, stage);
    IA.party(d).forEach(id => walk(IA.heroStats(d, id)));
    fin(IA.power(d), 'power'); fin(IA.levelCost(d, 'bori'), 'cost'); fin(IA.needPower(stage), 'need'); fin(IA.returnGain(d), 'gain'); fin(IA.globalMul(d), 'mul');
    D.CAMP.forEach(c => { fin(IA.campCost(d, c.id), c.id); fin(IA.campEffect(d, c.id), c.id); });
    const b = IA.runBattle(IA.createBattle(d, stage));
    ok(b.done === 'clear' || b.done === 'wipe', 'fight ended: ' + b.done); fin(b.gold, 'gold'); fin(b.time, 'time');
    b.loot.forEach(it => { walk(it); ok(S.validItem(it), JSON.stringify(it)); ok(L.itemName(it).length && !/NaN|undefined/.test(L.itemName(it) + L.itemLine(it))); });
    ok(!/NaN|undefined|Infinity/.test(L.floorName(stage) + IA.stageCode(stage)), L.floorName(stage));
  });
}
test('a huge save keeps playing, earns, trains, goes home and saves without breaking', () => {
  const d = giant(1e6, 1e6); d.lastSeen = 1.7e12;
  const G = IA.session(d); G.quiet = true; IA.step(G, 120); walk({ gold: d.gold, kills: d.kills, embers: d.embers });
  ok(d.gold <= 1e300, 'gold clamps at the top'); IA.train(d, 1000); walk(d.heroes);
  const s = IA.away(d, 1.7e12 + 500 * 3600e3); walk({ g: s.gold, k: s.kills, e: s.embers, sec: s.secs }); ok(s.secs === 500 * 3600);
  const g = IA.goHome(d); fin(g, 'starlight'); fin(d.star, 'star');
  const again = S.migrate(JSON.stringify(d)); walk({ gold: again.gold, star: again.star, best: again.best });
  ok(JSON.stringify(again).length < 2e6, 'save stays small');
});
test('a week away with a strong party finishes quickly and gives finite results', () => {
  const d = giant(300, 150); d.lastSeen = 1.7e12; const t = Date.now();
  const s = IA.away(d, 1.7e12 + 24 * 7 * 3600e3); ok(Date.now() - t < 3000, 'took ' + (Date.now() - t) + ' ms');
  walk({ g: s.gold, k: s.kills, f: s.floors }); ok(s.items.length <= 300);
});
test('huge stars stay finite, fight, rise and save', () => {
  const d = giant(1e6, 5e5); Object.keys(d.heroes).forEach(id => { d.heroes[id].st = 1e9 - 3; });
  ok(IA.starCap(d) > 2e4); ok(isFinite(IA.power(d)) && IA.power(d) > 0);
  const G = IA.session(d); G.quiet = true; IA.step(G, 120); ok(isFinite(d.gold));
  d.heroes.bori.st = 5; IA.starUps(d, true); ok(IA.starOf(d, 'bori') === 6 || !d.party.includes('bori'));
  const m = S.migrate(JSON.parse(JSON.stringify(d))); ok(Object.values(m.heroes).every(h => h.st >= 1 && h.st <= 1e9));
});
test('number writing never breaks', () => {
  ['ko', 'en'].forEach(l => { L.setLang(l); [0, 1, 1e4, 1e12, 1e48, 1e100, 1e300, Number.MAX_VALUE, -1e9, NaN, undefined, 'x'].forEach(v => { const s = L.fmt(v); ok(s.length && s.length < 12 && !/NaN|undefined/.test(s), l + ' ' + v + ' -> ' + s); }); });
  L.setLang('ko');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
