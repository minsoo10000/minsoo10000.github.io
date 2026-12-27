// arg = shop levels
module.exports = async ({ open, sleep, arg }) => {
  const m = +(arg || 8); const p = await open('/games/bounce-brigade/', { v: 'p' }); await p.evaluate(m => { const d = BBUI.data(); d.tut = true; d.candy = 99999; d.stageTop = 30; for (const k of ['power', 'balls', 'hearts', 'reroll', 'candy']) d.jshop[k] = m; d.runs = 5; }, m);
  let shots = 0, seen = {}; const t0 = Date.now(), snap = async l => { await sleep(700); await p.shot(l); shots++; }; await p.tap('#btnPlay', { wait: 700 });
  for (let i = 0; i < 700 && Date.now() - t0 < 200000 && shots < 22; i++) {
    const st = await p.evaluate(i => { const s = BBUI.state(); if (!s) return {}; const v = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; if (v('result')) return { ph: 'result', st: s.stage }; return { ph: s.phase, st: s.stage, h: s.hearts, n: s.shots, melt: v('btnMelt') }; }, i);
    if (st.melt) { if (!seen.melt || shots < 12) { if ((seen.melt = (seen.melt || 0) + 1) < 4) { await p.ff(900); await snap('melt'); } } await p.evaluate(() => document.getElementById('btnMelt').click()); await p.ff(200); continue; }
    if (st.ph === 'pick') { const k = 'pick' + (st.st / 7 | 0); if (!seen[k]) { seen[k] = 1; await p.ff(700); await snap(k); } await p.evaluate(() => BBUI.pick(0)); await p.ff(200); continue; }
    if (st.ph === 'result') { await p.ff(2500); await snap('result'); await p.ui('result'); break; }
    if (st.ph === 'aim') { const k = 's' + st.st; if ([1, 5, 9, 10, 11, 15, 20, 21, 25, 30, 31, 40, 41, 50].includes(st.st) && !seen[k]) { seen[k] = 1; console.log(JSON.stringify(st)); await p.ff(300); await snap(k); await p.evaluate(() => BBUI.aim(75)); await p.ff(1100); await snap(k + 'fly'); } else await p.evaluate(i => BBUI.aim(35 + (i * 37) % 111), i); }
    await p.ff(9000, "BBUI.state()&&BBUI.state().phase!=='fly'"); if (await p.vis('#btnAdvance')) await p.tap('#btnAdvance', { wait: 50, t: 500 });
  }
};
