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
      continueHead: '최근에 연 게임',
      continueBtn: '게임 열기',
      play: '플레이',
      today: '오늘의 도전',
      todayDate: '{m}월 {d}일',
      todayGo: '도전!',
      todayLocked: '첫 지도로',
      recentMore: '최근에 한 게임',
      localFound: '하던 기록이 있어요',
      localNone: '아직 기록이 없어요',
      localUnavailable: '기록은 게임을 열어 확인해 주세요',
      localElsewhere: '다른 사이트 저장은 확인할 수 없어요',
      localNote: '열면 하던 곳에서 이어서 할 수 있어요.',
      skipGames: '게임 목록으로 건너뛰기',
      updateReady: '새 파일을 받았어요. 게임 상자를 다시 열면 적용돼요.',
      updateReload: '게임 상자 새로 열기',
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
      msgRetiredBusy: '이전 자유 원정 원본을 보호했어요. 통통 원정대에서 백업하고 최신 원정을 시작한 뒤 다시 불러와 주세요.',
      msgCampBusy: '모닥불 원정대가 열려 있거나 기록이 바뀌었어요. 원정대 탭을 닫고 다시 복원해 주세요.',
      msgCampWrite: '모닥불 원정대 기록을 저장할 수 없어서 복원하지 않았어요. 저장 공간을 확인해 주세요.',
      msgUnsafe: '저장 형식이나 값을 확인할 수 없어 복원하지 않았어요. 기존 기록은 그대로예요.',
      msgChanged: '백업을 읽는 동안 기록이 바뀌었어요. 바꾸지 않았으니 다시 시도해 주세요.',
      msgBad: '백업 파일을 읽을 수 없어요.',
      msgNightProtected: '야시장은 기존 진행 또는 복구 데이터를 보호하려고 건너뛰었어요. 다른 항목 {n}개를 복원했어요.',
      msgNightUninterpretable: '야시장은 이 버전에서 현재 저장을 안전하게 해석할 수 없어 건너뛰었어요. 다른 항목 {n}개를 복원했어요. 기존 저장은 그대로 두었어요.',
      msgNightFuture: '야시장은 더 새 버전의 저장 데이터가 있어 건너뛰었어요. 다른 항목 {n}개를 복원했어요.',
      msgNightBad: '야시장 백업이 유효하지 않아 건너뛰었어요. 다른 항목 {n}개를 복원했어요.',
      msgNightBusy: '복원을 준비하는 동안 야시장 저장이 바뀌어 건너뛰었어요. 다른 항목 {n}개를 복원했어요.',
      msgNightUnavailable: '야시장 저장을 안전하게 확인할 수 없어 건너뛰었어요. 다른 항목 {n}개를 복원했어요. 게임 상자를 다시 열어 주세요.',
      msgNightWrite: '야시장은 복원 결과를 확인할 수 없어요. 다른 항목 {n}개를 복원했어요. 야시장을 열어 저장을 확인해 주세요.',
      msgRestored: '기록을 되살렸어요.',
      msgEmpty: '이 파일에는 게임 기록이 없어요.',
      seasonDays: '{n}일 남음',
      seasonLast: '오늘이 마지막 날',
      nudge: '마지막 백업이 {n}일 전이에요. 기록을 파일로 지켜 둘까요?',
      nudgeNever: '아직 백업한 적이 없어요. 기록을 파일로 지켜 둘까요?',
      nudgeGo: '지금 백업',
      nudgeLater: '나중에',
      bookHead: '게임 상자 수첩',
      bookCount: '도장 {n} / {k}',
      bookTitle: '칭호: {t}',
      bookOpen: '수첩 열기',
      bookEmpty: '게임을 하면 도장이 하나씩 찍혀요.',
      bookNote: '도장은 게임 기록을 보고 저절로 찍혀요. 한 번 찍힌 도장은 그대로 남아요.',
      bookBox: '게임 상자',
      bookGot: '{d} 받음',
      close: '닫기',
      newHead: '새 도장을 받았어요!',
      newHeadMany: '새 도장 {n}개를 받았어요!',
      newMore: '+{n}개 더',
      newOk: '좋아요',
      diceOffline: '오프라인 이용 전 주사위 던전을 온라인에서 따로 열어 주세요.',
      footer: '폰과 컴퓨터에서 즐겨요. 오프라인 이용 전 각 게임을 온라인에서 열고 저장이 끝날 때까지 기다려 주세요. 주사위 던전도 따로 열어야 해요. 브라우저가 저장한 파일을 지우면 다시 연결해야 해요.'
    },
    en: {
      title: 'Little Game Box',
      hello: ['What shall we play today?', 'Just one quick round?', 'Ready to beat your best?', 'Welcome back, I missed you!'],
      lang: 'Language',
      continueHead: 'Recently opened',
      continueBtn: 'Open game',
      play: 'Play',
      today: "Today's challenge",
      todayDate: '{mon} {d}',
      todayGo: "Let's go!",
      todayLocked: 'First map',
      recentMore: 'Played lately',
      localFound: 'You have a save here',
      localNone: 'Nothing saved yet',
      localUnavailable: 'Open the game to check your save',
      localElsewhere: 'Saves on another site cannot be checked',
      localNote: 'Open it to pick up where you left off.',
      skipGames: 'Skip to game list',
      updateReady: 'New files are ready. Reopen Game Box when you are ready.',
      updateReload: 'Reopen Game Box',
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
      msgRetiredBusy: 'The retired free run was kept. Export it and start the current expedition in Bounce Brigade before importing this backup.',
      msgCampBusy: "Campfire Company is open or its save changed. Close the game tab and retry the restore.",
      msgCampWrite: "Campfire Company could not save, so nothing was restored. Check available storage.",
      msgUnsafe: 'The save format or values could not be verified. Nothing was restored; your existing records are unchanged.',
      msgChanged: 'Your save changed while the backup was being read. Nothing was replaced. Try again.',
      msgBad: "That backup file can't be read.",
      msgNightProtected: 'Skipped Night Stall to protect existing progress or recovery data. Restored {n} other items.',
      msgNightUninterpretable: 'Skipped Night Stall because this version cannot safely interpret the existing save. Restored {n} other items. Its original data was left unchanged.',
      msgNightFuture: 'Skipped Night Stall because newer-version save data is already present. Restored {n} other items.',
      msgNightBad: 'Skipped Night Stall because its backup is invalid. Restored {n} other items.',
      msgNightBusy: 'Skipped Night Stall because its save changed before the restore could be committed. Restored {n} other items.',
      msgNightUnavailable: 'Skipped Night Stall because its saves could not be checked safely. Restored {n} other items. Reopen Game Box.',
      msgNightWrite: 'Could not confirm the Night Stall restore. Restored {n} other items. Open Night Stall to check its save.',
      msgRestored: 'Your progress is back!',
      msgEmpty: 'No game progress in this file.',
      seasonDays: 'Days left: {n}',
      seasonLast: 'Last day today',
      nudge: 'Your last backup was {n} days ago. Save a copy of your progress?',
      nudgeNever: "You haven't made a backup yet. Save a copy of your progress?",
      nudgeGo: 'Back up now',
      nudgeLater: 'Later',
      bookHead: 'Game Box Notebook',
      bookCount: '{n} of {k} stamps',
      bookTitle: 'Title: {t}',
      bookOpen: 'Open notebook',
      bookEmpty: 'Play a game and stamps start to appear.',
      bookNote: 'Stamps appear on their own from your game progress, and once stamped they stay.',
      bookBox: 'Game Box',
      bookGot: 'Got {d}',
      close: 'Close',
      newHead: 'You got a new stamp!',
      newHeadMany: 'You got {n} new stamps!',
      newMore: '+{n} more',
      newOk: 'Nice!',
      diceOffline: 'For offline play, first open Dice Dungeon itself while online.',
      footer: 'Play on phones and computers. Before going offline, open each game online and let its files finish saving. Open Dice Dungeon separately too. Reconnect if your browser removes the saved files.'
    }
  };
  // categories used in games.js → English chip label
  var CATS = { '전략': 'Strategy', '로그라이크': 'Roguelike', '방치형': 'Idle', '액션': 'Action', '캐주얼': 'Casual', '퍼즐': 'Puzzle', '아케이드': 'Arcade', '휴식': 'Chill' };
  // Korean record lines from games.js best()/today() → English
  var RECORDS = [
    [/^별 1개$/, '1 star'],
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
