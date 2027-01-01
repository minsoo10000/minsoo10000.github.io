// after-pictures of the two fixes not yet seen on a screen
exports.limit = 120000;
exports.runs = ['idle:small:en', 'idle:phone:ko', 'ab:phone:ko'];
exports.play = async x => {
  const p = x.page; await x.open();
  if (x.game === 'idle') {
    await x.tap('#titleGo'); await x.wait(800); await x.text(/^(지도|Map)/); await x.wait(700);
    await p.locator('summary').first().tap().catch(() => {}); await x.wait(400); await x.text(/^(들어가기|Enter)$/); await x.wait(500); await x.shot('daily-toast');
    return;
  }
  await x.tap('#btnPlay'); await x.wait(500);
  await p.waitForFunction(() => !document.getElementById('teach').classList.contains('hidden'), null, { timeout: 60000 });
  await x.shot('tip'); await x.tap('#btnPause'); await x.wait(700); await x.shot('tip-paused'); await x.tap('#btnResume'); await x.wait(700); await x.shot('tip-back');
};
