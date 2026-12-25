// The 3D pictures in a real browser, one spec per game: 3D starts, the camera stays put while the game runs, turning the
// phone is fine, a lost graphics context falls back to the drawn picture, and ?flat never loads the kernel.
//   node games/tests/3d.browser.cjs [game ...]      (needs playwright; Lantern Garden also has its own: tower-defense/tests/garden3d.browser.cjs)
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..');
// api: the global that owns the 3D layer · play: how to get from the title into the game · cv: the canvas that is painted again after the fall
const SPEC = {
  'auto-battle': { api: 'EK3', play: p => p.click('#btnPlay'), cv: '#cv', extra: async p => {   // the picture must keep going through the moment a skill evolves
    const from = await p.evaluate(() => { EKUI.state().ev.push({ k: 'evolve', id: 'bolt', from: 0 }); return EK3.stage.frames; });
    await p.waitForFunction(n => EK3.stage.frames > n + 2, from, { timeout: 20000 }); } },
  'idle-adventure': { api: 'IA3', play: p => p.click('#titleGo'), cv: '#scene' },
  'skiffstamp': { api: 'SK3', play: async p => { await p.click('#play'); await p.click('#launch'); }, cv: '#scene' },
  'night-stall': { api: 'NST3', play: p => p.click('#main'), cv: '#scene' },
  'bounce-brigade': { api: 'BB3', play: p => p.click('#btnPlay'), cv: '#arena', clear: 1, extra: async p => {   // a block's middle on the canvas must be the block's middle in 3D: aiming relies on it
    const off = await p.evaluate(() => { const S = BB3.stage, g = BB.geoOf(BBUI.state()); let worst = 0; for (const [x, y] of [[0, 0], [g.W, 0], [0, g.H], [g.W, g.H], [g.W * .3, g.H * .4]]) { const q = S.project((x - g.W / 2) / 24, 0, (y - g.H / 2) / 24); worst = Math.max(worst, Math.hypot(q.x - x / g.W * S.w, q.y - y / g.H * S.h)); } return worst; }); assert.ok(off < .6, 'the 3D table is ' + off + ' px off the board'); } }
};
const server = http.createServer((q, s) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/games/, '')); if (f.endsWith('/') || !path.extname(f)) f = path.join(f, 'index.html'); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': /\.m?js$/.test(f) ? 'text/javascript' : 'text/html; charset=utf-8' }); s.end(b || ''); }); });
(async () => {
  await new Promise(r => server.listen(0, r)); const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SPEC);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  async function open(game, q, vp) { const c = await browser.newContext({ viewport: vp, serviceWorkers: 'block', hasTouch: true, locale: 'ko-KR' }), p = await c.newPage(); p.errors = []; p.asked = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('request', r => p.asked.push(r.url())); await p.goto('http://localhost:' + server.address().port + '/games/' + game + '/' + q); return p; }
  async function run(game, vp, name) {
    const S = SPEC[game], p = await open(game, '?3d=1', vp), at = game + ' ' + name; await p.waitForFunction(k => window[k] && window[k].on, S.api, { timeout: 60000 });
    await S.play(p); await p.waitForTimeout(2500);
    const cam = () => p.evaluate(k => { const c = window[k].stage.camera; return c.matrixWorld.elements.concat(c.projectionMatrix.elements).map(v => +v.toFixed(4)).join(); }, S.api);
    // the picture eases into its place first, which takes seconds on a test machine without a graphics chip; once there it must stay
    if (!S.follows) for (let a = await cam(), n = 0; ; n++) { await p.waitForTimeout(900); const b = await cam(), v = b.split(','), worst = Math.max(...a.split(',').map((x, i) => Math.abs(x - v[i]))); if (worst < .12) break; assert.ok(n < 15, at + ': the camera keeps moving, now by ' + worst); a = b; }
    const st = await p.evaluate(k => window[k].stage.stats(), S.api); assert.ok(st.calls > 3 && st.calls < 170 && st.tris < 700000, at + ': too heavy ' + JSON.stringify(st));
    if (S.extra) await S.extra(p);
    await p.setViewportSize({ width: vp.height, height: vp.width }); await p.waitForTimeout(500); await p.setViewportSize(vp); await p.waitForTimeout(600); assert.deepStrictEqual(p.errors, [], at);
    await p.evaluate(k => window[k].stage.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(), S.api); await p.waitForTimeout(1200);
    const f = await p.evaluate(o => { const c = document.querySelector(o.cv), d = c.getContext('2d').getImageData(c.width >> 1, Math.round(c.height * .6), 1, 1).data; return { on: window[o.api].on, canvas: !!document.querySelector('.g3d'), alpha: o.clear ? 255 : d[3] }; }, { cv: S.cv, api: S.api, clear: S.clear });
    assert.deepStrictEqual(f, { on: false, canvas: false, alpha: 255 }, at + ': no fallback'); assert.deepStrictEqual(p.errors, [], at); await p.context().close(); console.log('ok ' + at, 'calls', st.calls, 'triangles', st.tris);
  }
  async function flat(game) { const p = await open(game, '?flat', { width: 390, height: 844 }); await SPEC[game].play(p); await p.waitForTimeout(500); assert.ok(!p.asked.some(u => /g3d\.js/.test(u)), game + ': flat must not load the kernel'); assert.deepStrictEqual(p.errors, []); await p.context().close(); console.log('ok ' + game + ' flat'); }
  // a machine far too slow for it: 3D gives up by itself, the game goes on, and it is not tried again during the visit
  async function slow(game) {
    const p = await open(game, '?3d=try', { width: 1600, height: 1000 }), S = SPEC[game]; await p.waitForFunction(k => window[k] && window[k].on, S.api, { timeout: 60000 }); await S.play(p);
    await p.evaluate(() => { const busy = () => { const t = performance.now(); while (performance.now() - t < 140); requestAnimationFrame(busy); }; busy(); });   // the same slowness on every test machine
    await p.waitForFunction(k => !window[k].on && !document.querySelector('.g3d'), S.api, { timeout: 60000 }); assert.deepStrictEqual(p.errors, [], game + ' slow'); assert.strictEqual(await p.evaluate(() => sessionStorage.getItem('gamebox:slow3d')), '1'); await p.context().close(); console.log('ok ' + game + ' gives up when too slow');
  }
  if (!process.env.SLOW_ONLY) for (const g of names) { await flat(g); await run(g, { width: 390, height: 844 }, 'phone'); await run(g, { width: 1280, height: 720 }, 'desktop'); }   // one at a time: two pictures sharing one software renderer can starve each other
  for (const g of names) await slow(g);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
