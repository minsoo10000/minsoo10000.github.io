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
// SAVE=damaged|blocked boots with a save that can't be read: Play must still start a run, and the stored bytes must survive
const badSave = process.env.SAVE || '', staleRun = { key: '761.unreadable', log: 'x', journey: true },
  // SAVE=stale has a readable save whose open run cannot be replayed: the first Play explains it, the second starts fresh and keeps the run aside
  store = badSave === 'stale' ? { 'bounce-brigade:v1': JSON.stringify({ schema: 1, runs: 3, candy: 77, tut: true, run: staleRun }) } : badSave === 'ask' ? { 'bounce-brigade:v1': JSON.stringify({ schema: 1, runs: 3, tut: true }) } : badSave ? { 'bounce-brigade:v1': '{wrong-json' } : {};
const timers = [];
const win = { document: doc, localStorage: { getItem: k => { if (badSave === 'blocked') throw new Error('blocked'); return k in store ? store[k] : null; }, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  location: { hash: '', pathname: '/games/bounce-brigade/', href: 'https://x/games/bounce-brigade/' }, navigator: { languages: ['ko-KR', 'en'], vibrate() {}, clipboard: { writeText: () => Promise.resolve() } },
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
if (badSave === 'stale') {
  E.btnPlay.click();
  if (U.state() || !/한 번 더/.test(E.toast.textContent)) fail('an unreplayable run is not explained first: ' + E.toast.textContent);
  E.btnPlay.click();
  const kept = JSON.parse(store['bounce-brigade:v1']);
  if (!E.play.classList.contains('on') || !U.state()) fail('an unreplayable run blocks Play for good');
  if (kept.candy !== 77 || JSON.stringify(kept.staleRuns) !== JSON.stringify([staleRun])) fail('the old run was not kept aside');
  console.log('SMOKE OK (stale run)'); process.exit(0);
}
if (badSave === 'ask') {
  // One run is saved at a time. Starting another asks first: keep playing, end it, or go back; nothing ends without a press.
  const KEY = 'bounce-brigade:v1', saved = () => JSON.parse(store[KEY]), on = id => E[id].classList.contains('on');
  const week = () => { const b = el('btnWeek'); doc.l.click.forEach(f => f({ target: b })); };
  const now = new Date(), today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const daily = B.allBricksKey(B.dailyKey(today));
  E.btnDaily.click(); if (on('ask') || U.state().key !== daily) fail('the first run needs no question');
  E.btnPause.click(); E.btnHome.click(); week();
  if (on('ask') || U.state().mode !== 'weekly') fail('a run with no shot yet is replaced without a question');
  E.btnPause.click(); E.btnHome.click(); E.btnDaily.click(); if (on('ask')) fail('asked about an untouched run');
  U.aim(90); flush(); if (U.state().phase === 'pick') U.pick(0);
  E.btnPause.click(); E.btnHome.click();
  const pin = () => saved().run.key + '|' + saved().run.log, parked = pin(), before = saved();
  const same = why => { if (pin() !== parked || saved().candy !== before.candy || saved().runs !== before.runs) fail(why + ' touched the saved run'); };
  if (!saved().run.log) fail('the shot was not saved');
  week(); if (!on('ask') || U.state()) fail('another run ended the saved one without asking'); same('asking');
  if (!/오늘의 원정 \d+\/\d+ · /.test(E.askWhere.textContent) || !/이번 주 원정/.test(E.btnAskEnd.textContent) || !/절반.*기록/.test(E.askCost.textContent)) fail('the question does not say what ends: ' + E.askWhere.textContent + E.askCost.textContent);
  E.btnAskEnd.click(); if (!on('ask')) fail('a double tap ended the run'); same('a double tap');
  E.btnAskBack.click(); if (!on('title')) fail('back does not return to the title'); same('back');
  week(); doc.l.keydown.forEach(f => f({ key: 'Escape', target: doc.body, preventDefault() {} })); if (!on('title')) fail('Escape does not go back'); same('Escape');
  week(); E.btnAskKeep.click(); if (!on('play') || U.state().key !== daily || !U.state().log.length) fail('keep did not resume the saved run'); same('keep');
  E.btnPause.click(); E.btnHome.click();
  E.btnDaily.click(); if (!on('ask') || !/처음부터/.test(E.btnAskEnd.textContent)) fail('pressing the same run again must ask too'); same('the same run'); E.btnAskBack.click();
  week(); flush(); E.btnAskEnd.click();
  if (!on('play') || U.state().mode !== 'weekly' || saved().runs !== before.runs + 1 || saved().run.key !== U.state().key) fail('ending did not start the other run');
  // a journey stage still waits to be finished: no question, no way round a fall
  E.btnPause.click(); E.btnHome.click(); E.btnPlay.click(); U.quit(); E.btnMenu.click(); E.btnPlay.click();
  if (!U.state().journeyRun) fail('no journey to test');
  U.aim(90); flush(); if (!U.state().over && U.state().journeyRun && U.state().log.length) {
    E.btnPause.click(); E.btnHome.click(); const j = JSON.stringify(saved().run); E.btnDaily.click();
    if (on('ask') || !on('title') || JSON.stringify(saved().run) !== j) fail('a journey stage no longer waits');
  }
  console.log('SMOKE OK (ask before ending)'); process.exit(0);
}
if (badSave) {
  E.btnPlay.click();
  if (!E.play.classList.contains('on') || !U.state()) fail(badSave + ' save keeps the game from starting');
  if (store['bounce-brigade:v1'] !== '{wrong-json') fail(badSave + ' save was overwritten');
  if (!/없어요/.test(E.toast.textContent)) fail(badSave + ' save is not explained');
  console.log('SMOKE OK (' + badSave + ' save)'); process.exit(0);
}
// first start shows the tutorial, then the run
E.btnPlay.click(); if (E.tut.classList.contains('on')) fail('first play should start at once, not behind the tutorial');
if (!/^861\./.test(U.state().key) || !U.state().party || !U.state().ents.some(e => e.t === 'bomb') || U.state().ents.some(e => e.hp > 1)) fail('first browser start is not the one-hit picture wall');
if (!/겨누고/.test(E.hHint.textContent)) fail('first play hint missing');
let st = U.state(); if (!st || !E.play.classList.contains('on')) fail('run did not start');
// Switching devices must not let a previous controller press fire a keyboard-owned aim.
const testPad = { id:'mixed smoke', index:0, mapping:'standard', connected:true, axes:[0,0],
  buttons:Array.from({length:17},()=>({pressed:false,value:0})) };
win.navigator.getGamepads = () => testPad.connected ? [testPad] : [];
function samplePad(pressed) { testPad.buttons[0].pressed=pressed; testPad.buttons[0].value=pressed?1:0; U.tick(); }
function key(k) { for(const f of doc.l.keydown || []) f({key:k,target:doc.body,preventDefault(){}}); }
samplePad(false); samplePad(true); key('ArrowRight'); samplePad(false);
if (st.shots !== 0) fail('stale controller release fired a keyboard-owned aim');
key('Enter');
if (st.shots !== 1 || st.log[0] !== B.aimCode(92)) fail('explicit keyboard confirmation did not fire the expected aim');
testPad.connected=false; samplePad(false);
if (E.pause.classList.contains('on')) fail('passive controller disconnect paused a keyboard-owned shot');
U.data().run=null; U.start(st.key,true); st=U.state();
const mixArena=E.arena, mixGeo=B.geoOf(st), mixScale=parseFloat(mixArena.style.width)/mixGeo.W;
mixArena.fire('pointerdown',{clientX:st.lx*mixScale,clientY:(mixGeo.H-200)*mixScale});
key('ArrowRight'); key('Enter');
if (st.shots !== 0) fail('keyboard fired while a pointer owned the drag');
mixArena.fire('pointerup',{});
if (st.shots !== 1 || st.log[0] !== B.aimCode(90)) fail('pointer release did not fire the original aim exactly once');
U.data().run=null; U.start(st.key,true); st=U.state();
// one real touch: press, drag, release, then let the animation play frame by frame
const arena = E.arena, sc = parseFloat(arena.style.width) / B.W;
arena.fire('pointerdown', { clientX: st.lx * sc, clientY: (B.H - 10) * sc });
arena.fire('pointermove', { clientX: (st.lx - 60) * sc, clientY: (B.H - 200) * sc });
U.tick(); U.tick();   // draw a frame while aiming (the brick wall shows the first brick's number)
arena.fire('pointerup', {});
if (U.state().phase !== 'fly') fail('release did not shoot');
let frames = 0, clock = Date.now(); while (U.state().phase === 'fly' && frames++ < 20000) U.tick(clock += 16.7);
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
// A harder picture for the unfinished-checkpoint regression: stage 1 can already be at its cards after two good volleys.
U.data().run = null; U.start(B.partyJourneyKey(9, B.BASE_POOL), true);
for (let c=0;c<3;c++){U.aim(90);flush();}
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
// The retired free-run API now enters the current numbered journey, never an old world/star core.
const d = U.data(); d.run = null; d.journey = null;
U.startFree();
if (!U.state().journeyRun || U.state().stageNo !== 1) fail('retired free entry did not route to current journey');
U.quit();
// the stage journey: clear stage 1, carry everything into stage 2, fall back to 1 when it ends
const bot = require('../tools/bot.js'), BE = require('../src/engine.js'); let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
function playSmart(limit) { let c = 0; while (U.state() && !U.state().over && c++ < limit) { const s = U.state(); if (s.phase === 'pick') { U.pick(0); continue; } U.aim(bot.chooseAim(s, 'careful', rnd)); flush(); } flush(); }
const dj = U.data(); dj.journey = null; dj.stageTop = 0; dj.run = null;
U.startJourney(); if (!/^861\./.test(U.state().key) || !U.state().journeyRun) fail('journey did not start at stage 1');
const end1 = U.state();
{ let c = 0; while (end1.phase !== 'pick' && !end1.over && c++ < 60) { U.aim(bot.chooseAim(end1, 'careful', rnd)); flush(); } }
if (end1.phase !== 'pick') fail('careful aim could not clear stage 1');
if (!end1.offer.every(u => BE.UPS[u].ball)) fail('the first three cards should all be balls');
U.pick(0); flush();
if (end1.cause !== 'clear' || E.result.classList.contains('on')) fail('a cleared stage should go straight on, without the result screen');
console.log('stage 1 to 2:', E.toast.textContent);
const s2 = U.state();
if (s2.stageNo !== 2 || s2.balls !== end1.balls || JSON.stringify(s2.counts) !== JSON.stringify(end1.counts) || s2.hearts !== Math.min(end1.maxHearts, end1.hearts + 1)) fail('stage 2 did not carry hearts, balls and picks');
console.log('stage 2 carries: hearts', s2.hearts + '/' + s2.maxHearts, 'balls', s2.balls, 'picks', s2.ups.join(',') || '-');
// the surprise present: it shows over the board, one tap takes it for candy, then the next one waits another 30 seconds
{ const c0 = U.data().candy | 0; U.gift.show(); if (!U.gift.state().on || E.gift.classList.contains('hidden')) fail('surprise gift did not show');
  E.gift.click(); const got = (U.data().candy | 0) - c0;
  if (got < 3 || U.gift.state().on || !E.gift.classList.contains('hidden') || U.gift.state().t !== 0) fail('surprise gift not taken: ' + got);
  if (U.gift.take()) fail('a gift cannot be taken twice');
  console.log('surprise gift: +' + got + ' candy, toast:', E.toast ? E.toast.textContent : '');
  if (!BE.slotsOf(U.state()) || BE.slotsOf(U.state()).length !== 7) fail('the tall wall should have seven floor slots'); }
U.aim(90); flush();
{ const current = U.state(), key=current.key, log=JSON.stringify(current.log); U.startFree(); if (U.state().key !== key || JSON.stringify(U.state().log) !== log || !U.state().journeyRun) fail('retired free entry replaced a current journey'); }
E.btnMenu.click(); console.log('title button mid stage:', E.playLabel.textContent);
E.btnMap.click();
if (!/sbtn[^"]*next[^"]*" data-stage="2"/.test(E.stageMap.innerHTML) || !/sbtn[^"]*locked[^"]*" data-stage="3"/.test(E.stageMap.innerHTML)) fail('stage map wrong');
if (U.startStage(1)) fail('map started stage 1 in the middle of a journey');
E.btnPlay.click(); if (U.state().stageNo !== 2 || U.state().log.length !== 1) fail('resume lost the journey stage');
E.btnPause.click(); console.log('pause says:', E.pauseNote.textContent, '/', E.btnGiveUp.textContent);
E.btnGiveUp.click();
console.log('give up:', E.resTitle.textContent, '|', E.resWhy.textContent, '| button:', E.btnAgain.textContent);
if (U.data().journey || U.data().stageTop !== 1 || !(U.data().stageStars[1] > 0)) fail('giving up should end the journey and keep records');
E.btnAgain.click(); if (U.state().stageNo !== 1) fail('next journey should start at stage 1');
E.btnMenu.click(); console.log('title after a fall:', E.playLabel.textContent, '/', E.playSub.textContent);
// stage 80: a strong carry beats the boss of 별나라, and the journey goes on into the endless stages
E.btnPlay.click(); U.quit(); const strong = { hearts: 9, balls: 30, ups: Array(45).fill('power').concat(Array(6).fill('heart'), ['fire', 'split', 'first']) };
U.data().journey = { key: BE.journeyKey(80, BE.BASE_POOL, { power: 60, balls: 10 }, Object.assign(strong, { balls: 40 })), n: 80 };
U.startJourney(); console.log('stage 80 boss land:', U.state().world, U.state().bossAt === 1, 'power', U.state().power);
playSmart(300); console.log('stage 80:', U.state().cause, '|', E.resTitle.textContent, '|', E.resWhy.textContent, '|', E.btnAgain.textContent);
if (U.state().cause !== 'clear' || !U.data().journey || U.data().journey.n !== 81) fail('stage 80 should lead on to 81');
E.btnAgain.click(); console.log('stage 81:', U.state().stageNo, U.state().world, '| hud:', E.hStage.textContent);
if (U.state().stageNo !== 81) fail('stage 81 did not start');
if (Object.keys(U.state().rel).length !== 1) fail('the boss treasure from stage 80 was not carried'); console.log('treasure carried:', JSON.stringify(U.state().rel));
// a fork card: the pick screen shows the three choices for that ball, and picking one goes on to the next board
{ const s = U.state(); s.phase = 'pick'; s.offerKind = 'branch'; s.branchBall = 'fire'; s.offer = ['a', 'b', 'c']; s.bl.fire = 10;
  U.showPick(); console.log('fork screen:', E.pickTitle.textContent, '|', E.pickCards.children.length, 'cards');
  if (!/갈림길|fork/.test(E.pickTitle.textContent)) fail('fork screen title'); U.pick(1); console.log('fork picked:', JSON.stringify(s.br), s.phase);
  if (!s.br.fire || s.br.fire[1] !== 1 || s.phase !== 'aim') fail('fork pick did not apply'); }
// the endless shop: buy power twice, the next journey starts stronger
E.btnMenu.click(); U.data().candy = 1000; E.btnShop.click();
console.log('shop:', E.jshopList.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160));
if (!/data-shop-preview="candy">사탕 \+0% → 사탕 \+10%<\/span>/.test(E.jshopList.innerHTML)) fail('shop line should compare actual current and next candy bonus');
const ps = U.data().jshop.power | 0; for (let i = 0; i < 2; i++) { const b = el('x'); b.attrs['data-jbuy'] = ''; b.getAttribute = () => 'power'; b.closest = sel => sel === '[data-jbuy]' ? b : null; doc.l.click.forEach(f => f({ target: b })); }
if ((U.data().jshop.power | 0) !== ps + 2) fail('endless shop did not buy');
// a journey saved by the version with a last stage carries over
U.data().run = null; U.data().journey = { key: BE.chainKey(5, BE.BASE_POOL, {}, { hearts: 2, balls: 9, ups: ['power', 'fire'] }), n: 5 };
U.startJourney(); console.log('old journey carried over:', U.state().key);
if (!/^65\./.test(U.state().key) || U.state().hearts !== 2 || U.state().specials.join() !== 'fire') fail('old journey not carried over');
U.quit();
// a save from the single-stage version: its half-played stage resumes, then leads into the journey
E.btnMenu.click(); U.data().run = { key: BE.stageKey(5, BE.BASE_POOL), log: '' }; U.data().journey = null;
E.btnPlay.click(); if (U.state().key[0] !== 'S') fail('old stage save did not resume');
U.quit(); E.btnAgain.click(); if (!/^861\./.test(U.state().key)) fail('old stage result should lead into a fresh journey');
console.log('old stage save: resumed, then', E.resTitle.textContent ? 'journey started at stage 1' : '');
// language: the settings toggle switches every text and remembers the choice for the whole game box
E.btnMenu.click(); E.btnSettings.click(); E.langKo.click();
if (store['gamebox:lang'] !== 'ko' || win.BBL.lang() !== 'ko') fail('language not saved');
E.btnMenu.click(); console.log('title in Korean:', E.playLabel.textContent, '/', E.bestLine.textContent);
if (!/[\uac00-\ud7a3]/.test(E.playLabel.textContent)) fail('Korean title text');
E.btnSettings.click(); E.langEn.click(); E.btnMenu.click(); console.log('title in English:', E.playLabel.textContent, '/', E.bestLine.textContent);
if (/[\uac00-\ud7a3]/.test(E.playLabel.textContent + E.bestLine.textContent + E.playSub.textContent)) fail('Korean left in English title');
// ads: no config here, so nothing is ever asked for, and play marks the board as busy
if (win.GameAds.enabled()) fail('ads should be off without a config');
E.btnPlay.click(); if (!win.GameAds._state.playing) fail('ads should know a board is being played'); U.quit();
if (win.GameAds._state.playing) fail('result screen is not play');
if (win.GameAds._state.log.length) fail('an ad was asked for with ads off');
// weekly run: the title card's button starts this week's key (Z or 5 + Monday), with this week's rule
E.btnMenu.click(); if (!/btnWeek/.test(E.weekBox.innerHTML)) fail('weekly card missing on the title');
console.log('weekly card:', E.weekBox.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), '| season chip:', E.seasonChip.textContent);
{ const b = el('btnWeek'); doc.l.click.forEach(f => f({ target: b })); }
const ws = U.state(); if (!ws || ws.mode !== 'weekly' || !/^7[Z5]\d{8}$/.test(ws.key) || !ws.det || !ws.rule) fail('weekly button did not start a weekly run: ' + (ws && ws.key));
// brick HP numbers and stripes: both settings draw without errors on the wall
E.btnPause.click(); E.btnResume.click();
E.setHpNums.checked = true; E.setHpMarks.checked = true; E.setHpNums.fire('change');
if (!U.data().hpNums || !U.data().hpMarks) fail('HP settings not saved');
{ const before = drawCalls; for (let i = 0; i < 3; i++) U.tick(); if (drawCalls - before < 50) fail('wall with HP numbers drew too little'); }
// awakening: a ball reaching level 25 wakes up, and the next shot sweeps the board
U.quit(); E.btnMenu.click(); U.start('Z20261221');      // on the older wall, whatever today is
{ let c = 0; while (U.state().phase !== 'pick' && !U.state().over && c++ < 400) { U.aim(bot.chooseAim(U.state(), 'careful', rnd)); flush(); } }
const as = U.state(); if (as.phase !== 'pick') fail('no pick reached on the weekly run');
as.offer = ['fire', 'fire', 'fire']; as.offerKind = ''; if (!as.bl.fire) as.specials.push('fire'); as.bl.fire = 24;
U.pick(0); flush();
if (as.sweep !== 1 || as.awk.fire !== 1) fail('level 25 did not awaken the ball');
const alive0 = as.ents.filter(e => !e.dead && B.FOES[e.t].kind !== 'o' && !B.FOES[e.t].boss).length;
U.aim(bot.chooseAim(as, 'careful', rnd)); flush(); for (let i = 0; i < 5; i++) U.tick();
if (as.sweep !== 0) fail('the sweep shot was not used');
console.log('awakening sweep: bricks before', alive0, '-> after', as.ents.filter(e => !e.dead && B.FOES[e.t].kind !== 'o' && !B.FOES[e.t].boss).length);
E.setHpNums.checked = false; E.setHpMarks.checked = false; E.setHpNums.fire('change'); U.quit();
// a fall next to a half-beaten boss says how close it was; the praise setting saves
E.btnMenu.click(); E.btnPlay.click();
{ const s = U.state(); s.ents.push({ id: 9999, t: 'boss', col: 10, row: 2, w: 8, h: 4, hp: 12, max: 100, shield: 0, frozen: 0, skip: 0 }); s.over = true; s.cause = 'hearts'; s.phase = 'over'; U.finish(); }
console.log('result line:', E.resWhy.textContent.slice(0, 60));
if (!/12%/.test(E.resWhy.textContent)) fail('near-miss boss line missing');
E.setPraise.checked = false; E.setPraise.fire('change'); if (U.data().praise !== false) fail('praise setting not saved'); E.setPraise.checked = true; E.setPraise.fire('change');
// the hub's season.js is optional: a GameSeason that throws or says nonsense still leaves a season on the title
win.GameSeason = { current() { throw new Error('x'); } }; E.btnMenu.click();
if (!E.seasonChip.textContent) fail('season chip empty without a working GameSeason');
console.log('SMOKE OK');
