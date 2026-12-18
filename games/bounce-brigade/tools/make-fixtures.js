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
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'bb1-codes.json');
if (fs.existsSync(out)) { console.log('exists, not overwritten:', out); process.exit(0); }
const keys = ['D20261218', 'D20261219', B.freeKey(424242, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }), B.freeKey(99, B.UP_IDS, 'castle', { balls: 5, hearts: 3, coins: 2 }, 2)];
const codes = keys.map((key, i) => { const st = play(key, 'casual', 21 + i); console.log(key, st.score, st.cause, st.shots + ' shots'); return { key, score: st.score, code: B.shareCode(st) }; });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(codes, null, 1));
