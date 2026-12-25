module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/night-stall/', { v: 'p' }); await p.tap('#main', { wait: 500 }); let shots = 0, dlg = 0;
  for (let i = 0; i < 160 && shots < 22; i++) {
    const st = await p.evaluate(() => { const s = NightStall._run(); return { ph: s.phase, n: s.night, c: s.coins, sv: s.served, t: s.time | 0, l: s.lives, g: s.customers.length }; }); if (i % 8 === 0) console.log(i, JSON.stringify(st));
    if (await p.vis('#panel #main') && await p.vis('#main')) { dlg++; await p.clock.runFor(1500); await sleep(800); await p.shot('panel' + dlg); shots++; if (dlg < 5) await p.ui('panel' + dlg); const card = '#planChoices button, #panelDecisions button, #stats button'; if (await p.vis(card)) await p.tap(card, { wait: 200, t: 1500 }); if (await p.vis('#main')) await p.tap('#main', { wait: 300, t: 1500 }); if (dlg > 9) break; continue; }
    if (await p.vis('#investAll')) await p.evaluate(() => { const b = document.getElementById('investAll'); if (!b.disabled) b.click(); });
    await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(3000); await p.evaluate(() => { window.__nogl = 0; }); await p.clock.runFor(50);
    if ([2, 6, 12, 20, 40, 60, 90].includes(i)) { await sleep(900); await p.shot('i' + i + 'n' + st.n); shots++; }
  } await p.ui('last');
};
