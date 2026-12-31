// UI smoke test in headless Chromium: the friendly title, one-tap start, summon/place/merge/upgrade,
// the adventure (win carries on, a loss pays light shards and starts again at 1-1), the shop, Korean/English,
// ads that never run during play, today's map, friend codes, backups and layouts.
// Needs puppeteer-core plus either CHROME_PATH or the @sparticuz/chromium package.
'use strict';
const path = require('path'), fs = require('fs');
const pp = require('puppeteer-core');
const FILE = 'file://' + path.resolve(__dirname, '..', 'index.html');

let pass = 0, fail = 0;
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ' + name); } else { fail++; console.log('  FAIL ' + name); } };
const NO_SEASON = !fs.existsSync(path.resolve(__dirname, '..', '..', 'season.js'));
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let exe = process.env.CHROME_PATH, args = process.env.CI ? ['--no-sandbox'] : [];
  if (!exe) { const c = require('@sparticuz/chromium'); exe = await c.executablePath(); args = c.args; }
  const browser = await pp.launch({ executablePath: exe, args, headless: true, timeout: 120000 });
  const errors = [];
  async function page(vp, langs) {
    const pg = await browser.newPage();
    await pg.setViewport(vp);
    if (langs) await pg.evaluateOnNewDocument(l => { Object.defineProperty(navigator, 'languages', { get: () => l }); Object.defineProperty(navigator, 'language', { get: () => l[0] }); }, langs);
    pg.on('pageerror', e => errors.push(e.message));
    // until the game box calendar (games/season.js) is deployed, the optional <script> for it fails to load; that's fine
    pg.on('console', m => { if (m.type() === 'error' && !(NO_SEASON && /Failed to load resource/.test(m.text()))) errors.push(m.text()); });
    return pg;
  }
  const click = (pg, sel) => pg.$eval(sel, e => e.click());
  const text = (pg, sel) => pg.$eval(sel, e => e.textContent);
  const tapTile = async (pg, x, y) => {
    const p = await pg.evaluate((x, y) => { const b = document.getElementById('board').getBoundingClientRect(); const v = LGView.tile(x, y); if (window.LG3 && LG3.live()) { const p = LG3.point(v.x + .5, v.y + .5, 0); return [b.left + p.x, b.top + p.y]; } const T = LGUI.G.r.T; return [b.left + (v.x + .5) * T, b.top + (v.y + .5) * T]; }, x, y);
    await pg.touchscreen.tap(p[0], p[1]); await wait(80);
  };
  const freeTiles = pg => pg.evaluate(() => { const st = LGUI.G.st, out = []; for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y)) out.push([x, y]); return out; });

  // ---------------------------------------------------------------- a Korean phone, first visit
  const pg = await page({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, ['ko-KR', 'ko']);
  await pg.goto(FILE); await wait(300);
  await pg.evaluate(() => localStorage.clear()); await pg.reload(); await wait(400);
  ok(await pg.$eval('#title', e => e.classList.contains('on')), 'title screen shows');
  ok(await pg.evaluate(() => document.documentElement.lang) === 'ko' && (await text(pg, '#playLabel')) === '모험 시작', 'a Korean browser gets Korean');
  ok((await text(pg, '#playSub')).length > 0, 'first-time hint under the big button');
  ok(await pg.$eval('#btnDaily', b => b.disabled) && await pg.$eval('#btnWeekly', b => b.disabled), "today's map and the weekly rule wait until the first stage is cleared");
  const big = await pg.$eval('#btnPlay', b => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, bottom: r.bottom }; });
  ok(big.w >= 220 && big.h >= 56 && big.bottom <= 844, 'the play button is big and on screen without scrolling');
  ok(await pg.evaluate(() => window.GAMEBOX_ADS && window.GAMEBOX_ADS.enabled === false && GameAds.enabled() === false), 'ads config loads and ads are off by default');
  ok(await pg.$eval('#adSlot', e => getComputedStyle(e).display === 'none'), 'no ad space while ads are off');

  // one tap starts the adventure at 1-1
  await click(pg, '#btnPlay'); await wait(250);
  ok(await pg.$eval('#game', e => e.classList.contains('on')), 'one tap starts the game');
  { // phone top bar: a big gold number stays on one line and every button fits on screen; the stage moves below
    const hud = await pg.evaluate(() => { const st = LGUI.G.st, g0 = st.gold; st.gold = 123456789; LGUI.G.dirty = true; return new Promise(res => setTimeout(() => { const kids = [...document.getElementById('hud').children].filter(e => e.offsetParent); const o = { right: Math.max(...kids.map(e => e.getBoundingClientRect().right)), goldH: document.getElementById('hGold').getBoundingClientRect().height, stage: document.getElementById('wpStage').offsetParent ? document.getElementById('wpStage').textContent : '' }; st.gold = g0; LGUI.G.dirty = true; res(o); }, 250)); });
    ok(hud.right <= 390 && hud.goldH < 40 && hud.stage === '1-1', 'phone top bar fits on one line and the stage shows above the hand: ' + JSON.stringify(hud));
  }
  ok(await pg.evaluate(() => LGUI.G.st.adv === 1 && LG.stageIndex(LGUI.G.st.map) === 0 && LGUI.G.st.rules === 13 && LG.knownRecipes(LGUI.G.st).length === 3), 'a fresh adventure starts under rules 13 with random lanterns');
  ok(await pg.evaluate(() => GameAds.isPlaying()), 'the game tells the ads module that play is on');
  ok(await pg.$eval('#tip', e => e.classList.contains('on')), 'tutorial tip shows on first play');
  const T = await pg.evaluate(() => LGUI.G.r.T);
  ok(T >= 30, 'board tile size ' + T + 'px on a phone');
  const spLook = await pg.evaluate(() => {
    const draw = (type) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); LGR.drawTower(g, type, 1, 48, 56, 64, 0, 1.2); return c.toDataURL(); };
    const base = LG.SPECIAL_ORDER.map(k => draw(LG.TOWERS[k].from ? LG.TOWERS[k].from[0] : 'arrow'));
    const out = LG.SPECIAL_ORDER.map(draw);
    return { n: out.length, uniq: new Set(out).size, diff: out.every((u, i) => u !== base[i]) };
  });
  ok(spLook.n === 8 && spLook.uniq === 8 && spLook.diff, 'each of the 8 special lanterns draws its own look');
  ok(await pg.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); const bt = document.getElementById('bottom').getBoundingClientRect(); return b.bottom <= bt.top + 1 && b.right <= innerWidth && b.left >= 0; }), 'board fits above the bottom panel');

  // Summons now go straight onto free tiles; the lesson still leads to an explicit merge.
  const g0 = await pg.evaluate(() => LGUI.G.st.gold), cost = await pg.evaluate(() => LG.summonCost(LGUI.G.st));
  await click(pg, '#bSummon'); await wait(120);
  ok(await pg.evaluate(() => LGUI.G.st.hand.length === 0 && LGUI.G.st.towers.length === 1) && await pg.evaluate(() => LGUI.G.st.gold) === g0 - cost, 'summon directly places one lantern and charges once');
  ok(await pg.evaluate(() => LGUI.G.hand === -1 && LGUI.G.tut === 2 && LGUI.G.tm === 1), 'first summon advances directly past manual placement');
  const tiles = await freeTiles(pg);
  const lessonAt = Date.now();
  await click(pg, '#bSummon'); await wait(150);
  ok(await pg.evaluate(() => { const [a,b] = LGUI.G.st.towers; return a.type === b.type && a.g === b.g && LGUI.G.tm === 2 && LGUI.G.mode === 'tower'; }), 'second matching lantern is placed and merge control is selected');
  await click(pg, '#tpMerge'); await wait(120);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length === 1 && LGUI.G.st.towers[0].g >= 2 /* the New Year luck can hand out a two-star first */ && LGUI.G.tm === 0) && Date.now() - lessonAt < 10000, 'explicit Merge completes the first two-star lesson');
  await click(pg, '#tpClose'); await wait(80);
  // two matching lanterns merge into a ★2
  const placed = await pg.evaluate(() => { const t = LGUI.G.st.towers[0]; LGUI.G.st.hand.push({ t: t.type, g: t.g, s: 40 }); LGUI.G.dirty = true; return { type: t.type, g: t.g, x: t.x, y: t.y }; });
  await wait(150);
  ok(await pg.$$eval('#hand .hcard.twin', l => l.length) === 1, 'a lantern with a twin sparkles in the hand');
  await click(pg, '#hand .hcard'); await wait(80);
  await tapTile(pg, placed.x, placed.y);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length === 1 ? LGUI.G.st.towers[0].g : 0) === placed.g + 1, 'placing a twin on its pair merges one grade up');
  // one-tap merge from the lantern panel
  await pg.evaluate(p => { const st = LGUI.G.st; st.hand.push({ t: p.type, g: p.g + 1, s: 80 }); LGUI.G.dirty = true; }, placed);
  await tapTile(pg, tiles[1][0], tiles[1][1]); // nothing selected: an empty tile does nothing
  await pg.waitForSelector('#hand .hcard'); await click(pg, '#hand .hcard'); await wait(60);
  await tapTile(pg, tiles[2][0], tiles[2][1]);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length) === 2, 'a second lantern placed elsewhere');
  await tapTile(pg, placed.x, placed.y);
  ok(await pg.evaluate(() => LGUI.G.mode) === 'tower' && !(await pg.$eval('#tpMerge', b => b.disabled)), 'tapping a lantern opens its panel with merge ready');
  await click(pg, '#tpMerge'); await wait(80);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length === 1 ? LGUI.G.st.towers[0].g : 0) === placed.g + 2, 'merge button pulls the pair together one more grade up');
  await click(pg, '#tpClose');
  // moving a lantern to an empty tile drops the selection
  const mv = await pg.evaluate(() => { const t = LGUI.G.st.towers[0]; return { x: t.x, y: t.y }; });
  const to = (await freeTiles(pg))[0];
  await tapTile(pg, mv.x, mv.y);
  ok(await pg.evaluate(() => LGUI.G.mode) === 'tower', 'tapping a lantern selects it');
  await tapTile(pg, to[0], to[1]); await wait(60);
  ok(await pg.evaluate(t => { const w = LGUI.G.st.towers[0]; return w.x === t[0] && w.y === t[1]; }, to) && await pg.evaluate(() => LGUI.G.mode === 'main' && !LGUI.G.tId), 'after moving, the lantern is no longer selected');
  // combinations ready right now: a strip on the board, merges in the hand, the field glows
  // (the fixed recipes and legends of rules 12 and older still run in saved adventures and the daily and weekly gardens)
  await pg.evaluate(() => { LGUI.G.st.rules = 12; LGUI.G.readyKey = ''; LGUI.G.combo = null; LGUI.G.dirty = true; });
  const keepTowers = await pg.evaluate(() => JSON.stringify(LGUI.G.st.towers));
  await pg.evaluate(() => { const st = LGUI.G.st; st.towers.length = 0; st.hand = [{ t: 'spark', g: 1, s: 20 }, { t: 'spark', g: 1, s: 20 }]; LGUI.G.hand = -1; LGUI.G.handKey = ''; LGUI.G.dirty = true; });
  await wait(150);
  ok(await pg.$eval('#ready', e => e.classList.contains('on')) && (await pg.$$eval('#ready .rchip', l => l.length)) === 1 && /지금 가능/.test(await text(pg, '#ready')), 'a "ready now" strip shows the combination');
  ok((await pg.$$eval('#hand .hcard.ready', l => l.length)) === 2, 'both hand lanterns in it wear its colour');
  await click(pg, '#ready .rchip'); await wait(120);
  ok(await pg.evaluate(() => LGUI.G.st.hand.length === 1 && LGUI.G.st.hand[0].g === 2 && LGUI.G.st.towers.length === 0), 'one tap on the strip merges two lanterns still in the hand');
  await pg.evaluate(() => { const st = LGUI.G.st; st.hand = [{ t: 'spark', g: 2, s: 40 }, { t: 'needle', g: 1, s: 20 }, { t: 'spark', g: 2, s: 40 }]; LGUI.G.handKey = ''; LGUI.G.dirty = true; });
  await wait(120);
  await click(pg, '#hand .hcard[data-i="0"]'); await wait(80);
  ok((await pg.$$eval('#hand .hcard.mate', l => l.map(e => e.dataset.i))).join() === '2', 'with one picked up, its hand partner glows');
  await click(pg, '#hand .hcard[data-i="2"]'); await wait(120);
  ok(await pg.evaluate(() => { const h = LGUI.G.st.hand; return h.length === 2 && h.some(x => x.t === 'spark' && x.g === 3) && LGUI.G.hand === -1; }), 'tapping one hand lantern and then its twin merges them in the hand');
  { // two quick taps merge: on a field lantern, and on a hand lantern (its twin on the field first, else in the hand)
    const keep = await pg.evaluate(() => JSON.stringify({ t: LGUI.G.st.towers, h: LGUI.G.st.hand }));
    const ft = await freeTiles(pg);
    await pg.evaluate((a, b) => { const st = LGUI.G.st; st.towers.length = 0; st.hand = [{ t: 'frost', g: 1, s: 20 }, { t: 'frost', g: 1, s: 20 }]; LG.place(st, 0, a[0], a[1]); LG.place(st, 0, b[0], b[1]); LGUI.G.handKey = ''; LGUI.G.dirty = true; }, ft[0], ft[5]);
    await tapTile(pg, ft[0][0], ft[0][1]); await tapTile(pg, ft[0][0], ft[0][1]); await wait(120);
    ok(await pg.evaluate(() => LGUI.G.st.towers.length === 1 && LGUI.G.st.towers[0].g === 2), 'two quick taps on a field lantern merge it with its twin');
    await wait(600); if (await pg.evaluate(() => LGUI.G.mode === 'tower')) { await tapTile(pg, ft[0][0], ft[0][1]); await wait(600); }
    await tapTile(pg, ft[0][0], ft[0][1]); await wait(600); await tapTile(pg, ft[0][0], ft[0][1]); await wait(120);
    ok(await pg.evaluate(() => LGUI.G.mode === 'main' && LGUI.G.st.towers.length === 1), 'two slow taps only select and drop the selection, as before');
    await pg.evaluate(() => { const st = LGUI.G.st; st.hand = [{ t: 'needle', g: 1, s: 20 }, { t: 'frost', g: 2, s: 40 }]; LGUI.G.hand = -1; LGUI.G.handKey = ''; LGUI.G.dirty = true; });
    await wait(120);
    const cardAt = i => pg.$eval('#hand .hcard[data-i="' + i + '"]', e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    let c = await cardAt(1); await pg.touchscreen.tap(c[0], c[1]); await wait(60); await pg.touchscreen.tap(c[0], c[1]); await wait(150);
    ok(await pg.evaluate(() => LGUI.G.st.hand.length === 1 && LGUI.G.st.towers.length === 1 && LGUI.G.st.towers[0].g === 3 && LGUI.G.hand === -1), 'two quick taps on a hand lantern drop it onto its twin on the field');
    await pg.evaluate(() => { const st = LGUI.G.st; st.hand = [{ t: 'needle', g: 1, s: 20 }, { t: 'needle', g: 1, s: 20, sh: 1 }]; LGUI.G.hand = -1; LGUI.G.handKey = ''; LGUI.G.dirty = true; });
    await wait(150);
    ok(await pg.$$eval('#hand .hcard.shiny', l => l.length) === 1, 'a sparkle lantern wears a rainbow frame in the hand');
    c = await cardAt(0); await pg.touchscreen.tap(c[0], c[1]); await wait(60); await pg.touchscreen.tap(c[0], c[1]); await wait(150);
    ok(await pg.evaluate(() => { const h = LGUI.G.st.hand; return h.length === 1 && h[0].g === 2 && h[0].sh === 1 && !!LGUI.prog().shiny.needle; }), 'with no twin on the field the hand pair merges, the sparkle stays and goes in the book');
    await pg.evaluate(k => { const o = JSON.parse(k); LGUI.G.st.towers = o.t; LGUI.G.st.hand = o.h; LG.relink(LGUI.G.st); LGUI.G.handKey = ''; LGUI.G.dirty = true; }, keep);
  }
  await pg.evaluate(() => { const st = LGUI.G.st; st.hand = [{ t: 'spark', g: 1, s: 20 }]; LGUI.prog().recipes = {}; LGUI.G.handKey = ''; LGUI.G.dirty = true; });
  await wait(150);
  ok((await pg.$$eval('#ready .rchip.dim canvas.sil', l => l.length)) === 1 && /1\/2/.test(await text(pg, '#ready')), 'a recipe one piece short shows the missing piece as a silhouette, 1/2');
  // a lantern on the field and one in the hand: picking the field one and tapping the hand one combines them
  const ft = (await freeTiles(pg))[0];
  await pg.evaluate(t => { const st = LGUI.G.st; st.hand = [{ t: 'frost', g: 1, s: 20 }, { t: 'spark', g: 1, s: 20 }]; LG.place(st, 1, t[0], t[1]); LGUI.G.handKey = ''; LGUI.G.dirty = true; }, ft);
  await wait(120);
  ok(await pg.evaluate(() => LGUI.readyCombos().some(c => c.res.recipe === 'r-ember')), 'a hand lantern and a field lantern that make a recipe are listed');
  await tapTile(pg, ft[0], ft[1]); await wait(80);
  ok(!(await pg.$eval('#tpMerge', b => b.disabled)) && /→/.test(await text(pg, '#tpMerge')), 'a field lantern with a partner only in the hand can still merge, and the button shows the result');
  await click(pg, '#tpMerge'); await wait(150);
  ok(await pg.evaluate(() => LGUI.G.st.towers.length === 1 && LGUI.G.st.towers[0].type === 'ember' && LGUI.G.st.hand.length === 0), 'merge pulls the hand lantern into the field one');
  await click(pg, '#tpClose');
  await pg.evaluate(t => { const st = LGUI.G.st; st.towers = JSON.parse(t); st.hand = []; LGUI.G.handKey = ''; LGUI.G.dirty = true; LGUI.G.combo = null; }, keepTowers);
  await wait(100);

  // kind upgrades: instant feedback, milestones and a great success can never fail
  await pg.evaluate(() => { LGUI.G.st.gold += 100000; });
  await click(pg, '#bKup'); await wait(120);
  ok(await pg.evaluate(() => LGUI.G.mode) === 'kup' && await pg.$$eval('#kupList .kuprow', l => l.length) >= 1, 'upgrade panel lists the lantern kinds');
  const kType = await pg.$eval('#kupList .kuprow', e => e.dataset.k);
  for (let i = 0; i < 5; i++) { await click(pg, `#kupList .kuprow[data-k="${kType}"] .kc`); await wait(40); }
  const kLv = await pg.evaluate(k => LGUI.G.st.kup[k], kType);
  ok(kLv >= 5, 'five upgrades reach at least Lv5 (' + kLv + ')');
  ok((await text(pg, '#banner')).length > 0, 'an upgrade milestone gets a banner');
  ok((await text(pg, `#kupList .kuprow[data-k="${kType}"] .lv`)).includes(String(kLv)), 'the row shows the new level');
  // reaching Lv10 asks for a pick of three
  for (let i = 0; i < 12 && await pg.evaluate(k => LGUI.G.st.kup[k] < 10, kType); i++) { await click(pg, `#kupList .kuprow[data-k="${kType}"] .kc`); await wait(40); }
  await wait(900);
  ok(await pg.$eval('#pickOv', e => e.classList.contains('on')) && await pg.$$eval('#pickList button', l => l.length) === 3, 'every 10 levels: pick 1 of 3');
  ok(await pg.evaluate(() => LGUI.G.paused && !GameAds.isPlaying()), 'the game waits while you pick');
  await click(pg, '#pickList button'); await wait(120);
  ok(await pg.evaluate(k => LG.kupPicks(LGUI.G.st, k), kType) === 0 && !(await pg.$eval('#pickOv', e => e.classList.contains('on'))), 'the pick is taken and play goes on');
  await click(pg, '#kupClose');

  // calling the first wave
  await click(pg, '#callBtn'); await wait(50);
  ok(await pg.evaluate(() => LGUI.G.st.wave) === 1, 'wave starts');
  await click(pg, '#bSpeed'); await click(pg, '#bSpeed');
  ok((await text(pg, '#bSpeed')) === '3×', 'speed toggles to 3x');
  await wait(3000);
  ok(await pg.evaluate(() => LGUI.G.st.stats.kills) > 0, 'lanterns light up the blots');
  ok(await pg.evaluate(() => GameAds.log.length) === 0, 'no ad break is even asked for during play');

  // Auto is an explicit visible choice after preparing and manually starting the Adventure.
  // Check the OFF default before opting in; do not invert a stale default-on assumption.
  ok(await pg.evaluate(() => LGUI.prog().autoWave === false), 'waves wait for explicit opt-in by default');
  ok(await pg.$eval('#waveAuto', b => b.getAttribute('aria-checked') === 'false' && b.getBoundingClientRect().height >= 44), 'the visible auto switch truthfully starts off');
  await pg.click('#waveAuto');
  await pg.waitForFunction(() => LGUI.prog().autoWave === true && document.getElementById('waveAuto').getAttribute('aria-checked') === 'true');
  ok(await pg.evaluate(() => LGUI.G.st.wave > 0 && LGUI.G.st.towers.length > 0 && LGUI.prog().autoWave === true), 'visible opt-in enables subsequent waves on a prepared board');
  // The switch updates immediately, but the wave indicator is painted on the next game frame.
  await pg.waitForFunction(() => { const b = document.getElementById('callBtn'); return b.classList.contains('autoglow') && getComputedStyle(b, '::before').content !== 'none'; }, { timeout: 5000 });
  ok(await pg.$eval('#callBtn', b => b.classList.contains('autoglow') && getComputedStyle(b, '::before').content !== 'none'), 'auto on: a light runs around the wave button');
  await pg.evaluate(() => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; st.gold += 500; LGUI.G.autoAt = null; });
  await wait(150);
  const w0 = await pg.evaluate(() => LGUI.G.st.wave);
  ok(await pg.$eval('#callBtn', b => b.classList.contains('counting') && /초 뒤 자동/.test(b.textContent) && !b.disabled), 'a countdown shows on the wave button, which still calls at once');
  const h0 = await pg.evaluate(() => LGUI.G.st.hand.length + LGUI.G.st.towers.length);
  await click(pg, '#bSummon'); await wait(80);
  ok(await pg.evaluate(() => LGUI.G.st.hand.length + LGUI.G.st.towers.length) === h0 + 1, 'summoning works during the countdown');
  await pg.waitForFunction(w => LGUI.G.st.wave === w + 1, {timeout:6000}, w0);
  ok(await pg.evaluate(() => LGUI.G.st.wave) === w0 + 1, 'the opted-in next wave comes after its clear-board countdown');
  await click(pg, '#bPause'); await wait(50); await click(pg, '#pAuto'); await click(pg, '#pResume');
  ok(await pg.evaluate(() => LGUI.prog().autoWave === false), 'auto start can be turned off from pause');
  await pg.waitForFunction(() => !document.getElementById('callBtn').classList.contains('autoglow'), {timeout:5000});
  ok(await pg.$eval('#callBtn', b => !b.classList.contains('autoglow')) && await pg.$eval('#pAuto', b => !b.classList.contains('autoglow')), 'auto off: no light on the border');
  await pg.evaluate(() => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; });
  const w1 = await pg.evaluate(() => LGUI.G.st.wave); await wait(2200);
  ok(await pg.evaluate(() => LGUI.G.st.wave) === w1 && !(await pg.$eval('#callBtn', b => b.classList.contains('counting'))), 'with auto off, waves wait for a tap');
  await click(pg, '#bPause'); await wait(50); await click(pg, '#pAuto'); await click(pg, '#pResume');
  ok(await pg.evaluate(() => LGUI.prog().autoWave === true), 'and back on');

  // the next wave's twist and boss waves show before the wave; a boss gets an entrance
  const keepW = await pg.evaluate(() => LGUI.G.st.wave);
  const twN = await pg.evaluate(() => { const st = LGUI.G.st; for (let n = 3; n <= LG.totalWaves(st); n++) if (LG.waveMod(st, n)) return n; return 0; });
  await pg.evaluate(n => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; st.wave = st.rewarded = n - 1; LGUI.G.autoAt = null; LGUI.G.dirty = true; }, twN);
  await wait(200);
  ok(twN > 0 && await pg.evaluate(n => { const c = document.querySelector('#wpList .foe.twist'); return !!c && c.dataset.twist === LG.waveMod(LGUI.G.st, n).id && c.textContent.length > 1; }, twN), 'the next wave\'s twist shows before it comes');
  await pg.evaluate(() => { const st = LGUI.G.st; st.wave = st.rewarded = 4; LGUI.G.autoAt = null; LGUI.G.dirty = true; });
  await wait(200);
  ok((await pg.$eval('#wpList .foe.twist.boss', e => e.textContent).catch(() => '')) === '중간 보스', 'wave 5 is marked as a mini boss wave');
  await click(pg, '#callBtn');
  let bossBanner = '';
  for (let i = 0; i < 40 && !/등장/.test(bossBanner); i++) { await wait(100); bossBanner = await text(pg, '#banner'); }
  ok(/덩치 등장!/.test(bossBanner), 'the mini boss arrives with its own banner: ' + bossBanner);
  await pg.evaluate(w => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; st.wave = st.rewarded = w; st.lives = st.maxLives; LGUI.G.autoAt = null; LGUI.G.dirty = true; }, keepW);

  // a legend: two ★4 specials in the hand show as a legend combination; making it dims the screen for its reveal
  await pg.evaluate(() => { const st = LGUI.G.st; st.hand.push({ t: 'ember', g: 4, s: 0 }, { t: 'swarm', g: 4, s: 0 }); LGUI.G.handKey = ''; LGUI.G.readyKey = ''; LGUI.G.dirty = true; });
  await wait(200);
  ok(await pg.$eval('#ready', b => !!b.querySelector('.rchip.legend')), 'two ★4 specials of a legend recipe show as a legend combination');
  await click(pg, '#ready .rchip.legend'); await wait(600);
  ok(await pg.evaluate(() => document.getElementById('legendOv').classList.contains('on') && LGUI.G.paused && /전설/.test(document.getElementById('lgTier').textContent) && /천둥 사슴/.test(document.getElementById('lgName').textContent) && !!LGUI.prog().legends.storm), 'the legend rises in its own reveal, the game waits, and the book remembers it');
  await wait(800); await click(pg, '#legendOv'); await wait(100);
  ok(await pg.evaluate(() => !document.getElementById('legendOv').classList.contains('on') && !LGUI.G.paused), 'a tap closes the reveal and the game goes on');
  await click(pg, '#bKup'); await wait(150);
  ok(await pg.evaluate(() => !!document.querySelector('#kupList .kuprow.legend[data-l="storm"]') && document.querySelectorAll('#kupList .kuprow.lrec').length >= 3), 'the upgrade panel grows the legend\'s skill and shows the other legends\' parts');
  await pg.evaluate(() => { LGUI.G.st.gold += 5000; });
  await click(pg, '#kupList .kuprow.legend'); await wait(100);
  ok(await pg.evaluate(() => LG.lupLv(LGUI.G.st, 'storm') === 1), 'a legend skill upgrade works');
  await click(pg, '#kupClose'); await wait(80);
  const lgFired = await pg.evaluate(() => {
    const st = LGUI.G.st, i = st.hand.findIndex(h => h.t === 'storm');
    let ok = false;
    for (let y = 0; y < LG.ROWS && !ok; y++) for (let x = 0; x < LG.COLS && !ok; x++) if (LG.canPlace(st, i, x, y) === null && !LG.towerAt(st, x, y)) ok = LG.place(st, i, x, y).ok;
    const tw = st.towers.find(t => t.type === 'storm'); tw.sk = 0.05;
    const e = LG.spawnEnemy(st, 'blot', 0, 5, 2); return ok && !!e;
  });
  let skBanner = '';
  for (let i = 0; i < 30 && !/번개 사슬/.test(skBanner); i++) { await wait(100); skBanner = await text(pg, '#banner'); }
  ok(lgFired && /번개 사슬/.test(skBanner), 'its skill fires with its own banner: ' + skBanner);
  await pg.evaluate(() => { const st = LGUI.G.st; st.towers = st.towers.filter(t => t.type !== 'storm'); st.enemies.length = 0; LGUI.G.dirty = true; });

  // pause, sound, give up needs two taps
  await click(pg, '#bPause'); await wait(50);
  ok(await pg.$eval('#pauseOv', e => e.classList.contains('on')), 'pause overlay');
  const t1 = await pg.evaluate(() => LGUI.G.st.time); await wait(300);
  ok(await pg.evaluate(() => LGUI.G.st.time) === t1, 'paused game does not advance');
  await click(pg, '#pSound');
  ok(await pg.evaluate(() => LGUI.prog().sound) === false, 'sound toggle off (on for a new player)');
  ok(await pg.evaluate(() => { const b = document.getElementById('pMusic'); b.click(); const off = !GameMusic.on(); b.click(); return off && GameMusic.on() && LGUI.prog().sound; }), 'music switch works and brings the sound back');
  await pg.evaluate(() => { if (LGUI.prog().sound) document.getElementById('pSound').click(); });
  await click(pg, '#pSound');
  await click(pg, '#pResume');

  // Check exact save/continue state with automatic advancement intentionally off.
  // The preceding opted-in flow is already tested; an automatic wave can otherwise
  // legitimately advance before pagehide or between Continue and this assertion.
  await pg.click('#waveAuto');
  await pg.waitForFunction(() => LGUI.prog().autoWave === false && LGUI.G.autoAt == null);
  await pg.evaluate(() => { const st = LGUI.G.st; st.queue.length = 0; st.enemies.length = 0; });
  await wait(200);
  const before = await pg.evaluate(() => {
    const snapshot = { w: LGUI.G.st.wave, n: LGUI.G.st.towers.length, k: JSON.stringify(LGUI.G.st.kup) };
    window.dispatchEvent(new Event('pagehide'));
    return snapshot;
  });
  await pg.reload(); await wait(400);
  ok((await text(pg, '#playLabel')) === '이어서 모험', 'the big button says continue after a reload');
  await click(pg, '#btnPlay'); await wait(200);
  ok(await pg.evaluate(b => LGUI.G.st.wave === b.w && LGUI.G.st.towers.length === b.n && JSON.stringify(LGUI.G.st.kup) === b.k, before), 'run restored with lanterns and upgrades');

  // win the stage: everything carries on to the next one
  await pg.evaluate(() => {
    const st = LGUI.G.st; st.rules = 13;
    for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y)) { st.hand.push({ t: 'spark', g: 7, s: 100 }); LG.place(st, st.hand.length - 1, x, y); }
    let g = 0;
    while (!st.result && g++ < 400000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); if (st.events.length > 300) st.events.length = 0; }
  });
  await wait(1500);
  ok(await pg.$eval('#endOv', e => e.classList.contains('on')) && (await text(pg, '#eTitle')).includes('지켰'), 'stage cleared dialog');
  const p1 = await pg.evaluate(() => LGUI.prog());
  ok(p1.bestStage === 0 && p1.run && p1.run.at === 's1-2' && p1.run.rules === 13 && p1.run.chain && p1.run.chain.rb.length === 3 && p1.run.chain.bag.length > 0, 'progress saved and the run carries on to 1-2');
  ok((await pg.$eval('#eNext', b => b.className)) === 'big' && (await text(pg, '#eNext')).includes('1-2'), 'big next-stage button');
  ok(/다음 단계는 등불 심장 \d+개로 시작해요/.test(await text(pg, '#eText')), 'the stage-clear screen says how many hearts the next stage starts with');
  ok(await pg.evaluate(() => GameAds.log.length === 1 && GameAds.log[0].kind === 'next' && GameAds.log[0].playing === false), 'the one ad break request comes between stages, not during play');
  await click(pg, '#eNext'); await wait(250);
  // rules 13: a new recipe is picked before the next stage starts, and it brings one of its parts
  ok(await pg.evaluate(() => document.getElementById('pageOv').classList.contains('on') && LGUI.G.paused && document.querySelectorAll('.wpage').length === 3), 'three recipe pages to pick from');
  await click(pg, '.wpage'); await wait(250);
  ok(await pg.evaluate(() => !document.getElementById('pageOv').classList.contains('on') && !LGUI.G.paused && LG.knownRecipes(LGUI.G.st).length === 4 && LGUI.G.st.pages === null), 'the picked recipe is known and the stage goes on');
  await pg.evaluate(() => { const st = LGUI.G.st, r = LG.knownRecipes(st)[0]; window.__hand = st.hand.splice(0); window.__field = st.towers.splice(0); /* only the two parts, so no other combination lights up */ st.hand.push({ t: r.a, g: 2, s: 0 }, { t: r.b, g: 2, s: 0 }); window.__want = r.out; LGUI.G.handKey = LGUI.G.readyKey = ''; LGUI.G.dirty = true; });
  await wait(200);
  ok(await pg.evaluate(() => !!document.querySelector('#ready .rchip.wonder')), 'two parts at two stars light the wonder chip');
  await click(pg, '#ready .rchip.wonder'); await wait(700);
  ok(await pg.evaluate(() => document.querySelector('#legendOv.wonder.on') && document.getElementById('lgName').textContent.includes(LGI.tower(window.__want).name) && !!LGUI.prog().uniq[window.__want]), 'the wonder shows itself and goes in the book');
  await wait(400); await click(pg, '#legendOv'); await wait(150);
  await pg.evaluate(() => { const st = LGUI.G.st; st.hand.length = 0; st.hand.push(...window.__hand); st.towers.push(...window.__field); LGUI.G.handKey = LGUI.G.readyKey = ''; LGUI.G.dirty = true; });
  ok(await pg.evaluate(() => LGUI.G.st.map === 's1-2' && LGUI.G.st.rules === 13 && LGUI.G.st.chain === 1 && LGUI.G.st.towers.length > 40 && LGUI.G.st.kup && Object.keys(LGUI.G.st.kup).length > 0), 'stage 1-2 starts with every lantern and upgrade carried over, already standing in the garden');

  // lose: light shards, back to 1-1, the shop
  await pg.evaluate(() => { LGUI.G.st.lives = 0; LGUI.G.st.wave = Math.max(3, LGUI.G.st.wave); });
  await wait(1500);
  ok((await text(pg, '#eTitle')) === '모험 끝', 'losing ends the adventure');
  const p2 = await pg.evaluate(() => LGUI.prog()), lostWave = await pg.evaluate(() => LGUI.G.st.wave);
  ok(p2.shards === await pg.evaluate(() => LG.runShards(1)) + lostWave && p2.shards > 0 && p2.run === null, 'light shards paid out (stages cleared + one per wave reached) and the next adventure starts again at 1-1');
  ok((await text(pg, '#eText')).includes('빛 조각') && (await text(pg, '#eText')).includes('웨이브 ' + lostWave + ' 도달 보상'), 'the loss screen shows the shards and the share from the waves held');
  ok(await pg.evaluate(() => GameAds.log.some(l => l.kind === 'death' && !l.playing) && GameAds.log.every(l => !l.playing)), 'every ad break request comes outside play');
  // a loss that pays too little to buy anything (no stage cleared, three waves, empty purse)
  await pg.evaluate(() => { LGUI.prog().shards = 0; LGUI.G.st.chain = 0; LGUI.G.st.wave = 3; LGUI.G.st.result = 'lose'; LGUI.G.ended = false; LGUI.G.st.quit = 1; });
  await pg.evaluate(() => LGUI.endGame()); await wait(200);
  ok(await pg.$eval('#eNext', b => b.style.display !== 'none' && b.className === 'big') && await pg.$eval('#eRetry', b => b.style.display === 'none'), 'with too few shards to buy anything, the big button starts again');
  await click(pg, '#eMaps'); await wait(150);
  await pg.evaluate(() => { LGUI.prog().shards += 100; });
  await pg.evaluate(() => { LGUI.G.st.result = 'lose'; LGUI.G.ended = false; LGUI.G.st.quit = 1; }); // a second loss screen, now with shards to spend
  await pg.evaluate(() => LGUI.endGame()); await wait(200);
  ok(await pg.$eval('#eRetry', b => b.style.display !== 'none' && b.className === 'big'), 'with shards to spend, the big button opens the shop');
  await click(pg, '#eRetry'); await wait(150);
  ok(await pg.$eval('#shop', e => e.classList.contains('on')) && await pg.$$eval('#shopList .shopitem', l => l.length) === 6, 'shop lists the permanent upgrades');
  const sh0 = await pg.evaluate(() => LGUI.prog().shards);
  await click(pg, '#shopList .shopitem .buy'); await wait(100);
  const p3 = await pg.evaluate(() => LGUI.prog());
  ok(p3.meta.pow === 1 && p3.shards === sh0 - 8, 'buying an upgrade spends shards (first level costs 8)');
  await click(pg, '#shopBack'); await wait(150);
  ok((await text(pg, '#playLabel')) === '모험 시작' && (await text(pg, '#trophyText')).includes('1-1'), 'the title shows a fresh start and the best stage as a trophy');
  await click(pg, '#btnPlay'); await wait(200);
  ok(await pg.evaluate(() => LG.stageIndex(LGUI.G.st.map) === 0 && LGUI.G.st.meta.pow === 1), 'the new adventure starts at 1-1 with the permanent upgrade');
  await click(pg, '#bPause'); await click(pg, '#pQuit'); await wait(100);

  // map, codex
  await click(pg, '#btnMap'); await wait(150);
  ok(await pg.$$eval('.snode', l => l.length) === 10 && await pg.$$eval('.snode.done', l => l.length) === 1, 'the map shows the reached stage');
  await click(pg, '#mapsBack');
  await pg.evaluate(() => { const p = LGUI.prog(); p.legends = p.legends || {}; p.legends[LG.LEGEND_ORDER[0]] = 20261218; });
  await click(pg, '#btnGuide'); await wait(150);
  const guide = await text(pg, '#guideList');
  ok(guide.includes('처음 얻은 날 2026년 12월 18일'), 'the codex shows the day a legend was first found');
  await pg.evaluate(() => { delete LGUI.prog().legends[LG.LEGEND_ORDER[0]]; });
  ok(guide.includes('???') || guide.includes('아직 모르는'), 'recipes stay hidden until found');
  ok(await pg.$$eval('#guideList .gitem', l => l.length) >= 20, 'codex lists lanterns, recipes and foes');
  // Later unseeded summons may discover another sparkle; the book must match
  // the actual collected kinds, including the explicitly seeded needle fixture.
  const knownShiny = await pg.evaluate(() => { const types = [...new Set(LG.TOWER_ORDER.concat(LG.RECIPES.map(r => r.out), LG.LEGEND_ORDER))]; return types.filter(k => LGUI.prog().shiny[k]).length; });
  ok(knownShiny >= 1 && await pg.evaluate(() => !!LGUI.prog().shiny.needle) && /도감 \d+ \/ \d+/.test(await text(pg, '#guideList .bookbar')) && new RegExp('반짝이 ' + knownShiny + '/\\d+').test(await text(pg, '#guideList .bookbar')) && await pg.$$eval('#guideList .scell.got', l => l.length) === knownShiny, 'the book shows the actual collected sparkle count on top');
  await click(pg, '#guideBack');
  ok(/\d+\/\d+/.test(await text(pg, '#guideInfo')) && /챕터를 깰 때마다/.test(await text(pg, '#decoText')), 'the title counts the book and explains garden decorations');

  // language toggle: everything changes and the choice is shared with the hub
  await click(pg, '#btnLang'); await wait(150);
  ok(await pg.evaluate(() => document.documentElement.lang === 'en' && localStorage.getItem('gamebox:lang') === 'en'), 'language toggle switches to English and remembers it');
  ok((await text(pg, '#playLabel')) === 'Continue' && (await text(pg, '.logo')).length > 0, 'title texts are English');
  ok(!/[가-힣]/.test(await pg.evaluate(() => { const s = document.getElementById('title').cloneNode(true); s.querySelector('#btnLang').remove(); return s.textContent; })), 'no Korean left on the English title screen (the toggle says 한 to switch back)');
  await click(pg, '#btnGuide'); await wait(150);
  ok(!/[가-힣]/.test(await text(pg, '#guideList')), 'no Korean left in the English codex');
  await click(pg, '#guideBack');
  await click(pg, '#btnLang'); await wait(100);
  ok(await pg.evaluate(() => document.documentElement.lang) === 'ko', 'and back to Korean');

  // beating a chapter boss adds a garden decoration, shown on the stage-clear screen and in the title picture
  await pg.evaluate(() => { LGUI.startGame(LG.createGame('s1-10', { seed: 3, rules: 8 })); });
  await wait(150);
  await pg.evaluate(() => { LGUI.G.st.result = 'win'; LGUI.endGame(); });
  await wait(200);
  ok(/새 장식/.test(await text(pg, '#eUnlock')) && /꽃밭/.test(await text(pg, '#eUnlock')) && await pg.$$eval('#eUnlock .decoNew canvas', l => l.length) === 1, 'a chapter boss win shows the new garden decoration');
  await click(pg, '#treasure button'); await wait(50);   // the chapter's present comes first; then the way out opens
  await pg.evaluate(() => { LGUI.prog().run = null; });
  await click(pg, '#eMaps'); await wait(200);
  ok(/정원 장식 1개/.test(await text(pg, '#decoText')), 'the title counts one decoration');
  await pg.evaluate(() => { const p = LGUI.prog(); delete p.cleared['s1-10']; delete p.stars['s1-10']; p.bestStage = 0; }); // the checks below expect only 1-1 cleared
  ok(await pg.evaluate(() => [...document.querySelectorAll('#title .mode b, #title .mode i')].every(e => !e.offsetParent || e.scrollWidth <= e.clientWidth + 1)), 'no title tile cuts its name or note');

  // round 2 phone check: the boss's health is in the wave chip (not over the garden), top buttons are 40px,
  // and the next-wave chips all fit on a phone
  await pg.evaluate(() => { LGUI.startStage('s4-9', { n: 5, gold: 500, lives: 20, bag: [] }); LGUI.G.tut = -1; if (LGUI.G.st.pages) document.querySelector('.wpage').click(); });
  await wait(200);
  await pg.evaluate(() => { const st = LGUI.G.st; st.wave = LG.totalWaves(st) - 2; LGUI.G.dirty = true; });
  await wait(200);
  ok(await pg.evaluate(() => { const l = document.getElementById('wpList'); return l.scrollWidth <= l.clientWidth + 1 && l.children.length >= 2; }), 'the next-wave chips fit on a phone screen (extra kinds fold into +N)');
  ok(await pg.evaluate(() => ['bSpeed', 'bSound', 'bPause'].every(id => { const b = document.getElementById(id).getBoundingClientRect(); return b.width >= 40 && b.height >= 40; })), 'speed, sound and pause are at least 40px');
  await pg.evaluate(() => { LGUI.startStage('s1-10', { n: 9, gold: 500, lives: 20, bag: [] }); LGUI.G.tut = -1; if (LGUI.G.st.pages) document.querySelector('.wpage').click(); });
  await wait(150);
  await pg.evaluate(() => { const st = LGUI.G.st; st.wave = LG.totalWaves(st) - 1; st.queue.length = 0; st.enemies.length = 0; LG.callWave(st); });
  for (let i = 0; i < 80 && !(await pg.evaluate(() => LGUI.G.st.enemies.some(e => LG.ENEMIES[e.type].boss))); i++) await wait(100);
  await pg.evaluate(() => { LGUI.G.st.enemies.forEach(e => { if (LG.ENEMIES[e.type].boss) e.hp = e.maxHp * 0.5; }); });
  await wait(200);
  ok(await pg.$eval('#hWave', h => h.classList.contains('boss') && /50%/.test(h.textContent) && h.getBoundingClientRect().right <= document.getElementById('bSpeed').getBoundingClientRect().left), 'a boss shows its health in the wave chip above the garden: ' + await text(pg, '#hWave'));
  await pg.evaluate(() => { LGUI.G.st.enemies.length = 0; LGUI.G.st.queue.length = 0; });
  await wait(150);
  ok(await pg.$eval('#hWave', h => !h.classList.contains('boss')), 'the wave chip goes back once the boss is gone');
  await pg.evaluate(() => { LGUI.G.st.quit = 1; LGUI.G.st.result = 'lose'; LGUI.prog().run = null; LGUI.prog().shards = 0; });
  await wait(300);
  await click(pg, '#eMaps'); await wait(200);

  // today's map, a share code, a friend's code
  ok(await pg.$eval('#btnDaily', b => !b.disabled), "today's map opens after the first stage");
  await click(pg, '#btnDaily'); await wait(200);
  const dInfo = await pg.evaluate(() => ({ d: LGUI.G.st.daily, k: LG.dayKey(), r: LGUI.G.st.rules, m: LGUI.G.st.map }));
  ok(dInfo.d === dInfo.k && dInfo.r === 9 && dInfo.m === 'g' + dInfo.k, "today's run is today's own map with random lanterns");
  await pg.evaluate(() => { const st = LGUI.G.st; st.gold = 9999; LG.summon(st); LG.summon(st); LG.callWave(st); });
  await wait(300);
  await pg.evaluate(() => { LGUI.G.st.lives = 0; }); await wait(1500);
  ok(await pg.$eval('#eShare', b => b.style.display !== 'none'), 'share button after the daily run');
  const shared = await pg.evaluate(() => LGUI.G.share || '');
  ok(/#v=LG8-d\d{8}-\d+-/.test(shared), 'share text carries a check link');
  const code = shared.split('#v=')[1].split(/\s/)[0];
  await pg.goto(FILE + '#v=' + code); await wait(1200);
  ok((await text(pg, '#vOut')).includes('진짜'), 'a friend code re-simulates the run');
  ok(await pg.$eval('#vPlay', b => b.style.display !== 'none'), 'a friend code offers the same run as a challenge');
  for (const f of ['share-20261218.txt', 'share-lg3-daily-20261218.txt', 'share-lg2-weekly-202651.txt']) {
    const fx = fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8').trim();
    await pg.goto(FILE + '#v=' + fx); await wait(1200);
    ok((await text(pg, '#vOut')).includes('진짜'), 'an old friend code still checks out: ' + f);
  }

  // the golden run replays to the same bits in the browser as in Node
  const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden-lg6.json'), 'utf8'));
  const gb = await pg.evaluate(c => { const r = LG.replayShare(c); return { score: r.score, wave: r.st.wave, fp: LG.fingerprint(r.st), bits: [LG.dpow(1.22, 50), LG.dpow(17.3, 0.3), LG.dexp(-3.7), LG.dlog(1234.5), LG.datan2(-2, 3)] }; }, golden.code);
  ok(gb.score === golden.score && gb.wave === golden.wave, 'golden run: same score and wave in the browser');
  ok(gb.fp === golden.fp, 'golden run: same state fingerprint in the browser (' + gb.fp + ')');
  ok(JSON.stringify(gb.bits) === JSON.stringify([20796.561452884667, 2.351872808254736, 0.02472352647033939, 7.118421308785234, -0.5880026035475675]), 'portable math: same bits in the browser');

  // backups and old saves
  const backup = await pg.evaluate(() => LGS.makeBackup(k => localStorage.getItem(k)));
  await pg.evaluate(() => { localStorage.removeItem(LGS.KEY); LGS.RUN_KEYS.forEach(k=>localStorage.removeItem(k)); }); await pg.goto(FILE); await wait(300);
  ok(await pg.evaluate(() => LGUI.prog().bestStage) === -1, 'storage cleared');
  await pg.evaluate(t => LGUI.importBackup(t), backup); await wait(100);
  ok(await pg.evaluate(() => LGUI.prog().bestStage === 0 && LGUI.prog().meta.pow === 1), 'backup brings the progress back');
  const v1 = fs.readFileSync(path.join(__dirname, 'fixtures', 'save-v1.json'), 'utf8');
  await pg.evaluate(t => localStorage.setItem('lantern-garden:v1', t), v1); await pg.reload(); await wait(300);
  ok(await pg.evaluate(() => LGUI.prog().schema === LGS.SCHEMA && LGUI.prog().stars[1] === 2 && LGUI.prog().bestStage >= 0), 'a launch-version save loads, and its cleared maps count');
  await click(pg, '#btnSettings'); await click(pg, '#sBackup'); await wait(100);
  await click(pg, '#bCopy'); await wait(100);
  ok((await pg.$eval('#bText', e => e.value)).includes('"app": "lantern-garden"'), 'backup text shown for copying');
  await click(pg, '#bClose');
  // a huge save still draws
  await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('lantern-garden:v1')); p.shards = 1e300; p.meta = { pow: 1e12 }; p.bestStage = 1e9; localStorage.setItem('lantern-garden:v1', JSON.stringify(p)); });
  await pg.reload(); await wait(300);
  ok(/[0-9]/.test(await text(pg, '#shardText')) && !/NaN|undefined/.test(await text(pg, '#trophyText')), 'huge numbers on the title stay readable');
  await pg.close();

  // ---------------------------------------------------------------- seasons from ../season.js (optional)
  const plain = await page({ width: 390, height: 844 }, ['ko']);
  await plain.goto(FILE); await wait(300);
  ok(await plain.evaluate(() => !!window.GameSeason === !document.getElementById('seaChip').hidden), 'the season chip shows only when the calendar file is there');
  await plain.close();
  const sp = await page({ width: 390, height: 844, isMobile: true, hasTouch: true }, ['ko']);
  await sp.evaluateOnNewDocument(() => {
    const s = { id: 'lights', key: 'lights-2026', kind: 'festival', season: 'winter', seasonKey: 'winter-2026', nameKo: '겨울 불빛 축제', nameEn: 'Winter Lights',
      palette: { accent: '#e0483e' }, modifier: { id: 'lights', stat: 'gold', mult: 1.2, ko: '반짝이는 선물: 금화 +20%', en: 'Twinkling gifts: +20% gold' }, daysLeft: 7 };
    const stub = { version: 1, current: () => s }; Object.defineProperty(window, 'GameSeason', { get: () => stub, set: () => {}, configurable: true });
  });
  await sp.goto(FILE); await wait(300);
  ok(await sp.$eval('#seaChip', e => !e.hidden && e.innerText.includes('겨울 불빛 축제') && e.innerText.includes('금화 +20%') && e.innerText.includes('7일 남음')), 'season chip: name, gift and days left (same count as the hub)');
  await sp.evaluate(() => LGUI.startStage(LG.stageAt(0), null)); await wait(150);
  ok(await sp.evaluate(() => LGUI.G.st.sea && LGUI.G.st.sea.stat === 'gold' && LGUI.G.st.sea.mult === 1.2 && LGUI.G.st.sea.key === 'winter-2026'), 'the adventure takes the season gift');
  const multi = await sp.evaluate(async () => {
    const st = LGUI.G.st; LGUI.G.tut = -1; st.gold = 1e7; st.hand.length = 0; LGUI.G.dirty = true;
    await new Promise(r => setTimeout(r, 120));
    const label = document.getElementById('s10n').textContent, on = !document.getElementById('bSummon10').disabled;
    const h0 = st.hand.length + st.towers.length; document.getElementById('bSummon10').click();
    await new Promise(r => setTimeout(r, 400)); const mid = st.hand.length + st.towers.length;
    await new Promise(r => setTimeout(r, 1500));
    return { label, on, mid: mid - h0, all: st.hand.length + st.towers.length - h0 };
  });
  ok(multi.on && multi.label === '×10' && multi.mid > 0 && multi.mid < 10 && multi.all === 10, 'ten summons crack one by one: ' + JSON.stringify(multi));
  const gauge = await sp.evaluate(async () => {
    const st = LGUI.G.st, el = document.getElementById('lgGauge'); const before = el.hidden;
    st.chain = 99; st.lpity = 600; LGUI.G.dirty = true; await new Promise(r => setTimeout(r, 120));
    return { before, shown: !el.hidden, near: el.classList.contains('near'), f: +getComputedStyle(el).getPropertyValue('--f'), text: document.getElementById('pityText').textContent };
  });
  ok(gauge.before && gauge.shown && gauge.near && gauge.f === 1 && gauge.text.includes('전설 100%'), 'the legend gauge shows once legends open and shines near the top: ' + JSON.stringify(gauge));
  await sp.evaluate(() => { const st = LGUI.G.st; st.chain = 0; st.lpity = 0; });
  const praise = await sp.evaluate(() => {
    const r = LGUI.G.r, n0 = r.texts.length;
    r.events([{ k: 'kill', x: 3, y: 3, type: LG.ENEMY_ORDER ? LG.ENEMY_ORDER[0] : Object.keys(LG.ENEMIES)[0], gold: 1, r: 0.3, near: true, tw: 0 }], null);
    const near = r.texts.slice(n0).some(x => x.s === '아슬아슬!');
    const tw = LGUI.G.st.towers[0] || { id: 7, cx: 2, cy: 2 };
    r.setSpot(tw.id, tw.cx, tw.cy);
    return { near, spot: r.spot === tw.id && r.texts.some(x => x.s === '명당!') };
  });
  ok(praise.near && praise.spot, 'close calls and the best spot get their praise');
  const luckyBanner = await sp.evaluate(async () => {
    const st = LGUI.G.st;
    st.meta = Object.assign({}, st.meta || {}, { lucky: 1e9 }); st.gold = 1e9; st.summons = 20;
    let seen = '';
    for (let i = 0; i < 40 && !seen; i++) { st.hand.length = 0; LGUI.doSummon(); await new Promise(r => setTimeout(r, 60)); const b = document.getElementById('banner').textContent; if (b.includes('대박')) seen = b; }
    return seen;
  });
  ok(/대박 소환!.*★\d/.test(luckyBanner), 'a lucky summon gets its own banner: ' + luckyBanner);
  await sp.evaluate(() => { LGUI.G.st.lives = 0; }); await wait(1300);
  await sp.$eval('#eMaps', b => b.click()); await wait(150);
  ok(await sp.$eval('#seaMore', e => e.textContent.includes('이번 계절 최고')), 'the season keeps its own best');
  ok(await sp.evaluate(() => !LG.dailyGame(20261218, 6).sea), "today's map has no season gift");
  await sp.close();

  // ---------------------------------------------------------------- an English browser
  const en = await page({ width: 390, height: 844, isMobile: true, hasTouch: true }, ['en-US', 'en']);
  await en.goto(FILE); await wait(200);
  await en.evaluate(() => localStorage.clear()); await en.reload(); await wait(300);
  ok(await en.evaluate(() => document.documentElement.lang) === 'en' && (await text(en, '#playLabel')) === 'Start Adventure', 'an English browser gets English');
  await click(en, '#btnPlay'); await wait(200);
  await en.evaluate(() => { LGUI.G.st.gold = 9999; LGUI.doSummon(); });
  await click(en, '#bKup'); await wait(100);
  ok(!/[가-힣]/.test(await en.evaluate(() => document.getElementById('game').innerText)), 'no Korean on the English game screen');
  await en.close();

  // The action rail sits beside the map on wide and landscape screens, below it on portrait phones.
  for (const vp of [
    { width: 1280, height: 800 },
    { width: 390, height: 664, isMobile: true, hasTouch: true },
    { width: 360, height: 640, isMobile: true, hasTouch: true },
    { width: 320, height: 568, isMobile: true, hasTouch: true },
    { width: 700, height: 390, isMobile: true, hasTouch: true }
  ]) {
    const p2 = await page(vp, ['ko']);
    await p2.goto(FILE); await wait(200);
    await p2.evaluate(() => LGUI.startStage(LG.stageAt(13), null)); await wait(200);
    const r = await p2.evaluate(() => {
      const rect = id => document.getElementById(id).getBoundingClientRect();
      const b = rect('board'), rail = rect('bottom');
      const fits = r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      const separated = b.bottom <= rail.top + 1 || b.right <= rail.left + 1;
      const actions = ['bSpeed', 'bSound', 'bPause', 'bSummon', 'bSummon10', 'bKup', 'callBtn'].map(rect);
      return {
        T: LGUI.G.r.T,
        ok: separated && b.top >= 40 && fits(b) && fits(rail),
        taps: actions.every(r => fits(r) && r.width >= 43.5 && r.height >= 43.5),
        seen: actions.map(r => [r.left, r.top, r.width, r.height].map(Math.round).join()).join(' ') + ' rail ' + Math.round(rail.top) + '-' + Math.round(rail.bottom) + ' ' + [...document.querySelectorAll('#mainPanel > *')].map(e => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().height)).join(' ')
      };
    });
    ok(r.ok && r.T >= 18, `layout ${vp.width}x${vp.height}: tile ${r.T}px without panel overlap`);
    ok(r.taps, `layout ${vp.width}x${vp.height}: all seven actions fit 44px touch targets${r.taps ? '' : ' ' + r.seen}`);
    if (await p2.$eval('#waveNotes', e => getComputedStyle(e).display !== 'none')) {
      await p2.click('#waveNotes summary');
      const notes = await p2.evaluate(() => { const ids = [['nextGoal','waveGoalCopy'],['seasonResource','waveSeasonCopy'],['terrainNote','waveTerrainCopy']]; return document.getElementById('waveNotes').open && ids.every(([a,b]) => { const source=document.getElementById(a), copy=document.getElementById(b); return source.textContent===copy.textContent && copy.hidden===(source.hidden || !source.textContent); }); });
      ok(notes, `layout ${vp.width}x${vp.height}: actual goal, season and terrain notes remain accessible`);
      await p2.click('#waveNotes summary');
    }
    const tl = await p2.evaluate(() => { LGUI.G.st.lives = 0; return true; });
    await wait(1200);
    await p2.$eval('#eMaps', b => b.click()); await wait(150);
    const fitsTitle = await p2.evaluate(() => { const b = document.getElementById('btnPlay').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; });
    ok(tl && fitsTitle, `layout ${vp.width}x${vp.height}: the play button is on screen`);
    await p2.close();
  }

  // Linked screens and browser storage: no mid-adventure version jump after a release.
  for (const older of [8, 9, 10, 11]) {
    const a = await page({ width: 390, height: 844, deviceScaleFactor: 1 }, ['en-US']);
    const b = await page({ width: 390, height: 844, deviceScaleFactor: 1 }, ['en-US']);
    await a.goto(FILE); await b.goto(FILE);
    // Chrome pauses requestAnimationFrame on background pages; leave b open but exercise the win on a.
    await a.bringToFront();
    await a.evaluate(version => {
      const st = LG.createGame('s1-4', { seed: 41, rules: version, chain: { n: 3, gold: 130, lives: 14, bag: [] } });
      st.adv = 1;
      const p = LGS.defaults(); p.run = { at: 's1-4', chain: { n: 3, bag: [] }, rules: version >= 10 ? version : 9 };
      LGS.RUN_KEYS.forEach(k=>localStorage.removeItem(k)); // isolated old-version fixture, not a conflicting live save
      localStorage.setItem(LGS.KEY, JSON.stringify(p)); localStorage.setItem(LGS.RUN_KEY, LG.serialize(st));
    }, older);
    await click(a, '#btnPlay');
    ok(await a.evaluate(version => LGUI.G.st.rules === version && LGUI.G.st.map === 's1-4', older), 'active saved rules ' + older + ' stay pinned when Continue is pressed');
    await a.evaluate(() => { LGUI.G.st.result = 'win'; });
    await a.waitForSelector('#endOv.on #eNext', { visible: true });
    ok(await a.evaluate(version => JSON.parse(localStorage.getItem(LGS.KEY)).run.rules === version, older), 'stage-clear dialog saves rules ' + older + ' for the next stage');
    // The second page has never reloaded its in-memory title/progress since the win.
    await click(b, '#btnPlay');
    ok(await b.evaluate(version => LGUI.G.st.map === 's1-5' && LGUI.G.st.rules === version, older), 'another open title resumes next stage on rules ' + older);
    await click(a, '#eNext');
    ok(await a.evaluate(version => LGUI.G.st.map === 's1-5' && LGUI.G.st.rules === version, older), 'next-stage button keeps rules ' + older);
    await a.close(); await b.close();
  }
  const legacy = await page({ width: 390, height: 844, deviceScaleFactor: 1 }, ['en-US']);
  await legacy.goto(FILE);
  await legacy.evaluate(() => {
    const p = LGS.defaults(); p.run = { at: 's1-5', chain: { n: 4, gold: 99, lives: 9, bag: [] } };
    localStorage.setItem(LGS.KEY, JSON.stringify(p)); LGS.RUN_KEYS.forEach(k=>localStorage.removeItem(k));
  });
  await click(legacy, '#btnPlay');
  ok(await legacy.evaluate(() => LGUI.G.st.map === 's1-5' && LGUI.G.st.rules === 9), 'old between-stage progress without a version continues on rules 9');
  await legacy.close();
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
