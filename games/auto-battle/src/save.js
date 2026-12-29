/* 내가 모닥불 — save data: schema version, migration, camp upgrades, unlocks, codex, daily records, backup.
 * Pure logic, no DOM. Same long-life rules as the rest of 작은 게임 상자:
 *  - The storage key never changes ('ember-keeper:v1'); the schema number lives inside the data.
 *  - Every schema change adds one step to MIGRATIONS. Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept, so a save written by a newer version survives an older one.
 */
(function (root) {
  'use strict';
  var EK = root.EK || (typeof require === 'function' ? require('./engine.js') : null);
  var KEY = 'ember-keeper:v1', SCHEMA = 6, APP = 'ember-keeper', BACKUP_FORMAT = 1;

  function defaults() {
    return {
      schema: SCHEMA, gold: 0, goldTotal: 0, camp: {}, cleared: 0, stars: {}, heat: {}, best: {}, runs: 0, wins: 0, kills: 0, secs: 0,
      codexK: {}, codexS: {}, codexR: {}, codexF: {}, codexE: {}, daily: {}, recent: [],   // codexE: evolution id -> the day it first happened ('YYYY-MM-DD')
      sound: true, vib: false, praise: true, nums: true, autoFlare: false, speed: 1, tut: false,
      hero: 'k', stage: 1, heatSel: 0,
      challengeBacklog: [], // older simultaneous friend checkpoints remain resumable
      challengeRun: null, // friend links never replace Journey or Daily
      dailyRun: null,    // independent unfinished Daily; journey checkpoint stays in run
      run: null,         // the stage in progress: { key, log, t, carry } so closing the page never loses it
      // the journey in progress: stages are played in a row from 1-1 and the keeper keeps its fire, level, skills and relics
      // from one stage to the next (carry). When the fire goes out the journey ends and the next one starts again at 1-1.
      journey: null,     // { hero, stage, carry, at, camp, week } — stage is the next stage to play, carry is null only at 1-1; week is the weekly rule the journey started with (0 = none)
      journeys: 0, journeyBest: 0, journeysDone: 0, lastJourney: 0,
      mxp: 0             // mastery: every kept stage adds its number; the mastery level ('a' in the key) grows without end
    };
  }
  var MIGRATIONS = {};   // MIGRATIONS[n] turns a schema-n object into schema n+1
  // 1 -> 2: five long fields became 40 short stages (5 chapters of 8). A field you had kept counts as its whole chapter kept, with 1 star each.
  // Old per-field records move to best1 and heat1 so nothing is lost; a run left open under the old rules is dropped (it can't be replayed).
  MIGRATIONS[1] = function (d) {
    var c = Math.max(0, Math.min(5, d.cleared | 0));
    d.best1 = d.best; d.heat1 = d.heat; d.best = {}; d.heat = {}; d.stars = {};
    d.cleared = c * 8; for (var i = 1; i <= d.cleared; i++) d.stars[i] = 1;
    d.stage = Math.min(d.cleared + 1, 40); d.heatSel = 0; d.run = null;
    return d;
  };

  // 2 -> 3: stages became one journey from 1-1. Records, stars, camp and gold stay. A stage left open is dropped,
  // because a single stage can no longer be started on its own; a daily run left open stays.
  MIGRATIONS[2] = function (d) {
    if (d.run && typeof d.run.key === 'string' && d.run.key.charAt(0) === 'F') d.run = null;
    d.journey = null; d.journeyBest = 0; d.journeys = 0; d.journeysDone = 0; d.lastJourney = 0;
    return d;
  };
  // 3 -> 4: camp upgrades lost their top and the road goes on past 5-8. Camp levels and records stay. Mastery starts from the stages
  // already kept (each counts its number once). The journey in progress keeps going; only an open stage restarts, because the
  // foes on it changed. The carried keeper gains the new stack field (nothing stacked yet).
  MIGRATIONS[3] = function (d) {
    if (d.run && typeof d.run.key === 'string' && d.run.key.charAt(0) === 'F') d.run = null;
    if (d.journey && typeof d.journey.carry === 'string' && !/;k\d/.test(d.journey.carry)) d.journey.carry += ';k0,0;e';
    var c = Math.max(0, Math.min(40, d.cleared | 0)); d.mxp = c * (c + 1) / 2;
    return d;
  };
  MIGRATIONS[4] = function (d) {
    if (d.run && typeof d.run.key === 'string' && d.run.key.charAt(0) === 'D') { d.dailyRun = d.run; d.run = null; }
    return d;
  };
  MIGRATIONS[5] = function (d) {
    d.challengeBacklog = Array.isArray(d.challengeBacklog) ? d.challengeBacklog : [];
    ['run', 'dailyRun'].forEach(function (slot) { if (d[slot] && d[slot].ch != null) { if (!d.challengeRun) d.challengeRun = d[slot]; else d.challengeBacklog.push(d[slot]); d[slot] = null; } });
    return d;
  };
  function validChallenge(cr) { return isObj(cr) && EK.parseKey(cr.key) && typeof cr.log === 'string' && typeof cr.t === 'number' && isFinite(cr.t) && cr.t >= 0 && typeof cr.ch === 'number' && isFinite(cr.ch) && cr.ch >= 0 && (cr.carry == null || EK.parseCarry(cr.carry)); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function migrate(raw) {
    var d = raw;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!isObj(d)) d = defaults();
    d = JSON.parse(JSON.stringify(d));
    var v = typeof d.schema === 'number' && d.schema >= 1 ? Math.floor(d.schema) : 1;
    while (v < SCHEMA) { d = MIGRATIONS[v](d); v++; }
    var def = defaults();
    for (var k in def) {
      if (k === 'challengeBacklog') { d.challengeBacklog = Array.isArray(d.challengeBacklog) ? d.challengeBacklog.filter(validChallenge) : []; continue; }
      if (k === 'challengeRun') {
        var cr = d.challengeRun;
        if (cr != null && !validChallenge(cr)) d.challengeRun = null;
        continue;
      }
      if (k === 'dailyRun') {
        var dr = d.dailyRun, dp = dr && typeof dr.key === 'string' && EK.parseKey(dr.key);
        if (dr != null && !(isObj(dr) && dp && dp.mode === 'daily' && typeof dr.log === 'string' && typeof dr.t === 'number' && isFinite(dr.t) && dr.t >= 0 && (dr.carry == null || EK.parseCarry(dr.carry)))) d.dailyRun = null;
        continue;
      }
      if (k === 'run') {
        if (d.run != null && !(isObj(d.run) && typeof d.run.key === 'string' && typeof d.run.log === 'string' && typeof d.run.t === 'number' && EK.parseKey(d.run.key) &&
          (d.run.carry == null || EK.parseCarry(d.run.carry)))) d.run = null;
        continue;
      }
      if (k === 'journey') {
        var j = d.journey;
        // A damaged checkpoint must not prevent loading the rest of the player's permanent progress.
        if (j != null && !isObj(j)) { d.journey = null; continue; }
        if (j != null && !isObj(j.camp)) j.camp = {};
        if (j != null && isObj(j)) j.week = (j.week | 0) >= 1 && (j.week | 0) <= 6 ? j.week | 0 : 0;
        if (j != null && !(isObj(j) && EK.HEROES[j.hero] && (j.stage | 0) >= 1 && (j.stage | 0) <= EK.MAXSTAGE && (j.stage === 1 ? j.carry == null : !!EK.parseCarry(j.carry)))) d.journey = null;
        continue;
      }
      if (d[k] == null || typeof d[k] !== typeof def[k] || Array.isArray(def[k]) !== Array.isArray(d[k])) d[k] = def[k];
    }
    d.schema = Math.max(v, SCHEMA);
    d.cleared = Math.max(0, Math.min(EK.MAXSTAGE, d.cleared | 0));
    for (var sk in d.stars) { var sv = d.stars[sk] | 0; if (!(+sk >= 1 && +sk <= EK.MAXSTAGE) || sv < 1) delete d.stars[sk]; else d.stars[sk] = Math.min(3, sv); }
    d.gold = Math.max(0, Math.floor(d.gold)); d.mxp = Math.max(0, Math.floor(d.mxp));
    EK.CAMP.forEach(function (c) { var l = Math.max(0, Math.min(EK.CAMP_MAX, d.camp[c.id] | 0)); if (l) d.camp[c.id] = l; else delete d.camp[c.id]; });
    if (!heroOpen(d, d.hero)) d.hero = 'k';
    if (!stageOpen(d, d.stage)) d.stage = 1;
    d.heatSel = Math.max(0, Math.min(maxHeat(d, d.stage), d.heatSel | 0));
    if ([1, 2, 3].indexOf(d.speed) < 0) d.speed = 1;
    for (var ek in d.codexE) if (!EK.EVO[ek] || typeof d.codexE[ek] !== 'string') delete d.codexE[ek];
    return d;
  }
  function trimKeys(o, keep) { var ks = Object.keys(o).sort(); while (ks.length > keep) delete o[ks.shift()]; }

  // ---------------------------------------------------------------- unlocks
  // heroes open as chapters are finished (a chapter is finished when its boss stage is kept)
  function chaptersDone(d) { return Math.floor(d.cleared / EK.PER); }
  function heroOpen(d, id) { var h = EK.HEROES[id]; return !!h && chaptersDone(d) >= h.need; }
  function stageOpen(d, s) { return s >= 1 && s <= EK.MAXSTAGE && s <= d.cleared + 1; }
  function nextStage(d) { return Math.min(EK.MAXSTAGE, d.cleared + 1); }
  function mastery(d) { return EK.masteryLevel(d.mxp | 0); }
  // the camp a new journey packs: bought upgrades plus the mastery level
  function packCamp(d) { var c = copy(d.camp), a = Math.min(EK.CAMP_MAX, mastery(d)); if (a) c.a = a; return c; }
  function starCount(d, ch) { var n = 0; for (var k in d.stars) if (!ch || Math.ceil(k / EK.PER) === ch) n += d.stars[k] | 0; return n; }
  // heat 1 opens when the field is cleared, then each heat level opens the next one, up to 5
  function maxHeat(d, s) { if (s > d.cleared) return 0; return Math.min(5, ((d.heat[s] | 0) + 1)); }

  // ---------------------------------------------------------------- journey
  // what the next play button starts: { stage, hero, carry } — 1-1 with a fresh keeper when no journey is going
  // camp upgrades are packed at the start of a journey: what you buy on the way is ready for the next one
  function journeyNext(d, week) { return d.journey ? { stage: d.journey.stage, hero: d.journey.hero, carry: d.journey.carry || null, camp: copy(d.journey.camp), week: d.journey.week | 0, balance: d.journey.balance === 1 ? 1 : 0, tactics: d.journey.tactics === 1 ? 1 : 0, cadence:d.journey.cadence===1?1:0 } : { stage: 1, hero: heroOpen(d, d.hero) ? d.hero : 'k', carry: null, camp: packCamp(d), week: week | 0, balance: 1, tactics: 1, cadence:1 }; }
  function copy(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
  function startJourney(d, hero, week) { d.journey = { hero: heroOpen(d, hero) ? hero : 'k', stage: 1, carry: null, at: 1, camp: packCamp(d), week: (week | 0) >= 1 && (week | 0) <= 6 ? week | 0 : 0, balance: 1, tactics: 1, cadence:1, b0: d.journeyBest | 0 }; d.journeys++; /* b0: the record this journey set out to beat */ d.run = d.run && d.run.key.charAt(0) === 'F' ? null : d.run; return d.journey; }
  function endJourney(d) { if (d.journey) { d.lastJourney = d.journey.stage - 1; d.journeyBest = Math.max(d.journeyBest | 0, d.lastJourney); } d.journey = null; if (d.run && d.run.key.charAt(0) === 'F') d.run = null; }

  // ---------------------------------------------------------------- camp
  // no top: each level costs more than the last (see EK.CAMP base and grow); 999 is only the most a key can carry
  function campCost(d, id) { var c = campDefOf(id); if (!c) return 0; var l = d.camp[id] | 0; return l >= EK.CAMP_MAX ? 0 : EK.campCostAt(id, l); }
  function campDefOf(id) { for (var i = 0; i < EK.CAMP.length; i++) if (EK.CAMP[i].id === id) return EK.CAMP[i]; return null; }
  function buyCamp(d, id) { var c = campCost(d, id); if (!c || d.gold < c) return false; d.gold -= c; d.camp[id] = (d.camp[id] | 0) + 1; return true; }
  function canBuyAny(d) { return EK.CAMP.some(function (c) { var k = campCost(d, c.id); return k && d.gold >= k; }); }

  // Read-only route/camp goals. No clock, rewards or save mutations: the UI only
  // makes the existing permanent progression visible before and after a run.
  function progressionGoals(d) {
    var hero = null, camp = null;
    EK.HERO_IDS.some(function (id) {
      if (heroOpen(d, id)) return false;
      var target = EK.HEROES[id].need * EK.PER;
      hero = { id: id, target: target, remaining: Math.max(0, target - d.cleared) };
      return true;
    });
    EK.CAMP.forEach(function (c) {
      var cost = campCost(d, c.id);
      if (!cost || !isFinite(cost) || (camp && cost >= camp.cost)) return;
      camp = { id: c.id, cost: cost, short: Math.max(0, cost - d.gold), level: (d.camp[c.id] | 0) + 1 };
    });
    return { hero: hero, camp: camp };
  }

  // Read-only build planning; all effects and combos still use the unchanged engine.
  function choicePlan(st, id) {
    if (!st || !EK.SK[id]) return null;
    var sk = EK.SK[id], level = EK.lvAll(st, id), used = st.order.filter(function (x) { return EK.SK[x].kind === sk.kind; }).length;
    return { role: id, kind: sk.kind, level: level, newSlot: !level, used: used, cap: EK.SLOTS[sk.kind],
      combos: EK.SYN.filter(function (s) { return s.a === id || s.b === id; }).map(function (s) {
        var other = s.a === id ? s.b : s.a, a = level + 1, b = EK.lvAll(st, other);
        return { id: s.id, other: other, before: Math.max(0, EK.SYN_LV - level) + Math.max(0, EK.SYN_LV - b), after: Math.max(0, EK.SYN_LV - a) + Math.max(0, EK.SYN_LV - b), active: !!st.syn[s.id], ready: a >= EK.SYN_LV && b >= EK.SYN_LV };
      }).filter(function (s) { return !s.active; }).sort(function (a,b) { return a.after-b.after || a.id.localeCompare(b.id); }) };
  }

  function finishChallenge(d) { d.challengeRun = d.challengeBacklog.length ? d.challengeBacklog.shift() : null; }

  // ---------------------------------------------------------------- after a run
  function recordRun(d, sum, extra) {
    extra = extra || {};
    var out = { gold: sum.gold, newClear: 0, newHeroes: [], newHeat: 0, newBest: false, newCodex: [], dailyBest: false, newStars: 0, starGold: 0, chapterDone: 0 };
    d.runs++; d.kills += sum.kills; d.secs += sum.secs; if (sum.won) d.wins++;
    d.gold += sum.gold; d.goldTotal += sum.gold;
    sum.picks.forEach(function (p) {
      if (p.indexOf('R:') === 0) { var r = p.slice(2); if (!d.codexR[r]) { d.codexR[r] = 1; out.newCodex.push('r:' + r); } }
      else if (!d.codexK[p]) { d.codexK[p] = 1; out.newCodex.push('k:' + p); }
    });
    sum.syn.forEach(function (s) { if (!d.codexS[s]) { d.codexS[s] = 1; out.newCodex.push('s:' + s); } });
    sum.seen.forEach(function (f) { if (!d.codexF[f]) { d.codexF[f] = 1; } });
    // an evolution is kept with the day it first happened (a run that is replayed or checked records nothing: only recordRun does)
    (sum.evo || []).forEach(function (e) { if (EK.EVO[e] && !d.codexE[e]) { d.codexE[e] = extra.day || '?'; out.newCodex.push('e:' + e); } });
    if (sum.mode === 'free') {
      var b = d.best[sum.stage];
      if (!b || sum.score > b.score) { d.best[sum.stage] = { score: sum.score, wave: sum.wave, heat: sum.heat, hero: sum.hero }; out.newBest = !!b || sum.won; }
      if (!extra.challenge) {
        // the journey moves on after a kept stage and ends when the fire goes out (or the player stops it)
        // after 5-8 the road goes on without end; keeping 5-8 counts as a finished journey
        d.journeyBest = Math.max(d.journeyBest | 0, sum.stage - (sum.won ? 0 : 1));
        if (sum.won) {
          var m0 = mastery(d); d.mxp += sum.stage; out.mxp = sum.stage; if (mastery(d) > m0) out.masteryUp = mastery(d);
          if (sum.stage === EK.NSTAGES) { d.journeysDone++; out.journeyDone = true; }
        }
        if (sum.won && sum.stage < EK.MAXSTAGE) { d.journey = { hero: sum.hero, stage: sum.stage + 1, carry: sum.next, at: sum.stage + 1, camp: d.journey ? d.journey.camp : copy(sum.camp || {}), week: d.journey ? d.journey.week | 0 : sum.week | 0, balance: d.journey ? (d.journey.balance === 1 ? 1 : 0) : (sum.balance === 1 ? 1 : 0), tactics: sum.tactics === 1 ? 1 : 0, cadence:sum.cadence===1?1:0, b0: d.journey && d.journey.b0 != null ? d.journey.b0 | 0 : undefined }; out.journeyNext = sum.stage + 1; }
        else { d.journey = null; out.journeyEnd = true; out.journeyReached = sum.stage - (sum.won ? 0 : 1); d.lastJourney = out.journeyReached; }
      }
      if (sum.won) {
        var had = d.stars[sum.stage] | 0;
        if (sum.stars > had) {
          out.newStars = sum.stars - had; d.stars[sum.stage] = sum.stars;
          out.starGold = out.newStars * (4 + 2 * Math.min(10, Math.ceil(sum.stage / EK.PER))); d.gold += out.starGold; d.goldTotal += out.starGold;
        }
        if (sum.stage > d.cleared) {
          var before = EK.HERO_IDS.filter(function (h) { return heroOpen(d, h); });
          d.cleared = sum.stage; out.newClear = sum.stage;
          if (sum.stage % EK.PER === 0 && sum.stage <= EK.NSTAGES) out.chapterDone = sum.stage / EK.PER;
          d.stage = nextStage(d);
          EK.HERO_IDS.forEach(function (h) { if (heroOpen(d, h) && before.indexOf(h) < 0) out.newHeroes.push(h); });
        }
        if (sum.heat > 0 && sum.heat > (d.heat[sum.stage] | 0)) { d.heat[sum.stage] = sum.heat; out.newHeat = sum.heat; }
      }
    } else if (sum.mode === 'daily') {
      var key = sum.key.slice(1), o = d.daily[key];
      if (!o || sum.score > o.score) { d.daily[key] = { score: sum.score, wave: sum.wave, won: sum.won, code: extra.code || '' }; out.dailyBest = true; }
      if (o) d.daily[key].tries = (o.tries | 0) + 1; else d.daily[key].tries = 1;
      trimKeys(d.daily, 60);
    }
    d.recent.unshift({ k: sum.key, s: sum.score, w: sum.wave, won: sum.won ? 1 : 0, h: sum.hero });
    if (d.recent.length > 20) d.recent.length = 20;
    if (sum.mode === 'daily') d.dailyRun = null; else d.run = null;
    return out;
  }
  function synName(id) { for (var i = 0; i < EK.SYN.length; i++) if (EK.SYN[i].id === id) return EK.SYN[i].name; return id; }

  // ---------------------------------------------------------------- backup
  function makeBackup(get, now) {
    var data = {}, v = get(KEY); if (v != null) data[KEY] = String(v);
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }
  function readBackup(text) {
    var b;
    try { b = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, err: 'json' }; }
    if (!isObj(b) || !isObj(b.data)) return { ok: false, err: 'shape' };
    var v = b.data[KEY];   // also works on a whole-hub backup (app: 'games-box')
    if (v == null) return { ok: false, err: 'empty' };
    if (typeof v !== 'string' || v.length > 2e6) return { ok: false, err: 'value' };
    var inner; try { inner = JSON.parse(v); } catch (err) { return { ok: false, err: 'value' }; }
    if (!isObj(inner) || !isObj(inner.camp) || typeof inner.gold !== 'number' || !isFinite(inner.gold) || inner.gold < 0) return { ok: false, err: 'value' };
    var e = {}; e[KEY] = JSON.stringify(migrate(inner));
    return { ok: true, entries: e, createdAt: b.createdAt || '' };
  }

  var api = { KEY: KEY, SCHEMA: SCHEMA, APP: APP, defaults: defaults, migrate: migrate, MIGRATIONS: MIGRATIONS,
    heroOpen: heroOpen, stageOpen: stageOpen, nextStage: nextStage, starCount: starCount, chaptersDone: chaptersDone, maxHeat: maxHeat, campCost: campCost, buyCamp: buyCamp, canBuyAny: canBuyAny, mastery: mastery, packCamp: packCamp,
    progressionGoals: progressionGoals, choicePlan: choicePlan, finishChallenge: finishChallenge, recordRun: recordRun, journeyNext: journeyNext, startJourney: startJourney, endJourney: endJourney, synName: synName, makeBackup: makeBackup, readBackup: readBackup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EKS = api;
})(typeof window !== 'undefined' ? window : this);
