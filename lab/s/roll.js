// the throw at the start of the first fight and of the next one, frame by frame; then the reward and what follows
module.exports = async ({ open, sleep }) => {
  const p = await open('/dice-dungeon/', { wait: 4000 });
  await p.hold(1);
  await p.evaluate(() => document.querySelector('#playBtn').click());
  for (const [i, ms] of [60, 100, 150, 200, 300, 500, 800].entries()) { await p.evaluate(m => window.__step(m), ms); await p.shot('throw1-' + (i + 1)); }
  await p.hold(0);
  await p.tap('#coachSkip', { t: 2000 });
  for (let i = 0; i < 30; i++) {
    if (await p.vis('.door')) break;
    if (await p.vis('#skipRew')) { await p.tap('.opt', { t: 500 }); }
    else { await p.tap('#autoPlace', { t: 300, wait: 400 }); await p.tap('#endBtn', { t: 300, wait: 300 }); }
    await p.ff(2500);
  }
  await p.hold(1);
  await p.evaluate(() => document.querySelector('.door').click());
  for (const [i, ms] of [60, 100, 150, 200, 300, 500, 800, 1500].entries()) { await p.evaluate(m => window.__step(m), ms); await p.shot('throw2-' + (i + 1)); }
  await p.hold(0);
  await p.tap('.die >> nth=0'); await p.seq('sel', 2, 150);
  await p.tap('.cards .card >> nth=0', { wait: 0 }); await p.seq('place', 7, 110);
};
