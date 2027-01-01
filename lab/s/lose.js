// what losing looks like, and what the next press does
module.exports = async ({ open, sleep, arg }) => {
  if (arg === 'dd') {
    const p = await open('/dice-dungeon/', { wait: 4000 });
    await p.tap('#playBtn', { wait: 2000 }); await p.tap('#coachSkip', { t: 2000 });
    for (let i = 0; i < 60; i++) {
      if (await p.vis('#againBtn')) break;
      if (await p.vis('#reviveBtn')) { await p.shot('dd-revive'); await p.tap('#giveUpBtn', { t: 1000 }); }
      await p.tap('#endBtn', { t: 300, wait: 300 }); await p.ff(3000); if (i === 2) await p.shot('dd-hit');
    }
    await sleep(2500); await p.shot('dd-over'); await p.ui('dd-over');
    await p.evaluate(() => { const e = [...document.querySelectorAll('.sheet')].find(e => e.scrollHeight > e.clientHeight); if (e) e.scrollTop = e.scrollHeight; }); await sleep(400); await p.shot('dd-over-end');
    await p.tap('#homeBtn', { t: 2000, wait: 1500 }); await p.shot('dd-home');
  }
  if (arg === 'bb') {
    const p = await open('/games/bounce-brigade/', { wait: 3500 });
    await p.tap('#btnPlay', { wait: 1500 });
    for (let i = 0; i < 90; i++) {
      if (await p.vis('#result')) break;
      if (await p.vis('#ask')) { await p.shot('bb-ask'); await p.tap('#btnAskEnd', { t: 1000 }); continue; }
      if (await p.vis('#btnTutOk')) await p.tap('#btnTutOk', { t: 300 });
      if (await p.vis('#pick')) await p.tap('#pickCards button', { t: 500 });
      const b = await p.locator('#arena').boundingBox().catch(() => null);
      if (b) { const x = b.x + b.width / 2, y = b.y + b.height * .9; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 140, y - 24, { steps: 3 }); await p.mouse.up(); }
      await p.ff(4000); if (await p.vis('#btnAdvance')) await p.tap('#btnAdvance', { t: 200, wait: 100 });
      if (i === 8 || i === 16) await p.shot('bb-i' + i);
    }
    await sleep(2000); await p.shot('bb-over'); await p.ui('bb-over');
    await p.evaluate(() => { const e = document.querySelector('#result'); const s = [e, ...e.querySelectorAll('*')].find(x => x.scrollHeight > x.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (s) s.scrollTop = s.scrollHeight; }); await sleep(400); await p.shot('bb-over-end');
  }
};
