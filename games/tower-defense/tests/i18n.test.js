// Korean and English: every key in both languages, every game name translated, no Korean left in English,
// every key the page and the code ask for exists, and big numbers read well. Run: node tests/i18n.test.js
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
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
// load the engine and the dictionary as the browser does, into one window
const store = {};
const win = { localStorage: { getItem: k => store[k] == null ? null : store[k], setItem: (k, v) => { store[k] = String(v); } }, navigator: { languages: ['en-US'] } };
win.window = win;
vm.createContext(win);
vm.runInContext(src('engine.js'), win);
vm.runInContext(src('i18n.js'), win);
const LG = win.LG, I = win.LGI;
const HANGUL = /[가-힣]/;

console.log('dictionaries');
test('Korean and English have exactly the same keys, none empty', () => {
  const ko = Object.keys(I.S.ko).sort(), en = Object.keys(I.S.en).sort();
  assert.deepStrictEqual(en.filter(k => !I.S.ko[k] && I.S.ko[k] !== ''), [], 'only in English');
  assert.deepStrictEqual(ko.filter(k => I.S.en[k] == null), [], 'missing in English');
  assert.deepStrictEqual(en.filter(k => I.S.ko[k] == null), [], 'missing in Korean');
  const emptyOk = ['kup.max'];
  assert.deepStrictEqual(en.filter(k => !String(I.S.en[k]).trim() && emptyOk.indexOf(k) < 0), [], 'empty English text');
});
test('placeholders match between the two languages', () => {
  const vars = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  const bad = Object.keys(I.S.ko).filter(k => k !== 'day.label' && vars(I.S.ko[k]) !== vars(I.S.en[k]));
  assert.deepStrictEqual(bad, []);
});
test('no Korean anywhere in the English texts', () => {
  const bad = [];
  (function walk(o, p) {
    if (typeof o === 'string') { if (HANGUL.test(o)) bad.push(p + ': ' + o); return; }
    // on purpose: the Korean name under the English title, and the button that switches back to Korean
    for (const k in o) if (['app.sub', 'lang.toggle', 'set.lang'].indexOf(k) < 0) walk(o[k], p + '.' + k);
  })(I.S.en, 'S.en');
  assert.ok(/[A-Za-z]/.test(I.S.en['set.lang']), 'the language row also reads in English');
  (function walk(o, p) {
    if (typeof o === 'string') { if (HANGUL.test(o)) bad.push(p + ': ' + o); return; }
    for (const k in o) walk(o[k], p + '.' + k);
  })(Object.assign({}, I.EN, { words: Object.values(I.EN.words) }), 'EN');
  assert.deepStrictEqual(bad, []);
});

console.log('game names');
test('every lantern, foe, chapter, map, rule, combo, ability, branch and title has English', () => {
  Object.keys(LG.TOWERS).forEach(id => assert.ok(I.EN.tower[id] && I.EN.tower[id].length === 3 && I.EN.tower[id].every(Boolean), 'lantern ' + id));
  Object.keys(LG.ENEMIES).forEach(id => assert.ok(I.EN.enemy[id] && I.EN.enemy[id].every(Boolean), 'foe ' + id));
  assert.strictEqual(I.EN.chapter.length, LG.CHAPTERS.length);
  for (let m = 0; m < 5; m++) assert.ok(I.EN.map[m], 'map ' + m);
  LG.DAILY_MODS.forEach(m => assert.ok(I.EN.dmod[m.id], 'daily rule ' + m.id));
  LG.WEEK_MODS.forEach(m => assert.ok(I.EN.wmod[m.id], 'weekly rule ' + m.id));
  LG.COMBOS.forEach(c => assert.ok(I.EN.combo[c.id], 'combo ' + c.id));
  LG.TOWER_ORDER.forEach(t => assert.strictEqual(I.EN.ability[t].length, LG.KUP_ABIL[t].length, 'abilities ' + t));
  assert.strictEqual(I.EN.branch.length, LG.KUP_BRANCH.length);
  assert.strictEqual(I.EN.titles.length, LG.KUP_TITLES.length);
});
test('in English, every stage and daily map name is English, endless chapters included', () => {
  I.set('en');
  const bad = [];
  for (let i = 0; i < 400; i++) {
    const id = LG.stageAt(i), m = I.map(id), c = I.chapter(Math.floor(i / 10) + 1);
    if (HANGUL.test(m.name + m.sub + c.name + c.sub)) bad.push(id + ' ' + m.name + ' / ' + m.sub);
  }
  for (let d = 0; d < 400; d++) {
    const day = 20261201 + 0, dt = new Date(Date.UTC(2026, 11, 1 + d)), key = dt.getUTCFullYear() * 10000 + (dt.getUTCMonth() + 1) * 100 + dt.getUTCDate();
    void day;
    const r = LG.dailyRule(key, 4), m = I.map(r.map), mod = I.dmod(r.mod);
    if (HANGUL.test(m.name + m.sub + mod.name + mod.desc)) bad.push(key + ' ' + m.name + ' / ' + m.sub);
  }
  ['s1000000-7', 's99999-10'].forEach(id => { const m = I.map(id); if (HANGUL.test(m.name + m.sub)) bad.push(id); });
  assert.deepStrictEqual(bad.slice(0, 5), []);
  assert.ok(!HANGUL.test(I.title(0) + I.title(15) + I.title(35) + I.title(120) + I.day(20261218) + I.week(202651)));
  I.set('ko');
  assert.strictEqual(I.map(LG.stageAt(0)).name, LG.getMap(LG.stageAt(0)).name, 'Korean names stay as they are');
});

console.log('keys used by the page and the code');
test('every data-i18n key in the page exists in both languages', () => {
  const tpl = src('index.template.html'), keys = new Set();
  for (const m of tpl.matchAll(/data-i18n(?:-aria|-ph)?="([^"]+)"/g)) keys.add(m[1]);
  assert.ok(keys.size > 50);
  const miss = []; keys.forEach(k => ['ko', 'en'].forEach(l => { if (!I.has(k, l)) miss.push(l + ':' + k); }));
  assert.deepStrictEqual(miss, []);
});
test("every t('…') key in the code exists in both languages, and dynamic ones too", () => {
  const code = src('ui.js') + src('render.js'), keys = new Set();
  for (const m of code.matchAll(/\bt\('([A-Za-z0-9_.]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
  LG.META_KEYS.forEach(k => { keys.add('meta.' + k + '.name'); keys.add('meta.' + k + '.desc'); });
  [0, 1, 2, 3].forEach(i => keys.add('tip.' + i));
  [1, 2, 3].forEach(i => keys.add('leg.tier.' + i));
  LG.LSKILL_ORDER.forEach(k => { keys.add('leg.sk.' + k); keys.add('leg.skd.' + k); });
  const miss = []; keys.forEach(k => ['ko', 'en'].forEach(l => { if (!I.has(k, l)) miss.push(l + ':' + k); }));
  assert.deepStrictEqual(miss, []);
});
test('no Korean is written straight into the code that draws the screens', () => {
  const lines = src('ui.js').split('\n').filter(l => HANGUL.test(l) && !/^\s*\/\//.test(l) && !/\/\*/.test(l));
  // the only Korean allowed: the toggle's own label is in the dictionary, so none here
  assert.deepStrictEqual(lines.filter(l => !/'(앞|강한|가까운|맨 뒤)'/.test(l)), []);
});

console.log('language choice and numbers');
test('the browser language picks Korean or English, and a choice is remembered for every game', () => {
  assert.strictEqual(I.detect(['ko-KR', 'en']), 'ko');
  assert.strictEqual(I.detect(['en-US', 'ko']), 'ko');
  assert.strictEqual(I.detect(['en-GB']), 'en');
  assert.strictEqual(I.detect(['fr-FR', 'de']), 'en');
  assert.strictEqual(I.detect([]), 'en');
  I.set('en');
  assert.strictEqual(store['gamebox:lang'], 'en');
  assert.strictEqual(I.KEY, 'gamebox:lang');
  assert.strictEqual(I.set('xx'), 'en', 'unknown languages are ignored');
  I.set('ko');
});
test('big numbers read well in both languages and never break', () => {
  I.set('ko');
  assert.strictEqual(I.num(999), '999');
  assert.strictEqual(I.num(12345), '1.23만');
  assert.ok(/억$/.test(I.num(3.4e8)));
  I.set('en');
  assert.strictEqual(I.num(999), '999');
  assert.strictEqual(I.num(1234), '1,234');
  assert.strictEqual(I.num(12345), '12.3K');
  assert.strictEqual(I.num(12345, 'ko'), '1.23만', 'a language can be asked for directly');
  assert.strictEqual([12345].map(I.num)[0], '12.3K', 'safe to pass straight to map()');
  assert.ok(/M$/.test(I.num(5.5e6)));
  for (const l of ['ko', 'en']) {
    I.set(l);
    for (const n of [0, 1, -5, 1e3, 1e6, 1e9, 1e15, 1e21, 1e33, 1e45, 1e100, 1e300, Number.MAX_VALUE, Infinity]) {
      const s = I.num(n);
      assert.ok(typeof s === 'string' && s.length > 0 && s.length <= 12 && !/NaN|undefined/.test(s), l + ' ' + n + ' -> ' + s);
    }
    assert.strictEqual(I.num(Infinity), '∞');
  }
  I.set('ko');
});

test('Korean particles follow the word they come after (불씨 싹과, 별빛 등불과, ★2가, Lv3이)', () => {
  I.set('ko');
  assert.strictEqual(I.t('game.needPiece', { a: '불씨 싹' }), '불씨 싹과 짝이 될 재료가 하나 더 필요해요');
  assert.strictEqual(I.t('game.needPiece', { a: '별빛 등불' }), '별빛 등불과 짝이 될 재료가 하나 더 필요해요');
  assert.strictEqual(I.t('game.needPiece', { a: '서리 나비' }), '서리 나비와 짝이 될 재료가 하나 더 필요해요');
  assert.strictEqual(I.t('game.luckySub', { name: '불씨 싹', n: 2 }), '불씨 싹 ★2가 바로 나왔어요');
  assert.strictEqual(I.t('game.luckySub', { name: '불씨 싹', n: 3 }), '불씨 싹 ★3이 바로 나왔어요');
  assert.strictEqual(I.t('game.gate', { n: 10 }), '두 등불 모두 강화 Lv10이 되면 합칠 수 있어요');
  assert.strictEqual(I.particle('길', '으로'), '로', 'ㄹ takes 로');
  assert.strictEqual(I.particle('숲', '로'), '으로');
  assert.strictEqual(I.particle('Ember', '와'), '와', 'unknown sounds keep the written form');
  for (const name of Object.keys(LG.TOWERS).map(k => LG.TOWERS[k].name)) {
    const last = name.charCodeAt(name.length - 1), hasFinal = (last - 0xAC00) % 28 !== 0;
    assert.ok(I.t('game.needPiece', { a: name }).startsWith(name + (hasFinal ? '과 ' : '와 ')), name);
  }
  I.set('en');
  assert.strictEqual(I.t('game.needPiece', { a: 'Ember Sprout' }), 'Ember Sprout needs one more ingredient to pair with');
  I.set('ko');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
