// Balance simulation: node tools/sim.js [runs]
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const N = +process.argv[2] || 30;
const rows = [];
LG.MAPS.forEach((m, i) => {
  for (const skill of ['good', 'casual']) {
    let wins = 0, lives = 0, waveSum = 0, st3 = 0, firstLoss = [];
    for (let k = 0; k < N; k++) {
      const r = playGame(i, 1000 + k * 7919, skill);
      if (r.win) { wins++; lives += r.lives; if (r.stars === 3) st3++; }
      else firstLoss.push(r.wave);
      waveSum += r.wave;
    }
    firstLoss.sort((a, b) => a - b);
    rows.push({
      map: (i + 1) + ' ' + m.name, bot: skill, win: (wins / N * 100).toFixed(0) + '%',
      avgLivesOnWin: wins ? (lives / wins).toFixed(1) : '-', threeStar: (st3 / N * 100).toFixed(0) + '%',
      medianLossWave: firstLoss.length ? firstLoss[firstLoss.length >> 1] + '/' + m.waves.length : '-'
    });
  }
});
console.table(rows);
if (process.argv.includes('--endless')) {
  const res = [];
  for (let k = 0; k < 8; k++) res.push(playGame(4, 500 + k, 'good', { endless: true, towers: LG.TOWER_ORDER }).wave);
  console.log('endless (map 5, good bot) waves reached:', res.join(', '));
}
