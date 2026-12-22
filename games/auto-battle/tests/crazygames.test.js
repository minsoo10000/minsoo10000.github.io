// The CrazyGames build (node tools/build.js --crazygames): builds the page in memory, checks what CrazyGames does not allow
// is absent, then boots it in a small fake DOM with a fake CrazyGames SDK (no browser, no packages) and checks
// gameplayStart/Stop, saves in SDK.data, English from the locale, one-tap landing, the rewarded continue and double gold,
// the midgame breaks (none for a brand-new player, none at a result that showed an offer, the next run waits for the ad)
// and the code-only share. node tests/crazygames.test.js
'use strict';
const vm = require('vm'), path = require('path');
const B = require('../tools/build.js');
const fail = m => { console.error('CRAZYGAMES FAIL:', m); process.exit(1); };
const ok = m => console.log('ok ' + m);

const html = B.buildCrazyGames(null);
// ---- static checks on the page
const cg = require('../../crazygames/cg-build.js');
cg.check(html);
if ((html.match(/sdk\.crazygames\.com\/crazygames-sdk-v3\.js/g) || []).length !== 1) fail('SDK script must appear once');
[[/googlesyndication|adsbygoogle|pagead2/i, 'AdSense'], [/href="\/games\//, 'Game Box link'], [/<a [^>]*data-gamebox-back/, 'Game Box back link'], [/src="\.\.\//, '../ path'],
  [/ads-config/, 'ads-config'], [/\/\* ---- ads\.js ---- \*\//, 'ads.js'], [/serviceWorker\.register/, 'service worker'], [/<link rel="manifest"/, 'manifest']].forEach(([re, why]) => { if (re.test(html)) fail(why + ' in the CrazyGames page'); });
if (!/<title>I Am the Campfire<\/title>/.test(html)) fail('English title');
if (!/GameSeason/.test(html)) fail('season.js not inlined');
if (!/<html[^>]* data-cg="1"/.test(html)) fail('data-cg flag');
const live = require('fs').readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
if (live.indexOf('sdk.crazygames.com') >= 0 || live.indexOf('/* ---- ads.js ---- */') < 0) fail('the live page must stay the AdSense build');
ok('page: no AdSense, no ../ paths, no Game Box links, SDK once, English title, ' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB');

// ---- fake DOM (same idea as tests/smoke-ui.js)
const scripts = [], re = /<script( [^>]*)?>([\s\S]*?)<\/script>/g; let m, gameCode = null;
while ((m = re.exec(html))) {
  const attrs = m[1] || '';
  if (/ src=/.test(attrs)) continue;
  if (/id="cg-game"/.test(attrs)) { gameCode = m[2]; continue; }
  scripts.push(m[2]);
}
if (!gameCode) fail('no game code block');
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(x => x[1]);
function ctx2d() {
  const grad = { addColorStop() {} };
  return new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad; if (k === 'measureText') return () => ({ width: 10 }); return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
}
const made = [];
let win;
function el(id, tag) {
  const o = { id, tagName: (tag || 'div').toUpperCase(), style: {}, dataset: {}, className: '', children: [], listeners: {}, parentNode: null, attrs: {},
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {},
    appendChild(c) { this.children.push(c); c.parentNode = this; if (c.tagName === 'SCRIPT' && c.text) vm.runInContext(c.text, win, { filename: 'cg-game' }); return c; },
    insertBefore(c) { return this.appendChild(c); }, removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, removeAttribute(k) { delete this.attrs[k]; },
    click() { (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
    closest() { return this; }, querySelector() { return el('q'); }, querySelectorAll() { return []; }, getContext() { return ctx2d(); }, focus() {}, contains() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, bottom: 40, width: this.clientWidth, height: this.clientHeight }; },
    innerHTML: '', textContent: '', value: '', checked: false, clientWidth: 375, clientHeight: 667, offsetWidth: 10, offsetHeight: 10, disabled: false, width: 360, height: 520 };
  return o;
}
const E = {}; ids.forEach(i => E[i] = el(i));
E['cg-game'].textContent = gameCode;
E.title.classList.add('on');
const doc = { getElementById: i => E[i] || made.find(x => x.id === i) || null, createElement: t => { const x = el('', t); made.push(x); return x; },
  querySelectorAll: () => [], querySelector: () => null, addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {}, body: el('body'), hidden: false,
  documentElement: { lang: '', requestFullscreen() {} }, fullscreenEnabled: true };
const plain = {}, sdkData = {}, sdkLog = [], ads = [];
const SDK = {
  init: () => Promise.resolve(), environment: 'crazygames',
  data: { getItem: k => k in sdkData ? sdkData[k] : null, setItem: (k, v) => { sdkData[k] = String(v); }, removeItem: k => { delete sdkData[k]; }, clear: () => Object.keys(sdkData).forEach(k => delete sdkData[k]) },
  game: { settings: { muteAudio: false }, addSettingsChangeListener() {}, gameplayStart() { sdkLog.push('start'); }, gameplayStop() { sdkLog.push('stop'); }, loadingStart() { sdkLog.push('loadingStart'); }, loadingStop() { sdkLog.push('loadingStop'); }, happytime() { sdkLog.push('happy'); } },
  ad: { hasAdblock: () => Promise.resolve(false), requestAd(type, cbs) { ads.push({ type, cbs }); } },
  user: { systemInfo: { locale: 'en-US' } }
};
let clip = '';
let rafQ = [];
win = { document: doc, localStorage: { getItem: k => k in plain ? plain[k] : null, setItem: (k, v) => { plain[k] = String(v); }, removeItem: k => { delete plain[k]; } },
  CrazyGames: { SDK }, location: { hash: '', pathname: '/', href: 'https://games.crazygames.com/en_US/x/index.html' },
  navigator: { languages: ['ko-KR'], vibrate() {}, clipboard: { writeText: t => { clip = t; return Promise.resolve(); } } },
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: f => { rafQ.push(f); return rafQ.length; },
  innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, PointerEvent: function () {}, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, Proxy, Set, encodeURIComponent, decodeURIComponent };
win.window = win;
vm.createContext(win);
let now = 1000;
function frames(n) { for (let i = 0; i < n; i++) { const q = rafQ; rafQ = []; now += 33; q.forEach(f => f(now)); } }
const tickMicro = () => new Promise(r => setImmediate(r));
const last = () => sdkLog.filter(x => x === 'start' || x === 'stop').slice(-1)[0];

(async () => {
  scripts.forEach((s, i) => vm.runInContext(s, win, { filename: 'page-script-' + i }));
  await tickMicro(); await tickMicro();
  const U = win.EKUI, T = win.EK, CG = win.CG, GA = win.GameAds;
  if (!U || !T || !CG) fail('the game did not boot after SDK init');
  if (CG.env() !== 'crazygames' || !CG.usable()) fail('SDK env');
  frames(3);
  if (sdkLog.indexOf('loadingStart') < 0 || sdkLog.indexOf('loadingStop') < 0) fail('loadingStart/Stop');
  if (sdkLog.indexOf('start') >= 0) fail('gameplayStart on the title screen');
  // language: the CrazyGames locale (en-US) wins over the browser (ko) on a first visit, and is kept in SDK.data
  if (sdkData['gamebox:lang'] !== 'en' || !/^Play$/.test(E.playMain.textContent)) fail('English from the CrazyGames locale: ' + sdkData['gamebox:lang'] + ' / ' + E.playMain.textContent);
  if (!E.pauseFull.classList.contains('hidden')) fail('custom full screen button must be hidden');
  ok('boots after SDK init: loadingStart/Stop, English from locale, no full screen button, no gameplayStart on the title');

  // landing: one tap from the first screen into stage 1-1
  E.btnPlay.click(); frames(2);
  let s = U.state();
  if (!s || !E.play.classList.contains('on') || s.stageNo !== 1) fail('first tap should start stage 1-1');
  if (last() !== 'start') fail('gameplayStart once the fight is on screen: ' + sdkLog.join(','));
  if (!sdkData['ember-keeper:v1'] || plain['ember-keeper:v1']) fail('saves must go to SDK.data, not localStorage');
  ok('one tap lands in 1-1 with gameplayStart; the save is in SDK.data');

  // pause, level-up choice and the result all stop gameplay; resuming starts it again
  // the seed is random: a stage can open on a skill choice, and then the pause button rightly does nothing
  const settle = () => { for (let i = 0; i < 9 && U.state().phase === 'offer'; i++) { frames(1); if (U.state().offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); frames(1); } };
  E.btnPause.click(); if (last() !== 'stop') fail('pause should stop gameplay'); E.btnResume.click(); frames(1); if (last() !== 'start') fail('resume should start gameplay');
  let g = 0; while (s.phase !== 'offer' && !s.over && g++ < 3000) { s.hp = s.maxHp; U.tick(15); frames(1); }
  frames(1); if (s.phase !== 'offer' || last() !== 'stop') fail('a level-up choice should stop gameplay: ' + s.phase + ' ' + last());
  U.pick(0); frames(2); if (last() !== 'start') fail('gameplay back after the pick');
  ok('pause, level-up choices stop gameplay; resume and pick start it again');

  // a brand-new player: no ad break on the first results
  while (!s.over && g++ < 8000) { s.hp = s.maxHp; if (s.phase === 'offer') { if (s.offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); } else U.tick(30); }
  frames(1);
  if (!s.won || !E.result.classList.contains('on') || last() !== 'stop') fail('stage 1-1 result');
  if (ads.length) fail('no ad for a brand-new player: ' + ads.map(a => a.type));
  if (made.find(x => x.id === 'cgOffer' && !x.classList.contains('hidden'))) fail('no offer on the first win of a new player');
  E.btnAgain.click(); frames(2);
  if (ads.length || U.state() === s || U.state().stageNo !== 2) fail('the first stages move on without an ad');
  ok('first results of a new player: no midgame, no offer, next stage at once');

  const d = U.data();
  // ---- rewarded continue: the fire goes out on 1-3 of a journey
  const BOT = require('../tools/bot.js'), a = BOT.play('F401.s1h0.k.-', {}), carry = T.summary(a).next;
  settle(); U.state().quit = true; E.btnPause.click(); E.btnHome.click();
  d.journey = { hero: 'k', stage: 3, carry, at: 3, camp: {}, week: 0, balance: 1, tactics: 1, b0: 2 }; d.run = null; d.journeys = 4;
  E.btnSettings.click(); E.btnSetClose.click(); E.btnPlay.click(); frames(2);
  s = U.state(); if (s.stageNo !== 3 || s.carry !== carry) fail('journey at 1-3 with the carried keeper');
  // the fire goes out: end the run the way the engine does (quit's finish(st, false)) but as a real loss, not a give-up
  const lose = st => { if (st.phase === 'offer') { if (st.offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); } T.quit(st); st.quit = false; st.hp = 0; U.tick(1); frames(1); if (!st.over || st.won) fail('could not end the run'); };
  lose(s);
  const box = made.find(x => x.id === 'cgOffer');
  if (s.won || !box || box.classList.contains('hidden') || !/Watch an ad to continue/.test(box.innerHTML) || !/No thanks/.test(box.innerHTML) || !/cg-adicon/.test(box.innerHTML)) fail('continue offer: ' + (box && box.innerHTML));
  if (ads.length) fail('no midgame at a result that shows an offer');
  if (d.journey) fail('the journey ends until the ad is watched');
  const press = what => box.listeners.click[0]({ target: { closest: () => ({ getAttribute: () => what }) } });
  press('yes');
  if (ads.length !== 1 || ads[0].type !== 'rewarded') fail('rewarded ad requested');
  ads[0].cbs.adStarted(); ads[0].cbs.adFinished(); ads.length = 0; frames(2);
  const s2 = U.state();
  if (s2 === s || s2.stageNo !== 3 || s2.carry !== carry || !d.journey || d.cgCont !== d.journeys) fail('continue should restart 1-3 with the same keeper');
  if ((s2.phase !== 'offer' && last() !== 'start') || (s2.phase === 'offer' && last() !== 'stop')) fail('gameplay after the continue');
  lose(s2);
  if (!box.classList.contains('hidden')) fail('continue is once per journey: ' + box.innerHTML);
  ok('continue offer after the fire goes out on 1-3 (no midgame there); ad watched -> 1-3 again with the same keeper; once per journey');

  // ---- midgame at death once past the first minutes; the next run does not add a second break
  E.btnAgain.click(); frames(2); if (ads.length) fail('no break for a new player'); d.runs = 10; d.secs = 1000; s = U.state(); lose(s);
  if (ads.length !== 1 || ads[0].type !== 'midgame' || !E.result.classList.contains('on')) fail('midgame when the fire goes out: ' + ads.map(x => x.type) + ' ' + JSON.stringify({ over: s.over, won: s.won, quit: s.quit, mode: s.mode, res: E.result.classList.contains('on'), runs: d.runs, secs: d.secs, log: GA.log.slice(-2), playing: GA.isPlaying() }));
  ads[0].cbs.adStarted(); ads[0].cbs.adFinished(); ads.length = 0;
  E.btnAgain.click(); frames(2);
  if (ads.length || U.state() === s) fail('no second break right after a death break');
  ok('midgame at the fire going out (past the first minutes), not again on the next tap');

  // ---- double gold after a kept stage; an ad that fails gives nothing and says so
  s = U.state(); g = 0; while (!s.over && g++ < 8000) { s.hp = s.maxHp; if (s.phase === 'offer') { if (s.offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); } else U.tick(30); }
  frames(1);
  if (!s.won || box.classList.contains('hidden') || !/gold/.test(box.innerHTML)) fail('double gold offer after a win: ' + box.innerHTML);
  const gold0 = d.gold; press('yes'); ads[0].cbs.adError({ code: 'unfilled' }); ads.length = 0;
  if (d.gold !== gold0 || !/No ad right now/.test(box.innerHTML)) fail('failed ad: no reward, a short note');
  E.btnAgain.click(); frames(2);
  if (ads.length) fail('no midgame after a result that showed an offer');
  ok('double gold offered after a kept stage; a failed ad gives nothing and says so; no midgame on that result');

  // ---- a win with no offer (double offered under 2.5 min ago): the break comes first and the next stage waits for it
  s = U.state(); g = 0; while (!s.over && g++ < 8000) { s.hp = s.maxHp; if (s.phase === 'offer') { if (s.offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); } else U.tick(30); }
  frames(1);
  if (!s.won || !box.classList.contains('hidden')) fail('no offer on this win');
  E.btnAgain.click();
  if (ads.length !== 1 || ads[0].type !== 'midgame' || U.state() !== s) fail('the next stage must wait for the break');
  if (sdkLog.slice(-1)[0] === 'start') fail('no gameplayStart while the ad is up');
  ads[0].cbs.adStarted(); ads[0].cbs.adFinished(); ads.length = 0; frames(2);
  if (U.state() === s || (U.state().phase !== 'offer' && last() !== 'start') || (U.state().phase === 'offer' && last() !== 'stop')) fail('the next stage after the break');
  ok('stage-to-stage break: the next stage starts only when the ad is over');

  // ---- share copies the code only (no link out)
  settle(); U.state().quit = true; E.btnPause.click(); E.btnGiveUp.click(); E.btnGiveUp.click(); frames(1);
  s = U.state(); if (!s.over) fail('give up');
  E.btnShare.click(); await tickMicro();
  if (!clip || /https?:|#c=/.test(clip) || !/EK\d-/.test(clip) || !/EK\d-/.test(E.shareMsg.textContent)) fail('share should copy the code only: ' + clip);
  ok('share copies the score code only: ' + clip.slice(0, 70) + '...');

  // a pasted code can be played from Settings > Check a score code (the only way to pass a run on inside CrazyGames)
  E.btnResHome.click();
  E.verifyIn.value = /EK\d-[A-Za-z0-9_-]+/.exec(clip)[0]; E.btnVerify.click(); E.btnVerifyGo.click();
  const playBtn = E.verifyOut.children.slice(-1)[0];
  if (!/Checks out/.test(E.verifyOut.textContent) || !playBtn || playBtn.textContent !== 'Play the same run') fail('verify: ' + E.verifyOut.textContent);
  playBtn.click(); frames(1); if (!E.play.classList.contains('on') || !U.state() || U.state().over) fail('the checked code should start the same run');
  settle(); U.state().quit = true; E.btnPause.click(); E.btnHome.click();
  ok('a checked score code can be played from the verify screen');

  // ---- happytime when a chapter boss (x-8) is beaten
  d.journey = { hero: 'k', stage: 8, carry, at: 8, camp: {}, week: 0, balance: 1, tactics: 1, b0: 20 }; d.run = null;
  E.btnSettings.click(); E.btnSetClose.click(); E.btnPlay.click(); frames(2); s = U.state(); g = 0;
  if (s.stageNo !== 8) fail('boss stage');
  while (!s.over && g++ < 20000) { s.hp = s.maxHp; if (s.phase === 'offer') { if (s.offer.kind === 'chest') { U.takeChest(); U.takeChest(); } else U.pick(0); } else U.tick(30); }
  frames(1); if (!s.won || sdkLog.indexOf('happy') < 0) fail('happytime after the boss: ' + s.won);
  ok('happytime when the chapter boss is beaten');

  // ---- save size: this session, and a large made-up save
  const size = k => Buffer.byteLength(sdkData[k] || '');
  const big = JSON.parse(sdkData['ember-keeper:v1']);
  for (let i = 1; i <= 200; i++) { big.best[i] = { score: 123456789, wave: 4, heat: 5, hero: 'k' }; big.stars[i] = 3; big.heat[i] = 5; }
  for (let i = 0; i < 60; i++) big.daily['202612' + (10 + i)] = { score: 99999999, wave: 30, won: true, code: 'EK7-' + 'x'.repeat(400), tries: 99 };
  big.run = { key: 'F1.s1h0.k.-', log: Array.from({ length: 3000 }, (_, i) => 'f' + (i * 9)).join(','), t: 30000, carry: carry };
  const bigN = Buffer.byteLength(JSON.stringify(big));
  if (bigN > 200 * 1024) fail('a large save is too big: ' + bigN);
  ok('save size: this session ' + (size('ember-keeper:v1') / 1024).toFixed(1) + ' KB, a large made-up save ' + (bigN / 1024).toFixed(1) + ' KB (SDK.data limit 1 MB)');
  console.log('crazygames ok');
  process.exit(0);
})().catch(e => fail(e && e.stack || e));
