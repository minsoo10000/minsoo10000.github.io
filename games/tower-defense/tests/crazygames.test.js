// The CrazyGames build (node tools/build.js --crazygames): what the page must not contain, and the real game code
// booted from the built page in a small fake browser with a fake CrazyGames SDK (no packages, no real browser):
// saves go to SDK.data, gameplayStart/Stop follow real play, midgame breaks only at result screens (none for a
// brand-new player), rewarded offers pay only after the ad, no full screen button, share text has no page address.
// Run: node tests/crazygames.test.js
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const BUILD = require('../tools/build.js');
const CGB = require('../../crazygames/cg-build.js');

let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}
const tick = ms => new Promise(r => setTimeout(r, ms || 0));
const HANGUL = /[가-힣]/;

const HTML = BUILD.buildCG(null);          // built in memory, nothing written
const LIVE = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// ------------------------------------------------------------------ a tiny fake page
function makeDom(html) {
  const byId = new Map(), all = [];
  // the ids and classes of the built page, so screens and overlays start in their real state
  const seed = new Map();
  html.replace(/<(\w+)((?:\s[^>]*?)?)\sid="([^"]+)"([^>]*)>/g, (m, tag, a, id, b) => {
    const attrs = a + ' ' + b, cls = /class="([^"]*)"/.exec(attrs);
    seed.set(id, { tag, cls: cls ? cls[1] : '', hidden: /\shidden(\s|$|=)/.test(attrs), text: '' });
    return m;
  });
  const ctx2d = () => new Proxy({ canvas: null }, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 5, actualBoundingBoxDescent: 2 });
      if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)) });
      if (k === 'isPointInPath') return () => false;
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return () => ({ addColorStop() {} });
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  class El {
    constructor(tag, id) {
      this.tagName = String(tag || 'div').toUpperCase(); this.id = id || ''; this.children = []; this.parentNode = null;
      this.attrs = {}; this.dataset = {}; this.listeners = {}; this._text = ''; this._html = '';
      this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; }, getPropertyValue(k) { return this[k] || ''; } };
      const set = new Set();
      this.classList = { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)),
        toggle: (c, f) => { const on = f === undefined ? !set.has(c) : !!f; if (on) set.add(c); else set.delete(c); return on; },
        contains: c => set.has(c), get length() { return set.size; } };
      this._cls = set; this.hidden = false; this.disabled = false; this.inert = false; this.value = ''; this.width = 300; this.height = 150;
      this.scrollTop = 0; this.tabIndex = -1; this.files = null; this.type = '';
      all.push(this);
    }
    get className() { return [...this._cls].join(' '); }
    set className(v) { this._cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(c => this._cls.add(c)); }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this._text = String(v); this.children.forEach(c => { c.parentNode = null; }); this.children = []; }
    get innerHTML() { return this._html || this._text; }
    set innerHTML(v) {
      this.children.forEach(c => { c.parentNode = null; }); this.children = []; this._html = String(v);
      this._text = String(v).replace(/<[^>]*>/g, '');
      // keep one <span> child so querySelector('span') finds it (used by labels with an icon)
      if (/<span><\/span>/.test(this._html)) { const s = new El('span'); this._text = this._text; this.appendChild(s); }
    }
    get firstChild() { return this.children[0] || null; }
    get parentElement() { return this.parentNode; }
    get lastChild() { if (!this.children.length) this.appendChild(new El('span')); return this.children[this.children.length - 1]; }
    get childNodes() { return this.children; }
    get nextSibling() { const p = this.parentNode; if (!p) return null; const i = p.children.indexOf(this); return p.children[i + 1] || null; }
    get clientWidth() { return this.id === 'boardWrap' ? 390 : 360; }
    get clientHeight() { return this.id === 'boardWrap' ? 560 : 40; }
    get offsetWidth() { return 100; } get offsetHeight() { return 40; } get offsetParent() { return this.hidden ? null : {}; }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = v; if (k === 'id') this.id = v; }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    hasAttribute(k) { return k in this.attrs; }
    removeAttribute(k) { delete this.attrs[k]; if (k === 'inert') this.inert = false; }
    toggleAttribute(k, f) { const on = f === undefined ? !(k in this.attrs) : !!f; if (on) this.attrs[k] = ''; else delete this.attrs[k]; return on; }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); if (c.tagName === 'SCRIPT' && c.text && doc.onScript) doc.onScript(c); return c; }
    insertBefore(c, ref) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    contains(c) { while (c) { if (c === this) return true; c = c.parentNode; } return false; }
    closest() { return null; }
    matches() { return false; }
    find(fn) { for (const c of this.children) { if (fn(c)) return c; const d = c.find(fn); if (d) return d; } return null; }
    querySelector(sel) {
      const m = /^([a-z]+)?(?:\.([\w-]+))?$/i.exec(sel);
      if (m) { const f = this.find(c => (!m[1] || c.tagName === m[1].toUpperCase()) && (!m[2] || c._cls.has(m[2]))); if (f) return f; }
      const stub = new El('div'); stub.parentNode = this; return stub;
    }
    querySelectorAll() { return []; }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter(x => x !== f); }
    dispatch(t, ev) { ev = Object.assign({ type: t, target: this, preventDefault() {}, stopPropagation() {} }, ev || {}); (this.listeners[t] || []).forEach(f => f.call(this, ev)); }
    click() { if (this.disabled) return; if (this.onclick) this.onclick({ preventDefault() {}, stopPropagation() {}, target: this }); this.dispatch('click'); }
    focus() {} blur() {} scrollIntoView() {} select() {} setPointerCapture() {} releasePointerCapture() {}
    getBoundingClientRect() { return { left: 0, top: 0, right: 390, bottom: 560, width: 390, height: 560, x: 0, y: 0 }; }
    getClientRects() { return [this.getBoundingClientRect()]; }
    getContext() { if (!this._ctx) { this._ctx = ctx2d(); this._ctx.canvas = this; } return this._ctx; }
    toDataURL() { return 'data:,'; }
  }
  const containers = new Map();
  function byIdGet(id) {
    if (byId.has(id)) return byId.get(id);
    const s = seed.get(id); if (!s) return all.find(e => e.id === id && e.parentNode) || null;
    const e = new El(s.tag, id); e.className = s.cls; e.hidden = s.hidden;
    // every element sits in its own little container, so parentNode / insertBefore work (result card buttons)
    const box = containers.get(id) || new El('div'); box.appendChild(e);
    byId.set(id, e); return e;
  }
  // the result card's buttons share one dialog
  const endDlg = new El('div'); endDlg.className = 'dialog';
  ['eTitle', 'eStars', 'eText', 'carryParty', 'eUnlock', 'eRoute', 'treasure', 'adSlot', 'eShare', 'eNext', 'eRetry', 'eMaps'].forEach(id => containers.set(id, endDlg));
  const body = new El('body'), head = new El('head'), docEl = new El('html');
  const doc = {
    body, head, documentElement: docEl, readyState: 'complete', hidden: false, fullscreenEnabled: false, fullscreenElement: null, title: '',
    listeners: {}, onScript: null,
    getElementById: byIdGet,
    createElement: t => new El(t), createElementNS: (ns, t) => new El(t),
    querySelector(sel) {
      if (sel === '.overlay.on') { for (const e of byId.values()) if (e._cls.has('overlay') && e._cls.has('on')) return e; return null; }
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    removeEventListener() {},
    dispatch(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ type: t, preventDefault() {}, stopPropagation() {} }, ev || {}))); },
    execCommand() { return true; }
  };
  return { doc, El, byId, endDlg };
}

function world(opts) {
  opts = opts || {};
  const dom = makeDom(HTML), doc = dom.doc;
  const calls = [], data = new Map(), ls = new Map(), adQueue = [], rafs = [];
  const scripts = [];
  HTML.replace(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g, (m, body) => { scripts.push({ tag: m.slice(0, m.indexOf('>') + 1), body }); return m; });
  const game = scripts.find(s => /id="cg-game"/.test(s.tag));
  const gameEl = new dom.El('script', 'cg-game'); gameEl._text = game.body;
  const origGet = doc.getElementById; doc.getElementById = id => id === 'cg-game' ? gameEl : origGet(id);
  class FakeCtx { constructor() { this.state = 'running'; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } }
  const win = {
    document: doc, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Date, Math, JSON, console,
    navigator: { languages: [opts.browser || 'en-US'], language: opts.browser || 'en-US', userAgent: 'node', maxTouchPoints: 0 },
    location: { href: 'https://game.example/lantern/index.html', hash: '', protocol: 'https:', pathname: '/lantern/index.html', hostname: 'game.example' },
    devicePixelRatio: 1, innerWidth: 390, innerHeight: 844, listeners: {},
    requestAnimationFrame: f => { rafs.push(f); return rafs.length; }, cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => ({ visibility: 'visible', display: 'block', getPropertyValue: () => '' }),
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {},
    localStorage: { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k), clear: () => ls.clear() },
    AudioContext: FakeCtx, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: function () {}, performance: { now: () => Date.now() },
    Image: function () {}, HTMLCanvasElement: function () {}
  };
  win.window = win; win.self = win; win.top = win;
  win.CrazyGames = { SDK: {
    environment: 'crazygames',
    init: () => { calls.push('init'); return Promise.resolve(); },
    game: { settings: { muteAudio: false }, gameplayStart: () => calls.push('gameplayStart'), gameplayStop: () => calls.push('gameplayStop'),
      loadingStart: () => calls.push('loadingStart'), loadingStop: () => calls.push('loadingStop'), happytime: () => calls.push('happytime'),
      addSettingsChangeListener() {} },
    ad: { requestAd: (type, cb) => { calls.push('requestAd:' + type); adQueue.push(cb); }, hasAdblock: () => Promise.resolve(false) },
    data: { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k), clear: () => data.clear() },
    user: { systemInfo: { locale: opts.locale || 'en-US', device: { type: 'desktop' } } }
  } };
  const ctx = vm.createContext(win);
  doc.onScript = s => vm.runInContext(s.text, ctx, { filename: 'cg-game.js' });
  // the page's own inline scripts in order (season calendar, then the core that boots the game)
  scripts.filter(s => !/src=|id="cg-game"/.test(s.tag) && s.body.trim()).forEach((s, i) => vm.runInContext(s.body, ctx, { filename: 'inline' + i + '.js' }));
  let now = 1000;
  function frames(n, ms) { for (let i = 0; i < n; i++) { now += ms || 16.7; const list = rafs.splice(0); list.forEach(f => f(now)); } }
  const $ = id => doc.getElementById(id);
  return { win, doc, dom, calls, data, ls, adQueue, frames, $, GA: () => win.GameAds, UI: () => win.LGUI };
}

(async () => {
  console.log('crazygames build');
  await test('the page has nothing CrazyGames refuses, and the SDK tag once', () => {
    assert.ok(CGB.check(HTML));
    assert.ok(!/googlesyndication|adsbygoogle|pagead2|ads-config/.test(HTML), 'no AdSense');
    assert.ok(!/href="\/games\//.test(HTML) && !/<a[^>]*data-gamebox-back/.test(HTML), 'no Game Box links');
    assert.ok(!/src="\.\.\//.test(HTML) && !/serviceWorker\.register|manifest\.webmanifest/.test(HTML), 'no ../ files, no service worker');
    assert.strictEqual((HTML.match(/crazygames-sdk-v3\.js/g) || []).length, 1);
    assert.ok(!/\/\* ---- ads\.js ---- \*\//.test(HTML) && /\/\* ---- cg\.js ---- \*\//.test(HTML), 'cg.js in, ads.js out');
    assert.ok(/<title>Lantern Garden<\/title>/.test(HTML), 'English title');
    assert.ok(/window\.GameSeason|GameSeason/.test(HTML), 'season calendar inlined');
    assert.ok(Buffer.byteLength(HTML) < 2 * 1024 * 1024, 'well under the size limits');
  });
  await test('the github.io page is unchanged by the CrazyGames build (no cg.js, ads.js kept)', () => {
    assert.ok(/\/\* ---- ads\.js ---- \*\//.test(LIVE) && !/\/\* ---- cg\.js ---- \*\//.test(LIVE));
    assert.ok(!/crazygames/i.test(LIVE.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/root\.CG|LGCG|CGX/g, '')), 'no SDK in the live page');
  });
  await test('cg.js: Korean and English texts match, no Korean in English', () => {
    const C = require('../src/cg.js');
    assert.deepStrictEqual(Object.keys(C.TXT.ko).sort(), Object.keys(C.TXT.en).sort());
    Object.keys(C.TXT.en).forEach(k => { assert.ok(!HANGUL.test(C.TXT.en[k]), k); assert.ok(C.TXT.en[k].trim()); });
  });
  await test('cg.js plan: one offer or one break, never both; new players and trials protected', () => {
    const C = require('../src/cg.js'), yes = () => true, no = () => false, T0 = 1e12;
    C._setBoot(T0);
    const late = T0 + C.GRACE + 1;
    // run over with shards: the doubling offer, no break
    assert.deepStrictEqual(C.plan({ win: false, shards: 9, bestStage: 5, can: yes }, late), { offer: 'lg-shards2', brk: false, happy: false });
    // too few shards, or offer not allowed now: a break instead
    assert.deepStrictEqual(C.plan({ win: false, shards: 2, bestStage: 5, can: yes }, late), { offer: null, brk: true, happy: false });
    assert.deepStrictEqual(C.plan({ win: false, shards: 9, bestStage: 5, can: no }, late), { offer: null, brk: true, happy: false });
    // stage 9 cleared: boss gold offer; other clears: a break; chapter clear: happytime
    assert.strictEqual(C.plan({ win: true, nextN: 10, bestStage: 8, can: yes }, late).offer, 'lg-bossgold');
    assert.deepStrictEqual(C.plan({ win: true, nextN: 4, bestStage: 8, can: yes }, late), { offer: null, brk: true, happy: false });
    assert.strictEqual(C.plan({ win: true, nextN: 1, bestStage: 9, chapterClear: true, can: yes }, late).happy, true);
    // daily/weekly: never an offer
    assert.strictEqual(C.plan({ trial: true, win: false, shards: 99, bestStage: 9, can: yes }, late).offer, null);
    // brand-new: no break in the first 3 minutes, nor before 1-3 is cleared
    assert.strictEqual(C.plan({ win: false, shards: 0, bestStage: 9, can: no }, T0 + 60000).brk, false);
    assert.strictEqual(C.plan({ win: true, nextN: 3, bestStage: 1, can: no }, late).brk, false);
    assert.strictEqual(C.plan({ win: true, nextN: 4, bestStage: 2, can: no }, late).brk, true);
  });

  console.log('the game inside a fake CrazyGames page');
  let w;
  await test('boots after SDK init: English from the locale, saves in SDK.data, no full screen button', async () => {
    w = world({ locale: 'en-US', browser: 'ko-KR' });
    await tick(5); w.frames(3);
    assert.ok(w.UI(), 'game code ran');
    assert.deepStrictEqual(w.calls.slice(0, 3), ['init', 'loadingStart', 'loadingStop']);
    assert.strictEqual(w.win.LGI.lang, 'en', 'CrazyGames locale wins over the browser language');
    assert.strictEqual(w.data.get('gamebox:lang'), 'en');
    assert.strictEqual(w.$('pFullscreen').hidden, true);
    assert.ok(w.$('title').classList.contains('on'));
    assert.ok(!w.calls.includes('gameplayStart'), 'the title is not gameplay');
  });
  await test('Korean locale gets Korean', async () => {
    const k = world({ locale: 'ko-KR' }); await tick(5);
    assert.strictEqual(k.win.LGI.lang, 'ko');
  });
  await test('one click from the first screen into stage 1-1; gameplayStart; the run is saved to SDK.data only', async () => {
    w.calls.length = 0;
    w.$('btnPlay').click();
    assert.ok(w.$('game').classList.contains('on'));
    assert.strictEqual(w.win.LG.stageIndex(w.UI().G.st.map), 0);
    assert.deepStrictEqual(w.calls, ['gameplayStart']);
    w.frames(120, 50);                      // about 6 s of play
    assert.ok(w.UI().G.st.time > 1, 'the game runs');
    w.UI().doSummon(); w.frames(2);
    assert.ok([...w.data.keys()].some(k => /^lantern-garden:v1(:run(:adventure)?)?$/.test(k)), 'saved through SDK.data: ' + [...w.data.keys()].join(','));
    assert.strictEqual(w.ls.size, 0, 'nothing in plain localStorage');
  });
  await test('pause, tab hidden and resume switch gameplayStop/Start', () => {
    w.calls.length = 0;
    w.$('bPause').click(); assert.deepStrictEqual(w.calls, ['gameplayStop']);
    w.$('pResume').click(); assert.deepStrictEqual(w.calls, ['gameplayStop', 'gameplayStart']);
    w.doc.hidden = true; w.doc.dispatch('visibilitychange'); w.doc.hidden = false;
    assert.strictEqual(w.calls[w.calls.length - 1], 'gameplayStop');
    w.$('pResume').click();
    assert.strictEqual(w.calls[w.calls.length - 1], 'gameplayStart');
  });
  await test('a brand-new player losing early: no midgame break; with shards the doubling offer shows and pays only after the ad', async () => {
    const st = w.UI().G.st; st.wave = 6; st.chain = 1;
    st.result = 'lose';
    w.calls.length = 0; w.frames(1);
    assert.deepStrictEqual(w.calls, ['gameplayStop'], 'play stops as soon as the run is lost');
    await tick(760); w.frames(1);
    assert.ok(w.$('endOv').classList.contains('on'), 'result card');
    assert.ok(!w.calls.includes('requestAd:midgame'), 'no break for a new player');
    const offer = w.doc.getElementById('cgOffer') || w.dom.endDlg.find(c => c.id === 'cgOffer');
    assert.ok(offer, 'rewarded offer on the result card');
    const watch = offer.find(c => c._cls.has('cgwatch')), skip = offer.find(c => c._cls.has('cgskip'));
    assert.ok(watch && skip && watch.className === 'ghost cgwatch' && skip.className === 'ghost cgskip', 'ad button and No thanks, same style');
    assert.ok(/<svg class="cg-adicon"/.test(watch.innerHTML), 'video icon');
    assert.ok(/Watch ad/.test(watch.textContent) && /No thanks/.test(skip.textContent));
    const before = w.UI().prog().shards, n = +/\+(\d+)/.exec(offer.children[0].textContent)[1];
    assert.ok(n >= 3);
    watch.click();
    assert.ok(w.calls.includes('requestAd:rewarded'));
    assert.strictEqual(w.UI().prog().shards, before, 'nothing before the ad');
    const ad = w.adQueue[w.adQueue.length - 1]; ad.adStarted(); ad.adFinished();
    assert.strictEqual(w.UI().prog().shards, before + n, 'shards doubled after the ad');
    assert.strictEqual(JSON.parse(w.data.get('lantern-garden:v1')).shards, before + n, 'and saved');
    assert.ok(w.GA().log.every(e => !e.playing), 'no break was asked during play');
  });
  await test('an ad that fails: nothing granted, the offer says so and goes away', async () => {
    const x = world(); await tick(5); x.frames(2);
    x.win.LGCG._setBoot(0);
    x.$('btnPlay').click(); x.frames(5);
    const st = x.UI().G.st; st.wave = 7; st.chain = 2; st.result = 'lose'; x.frames(1); await tick(760);
    const offer = x.dom.endDlg.find(c => c.id === 'cgOffer'); assert.ok(offer);
    const before = x.UI().prog().shards;
    offer.find(c => c._cls.has('cgwatch')).click();
    x.adQueue[x.adQueue.length - 1].adError({ code: 'unfilled' });
    assert.strictEqual(x.UI().prog().shards, before);
    assert.ok(/No ad right now/.test(offer.textContent));
    assert.ok(!offer.find(c => c._cls.has('cgwatch')), 'buttons gone');
    assert.ok(!x.calls.includes('requestAd:midgame'), 'no midgame at the same break as the offer');
  });
  await test('a returning player clearing a stage: one midgame break after play stopped, input blocked meanwhile', async () => {
    const x = world(); await tick(5); x.frames(2);
    x.win.LGCG._setBoot(0);
    x.UI().prog().bestStage = 6;
    x.UI().startStage(x.win.LG.stageAt(3), null); x.frames(3);
    x.calls.length = 0;
    x.UI().G.st.result = 'win'; x.frames(1); await tick(760);
    assert.deepStrictEqual(x.calls, ['gameplayStop', 'requestAd:midgame']);
    assert.ok(x.GA().busy(), 'screen blocked while the ad is up');
    assert.ok(x.doc.body.children.some(c => c.id === 'cg-adwait'));
    x.adQueue[0].adStarted(); x.adQueue[0].adFinished();
    assert.ok(!x.GA().busy());
    assert.ok(!x.dom.endDlg.find(c => c.id === 'cgOffer'), 'no offer at a break with an ad');
    x.$('eNext').click();
    assert.ok(x.UI().G.st.pages && x.UI().G.paused, 'the new recipe is picked first'); x.$('pageList').children[0].click();
    assert.strictEqual(x.calls[x.calls.length - 1], 'gameplayStart', 'next stage is gameplay again');
  });
  await test('stage 9 cleared: the boss-gold offer instead of a break; gold lands in the carried purse', async () => {
    const x = world(); await tick(5); x.frames(2);
    x.win.LGCG._setBoot(0);
    x.UI().prog().bestStage = 9;
    x.UI().startStage(x.win.LG.stageAt(8), null); x.frames(3);
    x.calls.length = 0;
    x.UI().G.st.result = 'win'; x.frames(1); await tick(760);
    assert.ok(!x.calls.includes('requestAd:midgame'));
    const offer = x.dom.endDlg.find(c => c.id === 'cgOffer'); assert.ok(offer && /\+200 gold/.test(offer.textContent), offer && offer.textContent);
    const g0 = x.UI().prog().run.chain.gold;
    offer.find(c => c._cls.has('cgwatch')).click();
    const ad = x.adQueue[x.adQueue.length - 1]; ad.adStarted(); ad.adFinished();
    assert.strictEqual(x.UI().prog().run.chain.gold, g0 + 200);
    assert.strictEqual(JSON.parse(x.data.get('lantern-garden:v1')).run.chain.gold, g0 + 200);
  });
  await test('"No thanks" just closes the offer; a chapter boss clear sends happytime', async () => {
    const x = world(); await tick(5); x.frames(2);
    x.win.LGCG._setBoot(0); x.UI().prog().bestStage = 12;
    x.UI().startStage(x.win.LG.stageAt(9), null); x.frames(3);
    x.calls.length = 0; x.UI().G.st.result = 'win'; x.frames(1); await tick(760);
    assert.ok(x.calls.includes('happytime'));
    const y = world(); await tick(5); y.frames(2); y.win.LGCG._setBoot(0); y.UI().prog().bestStage = 12;
    y.$('btnPlay').click(); y.frames(3); const st = y.UI().G.st; st.wave = 9; st.chain = 3; st.result = 'lose'; y.frames(1); await tick(760);
    const offer = y.dom.endDlg.find(c => c.id === 'cgOffer'); assert.ok(offer);
    offer.find(c => c._cls.has('cgskip')).click();
    assert.ok(!y.dom.endDlg.find(c => c.id === 'cgOffer'));
    assert.ok(!y.calls.includes('requestAd:rewarded'));
  });
  await test("share text inside CrazyGames is the code, not the page address", async () => {
    const x = world(); await tick(5); x.frames(2);
    x.UI().prog().bestStage = 3; x.UI().prog().cleared[0] = true;
    x.UI().startDaily(); x.frames(3);
    const st = x.UI().G.st; st.wave = 4; st.result = 'lose'; x.frames(1); await tick(760);
    const share = x.UI().G.share;
    assert.ok(share && /LG\d-/.test(share) && !/https?:|game\.example/.test(share), share);
    assert.ok(!x.dom.endDlg.find(c => c.id === 'cgOffer'), 'no rewarded offer on daily results');
  });
  await test('a large save stays far under the 1 MB SDK.data limit', () => {
    const S = require('../src/save.js'), LG = w.win.LG, d = S.defaults();
    for (let i = 0; i < 600; i++) { const id = LG.stageAt(i); d.cleared[id] = true; d.stars[id] = 3; d.best[id] = 99999; }
    for (let i = 0; i < 400; i++) d.daily[20250000 + i] = { s: 999, c: 'LG8-' + 'x'.repeat(40) };
    for (let i = 0; i < 200; i++) d.weekly[202500 + i] = { s: 999, c: 'LG8-' + 'x'.repeat(40) };
    Object.keys(LG.TOWERS).forEach(k => { d.codex[k] = 20261220; d.recipes[k] = 20261220; d.legends[k] = 20261220; d.shiny[k] = 1; });
    LG.META_KEYS.forEach(k => { d.meta[k] = 99999; });
    const saveLen = JSON.stringify(S.trimDaily(d)).length;
    const st = w.UI().G.st || LG.createGame(LG.stageAt(0), { seed: 1, rules: 11 });
    const runLen = LG.serialize(st).length;
    console.log('       save ' + (saveLen / 1024).toFixed(1) + ' KB (600 stages, 120 daily + 104 weekly records), run ' + (runLen / 1024).toFixed(1) + ' KB');
    assert.ok(saveLen + runLen < 300 * 1024);
  });

  console.log((fail ? fail + ' failed, ' : '') + pass + ' passed');
  process.exit(fail ? 1 : 0);
})();
