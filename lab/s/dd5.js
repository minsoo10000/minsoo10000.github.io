// a first battle in real time, by touch only
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/dice-dungeon/', { v: arg || 'p' }); await p.tap('#playBtn', { wait: 700 }); await p.shot('r0'); await sleep(1500); await p.shot('r1'); let n = 0;
  await p.tap('button.die', { wait: 900 }); await p.shot('die'); await p.tap('button.card', { wait: 250 }); await p.shot('hit0'); await sleep(300); await p.shot('hit1'); await sleep(1800); await p.shot('hit2');
  for (let i = 0; i < 3; i++) { if (await p.vis('#coachNext')) await p.tap('#coachNext', { wait: 900 }); else { const b = p.locator('.coach button').last(); if (await b.isVisible().catch(() => 0)) { await b.click(); await sleep(900); } } await p.shot('coach' + i); }
  await p.tap('#coachSkip', { t: 800 }); await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /알아서 놓기|Place the rest|Auto/i.test(b.innerText) && b.getClientRects().length)?.click()); await sleep(1200); await p.shot('auto'); await sleep(3000); await p.shot('auto2'); await p.tap('#endBtn', { wait: 900, t: 2500 }); await p.shot('end1'); await sleep(2000); await p.shot('end2'); await sleep(3500); await p.shot('turn2'); await p.ui('turn2');
};
