'use strict';
// Starting a new adventure a little further on: the choice, the recipe picks, and records that stay apart.
const assert = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../../..');
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const save = bestStage => ({ schema: 4, cleared: {}, stars: { 's1-4': 1 }, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: true, shards: 0, meta: {}, run: null, bestStage, recipes: {}, runs: 3, autoWave: false, foes: {}, legends: {}, sea: {}, shiny: {}, seen13: 1 });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  for (const engine of ['chromium', 'webkit']) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const [viewport, lang] of [[{ width: 390, height: 780 }, 'ko'], [{ width: 320, height: 568 }, 'en'], [{ width: 844, height: 390 }, 'ko']]) {
        const c = await b.newContext({ viewport }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(15000);
        const load = async best => { await p.evaluate(s => localStorage.clear() || localStorage.setItem('lantern-garden:v1', s), JSON.stringify(save(best))); await p.evaluate(l => localStorage.setItem('gamebox:lang', l), lang); await p.reload(); await p.waitForFunction(() => window.LGUI); };
        const prog = () => p.evaluate(() => JSON.parse(localStorage.getItem('lantern-garden:v1')));
        await p.goto('http://127.0.0.1:' + srv.address().port + '/games/tower-defense/?flat'); await p.waitForFunction(() => window.LGUI);
        // too little cleared: straight into 1-1, no question
        await load(1); await p.click('#btnPlay'); await p.locator('#game.on').waitFor(); assert.equal(await p.evaluate(() => LG.stageIndex(LGUI.G.st.map)), 0); assert.equal(await p.locator('#headOv.on').count(), 0);
        // the question: back out, the old way, the head start
        await load(9); await p.click('#btnPlay'); await p.locator('#headOv.on').waitFor();
        const box = await p.locator('#headOv .dialog').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= viewport.width + 1); assert.ok(await p.evaluate(() => document.querySelector('#headOv .dialog').scrollWidth <= document.querySelector('#headOv .dialog').clientWidth + 1));
        await p.click('#headBack'); assert.ok(await p.locator('#title.on').isVisible());
        await p.click('#btnPlay'); await p.click('#headFull'); await p.locator('#game.on').waitFor(); assert.deepEqual(await p.evaluate(() => [LG.stageIndex(LGUI.G.st.map), LGUI.G.st.head || 0]), [0, 0]);
        await load(9); await p.click('#btnPlay'); await p.click('#headSkip'); await p.locator('#pageOv.on').waitFor(); assert.equal(await p.evaluate(() => LGUI.G.st.map), 's1-4');
        for (let i = 0; i < 3; i++) { await p.waitForTimeout(350); await p.locator('#pageList button').first().click(); }
        await p.waitForFunction(() => !document.querySelector('#pageOv').classList.contains('on')); assert.equal(await p.evaluate(() => LG.knownRecipes(LGUI.G.st).length), 6);
        // leaving and coming back keeps it
        await p.reload(); await p.waitForFunction(() => window.LGUI); await p.click('#btnPlay'); await p.locator('#game.on').waitFor(); assert.deepEqual(await p.evaluate(() => [LGUI.G.st.map, LGUI.G.st.head]), ['s1-4', 3]);
        // a win keeps the ordinary records as they were
        await p.evaluate(() => { LGUI.G.st.result = 'win'; LGUI.endGame(); }); await p.locator('#endOv.on').waitFor(); let d = await prog();
        assert.deepEqual([d.bestStage, d.headBest, d.cleared, d.stars, d.sea, d.run.at, d.run.chain.head], [9, 3, {}, { 's1-4': 1 }, {}, 's1-5', 3]);
        // the end pays for the stages played, and the next adventure asks again
        await p.click('#eNext'); await p.locator('#pageOv.on').waitFor(); await p.waitForTimeout(350); await p.locator('#pageList button').first().click();
        const due = await p.evaluate(() => { const st = LGUI.G.st, mult = st.sea && (st.sea.stat === 'xp' || st.sea.stat === 'drops') ? st.sea.mult : 1; st.result = 'lose'; LGUI.endGame(); return Math.round((LG.runShards(4) - LG.runShards(3)) * mult); });
        d = await prog(); assert.equal(d.shards, due); assert.equal(d.run, null); assert.equal(d.bestStage, 9);
        await p.evaluate(() => { const p = LGUI.prog(); p.shards = 0; }); await p.click('#eNext'); await p.locator('#headOv.on').waitFor(); assert.match(await p.locator('#headSkip').innerText(), /1-4[\s\S]*1-4/);
        assert.deepEqual(errors, []); await c.close(); console.log('PASS head start', engine, viewport.width, lang);
      }
    } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
