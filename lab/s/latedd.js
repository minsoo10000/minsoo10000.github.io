// arg: map = adventure with strong upgrades; daily = the ten-floor run with shops, rests and riddles
module.exports = async ({ open, sleep, arg }) => {
  const up = arg === 'daily' ? {} : { atk: 14, hp: 14, def: 10, heal: 6, rune: 4 }, init = `if(!localStorage.getItem('diceDungeon.v1'))localStorage.setItem('diceDungeon.v1',JSON.stringify({schema:7,runs:6,chainBest:14,chainRuns:6,runes:0,upg:${JSON.stringify(up)},heroXp:{wanderer:3000},stages:{'1-1':7},hero:'wanderer',muted:true,tut:true}))`;
  const p = await open('/dice-dungeon/', { v: 'p', init }); await p.tap(arg === 'daily' ? '#dailyBtn' : '#playBtn', { wait: 1500 }); await p.tap('#coachSkip', { t: 700 }); const seen = {}; let shots = 0, turns = 0; const t0 = Date.now(); const snap = async l => { await p.ff(1100); await sleep(700); await p.shot(l); shots++; };
  for (let i = 0; i < 900 && shots < 22 && Date.now() - t0 < 210000; i++) {
    const st = await p.evaluate(() => { const s = DDUI.state(), S = s.S || {}; return { m: s.mode, b: s.busy, ph: S.phase, t: S.turn, st: S.stage && S.stage.id, f: S.floor, e: S.e && S.e.id, hp: S.p && S.p.hp }; });
    if (st.b) { await p.ff(700); continue; }
    if (st.ph === 'turn' && st.m === 'play') { const k = arg === 'daily' ? 'e' + st.e : 'e' + st.e; if (!seen[k]) { seen[k] = 1; console.log(JSON.stringify(st)); await snap(k + '_' + (st.st || st.f)); } await p.evaluate(() => { const S = DDUI.state().S; if (S.e) S.e.hp = Math.min(S.e.hp, Math.ceil(S.e.maxHp * .25)); const m = DD.suggest(S); if (!m) { DDUI.doEnd(); return; } DDUI.selectDie(m.di); DDUI.placeOn(m.ci); }); await p.ff(600); continue; }
    const k = st.m + st.ph + (st.m === 'reward' ? (seen.r | 0) : ''); if (!seen[k] && (st.m !== 'reward' || (seen.r = (seen.r | 0) + 1) < 4)) { seen[k] = 1; await snap(st.m + '_' + st.ph); await p.ui(k); }
    await p.evaluate(i => { const v = e => e.getClientRects().length && !e.disabled; const o = [...document.querySelectorAll('.overlay, .ov, [role=dialog]')].filter(v).pop() || document; const b = [...o.querySelectorAll('button')].filter(v).filter(e => !/menuBtn|muteBtn|share|map/i.test(e.id)); b.length && b[i % Math.min(3, b.length)].click(); }, i); await p.ff(500);
  }
};
