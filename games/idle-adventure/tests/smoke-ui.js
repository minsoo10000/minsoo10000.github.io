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
if (!E.ovTut.classList.contains('on')) fail('first visit should show the welcome');
E.btnTutOk.click();
if (E.ovTut.classList.contains('on')) fail('welcome did not close');
let ts = 1000;
function play(sec) { for (let i = 0; i < sec * 10; i++) { ts += 100; fakeNow += 100; U.loop(ts); } }
play(90);
let d = U.d();
console.log('after 90 s: floor', U.G().b.n, 'best', d.best, 'gold', Math.round(d.gold), 'kills', d.kills, '| hud', E.hFloor.textContent, '/', E.hWave.textContent);
if (d.kills < 5) fail('the party did not fight');
// grow, equip, tabs
U.act('lv', btn({ id: 'bori' })); U.act('trainAll', btn({}));
['party', 'bag', 'map', 'camp', 'codex'].forEach(t => { U.setTab(t); if (!E.panel.innerHTML.length) fail('empty tab ' + t); });
console.log('tabs render: true');
play(600); d = U.d();
console.log('after 11 min: best', d.best, IA.floorName(Math.max(1, d.best)), '| companions', Object.keys(d.heroes).length, '| bag', d.inv.length, '| embers', d.embers);
U.act('autoEquip', btn({})); U.act('sellSpare', btn({}));
U.showHero('bori'); if (!E.ovHero.classList.contains('on')) fail('hero sheet did not open');
U.act('slot', btn({ id: 'bori', slot: 'w' })); U.act('close', btn({}));
if (d.inv.length) { U.act('equipPick', btn({ item: String(d.inv[0].id) })); if (E.ovPick.classList.contains('on')) U.act('pick', btn({ i: '0' })); }
U.act('move', btn({ id: d.party[1], dir: '-1' })); U.act('close', btn({}));
// daily dungeon
U.act('daily', btn({})); if (U.G().b.mode !== 'daily') fail('daily did not start');
play(200); console.log('daily record:', JSON.stringify(d.daily), '| mode now', U.G().b.mode);
// pick an earlier floor: auto turns off and the party stays there
U.act('floor', btn({ n: '1' })); if (d.auto) fail('picking an old floor should turn auto off');
play(40); if (U.G().b.n !== 1) fail('did not stay on floor 1');
// buy something at camp if there are embers
D.CAMP.forEach(c => U.act('camp', btn({ id: c.id })));
console.log('camp:', JSON.stringify(d.camp));
// close the page for 3 hours and come back
const savedBefore = JSON.parse(store['idle-adventure:v1']);
if (!savedBefore.lastSeen) fail('lastSeen not saved');
const g0 = d.gold; d.auto = true;
fakeNow += 3 * 3600e3; U.comeBack(); d = U.d();
if (!E.ovAway.classList.contains('on')) fail('time-away summary not shown');
console.log('away:', E.awayBody.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
if (!(d.gold > g0)) fail('no gold from time away');
U.act('close', btn({}));
// backwards clock gives nothing and breaks nothing
fakeNow -= 5 * 3600e3; U.comeBack(); if (E.ovAway.classList.contains('on')) fail('clock going back should give nothing');
fakeNow += 5 * 3600e3 + 1000;
play(30);
const saved = JSON.parse(store['idle-adventure:v1']);
if (saved.schema !== 1 || !saved.heroes.bori) fail('save broken');
console.log('fmt:', U.fmt(12345), U.fmt(123456789), U.fmt(9999));
console.log('SMOKE OK');
