// First-chapter balance evidence. No packages, private saves or network.
// node tools/balance-intro.js [seeds=12] [stages=8]
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const seeds = Math.max(1, Math.min(60, Math.floor(+process.argv[2] || 12)));
const stages = Math.max(1, Math.min(20, Math.floor(+process.argv[3] || 8)));
for (const rules of [9, 10]) for (const skill of ['good', 'casual', 'naive', 'path', 'drop']) {
  const reached = Array(stages).fill(0), cleared = Array(stages).fill(0), livesOnClear = Array(stages).fill(0), losses = [];
  for (let k = 0; k < seeds; k++) {
    let chain = { n: 0, gold: 0, lives: 0, bag: [] };
    for (let stage = 0; stage < stages; stage++) {
      reached[stage]++;
      const state = LG.createGame(LG.stageAt(stage), { seed: 77 + k * 131 + stage * 997, rules, chain });
      const result = playGame(state.map, 900 + k * 7919 + stage * 271, skill, { state, auto: true, actEvery: 4 });
      if (!result.win) { losses.push({ seed: k, stage: stage + 1, wave: result.wave }); break; }
      cleared[stage]++; livesOnClear[stage] += result.lives; chain = LG.chainCarry(result.st);
    }
  }
  console.log(JSON.stringify({ rules, skill, seeds, stages, reached, cleared, livesOnClear, losses }));
}
