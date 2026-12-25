'use strict';
// An isolated browser renders the generated files. No requests reach production.
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const { at, cases } = require('./long-fights');
const S = require('../src/save');
const root = path.resolve(__dirname, '../..'), origin = 'https://minsoo10000.github.io';

async function check(browser, fixture, offline, width, height) {
  const { d, seconds, winTick, reward, next } = fixture;
  const c = await browser.newContext({ viewport: { width, height }, locale: width === 390 ? 'en' : 'ko',
    reducedMotion: 'reduce', hasTouch: width === 390, serviceWorkers: 'block' });
  try {
    await c.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.origin !== origin || !u.pathname.startsWith('/games/')) return route.abort();
      const file = path.resolve(root, u.pathname.slice(7) || 'index.html');
      return file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
        ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: '' });
    });
    // Drive the live simulation in exact ticks, independently of rendering speed.
    await c.addInitScript(() => {
      if (location.pathname.includes('idle-adventure')) {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
      }
    });
    const errors = [];
    async function enter(first) {
      const p = await c.newPage();
      p.setDefaultTimeout(6500);
      p.on('pageerror', e => errors.push(String(e)));
      await p.clock.setFixedTime(new Date(at));
      await p.goto(origin + '/games/');
      // Boot creates a display session before starting the actual live/away fight.
      if (first) await p.evaluate(([k, save]) => localStorage.setItem(k, JSON.stringify(save)),
        [S.KEY, { ...d, att: d.att - 1, lastSeen: at - (offline ? seconds * 1000 : 0) }]);
      await p.click('a.g[data-id=company]');
      await p.waitForFunction(() => window.IAUI && IAUI.d().lastSeen === Date.now()
        && JSON.parse(localStorage.getItem(IAS.KEY)).att === IAUI.d().att);
      // A stray frame would add ticks of its own: a hidden page never steps the fight.
      await p.evaluate(() => Object.defineProperty(document, 'hidden', { value: true, configurable: true }));
      return p;
    }
    const p = await enter(true);
    const choice = '[data-act=regroup]';
    const wallet = () => p.evaluate(() => {
      const d = IAUI.d();
      return [d.gold, d.wipes, d.clears, d.bosses, d.star, d.kills, d.embers];
    });
    if (offline) {
      await p.click('button[data-act=openChest]');
      await p.waitForSelector('[data-act=awayOk]');
      A.equal(await p.isVisible(choice), !winTick);
    } else {
      A.equal(await p.evaluate(() => IAUI.d().att), d.att + 1);
      // The map can stay open during a long healing gap. The choice
      // stays usable for as long as the same fight goes on.
      if (d.cur === 19 && width === 1920) {
        // to second 212.3 of this fight, also when a frame of the page has already moved it on
        await p.evaluate(() => { const g = IAUI.G(); IA.step(g, 212.3 - g.b.time); IAUI._hud(); });
        await p.click('#regroupMap');
        await p.waitForSelector(choice);
        await p.evaluate(() => { IA.step(IAUI.G(), 1); IAUI._hud(); });
        A.ok(await p.isEnabled(choice));
        A.equal(await p.evaluate(() => IAUI.d().cur), 19);
        await p.keyboard.press('Escape');
      }
      const outcome = await p.evaluate(limit => {
        const g = IAUI.G(), b = g.b;
        while (Math.round(b.time * 10) < limit && !b.done) {
          IA.step(g, 0.1); g.ev = [];
        }
        IAUI._hud();
        return [b.done, Math.round(b.time * 10)];
      }, seconds * 10);
      A.deepEqual(outcome, [winTick ? 'clear' : null, winTick || seconds * 10]);
      A.equal(await p.isVisible('#regroupMap'), !winTick);
    }
    const before = await wallet();
    A.deepEqual(before.slice(0, 5), [d.gold + reward, d.wipes, d.clears + Number(!!winTick), d.bosses, d.star]);
    A.equal(await p.evaluate(() => IAUI.d().cur), next);
    if (!winTick) {
      if (!offline) {
        await p.click('#regroupMap');
        await p.waitForSelector(choice);
        await p.keyboard.press('Escape');
        A.equal(await p.evaluate(() => IAUI.d().cur), 20);
        await p.click('#regroupMap');
      }
      await p.click(choice);
      A.deepEqual(await p.evaluate(() => [IAUI.d().cur, IAUI.d().auto]), [19, false]);
      A.deepEqual(await wallet(), before);
    } else if (offline) await p.click('[data-act=awayOk]');
    await p.close();
    if (offline || !winTick) {
      const again = await enter(false);
      A.equal(await again.isVisible('button[data-act=openChest]'), false);
      A.deepEqual(await again.evaluate(() => {
        const d = IAUI.d();
        return [d.gold, d.wipes, d.clears, d.bosses, d.star, d.kills, d.embers];
      }), before);
      if (!winTick) A.deepEqual(await again.evaluate(() => [IAUI.d().cur, IAUI.d().auto]), [19, false]);
    }
    A.deepEqual(errors, []);
    console.log('PASS', browser.browserType().name(), width, offline ? 'away' : 'live', d.cur, winTick || 'manual');
  } finally { await c.close(); }
}
(async () => {
  const samples = cases();
  for (const name of ['chromium', 'webkit']) {
    const browser = await pw[name].launch();
    try {
      await check(browser, samples[1], false, 1920, 1080);
      for (const offline of [false, true]) {
        for (const sample of samples) await check(browser, sample, offline, 1280, 720);
        await check(browser, samples[0], offline, 390, 844);
      }
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
