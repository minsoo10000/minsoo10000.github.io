module.exports = async ({ open, sleep }) => {
  const p = await open('/games/auto-battle/', { v: 'p', wait: 4000 });
  await p.tap('#btnPlay', { wait: 3000 }); await p.shot('start'); await p.ui('start'); await p.tap('#btnTutOk', { t: 1500 });
  for (let i = 0; i < 5; i++) { await sleep(8000); await p.shot('t' + i); if (i % 2) await p.ui('t' + i); const c = p.locator('#offerCards .ocard').first(); if (await c.isVisible().catch(() => 0)) await p.tap('#offerCards .ocard', { wait: 1500 }); }
};
