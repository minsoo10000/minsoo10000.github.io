// lantern garden: call every wave until the run ends; campfire company: lose at a boss
exports.limit = 280000;
exports.runs = ['td:phone:ko', 'td:pc:en', 'dd:small:en'];
exports.play = async x => {
  const p = x.page; await x.open();
  if (x.game === 'dd') {
    await x.tap('#playBtn'); await x.wait(1200); await x.tap('#coachSkip'); await x.wait(500);
    await x.tap('#autoPlace'); await x.wait(2500); await x.shot('chain');
    await x.tap('#menuBtn'); await x.wait(500); await x.tap('#saveLobby'); await x.wait(700); await x.tap('#mapBtn'); await x.wait(900); await x.shot('map');
    return;
  }
  await x.tap('#btnPlay'); await x.wait(800); await x.tap('#tipSkip'); await x.wait(300);
  for (let i = 0; i < 150; i++) {
    for (const id of ['#wbookClose', '#rewardOk']) { const el = p.locator(id).first(); if (await el.isVisible().catch(() => false)) { await el.click().catch(() => {}); await x.wait(400); } }
    const s = await p.evaluate(() => { const G = window.LGUI && window.LGUI.G; if (!G || !G.st) return null; for (const id of ['waveAuto', 'callBtn', 'bSummon']) { const b = document.getElementById(id); if (id === 'waveAuto' && G.autoOn) continue; } return { result: !!G.st.result, over: !!document.querySelector('.overlay.on'), wave: G.st.wave }; });
    if (i === 1) await x.tap('#waveAuto');
    if (i % 2 === 0) await p.locator('#bSummon').click({ timeout: 300, force: true }).catch(() => {});
    if (i % 3 === 0) await p.locator('#callBtn').click({ timeout: 300, force: true }).catch(() => {});
    await p.keyboard.press('m');
    await x.wait(1300);
    if (i % 20 === 10) await x.shot('t' + i);
    if (await p.locator('.overlay.on').first().isVisible().catch(() => false)) { const ids = await p.evaluate(() => [...document.querySelectorAll('.overlay.on')].map(e => e.id)); if (ids.some(id => /end|result|over|win|lose/i.test(id))) break; await x.shot('ov-' + ids.join('-')); const bs = await x.buttons(); if (bs.length) await x.press(bs.find(b => b.primary) || bs[0]); }
  }
  await x.shot('end'); await x.list('end');
  await p.evaluate(() => { for (const e of document.querySelectorAll('.overlay.on *')) if (e.scrollHeight > e.clientHeight + 30) e.scrollTop = e.scrollHeight; });
  await x.wait(300); await x.shot('end2');
};
