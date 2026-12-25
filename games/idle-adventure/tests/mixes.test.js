'use strict';
// Fused companions and the one-tap round (2.7).
const A = require('node:assert/strict');
const IA = require('../src/engine.js'), S = require('../src/save.js'), L = require('../src/i18n.js'), D = IA.D;
let at = Date.UTC(2026, 11, 22, 3); IA.setClock(() => at);
function save(over) { const d = S.migrate(null); d.created = 7; d.started = true; return Object.assign(d, over || {}); }
function own(d, id, lv, st) { if (!d.heroes[id]) { d.heroes[id] = { lv: lv || 1, st: st || 3, g: { w: null, a: null, c: null } }; d.order.push(id); } }
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok ' + name); };

test('ten pairs, ten new skills, both languages', () => {
  A.equal(D.MIXES.length, 10); A.equal(D.HEROES.length, 20);
  const duo = D.SYN.filter(s => s.kind === 'duo').map(s => s.id);
  A.deepEqual(D.MIXES.map(m => m.syn).sort(), duo.slice().sort());
  const kinds = new Set(D.HEROES.map(h => h.sig.k));
  D.MIXES.forEach(m => {
    const pair = D.SYN.find(s => s.id === m.syn).k; A.deepEqual(m.of, pair, m.id);
    A.ok(!kinds.has(m.sig.k), m.id + ' fights in a way of its own'); kinds.add(m.sig.k);
    ['name', 'en', 'pd', 'pdEn', 'quirk', 'quirkEn'].forEach(k => A.ok(m[k], m.id + ' ' + k)); A.equal(m.tune.length, 6);
    ['ko', 'en'].forEach(lang => { L.setLang(lang); [1, 5, 40].forEach(r => { const s = L.sigDesc(m, IA.sigInfo(m.sig.k, r)); A.ok(!/[{}]|NaN|undefined/.test(s), s); }); A.ok(!/[{}]/.test(L.meetText(m))); });
  });
  A.equal(new Set(D.MIXES.map(m => m.hat)).size, 10);
});

test('a pair fuses only when it is ready, keeps both friends and takes the seat with its gear', () => {
  const d = save(); d.heroes.bori.lv = 12; d.heroes.doto.lv = 15; d.heroes.bori.g.a = { id: 9, s: 'a', r: 1, l: 5, v: 50, v2: 2 };
  A.equal(IA.fuse(d, 'mix_oak'), null); A.deepEqual(IA.mixReady(d), []);
  d.bond = { bori: 25, doto: 24 }; A.equal(IA.fuse(d, 'mix_oak'), null);
  d.bond.doto = 25; A.deepEqual(IA.mixReady(d), ['mix_oak']);
  const before = IA.power(d), r = IA.fuse(d, 'mix_oak'), me = d.heroes.mix_oak;
  A.ok(r && r.joined && r.out === 'bori'); A.ok(d.heroes.bori && d.heroes.doto); A.equal(me.lv, 15); A.equal(me.g.a.id, 9); A.equal(d.heroes.bori.g.a, null);
  A.equal(d.party[0], 'mix_oak'); A.ok(IA.power(d) > before * 1.3, 'much stronger'); A.equal(IA.fuse(d, 'mix_oak'), null, 'only once');
  A.ok(IA.synergies(['mix_oak']).some(x => x.id === 'duo_neighbors'), 'the pair bonus alone');
  A.equal(IA.ownedCount(d), 2, 'the twenty friends are still counted on their own');
  const back = S.migrate(JSON.stringify(d)); A.ok(back.heroes.mix_oak && back.party[0] === 'mix_oak' && back.order.includes('mix_oak'));
});

test('memory pieces of either friend pay, and only what is asked', () => {
  const d = save(); own(d, 'morae'); own(d, 'pado'); d.bond = { morae: 99, pado: 99 };
  A.ok(!IA.mixState(d, 'mix_tide').ready); d.copies = { pado: 3 }; A.ok(IA.mixState(d, 'mix_tide').ready);
  IA.fuse(d, 'mix_tide'); A.equal(IA.copiesOf(d, 'pado'), 3 - IA.HERO.mix_tide.pieces);
});

test('melting skills never touches a fused companion', () => {
  const d = save(); ['musoe', 'ikki', 'bawi', 'mix_oak'].forEach(id => own(d, id, 5, 2)); d.heroes.bori.st = 2; d.copies = { musoe: 5, ikki: 5, mix_oak: 5, bawi: 5 };
  A.ok(IA.canSkillSynth(d, 'bori', ['musoe', 'ikki'])); A.ok(!IA.canSkillSynth(d, 'mix_oak', ['musoe', 'ikki'])); A.ok(!IA.canSkillSynth(d, 'bori', ['musoe', 'mix_oak']));
  IA.skillChoices(d, 'bori', ['musoe', 'ikki']).choices.forEach(c => A.ok(!IA.isMix(c.source)));
});

// a fight where the fused companion's skill fires right away
function fight(id, mates, stage, tune) {
  const d = save({ best: 60, runBest: 60, cur: stage || 41, auto: false }); own(d, id, 40, 6); mates.forEach(m => own(d, m, 40, 5)); d.heroes.bori.lv = d.heroes.doto.lv = 40; d.party = [id].concat(mates);
  if (tune) tune(d); const b = IA.createBattle(d, stage || 41, {}); let g = 0; while (b.phase !== 'fight' && g++ < 100) IA.tick(b);
  b.F.forEach(f => { f.hp = f.max = 1e9; f.atk = 200; }); b.H.forEach(h => { h.cd = 99; h.max = h.hp = 60000; }); b.H[0].cd = 0; b.ev = [];
  return { d, b, me: b.H[0], run(sec) { const k = Math.round(sec / IA.T); for (let i = 0; i < k; i++) IA.tick(b); return b; } };
}
test('oak: holds every blow, then bursts it back', () => {
  const f = fight('mix_oak', ['saebyeok', 'morae']); f.run(.1); A.ok(f.me.oakT > 0); f.b.F.forEach(x => { x.t = 0; }); f.run(2);
  A.ok(f.me.oakStore > 0); A.ok(f.b.H.slice(1).every(h => h.hp === h.max), 'nobody else was touched'); const hp = f.b.F[0].hp, last = f.b.F[f.b.F.length - 1].hp; f.run(7);
  A.ok(f.b.ev.some(e => e.k === 'oakburst')); A.ok(f.b.F[f.b.F.length - 1].hp < last && f.b.F[0].hp < hp);
});
test('captain: every foe hit spills gold', () => { const f = fight('mix_tide', ['bori']); f.run(.1); A.equal(f.b.ev.filter(e => e.k === 'spill').length, f.b.F.length); A.ok(f.b.gold > 0); });
test('captain: the spilled gold reaches the purse', () => {
  const d = save({ best: 60, runBest: 60, cur: 41, auto: false, gold: 0 }); own(d, 'mix_tide', 40, 6); own(d, 'bori', 40, 5); d.party = ['mix_tide', 'bori'];
  const G = IA.session(d, { at: Date.UTC(2026, 11, 20) }); G.b.H[0].cd = 0; G.b.F.forEach(f => { f.hp = f.max = 1e9; });
  let g = 0; while (!d.gold && g++ < 600) IA.step(G, IA.T); A.ok(d.gold > 0, 'nothing fell, so all of it is spilled gold'); A.equal(d.kills | 0, 0);
});
test('daybreak: the whole party strikes at once, all critical', () => { const f = fight('mix_dawn', ['bori', 'doto']); f.run(.05); const hits = f.b.ev.filter(e => e.k === 'hit' && e.side === 'f'); A.ok([0, 1, 2].every(s => hits.some(h => h.from === s))); A.ok(hits.every(h => h.crit)); });
test('encore: every friend uses their own skill again', () => { const f = fight('mix_song', ['doto', 'saebyeok', 'noeul']); f.run(.05); A.deepEqual(f.b.ev.filter(e => e.k === 'skill').map(e => e.i).sort(), [0, 1, 2, 3]); });
test('galaxy: foes stand still', () => { const f = fight('mix_star', ['bori']); f.run(.05); f.b.ev = []; f.b.F.forEach(x => { x.t = 0; }); f.run(1.5); A.ok(f.b.freezeT > 0); A.ok(!f.b.ev.some(e => e.k === 'act' && e.side === 'f')); });
test('sun: burns every foe every second, then bursts', () => { const f = fight('mix_sun', ['bori']); f.me.t = 99; f.b.H[1].t = 99; f.run(.05); const a = f.b.F.map(x => x.hp); f.run(1.2); A.ok(f.b.F.every((x, i) => x.hp < a[i])); f.run(12); A.ok(f.b.ev.some(e => e.k === 'sunset')); });
test('giant: basic blows reach every foe', () => { const f = fight('mix_moss', ['morae']); f.run(.05); A.ok(f.me.giantT > 0); f.b.H[1].t = 99; f.b.ev = []; f.run(1); A.ok(f.b.ev.some(e => e.k === 'smash')); A.equal(new Set(f.b.ev.filter(e => e.k === 'hit' && e.from === 0).map(e => e.i)).size, f.b.F.length); });
test('landslide: pinned foes take double', () => { const f = fight('mix_echo', ['bori']); f.run(.05); A.ok(f.b.F.every(x => x.stunT > 0 && x.markV === 1)); });
test('rainbow: lifts the fallen and nobody falls', () => { const f = fight('mix_rain', ['bori', 'doto']); f.b.H[1].alive = false; f.b.H[1].hp = 0; f.run(.05); A.ok(f.b.H[1].alive); f.b.F.forEach(x => { x.atk = 1e8; x.t = 0; }); f.run(1); A.ok(f.b.H.every(h => h.alive && h.hp >= 1)); });
test('mirror: two more selves strike', () => { const f = fight('mix_edge', ['morae']); f.run(.05); f.b.ev = []; f.me.t = 0; f.run(.1); A.equal(f.b.ev.filter(e => e.k === 'clone').length, 2); });

test('one tap does the whole round and leaves what a fusion needs', () => {
  const d = save({ gold: 5000, embers: 30, best: 20, runBest: 20 }); own(d, 'morae'); own(d, 'pado'); d.party = ['bori', 'doto', 'morae', 'pado'];
  d.inv = [{ id: 1, s: 'a', r: 2, l: 12, v: 90, v2: 6 }, { id: 2, s: 'w', r: 2, l: 12, v: 40 }]; d.copies = { bori: 3, pado: 3 };
  const todo = IA.careTodo(d); A.ok(todo.gear >= 2 && todo.camp === 1); A.equal(todo.awaken, 1, 'pado keeps the piece the captain waits for');
  const r = IA.care(d); A.ok(r.levels > 0 && r.gear >= 2 && r.after > r.before); A.deepEqual(r.awaken.map(x => x.id), ['bori']); A.equal(IA.copiesOf(d, 'pado'), 3); A.equal(r.camp[0], 'tutor'); A.ok(d.camp.purse && d.camp.drill);
  const left = IA.careTodo(d); A.deepEqual([left.gear, left.awaken, left.camp], [0, 0, 0]);
  const e = save({ gold: 500, embers: 30 }); const q = IA.care(e, { camp: false, gear: false, awaken: false }); A.equal(q.camp.length, 0); A.equal(e.embers, 30); A.ok(q.levels > 0);
});
test('the strongest party is at least as strong, with a guard and a healer', () => {
  const d = save({ best: 60 }); D.HEROES.slice(0, 14).forEach((h, i) => own(d, h.id, 10 + i, 3)); d.party = ['bori', 'doto', 'saebyeok', 'sol'];
  const p = IA.bestParty(d); A.equal(p.length, IA.seats(d)); A.ok(IA.power(d, p) >= IA.power(d)); A.ok(p.some(x => IA.HERO[x].role === 'tank') && p.some(x => IA.HERO[x].role === 'healer')); A.equal(IA.HERO[p[0]].role, 'tank');
});
test('a long run with fused companions stays finite and repeatable', () => {
  const play = () => { const d = save({ best: 120, runBest: 119, cur: 120 }); D.MIXES.forEach(m => own(d, m.id, 60, 9)); d.party = ['mix_oak', 'mix_edge', 'mix_song', 'mix_rain']; const G = IA.session(d, { at }); IA.step(G, 1800); return JSON.stringify([d.gold, d.best, d.kills, d.copies]); };
  const a = play(); A.equal(a, play()); A.ok(!/null|NaN/.test(a));
});
console.log(n + ' fusion tests passed');
