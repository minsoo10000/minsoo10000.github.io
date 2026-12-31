// Hub + offline test: serves the games folder over http, then reloads with the network cut.
// Needs puppeteer-core plus either CHROME_PATH or @sparticuz/chromium.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const pp = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..', '..');           // .../games
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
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
  // the hub picks Korean or English from the browser; this test reads the Korean words (hub/ui.test.js covers English)
  await pg.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ko-KR', 'ko'] }); Object.defineProperty(navigator, 'language', { get: () => 'ko-KR' }); });
  await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await pg.goto(base, { waitUntil: 'networkidle0' });
  ok(await pg.$$eval('a.g', l => l.map(a=>a.dataset.id).sort().join(',')) === 'bounce,company,dice,ember,lantern,nightstall,skiffstamp,walldawn', 'hub lists the eight released games');
  ok((await pg.$eval('#today', e => e.textContent)).includes('오늘의 도전'), "hub shows today's challenge");
  ok(await pg.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; }), 'service worker active');
  const man = await pg.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  ok(man.icons.length >= 2 && man.start_url === './', 'manifest has icons and a relative start');
  ok(await pg.$$eval('.g.soon', l => l.length) >= 1, 'a "coming soon" card is shown');
  ok(await pg.$eval('#recentBox', e => e.hidden) && !(await pg.$eval('#tools', e => e.hidden)) && !(await pg.$eval('#chips', e => e.hidden)) && await pg.$eval('#q', e => e.hidden), 'eight games: category filters appear, with no recent row or search');

  // recently played + personal best go on top
  await pg.evaluate(() => localStorage.setItem('diceDungeon.v1', '{"best":6}'));
  await pg.click('a.g[data-id="lantern"]'); await wait(600);
  ok(/tower-defense/.test(pg.url()), 'a card opens its game');
  await pg.goto(base, { waitUntil: 'networkidle0' });
  ok(await pg.$$eval('#recent .rc', l => l.map(a => a.dataset.id).join()) === 'lantern', 'recently played game shows on top');
  ok((await pg.$eval('a.g[data-id="dice"]', e => e.textContent)).includes('최고 6층'), 'personal best shows on the card');

  // a long list: 30 games get category chips, search and a 2-column grid on a phone
  const many = await pg.evaluate(() => {
    const cats = ['전략', '퍼즐', '아케이드', '휴식'];
    const list = window.GAMES.filter(g => !g.soon).concat(Array.from({ length: 30 - window.GAMES.filter(g => !g.soon).length }, (_, i) => ({ id: 'g' + i, name: '시험 게임 ' + i, href: 'tower-defense/index.html', cat: cats[i % 4], tag: '한 줄 설명', color: '#6cf', keys: [] })), [{ id: 's1', name: '다음 게임', tag: '곧', soon: true }]);
    Hub.render(list);
    const cols = getComputedStyle(document.getElementById('list')).gridTemplateColumns.split(' ').length;
    return { cards: document.querySelectorAll('#list a.g').length, chips: !document.getElementById('chips').hidden, q: !document.getElementById('q').hidden, cols, wide: document.documentElement.scrollWidth > innerWidth };
  });
  ok(many.cards === 30 && many.chips && many.q, '30 games: all listed, with category chips and search');
  ok(many.cols === 2 && !many.wide, 'phone shows 2 columns and nothing spills sideways');
  await pg.evaluate(() => [...document.querySelectorAll('#chips button')].find(b => b.dataset.c === '퍼즐').click());
  const wantPuzzles = await pg.evaluate(() => { const real = window.GAMES.filter(g => !g.soon); return real.filter(g => g.cat === '퍼즐').length + Array.from({ length: 30 - real.length }, (_, i) => i % 4 === 1).filter(Boolean).length; });
  ok(await pg.$$eval('#list a.g', l => l.length) === wantPuzzles && await pg.$$eval('#list .g.soon', l => l.length) === 0, 'category chip filters the list');
  await pg.evaluate(() => document.querySelector('#chips button[data-c=""]').click());
  await pg.type('#q', '주사위');
  ok(await pg.$$eval('#list a.g', l => l.map(a => a.dataset.id).join()) === 'dice', 'search finds a game by name');
  await pg.evaluate(() => { const q = document.getElementById('q'); q.value = '없는게임'; q.dispatchEvent(new Event('input')); });
  ok(!(await pg.$eval('#none', e => e.hidden)), 'empty search says so');
  await pg.reload({ waitUntil: 'networkidle0' }); await wait(300);

  await pg.setOfflineMode(true);
  await pg.reload({ waitUntil: 'domcontentloaded' }); await wait(300);
  ok((await pg.title()).includes('게임 상자'), 'hub opens offline');
  await pg.goto(base + 'tower-defense/index.html', { waitUntil: 'domcontentloaded' }); await wait(500);
  ok(await pg.evaluate(() => typeof LGUI === 'object' && document.getElementById('title').classList.contains('on')), 'lantern garden opens offline');
  await pg.goto(base + 'idle-adventure/index.html', { waitUntil: 'domcontentloaded' }); await wait(500);
  ok(await pg.evaluate(() => !!document.getElementById('scene') && document.title.includes('모닥불 원정대')), 'campfire company opens offline');
  await pg.goto(base + 'auto-battle/index.html', { waitUntil: 'domcontentloaded' }); await wait(500);
  ok(await pg.evaluate(() => document.title.includes('내가 모닥불') && document.body.children.length > 0), 'I Am the Campfire (ember keeper) opens offline');
  await pg.goto(base + 'bounce-brigade/index.html', { waitUntil: 'domcontentloaded' }); await wait(500);
  ok(await pg.evaluate(() => document.title.includes('통통 원정대') && document.body.children.length > 0), 'bounce brigade opens offline');
  await pg.goto(base + 'skiffstamp/index.html', { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => !!window.__sky && !!document.getElementById('play'));
  ok(await pg.evaluate(() => document.title.includes('달빛 우편선') && typeof window.Skiffstamp === 'undefined'), 'Current Skiffstamp opens offline on its first visit without the retired boat');
  await pg.click('#play');
  await pg.waitForSelector('#launch', { visible: true });
  await pg.click('#launch');
  await pg.waitForFunction(() => window.__sky.run?.dist > 0);
  ok(await pg.evaluate(() => window.__sky.run.phase === 'flying'), 'Skiffstamp launches and advances a new distance flight offline');
  // New eighth game: navigate directly from the hub's cache, then make a real saved solo move offline.
  await pg.goto(base + 'wall-dawn/index.html', { waitUntil: 'domcontentloaded' });
  await pg.waitForSelector('#startSolo', { visible: true }); await pg.click('#startSolo');
  await pg.waitForSelector('#board', { visible: true }); await pg.focus('#board'); await pg.keyboard.press('Space');
  await pg.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('walls-at-dawn.solo.v1')).phase === 'prepare'; } catch (_) { return false; } });
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem('walls-at-dawn.solo.v1')).base?.x === 8), 'Walls at Dawn opens and saves a solo camp offline');
  await pg.setOfflineMode(false);

  // backup from the hub covers every game key on this site
  await pg.goto(base, { waitUntil: 'domcontentloaded' });
  await pg.evaluate(() => { localStorage.setItem('diceDungeon.v1', '{"best":3}'); localStorage.setItem('lantern-garden:v1', '{"stars":{"0":2}}'); localStorage.setItem('idle-adventure:v1', '{"best":12}'); localStorage.setItem('ember-keeper:v1', '{"cleared":4}'); localStorage.setItem('bounce-brigade:v1', '{"stageTop":9}'); for (const k of ['skiffstamp-local-v1','skiffstamp-local-v2','skiffstamp-local-v2-voyage','skiffstamp-local-v2-daily']) localStorage.setItem(k, JSON.stringify({fixture:k})); });
  await pg.evaluate(() => localStorage.setItem('walls-at-dawn.room.v1',JSON.stringify({token:'synthetic-not-exported'})));
  const cdp = await pg.target().createCDPSession();
  const dl = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'hubdl-'));
  await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await pg.click('#bk'); await wait(800);
  const files = fs.readdirSync(dl);
  const bk = files.length ? JSON.parse(fs.readFileSync(path.join(dl, files[0]), 'utf8')) : null;
  ok(bk && bk.app === 'games-box' && bk.data['diceDungeon.v1'] && bk.data['lantern-garden:v1'] && bk.data['idle-adventure:v1'] && bk.data['ember-keeper:v1'] && bk.data['bounce-brigade:v1'] && bk.data['games-box:recent'], 'hub backup file holds every game and the recent list');
  ok(bk && !!bk.data['walls-at-dawn.solo.v1'] && !Object.hasOwn(bk.data,'walls-at-dawn.room.v1'), 'Walls at Dawn solo save is backed up but room token is never exported');
  ok(bk && ['skiffstamp-local-v1','skiffstamp-local-v2','skiffstamp-local-v2-voyage','skiffstamp-local-v2-daily'].every(k => bk.data[k] === localStorageFixture(k)), 'hub backup preserves all four Skiffstamp storage records byte-for-byte');
  function localStorageFixture(k) { return JSON.stringify({fixture:k}); }
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
