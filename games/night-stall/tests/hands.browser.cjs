// The managed night with real taps: serve a guest, help a side, buy without stopping, close the card, come back to a save.
'use strict';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), A = require('node:assert/strict');
const PW = require(process.env.PLAYWRIGHT_MODULE || process.env.NIGHT_PW || 'playwright-core'), root = path.resolve(__dirname, '../../..');
const server = http.createServer((req, res) => { let n = new URL(req.url, 'http://x').pathname; if (n.endsWith('/')) n += 'index.html'; const f = path.resolve(root, '.' + n); try { res.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); res.end(fs.readFileSync(f)); } catch { res.writeHead(404).end(); } });
const SIZES = [[390, 844, true], [360, 640, true], [821, 462, false], [1280, 720, false], [1920, 1080, false]];
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + server.address().port + '/games/night-stall/';
  const browser = await PW.chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {}); let fail = 0;
  await Promise.all(SIZES.map(async ([width, height, touch]) => {
    const ctx = await browser.newContext({ viewport: { width, height }, locale: width === 821 ? 'en-US' : 'ko-KR', hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
    const at = fn => page.evaluate(fn), S = () => at(() => { const s = NightStall._run(); return { coins: s.coins, lv: s.lv, cared: s.ops.cared || 0, focus: s.ops.focus, crew: s.ops.crew, phase: s.phase, night: s.night, stars: s.stars, time: s.time, speed: s.ops.speed }; });
    const spot = kind => page.evaluate(k => { const b = document.getElementById('scene').getBoundingClientRect(), q = NSTStage.hits(NightStall._run(), b.width, b.height).filter(q => q.kind === k && q.x > 30 && q.x < b.width - 30)[0]; return q && { x: q.x + b.x, y: q.y + b.y }; }, kind);
    const tap = async kind => { for (let i = 0; i < 60; i++) { const q = await spot(kind); if (q) { touch ? await page.touchscreen.tap(q.x, q.y) : await page.mouse.click(q.x, q.y); return true; } await page.waitForTimeout(80); } return false; };
    try {
      await page.goto(url); await page.click('#main');
      A.deepEqual(await at(() => [...document.querySelectorAll('#app button')].filter(b => b.offsetParent && b.getBoundingClientRect().width).flatMap(b => { const r = b.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || (r.height < 38) ? [b.id || b.dataset.tile || b.textContent] : []; })), [], 'every control is on screen and big enough');
      A.equal(await at(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('scene').getBoundingClientRect().height > innerHeight * .4), true, 'the scene keeps the room');
      for (let i = 0; i < 14 && !(await S()).cared; i++) { A.ok(await tap('guest')); await page.waitForTimeout(1700); }
      A.ok((await S()).cared >= 1, 'a tapped guest is served by the owner');
      A.ok(await tap('station')); A.equal((await S()).focus, 'cook'); A.ok(await tap('counter')); A.equal((await S()).focus, 'service'); await page.click('[data-focus=balanced]'); A.equal((await S()).focus, 'balanced');
      await at(() => { NightStall._run().coins = 200; }); await page.waitForTimeout(120); await page.click('[data-tile=hire-service]'); await page.click('[data-tile=hire-cook]'); await page.click('[data-tile=fire]'); let s = await S(); A.equal(s.crew.service, 1); A.equal(s.lv.fire, 1); A.equal(s.phase, 'playing'); A.equal(await page.locator('#panel').evaluate(p => p.open), false, 'buying never stops the shift');
      await page.click('#investAll'); A.ok(Object.values((await S()).lv).reduce((a, b) => a + b, 0) >= 3); await page.click('#interact'); A.equal((await S()).speed, 2);
      await at(() => { const r = NightStall._run(); while (r.duration - r.time > .2) NSTEngine.step(r); }); await page.waitForSelector('#panel[data-kind=result]'); s = await S(); A.ok(s.stars >= 1);
      A.equal(await page.locator('#main').isDisabled(), true); await page.click('[data-plan=compact]'); await page.click('#main'); await page.waitForTimeout(150); s = await S(); A.equal(s.night, 2); A.equal(s.phase, 'playing'); A.equal(s.speed, 2, 'the chosen pace carries over'); A.ok(s.crew.service >= 1, 'last night’s crew comes back');
      await at(() => { const r = NightStall._run(); while (r.duration - r.time > .2) NSTEngine.step(r); }); await page.waitForSelector('#panel[data-kind=result]');
      A.deepEqual(await at(() => { const p = document.getElementById('panel').getBoundingClientRect(), m = document.getElementById('main').getBoundingClientRect(); return [p.top >= 0, p.bottom <= innerHeight + 1, m.bottom <= innerHeight, document.getElementById('panel').scrollWidth <= document.getElementById('panel').clientWidth + 1]; }), [true, true, true, true], 'the closing card fits');
      await page.locator('[data-card]').first().click(); const coins = (await S()).coins; await page.reload(); await page.click('#main'); A.equal(await page.locator('#panel').getAttribute('data-kind'), 'result'); A.equal((await S()).coins, coins); await page.click('#main'); await page.waitForTimeout(150); A.equal((await S()).night, 3);
      A.deepEqual(errors, []); console.log('ok', width, height);
    } catch (e) { fail++; console.log('FAIL', width, height, String(e.message).slice(0, 700), errors); await page.screenshot({ path: require('node:path').join(require('node:os').tmpdir(),'hands-' + width + '.png') }).catch(() => {}); }
    await ctx.close();
  }));
  await browser.close(); server.close(); process.exitCode = fail ? 1 : 0;
})();
