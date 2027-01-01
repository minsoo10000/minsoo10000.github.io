// every door off the title, on a sideways phone, a small phone and a big monitor
exports.limit = 150000;
exports.runs = [];
for (const g of ['td', 'idle', 'ab', 'bb', 'ns', 'sk', 'dd']) exports.runs.push(`${g}:land:ko`, `${g}:small:ko`, `${g}:wide:en`);
const START = { td: '#btnPlay', idle: '#titleGo', ab: '#btnPlay', bb: '#btnPlay', ns: '#main', sk: '#play', dd: '#playBtn' };
exports.play = async x => {
  const p = x.page;
  await x.open(); await x.shot('title');
  const skip = /sound|lang|소리|English|한국어|^EN$|^한$|게임 상자|Game Box|gamebox|sea|겨울|Winter|music|음악|privacy|개인정보|english/i;
  const doors = (await x.buttons()).filter(b => !skip.test(b.t + ' ' + b.id) && !('#' + b.id === START[x.game]) && !(b.href && !b.href.startsWith('#'))).slice(0, 7);
  for (const d of doors) {
    await x.open(); const again = (await x.buttons()).find(b => b.id === d.id && b.t === d.t); if (!again) continue;
    await x.press(again); await x.wait(800); await x.shot('door-' + (d.id || d.i));
    const scrolled = await p.evaluate(() => { let best = null; for (const e of document.querySelectorAll('*')) { const s = getComputedStyle(e); if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(s.overflowY) && e.clientHeight > 100 && e.getBoundingClientRect().width > 0 && s.visibility !== 'hidden') best = e; } if (best) { best.scrollTop = best.scrollHeight; return true; } if (document.documentElement.scrollHeight > innerHeight + 40) { scrollTo(0, 1e6); return true; } return false; });
    if (scrolled) { await x.wait(300); await x.shot('door-' + (d.id || d.i) + '-end'); }
  }
  await x.open(); await x.tap(START[x.game]); await x.wait(2500); await x.shot('playing');
};
