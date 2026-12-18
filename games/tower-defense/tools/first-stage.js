// How often a first adventure clears stage 1-1 with no permanent upgrades, for three kinds of player.
// Waves come on their own as in the game (MANUAL=1: the bot calls each wave once the path is clear).
// EVERY=n: the player looks at the garden only every n game seconds (a person at 3× speed is slow).
// Run: node tools/first-stage.js [tries]   (rules = the game's current rules)
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
const tries = +process.argv[2] || 60, rules = +process.env.RULES || 8;
const id = LG.stageAt(0);
for (const skill of ['good', 'casual', 'naive', 'path', 'drop']) {
  let win = 0, lives = 0; const lossWave = [];
  for (let k = 0; k < tries; k++) {
    const st = LG.createGame(id, { seed: 77 + k * 131, chain: { n: 0, gold: 0, lives: 0, bag: [] }, rules });
    const r = playGame(id, 900 + k * 7919, skill, { state: st, auto: !process.env.MANUAL, actEvery: +process.env.EVERY || 0 });
    if (r.win) { win++; lives += r.lives; } else lossWave.push(r.wave);
  }
  lossWave.sort((a, b) => a - b);
  console.log(skill.padEnd(7), 'win', Math.round(win / tries * 100) + '%', '| lives left on a win', win ? (lives / win).toFixed(1) : '-', '| loss waves', lossWave.join(',') || '-');
}
