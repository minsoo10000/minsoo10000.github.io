// a player with 60 levels of permanent upgrades, far into the adventure
module.exports = async ({ open, sleep, arg }) => {
  const m = +(arg || 60), save = { schema: 4, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: true, shards: 50000, meta: { pow: m, gold: m, life: 20, luck: 20, bounty: 20, lucky: 10 }, run: null, bestStage: 24, recipes: {}, runs: 9, autoWave: true };
  const p = await open('/games/tower-defense/', { v: 'p', init: `if(!localStorage.getItem('lantern-garden:v1'))localStorage.setItem('lantern-garden:v1',${JSON.stringify(JSON.stringify(save))})` }); const A = require('./_auto.js')(p, sleep, { max: 22, log: 1 });
  await A.shot('title'); await p.tap('#btnShop', { wait: 900 }); await A.shot('shop'); await p.evaluate(() => document.querySelector('#shopBack').click()); await sleep(400);
  await p.tap('#btnPlay', { wait: 1200 }); let last = ''; const t0 = Date.now();
  for (let i = 0; i < 400 && A.shots < 22 && Date.now() - t0 < 200000; i++) {
    const st = await p.evaluate(() => { const u = LGUI, G = u.G, s = G.st; if (!s) return {}; const v = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; if (!v('endOv') && !v('pickOv') && !v('pageOv') && !v('headOv')) { for (let k = 0; k < 10; k++) u.doSummon(); try { u.quickMerge(); const r = u.readyCombos(); if (r.length) u.doCombo(r[0]); } catch (e) { } const c = document.getElementById('callBtn'); c && !c.disabled && c.click(); for (let k = 0; k < 240 && !s.result; k++) LG.step(s, LG.DT); } return { map: s.map, w: s.wave, t: s.towers.length, f: s.enemies.length, g: s.gold | 0, r: s.result }; });
    if (st.map !== last && st.map) { console.log(JSON.stringify(st)); last = st.map; }
    if (st.map && (st.f > 14 || i % 37 === 0) && (st.w === 7 || st.w === 9)) { const k = st.map + 'w' + st.w; if (!A[k]) { A[k] = 1; await A.shot(k + 't' + st.t, 200); } }
    await p.ff(st.r ? 2500 : 60); await A.over({ skip: '^(game|arena|board|side|app|hud)$', byHead: false, bad: 'share|공유|처음|home|maps|shop|guide|settings|소리|판매|sell|자동|안내|강화|소환|웨이브|Info|upgrade|summon|wave|건너|skip|1×|2×|3×|sound|pause|★|speed', good: 'headFull|eNext' });
  }
  await p.ui('end');
};
