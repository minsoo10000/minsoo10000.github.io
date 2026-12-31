// How long one round lasts when many Menders come together, with heals that never fade (before) and with today's fade.
//   node tools/heal-rounds.js          a table; 30 ordinary shadows + N Menders walk in over 20 s against a fixed garden
// The shadows' health is a share of the most this garden can clear without any healing (edge).
'use strict';
const LG = require('../src/engine.js');
const GARDENS = {
  damage: [['spark', 5], ['mortar', 5], ['lens', 5], ['needle', 5], ['frost', 4], ['spark', 4], ['mortar', 4], ['lens', 4]],
  slowing: [['frost', 5], ['frost', 5], ['frost', 4], ['icejail', 5], ['whirl', 5], ['spark', 5], ['mortar', 5], ['lens', 5]]
};
const FULL = { half: Infinity }, OFF = { half: 0 };

// half: seconds until a heal is worth half (Infinity = never fades, 0 = no healing after the first)
function round(garden, menders, scale, half) {
  const was = LG.TUNE.healHalf, heal = LG.ENEMIES.mender.heal, stage = 's8-6';
  LG.TUNE.healHalf = half || 1; if (!half) LG.ENEMIES.mender.heal = 0;
  try {
    const st = LG.createGame(stage, { seed: 1, rules: LG.ADVENTURE_RULES, chain: { n: 60, gold: 0, lives: 0, bag: GARDENS[garden].map(([t, g]) => ({ t, g, s: 0 })) } });
    st.wave = LG.totalWaves(st);   // only walkers come below: placed as for a stage with no flyers left
    while (st.hand.length) { const a = LG.autoTile(st, st.hand[0].t, st.hand[0].g); if (!a || !LG.place(st, 0, a.x, a.y).ok) break; }
    st.lives = st.maxLives = 1e9; st.wave = 5; st.rewarded = 4;
    const paths = LG.mapGeo(stage, st.rules).paths.length, q = [];
    for (let i = 0; i < menders; i++) q.push({ at: 0.5 + i * 20 / menders, type: 'mender', path: i % paths, scale });
    for (let i = 0; i < 30; i++) q.push({ at: 0.6 + i * 20 / 30, type: ['blot', 'split', 'shell'][i % 3], path: i % paths, scale });
    st.queue = q.sort((a, b) => a.at - b.at);
    while ((st.queue.length || st.enemies.length) && st.time < 600) { LG.step(st, LG.DT); st.events.length = 0; }
    return { time: st.time, leaked: st.stats.leaked };
  } finally { LG.TUNE.healHalf = was; LG.ENEMIES.mender.heal = heal; }
}
// the most health (as a scale) this garden clears with no leak and no healing
function edge(garden, menders) {
  let lo = 1, hi = 1e6;
  for (let i = 0; i < 16; i++) { const m = Math.sqrt(lo * hi); if (round(garden, menders, m, OFF.half).leaked === 0) lo = m; else hi = m; }
  return lo;
}
module.exports = { round, edge, FULL, OFF };

if (require.main === module) {
  const rows = [];
  for (const garden of Object.keys(GARDENS)) for (const menders of [3, 5, 10, 20, 40]) {
    const top = edge(garden, menders);
    for (const share of [0.2, 0.35, 0.5]) {
      const say = r => r.time.toFixed(0) + ' s' + (r.leaked ? ', ' + r.leaked + ' leaked' : '');
      rows.push({ garden, menders, health: share, 'never fades': say(round(garden, menders, top * share, FULL.half)), now: say(round(garden, menders, top * share, LG.TUNE.healHalf)), 'no healing': say(round(garden, menders, top * share, OFF.half)) });
    }
  }
  console.table(rows);
}
