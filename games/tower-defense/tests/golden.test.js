// Every browser must replay a share code to the same result, bit for bit. The engine avoids Math.pow, exp, log,
// hypot and the trig functions (their rounding differs between browsers) and uses its own portable versions.
// A golden run (tools/make-golden.js) is replayed here and in the browser smoke test.
// Run: node tests/golden.test.js (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden-lg6.json'), 'utf8'));

console.log('portable math');
test('the engine calls no math function whose rounding can differ between browsers', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const bad = src.match(/Math\.(pow|exp|expm1|log|log2|log10|log1p|hypot|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|cbrt)\s*\(/g);
  assert.strictEqual(bad, null, 'found ' + (bad || []).join(', '));
});
test('portable pow, exp, log and atan2 stay within a few units of the last digit', () => {
  let s = 12345;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rel = (a, b) => (b === 0 ? Math.abs(a) : Math.abs(a - b) / Math.abs(b));
  for (let i = 0; i < 20000; i++) {
    const b = rnd() * 60 + 1e-3, e = (rnd() - 0.5) * 24, x = (rnd() - 0.5) * 1400, y = rnd() * 1e7 + 1e-9;
    assert.ok(rel(LG.dpow(b, e), Math.pow(b, e)) < 1e-13, 'pow ' + b + '^' + e);
    assert.ok(rel(LG.dexp(x), Math.exp(x)) < 1e-14, 'exp ' + x);
    assert.ok(Math.abs(LG.dlog(y) - Math.log(y)) < 1e-14 * Math.max(1, Math.abs(Math.log(y))), 'log ' + y);
    const p = (rnd() - 0.5) * 10, q = (rnd() - 0.5) * 10;
    assert.ok(Math.abs(LG.datan2(p, q) - Math.atan2(p, q)) < 1e-14, 'atan2 ' + p + ',' + q);
  }
  assert.strictEqual(LG.dpow(0, 0.5), 0);
  assert.strictEqual(LG.dpow(7, 0), 1);
  assert.strictEqual(LG.dexp(800), Infinity);
  assert.strictEqual(LG.datan2(0, 0), 0);
});
test('the portable functions give these exact bits', () => {
  // Same numbers in Node, Chrome, Firefox and Safari, because only + - * / and sqrt are used.
  assert.deepStrictEqual(
    [LG.dpow(1.22, 50), LG.dpow(2.1, 37), LG.dpow(17.3, 0.3), LG.dexp(-3.7), LG.dlog(1234.5), LG.datan2(-2, 3), LG.dpow(5, -0.5)],
    [20796.561452884667, 835822205851.7266, 2.351872808254736, 0.02472352647033939, 7.118421308785234, -0.5880026035475675, 0.447213595499958]);
});

console.log('golden replay');
test('the golden daily run replays to the same score, wave, legends and state fingerprint', () => {
  const r = LG.replayShare(golden.code);
  assert.ok(r, 'code parses');
  assert.strictEqual(r.p.rules, 6);
  assert.strictEqual(r.score, golden.score);
  assert.strictEqual(r.st.wave, golden.wave);
  assert.deepStrictEqual(r.st.legends.map(l => (typeof l === 'string' ? l : l.type)), golden.legends);
  assert.strictEqual(LG.fingerprint(r.st), golden.fp);
});
test('the golden run includes legend skills, so they are covered too', () => {
  assert.ok(golden.legends.length >= 2);
  assert.ok(golden.legends.some(t => LG.LEGENDS[t].legend >= 2), 'a Mythic lantern');
});
test('the golden code still checks out', () => {
  const v = LG.verifyShare(golden.code);
  assert.ok(v.ok);
  assert.strictEqual(v.score, golden.score);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
