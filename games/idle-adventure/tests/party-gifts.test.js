'use strict';
// Gold charms and talents count whoever carries them, the season's gold stays after a level-up, and party gifts grow every 50 levels.
const A = require('node:assert/strict'), IA = require('../src/engine.js'), S = require('../src/save.js'), D = require('../src/data.js');
IA.setClock(() => 1797710000000);
const near = (a, b, why) => A.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), why + ': ' + a + ' / ' + b);
const save = (ids, lv = 10) => { const d = S.migrate(null); ids.forEach(id => { d.heroes[id] = { lv, g: {} }; }); d.party = ids.slice(); return d; };
const calm = { week: { m: {} }, season: { oi: -1 } };
const plain = D.HEROES.filter(h => !h.p.auraGold && !h.p.gold).slice(0, 3).map(h => h.id);
const charm = { id: 'x', s: 'c', r: 1, l: 5, v: 0.2, v2: 1, k: 'gold' };

const base = IA.createBattle(save(plain), 10, calm).goldMul;
plain.forEach((id, i) => { const d = save(plain); d.heroes[id].g.c = charm; near(IA.createBattle(d, 10, calm).goldMul, base + 0.2 * IA.globalMul(d), 'charm on seat ' + (i + 1)); });
{ const d = save(plain); plain.forEach(id => { d.heroes[id].g.c = charm; }); near(IA.createBattle(d, 10, calm).goldMul, base + 0.6 * IA.globalMul(d), 'three charms add up'); }

{ // a level-up in the middle of a fight keeps the season's extra gold
  const d = save(plain), G = IA.session(d), inSeason = IA.createBattle(d, 1, { week: { m: {} }, season: Object.assign({}, IA.seasonAt(1797710000000), { oi: IA.place(1).oi }) });
  G.b = inSeason; const before = inSeason.goldMul; near(before, IA.createBattle(d, 1, calm).goldMul * 1.25, 'season bonus');
  A.equal(IA.refresh(G), 'live'); near(G.b.goldMul, before, 'season bonus after a level-up');
}
{ // the hero page promises ×1.5 at level 50 for party gifts too
  const h = D.HEROES.find(x => x.p.auraAtk), id = h.id, other = plain.find(x => x !== id), bonus = lv => {
    const d = save([other], 10), alone = IA.heroStats(d, other, [other]).atk; d.heroes[id] = { lv, g: {} };
    return IA.heroStats(d, other, [other, id]).atk / alone - 1; };
  near(bonus(50) / bonus(49), 1.5, 'party gift at level 50'); near(bonus(100) / bonus(49), 2, 'party gift at level 100');
}
console.log('PASS party gifts: gold from any seat, season gold after a level-up, party gifts grow with level');
