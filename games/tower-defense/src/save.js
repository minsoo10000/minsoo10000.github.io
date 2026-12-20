/* 등불 정원 — save data: schema version, migration, backup export/import. Pure logic, no DOM.
 *
 * Rules that keep old saves working for years:
 *  - The storage key never changes ('lantern-garden:v1'); the schema number lives inside the data.
 *  - Every schema change adds one step to MIGRATIONS. Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept as they are, so a save written by a newer version survives an older one.
 */
(function (root) {
  'use strict';
  var KEY = 'lantern-garden:v1', RUN_KEY = 'lantern-garden:v1:run';
  var SCHEMA = 4;
  var APP = 'lantern-garden';
  var BACKUP_FORMAT = 1;

  function defaults() {
    return { schema: SCHEMA, cleared: {}, stars: {}, best: {}, daily: {}, weekly: {}, codex: {}, sound: false, dmg: true, shake: true, tutorial: false, shards: 0, meta: {}, run: null, bestStage: -1, recipes: {}, runs: 0, autoWave: true, foes: {}, legends: {}, sea: {}, shiny: {} };
  }

  // MIGRATIONS[n] turns a schema-n object into schema n+1.
  var MIGRATIONS = {
    // v1 (Dec 2026 launch): no schema field. v2 adds today's-challenge records: daily[YYYYMMDD] = { s: score, c: share code }.
    1: function (d) { if (!d.daily || typeof d.daily !== 'object') d.daily = {}; return d; },
    // v3 adds weekly-rule records weekly[YYYYWW] = { s, c }, the combo codex codex[id] = YYYYMMDD first found, and the screen-shake setting.
    2: function (d) {
      if (!isObj(d.weekly)) d.weekly = {};
      if (!isObj(d.codex)) d.codex = {};
      if (typeof d.shake !== 'boolean') d.shake = true;
      return d;
    },
    // v4 (random lanterns): light shards and permanent upgrades meta[key] = level (no cap), the adventure in progress
    // run = { at: stage id, chain }, the furthest stage index reached, and the recipe book recipes[id] = YYYYMMDD first found.
    // (waves start by themselves by default: autoWave is filled in as true for every older save by defaults() below)
    3: function (d) {
      if (typeof d.shards !== 'number' || !(d.shards >= 0)) d.shards = 0;
      if (!isObj(d.meta)) d.meta = {};
      if (!isObj(d.recipes)) d.recipes = {};
      if (typeof d.bestStage !== 'number') d.bestStage = -1;
      if (!isObj(d.run)) d.run = null;
      return d;
    }
  };

  // keep the newest N daily records so the save never grows without limit
  function trimDaily(d, keep) {
    var ks = Object.keys(d.daily || {}).sort();
    while (ks.length > (keep || 120)) delete d.daily[ks.shift()];
    ks = Object.keys(d.weekly || {}).sort();
    while (ks.length > 104) delete d.weekly[ks.shift()];
    return d;
  }

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  // Accepts whatever was stored (object, JSON text, null, garbage) and returns a current-schema object.
  function migrate(raw) {
    var d = raw;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!isObj(d)) return defaults();
    d = JSON.parse(JSON.stringify(d));
    var v = typeof d.schema === 'number' && d.schema >= 1 ? Math.floor(d.schema) : 1;
    while (v < SCHEMA) { d = MIGRATIONS[v](d); v++; }
    var def = defaults();
    for (var k in def) {
      if (d[k] == null || typeof d[k] !== typeof def[k]) d[k] = def[k];
    }
    // numbers must stay finite and non-negative whatever was stored
    if (!isFinite(d.shards) || d.shards < 0) d.shards = d.shards === Infinity ? Number.MAX_VALUE : 0;
    for (var mk in d.meta) { var mv = d.meta[mk]; if (typeof mv !== 'number' || !isFinite(mv) || mv < 0) d.meta[mk] = 0; else d.meta[mk] = Math.floor(mv); }
    // keep the higher number if a newer version already wrote this save
    d.schema = Math.max(v, SCHEMA);
    return d;
  }

  // ---------------------------------------------------------------- backup
  // A backup is plain JSON text, readable by people and by any future version.
  function makeBackup(get, now) {
    var data = {};
    [KEY, RUN_KEY].forEach(function (k) { var v = get(k); if (v != null) data[k] = String(v); });
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }

  // A JSON object alone is not a recognizable game record. Keep genuine older
  // containers and unknown future fields, but do not turn {} into a successful reset.
  function progressShape(d) {
    if(!isObj(d))return false;
    var containers=['cleared','stars','best','daily','weekly','codex','meta','recipes','sea','shiny'],known=false;
    for(var i=0;i<containers.length;i++){var k=containers[i];if(d[k]!==undefined){if(!isObj(d[k]))return false;known=true;}}
    if(!known)return false;
    for(var j=0;j<3;j++){var key=['shards','runs','bestStage'][j];if(d[key]!==undefined&&(typeof d[key]!=='number'||!isFinite(d[key])||d[key]<(key==='bestStage'?-1:0)))return false;}
    return true;
  }
  function runShape(d) {
    if(!isObj(d)||d.v!==1||!isObj(d.stats))return false;
    for(var i=0;i<4;i++)if(!Array.isArray(d[['towers','enemies','queue','shots'][i]]))return false;
    var nums=['gold','lives','maxLives','rng','time','wave','nextId'];
    for(i=0;i<nums.length;i++)if(typeof d[nums[i]]!=='number'||!isFinite(d[nums[i]])||d[nums[i]]<0)return false;
    var engine=root.LG;
    if(!engine&&typeof require==='function'){try{engine=require('./engine.js');}catch(e){return false;}}
    if(!engine)return false;
    try {
      var st=engine.deserialize(JSON.stringify(d));if(!st)return false;
      var paths=engine.mapGeo(st.map,engine.gardenRules?engine.gardenRules(st):st.rules).paths.length;
      if(!st.towers.every(function(t){return isObj(t)&&engine.TOWERS[t.type]&&Number.isInteger(t.id)&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&t.x>=0&&t.x<engine.COLS&&t.y>=0&&t.y<engine.ROWS;}))return false;
      if(!st.queue.every(function(q){return isObj(q)&&engine.ENEMIES[q.type]&&Number.isInteger(q.path)&&q.path>=0&&q.path<paths&&typeof q.at==='number'&&isFinite(q.at);}))return false;
      if(!st.enemies.every(function(e){return isObj(e)&&engine.ENEMIES[e.type]&&Number.isInteger(e.path)&&e.path>=0&&e.path<paths&&typeof e.hp==='number'&&isFinite(e.hp)&&typeof e.x==='number'&&isFinite(e.x)&&typeof e.y==='number'&&isFinite(e.y);}))return false;
    }catch(e){return false;}
    return true;
  }
  // Returns { ok:true, entries:{key:value} } or { ok:false, err }
  function readBackup(text) {
    var b;
    try { b = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, err: 'json' }; }
    if (!isObj(b) || !isObj(b.data)) return { ok: false, err: 'shape' };
    var entries = {}, n = 0;
    // also accept a whole-hub backup (app: 'games-box') and pick out this game's keys
    for (var k in b.data) {
      if (k !== KEY && k !== RUN_KEY) continue;
      if (typeof b.data[k] !== 'string' || b.data[k].length > 2e6) return { ok: false, err: 'value' };
      var inner;
      try { inner=JSON.parse(b.data[k]); } catch(e) { return {ok:false,err:'value'}; }
      if(k===KEY?!progressShape(inner):!runShape(inner))return {ok:false,err:'value'};
      entries[k] = b.data[k]; n++;
    }
    if (!n) return { ok: false, err: 'empty' };
    if (entries[KEY] != null) entries[KEY] = JSON.stringify(migrate(entries[KEY]));
    return { ok: true, entries: entries, createdAt: b.createdAt || '' };
  }

  var api = { KEY: KEY, RUN_KEY: RUN_KEY, SCHEMA: SCHEMA, APP: APP, defaults: defaults, migrate: migrate, trimDaily: trimDaily, makeBackup: makeBackup, readBackup: readBackup, MIGRATIONS: MIGRATIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LGS = api;
})(typeof window !== 'undefined' ? window : this);
