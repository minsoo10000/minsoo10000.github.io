'use strict';
// Holding a buy button in the camp (내가 모닥불) and the shop (통통 원정대) keeps buying, and stops with the finger.
const A = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../..');
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const GAMES = [
  { dir: 'auto-battle', seed: () => { const d = EKS.migrate(localStorage.getItem(EKS.KEY)); d.gold = 9000000000; d.runs = 3; localStorage.setItem(EKS.KEY, JSON.stringify(d)); }, open: '#btnCamp', sel: '#campList [data-buy]', total: () => { const c = EKS.migrate(localStorage.getItem(EKS.KEY)).camp; return Object.keys(c).reduce((n, k) => n + c[k], 0); } },
  { dir: 'bounce-brigade', seed: () => { const d = BBS.migrate(localStorage.getItem(BBS.KEY)); d.candy = 9000000000; localStorage.setItem(BBS.KEY, JSON.stringify(d)); }, open: '#btnShop', sel: '#jshopList [data-jbuy]', total: () => { const c = BBS.migrate(localStorage.getItem(BBS.KEY)).jshop; return Object.keys(c).reduce((n, k) => n + c[k], 0); } }
];
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  for (const engine of ['chromium', 'webkit']) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const g of GAMES) {
        const c = await b.newContext({ viewport: { width: 390, height: 780 } }), p = await c.newPage(), errors = [], url = 'http://127.0.0.1:' + srv.address().port + '/games/' + g.dir + '/?flat';
        p.on('pageerror', e => errors.push(e.message));
        await p.goto(url); await p.evaluate(g.seed); await p.goto(url);
        await p.click(g.open); const buy = p.locator(g.sel).first(); await buy.waitFor(); await buy.scrollIntoViewIfNeeded();
        const start = await p.evaluate(g.total);
        await buy.click(); A.equal(await p.evaluate(g.total), start + 1, g.dir + ': one click buys one');
        // (another button has focus, as when the shop was just opened with it: the press that takes that focus away is no release)
        await p.waitForTimeout(150); await p.evaluate(sel => { const at = document.querySelector(sel).closest('.overlay, .screen, .modal, body').querySelectorAll('button:not([data-buy]):not([data-jbuy])'); [...at].find(b => b.getClientRects().length).focus(); }, g.sel); const q = await p.locator(g.sel).first().boundingBox();
        await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up();
        const held = await p.evaluate(g.total); A.ok(held >= start + 4, g.dir + ': a hold buys several, got ' + (held - start));
        await p.waitForTimeout(500); A.equal(await p.evaluate(g.total), held, g.dir + ': nothing more after the release');
        await p.locator(g.sel).first().click(); A.equal(await p.evaluate(g.total), held + 1, g.dir + ': the next click works as usual');
        // A second finger cannot cancel the first, even after the list's buttons have been replaced.
        for (const ending of ['pointerup', 'pointercancel']) {
          await p.evaluate(sel => document.querySelector(sel).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 101, pointerType: 'touch', isPrimary: true, button: 0 })), g.sel);
          await p.waitForTimeout(600); const beforeAux = await p.evaluate(g.total);
          await p.evaluate(({ sel, ending }) => {
            const button = document.querySelector(sel);
            button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 102, pointerType: 'touch', isPrimary: false, button: 0 }));
            button.dispatchEvent(new PointerEvent(ending, { bubbles: true, pointerId: 102, pointerType: 'touch', isPrimary: false }));
            button.dispatchEvent(new Event('touchend', { bubbles: true }));
          }, { sel: g.sel, ending });
          await p.waitForTimeout(1000); const afterAux = await p.evaluate(g.total);
          A.ok(afterAux > beforeAux + 3, g.dir + ': ' + ending + ' from another finger must not stop buying');
          // Read the purchase total and release the owner in the same browser task.
          // A legitimate hold tick before the event is not a purchase after release.
          const beforeEnding = await p.evaluate(({ending,dir}) => {
            const c=dir==='auto-battle'?EKS.migrate(localStorage.getItem(EKS.KEY)).camp:BBS.migrate(localStorage.getItem(BBS.KEY)).jshop;
            const total=Object.values(c).reduce((a,b)=>a+b,0);
            window.dispatchEvent(new PointerEvent(ending, { pointerId: 101, pointerType: 'touch', isPrimary: true }));
            return total;
          }, {ending,dir:g.dir});
          A.ok(beforeEnding>=afterAux, g.dir+': buying before owner release is monotonic');
          await p.waitForTimeout(500); A.equal(await p.evaluate(g.total), beforeEnding, g.dir + ': owner ' + ending + ' stops buying');
        }
        A.deepEqual(errors, []); await c.close(); console.log('PASS hold', engine, g.dir);
      }
    } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
