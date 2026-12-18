// Checks the calculator site's languages (everything outside games/).
// Fails when a page is missing a language version, a translation drifted
// (different inputs or different numbers in the calculation code), or the
// language picker / remembered-choice script is missing.
// Usage: node .github/scripts/check-site-i18n.mjs   (no packages needed)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url).pathname;
const ORIGIN = 'https://minsoo10000.github.io';
const LANGS = ['ko', 'en', 'ja', 'es', 'pt-BR'];
const SKIP = new Set(['.git', '.github', 'games', 'node_modules']);
const errors = [];
const fail = (f, msg) => errors.push(`${f}: ${msg}`);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === 'index.html') out.push(p);
  }
  return out;
}

const urlOf = (file) => {
  const rel = relative(ROOT, file).split(sep).join('/').replace(/index\.html$/, '');
  return `${ORIGIN}/${rel}`;
};
const fileOf = (url) => {
  if (!url.startsWith(ORIGIN + '/')) return null;
  const rel = url.slice(ORIGIN.length + 1);
  return join(ROOT, rel, 'index.html');
};
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];

function parse(file) {
  const s = readFileSync(file, 'utf8');
  const alternates = {};
  for (const tag of s.match(/<link rel="alternate"[^>]*>/g) || []) alternates[attr(tag, 'hreflang')] = attr(tag, 'href');
  const canonical = attr((s.match(/<link rel="canonical"[^>]*>/) || [''])[0], 'href');
  const lang = (s.match(/<html lang="([^"]+)"/) || [])[1];
  const title = ((s.match(/<title>([^<]*)<\/title>/) || [])[1] || '').trim();
  const description = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const pickerLinks = (s.match(/<a [^>]*hreflang="[^"]+"[^>]*>/g) || []).map((t) => ({ lang: attr(t, 'hreflang'), href: attr(t, 'href') }));
  const ids = new Set([...s.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const code = (s.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';
  const stripped = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, 'S');
  const numbers = stripped.match(/\b\d+(?:\.\d+)?\b/g) || [];
  const visibleText = s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<a [^>]*hreflang="ko"[^>]*>[^<]*<\/a>/g, ' ')   // the "한국어" picker link
    .replace(/aria-label="[^"]*"/g, ' ');                       // "Language / 언어"
  // Strings in the calculator code (results, help text) belong to the page language too.
  const codeStrings = (code.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g) || []).join(' ');
  return { s, alternates, canonical, lang, title, description, pickerLinks, ids, numbers, visibleText, codeStrings };
}

const files = walk(ROOT);
const pages = new Map(files.map((f) => [f, parse(f)]));
const hangul = /[\uac00-\ud7a3]/;
const kana = /[\u3040-\u30ff]/;

for (const [file, p] of pages) {
  const f = relative(ROOT, file);
  if (!LANGS.includes(p.lang)) fail(f, `html lang "${p.lang}" is not one of ${LANGS.join(', ')}`);
  if (!p.title) fail(f, 'missing <title>');
  if (!p.description) fail(f, 'missing meta description');
  if (!p.s.includes('<script src="/site-lang.js"></script>')) fail(f, 'missing the language script /site-lang.js');
  if (!p.s.includes('ca-pub-5953007973491159') && /^(index\.html)$/.test(f)) fail(f, 'AdSense ownership meta tag is gone');
  for (const l of [...LANGS, 'x-default']) if (!p.alternates[l]) fail(f, `missing hreflang="${l}" alternate`);
  for (const [l, href] of Object.entries(p.alternates)) {
    const target = fileOf(href);
    if (!target || !existsSync(target)) { fail(f, `hreflang ${l} points to a page that does not exist: ${href}`); continue; }
    if (l === 'x-default') continue;
    const tp = pages.get(target);
    if (tp.lang !== l) fail(f, `hreflang ${l} points to a page whose html lang is "${tp.lang}"`);
    for (const k of LANGS) if (tp.alternates[k] !== p.alternates[k]) fail(f, `alternates disagree with ${relative(ROOT, target)} for ${k}`);
    // Same calculator in every language: same inputs and the same numbers in the code.
    if ([...p.ids].sort().join() !== [...tp.ids].sort().join()) fail(f, `element ids differ from the ${l} version (a translated field is missing)`);
    if (p.numbers.join() !== tp.numbers.join()) fail(f, `calculation code numbers differ from the ${l} version`);
  }
  if (p.alternates[p.lang] && p.canonical && p.canonical !== p.alternates[p.lang] && p.canonical !== p.alternates['x-default'])
    fail(f, `canonical ${p.canonical} is not its own ${p.lang} alternate`);
  // Language picker: one link per language, pointing at the same pages as the alternates.
  const picked = Object.fromEntries(p.pickerLinks.map((a) => [a.lang, new URL(a.href, urlOf(file)).href]));
  for (const l of LANGS) {
    if (!picked[l]) { fail(f, `language picker has no ${l} link`); continue; }
    const want = p.alternates[l];
    const same = picked[l] === want || fileOf(picked[l]) === fileOf(want) || (pages.get(fileOf(picked[l]))?.lang === l && pages.get(fileOf(picked[l]))?.canonical === pages.get(fileOf(want))?.canonical);
    if (!same) fail(f, `language picker ${l} link goes to ${picked[l]}, expected ${want}`);
  }
  // No text left in the wrong language.
  if (p.lang !== 'ko' && (hangul.test(p.visibleText) || hangul.test(p.codeStrings))) {
    const m = (p.visibleText + ' ' + p.codeStrings).match(/.{0,30}[\uac00-\ud7a3]+.{0,30}/);
    fail(f, `Korean text left on a ${p.lang} page: "${m && m[0]}"`);
  }
  if (p.lang !== 'ja' && (kana.test(p.visibleText.replace(/<a [^>]*hreflang="ja"[^>]*>[^<]*<\/a>/g, '')) || kana.test(p.codeStrings)))
    fail(f, `Japanese text left on a ${p.lang} page`);
  if (/^(?:(?:en|ko|ja|es|pt-br)\/)?index\.html$/.test(f.split(sep).join('/')) && (p.s.match(/href="\/games\/"/g) || []).length < 3) fail(f, 'home page must link to the games hub /games/ (banner, header and footer)');
  if (/민수|minsu|ミンス/i.test(p.s)) fail(f, 'personal name (민수 / Minsu) is on the page');
  if (p.lang === 'ko' && !hangul.test(p.title + p.description)) fail(f, 'Korean page has no Korean title or description');
}

// The remembered-choice logic itself.
{
  const ctx = { globalThis: {} };
  vm.runInNewContext(readFileSync(join(ROOT, 'site-lang.js'), 'utf8'), ctx);
  const L = ctx.globalThis.SiteLang;
  const alts = { ko: '/ko/', en: '/', ja: '/ja/', es: '/es/', 'pt-BR': '/pt-br/' };
  const cases = [
    // [what, input, expected]
    ['Korean browser on the default page opens Korean', { pageLang: 'en', isDefaultPage: true, languages: ['ko-KR', 'en'] }, '/ko/'],
    ['French browser stays in English', { pageLang: 'en', isDefaultPage: true, languages: ['fr-FR'] }, null],
    ['Japanese browser opens Japanese', { pageLang: 'en', isDefaultPage: true, languages: ['ja'] }, '/ja/'],
    ['Brazilian browser opens pt-BR', { pageLang: 'en', isDefaultPage: true, languages: ['pt-BR'] }, '/pt-br/'],
    ['A language page is never redirected by browser language alone', { pageLang: 'ko', isDefaultPage: false, languages: ['en-US'] }, null],
    ['Saved English wins over a Korean browser', { pageLang: 'ko', isDefaultPage: false, languages: ['ko'], savedExact: 'en', savedShared: 'en' }, '/'],
    ['Saved choice from the games hub carries over', { pageLang: 'en', isDefaultPage: false, languages: ['en'], savedShared: 'ko' }, '/ko/'],
    ['Games hub switched to Korean after a Spanish pick', { pageLang: 'es', isDefaultPage: false, languages: ['es'], savedExact: 'es', savedShared: 'ko' }, '/ko/'],
    ['Saved Spanish stays Spanish while the hub says English', { pageLang: 'es', isDefaultPage: false, languages: ['ko'], savedExact: 'es', savedShared: 'en' }, null],
    ['Crawlers are never redirected', { pageLang: 'en', isDefaultPage: true, languages: ['ko'], userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, null],
    ['AdSense crawler is never redirected', { pageLang: 'ko', isDefaultPage: false, savedExact: 'en', userAgent: 'Mediapartners-Google' }, null],
    ['Already on the wanted language', { pageLang: 'ko', isDefaultPage: true, languages: ['ko'] }, null],
  ];
  for (const [what, o, want] of cases) {
    const got = L.decide({ alternates: alts, userAgent: 'Mozilla/5.0', ...o });
    if (got !== want) errors.push(`site-lang.js: ${what}: expected ${want}, got ${got}`);
  }
  if (L.sharedValue('ja') !== 'en' || L.sharedValue('ko') !== 'ko') errors.push('site-lang.js: games hub value must be "ko" or "en"');
}

if (errors.length) {
  console.error(`Language check failed (${errors.length}):\n- ` + errors.join('\n- '));
  process.exit(1);
}
console.log(`Language check passed: ${pages.size} pages, ${LANGS.length} languages each.`);
