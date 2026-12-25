module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/skiffstamp/', { v: 'p' }); await p.tap('#play', { wait: 1500 }); let shots = 0, runs = 0;
  for (let k = 0; k < 8 && shots < 24; k++) {
    if (await p.vis('#launch')) { if (k < 3) { await p.shot('ready' + k); shots++; } await p.tap('#launch', { wait: 100 }); }
    for (let i = 0; i < 120; i++) {
      await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(700); await p.evaluate(() => { window.__nogl = 0; }); const s = await p.evaluate(() => { const r = __sky.run; return { m: __sky.mode, d: r && r.dist | 0, a: r && r.y | 0, v: r && +r.vy.toFixed(1), sp: r && r.spd | 0 }; });
      if (s.m === 'fly') { if (i % 2 === 0) await p.mouse.click(120, 380); if (k < 4 && (i === 4 || i === 16 || i === 40)) { await p.clock.runFor(60); await sleep(900); await p.shot('fly' + k + '-' + i); shots++; console.log(JSON.stringify(s)); } }
      else if (await p.vis('#cards button')) { await p.clock.runFor(900); await sleep(900); if (k < 4) { await p.shot('cards' + k); shots++; await p.ui('cards'); } await p.tap('#cards button', { wait: 200 }); }
      else if (await p.vis('#result')) { await p.clock.runFor(2500); await sleep(900); console.log('result', JSON.stringify(s)); if (k < 4) { await p.shot('result' + k); shots++; } if (!k) await p.ui('result'); break; }
    }
    if (k === 1 && await p.vis('#ups button')) { await p.tap('#ups button', { wait: 400 }); await p.shot('bought'); }
    for (const b of ['#upAll']) if (await p.vis(b)) await p.tap(b, { wait: 300, t: 800 });
    if (await p.vis('#again')) await p.tap('#again', { wait: 1200 }); else { await p.ui('stuck'); break; }
  }
};
