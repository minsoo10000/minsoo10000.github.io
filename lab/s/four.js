module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/auto-battle/', { v: arg || 'd' }); await p.tap('#btnPlay', { wait: 500 });
  for (let i = 0; i < 200; i++) { const k = await p.evaluate(() => { EKUI.tick(150); const s = EKUI.state(); return s && s.phase === 'offer' && s.lv > 1; }); if (k) break; if (i % 5 === 0) await p.evaluate(() => { const s = EKUI.state(); if (s && s.phase === 'offer') EKUI.pick(0); }); }
  await p.ff(700); await sleep(600);
  await p.evaluate(() => { const c = document.getElementById('offerCards'); c.appendChild(c.lastElementChild.cloneNode(true)); }); await sleep(300); await p.shot('four');
};
