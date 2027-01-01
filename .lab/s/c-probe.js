// one question: why is the daily present pale on a small phone after a run?
exports.limit = 60000;
exports.runs = ['bb:small:en'];
exports.play = async x => {
  const p = x.page;
  await x.open(); await x.tap('#btnPlay'); await x.wait(1000); await x.tap('#btnPause'); await x.wait(400); await x.tap('#btnGiveUp'); await x.wait(800);
  await x.tap('#btnHome'); await p.waitForTimeout(600);
  await x.open(); await x.wait(800); await x.shot('title-back');
  x.log('PROBE ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#title > *')].map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.top), Math.round(r.bottom), s.backgroundImage.slice(0, 90), s.color, s.opacity, s.animationName]; }))));
};
