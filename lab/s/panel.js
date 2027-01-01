// the chosen lantern's panel on an upright tablet, pressed patiently
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/tower-defense/', { wait: 3500 });
  await p.tap('#btnPlay', { wait: 1500 }); await p.tap('#bSummon', { wait: 900 }); await p.tap('#bSummon', { wait: 1200 });
  const pt = await p.evaluate(() => { const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  const on = () => p.evaluate(() => document.querySelector('#towerPanel').classList.contains('on') && document.querySelector('#tpStats').clientHeight > 0);
  let ok = false; for (let y = .1; y < .95 && !ok; y += .07) for (let x = .08; x < .95 && !ok; x += .09) { await p.mouse.click(pt.x + pt.w * x, pt.y + pt.h * y); await sleep(350); ok = await on(); }
  await sleep(900); console.log('PANEL', ok, JSON.stringify(await p.evaluate(() => { const s = document.querySelector('#tpStats'); return { on: document.querySelector('#towerPanel').classList.contains('on'), sh: s.scrollHeight, ch: s.clientHeight, cls: s.className, mode: window.LGUI.G.mode }; })));
  await p.shot('panel'); await p.evaluate(() => { document.querySelector('#tpStats').scrollTop = 999; }); await sleep(600); await p.shot('panel-end'); console.log('END', await p.evaluate(() => document.querySelector('#tpStats').className));
};
