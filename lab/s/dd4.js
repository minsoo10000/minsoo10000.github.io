// the first chapter to its boss, then losing
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/dice-dungeon/', { v: arg || 'p' }); await p.tap('#playBtn', { wait: 1500 }); await p.tap('#coachSkip', { t: 2000 }); let last = '', shots = 0, dying = false; const t0 = Date.now();
  for (let i = 0; i < 400 && shots < 20 && Date.now() - t0 < 200000; i++) {
    const st = await p.evaluate(() => { const s = DDUI.state(), S = s.S || {}; return { m: s.mode, b: s.busy, ph: S.phase, n: S.cards && S.cards.length, t: S.turn, st: S.stage, f: S.floor, boss: !!(S.e && (S.e.boss || S.e.elite)), e: S.e && S.e.id }; }); const key = [st.m, st.ph, st.st, st.f, st.e].join();
    if (key !== last) { console.log(JSON.stringify(st)); if (st.m !== 'play' && !['map'].includes(st.m) && shots < 14 || st.boss) { await p.ff(1500); await sleep(800); await p.shot((st.boss ? 'boss' : '') + st.m + shots); shots++; } } last = key;
    if (st.b) { await p.ff(900); continue; }
    if (st.ph === 'turn') { if (st.boss && st.t > 1) dying = true; await p.evaluate(d => { const S = DDUI.state().S; if (d) { S.p.hp = 1; S.p.block = 0; DDUI.doEnd(); return; } if (S.e) S.e.hp = Math.min(S.e.hp, 4); const m = DD.suggest(S); if (!m) { DDUI.doEnd(); return; } DDUI.selectDie(m.di); DDUI.placeOn(m.ci); }, dying); await p.ff(900); continue; }
    if (dying && /over|end|dead|lose/i.test(st.m + st.ph)) { await p.ff(2500); await sleep(900); await p.shot('lost'); await p.ui('lost'); break; }
    await p.evaluate(() => { const v = e => e.getClientRects().length && !e.disabled; const o = [...document.querySelectorAll('.overlay, .ov, [role=dialog]')].filter(v).pop() || document; const b = [...o.querySelectorAll('button')].filter(v).filter(e => !/menuBtn|muteBtn/.test(e.id)); b[0] && b[0].click(); }); await p.ff(500);
  }
};
