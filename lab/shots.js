// temporary: play the game in a real browser and print pictures into the log (removed before the pull request)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright');
const root = path.resolve(__dirname, '..');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b || ''); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
function emit(id, buf) { console.log('@@IMG ' + id); const s = buf.toString('base64'); for (let i = 0; i < s.length; i += 6000) console.log('@@' + s.slice(i, i + 6000)); console.log('@@END'); }
(async () => {
  console.log('##LAB');
  const C = await import('../games/wall-dawn/core.mjs'), M = await import('../games/wall-dawn/meta.mjs'), B = await import('../games/wall-dawn/tests/bot.mjs');
  const snap = s => JSON.stringify(C.snapshot(s));
  // states part-way through, made by the rules themselves
  const mid = (stage, level, nights, ticks, seed = 'bot3') => { const s = B.play(C.createRun(stage, { gold: level, wall: level, tower: level, mine: level, repair: level }, seed), nights); B.spend(s); if (ticks) { C.command(s, { type: 'night' }); for (let t = 0; t < ticks; t += 20) { C.step(s, 20); s.shots.length = 0; if (t % 100 === 0) B.spend(s); if (s.phase !== 'night') break; } } return s; };
  const states = {
    night3: mid(0, 2, 2, 380), night7: mid(0, 4, 6, 520), boss: mid(0, 5, 9, 700), day8: mid(0, 4, 7, 0),
    canyon: mid(2, 5, 5, 420), snow: mid(3, 7, 7, 420), ruins: mid(4, 10, 8, 500), river: mid(1, 4, 4, 360), perk: mid(0, 2, 3, 0)
  };
  // the dawn choice and the end of a run, as the rules leave them
  const perk = states.perk; C.command(perk, { type: 'night' }); while (perk.phase === 'night') { C.step(perk, 20); perk.shots.length = 0; }
  const won = B.play(C.createRun(0, { gold: 3, wall: 3, tower: 3, mine: 3, repair: 3 }, 'bot3'));
  const fall = C.createRun(0, {}, 'bot9'); fall.cells.fill(null); C.command(fall, { type: 'night' }); fall.night = 6; fall.keepHp = 5;
  const progress = JSON.stringify({ ...M.newMeta(), earned: 260, stars: [2, 1, 0, 0, 0], best: [10, 10, 4, 0, 0], runs: 7, up: { gold: 2, wall: 2, tower: 2, mine: 1, repair: 1 } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/games/wall-dawn/index.html`;
  const browser = await pw.chromium.launch();
  const V = { p: [390, 844, true], s: [320, 568, true], q: [375, 664, true], l: [844, 390, true], d: [1280, 800, false], t: [820, 1100, true] };
  async function open(v, { run, meta, lang = 'ko' } = {}) {
    const [width, height, touch] = V[v];
    const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch, locale: lang === 'ko' ? 'ko-KR' : 'en-US', serviceWorkers: 'block' });
    await c.addInitScript(([run, meta]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (run) localStorage.setItem('walls-at-dawn.run.v2', run); if (meta) localStorage.setItem('walls-at-dawn.v2', meta); }, [run || null, meta || null]);
    const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
    await p.goto(url); await sleep(600);
    p.shot = async (id, o = {}) => emit(`${v}-${id}`, await p.screenshot({ type: 'jpeg', quality: 80, ...o }));
    p.press = async (x, y) => { const b = await p.locator('#board').boundingBox(), turned = b.width > b.height, cell = b.width / (turned ? 15 : 11); await p.mouse.click(b.x + ((turned ? y : x) + .5) * cell, b.y + ((turned ? x : y) + .5) * cell); await sleep(250); };
    return p;
  }
  const resume = async p => { await p.locator('#resumeSolo').click(); await sleep(500); if (await p.locator('#menu[open]').count()) await p.locator('#goOn').click(); };
  const step = async (label, f) => { try { await f(); } catch (e) { console.log('FAIL', label, e.message.slice(0, 300)); } };
  for (const v of ['p', 's', 'q', 'l', 'd', 't']) await step('new ' + v, async () => {
    const p = await open(v); await p.shot('home', { fullPage: true });
    await p.locator('#startSolo').click(); await sleep(500); await p.shot('day1');
    await p.press(5, 5); await p.press(3, 7); await p.press(6, 9); await p.locator('[data-tool=arrow]').click(); await p.press(4, 6); await p.shot('built');
    await p.press(4, 6); await sleep(200); await p.shot('picked'); await p.locator('[data-action=raise]').click(); await sleep(150); await p.shot('raised');
    await p.locator('#closePicked').click(); await p.locator('#nightButton').click(); await sleep(7000); await p.shot('night1'); await sleep(9000); await p.shot('night1b'); await sleep(22000); await p.shot('dawn');
    await p.locator('#pauseButton').click(); await sleep(200); await p.shot('menu'); await p.context().close();
  });
  for (const v of ['p', 'd', 'l']) for (const name of ['night3', 'night7', 'boss', 'day8']) await step(name + v, async () => {
    const p = await open(v, { run: snap(states[name]), meta: progress }); await resume(p); await sleep(name === 'day8' ? 400 : 1600); await p.shot(name);
    if (name === 'night7') { await sleep(1500); await p.shot(name + 'b'); }
    await p.context().close();
  });
  for (const name of ['river', 'canyon', 'snow', 'ruins']) await step(name, async () => { const p = await open('p', { run: snap(states[name]), meta: progress }); await resume(p); await sleep(1500); await p.shot(name); await p.context().close(); });
  await step('perk', async () => { for (const [v, lang] of [['p', 'ko'], ['s', 'en'], ['l', 'ko']]) { const p = await open(v, { run: snap(perk), meta: progress, lang }); await p.locator('#resumeSolo').click(); await sleep(900); await p.shot('perk'); await p.context().close(); } });
  await step('won', async () => { const p = await open('p', { run: snap(won), meta: progress }); await p.locator('#resumeSolo').click(); await sleep(900); await p.shot('won'); await p.context().close(); });
  await step('lost', async () => { const p = await open('s', { run: snap(fall), meta: progress }); await resume(p); await p.locator('#end[open]').waitFor({ timeout: 40000 }); await p.shot('lost'); await p.locator('#endHome').click(); await sleep(400); await p.shot('home-after', { fullPage: true }); await p.context().close(); });
  await step('en', async () => { const p = await open('q', { lang: 'en', meta: progress }); await p.shot('home-en', { fullPage: true }); await p.locator('#places .place').nth(0).click(); await p.locator('#startSolo').click(); await sleep(500); await p.shot('day1-en'); await p.context().close(); });
  // the picture of this game on the front of the Game Box: the field alone, 480 x 330, as webp
  await step('scene', async () => {
    const p = await open('d', { run: snap(states.night7), meta: progress }); await resume(p); await sleep(1500);
    const data = await p.evaluate(() => { const b = document.getElementById('board'), out = document.createElement('canvas'); out.width = 480; out.height = 330; const s = Math.max(480 / b.width, 330 / b.height) * 1.25; const w = 480 / s, h = 330 / s; out.getContext('2d').drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, 480, 330); return out.toDataURL('image/webp', 0.82); });
    console.log('@@IMG scene-webp'); const s = data.split(',')[1]; for (let i = 0; i < s.length; i += 6000) console.log('@@' + s.slice(i, i + 6000)); console.log('@@END');
    await p.context().close();
  });
  await browser.close(); srv.close(); console.log('##FIN'); process.exit();
})().catch(e => { console.log('SCRIPTFAIL', e.stack); process.exit(1); });
