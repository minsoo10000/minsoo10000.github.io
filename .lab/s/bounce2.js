module.exports = async h => {
  await h.go('/games/bounce-brigade/'); await h.wait(1500); await h.shot('title'); await h.press('#btnPlay'); await h.wait(1500);
  const W = h.w, H = h.h;
  for (let i = 0; i < 16; i++) {
    const ang = -Math.PI / 2 + [0.5, -0.6, 0.25, -0.25, 0.8, -0.8, 0.1, -0.4][i % 8];
    const x = W / 2, y = H * 0.7;
    await h.drag(x, y, x + Math.cos(ang) * 160, y + Math.sin(ang) * 160, i === 0 ? async () => h.shot('aim') : null);
    await h.wait(900); if (i < 3) await h.shot('fly' + i);
    await h.wait(5000); if (i % 3 === 0) await h.shot('shot' + i);
    for (const s of ['.overlay.on .btn.primary', '[role=dialog] button.primary', '.card.pick', '.perk', '#btnNext', '.reward button', '.choice']) if (await h.press(s)) { await h.wait(900); await h.shot('popup' + i); await h.dump('popup' + i); break; }
  }
  await h.shot('end'); await h.dump('end');
  for (const [n, id] of [['map', 'btnMap'], ['shop', 'btnShop'], ['daily', 'btnDaily'], ['book', 'btnBook'], ['settings', 'btnSettings']]) { await h.go('/games/bounce-brigade/'); await h.wait(1200); await h.press('#' + id); await h.wait(900); await h.shot(n); await h.dump(n); }
};
