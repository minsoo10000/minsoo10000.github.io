'use strict';
// A phone on its side and a computer: the first screen of four games is one picture that fills the window. The picture is
// there once, behind the words, and never takes a press away from a button.
const A = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../..'), TYPE = { '.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } });
const GAMES = { 'tower-defense': ['#title .hero', '#btnPlay', '#title .logo'], 'idle-adventure': ['#titleScene', '#titleGo', '.titleWords h1'], 'auto-battle': ['#title .titleCover .art', '#btnPlay', '#title h1'], 'bounce-brigade': ['#titleArt', '#btnPlay', '#title .logo'] };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); let bad = 0;
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const [dir, [art, go, name]] of Object.entries(GAMES)) for (const [w, h] of [[844, 340], [907, 510], [1440, 800]]) {
        const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
        try {
          await p.goto('http://127.0.0.1:' + srv.address().port + '/games/' + dir + '/?flat'); await p.locator(go).waitFor(); await p.waitForTimeout(500);
          const box = s => p.locator(s).first().evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
          const pic = await box(art), btn = await box(go), logo = await box(name), said = ' ' + w + 'x' + h + ' ' + JSON.stringify({ pic, btn, logo });
          A.ok(Math.abs(pic.l) < 2 && Math.abs(pic.t) < 2 && Math.abs(pic.r - w) < 2 && Math.abs(pic.b - h) < 2, 'the picture fills the window' + said);
          for (const q of [btn, logo]) A.ok(q.l > w * .4 && q.r <= w && q.t >= 0 && q.b <= h, 'the words and the button stand on the right, whole' + said);
          A.ok(logo.b <= btn.t + 2, 'the name is above the button' + said);
          A.equal(await p.evaluate(([x, y, s]) => !!document.elementFromPoint(x, y)?.closest(s), [(btn.l + btn.r) / 2, (btn.t + btn.b) / 2, go]), true, 'nothing lies over the button');
          A.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'nothing slides sideways');
          // the daily present of a returning player stands with the words, not alone on the picture
          if (dir === 'tower-defense') { const x = await p.evaluate(() => { const e = document.createElement('div'); e.className = 'gbgift'; e.textContent = 'x'; document.getElementById('title').insertBefore(e, document.getElementById('runPreview')); const l = e.getBoundingClientRect().left; e.remove(); return l; }); A.ok(x > w * .4, 'the present stands on the right: ' + x); }
          await p.locator(go).click(); A.deepEqual(errors, []); console.log('PASS', engine, dir, w + 'x' + h);
        } catch (e) { bad++; console.error('FAIL', engine, dir, w + 'x' + h, e.message.slice(0, 700), errors); } finally { await c.close(); }
      }
    } finally { await b.close(); }
  }
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
