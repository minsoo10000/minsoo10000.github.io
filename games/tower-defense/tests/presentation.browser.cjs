'use strict';
// Real Chromium/WebKit, isolated storage and normal RAF. No source replacement,
// canvas hiding, frame injection or manual renderer calls. Evidence uses page screenshots.
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(process.env.SITE_ROOT || path.join(__dirname, '../../..'));
const evidence = process.env.EVIDENCE_DIR; if (evidence) fs.mkdirSync(evidence, { recursive: true });
const server = http.createServer((req, res) => {
  let f = path.join(root, new URL(req.url, 'http://fixture').pathname);
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    res.setHeader('content-type', f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html;charset=utf-8');
    res.end(fs.readFileSync(f));
  } catch { res.writeHead(404).end(); }
});
const frames = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function pixels(p, label) {
  const s = await p.evaluate(() => {
    const c = document.getElementById('board'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let opaque = 0; const colors = new Set();
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 250) opaque++; if (i % 64 === 0) colors.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); }
    return { on: LG3.on, live: LG3.on && LG3.live(), opaque: opaque / (d.length / 4), colors: colors.size, w: c.width, h: c.height };
  });
  A.ok(s.opaque > .97 && s.colors > 150, label + ': a visible garden, not just HUD/text: ' + JSON.stringify(s));
  if (evidence) await p.locator('#board').screenshot({ path: path.join(evidence, label + '-board.png') });
  return s;
}
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  let count = 0;
  try { for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await pw[name].launch({ headless: true, ...(name === 'chromium' && process.env.FORCE_3D === '1' ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {}) });
    // Software GL is only a presentation-correctness lane, not a performance benchmark.
    const views = process.env.FORCE_3D === '1' ? [[390,844,1]] : [[320,568,1], [390,844,2], [1280,800,1], [844,390,1]];
    try { for (const [width, height, dpr] of views) {
      const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, locale: 'ko-KR', hasTouch: true });
      if (name === 'webkit') await c.addInitScript(() => { window.G3D_FORCE = true; });   // without a graphics card the game would rightly leave 3D halfway through
      const p = await c.newPage(), errors = [], asked = []; p.on('pageerror', e => errors.push(e.message)); p.on('request', r => asked.push(r.url()));
      const label = name + '-' + width;
      try {
        await p.goto('http://127.0.0.1:' + server.address().port + '/games/tower-defense/' + (process.env.FORCE_3D === '1' ? '?3d=1' : ''));
        if (name === 'webkit' || process.env.FORCE_3D === '1') await p.waitForFunction(() => window.LG3 && LG3.on, null, { timeout: 45000 });
        await p.locator('#btnPlay').click(); await frames(p); await p.waitForTimeout(700);
        const picture = await pixels(p, label + '-fresh');
        if (name === 'webkit' || process.env.FORCE_3D === '1') A.equal(picture.live, true, 'WebKit must really render the 3D garden');
        if (await p.locator('#tip.on').count()) await p.locator('#tipSkip').click();
        await p.locator('#bSummon').click(); await frames(p);
        A.equal(await p.evaluate(() => LGUI.G.st.towers.length), 1, 'one real summon');
        const tower = await p.evaluate(() => LGUI.G.st.towers.map(t => [t.id, t.x, t.y, t.type, t.g]));
        // Click the centre of the tile that is actually drawn, through the ordinary input.
        const xy = await p.evaluate(() => {
          const t = LGUI.G.st.towers[0], v = LGView.tile(t.x, t.y), b = document.getElementById('board').getBoundingClientRect();
          const q = LG3.on ? LG3.point(v.x + .5, v.y + .5, 0) : { x: (v.x + .5) * LGUI.G.r.T, y: (v.y + .5) * LGUI.G.r.T };
          return [b.x + q.x, b.y + q.y];
        });
        await p.touchscreen.tap(...xy); await frames(p);
        A.equal(await p.evaluate(() => LGUI.G.tId), tower[0][0], 'visible tile and touch selection agree');
        A.ok(await p.locator('.placement-stats').isVisible());
        await pixels(p, label + '-selected');
        // Turning the device never detaches the copied field from its original touch canvas.
        await p.setViewportSize({ width: height, height: width }); await p.waitForTimeout(350); await frames(p);
        await pixels(p, label + '-rotated');
        await p.setViewportSize({ width, height }); await p.waitForTimeout(350); await frames(p);
        const gold = await p.evaluate(() => LGUI.G.st.gold);
        await p.locator('#bPause').click(); await p.locator('#pQuit').click(); await p.reload();
        await p.locator('#btnPlay').click(); await frames(p); await p.waitForTimeout(350);
        A.deepEqual(await p.evaluate(() => LGUI.G.st.towers.map(t => [t.id,t.x,t.y,t.type,t.g])), tower, 'reload preserves the existing lantern');
        A.equal(await p.evaluate(() => LGUI.G.st.gold), gold, 'reload preserves currency');
        await pixels(p, label + '-restored');
        await p.locator('#callBtn').click(); await p.waitForFunction(() => LGUI.G.st.wave === 1);
        await p.waitForTimeout(700); await pixels(p, label + '-wave');
        if (evidence) await p.screenshot({ path: path.join(evidence, label + '-page.png') });
        A.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'no horizontal page overflow');
        A.deepEqual(errors, []);
        if (picture.live && width === 390) {
          const supported = await p.evaluate(() => { window.__presentationContextLoss = LG3.stage.renderer.getContext().getExtension('WEBGL_lose_context'); return !!window.__presentationContextLoss; });
          A.equal(supported, true, 'this validation lane needs context-loss support');
          await p.evaluate(() => window.__presentationContextLoss.loseContext());
          await p.waitForFunction(() => !LG3.on); await frames(p); await pixels(p, label + '-context-lost');
          A.equal(await p.evaluate(() => document.getElementById('board').classList.contains('is3d')), false);
          await p.evaluate(() => window.__presentationContextLoss.restoreContext());
          await p.waitForFunction(() => LG3.on && LG3.live()); await frames(p); await pixels(p, label + '-context-restored');
        }
        A.deepEqual(errors, []); console.log('PASS actual presentation, selection, rotation, saved run, wave and recovery', label, picture); count++;
      } finally { await c.close(); }
    }
    // The explicit compatibility mode keeps its original picture and never asks for WebGL.
    const c = await browser.newContext({ viewport: { width:390, height:844 }, hasTouch:true }), p = await c.newPage(), requests=[];
    try { p.on('request', r => requests.push(r.url())); await p.goto('http://127.0.0.1:' + server.address().port + '/games/tower-defense/?flat');
      await p.locator('#btnPlay').click(); await frames(p); A.equal(await p.evaluate(() => LG3.on), false);
      await pixels(p, name + '-flat'); A.equal(requests.some(u => /\/3d\/g3d\.js/.test(u)), false); count++;
    } finally { await c.close(); }
    } finally { await browser.close(); }
  } console.log('PASS presentation browser', count, 'real journeys');
  } finally { await new Promise(r => server.close(r)); }
})().catch(e => { console.error(e); process.exitCode=1; server.close(); });
