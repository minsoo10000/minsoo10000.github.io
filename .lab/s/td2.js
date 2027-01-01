module.exports = async h => {
  await h.go('/games/tower-defense/'); await h.wait(2000); await h.press('#btnPlay'); await h.wait(2000);
  for (let i = 0; i < 4; i++) { await h.press('#bSummon'); await h.wait(900); if (i < 2) await h.shot('summon' + i); await h.dump('summon' + i); }
  await h.shot('summoned'); await h.press('#callBtn'); await h.wait(1500); await h.shot('wave'); await h.dump('wave');
  let last = '';
  for (let i = 0; i < 70; i++) {
    await h.wait(1000);
    const st = await h.ev(() => [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.disabled).map(b => b.id || b.className).join('|') + '#' + (document.querySelector('#hWave') || {}).textContent + '#' + ((document.querySelector('[class*=tip]') || {}).innerText || '').slice(0, 30));
    if (st !== last) { last = st; await h.shot('t' + i); await h.dump('t' + i); }
    if (await h.vis('#bSummon')) await h.press('#bSummon');
    if (i % 7 === 3) { await h.press('#callBtn'); }
    if (i === 4) { await h.press('#bSpeed'); }
    for (const s of ['.reward button', '#rewards button', '.perk', '.choice button', '.overlay.on .btn.primary', '#btnNext']) if (await h.press(s)) { await h.wait(800); await h.shot('after-' + i); break; }
    if (await h.vis('#btnNext, .result, #btnRetry')) { await h.shot('result'); await h.dump('result'); break; }
  }
};
