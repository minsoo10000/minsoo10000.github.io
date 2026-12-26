// arg = upgrade levels
module.exports = async ({ open, sleep, arg }) => {
  const m = +(arg || 25); const p = await open('/games/skiffstamp/', { v: 'p' }); await p.evaluate(m => { const r = __sky.rec; for (const k in r.levels) r.levels[k] = m; r.best = 9000; r.flights = 12; r.unlocked = 3; r.craft = 3; r.coins = 5000; }, m); await p.tap('#play', { wait: 1500 }); let shots = 0; const places = {};
  if (await p.vis('#launch')) await p.tap('#launch', { wait: 100 }); let last = 0;
  for (let i = 0; i < 500 && shots < 22; i++) { await p.ff(500); const s = await p.evaluate(() => { const r = __sky.run; return { m: __sky.mode, d: r && r.dist | 0, a: r && (r.alt | 0), sp: r && (r.spd | 0) }; });
    if (s.m === 'fly') { if (i % 2 === 0) await p.mouse.click(120, 330); if (s.d - last > 1100) { last = s.d; await p.ff(60); await sleep(700); await p.shot('at' + s.d); shots++; console.log(JSON.stringify(s)); } }
    else if (await p.vis('#cards button')) { await p.tap('#cards button', { wait: 100 }); }
    else if (await p.vis('#result')) { await p.ff(2500); await sleep(900); await p.shot('result'); shots++; await p.ui('result'); break; } else { await p.ff(300); if (i % 50 === 49) await p.ui('?' + s.m); } }
};
