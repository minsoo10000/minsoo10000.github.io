'use strict';
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LG = require('../src/engine.js');
let cases = 0;
for (const dpr of [1, 2, 3]) for (const steady of [false, true]) for (const dt of [0, 1 / 60]) {
  const calls = [], source = { width: 624, height: 800 }, ctx = new Proxy({}, {
    get(o, k) { return k in o ? o[k] : (...args) => calls.push([k, ...args]); },
    set(o, k, value) { o[k] = value; return true; }
  });
  const canvas = { width: 320 * dpr, height: 400 * dpr, parentNode: { clientWidth: 320, clientHeight: 400 }, getContext: () => ctx };
  const root = { LG, LGArt: {}, matchMedia: () => ({ matches: steady }), LG3: {
    on: true, stage: { canvas: source }, fit: () => true,
    draw: () => calls.push(['render']), point: () => ({ x: 20, y: 30 })
  } };
  root.window = root;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/render.js'), 'utf8'), root);
  const st = LG.createGame(0, { rules: 13, seed: 74 }), before = LG.serialize(st), r = root.LGR.create(canvas);
  r.dpr = dpr; r.texts.push({ x: 1, y: 1, s: '7', c: '#fff', size: .3, life: 1, max: 1, vy: 0 });
  r.draw(st, {}, dt);
  const gl = calls.findIndex(c => c[0] === 'render'), clear = calls.findIndex(c => c[0] === 'clearRect');
  const image = calls.findIndex(c => c[0] === 'drawImage'), hud = calls.findIndex(c => c[0] === 'fillText');
  A.ok(gl >= 0 && gl < clear && clear < image && image < hud, 'render, clear, copy, HUD must remain in that order');
  A.deepEqual(calls[image], ['drawImage', source, 0, 0, canvas.width, canvas.height], 'copy to backing pixels, not CSS pixels');
  A.deepEqual(calls[image - 2], ['setTransform', 1, 0, 0, 1, 0, 0], 'the frame is copied without a stale HUD transform');
  A.deepEqual(calls[image + 1], ['setTransform', dpr, 0, 0, dpr, 0, 0], 'restore logical HUD scale');
  A.equal(LG.serialize(st), before, 'presenting a frame never changes the run, RNG or rewards');
  A.equal(calls.filter(c => c[0] === 'drawImage').length, 1, 'one GPU frame copy per rendered frame');
  cases++;
}
console.log('PASS single-canvas 3D presentation', cases, 'DPR, pause/reduced-motion, render ordering and run preservation checks');
