// before and after: the boss's circle at the edge of the clearing. arg = view
module.exports = async ({ open, sleep, arg }) => {
  for (const [pre, n] of [['/old', 'old'], ['', 'new']]) { const p = await open(pre + '/games/auto-battle/', { v: arg || 'd', dpr: 1 }); await p.evaluate(() => { EKUI.data().tut = true; }); await p.tap('#btnPlay', { wait: 700 }); await p.ff(1500); await p.hold(1);
    const i = await p.evaluate(() => { const s = EKUI.state(); const W = EK.FW || EK.W, H = EK.FH || EK.H; const l = [[.5, .04], [.04, .25], [.5, .96], [.96, .75]]; s.warns.push(...l.map(q => ({ k: 'circle', x: q[0] * W, y: q[1] * H, r: 92, t: 20, T: 60, c: 'fire', d: 0 }))); return JSON.stringify([W, H, s.warns.length, Object.keys(EK).filter(k => typeof EK[k] === 'number')]); }); console.log(i);
    await p.evaluate(() => __step(16)); await p.shot(n + 'edge'); await p.context().close(); } };
