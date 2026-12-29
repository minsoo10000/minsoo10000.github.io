// Korean + English words of the hub: every key in both languages, no Korean left in English,
// every game in games.js has an English name and line, and every record text turns into English.
// Run: node i18n.test.js   (no packages needed)
'use strict';
const fs = require('fs');
const assert = require('assert');
const path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'games.js'));
require(path.join(__dirname, 'i18n.js'));
require(path.join(__dirname, 'art.js'));
const I = window.HubI18n, GAMES = window.GAMES;
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const vars = s => (String(s).match(/\{\w+\}/g) || []).filter(v => v !== '{mon}' && v !== '{m}').sort().join();

test('Korean and English have exactly the same keys, none empty', () => {
  const ko = Object.keys(I.STR.ko).sort(), en = Object.keys(I.STR.en).sort();
  assert.deepStrictEqual(en.filter(k => !ko.includes(k)), [], 'only in English');
  assert.deepStrictEqual(ko.filter(k => !en.includes(k)), [], 'missing in English');
  for (const l of I.LANGS) for (const k of ko) {
    const v = I.STR[l][k];
    assert.ok(Array.isArray(v) ? v.length && v.every(x => typeof x === 'string' && x.trim()) : typeof v === 'string' && v.trim(), l + '.' + k + ' is empty');
  }
});
test('lists have the same length and placeholders match', () => {
  for (const k of Object.keys(I.STR.ko)) {
    const a = I.STR.ko[k], b = I.STR.en[k];
    if (Array.isArray(a)) assert.strictEqual(a.length, b.length, k + ' length');
    else assert.strictEqual(vars(b), vars(a), k + ' placeholders');
  }
});
test('no Korean letters left in the English words', () => {
  for (const k of Object.keys(I.STR.en)) assert.ok(!I.HANGUL.test([].concat(I.STR.en[k]).join(' ')), 'en.' + k);
});
test('browser language picks Korean or English', () => {
  assert.strictEqual(I.detect(['ko-KR', 'en-US']), 'ko');
  assert.strictEqual(I.detect(['ko']), 'ko');
  assert.strictEqual(I.detect(['en-US', 'ko']), 'en');
  assert.strictEqual(I.detect(['ja-JP', 'ko-KR']), 'ko');
  assert.strictEqual(I.detect(['fr-FR']), 'en');
  assert.strictEqual(I.detect([]), 'en');
  assert.strictEqual(I.detect([undefined]), 'en');
});
test('a saved choice wins over the browser language and is shared under gamebox:lang', () => {
  const mem = {};
  global.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const navWas = Object.getOwnPropertyDescriptor(global, 'navigator');
  Object.defineProperty(global, 'navigator', { value: { languages: ['ko-KR'] }, configurable: true, writable: true });
  assert.strictEqual(I.get(), 'ko');
  I.set('en'); assert.strictEqual(mem['gamebox:lang'], 'en'); assert.strictEqual(I.get(), 'en');
  I.set('xx'); assert.strictEqual(I.get(), 'en', 'unknown language ignored');
  mem['gamebox:lang'] = 'zz'; assert.strictEqual(I.get(), 'ko', 'broken value falls back to the browser');
  delete global.localStorage; if (navWas) Object.defineProperty(global, 'navigator', navWas); else delete global.navigator;
});
test('every game in games.js has an English name and line, and an English category', () => {
  for (const g of GAMES) {
    assert.ok(g.en && !I.HANGUL.test(g.en), g.id + ' needs en (English name)');
    assert.ok(g.tagEn && !I.HANGUL.test(g.tagEn) && g.tagEn.length <= 48, g.id + ' needs tagEn (English line, 48 letters at most)');
    if (!g.soon) assert.ok(I.CATS[g.cat], g.id + ' category "' + g.cat + '" needs an English name in hub/i18n.js CATS');
  }
});
test('every record and daily text turns into English', () => {
  const store = { 'lantern-garden:v1': { stars: { 0: 3, 1: 2 }, cleared: { 0: true }, daily: {} }, 'diceDungeon.v1': { best: 7 }, 'idle-adventure:v1': { best: 23 }, 'ember-keeper:v1': { cleared: 12 }, 'bounce-brigade:v1': { stageTop: 31 } };
  const d = new Date(), day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const daily = JSON.parse(JSON.stringify(store)); daily['lantern-garden:v1'].daily[day] = { s: 14 };
  const dice = n => ({ 'diceDungeon.v1': { best: 7, chainBest: n } });
  for (const st of [store, daily, {}, dice(9), dice(50)]) {
    const read = k => st[k] || null;
    for (const g of GAMES) {
      if (g.best) {
        const ko = g.best(read), en = g.bestEn ? g.bestEn(read) : I.record('en', ko, GAMES);
        assert.ok(!I.HANGUL.test(en), g.id + ' best "' + ko + '" has no English (add a RECORDS line in hub/i18n.js or a bestEn)');
        assert.strictEqual(I.record('ko', ko, GAMES), ko);
      }
      if (g.today) { const tx = g.today(read).text; assert.ok(!I.HANGUL.test(I.record('en', tx, GAMES)), g.id + ' today "' + tx + '" has no English'); }
    }
  }
  assert.strictEqual(I.record('en', '최고 12단계', GAMES), 'Best: stage 12');
  // Dice Dungeon: the adventure's record, not the floor of its old ten-floor runs
  const dd = GAMES.find(g => g.id === 'dice'), best = n => dd.best(k => dice(n)[k]);
  assert.deepStrictEqual([0, 1, 9, 48, 50].map(best), ['최고 7층', '최고 1-1', '최고 2-1', '최고 6-8', '최고 탑 2층']);
  assert.strictEqual(dd.bestEn(k => dice(50)[k]), 'Best: Tower 2');
  assert.strictEqual(I.record('en', '등불 정원 · 오늘 최고 웨이브 3', GAMES), "Lantern Garden · Today's best: wave 3");
});
test('dates and counts read naturally', () => {
  const d = new Date(2026, 11, 18);
  assert.strictEqual(I.date('ko', d), '12월 18일');
  assert.strictEqual(I.date('en', d), 'Dec 18');
  assert.strictEqual(I.t('en', 'countOf', { n: 5, k: 2 }), '2 of 5');
});
test('every game gets a picture of its own scene, small, in this folder and kept for offline play', () => {
  const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
  for (const g of GAMES) {
    const s = window.hubArt(g), at = s.match(/href="([^"]*)"/);
    assert.ok(/^<svg class="th"/.test(s) && !/<script|on[a-z]+=/i.test(s), g.id);
    if (g.soon) { assert.ok(!at, g.id); continue; }
    if (g.id === 'walldawn') { assert.equal(g.art, 'illustration'); assert.ok(!at && s.includes('#25483b'), 'original embedded illustration, not a simulated screenshot'); continue; }
    assert.strictEqual(at && at[1], 'hub/scenes/' + g.id + '.webp', g.id); assert.strictEqual(s.split('href=').length, 2, g.id);
    const size = fs.statSync(path.join(__dirname, '..', at[1])).size; assert.ok(size > 4000 && size < 60000, g.id + ' picture is ' + size + ' bytes');
    assert.ok(sw.includes("'./" + at[1] + "'"), g.id + ' picture is not cached for offline play');
  }
  assert.ok(/<svg x="48"/.test(window.hubArt({ id: 'zzz', color: '#123456', icon: '<rect/>' })), 'unknown game uses its icon');
});
test('offline guidance names the separate Dice Dungeon setup in both languages', () => {
  assert.match(I.STR.en.footer, /each game online/);
  assert.match(I.STR.en.footer, /Dice Dungeon separately/);
  assert.match(I.STR.en.diceOffline, /open Dice Dungeon itself while online/);
  assert.match(I.STR.ko.footer, /각 게임을 온라인/);
  assert.match(I.STR.ko.footer, /주사위 던전도 따로/);
  assert.match(I.STR.ko.diceOffline, /온라인에서 따로/);
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.strictEqual(html.match(/<span id="foot">([^<]+)<\/span>/)[1], I.STR.ko.footer, 'static fallback and translated footer agree');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
