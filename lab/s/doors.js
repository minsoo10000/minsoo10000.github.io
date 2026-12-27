// the five doors of the title in every window of the whole-screens check, for a new player and one who comes back
module.exports = async ({ open, arg, V }) => {
  const S = [[390, 664], [390, 844], [844, 340], [1440, 800], [1366, 650], [907, 510], [690, 760], [820, 1106], [1536, 864], [1920, 1080], [375, 553], [360, 560], [1080, 740], [1280, 640]];
  const save = { schema: 4, cleared: { 's1-1': 1 }, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, tutorial: true, shards: 120, meta: {}, run: null, bestStage: 6, recipes: {}, runs: 4 };
  for (const lang of ['ko-KR', 'en-US']) for (const back of [0, 1]) for (const [w, h] of S) { V.x = { width: w, height: h };
    const p = await open('/games/tower-defense/', { v: 'x', dpr: 1, lang, flat: true, wait: 900, init: back ? `localStorage.setItem('lantern-garden:v1',${JSON.stringify(JSON.stringify(save))})` : '' });
    const r = await p.evaluate(() => [...document.querySelectorAll('#title .mode')].filter(e => e.getClientRects().length).map(m => { const i = m.querySelector('i'), s = getComputedStyle(i), g = document.createRange(); g.selectNodeContents(i); return [i.innerText, s.display, s.webkitLineClamp, s.fontSize, s.lineHeight, i.scrollHeight, i.clientHeight, i.clientWidth, new Set([...g.getClientRects()].map(q => Math.round(q.top))).size, m.disabled ? 'off' : '', i.innerHTML.includes('clip-path') ? 'HID' : '', m.scrollHeight - m.clientHeight].join('|'); }));
    const bad = r.filter(l => { const a = l.split('|'); return a[0] && +a[5] > +a[6] + 2; });
    console.log((bad.length ? 'BAD ' : 'ok ') + [lang.slice(0, 2), back ? 'back' : 'new', w, h].join(' ') + (bad.length ? '\n   ' + r.join('\n   ') : '')); if (bad.length && (lang === 'ko-KR') === (arg !== 'en')) await p.shot([lang.slice(0, 2), back, w, h].join('_'), 60); await p.context().close(); }
};
