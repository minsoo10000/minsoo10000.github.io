/* 작은 게임 상자 — the shared season calendar. Pure date math: no server, no storage, repeats every year forever.
 *
 *   GameSeason.current(date?)  -> what is on now (a festival week if one is running, otherwise the season):
 *     { id, key, kind: 'season'|'festival', season, seasonKey, nameKo, nameEn, palette:{bg,soft,accent,ink},
 *       modifier:{id, stat, mult, ko, en}, start:'YYYY-MM-DD', end:'YYYY-MM-DD' (last day, inclusive), daysLeft }
 *   GameSeason.list(year)      -> every season and festival week that touches that year, in date order.
 *   GameSeason.SEASONS / GameSeason.FESTIVALS -> the definitions below.
 *
 * Dates are read in the player's own time zone (local year, month, day). key is the id plus the year the period
 * started in, so 'winter-2026' runs from 1 Dec 2026 to the end of Feb 2027: a game can keep a season's progress by key.
 * modifier is only a suggestion: a game may apply it, show it, or ignore it. Games must keep working without this file:
 *   var s = window.GameSeason && GameSeason.current();  if (s) { ... }
 * Festival weeks use fixed dates only (no lunar calendar), so they land on the same days every year.
 */
'use strict';
(function (root) {
  var SEASONS = [
    { id: 'spring', from: [3, 1], to: [5, 31], nameKo: '봄', nameEn: 'Spring',
      palette: { bg: '#fff3f6', soft: '#ffd9e4', accent: '#e8668f', ink: '#6b2a3f' },
      modifier: { id: 'bloom', stat: 'gold', mult: 1.1, ko: '꽃바람: 금화 +10%', en: 'Blossom breeze: +10% gold' } },
    { id: 'summer', from: [6, 1], to: [8, 31], nameKo: '여름', nameEn: 'Summer',
      palette: { bg: '#eefaff', soft: '#c7ecfb', accent: '#1f9bd1', ink: '#0f4a63' },
      modifier: { id: 'sunny', stat: 'speed', mult: 1.1, ko: '한여름 햇살: 속도 +10%', en: 'Midsummer sun: +10% speed' } },
    { id: 'autumn', from: [9, 1], to: [11, 30], nameKo: '가을', nameEn: 'Autumn',
      palette: { bg: '#fff6ea', soft: '#ffdcb0', accent: '#d9772b', ink: '#6a3610' },
      modifier: { id: 'harvest', stat: 'xp', mult: 1.1, ko: '풍성한 가을: 경험치 +10%', en: 'Rich harvest: +10% experience' } },
    { id: 'winter', from: [12, 1], to: [2, 29], nameKo: '겨울', nameEn: 'Winter',
      palette: { bg: '#f1f5ff', soft: '#d6e2ff', accent: '#4a6fd8', ink: '#1d2f66' },
      modifier: { id: 'cozy', stat: 'hp', mult: 1.1, ko: '따뜻한 겨울: 체력 +10%', en: 'Cozy winter: +10% health' } }
  ];
  var FESTIVALS = [
    { id: 'newyear', from: [12, 31], to: [1, 6], nameKo: '새해 축제', nameEn: 'New Year Festival',
      palette: { bg: '#fffbea', soft: '#ffecaa', accent: '#d6a01c', ink: '#5c4300' },
      modifier: { id: 'lucky', stat: 'luck', mult: 1.2, ko: '새해 복: 행운 +20%', en: 'New year blessing: +20% luck' } },
    { id: 'blossom', from: [4, 1], to: [4, 14], nameKo: '벚꽃 주간', nameEn: 'Cherry Blossom Weeks',
      palette: { bg: '#fff2f7', soft: '#ffd1e3', accent: '#ef5d97', ink: '#6e1f3f' },
      modifier: { id: 'petals', stat: 'gold', mult: 1.2, ko: '꽃잎 비: 금화 +20%', en: 'Petal rain: +20% gold' } },
    { id: 'splash', from: [7, 25], to: [8, 7], nameKo: '물놀이 주간', nameEn: 'Splash Weeks',
      palette: { bg: '#ecfcff', soft: '#bdf1fb', accent: '#14a8c4', ink: '#0b4954' },
      modifier: { id: 'splash', stat: 'speed', mult: 1.2, ko: '시원한 물보라: 속도 +20%', en: 'Cool splash: +20% speed' } },
    { id: 'moon', from: [9, 20], to: [9, 30], nameKo: '보름달 축제', nameEn: 'Harvest Moon Festival',
      palette: { bg: '#fff8e6', soft: '#ffe3a3', accent: '#c98a12', ink: '#553a00' },
      modifier: { id: 'moon', stat: 'xp', mult: 1.2, ko: '보름달: 경험치 +20%', en: 'Full moon: +20% experience' } },
    { id: 'spooky', from: [10, 25], to: [10, 31], nameKo: '으스스 주간', nameEn: 'Spooky Week',
      palette: { bg: '#f6f0ff', soft: '#e0d0ff', accent: '#8a52d6', ink: '#3b1c66' },
      modifier: { id: 'spooky', stat: 'drops', mult: 1.2, ko: '호박 사탕: 보상 +20%', en: 'Pumpkin treats: +20% rewards' } },
    { id: 'lights', from: [12, 18], to: [12, 25], nameKo: '겨울 불빛 축제', nameEn: 'Winter Lights',
      palette: { bg: '#f2f7ff', soft: '#d3e4ff', accent: '#e0483e', ink: '#1d3263' },
      modifier: { id: 'lights', stat: 'gold', mult: 1.2, ko: '반짝이는 선물: 금화 +20%', en: 'Twinkling gifts: +20% gold' } }
  ];
  var DAY = 864e5;
  function utc(y, m, d) { return Date.UTC(y, m - 1, d); }
  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  // the period of def that starts in year y: [startUtc, endUtc] (end inclusive); wraps into y + 1 when to < from
  function span(def, y) {
    var y2 = (def.to[0] < def.from[0] || (def.to[0] === def.from[0] && def.to[1] < def.from[1])) ? y + 1 : y;
    return [utc(y, def.from[0], def.from[1]), utc(y2, def.to[0], Math.min(def.to[1], lastDay(y2, def.to[0])))];
  }
  function today(date) {
    var d = date instanceof Date ? date : (date == null ? new Date() : new Date(date));
    if (isNaN(d.getTime())) d = new Date();
    return utc(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function make(def, kind, y, sp, now, base) {
    return {
      id: def.id, key: def.id + '-' + y, kind: kind, season: base ? base.id : def.id, seasonKey: base ? base.key : def.id + '-' + y,
      nameKo: def.nameKo, nameEn: def.nameEn, palette: def.palette, modifier: def.modifier,
      start: iso(sp[0]), end: iso(sp[1]), daysLeft: now == null ? null : Math.round((sp[1] - now) / DAY)
    };
  }
  function find(defs, now, kind, base) {
    var y = new Date(now).getUTCFullYear();
    for (var i = 0; i < defs.length; i++) for (var dy = -1; dy <= 0; dy++) {
      var sp = span(defs[i], y + dy);
      if (now >= sp[0] && now <= sp[1]) return make(defs[i], kind, y + dy, sp, now, base);
    }
    return null;
  }
  function current(date) {
    var now = today(date), base = find(SEASONS, now, 'season');
    return find(FESTIVALS, now, 'festival', base) || base;
  }
  function list(year) {
    var out = [];
    [[SEASONS, 'season'], [FESTIVALS, 'festival']].forEach(function (p) {
      p[0].forEach(function (def) {
        for (var y = year - 1; y <= year; y++) {
          var sp = span(def, y);
          if (sp[1] >= utc(year, 1, 1) && sp[0] <= utc(year, 12, 31)) out.push(make(def, p[1], y, sp, null));
        }
      });
    });
    return out.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
  }
  root.GameSeason = { version: 1, SEASONS: SEASONS, FESTIVALS: FESTIVALS, current: current, list: list };
})(typeof window !== 'undefined' ? window : globalThis);
