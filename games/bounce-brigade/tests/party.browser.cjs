// The picture walls in a real browser: real aiming, cards, the melting scene, straight on to the next stage, an older save moving over.
// PLAYWRIGHT_PATH=<module> CHROME_PATH=<chrome> node tests/party.browser.cjs
'use strict';
const A = require('node:assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT_PATH || process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const B = require('../src/engine.js'), S = require('../src/save.js'), root = path.resolve(__dirname, '..', '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (q.url.split(/[?#]/)[0].endsWith('/')) f = path.join(f, 'index.html'); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + server.address().port + '/games/bounce-brigade/';
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  try {
    for (const [w, h, lang] of [[390, 844, 'ko'], [360, 640, 'en'], [821, 462, 'en'], [1280, 720, 'ko'], [1920, 1080, 'en']]) {
      const touch = w < 500, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errors = [];
      p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(l => localStorage.setItem('gamebox:lang', l), lang);
      await p.goto(url); await p.locator('#btnPlay').click();
      const state = () => p.evaluate(() => { const s = BBUI.state(); return { key: s.key, n: s.stageNo, phase: s.phase, shots: s.shots, bl: s.bl }; });
      const inView = async sel => { const q = await p.locator(sel).boundingBox(); A.ok(q && q.x >= -1 && q.y >= -1 && q.x + q.width <= w + 1 && q.y + q.height <= h + 1, sel + ' is on screen at ' + w + 'x' + h + ' ' + JSON.stringify(q)); };
      A.match((await state()).key, /\.31r?\./); await inView('#arena');
      const a = await p.locator('#arena').boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height * .9); await p.mouse.down(); await p.mouse.move(a.x + a.width * .35, a.y + a.height * .4, { steps: 3 }); await p.mouse.up();
      A.equal((await state()).shots, 1, 'a drag shoots');
      const clear = async () => { await p.evaluate(async () => { const s = BBUI.state(), wait = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 900 && s.phase !== 'pick' && !s.over; i++) { if (s.phase === 'aim') { let best = 90, top = -1; for (let k = 10; k < 175; k += 12) { const t = BB.clone(s); BB.shoot(t, k); if (t.kills - t.heartsLost * 99 > top) { top = t.kills - t.heartsLost * 99; best = k; } } BBUI.aim(best); } await wait(20); } }); await p.locator('#pick.on').waitFor(); };
      await clear(); A.equal(await p.locator('#pickCards .pcard').count(), 3); for (let i = 0; i < 3; i++) await inView('#pickCards .pcard:nth-child(' + (i + 1) + ')');
      await p.locator('[data-pick="0"]').click(); await p.waitForFunction(() => BBUI.state().stageNo === 2, null, { polling: 25 }); A.ok(!await p.locator('#result.on').count(), 'no result screen between stages');
      await clear(); A.ok(await p.locator('.pcard.fuses').count() >= 1, 'a partner is offered'); await p.locator('.pcard.fuses').first().click();
      await p.locator('#melt.on').waitFor(); await inView('#btnMelt'); await inView('#meltArt'); if (lang === 'en') A.doesNotMatch(await p.locator('#melt').innerText(), /[가-힣]/);
      await p.waitForTimeout(500); await p.locator('#btnMelt').click(); await p.waitForFunction(() => BBUI.state().stageNo === 3, null, { polling: 25 });
      A.ok(Object.keys((await state()).bl).some(k => B.FUSED[k]), 'the new ball comes along');
      const key = (await state()).key; await p.reload(); await p.locator('#btnPlay').click(); A.equal((await state()).key, key, 'resumes after a reload');
      await p.locator('#btnPause').click(); await p.locator('#btnHome').click(); await p.locator('#btnCodex').click(); A.match(await p.locator('#codexFusedN').innerText(), /^1\/15$/); if (lang === 'en') A.doesNotMatch(await p.locator('#codex').innerText(), /[가-힣]/);
      A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); A.deepEqual(errors, []); await c.close(); console.log('PASS', w + 'x' + h, lang);
    }
    // a half-played stage on an older wall goes on exactly as it was (only a fresh expedition moves to the new rules)
    const d = S.defaults(); d.tut = true; d.candy = 321; d.stageTop = 11; d.jshop = { power: 2, balls: 1 };
    const old = B.extendedJourneyKey(12, B.BASE_POOL, S.journeyLv(d), { hearts: 2, balls: 12, counts: { fire: 2, ice: 1, power: 1 }, br: {}, rel: { might: 1 } }), g = B.newGame(old); B.shoot(g, 70); d.run = { key: old, log: g.log.join(''), journey: true }; d.journey = { key: old, n: 12 };
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.addInitScript(raw => { if (!localStorage.getItem('bounce-brigade:v1')) localStorage.setItem('bounce-brigade:v1', raw); }, JSON.stringify(d)); await p.goto(url); await p.locator('#btnPlay').click();
    const n = await p.evaluate(() => { const s = BBUI.state(), q = BBUI.data(); return { n: s.stageNo, party: s.party, hearts: s.hearts, bl: s.bl, rel: s.rel, power: s.power, candy: q.candy, top: q.stageTop, shop: q.jshop.power }; });
    A.deepEqual(n, { n: 12, party: undefined, hearts: 2, bl: { fire: 2, ice: 1 }, rel: { might: 1 }, power: 2, candy: 321, top: 11, shop: 2 }); console.log('PASS older journey resumes as it was, candy and shop kept');
  } finally { await b.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
