// Boots the built index.html against a small fake DOM (no browser, no packages) and drives runs through window.EKUI.
// Catches script errors in ui.js and render.js that the rule tests can't see. node tests/smoke-ui.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
let drawCalls = 0, badNums = 0;
function ctx2d() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      return (...a) => { drawCalls++; if (a.some(x => typeof x === 'number' && !isFinite(x))) badNums++; };
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function el(id, tag) {
  const o = { id, tagName: tag || 'div', style: {}, dataset: {}, className: '', children: [], listeners: {}, parentNode: null,
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {}, appendChild(c) { this.children.push(c); return c; }, removeChild() {},
    setAttribute() {}, getAttribute() { return null; }, click() { (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
    closest() { return this; }, querySelector() { return el('q'); }, querySelectorAll() { return []; }, getContext() { return ctx2d(); },
    getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; },
    innerHTML: '', textContent: '', value: '', checked: false, clientWidth: 375, clientHeight: 667, offsetWidth: 10, disabled: false, width: 360, height: 520 };
  return o;
}
const E = {}; ids.forEach(i => E[i] = el(i));
E.title.classList.add('on');
const doc = { getElementById: i => E[i] || null, createElement: t => el('new', t), querySelectorAll: () => [], addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {}, body: el('body'), hidden: false };
const store = {};
const timers = [];
let rafQ = [];
const win = { document: doc, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  location: { hash: '', pathname: '/games/ember-keeper/', href: 'https://x/games/ember-keeper/' }, navigator: { vibrate() {}, clipboard: { writeText: () => Promise.resolve() } },
  setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, requestAnimationFrame: f => { rafQ.push(f); return rafQ.length; },
  innerHeight: 800, devicePixelRatio: 2, addEventListener() {}, PointerEvent: function () {}, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, Proxy, Set, encodeURIComponent, decodeURIComponent };
win.window = win;
vm.createContext(win);
vm.runInContext(js, win, { filename: 'index.html' });
const fail = m => { console.error('SMOKE FAIL:', m); process.exit(1); };
const U = win.EKUI, T = win.EK;
if (!U || !T) fail('EKUI missing');
let now = 1000;
function frames(n) { for (let i = 0; i < n; i++) { const q = rafQ; rafQ = []; now += 33; q.forEach(f => f(now)); } }
// first start shows the tutorial, the field draws, nothing advances until it is closed
E.btnPlay.click();
if (!E.tut.classList.contains('on')) fail('tutorial not shown');
frames(5); if (U.state().t !== 0) fail('time moved behind the tutorial');
E.btnTutOk.click();
if (!E.play.classList.contains('on')) fail('play screen not shown');
// play with real frames: the loop must advance the clock, picks come up between waves
let guard = 0;
while (U.state() && !U.state().over && guard++ < 40000) {
  const s = U.state();
  if (s.phase === 'offer') { if (!E.offer.classList.contains('on')) frames(1); U.pick(0); continue; }
  frames(1);
  if (s.t > 600 && !s._saved) { s._saved = 1; break; }
}
const st1 = U.state();
if (st1.t < 300) fail('loop did not advance: t=' + st1.t);
if (drawCalls < 1000) fail('nothing drawn');
if (badNums) fail('non-finite numbers passed to canvas: ' + badNums);
console.log('frames advance the fight: t=' + st1.t + ', wave ' + st1.wave + ', draw calls ' + drawCalls);
// the field fills the screen: check a narrow phone (375x667) and a tall one (430x932 minus its safe areas)
const R = win.EKR;
[[375, 667], [430, 932 - 59 - 34]].forEach(([w, h]) => {
  E.cv.clientWidth = w; E.cv.clientHeight = h; R.resize(); frames(1);
  const L = R.layout(), fw = T.W * L.scale, fh = T.H * L.scale;
  if (fw > w + 0.5 || fh > h + 0.5) fail('field does not fit ' + w + 'x' + h);
  if (fw < w - 1 && fh < h - 1) fail('field leaves room on both sides at ' + w + 'x' + h);
  if (Math.abs(L.offX - (w - fw) / 2) > 0.5 || Math.abs(L.offY - (h - fh) / 2) > 0.5) fail('field not centred');
  const f = R.toField(L.offX + T.FIREX * L.scale, L.offY + T.FIREY * L.scale);
  if (Math.abs(f.x - T.FIREX) > 0.01 || Math.abs(f.y - T.FIREY) > 0.01) fail('screen to field mapping');
  if (E.cv.width !== Math.round(w * 2) || E.cv.height !== Math.round(h * 2)) fail('canvas backing size');
  console.log('screen ' + w + 'x' + h + ': field ' + fw.toFixed(0) + 'x' + fh.toFixed(0) + ' (' + Math.round(100 * fw * fh / (w * h)) + '% of the screen), fire ' + (L.offX + T.FIREX * L.scale).toFixed(0) + ',' + (L.offY + T.FIREY * L.scale).toFixed(0));
});
if (badNums) fail('non-finite numbers passed to canvas after resize: ' + badNums);
// one tap on the field sends the keeper there; no drag controls remain; the two buttons work
const cvL = E.cv.listeners;
if (!cvL.pointerdown || cvL.pointermove) fail('field should take taps, not drags');
const L = R.layout(), px0 = st1.px, sx = L.offX + (st1.px + 90) * L.scale, sy = L.offY + st1.py * L.scale;
cvL.pointerdown[0]({ pointerId: 7, isPrimary: true, clientX: sx, clientY: sy, preventDefault() {} });
if (!st1.log.some(x => /^g\d+:\d+:\d+$/.test(x))) fail('tap was not logged');
frames(12);
if (!(st1.px > px0 + 20)) fail('tap did not move the keeper: ' + px0 + '→' + st1.px);
console.log('a tap moves the keeper: x ' + px0.toFixed(1) + ' → ' + st1.px.toFixed(1) + ' (target ' + st1.tx + ')');
if (badNums) fail('non-finite numbers passed to canvas after tapping: ' + badNums);
// pause, go home, resume: the field must be the same
E.btnPause.click(); if (!E.pause.classList.contains('on')) fail('pause overlay');
const saved = JSON.parse(store['ember-keeper:v1']);
if (!saved.run || saved.run.t !== st1.t) fail('run not saved on pause');
const snap = JSON.stringify([st1.t, st1.hp, st1.kills, st1.px, st1.py, st1.warns.length, st1.enemies.map(e => [e.x, e.y, e.hp])]);
E.btnHome.click(); if (!E.title.classList.contains('on')) fail('home');
E.btnPlay.click();
const st2 = U.state();
const snap2 = JSON.stringify([st2.t, st2.hp, st2.kills, st2.px, st2.py, st2.warns.length, st2.enemies.map(e => [e.x, e.y, e.hp])]);
console.log('resume gives the same field:', snap === snap2);
if (snap !== snap2) fail('resume differs');
// finish the run quickly with direct ticks
guard = 0;
while (U.state() && !U.state().over && guard++ < 5000) { const s = U.state(); if (s.phase === 'offer') U.pick(0); else U.tick(60); }
if (!E.result.classList.contains('on')) fail('result not shown');
console.log('result:', E.resTitle.textContent, '|', E.resScore.textContent, 'pts | gold', E.resGold.textContent, '|', E.resNews.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const d = U.data(); if (d.runs !== 1 || d.run) fail('run not recorded');
// a win moves the journey on to the next stage; a loss sends the next journey back to 1-1
if (U.state().won) {
  if (!/다음 스테이지 · 1-2/.test(E.btnAgain.textContent)) fail('no next-stage button: ' + E.btnAgain.textContent);
  if (!/★/.test(E.resStars.innerHTML)) fail('no stars on the result');
  if (d.cleared !== 1 || !d.journey || d.journey.stage !== 2 || !d.journey.carry) fail('journey not moved on');
} else {
  if (!/새 여정 · 1-1/.test(E.btnAgain.textContent) || d.journey) fail('a lost journey should start again at 1-1: ' + E.btnAgain.textContent);
}

// share code verifies
E.btnShare.click();
const code = U.state() && T.shareCode(U.state());
console.log('share code verifies:', T.verify(code).ok);
if (!T.verify(code).ok) fail('share code');
E.btnResHome.click();
const nodes = (E.stageMap.innerHTML.match(/class="node/g) || []).length, nextOn = /node[^"]*next[^"]*" data-stage="2"/.test(E.stageMap.innerHTML);
console.log('stage map:', nodes, 'nodes, next stage glows:', nextOn, '|', E.chName.textContent, '|', E.btnPlay.textContent);
if (nodes !== 8 || (U.data().cleared === 1 && !nextOn)) fail('stage map');
E.chNext.click(); E.chPrev.click();
E.stageMap.listeners.click[0]({ target: { dataset: { stage: '5' } } });
if (U.data().stage === 5) fail('a locked stage was picked');
// screens open without errors
['btnResCamp', 'btnCampClose', 'btnResHome', 'btnCamp', 'btnCampClose', 'btnCodex', 'btnCodexClose', 'btnSettings', 'btnSetClose', 'btnVerify', 'btnVerifyClose'].forEach(b => E[b].click());
['sk', 'syn', 'rel', 'foe'].forEach(t => E.codexTabs.listeners.click[0]({ target: { dataset: { tab: t } } }));
// buy something in the camp if affordable
const before = d.gold; E.campList.listeners.click[0]({ target: { dataset: { buy: 'g' }, parentNode: el('p') } });
console.log('camp buy works:', U.data().gold < before || before < 15);
// a journey in progress: the title offers to go on, the run starts with the carried keeper, and survives closing
{
  const B = require('../tools/bot.js'), a = B.play('F401.s1h0.k.-', {}), carry = T.summary(a).next, dd = U.data();
  dd.journey = { hero: 'k', stage: 2, carry, at: 2, camp: {} }; dd.run = null; E.btnSettings.click(); E.btnSetClose.click();
  if (!/여정 이어 가기 · 1-2/.test(E.btnPlay.textContent)) fail('title should offer the journey: ' + E.btnPlay.textContent);
  E.heroList.listeners.click[0]({ target: { dataset: { hero: 'm' } } }); if (dd.journey.hero !== 'k') fail('hero changed mid-journey');
  E.btnPlay.click(); E.btnTutOk && E.tut.classList.contains('on') && E.btnTutOk.click();
  const js = U.state(); if (js.stageNo !== 2 || js.carry !== carry || js.lv !== a.lv) fail('journey stage did not carry the keeper');
  guard = 0; while (js.phase !== 'fight' && guard++ < 400) { if (js.phase === 'offer') U.pick(0); else frames(1); }
  frames(40); E.btnPause.click(); E.btnHome.click(); E.btnPlay.click();
  const js2 = U.state(); if (js2.t !== js.t || js2.lv !== js.lv || js2.carry !== carry || Math.abs(js2.hp - js.hp) > 1e-9) fail('carried run did not resume the same');
  E.btnPause.click(); E.btnGiveUp.click(); if (js2.over) fail('ending a journey should take a second tap');
  if (!/한 번 더/.test(E.btnGiveUp.textContent)) fail('no second-tap prompt');
  E.btnGiveUp.click(); U.tick(1);
  if (!js2.over || dd.journey || !/새 여정 · 1-1/.test(E.btnAgain.textContent)) fail('ending the journey: ' + E.btnAgain.textContent);
  if (!T.verify(T.shareCode(js2)).ok) fail('carried share code');
  console.log('journey: title offers 1-2, keeper carried (level ' + js.lv + '), resume matches, ending it starts again at 1-1');
  E.btnResHome.click(); if (!/새 여정 · 1-1/.test(E.btnPlay.textContent)) fail('title after a journey: ' + E.btnPlay.textContent);
}
// daily
E.btnDaily.click(); if (!U.state() || U.state().mode !== 'daily') fail('daily did not start');
console.log('daily key:', U.state().key);
// the two buttons (on the daily run, so the earlier share check stays clean)
E.btnTutOk && E.tut.classList.contains('on') && E.btnTutOk.click();
const sd = U.state(); guard = 0; while (sd.phase !== 'fight' && guard++ < 400) { if (sd.phase === 'offer') U.pick(0); else frames(1); }
if (sd.autoFlare) { E.btnAuto.click(); frames(2); }
sd.flareCd = 0; E.btnFlare.click(); if (!sd.log.some(x => /^f\d+$/.test(x))) fail('burst button');
sd.logCd = 0; sd.hp = sd.maxHp / 2; E.btnLog.click(); if (!sd.log.some(x => /^l\d+$/.test(x)) || sd.hp <= sd.maxHp / 2) fail('log button');
frames(3); E.btnAuto.click(); frames(2); if (!sd.autoFlare) fail('auto did not switch on');
if (badNums) fail('non-finite numbers after the buttons: ' + badNums);
console.log('burst and log buttons work; auto toggles');
// challenge link
win.location.hash = '#c=' + code;
console.log('smoke ok');
