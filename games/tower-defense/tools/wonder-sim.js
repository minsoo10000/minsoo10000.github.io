// Rules 13: how adventures go with wonder lanterns. Run: node tools/wonder-sim.js [tries] [good|casual|drop] [metaLevel] [seedOffset]
// Prints how far each adventure gets, when the first wonder is made, how many different ones a run sees, and who does the work.
'use strict';
const LG = require('../src/engine.js');
const { playGame } = require('./bot.js');
for (const k of ['lmin', 'uq', 'c131', 'c132', 'c133', 'c13x', 'c41', 'c42', 'boss', 'r5', 'r5end', 'lsk']) if (process.env[k.toUpperCase()]) LG.TUNE[k] = +process.env[k.toUpperCase()];
const tries = +process.argv[2] || 6, skill = process.argv[3] || 'good', ml = +process.argv[4] || 0, off = +process.argv[5] || 0;
const rules = +process.env.RULES || 13, maxStage = +process.env.MAX || 60;
const meta = {}; LG.META_KEYS.forEach(k => { meta[k] = ml; });
const reach = [], firstW = [], per1 = [], kinds = [], legendAt = [], share = {}, times = {};
// GROW=1: one player: the light shards of every adventure buy permanent upgrades (cheapest first) for the next one
let purse = 0; const spent = {};
for (let k = 0; k < tries; k++) {
  let chain = { n: 0, gold: 0, lives: 0, bag: [] }, i = 0, fw = null, seen = {}, la = -1, n = 0;
  for (; i < maxStage; i++) {
    const id = LG.stageAt(i), st = LG.createGame(id, { seed: 77 + (k + off) * 131 + i, chain, rules, meta: ml || process.env.GROW ? meta : null, first: process.env.FIRST ? 1 : 0 });
    if (rules >= 13 && st.pages) {
      // the pick: a new recipe if there is one (the bot does not weigh them)
      LG.takePage(st, (k + i) % st.pages.length);
    }
    const r = playGame(id, 900 + (k + off) * 7919 + i, skill, { state: st, onEvents: evs => evs.forEach(e => { if (e.k === 'unique') { n++; if (!fw) fw = (i + 1) + '-w' + st.wave + '@' + Math.round(st.time) + 's'; seen[e.type] = 1; } if (e.k === 'legend' && la < 0) la = i + 1; }) });
    st.towers.forEach(t => { share[t.type] = (share[t.type] || 0) + t.dealt / Math.pow(1.35, i); times[t.type] = (times[t.type] || 0) + 1; });
    if (!r.win) break;
    chain = LG.chainCarry(st);
  }
  if (process.env.GROW) {
    purse += LG.runShards(i);
    for (;;) { const key = LG.META_KEYS.slice().sort((a, b) => LG.metaCost(meta[a]) - LG.metaCost(meta[b]))[0]; if (LG.metaCost(meta[key]) > purse) break; purse -= LG.metaCost(meta[key]); meta[key]++; }
    console.log('  run', k + 1, 'cleared', i, 'meta', JSON.stringify(meta).replace(/"/g, ''));
  }
  if (process.env.V) console.log('  pages', (chain.rb || []).join(' '), '| gold', chain.gold, 'summons', chain.summons, 'kup', JSON.stringify(chain.kup));
  reach.push(i); firstW.push(fw); kinds.push(Object.keys(seen).length); per1.push(n); legendAt.push(la);
}
console.log(rules, skill, 'meta', ml, 'cleared', reach.join(','), '| first wonder', firstW.join(' '), '| made', per1.join(','), '| kinds', kinds.join(','), '| legend at', legendAt.join(','));
if (process.env.SHARE) console.log(Object.keys(share).sort((a, b) => share[b] / times[b] - share[a] / times[a]).map(k => k + ':' + Math.round(share[k] / times[k]) + 'x' + times[k]).join(' '));
