// The 3D garden in a real browser: it starts, taps land on the tile you see, the camera stays put,
// a lost graphics context falls back to the drawn garden, and ?flat never loads the kernel.
//   node tests/garden3d.browser.cjs      (needs playwright)
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..', '..');
const server = http.createServer((q, s) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/games/, '')); if (f.endsWith('/') || !path.extname(f)) f = path.join(f, 'index.html'); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); s.end(b || ''); }); });
(async () => {
  await new Promise(r => server.listen(0, r)); const url = 'http://localhost:' + server.address().port + '/games/tower-defense/';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  async function open(q, vp) { const c = await browser.newContext({ viewport: vp, serviceWorkers: 'block', hasTouch: true, locale: 'ko-KR' }), p = await c.newPage(); p.errors = []; p.asked = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('request', r => p.asked.push(r.url())); await p.goto(url + q); return p; }
  async function run(vp, name) {
    const p = await open('?3d=1', vp); await p.waitForFunction(() => window.LG3 && LG3.on, null, { timeout: 45000 });
    await p.click('#btnPlay', { timeout: 90000 }); await p.waitForFunction(() => LG3.live() && LGUI.G.st, null, { timeout: 90000 });   // drawn without a graphics card: on a slow runner the first garden takes over half a minute
    const cam = () => p.evaluate(() => LG3.stage.camera.matrixWorld.elements.map(v => +v.toFixed(5)).join());
    await p.waitForTimeout(300); const before = await cam();
    // every buildable tile: the middle of the tile on screen must come back as that tile
    const wrong = await p.evaluate(() => { const st = LGUI.G.st, V = LGView, r = document.getElementById('board').getBoundingClientRect(), bad = []; for (let y = 0; y < V.ROWS; y++) for (let x = 0; x < V.COLS; x++) { const q = LG3.point(x + .5, y + .5, 0), t = LG3.pick(q.x, q.y); if (t.x !== x || t.y !== y || q.x < 0 || q.y < 0 || q.x > r.width || q.y > r.height) bad.push([x, y, t.x, t.y]); } return bad; });
    assert.deepStrictEqual(wrong, [], name + ': tiles off');
    const min = await p.evaluate(() => { const a = LG3.point(0, .5, 0), b = LG3.point(1, .5, 0), c = LG3.point(.5, 1, 0), d = LG3.point(.5, 0, 0); return [b.x - a.x, c.y - d.y]; }); console.log('  ' + name + ' smallest tile', min.map(v => v.toFixed(1)).join(' x '), 'px');
    // a real tap puts a lantern on the tile under the finger
    const spot = await p.evaluate(() => { const st = LGUI.G.st; st.gold = 999; st.hand.push({ t: 'spark', g: 1 }); LGUI.G.hand = st.hand.length - 1; LGUI.G.tut = -1; const t = { x: 4, y: 5 }, v = LGView.tile(t.x, t.y), q = LG3.point(v.x + .5, v.y + .5, 0), r = document.getElementById('board').getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y }; });
    await p.touchscreen.tap(spot.x, spot.y); await p.waitForTimeout(250);
    assert.ok(await p.evaluate(() => LGUI.G.st.towers.some(t => t.x === 4 && t.y === 5)), name + ': the tap missed');
    await p.waitForTimeout(500); assert.strictEqual(await cam(), before, name + ': the camera moved during play');
    // turning the phone and back
    await p.setViewportSize({ width: vp.height, height: vp.width }); await p.waitForTimeout(500); await p.setViewportSize(vp); await p.waitForTimeout(600);
    // a lost context: the drawn garden takes over and the game goes on
    await p.evaluate(() => LG3.stage.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()); await p.waitForTimeout(500);
    const flat = await p.evaluate(() => { const b = document.getElementById('board'), d = b.getContext('2d').getImageData(b.width >> 1, b.height >> 1, 1, 1).data; return { on: LG3.on, canvas: !!document.querySelector('.g3d'), alpha: d[3], cls: b.className }; });
    assert.deepStrictEqual([flat.on, flat.canvas, flat.alpha], [false, false, 255], name + ': no fallback ' + JSON.stringify(flat)); assert.deepStrictEqual(p.errors, []);
    await p.context().close(); console.log('ok ' + name);
  }
  await Promise.all([run({ width: 390, height: 844 }, 'phone'), run({ width: 1280, height: 720 }, 'desktop')]);
  const f = await open('?flat', { width: 390, height: 844 }); await f.click('#btnPlay'); await f.waitForTimeout(400); assert.ok(!f.asked.some(u => /g3d\.js/.test(u)), 'flat must not load the kernel'); assert.deepStrictEqual(f.errors, []); console.log('ok flat');
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
