// Boots the built index.html against a small fake DOM (no browser, no packages) and drives it through window.IAUI.
// Catches script errors in ui.js and render.js that the rule tests can't see. node tests/smoke-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
function el(id) {
  const o = { id, style: {}, dataset: {}, className: '', children: [], listeners: {},
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, removeEventListener() {}, appendChild(c) { this.children.push(c); return c; }, removeChild() {},
    setAttribute() {}, getAttribute(k) { return k.startsWith('data-') ? (this.dataset[k.slice(5)] ?? null) : null; }, click() { (this.listeners.click || []).forEach(f => f({ target: this, preventDefault() {}, stopPropagation() {} })); },
    closest() { return null; }, querySelectorAll() { return []; }, innerHTML: '', textContent: '', value: '', checked: false, offsetWidth: 10, disabled: false };
  return o;
}
const E = {}; ids.forEach(i => E[i] = el(i));
const doc = { getElementById: i => E[i] || null, createElement: t => el(t), querySelectorAll: () => [], addEventListener(t, f) { (doc.l[t] = doc.l[t] || []).push(f); }, l: {}, body: el('body'), hidden: false };
const store = {};
let fakeNow = Date.UTC(2026, 11, 18, 3, 0, 0);
class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(fakeNow); } static now() { return fakeNow; } }
const win = { document: doc, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  location: { hash: '', pathname: '/games/idle-adventure/', href: 'https://x/games/idle-adventure/' }, navigator: {},
  setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, console, Math, Date: FDate, JSON, Object, Array, String, Number, Promise, Error };
win.window = win;
vm.createContext(win);
vm.runInContext(js, win, { filename: 'index.html' });
const U = win.IAUI, IA = win.IA, D = win.IAD;
const fail = m => { console.error('SMOKE FAIL:', m); process.exit(1); };
const btn = (data) => ({ dataset: data, getAttribute(k) { return k.startsWith('data-') ? (data[k.slice(5)] ?? null) : null; } });
if (!U) fail('IAUI missing');
const on = id => E[id].classList.contains('on');
// first visit: the title screen with one big button
if (!on('ovTitle')) fail('first visit should show the title');
U.act('start', btn({}));
if (on('ovTitle') || U.open()) fail('one tap should start the game');
let ts = 1000;
function play(sec) { for (let i = 0; i < sec * 10; i++) { ts += 100; fakeNow += 100; U.loop(ts); } }
play(90);
let d = U.d();
console.log('after 90 s: stage', E.hStage.textContent, E.hRegion.textContent, '| gold', E.hGold.textContent, '| kills', d.kills, '| main button:', E.mainLabel.textContent, '/', E.mainSub.textContent);
if (d.kills < 5) fail('the party did not fight');
if (!E.mainLabel.textContent) fail('the main button has no words');
// the big button grows everyone
d.gold += 5000; U.act(E.btnMain.getAttribute ? 'trainAll' : 'trainAll', btn({}));
if (!(d.heroes.bori.lv > 1)) fail('main button did not level up');
// every round icon opens its sheet in both languages
for (const lang of ['ko', 'en']) {
  U.setLang(lang);
  ['party', 'bag', 'map', 'camp', 'home', 'codex'].forEach(t => { U.openSheet(t); if (!E.sheetBody.innerHTML.length || !on('ovSheet')) fail('empty sheet ' + t); if (/undefined|NaN/.test(E.sheetBody.innerHTML)) fail(lang + ' sheet ' + t + ' shows undefined/NaN'); });
  U.act('close', btn({}));
}
if (!/Level everyone|Gathering gold|Try/.test(E.mainLabel.textContent)) fail('English main button: ' + E.mainLabel.textContent);
if (!/Campfire Company/.test(doc.title || '')) fail('English title not set: ' + doc.title);
U.setLang('ko');
console.log('sheets render in ko and en: true');
play(600); d = U.d();
console.log('after 11 min: best', d.best, IA.stageCode(Math.max(1, d.best)), '| companions', Object.keys(d.heroes).length, '| bag', d.inv.length, '| embers', d.embers);
U.act('autoEquip', btn({})); U.act('sellSpare', btn({}));
U.showHero('bori'); if (!on('ovHero')) fail('hero sheet did not open');
if (/undefined|NaN/.test(E.heroBody.innerHTML)) fail('hero sheet shows undefined/NaN');
U.act('lv10', btn({ id: 'bori' }));
U.act('slot', btn({ id: 'bori', slot: 'w' })); U.act('back', btn({}));
if (d.inv.length) { U.act('equipPick', btn({ item: String(d.inv[0].id) })); if (on('ovPick')) U.act('pick', btn({ i: '0' })); }
U.act('move', btn({ id: d.party[1], dir: '-1' })); U.act('close', btn({}));
// the golden ember
U.ember.on = true; U.catchEmber(); if (!(U.G().boostT > 0)) fail('ember did not start the gold boost');
// daily dungeon
U.act('daily', btn({})); if (U.G().b.mode !== 'daily') fail('daily did not start');
play(200); console.log('daily record:', JSON.stringify(d.daily), '| mode now', U.G().b.mode);
// pick an earlier stage: auto turns off and the party stays there
U.act('floor', btn({ n: '1' })); if (d.auto) fail('picking an old stage should turn auto off');
play(40); if (U.G().b.n !== 1) fail('did not stay on stage 1');
// stars: every card and the scene show them, boss wins raised them
U.openSheet('party'); if ((E.sheetBody.innerHTML.match(/class="stars b/g) || []).length < IA.party(d).length + 1) fail('party cards should show stars');
U.openSheet('codex'); if (!/class="stars b/.test(E.sheetBody.innerHTML)) fail('codex should show stars'); U.act('close', btn({}));
console.log('stars:', IA.party(d).map(id => id + ' ' + IA.starOf(d, id)).join(', '), '| ceiling', IA.starCap(d), '| brightest ever', d.topStar);
if (!(d.topStar > 2)) fail('boss wins should have raised stars by now');
d.embers += 50; D.CAMP.forEach(c => U.act('camp', btn({ id: c.id })));
console.log('camp:', JSON.stringify(d.camp));
// go home: two taps, a result sheet, and the trip starts over with starlight
d.best = Math.max(d.best, 30); d.runBest = Math.max(d.runBest, 30);
U.openSheet('home'); U.act('home', btn({})); if (!/한 번 더/.test(E.sheetBody.innerHTML)) fail('home needs a second tap');
U.act('home', btn({})); if (!on('ovDone')) fail('home result not shown'); if (!(d.star > 0) || d.runBest !== 0) fail('going home did not work');
if (!/class="homeRecap"/.test(E.doneBody.innerHTML) || (E.doneBody.innerHTML.match(/<dd>/g) || []).length !== 2) fail('home recap misses one of the comparisons');
console.log('home:', E.doneBody.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
U.act('doneOk', btn({ kind: 'home' }));
let starShows = 0; while (U.open() === 'ovJoin') { if (/stars b/.test(E.joinBody.innerHTML)) starShows++; U.act('close', btn({})); }
if (U.open()) fail('result did not close');
if (win.GameAds.enabled) fail('ads must be off without a config');
if (!win.GameAds._log.length || win.GameAds._log.some(x => x.shown)) fail('ad breaks should be asked for and refused while off');
// close the page for 30 hours and come back: the chest
const savedBefore = JSON.parse(store['idle-adventure:v1']);
if (!savedBefore.lastSeen) fail('lastSeen not saved');
const g0 = d.gold; d.auto = true;
fakeNow += 30 * 3600e3; U.comeBack(); d = U.d();
if (!on('ovAway')) fail('treasure chest not shown');
U.act('openChest', btn({}));
console.log('chest:', E.awayBody.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
if (!/금화/.test(E.awayBody.innerHTML) || /undefined|NaN/.test(E.awayBody.innerHTML)) fail('chest contents');
if (!(d.gold > g0)) fail('no gold from time away');
U.act('awayOk', btn({})); if (on('ovAway')) fail('chest did not close');
// backwards clock gives nothing and breaks nothing
fakeNow -= 40 * 3600e3; U.comeBack(); if (on('ovAway')) fail('clock going back should give nothing');
fakeNow += 40 * 3600e3 + 1000;
play(30);
const saved = JSON.parse(store['idle-adventure:v1']);
if (saved.schema !== 4 || !saved.heroes.bori) fail('save broken');
if (store['gamebox:lang'] !== 'ko') fail('language choice not remembered');
if (!(saved.heroes.bori.st >= 1)) fail('stars not saved');
console.log('SMOKE OK');
