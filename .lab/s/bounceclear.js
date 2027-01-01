module.exports = async h => {
  await h.go('/games/bounce-brigade/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1200);
  const W = h.w, H = h.h;
  for (let i = 0; i < 90; i++) {
    const ang = -Math.PI / 2 + Math.sin(i * 2.4) * 1.25;
    await h.drag(W / 2, H * 0.7, W / 2 + Math.cos(ang) * 160, H * 0.7 + Math.sin(ang) * 160);
    await h.wait(700); await h.press('#btnAdvance'); await h.wait(1300); await h.press('#btnAdvance'); await h.wait(900);
    const on = await h.ev(() => { const e = document.querySelector('#pick.on, #result.on, #melt.on'); return e ? e.id : ''; });
    if (on) { await h.wait(1500); await h.shot(on + i); await h.dump(on + i); if (on === 'result') break; await h.press('#pickCards button, #pickCards .pcard, #btnMelt'); await h.wait(1500); await h.shot('after-' + on + i); if (i > 0 && (await h.ev(() => /2/.test((document.querySelector('#hStage') || {}).textContent || '')))) { await h.shot('stage2'); break; } }
  }
  await h.shot('final'); await h.dump('final');
};
