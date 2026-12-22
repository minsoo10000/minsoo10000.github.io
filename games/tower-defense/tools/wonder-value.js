// What one wonder lantern is worth: the same small garden (two sparks, a mortar and a needle) plus the wonder, endless waves,
// no spending; the score is the "HP ladder" it clears: the largest HP multiplier at which waves 4..9 leak nothing much.
// Run: node tools/wonder-value.js [star] [type,type...]
'use strict';
const LG = require('../src/engine.js');
if (process.env.UQ) LG.TUNE.uq = +process.env.UQ;
const star = +process.argv[2] || 3, only = (process.argv[3] || '').split(',').filter(Boolean);
const maps = [LG.stageAt(2), LG.stageAt(6), LG.stageAt(13)];
function leaks(map, list, mul) {
  const st = LG.createGame(map, { seed: 5, rules: 13, chain: { n: 0, gold: 0, lives: 0, bag: [] } });
  st.hpMul = mul; st.lives = st.maxLives = 1e9; st.gold = 0; st.srng = 9;
  list.forEach(([t, g]) => { st.hand.push({ t, g, s: 0 }); const a = LG.autoTile(st, t, g); LG.place(st, st.hand.length - 1, a.x, a.y); });
  st.wave = 3; st.rewarded = 3;
  const total = LG.totalWaves(st);
  let t = 0; while (!st.result && t < 400) { if (LG.canCallWave(st) && !st.enemies.length) { if (st.wave >= Math.min(9, total)) break; LG.callWave(st); } LG.step(st, LG.DT); st.events.length = 0; t += LG.DT; if (st.hand.length) st.hand.length = 0; }
  return 1e9 - st.lives;
}
function ladder(list) {
  let sum = 0;
  for (const m of maps) { let lo = 0.05, hi = 60; for (let i = 0; i < 9; i++) { const mid = Math.sqrt(lo * hi); if (leaks(m, list, mid) <= 4) lo = mid; else hi = mid; } sum += Math.log(lo); }
  return Math.exp(sum / maps.length);
}
const base = [['spark', star], ['spark', star], ['mortar', star], ['needle', star]];
const b0 = ladder(base), out = [];
for (const [n, add] of [['+parts spark+needle', [['spark', star], ['needle', star]]], ['+old sun', [['sun', star]]], ['+ember', [['ember', star]]], ['+storm legend', [['storm', star]]]]) if (!only.length) out.push([n, ladder(base.concat(add)) / b0]);
for (const u of LG.UNIQUE_ORDER) if (!only.length || only.includes(u)) out.push([u, ladder(base.concat([[u, star]])) / b0]);
console.log('star', star, 'base HP x' + b0.toFixed(2)); out.sort((a, b) => b[1] - a[1]).forEach(o => console.log('  ' + o[0].padEnd(20) + 'x' + o[1].toFixed(2)));
