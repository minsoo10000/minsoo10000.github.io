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
freeze('bb1-endless-codes.json', [B.journeyKey(1, B.BASE_POOL), B.journeyKey(12, B.BASE_POOL, { power: 6, balls: 3, hearts: 1 }, { hearts: 4, balls: 13, ups: ['power', 'fire', 'more', 'ice'] }), B.journeyKey(95, B.UP_IDS, { power: 60, balls: 12, hearts: 5, reroll: 1 }, { hearts: 9, balls: 42, ups: Array(20).fill('power').concat(['heart', 'fire', 'split', 'thunder']) })]);
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'bb1-codes.json');
if (fs.existsSync(out)) { console.log('exists, not overwritten:', out); process.exit(0); }
const keys = ['D20261218', 'D20261219', B.freeKey(424242, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }), B.freeKey(99, B.UP_IDS, 'castle', { balls: 5, hearts: 3, coins: 2 }, 2)];
const codes = keys.map((key, i) => { const st = play(key, 'casual', 21 + i); console.log(key, st.score, st.cause, st.shots + ' shots'); return { key, score: st.score, code: B.shareCode(st) }; });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(codes, null, 1));
