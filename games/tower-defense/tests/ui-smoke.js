// UI smoke test in headless Chromium.
// Needs puppeteer-core plus either CHROME_PATH or the @sparticuz/chromium package.
'use strict';
const path = require('path');
const pp = require('puppeteer-core');
const FILE = 'file://' + path.resolve(__dirname, '..', 'index.html');

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let exe = process.env.CHROME_PATH, args = process.env.CI ? ['--no-sandbox'] : [];
  if (!exe) { const c = require('@sparticuz/chromium'); exe = await c.executablePath(); args = c.args; }
  const browser = await pp.launch({ executablePath: exe, args, headless: true, timeout: 120000 });
  const errors = [];
  async function page(vp) {
    const pg = await browser.newPage();
    await pg.setViewport(vp);
    pg.on('pageerror', e => errors.push(e.message));
    pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    return pg;
  }
  const click = (pg, sel) => pg.$eval(sel, e => e.click());
  const tapTile = async (pg, x, y) => {
    const p = await pg.evaluate((x, y) => { const b = document.getElementById('board').getBoundingClientRect(); const T = LGUI.G.r.T; return [b.left + (x + .5) * T, b.top + (y + .5) * T]; }, x, y);
    await pg.touchscreen.tap(p[0], p[1]); await wait(80);
  };

  const pg = await page({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pg.goto(FILE); await wait(300);
  await pg.evaluate(() => localStorage.clear()); await pg.reload(); await wait(300);
  ok(await pg.$eval('#title', e => e.classList.contains('on')), 'title screen shows');
  await click(pg, '#btnPlay'); await wait(100);
  ok(await pg.$$eval('.mapcard', l => l.length) === 5, 'five map cards');
  ok(await pg.$$eval('.mapcard.locked', l => l.length) === 4, 'only first map open');
  await click(pg, '.mapcard .btns button'); await wait(200);
  ok(await pg.$eval('#game', e => e.classList.contains('on')), 'game screen shows');
  ok(await pg.$eval('#tip', e => e.classList.contains('on')), 'tutorial tip shows on first play');
  const T = await pg.evaluate(() => LGUI.G.r.T);
  ok(T >= 30, 'board tile size ' + T + 'px on a phone');
  const fits = await pg.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); const bt = document.getElementById('bottom').getBoundingClientRect(); return b.bottom <= bt.top + 1 && b.right <= innerWidth && b.left >= 0; });
  ok(fits, 'board fits above the bottom panel');

  await tapTile(pg, 4, 5);
  ok(await pg.evaluate(() => LGUI.G.mode) === 'build', 'tapping empty tile opens build panel');
  await click(pg, '#bpBuild'); await wait(50);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length) === 1, 'build button places a tower');
  ok(await pg.evaluate(() => LGUI.G.st.gold) === 150, 'gold spent');
  await tapTile(pg, 4, 1); await tapTile(pg, 4, 1); // second tap on same tile builds
  ok(await pg.evaluate(() => LGUI.G.st.towers.length) === 2, 'double tap builds');
  await tapTile(pg, 8, 2); // tree tile: closes panel
  ok(await pg.evaluate(() => LGUI.G.mode) === 'wave', 'tapping a tree returns to wave panel');
  ok(await pg.$$eval('#wpList .foe', l => l.length) >= 1, 'wave preview shows enemies');

  await click(pg, '#callBtn'); await wait(50);
  ok(await pg.evaluate(() => LGUI.G.st.wave) === 1, 'wave starts');
  ok(await pg.$eval('#callBtn', b => b.disabled), 'call button disabled while spawning');
  await click(pg, '#bSpeed'); await click(pg, '#bSpeed');
  ok((await pg.$eval('#bSpeed', b => b.textContent)) === '3×', 'speed toggles to 3x');
  await wait(4500);
  const kills = await pg.evaluate(() => LGUI.G.st.stats.kills);
  ok(kills > 0, 'towers kill enemies (' + kills + ')');

  await tapTile(pg, 4, 5);
  ok(await pg.evaluate(() => LGUI.G.mode) === 'tower', 'tapping a tower opens tower panel');
  await pg.evaluate(() => { LGUI.G.st.gold += 500; });
  await wait(50);
  await click(pg, '#tpUp'); await wait(50);
  ok(await pg.evaluate(() => LGUI.G.st.towers[0].lvl) === 1, 'upgrade works');
  await click(pg, '#tpSeg button:nth-child(2)');
  ok(await pg.evaluate(() => LGUI.G.st.towers[0].target) === 'strong', 'targeting switch works');
  await click(pg, '#tpSell'); await click(pg, '#tpSell'); await wait(50);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length) === 1, 'sell needs two taps and removes tower');

  await click(pg, '#bPause'); await wait(50);
  ok(await pg.$eval('#pauseOv', e => e.classList.contains('on')), 'pause overlay');
  const t1 = await pg.evaluate(() => LGUI.G.st.time); await wait(400);
  ok(await pg.evaluate(() => LGUI.G.st.time) === t1, 'paused game does not advance');
  await click(pg, '#pSound');
  ok(await pg.evaluate(() => LGUI.prog().sound) === true, 'sound toggle on (muted by default before)');
  await click(pg, '#pSound');
  await click(pg, '#pResume');

  // save & continue after reload
  await wait(300);
  await pg.evaluate(() => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; });
  await wait(200);
  const waveBefore = await pg.evaluate(() => LGUI.G.st.wave);
  await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await pg.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await pg.reload(); await wait(400);
  ok(await pg.$eval('#btnContinue', b => b.style.display !== 'none'), 'continue button after reload');
  await click(pg, '#btnContinue'); await wait(200);
  ok(await pg.evaluate(() => LGUI.G.st.wave) === waveBefore && await pg.evaluate(() => LGUI.G.st.towers.length) === 1, 'run restored');

  // play map 1 to the end quickly (scripted strong defense) and check unlocks
  await pg.evaluate(() => {
    const st = LGUI.G.st; st.gold = 99999;
    for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) { const r = LG.build(st, (x + y) % 2 ? 'spark' : 'mortar', x, y); if (r.ok) { LG.upgrade(st, r.tower.id); LG.upgrade(st, r.tower.id); } }
    let g = 0;
    while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); if (st.events.length > 300) st.events.length = 0; }
  });
  await wait(1600);
  ok(await pg.$eval('#endOv', e => e.classList.contains('on')), 'victory dialog');
  ok((await pg.$eval('#eTitle', e => e.textContent)).includes('지켰'), 'victory text');
  ok((await pg.$eval('#eUnlock', e => e.textContent)).includes('서리꽃'), 'unlock message for new tower');
  const prog = await pg.evaluate(() => LGUI.prog());
  ok(prog.cleared[0] && prog.stars[0] === 3, 'progress saved with stars');
  await click(pg, '#eNext'); await wait(200);
  ok(await pg.evaluate(() => LGUI.G.st.map) === 1 && await pg.evaluate(() => LGUI.G.st.allowed.includes('frost')), 'next map has new tower');
  await click(pg, '#bPause'); await click(pg, '#pQuit'); await wait(100);
  ok(await pg.$$eval('.mapcard.locked', l => l.length) === 3, 'second map unlocked');
  ok(await pg.$$eval('.mapcard .btns .alt', l => l.length) === 1, 'endless mode offered for cleared map');
  await click(pg, '.mapcard .btns .alt'); await wait(200);
  ok(await pg.evaluate(() => LGUI.G.st.endless) === true, 'endless mode starts');
  await pg.evaluate(() => { LGUI.G.st.lives = 0; LGUI.G.st.wave = 7; }); await wait(1500);
  ok((await pg.$eval('#eText', e => e.textContent)).includes('무한'), 'endless result');
  ok(await pg.evaluate(() => LGUI.prog().best[0] >= 6), 'endless best saved');
  await click(pg, '#eMaps'); await click(pg, '#mapsBack');
  await click(pg, '#btnGuide'); await wait(150);
  ok(await pg.$$eval('#guideList .gitem', l => l.length) >= 15, 'guide lists towers and enemies');

  // today's challenge, share code, friend check, backup, old saves
  await pg.goto(FILE); await wait(300);
  ok(await pg.$eval('#btnDaily', b => !b.disabled), "today's challenge opens after the first map");
  const thumb = await pg.$eval('#dailyMap', c => ({ shown: c.style.display !== 'none' && c.clientWidth > 0, map: c.getAttribute('data-map'), w: c.width }));
  ok(thumb.shown && thumb.w > 0 && thumb.map === 'g' + (await pg.evaluate(() => LG.dayKey())), "a small picture of today's map on the button");
  ok((await pg.$eval('#dailyInfo', e => e.textContent)).includes('오늘의 지도'), "today's map is named under the button");
  await click(pg, '#btnDaily'); await wait(200);
  const dInfo = await pg.evaluate(() => ({ d: LGUI.G.st.daily, k: LG.dayKey(), a: LGUI.G.st.allowed.join(), r: LG.dailyRule(LG.dayKey()).towers.join(), m: LGUI.G.st.map }));
  ok(dInfo.d === dInfo.k && dInfo.a === dInfo.r, "today's run uses today's rules");
  ok(dInfo.m === 'g' + dInfo.k, "today's run is played on today's own map");
  await pg.evaluate(() => { const st = LGUI.G.st; for (let x = 0; x < 9; x++) LG.build(st, st.allowed[0], x, 5); LG.callWave(st); });
  await wait(300);
  await pg.evaluate(() => { LGUI.G.st.lives = 0; }); await wait(1500);
  ok(await pg.$eval('#eShare', b => b.style.display !== 'none'), 'share button after the daily run');
  const shared = await pg.evaluate(() => LGUI.G.share || '');
  ok(/#v=LG3-d\d{8}-\d+-/.test(shared), 'share text carries a check link');
  ok(await pg.evaluate(() => !!LGUI.prog().daily[LG.dayKey()]), "today's record saved");
  const fixture = require('fs').readFileSync(path.join(__dirname, 'fixtures', 'share-20261218.txt'), 'utf8').trim();
  await pg.goto(FILE + '#v=' + fixture); await wait(800);
  const vOut = await pg.$eval('#vOut', e => e.textContent);
  ok(await pg.$eval('#verifyOv', e => e.classList.contains('on')) && vOut.includes('진짜'), 'friend link re-simulates the run: ' + vOut.slice(0, 60));
  const fx3 = require('fs').readFileSync(path.join(__dirname, 'fixtures', 'share-lg3-daily-20261218.txt'), 'utf8').trim();
  await pg.goto(FILE + '#v=' + fx3); await wait(800);
  const vOut3 = await pg.$eval('#vOut', e => e.textContent);
  ok(vOut3.includes('진짜') && vOut3.includes((await pg.evaluate(() => LG.getMap('g20261218').name))), "a friend link on a day's own map re-simulates there: " + vOut3.slice(0, 60));
  const backup = await pg.evaluate(() => LGS.makeBackup(k => localStorage.getItem(k)));
  await pg.evaluate(() => localStorage.clear()); await pg.goto(FILE); await wait(300);
  ok(await pg.evaluate(() => !LGUI.prog().cleared[0]), 'storage cleared');
  await pg.evaluate(t => LGUI.importBackup(t), backup); await wait(100);
  ok(await pg.evaluate(() => !!LGUI.prog().cleared[0] && !!LGUI.prog().daily[LG.dayKey()]), 'backup brings the progress back');
  const v1 = require('fs').readFileSync(path.join(__dirname, 'fixtures', 'save-v1.json'), 'utf8');
  await pg.evaluate(t => localStorage.setItem('lantern-garden:v1', t), v1); await pg.reload(); await wait(300);
  ok(await pg.evaluate(() => LGUI.prog().schema === LGS.SCHEMA && LGUI.prog().stars[1] === 2), 'a launch-version save loads in this version');
  await click(pg, '#btnSettings'); await click(pg, '#sBackup'); await wait(100);
  ok(await pg.$eval('#backupOv', e => e.classList.contains('on')), 'backup dialog opens from settings');
  await click(pg, '#bCopy'); await wait(100);
  ok((await pg.$eval('#bText', e => e.value)).includes('"app": "lantern-garden"'), 'backup text shown for copying');
  await click(pg, '#bClose');

  // replay features: weekly rule, combos + codex, result screen, friend challenge, shake toggle
  await pg.goto(FILE); await wait(300);
  ok(await pg.$eval('#btnWeekly', b => !b.disabled) && (await pg.$eval('#weeklyInfo', e => e.textContent)).length > 3, 'weekly rule button and its rule text');
  await click(pg, '#btnWeekly'); await wait(200);
  const wk = await pg.evaluate(() => ({ w: LGUI.G.st.week, k: LG.weekKey(), m: !!LGUI.G.st.mut, r: LGUI.G.st.rules }));
  ok(wk.w === wk.k && wk.m && wk.r === 2, "this week's run uses this week's mutator");
  await pg.evaluate(() => { const st = LGUI.G.st; let got = 0;
    for (let y = 0; y < LG.ROWS && got < 2; y++) for (let x = 0; x < LG.COLS - 1 && got < 2; x++) {
      if (LG.isBuildable(st.map, x, y) && LG.isBuildable(st.map, x + 1, y)) { st.gold = 9999; LG.build(st, 'spark', x, y); LG.build(st, 'frost', x + 1, y); got = 2; }
    } });
  await wait(300);
  ok(await pg.evaluate(() => !!LGUI.prog().codex.steam), 'a first combo is saved to the codex');
  ok((await pg.$eval('#banner', e => e.textContent)).includes('조합') || (await pg.$eval('#toast', e => e.textContent)).includes('조합'), 'combo discovery is announced');
  await pg.evaluate(() => { LGUI.G.st.lives = 0; }); await wait(1500);
  ok(await pg.$eval('#endOv', e => e.classList.contains('on')), 'weekly run ends');
  ok(await pg.$eval('#eRetry', b => b.classList.contains('big') || b.textContent.includes('바로')), 'big instant retry button');
  ok(await pg.$$eval('#eUnlock .goals p', l => l.length) >= 1, 'result screen shows next goals');
  const wShare = await pg.evaluate(() => LGUI.G.share || '');
  ok(/#v=LG2-w\d{6}-\d+-/.test(wShare), 'weekly share link');
  await pg.keyboard.press('r'); await wait(300);
  ok(await pg.evaluate(() => !LGUI.G.st.result && LGUI.G.st.week === LG.weekKey() && LGUI.G.st.towers.length === 0), 'R key restarts the same weekly run');
  await click(pg, '#bPause'); await click(pg, '#pQuit'); await wait(100); await click(pg, '#mapsBack');
  await click(pg, '#btnGuide'); await wait(150);
  ok((await pg.$eval('#guideList', e => e.textContent)).includes('???'), 'codex keeps unfound combos hidden');
  ok((await pg.$eval('#guideList', e => e.textContent)).includes(await pg.evaluate(() => LG.COMBO_BY_ID.steam.name)), 'codex shows the found combo');
  await click(pg, '#guideBack');
  const lg2 = require('fs').readFileSync(path.join(__dirname, 'fixtures', 'share-lg2-weekly-202651.txt'), 'utf8').trim();
  await pg.goto(FILE + '#v=' + lg2); await wait(1500);
  ok(await pg.$eval('#vPlay', b => b.style.display !== 'none'), 'friend link offers the same-run challenge');
  await click(pg, '#vPlay'); await wait(300);
  ok(await pg.evaluate(() => LGUI.G.st.week === 202651 && LGUI.G.st.rival && LGUI.G.st.rival.s > 0), 'challenge starts the same week with the friend score');
  await click(pg, '#bPause');
  const sh0 = await pg.evaluate(() => LGUI.prog().shake);
  await click(pg, '#pShake'); await wait(50);
  ok(await pg.evaluate(s => LGUI.prog().shake === !s && LGUI.G.r.shakeMul === (s ? 0 : 1), sh0), 'screen shake can be turned off');
  await click(pg, '#pShake'); await click(pg, '#pResume');

  // desktop and small phone layouts
  for (const vp of [{ width: 1280, height: 800 }, { width: 360, height: 640, isMobile: true, hasTouch: true }]) {
    const p2 = await page(vp);
    await p2.goto(FILE); await wait(200);
    await p2.evaluate(() => LGUI.startGame(2, {})); await wait(200);
    const r = await p2.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); const bt = document.getElementById('bottom').getBoundingClientRect(); return { T: LGUI.G.r.T, ok: b.bottom <= bt.top + 1 && b.top >= 40 }; });
    ok(r.ok && r.T >= 20, `layout ${vp.width}x${vp.height}: tile ${r.T}px`);
    await p2.close();
  }

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
