// later stages, the boss, losing, the shop
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/bounce-brigade/', { v: 'p' }); await p.tap('#btnPlay', { wait: 500 }); let shots = 0, seen = {}; const t0 = Date.now();
  for (let i = 0; i < 500 && Date.now() - t0 < 170000 && shots < 16; i++) {
    const st = await p.evaluate(i => { const s = BBUI.state(); if (!s) return {}; const v = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; if (v('result')) return { ph: 'result' }; if (v('btnMelt')) { document.getElementById('btnMelt').click(); return { ph: 'melt' }; } if (s.phase === 'pick') { const st = s.stage; BBUI.pick(0); return { ph: 'pick', st }; } if (s.phase === 'aim') BBUI.aim(35 + (i * 37) % 111); return { ph: s.phase, st: s.stage, h: s.hearts, n: s.shots }; }, i);
    await p.ff(9000, "BBUI.state()&&BBUI.state().phase!=='fly'"); if (i % 20 === 0) console.log(i, JSON.stringify(st));
    if (st.ph === 'result') break; if (st.st && !seen[st.st] && [4, 7, 10, 11, 14, 20].includes(st.st) && st.ph === 'aim') { seen[st.st] = 1; await sleep(900); await p.shot('s' + st.st); shots++; await p.evaluate(() => BBUI.aim(70)); await p.ff(900); await sleep(700); await p.shot('s' + st.st + 'fly'); shots++; }
  }
  await p.ff(3000); await sleep(900); await p.shot('result'); await p.ui('result'); await p.tap('#btnResShop', { wait: 1000, t: 1500 }); await p.shot('shop'); await p.ui('shop');
};
