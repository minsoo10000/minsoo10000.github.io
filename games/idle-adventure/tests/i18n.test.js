// Korean and English: both tables have the same keys, every key the game uses exists, every piece of data has its English twin,
// language comes from the saved choice or the browser, and big numbers stay short. node tests/i18n.test.js
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../src/i18n.js'), D = require('../src/data.js'), IA = require('../src/engine.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

test('Korean and English have exactly the same keys, none empty', () => {
  const k = Object.keys(L.STR.ko).sort(), e = Object.keys(L.STR.en).sort();
  eq(k.filter(x => !e.includes(x)), [], 'missing in English'); eq(e.filter(x => !k.includes(x)), [], 'missing in Korean');
  k.forEach(x => { ok(L.STR.ko[x].length && L.STR.en[x].length, 'empty ' + x); });
  k.forEach(x => { const pk = (L.STR.ko[x].match(/\{\w+\}/g) || []).sort().join(), pe = (L.STR.en[x].match(/\{\w+\}/g) || []).sort().join(); eq(pe, pk, 'placeholders of ' + x); });
});
test('every key the screens use exists', () => {
  const ui = src('ui.js') + src('render.js') + src('index.template.html');
  const used = new Set();
  for (const m of ui.matchAll(/\bt\('([a-zA-Z0-9]+\.[a-zA-Z0-9]+)'/g)) used.add(m[1]);
  for (const m of ui.matchAll(/'([a-z]+\.[a-zA-Z0-9]+)'\s*:\s*'[a-z]+\.[a-zA-Z0-9]+'/g)) used.add(m[1]);
  for (const m of ui.matchAll(/\? '([a-z]+\.[a-zA-Z0-9]+)' : '([a-z]+\.[a-zA-Z0-9]+)'/g)) { used.add(m[1]); used.add(m[2]); }
  for (const m of ui.matchAll(/data-ta?="([a-z]+\.[a-zA-Z0-9]+)"/g)) used.add(m[1]);
  ['party', 'bag', 'map', 'camp', 'home', 'codex'].forEach(s => used.add('menu.' + s));
  ['unreadable', 'shape', 'missing', 'saved', 'cannot', 'loaded'].forEach(s => used.add('io.' + s));
  ok(used.size > 150, 'found ' + used.size + ' keys');
  const missing = [...used].filter(k => !(k in L.STR.ko)); eq(missing, []);
});
test('every name and description in the game data has an English twin', () => {
  const need = (o, f, where) => ok(typeof o[f] === 'string' && o[f].length || Array.isArray(o[f]), where + ' needs ' + f);
  Object.entries(D.ROLES).forEach(([id, r]) => { need(r, 'en', id); need(r.skill, 'en', id); need(r.skill, 'descEn', id); });
  Object.entries(D.ORIGINS).forEach(([id, o]) => need(o, 'en', id));
  D.HEROES.forEach(h => { need(h, 'en', h.id); need(h, 'pdEn', h.id); });
  Object.entries(D.MOBS).forEach(([id, m]) => need(m, 'en', id));
  D.REGIONS.forEach(r => need(r, 'en', r.id));
  D.SYN.forEach(s => { need(s, 'en', s.id); eq(s.descEn.length, s.desc.length, s.id); });
  D.CAMP.forEach(c => need(c, 'en', c.id));
  D.DAILY_RULES.forEach(r => { need(r, 'en', r.id); need(r, 'descEn', r.id); });
  D.RARITY.forEach((r, i) => need(r, 'en', 'rarity ' + i));
  Object.values(D.SLOTS).forEach(s => need(s, 'en', 'slot'));
  D.MATERIALS.forEach(m => need(m, 'en', 'material'));
  Object.entries(D.CHARMS).forEach(([id, c]) => { need(c, 'en', id); need(c, 'descEn', id); });
  D.ACH.forEach(a => { need(a, 'en', a.id); need(a, 'descEn', a.id); });
});
test('English text has no Korean left in it', () => {
  L.setLang('en');
  const hangul = /[\uac00-\ud7a3]/;
  Object.entries(L.STR.en).forEach(([k, v]) => ok(!hangul.test(v), k));
  const samples = [L.floorName(37), L.floorName(150), L.itemName({ s: 'c', r: 2, l: 40, k: 'heal' }), L.itemLine({ s: 'a', r: 2, l: 40, v: 100, v2: 5 }),
    ...D.HEROES.map(L.meetText), ...D.CAMP.map(c => L.campDesc(c.id, 7)), ...D.SYN.map(L.synCond), L.milestoneText(IA.milestone(50)), L.dur(100000)];
  samples.forEach(s => ok(!hangul.test(s), s));
  L.setLang('ko');
});
test('language: saved choice first, else the browser (Korean only when it asks for Korean)', () => {
  eq(L.detect({ languages: ['ko-KR', 'en'] }), 'ko'); eq(L.detect({ languages: ['en-US', 'ko'] }), 'en'); eq(L.detect({ language: 'ko' }), 'ko');
  eq(L.detect({ languages: ['ja'] }), 'en'); eq(L.detect(undefined), 'en'); eq(L.KEY, 'gamebox:lang');
  eq(L.setLang('xx'), L.lang(), 'unknown codes are ignored');
  eq(L.setLang('en'), 'en'); eq(L.t('app.title'), 'Campfire Company'); eq(L.setLang('ko'), 'ko'); eq(L.t('app.title'), '모닥불 원정대');
});
test('big numbers: 만/억/조 in Korean, K/M/B in English, e-notation past that, never NaN', () => {
  L.setLang('ko');
  eq([0, 999, 9999, 12345, 1e8, 3.4e12, 5e16, 1e48].map(v => L.fmt(v)), ['0', '999', '9,999', '1.23만', '1억', '3.4조', '5경', '1극']);
  ok(/e\d+$/.test(L.fmt(1e60))); eq(L.fmt(NaN), '0'); eq(L.fmt(-12345), '-1.23만');
  L.setLang('en');
  eq([0, 999, 1500, 2.5e6, 7e9, 1e12, 1e33].map(v => L.fmt(v)), ['0', '999', '1.5K', '2.5M', '7B', '1T', '1Dc']);
  ok(/e\d+$/.test(L.fmt(1e300))); eq(L.fmt(999999), '1M');
  for (let e = 0; e < 300; e += 7) ok(L.fmt(Math.pow(10, e) * 1.234).length <= 8, 'short at 1e' + e);
  L.setLang('ko');
});

test('every signature skill and personality line has an English twin with the same numbers', () => {
  const ph = x => (x.match(/\{[a-z]\}/g) || []).sort().join('');
  D.HEROES.forEach(h => {
    const s = h.sig;
    if (!s.name || !s.en || !s.desc || !s.descEn) throw new Error('missing text for ' + h.id);
    if (ph(s.desc) !== ph(s.descEn)) throw new Error('numbers differ in ' + h.id + ': ' + ph(s.desc) + ' / ' + ph(s.descEn));
    if (!h.quirk || !h.quirkEn || /[가-힣]/.test(h.quirkEn + s.en + s.descEn)) throw new Error('quirk/English for ' + h.id);
    [1, 4, 30].forEach(r => { L.setLang('en'); const a = L.sigDesc(h, IA.sigInfo(s.k, r)); L.setLang('ko'); const b = L.sigDesc(h, IA.sigInfo(s.k, r));
      if (/\{|NaN|undefined/.test(a + b)) throw new Error('unfilled ' + h.id + ' r' + r + ': ' + a); });
  });
  L.setLang('ko');
});

test('combat numbers are compact, in the units of the language, and never round a unit up', () => {
  const samples = { en: [[12,'12'],[1234,'1.23K'],[3400000,'3.4M'],[5600000000,'5.6B'],[900000000000,'900B'],
    [999999999999,'999B'],[1000000000000,'1T'],[1150000000000,'1.15T'],[1e15,'1Qa'],[1e18,'1Qi'],[1e300,'1e300'],[Infinity,'0']],
  ko: [[12,'12'],[9963,'9,963'],[12345,'1.23만'],[3400000,'340만'],[99999999,'9,999만'],[89870000000,'898억'],[1150000000000,'1.15조'],[1e16,'1경'],[1e300,'1e300'],[Infinity,'0']] };
  for (const lang of ['ko','en']) {
    L.setLang(lang);
    samples[lang].forEach(([n,want])=>{if(L.combatFmt(n)!==want)throw Error(n + ' = ' + L.combatFmt(n) + ', expected ' + want);});
  }
  L.setLang('ko');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
