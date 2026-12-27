module.exports = async ({ open, sleep }) => {
  const p = await open('/games/bounce-brigade/', { v: 'p', wait: 4000 });
  await p.tap('#btnPlay', { wait: 3000 }); await p.shot('start'); await p.ui('start'); await p.tap('#btnTutOk', { t: 1500 });
  const r = await p.locator('#arena').boundingBox();
  for (let i = 0; i < 3; i++) { const x = r.x + r.width / 2; await p.mouse.move(x, r.y + r.height * .8); await p.mouse.down(); await p.mouse.move(x + 40 - i * 40, r.y + r.height * .3, { steps: 5 }); await sleep(400); await p.shot('aim' + i); await p.mouse.up(); await sleep(1500); await p.shot('fly' + i); await sleep(9000); }
  await p.shot('after'); await p.ui('after');
};
