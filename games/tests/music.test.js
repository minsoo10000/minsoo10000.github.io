// games/music.js: the shared background music. No sound card here: the tune is checked as notes, the wiring with a fake context.
'use strict';
const assert = require('assert'), path = require('path'), fs = require('fs');
let n = 0; const test = (name, f) => { f(); n++; console.log('  ok  ' + name); };
const Q = { M: [0, 4, 7, 11], m: [0, 3, 7, 10], s: [0, 5, 7, 12], d: [0, 4, 7, 14], a: [0, 3, 7, 14] };
const M = require('../music.js');

test('every chord note belongs to its key', () => {
  for (const [id, t] of Object.entries(M.THEMES)) { assert.strictEqual(t.chords.length, 8, id); t.chords.forEach(c => Q[c[1]].forEach(q => assert.ok(t.scale.includes((c[0] + q) % 12), id + ' ' + c + ' ' + q))); }
});
test('the tune is the same every time, repeats its answer, and stays in a singable range', () => {
  for (const [id, t] of Object.entries(M.THEMES)) {
    const a = M._write(t), b = M._write(t);
    assert.deepStrictEqual(a.parts, b.parts, id);
    assert.deepStrictEqual(a.parts[1], a.parts[3], id + ' comes home');
    assert.deepStrictEqual(a.parts[0].slice(0, 4), a.parts[1].slice(0, 4), id + ' same opening');
    a.parts.flat().forEach(x => assert.ok(x[0] >= 0 && x[0] < 32 && x[1] >= 1 && x[1] <= 17, id));
  }
});
test('without Web Audio nothing throws, and the switch is remembered', () => {
  const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  M.start('lantern'); M.mood('tense'); M.duck(1); M.sound(false); M.sound(true);
  assert.strictEqual(M.on(), true); assert.strictEqual(M.set(false), false); assert.strictEqual(mem['gamebox:music'], '0'); M.set(true); assert.strictEqual(mem['gamebox:music'], '1');
  M.start('no such tune'); assert.strictEqual(M.now().theme, 'lantern');
});
test('offline copy: sw.js keeps music.js', () => { assert.ok(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').includes("'./music.js'")); });
console.log('\n' + n + ' passed, 0 failed');
