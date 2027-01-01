module.exports = async h => {
  await h.go('/games/tower-defense/'); await h.wait(2000); await h.press('#btnPlay'); await h.wait(2000); await h.press('#tipSkip'); await h.wait(500);
  await h.press('#bSummon10'); await h.wait(1500); await h.shot('x4'); await h.press('#bSpeed'); await h.press('#waveAuto'); await h.press('#callBtn');
  for (let i = 0; i < 150; i++) {
    await h.wait(2000);
    await h.press('#bSummon');
    if (i === 3 || i === 10 || i === 25 || i === 45) { await h.shot('w' + i); await h.dump('w' + i); }
    const over = await h.ev(() => { const o = [...document.querySelectorAll('[id]')].find(e => /^(result|over|end|win|lose|reward|choice|relic|boon|pick)/i.test(e.id) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .5); return o ? o.id : ''; });
    if (over) { await h.wait(2500); await h.shot('over-' + over); await h.dump('over-' + over); break; }
    if (await h.vis('.overlay.on button, [role=dialog] button, dialog[open] button')) { await h.shot('dlg' + i); await h.dump('dlg' + i); await h.press('.overlay.on button, [role=dialog] button, dialog[open] button'); }
  }
  await h.wait(2000); await h.shot('final'); await h.dump('final');
};
