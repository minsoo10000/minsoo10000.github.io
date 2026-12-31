// Every panel can be closed, on a phone-sized screen. node tests/panels.test.js
// Boots the built index.html on a small DOM that really parses the markup (no browser, no packages), opens every
// panel the game has, and closes each one four ways: its ✕ button, a tap on the dark space around it, Escape and
// the phone's back gesture. Then, for 375×667 and 390×844 screens with iPhone safe areas, it works out from the
// stylesheet where a very long sheet starts and checks that its top, where the ✕ sits, stays on screen.
// This is a model of the layout, not a real browser: it reads the CSS rules that decide the sheet's height.
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'style.css'), 'utf8');
let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message, process.env.STK ? e.stack : ''); } }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }

// ---------------------------------------------------------------- a tiny DOM
const VOID = new Set(['br', 'input', 'img', 'meta', 'link', 'hr', 'source', 'path', 'circle', 'rect', 'ellipse', 'line', 'polygon', 'stop']);
function parseAttrs(s) { const a = {}; s.replace(/([^\s=\/]+)(?:\s*=\s*"([^"]*)")?/g, (m, k, v) => { a[k] = v == null ? '' : v.replace(/&quot;/g, '"').replace(/&amp;/g, '&'); }); return a; }
function parseInto(parent, src) {
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[^\s=>\/]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)|</g;
  let m, cur = parent;
  while ((m = re.exec(src))) {
    if (m[1]) { let n = cur; while (n && n !== parent && n.tagName !== m[1].toLowerCase()) n = n.parentNode; if (n && n !== parent) cur = n.parentNode; }
    else if (m[2]) { const e = mk(m[2].toLowerCase(), parseAttrs(m[3] || '')); cur.appendChild(e); if (!m[4] && !VOID.has(e.tagName)) cur = e; }
    else if (m[5] != null) cur.appendChild(textNode(m[5]));
  }
}
function textNode(t) { return { nodeType: 3, text: t, parentNode: null }; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
function serialize(n) { if (n.nodeType === 3) return n.text; const at = Object.keys(n.attrs).map(k => ' ' + k + '="' + esc(n.attrs[k]) + '"').join(''); return '<' + n.tagName + at + '>' + n.childNodes.map(serialize).join('') + (VOID.has(n.tagName) ? '' : '</' + n.tagName + '>'); }
function parseSel(sel) {
  return sel.split(',').map(s => s.trim()).map(s => {
    const c = { tag: null, cls: [], attrs: [], id: null }; const re = /^([a-z0-9]+)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/gi; let m;
    while ((m = re.exec(s))) { if (m[1]) c.tag = m[1].toLowerCase(); else if (m[2]) c.cls.push(m[2]); else if (m[3]) c.id = m[3]; else c.attrs.push([m[4], m[5]]); }
    return c;
  });
}
function matches(e, sel) {
  if (!e || e.nodeType !== 1) return false;
  return sel.split(',').some(one => {
    const parts = one.trim().split(/\s+/); if (!one1(e, parts[parts.length - 1])) return false;
    let n = e.parentNode;
    for (let i = parts.length - 2; i >= 0; i--) { while (n && n.nodeType === 1 && !one1(n, parts[i])) n = n.parentNode; if (!n || n.nodeType !== 1) return false; n = n.parentNode; }
    return true;
  });
}
function one1(e, sel) {
  return parseSel(sel).some(c => (!c.tag || e.tagName === c.tag) && (!c.id || e.attrs.id === c.id) && c.cls.every(k => e.classList.contains(k)) && c.attrs.every(([k, v]) => k in e.attrs && (v == null || e.attrs[k] === v)));
}
function walk(n, f) { (n.childNodes || []).forEach(c => { if (c.nodeType === 1) { f(c); walk(c, f); } }); }
const ctx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'measureText' ? () => ({ width: 10 }) : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
function mk(tag, attrs) {
  const e = { nodeType: 1, tagName: tag, attrs: attrs || {}, childNodes: [], parentNode: null, style: {}, listeners: {}, value: '', checked: false, disabled: 'disabled' in (attrs || {}), files: null, width: 300, height: 150 };
  const cl = () => (e.attrs.class || '').split(/\s+/).filter(Boolean);
  e.classList = {
    contains: k => cl().includes(k), add: (...k) => { e.attrs.class = [...new Set(cl().concat(k))].join(' '); },
    remove: (...k) => { e.attrs.class = cl().filter(x => !k.includes(x)).join(' '); },
    toggle: (k, v) => { const want = v === undefined ? !cl().includes(k) : !!v; want ? e.classList.add(k) : e.classList.remove(k); return want; }
  };
  Object.defineProperty(e, 'className', { get: () => e.attrs.class || '', set: v => { e.attrs.class = String(v); } });
  Object.defineProperty(e, 'open', { get: () => e.getAttribute('open') !== null, set: v => { if (v) e.setAttribute('open', ''); else e.removeAttribute('open'); } });
  Object.defineProperty(e, 'id', { get: () => e.attrs.id || '' });
  Object.defineProperty(e, 'children', { get: () => e.childNodes.filter(c => c.nodeType === 1) });
  Object.defineProperty(e, 'firstElementChild', { get: () => e.children[0] || null });
  Object.defineProperty(e, 'innerHTML', { get: () => e.childNodes.map(serialize).join(''), set: v => { e.childNodes = []; parseInto(e, String(v)); } });
  Object.defineProperty(e, 'textContent', { get: () => e.childNodes.map(c => c.nodeType === 3 ? c.text : c.textContent).join(''), set: v => { e.childNodes = [textNode(String(v))]; } });
  e.dataset = new Proxy({}, { get: (t, k) => e.attrs['data-' + String(k)], set: (t, k, v) => { e.attrs['data-' + String(k)] = String(v); return true; } });
  e.getAttribute = k => k in e.attrs ? e.attrs[k] : null; e.setAttribute = (k, v) => { e.attrs[k] = String(v); }; e.removeAttribute = k => { delete e.attrs[k]; };
  e.appendChild = c => { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = e; e.childNodes.push(c); return c; };
  e.insertBefore = (c, ref) => { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = e; const i = ref ? e.childNodes.indexOf(ref) : -1; i < 0 ? e.childNodes.push(c) : e.childNodes.splice(i, 0, c); return c; };
  e.removeChild = c => { e.childNodes = e.childNodes.filter(x => x !== c); c.parentNode = null; return c; };
  e.matches = s => matches(e, s);
  e.contains = other => { for (let n = other; n; n = n.parentNode) if (n === e) return true; return false; };
  e.closest = s => { let n = e; while (n && n.nodeType === 1) { if (matches(n, s)) return n; n = n.parentNode; } return null; };
  e.querySelectorAll = s => { const out = []; walk(e, c => { if (matches(c, s)) out.push(c); }); return out; };
  e.querySelector = s => e.querySelectorAll(s)[0] || null;
  e.addEventListener = (t, f) => { (e.listeners[t] = e.listeners[t] || []).push(f); }; e.removeEventListener = () => {};
  e.getContext = () => ctx(); e.getBoundingClientRect = () => ({ left: 0, top: 0, width: 320, height: 200 }); e.offsetWidth = 10; e.focus = () => { doc.activeElement = e; };
  e.click = () => dispatch(e, 'click');
  return e;
}
function dispatch(target, type, extra) {
  const ev = Object.assign({ type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; } }, extra || {});
  let n = target; while (n && !ev.stopped) { (n.listeners[type] || []).forEach(f => f(ev)); n = n.parentNode; }
  return ev;
}

// ---------------------------------------------------------------- boot the real page on it
const docEl = mk('html', {}), body = mk('body', {}); docEl.appendChild(body);
parseInto(body, html.slice(html.indexOf('<body'), html.indexOf('<script')).replace(/^<body[^>]*>/, ''));
const doc = docEl; doc.body = body; doc.documentElement = docEl; doc.title = '';
doc.getElementById = id => { let f = null; walk(docEl, c => { if (!f && c.attrs.id === id) f = c; }); return f; };
doc.createElement = t => mk(t, {});
doc.hidden = false;
const store = {}, hist = [];
const win = { document: doc, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  location: { hash: '', pathname: '/games/idle-adventure/', href: 'https://x/games/idle-adventure/' }, navigator: { language: 'ko' },
  history: { pushState: s => hist.push(s), back: () => { hist.pop(); win.setTimeout(() => (win._l.popstate || []).forEach(f => f({ state: hist[hist.length - 1] || null })), 0); } },
  _timers: [], setTimeout: (f) => { win._timers.push(f); return win._timers.length; }, clearTimeout() {}, _l: {},
  addEventListener(t, f) { (win._l[t] = win._l[t] || []).push(f); }, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, devicePixelRatio: 2 };
win.window = win;
function flush() { for (let k = 0; k < 20 && win._timers.length; k++) { const q = win._timers.splice(0); q.forEach(f => { try { f(); } catch (e) { throw e; } }); } }
vm.createContext(win);
vm.runInContext(html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')), win, { filename: 'index.html' });
const U = win.IAUI, IA = win.IA, $ = id => doc.getElementById(id);
const OVS = ['ovSheet', 'ovAway', 'ovJoin', 'ovHero', 'ovPick', 'ovSettings', 'ovDone'];
const isOn = id => $(id).classList.contains('on');
const anyOn = () => OVS.filter(isOn);
const back = () => { hist.pop(); (win._l.popstate || []).forEach(f => f({ state: hist[hist.length - 1] || null })); flush(); };

test('the page boots and the title opens the game', () => {
  ok(U && isOn('ovTitle'), 'title not shown');
  $('ovTitle').querySelector('[data-act="start"]').click(); ok(!isOn('ovTitle'), 'start did not close the title');
  let ts = 1000; for (let i = 0; i < 1200; i++) { ts += 100; U.loop(ts); } flush();
  ok(U.d().kills > 3, 'no fighting');
});

// every way a panel opens in the game
const d = () => U.d();
const openers = {
  'companions (dock)': () => $('ovSheet') && doc.querySelector('[data-sheet="party"]').click(),
  'bag': () => doc.querySelector('[data-sheet="bag"]').click(),
  'map': () => doc.querySelector('[data-sheet="map"]').click(),
  'camp': () => doc.querySelector('[data-sheet="camp"]').click(),
  'home': () => doc.querySelector('[data-sheet="home"]').click(),
  'codex': () => doc.querySelector('[data-sheet="codex"]').click(),
  'companion page from the companions list': () => { doc.querySelector('[data-sheet="party"]').click(); const c = $('sheetBody').querySelector('[data-act="hero"]'); ok(c, 'no companion card to tap'); c.click(); return 'ovHero'; },
  'gear picker from a companion page': () => { const it = IA.makeItem(d(), Math.random, 5, 0); it.s = 'w'; d().inv.push(it); U.showHero('bori'); $('heroBody').querySelector('[data-act="slot"]').click(); return 'ovPick'; },
  'outfit picker from a companion page': () => { d().returns = Math.max(d().returns | 0, 2); U.showHero('bori'); $('heroBody').querySelector('[data-act="fit"]').click(); return 'ovPick'; },
  'settings': () => dispatch($('btnSettings'), 'click'),
  'new companion': () => { U._showJoin(Object.keys(d().heroes)[1]); },
  'treasure chest after time away': () => { d().lastSeen = Date.now() - 5 * 3600e3; d().started = true; U.comeBack(); flush(); },
  'treasure chest, opened': () => { d().lastSeen = Date.now() - 5 * 3600e3; U.comeBack(); flush(); $('awayBody').querySelector('[data-act="openChest"]').click(); },
  'result after going home': () => { d().best = Math.max(d().best, 30); d().runBest = Math.max(d().runBest, 30); doc.querySelector('[data-sheet="home"]').click(); U.act('home', null); U.act('home', null); }
};
function closeAllNow() { for (let k = 0; k < 30 && (anyOn().length || U.open()); k++) { U.act('dismiss', null); flush(); } }
const ways = {
  '✕ button': id => { const sh = $(id).querySelector('.sheet') || $(id); const x = sh.querySelector('.sheetHead [data-act="close"],.sheetHead [data-act="dismiss"]'); ok(x, 'no ✕ at the top of ' + id); ok(sh.firstElementChild === x.parentNode, '✕ is not the first thing in the sheet, so it would scroll away'); x.click(); },
  'tap outside': id => { dispatch($(id), 'click'); },
  'Escape': id => { const ev = dispatch(doc, 'keydown', { key: 'Escape' }); ok(ev.defaultPrevented, 'Escape not handled'); },
  'back gesture': id => { ok(hist.length >= 1, 'no history entry to go back from'); back(); }
};
Object.keys(openers).forEach(name => Object.keys(ways).forEach(way => test(name + ' closes with ' + way, () => {
  closeAllNow(); flush();
  const want = openers[name](); flush();
  const id = U.open(); ok(id && id !== 'ovTitle', 'did not open (' + name + ')'); if (typeof want === 'string') ok(id === want, 'opened ' + id + ' not ' + want);
  ok(anyOn().length === 1 && isOn(id), 'more than one panel showing: ' + anyOn());
  ways[way](id); flush();
  // a companion page or gear picker steps back to the list it came from; one more close shuts that too
  if (U.open() === 'ovSheet' && (id === 'ovHero' || id === 'ovPick')) { ways[way]('ovSheet'); flush(); }
  // a closed result can hand over to a waiting new-companion or star panel; those close the same way
  for (let k = 0; k < 10 && U.open() && U.open() !== id; k++) { const nx = U.open(); ways[way](nx); flush(); }
  ok(!U.open() && !anyOn().length, 'still open: ' + (U.open() || anyOn()));
})));
test('2.2: the week and the season on the title and map, bond and outfit on a companion, stars and badges in the codex', () => {
  closeAllNow(); flush();
  ok($('titleWeek').textContent.length > 4 && $('titleSeason').textContent.length > 2, 'title shows the week and the season');
  doc.querySelector('[data-sheet="map"]').click(); flush();
  ok($('sheetBody').querySelector('.week') && $('sheetBody').querySelector('.season'), 'map has the week and season cards'); closeAllNow();
  d().returns = Math.max(d().returns | 0, 2); U.showHero('bori'); flush();
  ok($('heroBody').querySelector('.bondcard'), 'companion page shows the bond');
  $('heroBody').querySelector('[data-act="fit"]').click(); flush();
  const opt = $('pickBody').querySelector('[data-i="1"]'); ok(opt && !opt.disabled, 'first outfit open after two trips home'); opt.click(); flush();
  ok(d().fit.bori === 'star', 'outfit worn: ' + JSON.stringify(d().fit)); closeAllNow();
  doc.querySelector('[data-sheet="codex"]').click(); flush(); ok($('sheetBody').querySelector('.badges'), 'codex lists season badges'); closeAllNow();
  dispatch($('btnSettings'), 'click'); flush(); ok(!$('rowNight').classList.contains('hidden'), 'night switch shows once a night is open'); closeAllNow();
  d().best = Math.max(d().best, 40); d().runBest = Math.max(d().runBest, 40); doc.querySelector('[data-sheet="home"]').click(); flush();
  ok($('sheetBody').querySelector('.boostX'), 'the trip-home page shows how much stronger everyone gets'); closeAllNow();
});
test('the shared season file is optional: missing, broken or present, the title still reads', () => {
  const lang = win.IAL.lang();
  delete win.GameSeason; U.setLang('ko'); const plain = $('titleSeason').textContent; ok(plain.length > 2, 'no season without the file');
  win.GameSeason = { current: () => { throw new Error('broken'); } }; U.setLang('ko'); ok($('titleSeason').textContent === plain, 'a broken file falls back to the date');
  win.GameSeason = { current: () => ({ id: 'spring', nameKo: '봄 축제', nameEn: 'Spring Fair', palette: ['#f4a6c0'], modifier: {} }) }; U.setLang('ko');
  ok(/봄 축제/.test($('titleSeason').textContent) && $('titleSeason').className.includes('s-spring'), 'the file names the season: ' + $('titleSeason').textContent);
  win.GameSeason = 'winter'; U.setLang('en'); ok(/Winter/.test($('titleSeason').textContent), 'a plain word works too');
  delete win.GameSeason; U.setLang(lang); closeAllNow();
});
test('auto on shows a light running round the border, on the main screen and on the map button', () => {
  closeAllNow(); d().auto = true; U.loop(999999); flush();
  ok($('autoChip').classList.contains('on') && $('autoChip').classList.contains('autoGlow'), 'chip glows while auto is on');
  doc.querySelector('[data-sheet="map"]').click(); flush();
  const mb = $('sheetBody').querySelector('[data-act="auto"]'); ok(mb.classList.contains('autoGlow') && mb.classList.contains('on'), 'map button glows');
  closeAllNow(); $('autoChip').click(); flush(); U.loop(1999999); ok(!d().auto && !$('autoChip').classList.contains('on'), 'tapping the chip turns auto off and the light goes out');
  $('autoChip').click(); flush(); U.loop(2999999); ok(d().auto && $('autoChip').classList.contains('on'), 'and back on');
  ok(/\.autoGlow\.on::before[^}]*animation/.test(css) && /body\.calm \.autoGlow\.on::before[^}]*animation:\s*none/.test(css), 'the light turns, and stands still in calm mode');
});
test('active forge exposes two donors, details and persisted four options; legacy talents still claim', () => {
  closeAllNow();const dd=d();dd.giftWait=null;
  ['bori','musoe','ikki'].forEach(id=>{dd.heroes[id]={lv:5,st:5,g:{w:null,a:null,c:null}};if(!dd.order.includes(id))dd.order.push(id);win.IA.addCopies(dd,id,3);});
  U.act('forgeOpen',{getAttribute:k=>k==='data-id'?'bori':null});flush();
  ok(U.open()==='ovSheet'&&$('sheetBody').querySelector('.skillMaterials'),'new forge opens');
  ok($('sheetBody').querySelector('.skillDetail'),'material details remain available when a choice is disabled');
  const before=dd.copies.musoe;
  win.IA.prepareSkillSynth(dd,'bori',['musoe','ikki']);U.openSheet('forge');flush();
  ok($('sheetBody').querySelectorAll('[data-act="skillTake"]').length===4,'four persisted choices');
  ok(dd.copies.musoe===before&&dd.heroes.bori.st===5,'preview does not spend or promote');
  win.IA.cancelSkillSynth(dd);
  // A real legacy pending replacement is only generated for an existing passive.
  const prior={k:'blade',t:1}, oldMats=['bori','musoe','ikki'];dd.gift.bori=prior;
  ok(win.IA.synthesize(dd,'bori',oldMats)&&dd.giftWait,'legacy replacement pending');
  U.act('forgeShow');flush();
  ok(U.open()==='ovJoin'&&$('joinBody').querySelectorAll('[data-act="forgeKeep"]').length===2,'both legacy choices are visible');
  $('joinBody').querySelector('[data-act="forgeKeep"][data-new="0"]').click();flush();
  ok(!dd.giftWait&&dd.gift.bori.k===prior.k&&dd.gift.bori.t===prior.t,'old passive retained');
  const offer=win.IA.synthesize(dd,'bori',oldMats);
  ok(offer&&dd.giftWait,'next old replacement pending');
  U.act('forgeShow');flush();
  $('joinBody').querySelector('[data-act="forgeKeep"][data-new="1"]').click();flush();
  ok(!dd.giftWait&&dd.gift.bori.k===offer.k&&dd.gift.bori.t===offer.t,'new legacy passive chosen');
  closeAllNow();
});
test('2.4 cheers: star card, training receipt, power past the mark, golden monster, record, and the switch', () => {
  closeAllNow(); const dd = d(), G = U.G(); dd.cheers = true; U._cheerReset();
  // a small star rise: a card with the face and the stars lighting, never a window
  U._starNews([{ id: 'bori', from: 2, to: 3 }]); ok(U._cheer() === 'star', 'star card shows'); ok(!U.open(), 'no window opens for it');
  const ch = $('cheer'); ok(ch.classList.contains('on') && ch.querySelector('canvas[data-hero="bori"]') && ch.querySelector('.starRow .lit'), 'face and a lit star');
  ok(/×/.test(ch.textContent) || /!/.test(ch.textContent), 'what the star brings');
  U._cheerTick(99); ok(!U._cheer() && !ch.classList.contains('on'), 'goes away by itself');
  U._starNews([1, 2, 3, 4, 5].map(i => ({ id: 'bori', from: i, to: i + 1 }))); ok(U._cheerQ() === 3, 'three cards and a line for the rest');
  while (U._cheer()) U._cheerTick(99);
  // Training lists the settled power, including achievements claimed by the same action.
  dd.gold = 1e12; const previous = IA.power(dd), progressBefore = Object.keys(dd.ach).length;
  const projected = IA.trainPreview(dd); U.act('trainAll', null);
  ok(Object.keys(dd.ach).length > progressBefore && IA.power(dd) > projected.after, 'fixture awards a new power-granting record');
  const note = $('trainReceipt'), expected = win.IAL.combatFmt(previous) + ' → ' + win.IAL.combatFmt(IA.power(dd));
  ok(!note.classList.contains('hidden') && note.textContent.includes(expected), 'real training before → after');
  U._cheerReset();
  while (U._cheer()) U._cheerTick(99);
  // stuck at a stage: growing past the needed power lights the bar once
  G.stuck = G.b.n + 1; G.b.mode = 'farm'; const pw = IA.power(dd);
  G.needWas = { s: G.stuck, ready: false }; const save = IA.needPower; IA.needPower = () => pw * 0.5;
  U._hud(); IA.needPower = save;
  ok($('need').classList.contains('burst') && $('need').classList.contains('ready'), 'bar lights up'); ok(U._cheer() === 'ready', 'says it can go now');
  while (U._cheer()) U._cheerTick(99); G.stuck = 0; U._hud();
  // golden monster and a record in the middle of a trip
  G.ev.push({ k: 'wave', wave: 0, boss: false, golden: 1 }); U._drain(); ok(U._cheer() === 'golden', 'golden monster called out');
  while (U._cheer()) U._cheerTick(99);
  dd.returns = 2; dd.recRun = 1; G.ev.push({ k: 'clear', n: 31, first: true, boss: false, gold: 1, loot: [], embers: 0 }); U._drain();
  ok(U._cheer() === 'record' && dd.recRun === 2, 'record shown once this trip');
  while (U._cheer()) U._cheerTick(99);
  G.ev.push({ k: 'clear', n: 32, first: true, boss: false, gold: 1, loot: [], embers: 0 }); U._drain(); ok(U._cheer() !== 'record', 'not again on the next stage');
  while (U._cheer()) U._cheerTick(99);
  // the first clear of the stage where going home opens says so on the first trip only
  const returns0 = dd.returns; dd.returns = 0; G.ev.push({ k: 'clear', n: IA.RETURN_AT, first: true, boss: true, gold: 1, loot: [], embers: 4 }); U._drain();
  ok(U._cheer() === 'homeOpen' && /귀환|home/i.test($('cheer').textContent), 'going home opened is called out');
  while (U._cheer()) U._cheerTick(99);
  dd.returns = 1; G.ev.push({ k: 'clear', n: IA.RETURN_AT, first: true, boss: true, gold: 1, loot: [], embers: 4 }); U._drain();
  let seen = false; while (U._cheer()) { if (U._cheer() === 'homeOpen') seen = true; U._cheerTick(99); } ok(!seen, 'not after a trip home'); dd.returns = returns0;
  // the switch in settings turns them all off
  dd.cheers = false; U._starNews([{ id: 'bori', from: 2, to: 3 }]); ok(!U._cheer(), 'off means off'); dd.cheers = true;
  closeAllNow();
});
test('2.5: big reward card with ×2 once a day, the growing camp, the collection and a sparkling friend', () => {
  closeAllNow(); const dd = d(); dd.started = true; dd.dbl = 0; U._cheerReset();
  dd.lastSeen = Date.now() - 5 * 3600e3; U.comeBack(); flush(); $('awayBody').querySelector('[data-act="openChest"]').click(); flush();
  const big = $('awayGold'); ok(big && $('awayBody').querySelector('.bigGold'), 'the gold is the big number');
  const g0 = dd.gold, extra = +big.getAttribute('data-count'); const btn = $('awayBody').querySelector('[data-act="awayDbl"]'); ok(btn, '×2 button after hours away');
  ok($('awayBody').querySelector('[data-act="awayOk"]'), 'and a plain take');
  btn.click(); flush(); ok(dd.gold - g0 === extra, '×2 adds the same gold again: ' + (dd.gold - g0) + ' vs ' + extra);
  ok($('awayBig').classList.contains('doubled') && !$('awayBody').querySelector('[data-act="awayDbl"]'), 'shows ×2 and the button is gone');
  ok(dd.dbl === IA.dayKey(), 'used for today'); closeAllNow();
  dd.lastSeen = Date.now() - 5 * 3600e3; U.comeBack(); flush(); $('awayBody').querySelector('[data-act="openChest"]').click(); flush();
  ok(!$('awayBody').querySelector('[data-act="awayDbl"]') && /내일|tomorrow/.test($('awayBody').textContent), 'not twice a day, says tomorrow'); closeAllNow();
  dd.dbl = 0; dd.lastSeen = Date.now() - 10 * 60e3; U.comeBack(); flush(); $('awayBody').querySelector('[data-act="openChest"]').click(); flush();
  ok(!$('awayBody').querySelector('[data-act="awayDbl"]') && /30/.test($('awayBody').textContent), 'short trips say 30 minutes'); closeAllNow();
  // the camp picture
  U.openSheet('camp'); flush(); const pic = $('sheetBody').querySelector('.campSvg'); ok(pic && $('sheetBody').querySelector('.campPic'), 'camp picture at the top');
  ok(/Lv/.test($('sheetBody').textContent), 'camp level shown');
  if (process.env.DUMP_CAMP) { const keep = JSON.stringify([dd.days, dd.camp, dd.returns]); dd.days = 11; dd.camp = Object.assign({}, dd.camp, { fire: 4, lantern: 5, cart: 7, purse: 6, seat: 1, tutor: 1 }); dd.returns = 3; U.openSheet('camp'); flush();
    fs.writeFileSync(process.env.DUMP_CAMP, serialize($('sheetBody').querySelector('.campSvg')).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); const k = JSON.parse(keep); dd.days = k[0]; dd.camp = k[1]; dd.returns = k[2]; }
  closeAllNow();
  // This subcase is a standalone training event, not the random wave left by earlier away rewards.
  // Preserve real golden-before-shiny ordering separately below; do not let that unrelated queue choose this assertion.
  U.G().ev.length = 0; U._cheerReset();
  // a friend starts to sparkle mid-trip: a cheer card, then it is marked as told
  dd.shiny = { bori: 1 }; U.G().ev.push({ k: 'trained' }); U._drain(); ok(U._cheer() === 'shiny' && dd.shiny.bori === 2, 'sparkle cheer');
  while (U._cheer()) U._cheerTick(99);
  U.openSheet('codex'); flush(); ok($('sheetBody').querySelector('.collect') && $('sheetBody').querySelector('.shinyMark'), 'collection card and the sparkle mark');
  ok(/✦ 1/.test($('sheetBody').querySelector('.collect').textContent), 'sparkle count');
  closeAllNow(); U.openSheet('party'); flush(); ok($('sheetBody').querySelector('.collect') && $('sheetBody').querySelector('.pwShiny'), 'party shows the collection and the sparkling portrait');
  closeAllNow();
});
test('pending golden wave keeps its cheer before a new sparkling companion', () => {
  closeAllNow(); const dd=d(); dd.cheers=true; U._cheerReset();
  dd.shiny={bori:1}; U.G().ev=[{k:'wave',wave:0,boss:false,golden:1},{k:'trained'}]; U._drain();
  ok(U._cheer()==='golden' && U._cheerQ()===1, 'golden success stays first and shiny is queued');
  ok(dd.shiny.bori===2, 'queued shiny is marked told exactly once');
  U._cheerTick(99); ok(U._cheer()==='shiny', 'shiny feedback follows instead of being lost');
  while(U._cheer())U._cheerTick(99); U._cheerReset(); closeAllNow();
});
test('a new companion panel keeps its sheet look and a ✕ (it used to lose them)', () => {
  closeAllNow(); const id = Object.keys(d().heroes)[1]; U._showJoin(id);
  ok($('joinBody').classList.contains('sheet'), 'join panel lost its sheet class');
  ok($('joinBody').querySelector('.sheetHead [data-act="dismiss"]'), 'no ✕ on the new companion panel'); closeAllNow();
});
test('history does not pile up: open and close twenty times leaves no extra entries', () => {
  closeAllNow(); flush(); const n0 = hist.length;
  for (let i = 0; i < 20; i++) { doc.querySelector('[data-sheet="party"]').click(); flush(); U.act('close', null); flush(); }
  ok(hist.length === n0, 'history grew by ' + (hist.length - n0));
});

// ---------------------------------------------------------------- the layout rules on phone screens
function rule(sel) { const m = css.match(new RegExp('(^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); return m ? m[2] : ''; }
function decl(r, prop) { const all = [...r.matchAll(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)', 'g'))]; return all.length ? all[all.length - 1][1].trim() : null; }
test('2.4.1 layout: the scene fills tall phones (no big gap under the button) and toasts sit below the auto chip', () => {
  const st = rule('.stage'), sc = rule('#scene'), dock = rule('.dock'), to = rule('.toast');
  ok(/flex:\s*1 1 0/.test(st), 'scene area takes the free height');
  ok(/max-height:\s*calc\(\(min\(100vw, 480px\) - 20px\) \* 500 \/ 360\)/.test(st) && /min-height:\s*calc\(\(min\(100vw, 480px\) - 20px\) \* 210 \/ 360\)/.test(st), 'between the old picture and a tall one');
  ok(/height:\s*100%/.test(sc) && !/aspect-ratio/.test(sc), 'canvas fills its area');
  // iPhone 12–15: 844 tall, notch 47, home bar 34; header 38, button 74, dock about 84, three 10px gaps, 8+10 padding
  const w = 390, h = 844, free = h - 47 - 8 - 34 - 10 - 38 - 74 - 84 - 30, maxH = (w - 20) * 500 / 360, used = Math.min(free, maxH);
  ok(free - used < 40, 'gap left on a 390×844 phone: ' + Math.round(free - used) + 'px');
  const tp = (decl(to, 'top') || '').match(/\+ (\d+)px/); ok(tp && +tp[1] >= 8 + 38 + 10 + 30, 'toast starts below the header and the auto chip');
});
[[375, 667, 20, 0, 'iPhone SE size'], [390, 844, 47, 34, 'iPhone 12–15 size']].forEach(([w, h, top, bottom, label]) => test(label + ' ' + w + '×' + h + ': a very long sheet starts below the notch, so its ✕ is on screen', () => {
  const ov = rule('.overlay'), sh = rule('.sheet'), head = rule('.sheetHead');
  ok(/position:\s*fixed/.test(ov) && /inset:\s*0/.test(ov), 'panels must cover the visible screen');
  ok(/align-items:\s*flex-end/.test(ov), 'sheets sit at the bottom');
  const mh = decl(sh, 'max-height'); ok(mh, 'no max-height on sheets');
  // the last max-height wins; work it out against the visible screen (100% of the panel = visible height)
  const m = mh.match(/^calc\(100% - env\(safe-area-inset-top\) - (\d+)px\)$/); ok(m, 'sheet height must come from the visible screen, not vh (iPhone vh is taller than what shows): ' + mh);
  const sheetH = h - top - +m[1], sheetTop = h - sheetH;
  ok(sheetTop >= top + 8, 'sheet top ' + sheetTop + 'px is under the notch (' + top + 'px)');
  ok(/overflow-y:\s*auto/.test(sh), 'long sheets must scroll inside');
  ok(/position:\s*sticky/.test(head), 'the ✕ row must stay put while the sheet scrolls');
  const btn = rule('.sheetHead .round'); ok(+((decl(btn, 'width') || '0').replace('px', '')) >= 44 && +((decl(btn, 'height') || '0').replace('px', '')) >= 44, '✕ must be at least 44px to tap');
  ok(w >= 320, 'width');
}));

test('2.5.1 phone check: toast clear of the ✕, right particles, help at the first wall, 귀환 glows, star band and map button fit', () => {
  closeAllNow(); const dd = d(), G = U.G(), L = win.IAL;
  // 1. a toast never blocks a tap, and with a window open it moves to the bottom, away from the ✕
  ok(/pointer-events:\s*none/.test(rule('.toast')), 'toast must let taps through');
  const low = rule('.toast.low'); ok(/top:\s*auto/.test(low) && /bottom:/.test(low), 'low toast sits at the bottom');
  doc.querySelector('[data-sheet="map"]').click(); flush(); U._toast('hello', 1000); ok($('toast').classList.contains('low'), 'toast goes low while the map is open');
  // with room above the window it sits there instead, so it never covers the window's main button
  { const sheet = $('ovSheet').querySelector('.sheet'); sheet.offsetTop = 300; U._toast('hello', 1000); ok($('toast').style.bottom === Math.round(win.innerHeight - 300 + 10) + 'px', 'above the window: ' + $('toast').style.bottom); sheet.offsetTop = 0; U._toast('hello', 1000); ok(!$('toast').style.bottom, 'no room: at the bottom'); }
  closeAllNow(); U._toast('hello', 1000); ok(!$('toast').classList.contains('low'), 'back to the top with nothing open');
  // 2. Korean particles follow the name: 모래가, 새벽이
  L.setLang('ko'); ok(L.t('join.title', { name: '모래' }) === '모래가 합류했어요!', L.t('join.title', { name: '모래' })); ok(L.t('join.title', { name: '새벽' }) === '새벽이 합류했어요!', 'batchim name');
  Object.keys(IA.HERO).forEach(id => { const n = L.nm(IA.HERO[id]), s = L.t('join.title', { name: n }); ok(s.indexOf(n + L.josa(n, '이')) === 0, s); });
  // 3. stuck at 1-10 before going home opens: the hint says how to pass and that going home opens at 2-8; later, after a long stall, it says so kindly
  const keep = { runBest: dd.runBest, cur: G.b.n, mode: G.b.mode }; let clock = 1e12; IA.setClock(() => clock);
  dd.runBest = 10; G.stuck = 10; G.b.mode = 'farm'; G.b.n = 9; const np0 = IA.needPower; IA.needPower = () => IA.power(dd) * 3;
  U._hud(); let h = $('needHint').textContent; ok(h.indexOf(IA.stageCode(IA.RETURN_AT)) >= 0 && h.indexOf('금화') >= 0, 'early wall hint: ' + h);
  clock += 200e3; U._hud(); h = $('needHint').textContent; ok(h.indexOf('쉬다') >= 0 && h.indexOf(IA.stageCode(IA.RETURN_AT)) >= 0, 'long stall hint: ' + h);
  // once going home is open and the company stays held for a minute, the hint points home and the 귀환 button glows
  dd.runBest = 25; G.stuck = 30; U._hud(); U._dots(); const bub = doc.querySelector('.dock [data-sheet="home"] .bub');
  ok(!bub.classList.contains('call'), 'no glow at first');
  clock += 61e3; U._hud(); U._dots(); ok(bub.classList.contains('call'), '귀환 glows after a minute'); ok(/귀환/.test($('needHint').textContent), 'hint points home: ' + $('needHint').textContent);
  ok(/animation:\s*breathe/.test(rule('.bub.call')) && /#ffd36b/.test(rule('.bub.call')), 'glow style');
  G.stuck = 0; U._hud(); U._dots(); ok(!bub.classList.contains('call'), 'glow goes away once through');
  IA.needPower = np0; IA.setClock(null); dd.runBest = keep.runBest; G.b.mode = keep.mode; G.b.n = keep.cur;
  // 4. the big star band is its own class, not the full-width .big button style that pushed it off the screen
  const id = Object.keys(dd.heroes)[1]; U._showJoin(id); const band = $('joinBody').querySelector('.stars.starBig');
  ok(band && !band.classList.contains('big'), 'star band uses starBig'); ok(/max-width:\s*100%/.test(rule('.stars.starBig')) && !/width:\s*100%/.test(rule('.stars.starBig').replace(/max-width:\s*100%/, '')), 'band stays inside');
  closeAllNow();
  // 5. the sticky top row sticks where it already sits (offset = its own negative margin), so it never covers the first row (the map auto button)
  const head = rule('.sheetHead'), mt = (decl(head, 'margin') || '').split(/\s+/)[0];
  ok(decl(head, 'top') === mt && mt === '-14px', 'sticky offset ' + decl(head, 'top') + ' vs margin ' + mt);
  ok(/padding:\s*14px/.test(rule('.sheet')), 'sheet padding the head offset is built on');
  const pad = +((decl(head, 'padding') || '').split(/\s+/)[0] || '0').replace('px', ''); ok(pad - 14 >= 8, 'room above the ✕ when stuck: ' + (pad - 14));
});

test('return result reports this trip ratio, not total; a saturated return shows no change', () => {
  const dd = d(), l = win.IAL;
  closeAllNow(); dd.star = 12; dd.returns = 1; dd.ach = {}; dd.ach.ret1 = 1;
  for (let i = 0; i < 3; i++) {
    if (i === 2) { dd.star = IA.BIG; dd.ach.st100 = dd.ach.st1000 = 1; }
    l.setLang(i === 0 ? 'ko' : 'en'); dd.runBest = 25; dd.best = 25;
    const before = IA.globalMul(dd), projected = IA.homeBoost(dd);
    U.openSheet('home');
    const forecast = $('sheetBody').querySelector('[data-home-projected]');
    ok(forecast && forecast.textContent === '×' + (Math.floor(projected * 100) / 100), 'preview reflects only added stars at step ' + i);
    U.act('home', null);U.act('home', null);
    const result = $('doneBody'), actual = result.querySelector('[data-home-actual]');
    const final = IA.globalMul(dd), ratio = final / before;
    ok(before > 1 && actual.textContent === '×' + (Math.floor(ratio * 100) / 100), 'measured relative ratio at step ' + i);
    ok(result.querySelectorAll('.homeRecap dd').length === 2 && !result.textContent.includes('%'), 'two details, no cumulative percent as headline');
    if (i === 2) ok(ratio === 1 && result.textContent.includes(l.t('home.noGain')), 'capped cumulative stats explicitly stay unchanged');
    else ok(ratio > 1 && actual.textContent !== '×' + final, 'old multiplier not 1, relative gain differs from total');
    closeAllNow();
  }
  l.setLang('ko');
});

test('bag separates gear types and sorts actual effect, not color, unless explicitly asked', () => {
  closeAllNow(); const dd = d(), l = win.IAL;
  const w = (id, r, floor, v) => ({ id, r, l: floor, v, s: 'w' });
  dd.party = ['bori', 'doto'];
  dd.inv = [w(910, 4, 70, 6292), w(911, 2, 89, 20000),
    { id: 912, r: 1, l: 70, v: 100, v2: 2, s: 'a' }, { id: 913, r: 1, l: 71, v: 20, v2: 40, s: 'a' },
    { id: 914, r: 1, l: 72, v: .1, v2: 20, s: 'c', k: 'crit' }];
  const initial = JSON.stringify(dd.inv); l.setLang('ko'); U.openSheet('bag');
  const root = $('sheetBody');
  const ids = slot => root.querySelector('[data-bag-group="' + slot + '"]').querySelectorAll('[data-gear-row]').map(el=>el.getAttribute('data-gear-row')).join(',');
  const change = (id, value) => { const select = $(id); select.value = value; dispatch(select, 'change'); };
  ok(ids('w') === '911,910' && ids('a') === '912,913' && ids('c') === '914', 'effect order per type');
  ok(root.querySelector('[data-bag-rarity-help]').textContent.includes(l.nm(win.IAD.RARITY.at(-1))), 'top rarity explained');
  change('bagCompanion','doto'); ok(ids('a') === '913,912' && ids('w') === '911,910', 'only matching effect groups re-rank for selected companion');
  root.querySelector('[data-act="bagFilter"][data-slot="w"]').click();
  ok(root.querySelector('[data-act="bagFilter"][data-slot="w"]').getAttribute('aria-pressed') === 'true' && !root.querySelector('[data-bag-group="a"]') && $('bagCompanion').disabled, 'weapon-only filter');
  change('bagSort','rarity');ok(ids('w') === '910,911', 'optional rarity sort');
  change('bagSort','effect');ok(ids('w') === '911,910', 'mandatory attack default');
  root.querySelector('[data-act="bagFilter"][data-slot="all"]').click();
  ok(JSON.stringify(dd.inv) === initial, 'selection and filtering never touch the inventory');
  closeAllNow();
});

test('revised confirm preview only warns if a companion really gets a weaker weapon', () => {
  closeAllNow(); const dd = d(), l = win.IAL, previous = JSON.parse(JSON.stringify(dd));
  const w = (id,v) => ({id,v,s:'w',r:1,l:1});
  try {
    // Fix the assignment's inputs: unrelated earlier play awarded random role bonuses and gifts.
    Object.assign(dd, win.IAS.migrate(null), { started: true, created: 123456 });
    dd.party=['bori','doto'];
    dd.heroes.bori.g={w:w(921,150),a:null,c:null}; dd.heroes.doto.g={w:w(922,10),a:null,c:null};
    dd.inv=[w(923,70)];
    ok(IA.weaponFit(dd).confirm, 'seeded current party has a real downgrade');
    U.openSheet('bag'); U.act('autoEquip',null);
    ok($('sheetBody').textContent.includes(l.t('bag.tradeoff')), 'real weakening disclosed');
    dd.inv.push(w(924,1000)); U.act('autoEquipConfirm',null);
    ok(!!$('sheetBody').querySelector('[data-gear-preview]') && !$('sheetBody').textContent.includes(l.t('bag.tradeoff')), 'no false warning on updated plan');
    ok(dd.heroes.bori.g.w.id===921 && dd.heroes.doto.g.w.id===922, 'stale confirmation does not apply new plan');
    U.act('autoEquipConfirm',null);
    ok(dd.heroes.bori.g.w.id===921 && dd.heroes.doto.g.w.id===924 && dd.inv.some(it=>it.id===922), 'second confirmation matches latest preview');
  } finally { closeAllNow(); Object.assign(dd,previous); }
});

test('map retains explicit detail state, focused summary and scroll through a live rerender', () => {
  closeAllNow(); const state = d(), snapshot = JSON.stringify(state); state.best = state.runBest = 150;
  U.openSheet('map');
  const key = k => $('sheetBody').querySelector('[data-map-key="' + k + '"]');
  const loot = key('loot'), route = key('zone-afterglow'), sc = $('sheetBody').parentNode;
  ok(!loot.open && route.open, 'initial defaults');
  loot.open = true; route.open = false; loot.firstElementChild.focus(); sc.scrollTop = 180;
  U.act('auto', null);
  ok(loot !== key('loot'), 'real rerender');
  ok(key('loot').open && !key('zone-afterglow').open, 'user expansion and collapse survive');
  ok(doc.activeElement === key('loot').firstElementChild && sc.scrollTop === 180, 'reading position survives');
  U.act('auto', null); ok(key('loot').open && !key('zone-afterglow').open, 'explicit settings survive further redraws');
  closeAllNow(); Object.assign(state, JSON.parse(snapshot)); doc.activeElement = body;
});
test('late original stages announce the first expedition, not the endless Starway', () => {
  closeAllNow(); const state = d(), old = [state.best, state.runBest]; state.best = state.runBest = 95;
  U.openSheet('map'); const text = $('sheetBody').textContent;
  ok(text.includes(win.IAL.t('map.nextRegion', { name: win.IAL.nm(win.IAD.EXPEDITIONS[0]) })), 'first expedition announced');
  closeAllNow(); [state.best, state.runBest] = old;
});

test('battle HUD separates an exact current stage, highest clear, and only measured recent growth', () => {
  const dd=d(), l=win.IAL; closeAllNow(); l.setLang('ko');
  dd.best=1129; dd.runBest=1100; dd.star=0; dd.ach={}; dd.gold=4800;
  dd.heroes.bori.lv=3; dd.heroes.doto.lv=3;
  IA.setFloor(U.G(),146); U._hud();
  ok($('hLocal').textContent.includes(l.t('hud.expedition',{r:1,n:46})), 'campaign shows its real route segment');
  IA.setFloor(U.G(),1000); U._hud();
  ok($('hStageType').textContent===l.t('hud.finale'), 'stage 1000 is the final campaign boss');
  IA.setFloor(U.G(),1001); U._hud();
  ok($('hLocal').textContent.includes(l.t('hud.starway',{n:1})), 'Starway begins only beyond campaign stage 1000');
  ok($('hStage').textContent===l.t('hud.floor',{n:'1,001'}) && $('hBest').textContent===l.t('hud.best',{n:'1,129'}), 'independent exact floor and record');
  ok($('hLocal').textContent.includes(l.t('hud.repeat')) && !$('hLocal').textContent.includes(l.t('hud.push')), 'replaying cleared stage');
  IA.setFloor(U.G(),1101); U._hud(); ok($('hLocal').textContent.includes(l.t('hud.push')), 'new stage in current run');
  IA.setFloor(U.G(),1100); U._hud(); ok(!$('hStageType').classList.contains('hidden'),'boss floor matches battle');
  const before=IA.power(dd); ok($('hPower').textContent===l.combatFmt(before), 'only real power is in the main figure');
  const prior=$('hGrowth').textContent; U._hud(); ok($('hGrowth').textContent===prior,'projection never writes growth history');
  U.act('trainAll',null); const after=IA.power(dd); ok(after>before && $('hPower').textContent===l.combatFmt(after), 'actual raised power');
  ok($('hGrowth').textContent.includes(l.t('hud.grow')) && $('hGrowth').textContent.includes(l.combatFmt(before)+' → '+l.combatFmt(after)), 'settled training history');
  IA.startDaily(U.G()); U._hud(); ok($('hStage').textContent===l.t('chip.daily',{i:1}), 'daily route not misleading as campaign');
  ok($('hBest').textContent===l.t('hud.best',{n:'1,129'}), 'daily does not become campaign best');
});

test('late storage adoption discards the action receipt and keeps the newly loaded save', () => {
  const S=win.IAS, lang=win.IAL;
  const elem=attributes=>mk('button',Object.fromEntries(Object.entries(attributes).map(([k,v])=>['data-'+k,String(v)])));
  const weapon=(id,v)=>({id,v,s:'w',r:2,l:18});
  let run=0;
  const cases=[
    ['training', 'care', () => U.act('trainAll',null), null],
    ['individual level', 'levelUp', () => { U.openSheet('party'); U.showHero('bori'); U.act('lv',elem({id:'bori'})); }, 'ovHero'],
    ['hero-slot equip', 'equip', () => { U.openSheet('party'); U.showHero('bori'); U.act('slot',elem({id:'bori',slot:'w'})); U.act('pick',elem({i:0})); }, 'ovSheet'],
    ['bag equip', 'equip', () => { U.openSheet('bag'); U.act('equipPick',elem({item:765})); U.act('pick',elem({i:0})); }, 'ovSheet'],
    ['automatic equip', 'autoEquip', () => { U.openSheet('bag'); U.act('autoEquip',null); }, 'ovSheet'],
    ['return', 'goHome', () => { U.openSheet('home'); U.act('home',null); U.act('home',null); }, 'ovSheet'],
  ];
  const useFixture=()=>{
    closeAllNow();const seed=S.migrate(null);seed.created=++run;seed.gold=8000;seed.started=seed.tut=true;seed.auto=false;
    seed.best=seed.runBest=33;seed.cur=24;seed.inv=[weapon(765,900)];
    store[S.KEY]=JSON.stringify(seed);U.act('auto',null); // Guard adopts these bytes and rejects that initial click.
    ok(d().created===run && d().cur===24,'canonical fixture adopted');return d();
  };
  for(const [label,mutated,act,wantOpen] of cases){
    const original=useFixture();
    const other=S.migrate(JSON.stringify(original));other.heroes.bori.lv=17;other.heroes.bori.g.w=weapon(799,444);other.gold=2468;other.cur=21;other.star=42;
    const newBytes=JSON.stringify(other), op=IA[mutated];let changed=0;
    IA[mutated]=function(){const result=op.apply(this,arguments);if(result){changed++;store[S.KEY]=newBytes;}return result;};
    try{act();}finally{IA[mutated]=op;}
    ok(changed===1, label+' hit the actual write window after guard');
    ok(d()!==original && d().gold===2468 && d().cur===21 && d().star===42 && d().heroes.bori.lv===17 && d().heroes.bori.g.w.id===799, label+' preserves competing snapshot');
    ok(store[S.KEY]===newBytes,label+' does not overwrite winning save');
    ok($('hGrowth').classList.contains('hidden') && $('trainReceipt').classList.contains('hidden'),label+' does not report growth from the discarded action');
    ok(!$('sheetBody').querySelector('[data-gear-receipt]') && !isOn('ovDone'),label+' does not show stale gear or return confirmation');
    ok(U.open()===wantOpen,label+' does not override the adopted sheet, got '+U.open());
    ok($('toast').textContent===lang.t('skill.stale'),label+' tells the player to retry on the updated save');
  }
});

test('a quota write failure keeps in-memory training feedback and the existing unsaved warning', () => {
  const S=win.IAS;closeAllNow();const seed=S.migrate(null);seed.created=999;seed.gold=8000;seed.started=seed.tut=true;seed.auto=false;
  store[S.KEY]=JSON.stringify(seed);U.act('auto',null);
  const original=d(), prior=IA.power(original), set=win.localStorage.setItem, raw=store[S.KEY];let attempts=0;
  win.localStorage.setItem=(k,v)=>{if(k===S.KEY){attempts++;throw Error('quota fixture');}return set(k,v);};
  try{U.act('trainAll',null);}finally{win.localStorage.setItem=set;}
  ok(attempts===1 && d()===original && IA.power(d())>prior && store[S.KEY]===raw,'quota fails without changing the current object or persisted bytes');
  ok(!$('hGrowth').classList.contains('hidden') && !$('trainReceipt').classList.contains('hidden'),'the current in-memory growth still gets feedback');
  ok(!$('saveTabNote').classList.contains('hidden') && $('saveTabNote').textContent===win.IAL.t('save.notSaved'),'existing not-saved warning remains visible');
});

test('permanent HUD replaces currency, preserves route and reads only authoritative existing stats', () => {
  closeAllNow(); const dd=d(),oldStar=dd.star,oldAch=dd.ach,oldLang=win.IAL.lang();
  try {
    for (const language of ['ko','en']) {
      U.setLang(language);
      for (const [star,expected] of [[0,'×1'],[1,'×1.25'],[2068950,language==='ko'?'×51.7만':'×517K'],[1e30,language==='ko'?'×25양':'×2.5e29']]) {
        dd.star=star;dd.ach={};const raw=JSON.stringify(dd),battle=JSON.stringify(U.G().b);U._hud();
        ok($('hMultiplier').textContent===expected,language+' exact multiplier '+star);
        ok(JSON.stringify(dd)===raw && JSON.stringify(U.G().b)===battle,'HUD must not alter save/battle');
        ok($('hRegion').textContent && $('hStage').textContent,'region and stage stay present');
        ok(!doc.querySelector('#hStar') && $('pillGrowth').getAttribute('data-act')==='open','currency replaced by accessible detail opener');
      }
      dd.star=0;dd.ach={first:true};U._hud();ok($('hMultiplier').textContent==='×1.02','achievements included');
      $('pillGrowth').click();flush();ok($('sheetBody').querySelector('.permanentHelp'),'mobile-readable explanation');closeAllNow();
    }
  } finally {dd.star=oldStar;dd.ach=oldAch;U.setLang(oldLang);U._hud();}
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
