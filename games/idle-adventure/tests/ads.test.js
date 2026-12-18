// Ad breaks: off unless the site config turns them on, never while the party is on screen fighting, never early or too often,
// sound and game paused while one shows, and only on result screens. node tests/ads.test.js
'use strict';
const fs = require('fs'), path = require('path');
const GA = require('../src/ads.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
function fakeWin(cfg) {
  const pushed = [], head = { appendChild: s => pushed.push(s) };
  const w = { GAMEBOX_ADS: cfg, document: { head, createElement: () => ({ setAttribute() {} }) } };
  return { w, pushed };
}
const el = () => ({ classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); } }, dataset: {}, innerHTML: '' });

test('no config file, or ads switched off: nothing ever loads or shows', () => {
  [undefined, {}, { enabled: false, client: 'ca-pub-1234567890' }, { enabled: true, client: '' }, { enabled: true, client: 'evil"><script>' }].forEach(cfg => {
    let t = 0; const { w, pushed } = fakeWin(cfg), A = GA.make(w, () => t);
    ok(!A.enabled); t = 1e9; ok(!A.breakAt('result', 'chest')); ok(!pushed.length, 'no script loaded');
    const e = el(); ok(!A.slot(e)); ok(e.classList.s.has('hidden'), 'slot stays hidden');
  });
});
test('when on: no break while playing, none in the first 3 minutes, at most one per 3 minutes', () => {
  let t = 0; const { w } = fakeWin({ enabled: true, client: 'ca-pub-1234567890', slot: '123' }), A = GA.make(w, () => t);
  let calls = 0; w.adBreak = null;
  ok(A.enabled);
  t = 60e3; ok(!A.breakAt('result', 'chest'), 'too early');
  t = 200e3; A.setPlaying(true); ok(!A.breakAt('result', 'chest'), 'playing');
  A.setPlaying(false); ok(!A.breakAt('sneaky', 'x'), 'unknown kind');
  ok(A.breakAt('result', 'chest'), 'allowed now');
  const o = w.adsbygoogle[w.adsbygoogle.length - 1]; ok(o.type === 'next' && typeof o.beforeAd === 'function');
  let paused = 0, resumed = 0; A.onPause(() => paused++); A.onResume(() => resumed++); o.beforeAd(); o.afterAd(); o.adBreakDone();
  ok(paused === 1 && resumed === 1, 'pause and resume hooks run');
  t = 250e3; ok(!A.breakAt('next', 'boss'), 'gap'); t = 390e3; ok(A.breakAt('next', 'boss')); void calls;
  const e = el(); A.setPlaying(true); ok(!A.slot(e), 'no display unit during play'); A.setPlaying(false); ok(A.slot(e)); ok(/adsbygoogle/.test(e.innerHTML));
});
test('the game only asks for breaks at resting moments, never a reward ad', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  const asks = [...ui.matchAll(/ADS\.breakAt\('(\w+)'/g)].map(m => m[1]);
  ok(asks.length >= 3, 'chest, boss and home'); asks.forEach(k => ok(['next', 'result'].includes(k), k));
  ok(!/reward/i.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'ads.js'), 'utf8').replace(/never a reward ad/g, '')), 'no reward ads');
  ok(/onPause\(function \(\) \{ adPause = true; IAA\.pause\(\)/.test(ui), 'game and sound pause during an ad');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(html.includes('<script src="../ads-config.js"></script>'), 'site config hook');
  ok(!/googlesyndication\.com[^'"]*['"]\s*>/.test(html.replace(/s\.src = 'https:\/\/pagead2[^;]+;/, '')), 'no ad script tag baked into the page');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
