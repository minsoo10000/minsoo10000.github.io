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
  const up = n => ({ gold: n, wall: n, tower: n, mine: n, repair: n });
  // states part-way through, made by the rules themselves
  const mid = (stage, level, nights, ticks, seed = 'bot1') => { const s = B.play(C.createRun(stage, up(level), seed), nights); B.spend(s); if (ticks) { C.command(s, { type: 'night' }); for (let t = 0; t < ticks; t += 20) { C.step(s, 20); s.shots.length = 0; if (t % 100 === 0) B.spend(s); if (s.phase !== 'night') break; } } return s; };
  const states = {
    queen: mid(0, 8, 9, 560), worm: mid(0, 12, 19, 560), witch: mid(0, 14, 29, 600), colossus: mid(0, 14, 39, 600), devourer: mid(0, 16, 49, 640),
    mid23: mid(0, 10, 22, 500), elite: mid(4, 18, 37, 500), day12: mid(0, 10, 12, 0)
  };
  const perk = mid(0, 2, 3, 0); C.command(perk, { type: 'night' }); while (perk.phase === 'night') { C.step(perk, 20); perk.shots.length = 0; } perk.gold += 500;
  const relic = mid(0, 10, 9, 0); C.command(relic, { type: 'night' }); relic.queue = []; relic.enemies = []; C.step(relic);
  const won = B.play(C.createRun(0, up(14), 'bot1'));
  const fall = C.createRun(0, {}, 'bot9'); fall.cells.fill(null); C.command(fall, { type: 'night' }); fall.night = 17; fall.keepHp = 5;
  const progress = JSON.stringify({ ...M.newMeta(), earned: 960, stars: [1, 0, 0, 0, 0], best: [29, 10, 0, 0, 0], runs: 4, up: { gold: 6, wall: 6, tower: 7, mine: 6, repair: 5 } });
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
  for (const v of ['p', 's', 'l', 'd']) await step('new ' + v, async () => {
    const p = await open(v); await p.shot('home', { fullPage: v === 'p' });
    await p.locator('#startSolo').click(); await sleep(500); await p.shot('day1');
    await p.press(5, 5); await p.press(3, 7); await p.press(6, 9); await p.locator('[data-tool=arrow]').click(); await p.press(4, 6); await p.press(6, 6);
    await p.locator('#nightButton').click(); await sleep(6000); await p.shot('night1'); await p.locator('#bellButton').click(); await sleep(250); await p.shot('bell'); await p.context().close();
  });
  for (const name of Object.keys(states)) for (const v of name === 'mid23' || name === 'witch' || name === 'day12' ? ['p', 's', 'd', 'l'] : ['p']) await step(name + v, async () => {
    const p = await open(v, { run: snap(states[name]), meta: progress }); await resume(p); await sleep(name === 'day12' ? 500 : 1700); await p.shot(name);
    if (name === 'day12') { await p.press(4, 6); await sleep(200); await p.shot('picked12'); }
    await p.context().close();
  });
  for (const [name, state] of [['perk', perk], ['relic', relic], ['won', won]]) await step(name, async () => {
    for (const [v, lang] of [['p', 'ko'], ['s', 'en'], ['l', 'ko']]) { const p = await open(v, { run: snap(state), meta: progress, lang }); await p.locator('#resumeSolo').click(); await sleep(900); await p.shot(name); await p.context().close(); }
  });
  await step('lost', async () => { const p = await open('s', { run: snap(fall), meta: progress }); await resume(p); await p.locator('#end[open]').waitFor({ timeout: 40000 }); await p.shot('lost'); await p.locator('#endHome').click(); await sleep(400); await p.shot('home-after', { fullPage: true }); await p.context().close(); });
  await step('en', async () => { const p = await open('s', { lang: 'en', meta: progress }); await p.locator('#startSolo').click(); await sleep(500); await p.shot('day1-en'); await p.context().close(); });
  await browser.close(); srv.close(); console.log('##FIN'); process.exit();
})().catch(e => { console.log('SCRIPTFAIL', e.stack); process.exit(1); });
// rerun
