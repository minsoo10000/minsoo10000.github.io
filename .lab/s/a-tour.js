// A newcomer: look at the first screen, then keep pressing the most obvious button.
const seenKey = b => b.id || b.t || b.cls;
exports.limit = 150000;
exports.runs = [];
for (const g of ['td','idle','ab']) exports.runs.push(`${g}:phone:ko`, `${g}:small:en`, `${g}:pc:ko`);
exports.play = async x => {
  await x.open(); await x.shot('first'); await x.list('first');
  const count = {};
  for (let step = 0; step < 14; step++) {
    const bs = await x.buttons();
    const avoid = /소리|음악|음소거|sound|music|mute|언어|lang|English|한국어|홈|게임 상자|Game ?box|공유|share|삭제|초기화|reset|백업|backup/i;
    const c = bs.filter(b => !(b.href && !b.href.startsWith('#')) && !avoid.test(b.t + ' ' + b.id));
    if (!c.length) { await x.page.mouse.click(x.page.viewportSize().width / 2, x.page.viewportSize().height / 2); await x.wait(1500); await x.shot('tapmid'); continue; }
    c.sort((a, b) => (count[seenKey(a)] || 0) - (count[seenKey(b)] || 0) || b.primary - a.primary || b.w * b.h - a.w * a.h);
    const b = c[0]; count[seenKey(b)] = (count[seenKey(b)] || 0) + 1;
    await x.press(b); await x.wait(1300); await x.shot('s' + step); x.log(`s${step} pressed ${b.id} "${b.t}"`);
  }
};
