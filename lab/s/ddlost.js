module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/dice-dungeon/', { v: arg || 'p' }); await p.tap('#playBtn', { wait: 1500 }); await p.tap('#coachSkip', { t: 1000 });
  for (let i = 0; i < 40; i++) { const m = await p.evaluate(() => { const s = DDUI.state(); if (s.S && s.S.p) { s.S.p.hp = 1; s.S.p.block = 0; } if (s.S && s.S.phase === 'turn' && !s.busy) DDUI.doEnd(); return s.mode; }); await p.ff(1200); if (/over/.test(m) || await p.vis('#againBtn')) break; }
  await p.ff(2500); await sleep(1200); await p.shot('lost'); console.log(await p.evaluate(() => JSON.stringify(document.querySelector('#againBtn')?.getBoundingClientRect())));
};
