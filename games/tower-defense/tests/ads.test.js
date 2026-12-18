// Ads: off by default, never during play, at most one break every 3 minutes and none in the first 3,
// only at a loss, between stages or on a result screen, and the display unit only shows when ads are on.
// Run: node tests/ads.test.js (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const ADS_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'ads.js'), 'utf8');
const CFG_SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'ads-config.js'), 'utf8');

function el() {
  return { children: [], style: {}, attrs: {}, innerHTML: '', classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); } },
    get firstChild() { return this.children[0] || null; }, appendChild(c) { this.children.push(c); return c; }, setAttribute(k, v) { this.attrs[k] = v; } };
}
function makeWindow(config) {
  const head = el(), w = { document: { head, createElement: () => el() } };
  w.window = w;
  vm.createContext(w);
  if (config !== undefined) vm.runInContext(config, w);
  vm.runInContext(ADS_SRC, w);
  return w;
}
const ON = 'window.GAMEBOX_ADS = { enabled: true, client: "ca-pub-1234567890123456", slot: "42" };';

console.log('ads');
test('the shared config file ships with ads off', () => {
  const w = makeWindow(CFG_SRC);
  assert.strictEqual(w.GAMEBOX_ADS.enabled, false);
  assert.strictEqual(w.GameAds.enabled(), false);
});
test('with ads off, a break does nothing and loads nothing', () => {
  const w = makeWindow(CFG_SRC), A = w.GameAds;
  A._reset(0);
  assert.strictEqual(A.breakAt('death', 'x', 10 * 60000), false);
  assert.strictEqual(w.document.head.children.length, 0, 'no ad script added');
  assert.strictEqual(w.adBreak, undefined);
});
test('a missing config file means ads off', () => {
  const w = makeWindow(undefined);
  assert.strictEqual(w.GameAds.enabled(), false);
  assert.strictEqual(w.GameAds.breakAt('result', 'x', 1e12), false);
});
test('a broken publisher id keeps ads off', () => {
  const w = makeWindow('window.GAMEBOX_ADS = { enabled: true, client: "pub-123" };');
  assert.strictEqual(w.GameAds.enabled(), false);
});
test('never during play, even when ads are on', () => {
  const w = makeWindow(ON), A = w.GameAds;
  A._reset(0);
  A.setPlaying(true);
  assert.strictEqual(A.breakAt('death', 'x', 10 * 60000), false);
  assert.strictEqual(w.document.head.children.length, 0);
  A.setPlaying(false);
  const calls = [];
  assert.strictEqual(A.breakAt('death', 'x', 10 * 60000), true);
  w.adsbygoogle.forEach(o => calls.push(o));
  assert.ok(calls.some(o => o.type === 'next'), 'an H5 Games Ads break is requested');
  assert.ok(calls.some(o => o.preloadAdBreaks === 'on'), 'adConfig is set');
});
test('none in the first 3 minutes, then at most one every 3 minutes', () => {
  const w = makeWindow(ON), A = w.GameAds, m = 60000;
  A._reset(0);
  assert.strictEqual(A.breakAt('next', 'a', 2 * m), false, 'too early');
  assert.strictEqual(A.breakAt('next', 'a', 3 * m + 1), true);
  assert.strictEqual(A.breakAt('death', 'a', 4 * m), false, 'too soon after the last');
  assert.strictEqual(A.breakAt('result', 'a', 6 * m + 2), true);
});
test('only the three in-between moments are allowed', () => {
  const w = makeWindow(ON), A = w.GameAds;
  A._reset(0);
  ['menu', 'reward', 'start', '', null].forEach(k => assert.strictEqual(A.breakAt(k, 'a', 1e9), false, String(k)));
  assert.strictEqual(A.breakAt('result', 'a', 1e9), true);
});
test('audio pauses for the ad and comes back after', () => {
  const w = makeWindow(ON), A = w.GameAds, log = [];
  A._reset(0);
  A.hooks({ pause: () => log.push('pause'), resume: () => log.push('resume') });
  A.breakAt('death', 'a', 1e9);
  const brk = w.adsbygoogle.find(o => o.type === 'next');
  brk.beforeAd(); brk.afterAd();
  assert.deepStrictEqual(log, ['pause', 'resume']);
});
test('the display unit stays hidden when ads are off or play is on', () => {
  const off = makeWindow(CFG_SRC), e1 = el();
  assert.strictEqual(off.GameAds.slot(e1), false);
  assert.strictEqual(e1.style.display, 'none');
  const on = makeWindow(ON), e2 = el();
  on.GameAds.setPlaying(true);
  assert.strictEqual(on.GameAds.slot(e2), false);
  on.GameAds.setPlaying(false);
  assert.strictEqual(on.GameAds.slot(e2), true);
  assert.strictEqual(e2.children.length, 1);
  assert.strictEqual(e2.children[0].attrs['data-ad-client'], 'ca-pub-1234567890123456');
});
test('the game asks for breaks only at a loss, between stages and on result screens', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  const calls = ui.match(/ADS\.breakAt\([^;]*/g) || [];
  assert.strictEqual(calls.length, 1, 'one place asks: the end-of-stage screen');
  const fn = ui.slice(ui.indexOf('function endGame'), ui.indexOf('function showTreasure'));
  assert.ok(fn.indexOf('ADS.breakAt(') > fn.indexOf("ADS.setPlaying(false)"), 'play is marked over before the break is asked for');
  assert.ok(!/reward/i.test(ui.slice(ui.indexOf('ADS'), ui.length).match(/ADS\.[a-zA-Z]+/g).join(' ')), 'no rewarded ads');
});

test('the shared copy for the hub and other games is the same module', () => {
  const shared = fs.readFileSync(path.join(__dirname, '..', '..', 'game-ads.js'), 'utf8');
  assert.strictEqual(shared, ADS_SRC, 'copy src/ads.js to games/game-ads.js');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
