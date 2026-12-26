// the fight itself: early and late, with many foes; arg = camp levels
module.exports = async ({ open, sleep, arg }) => {
  const m = +(arg || 0), p = await open('/games/auto-battle/', { v: 'p' }); await p.evaluate(m => { const d = EKUI.data(); d.tut = true; if (m) { d.gold = 9e4; d.cleared = 20; for (const c of EK.CAMP) d.camp[c.id] = c.id === 's' ? 2 : m; } }, m);
  await p.tap('#btnPlay', { wait: 900 }); let shots = 0, last = -9; const t0 = Date.now(), seen = {};
  for (let i = 0; i < 2500 && shots < 9 && Date.now() - t0 < 200000; i++) {
    const st = await p.evaluate(() => { const s = EKUI.state(); if (!s) return {}; if (s.phase === 'offer') { if (s.offer && s.offer.kind === 'chest') { EKUI.pick(0); EKUI.takeChest(); } else EKUI.pick(0); } EKUI.tick(24); const n = Object.keys(s).filter(k => Array.isArray(s[k])).map(k => k + s[k].length).join(); return { over: s.over, w: s.wave, st: s.stage && s.stage.id, lv: s.lv, n, foes: (s.foes || s.en || s.mobs || []).length, ph: s.phase }; });
    if (i === 5) console.log(JSON.stringify(st));
    if (st.over || await p.vis('#result')) { if (await p.vis('#btnResSkip')) await p.tap('#btnResSkip', { t: 300 }); if (!await p.tap('#btnAgain', { wait: 200, t: 6000 })) break; continue; }
    const k = st.st + 'w' + st.w; if (st.foes >= (m ? 8 : 5) && !seen[k] && i - last > 40) { seen[k] = 1; last = i; await p.ff(200); await sleep(900); await p.shot('f' + k + 'lv' + st.lv); shots++; console.log(JSON.stringify(st)); }
  }
};
