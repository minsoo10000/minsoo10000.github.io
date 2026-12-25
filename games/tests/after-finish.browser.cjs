'use strict';
// What a player does right after a stage, a night or a flight: take the chapter's present, light the lantern again, tap the landing.
const A = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const PW = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core'), E = require('../night-stall/src/engine.js');
const root = path.resolve(__dirname, '../..'), TYPES = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html'; try { const body = fs.readFileSync(path.join(root, f)); r.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(body); } catch { r.writeHead(404).end(); } });

async function present(p, base) {
  await p.goto(base + '/games/tower-defense/'); await p.waitForFunction(() => window.LGUI && window.LG);
  const win = i => p.evaluate(i => { LGUI.startStage(LG.stageAt(i), { n: i, gold: 0, lives: 5, bag: [] }); LGUI.G.st.result = 'win'; LGUI.endGame(); }, i);
  const last = await p.evaluate(() => LG.STAGE_N - 1);
  await win(last); A.equal(await p.locator('#treasure button').count(), 3);
  A.equal(await p.locator('#eNext').isDisabled(), true); A.equal(await p.locator('#eMaps').isDisabled(), true, 'leaving first would lose the present');
  const gold = () => p.evaluate(() => LGUI.prog().run.chain.gold), before = await gold();
  await p.locator('#treasure button').first().click(); A.equal(await gold(), before + 150);
  await p.locator('#eMaps').click(); await win(last + 1);
  A.equal(await p.locator('#eNext').isDisabled(), false, 'the next clear can go on');
}
async function relight(p, base) {
  const s = E.create(77, 5, {}, { quality: 3 }); s.coins = 333; s.lv.taste = 4; s.lanterns = 1; const tour = E.boundary(s);
  const save = { v: 1, lang: 'ko', stats: { nights: 5, best: 10, maxReached: 5 }, tour, pending: { tour: Object.assign({}, tour, { lanterns: 0 }), revenue: 3, served: 1, lost: 9, stars: 0, rumorChoice: null, boss: null, wages: 0 }, meta: { shards: 100, lv: { startCoins: 0, sauce: 0, regulars: 0, arms: 0 }, mastery: {} }, adUsed: { lastDouble: 0, relight: false, claims: [] }, tourId: 'tour-x' };
  await p.goto(base + '/games/night-stall/'); await p.evaluate(x => localStorage.setItem('nst.director.save', x), JSON.stringify(save)); await p.reload();
  await p.locator('#main').click(); await p.locator('#panel[data-kind=result]').waitFor();
  await p.locator('#adOffers button', { hasText: '40' }).click();
  A.deepEqual(await p.evaluate(() => { const r = NightStall.state().run; return [r.night, r.coins, r.lv.taste, r.lanterns]; }), [5, 333, 4, 1], 'the same night again, with everything bought');
}
async function landing(p, base) {
  await p.goto(base + '/games/skiffstamp/');
  await p.evaluate(async () => { const S = await import('./sky-engine.js'), r = S.empty(); Object.assign(r, { flights: 3, best: 50, next: 4, settled: 3 }); localStorage.setItem('skiffstamp-flight-v1', JSON.stringify(r)); });
  await p.reload(); await p.waitForFunction(() => window.__sky && document.getElementById('play').onclick);
  await p.locator('#play').click(); await p.locator('#launch').click(); await p.waitForFunction(() => __sky.mode === 'fly' && __sky.run.dist > 120);
  // the tap lands in the same turn as the touchdown, before the result opens by itself
  await p.evaluate(() => new Promise(done => { __sky.run.alt = .01; __sky.run.vy = -5; const look = () => { if (__sky.mode !== 'landing') return requestAnimationFrame(look); document.getElementById('scene').dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true })); done(); }; look(); }));
  A.equal(await p.evaluate(() => __sky.mode), 'result'); A.equal(await p.locator('#rKick').textContent(), '최고 기록!');
}
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  for (const kind of ['chromium', 'webkit']) {
    const b = await PW[kind].launch();
    try { for (const step of [present, relight, landing]) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', serviceWorkers: 'block' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
      try { await step(p, base); A.deepEqual(errors, []); console.log('PASS', step.name, kind); } finally { await c.close(); }
    } } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
