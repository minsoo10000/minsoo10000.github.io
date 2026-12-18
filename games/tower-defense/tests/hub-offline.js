// Hub + offline test: serves the games folder over http, then reloads with the network cut.
// Needs puppeteer-core plus either CHROME_PATH or @sparticuz/chromium.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const pp = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..', '..');           // .../games
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let pass = 0, fail = 0;
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith('/games/')) { res.writeHead(404); return res.end('nope'); }
  let f = path.join(ROOT, p.slice('/games/'.length));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('missing'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/games/';
  let exe = process.env.CHROME_PATH, args = process.env.CI ? ['--no-sandbox'] : [];
  if (!exe) { const c = require('@sparticuz/chromium'); exe = await c.executablePath(); args = c.args; }
  const browser = await pp.launch({ executablePath: exe, args, headless: true, timeout: 120000 });
  const pg = await browser.newPage();
  const errors = [];
  pg.on('pageerror', e => errors.push(e.message));
  await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await pg.goto(base, { waitUntil: 'networkidle0' });
  ok(await pg.$$eval('a.g', l => l.length) === 2, 'hub lists two games');
  ok((await pg.$eval('#today', e => e.textContent)).includes('오늘의 도전'), "hub shows today's challenge");
  ok(await pg.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; }), 'service worker active');
  const man = await pg.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  ok(man.icons.length >= 2 && man.start_url === './', 'manifest has icons and a relative start');
  await pg.reload({ waitUntil: 'networkidle0' }); await wait(300);

  await pg.setOfflineMode(true);
  await pg.reload({ waitUntil: 'domcontentloaded' }); await wait(300);
  ok((await pg.title()).includes('게임 상자'), 'hub opens offline');
  await pg.goto(base + 'tower-defense/index.html', { waitUntil: 'domcontentloaded' }); await wait(500);
  ok(await pg.evaluate(() => typeof LGUI === 'object' && document.getElementById('title').classList.contains('on')), 'lantern garden opens offline');
  await pg.setOfflineMode(false);

  // backup from the hub covers every game key on this site
  await pg.goto(base, { waitUntil: 'domcontentloaded' });
  await pg.evaluate(() => { localStorage.setItem('diceDungeon.v1', '{"best":3}'); localStorage.setItem('lantern-garden:v1', '{"stars":{"0":2}}'); });
  const cdp = await pg.target().createCDPSession();
  const dl = fs.mkdtempSync('/tmp/hubdl-');
  await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await pg.click('#bk'); await wait(800);
  const files = fs.readdirSync(dl);
  const bk = files.length ? JSON.parse(fs.readFileSync(path.join(dl, files[0]), 'utf8')) : null;
  ok(bk && bk.app === 'games-box' && bk.data['diceDungeon.v1'] && bk.data['lantern-garden:v1'], 'hub backup file holds both games');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
