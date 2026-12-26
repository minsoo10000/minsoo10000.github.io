// the night market's own title picture, large, for the game list
module.exports = async ({ open, sleep, browser, base }) => {
  const c = await browser.newContext({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' }), p = await c.newPage(); await p.goto(base + '/games/night-stall/?3d=1'); await sleep(9000);
  const r = await p.evaluate(() => { const c = document.getElementById('poster'); return { w: c.width, h: c.height, d: c.toDataURL('image/jpeg', .95) }; }); console.log(r.w, r.h); console.log('@@IMG poster-raw 0s'); const s = r.d.split(',')[1]; for (let i = 0; i < s.length; i += 6000) console.log('@@' + s.slice(i, i + 6000)); console.log('@@END');
};
