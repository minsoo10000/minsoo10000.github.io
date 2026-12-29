/* 작은 게임 상자 — 게임 상자 수첩 (the stamp book). Hub only, no server.
 *
 * Each stamp is earned from what a game already saves in this browser: get(read) returns true once it is earned,
 * where read(key) gives the parsed JSON saved under that localStorage key (or null). The hub remembers the day each
 * stamp first showed up under "games-box:stamps", so a stamp, once earned, stays in the book even if a save is reset.
 * Add a stamp: one line below with a new id (never reuse or rename an id), ko + en names and a short hint each.
 * kinds pick the little picture: flag, star, crown, book, cal, fire, heart, box, leaf, gem.
 */
'use strict';
(function (root) {
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var size = function (o) { return o && typeof o === 'object' ? Object.keys(o).length : 0; };
  var obj = function (read, k) { var v = read(k); return v && typeof v === 'object' ? v : {}; };
  var LG = function (r) { return obj(r, 'lantern-garden:v1'); }, DD = function (r) { return obj(r, 'diceDungeon.v1'); };
  var IA = function (r) { return r('idle-adventure:v2') == null ? obj(r, 'idle-adventure:v1') : obj(r, 'idle-adventure:v2'); }, EK = function (r) { return obj(r, 'ember-keeper:v1'); };
  var BB = function (r) { return obj(r, 'bounce-brigade:v1'); }, BOX = function (r, k) { return obj(r, 'games-box:' + k); };
  var SK = function (r) { return obj(r, 'skiffstamp-flight-v1'); };
  var NS = function (r) { var k = ['nst.director.save', 'nst.management.save', 'nst.save'].filter(function (x) { return r(x) != null; })[0]; return k ? obj(r, k) : {}; };
  var NT = function (r) { var s = NS(r).stats; return s && typeof s === 'object' ? s : {}; };
  var GAME_KEYS = ['lantern-garden:v1', 'diceDungeon.v1', 'ember-keeper:v1', 'bounce-brigade:v1'];
  var played = function (r) { return GAME_KEYS.filter(function (k) { return r(k) != null; }).length + (r('idle-adventure:v2') != null || r('idle-adventure:v1') != null ? 1 : 0) + (num(SK(r).flights) > 0 ? 1 : 0) + (num(NT(r).nights) > 0 ? 1 : 0); };

  var S = function (id, game, kind, ko, en, hko, hen, get) { return { id: id, game: game, kind: kind, ko: ko, en: en, hko: hko, hen: hen, get: get }; };
  root.HUB_STAMPS = [
    // bestStage is the furthest stage cleared, counted from 0: 9 is stage 1-10, and clearing it reaches 2-1
    S('lg1', 'lantern', 'flag', '첫 등불', 'First light', '첫 단계를 지키기', 'Clear the first stage', function (r) { return num(LG(r).bestStage) >= 1 || size(LG(r).cleared) > 0; }),
    S('lg2', 'lantern', 'star', '1장 정원지기', 'Chapter 1 keeper', '2-1 단계에 닿기', 'Reach stage 2-1', function (r) { return num(LG(r).bestStage) >= 9; }),
    S('lg3', 'lantern', 'crown', '5장 정원사', 'Master gardener', '6-1 단계에 닿기', 'Reach stage 6-1', function (r) { return num(LG(r).bestStage) >= 49; }),
    S('lg4', 'lantern', 'book', '조합 책 절반', 'Half the recipes', '조합 4개 알아내기', 'Find 4 recipes', function (r) { return size(LG(r).recipes) + size(LG(r).uniq) >= 4; }),
    S('lg5', 'lantern', 'gem', '조합 책 완성', 'Recipe master', '조합과 특별한 등불 12개', 'Find 12 recipes and special lanterns', function (r) { return size(LG(r).recipes) + size(LG(r).uniq) >= 12; }),
    S('lg6', 'lantern', 'cal', '오늘의 지도 7일', 'Seven daily maps', '오늘의 지도 7번 하기', 'Play 7 daily maps', function (r) { return size(LG(r).daily) >= 7; }),

    S('dd1', 'dice', 'flag', '첫 승리', 'First victory', '모험 지도 첫 단계 깨기', 'Clear the first map stage', function (r) { return num(DD(r).chainBest) >= 1 || num(DD(r).wins) >= 1; }),
    S('dd2', 'dice', 'star', '모험 1장', 'Chapter 1 hero', '모험 지도 8단계 깨기', 'Clear 8 map stages', function (r) { return num(DD(r).chainBest) >= 8; }),
    S('dd3', 'dice', 'crown', '모험 완주', 'Map conqueror', '모험 지도 48단계 깨기', 'Clear all 48 map stages', function (r) { return num(DD(r).chainBest) >= 48 || num(DD(r).chainWins) >= 1; }),
    S('dd4', 'dice', 'fire', '끝없는 탑', 'Endless tower', '모험에서 60단계 넘기기', 'Pass stage 60 in one run', function (r) { return num(DD(r).chainBest) >= 60; }),
    S('dd5', 'dice', 'book', '족보 도감 7개', 'Combo collector', '족보 7가지 찾기', 'Find 7 combos', function (r) { return size(DD(r).codex) >= 7; }),
    S('dd6', 'dice', 'cal', '오늘의 판 7일', 'Seven daily runs', '오늘의 판 7번 하기', 'Play 7 daily runs', function (r) { return size(DD(r).daily) >= 7; }),

    S('ia1', 'company', 'flag', '첫 발걸음', 'First steps', '10단계에 닿기', 'Reach stage 10', function (r) { return num(IA(r).best) >= 10; }),
    S('ia2', 'company', 'star', '50단계 원정', 'Seasoned party', '50단계에 닿기', 'Reach stage 50', function (r) { return num(IA(r).best) >= 50; }),
    S('ia3', 'company', 'crown', '100단계 원정', 'Legendary party', '100단계에 닿기', 'Reach stage 100', function (r) { return num(IA(r).best) >= 100; }),
    S('ia4', 'company', 'leaf', '첫 귀환', 'Home again', '원정대를 한 번 귀환시키기', 'Send the party home once', function (r) { return num(IA(r).returns) >= 1; }),
    S('ia5', 'company', 'heart', '동료 5명', 'Five friends', '동료 5명 모으기', 'Gather 5 companions', function (r) { return size(IA(r).heroes) >= 5; }),
    S('ia6', 'company', 'cal', '오늘의 던전 7번', 'Seven daily dungeons', '오늘의 던전 7번 하기', 'Play 7 daily dungeons', function (r) { return num(IA(r).dailies) >= 7 || size(IA(r).daily) >= 7; }),

    S('ek1', 'ember', 'flag', '첫 밤', 'First night', '첫 단계 지키기', 'Hold out the first stage', function (r) { return num(EK(r).cleared) >= 1; }),
    S('ek2', 'ember', 'star', '1장 지킴이', 'Chapter 1 keeper', '8단계 지키기', 'Hold out 8 stages', function (r) { return num(EK(r).cleared) >= 8; }),
    S('ek3', 'ember', 'crown', '다섯 장의 밤', 'Keeper of five nights', '40단계 지키기', 'Hold out 40 stages', function (r) { return num(EK(r).cleared) >= 40; }),
    S('ek4', 'ember', 'fire', '긴 여정', 'Long journey', '한 번의 여정에서 20단계', 'Last 20 stages in one journey', function (r) { return num(EK(r).journeyBest) >= 20; }),
    S('ek5', 'ember', 'gem', '천 마리', 'A thousand foes', '적 1,000마리 물리치기', 'Defeat 1,000 foes', function (r) { return num(EK(r).kills) >= 1000; }),
    S('ek6', 'ember', 'cal', '오늘의 모닥불 7일', 'Seven daily fires', '오늘의 모닥불 7번 하기', 'Play 7 daily fires', function (r) { return size(EK(r).daily) >= 7; }),

    S('bb1', 'bounce', 'flag', '첫 튕김', 'First bounce', '첫 단계 깨기', 'Clear the first stage', function (r) { return num(BB(r).stageTop) >= 1; }),
    S('bb2', 'bounce', 'star', '10단계 원정', 'Ten stages', '10단계에 닿기', 'Reach stage 10', function (r) { return num(BB(r).stageTop) >= 10; }),
    S('bb3', 'bounce', 'crown', '50단계 원정', 'Fifty stages', '50단계에 닿기', 'Reach stage 50', function (r) { return num(BB(r).stageTop) >= 50; }),
    S('bb4', 'bounce', 'fire', '두목 10마리', 'Boss buster', '두목 10마리 물리치기', 'Beat 10 bosses', function (r) { return num(BB(r).bossTotal) >= 10; }),
    S('bb5', 'bounce', 'heart', '임무 10개', 'Helping hand', '임무 10개 끝내기', 'Finish 10 missions', function (r) { return num(BB(r).missionsDone) >= 10; }),
    S('bb6', 'bounce', 'cal', '오늘의 원정 7일', 'Seven daily trips', '오늘의 원정 7번 하기', 'Play 7 daily trips', function (r) { return size(BB(r).daily) >= 7; }),

    S('sk1', 'skiffstamp', 'flag', '첫 배달', 'First delivery', '편지 한 통 전하기', 'Deliver one letter', function (r) { return num(SK(r).letters) >= 1; }),
    S('sk2', 'skiffstamp', 'star', '구름 넘어', 'Over the clouds', '한 번에 3,000m 날기', 'Fly 3,000 m in one flight', function (r) { return num(SK(r).best) >= 3000; }),
    S('sk3', 'skiffstamp', 'crown', '단골 우체부', 'Trusted mail pilot', '편지 50통 전하기', 'Deliver 50 letters', function (r) { return num(SK(r).letters) >= 50; }),

    S('ns1', 'nightstall', 'flag', '첫 장사', 'First night open', '첫 밤 장사 마치기', 'Finish your first night', function (r) { return num(NT(r).nights) >= 1; }),
    S('ns2', 'nightstall', 'star', '골목 시장 졸업', 'Alley Market graduate', '9밤까지 가기', 'Reach night 9', function (r) { return num(NT(r).maxReached) >= 9; }),
    S('ns3', 'nightstall', 'crown', '야시장 한 바퀴', 'All the way round', '48밤을 모두 넘기기', 'Get past all 48 nights', function (r) { var st = NS(r).stars; return num(NT(r).maxReached) >= 49 || !!(st && num(st[47]) > 0); }),

    S('box1', 'box', 'box', '상자 열기', 'Box opener', '게임 3가지 해 보기', 'Try 3 different games', function (r) { return played(r) >= 3; }),
    S('box2', 'box', 'crown', '첫 일곱 게임', 'Original seven', '기존 게임 7가지 모두 해 보기', 'Try the original seven games', function (r) { return played(r) >= 7; }),
    S('box3', 'box', 'heart', '기록 지킴이', 'Safe keeper', '모든 게임 기록 백업하기', 'Make a backup of everything', function (r) { return num(r('games-box:backup')) > 0; }),
    S('box4', 'box', 'leaf', '사계절', 'Four seasons', '봄·여름·가을·겨울에 들르기', 'Visit in all four seasons', function (r) {
      var v = BOX(r, 'seasons'), seen = {}; for (var k in v) seen[String(k).split('-')[0]] = 1;
      return !!(seen.spring && seen.summer && seen.autumn && seen.winter);
    })
  ];
  // the hub's own storage keys (all go into the backup file too)
  root.HUB_KEYS = {
    recent: 'games-box:recent',     // ids of the last games opened
    stamps: 'games-box:stamps',     // { stampId: YYYYMMDD first seen }
    seasons: 'games-box:seasons',   // { 'winter-2026': YYYYMMDD first visit }
    backup: 'games-box:backup',     // time of the last backup file (ms)
    first: 'games-box:first',       // YYYYMMDD the hub first saw game progress
    later: 'games-box:later'        // YYYYMMDD until which the backup reminder stays quiet
  };
  // titles from the number of stamps collected
  root.HUB_TITLES = [
    [0, '새내기 모험가', 'Rookie'], [3, '떠돌이 여행자', 'Wanderer'], [8, '단골 손님', 'Regular'], [14, '수집가', 'Collector'],
    [20, '상자 지기', 'Box keeper'], [29, '전설의 수첩', 'Living legend'], [40, '게임 상자의 주인', 'Master of the box']
  ];
  root.hubStamps = {
    // ids earned now (safe: a broken save never throws)
    earned: function (read) {
      var out = [];
      for (var i = 0; i < root.HUB_STAMPS.length; i++) { var s = root.HUB_STAMPS[i]; try { if (s.get(read)) out.push(s.id); } catch (e) { /* skip */ } }
      return out;
    },
    title: function (n, lang) {
      var t = root.HUB_TITLES[0];
      for (var i = 0; i < root.HUB_TITLES.length; i++) if (n >= root.HUB_TITLES[i][0]) t = root.HUB_TITLES[i];
      return lang === 'en' ? t[2] : t[1];
    }
  };
  // the little picture inside a stamp, drawn on a 40 x 40 grid
  var G = {
    flag: '<path d="M14 9v24" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M15 10h13l-3 5 3 5H15z" fill="currentColor"/>',
    star: '<path d="M20 8l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L20 26.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z" fill="currentColor"/>',
    crown: '<path d="M9 28l-2-14 7 6 6-10 6 10 7-6-2 14z" fill="currentColor"/><rect x="9" y="29" width="22" height="3" rx="1.5" fill="currentColor"/>',
    book: '<path d="M8 11c4-2 8-2 12 1v18c-4-3-8-3-12-1zM32 11c-4-2-8-2-12 1v18c4-3 8-3 12-1z" fill="currentColor"/>',
    cal: '<rect x="9" y="11" width="22" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M9 17h22M15 8v6M25 8v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="24" r="3" fill="currentColor"/>',
    fire: '<path d="M20 7c5 6 9 10 9 15a9 9 0 0 1-18 0c0-4 2-6 4-9 1 3 2 4 3 4-1-4 0-7 2-10z" fill="currentColor"/>',
    heart: '<path d="M20 31S8 24 8 16a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 15-12 15z" fill="currentColor"/>',
    box: '<path d="M9 17h22v12a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" fill="currentColor"/><path d="M7 12l26-4 1 6-26 4z" fill="currentColor"/>',
    leaf: '<path d="M10 30C10 16 18 9 31 9c0 13-7 21-21 21z" fill="currentColor"/><path d="M10 30l12-12" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>',
    gem: '<path d="M13 10h14l6 7-13 15L7 17z" fill="currentColor"/><path d="M7 17h26M17 10l-2 7 5 15 5-15-2-7" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>'
  };
  root.hubStampArt = function (s, colour, on) {
    var c = on ? colour : '#c9b8a6';
    return '<svg class="stamp' + (on ? ' on' : '') + '" viewBox="0 0 40 40" aria-hidden="true" style="color:' + c + '">' +
      '<circle cx="20" cy="20" r="18" fill="' + (on ? '#fff' : 'none') + '" stroke="' + c + '" stroke-width="2.5"' + (on ? '' : ' stroke-dasharray="3 3"') + '/>' +
      '<circle cx="20" cy="20" r="14.5" fill="none" stroke="' + c + '" stroke-width="1" opacity=".6"/>' +
      '<g transform="translate(6 6) scale(.7)">' + (G[s.kind] || G.star) + '</g></svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
