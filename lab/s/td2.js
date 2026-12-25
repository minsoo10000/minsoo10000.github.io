module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/tower-defense/', { v: 'p' }); await p.tap('#btnPlay', { wait: 1500 });
  await p.tap('#bSummon', { wait: 1500 }); await p.shot('sum1'); await p.tap('#bSummon', { wait: 1500 }); await p.shot('sum2'); await p.ui('sum2');
  await p.tap('#tpMerge', { wait: 1500, t: 1500 }); await p.shot('merge'); let n = 0, shots = 0;
  for (let i = 0; i < 90 && shots < 20; i++) {
    const st = await p.evaluate(() => { const s = LGUI.G.st; return { w: s.wave, g: s.gold, l: s.lives, t: s.towers.length, over: s.over, act: s.active, rc: LGUI.readyCombos().length, foes: (s.foes || s.enemies || []).length }; });
    if (i % 6 === 0) console.log(i, JSON.stringify(st));
    for (const o of ['#pickOv .pick, #pickList button', '#lgContinue', '#wbookClose', '#newKeep']) if (await p.vis(o)) { await p.clock.runFor(1200); await sleep(700); await p.shot('ov'); shots++; await p.ui('ov ' + o); await p.tap(o, { wait: 300 }); }
    if (await p.vis('#endOv')) { await p.clock.runFor(3000); await sleep(1200); await p.shot('end'); await p.ui('end'); shots++; if (++n >= 2) break; await p.tap('#eNext', { t: 1500 }) || await p.tap('#eRetry', { t: 1500 }); continue; }
    await p.evaluate(() => { const u = LGUI; for (let k = 0; k < 6; k++) u.doSummon(); const r = u.readyCombos(); if (r.length) { try { u.doCombo(r[0]); } catch (e) { console.log('combo', e.message); } } });
    if (i % 4 === 1) await p.evaluate(() => LGUI.quickMerge && document.querySelector('#callBtn') && 0);
    if (await p.vis('#callBtn')) await p.evaluate(() => { const b = document.getElementById('callBtn'); if (!b.disabled) b.click(); });
    await p.evaluate(() => { window.__nogl = 1; }); await p.clock.runFor(4000); await p.evaluate(() => { window.__nogl = 0; }); await p.clock.runFor(60);
    if ([1, 3, 6, 10, 16, 24, 34, 50, 70].includes(i)) { await sleep(900); await p.shot('g' + i + 'w' + st.w); shots++; }
  } await p.ui('last');
};
