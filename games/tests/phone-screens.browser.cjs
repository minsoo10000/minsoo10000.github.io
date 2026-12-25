'use strict';
// An upright phone with the browser's bars showing (390 x 664): the scene keeps its size, the choices fill the screen,
// nobody stands idle and nothing slides sideways.
const A = require('assert/strict'), http = require('http'), fs = require('fs'), path = require('path'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = path.resolve(__dirname, '../..');
const srv = http.createServer((q, r) => { try { let f = path.join(root, new URL(q.url, 'http://local').pathname); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); r.setHeader('Content-Type', f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404).end(); } });
const inside = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) }; }), sel);
const fits = (list, what) => { A.ok(list.length, what + ' is on the page'); for (const r of list) A.ok(r.top >= 0 && r.left >= 0 && r.right <= 390 && r.bottom <= 664, what + ' is on the screen: ' + JSON.stringify(r)); };

const GAMES = {
  // the arena used to grow and shrink with every shot, because the hint under it came and went
  'bounce-brigade': async p => {
    await p.click('#btnPlay'); await p.waitForTimeout(400); if (await p.locator('#btnTutOk').isVisible()) await p.click('#btnTutOk'); await p.waitForTimeout(300);
    const h = () => p.evaluate(() => document.getElementById('arena').clientHeight), before = await h(), seen = new Set([before]), r = await p.locator('#arena').boundingBox();
    const x = r.x + r.width / 2; await p.mouse.move(x, r.y + r.height * .8); await p.mouse.down(); await p.mouse.move(x + 20, r.y + r.height * .3, { steps: 5 }); seen.add(await h()); await p.mouse.up();
    for (let i = 0; i < 16; i++) { await p.waitForTimeout(150); seen.add(await h()); }
    A.deepEqual([...seen], [before], 'one arena size while aiming, flying and landing');
    const [row] = await inside(p, '#hBalls .lineup'), [arena] = await inside(p, '#arena'); fits([row], 'the next balls'); A.ok(row.top >= arena.bottom, 'the next balls are listed under the board, not on its slots: ' + JSON.stringify([row, arena]));
  },
  'auto-battle': async p => {
    await p.click('#btnPlay'); await p.waitForTimeout(300); if (await p.locator('#btnTutOk').isVisible()) await p.click('#btnTutOk');
    // a newcomer's first big attack waits until the burst button was pressed once
    await p.locator('#teach').waitFor({ timeout: 60000 });
    fits(await inside(p, '#teach'), 'the first lesson'); const clock = () => p.evaluate(() => EKUI.state().t), t0 = await clock(); A.ok(Number.isFinite(t0)); await p.waitForTimeout(900); A.equal(await clock(), t0, 'the fight waits for the lesson'); await p.click('#btnFlare'); await p.locator('#teach').waitFor({ state: 'hidden', timeout: 5000 }); A.equal(await p.evaluate(() => EKUI.state().over), false, 'one press ends the lesson, with the fire still burning');
    await p.evaluate(() => { const s = EKUI.state(); s.skills.bolt = 2; s.skills.might = 1; s.order = ['bolt', 'might']; s.phase = 'offer'; s.offer = { kind: 'skill', ch: ['might', 'orbit', 'armor'], left: 0 }; EKUI.tick(0); });
    await p.locator('#offerCards .ocard').first().waitFor(); const cards = await inside(p, '#offerCards .ocw'); fits(cards, 'a level-up card'); A.equal(cards.length, 3);
    A.ok(cards.reduce((n, r) => n + r.h, 0) > 664 * .5, 'three cards fill the screen: ' + JSON.stringify(cards)); fits(await inside(p, '#btnReroll'), 'reroll'); fits(await inside(p, '.lockb'), 'a lock');
    const lock = p.locator('.lockb').nth(1); A.equal(await lock.getAttribute('aria-pressed'), 'false'); await lock.click(); A.equal(await p.locator('.lockb').first().getAttribute('aria-pressed'), 'true', 'a locked skill moves to the front'); A.equal(await p.evaluate(() => EKUI.state().phase), 'offer', 'locking picks nothing');
  },
  'night-stall': async p => {
    A.equal(await p.locator('#panel').evaluate(e => e.scrollWidth - e.clientWidth), 0, 'the opening card does not slide sideways'); await p.click('#main');
    // the first night opens with one row of things to buy; the second row comes with the first coins for it
    const tiles = () => p.locator('#quickChoices .tile:visible').count(); await p.waitForTimeout(200); A.equal(await tiles(), 4, 'one row on the first night'); await p.evaluate(() => { NightStall._run().coins = 60; }); await p.waitForTimeout(700); A.equal(await tiles(), 8, 'both rows once there is something to buy'); fits(await inside(p, '#quickChoices .tile'), 'a tile');
    const night = n => p.evaluate(async n => { const s = NightStall._run(), frame = () => new Promise(r => requestAnimationFrame(r)); for (let i = 0; i < n && s.phase === 'playing'; i++) { for (let k = 0; k < 30; k++) NSTEngine.step(s); await frame(); await frame(); } return { served: s.served, cared: s.ops.cared || 0, focus: s.ops.focus, time: s.time }; }, n);
    const s = await night(70); A.ok(s.cared >= 1, 'an owner nobody has told anything still helps a waiting guest: ' + JSON.stringify(s)); A.equal(s.focus, 'balanced');
  },
  'idle-adventure': async p => {
    await p.click('#titleGo'); await p.waitForTimeout(900); const squad = await inside(p, '#squad .sq'); fits(squad, 'a companion'); A.ok(squad.every(r => r.h >= 44), 'a companion is big enough to press');
    fits(await inside(p, '#btnMain'), 'the main button'); fits(await inside(p, '.dock button'), 'the bottom menu'); const [scene] = await inside(p, '#scene'), first = squad[0]; A.ok(scene.h >= 664 * .38, 'the road keeps its room: ' + scene.h); A.ok(first.top - scene.bottom < 16, 'no empty row under the picture');
  },
  // the prize of a fusion and the way on both fit without scrolling
  'tower-defense': async p => {
    await p.click('#btnPlay'); await p.waitForTimeout(700);
    await p.evaluate(() => { const st = LGUI.G.st; for (const t of ['spark', 'mortar', 'frost', 'needle', 'lens', 'spark', 'mortar']) { st.hand.push({ t, g: 1, s: 20 }); const c = LG.autoTile(st, t, 1); if (c) LG.place(st, st.hand.length - 1, c.x, c.y); } st.wave = 10; st.rewarded = 10; st.enemies = []; st.queue = []; st.result = 'win'; });
    await p.locator('#eNext').waitFor({ timeout: 15000 }); await p.waitForTimeout(900); fits(await inside(p, '#eNext'), 'the button to the next stage');
  },
  skiffstamp: async p => {
    await p.click('#play'); await p.waitForTimeout(500); const [task] = await inside(p, '#readyMission'); fits([task], 'the task'); A.ok(task.bottom < 664 * .2, 'the task leaves the plane on its sling in sight: ' + JSON.stringify(task)); await p.click('#launch'); await p.waitForTimeout(300); const [box] = await inside(p, '#instruments'); fits([box], 'the flight numbers'); A.ok(box.h <= 66, 'the flight numbers stay slim: ' + box.h);
    A.match(await p.locator('#altN').innerText(), /m$/); A.match(await p.locator('#speedN').innerText(), /m\/s$/);
    await p.click('#pause'); await p.click('#land'); await p.locator('#ups .up').first().waitFor(); await p.waitForTimeout(500); const ups = await inside(p, '#ups .up'), [go] = await inside(p, '#again'); fits(ups, 'an upgrade'); A.equal(ups.length, 4); A.ok(ups.every(r => r.bottom <= go.top + 1), 'all four upgrades stand above the button: ' + JSON.stringify([ups, go]));
  }
};
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); let bad = 0;
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const b = await pw[engine].launch({ headless: true });
    try {
      for (const [dir, play] of Object.entries(GAMES)) {
        const c = await b.newContext({ viewport: { width: 390, height: 664 }, locale: 'ko-KR' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
        try {
          await p.goto('http://127.0.0.1:' + srv.address().port + '/games/' + dir + '/?flat'); await p.waitForTimeout(500); await play(p);
          A.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'nothing slides sideways'); A.deepEqual(errors, []); console.log('PASS', engine, dir);
        } catch (e) { bad++; console.error('FAIL', engine, dir, e.message.slice(0, 600), errors); } finally { await c.close(); }
      }
    } finally { await b.close(); }
  }
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => srv.close());
