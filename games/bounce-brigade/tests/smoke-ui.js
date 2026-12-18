// Boots the built index.html against a small fake DOM and canvas (no browser, no packages) and drives runs through window.BBUI.
// Catches script errors in ui.js and art.js that the rule tests can't see. node tests/smoke-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
let drawCalls = 0;
function ctx() {
  const grad = { addColorStop() {} };
  const base = { createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: () => ({ width: 10 }) };
  return new Proxy(base, { get(t, p) { if (p in t) return t[p]; return function () { drawCalls++; }; }, set(t, p, v) { t[p] = v; return true; } });
}
function el(id) {
  const o = { id, tagName: String(id).toUpperCase(), style: {}, dataset: {}, className: '', children: [], listeners: {}, attrs: {}, width: 300, height: 150,
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {}, appendChild(c) { this.children.push(c); return c; }, removeChild() {},
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    click() { (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
    fire(t, ev) { (this.listeners[t] || []).forEach(f => f(Object.assign({ target: this, pointerId: 1, preventDefault() {} }, ev))); },
    closest(sel) { const m = /^\[([a-z-]+)\]$/.exec(sel); if (m) return m[1] in this.attrs ? this : null; if (sel[0] === '#') return this.id === sel.slice(1) ? this : null; return null; },
    getContext: () => ctx(), setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 400 }),
    querySelectorAll: () => [], innerHTML: '', textContent: '', value: '', checked: false, offsetWidth: 10, disabled: false };
  return o;
}
const E = {}; ids.forEach(i => E[i] = el(i));
const doc = { getElementById: i => E[i] || null, createElement: t => el(t), querySelectorAll: () => [], addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {}, body: el('body'), hidden: false };
const store = {};
const timers = [];
const win = { document: doc, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  location: { hash: '', pathname: '/games/bounce-brigade/', href: 'https://x/games/bounce-brigade/' }, navigator: { vibrate() {}, clipboard: { writeText: () => Promise.resolve() } },
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener() {},
  setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, encodeURIComponent, decodeURIComponent };
win.window = win;
vm.createContext(win);
vm.runInContext(js, win, { filename: 'index.html' });
function flush() { while (timers.length) timers.shift()(); }
const U = win.BBUI, B = win.BB;
const fail = m => { console.error('SMOKE FAIL:', m); process.exit(1); };
if (!U) fail('BBUI missing');
if (!E.title.classList.contains('on')) fail('title not shown');
// first start shows the tutorial, then the run
E.btnPlay.click(); if (!E.tut.classList.contains('on')) fail('tutorial not shown'); E.btnTutOk.click();
let st = U.state(); if (!st || !E.play.classList.contains('on')) fail('run did not start');
// one real touch: press, drag, release, then let the animation play frame by frame
const arena = E.arena, sc = parseFloat(arena.style.width) / B.W;
arena.fire('pointerdown', { clientX: st.lx * sc, clientY: (B.H - 10) * sc });
arena.fire('pointermove', { clientX: (st.lx - 60) * sc, clientY: (B.H - 200) * sc });
arena.fire('pointerup', {});
if (U.state().phase !== 'fly') fail('release did not shoot');
let frames = 0; while (U.state().phase === 'fly' && frames++ < 20000) U.tick();
flush();
console.log('touch volley played in', frames, 'frames, draw calls', drawCalls);
if (!drawCalls) fail('nothing drawn');
// play on with the fast path; pick upgrades as they come
let n = 0;
function playOut(limit) {
  let c = 0;
  while (U.state() && !U.state().over && c++ < limit) {
    const s = U.state();
    if (s.phase === 'pick') { if (s.rerollsLeft && c % 7 === 0) U.reroll(); U.pick(n++ % 3); continue; }
    U.aim(40 + (n++ * 37) % 100);
    flush();
    if (c % 5 === 0) U.tick();
  }
  flush();
}
playOut(12);
const saved = JSON.parse(store['bounce-brigade:v1']);
if (!saved.run || saved.run.log.length < 6) fail('run not saved while playing');
// leave and come back: same board, same score
const before = JSON.stringify([U.state().score, U.state().ents.map(e => [e.t, e.col, e.row, e.hp])]);
E.btnPause.click(); E.btnHome.click(); E.btnPlay.click();
if (JSON.stringify([U.state().score, U.state().ents.map(e => [e.t, e.col, e.row, e.hp])]) !== before) fail('resume gave a different board');
console.log('resume keeps the board: true');
// the pick screen draws its cards
playOut(400);
if (!E.result.classList.contains('on')) fail('result not shown');
console.log('result:', E.resTitle.textContent, E.resScore.textContent, '|', E.resStats.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
console.log('rank line:', E.resRank.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
E.btnShare.click(); const code = (E.shareMsg.textContent.match(/#c=(\S+)/) || [])[1];
console.log('share code verifies:', !!code && B.verify(code).ok);
// screens
['btnMenu', 'btnMap', 'btnShop', 'btnCodex', 'btnVerify', 'btnSettings'].forEach(b => { E[b].click(); });
E.verifyIn.value = code; E.btnDoVerify.click(); console.log('verify screen:', E.verifyOut.textContent);
// pause on hide
U.start('D20261218'); (doc.l.visibilitychange || []).forEach(f => { doc.hidden = true; f(); doc.hidden = false; });
if (!E.pause.classList.contains('on')) fail('hiding the page did not pause'); E.btnResume.click();
playOut(400); console.log('daily done:', U.state().over, U.state().world);
// a later world with every unlock and shop bought
const d = U.data(); d.xp = 20000; d.candy = 5000; d.shop = { balls: 5, hearts: 3, reroll: 1, coins: 2 }; d.worldClear = { meadow: 1, cave: 1, snow: 1 }; d.starClear = { meadow: 3 }; d.world = 'castle';
E.btnMap.click(); if (!/data-star="meadow:3"/.test(E.mapList.innerHTML)) fail('star buttons missing');
U.startFree(); console.log('castle start balls', U.state().balls, 'hearts', U.state().hearts, 'pool', U.state().pool.length);
playOut(400); console.log('castle run:', U.state().cause, U.state().stagesCleared, 'stages');
// quit gives half
U.startFree(); U.aim(90); flush(); U.quit(); console.log('quit shows result:', E.result.classList.contains('on'), E.resTitle.textContent);
// a deeper star run
d.world = 'meadow'; d.starSel.meadow = 3; U.startFree(); if (U.state().star !== 3) fail('star not used'); console.log('star run key:', U.state().key);
playOut(400); console.log('star run:', U.state().cause, U.state().score);
// numbered stages: clear one with a careful aim, then the next starts from one button
const bot = require('../tools/bot.js'); let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
function playSmart(limit) { let c = 0; while (U.state() && !U.state().over && c++ < limit) { const s = U.state(); if (s.phase === 'pick') { U.pick(0); continue; } U.aim(bot.chooseAim(s, 'careful', rnd)); flush(); } flush(); }
U.data().stageTop = 0; U.startStage(1); playSmart(200);
if (U.state().cause !== 'clear') fail('careful aim could not clear stage 1');
console.log('stage 1:', E.resTitle.textContent, '|', E.resBadge.innerHTML.replace(/<[^>]+>/g, ''), '| next button:', E.btnAgain.textContent);
E.btnAgain.click(); if (U.state().stageNo !== 2) fail('next stage did not start');
playSmart(200); E.btnMenu.click(); E.btnMap.click();
if (!/data-stage="3"/.test(E.stageMap.innerHTML) || !/sbtn[^"]*locked[^"]*" data-stage="4"/.test(E.stageMap.innerHTML)) fail('stage map wrong');
console.log('stage map: stage 3 open, 4 locked; title button:', (E.btnMenu.click(), E.playLabel.textContent), '/', E.playSub.textContent);
if (U.startStage(9)) fail('locked stage started');
U.startStage(3); U.aim(90); flush(); U.startFree(); console.log('switching away keeps no half-played stage:', !!U.data().run && U.data().run.key[0] === 'F');
const d10 = U.data(); d10.stageTop = 79; U.startStage(80); console.log('stage 80 boss land:', U.state().world, U.state().bossAt === 1);
playSmart(300); console.log('stage 80:', U.state().cause, U.state().stars, 'stars');
console.log('SMOKE OK');
