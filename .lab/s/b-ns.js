// play the first night until the early-close button should be up, then press it
exports.limit = 230000;
exports.runs = ['ns:phone:ko', 'ns:land:en'];
exports.play = async x => {
  const p = x.page; await x.open(); await x.tap('#main'); await x.wait(600);
  for (let i = 0; i < 120; i++) {
    await p.keyboard.press('q'); if (i % 6 === 3) await p.keyboard.press('b'); await x.wait(1100);
    const st = await p.evaluate(() => { const e = document.getElementById('closeOpening'); if (!e || e.hidden || !e.getBoundingClientRect().width) return null; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { r: [r.left, r.top, r.width, r.height].map(Math.round), top: t && (t.id || t.tagName) }; });
    if (st) { x.log('EARLY ' + JSON.stringify(st)); await x.shot('early'); await x.tap('#closeOpening'); await x.wait(1200); await x.shot('after'); break; }
  }
};
