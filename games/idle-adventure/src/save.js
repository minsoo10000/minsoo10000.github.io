/* 모닥불 원정대 — save data: schema version, migration, backup. Pure logic, no DOM.
 * Same long-life rules as the rest of 작은 게임 상자:
 *  - The storage key never changes ('idle-adventure:v1'); the schema number lives inside the data.
 *  - Every schema change adds one step to MIGRATIONS. Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept, so a save written by a newer version survives an older one.
 */
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.IAD;
  var KEY = 'idle-adventure:v1';
  var SCHEMA = 2;
  var APP = 'idle-adventure';
  var BACKUP_FORMAT = 1;

  function hero() { return { lv: 1, g: { w: null, a: null, c: null } }; }
  function defaults() {
    return {
      schema: SCHEMA, created: 0, lastSeen: 0,
      gold: 0, embers: 0, heroes: { bori: hero(), doto: hero() }, order: ['bori', 'doto'], party: ['bori', 'doto'],
      inv: [], itemN: 0, rare: -1, found: 0,
      best: 0, runBest: 0, star: 0, topStar: 0, returns: 0, started: false, cur: 1, auto: true, att: 0, clears: 0, wipes: 0, bosses: 0, kills: 0, maxLv: 1, away: 0,
      rk: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mobs: {}, camp: {}, ach: {}, daily: {}, dailies: 0,
      tutor: false, tutorOn: true, autoSell: true, sound: true, speed: 1, reduce: false, tut: false, seen: {}
    };
  }
  var MIGRATIONS = {     // MIGRATIONS[n] turns a schema-n object into schema n+1
    // 1 -> 2: going home (runBest, starlight), more regions, no upgrade caps. Everyone already playing keeps their run.
    1: function (d) {
      d.runBest = typeof d.best === 'number' ? d.best : 0;
      d.star = 0; d.returns = 0; d.started = true;
      d.schema = 2; return d;
    }
  };
  var NUMS = ['created', 'lastSeen', 'gold', 'embers', 'itemN', 'found', 'best', 'runBest', 'star', 'returns', 'topStar', 'cur', 'att', 'clears', 'wipes', 'bosses', 'kills', 'maxLv', 'away', 'dailies'];
  // a number that is not a finite number becomes the default; huge values stop at 1e300
  function num(v, def) { v = +v; return v === v && Math.abs(v) !== Infinity ? Math.max(-1e300, Math.min(1e300, v)) : def; }

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function validItem(it) {
    return isObj(it) && typeof it.id === 'number' && /^[wac]$/.test(it.s) && it.r >= 0 && it.r <= 4 && it.l >= 1 && isFinite(it.v) && (it.v2 == null || isFinite(it.v2)) &&
      (it.s !== 'c' || !!D.CHARMS[it.k]);
  }
  function migrate(raw) {
    var d = raw;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!isObj(d)) d = defaults();
    d = JSON.parse(JSON.stringify(d));
    var v = typeof d.schema === 'number' && d.schema >= 1 ? Math.floor(d.schema) : 1;
    while (v < SCHEMA) { d = MIGRATIONS[v](d); v++; }
    var def = defaults();
    for (var k in def) {
      if (d[k] == null || typeof d[k] !== typeof def[k] || Array.isArray(def[k]) !== Array.isArray(d[k])) d[k] = def[k];
    }
    d.schema = Math.max(v, SCHEMA);
    NUMS.forEach(function (k) { d[k] = num(d[k], def[k]); });
    Object.keys(d.camp).forEach(function (k) { d.camp[k] = Math.max(0, Math.min(1e6, Math.floor(num(d.camp[k], 0)))); });
    // companions: only known ids, sane levels, valid gear
    var known = {}, tierOf = {}; D.HEROES.forEach(function (h) { known[h.id] = 1; tierOf[h.id] = h.tier; });
    Object.keys(d.heroes).forEach(function (id) {
      var h = d.heroes[id];
      if (!known[id] || !isObj(h)) { if (!known[id]) return; d.heroes[id] = hero(); return; }
      h.lv = Math.max(1, Math.min(1e9, Math.floor(num(h.lv, 1))));
      var stv = Math.floor(num(h.st, 0));
      // older saves had no stars: start each companion at its own stars or two under the ceiling for how far it got (engine starCap)
      h.st = stv >= 1 ? Math.min(1e9, stv) : Math.max(tierOf[id], 3 + Math.floor(Math.min(1e9, num(d.best, 0)) / 20) - 2);
      if (!isObj(h.g)) h.g = { w: null, a: null, c: null };
      ['w', 'a', 'c'].forEach(function (s) { if (h.g[s] != null && !(validItem(h.g[s]) && h.g[s].s === s)) h.g[s] = null; if (h.g[s] === undefined) h.g[s] = null; });
    });
    if (!d.heroes.bori) d.heroes.bori = hero();
    if (!d.heroes.doto) d.heroes.doto = hero();
    var topS = 1; Object.keys(d.heroes).forEach(function (id) { var v = +d.heroes[id].st || tierOf[id] || 1; if (v > topS) topS = v; });
    d.topStar = Math.max(topS, Math.min(1e9, Math.floor(d.topStar) || 0));
    d.order = d.order.filter(function (id, i, a) { return d.heroes[id] && a.indexOf(id) === i; });
    Object.keys(d.heroes).forEach(function (id) { if (known[id] && d.order.indexOf(id) < 0) d.order.push(id); });
    d.party = d.party.filter(function (id, i, a) { return known[id] && d.heroes[id] && a.indexOf(id) === i; }).slice(0, 4 + ((d.camp.seat | 0) ? 1 : 0));
    if (!d.party.length) d.party = ['bori', 'doto'];
    d.inv = d.inv.filter(validItem);
    d.rk = d.rk.map(function (x) { return Math.max(0, num(x, 0)); });
    while (d.rk.length < D.REGIONS.length) d.rk.push(0);
    d.best = Math.max(0, Math.floor(d.best)); d.runBest = Math.max(0, Math.min(d.best, Math.floor(d.runBest)));
    d.star = Math.max(0, d.star); d.returns = Math.max(0, Math.floor(d.returns));
    d.cur = Math.max(1, Math.min(d.runBest + 1, Math.floor(d.cur) || 1));
    d.gold = Math.max(0, d.gold); d.embers = Math.max(0, d.embers);
    d.speed = d.speed === 2 ? 2 : 1;
    return d;
  }

  // e.code says which problem it is, so the page can say it in the player's language
  function err(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function makeBackup(get, now) {
    var data = {}, v = get(KEY); if (v != null) data[KEY] = String(v);
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }
  // returns the save string to store, or throws with a reason a person can read
  function readBackup(text) {
    var o; try { o = JSON.parse(text); } catch (e) { throw err('unreadable', '백업 파일을 읽을 수 없어요.'); }
    if (!isObj(o) || !isObj(o.data)) throw err('shape', '백업 파일 모양이 달라요.');
    var raw = o.data[KEY]; if (raw == null) throw err('missing', '이 백업에는 모닥불 원정대 기록이 없어요.');
    var d = migrate(raw);
    return JSON.stringify(d);
  }

  var api = { KEY: KEY, SCHEMA: SCHEMA, APP: APP, defaults: defaults, migrate: migrate, MIGRATIONS: MIGRATIONS, makeBackup: makeBackup, readBackup: readBackup, validItem: validItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAS = api;
})(this);
