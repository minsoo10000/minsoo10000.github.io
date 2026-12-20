// The CrazyGames build: node tools/build.js --crazygames. Builds the page in memory, checks what CrazyGames does not allow,
// then boots it against a small fake DOM and a fake CrazyGames SDK (no browser, no packages) and drives the CG-only parts:
// saves in SDK.data, language from the SDK locale, gameplayStart/Stop, one-click landing, no full screen button, share without
// links, midgame breaks (never for a brand-new player's first minutes, never with an offer), the two rewarded offers, and
// a game speed that does not follow the screen's refresh rate.   node tests/crazygames.test.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const build = require('../tools/build.js');
const CGB = require('../../crazygames/cg-build.js');
const BE = require('../src/engine.js');

let passed = 0, failed = 0;
function ok(c, m) { if (c) passed++; else { failed++; console.error('FAIL:', m); } }

// ---------------------------------------------------------------- the page itself
const html = build.buildCrazyGames(null);
const live = build.build();
ok(CGB.check(html), 'cg-build check passes');
ok((html.match(/sdk\.crazygames\.com\/crazygames-sdk-v3\.js/g) || []).length === 1, 'SDK script once');
ok(!/googlesyndication|adsbygoogle|pagead2|ads-config/.test(html), 'no AdSense or its config');
ok(!/src="\.\.\//.test(html) && !/href="\/games\//.test(html) && !/<a class="gamebox-back"/.test(html), 'no ../ files and no Game Box links');
ok(!/serviceWorker\.register\(/.test(html), 'no service worker');
ok(/<title>Bounce Brigade<\/title>/.test(html), 'English title');
ok(!html.includes('Game box ads, the same small module'), 'ads.js left out (cg-core provides GameAds)');
ok(html.includes('GameSeason') && html.includes('data-cg="1"'), 'season.js inside the page, CG marker on <html>');
ok(live.includes('<script src="../ads-config.js"></script>') && live.includes('Game box ads, the same small module') && !live.includes('sdk.crazygames.com') && live.includes('<a class="gamebox-back"'), 'the github.io page is still the plain build');
ok(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8') === live, 'index.html matches the plain build');
console.log('CG page', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB, live page', (Buffer.byteLength(live) / 1024).toFixed(1), 'KB');

// ---------------------------------------------------------------- a fake browser
function boot(opts) {
  opts = opts || {};
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map(m => ({ attrs: m[1], body: m[2] }));
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  let clock = opts.clock || 1.7e12;
  class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  function ctx() {
    const grad = { addColorStop() {} };
    const base = { createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: () => ({ width: 10 }) };
    return new Proxy(base, { get(t, p) { if (p in t) return t[p]; return function () {}; }, set(t, p, v) { t[p] = v; return true; } });
  }
  let win;
  function el(id, tag) {
    const o = { id, tagName: String(tag || id).toUpperCase(), style: { setProperty() {} }, dataset: {}, className: '', children: [], listeners: {}, attrs: {}, width: 300, height: 150, parentNode: null,
      classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {},
      appendChild(c) { this.children.push(c); c.parentNode = this; if (c.tagName === 'SCRIPT' && c.text) vm.runInContext(c.text, win, { filename: 'cg-game' }); return c; },
      insertBefore(c, ref) { const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); c.parentNode = this; return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; },
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, removeAttribute(k) { delete this.attrs[k]; },
      click() { if (this.disabled) return; (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
      fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, pointerId: 1, preventDefault() {} }, ev))); },
      closest(sel) { const m = /^\[([a-z-]+)\]$/.exec(sel); if (m) return m[1] in this.attrs ? this : null; if (sel[0] === '#') return this.id === sel.slice(1) ? this : null; return null; },
      getContext: () => ctx(), setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 400 }),
      querySelectorAll: () => [], querySelector: () => null, innerHTML: '', textContent: '', value: '', checked: false, offsetWidth: 10, offsetLeft: 0, offsetTop: 0, disabled: false };
    return o;
  }
  const E = {}; ids.forEach(i => { E[i] = el(i); });
  const game = scripts.find(s => /id="cg-game"/.test(s.attrs));
  E['cg-game'].textContent = game.body;
  const timers = [], rafs = [];
  const doc = { getElementById: i => E[i] || null, createElement: t => el('', t), querySelectorAll: () => [], querySelector: () => null, addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {},
    body: el('body'), documentElement: el('html'), hidden: false, title: '' };
  const lsStore = {};
  const sdkLog = [], dataStore = {};
  const sdk = opts.noSdk ? null : {
    environment: 'crazygames',
    init: () => Promise.resolve(),
    user: { systemInfo: { locale: opts.locale || 'en-US' } },
    game: { settings: { muteAudio: false }, addSettingsChangeListener() {}, gameplayStart: () => sdkLog.push('start'), gameplayStop: () => sdkLog.push('stop'),
      loadingStart: () => sdkLog.push('loadingStart'), loadingStop: () => sdkLog.push('loadingStop'), happytime: () => sdkLog.push('happy') },
    ad: { hasAdblock: () => Promise.resolve(false), requestAd(type, cb) { sdkLog.push('ad:' + type); win.__ad = cb; } },
    data: { getItem: k => k in dataStore ? dataStore[k] : null, setItem: (k, v) => { dataStore[k] = String(v); }, removeItem: k => { delete dataStore[k]; }, clear: () => { for (const k in dataStore) delete dataStore[k]; } }
  };
  win = { document: doc, localStorage: { getItem: k => k in lsStore ? lsStore[k] : null, setItem: (k, v) => { lsStore[k] = String(v); }, removeItem: k => { delete lsStore[k]; } },
    location: { hash: '', pathname: '/', href: 'https://html5.gamedistribution.example/abc/index.html', protocol: 'https:', hostname: 'example' },
    navigator: { languages: ['ko-KR'], vibrate() {}, clipboard: { writeText: () => Promise.resolve() } },
    innerWidth: opts.w || 1280, innerHeight: opts.h || 720, devicePixelRatio: 1, getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener() {},
    setTimeout: (f, ms) => { timers.push({ f, at: clock + (ms || 0) }); return timers.length; }, clearTimeout() {},
    requestAnimationFrame: f => { rafs.push(f); return rafs.length; },
    console, Math, Date: FDate, JSON, Object, Array, String, Number, Promise, Error, RegExp, Set, Map, encodeURIComponent, decodeURIComponent, isFinite, parseInt, parseFloat };
  if (sdk) win.CrazyGames = { SDK: sdk };
  win.window = win; win.self = win; win.top = win;
  vm.createContext(win);
  scripts.filter(s => !/type=|src=/.test(s.attrs) && s !== game).forEach(s => vm.runInContext(s.body, win, { filename: 'page' }));
  return {
    win, E, doc, sdk, sdkLog, dataStore, lsStore,
    flushTimers() { let n = 0; while (n++ < 500) { const due = timers.filter(t => t.at <= clock); if (!due.length) break; due.forEach(t => timers.splice(timers.indexOf(t), 1)); due.forEach(t => t.f()); } },
    raf(times) { for (let i = 0; i < (times || 1); i++) { const q = rafs.splice(0); q.forEach(f => f(clock)); } },
    advance(ms) { clock += ms; },
    now: () => clock
  };
}
const tick = () => new Promise(r => setImmediate(r));
function lastPlaying(log) { const s = log.filter(x => x === 'start' || x === 'stop'); return s[s.length - 1]; }

(async function () {
  // ---- with the SDK, English locale
  const P = boot({ locale: 'en-US' });
  await tick(); await tick();
  const { win, E, sdkLog, dataStore, lsStore } = P;
  const U = win.BBUI;
  ok(!!U && !!U.cg, 'game booted after SDK init, CG hooks present');
  ok(win.GAMEBOX_STORE && win.GAMEBOX_STORE !== win.localStorage, 'saves go to SDK.data');
  ok(dataStore['gamebox:lang'] === 'en' && win.BBL.lang() === 'en', 'language from the SDK locale (en)');
  ok(win.document.title === 'Bounce Brigade', 'English page title');
  P.raf(2);
  ok(sdkLog.includes('loadingStart') && sdkLog.includes('loadingStop'), 'loadingStart / loadingStop');
  ok(lastPlaying(sdkLog) !== 'start', 'title screen is not gameplay');
  ok(!/[\uac00-\ud7a3]/.test(E.playLabel.textContent + E.playSub.textContent), 'English title button: ' + E.playLabel.textContent + ' / ' + E.playSub.textContent);
  ok(win.document.documentElement.classList.contains('cg-wide'), '16:9 frame uses the wide layout');

  // one click from the first screen into stage 1
  E.btnPlay.click();
  let st = U.state();
  ok(st && st.journeyRun && st.stageNo === 1 && E.play.classList.contains('on') && !E.tut.classList.contains('on'), 'first Play lands in stage 1 at once');
  ok(lastPlaying(sdkLog) === 'start', 'gameplayStart when the board is on');
  ok(dataStore['bounce-brigade:v1'] && !lsStore['bounce-brigade:v1'], 'the save is in SDK.data, not localStorage');
  // wide layout: the board uses the height of a 1280 x 720 frame
  ok(parseFloat(E.arena.style.height) >= 680, 'board height in a 1280x720 frame: ' + E.arena.style.height);
  // pause / resume / pick
  E.btnPause.click(); ok(lastPlaying(sdkLog) === 'stop', 'pause stops gameplay');
  ok(E.pauseFull.classList.contains('hidden'), 'no custom full screen button');
  E.btnResume.click(); ok(lastPlaying(sdkLog) === 'start', 'resume starts gameplay');
  (win.document.l.visibilitychange || []).forEach(f => { win.document.hidden = true; f(); win.document.hidden = false; });
  ok(E.pause.classList.contains('on') && lastPlaying(sdkLog) === 'stop', 'hidden tab pauses and stops gameplay');
  E.btnResume.click();

  // refresh rate: one second at 144 Hz flies as far as one second at 60 Hz
  function volleySteps(hz) {
    const s = U.state(); if (s.phase !== 'aim') return -1;
    U.data().speed = 1;
    const t0 = P.now(); U.tick(P.now());
    E.arena.fire('pointerdown', { clientX: 10, clientY: 10 }); E.arena.fire('pointerup', {});
    if (U.state().phase !== 'fly') return -2;
    const v = U.state().volley, start = v.steps;
    for (let i = 1; i <= hz; i++) { P.advance(1000 / hz); U.tick(P.now()); if (U.state().phase !== 'fly') break; }
    const n = v.steps - start;
    while (U.state().phase === 'fly') { P.advance(16.7); U.tick(P.now()); }
    P.flushTimers(); void t0;
    return n;
  }
  const s60 = volleySteps(60), s144 = volleySteps(144), s165 = volleySteps(165), s30 = volleySteps(30);
  console.log('volley steps in one second: 60 Hz', s60, '| 144 Hz', s144, '| 165 Hz', s165, '| 30 Hz', s30);
  ok(s60 > 40 && Math.abs(s144 - s60) <= 2 && Math.abs(s165 - s60) <= 2 && Math.abs(s30 - s60) <= 2, 'same game speed at 30 / 60 / 144 / 165 Hz');
  {
    const sd = U.cg.stepsDue; let total = 0, t = P.now() + 5000; sd(t);
    for (let i = 0; i < 600; i++) { t += 1000 / 60 + (i % 2 ? 0.9 : -0.9); total += sd(t); }
    ok(total >= 598 && total <= 601, 'jittery 60 Hz frames give one step each: ' + total);
  }

  // a share code, never a link
  st = U.state(); st.over = true; st.cause = 'hearts'; st.phase = 'over'; U.finish();
  ok(E.result.classList.contains('on') && lastPlaying(sdkLog) === 'stop', 'result screen is not gameplay');
  E.btnShare.click();
  ok(/BB1-/.test(E.shareMsg.textContent) && !/https?:|#c=/.test(E.shareMsg.textContent), 'share gives a code, not a link');
  // a brand-new player's first minutes: no midgame ad, no continue at stage 1
  ok(!sdkLog.some(x => x === 'ad:midgame'), 'no midgame ad in a new player\'s first minutes');
  ok(U.cg.offerFor({ cause: 'hearts', stageNo: 1 }, { candy: 0 }, true, false) === null, 'no continue offer at stage 1');

  // ---- continue: knocked out at stage 3 of a journey, once per journey
  P.advance(10 * 60 * 1000);
  const pool = BE.BASE_POOL;
  U.data().run = null; U.data().journey = { key: BE.journeyKey(3, pool, {}, { hearts: 2, balls: 7, ups: ['power'] }), n: 3 };
  U.startJourney(); st = U.state(); const key3 = st.key;
  ok(st.stageNo === 3 && st.journeyRun, 'journey at stage 3');
  const adsBefore = sdkLog.filter(x => x.startsWith('ad:')).length;
  st.over = true; st.cause = 'hearts'; st.phase = 'over'; U.finish();
  const box = U.cg.state().box;
  ok(box && !box.classList.contains('hidden') && U.cg.state().offer === 'continue', 'continue offered after a knock-out at stage 3');
  ok(/cg-adicon/.test(U.cg.state().yes.innerHTML) && /continue stage 3/.test(U.cg.state().yes.innerHTML), 'offer button has the video icon and says an ad plays: ' + U.cg.state().yes.innerHTML.replace(/<svg[\s\S]*<\/svg>/, '[icon]'));
  ok(U.cg.state().no.textContent === 'No thanks' && /ghost/.test(U.cg.state().no.className) && /ghost/.test(U.cg.state().yes.className), 'a no-thanks button of the same style');
  ok(sdkLog.filter(x => x.startsWith('ad:')).length === adsBefore, 'no midgame ad at the same break as an offer');
  ok(win.GameAds.canOffer('continue') === false, 'the shown offer is marked (no repeat right away)');
  U.cg.state().yes.click();
  ok(sdkLog[sdkLog.length - 1] === 'ad:rewarded', 'rewarded ad requested on the press');
  ok(!!win.document.getElementById('cg-adwait') || win.document.body.children.some(c => c.id === 'cg-adwait'), 'input blocked while the ad is requested');
  win.__ad.adStarted(); win.__ad.adFinished();
  st = U.state();
  ok(st && !st.over && st.stageNo === 3 && st.key === key3 && st.journeyRun, 'continue replays stage 3 with what you brought into it');
  ok(dataStore['bounce-brigade:cg-continue'] === '1' && U.cg.contUsed(), 'continue used for this journey');
  ok(lastPlaying(sdkLog) === 'start', 'gameplay again after the continue');
  // knocked out again: no second continue in this journey
  P.advance(3 * 60 * 1000);
  st.over = true; st.cause = 'hearts'; st.phase = 'over'; U.finish();
  ok(U.cg.state().offer === null, 'only one continue per journey (now: ' + U.cg.state().offer + ')');
  ok(sdkLog[sdkLog.length - 1] === 'ad:midgame', 'with no offer, the knock-out gets the midgame break');
  win.__ad.adStarted(); win.__ad.adFinished();
  ok(U.cg.offerFor({ cause: 'hearts', stageNo: 5 }, { candy: 0 }, true, false) === null, 'continue used up, and no candy x2 for a run without candy');
  // candy x2: offered when a run ends with candy; never between stages or after giving up
  ok(U.cg.offerFor({ cause: 'hearts', stageNo: 1 }, { candy: 40 }, true, false) === 'candy2', 'candy x2 offered when a run ends with candy');
  ok(U.cg.offerFor({ cause: 'clear', stageNo: 4 }, { candy: 40 }, true, true) === null, 'no offer between stages (a midgame break goes there)');
  ok(U.cg.offerFor({ cause: 'quit', stageNo: 4 }, { candy: 40 }, true, false) === null, 'no offer after giving up');
  const fake = { cause: 'hearts', stageNo: 1, key: 'x', chain: 1, journeyRun: true };
  const adsB = sdkLog.filter(x => x.startsWith('ad:')).length;
  ok(U.cg.result(fake, { candy: 40 }, true, false) === 'candy2' && sdkLog.filter(x => x.startsWith('ad:')).length === adsB, 'candy x2 shown, no midgame with it');
  // no ad: says so, gives nothing
  let c0 = U.data().candy;
  U.cg.state().yes.click(); win.__ad.adError({ code: 'unfilled' });
  ok(U.data().candy === c0 && /No ad right now/.test(U.cg.state().text.textContent) && U.cg.state().yes.classList.contains('hidden'), 'no ad: says so, gives nothing');
  // a watched ad doubles this run's candy, once
  P.advance(3 * 60 * 1000);
  ok(U.cg.result(fake, { candy: 40 }, true, false) === 'candy2', 'offered again later');
  c0 = U.data().candy;
  U.cg.state().yes.click(); win.__ad.adStarted(); win.__ad.adFinished();
  ok(U.data().candy === c0 + 40 && /Candy \+40/.test(U.cg.state().text.textContent), 'candy x2 adds this run\'s candy once more');
  U.cg.state().yes.click(); ok(U.data().candy === c0 + 40, 'cannot be taken twice');
  // a new journey from stage 1 gives the continue back
  E.btnAgain.click(); st = U.state();
  ok(st.stageNo === 1 && !U.cg.contUsed() && lastPlaying(sdkLog) === 'start', 'a new journey resets the continue');

  // ---- midgame: after the first minutes, at a knock-out or between stages, never while playing
  P.advance(60 * 1000);
  ok(U.cg.breakOk(), 'after the first minutes midgame breaks are allowed');
  win.GameAds.offerShown('candy2'); win.GameAds.offerShown('continue');
  st = U.state(); ok(lastPlaying(sdkLog) === 'start', 'playing');
  ok(win.GameAds.breakAt('death', 'x') === false, 'no midgame while playing');
  st.over = true; st.cause = 'hearts'; st.phase = 'over'; U.finish();
  ok(sdkLog[sdkLog.length - 1] === 'ad:midgame' || sdkLog.slice(-3).includes('ad:midgame'), 'midgame break on the knock-out result');
  win.__ad.adStarted(); win.__ad.adFinished();
  const n0 = sdkLog.filter(x => x === 'ad:midgame').length;
  U.cg.result({ cause: 'clear', stageNo: 4 }, { candy: 10 }, true, true);
  ok(sdkLog.filter(x => x === 'ad:midgame').length === n0 + 1, 'midgame break between stages'); win.__ad.adError({});
  U.cg.result({ cause: 'quit', stageNo: 4 }, { candy: 10 }, true, false);
  ok(sdkLog.filter(x => x === 'ad:midgame').length === n0 + 1, 'no break after giving up');
  // a fresh player: checked against the boot time
  const cgS = U.cg.state(), fresh0 = cgS.fresh, boot0 = cgS.bootAt;
  cgS.fresh = true; cgS.bootAt = P.now() - 60 * 1000; ok(!U.cg.breakOk(), 'new player, 1 minute in: no break');
  cgS.bootAt = P.now() - 4 * 60 * 1000; U.data().stageTop = 1; ok(!U.cg.breakOk(), 'new player, 4 minutes, stage 2 not cleared: no break');
  U.data().stageTop = 2; ok(U.cg.breakOk(), 'new player, 4 minutes, stage 2 cleared: break ok');
  U.data().stageTop = 0; cgS.bootAt = P.now() - 7 * 60 * 1000; ok(U.cg.breakOk(), 'new player, 7 minutes: break ok');
  cgS.fresh = fresh0; cgS.bootAt = boot0;

  // happy time on a new best stage
  // save size: this session's save, and a heavy one (every record list full)
  const saveLen = (dataStore['bounce-brigade:v1'] || '').length;
  const S = win.BBS, big = S.migrate(dataStore['bounce-brigade:v1']);
  const code = 'BB1-' + BE.journeyKey(40, pool, { power: 30, balls: 9 }, { hearts: 9, balls: 40, ups: Array(40).fill('power') }) + '-123456789-' + 'X'.repeat(400) + '-abcd';
  for (let i = 0; i < 120; i++) big.daily['2026' + String(1000 + i)] = { s: 1e9 + i, c: code };
  for (let i = 0; i < 60; i++) big.weekly['2026' + String(2000 + i)] = { s: 1e9 + i, c: code };
  big.run = { key: code.slice(4, 120), log: 'X'.repeat(2000), journey: true };
  const bigLen = JSON.stringify(big).length;
  console.log('save size: this session', saveLen, 'bytes, heavy', bigLen, 'bytes');
  ok(saveLen > 0 && saveLen < 50000 && bigLen < 400000, 'save well under 1 MB');

  // ---- Korean locale, and a page with no SDK at all (blocked or outside CrazyGames)
  const K = boot({ locale: 'ko-KR', w: 390, h: 844 });
  await tick(); await tick();
  ok(K.win.BBL.lang() === 'ko' && K.dataStore['gamebox:lang'] === 'ko', 'Korean locale gives Korean');
  ok(!K.win.document.documentElement.classList.contains('cg-wide'), 'a tall phone keeps the normal layout');
  const N = boot({ noSdk: true });
  await tick(); await tick();
  ok(!!N.win.BBUI && N.win.GameAds.enabled() === false && N.win.GAMEBOX_STORE === N.win.localStorage, 'no SDK: the game still runs on localStorage, ads off');
  N.E.btnPlay.click(); const ns = N.win.BBUI.state(); ns.over = true; ns.cause = 'hearts'; ns.phase = 'over'; N.win.BBUI.finish();
  ok(N.win.BBUI.cg.state().offer === null && N.lsStore['bounce-brigade:v1'], 'no SDK: no offers, save in localStorage');

  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
