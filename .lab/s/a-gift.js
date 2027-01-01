exports.limit = 150000;
exports.runs = ['bb:small:en', 'bb:small:ko', 'bb:phone:en', 'bb:pc:en', 'td:phone:ko'];
exports.play = async x => {
  const p = x.page; await x.open();
  if (x.game === 'td') return;
  await x.text(/^(Play|놀기)/); await x.wait(1500); await x.tap('#btnPause'); await x.wait(500); await x.text(/End here|여기서 마치기/); await x.wait(900);
  await x.open(); await x.wait(1500); await x.shot('title'); await x.wait(1700); await x.shot('title-later');
  await p.evaluate(() => { document.getElementById('btnPlay').style.visibility = 'hidden'; }); await x.wait(400); await x.shot('noplay');
  x.log('PROBE ' + JSON.stringify(await p.evaluate(() => { const g = document.querySelector('#title .gbgift'); if (!g) return null; const r = g.getBoundingClientRect(); return { r: [r.left, r.top, r.width, r.height], at: document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 6).map(e => [e.id || e.className, getComputedStyle(e).backgroundImage.slice(0, 60), getComputedStyle(e).backgroundColor]) }; })));
};
