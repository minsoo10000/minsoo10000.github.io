module.exports = async h => {
  await h.go('/dice-dungeon/'); await h.wait(2000); await h.press('#playBtn'); await h.wait(2500); await h.press('#coachSkip'); await h.wait(500);
  let last = '', turns = 0;
  for (let i = 0; i < 110; i++) {
    const st = await h.ev(() => { const ov = document.querySelector('#ov'); const o = ov && ov.classList.contains('on') ? ov.innerText.replace(/\d+/g, '').slice(0, 60) : ''; const m = document.querySelector('#map'); return (o || '') + '|' + (m && m.getClientRects().length && getComputedStyle(m).visibility !== 'hidden' ? 'map' : '') + '|' + (document.querySelector('#ename') || {}).textContent; });
    if (st !== last) { last = st; await h.wait(1500); await h.shot('s' + i); await h.dump('s' + i); }
    let done = false;
    for (const s of ['#ov.on [data-rew]', '#ov.on [data-boon]', '#ov.on [data-ev]', '#ov.on [data-rest]', '#ov.on [data-door]', '#ov.on [data-upg]:not([disabled])', '#ov.on #skipRew', '#ov.on #leaveBtn', '#ov.on #upgClose', '#ov.on [data-relrep]', '#ov.on [data-rep]', '#ov.on #againBtn', '#ov.on .btn.primary', '#ov.on button.big', '[data-stage]', '#ov.on button']) if (await h.press(s)) { done = true; break; }
    if (done) { await h.wait(1800); continue; }
    await h.page.keyboard.press('a'); await h.wait(2200);
    if (turns === 1) await h.shot('placed');
    await h.press('#endBtn'); turns++; await h.wait(900); if (turns === 2) await h.shot('enemyturn'); await h.wait(2000);
  }
};
