/* Real browsers: a new player on a phone, a phone held sideways, a small phone and a computer, by touch or mouse. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pw = require(process.env.PLAYWRIGHT_ROOT || process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const GAMES = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => {
  let f = path.join(GAMES, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); });
});
const SIZES = [
  { width: 390, height: 844, touch: true, cell: 33 }, { width: 320, height: 568, touch: true, cell: 22 },
  { width: 844, height: 390, touch: true, cell: 30 }, { width: 1280, height: 800, touch: false, cell: 48 }
];
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/wall-dawn/index.html`;
  let checks = 0;
  try {
    for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
      const browser = await pw[engine].launch();
      try {
        for (const size of SIZES) {
          const where = `${engine} ${size.width}x${size.height}`;
          const context = await browser.newContext({ viewport: size, hasTouch: size.touch, isMobile: size.touch, locale: 'ko-KR', serviceWorkers: 'block' });
          const page = await context.newPage(), errors = [];
          page.on('pageerror', e => errors.push(e.message));
          await page.goto(url);
          const narrow = () => page.evaluate(() => document.documentElement.scrollWidth);
          assert.ok(await narrow() <= size.width, `${where}: nothing spills sideways on the front`);
          await page.locator('#startSolo').click();
          await page.locator('#board').waitFor({ state: 'visible' });
          const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('walls-at-dawn.run.v2')));
          const press = async (x, y) => {
            const b = await page.locator('#board').boundingBox(), turned = b.width > b.height, cell = b.width / (turned ? 15 : 11);
            const px = b.x + ((turned ? y : x) + 0.5) * cell, py = b.y + ((turned ? x : y) + 0.5) * cell;
            if (size.touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py);
            return cell;
          };
          for (const id of ['#nightButton', '#wallsButton', '#pauseButton', '#board']) { // the tower button shows once a tower stands
            const b = await page.locator(id).boundingBox();
            assert.ok(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width + 1 && b.y + b.height <= size.height + 1, `${where}: ${id} is on screen ${JSON.stringify(b)}`);
          }
          for (const b of await page.locator('#palette button, .quick button:visible').all())
            assert.ok(await b.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1), `${where}: button text fits: ${await b.textContent()}`);
          const cell = await press(5, 5); await press(3, 7); await press(6, 9);
          assert.ok(cell >= size.cell, `${where}: cells are ${cell}px`);
          assert.equal((await saved()).cells.filter(c => c && c.k === 'wall').length, 16, `${where}: three presses close the fence`);
          await page.locator('[data-tool=arrow]').click(); await press(4, 6);
          assert.equal((await saved()).cells[6 * 11 + 4].k, 'arrow');
          await press(4, 6);
          await page.locator('#picked').waitFor({ state: 'visible' });
          await page.locator('[data-action=raise]').click();
          assert.equal((await saved()).cells[6 * 11 + 4].lv, 2);
          assert.equal(await page.locator('[data-action^=raise-]').count(), 2, `${where}: the third level offers two shapes`);
          await page.locator('#closePicked').click();
          await page.locator('#nightButton').click();
          await page.waitForTimeout(700);
          await page.locator('#bellButton').waitFor({ state: 'visible' });
          for (const b of await page.locator('.quick button:visible').all())
            assert.ok(await b.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1), `${where}: night button text fits: ${await b.textContent()}`);
          await page.locator('#pauseButton').click();
          await page.locator('#menu').waitFor({ state: 'visible' });
          const clock = await page.locator('#clockText').textContent();
          await page.waitForTimeout(1300);
          assert.equal(await page.locator('#clockText').textContent(), clock, `${where}: paused means paused`);
          await page.locator('#goOn').click();
          await page.waitForFunction(was => document.querySelector('#clockText').textContent !== was, clock);
          await page.locator('#menuButton').click(); await page.locator('#saveOut').click();
          await page.locator('#resumeSolo').click();
          await page.locator('#menu').waitFor({ state: 'visible' });
          assert.equal((await saved()).night, 1);
          await page.locator('#saveOut').click();
          await page.locator('#langButton').click();
          assert.match(await page.locator('#resumeSolo').textContent(), /Continue/);
          assert.ok(await narrow() <= size.width, `${where}: nothing spills sideways in English`);
          await page.locator('#resumeSolo').click(); await page.locator('#goOn').click();
          for (const id of ['#pauseButton', '#speedButton', '#gold', '#wallsButton', '#bellButton']) {
            const b = await page.locator(id).boundingBox();
            assert.ok(b && b.x >= 0 && b.x + b.width <= size.width + 1 && b.y + b.height <= size.height + 1, `${where}: ${id} is on screen in English ${JSON.stringify(b)}`);
          }
          assert.deepEqual(errors, [], where);
          await context.close(); checks++;
        }
        // a won run: the result, going on past the fiftieth night, the relic and the choice at dawn
        const C = await import('../core.mjs'), { play } = await import('./bot.mjs');
        const won = play(C.createRun(0, { gold: 14, wall: 14, tower: 14, mine: 14, repair: 14 }, 'bot1'));
        assert.equal(won.phase, 'won');
        const context = await browser.newContext({ viewport: SIZES[0], hasTouch: true, isMobile: true, locale: 'ko-KR', serviceWorkers: 'block' });
        const page = await context.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(url);
        await page.evaluate(run => localStorage.setItem('walls-at-dawn.run.v2', run), JSON.stringify(C.snapshot(won)));
        await page.reload();
        await page.locator('#resumeSolo').click();
        await page.locator('#end').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
        await page.locator('#end').waitFor({ state: 'visible' });
        await page.locator('#endGoOn').click();
        await page.locator('#perk [data-relic]').first().click();
        await page.locator('#perk [data-perk]').first().click();
        await page.locator('#nightButton').click();
        assert.match(await page.locator('#nightText').textContent(), /51/, `${engine}: the nights go on`);
        assert.deepEqual(errors, [], engine);
        await context.close(); checks++;
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
  console.log('PASS Walls at Dawn in', checks, 'browser and size pairs');
})().catch(e => { console.error(e); process.exitCode = 1; server.close(); });
