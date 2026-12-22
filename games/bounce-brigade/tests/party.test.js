// The picture walls (key prefix 3): pictures, bomb chains, fused balls, keys, replays and journeys moving over.
'use strict';
const assert = require('node:assert/strict'), B = require('../src/engine.js'), bot = require('../tools/bot.js');
const ALL = B.UP_IDS, key = (n, lvs, extra) => B.partyJourneyKey(n, ALL, {}, Object.assign({ hearts: 3, balls: 12, counts: Object.keys(lvs).length ? { fire: 1 } : {}, rel: {}, lvs }, extra));
function lcg(s) { return () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296; }

// every picture is 15 wide, fits above the floor with room to play, and holds bombs
B.PICTURES.forEach(p => { p.rows.forEach(r => assert.ok(r.length === 8 || r.length === 15, p.id)); assert.ok(p.rows.length <= 11, p.id); assert.ok(p.rows.join('').includes('X'), p.id + ' has a bomb'); });
for (let n = 1; n <= 81; n++) {
  const st = B.newGame(B.partyJourneyKey(n, ALL, {}, n === 1 ? null : { hearts: 3, balls: 12, counts: {}, rel: {}, lvs: {} }));
  assert.ok(st, 'stage ' + n); assert.ok(st.ents.every(e => e.col >= 0 && e.col + e.w <= 15 && e.row >= 0 && e.row + e.h <= 15), 'stage ' + n + ' fits');
  const cells = new Set(); st.ents.forEach(e => { for (let r = 0; r < e.h; r++) for (let c = 0; c < e.w; c++) { const k = (e.row + r) + ':' + (e.col + c); assert.ok(!cells.has(k), 'stage ' + n + ' overlaps at ' + k); cells.add(k); } });
  assert.equal(st.waves, 1); assert.equal(!!st.bossAt, n % 10 === 0);
  assert.ok(B.ballListW(st).types.length >= 10);
}
// stage 1: every monster falls in one hit
assert.ok(B.newGame(B.partyJourneyKey(1, ALL, {})).ents.every(e => e.hp <= 1));

// a bomb sets off the bombs beside it one after another, within the same volley
{ const st = B.newGame(key(2, {})); st.ents = []; [2, 3, 4, 5, 6].forEach((c, i) => st.ents.push({ id: 100 + i, t: 'bomb', col: c, row: 5, w: 1, h: 1, hp: 1, max: 1, shield: 0, frozen: 0, skip: 0 })); st.ents.push({ id: 200, t: 'slime', col: 14, row: 0, w: 1, h: 1, hp: 50, max: 50, shield: 0, frozen: 0, skip: 0 }); B.rebuild(st);
  let booms = [], step = 0; const aim = [...Array(181).keys()].find(k => { const f = B.aimPreview(st, k, 1).first; return f && f.id === 100; });
  B.input(st, B.aimCode(aim)); while (st.phase === 'fly') { B.stepVolley(st); st.events.forEach(e => { if (e.k === 'boom') booms.push(step); }); st.events = []; step++; }
  assert.equal(booms.length, 5, 'all five go off'); assert.ok(new Set(booms).size >= 4, 'one after another, not all at once: ' + booms); }

// fifteen fused balls: one for every pair, each with an effect of its own, and the same shot gives the same result every time
assert.equal(B.FUSED_IDS.length, 15); assert.equal(new Set(B.FUSED_IDS.map(id => B.FUSED[id].text)).size, 15);
B.BALL_IDS.forEach(a => B.BALL_IDS.forEach(b => assert.equal(!!B.fuseOf(a, b), a !== b)));
const power = {};
for (const id of B.FUSED_IDS) {
  let kills = 0, kinds = new Set(), kids = 0;
  for (const k of [40, 70, 88, 110, 140]) {
    const run = () => { const st = B.newGame(key(6, { [id]: 6 })); st.balls = 3; st.specials = [id]; B.input(st, B.aimCode(k)); let g = 0, seen = []; while (st.phase === 'fly' && g++ < 20000) { B.stepVolley(st); st.events.forEach(e => { if (e.k === 'fused') { kinds.add(e.a); seen.push(e.a); } }); if (st.volley) kids = Math.max(kids, st.volley.balls.filter(b => b.kid).length); st.events = []; } assert.notEqual(st.phase, 'fly', id + ' lands'); return [st.kills, st.score, seen.length, JSON.stringify(st.ents)]; };
    const a = run(); assert.deepEqual(run(), a, id + ' is deterministic'); kills += a[0];
  }
  power[id] = kills; assert.ok(kinds.size || kids, id + ' shows its effect'); assert.ok(kids <= B.PARTY.kidMax);
}
console.log('knockouts over five shots:', JSON.stringify(power));
{ const v = Object.values(power), plain = (() => { let n = 0; for (const k of [40, 70, 88, 110, 140]) { const st = B.newGame(key(6, {  fire: 6 })); st.balls = 4; st.specials = []; st.bl = {}; B.shoot(st, k); n += st.kills; } return n; })(); console.log('plain balls:', plain); assert.ok(Math.min(...v) > plain, 'every fused ball beats plain ones'); }

// picking: a lone ball waits, the next different one melts with it, the same pair again makes it stronger
{ const st = B.newGame(key(3, { fire: 2 })); st.phase = 'pick'; st.offer = ['fire', 'ice', 'more']; st.endPick = 1; B.input(st, 'Y');
  assert.deepEqual(st.bl, { steam: 3 }); assert.deepEqual(st.specials, ['steam']); assert.ok(st.events.some(e => e.k === 'melt' && e.id === 'steam' && e.a === 'fire'));
  const nx = B.newGame(B.nextChainKey(st)); assert.equal(nx.stageNo, 4); assert.deepEqual(nx.bl, { steam: 3 });
  nx.phase = 'pick'; nx.offer = ['ice']; nx.endPick = 1; B.input(nx, 'X'); const n2 = B.newGame(B.nextChainKey(nx)); assert.deepEqual(n2.bl, { ice: 1, steam: 3 });
  n2.phase = 'pick'; n2.offer = ['fire']; n2.endPick = 1; B.input(n2, 'X'); assert.deepEqual(n2.bl, { steam: 5 }); }
// a ball that waits always sees a partner among the cards
for (let n = 2; n < 40; n++) { if (n % 10 === 0) continue; const st = B.newGame(key(n, { split: 1 }, { counts: { split: 1 } })); st.ents = [{ id: 1, t: 'bat', col: 7, row: 15, w: 1, h: 1, hp: 1, max: 1, shield: 0, frozen: 0, skip: 0 }]; B.rebuild(st); B.shoot(st, 90); assert.equal(st.phase, 'pick'); assert.ok(st.offer.some(u => B.fuseOf('split', u)), 'stage ' + n + ' offers a partner: ' + st.offer); }

// whole journeys replay and verify from their share code
{ let k = B.partyJourneyKey(1, ALL, { power: 2, balls: 1 }), codes = 0; const r = lcg(5);
  while (k && codes < 11) { const st = B.newGame(k); let g = 0; while (!st.over && g++ < 80) { if (st.phase === 'pick') B.input(st, 'XYZ'[Math.floor(r() * st.offer.length)]); else B.shoot(st, bot.chooseAim(st, 'casual', r)); } const v = B.verify(B.shareCode(st)); assert.ok(v.ok, 'stage ' + st.stageNo + ' verifies'); codes++; k = B.nextChainKey(st); }
  console.log('journey replays:', codes); assert.ok(codes >= 5); }
for (const bad of ['3', '31', key(2, {}).slice(0, -1).replace(/\.$/, ''), key(2, { steam: 5 }) + 'z', key(2, { steam: 5 }).replace(/^[36]/, 'T'), 'T' + key(2, {}).slice(1)]) assert.equal(B.newGame(bad), null, bad);

// a journey on an older wall moves over: same stage, hearts, picks and treasures, its balls paired up, never fewer balls
{ const old = B.extendedJourneyKey(12, ALL, { power: 3, balls: 2, hearts: 1, reroll: 1 }, { hearts: 2, balls: 14, counts: { power: 2, fire: 3, ice: 2, split: 2, heart: 1 }, br: {}, rel: { might: 1 } }), o = B.newGame(old), k = B.partyKeyOf(old), n = B.newGame(k);
  assert.ok(o && n); assert.equal(n.stageNo, 12); assert.equal(n.hearts, 2); assert.equal(n.maxHearts, o.maxHearts); assert.equal(n.power, o.power); assert.equal(n.dmgMul, o.dmgMul); assert.deepEqual(n.rel, o.rel); assert.ok(n.balls >= o.balls); assert.deepEqual(n.bl, { split: 2, steam: 5 }); assert.equal(B.partyKeyOf(k), k); }
for (const f of [B.journeyKeyT, B.journeyKeyQ, B.journeyKeyR, B.journeyKeyP, B.arcJourneyKey]) { const o = f(9, ALL, {}, { hearts: 1, balls: 9, counts: { fire: 5 }, br: {}, rel: {} }); assert.ok(B.newGame(o)); assert.ok(B.newGame(B.partyKeyOf(o)), o); }
assert.equal(B.partyKeyOf('D20261218'), ''); assert.equal(B.partyKeyOf(B.trialKey(2)), '');
console.log('PASS picture walls');

// the daily and the weekly run are picture walls from their start dates: eight boards, a pick after each, the boss last
{ assert.equal(B.dailyKey('20261222'), 'L20261222'); assert.equal(B.dailyKey('20261223'), '420261223'); assert.equal(B.weeklyKey('20261227'), 'Z20261221'); assert.equal(B.weeklyKey('20261230'), '520261228');
  for (const bad of ['520261229', '420260230', '4', '4202612230']) assert.equal(B.newGame(bad), null, bad);
  const r = lcg(3), rules = new Set(), keys = [B.dailyKey('20270101'), B.dailyKey('20270102')]; let boards = 0;
  for (let i = 0, d = new Date(Date.UTC(2026, 11, 28)); i < 6; i++, d = new Date(d.getTime() + 7 * 864e5)) keys.push(B.weeklyKey(d.toISOString().slice(0, 10).replace(/-/g, '')));
  for (const k of keys) {
    let st = B.newGame(k), guard = 0, last = 0; st.maxHearts = st.hearts = 99; assert.ok(st.party && st.waves === 8, k); if (st.rule) rules.add(st.rule);
    const plain = B.newGame(k); assert.deepEqual(plain.ents.map(e => [e.t, e.col, e.row, e.hp]), st.ents.map(e => [e.t, e.col, e.row, e.hp]), 'same board for everyone');
    while (!st.over && guard++ < 600) {
      if (st.stage !== last) { last = st.stage; boards++; assert.equal(st.ents.some(e => B.FOES[e.t].boss), st.stage === 8, k + ' board ' + st.stage); assert.ok(st.ents.filter(e => !e.dead).length > 20, k); }
      if (st.phase === 'pick') { B.input(st, 'XYZ'[guard % 3]); continue; }
      B.shoot(st, 20 + Math.floor(r() * 140));
    }
    assert.ok(st.over, k + ' ends');
    const c = B.newGame(k); guard = 0; while (!c.over && guard++ < 200) { if (c.phase === 'pick') { B.input(c, 'XYZ'[guard % 3]); continue; } B.shoot(c, 20 + Math.floor(r() * 140)); }
    assert.ok(B.verify(B.shareCode(c)).ok, k + ' verifies');
  }
  assert.equal(rules.size, 6); console.log('daily and weekly boards seen:', boards); }
