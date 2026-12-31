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
  location: { hash: '', pathname: '/games/ember-keeper/', href: 'https://x/games/ember-keeper/' }, navigator: { languages: ['ko-KR', 'en'], vibrate() {}, clipboard: { writeText: () => Promise.resolve() } },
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
// a first-time player gets in with one tap: no tutorial in the way, a short hint on the banner instead
if (!/시작/.test(E.playMain.textContent) || !/한 번/.test(E.playSub.textContent)) fail('first-time title button: ' + E.playMain.textContent + ' / ' + E.playSub.textContent);
// this week's rule and the season are on the title; a journey started now carries the rule in its stage key
if (!/이번 주 규칙/.test(E.weekCard.innerHTML) || !/class="season"/.test(E.weekCard.innerHTML)) fail('no weekly rule on the title: ' + E.weekCard.innerHTML);
E.btnPlay.click();
if (T.parseKey(U.state().key).balance !== 1 || T.parseKey(U.state().key).week !== T.weekRule(T.dailyKey ? +(U.state().key, (() => { const x = new Date(); return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); })()) : 0).id) fail('journey key without this week\'s rule: ' + U.state().key);
console.log('weekly rule on the title and in the key: ' + U.state().key + ' · ' + E.weekCard.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
if (E.tut.classList.contains('on')) fail('tutorial blocks the first run');
if (!E.play.classList.contains('on')) fail('play screen not shown');
if (!/공격은 자동.*폭발.*끊고.*장작.*회복/.test(E.banner.innerHTML)) fail('no first-run hint: ' + E.banner.innerHTML);
if (win.GameAds.enabled) fail('ads should be off without a config');
// play with real frames: the loop must advance the clock, picks come up between waves
let guard = 0, locked = false;
while (U.state() && !U.state().over && guard++ < 40000) {
  // lock a skill card once: it moves to the front and stays through a reroll
  if (!locked && U.state().phase === 'offer' && U.state().offer.kind === 'skill' && U.state().offer.ch.length > 1 && T.SK[U.state().offer.ch[1]]) {
    if (!E.offer.classList.contains('on')) frames(1);
    const s0 = U.state(), id = s0.offer.ch[1], tap = i => ({ closest: sel => sel === '[data-lock]' ? { dataset: { lock: String(i) } } : null });
    if (!/data-lock="1"/.test(E.offerCards.innerHTML)) fail('no lock button on skill cards');
    E.offerCards.listeners.click[0]({ target: tap(1) });
    if (s0.lock !== id || s0.offer.ch[0] !== id || !/lockb on" data-lock="0" aria-pressed="true"/.test(E.offerCards.innerHTML)) fail('lock did not take: ' + s0.lock + ' ' + s0.offer.ch);
    if (s0.rerolls > 0) { U.reroll(); if (s0.offer.ch[0] !== id) fail('lock lost on reroll'); }
    console.log('lock: ' + id + ' stays first' + (s0.rerolls >= 0 ? ' through a reroll' : '') + '; offer now ' + s0.offer.ch.join(','));
    locked = true;
  }
  const s = U.state();
  if (s.phase === 'offer') { if (!E.offer.classList.contains('on')) frames(1); U.pick(0); continue; }
  if (!E.teach.classList.contains('hidden')) E[E.btnFlare.classList.contains('teachMe') ? 'btnFlare' : 'btnLog'].click();   // the first journey's lesson waits for its button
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
// you are the fire: a tap on the field changes nothing (no walking, no drags); the fire stays in the middle
const cvL = E.cv.listeners;
if (cvL.pointermove) fail('the field takes no drags');
const L = R.layout(), logN = st1.log.length;
if (cvL.pointerdown) cvL.pointerdown[0]({ pointerId: 7, isPrimary: true, clientX: L.offX + 300 * L.scale, clientY: L.offY + 200 * L.scale, preventDefault() {} });
frames(12);
if (st1.log.length !== logN && st1.log.slice(logN).some(x => /^g/.test(x))) fail('a field tap was logged');
if (st1.px !== T.FIREX || st1.py !== T.FIREY) fail('the fire moved: ' + st1.px + ',' + st1.py);
console.log('a field tap leaves the fire where it is: ' + st1.px + ',' + st1.py);
if (badNums) fail('non-finite numbers passed to canvas after tapping: ' + badNums);
// the evolution moment: the fight holds while the name comes up over a darkened field, and the frame stays finite
{
  const s = U.state(), t0 = s.t; s.ev.push({ k: 'evolve', id: 'bolt' }); frames(3);
  if (!E.evoMoment.classList.contains('on') || !/진화/.test(E.evoMoment.innerHTML) || !/처음/.test(E.evoMoment.innerHTML)) fail('evolution moment: ' + E.evoMoment.innerHTML);
  if (!/빛의 창이|씨앗을|한 번 더 터져요|벼락이|얼음으로|별똥별|울타리가/.test(E.evoMoment.innerHTML)) fail('evolution moment should say what the weapon can do now: ' + E.evoMoment.innerHTML);
  if (s.t > t0 + 2 && s.phase === 'fight') fail('the fight should hold during the evolution moment: ' + t0 + ' -> ' + s.t);
  if (badNums) fail('non-finite numbers in the evolution moment');
  const realNow = Date.now; Date.now = () => realNow() + 5000; frames(2); Date.now = realNow;
  console.log('evolution moment: ' + E.evoMoment.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}
// praise: a perfect burst, several kills close together, a comeback win; one line at a time, off in settings
{
  const s = U.state();
  s.ev.push({ k: 'perfect', n: 1 }); frames(1);
  if (!E.praise.classList.contains('on') || !/딱 맞춤/.test(E.praise.innerHTML)) fail('perfect praise: ' + E.praise.innerHTML);
  for (let i = 0; i < 5; i++) s.ev.push({ k: 'die', x: 200, y: 300, t: 'm', r: 8 }); frames(1);
  if (!E.multi.classList.contains('on') || !(parseInt(E.multi.textContent, 10) >= 5)) fail('multi kill count: ' + E.multi.textContent);
  E.praise.classList.remove('on'); s.ev.push({ k: 'perfect', n: 1 }); frames(1);
  if (E.praise.classList.contains('on')) fail('the same praise should wait a few seconds');
  if (!E.optPraise || !E.optAutoRow) fail('settings: praise switch and auto row');
  if (s.mode === 'free') {
    U.data().best[s.stageNo] = { score: s.score + 5 }; U.recordBase(); s.score += 10; frames(1);
    if (!/신기록/.test(E.praise.innerHTML)) fail('a new record mid-run should be praised: ' + E.praise.innerHTML);
    s.score += 10; E.praise.innerHTML = ''; frames(1); if (/신기록/.test(E.praise.innerHTML)) fail('the record praise comes once a run');
  }
  console.log('praise (' + s.mode + '): ' + E.praise.innerHTML.replace(/<[^>]+>/g, ' ') + ' / ' + E.multi.textContent);
}
// the field fits between the top bar and the buttons: nothing on it passes under them (56 px top bar, 110 px of buttons)
{
  R.resize({ t: 56, b: 110 }); const Lf = R.layout();
  if (Lf.offY < 56 - 0.5 || Lf.offY + T.H * Lf.scale > Lf.ch - 110 + 0.5 || Lf.offX < -0.5) fail('field overlaps the bars: ' + JSON.stringify(Lf));
  console.log('field between the bars: top ' + Lf.offY.toFixed(0) + ', bottom ' + (Lf.offY + T.H * Lf.scale).toFixed(0) + ' of ' + Lf.ch);
  R.resize({ t: 0, b: 0 });
}
// pause, go home, resume: the field must be the same
// the frames above let the fight go on, so about one run in a hundred levels up here; the game does not open pause over a choice
for (let i = 0; U.state().phase === 'offer' && i < 20; i++) { if (!E.offer.classList.contains('on')) frames(1); U.pick(0); }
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
  if (!/다음 스테이지 · .*1-2/.test(E.btnAgain.textContent)) fail('no next-stage button: ' + E.btnAgain.textContent);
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
console.log('stage map:', nodes, 'nodes, next stage glows:', nextOn, '|', E.chName.textContent, '|', E.playMain.textContent, E.playSub.textContent);
if (nodes !== 8 || (U.data().cleared === 1 && !nextOn)) fail('stage map');
E.chNext.click(); E.chPrev.click();
E.stageMap.listeners.click[0]({ target: { dataset: { stage: '5' } } });
if (U.data().stage === 5) fail('a locked stage was picked');
// screens open without errors
['btnResCamp', 'btnCampClose', 'btnResHome', 'btnCamp', 'btnCampClose', 'btnCodex', 'btnCodexClose', 'btnSettings', 'btnSetClose', 'btnVerify', 'btnVerifyClose'].forEach(b => E[b].click());
['sk', 'syn', 'evo', 'rel', 'foe'].forEach(t => E.codexTabs.listeners.click[0]({ target: { dataset: { tab: t } } }));
// buy something in the camp if affordable
const before = d.gold; E.campList.listeners.click[0]({ target: { dataset: { buy: 'g' }, parentNode: el('p') } });
console.log('camp buy works:', U.data().gold < before || before < 15);
{ // a purchase note sits at the top of the screen, so it never covers the last camp row
  const dd = U.data(), g0 = dd.gold; dd.gold = 100000; E.campList.listeners.click[0]({ target: { dataset: { buy: 'g' }, parentNode: el('p') } });
  if (!E.toast.classList.contains('top') || !E.toast.classList.contains('on')) fail('camp purchase note should sit at the top'); dd.gold = g0;
}
// a journey in progress: the title offers to go on, the run starts with the carried keeper, and survives closing
{
  const B = require('../tools/bot.js'), a = B.play('F401.s1h0.k.-', {}), carry = T.summary(a).next, dd = U.data();
  dd.journey = { hero: 'k', stage: 2, carry, at: 2, camp: {}, b0: 3 }; dd.run = null; E.btnSettings.click(); E.btnSetClose.click();
  if (!/이어 가기/.test(E.playMain.textContent) || !/1-2/.test(E.playSub.textContent)) fail('title should offer the journey: ' + E.playMain.textContent + ' ' + E.playSub.textContent);
  E.heroList.listeners.click[0]({ target: { dataset: { hero: 'm' } } }); if (dd.journey.hero !== 'k') fail('hero changed mid-journey');
  E.btnPlay.click(); E.btnTutOk && E.tut.classList.contains('on') && E.btnTutOk.click();
  const js = U.state(); if (js.stageNo !== 2 || js.carry !== carry || js.lv !== a.lv) fail('journey stage did not carry the keeper');
  guard = 0; while (js.phase !== 'fight' && guard++ < 400) { if (js.phase === 'offer') U.pick(0); else frames(1); }
  frames(1);
  { // the record line: this journey set out to beat 1-3, so a new record is clearing 1-4; waves left = rest of 1-2 + all of 1-3 and 1-4
    const left = js.waves - js.waveClear + T.stageInfo(3).waves + T.stageInfo(4).waves;
    if (E.bestLine.classList.contains('hidden') || E.bestLine.textContent !== '지난 최고 1-3 · 신기록까지 웨이브 ' + left + '개') fail('record line: "' + E.bestLine.textContent + '" want ' + left);
    console.log('record line: ' + E.bestLine.textContent);
    // the fire's colour steps up at Lv 6: once no choice is open, a short banner names the new colour
    js.ev.push({ k: 'lvl', lv: 6 }); const ph = js.phase; frames(1);
    if (ph !== 'offer' && !/불꽃이 한 단계 커졌어요/.test(E.banner.innerHTML)) fail('fire tier banner: ' + E.banner.innerHTML);
    if (!/노랑 불꽃/.test(E.banner.innerHTML) && ph !== 'offer') fail('tier colour name: ' + E.banner.innerHTML);
    if (win.EKR.fireTier(5) !== 0 || win.EKR.fireTier(6) !== 1) fail('fire tier steps every 5 levels');
    console.log('fire tier: ' + E.banner.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  frames(40); E.btnPause.click(); E.btnHome.click(); E.btnPlay.click();
  const js2 = U.state(); if (js2.t !== js.t || js2.lv !== js.lv || js2.carry !== carry || Math.abs(js2.hp - js.hp) > 1e-9) fail('carried run did not resume the same');
  E.btnPause.click(); E.btnGiveUp.click(); if (js2.over) fail('ending a journey should take a second tap');
  if (!/한 번 더/.test(E.btnGiveUp.textContent)) fail('no second-tap prompt');
  E.btnGiveUp.click(); U.tick(1);
  if (!js2.over || dd.journey || !/새 여정 · 1-1/.test(E.btnAgain.textContent)) fail('ending the journey: ' + E.btnAgain.textContent);
  if (!T.verify(T.shareCode(js2)).ok) fail('carried share code');
  console.log('journey: title offers 1-2, keeper carried (level ' + js.lv + '), resume matches, ending it starts again at 1-1');
  E.btnResHome.click(); if (!/시작/.test(E.playMain.textContent) || !/1-1/.test(E.playSub.textContent)) fail('title after a journey: ' + E.playMain.textContent + ' ' + E.playSub.textContent);
}
// daily
E.btnDaily.click(); if (U.state()) fail('daily preview unexpectedly started a game');
E.btnDailyPreview.click(); if (!U.state() || U.state().mode !== 'daily') fail('daily did not start');
console.log('daily key:', U.state().key);
// the two buttons (on the daily run, so the earlier share check stays clean)
E.btnTutOk && E.tut.classList.contains('on') && E.btnTutOk.click();
const sd = U.state(); guard = 0; while (sd.phase !== 'fight' && guard++ < 400) { if (sd.phase === 'offer') U.pick(0); else frames(1); }
if (sd.autoFlare) { E.btnAuto.click(); frames(2); }
sd.flareCd = 0; E.btnFlare.click(); if (!sd.log.some(x => /^f\d+$/.test(x))) fail('burst button');
sd.logCd = 0; sd.hp = sd.maxHp / 2; E.btnLog.click(); if (!sd.log.some(x => /^l\d+$/.test(x)) || sd.hp <= sd.maxHp / 2) fail('log button');
frames(3); E.btnAuto.click(); frames(2); if (!sd.autoFlare) fail('auto did not switch on');
if (!E.btnAuto.classList.contains('autoglow')) fail('auto on should light the button edge');
E.btnAuto.click(); frames(2); if (E.btnAuto.classList.contains('autoglow')) fail('auto off should drop the edge light'); E.btnAuto.click(); frames(2);
if (badNums) fail('non-finite numbers after the buttons: ' + badNums);
console.log('burst and log buttons work; auto toggles');

// ads: never while a run is being played, and off by default
{
  const GA = win.GameAds.make({ GAMEBOX_ADS: { enabled: true, client: 'ca-pub-1234567890' }, document: null, adsbygoogle: [] }, () => 0);
  GA.setPlaying(true); if (GA.breakAt('death')) fail('ad break during play');
  if (win.GameAds.breakAt('death')) fail('ad break with ads off');
  if (!E.adWrap.classList.contains('hidden')) fail('ad slot shown with ads off');
}
// a chest: drop a boss chest at the keeper's feet; after the wave its slots spin, the button shows them all, a second tap collects
{
  const s = U.state(), paused0 = E.pause.classList.contains('on'); s.drops.push({ k: 'chest', x: s.px, y: s.py, ox: s.px, oy: s.py, v: 2, age: 0 });
  let g = 0; while (!(s.phase === 'offer' && s.offer.kind === 'chest') && !s.over && g++ < 4000) { s.hp = s.maxHp; if (s.phase === 'offer') U.pick(0); else U.tick(30); }
  if (s.over || !E.offer.classList.contains('on')) fail('chest offer did not open: ' + [s.over, s.phase, s.offer && s.offer.kind, s.pendChest, g, s.drops.length, paused0].join('/'));
  const n = s.offer.rw.length; if (n < 3) fail('a boss chest gives 3 or 5 rewards: ' + n);
  if ((E.chestBox.innerHTML.match(/class="slot/g) || []).length !== n || E.btnChestTake.classList.contains('hidden') || !E.offerCards.classList.contains('hidden')) fail('chest slots not drawn');
  const gold0 = s.gold, picks0 = s.log.length; U.takeChest();
  if (!/slot got/.test(E.chestBox.innerHTML) || s.log.length !== picks0) fail('first tap should reveal, not collect');
  { const g = (E.chestBox.innerHTML.match(/chestHead g(\d) stop/) || [])[1]; if (g == null || !/보통|고급|희귀|영웅|전설/.test(E.chestBox.innerHTML)) fail('chest grade should stop on its colour: ' + E.chestBox.innerHTML.slice(0, 160));
    if (n >= 3 && +g < 2) fail('a chest with ' + n + ' rewards is at least rare: ' + g); }
  U.takeChest(); if (s.log.length !== picks0 + 1 || (s.offer && s.offer.kind === 'chest' && s.pendChest.length)) fail('second tap should collect');
  console.log('chest: ' + n + ' rewards revealed then collected (' + E.chestBox.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + ')');
}
// English: every screen redraws in English with no Korean left on the title or result
U.setLang('en');
if (!/Play|Continue|Keep going/.test(E.playMain.textContent)) fail('English title button: ' + E.playMain.textContent);
const hangul = /[\uAC00-\uD7A3]/;
['playMain', 'playSub', 'chName', 'chStars', 'stageBest', 'bestN', 'heroDesc'].forEach(id => { if (hangul.test(E[id].textContent)) fail('Korean left in English ' + id + ': ' + E[id].textContent); });
if (hangul.test(E.stageMap.innerHTML.replace(/aria-label="[^"]*"/g, (m) => { if (hangul.test(m)) fail('Korean in English map label: ' + m); return ''; }))) fail('Korean in English map');
E.btnCamp.click(); if (hangul.test(E.campList.innerHTML)) fail('Korean in English camp: ' + E.campList.innerHTML.slice(0, 200));
if (hangul.test(E.weekCard.innerHTML)) fail('Korean in the English weekly card: ' + E.weekCard.innerHTML);
['sk', 'syn', 'evo', 'rel', 'foe'].forEach(tb => { E.codexTabs.listeners.click[0]({ target: { dataset: { tab: tb } } }); if (hangul.test(E.codexBody.innerHTML)) fail('Korean in English codex ' + tb); });
console.log('English: title "' + E.playMain.textContent + ' · ' + E.playSub.textContent + '", map "' + E.chName.textContent + '"');
if (store['gamebox:lang'] !== 'en') fail('language not remembered under gamebox:lang');
U.setLang('ko');
// the shared season file is optional; any of its accepted shapes works, and anything else falls back to the month
{
  const month = U.season(); if (!/^(spring|summer|autumn|winter)$/.test(month)) fail('season without the file: ' + month);
  [['autumn', 'autumn'], [() => 'Summer', 'summer'], [{ id: 'spring' }, 'spring'], [{ season: 'fall' }, 'autumn'], [{ current: () => ({ id: 'winter' }) }, 'winter'], [{ current() { throw new Error('x'); } }, month], ['monsoon', month], [42, month]]
    .forEach(([g, want]) => { win.GameSeason = g; const got = U.season(); if (got !== want) fail('season shape ' + JSON.stringify(String(g)) + ' gave ' + got); });
  delete win.GameSeason;
  // every chapter's weather and every season draw cleanly, with and without reduced motion
  const R2 = win.EKR; ['spring', 'summer', 'autumn', 'winter'].forEach(se => { R2.setSeason(se); [1, 2, 3, 4, 5, 9].forEach(n => { R2.setStage(n); frames(4); }); });
  R2.setCalm(true); R2.setStage(2); frames(3); R2.setCalm(false);
  if (badNums) fail('non-finite numbers in the weather: ' + badNums);
  console.log('season: falls back to ' + month + ' without the file; 8 shapes checked; weather drawn for chapters 1-5 and the endless road');
}
// challenge link
win.location.hash = '#c=' + code;
// beating the record this journey set out to beat: a cheer when the stage is won, a line on the result, and the line turns gold
{
  const B = require('../tools/bot.js'), a = B.play('F402.s1h0.k.-', {}), carry = T.summary(a).next, dd = U.data(), jb = dd.journeyBest;
  dd.journey = { hero: 'k', stage: 2, carry, at: 2, camp: {}, b0: 1 }; dd.run = null; E.btnSettings.click(); E.btnSetClose.click();
  E.btnPlay.click(); E.btnTutOk && E.tut.classList.contains('on') && E.btnTutOk.click();
  const s = U.state(); let g = 0; while (!s.over && g++ < 6000) { s.hp = s.maxHp; if (s.phase === 'offer') { if (s.offer.kind === 'chest') U.takeChest(), U.takeChest(); else U.pick(0); } else U.tick(30); }
  frames(1);
  if (!s.won) fail('record stage was not won');
  if (!/신기록! 처음으로 1-2까지 깼어요/.test(E.resNews.innerHTML)) fail('result should name the new record: ' + E.resNews.innerHTML);
  if (!/신기록/.test(E.praise.innerHTML)) fail('the cheer when the record falls: ' + E.praise.innerHTML);
  if (!E.bestLine.classList.contains('past') || !/신기록 달리는 중/.test(E.bestLine.textContent)) fail('the line turns gold: ' + E.bestLine.textContent);
  console.log('record beaten: ' + E.bestLine.textContent + ' / ' + E.resNews.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60));
  E.btnResHome.click(); dd.journey = null; dd.run = null; dd.journeyBest = jb;
}
// an early loss with both buttons left alone offers to hand them over; never after a win, once auto is on, or past the first chapter
{
  const dd = U.data(), auto0 = dd.autoFlare, lose = () => { let s = U.state(), g = 0; while (!s.over && g++ < 200) { if (s.phase === 'offer') { if (s.offer.kind === 'chest') U.takeChest(), U.takeChest(); else U.pick(0); } else { s.fallen = true; s.revive = 0; s.hp = 0; T.quit(s); s.quit = false; U.tick(1); } } if (s.won) fail('that run should be lost'); };
  dd.autoFlare = false; dd.journey = null; dd.run = null; E.btnSettings.click(); E.btnSetClose.click(); E.btnPlay.click(); lose();
  if (E.btnRetry.classList.contains('hidden') || !/자동/.test(E.btnRetry.textContent)) fail('an early loss should offer auto: ' + E.btnRetry.textContent);
  E.btnRetry.click(); frames(1);
  if (!dd.autoFlare || U.state().over || !U.state().autoFlare || T.parseKey(U.state().key).stage !== 1) fail('the offer should turn auto on and start again');
  lose(); if (!E.btnRetry.classList.contains('hidden')) fail('auto is already on: nothing to offer');
  E.btnResHome.click(); dd.autoFlare = auto0; dd.run = null; dd.journey = null;
  console.log('early loss: offers burst and logs on auto');
}
console.log('smoke ok');
