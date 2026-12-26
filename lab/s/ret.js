// titles of somebody who has played, a present waiting: arg = games
module.exports = async ({ open, sleep, arg }) => {
  const td = { schema: 4, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: true, shards: 120, meta: {}, run: null, bestStage: 24, recipes: {}, runs: 9, autoWave: true };
  const dd = { schema: 7, best: 4, wins: 1, runs: 6, stages: { '1-1': 7, '1-2': 3 }, chainBest: 14, chainRuns: 6, runes: 220, upg: { atk: 3 }, heroXp: { wanderer: 300 }, hero: 'wanderer', muted: true, tut: true };
  const S = { td: ['/games/tower-defense/', 'lantern-garden:v1', td], dd: ['/dice-dungeon/', 'diceDungeon.v1', dd] };
  for (const g of arg.split('+')) { const p = await open(S[g][0], { v: 'p', wait: 4500, init: `if(!localStorage.getItem('${S[g][1]}'))localStorage.setItem('${S[g][1]}',${JSON.stringify(JSON.stringify(S[g][2]))})` }); await p.shot(g + 'ret'); await p.ui(g); const b = p.locator('.gbgift button').first(); if (await b.isVisible().catch(() => 0)) { await b.click(); await sleep(900); await p.shot(g + 'taken'); } await p.context().close(); }
};
