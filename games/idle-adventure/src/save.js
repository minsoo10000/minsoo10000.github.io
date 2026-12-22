/* 모닥불 원정대 — save data: schema version, migration, backup. Pure logic, no DOM.
 * Same long-life rules as the rest of 작은 게임 상자:
 *  - Schema versions live in the data. The v2 storage namespace fences out still-open v1 documents.
 *  - Every schema change adds one step to MIGRATIONS. Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept, so a save written by a newer version survives an older one.
 */
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.IAD;
  var AM = (typeof module !== 'undefined' && module.exports) ? require('./auto-merge.js') : root.IAAutoMerge;
  var KEY = 'idle-adventure:v2', LEGACY_KEY = 'idle-adventure:v1', LOCK = 'idle-adventure:save-v2';
  var SCHEMA = 4;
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
      tutor: false, tutorOn: true, autoSell: true, cheers: true, care: {}, recRun: 0, sound: true, speed: 1, reduce: false, tut: false, seen: {},
      badges: {}, fit: {}, bond: {}, bondSeen: {}, topLog: [], nightOn: true, persist: false, weekSeen: 0,
      copies: {}, awake: {}, gift: {}, giftWait: null, synthN: 0, bestGift: -1, copyN: 0,
      autoMerge: AM.fresh(),
      skill: {}, skillWait: null, skillSynthN: 0, skillRevision: 0,
      shiny: {}, days: 0, lastDay: 0, dbl: 0
    };
  }
  var MIGRATIONS = {     // MIGRATIONS[n] turns a schema-n object into schema n+1
    // 1 -> 2: going home (runBest, starlight), more regions, no upgrade caps. Everyone already playing keeps their run.
    1: function (d) {
      d.runBest = typeof d.best === 'number' ? d.best : 0;
      d.star = 0; d.returns = 0; d.started = true;
      d.schema = 2; return d;
    },
    // 2 -> 3: region bosses became walls and starlight became much stronger. A player already deep in the map gets
    // enough starlight that the place they stand stays as hard as it was (a little easier, in fact).
    2: function (d) {
      var best = Math.max(0, Math.min(1e5, Math.floor(+d.best || 0))), old = 1 + 0.04 * Math.max(0, +d.star || 0);
      var ratio = best > 0 ? (92 / 294) * Math.pow(1.1334 / 1.112, best - 1) * Math.pow(5.5, Math.floor(best / 10)) : 1;
      var want = old * Math.max(1, ratio);
      var ns = Math.max(+d.star || 0, (want - 1) / 0.25); d.star = isFinite(ns) ? Math.min(1e300, ns) : 1e300;
      d.schema = 3; return d;
    },
    // 3 -> 4: synthesis (memory copies, awakening, talents). New fields only, filled in below.
    3: function (d) { d.schema = 4; return d; }
  };
  var NUMS = ['created', 'lastSeen', 'gold', 'embers', 'itemN', 'found', 'best', 'runBest', 'star', 'returns', 'topStar', 'cur', 'att', 'clears', 'wipes', 'bosses', 'kills', 'maxLv', 'away', 'dailies', 'weekSeen', 'synthN', 'bestGift', 'copyN', 'recRun', 'days', 'lastDay', 'dbl'];
  // a number that is not a finite number becomes the default; huge values stop at 1e300
  function num(v, def) { v = +v; return v === v && Math.abs(v) !== Infinity ? Math.max(-1e300, Math.min(1e300, v)) : def; }

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function validItem(it) {
    return isObj(it) && typeof it.id === 'number' && /^[wac]$/.test(it.s) && it.r >= 0 && Number.isInteger(it.r) && it.r < D.RARITY.length && it.l >= 1 && isFinite(it.v) && (it.v2 == null || isFinite(it.v2)) &&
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
    for (var k of Object.keys(def)) {
      if(k==='autoMerge')continue; // strict feature decoder preserves malformed opt-in inactive
      if (d[k] == null || typeof d[k] !== typeof def[k] || Array.isArray(def[k]) !== Array.isArray(d[k])) d[k] = def[k];
    }
    d.schema = Math.max(v, SCHEMA);
    NUMS.forEach(function (k) { d[k] = num(d[k], def[k]); });
    Object.keys(d.camp).forEach(function (k) { d.camp[k] = Math.max(0, Math.min(1e6, Math.floor(num(d.camp[k], 0)))); });
    // companions: only known ids, sane levels, valid gear
    var known = Object.create(null), tierOf = Object.create(null); D.HEROES.concat(D.MIXES).forEach(function (h) { known[h.id] = 1; tierOf[h.id] = h.tier; });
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
    // 2.2: outfits only for known companions and outfits, bonds as plain counts, badges and the top-star log kept small
    Object.keys(d.fit).forEach(function (id) { if (!known[id] || !D.OUTFITS.some(function (o) { return o.id === d.fit[id]; })) delete d.fit[id]; });
    Object.keys(d.bond).forEach(function (id) { if (!known[id]) delete d.bond[id]; else d.bond[id] = Math.max(0, num(d.bond[id], 0)); });
    Object.keys(d.bondSeen).forEach(function (id) { if (!known[id]) delete d.bondSeen[id]; else d.bondSeen[id] = Math.max(0, Math.min(1e6, Math.floor(num(d.bondSeen[id], 0)))); });
    Object.keys(d.badges).forEach(function (k) { if (!/^\d{4}-(spring|summer|autumn|winter)$/.test(k) || !isObj(d.badges[k])) delete d.badges[k]; });
    d.topLog = d.topLog.filter(function (x) { return isObj(x) && isFinite(x.st) && isFinite(x.day); }).slice(-200);
    d.nightOn = d.nightOn !== false; d.persist = !!d.persist;
    // 2.3: copies and awakening as whole counts for known companions, talents only of known kinds
    ['copies', 'awake'].forEach(function (f) { Object.keys(d[f]).forEach(function (id) { if (!known[id]) delete d[f][id]; else d[f][id] = Math.max(0, Math.min(1e300, Math.floor(num(d[f][id], 0)))); }); });
    Object.keys(d.gift).forEach(function (id) { var g = d.gift[id]; if (!known[id] || !isObj(g) || !D.TALENT[g.k]) delete d.gift[id]; else d.gift[id] = { k: g.k, t: Math.max(0, Math.min(1e6, Math.floor(num(g.t, 0)))) }; });
    var gw = d.giftWait; d.giftWait = isObj(gw) && known[gw.id] && D.TALENT[gw.k] ? { id: gw.id, k: gw.k, t: Math.max(0, Math.min(1e6, Math.floor(num(gw.t, 0)))) } : null;
    // Optional active-skill forge fields: no old earned talent or companion is replaced.
    var roleOf = Object.create(null); D.HEROES.forEach(function (h) { roleOf[h.id] = h.role; });
    d.skillSynthN = Math.max(0, Math.min(1e9, Math.floor(num(d.skillSynthN, 0))));
    d.skillRevision = Math.max(0, Math.min(1e12, Math.floor(num(d.skillRevision, 0))));
    Object.keys(d.skill).forEach(function (id) {
      var s = d.skill[id];
      if (!known[id] || !d.heroes[id] || !isObj(s) || !known[s.source] || roleOf[id] !== roleOf[s.source] || !Number.isInteger(s.rank) || s.rank < 1 || s.rank > 1e9) delete d.skill[id];
      else d.skill[id] = { source: s.source, rank: s.rank };
    });
    var sw = d.skillWait;
    var validWait = isObj(sw) && known[sw.target] && d.heroes[sw.target] && sw.serial === d.skillSynthN && sw.role === roleOf[sw.target] && Number.isInteger(sw.stars) && sw.stars >= 1 && sw.stars <= 1e9 && typeof sw.recipe === 'string' && sw.recipe.length <= 2000 && Array.isArray(sw.mats) && sw.mats.length === 2 && sw.mats.every(function (id, i, a) { return id !== sw.target && known[id] && d.heroes[id] && roleOf[id] === sw.role && a.indexOf(id) === i; }) && Array.isArray(sw.choices) && sw.choices.length === 4 && sw.choices.every(function (c, i) { return isObj(c) && known[c.source] && roleOf[c.source] === sw.role && Number.isInteger(c.rank) && c.rank >= 1 && c.rank <= 1e9 && c.bonus === (i === 3) && (i === 3 ? c.from === null : c.from === (i === 0 ? sw.target : sw.mats[i - 1])); });
    d.autoMerge = AM.clean(d.autoMerge);
    d.skillWait = validWait ? { target: sw.target, mats: sw.mats.slice(), role: sw.role, stars: sw.stars, recipe: sw.recipe, serial: sw.serial, choices: sw.choices.map(function (c) { return { source: c.source, rank: c.rank, from: c.from, bonus: c.bonus }; }) } : null;
    // 2.5: sparkle companions (1 new, 2 told) for known companions only; days with the company
    Object.keys(d.shiny).forEach(function (id) { var v = d.shiny[id]; if (!known[id] || (v !== 1 && v !== 2)) { if (known[id] && v) d.shiny[id] = 2; else delete d.shiny[id]; } });
    d.days = Math.max(0, Math.floor(d.days)); if (!d.days) d.days = Object.keys(d.daily).length;
    d.lastDay = Math.max(0, Math.floor(d.lastDay)); d.dbl = Math.max(0, Math.floor(d.dbl));
    d.synthN = Math.max(0, Math.floor(d.synthN)); d.bestGift = Math.max(-1, Math.floor(d.bestGift)); d.copyN = Math.max(0, d.copyN);
    return d;
  }

  // e.code says which problem it is, so the page can say it in the player's language
  function err(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function makeBackup(get, now) {
    var data = {}, k = KEY, v = get(k);
    if (v == null) { k = LEGACY_KEY; v = get(k); }
    if (v != null) data[k] = String(v);
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }
  // returns the save string to store, or throws with a reason a person can read
  function readBackup(text) {
    var o; try { o = JSON.parse(text); } catch (e) { throw err('unreadable', '백업 파일을 읽을 수 없어요.'); }
    if (!isObj(o) || !isObj(o.data)) throw err('shape', '백업 파일 모양이 달라요.');
    var raw = Object.prototype.hasOwnProperty.call(o.data,KEY) ? o.data[KEY] : o.data[LEGACY_KEY]; if (raw == null) throw err('missing', '이 백업에는 모닥불 원정대 기록이 없어요.');
    var parsed = raw;
    try { if (typeof raw === 'string') parsed = JSON.parse(raw); } catch(e) { throw err('unreadable', 'Invalid save JSON'); }
    if (!isObj(parsed)) throw err('shape', 'Invalid save object');
    return JSON.stringify(migrate(parsed));
  }

  var api = { KEY: KEY, LEGACY_KEY: LEGACY_KEY, LOCK: LOCK, SCHEMA: SCHEMA, APP: APP, defaults: defaults, migrate: migrate, MIGRATIONS: MIGRATIONS, makeBackup: makeBackup, readBackup: readBackup, validItem: validItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAS = api;
})(this);
