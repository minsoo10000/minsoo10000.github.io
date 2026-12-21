// The CrazyGames build (node tools/build.js --crazygames): what the page holds, and the game booted against a fake
// CrazyGames SDK in a small fake page (no browser, no packages). node tests/crazygames.test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const B = require('../tools/build.js');
const cgb = require('../../crazygames/cg-build.js');
let pass = 0, fail = 0;
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
async function test(name, f) { try { await f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e && e.stack || e); } }
const tick = () => new Promise(r => setImmediate(r));

const html = B.buildCrazyGames(null);
const live = B.build();
const GAME = (() => { const a = html.indexOf('<script type="text/plain" id="cg-game">') + '<script type="text/plain" id="cg-game">'.length; return html.slice(a, html.indexOf('</script>', a)); })();
const CORE = (() => { const end = html.indexOf('\nCG.start();</script>'); return html.slice(html.lastIndexOf('<script>', end) + 8, end); })();
const SEASON = fs.readFileSync(path.join(__dirname, '..', '..', 'season.js'), 'utf8');

// ---------------------------------------------------------------- a fake page and a fake CrazyGames SDK
function world(opts) {
  opts = opts || {};
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  let fakeNow = opts.now || Date.UTC(2026, 11, 18, 3, 0, 0);
  class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(fakeNow); } static now() { return fakeNow; } }
  const timers = [];
  let ctx = null;
  function el(id) {
    const o = { id, style: {}, dataset: {}, className: '', children: [], listeners: {}, parentNode: null, attrs: {},
      classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {},
      appendChild(c) { c.parentNode = this; this.children.push(c); if (c.id === 'script' && c.text) vm.runInContext(c.text, ctx); return c; },
      removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; },
      setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return k.startsWith('data-') ? (this.dataset[k.slice(5)] ?? null) : (this.attrs[k] ?? null); },
      click() { (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
      closest() { return null; }, querySelectorAll() { return []; }, innerHTML: '', textContent: '', value: '', checked: false, offsetWidth: 10, disabled: false };
    return o;
  }
  const E = {}; ids.forEach(i => E[i] = el(i));
  const gameSrc = el('cg-game'); gameSrc.textContent = GAME;
  const hudDetail = el('hudDetail');
  const body = el('body');
  const doc = { getElementById: i => i === 'cg-game' ? gameSrc : (E[i] || (E[i] = el(i))), createElement: t => el(t),
    querySelector: q => q === '.hudDetail' ? hudDetail : null,
    querySelectorAll: () => [], addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {}, body, documentElement: el('html'), hidden: false };
  const ls = new Map(), data = new Map(), calls = [], adQueue = [];
  const win = { document: doc, localStorage: { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) },
    location: { hash: '', pathname: '/', href: 'https://example.invalid/', protocol: 'https:', hostname: 'example.invalid' }, navigator: {},
    setTimeout: (f, ms) => { timers.push({ f, ms: ms || 0 }); return timers.length; }, clearTimeout() {}, addEventListener() {}, console, Math, Date: FDate, JSON, Object, Array, String, Number, Promise, Error, Map, Set };
  win.window = win; win.self = win; win.top = win;
  if (opts.sdk !== false) {
    win.CrazyGames = { SDK: {
      environment: opts.env || 'crazygames',
      init: () => { calls.push('init'); return Promise.resolve(); },
      game: { settings: { muteAudio: false }, gameplayStart: () => calls.push('gameplayStart'), gameplayStop: () => calls.push('gameplayStop'),
        loadingStart: () => calls.push('loadingStart'), loadingStop: () => calls.push('loadingStop'), happytime: () => calls.push('happytime'),
        addSettingsChangeListener() {} },
      ad: { requestAd: (type, cb) => { calls.push('requestAd:' + type); adQueue.push(cb); }, hasAdblock: () => Promise.resolve(!!opts.adblock) },
      data: { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k), clear: () => data.clear() },
      user: { systemInfo: { locale: opts.locale || 'en-US', device: { type: 'desktop' } } }
    } };
  }
  ctx = vm.createContext(win);
  vm.runInContext(SEASON, ctx);
  vm.runInContext(CORE, ctx);
  const w = { win, E, ls, data, calls, adQueue, timers, hudDetail,
    get now() { return fakeNow; }, set now(v) { fakeNow = v; },
    flush0() { const due = timers.filter(x => x.ms === 0); due.forEach(x => { timers.splice(timers.indexOf(x), 1); x.f(); }); },
    on: id => E[id].classList.contains('on'),
    ads: type => calls.filter(c => c === 'requestAd:' + type).length };
  let ts = 1000;
  w.play = sec => { for (let i = 0; i < sec * 10; i++) { ts += 100; fakeNow += 100; w.win.IAUI.loop(ts); } };
  w.boot = async () => { win.CG.start(); for (let i = 0; i < 5; i++) await tick(); w.flush0(); for (let i = 0; i < 3; i++) await tick(); w.U = win.IAUI; return w; };
  return w;
}
const btn = data => ({ dataset: data, getAttribute(k) { return k.startsWith('data-') ? (data[k.slice(5)] ?? null) : null; } });
const text = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// a player with some history: started a while ago and has passed a few stages
async function veteran(opts) {
  const w = await world(opts).boot();
  w.U.act('start', btn({})); w.play(240);
  ok(w.U.d().best >= 2, 'four minutes of play pass two stages (best ' + w.U.d().best + ')');
  return w;
}
function comeBackAfter(w, ms) { w.now += ms; w.U.comeBack(); ok(w.on('ovAway'), 'the away chest shows'); w.U.act('openChest', btn({})); return w.E.awayBody.innerHTML; }

(async () => {
  // ---------------------------------------------------------------- the page
  await test('page: passes the CrazyGames check, SDK once, nothing from github.io (AdSense, Game Box links, ../ files)', () => {
    ok(cgb.check(html));
    ok((html.match(/sdk\.crazygames\.com\/crazygames-sdk-v3\.js/g) || []).length === 1, 'SDK tag once');
    ok(!/googlesyndication|adsbygoogle|pagead2|ads-config/.test(html), 'no AdSense');
    ok(!/gamebox-nav"|href="\/games\//.test(html), 'no Game Box links');
    ok(!/src="\.\.\//.test(html), 'no ../ scripts');
    ok(!/requestFullscreen|serviceWorker\.register/.test(html), 'no own fullscreen button or service worker');
    ok(/<title>Campfire Company<\/title>/.test(html), 'English title');
    ok(/GameSeason/.test(html), 'season.js is inside the page');
    ok(!/작은 게임 상자 — ad breaks/.test(GAME), 'ads.js is left out (cg-core provides GameAds)');
    ok(html.length < 1.5e6, 'page ' + (html.length / 1024).toFixed(0) + ' KB');
  });
  await test('page: the github.io build is unchanged by the CrazyGames build (still ads.js, ../ads-config.js, Game Box link)', () => {
    ok(live === fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), 'index.html up to date');
    ok(live.includes('<script src="../ads-config.js"></script>') && live.includes('<script src="../season.js"></script>'));
    ok(/href="\/games\/"/.test(live) && !/crazygames-sdk/.test(live) && !/cg-core|window\.CG\b/.test(live.replace(/root\.CG/g, '')));
  });

  // ---------------------------------------------------------------- boot, landing, gameplay start/stop, storage, language
  await test('boot: SDK init first, English from the locale, one tap from the title into play, saves in SDK data only', async () => {
    const w = await world().boot();
    ok(w.U, 'game booted'); ok(w.calls[0] === 'init' && w.calls.includes('loadingStart') && w.calls.includes('loadingStop'), w.calls.join());
    ok(w.data.get('gamebox:lang') === 'en' && /Campfire Company/.test(w.win.document.title || ''), 'English');
    ok(w.on('ovTitle') && !w.calls.includes('gameplayStart'), 'title first, not counted as play');
    w.U.act('start', btn({}));
    ok(!w.U.open() && w.calls[w.calls.length - 1] === 'gameplayStart', 'one tap: playing ' + w.calls.join());
    w.play(30);
    ok(w.U.d().kills > 0, 'the party fights');
    ok(w.data.has('idle-adventure:v2') && JSON.parse(w.data.get('idle-adventure:v2')).started, 'save in SDK data');
    ok(w.ls.size === 0, 'nothing in plain localStorage: ' + [...w.ls.keys()]);
    w.U.openSheet('party'); ok(w.calls[w.calls.length - 1] === 'gameplayStop', 'a sheet stops gameplay');
    w.U.act('close', btn({})); ok(w.calls[w.calls.length - 1] === 'gameplayStart', 'closing it starts it again');
    w.U.act('lobby', btn({})); ok(w.calls[w.calls.length - 1] === 'gameplayStop', 'title stops it');
  });
  await test('boot: Korean locale gives Korean; no SDK at all still runs on localStorage with no ad offers', async () => {
    const k = await world({ locale: 'ko-KR' }).boot(); ok(k.data.get('gamebox:lang') === 'ko');
    const n = await world({ sdk: false }).boot(); ok(n.U && n.ls.has('gamebox:lang'), 'plain storage');
    n.U.act('start', btn({})); n.play(10); ok(n.ls.has('idle-adventure:v2'));
    n.U.openSheet('camp'); ok(!/cgBoost/.test(n.E.sheetBody.innerHTML), 'no offer without the SDK');
  });

  // ---------------------------------------------------------------- midgame breaks
  await test('midgame: none for a brand-new player (first 3 minutes / 2 stages) or in the first minute after opening', async () => {
    const w = await world().boot();
    w.U.act('start', btn({})); w.play(40);
    w.U.act('doneOk', btn({ kind: 'home' })); ok(w.ads('midgame') === 0, 'new player protected');
    ok(w.win.GameAds.log.length === 0, 'not even asked');
    // an old save opened again: the first minute is still quiet
    const old = world(); old.data.set('idle-adventure:v2', w.data.get('idle-adventure:v2')); old.now = w.now + 3600e3;
    await old.boot(); const d = old.U.d(); d.best = Math.max(d.best, 5);
    old.U.act('doneOk', btn({ kind: 'home' })); ok(old.ads('midgame') === 0, 'first minute after opening');
  });
  await test('midgame: at a result panel later on, asked before play resumes, and the fight waits while the ad is up', async () => {
    const w = await veteran();
    const d = w.U.d(), kills = d.kills;
    w.U.act('doneOk', btn({ kind: 'home' }));
    ok(w.ads('midgame') === 1, 'break asked: ' + w.calls.slice(-4));
    ok(w.win.GameAds.busy(), 'ad screen up');
    w.play(20); ok(d.kills === kills, 'nothing moves under the ad (' + kills + ' -> ' + d.kills + ')');
    const cb = w.adQueue.pop(); cb.adStarted(); w.play(20); ok(d.kills === kills, 'still while it plays');
    cb.adFinished(); ok(!w.win.GameAds.busy());
    // play is on screen again unless a new companion's card came up behind the ad
    const gp = w.calls.filter(c => /^gameplay/.test(c));
    ok(gp[gp.length - 1] === (w.U.open() ? 'gameplayStop' : 'gameplayStart'), 'gameplay state after the ad: ' + w.calls.slice(-3) + ' open ' + w.U.open());
    if (w.U.open()) { w.U.act('close', btn({})); ok(w.calls[w.calls.length - 1] === 'gameplayStart'); }
    w.play(20); ok(d.kills > kills, 'and the fight goes on');
  });
  await test('midgame: a first boss win is a break later on (fight held still), a happy moment for a new player', async () => {
    const boss = w => { w.U.G().ev.push({ k: 'clear', first: true, boss: true, embers: 1, loot: [], n: 11 }); w.U._drain(); };
    const n = await world().boot(); n.U.act('start', btn({})); n.play(20);
    boss(n); ok(n.ads('midgame') === 0 && n.calls.includes('happytime'), 'new player: no ad, happytime ' + n.calls.slice(-3));
    const w = await veteran(); for (let i = 0; i < 20 && w.U.open(); i++) w.U.act('close', btn({}));
    const d = w.U.d(), k = d.kills;
    boss(w); ok(w.ads('midgame') === 1, 'break asked ' + w.U.open() + ' ' + JSON.stringify(w.win.GameAds.log.slice(-2)) + w.calls.slice(-3)); ok(!w.calls.includes('happytime'), 'no happytime under an ad');
    w.play(15); ok(d.kills === k, 'fight held still while the ad is asked for');
    const cb = w.adQueue.pop(); cb.adStarted(); cb.adFinished();
    w.play(15); ok(d.kills > k, 'fight goes on after');
  });
  await test('midgame: an ad error lets the game go on at once', async () => {
    const w = await veteran(); const d = w.U.d();
    w.U.act('doneOk', btn({ kind: 'home' })); w.adQueue.pop().adError({ code: 'unfilled' });
    const k = d.kills; w.play(20); ok(!w.win.GameAds.busy() && d.kills > k);
  });

  // ---------------------------------------------------------------- rewarded: ×2 on the away chest
  await test('rewarded ×2 chest: the free daily ×2 comes first; after it, an ad ×2 with a same-size "just take it"', async () => {
    const w = await veteran();
    let h = comeBackAfter(w, 2 * 3600e3);
    ok(/data-act="awayDbl"/.test(h) && !/cgAwayAd/.test(h), 'free ×2 first, no ad offer');
    w.U.act('awayDbl', btn({}));
    w.U.act('awayOk', btn({})); ok(w.ads('midgame') === 1, 'no offer at this chest, so a break may show');
    w.adQueue.pop().adFinished();
    h = comeBackAfter(w, 3600e3);
    ok(/data-act="cgAwayAd"/.test(h) && /cg-adicon/.test(h), 'ad ×2 offered with the video mark');
    ok(/<div class="cgPair"><button class="big ready" data-act="awayOk">/.test(h) && /<button class="big ready cgAd" data-act="cgAwayAd">/.test(h), 'same size and style');
    ok(/A short ad plays/.test(text(h)) && /Just take it/.test(text(h)), text(h));
    const d = w.U.d(), g0 = d.gold;
    w.U.act('cgAwayAd', btn({})); ok(w.ads('rewarded') === 1);
    const cb = w.adQueue.pop(); cb.adStarted(); ok(d.gold === g0, 'nothing before the ad finishes'); cb.adFinished();
    ok(d.gold > g0, 'gold doubled after the ad'); ok(/doubled|×2!/.test(text(w.E.awayBtns.innerHTML)), 'says so');
    w.U.act('awayOk', btn({})); ok(w.ads('midgame') === 1, 'no midgame at a chest that offered a reward');
  });
  await test('rewarded ×2 chest: no ad, no reward, a short note, the offer goes away; never under 30 minutes away', async () => {
    const w = await veteran();
    comeBackAfter(w, 2 * 3600e3); w.U.act('awayDbl', btn({})); w.U.act('awayOk', btn({})); if (w.adQueue.length) w.adQueue.pop().adFinished();
    comeBackAfter(w, 3600e3);
    const d = w.U.d(), g0 = d.gold;
    w.U.act('cgAwayAd', btn({})); w.adQueue.pop().adError({ code: 'unfilled' });
    ok(d.gold === g0, 'nothing given'); ok(!/cgAwayAd/.test(w.E.awayBtns.innerHTML), 'offer gone');
    ok(/No ad right now/.test(w.E.toast.textContent), 'note: ' + w.E.toast.textContent);
    w.U.act('awayOk', btn({}));
    const h = comeBackAfter(w, 10 * 60e3); ok(!/cgAwayAd/.test(h), 'short trip: no offer');
    w.U.act('awayOk', btn({}));
  });
  await test('rewarded offers: none with an ad blocker', async () => {
    const w = await veteran({ adblock: true });
    comeBackAfter(w, 2 * 3600e3); w.U.act('awayDbl', btn({})); w.U.act('awayOk', btn({}));
    while (w.adQueue.length) w.adQueue.pop().adFinished();
    ok(!/cgAwayAd/.test(comeBackAfter(w, 3600e3)), 'no chest offer'); w.U.act('awayOk', btn({}));
    while (w.adQueue.length) w.adQueue.pop().adFinished();
    w.U.openSheet('camp'); ok(!/cgBoost/.test(w.E.sheetBody.innerHTML), 'no boost offer');
  });

  // ---------------------------------------------------------------- rewarded: the double-gold boost
  await test('rewarded boost: offered only on the camp sheet, 5 minutes of double gold with a visible timer, then gone', async () => {
    const w = await veteran();
    ok(!/cgBoost/.test(w.E.btnMain.innerHTML + w.E.playScene.innerHTML), 'not on the battle screen');
    w.U.openSheet('camp');
    const h = w.E.sheetBody.innerHTML;
    ok(/data-act="cgBoost"/.test(h) && /cg-adicon/.test(h) && /Double gold for 5 minutes/.test(text(h)) && /A short ad plays/.test(text(h)), text(h).slice(0, 200));
    w.U.act('cgBoost', btn({})); const cb = w.adQueue.pop(); cb.adStarted(); cb.adFinished();
    w.play(1);
    ok(w.U.G().boostT > 200, 'boost running: ' + w.U.G().boostT);
    ok(w.data.has('idle-adventure:cg-boost'), 'kept over a reload');
    ok(/cgBoostCardT/.test(w.E.sheetBody.innerHTML) && !/data-act="cgBoost"/.test(w.E.sheetBody.innerHTML), 'card shows the timer, not a second offer');
    w.U.act('close', btn({})); w.play(1);
    const t = w.hudDetail.children.find(c => c.className === 'cgBoostT');
    ok(t && /Gold ×2 · 4:5\d/.test(t.textContent), 'HUD timer: ' + (t && t.textContent));
    w.play(300); ok(!(w.U.G().boostT > 0.5), 'ends after 5 minutes: ' + w.U.G().boostT);
    ok(t.classList.contains('hidden'), 'timer hidden again');
  });
  await test('rewarded boost: at most 3 a day, then the card says to come back tomorrow', async () => {
    const w = await veteran();
    for (let i = 0; i < 3; i++) {
      w.U.openSheet('camp');
      ok(/data-act="cgBoost"/.test(w.E.sheetBody.innerHTML) && new RegExp((3 - i) + ' left today').test(text(w.E.sheetBody.innerHTML)), 'offer ' + (i + 1) + ': ' + text(w.E.sheetBody.innerHTML).slice(0, 160));
      w.U.act('cgBoost', btn({})); const cb = w.adQueue.pop(); cb.adStarted(); cb.adFinished();
      w.U.act('close', btn({})); w.play(310);
    }
    w.U.openSheet('camp');
    const h = w.E.sheetBody.innerHTML;
    ok(!/data-act="cgBoost"/.test(h) && /All 3 used today/.test(text(h)), 'no fourth offer: ' + text(h).slice(0, 160));
    ok(/:3$/.test(w.data.get('idle-adventure:cg-boost-day')), 'count kept in SDK data: ' + w.data.get('idle-adventure:cg-boost-day'));
    w.U.act('cgBoost', btn({})); ok(w.adQueue.length === 0, 'a stray press asks for no ad');
  });
  await test('rewarded boost: no ad means no boost and a short note', async () => {
    const w = await veteran(); w.U.openSheet('camp');
    w.U.act('cgBoost', btn({})); w.adQueue.pop().adError({ code: 'unfilled' });
    w.play(1); ok(!(w.U.G().boostT > 0), 'no boost'); ok(/No ad right now/.test(w.E.toast.textContent));
    ok(!/data-act="cgBoost"/.test(w.E.sheetBody.innerHTML), 'offer hidden for a while after a failed ad');
  });

  // ---------------------------------------------------------------- frame rate
  await test('same progress at 60 Hz and 165 Hz (elapsed time, fixed simulation step)', async () => {
    async function run(hz) {
      const w = await world().boot(); w.U.act('start', btn({}));
      let ts = 1000; const step = 1000 / hz;
      for (let i = 0; i < 90 * hz; i++) { ts += step; w.now += step; w.U.loop(ts); }
      return w.U.d().kills;
    }
    const a = await run(60), b = await run(165);
    ok(Math.abs(a - b) <= 2, '60 Hz ' + a + ' kills, 165 Hz ' + b);
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
  process.exit(0);
})();
