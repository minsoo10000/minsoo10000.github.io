// The hub's backup keys, the stamp notebook and the shared season calendar (games/season.js).
// Run: node box.test.js   (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.window = global;
const GAMES_DIR = path.join(__dirname, '..');
require(path.join(GAMES_DIR, 'games.js'));
require(path.join(__dirname, 'i18n.js'));
require(path.join(__dirname, 'stamps.js'));
require(path.join(GAMES_DIR, 'season.js'));
const { GAMES, HUB_STAMPS, HUB_KEYS, HUB_TITLES, hubStamps, hubStampArt, GameSeason } = window;
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;
const gameKeys = [].concat(...GAMES.map(g => g.keys || []));

test('Night Stall saves go into the Hub backup, and a broken one is never restored', () => { assert.deepStrictEqual(GAMES.find(g => g.id === 'nightstall').keys, ['gamebox:gift:stall', 'nst.director.save', 'nst.management.save', 'nst.save']); const html=fs.readFileSync(path.join(GAMES_DIR, 'index.html'), 'utf8'); assert.ok(html.includes('api.restorePlan(originalNight, data)')); assert.ok(html.includes('api.sameRestoreSnapshot(originalNight, latest)')); assert.ok(!html.includes("!== 'localUnavailable') { try { localStorage.setItem('nst.director.save', stall)")); });

test('the NEW sticker is a dated window, never a forever flag', () => {
  for (const g of GAMES) if ('isNew' in g) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(g.isNew), g.id + ': isNew is the release day');
  const g = { isNew: '2026-12-20' };
  assert.strictEqual(window.isNewGame(g, new Date(2026, 11, 19)), false, 'not before the day');
  assert.strictEqual(window.isNewGame(g, new Date(2026, 11, 20, 9)), true);
  assert.strictEqual(window.isNewGame(g, new Date(2027, 0, 18)), true, 'still new four weeks on');
  assert.strictEqual(window.isNewGame(g, new Date(2027, 0, 20)), false, 'gone after thirty days');
  assert.strictEqual(window.isNewGame({ isNew: true }), false);
  assert.strictEqual(window.isNewGame({}), false);
});

// ---- backup keys
// Every place a game keeps progress in this browser. A new game or a new save key goes here AND in games.js,
// so the hub's backup file never leaves a record behind.
const KNOWN_SAVE_KEYS = [
  'gamebox:gift:lantern', 'gamebox:gift:dice', 'gamebox:gift:company', 'gamebox:gift:ember', 'gamebox:gift:bounce', 'gamebox:gift:skiff', 'gamebox:gift:stall',
  'lantern-garden:v1', 'lantern-garden:v1:run', 'lantern-garden:v1:run:adventure', 'lantern-garden:v1:run:daily', 'lantern-garden:v1:run:weekly',                 // 등불 정원: records, run in progress
  'diceDungeon.v1', 'diceDungeon.run', 'diceDungeon.map', 'diceDungeon.dailyRun', 'diceDungeon.weeklyRun', 'diceDungeon.challengeRun',       // 주사위 던전: records, dungeon run, adventure map run
  'idle-adventure:v2',
  'idle-adventure:v1',                                          // 모닥불 원정대
  'ember-keeper:v1',                                            // 내가 모닥불 (옛 이름 모닥불 지킴이)
  'skiffstamp-local-v1', 'skiffstamp-local-v2', 'skiffstamp-local-v2-voyage', 'skiffstamp-local-v2-daily', 'skiffstamp-flight-v1',
  'bounce-brigade:v1', 'bounce-brigade:v1:retired-free',                                          // 통통 원정대
  'nst.director.save', 'nst.management.save', 'nst.save',
  'walls-at-dawn.v2', 'walls-at-dawn.run.v2', 'walls-at-dawn.solo.v1'
];
test('Walls at Dawn backs up progress, the saved run and the first version\'s run', () => { assert.deepStrictEqual(GAMES.find(g=>g.id==='walldawn').keys,['walls-at-dawn.v2','walls-at-dawn.run.v2','walls-at-dawn.solo.v1']); });
test('every known save key is in games.js, so the backup file holds it', () => {
  const missing = KNOWN_SAVE_KEYS.filter(k => !gameKeys.includes(k));
  assert.deepStrictEqual(missing, [], 'add these to the game\'s keys in games.js');
});
test('Dice Dungeon backs up its adventure map run', () => {
  assert.ok(GAMES.find(g => g.id === 'dice').keys.includes('diceDungeon.map'));
});
test('separate challenge checkpoints are backed up alongside their legacy lanes', () => {
  const expected = {
    lantern: ['gamebox:gift:lantern', 'lantern-garden:v1', 'lantern-garden:v1:run', 'lantern-garden:v1:run:adventure', 'lantern-garden:v1:run:daily', 'lantern-garden:v1:run:weekly'],
    dice: ['gamebox:gift:dice', 'diceDungeon.v1', 'diceDungeon.run', 'diceDungeon.map', 'diceDungeon.dailyRun', 'diceDungeon.weeklyRun', 'diceDungeon.challengeRun']
  };
  for (const [id, keys] of Object.entries(expected)) {
    assert.deepStrictEqual(GAMES.find(g => g.id === id).keys, keys);
  }
});
test('games.js lists no save key that this test does not know about', () => {
  assert.deepStrictEqual(gameKeys.filter(k => !KNOWN_SAVE_KEYS.includes(k)), [], 'add new keys to KNOWN_SAVE_KEYS above');
});
test('every save key written by a game in this folder is listed in games.js', () => {
  const found = new Set();
  const walk = d => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) { if (!/^(node_modules|tests|ci|hub|icons|\..*)$/.test(f.name)) walk(p); }
      else if (/\.(js|html)$/.test(f.name) && !/\.test\.js$/.test(f.name)) {
        for (const m of fs.readFileSync(p, 'utf8').matchAll(/['"]([a-z][a-z-]*:v\d+(?::[a-z]+)?)['"]/g)) found.add(m[1]);
      }
    }
  };
  for (const d of fs.readdirSync(GAMES_DIR, { withFileTypes: true })) if (d.isDirectory() && !/^(hub|icons|ci|\..*)$/.test(d.name)) walk(path.join(GAMES_DIR, d.name));
  assert.ok(found.size >= 4, 'found only ' + [...found].join());
  assert.deepStrictEqual([...found].filter(k => !gameKeys.includes(k)), []);
});
test("the hub's own keys are all games-box: keys and none clash with a game's", () => {
  const own = Object.values(HUB_KEYS);
  assert.ok(own.length >= 5 && own.every(k => /^games-box:[a-z]+$/.test(k)), own.join());
  assert.ok(own.includes('games-box:recent') && own.includes('games-box:stamps') && own.includes('games-box:backup'));
  assert.deepStrictEqual(own.filter(k => gameKeys.includes(k)), []);
});
test('the hub page backs up its own keys, the language and every game key', () => {
  const html = fs.readFileSync(path.join(GAMES_DIR, 'index.html'), 'utf8');
  assert.ok(/const keys = \(\) => \[\.\.\.new Set\(\[RECENT_KEY, I\.KEY, 'gamebox:music'\]\.concat\(Object\.values\(HK\), \.\.\.games\.map\(g => g\.keys \|\| \[\]\)\)\)\]/.test(html), 'keys() changed: check this test');
  assert.ok(html.includes('src="hub/stamps.js"') && html.includes('src="season.js"'));
  const sw = fs.readFileSync(path.join(GAMES_DIR, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./hub/stamps.js'") && sw.includes("'./season.js'"), 'offline cache holds the new files');
});

test('offline shell includes current read-only status helpers and every precache asset exists', () => {
  const vm = require('vm');
  const source = fs.readFileSync(path.join(GAMES_DIR, 'sw.js'), 'utf8');
  const scope = { URL, self: { location: 'https://example.test/games/sw.js', addEventListener() {} } };
  vm.createContext(scope);
  const core = vm.runInContext(source + '\nCORE', scope);
  assert.ok(core.includes('./hub/night-status.js'), 'Night status helper is available on a fresh offline visit');
  assert.ok(core.includes('./skiffstamp/sky-engine.js'), 'The flight rules are available on a fresh offline visit');
  for (const asset of core) {
    const relative = asset.endsWith('/') ? asset + 'index.html' : asset;
    const file = path.resolve(GAMES_DIR, relative);
    assert.ok(file.startsWith(GAMES_DIR + path.sep) && fs.statSync(file).isFile(), asset + ' is a shipped file');
  }
});

// ---- stamps
const store = o => k => (k in o ? o[k] : null);
const BOOK_GAMES = ['lantern', 'dice', 'company', 'ember', 'bounce'];
test('stamps: unique ids, a known game, Korean and English names and hints', () => {
  const ids = HUB_STAMPS.map(s => s.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'duplicate id');
  for (const s of HUB_STAMPS) {
    assert.ok(s.game === 'box' || GAMES.some(g => g.id === s.game), s.id + ': unknown game ' + s.game);
    assert.ok(s.ko && s.hko && HANGUL.test(s.ko), s.id + ' Korean');
    assert.ok(s.en && s.hen && !HANGUL.test(s.en + s.hen) && s.en.length <= 24 && s.hen.length <= 40, s.id + ' English');
    assert.strictEqual(typeof s.get, 'function');
  }
  for (const g of BOOK_GAMES) assert.ok(HUB_STAMPS.filter(s => s.game === g).length >= 5, g + ' has few stamps');
});
test('stamps: nothing saved earns nothing, and broken saves never throw', () => {
  assert.deepStrictEqual(hubStamps.earned(store({})), []);
  const junk = [1, 'x', [], { bestStage: 'lots', daily: 5 }, { recipes: null, codex: 'a' }];
  for (const j of junk) {
    const r = k => j;
    assert.ok(Array.isArray(hubStamps.earned(r)));
  }
  assert.deepStrictEqual(hubStamps.earned(() => { throw new Error('boom'); }), []);
});
test('stamps: milestones from each game come out as expected', () => {
  const days = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026' + String(1001 + i), 1]));
  const r = store({
    'lantern-garden:v1': { bestStage: 12, recipes: { a: 1, b: 1, c: 1, d: 1 }, daily: days(7) },
    'diceDungeon.v1': { wins: 1, chainBest: 9, codex: { a: 1 } },
    'idle-adventure:v1': { best: 55, returns: 0, heroes: { a: 1, b: 1 } },
    'ember-keeper:v1': { cleared: 8, kills: 999 },
    'bounce-brigade:v1': { stageTop: 1 },
    'skiffstamp-flight-v1': { version: 4, flights: 3, letters: 2, best: 900 },
    'nst.director.save': { stats: { nights: 9, best: 5, maxReached: 9 } }
  });
  const got = hubStamps.earned(r).sort();
  assert.deepStrictEqual(got, ['bb1', 'box1', 'box2', 'dd1', 'dd2', 'ek1', 'ek2', 'ia1', 'ia2', 'lg1', 'lg2', 'lg4', 'lg6', 'sk1', 'ns1', 'ns2'].sort());
  const market = s => hubStamps.earned(store({ 'nst.director.save': { stats: { nights: 60, best: 5, maxReached: 48 }, stars: Array.from({ length: 48 }, (_, i) => i === 47 ? s : 1) } }));
  assert.deepStrictEqual([market(0).includes('ns3'), market(1).includes('ns3')], [false, true], 'getting past night 48 is enough');
  const garden = n => hubStamps.earned(store({ 'lantern-garden:v1': { bestStage: n, cleared: { 's1-1': true } } }));
  assert.deepStrictEqual([8, 9, 48, 49].map(garden), [['lg1'], ['lg1', 'lg2'], ['lg1', 'lg2'], ['lg1', 'lg2', 'lg3']], 'clearing 1-10 reaches 2-1');
});
test('Campfire uses the canonical save for records and stamps, without counting two games', () => {
  const current = 'idle-adventure:v2', legacy = 'idle-adventure:v1';
  const registration = GAMES.find(g => g.id === 'company');
  const saves = require('../idle-adventure/src/save.js');
  assert.deepStrictEqual(registration.restoreSave, { key:saves.KEY, legacy:saves.LEGACY_KEY, lock:saves.LOCK });
  const r = store({ [legacy]: { best: 115, returns: 1 }, [current]: { best: 40, returns: 0 } });
  assert.strictEqual(registration.bestEn(r), 'Best: stage 40');
  assert.deepStrictEqual(hubStamps.earned(r), ['ia1']);
  assert.strictEqual(registration.bestEn(store({ [legacy]: { best: 115 } })), 'Best: stage 115');
  const two = store({ [current]: { best: 40 }, [legacy]: { best: 115 }, 'diceDungeon.v1': { wins: 1 } });
  assert(!hubStamps.earned(two).includes('box1'), 'old and new Campfire keys count as one game');
});
test('stamps: backup and four seasons stamps', () => {
  assert.deepStrictEqual(hubStamps.earned(store({ 'games-box:backup': Date.now() })), ['box3']);
  const four = { 'winter-2026': 1, 'spring-2027': 1, 'summer-2027': 1, 'autumn-2027': 1 };
  assert.deepStrictEqual(hubStamps.earned(store({ 'games-box:seasons': four })), ['box4']);
  assert.deepStrictEqual(hubStamps.earned(store({ 'games-box:seasons': { 'winter-2026': 1, 'winter-2027': 1 } })), []);
});
test('stamp titles go up with the count, in both languages', () => {
  assert.ok(HUB_TITLES.every((t, i) => !i || t[0] > HUB_TITLES[i - 1][0]) && HUB_TITLES[0][0] === 0);
  assert.ok(HUB_TITLES[HUB_TITLES.length - 1][0] <= HUB_STAMPS.length, 'top title must be reachable');
  assert.strictEqual(hubStamps.title(0, 'ko'), HUB_TITLES[0][1]);
  assert.strictEqual(hubStamps.title(999, 'en'), HUB_TITLES[HUB_TITLES.length - 1][2]);
  assert.ok(HUB_TITLES.every(t => HANGUL.test(t[1]) && !HANGUL.test(t[2])));
});
test('stamp pictures are plain svg', () => {
  for (const s of HUB_STAMPS) for (const on of [true, false]) {
    const svg = hubStampArt(s, '#ff9a52', on);
    assert.ok(/^<svg class="stamp( on)?" viewBox="0 0 40 40"/.test(svg) && svg.endsWith('</svg>') && !/<script|on\w+=|href/i.test(svg), s.id);
  }
});

// ---- seasons
const D = (y, m, d) => new Date(y, m - 1, d, 12);
const HEX = /^#[0-9a-f]{6}$/i;
test('season: every day from 2026 to 2045 has a season with names, colours and a modifier', () => {
  for (let t = D(2026, 1, 1).getTime(); t <= D(2045, 12, 31).getTime(); t += 864e5) {
    const c = GameSeason.current(new Date(t));
    assert.ok(c && c.id && c.key && c.nameKo && c.nameEn && !HANGUL.test(c.nameEn), 'no season on ' + new Date(t));
    assert.ok(['spring', 'summer', 'autumn', 'winter'].includes(c.season) && /^(spring|summer|autumn|winter)-\d{4}$/.test(c.seasonKey));
    for (const k of ['bg', 'soft', 'accent', 'ink']) assert.ok(HEX.test(c.palette[k]), c.id + ' palette ' + k);
    assert.ok(c.modifier && c.modifier.id && c.modifier.mult >= 1 && c.modifier.ko && c.modifier.en);
    assert.ok(c.daysLeft >= 0 && c.start <= c.end, c.id + ' ' + c.start + '..' + c.end);
  }
});
test('season: the four seasons fall on the right months, and repeat every year', () => {
  const at = (y, m, d) => GameSeason.current(D(y, m, d));
  assert.strictEqual(at(2027, 3, 1).season, 'spring');
  assert.strictEqual(at(2027, 5, 31).season, 'spring');
  assert.strictEqual(at(2027, 6, 1).id, 'summer');
  assert.strictEqual(at(2027, 11, 30).id, 'autumn');
  assert.strictEqual(at(2027, 12, 1).id, 'winter');
  assert.strictEqual(at(2028, 2, 29).seasonKey, 'winter-2027');
  assert.strictEqual(at(2027, 1, 20).seasonKey, 'winter-2026');
  assert.strictEqual(at(2044, 7, 10).id, 'summer');
});
test('season: festival weeks win over the season, at the same dates each year', () => {
  for (const y of [2026, 2031, 2040]) {
    assert.strictEqual(GameSeason.current(D(y, 12, 18)).id, 'lights');
    assert.strictEqual(GameSeason.current(D(y, 12, 25)).daysLeft, 0);
    assert.strictEqual(GameSeason.current(D(y, 12, 26)).id, 'winter');
    assert.strictEqual(GameSeason.current(D(y, 12, 31)).key, 'newyear-' + y);
    assert.strictEqual(GameSeason.current(D(y + 1, 1, 6)).key, 'newyear-' + y);
    assert.strictEqual(GameSeason.current(D(y + 1, 1, 7)).id, 'winter');
    assert.strictEqual(GameSeason.current(D(y, 4, 1)).id, 'blossom');
    assert.strictEqual(GameSeason.current(D(y, 10, 31)).id, 'spooky');
    assert.strictEqual(GameSeason.current(D(y, 4, 1)).season, 'spring');
  }
});
test('season: list(year) covers the whole year in order, festivals inside their seasons', () => {
  const l = GameSeason.list(2030), seasons = l.filter(p => p.kind === 'season');
  assert.deepStrictEqual(seasons.map(p => p.key), ['winter-2029', 'spring-2030', 'summer-2030', 'autumn-2030', 'winter-2030']);
  for (let i = 1; i < seasons.length; i++) {
    const gap = (new Date(seasons[i].start) - new Date(seasons[i - 1].end)) / 864e5;
    assert.strictEqual(gap, 1, 'gap between ' + seasons[i - 1].key + ' and ' + seasons[i].key);
  }
  assert.ok(l.filter(p => p.kind === 'festival').length >= 5);
  assert.ok(l.every((p, i) => !i || l[i - 1].start <= p.start));
});
test('season: works with no date, a bad date and a timestamp', () => {
  assert.ok(GameSeason.current().id && GameSeason.current('nonsense').id && GameSeason.current(D(2026, 8, 1).getTime()).id === 'splash');
});


test('Skiff distance-flight checkpoints are backed up and distance is not mixed with old chart points', () => { const g=GAMES.find(g=>g.id==='skiffstamp');assert.ok(g.keys.includes('skiffstamp-flight-v1'));assert.match(g.tagEn,/rings/);const v={'skiffstamp-flight-v1':{version:1,best:716},'skiffstamp-local-v2':{best:9000}};assert.equal(g.bestEn(k=>v[k]),'Flight best: 716m');assert.match(g.best(k=>v[k]),/716m/);v['skiffstamp-flight-v1'].version=2;assert.equal(g.bestEn(k=>v[k]),'Flight best: 716m');v['skiffstamp-flight-v1'].version=3;assert.equal(g.bestEn(k=>v[k]),'Flight best: 716m');assert.match(g.best(k=>v[k]),/716m/);v['skiffstamp-flight-v1'].version=4;assert.equal(g.bestEn(k=>v[k]),'Flight best: 716m');v['skiffstamp-flight-v1'].version=5;assert.equal(g.bestEn(k=>v[k]),'');delete v['skiffstamp-flight-v1'];assert.equal(g.bestEn(k=>v[k]),'');});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
