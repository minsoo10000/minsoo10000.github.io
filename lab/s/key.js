// the chosen lantern's panel at the sizes the checks use
module.exports = async ({ open, sleep }) => {
  const p = await open('/games/tower-defense/', { wait: 3500 });
  await p.tap('#btnPlay', { wait: 1500 }); await p.tap('#bSummon', { wait: 700 }); await p.tap('#bSummon', { wait: 900 });
  const pt = await p.evaluate(() => { const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  let on = false; for (let y = .1; y < .95 && !on; y += .07) for (let x = .08; x < .95 && !on; x += .09) { await p.mouse.click(pt.x + pt.w * x, pt.y + pt.h * y); await sleep(40); on = await p.evaluate(() => document.querySelector('#towerPanel').classList.contains('on')); }
  await sleep(900); await p.shot('panel', 60);
};
