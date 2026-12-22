// On a wide screen the field is drawn lying on its side. The run itself must not notice, and words for directions must match the picture.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const noop = () => {}, grad = { addColorStop: noop };
const drawn = [];
const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : /Gradient$/.test(String(k)) ? () => grad : k === 'translate' ? (x, y) => drawn.push([x, y]) : k === 'measureText' ? () => ({ width: 10 }) : noop, set: (o, k, v) => { o[k] = v; return true; } });
const canvas = (w, h) => ({ clientWidth: w, clientHeight: h, width: w, height: h, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) });
const box = { document: { createElement: () => canvas(1, 1) }, devicePixelRatio: 1, Math, Object, Number, console };
box.window = box; vm.createContext(box);
for (const f of ['engine.js', 'render.js']) vm.runInContext(src(f), box);
const EK = box.EK, R = box.EKR;
const cv = canvas(390, 700); R.init(cv);
assert.equal(R.layout().turned, false, 'a phone keeps the tall field');
assert.equal(R.dir('left'), 'left');
const tall = R.layout().scale;
cv.clientWidth = 1280; cv.clientHeight = 720; R.resize({ t: 60, b: 80 });
const wide = R.layout();
assert.equal(wide.turned, true, 'a wide screen turns it');
assert.ok(wide.scale > 1.4 && wide.scale > tall, 'everything is drawn larger: ' + wide.scale);
assert.equal(R.dir('up'), 'left'); assert.equal(R.dir('right'), 'down'); assert.equal(R.dir('left'), 'up'); assert.equal(R.dir('down'), 'right');
const p = R.toField(wide.offX + 100 * wide.scale, wide.offY + 30 * wide.scale);
assert.ok(Math.abs(p.x - 30) < 1e-6 && Math.abs(p.y - 100) < 1e-6, 'a point on screen maps back to the untouched field');
// two identical runs, one drawn wide on every tick: the same fight to the last number
const key = EK.freeKey(123456, 1, 0, 'k', {}, 0), a = EK.newRun(key), b = EK.newRun(key);
for (let i = 0; i < 900; i++) {
  for (const st of [a, b]) { if (st.phase === 'offer') EK.pick(st, 0); else if (!st.over) EK.step(st); }
  if (i % 3 === 0) R.frame(b, 0.5, i * 33, { nums: true, situation: EK.flareSituation(b) }); a.ev.length = 0; if (i % 3) b.ev.length = 0;
}
const pick = s => JSON.stringify([s.hp, s.score, s.kills, s.xp, s.lv, s.t, s.enemies.map(e => [e.x, e.y, e.hp]), s.drops.map(d => [d.x, d.y])]);
assert.equal(pick(b), pick(a), 'drawing never changes the run');
assert.ok(b.kills > 0 && drawn.length > 100);
console.log('ok wide field: turned drawing, same fight, matching directions');
