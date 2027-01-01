module.exports = async h => {
  await h.go('/games/auto-battle/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1500);
  let last = '';
  for (let i = 0; i < 110; i++) {
    await h.wait(1500);
    const st = await h.ev(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); if (r.width < 3) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && b.contains(t); }).map(b => b.id || b.className.split(' ')[0]).join('|'));
    if (st !== last) { last = st; await h.shot('s' + i); await h.dump('s' + i); }
    else if (i % 12 === 5) await h.shot('f' + i);
    if (i % 5 === 2) { await h.press('#btnBurst'); await h.press('#bBurst'); await h.press('#bLog'); }
    for (const s of ['.pick', '.card-choice', '#choices button', '.choice', '#lvup button', '#btnNext', '#btnAgain', '#btnRetry', '.overlay.on .btn.primary']) if (await h.press(s)) { await h.wait(700); break; }
  }
};
