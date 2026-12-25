module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/dice-dungeon/', { v: arg || 'p' }); await p.tap('#playBtn', { wait: 1500 }); await p.tap('button.die', { wait: 800 }); await p.tap('button.card', { wait: 10 }); await p.waitForFunction(() => document.querySelector('#score.on.t'), null, { timeout: 8000 }).catch(() => console.log('no sum')); await p.shot('sum'); await p.tap('#coachSkip', { t: 1000 }); let last = '', shots = 0;
  for (let i = 0; i < 90 && shots < 7; i++) {
    const st = await p.evaluate(() => { const s = DDUI.state(); return { m: s.mode, b: s.busy, ph: s.S && s.S.phase, n: s.S.cards.length, t: s.S.turn }; }); const key = st.m + st.ph;
    if (st.m !== 'play' && key !== last && (st.m === 'map' || st.m === 'reward')) { await p.ff(1200); await sleep(900); await p.shot(st.m); shots++; } else if (st.m === 'play' && !st.b && last !== key) { await p.ff(1500); await sleep(700); await p.shot('play' + st.n); shots++; } last = key;
    if (st.b) { await p.ff(700); continue; }
    if (st.ph === 'turn') { const k = await p.evaluate(() => { const S = DDUI.state().S; if (S.e) S.e.hp = Math.min(S.e.hp, 6); const m = DD.suggest(S); if (!m) { DDUI.doEnd(); return 'end'; } DDUI.selectDie(m.di); DDUI.placeOn(m.ci); return 'p'; }); await p.ff(700); continue; }
    await p.evaluate(() => { const v = e => e.getClientRects().length && !e.disabled; const o = [...document.querySelectorAll('.overlay, .ov, [role=dialog]')].filter(v).pop() || document; const b = [...o.querySelectorAll('button')].filter(v).filter(e => !/menuBtn|muteBtn/.test(e.id)); b[0] && b[0].click(); }); await p.ff(500);
  }
};
