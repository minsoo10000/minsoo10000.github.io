'use strict';
// Fewer taps: merge every twin at once, all upgrade kinds in view, hold to keep buying, the speed is remembered,
// and a button is never redrawn between press and release while gold comes in.
const assert = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../../..');
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const SAVE = { schema: 4, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: true, shards: 5000, meta: {}, run: null, bestStage: 12, recipes: {}, runs: 3, autoWave: false, foes: {}, legends: {}, sea: {}, shiny: {}, seen13: 1 };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  for (const engine of ['chromium', 'webkit']) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const [viewport, lang] of [[{ width: 390, height: 780 }, 'ko'], [{ width: 320, height: 568 }, 'en'], [{ width: 1280, height: 900 }, 'ko']]) {
        const c = await b.newContext({ viewport }), p = await c.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.addInitScript(([s, l]) => { localStorage.setItem('gamebox:lang', l); if (!localStorage.getItem('lantern-garden:v1')) localStorage.setItem('lantern-garden:v1', s); }, [JSON.stringify(SAVE), lang]);
        await p.goto('http://127.0.0.1:' + srv.address().port + '/games/tower-defense/?flat');
        await p.waitForFunction(() => window.LGUI);
        const begin = bag => p.evaluate(bag => {
          LGUI.startStage('s2-7', { n: 17, gold: 60000, lives: 20, bag }, 13);
          const o = document.querySelector('#pageOv'); if (o.classList.contains('on')) document.querySelector('#pageList button').click();
        }, bag);
        // two of every star of every kind, plus a wonder that can still eat a ★2 part
        await begin(['spark', 'frost', 'mortar'].flatMap(t => [1, 1, 1, 1, 2, 2, 3].map(g => ({ t, g, s: 10 }))));
        const all = p.locator('#ready .mergeall'); await all.waitFor();
        const promised = +(await all.locator('.rg').textContent()).replace(/\D/g, '');
        const before = await p.evaluate(() => LGUI.G.st.towers.length + LGUI.G.st.hand.length);
        await all.click();
        await p.waitForFunction(() => !LGUI.G.merging && !document.querySelector('#ready .mergeall'), null, { timeout: 15000 });
        const after = await p.evaluate(() => { const st = LGUI.G.st, seen = {}; let twins = 0; st.towers.map(t => t.type + t.g).concat(st.hand.map(h => h.t + h.g)).forEach(k => { if (seen[k]) twins++; seen[k] = 1; }); return { n: st.towers.length + st.hand.length, twins, special: st.towers.some(t => LG.TOWERS[t.type].special) }; });
        assert.equal(before - after.n, promised, 'the button says how many merges it makes');
        assert.equal(after.twins, 0, 'no pair of twins is left'); assert.equal(after.special, false, 'recipes stay the player\'s choice');
        // all kinds on one screen on phones; details open without buying
        await p.locator('#bKup').click();
        if (viewport.width < 840) {
          const cut = await p.evaluate(() => { const box = document.querySelector('#kupList').getBoundingClientRect(); return [...document.querySelectorAll('.kind-planning')].filter(r => { const q = r.getBoundingClientRect(), k = r.querySelector('.kc').getBoundingClientRect(); return q.left < box.left - 1 || q.right > box.right + 1 || k.right > q.right + 1 || k.height < 44 || k.width < 44; }).length; });
          assert.equal(cut, 0, 'tiles stay inside the panel with full-size prices');
          if (viewport.height > 700) assert.ok(await p.evaluate(() => { const box = document.querySelector('#kupList').getBoundingClientRect(); return [...document.querySelectorAll('.kind-planning')].filter(r => r.getBoundingClientRect().bottom <= box.bottom + 1).length; }) >= 4, 'at least four kinds are in view at once');
          const gold = await p.evaluate(() => LGUI.G.st.gold);
          await p.locator('.kind-planning .kt>b').first().click();
          assert.equal(await p.locator('.kind-planning.open .kup-preview').count(), 1); assert.ok(await p.locator('.kind-planning.open .kup-preview').isVisible());
          assert.equal(await p.evaluate(() => LGUI.G.st.gold), gold, 'opening details does not buy');
        }
        // one click is one purchase, even when gold comes in while the button is down
        const kind = await p.locator('.kind-planning').first().getAttribute('data-k'), lv = () => p.evaluate(k => LGUI.G.st.kup[k] || 0, kind);
        const kc = p.locator('.kind-planning .kc').first(); let q = await kc.boundingBox();
        // (a slow machine can keep the button down longer than the game's hold time, so timers set during this press wait: it stays a click)
        await p.evaluate(() => {
          const real = window.setTimeout, opt = { capture: true, once: true }; let down = false; window.pressTimers = [];
          window.setTimeout = (f, ms, ...a) => { if (down) window.pressTimers.push(ms); return real(f, ms + 60000, ...a); };
          document.addEventListener('pointerdown', () => { down = true; }, opt); window.addEventListener('pointerdown', () => { down = false; }, { once: true });
          document.addEventListener('pointerup', () => { window.setTimeout = real; }, opt);
        });
        await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await p.mouse.down();
        assert.ok(await p.evaluate(() => window.pressTimers.length && Math.min(...window.pressTimers)) >= 300, 'a press becomes a hold only after a clear wait');
        await p.evaluate(() => new Promise(r => { let n = 0; (function f() { LGUI.G.st.gold += 5; if (++n < 6) requestAnimationFrame(f); else r(); })(); }));
        await p.mouse.up(); await p.waitForFunction(k => (LGUI.G.st.kup[k] || 0) > 0, kind);
        const one = await lv(); assert.ok(one <= 2, 'one click buys once (a great success gives two levels)');
        // holding goes on until the choice at level 10
        // (with the garden focused, as after a click on it: the press that takes that focus away is no release)
        await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('#board').focus()); q = await p.locator('.kind-planning .kc').first().boundingBox();
        await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await p.mouse.down();
        await p.locator('#pickOv.on').waitFor({ timeout: 8000 }); await p.mouse.up();
        const held = await lv(); assert.ok(held >= 10 && held <= 11, 'the hold stops at the level 10 choice, got ' + held);
        await p.locator('#pickList button').first().click(); await p.waitForFunction(() => !LGUI.G.paused);
        await p.waitForTimeout(150); assert.equal(await lv(), held, 'the release does not buy one more');
        await p.locator('#kupClose').click();
        // the chosen speed comes back after leaving and reloading
        await p.locator('#bSpeed').click(); await p.locator('#bSpeed').click(); assert.equal((await p.locator('#bSpeed').textContent()).trim(), '3×');
        await p.reload(); await p.waitForFunction(() => window.LGUI); await begin([{ t: 'spark', g: 1, s: 10 }]);
        assert.equal((await p.locator('#bSpeed').textContent()).trim(), '3×');
        assert.deepEqual(errors, []); await c.close(); console.log('PASS comfort', engine, viewport.width, lang);
      }
    } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
