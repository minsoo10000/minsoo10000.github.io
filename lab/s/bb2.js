module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/bounce-brigade/', { v: 'p' }); await p.tap('#btnPlay', { wait: 500 }); await p.tap('#btnTutOk', { t: 800 }); let shots = 0, res = 0, picks = 0;
  for (let i = 0; i < 120 && shots < 22 && res < 1; i++) {
    const st = await p.evaluate(() => { const s = BBUI.state(); return s ? { ph: s.phase, st: s.stage, h: s.hearts, shots: s.shots, sc: s.score, n: s.ents && s.ents.length } : {}; }); if (i % 5 === 0) console.log(i, JSON.stringify(st));
    if (await p.vis('#pickCards button')) { picks++; if (picks < 4 || picks % 5 === 0) { await p.clock.runFor(900); await sleep(900); await p.shot('pick' + picks); shots++; if (picks === 1) await p.ui('pick'); } await p.tap('#pickCards button', { wait: 200 }); continue; }
    if (await p.vis('#btnMelt')) { await p.clock.runFor(900); await sleep(600); await p.shot('melt'); shots++; await p.tap('#btnMelt', { wait: 200 }); continue; }
    if (await p.vis('#gift')) { await p.shot('gift'); shots++; }
    if (await p.vis('#result')) { await p.clock.runFor(2500); await sleep(900); await p.shot('result'); shots++; res++; await p.ui('result'); continue; }
    if (st.ph === 'aim') { const before = [3, 8, 14, 22, 30, 45].includes(st.shots); if (before) { await sleep(600); await p.shot('aim-s' + st.st + 'n' + st.shots); shots++; } await p.evaluate(k => BBUI.aim(60 + (k * 37) % 61), i); if (before) { await p.clock.runFor(700); await sleep(900); await p.shot('fly-s' + st.st); shots++; } }
    await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(6000); await p.evaluate(() => { window.__nogl = 0; }); await p.clock.runFor(50);
    if (await p.vis('#btnAdvance')) await p.tap('#btnAdvance', { wait: 50, t: 800 });
  }
  await p.tap('#btnMenu', { wait: 1500 }); await p.shot('title2'); await p.tap('#btnShop', { wait: 1200 }); await p.shot('shop'); await p.ui('shop');
};
