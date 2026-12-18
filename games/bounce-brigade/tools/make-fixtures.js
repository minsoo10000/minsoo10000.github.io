// Freezes a few share codes so later versions can prove old codes still verify. Run once per ruleset.
'use strict';
const fs = require('fs'), path = require('path'), B = require('../src/engine.js'), { play } = require('./bot.js');
function freeze(file, keys) {
  const out = path.join(__dirname, '..', 'tests', 'fixtures', file);
  if (fs.existsSync(out)) { console.log('exists, not overwritten:', out); return; }
  const codes = keys.map((key, i) => { const st = play(key, 'casual', 21 + i); console.log(key, st.score, st.cause, st.shots + ' shots'); return { key, score: st.score, code: B.shareCode(st) }; });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(codes, null, 1));
}
// numbered stages came later, so they freeze into their own file
freeze('bb1-stage-codes.json', [B.stageKey(1, B.BASE_POOL), B.stageKey(10, B.BASE_POOL), B.stageKey(37, B.UP_IDS, { balls: 2, hearts: 1 }), B.stageKey(80, B.UP_IDS, { balls: 5, hearts: 3, reroll: 1 })]);
// the stage journey (C keys, carry built in) came after that
freeze('bb1-journey-codes.json', [B.chainKey(1, B.BASE_POOL), B.chainKey(2, B.BASE_POOL, {}, { hearts: 3, balls: 7, ups: ['power'] }), B.chainKey(25, B.UP_IDS, { balls: 2, hearts: 1 }, { hearts: 4, balls: 24, ups: ['power', 'fire', 'more', 'power', 'ice', 'heart', 'power', 'split'] }), B.chainKey(40, B.UP_IDS, { balls: 5, hearts: 3, reroll: 1 }, { hearts: 7, balls: 30, ups: Array(14).fill('power').concat(['heart', 'fire', 'split', 'thunder']) })]);
// the endless journey (J keys) came after that
freeze('bb1-endless-codes.json', [B.journeyKeyJ(1, B.BASE_POOL), B.journeyKeyJ(12, B.BASE_POOL, { power: 6, balls: 3, hearts: 1 }, { hearts: 4, balls: 13, ups: ['power', 'fire', 'more', 'ice'] }), B.journeyKeyJ(95, B.UP_IDS, { power: 60, balls: 12, hearts: 5, reroll: 1 }, { hearts: 9, balls: 42, ups: Array(20).fill('power').concat(['heart', 'fire', 'split', 'thunder']) })]);
// the packed field (K journey, G free trip, E daily) came after that
freeze('bb1-dense-codes.json', [B.journeyKeyK(1, B.BASE_POOL), B.journeyKeyK(14, B.BASE_POOL, { power: 6, balls: 3, hearts: 1 }, { hearts: 4, balls: 60, counts: { power: 2, fire: 5, more: 2, ice: 3 } }), B.journeyKeyK(120, B.UP_IDS, { power: 40, balls: 20, hearts: 6, reroll: 3 }, { hearts: 9, balls: 900, counts: { power: 30, fire: 25, split: 20, heart: 10, thunder: 12 } }), B.dailyKeyE('20261218'), B.freeKeyG(424242, B.UP_IDS, 'snow', { power: 3, balls: 2 }, 4)]);
// the big field (P journey with forks and boss treasures, H free trip, N daily) came after that
freeze('bb1-big-codes.json', [B.journeyKeyP(1, B.BASE_POOL), B.journeyKeyP(10, B.BASE_POOL, { power: 4, balls: 2 }, { hearts: 3, balls: 30, counts: { power: 2, fire: 4, more: 2 } }), B.journeyKeyP(31, B.UP_IDS, { power: 20, balls: 10, hearts: 3 }, { hearts: 6, balls: 60, counts: { power: 4, fire: 10, ice: 10, split: 3 }, br: { fire: [1, 0, 0], ice: [0, 0, 1] }, rel: { might: 1, boom: 1, star: 1 } }), B.dailyKeyN('20261218'), B.freeKeyH(424242, B.UP_IDS, 'snow', { power: 3, balls: 2 }, 4)]);
// the brick wall (30 across, Q / U / W keys) came after the 10 x 13 field
freeze('bb1-wall-codes.json', [B.journeyKeyQ(1, B.BASE_POOL), B.journeyKeyQ(10, B.BASE_POOL, { power: 4, balls: 2 }, { hearts: 3, balls: 30, counts: { power: 2, fire: 4, more: 2 } }), B.journeyKeyQ(31, B.UP_IDS, { power: 20, balls: 10, hearts: 3 }, { hearts: 6, balls: 60, counts: { power: 4, fire: 10, ice: 10, split: 3 }, br: { fire: [1, 0, 0], ice: [0, 0, 1] }, rel: { might: 1, boom: 1, star: 1 } }), B.dailyKeyU('20261219'), B.freeKeyW(424242, B.UP_IDS, 'snow', { power: 3, balls: 2 }, 4)]);
// the same math in every browser (R / X / V keys), weekly rules (Y keys) and awakening came after that
freeze('bb1-det-codes.json', [B.journeyKeyR(1, B.BASE_POOL), B.journeyKeyR(10, B.BASE_POOL, { power: 4, balls: 2 }, { hearts: 3, balls: 30, counts: { power: 2, fire: 4, more: 2 } }), B.journeyKeyR(31, B.UP_IDS, { power: 20, balls: 10, hearts: 3 }, { hearts: 6, balls: 60, counts: { power: 4, fire: 10, ice: 10, split: 3 }, br: { fire: [1, 0, 0], ice: [0, 0, 1] }, rel: { might: 1, boom: 1, star: 1 } }), B.dailyKeyV('20261219'), B.weeklyKeyY('20261214'), B.weeklyKeyY('20261221'), B.freeKeyX(424242, B.UP_IDS, 'snow', { power: 3, balls: 2 }, 4)]);
// taller bricks and short early stages (T / M / L / Z keys) came after the phone check
freeze('bb1-tall-codes.json', [B.journeyKey(1, B.BASE_POOL), B.journeyKey(10, B.BASE_POOL, { power: 4, balls: 2 }, { hearts: 3, balls: 30, counts: { power: 2, fire: 4, more: 2 } }), B.journeyKey(31, B.UP_IDS, { power: 20, balls: 10, hearts: 3 }, { hearts: 6, balls: 60, counts: { power: 4, fire: 10, ice: 10, split: 3 }, br: { fire: [1, 0, 0], ice: [0, 0, 1] }, rel: { might: 1, boom: 1, star: 1 } }), B.dailyKey('20261219'), B.weeklyKey('20261214'), B.weeklyKey('20261221'), B.freeKey(424242, B.UP_IDS, 'snow', { power: 3, balls: 2 }, 4)]);
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'bb1-codes.json');
if (fs.existsSync(out)) { console.log('exists, not overwritten:', out); process.exit(0); }
const keys = ['D20261218', 'D20261219', B.freeKeyF(424242, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }), B.freeKeyF(99, B.UP_IDS, 'castle', { balls: 5, hearts: 3, coins: 2 }, 2)];
const codes = keys.map((key, i) => { const st = play(key, 'casual', 21 + i); console.log(key, st.score, st.cause, st.shots + ' shots'); return { key, score: st.score, code: B.shareCode(st) }; });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(codes, null, 1));
