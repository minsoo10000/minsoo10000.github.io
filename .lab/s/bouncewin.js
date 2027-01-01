module.exports = async h => {
  await h.go('/games/bounce-brigade/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1200);
  const W = h.w, H = h.h; let pop = 0;
  for (let i = 0; i < 45; i++) {
    const ang = -Math.PI / 2 + Math.sin(i * 2.4) * 1.15;
    await h.drag(W / 2, H * 0.7, W / 2 + Math.cos(ang) * 160, H * 0.7 + Math.sin(ang) * 160);
    for (let k = 0; k < 7; k++) { await h.wait(800); if (await h.press('#btnSkip, #skipShot, .skipShot')) {} }
    const dlg = await h.vis('.overlay.on button, [role=dialog] button, dialog[open] button, .screen.on button');
    if (dlg && pop < 6) { pop++; await h.wait(1500); await h.shot('pop' + i); await h.dump('pop' + i); await h.press('.overlay.on button.primary, .overlay.on .pick, .overlay.on button, .screen.on button.primary, .screen.on .play'); await h.wait(1200); await h.shot('next' + i); }
    if (pop >= 4) break;
    if (i % 10 === 5) await h.shot('s' + i);
  }
  await h.shot('final'); await h.dump('final');
};
