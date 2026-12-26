module.exports = async ({ open, sleep }) => {
  const p = await open('/games/skiffstamp/', { v: 'p', wait: 4000 });
  await p.tap('#play', { wait: 2500 }); await p.shot('sling'); await p.ui('sling');
  const r = await p.locator('#scene').boundingBox();
  await p.mouse.move(r.x + r.width * .4, r.y + r.height * .7); await p.mouse.down(); await p.mouse.move(r.x + r.width * .15, r.y + r.height * .9, { steps: 6 }); await sleep(500); await p.shot('pull'); await p.mouse.up();
  for (let i = 0; i < 6; i++) { await sleep(4000); await p.shot('f' + i); } await p.ui('end');
};
