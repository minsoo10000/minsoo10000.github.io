exports.limit = 200000;
exports.runs = ['bb:small:en', 'bb:phone:ko', 'sk:small:ko'];
const styles = () => [...document.querySelectorAll('#title > *')].filter(e => e.getBoundingClientRect().height).map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), s.backgroundImage.slice(0, 80), s.backgroundColor, s.color, s.opacity, s.position, s.zIndex]; });
exports.play = async x => {
  const p = x.page; await x.open();
  if (x.game === 'sk') { await x.shot('title'); return; }
  try { await p.locator('#btnPlay').tap({ timeout: 3000 }); } catch (e) { x.log('TAPERR ' + e.message.replace(/\u001b\[\d+m/g, '').slice(0, 1200)); await x.text(/^(Play|놀기)/); }
  await x.wait(1000); await x.shot('play');
  await x.tap('#btnPause'); await x.wait(500); await x.shot('pause'); await x.tap('#btnGiveUp'); await x.wait(900); await x.shot('over');
  await x.tap('#btnHome'); await x.wait(900); await x.shot('home');
  x.log('PROBE ' + JSON.stringify(await p.evaluate(styles)));
  await x.open(); await x.wait(800); await x.shot('reopen');
  x.log('PROBE2 ' + JSON.stringify(await p.evaluate(styles)));
};
