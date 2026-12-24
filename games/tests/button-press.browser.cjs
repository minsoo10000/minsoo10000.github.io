// While a game runs, no button may have its text or pictures replaced again and again.
// Safari drops a click when what was pressed is replaced before the release, so such a button never works with a mouse there.
'use strict';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), A = require('node:assert/strict'), PW = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = path.resolve(process.env.SITE_ROOT || path.resolve(__dirname, '../..'));
const TYPES = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html;charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { try { let f = path.resolve(root, '.' + new URL(q.url, 'http://localhost').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const GAMES = {
  'auto-battle': { play: p => p.click('#btnPlay'), on: () => !!EKUI.state() && !document.getElementById('title').classList.contains('on') },
  'bounce-brigade': { play: p => p.click('#btnPlay'), on: () => !!BBUI.state() && document.getElementById('play').classList.contains('on') },
  'idle-adventure': { play: async p => { await p.waitForFunction(() => window.IAUI); if (await p.locator('#titleGo').isVisible()) await p.click('#titleGo'); }, on: () => IAUI.d().started && IAUI.open() !== 'ovTitle' },
  'night-stall': { play: p => p.click('#main'), on: () => !!NightStall._run() },
  'skiffstamp': { play: async p => { await p.click('#play'); await p.click('#launch'); }, on: () => document.body.dataset.mode === 'fly' },
  'tower-defense': { play: p => p.click('#btnPlay'), on: () => !!LGUI.G.st },
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const bad = [];
  const b = await PW.chromium.launch();
  try {
    for (const [game, { play, on }] of Object.entries(GAMES)) {
      const c = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR', serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(20000);
      await p.goto('http://127.0.0.1:' + server.address().port + '/games/' + game + '/'); await play(p); await p.waitForFunction(on); await p.waitForTimeout(1500);
      const { frames, hits } = await p.evaluate(() => new Promise(done => {
        const hits = {}; let frames = 0;
        const o = new MutationObserver(list => { for (const m of list) { const el = m.target.closest?.('button,a,[role=button]'); if (el) { const k = el.id || el.className || el.textContent.trim().slice(0, 20); hits[k] = (hits[k] || 0) + 1; } } });
        o.observe(document.body, { childList: true, subtree: true });
        const from = performance.now(), step = () => { frames++; if (frames >= 90 && performance.now() - from > 3000) { o.disconnect(); done({ frames, hits }); } else requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }));
      console.log(game, 'frames', frames, 'button changes', JSON.stringify(hits));
      for (const [k, n] of Object.entries(hits)) if (n > frames / 6) bad.push(game + ' ' + k + ' changed ' + n + ' times in ' + frames + ' frames');
      await c.close();
    }
    A.deepEqual(bad, [], 'no button is rewritten while it could be pressed');
  } finally { await b.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
