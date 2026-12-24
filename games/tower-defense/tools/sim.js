// Balance simulation with the bots (no packages).
//   node tools/sim.js [adventures]      the adventure as a new player plays it today: stages in a row from 1-1 with the
//                                       game's current rules (LG.ADVENTURE_RULES), automatic waves, lanterns and gold
//                                       carried, no permanent upgrades; prints how far each bot gets and where it stops
//   node tools/sim.js [runs] --maps     the five old hand-made maps one at a time (rules from before the campaign)
//   node tools/sim.js [runs] --endless  also: how far the good bot gets in the old endless map 5
// Other tools: tools/chain-sim.js (adventures with permanent upgrades, RULES= to pick rules),
//              tools/balance-intro.js (first-chapter funnel, rules 9 vs 10), tools/first-stage.js (stage 1-1 only).
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const args = process.argv.slice(2), N = +args.find(a => /^\d+$/.test(a)) || (args.includes('--maps') ? 30 : 8);

function adventure(skill, k, maxStage) {
  let chain = { n: 0, gold: 0, lives: 0, bag: [] }, i = 0, lostAt = null;
  for (; i < maxStage; i++) {
    const id = LG.stageAt(i);
    const st = LG.createGame(id, { seed: 77 + k * 131 + i * 997, chain, rules: LG.ADVENTURE_RULES, first: i === 0 ? 1 : 0 });
    const r = playGame(id, 900 + k * 7919 + i * 271, skill, { state: st, auto: true, actEvery: 2 });
    if (!r.win) { lostAt = { stage: stageName(id), wave: r.wave + '/' + LG.totalWaves(st) }; break; }
    chain = LG.chainCarry(r.st);
  }
  return { cleared: i, lostAt };
}
function stageName(id) { const s = LG.stageOf(id); return s ? s.chapter + '-' + s.n : String(id); }

if (args.includes('--maps')) {
  const rows = [];
  LG.MAPS.forEach((m, i) => {
    for (const skill of ['good', 'casual']) {
      let wins = 0, lives = 0, st3 = 0; const firstLoss = [];
      for (let k = 0; k < N; k++) {
        const r = playGame(i, 1000 + k * 7919, skill);
        if (r.win) { wins++; lives += r.lives; if (r.stars === 3) st3++; }
        else firstLoss.push(r.wave);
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
} else {
  const maxStage = 30;
  console.log('adventure, rules ' + LG.ADVENTURE_RULES + ', ' + N + ' new adventures per bot, no permanent upgrades, up to ' + maxStage + ' stages');
  const rows = [];
  for (const skill of ['good', 'casual', 'naive']) {
    const res = []; for (let k = 0; k < N; k++) res.push(adventure(skill, k, maxStage));
    const cl = res.map(r => r.cleared).sort((a, b) => a - b), stops = {};
    res.forEach(r => { if (r.lostAt) stops[r.lostAt.stage] = (stops[r.lostAt.stage] || 0) + 1; });
    rows.push({ bot: skill, 'stages cleared': cl.join(','), median: cl[cl.length >> 1],
      'stopped at (times)': Object.keys(stops).map(s => s + ' (' + stops[s] + ')').join(', ') || '-' });
  }
  console.table(rows);
}
if (args.includes('--endless')) {
  const res = [];
  for (let k = 0; k < 8; k++) res.push(playGame(4, 500 + k, 'good', { endless: true, towers: LG.TOWER_ORDER }).wave);
  console.log('endless (map 5, good bot) waves reached:', res.join(', '));
}
