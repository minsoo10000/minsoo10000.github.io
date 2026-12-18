// Draws real fights with every companion through a strict fake canvas: any NaN/Infinity coordinate,
// unknown drawing call or thrown error fails. Also draws every hat in the portrait size. node tests/render.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
let calls = 0, bad = [];
const OK = new Set(['save', 'restore', 'translate', 'scale', 'rotate', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo',
  'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'setTransform', 'createLinearGradient', 'createRadialGradient', 'rect', 'clip', 'measureText', 'setLineDash']);
function ctx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      if (!OK.has(k)) { bad.push('unknown call ' + k); return () => {}; }
      return (...a) => { calls++; a.forEach((v, i) => { if (typeof v === 'number' && !isFinite(v)) bad.push(k + ' arg ' + i + ' = ' + v); });
        if (k.startsWith('create')) return grad; if (k === 'measureText') return { width: 10 }; };
    },
    set(t, k, v) { if (typeof v === 'number' && !isFinite(v)) bad.push('set ' + String(k) + ' = ' + v); if (typeof v === 'string' && /NaN|undefined/.test(v)) bad.push('set ' + String(k) + ' = ' + v); t[k] = v; return true; }
  });
}
const canvas = () => ({ width: 320, height: 200, style: {}, getContext: () => ctx(), getBoundingClientRect: () => ({ width: 320, height: 200 }), clientWidth: 320, clientHeight: 200 });
const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, appendChild(c) { return c; }, setAttribute() {}, getAttribute() { return null; }, querySelectorAll() { return []; }, querySelector() { return null; }, innerHTML: '', textContent: '' });
const doc = { getElementById: () => Object.assign(el(), canvas()), createElement: t => t === 'canvas' ? canvas() : el(), querySelectorAll: () => [], addEventListener() {}, body: el() };
const win = { document: doc, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { hash: '', pathname: '/', href: 'https://x/' }, navigator: {},
  setTimeout: () => 0, clearTimeout() {}, addEventListener() {}, console, Math, Date, JSON, Object, Array, String, Number, Promise, Error, devicePixelRatio: 2 };
win.window = win; vm.createContext(win); vm.runInContext(js, win, { filename: 'index.html' });
const IA = win.IA, IAR = win.IAR, IAS = win.IAS, HEROES = win.IAD.HEROES;
let pass = 0, fail = 0;
function test(name, fn) { bad = []; try { fn(); if (bad.length) throw new Error(bad.slice(0, 5).join('; ')); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } }
IAR.init(canvas());
test('every hat and body size draws cleanly', () => {
  HEROES.forEach(h => { if (!h.hat || !(h.size > 0.8 && h.size < 1.3)) throw new Error(h.id + ' look'); [1, 30, 120].forEach(lv => IAR.drawHero(ctx(), { id: h.id, role: h.role, lv }, 54, 98, 1, 1.55)); });
  if (new Set(HEROES.map(h => h.hat)).size !== HEROES.length) throw new Error('hats not unique');
});
for (let g = 0; g < HEROES.length; g += 4) {
  const ids = HEROES.slice(g, g + 4).map(h => h.id);
  test('fight with ' + ids.join(', ') + ': skills, labels and lasting effects draw', () => {
    const d = IAS.migrate(null); d.tut = true;
    ids.forEach(id => { d.heroes[id] = { lv: 40, st: 13, g: { w: null, a: null, c: null } }; if (!d.order.includes(id)) d.order.push(id); });
    d.party = ids.slice(); d.best = d.runBest = 30; d.cur = 30; d.auto = false; d.started = true;
    const G = IA.session(d); IAR.reset();
    const seen = new Set(); let frames = 0;
    for (let i = 0; i < 1800; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; if (G.log) G.log.length = 0; ev.forEach(e => { if (e.k === 'skill') seen.add(e.sig); }); IAR.onEvents(G, ev); IAR.frame(G, 0.1); frames++; }
    const want = ids.map(id => win.IA.HERO[id].sig.k);
    if (want.filter(k => seen.has(k)).length < 3) throw new Error('too few skills drawn: ' + [...seen].join(','));
    if (calls < frames * 20) throw new Error('scene barely drew');
  });
}
test('calm mode draws too', () => { IAR.setReduce(true); const d = IAS.migrate(null); d.tut = true; const G = IA.session(d); for (let i = 0; i < 300; i++) { IA.step(G, 0.1); const ev = G.ev; G.ev = []; IAR.onEvents(G, ev); IAR.frame(G, 0.1); } IAR.setReduce(false); });
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
