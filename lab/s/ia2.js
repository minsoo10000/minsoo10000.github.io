module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/idle-adventure/', { v: 'p' }); await p.tap('#titleGo', { wait: 500 }); let shots = 0;
  const OVS = ['#ovJoin', '#ovHero', '#ovPick', '#ovDone', '#ovAway'];
  for (let i = 0; i < 130 && shots < 20; i++) {
    for (const o of OVS) if (await p.vis(o)) { await p.clock.runFor(1500); await sleep(700); if (shots < 14) { await p.shot('ov' + o.slice(3)); shots++; } await p.tap(o + ' .primary, ' + o + ' button.main, ' + o + ' button', { wait: 300 }); }
    await p.evaluate(() => { const b = document.getElementById('btnMain'); b.click(); });
    await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(4000); await p.evaluate(() => { window.__nogl = 0; }); await p.clock.runFor(50);
    if ([4, 14, 30, 60, 100].includes(i)) { await sleep(900); await p.shot('i' + i); shots++; await p.ui('i' + i); }
  }
  const n = await p.locator('.dock button').count(); for (let k = 0; k < n; k++) { for (const o of OVS) if (await p.vis(o)) await p.tap(o + ' button', { wait: 200 }); if (await p.tap('.dock button >> nth=' + k, { wait: 900 })) { await p.shot('dock' + k); await p.ui('dock' + k); await p.keyboard.press('Escape'); await sleep(500); } }
};
