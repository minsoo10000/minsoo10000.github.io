// Plays the adventure (stages in a row, lanterns and gold carried) with the bots and shows how far
// each attempt gets. Run: node tools/chain-sim.js [tries] [good|casual] [metaLevel]
// the game's current adventure rules (LG.ADVENTURE_RULES) unless RULES=n. metaLevel puts every permanent upgrade at that level.
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
for (const k of ['c1', 'c2', 'c41', 'c42', 'boss', 'bag', 'carry', 'r4', 'r4g', 'r5', 'r5end', 'lopen', 'lp0', 'lp1', 'lsk']) if (process.env[k.toUpperCase()]) LG.TUNE[k] = +process.env[k.toUpperCase()];
const tries = +process.argv[2] || 6, skill = process.argv[3] || 'good', ml = +process.argv[4] || 0, rules = +process.env.RULES || LG.ADVENTURE_RULES;
const meta = {}; LG.META_KEYS.forEach(k => { meta[k] = ml; });
const maxStage = +process.env.MAX || 200;
const reach = [], firstL = [];
for (let k = 0; k < tries; k++) {
  let chain = { n: 0, gold: 0, lives: 0, bag: [] }, i = 0, last = null, fl = -1;
  for (; i < maxStage; i++) {
    const id = LG.stageAt(i);
    const st = LG.createGame(id, { seed: 77 + k * 131 + i, chain, rules, meta: ml ? meta : null });
    const r = playGame(id, 900 + k * 7919 + i, skill, { state: st });
    last = { id, wave: r.wave, kup: JSON.stringify(st.kup || {}).replace(/["{}]/g, ''), tw: st.towers.map(t => t.type[0] + t.g).join(' ') };
    if (fl < 0 && LG.LEGENDS && (st.towers.some(t => LG.LEGENDS[t.type]) || st.hand.some(h => LG.LEGENDS[h.t]))) fl = i + 1;
    if (!r.win) break;
    chain = LG.chainCarry(st);
  }
  reach.push(i); firstL.push(fl);
  if (process.env.V) console.log('try', k, 'cleared', i, 'stopped at', last.id, 'wave', last.wave, last.kup, '|', last.tw);
}
reach.sort((a, b) => a - b);
console.log(skill, 'meta', ml, 'stages cleared per adventure:', reach.join(','), 'median', reach[reach.length >> 1]);
if (rules >= 6) console.log('  first legend at stage:', firstL.join(','));
