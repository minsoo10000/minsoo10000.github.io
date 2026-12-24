// node crazygames/cg-core.test.js — the CrazyGames layer with a fake SDK and a tiny fake page (no packages).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const CORE = fs.readFileSync(path.join(__dirname, 'cg-core.js'), 'utf8');
let failed = 0;
function test(name, fn) { return Promise.resolve().then(fn).then(() => console.log('ok  ' + name), e => { failed++; console.log('FAIL ' + name + '\n  ' + (e && e.stack || e)); }); }
const tick = (ms) => new Promise(r => setTimeout(r, ms || 0));

function el(tag) {
  return { tag, children: [], attrs: {}, text: '', textContent: '', parentNode: null, listeners: {},
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    appendChild(c) { c.parentNode = this; this.children.push(c); if (c.tag === 'script' && this.onScript) this.onScript(c); return c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; } };
}
function world(opts) {
  opts = opts || {};
  const calls = [], body = el('body'), ls = new Map();
  const gameSrc = el('script'); gameSrc.textContent = opts.game || 'window.__ran = (window.__ran || 0) + 1; window.__lang = (window.GAMEBOX_STORE && GAMEBOX_STORE.getItem("gamebox:lang"));';
  const doc = { body, documentElement: body, listeners: {},
    getElementById: id => id === 'cg-game' ? gameSrc : null, createElement: el,
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); } };
  class FakeCtx { constructor() { this.state = 'running'; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } }
  const win = { document: doc, setTimeout, Promise, listeners: {}, AudioContext: FakeCtx,
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    localStorage: { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) } };
  win.window = win;
  const data = new Map(), adQueue = [], settingsFns = [];
  if (opts.sdk !== false) {
    win.CrazyGames = { SDK: {
      environment: opts.env || 'crazygames',
      init: () => { calls.push('init'); return opts.initFail ? Promise.reject(new Error('x')) : opts.initHang ? new Promise(() => {}) : Promise.resolve(); },
      game: { settings: { muteAudio: !!opts.mute }, gameplayStart: () => calls.push('gameplayStart'), gameplayStop: () => calls.push('gameplayStop'),
        loadingStart: () => calls.push('loadingStart'), loadingStop: () => calls.push('loadingStop'), happytime: () => calls.push('happytime'),
        addSettingsChangeListener: f => settingsFns.push(f) },
      ad: { requestAd: (type, cb) => { calls.push('requestAd:' + type); adQueue.push(cb); }, hasAdblock: () => Promise.resolve(!!opts.adblock) },
      data: { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k), clear: () => data.clear() },
      user: { systemInfo: { locale: opts.locale || 'en-US', device: { type: 'desktop' } } }
    } };
  }
  body.onScript = s => vm.runInContext(s.text, ctx);
  const ctx = vm.createContext(win);
  vm.runInContext(CORE, ctx);
  return { win, calls, data, ls, adQueue, settingsFns, CG: win.CG, GA: win.GameAds, body, FakeCtx };
}

(async () => {
  await test('boots the game after SDK init, saves go to SDK.data, language from locale', async () => {
    const w = world({ locale: 'ko-KR' });
    w.CG.start(); await tick(); await tick(20);
    assert.strictEqual(w.win.__ran, 1);
    assert.deepStrictEqual(w.calls.slice(0, 2), ['init', 'loadingStart']);
    assert.strictEqual(w.data.get('gamebox:lang'), 'ko');
    assert.strictEqual(w.win.__lang, 'ko');
    assert.strictEqual(w.ls.size, 0, 'nothing written to plain localStorage');
    assert.ok(w.CG.usable());
  });
  await test('English when the locale is not Korean; an earlier pick is kept', async () => {
    const w = world({ locale: 'pt-BR' }); w.CG.start(); await tick(20);
    assert.strictEqual(w.data.get('gamebox:lang'), 'en');
    const w2 = world({ locale: 'ko' }); w2.data.set('gamebox:lang', 'en'); w2.CG.start(); await tick(20);
    assert.strictEqual(w2.data.get('gamebox:lang'), 'en');
  });
  await test('no SDK script (blocked): game still runs once with localStorage, ads say no', async () => {
    const w = world({ sdk: false }); w.CG.start(); await tick(20);
    assert.strictEqual(w.win.__ran, 1); assert.strictEqual(w.ls.get('gamebox:lang'), 'en');
    let got = null; w.GA.rewarded('x', ok => { got = ok; }); assert.strictEqual(got, false);
    assert.strictEqual(w.GA.breakAt('death', 'x'), false); assert.strictEqual(w.GA.canOffer('x'), false);
  });
  await test('disabled environment (own hosting): no SDK calls after init', async () => {
    const w = world({ env: 'disabled' }); w.CG.start(); await tick(20);
    assert.strictEqual(w.win.__ran, 1); assert.deepStrictEqual(w.calls, ['init']);
    w.GA.setPlaying(true); w.GA.breakAt('death', 'x'); assert.deepStrictEqual(w.calls, ['init']);
  });
  await test('init that fails or hangs still starts the game', async () => {
    const w = world({ initFail: true }); w.CG.start(); await tick(20); assert.strictEqual(w.win.__ran, 1);
    assert.strictEqual(w.CG.usable(), false);
  });
  await test('gameplayStart/Stop follow setPlaying without repeats', async () => {
    const w = world(); w.CG.start(); await tick(20); w.calls.length = 0;
    w.GA.setPlaying(true); w.GA.setPlaying(true); w.GA.setPlaying(false); w.GA.setPlaying(false); w.GA.setPlaying(true);
    assert.deepStrictEqual(w.calls, ['gameplayStart', 'gameplayStop', 'gameplayStart']);
  });
  await test('midgame: refused while playing; blocks the screen; mutes only once the ad starts', async () => {
    const w = world(); w.CG.start(); await tick(20);
    const ctx = new w.win.AudioContext(); assert.strictEqual(ctx.state, 'running');
    w.GA.setPlaying(true); assert.strictEqual(w.GA.breakAt('death', 'a'), false);
    w.GA.setPlaying(false); w.calls.length = 0;
    let shown = null, paused = 0, resumed = 0; w.GA.hooks({ pause: () => paused++, resume: () => resumed++ });
    w.GA.onPause(() => paused++); w.GA.onResume(() => resumed++);
    assert.strictEqual(w.GA.breakAt('death', 'a', s => { shown = s; }), true);
    assert.deepStrictEqual(w.calls, ['requestAd:midgame']);
    assert.ok(w.GA.busy()); assert.strictEqual(w.body.children.some(c => c.id === 'cg-adwait'), true);
    assert.strictEqual(ctx.state, 'running', 'not muted on request');
    w.adQueue[0].adStarted(); assert.strictEqual(ctx.state, 'suspended'); assert.strictEqual(paused, 2);
    ctx.resume(); assert.strictEqual(ctx.state, 'suspended', 'game cannot unmute during the ad');
    w.adQueue[0].adFinished();
    assert.strictEqual(ctx.state, 'running'); assert.strictEqual(shown, true); assert.strictEqual(resumed, 2);
    assert.ok(!w.GA.busy()); assert.strictEqual(w.body.children.some(c => c.id === 'cg-adwait'), false);
  });
  await test('midgame error (unfilled / cooldown): game goes on, nothing muted', async () => {
    const w = world(); w.CG.start(); await tick(20);
    let shown = null; w.GA.breakAt('next', 'b', s => { shown = s; });
    w.adQueue[0].adError({ code: 'unfilled' }); assert.strictEqual(shown, false); assert.ok(!w.GA.busy());
  });
  await test('rewarded: granted only on adFinished; offers spaced out; two failures pause offers', async () => {
    const w = world(); w.CG.start(); await tick(20);
    assert.ok(w.GA.canOffer('revive'));
    let r = null; w.GA.rewarded('revive', ok => { r = ok; }); w.adQueue[0].adStarted(); w.adQueue[0].adFinished();
    assert.strictEqual(r, true); assert.strictEqual(w.GA.canOffer('revive'), false, 'same offer waits');
    assert.ok(w.GA.canOffer('double'));
    w.GA.rewarded('double', ok => { r = ok; }); w.adQueue[1].adError({ code: 'unfilled' }); assert.strictEqual(r, false);
    w.GA.rewarded('other', ok => { r = ok; }); w.adQueue[2].adError({ code: 'other' });
    assert.strictEqual(w.GA.canOffer('third'), false, 'after two failures');
    assert.ok(w.GA.canOffer('third', Date.now() + 200000));
  });
  await test('no offers with an adblocker or while playing', async () => {
    const w = world({ adblock: true }); w.CG.start(); await tick(20);
    assert.strictEqual(w.GA.canOffer('x'), false);
    const w2 = world(); w2.CG.start(); await tick(20); w2.GA.setPlaying(true); assert.strictEqual(w2.GA.canOffer('x'), false);
  });
  await test('CrazyGames mute setting wins over the game', async () => {
    const w = world({ mute: true }); const ctx = new w.win.AudioContext(); w.CG.start(); await tick(20);
    assert.strictEqual(ctx.state, 'suspended'); ctx.resume(); assert.strictEqual(ctx.state, 'suspended');
    let m = null; w.CG.onMute(v => { m = v; }); assert.strictEqual(m, true);
    w.settingsFns[0]({ muteAudio: false }); assert.strictEqual(ctx.state, 'running'); assert.strictEqual(m, false);
  });
  await test('gameplayStart waits for loadingStop', async () => {
    const w = world({ game: 'GameAds.setPlaying(true);' }); w.CG.start(); await tick(40);
    const i = w.calls.indexOf('loadingStop'), j = w.calls.indexOf('gameplayStart');
    assert.ok(i >= 0 && j > i, w.calls.join(','));
  });
  await test('happytime is rate limited', async () => {
    const w = world(); w.CG.start(); await tick(20); w.calls.length = 0;
    w.GA.happy(); w.GA.happy(); assert.deepStrictEqual(w.calls, ['happytime']);
  });
  await test('a first visit presses the start button once; a returning player keeps the title', async () => {
    for (const saved of [false, true]) {
      let clicks = 0;
      const w = world();
      w.win.CG_AUTO = { keys: ['g:v1'], click: '#go' };
      w.win.document.querySelector = sel => sel === '#go' ? { click: () => { clicks++; }, getClientRects: () => [1] } : null;
      if (saved) w.data.set('g:v1', '{}');
      w.CG.start(); await tick(160);
      assert.strictEqual(clicks, saved ? 0 : 1);
    }
  });
  await test('cg-build: refuses AdSense, ../ paths and Game Box links', () => {
    const B = require('./cg-build.js');
    const base = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>x</title><link rel="manifest" href="../m.json"></head><body><script src="../season.js"></script><script src="../ads-config.js"></script><script>/*JS*/</script></body></html>';
    const out = B.make({ html: base, js: 'var a = "</script>";', inline: { '../season.js': 'var S=1;' }, drop: ['../ads-config.js'], title: 'X' });
    assert.ok(out.includes('data-cg="1"')); assert.ok(out.includes('id="cg-game"')); assert.ok(!out.includes('manifest'));
    assert.ok(out.includes('<\\/script')); assert.ok(out.includes('<title>X</title>'));
    assert.throws(() => B.make({ html: base, js: 'x="pagead2.googlesyndication.com"', inline: { '../season.js': '' }, drop: ['../ads-config.js'] }), /AdSense/);
    assert.throws(() => B.make({ html: base, js: '', drop: ['../ads-config.js'] }), /\.\.\/ path/);
  });
  await test('build: every game writes to --out=<folder>, else to the ignored games/crazygames/dist/<game>', () => {
    const B = require('./cg-build.js');
    assert.strictEqual(B.outDir('night-stall', ['node', 'build.js', '--crazygames']), path.join(__dirname, 'dist', 'night-stall'));
    assert.strictEqual(B.outDir('x', ['node', 'build.js', '--crazygames', '--out=/tmp/cg-a']), path.resolve('/tmp/cg-a'));
    assert.strictEqual(B.outDir('x', ['node', 'build.js', '--crazygames', '/tmp/cg-b']), path.resolve('/tmp/cg-b'), 'the older form still works');
    assert.strictEqual(B.outDir('x', ['node', 'build.js', '--crazygames', '--check']), path.join(__dirname, 'dist', 'x'));
    assert.ok(/^dist\/$/m.test(fs.readFileSync(path.join(__dirname, '.gitignore'), 'utf8')), 'dist/ is never committed');
    for (const g of ['tower-defense', 'idle-adventure', 'auto-battle', 'bounce-brigade', 'night-stall', 'skiffstamp']) {
      const tool = fs.readFileSync(path.join(__dirname, '..', g, 'tools', 'build.js'), 'utf8');
      assert.ok(/outDir\('/.test(tool) && !/\/mnt\//.test(tool), g + ' uses outDir and no machine-specific folder');
    }
  });
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})();
