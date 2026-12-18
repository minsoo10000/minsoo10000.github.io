// Finds a fair HP multiplier for every made stage: the good bot must win all 8 tries and the casual
// bot enough of them (more in chapter 1). Run: node tools/calibrate-stages.js [part parts]
// The result goes into STAGE_HP in src/engine.js; after that the stage test keeps it honest.
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const [part, parts] = [+process.argv[2] || 0, +process.argv[3] || 1];
const out = {};
LG.STAGES.forEach((id, i) => {
  if (typeof id === 'number' || i % parts !== part) return;
  const m = LG.getMap(id), base = m.hpMul, needCasual = m.chapter === 1 ? 6 : 3;
  let hp = base, ok = false, tries = 0;
  for (; tries < 8 && !ok; tries++) {
    m.hpMul = hp;
    let good = 0, casual = 0;
    for (let k = 0; k < 8; k++) {
      if (playGame(id, 1000 + k * 7919, 'good').win) good++;
      if (playGame(id, 2000 + k * 7919, 'casual').win) casual++;
    }
    ok = good === 8 && casual >= needCasual;
    if (!ok) hp = Math.round(hp * 0.92 * 100) / 100;
    else out[id] = { hp, good, casual };
  }
  if (!ok) out[id] = { hp, fail: true };
  m.hpMul = base;
  console.error(id, JSON.stringify(out[id]));
});
console.log(JSON.stringify(out));
