// node tests/sky.browser.cjs <base url> (needs playwright-core): older saves, a whole flight, pause, resume after reload, other tab, KO/EN, sizes
const A = require('node:assert/strict'), pw = require(process.env.PLAYWRIGHT_ROOT || 'playwright-core'), base = process.argv[2] || 'http://127.0.0.1:8123';
const OLD = {version: 3, coins: 900, levels: {launcher: 4, wing: 3, pilot: 2, rider: 2}, flights: 9, best: 4210, craft: 2, unlocked: 2, next: 10, settled: 9, checkpoint: null, last: null}, KEY = 'skiffstamp-flight-v1';
(async () => {
  const b = await pw.chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
  for (const [w, h, lang] of [[390, 844, 'ko'], [360, 640, 'en'], [821, 462, 'en'], [1280, 720, 'ko'], [1920, 1080, 'en']]) {
    const c = await b.newContext({viewport: {width: w, height: h}, hasTouch: w < 500, isMobile: w < 500, serviceWorkers: 'block'}), p = await c.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.setDefaultTimeout(8000);
    await p.addInitScript(([k, v, l]) => { if (!localStorage.getItem(k)) { localStorage.setItem(k, v); localStorage.setItem('gamebox:lang', l); } }, [KEY, JSON.stringify(OLD), lang]);
    const mode = () => p.evaluate(() => __sky.mode), fits = async (sel, what) => A.deepEqual(await p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => [e.id || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([n]) => n), sel), [], what + ' ' + w);
    await p.goto(base + '/games/skiffstamp/'); A.equal(await mode(), 'title'); A.match(await p.textContent('#bestLine'), /4,210/); await fits('#title button, #title a, h1, #bestLine', 'title');
    A.deepEqual(await p.evaluate(k => { const r = JSON.parse(localStorage.getItem(k)); return [r.version, r.coins]; }, KEY), [3, 900], 'opening the title alone does not rewrite an older save');
    await p.click('#book'); A.equal(await p.locator('#stamps figure:not(.none)').count(), 6); await fits('#album .sheet', 'album'); await p.click('#albumClose');
    await p.click('#play'); A.equal(await mode(), 'ready'); await fits('#ready button, #readyTip', 'ready'); await p.keyboard.press('Space'); A.equal(await mode(), 'fly'); await p.waitForTimeout(600); await fits('#top > *, #gifts span', 'hud');
    await p.keyboard.press('p'); A.equal(await mode(), 'paused'); const d1 = await p.evaluate(() => __sky.run.dist); await p.waitForTimeout(250); A.equal(await p.evaluate(() => __sky.run.dist), d1); await fits('#paused .sheet', 'pause'); await p.click('#resume');
    await p.waitForFunction(() => __sky.mode === 'pick', null, {timeout: 15000}); await p.waitForTimeout(500); await fits('#pick .sheet, .card', 'pick'); await p.click('.card >> nth=1'); A.equal(await mode(), 'fly');
    await p.waitForTimeout(300); await p.keyboard.press('p'); const d2 = await p.evaluate(() => __sky.run.dist); await p.reload(); A.match(await p.textContent('#play'), /m/); await p.click('#play'); A.equal(await mode(), 'paused'); A.ok(Math.abs(await p.evaluate(() => __sky.run.dist) - d2) < 1); 
    await p.click('#land'); await p.waitForFunction(() => __sky.mode === 'result'); await p.waitForTimeout(350); await fits('#result .sheet, #again, #home, .up', 'result'); const save = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), r = await save(); A.equal(r.version, 4); A.equal(r.flights, 10); A.equal(r.best, 4210); A.equal(r.checkpoint, null); A.ok(r.coins > 900);
    await p.click('.up >> nth=0'); A.equal((await save()).levels.launcher, 5); await p.click('.plane.can'); A.equal((await save()).craft, 3); if (await p.isVisible('#upAll')) { await p.click('#upAll'); A.ok((await save()).levels.wing > 3); }
    await p.click('#again'); A.equal(await mode(), 'ready'); await p.evaluate(k => localStorage.setItem(k, '{"version":4,"coins":5,"levels":{}}'), KEY); await p.click('#launch'); A.ok(await p.isVisible('#warn')); A.equal((await save()).coins, 5, 'another tab’s save is not overwritten');
    A.deepEqual(err, []); A.ok(await p.evaluate(() => Math.min(...[...document.querySelectorAll('#ui *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)))) >= 13); await c.close(); console.log('ok', w + 'x' + h, lang);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
