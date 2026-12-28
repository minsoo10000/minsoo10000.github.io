'use strict';
// Real scoped worker, fixture documents: HTTP outages must reuse only the exact healthy navigation.
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../../..'), statuses = new Map();
const pagePath = '/games/skiffstamp/index.html';
const server = http.createServer((q, r) => {
  const url = new URL(q.url, 'http://local'), status = statuses.get(url.pathname + url.search) || 200;
  if (status !== 200) { r.writeHead(status, { 'Content-Type': 'text/html' }); r.end('server-' + status); return; }
  if (url.pathname === pagePath || url.pathname === '/games/skiffstamp/') {
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    r.end('<!doctype html><title>worker fixture</title><p id="marker">healthy-' + url.search + '</p><script>navigator.serviceWorker.register("./sw.js")</script>'); return;
  }
  const file = path.join(root, url.pathname);
  fs.readFile(file, (err, content) => { r.writeHead(err ? 404 : 200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/css' }); r.end(err ? 'missing' : content); });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const engine of ['chromium', 'webkit']) {
    statuses.clear(); const browser = await pw[engine].launch({ headless: true });
    try {
      const context = await browser.newContext(), page = await context.newPage();
      const known = pagePath + '?worker-qa=A';
      await page.goto(base + known);
      await page.waitForFunction(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.endsWith('/games/skiffstamp/sw.js'));
      await page.reload(); // Wait for the worker's asynchronous cache.put to finish before simulating an outage.
      await page.waitForFunction(async () => { const key = (await caches.keys()).find(k => k.startsWith('skiffstamp-courier-')); return !!key && !!(await (await caches.open(key)).match(location.href)); });
      for (const status of [500, 502, 503, 504]) {
        statuses.set(known, status); const response = await page.reload(); A.equal(response.status(), 200);
        A.equal(await page.locator('#marker').textContent(), 'healthy-?worker-qa=A');
      }
      statuses.set(known, 404); A.equal((await page.reload()).status(), 404); A.equal(await page.locator('body').innerText(), 'server-404');
      const unknown = pagePath + '?worker-qa=B'; statuses.set(unknown, 503);
      A.equal((await page.goto(base + unknown)).status(), 503, 'an unknown query cannot use A or query-free installation cache');
      statuses.delete(unknown); await page.goto(base + unknown);
      await page.waitForFunction(async () => { const key = (await caches.keys()).find(k => k.startsWith('skiffstamp-courier-')); return !!key && !!(await (await caches.open(key)).match(location.href)); });
      statuses.set(unknown, 503);
      A.equal((await page.reload()).status(), 200); A.equal(await page.locator('#marker').textContent(), 'healthy-?worker-qa=B');
      statuses.set('/games/skiffstamp/home.js?worker-qa=asset', 503);
      A.equal(await page.evaluate(async () => (await fetch('./home.js?worker-qa=asset')).status), 503, 'asset HTTP503 remains a server error');
      await context.close(); console.log('PASS skiffstamp scoped navigation 5xx', engine);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
