// arg: number of stages/seconds; plays with the first card picked
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/auto-battle/', { v: 'p' }); await p.tap('#btnPlay', { wait: 500 }); await p.tap('#btnTutOk', { t: 800 });
  let offers = 0, shots = 0, t = 0, res = 0;
  for (let i = 0; i < 150 && res < 2 && shots < 24; i++) {
    await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(2500); t += 2.5; await p.evaluate(() => { window.__nogl = 0; });
    const st = await p.evaluate(() => { const s = EKUI.state(); return s ? { ph: s.phase, w: s.wave, st: s.stage, hp: s.hp | 0, lv: s.lv, over: s.over, ch: s.offer && s.offer.ch, foes: (s.foes || []).length } : {}; });
    if (await p.vis('#offerCards .ocard')) { offers++; if (offers <= 3 || offers % 8 === 0) { await p.clock.runFor(700); await sleep(1200); await p.shot('offer' + offers); shots++; if (offers === 1) await p.ui('offer'); } console.log('t' + t, JSON.stringify(st)); await p.tap('#offerCards .ocard', { wait: 100 }); continue; }
    if (await p.vis('#chestBox')) { await p.clock.runFor(1500); await sleep(1000); await p.shot('chest'); shots++; await p.tap('#btnChestTake', { wait: 100 }); continue; }
    if (await p.vis('#result')) { await p.clock.runFor(2500); await sleep(1500); await p.shot('result'); shots++; res++; await p.ui('result'); console.log(JSON.stringify(st)); if (!await p.tap('#btnAgain', { wait: 500, t: 1500 })) await p.tap('#btnRetry', { t: 1500 }); continue; }
    if (i % 12 === 5 || st.foes > 12 && i % 5 === 0) { await p.clock.runFor(60); await sleep(900); await p.shot('w' + st.w + 'lv' + st.lv); shots++; console.log('t' + t, JSON.stringify(st)); }
  }
};
