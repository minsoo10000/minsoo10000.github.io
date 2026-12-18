// Hub in a real browser: English for English browsers, Korean for Korean ones, the 한/EN switch is remembered
// (shared key gamebox:lang), the continue card, and nothing spills sideways on a phone or a computer.
// Needs puppeteer-core plus either CHROME_PATH or @sparticuz/chromium (CI uses the copy installed in ../tower-defense).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const pp = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '..');           // .../games
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let pass = 0, fail = 0;
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } };
const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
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
  const errors = [];
  async function page(langs, vp) {
    const pg = await browser.newPage();
    pg.on('pageerror', e => errors.push(e.message));
    await pg.evaluateOnNewDocument(l => { Object.defineProperty(navigator, 'languages', { get: () => l }); Object.defineProperty(navigator, 'language', { get: () => l[0] }); }, langs);
    await pg.setViewport(vp || { width: 390, height: 844, isMobile: true, hasTouch: true });
    await pg.goto(base, { waitUntil: 'networkidle0' });
    await pg.evaluate(() => localStorage.clear());           // start each browser language with nothing saved
    await pg.reload({ waitUntil: 'networkidle0' });
    return pg;
  }
  const cardText = pg => pg.$$eval('#list .g', l => l.map(e => e.textContent).join(' | '));
  const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // an English browser gets English
  const en = await page(['en-US', 'en']);
  ok(await en.evaluate(() => document.documentElement.lang) === 'en' && (await en.title()) === 'Little Game Box', 'English browser: page is in English');
  const enCards = await cardText(en);
  ok(enCards.includes('Lantern Garden') && enCards.includes('Play') && !HANGUL.test(enCards), 'English cards have English names and no Korean: ' + enCards.slice(0, 80));
  const enTop = await en.evaluate(() => [document.querySelector('header').textContent, document.getElementById('today').textContent, document.querySelector('.keep').textContent].join(' '));
  ok(!HANGUL.test(enTop.replace('한', '')), "English header, today's challenge and backup words have no Korean");
  ok(await en.$$eval('#list a.g .play', l => l.length) === 5 && await en.$$eval('#list a.g svg.th', l => l.length) === 5, 'every game card has a picture and a play button');
  ok(!(await wide(en)), 'phone: nothing spills sideways');

  // a Korean browser gets Korean
  const ko = await page(['ko-KR', 'ko', 'en-US']);
  ok(await ko.evaluate(() => document.documentElement.lang) === 'ko' && (await ko.title()) === '작은 게임 상자', 'Korean browser: page is in Korean');
  ok((await cardText(ko)).includes('등불 정원') && (await cardText(ko)).includes('플레이'), 'Korean cards have Korean names');

  // switching is remembered and shared with the games (gamebox:lang)
  await ko.click('#langs button[data-l="en"]');
  ok((await cardText(ko)).includes('Lantern Garden') && await ko.evaluate(() => localStorage.getItem('gamebox:lang')) === 'en', 'EN button switches to English and saves gamebox:lang');
  ok(await ko.$eval('#langs button[data-l="en"]', b => b.getAttribute('aria-pressed')) === 'true', 'the switch shows which language is on');
  await ko.reload({ waitUntil: 'networkidle0' });
  ok(await ko.evaluate(() => document.documentElement.lang) === 'en', 'choice is kept after reload, over the browser language');
  await ko.click('#langs button[data-l="ko"]');
  ok((await cardText(ko)).includes('등불 정원') && await ko.evaluate(() => localStorage.getItem('gamebox:lang')) === 'ko', '한 button switches back to Korean');

  // continue card and personal bests in English
  await en.evaluate(() => { localStorage.setItem('gamebox:lang', 'en'); localStorage.setItem('ember-keeper:v1', '{"cleared":12}'); localStorage.setItem('diceDungeon.v1', '{"best":6}'); localStorage.setItem('games-box:recent', '["ember","dice"]'); });
  await en.reload({ waitUntil: 'networkidle0' });
  const cont = await en.$$eval('#recent .rc', l => l.map(a => a.dataset.id + ':' + a.textContent));
  ok(cont.length === 2 && cont[0].startsWith('ember:') && cont[0].includes('Ember Keeper') && cont[0].includes('Best: stage 12') && cont[0].includes('Continue'), 'continue card: last game big with its best, in English');
  ok((await en.$eval('a.g[data-id="dice"]', e => e.textContent)).includes('Best: floor 6'), 'trophy on the card in English');
  ok(!(await wide(en)), 'phone with the continue card: nothing spills sideways');

  // a computer screen
  const pc = await page(['en-US'], { width: 1280, height: 800 });
  const cols = await pc.evaluate(() => getComputedStyle(document.getElementById('list')).gridTemplateColumns.split(' ').length);
  ok(cols >= 3 && !(await wide(pc)), 'computer: ' + cols + ' columns, nothing spills sideways');
  // reduced motion switches the little animations off
  await pc.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  ok(await pc.evaluate(() => getComputedStyle(document.querySelector('.th .flick, .th .bnc, .th .glow')).animationName === 'none' && getComputedStyle(document.querySelector('.mascot')).animationName === 'none'), 'reduced motion: animations off');

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
