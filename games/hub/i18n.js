/* 작은 게임 상자 / Little Game Box — hub words in Korean and English.
 *
 * Language: the choice saved under localStorage "gamebox:lang" ("ko" or "en"), shared by the hub,
 * every game and the root site. With nothing saved, the browser's languages decide: Korean → ko, else en.
 * Add a word: put the same key in BOTH ko and en (hub/i18n.test.js fails on a missing or empty key).
 * Game names and lines come from games.js (name/en, tag/tagEn). A game's best() text is Korean;
 * RECORDS below turns the known shapes into English (a game may also give bestEn(read) itself).
 */
'use strict';
(function (root) {
  var KEY = 'gamebox:lang', LANGS = ['ko', 'en'];
  var STR = {
    ko: {
      title: '작은 게임 상자',
      hello: ['오늘은 뭐 하고 놀까?', '딱 한 판만 할까?', '오늘 기록 깨러 가 볼까?', '어서 와, 기다렸어!'],
      lang: '언어',
      continueHead: '이어서 하기',
      continueBtn: '계속하기',
      play: '플레이',
      today: '오늘의 도전',
      todayDate: '{m}월 {d}일',
      todayGo: '도전!',
      recentMore: '최근에 한 게임',
      all: '모든 게임',
      count: '{n}개',
      countOf: '{n}개 중 {k}개',
      allChip: '전체',
      search: '게임 이름으로 찾기',
      searchLabel: '게임 찾기',
      cats: '분류',
      none: '찾는 게임이 없어요.',
      soon: '곧 나와요',
      soonName: '다음 게임',
      soonTag: '새 게임을 만들고 있어요',
      keepHead: '내 기록 지키기',
      keepNote: '기록은 이 기기에만 저장돼요. 가끔 백업해 두세요.',
      backup: '백업 파일 받기',
      restore: '백업에서 되살리기',
      msgNone: '아직 저장된 기록이 없어요.',
      msgSaved: '백업 파일을 저장했어요. 다른 기기에서 "백업에서 되살리기"로 불러오세요.',
      msgBad: '백업 파일을 읽을 수 없어요.',
      msgRestored: '기록을 되살렸어요.',
      msgEmpty: '이 파일에는 게임 기록이 없어요.',
      footer: '폰에서도 컴퓨터에서도 돼요. 한 번 열면 인터넷 없이도 할 수 있어요.'
    },
    en: {
      title: 'Little Game Box',
      hello: ['What shall we play today?', 'Just one quick round?', 'Ready to beat your best?', 'Welcome back, I missed you!'],
      lang: 'Language',
      continueHead: 'Pick up where you left off',
      continueBtn: 'Continue',
      play: 'Play',
      today: "Today's challenge",
      todayDate: '{mon} {d}',
      todayGo: "Let's go!",
      recentMore: 'Played lately',
      all: 'All games',
      count: '{n}',
      countOf: '{k} of {n}',
      allChip: 'All',
      search: 'Find a game',
      searchLabel: 'Find a game',
      cats: 'Categories',
      none: 'No game by that name yet.',
      soon: 'Coming soon',
      soonName: 'Next game',
      soonTag: 'A new game is on the way',
      keepHead: 'Keep your progress safe',
      keepNote: 'Progress is saved on this device only. Make a backup now and then.',
      backup: 'Download a backup',
      restore: 'Restore from backup',
      msgNone: 'Nothing saved yet. Go play something first!',
      msgSaved: 'Backup saved. On another device, use "Restore from backup".',
      msgBad: "That backup file can't be read.",
      msgRestored: 'Your progress is back!',
      msgEmpty: 'No game progress in this file.',
      footer: 'Works on phones and computers. Open it once and it plays offline too.'
    }
  };
  // categories used in games.js → English chip label
  var CATS = { '전략': 'Strategy', '로그라이크': 'Roguelike', '방치형': 'Idle', '액션': 'Action', '캐주얼': 'Casual', '퍼즐': 'Puzzle', '아케이드': 'Arcade', '휴식': 'Chill' };
  // Korean record lines from games.js best()/today() → English
  var RECORDS = [
    [/^별 (\d+)개$/, '$1 stars'],
    [/^최고 (\d+)층$/, 'Best: floor $1'],
    [/^최고 (\d+)단계$/, 'Best: stage $1'],
    [/^최고 (\d+)웨이브$/, 'Best: wave $1'],
    [/^오늘 최고 웨이브 (\d+)$/, "Today's best: wave $1"],
    [/^오늘의 새 지도가 기다려요$/, "A fresh map is waiting for you"],
    [/^첫 지도를 지키면 열려요$/, 'Opens once you save the first map']
  ];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;

  function detect(list) {
    list = list || [];
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i] || '').toLowerCase();
      if (l.indexOf('ko') === 0) return 'ko';
      if (l.indexOf('en') === 0) return 'en';
    }
    return 'en';
  }
  function saved() { try { var v = root.localStorage && root.localStorage.getItem(KEY); return LANGS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  function get() {
    var s = saved(); if (s) return s;
    var n = root.navigator || {};
    return detect(n.languages && n.languages.length ? n.languages : [n.language]);
  }
  function set(l) { if (LANGS.indexOf(l) < 0) return; try { root.localStorage.setItem(KEY, l); } catch (e) {} }
  function t(lang, key, vars) {
    var s = (STR[lang] && STR[lang][key] != null) ? STR[lang][key] : STR.ko[key];
    if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function cat(lang, c) { return lang === 'en' ? (CATS[c] || c) : c; }
  // one record line, e.g. "등불 정원 · 오늘 최고 웨이브 3" → "Lantern Garden · Today's best: wave 3"
  function record(lang, text, games) {
    if (lang !== 'en' || !text) return text || '';
    return String(text).split(' · ').map(function (part) {
      var p = part.trim();
      for (var i = 0; i < (games || []).length; i++) if (games[i] && games[i].name === p && games[i].en) return games[i].en;
      for (var j = 0; j < RECORDS.length; j++) if (RECORDS[j][0].test(p)) return p.replace(RECORDS[j][0], RECORDS[j][1]);
      return p;
    }).join(' · ');
  }
  function name(lang, g) { return lang === 'en' ? (g.en || g.name) : g.name; }
  function tag(lang, g) { return lang === 'en' ? (g.tagEn || g.tag) : g.tag; }
  function date(lang, d) { return t(lang, 'todayDate', { m: d.getMonth() + 1, d: d.getDate(), mon: MONTHS[d.getMonth()] }); }

  root.HubI18n = { KEY: KEY, LANGS: LANGS, STR: STR, CATS: CATS, RECORDS: RECORDS, HANGUL: HANGUL,
    detect: detect, get: get, set: set, saved: saved, t: t, cat: cat, record: record, name: name, tag: tag, date: date };
})(typeof window !== 'undefined' ? window : globalThis);
