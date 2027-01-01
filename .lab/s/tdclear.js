module.exports = async h => {
  await h.go('/games/tower-defense/'); await h.wait(2000); await h.press('#btnPlay'); await h.wait(2000); await h.press('#tipSkip'); await h.wait(500);
  await h.press('#bSummon10'); await h.wait(1500);
  // merge: frames around the press
  if (await h.vis('.rchip')) { await h.shot('merge-before'); await h.press('.rchip'); await h.wait(120); await h.shot('merge-mid'); await h.wait(900); await h.shot('merge-after'); }
  await h.press('#bSpeed'); await h.press('#bSpeed'); await h.press('#waveAuto'); await h.press('#callBtn');
  for (let i = 0; i < 260; i++) {
    await h.wait(2000);
    await h.press('#callBtn'); await h.press('.rchip.mergeall'); await h.press('#bSummon');
    if (i % 4 === 1) await h.press('#bKup');
    if (await h.vis('#kupList button, [data-kup]')) await h.press('#kupList button, [data-kup]');
    const o = await h.ev(() => { const e = document.querySelector('.overlay.on, .screen.on:not(#game):not(#title), dialog[open], #end.on, #result.on'); return e ? e.id : ''; });
    if (o && o !== 'game') { await h.wait(2500); await h.shot('over-' + o); await h.dump('over-' + o); const b = await h.vis('#eNext'); if (b) { await h.press('#eNext'); await h.wait(2500); await h.shot('next'); await h.dump('next'); } break; }
    if (i % 30 === 15) await h.shot('w' + i);
  }
  await h.shot('final'); await h.dump('final');
};
