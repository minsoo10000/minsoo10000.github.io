// Writes share codes made with the current rules. Tests check they still verify, so a rule change that
// would break codes people already shared can't slip in unnoticed. node tools/make-fixtures.js
'use strict';
const fs = require('fs'), path = require('path');
const T = require('../src/engine.js'), B = require('./bot.js');
const out = path.join(__dirname, '..', 'tests', 'fixtures', 'ek7-codes.json');
if (fs.existsSync(out)) { console.error('fixtures exist; delete the file first if the rules changed on purpose'); process.exit(1); }
const keys = ['F12345.s1h0.k.-', 'F777.s13h1.m.h2d1', 'D20261218', 'F4242.s16h0.l.h3d3x2'];
const codes = keys.map((k, i) => { const st = B.play(k, { sharp: i === 1 }); return { key: k, score: st.score, wave: st.waveClear, won: st.won, code: T.shareCode(st) }; });
// one run with the two buttons pressed by hand
const st = T.newRun('F99.s1h0.k.-'); st.noEv = true; let g = 0;
while (!st.over && g++ < 100000) { if (st.phase === 'offer') { T.pick(st, 0); continue; } if (T.canFlare(st) && (T.threat(st, 5) || T.nearFire(st, T.burstR(st)) >= 2)) T.flare(st); if (T.canLog(st) && st.hp < st.maxHp * 0.7) T.addLog(st); T.step(st); }
codes.push({ key: st.key, score: st.score, wave: st.waveClear, won: st.won, code: T.shareCode(st) });
// two stages of a journey: the second starts with what the first carried over
const a = B.play('F5150.s1h0.k.-', {}), b = B.play('F5151.s2h0.k.-', { carry: T.summary(a).next });
codes.push({ key: b.key, carry: b.carry, score: b.score, wave: b.waveClear, won: b.won, code: T.shareCode(b) });
fs.writeFileSync(out, JSON.stringify({ ruleset: T.RULESET, codes }, null, 1));
console.log('wrote', out, codes.map(c => c.key + ' ' + c.score).join(', '));
