// Writes tests/fixtures/golden-lg6.json: a bot's daily run (rules 6) as a share code, with the score and a
// fingerprint of the final state. tests/golden.test.js and the browser smoke test replay it and must get the
// same numbers bit for bit. Only rerun this when a rules change is meant to change old results.
// Run: node tools/make-golden.js [day] [stopAt]
'use strict';
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const day = +(process.argv[2] || 20261214), stopAt = +(process.argv[3] || 70);
const st = LG.dailyGame(day, 6);
playGame(0, 7, 'good', { state: st, endless: true, stopAt });
const code = LG.shareCode(st);
const r = LG.replayShare(code);
const out = { day, code, score: r.score, wave: r.st.wave, legends: r.st.legends.map(l => (typeof l === 'string' ? l : l.type)), fp: LG.fingerprint(r.st) };
fs.writeFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'golden-lg6.json'), JSON.stringify(out, null, 1) + '\n');
console.log({ day, score: out.score, wave: out.wave, legends: out.legends, fp: out.fp, moves: st.log.length, len: code.length });
