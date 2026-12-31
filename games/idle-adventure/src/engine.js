/* 모닥불 원정대 — rules: stats, battles, loot, growth, camp, daily dungeon, records, time away. No DOM.
 * A battle moves in fixed 0.1 s ticks with its own seeded random numbers, so the same save and seed always play out
 * the same way. The page and the time-away calculation drive the very same tick, so time away is real adventuring. */
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.IAD;
  var T = 0.1;                 // seconds per tick
  var REGION_FLOORS = 10;
  var BASE_STAGES = D.ORDER.length * REGION_FLOORS;
  var STAGES = 1000;   // 1,000 numbered stages, then the endless Starway
  var CHEST = 0.3;             // chance of a chest on an ordinary floor
  var BIG = 1e300;             // every number stops growing here, so nothing turns into Infinity or NaN
  var HERO = {}; D.HEROES.concat(D.MIXES).forEach(function (h) { HERO[h.id] = h; });
  function isMix(id) { return !!(HERO[id] && HERO[id].mix); }
  var RIDX = {}; D.REGIONS.forEach(function (r, i) { RIDX[r.id] = i; });

  // ---------------------------------------------------------------- numbers
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash() { var h = 2166136261 >>> 0, s = Array.prototype.join.call(arguments, '|'); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sat(x) { return x !== x ? 0 : x > BIG ? BIG : x < -BIG ? -BIG : x; }
  // base^e without overflow: stops near 1e299 so a few more multiplications still fit
  function pw(base, e) { var l = e * Math.log(base); return l > 688 ? Math.exp(688) : Math.exp(l); }
  function HS(n) { return pw(1.16, n - 1); }       // monster life
  function AS(n) { return pw(1.128, n - 1); }       // monster attack
  function GS(n) { return pw(1.10, n - 1); }        // gold
  function IP(n) { return pw(1.095, n - 1); }       // item power
  // Walls: every region boss (stage 10, 20, 30, ...) is a gate. From that boss on, foes are WALL times tougher,
  // so a single trip stalls at some boss, and the starlight from going home is what breaks through.
  var TUNE = { wall: 5.5, starK: 0.25, gainA: 3, gainB: 1.13 };
  function wallStep(n) { return Math.floor(Math.max(0, n) / REGION_FLOORS); }
  function WALL(n) { return pw(TUNE.wall, wallStep(n)); }
  // companion growth: 9% a level, and every 5th level adds another 5% (the milestone)
  function growth(lv) { return Math.exp(Math.min(688, (lv - 1) * Math.log(1.09) + Math.floor(lv / 5) * Math.log(1.05))); }
  function msCount(lv, every) { return Math.floor(lv / every); }
  // what changes at a milestone level (every 5): 'passive' every 50, 'skill' every 25, otherwise stats; plus a new look at 5, 10, 25, 50, 100, 200...
  function milestone(lv) {
    if (lv < 5 || lv % 5) return null;
    return { lv: lv, kind: lv % 50 === 0 ? 'passive' : lv % 25 === 0 ? 'skill' : 'stats', look: lookAt(lv) !== lookAt(lv - 1) };
  }
  function nextMilestone(lv) { return (Math.floor(lv / 5) + 1) * 5; }
  // 0 none, 1 scarf (5), 2 badge (10), 3 cape (25), 4 crown (50), 5 aura (100), 6+ one more aura ring every 100
  function lookAt(lv) { return lv >= 100 ? 5 + Math.floor(lv / 100) - 1 : lv >= 50 ? 4 : lv >= 25 ? 3 : lv >= 10 ? 2 : lv >= 5 ? 1 : 0; }

  // ---------------------------------------------------------------- places
  // stage n: 1..100 walk ten regions (n = 10 is a boss), 101+ is the endless Starway with a boss every 10th floor.
  // ri is the region's index in D.REGIONS (what the save counts by); oi its place in the walking order; f the stage inside it.
  function place(n) {
    if (n > STAGES) {
      var reg = D.REGIONS[RIDX[D.ENDLESS]], f = n - STAGES, boss = f % REGION_FLOORS === 0;
      return { n: n, ri: RIDX[D.ENDLESS], oi: D.ORDER.length, f: f, region: reg, boss: boss, endless: true,
        bossMob: reg.bosses[Math.floor(f / REGION_FLOORS - 1) % reg.bosses.length] };
    }
    if (n > BASE_STAGES) {
      var ei = Math.floor((n - BASE_STAGES - 1) / 100), route = D.EXPEDITIONS[ei], base = D.REGIONS[RIDX[route.base]], ff0 = (n - 1) % 10 + 1;
      var region = Object.assign({}, base, { id: route.id, name: route.name, en: route.en, foes: route.foes, boss: route.boss });
      return { n: n, ri: RIDX[route.base], oi: D.ORDER.length, f: ff0, region: region, boss: ff0 === 10,
        endless: false, expedition: ei + 1, route: route, finale: n === STAGES, bossMob: n === STAGES ? 'flamekeeper' : route.boss };
    }
    var oi = Math.floor((n - 1) / REGION_FLOORS), ff = (n - 1) % REGION_FLOORS + 1, id = D.ORDER[oi], r = D.REGIONS[RIDX[id]];
    return { n: n, ri: RIDX[id], oi: oi, f: ff, region: r, boss: ff === REGION_FLOORS, endless: false, bossMob: r.boss };
  }
  function stageCode(n) { var p = place(n); return p.endless ? '∞' + p.f : p.expedition ? String(n) : (p.oi + 1) + '-' + p.f; }
  function regionIndex(id) { return RIDX[id]; }
  function maxFloor(d) { return (d.runBest | 0) + 1; }
  function roadEnd(d) { return (d.returns | 0) > 0 ? Math.floor((+d.best || 0) * 0.6) : 0; }
  function quickRoad(d, n) { return n <= roadEnd(d); }

  // ---------------------------------------------------------------- the calendar: weekly rule and season
  // Both come from the local date alone, so every player sees the same rule on the same day with no server.
  var clockFn = function () { return Date.now(); };
  function setClock(fn) { clockFn = typeof fn === 'function' ? fn : function () { return Date.now(); }; }
  function nowMs() { var v = +clockFn(); return isFinite(v) ? v : Date.now(); }
  function dayNum(ms) { var t = new Date(ms); return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5); }
  // weeks start on Monday (1970-01-01 was a Thursday)
  function weekKey(ms) { return Math.floor((dayNum(ms == null ? nowMs() : ms) + 3) / 7); }
  // every run of len weeks shows each rule once, in an order shuffled from the date
  function weekRule(ms) {
    var k = weekKey(ms), n = D.WEEKLY.length, cyc = Math.floor(k / n), r = rng(hash('weeks', cyc)), ord = [];
    for (var i = 0; i < n; i++) ord.push(i);
    for (i = n - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
    var w = D.WEEKLY[ord[((k % n) + n) % n]];
    return { key: k, id: w.id, rule: w, m: w.m };
  }
  // the Monday a week starts on, as a Date (for showing 'until Sunday')
  function weekStart(k) { return new Date((k * 7 - 3) * 864e5); }
  var SEASON_KINDS = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  function seasonAt(ms) {
    var t = new Date(ms == null ? nowMs() : ms), m = t.getMonth(), kind = SEASON_KINDS[m], y = t.getFullYear() - (m <= 1 ? 1 : 0);   // winter Dec 2026 - Feb 2027 is '2026-winter'
    var key = y + '-' + kind, oi = hash('season', key) % D.ORDER.length;
    return { key: key, kind: kind, year: y, oi: oi, ri: RIDX[D.ORDER[oi]], def: D.SEASONS[kind], boss: D.SEASONS[kind].boss, mob: D.SEASONS[kind].mob };
  }
  function seasonStage(se) { return (se.oi + 1) * REGION_FLOORS; }

  // ---------------------------------------------------------------- party and stats
  function owned(d, id) { return !!d.heroes[id]; }
  function seats(d) { return 4 + ((d.camp.seat | 0) ? 1 : 0); }
  function party(d) { return d.party.filter(function (id) { return owned(d, id); }).slice(0, seats(d)); }
  function synergies(ids) {
    var roles = {}, origins = {}, out = [];
    ids.forEach(function (id) { var h = HERO[id]; roles[h.role] = (roles[h.role] || 0) + 1; origins[h.origin] = (origins[h.origin] || 0) + 1; });
    D.SYN.forEach(function (s) {
      var lvl = -1;
      if (s.kind === 'origin') { var c = origins[s.k] || 0; for (var i = 0; i < s.lv.length; i++) if (c >= s.lv[i]) lvl = i; }
      else if (s.kind === 'pair') { if (roles[s.k[0]] && roles[s.k[1]]) lvl = 0; }
      else if (s.kind === 'twice') { if ((roles[s.k] || 0) >= 2) lvl = 0; }
      else if (s.kind === 'distinct') { if (Object.keys(roles).length >= s.k) lvl = 0; }
      else if (s.kind === 'duo') { if (ids.indexOf(s.k[0]) >= 0 && ids.indexOf(s.k[1]) >= 0 || ids.some(function (id) { return HERO[id].syn === s.id; })) lvl = 0; }
      if (lvl >= 0) out.push({ id: s.id, syn: s, v: s.v[lvl], lvl: lvl });
    });
    return out;
  }
  function tactics(ids) {
    var roles = {}; ids.forEach(function (id) { if (HERO[id]) roles[HERO[id].role] = true; });
    return D.TACTICS.filter(function (x) { return x.roles.every(function (r) { return roles[r]; }); });
  }
  function tacticalSkill(b, h) {
    var live = alive(b.H), has = function (role) { return live.some(function (x) { return x.role === role; }); }, t;
    if (h.role === 'healer' && has('tank')) {
      t = live.filter(function (x) { return x.role === 'tank'; }).sort(function (a, c) { return a.hp / a.max - c.hp / c.max || a.slot - c.slot; })[0];
      t.shieldT = Math.max(t.shieldT || 0, 2);
      b.ev.push({ k: 'combo', tactic: 'shelter', from: h.slot, i: t.slot });
    }
    if (h.role === 'mage' && has('ranger') && (t = frontFoe(b))) {
      t.exposeT = 4; b.ev.push({ k: 'combo', tactic: 'sight', from: h.slot, i: t.slot });
    }
    if (h.role === 'bard' && has('warrior')) {
      live.forEach(function (x) { if (x.role === 'warrior') x.t = Math.max(0, x.t - 0.35); });
      b.ev.push({ k: 'combo', tactic: 'tempo', from: h.slot });
    }
  }
  function addMods(into, m) { for (var k in m) into[k] = (into[k] || 0) + m[k]; return into; }
  // every 50 levels the companion's own gift grows by half again, whether it helps them alone or the whole party
  function giftGrowth(d, id) { var me = d.heroes[id]; return 1 + 0.5 * msCount(me ? me.lv : 1, 50); }
  // party-wide modifiers: companion auras, synergies, camp, daily rule
  function partyMods(d, ids, rule) {
    var m = {};
    ids.forEach(function (id) {
      var p = HERO[id].p, x = giftGrowth(d, id);
      if (p.auraAtk) addMods(m, { atkPct: p.auraAtk * x });
      if (p.auraGold) addMods(m, { gold: p.auraGold * x });
      if (p.auraCd) addMods(m, { cd: p.auraCd * x });
      if (p.auraSlow) addMods(m, { slow: p.auraSlow * x });
      if (p.regen) addMods(m, { regenAll: p.regen / 2 * x });
    });
    synergies(ids).forEach(function (s) { addMods(m, s.v); });
    addMods(m, { gold: campEffect(d, 'purse') });
    if (rule) addMods(m, rule.m);
    return m;
  }
  function heroStats(d, id, ids, rule) {
    var h = HERO[id], R = D.ROLES[h.role], me = d.heroes[id] || { lv: 1, g: {} }, lv = me.lv, pm = partyMods(d, ids || [id], rule);
    var own = {}, pm50 = giftGrowth(d, id), pp = {};
    for (var pk in h.p) pp[pk] = h.p[pk] * pm50;
    addMods(own, pp);
    var g = me.g || {}, w = g.w, a = g.a, c = g.c;
    if (c) { var o = {}; o[c.k] = c.v; addMods(own, o); }
    var gf = giftOf(d, id); if (gf) addMods(own, giftMods(gf));
    var st = starOf(d, id), aw = awakeOf(d, id), k = growth(lv) * starMul(st) * bondMul(d, id) * awakeMul(aw) * shinyMul(d, id) * (h.mix ? MIX_X : 1), gm = globalMul(d);
    var hp = 60 * R.hp * k + (a ? a.v * R.hp : 0);
    hp *= (1 + (own.hpPct || 0) + (pm.allPct || 0) + (h.role === 'tank' ? (pm.tankHp || 0) : 0)) * gm;
    var atk = 10 * R.atk * k + (w ? w.v * R.atk : 0) + (c ? c.v2 * R.atk : 0);
    atk *= (1 + (own.atkPct || 0) + (pm.atkPct || 0) + (pm.allPct || 0)) * gm;
    var ranged = h.role === 'ranger' || h.role === 'mage';
    var regen = Math.min(0.05, (pp.regen || 0) + (pm.regenAll || 0) - (pp.regen ? pp.regen / 2 : 0));
    return {
      id: id, lv: lv, st: st, aw: aw, gift: gf, shiny: shinyOf(d, id), sr: equippedSkill(d, id).rank, sig: equippedSkill(d, id).hero.sig.k, sigCd: equippedSkill(d, id).hero.sig.cd, role: h.role, ranged: ranged, fit: d.fit ? d.fit[id] || null : null,
      hp: Math.max(1, Math.round(sat(hp))), atk: Math.max(1, sat(atk)), def: sat(R.def + 0.25 * (lv - 1) + (a ? a.v2 : 0)),
      spd: R.spd / (1 + (own.haste || 0) + (pm.haste || 0)),
      crit: clamp(0.05 + (own.crit || 0) + (pm.crit || 0), 0, 0.9), cmul: 2 + (own.cmul || 0),
      heal: Math.max(0.2, 1 + (own.heal || 0) + (pm.heal || 0)),
      skillDmg: (own.skillDmg || 0) + (pm.skillDmg || 0) + 0.25 * msCount(lv, 25), rangedDmg: ranged ? (pm.rangedDmg || 0) : 0,
      cdMul: Math.max(0.4, 1 - (pm.cd || 0)), dmgTaken: Math.max(0.4, 1 + (own.dmgTaken || 0) + (pm.dmgTaken || 0)),
      execute: own.execute || 0, echo: Math.min(0.9, own.echo || 0), regen: regen, revive: Math.min(1, own.revive || 0),
      gold: (1 + (own.gold || 0) + (pm.gold || 0)) * gm, slow: Math.min(0.6, pm.slow || 0)
    };
  }
  function power(d, ids) {
    ids = ids || party(d);
    var p = 0;
    ids.forEach(function (id) { var s = heroStats(d, id, ids); p += s.atk * (1 + s.crit * (s.cmul - 1)) / s.spd * 6 + s.hp / 8 * (60 + s.def) / 60; });
    return Math.round(sat(p));
  }
  // starlight from going home, and records: both lift every companion for good
  function achCount(d) { var n = 0; for (var k in d.ach) if (d.ach[k]) n++; return n; }
  function starPow(star) { return sat(1 + TUNE.starK * Math.max(0, +star || 0)); }
  function globalMul(d, extraStar) { return sat(starPow((+d.star || 0) + (extraStar || 0)) * (1 + 0.02 * achCount(d))); }
  // a rough power that usually clears stage n (fitted from the pacing bot); shown as an estimate, never a gate
  function needPower(n) { return Math.round(sat(NEED_A * pw(NEED_B, n - 1) * WALL(n))); }
  var NEED_A = 92, NEED_B = 1.1334;

  // ---------------------------------------------------------------- battle
  var GOLDEN = 0.01, GOLDEN_X = 10;
  function makeFoe(b, mobId, slot, boss) {
    var M = D.MOBS[mobId], n = b.n, rule = b.mods || {};
    var wl = WALL(n);
    var hp = 30 * M.hp * HS(n) * wl * (1 + (rule.foeHp || 0)), atk = 6 * M.atk * AS(n) * wl * (1 + (rule.foeAtk || 0));
    if (boss) { hp *= 14 * Math.max(0.2, 1 + (rule.bossHp || 0)); atk *= 2.1; }
    hp = Math.max(1, Math.round(sat(hp)));
    // now and then a golden foe: just as strong, ten times the gold (its own dice, so the rest of the fight rolls the same)
    var gold = !boss && b.grnd && b.grnd() < GOLDEN ? GOLDEN_X : 1;
    return { golden: gold > 1, mob: mobId, slot: slot, hp: hp, max: hp, atk: sat(atk), spd: M.spd, t: M.spd * (0.4 + 0.6 * b.rnd()), back: !!M.back, boss: !!boss,
      slam: boss ? 8 : 0, alive: true, gold: Math.max(1, Math.round(sat(2 * GS(n) * M.hp * (boss ? 15 : 1) * gold))) };
  }
  function spawn(b) {
    b.idleTicks = 0;
    var reg = b.place.region, last = b.wave === b.waves - 1, bossWave = b.bossFloor && last;
    var list = [];
    var pick = function () { return b.season && b.rnd() < 0.4 ? b.season.mob : reg.foes[Math.floor(b.rnd() * reg.foes.length)]; };
    if (b.mods.single && !bossWave) list.push(pick());
    else {
      var cnt = bossWave ? 1 : 2 + (b.place.f >= 4 ? 1 : 0) + (b.place.f >= 8 || reg.endless || b.place.expedition ? 1 : 0);
      for (var i = 0; i < cnt; i++) list.push(pick());
    }
    b.F = [];
    if (bossWave) { b.F.push(makeFoe(b, b.place.bossMob || reg.boss, 0, true)); }
    list.forEach(function (m) { b.F.push(makeFoe(b, m, b.F.length, false)); });
    b.ev.push({ k: 'wave', wave: b.wave, boss: bossWave, golden: b.F.filter(function (x) { return x.golden; }).length });
  }
  // what the party's kills pay: the shared bonuses once, plus every member's own charm and talent, plus the season's region
  function battleGold(d, b) {
    if (!b.H.length) return b.season ? 1.25 : 1;
    var g = b.H[0].gold; for (var i = 1; i < b.H.length; i++) g += ownGold(d, b.H[i].id) * globalMul(d);
    return g * (b.goldX || 1) * (b.season ? 1.25 : 1);
  }
  function ownGold(d, id) {
    var c = d.heroes[id] && d.heroes[id].g ? d.heroes[id].g.c : null, gf = giftOf(d, id);
    return (HERO[id].p.gold || 0) * giftGrowth(d, id) + (c && c.k === 'gold' ? c.v : 0) + (gf && giftMods(gf).gold || 0);
  }
  // opts: { daily: { key, i, ri, rule }, week: weekRule(...), season: seasonAt(...), at: ms }
  function createBattle(d, n, opts) {
    opts = opts || {};
    var ids = party(d), dl = opts.daily, at = opts.at != null ? opts.at : nowMs();
    var wk = opts.week || weekRule(at), se = opts.season || seasonAt(at);
    var mods = {}; addMods(mods, wk.m); if (dl) addMods(mods, dl.rule.m);
    var gx = 1 + (dl && dl.rule.m.gold || 0); if (gx > 1) mods.gold -= gx - 1;   // "2x gold" doubles what falls, whatever the pouches add
    var pl = place(n);
    if (!dl && pl.route) addMods(mods, pl.route.m);
    var rule = { m: mods };
    if (dl) { pl = { n: n, ri: dl.ri, f: dl.i + 1, region: D.REGIONS[dl.ri], boss: dl.i === 4, bossMob: D.REGIONS[dl.ri].boss }; }
    // the season's region: seasonal guests among the foes and the season's own boss
    var inSeason = !dl && !pl.endless && pl.oi === se.oi;
    if (inSeason) { pl = Object.assign({}, pl, { season: se }); if (pl.boss) pl.bossMob = se.boss; }
    var seed = hash('b', d.att = (d.att | 0) + 1, n, dl ? dl.key : '');
    var b = { n: n, place: pl, mode: dl ? 'daily' : 'farm', daily: dl || null, rule: dl ? dl.rule : null, mods: mods, week: wk, season: inSeason ? se : null, seed: seed, rnd: rng(seed), grnd: rng(hash('golden', seed)),
      wave: 0, waves: pl.boss ? 3 : 3, bossFloor: pl.boss, phase: 'enter', pt: 0, time: 0, ev: [], done: null,
      H: [], F: [], songT: 0, songV: 0, sureT: 0, tideT: 0, tideV: 0, growT: 0, growV: 0, liftT: 0, liftV: 0, revUsed: false, gold: 0, kills: 0, luck: d.camp.luck | 0, loot: [] };
    b.ip = itemPowerMul(d);
    if (dl) b.waves = dl.i === 4 ? 2 : 2;
    // the remembered road: after a trip home, stages up to 60% of the all-time record go by in a single wave
    else if (quickRoad(d, n)) { b.waves = 1; b.quick = true; }
    ids.forEach(function (id, i) {
      var s = heroStats(d, id, ids, rule);
      s.slot = i; s.max = s.hp; s.alive = true; s.t = s.spd * (0.3 + 0.5 * b.rnd()); s.cdMax = s.sigCd * s.cdMul; s.cd = s.cdMax * (0.4 + 0.4 * b.rnd());
      s.shieldT = 0; b.H.push(s);
    });
    b.slow = b.H.length ? b.H[0].slow : 0;
    if (gx > 1) b.goldX = gx;
    b.goldMul = battleGold(d, b);
    b.swift = mods.swift || 0;
    spawn(b);
    return b;
  }
  function alive(list) { return list.filter(function (x) { return x.alive; }); }
  function frontFoe(b) { for (var i = 0; i < b.F.length; i++) if (b.F[i].alive) return b.F[i]; return null; }
  function weakFoe(b) { var w = null; b.F.forEach(function (f) { if (f.alive && (!w || f.hp < w.hp)) w = f; }); return w; }
  function heroTarget(b, back) {
    var a = alive(b.H); if (!a.length) return null;
    for (var j = 0; j < a.length; j++) if (a[j].tauntT > 0) return a[j];
    if (back) { var half = a.slice(Math.floor(a.length / 2)); return half[Math.floor(b.rnd() * half.length)]; }
    for (var i = 0; i < a.length; i++) if (a[i].role === 'tank') return a[i];
    return a[0];
  }
  function hurtFoe(b, h, f, mult, skill) {
    if (!f || !f.alive) return;
    var dmg = h.atk * mult * (1 + (b.songT > 0 ? b.songV : 0)) * (1 + h.rangedDmg) * (skill ? 1 + h.skillDmg : 1);
    if (!skill && h.role === 'ranger' && f.exposeT > 0) { dmg *= 1.2; f.exposeT = 0; b.ev.push({ k: 'combo', tactic: 'sightHit', from: h.slot, i: f.slot }); }
    if (h.execute && f.hp < f.max * 0.5) dmg *= 1 + h.execute;
    if (f.markT > 0) dmg *= 1 + f.markV;
    var crit = b.sureT > 0 || b.rnd() < h.crit; if (crit) dmg *= h.cmul;
    dealRaw(b, h, f, dmg, crit);
  }
  function dealRaw(b, h, f, dmg, crit) {
    if (!f || !f.alive) return;
    dmg = Math.max(1, Math.round(sat(dmg)));
    b.idleTicks = 0;
    f.hp -= dmg;
    b.ev.push({ k: 'hit', side: 'f', i: f.slot, v: dmg, crit: !!crit, from: h.slot });
    if (f.hp <= 0) {
      f.hp = 0; f.alive = false;
      var g = Math.max(1, Math.round(sat(f.gold * b.goldMul * (b.tideT > 0 ? b.tideV : 1))));
      b.gold = sat(b.gold + g); b.kills++;
      b.ev.push({ k: 'kill', i: f.slot, from: h.slot, mob: f.mob, boss: f.boss, golden: f.golden, gold: g, ri: b.place.ri, daily: b.mode === 'daily' });
    }
  }
  function healHero(b, h, t, amt) {
    if (!t || !t.alive) return;
    var v = Math.round(Math.min(amt, t.max - t.hp)); if (v <= 0) return;
    t.hp += v; b.ev.push({ k: 'heal', i: t.slot, v: v, from: h.slot });
  }
  function hurtHero(b, f, h, mult) {
    if (!h || !h.alive) return;
    var dmg = f.atk * mult * (60 / (60 + h.def)) * h.dmgTaken * (h.shieldT > 0 || h.oakT > 0 || h.giantT > 0 ? 0.5 : 1);
    dmg = Math.max(1, Math.round(sat(dmg)));
    if (h.oakT > 0) h.oakStore = sat((h.oakStore || 0) + dmg);
    h.hp -= dmg;
    if (b.guardT > 0 && h.hp < 1) h.hp = 1;      // under the rainbow nobody falls
    b.ev.push({ k: 'hit', side: 'h', i: h.slot, v: dmg, from: f.slot });
    if (h.tauntT > 0 && h.reflV) dealRaw(b, h, f, dmg * h.reflV + h.atk * 0.3 * h.reflV, false);
    if (h.hp <= 0) {
      h.hp = 0; h.alive = false; b.ev.push({ k: 'down', i: h.slot });
      if (!b.revUsed) {
        var r = null; b.H.forEach(function (x) { if (x.alive && x.revive) r = x; });
        if (r) { b.revUsed = true; h.alive = true; h.hp = Math.round(h.max * r.revive); b.ev.push({ k: 'revive', i: h.slot, from: r.slot }); }
      }
    }
  }
  function injured(b, below) { var w = null; b.H.forEach(function (x) { if (x.alive && x.hp < x.max * below && (!w || x.hp / x.max < w.hp / w.max)) w = x; }); return w; }
  // ---------------------------------------------------------------- signature skills
  // Every companion has a skill of their own. Its rank comes from stars: 1 to start, 2 at 3 stars, 3 at 5, 4 at 8,
  // then one more every 4 stars, forever. Counts and lengths grow to a sensible size; power (p) keeps growing.
  function sigRank(st) { st = Math.max(1, Math.floor(+st || 1)); return st < 3 ? 1 : st < 5 ? 2 : st < 8 ? 3 : 4 + Math.floor((st - 8) / 4); }
  function nextRankStar(st) { st = Math.max(1, Math.floor(+st || 1)); return st < 3 ? 3 : st < 5 ? 5 : st < 8 ? 8 : 8 + 4 * (Math.floor((st - 8) / 4) + 1); }
  function sigInfo(k, r) {
    r = Math.max(1, Math.min(BIG, Math.floor(+r || 1)));
    var p = sat(1 + 0.25 * (r - 1)), m = function (v, cap) { return Math.min(cap, v); };
    switch (k) {
      case 'bulwark': return { a: m(3 + r, 12), b: m(5 * r, 60), p: p };
      case 'rush': return { a: m(2 + r, 12), p: p };
      case 'volley': return { a: m(3 + r, 14), p: p };
      case 'picnic': return { b: m(10 * r, 80), p: p };
      case 'song': return { a: m(20 + 10 * r, 150), p: p };
      case 'dusk': return { b: m(10 * r, 60), p: p };
      case 'tide': return { a: m(1 + 0.5 * r, 5), p: p };
      case 'pin': return { a: m(1.5 + r, 8), p: p };
      case 'rain': return { b: m(20 + 10 * r, 100), p: p };
      case 'anchor': return { a: m(3 + r, 10), b: m(30 * r, 300), p: p };
      case 'meteor': return { a: m(3 + r, 14), p: p };
      case 'still': return { a: m(2 + r, 9), p: p };
      case 'firefly': return { a: m(2.5 + 0.5 * r, 8), p: p };
      case 'riptide': return { a: m(1 + 0.5 * r, 4), p: p };
      case 'grow': return { a: m(1 + r, 8), p: p };
      case 'sunburst': return { a: m(3 + r, 12), p: p };
      case 'mirror': return { a: m(2 + r, 10), p: p };
      case 'lift': return { a: m(20 + 10 * r, 120), p: p };
      case 'quake': return { a: m(1 + 0.5 * r, 5), p: p };
      case 'edge': return { b: m(20 + 5 * r, 60), p: p };
      // fused companions
      case 'oakwall': return { a: m(3.5 + 0.5 * r, 8), b: m(100 + 50 * r, 600), p: p };
      case 'treasure': return { a: m(1 + 0.5 * r, 6), p: p };
      case 'daybreak': return { a: m(1 + Math.ceil(r / 2), 6), p: p };
      case 'encore': return { a: m(15 + 5 * r, 60), p: p };
      case 'galaxy': return { a: m(2 + 0.5 * r, 6), b: m(4 + r, 14), p: p };
      case 'solar': return { a: m(5 + r, 12), p: p };
      case 'golem': return { a: m(6 + r, 14), b: m(2 + r, 10), p: p };
      case 'avalanche': return { a: m(2 + 0.5 * r, 6), p: p };
      case 'rainbow': return { a: m(3 + 0.5 * r, 7), p: p };
      case 'mirrorblade': return { a: m(6 + r, 14), b: m(50 + 10 * r, 130), p: p };
    }
    return { p: p };
  }
  function anyFoe(b) { var a = alive(b.F); return a.length ? a[Math.floor(b.rnd() * a.length)] : null; }
  function useSkill(b, h) {
    var k = h.sig, x = sigInfo(k, h.sr), p = x.p, heal = h.atk * h.heal * p;
    var needFoe = k !== 'rain' && k !== 'grow' && k !== 'rainbow';
    if (needFoe && !frontFoe(b)) return false;
    var i, f;
    switch (k) {
      case 'bulwark': alive(b.H).forEach(function (o) { o.shieldT = Math.max(o.shieldT, x.a); healHero(b, h, o, o.max * x.b / 100); }); break;
      case 'rush': for (i = 0; i < x.a; i++) hurtFoe(b, h, frontFoe(b), 1.0 * p, true); break;
      case 'volley': for (i = 0; i < x.a; i++) hurtFoe(b, h, anyFoe(b), 0.8 * p, true); break;
      case 'picnic': alive(b.H).forEach(function (o) { healHero(b, h, o, heal * 1.5); }); b.songV = b.songT > 0 ? Math.max(b.songV, x.b / 100) : x.b / 100; b.songT = Math.max(b.songT, 4); break;
      case 'song': b.songV = b.songT > 0 ? Math.max(b.songV, x.a / 100) : x.a / 100; b.songT = 6; break;
      case 'dusk': alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 1.8 * p, true); if (o.alive) { o.markT = 5; o.markV = x.b / 100; } }); break;
      case 'tide': b.tideT = 6; b.tideV = Math.max(b.tideV, x.a); alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 1.2 * p, true); }); break;
      case 'pin': f = weakFoe(b); hurtFoe(b, h, f, 2 * p, true); if (f && f.alive) f.stunT = Math.max(f.stunT || 0, f.boss ? x.a / 2 : x.a); break;
      case 'rain':
        var down = null; b.H.forEach(function (o) { if (!o.alive && !down) down = o; });
        if (down) { down.alive = true; down.hp = Math.max(1, Math.round(down.max * Math.min(1, x.b / 100))); b.ev.push({ k: 'revive', i: down.slot, from: h.slot }); }
        else { if (!injured(b, 0.85)) return false; alive(b.H).forEach(function (o) { healHero(b, h, o, heal * 1.3); }); }
        break;
      case 'anchor': h.tauntT = x.a; h.reflV = x.b / 100 * p; h.shieldT = Math.max(h.shieldT, 2); break;
      case 'meteor': for (i = 0; i < x.a; i++) hurtFoe(b, h, anyFoe(b), 1.3 * p, true); break;
      case 'still': b.H.forEach(function (o) { if (o !== h && o.alive) o.cd = Math.max(0.2, o.cd - x.a); }); break;
      case 'firefly': b.sureT = Math.max(b.sureT, x.a); break;
      case 'riptide': alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 1.4 * p, true); if (o.alive) o.t += x.a; }); break;
      case 'grow': if (!injured(b, 0.9)) return false; b.growV = x.a / 100; b.growT = 5; break;
      case 'sunburst': hurtFoe(b, h, frontFoe(b), x.a * p, true); break;
      case 'mirror':
        alive(b.H).forEach(function (o) { healHero(b, h, o, heal); });
        var w = injured(b, 1.01) || alive(b.H)[0]; if (w) { w.shieldT = Math.max(w.shieldT, x.a); healHero(b, h, w, heal); }
        break;
      case 'lift': b.liftT = 6; b.liftV = x.a / 100; break;
      case 'quake': alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 1.0 * p, true); if (o.alive) o.stunT = Math.max(o.stunT || 0, o.boss ? x.a / 2 : x.a); }); break;
      case 'edge':
        f = weakFoe(b);
        if (f && !f.boss && f.hp < f.max * x.b / 100) dealRaw(b, h, f, f.hp, true);
        else hurtFoe(b, h, f, 3 * p, true);
        break;
      // ---- fused companions: each one changes how the fight goes for a few seconds
      case 'oakwall': h.oakT = x.a; h.oakStore = 0; h.tauntT = Math.max(h.tauntT || 0, x.a); h.reflV = 0; break;
      case 'treasure':
        alive(b.F).forEach(function (o) {
          var g = Math.max(1, Math.round(sat(o.gold * x.a * b.goldMul)));
          b.gold = sat(b.gold + g); b.ev.push({ k: 'spill', i: o.slot, v: g });
          hurtFoe(b, h, o, 2 * p, true);
        });
        break;
      case 'daybreak':
        var sure = b.sureT; b.sureT = 1;
        alive(b.H).forEach(function (o) {
          for (var n = 0; n < x.a; n++) { var tg = o.ranged ? weakFoe(b) : frontFoe(b); if (!tg) break; if (!n) b.ev.push({ k: 'act', side: 'h', i: o.slot, kind: o.ranged ? 'shot' : 'melee', to: tg.slot }); hurtFoe(b, o, tg, (o === h ? 1.6 : 1.2) * p, true); }
        });
        b.sureT = sure; break;
      case 'encore':
        b.songV = b.songT > 0 ? Math.max(b.songV, x.a / 100) : x.a / 100; b.songT = Math.max(b.songT, 6);
        alive(b.H).forEach(function (o) { if (o !== h && o.sig !== 'encore') useSkill(b, o); });
        break;
      case 'galaxy':
        alive(b.F).forEach(function (o) { o.stunT = Math.max(o.stunT || 0, o.boss ? x.a / 2 : x.a); });
        b.freezeT = x.a;
        for (i = 0; i < x.b; i++) hurtFoe(b, h, anyFoe(b), 1.5 * p, true);
        break;
      case 'solar': b.sunT = x.a; b.sunN = 1; b.sunBy = h.slot; b.sunV = 1.1 * p; break;
      case 'golem': h.giantT = x.a; h.giantV = x.b / 100; h.t = Math.min(h.t, 0.4); break;
      case 'avalanche':
        alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 1.6 * p, true); if (o.alive) { var st = o.boss ? x.a / 2 : x.a; o.stunT = Math.max(o.stunT || 0, st); o.markT = Math.max(o.markT || 0, st); o.markV = Math.max(o.markV || 0, 1); } });
        break;
      case 'rainbow':
        var lifted = false; b.H.forEach(function (o) { if (!o.alive) { lifted = true; o.alive = true; o.hp = Math.max(1, Math.round(o.max * 0.6)); b.ev.push({ k: 'revive', i: o.slot, from: h.slot }); } });
        if (!lifted && !injured(b, 0.8)) return false;
        alive(b.H).forEach(function (o) { healHero(b, h, o, heal * 1.6); }); b.guardT = Math.max(b.guardT || 0, x.a);
        break;
      case 'mirrorblade': h.cloneT = x.a; h.cloneV = x.b / 100 * p; break;
      default: return false;
    }
    tacticalSkill(b, h);
    b.ev.push({ k: 'skill', i: h.slot, role: h.role, sig: k, id: h.id, r: h.sr });
    return true;
  }
  function heroAct(b, h) {
    if (h.role === 'healer') { var t = injured(b, 0.9); if (t) { healHero(b, h, t, h.atk * 2 * h.heal); b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: 'heal', to: t.slot }); return; } }
    var times = 1 + (h.echo && b.rnd() < h.echo ? 1 : 0);
    for (var n = 0; n < times; n++) {
      if (h.role === 'mage') { b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: 'magic' }); alive(b.F).forEach(function (f) { hurtFoe(b, h, f, 1, false); }); }
      else {
        var exposed = h.role === 'ranger' ? b.F.filter(function (x) { return x.alive && x.exposeT > 0; })[0] : null;
        var f = exposed || (h.role === 'ranger' ? weakFoe(b) : frontFoe(b)); if (!f) return;
        b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: h.ranged ? 'shot' : 'melee', to: f.slot });
        if (h.giantT > 0) { alive(b.F).forEach(function (o) { hurtFoe(b, h, o, 2.4, false); }); b.ev.push({ k: 'smash', i: h.slot }); }
        else hurtFoe(b, h, f, 1, false);
        if (h.cloneT > 0) for (var cl = 0; cl < 2; cl++) { var ct = f.alive ? f : frontFoe(b); if (!ct) break; b.ev.push({ k: 'clone', i: h.slot, n: cl, to: ct.slot }); hurtFoe(b, h, ct, h.cloneV, false); }
      }
    }
  }
  function tick(b) {
    if (b.done) return;
    b.time += T;
    var sp = T * (1 + b.swift);
    if (b.phase === 'enter') { b.pt += T; if (b.pt >= 0.9) { b.phase = 'fight'; b.pt = 0; } return; }
    if (b.phase === 'between') { b.pt += T; if (b.pt >= 1) { b.wave++; spawn(b); b.phase = 'enter'; b.pt = 0; } return; }
    if (b.phase === 'chest') { b.pt += T; if (b.pt >= 1.6) b.done = 'clear'; return; }
    if (b.phase === 'wipe') { b.pt += T; if (b.pt >= 1.8) b.done = 'wipe'; return; }
    b.idleTicks++;
    b.F.forEach(function (x) { if (x.exposeT > 0) x.exposeT = Math.max(0, x.exposeT - sp); });
    if (b.songT > 0) b.songT -= sp;
    if (b.sureT > 0) b.sureT -= sp;
    if (b.tideT > 0) b.tideT -= sp;
    if (b.growT > 0) b.growT -= sp;
    if (b.liftT > 0) b.liftT -= sp;
    if (b.guardT > 0) b.guardT -= sp;
    if (b.freezeT > 0) b.freezeT -= sp;
    if (b.sunT > 0) {
      b.sunT -= sp; b.sunN -= sp;
      var sun = b.H[b.sunBy];
      if (b.sunT <= 0) { alive(b.F).forEach(function (o) { hurtFoe(b, sun, o, b.sunV * 3, true); }); b.ev.push({ k: 'sunset' }); }
      else if (b.sunN <= 0) { b.sunN += 1; alive(b.F).forEach(function (o) { hurtFoe(b, sun, o, b.sunV, true); }); }
    }
    var i, h, f, lift = b.liftT > 0 ? 1 + b.liftV : 1, grow = b.growT > 0 ? b.growV : 0;
    for (i = 0; i < b.H.length; i++) {
      h = b.H[i]; if (!h.alive) continue;
      var rg = (h.regen || 0) + grow + (h.giantT > 0 ? h.giantV : 0);
      if (rg && h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * rg * sp);
      if (h.shieldT > 0) h.shieldT -= sp;
      if (h.tauntT > 0) h.tauntT -= sp;
      if (h.giantT > 0) h.giantT -= sp;
      if (h.cloneT > 0) h.cloneT -= sp;
      if (h.oakT > 0) { h.oakT -= sp; if (h.oakT <= 0) { var ow = sigInfo('oakwall', h.sr), store = h.oakStore * ow.b / 100; h.oakStore = 0; b.ev.push({ k: 'oakburst', i: h.slot }); alive(b.F).forEach(function (o) { dealRaw(b, h, o, store + h.atk * 1.5 * ow.p, false); }); } }
      h.cd -= sp; if (h.cd <= 0 && useSkill(b, h)) h.cd = h.cdMax;
      h.t -= sp * lift; if (h.t <= 0) { heroAct(b, h); h.t += h.spd; }
      if (!frontFoe(b)) break;
    }
    for (i = 0; i < b.F.length; i++) {
      f = b.F[i]; if (!f.alive) continue;
      if (f.markT > 0) f.markT -= sp;
      if (f.stunT > 0) { f.stunT -= sp; continue; }
      f.t -= sp * (1 - b.slow);
      if (f.t <= 0) { var tg = heroTarget(b, f.back); if (tg) { b.ev.push({ k: 'act', side: 'f', i: f.slot, to: tg.slot }); hurtHero(b, f, tg, 1); } f.t += f.spd; }
      if (f.boss) { f.slam -= sp; if (f.slam <= 0) { f.slam = 8; b.ev.push({ k: 'slam', i: f.slot }); alive(b.H).forEach(function (x) { hurtHero(b, f, x, 0.7); }); } }
    }
    if (!alive(b.H).length) { b.phase = 'wipe'; b.pt = 0; b.ev.push({ k: 'wipe' }); return; }
    if (!frontFoe(b)) {
      if (b.wave < b.waves - 1) { b.phase = 'between'; b.pt = 0; b.ev.push({ k: 'waveClear', wave: b.wave }); }
      else {
        b.phase = 'chest'; b.pt = 0;
        if (b.mode === 'farm') b.loot = b.bossFloor ? [rollItem(b.rnd, b.n, b.luck, 1, b.ip), rollItem(b.rnd, b.n, b.luck, 0, b.ip)] : b.rnd() < CHEST * (1 + (b.mods.chest || 0)) ? [rollItem(b.rnd, b.n, b.luck, 0, b.ip)] : [];
        b.ev.push({ k: 'floorClear', loot: b.loot });
      }
    }
  }
  // Healers can resume attacking after long gaps. This is only a UI hint.
  function slowFight(b) {
    return b.mode === 'farm' && b.n > 1 && b.phase === 'fight' && b.idleTicks >= Math.round(90 / T);
  }
  // run one battle to its end with nothing shown (tests, the pacing bot, time away)
  function runBattle(b, maxSec) { var lim = Math.round((maxSec || 600) / T); while (!b.done && lim-- > 0) tick(b); if (!b.done) b.done = 'wipe'; return b; }

  // ---------------------------------------------------------------- loot
  // One draw, exactly the historical Legendary bucket. No additional top-tier probability.
  function rarityWeights(n) {
    return n >= 801 ? [0.25, 0.30, 0.25, 0.20] : n >= 501 ? [0.40, 0.35, 0.25, 0] : n >= 201 ? [0.65, 0.35, 0, 0] : [1, 0, 0, 0];
  }
  function rarityChances(n, luck, min) {
    var L = 1 + 0.12 * (luck | 0) + 0.25 * msCount(luck | 0, 5);
    var p4 = (.002 + n * .0001) * L, p3 = (.012 + n * .0004) * L, p2 = (.06 + n * .0012) * L;
    var w = rarityWeights(n), out = [0, 0, 0, 0, 0, 0, 0, 0], top = clamp(p4, 0, 1);
    w.forEach(function (v, i) { out[4 + i] = top * v; });
    var thresholds = [p4 + p3 + p2 + .3, p4 + p3 + p2, p4 + p3, p4];
    for (var r = 0; r < 4; r++) out[r] = clamp(r ? thresholds[r - 1] : 1, 0, 1) - clamp(thresholds[r], 0, 1);
    var floor = clamp(min | 0, 0, 4);  // guarantees may only promote to a legacy rank
    for (r = 0; r < floor; r++) { out[floor] += out[r]; out[r] = 0; }
    return out;
  }
  function rollRarity(rnd, n, luck, min) {
    var L = 1 + 0.12 * (luck | 0) + 0.25 * msCount(luck | 0, 5), x = rnd();
    var p4 = (.002 + n * .0001) * L, p3 = (.012 + n * .0004) * L, p2 = (.06 + n * .0012) * L, p1 = .3;
    var r = x < p4 ? 4 : x < p4 + p3 ? 3 : x < p4 + p3 + p2 ? 2 : x < p4 + p3 + p2 + p1 ? 1 : 0;
    if (r === 4) {
      var w = rarityWeights(n), a = 0, top = clamp(p4, 0, 1);
      for (var i = 0; i < w.length; i++) { a += w[i]; if (x < top * a) { r = 4 + i; break; } }
    }
    var floor = clamp(min | 0, 0, 4);  // guarantees may only promote to a legacy rank
    return Math.max(r, floor);
  }
  function itemPowerMul(d) { var l = d.camp.luck | 0; return (1 + 0.03 * l) * pw(1.1, msCount(l, 5)); }
  function makeItem(d, rnd, n, min) { var it = rollItem(rnd, n, d.camp.luck, min, itemPowerMul(d)); it.id = d.itemN = (d.itemN | 0) + 1; return it; }
  function rollItem(rnd, n, luck, min, ip) {
    var slots = ['w', 'a', 'c'], s = slots[Math.floor(rnd() * 3)], r = rollRarity(rnd, n, luck, min), Rm = D.RARITY[r].m, P = sat(IP(n) * (ip || 1));
    var it = { id: 0, s: s, r: r, l: n };
    if (s === 'w') it.v = Math.round(sat(4 * P * Rm));
    else if (s === 'a') { it.v = Math.round(sat(22 * P * Rm)); it.v2 = Math.round(Math.min(1e6, (2 + n * 0.15) * Rm)); }
    else { it.k = D.CHARM_IDS[Math.floor(rnd() * D.CHARM_IDS.length)]; it.v = Math.round(D.CHARMS[it.k].per * (r + 1) * 100) / 100; it.v2 = Math.round(sat(1.5 * P * Rm)); }
    return it;
  }
  function itemScore(it, role) {
    if (!it) return 0;
    var R = D.ROLES[role];
    if (it.s === 'w') return it.v * R.atk * 10;
    if (it.s === 'a') return it.v * R.hp + it.v2 * 4;
    return it.v2 * R.atk * 10 + it.v * 400 * (D.CHARM_PREF[role] === it.k ? 1.6 : 1);
  }
  function invCap(d) { var l = d.camp.cart | 0; return 30 + 10 * l + 20 * msCount(l, 5); }
  function salvageValue(it) { return { gold: Math.round(sat(6 * IP(it.l) * D.RARITY[it.r].m * D.RARITY[it.r].m)), embers: [0, 0, 0, 1, 3, 6, 10, 16][it.r] }; }
  function salvage(d, itemId) {
    var i = indexOfItem(d, itemId); if (i < 0) return null;
    var it = d.inv.splice(i, 1)[0], v = salvageValue(it);
    d.gold = sat(d.gold + v.gold); d.embers = sat(d.embers + v.embers); return v;
  }
  function indexOfItem(d, id) { for (var i = 0; i < d.inv.length; i++) if (d.inv[i].id === id) return i; return -1; }
  // put a new item in the bag; returns 'bag' or what it was turned into when the bag is full or auto-sell is on
  function gain(d, it) {
    if (it.r > d.rare) d.rare = it.r;
    d.found = (d.found | 0) + 1;
    // Full bags may replace only obsolete, strictly dominated same-kind plain/rare gear.
    // Never displace epic+ pieces or an alternative charm effect, and never equip for the player.
    if (!(d.autoSell && it.r === 0) && d.inv.length >= invCap(d)) {
      var ix = safeBagReplacement(d,it);
      if(ix >= 0){var old=d.inv[ix],v0=salvageValue(old);d.inv[ix]=it;d.gold=sat(d.gold+v0.gold);d.embers=sat(d.embers+v0.embers);return {kept:'bag',salvaged:old,gold:v0.gold,embers:v0.embers};}
    }
    if ((d.autoSell && it.r === 0) || d.inv.length >= invCap(d)) { var v = salvageValue(it); d.gold = sat(d.gold + v.gold); d.embers = sat(d.embers + v.embers); return v; }
    d.inv.push(it); return 'bag';
  }
  function safeBagReplacement(d,it) {
    var ids=Object.keys(d.heroes).filter(function(id){return HERO[id]&&d.heroes[id];});
    var useful=party(d).some(function(id){return itemScore(it,HERO[id].role)>itemScore(d.heroes[id].g[it.s],HERO[id].role);});
    if(!useful)return -1;
    var best=-1;
    d.inv.forEach(function(old,i){
      if(old.s!==it.s||old.r>=3||old.r>it.r||(it.s==='c'&&old.k!==it.k))return;
      if(old.v>it.v||(old.v2||0)>(it.v2||0)||(old.v===it.v&&(old.v2||0)===(it.v2||0)))return;
      // A currently useful reserve, even for a resting companion, is not silently sold.
      if(ids.some(function(id){return itemScore(old,HERO[id].role)>itemScore(d.heroes[id].g[old.s],HERO[id].role);}))return;
      if(best<0||itemScore(old,'tank')<itemScore(d.inv[best],'tank'))best=i;
    });return best;
  }
  function equip(d, heroId, itemId) {
    var me = d.heroes[heroId], i = indexOfItem(d, itemId); if (!me || i < 0) return false;
    var it = d.inv.splice(i, 1)[0], old = me.g[it.s];
    me.g[it.s] = it; if (old) d.inv.push(old);
    return true;
  }
  function unequip(d, heroId, slot) {
    var me = d.heroes[heroId]; if (!me || !me.g[slot]) return false;
    if (d.inv.length >= invCap(d)) return false;
    d.inv.push(me.g[slot]); me.g[slot] = null; return true;
  }
  // Find the best active-party weapon fit using the weapon-sensitive part of real combat power.
  // All weapon attack values are monotone in v. With n seats, the n strongest bag weapons plus
  // the n currently equipped weapons suffice; smaller bag items cannot improve the result.
  function weaponFit(d, keepEveryWeaponStrong) {
    var ids = party(d), n = ids.length, old = ids.map(function (id, i) { return { it: d.heroes[id].g.w, own: i }; });
    var bag = [];
    d.inv.forEach(function (it, i) {
      if (it.s !== 'w' || !(it.v > 0)) return;
      var j = bag.length;
      while (j > 0 && it.v > bag[j - 1].it.v) j--;
      if (j < n) { bag.splice(j, 0, { it: it, inv: i }); if (bag.length > n) bag.pop(); }
    });
    var pool = old.concat(bag), view = Object.assign({}, d), all = view.heroes = Object.assign({}, d.heroes);
    ids.forEach(function (id) { all[id] = Object.assign({}, d.heroes[id], { g: Object.assign({}, d.heroes[id].g) }); });
    var points = ids.map(function (id) {
      return pool.map(function (x) {
        all[id].g.w = x.it;
        var st = heroStats(view, id, ids);
        return sat(st.atk * (1 + st.crit * (st.cmul - 1)) / st.spd * 6);
      });
    });
    var baseline = points.reduce(function (sum, row, i) { return sum + row[i]; }, 0);
    var best = { score: baseline, picks: old.slice(), drops: 0, changes: 0 }, curr = [];
    function visit(i, used, sum, drops, changes) {
      if (i === n) {
        var tie = sum === best.score;
        if (sum > best.score || (tie && (drops < best.drops || (drops === best.drops && changes < best.changes)))) {
          best = { score: sum, picks: curr.slice(), drops: drops, changes: changes };
        }
        return;
      }
      var row = points[i];
      pool.forEach(function (x, j) {
        if ((used & (1 << j)) || (!x.it && x.own !== i)) return; // don't disarm anyone to free a weapon
        if (keepEveryWeaponStrong && old[i].it && x.it.v < old[i].it.v) return;
        curr[i] = x;
        visit(i + 1, used | (1 << j), sum + row[j], drops + (row[j] < row[i] ? 1 : 0), changes + (j !== i ? 1 : 0));
      });
    }
    if (pool.length) visit(0, 0, 0, 0, 0);
    var before = power(d);
    best.picks.forEach(function (x, i) { all[ids[i]].g.w = x.it; });
    var after = power(view), safe = after > before;
    var rows = [];
    if (safe) best.picks.forEach(function (x, i) {
      if (x === old[i]) return;
      rows.push({ hero: ids[i], from: old[i].it, to: x.it, owner: x.own == null ? null : ids[x.own],
        inv: x.inv, down: x.it.v < (old[i].it ? old[i].it.v : 0) });
    });
    return { rows: rows, before: before, after: safe ? after : before, confirm: rows.some(function (x) { return x.down; }) };
  }
  // Take bag items out before returning any replaced gear, so a full bag is safe.
  // Exact references, not ids, also preserve items in old saves that gave two items the same id.
  function applyWeaponFit(d, plan) {
    var taken = new Set(), reused = new Set();
    plan.rows.forEach(function (row) { if (row.inv != null) taken.add(row.inv); else reused.add(row.to); });
    if (taken.size) d.inv = d.inv.filter(function (it, i) { return !taken.has(i); });
    plan.rows.forEach(function (row) { d.heroes[row.hero].g.w = row.to; });
    plan.rows.forEach(function (row) { if (row.from && !reused.has(row.from)) d.inv.push(row.from); });
  }
  // "grow" and "wear the best" never leave the company weaker than before the press (a set trait can be worth more)
  function weakens(d, id, it) {
    var g = d.heroes[id].g, worn = g[it.s], was = power(d); g[it.s] = it;
    var now = power(d); g[it.s] = worn; return now < was;
  }
  // Weapon transfers which weaken one wearer require UI consent; other gear still upgrades front-first.
  function autoEquip(d, allowTradeoff, report) {
    var plan = weaponFit(d), n = 0;
    if (plan.confirm && allowTradeoff !== true) plan = weaponFit(d, true);
    if (plan.rows.length) {
      applyWeaponFit(d, plan); n = plan.rows.length;
      if (report) report.weapon = plan;
    }
    party(d).forEach(function (id) {
      var role = HERO[id].role, me = d.heroes[id];
      ['a', 'c'].forEach(function (s) {
        var best = null, bs = itemScore(me.g[s], role);
        d.inv.forEach(function (it) { if (it.s === s) { var sc = itemScore(it, role); if (sc > bs && !weakens(d, id, it)) { bs = sc; best = it; } } });
        if (best) { equip(d, id, best.id); n++; }
      });
    });
    return n;
  }
  // sells every bag item that is no better than what the party already wears for that slot
  function sellSpare(d) {
    var keep = {}, sold = { gold: 0, embers: 0, n: 0 };
    party(d).forEach(function (id) { var role = HERO[id].role; ['w', 'a', 'c'].forEach(function (s) { keep[s] = Math.min(keep[s] == null ? Infinity : keep[s], itemScore(d.heroes[id].g[s], role)); }); });
    d.inv.slice().forEach(function (it) {
      if (it.r >= 3) return;   // epic and legendary are always kept until sold by hand
      var useful = party(d).some(function (id) { return itemScore(it, HERO[id].role) > itemScore(d.heroes[id].g[it.s], HERO[id].role); });
      if (!useful) { var v = salvage(d, it.id); sold.gold += v.gold; sold.embers += v.embers; sold.n++; }
    });
    return sold;
  }

  // ---------------------------------------------------------------- growth
  function levelCost(d, id) { return levelCostAt(d, id, d.heroes[id].lv); }
  function levelCostAt(d, id, lv) {
    var h = HERO[id];
    return Math.max(1, Math.round(sat(10 * pw(1.14, lv - 1) * (1 + 0.15 * (h.tier - 1)) * campEffect(d, 'drill'))));
  }
  function levelUp(d, id) {
    if (!d.heroes[id]) return false;
    var c = levelCost(d, id); if (d.gold < c) return false;
    d.gold = Math.max(0, d.gold - c); d.heroes[id].lv++; if (d.heroes[id].lv > d.maxLv) d.maxLv = d.heroes[id].lv; return true;
  }
  // spends gold on the party, always lifting whoever is cheapest; returns levels bought
  function train(d, limit) {
    var n = 0, ids = party(d); limit = limit || 200;
    while (n < limit) {
      var best = null, bc = Infinity;
      ids.forEach(function (id) { var c = levelCost(d, id); if (c < bc) { bc = c; best = id; } });
      if (!best || d.gold < bc) break;
      levelUp(d, best); n++;
    }
    return n;
  }
  // Read-only projection of the same cheapest-first purchases as train().
  // Shadow only mutable levels; gear, party and economy inputs remain untouched.
  function trainPreview(d, limit) {
    var ids = party(d), shadow = Object.assign({}, d), counts = {}, n = 0;
    shadow.heroes = Object.assign({}, d.heroes);
    ids.forEach(function (id) { shadow.heroes[id] = Object.assign({}, d.heroes[id]); });
    limit = Math.max(0, Math.min(100000, limit == null ? 100000 : Math.floor(+limit || 0)));
    var before = power(d);
    while (n < limit) {
      var best = null, bc = Infinity;
      ids.forEach(function (id) { var c = levelCost(shadow, id); if (c < bc) { bc = c; best = id; } });
      if (!best || shadow.gold < bc) break;
      levelUp(shadow, best); counts[best] = (counts[best] || 0) + 1; n++;
    }
    var beneficiaries = ids.filter(function (id) { return counts[id]; }).map(function (id) { return { id: id, n: counts[id] }; });
    beneficiaries.sort(function (a, b) { return b.n - a.n || ids.indexOf(a.id) - ids.indexOf(b.id); });
    return { n: n, spent: d.gold - shadow.gold, gold: shadow.gold, before: before, after: power(shadow), heroes: beneficiaries, capped: n === limit && limit > 0 };
  }
  // ---------------------------------------------------------------- stars
  // Every companion carries stars. How high stars may climb grows with the deepest stage ever reached, with no top:
  // 3 to start and one more for every 20 stages. Boss wins lift the party toward that ceiling, companions met later
  // arrive with more stars, and going home lifts the bench too. Each star makes a companion stronger.
  var STAR_STEP = 20, STAR_K = 1.12;
  function starCap(d) { return 3 + Math.floor(Math.max(0, Math.min(BIG, +d.best || 0)) / STAR_STEP); }
  function nextStarAt(d) { return (Math.floor(Math.max(0, +d.best || 0) / STAR_STEP) + 1) * STAR_STEP; }
  function starOf(d, id) { var me = d.heroes[id], h = HERO[id], v = me ? +me.st : 0; return v >= 1 && isFinite(v) ? Math.floor(v) : (h ? h.tier : 1); }
  function starMul(st) { st = Math.max(1, Math.floor(+st || 1)); return st <= 4 ? D.TIERM[st] : sat(D.TIERM[4] * pw(STAR_K, st - 4)); }
  // the first day each new highest star was reached, kept for the records page
  function logTop(d, st, id) { if (!d.topLog) d.topLog = []; d.topLog.push({ st: st, id: id, day: dayKey(new Date(nowMs())) }); if (d.topLog.length > 200) d.topLog.shift(); }
  function joinStar(d, h) { return Math.max(h.tier, starCap(d)); }   // a companion met now arrives at the ceiling
  function raise(d, id, out) {
    var from = starOf(d, id), to = from + 1, top = to > (d.topStar | 0);
    d.heroes[id].st = to; if (top) { d.topStar = to; logTop(d, to, id); }
    out.push({ id: id, from: from, to: to, top: top });
  }
  // a boss win: on a new deepest boss every party member below the ceiling gains a star, on a replay the lowest one does
  function starUps(d, newBest) {
    var cap = starCap(d), out = [];
    var ids = party(d).filter(function (id) { return starOf(d, id) < cap; });
    if (!ids.length) return out;
    if (!newBest) { ids.sort(function (a, b) { return starOf(d, a) - starOf(d, b) || d.order.indexOf(a) - d.order.indexOf(b); }); ids = [ids[0]]; }
    ids.forEach(function (id) { raise(d, id, out); });
    return out;
  }
  // going home: everyone left behind catches up to two stars under the ceiling
  function benchCatchUp(d) {
    var floor = starCap(d) - 2, out = [];
    d.order.forEach(function (id) { if (d.heroes[id] && HERO[id]) while (starOf(d, id) < floor) raise(d, id, out); });
    return out;
  }
  function topStar(d) { var m = 1; Object.keys(d.heroes).forEach(function (id) { if (HERO[id]) m = Math.max(m, starOf(d, id)); }); return m; }

  function joinLevel(d) { var ids = party(d), s = 0; ids.forEach(function (id) { s += d.heroes[id].lv; }); return Math.max(1, Math.round(ids.length ? s / ids.length : 1)); }
  function tokens(d, ri) { return Math.floor((+d.rk[ri] || 0) / 10); }
  // a bond companion waits in a region: reach it, then gather tokens there (1 token per 10 foes)
  function canMeet(d, h) {
    var m = h.meet;
    if (m.t === 'start') return true;
    if (m.t === 'clear') return d.best >= m.n;
    if (m.t === 'bond') return d.best >= D.ORDER.indexOf(m.r) * REGION_FLOORS + 1 && tokens(d, RIDX[m.r]) >= m.need;
    return false;
  }
  function checkJoins(d) {
    var out = [];
    D.HEROES.forEach(function (h) {
      if (d.heroes[h.id] || !canMeet(d, h)) return;
      var st = joinStar(d, h);
      d.heroes[h.id] = { lv: joinLevel(d), st: st, g: { w: null, a: null, c: null } };
      if (st > (d.topStar | 0)) { d.topStar = st; logTop(d, st, h.id); }
      d.order.push(h.id); out.push(h.id);
      if (rng(hash('shiny-join', h.id, Math.floor(+d.created || 0), d.best | 0))() < SHINY_JOIN) setShiny(d, h.id);
      if (d.party.length < seats(d)) d.party.push(h.id);
    });
    return out;
  }
  function ownedCount(d) { return Object.keys(d.heroes).filter(function (id) { return HERO[id] && !HERO[id].mix; }).length; }

  // ---------------------------------------------------------------- bonds, outfits, night (2.2)
  // bond level L needs 30, 300, 3000 stages cleared together, then three times more for each level after that
  function bondNeed(L) { return L <= 0 ? 0 : L <= D.BOND_AT.length ? D.BOND_AT[L - 1] : sat(D.BOND_AT[D.BOND_AT.length - 1] * pw(3, L - D.BOND_AT.length)); }
  function bondLevel(d, id) { var c = d.bond ? +d.bond[id] || 0 : 0, L = 0; while (L < 2000 && c >= bondNeed(L + 1)) L++; return L; }
  function bondMul(d, id) { return 1 + 0.02 * bondLevel(d, id); }
  function addBond(d, ids, amt) {
    var ups = []; if (!d.bond) d.bond = {};
    ids.forEach(function (id) { var a = bondLevel(d, id); d.bond[id] = sat((+d.bond[id] || 0) + amt); var b = bondLevel(d, id); if (b > a) ups.push({ id: id, lv: b, story: b <= D.BOND_AT.length }); });
    return ups;
  }
  // outfits open with trips home; nights open one region at a time, one per trip home, in walking order
  function outfitsOpen(d) { return D.OUTFITS.filter(function (o) { return (d.returns | 0) >= o.need; }); }
  function setFit(d, id, fit) {
    if (!d.heroes[id]) return false; if (!d.fit) d.fit = {};
    if (!fit) { delete d.fit[id]; return true; }
    if (!outfitsOpen(d).some(function (o) { return o.id === fit; })) return false;
    d.fit[id] = fit; return true;
  }
  function nightsOpen(d) { return Math.min(D.ORDER.length, d.returns | 0); }
  function isNight(d, pl) { return !!pl && !pl.endless && d.nightOn !== false && pl.oi < nightsOpen(d); }

  // ---------------------------------------------------------------- camp
  function campDef(id) { for (var i = 0; i < D.CAMP.length; i++) if (D.CAMP[i].id === id) return D.CAMP[i]; return null; }
  // embers for the next level; 0 means there is nothing more to buy (only the two one-time features end)
  function campCost(d, id) {
    var c = campDef(id), l = d.camp[id] | 0; if (!c) return 0;
    if (c.feature) return l >= 1 ? 0 : c.base;
    return Math.max(1, Math.round(sat(c.base * pw(c.grow, l))));
  }
  // what an upgrade does at level l (default: the level owned)
  function campEffect(d, id, l) {
    if (l == null) l = d.camp[id] | 0;
    var five = msCount(l, 5);
    if (id === 'purse') return 0.1 * l + 0.25 * five;                       // extra gold, 0.1 = +10%
    if (id === 'drill') return pw(0.96, l) * pw(0.9, five);                 // growth cost multiplier
    if (id === 'fire') return 8 + 2 * l + 4 * five;                         // hours of full-speed time away
    if (id === 'lantern') return 1 - 0.7 * pw(0.9, l) * pw(0.85, five);     // pace after those hours (0.3 to almost 1)
    if (id === 'cart') return 30 + 10 * l + 20 * five;                      // bag size
    if (id === 'luck') return 0.12 * l + 0.25 * five;                       // better rarity, +0.12 = +12%
    return l;
  }
  function buyCamp(d, id) {
    var c = campCost(d, id); if (!c || d.embers < c) return false;
    d.embers -= c; d.camp[id] = (d.camp[id] | 0) + 1;
    if (id === 'tutor') d.tutor = true;
    return true;
  }
  function capHours(d) { return campEffect(d, 'fire'); }
  function slowRate(d) { return campEffect(d, 'lantern'); }

  // ---------------------------------------------------------------- going home (prestige)
  // From stage 18 on, the company may go home: levels and gold start over, the run starts at stage 1,
  // and they bring back starlight that lifts everyone for good. Companions, gear, camp, embers and records stay.
  // It opens two stages before the first hard wall (the 2-10 boss): a company held there for an hour or two can already
  // come back stronger, instead of having nothing to do but wait.
  var RETURN_AT = 18;
  // starlight grows by gainB for every stage past 20, so each boss further home brings back several times more
  function gainAt(r) { r = Math.floor(+r || 0); return r < RETURN_AT ? 0 : Math.floor(sat(TUNE.gainA * pw(TUNE.gainB, Math.max(0, r - 20)))); }
  function returnPotential(d) { var g = gainAt(d.runBest | 0), w = weekRule(nowMs()).m.star || 0; return g && w ? Math.floor(sat(g * (1 + w))) : g; }
  // Reward the ordinary trip unchanged. If an old/deep first run is far ahead of its
  // camp, soften the excess instead of applying an exponential windfall at once.
  // This is a per-trip budget, not a total cap: it grows with already earned stars.
  // Up to +200% permanent power is unchanged; the excess approaches +400% per trip.
  function returnGain(d) {
    var g = returnPotential(d), star = Math.max(0, +d.star || 0), knee = sat(2 * (star + 1 / TUNE.starK));
    if (g <= knee || !isFinite(knee) || knee <= 0) return g;
    return Math.floor(sat(knee + knee * (1 - Math.exp(-(g - knee) / knee))));
  }
  // how much stronger everyone gets from going home now (1.8 means 80% stronger)
  function homeBoost(d) { var g = returnGain(d); return g ? sat(globalMul(d, g) / globalMul(d)) : 1; }
  function canReturn(d) { return returnGain(d) > 0; }
  function goHome(d, ups, copies) {
    var g = returnGain(d); if (!g) return 0;
    var cp = dropCopies(d, rng(hash('home', d.returns | 0, d.created | 0)), homeCopies(d)); if (copies) cp.forEach(function (x) { copies.push(x); });
    d.star = sat((+d.star || 0) + g); d.returns = (d.returns | 0) + 1;
    d.runBest = 0; d.cur = 1; d.gold = 0;
    Object.keys(d.heroes).forEach(function (id) { if (HERO[id]) d.heroes[id].lv = 1; });
    var up = benchCatchUp(d); if (ups) up.forEach(function (u) { ups.push(u); });
    checkAch(d);
    return g;
  }

  // ---------------------------------------------------------------- synthesis (2.3)
  // Memory copies of a companion drop from bosses (always the first time, now and then after), from time away and trips home.
  // Three copies of the same companion awaken it one more step (no top). Any three copies can be melted into a talent
  // for a companion: the kind is random and the tier climbs step by step, more often when the copies come from
  // companions with strong skills (signature rank from stars, their own talent, their awakening).
  var COPY_BOSS = 0.15, COPY_AWAY_H = 3, SYNTH_N = 3;
  function copiesOf(d, id) { var v = d.copies ? +d.copies[id] : 0; return v > 0 && isFinite(v) ? Math.floor(v) : 0; }
  function awakeOf(d, id) { var v = d.awake ? +d.awake[id] : 0; return v > 0 && isFinite(v) ? Math.floor(v) : 0; }
  function awakeMul(a) { return sat(pw(1.1, Math.max(0, a | 0))); }
  function awakeCost(a) { return sat(3 + 2 * Math.max(0, +a || 0)); }
  function giftOf(d, id) { var g = d.gift && d.gift[id]; return g && D.TALENT[g.k] ? { k: g.k, t: Math.max(0, Math.floor(+g.t || 0)) } : null; }
  function talentMul(t) { t = Math.max(0, Math.floor(+t || 0)); return sat((t + 1) * pw(1.3, t)); }
  function giftMods(g) { var T = D.TALENT[g.k], m = {}, x = talentMul(g.t); for (var k in T.m) m[k] = T.m[k] * x; return m; }
  function giftValue(g) { var T = D.TALENT[g.k], k = Object.keys(T.m)[0]; return Math.round(T.m[k] * talentMul(g.t) * 1000) / 10; }   // shown as a percent
  function ownedIds(d) { return d.order.filter(function (id) { return d.heroes[id] && HERO[id]; }); }
  function addCopies(d, id, n) { if (!d.copies) d.copies = {}; d.copies[id] = sat(copiesOf(d, id) + n); d.copyN = sat((+d.copyN || 0) + n); }
  // n copies to random companions you have, most to the ones in the party. Returns [{id, n}].
  function dropCopies(d, rnd, n) {
    n = Math.max(0, Math.floor(+n || 0)); var ids = ownedIds(d), p = party(d), got = {}, out = [];
    if (!n || !ids.length) return out;
    var each = Math.min(n, 200);
    for (var i = 0; i < each; i++) { var id = p.length && rnd() < 0.7 ? p[Math.floor(rnd() * p.length)] : ids[Math.floor(rnd() * ids.length)]; got[id] = (got[id] || 0) + 1; }
    var rest = n - each; if (rest > 0) { var per = Math.floor(rest / ids.length); ids.forEach(function (id, j) { var v = per + (j < rest - per * ids.length ? 1 : 0); if (v) got[id] = (got[id] || 0) + v; }); }
    Object.keys(got).forEach(function (id) { var before = Math.floor(+d.copyN || 0); addCopies(d, id, got[id]); out.push({ id: id, n: got[id] }); rollShiny(d, id, got[id], before); });
    return out;
  }
  // ---------------------------------------------------------------- sparkle companions and the collection (2.5)
  // A companion can turn up sparkling: 5% when it joins, then 1.5% for each memory copy of it that drops.
  // Sparkle is for good (going home keeps it), shows on the scene and in every portrait, and adds ×1.15 power.
  // 1 = new (not told yet), 2 = told. Each roll has its own dice, so nothing else in the run changes.
  var SHINY_JOIN = 0.05, SHINY_COPY = 0.015, SHINY_X = 1.15;
  function shinyOf(d, id) { return !!(d.shiny && d.shiny[id]); }
  function shinyMul(d, id) { return shinyOf(d, id) ? SHINY_X : 1; }
  function setShiny(d, id) { if (!HERO[id] || shinyOf(d, id)) return false; if (!d.shiny) d.shiny = {}; d.shiny[id] = 1; return true; }
  function rollShiny(d, id, n, seed) {
    if (shinyOf(d, id) || !d.heroes[id]) return false;
    var r = rng(hash('shiny', id, seed)), k = Math.min(60, n | 0);
    for (var i = 0; i < k; i++) if (r() < SHINY_COPY) return setShiny(d, id);
    return false;
  }
  function shinyNew(d) { return Object.keys(d.shiny || {}).filter(function (id) { return d.shiny[id] === 1 && HERO[id]; }); }
  function shinyTold(d, id) { if (d.shiny && d.shiny[id]) d.shiny[id] = 2; }
  function collection(d) {
    var have = ownedCount(d), sh = Object.keys(d.shiny || {}).filter(function (id) { return HERO[id] && !HERO[id].mix && d.heroes[id]; }).length;
    return { have: have, all: D.HEROES.length, shiny: sh };
  }

  // ---------------------------------------------------------------- the camp picture grows (2.5)
  // One more day with the company each calendar day the game is opened; the camp picture grows with those days,
  // with the camp upgrades and with the companions met. Nothing here ends: past what is drawn, the camp level keeps counting.
  function markDay(d, now) {
    var k = dayKey(new Date(now || nowMs()));
    if ((d.lastDay | 0) === k) return false;
    d.lastDay = k; d.days = sat((d.days | 0) + 1); return true;
  }
  function campLevel(d) { var s = 1; for (var k in (d.camp || {})) s += Math.max(0, d.camp[k] | 0); return sat(s + Math.floor((d.days | 0) / 3)); }
  function campLook(d) {
    var c = d.camp || {}, days = d.days | 0;
    return {
      lv: campLevel(d), days: days,
      flowers: Math.min(14, days), trees: Math.min(5, Math.floor(days / 3)), treeH: 1 + Math.min(1.2, Math.log(1 + days) / 4),
      tents: Math.min(5, 1 + Math.floor(ownedCount(d) / 4)), fire: Math.min(6, c.fire | 0), lanterns: Math.min(8, c.lantern | 0),
      cart: c.cart | 0, crates: Math.min(4, Math.floor((c.cart | 0) / 3)), purse: Math.min(5, Math.ceil((c.purse | 0) / 3)),
      flags: Math.min(5, d.returns | 0), sign: !!(c.tutor), bench: !!(c.seat), luck: (c.luck | 0) > 0
    };
  }
  // what the picture adds next, so the player knows what coming back tomorrow does
  function campNext(d) {
    var L = campLook(d);
    if (L.flowers < 14) return { k: 'flower', n: L.flowers + 1 };
    if (L.trees < 5) return { k: 'tree', n: (L.trees + 1) * 3 - L.days };
    return { k: 'lv', n: 3 - L.days % 3 };
  }

  // ---------------------------------------------------------------- coming back: once a day the chest can be taken twice (2.5)
  // Free, no ad: the gold and memory copies of one trip away count twice, once per calendar day, after 30 minutes away.
  var DOUBLE_MIN = 1800;
  function canDouble(d, s, now) { return !!s && s.secs >= DOUBLE_MIN && (s.gold > 0 || (s.copies || []).length > 0) && (d.dbl | 0) !== dayKey(new Date(now || nowMs())); }
  function doubleAway(d, s, now) {
    if (!canDouble(d, s, now)) return null;
    d.dbl = dayKey(new Date(now || nowMs()));
    d.gold = sat(d.gold + Math.max(0, s.gold)); var cn = 0;
    (s.copies || []).forEach(function (x) { if (d.heroes[x.id]) { addCopies(d, x.id, x.n); cn += x.n; } });
    return { gold: Math.max(0, s.gold), copies: cn };
  }
  // CrazyGames build only: after a rewarded ad the same trip counts twice once more (the free daily ×2 is untouched).
  // Same 30-minute floor as the free ×2, once per trip; ad pauses never add away time (away() reads only lastSeen).
  function canDoubleAd(s) { return !!s && !s.adDbl && s.secs >= DOUBLE_MIN && (s.gold > 0 || (s.copies || []).length > 0); }
  function doubleAwayAd(d, s) {
    if (!canDoubleAd(s)) return null;
    s.adDbl = 1;
    d.gold = sat(d.gold + Math.max(0, s.gold)); var cn = 0;
    (s.copies || []).forEach(function (x) { if (d.heroes[x.id]) { addCopies(d, x.id, x.n); cn += x.n; } });
    return { gold: Math.max(0, s.gold), copies: cn };
  }

  function canAwaken(d, id) { return !!(d.heroes[id] && HERO[id]) && copiesOf(d, id) >= awakeCost(awakeOf(d, id)); }
  function awaken(d, id) {
    if (!canAwaken(d, id)) return 0;
    var a = awakeOf(d, id); d.copies[id] = copiesOf(d, id) - awakeCost(a); if (!d.awake) d.awake = {}; d.awake[id] = a + 1;
    return a + 1;
  }
  function skillQuality(d, id) { var g = giftOf(d, id); return (sigRank(starOf(d, id)) - 1) + (g ? g.t + 1 : 0) + 0.5 * awakeOf(d, id); }
  // the chance to climb each tier step, and how likely each kind is, for these three materials
  function synthOdds(d, mats) {
    var q = 0, w = {}; D.TALENTS.forEach(function (t) { w[t.id] = 1; });
    mats.forEach(function (id) { q += skillQuality(d, id); var g = giftOf(d, id); if (g) w[g.k] += 1.5; });
    q = mats.length ? q / mats.length : 0;
    var up = 0.3 + 0.5 * (1 - Math.exp(-q / 5)), tot = 0; for (var k in w) tot += w[k];
    var kinds = {}; for (k in w) kinds[k] = w[k] / tot;
    return { q: q, up: up, kinds: kinds };
  }
  function tierChance(up, t) { return Math.pow(up, t) * (1 - up); }
  function needOf(mats) { var c = {}; mats.forEach(function (id) { c[id] = (c[id] || 0) + 1; }); return c; }
  function canSynth(d, target, mats) {
    if (!target || !d.heroes[target] || !HERO[target] || d.giftWait || !mats || mats.length !== SYNTH_N) return false;
    var c = needOf(mats); for (var id in c) if (!d.heroes[id] || !HERO[id] || copiesOf(d, id) < c[id]) return false;
    return true;
  }
  // the roll comes from the save itself, so closing the page does not change what you get
  function synthesize(d, target, mats) {
    if (!canSynth(d, target, mats)) return null;
    var o = synthOdds(d, mats), rnd = rng(hash('synth', d.synthN | 0, d.created | 0, target)), c = needOf(mats), id;
    for (id in c) d.copies[id] = copiesOf(d, id) - c[id];
    var t = 0; while (t < 1e6 && rnd() < o.up) t++;
    var x = rnd(), acc = 0, kind = D.TALENTS[0].id;
    for (var i = 0; i < D.TALENTS.length; i++) { acc += o.kinds[D.TALENTS[i].id]; if (x < acc) { kind = D.TALENTS[i].id; break; } }
    d.synthN = (d.synthN | 0) + 1; d.bestGift = Math.max(d.bestGift == null ? -1 : d.bestGift, t);
    var res = { id: target, k: kind, t: t }, old = giftOf(d, target);
    if (!d.gift) d.gift = {};
    if (!old) { d.gift[target] = { k: kind, t: t }; res.kept = true; }
    else d.giftWait = res;
    res.old = old;
    return res;
  }
  // with a talent already there, the player picks which one stays
  function keepGift(d, takeNew) {
    var w = d.giftWait; if (!w) return false;
    if (takeNew && d.heroes[w.id]) d.gift[w.id] = { k: w.k, t: w.t };
    d.giftWait = null; return true;
  }
  function homeCopies(d) { return 3 + Math.floor(Math.max(0, Math.min(1e6, +d.runBest || 0)) / 10); }

  // Active-skill forge. Legacy passive talents and their pending claims remain separate.
  function equippedSkill(d, id) {
    var h = HERO[id], s = d.skill && d.skill[id], source = s && HERO[s.source];
    var valid = source && h && !h.mix && !source.mix && source.role === h.role && Number.isInteger(s.rank) && s.rank >= 1 && s.rank <= 1e9;
    return { source: valid ? s.source : id, hero: valid ? source : h, rank: Math.max(sigRank(starOf(d, id)), valid ? s.rank : 1) };
  }
  function canSkillSynth(d, target, mats) {
    if (!HERO[target] || HERO[target].mix || !d.heroes[target] || d.giftWait || !Array.isArray(mats) || mats.length !== 2 || starOf(d, target) >= 1e9) return false;
    var seen = {}, role = HERO[target].role, stars = starOf(d, target);
    return mats.every(function (id) {
      if (id === target || !HERO[id] || HERO[id].mix || !d.heroes[id] || seen[id] || HERO[id].role !== role || starOf(d, id) !== stars || copiesOf(d, id) < 1) return false;
      seen[id] = true; return true;
    });
  }
  function skillRecipe(d, target, mats) {
    return JSON.stringify([target, mats.map(function (id) { var s = equippedSkill(d, id); return [id, starOf(d, id), s.source, s.rank, skillQuality(d, id)]; })]);
  }
  function skillChoices(d, target, mats) {
    if (!canSkillSynth(d, target, mats)) return null;
    var sorted = mats.slice().sort(), rank = 1, choices = [target].concat(sorted).map(function (id) {
      var s = equippedSkill(d, id); rank = Math.max(rank, s.rank); return { source: s.source, rank: s.rank, from: id, bonus: false };
    });
    var rnd = rng(hash('signature-forge-v1', d.created | 0, d.skillSynthN | 0, target, starOf(d, target)));
    var options = D.HEROES.filter(function (h) { return h.role === HERO[target].role && !choices.some(function (c) { return c.source === h.id; }); });
    var up = synthOdds(d, sorted).up, extra = rnd() < up ? 1 : 0;
    // Three-member roles still get a fourth choice: a clearly labelled higher-rank variant.
    var source = options.length ? options[Math.floor(rnd() * options.length)].id : choices[Math.floor(rnd() * choices.length)].source;
    choices.push({ source: source, rank: Math.min(1e9, rank + (options.length ? extra : 1 + extra)), from: null, bonus: true });
    return { target: target, mats: sorted, role: HERO[target].role, stars: starOf(d, target), recipe: skillRecipe(d, target, sorted), serial: d.skillSynthN || 0, choices: choices };
  }
  function prepareSkillSynth(d, target, mats) {
    if (d.skillWait) return d.skillWait;
    var w = skillChoices(d, target, mats); if (!w) return null;
    d.skillWait = w; d.skillRevision = (+d.skillRevision || 0) + 1; return w;
  }
  function cancelSkillSynth(d) { if (!d.skillWait) return false; d.skillWait = null; d.skillRevision = (+d.skillRevision || 0) + 1; return true; }
  function chooseSkill(d, serial, index) {
    var w = d.skillWait;
    if (!w || w.serial !== serial || serial !== (d.skillSynthN || 0) || !Number.isInteger(index) || index < 0 || index > 3 || !canSkillSynth(d, w.target, w.mats)) return false;
    var expected = skillChoices(d, w.target, w.mats);
    if (!expected || JSON.stringify(expected) !== JSON.stringify(w)) return false;
    var choice = w.choices[index];
    w.mats.forEach(function (id) { d.copies[id] = copiesOf(d, id) - 1; });
    if (!d.skill) d.skill = {};
    d.skill[w.target] = { source: choice.source, rank: choice.rank };
    // Exactly one star for the recipient, never a bulk bench catch-up.
    raise(d, w.target, []);
    checkAch(d);
    d.skillSynthN = serial + 1; d.skillWait = null; d.skillRevision = (+d.skillRevision || 0) + 1;
    return true;
  }

  // ---------------------------------------------------------------- fusion (2.7)
  // A pair fuses once both friends are here, each has cleared enough stages with the company, and there are enough memory
  // pieces of either one. Both stay. The new one arrives with the better level of the two and one more star than either,
  // and stands where a friend of the pair stood, wearing that friend's gear. Fused companions grow like everyone else.
  var MIX_X = 1.6;
  function mixPieces(d, m) { return copiesOf(d, m.of[0]) + copiesOf(d, m.of[1]); }
  function mixState(d, id) {
    var m = HERO[id]; if (!m || !m.mix) return null;
    var both = !!(d.heroes[m.of[0]] && d.heroes[m.of[1]]), b0 = d.bond ? +d.bond[m.of[0]] || 0 : 0, b1 = d.bond ? +d.bond[m.of[1]] || 0 : 0;
    var st = { id: id, own: !!d.heroes[id], both: both, need: m.need, bonds: [b0, b1], pieces: mixPieces(d, m), cost: m.pieces };
    st.ready = !st.own && both && b0 >= m.need && b1 >= m.need && st.pieces >= m.pieces;
    return st;
  }
  function mixReady(d) { return D.MIXES.filter(function (m) { return mixState(d, m.id).ready; }).map(function (m) { return m.id; }); }
  // pieces a pair still waits for are kept back from one-tap awakening
  function mixHold(d, id) {
    var hold = 0;
    D.MIXES.forEach(function (m) { if (m.of.indexOf(id) < 0 || d.heroes[m.id] || !d.heroes[m.of[0]] || !d.heroes[m.of[1]]) return; hold = Math.max(hold, m.pieces); });
    return hold;
  }
  function fuse(d, id) {
    var st = mixState(d, id); if (!st || !st.ready) return null;
    var m = HERO[id], a = m.of[0], b = m.of[1], left = m.pieces;
    // take the pieces from whoever has more, one at a time
    while (left > 0) { var from = copiesOf(d, a) >= copiesOf(d, b) ? a : b; d.copies[from] = copiesOf(d, from) - 1; left--; }
    var star = Math.max(starOf(d, a), starOf(d, b)) + 1;
    d.heroes[id] = { lv: Math.max(d.heroes[a].lv, d.heroes[b].lv), st: star, g: { w: null, a: null, c: null } };
    if (star > (d.topStar | 0)) { d.topStar = star; logTop(d, star, id); }
    d.order.push(id);
    var p = party(d).slice(), i = p.indexOf(a) >= 0 ? p.indexOf(a) : p.indexOf(b), out = null;
    if (p.indexOf(a) >= 0 && p.indexOf(b) >= 0) i = HERO[a].role === m.role ? p.indexOf(a) : HERO[b].role === m.role ? p.indexOf(b) : i;
    if (i >= 0) { out = p[i]; p[i] = id; d.party = p; ['w', 'a', 'c'].forEach(function (s) { d.heroes[id].g[s] = d.heroes[out].g[s]; d.heroes[out].g[s] = null; }); }
    else if (p.length < seats(d)) { p.push(id); d.party = p; }
    checkAch(d);
    return { id: id, of: [a, b], out: out, joined: d.party.indexOf(id) >= 0 };
  }

  // ---------------------------------------------------------------- one tap for everything (2.7)
  // The big button does the whole round: better gear on, awakening, camp upgrades with embers, then gold into levels.
  // opt: which parts the player leaves to it (settings). The order of camp buys: the coach, one level of each, the fifth
  // seat, then always the cheapest. Pieces a waiting fusion needs are never spent here.
  function campNextBuy(d) {
    if (campCost(d, 'tutor')) return 'tutor';
    var list = D.CAMP.filter(function (c) { return !c.feature; }), fresh = list.filter(function (c) { return !(d.camp[c.id] | 0); });
    if (!fresh.length && campCost(d, 'seat')) return 'seat';
    return (fresh.length ? fresh : list).sort(function (a, b) { return campCost(d, a.id) - campCost(d, b.id); })[0].id;
  }
  function canAwakenFree(d, id) { return !!d.heroes[id] && copiesOf(d, id) - awakeCost(awakeOf(d, id)) >= mixHold(d, id); }
  function careTodo(d, opt) {
    opt = opt || {}; var out = { gear: 0, awaken: 0, camp: 0 };
    if (opt.gear !== false) {
      var seen = {};
      party(d).forEach(function (id) { ['a', 'c'].forEach(function (s) { var sc = itemScore(d.heroes[id].g[s], HERO[id].role); if (d.inv.some(function (it) { return it.s === s && !seen[it.id] && itemScore(it, HERO[id].role) > sc && !weakens(d, id, it) && (seen[it.id] = 1); })) out.gear++; }); });
      if (d.inv.some(function (it) { return it.s === 'w'; })) out.gear += weaponFit(d, true).rows.length;
    }
    if (opt.awaken !== false) out.awaken = ownedIds(d).filter(function (id) { return canAwakenFree(d, id); }).length;
    if (opt.camp !== false && d.embers >= campCost(d, campNextBuy(d))) out.camp = 1;
    return out;
  }
  function care(d, opt) {
    opt = opt || {}; var r = { gear: 0, awaken: [], camp: [], levels: 0, before: power(d) };
    if (opt.gear !== false) r.gear = autoEquip(d);
    if (opt.awaken !== false) ownedIds(d).forEach(function (id) { var n = 0; while (canAwakenFree(d, id) && n < 200) { awaken(d, id); n++; } if (n) r.awaken.push({ id: id, n: awakeOf(d, id) }); });
    if (opt.camp !== false) for (var i = 0; i < 300; i++) { var c = campNextBuy(d); if (!buyCamp(d, c)) break; r.camp.push(c); }
    r.levels = train(d, 100000); r.after = power(d);
    return r;
  }
  // the strongest line-up that still has a guard in front and a healer behind when there is one
  function bestParty(d) {
    var ids = ownedIds(d), n = Math.min(seats(d), ids.length), solo = {};
    ids.forEach(function (id) { solo[id] = power(d, [id]); });
    var by = ids.slice().sort(function (a, b) { return solo[b] - solo[a]; }), pick = [];
    ['tank', 'healer'].forEach(function (r) { var x = by.filter(function (id) { return HERO[id].role === r; })[0]; if (x && pick.length < n) pick.push(x); });
    by.forEach(function (id) { if (pick.length < n && pick.indexOf(id) < 0) pick.push(id); });
    // swap in anyone who raises the whole team's power (pairs and origins count here)
    for (var round = 0; round < 3; round++) {
      var best = power(d, pick), done = true;
      for (var i = 0; i < pick.length; i++) by.forEach(function (id) {
        if (pick.indexOf(id) >= 0) return;
        var t = pick.slice(); t[i] = id;
        if (!t.some(function (x) { return HERO[x].role === 'tank'; }) && pick.some(function (x) { return HERO[x].role === 'tank'; })) return;
        if (!t.some(function (x) { return HERO[x].role === 'healer'; }) && pick.some(function (x) { return HERO[x].role === 'healer'; })) return;
        var v = power(d, t); if (v > best * 1.0001) { best = v; pick = t; done = false; }
      });
      if (done) break;
    }
    var line = { tank: 0, warrior: 1, bard: 2, ranger: 3, mage: 4, healer: 5 };
    return pick.sort(function (a, b) { return line[HERO[a].role] - line[HERO[b].role] || solo[b] - solo[a]; });
  }

  // ---------------------------------------------------------------- records
  function statOf(d, s) {
    if (s === 'heroes') return ownedCount(d);
    return Math.floor(+d[s] || 0);
  }
  function checkAch(d) {
    var out = [];
    D.ACH.forEach(function (a) { if (!d.ach[a.id] && statOf(d, a.stat) >= a.need) { d.ach[a.id] = 1; d.embers += a.e; out.push(a); } });
    return out;
  }

  // ---------------------------------------------------------------- daily dungeon
  function dayKey(date) { date = date || new Date(); return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate(); }
  function dailyPlan(key, d) {
    var s = hash('daily', key), reach = Math.max(1, Math.min(D.ORDER.length, Math.floor(d.best / 10) + 1));
    var ri = RIDX[D.ORDER[s % reach]], rule = D.DAILY_RULES[(s >>> 8) % D.DAILY_RULES.length];
    var base = Math.max(1, (d.runBest | 0) - 3);
    return { key: key, ri: ri, rule: rule, base: base };
  }

  // ---------------------------------------------------------------- the running game
  // G holds one save d and the battle in progress. step() is all the page and the time-away code call.
  // opt.at fixes the date the battles use (time away plays on the day the company comes back)
  function session(d, opt) { var G = { d: d, b: null, acc: 0, ev: [], quiet: false, retry: 0, retryN: 0, trainAcc: 0, log: [], boostT: 0, stuck: 0, at: opt && opt.at != null ? opt.at : null }; begin(G, clamp(d.cur | 0, 1, maxFloor(d))); return G; }
  // the golden ember: tapping it doubles gold for a while; missing it costs nothing
  function boost(G, sec) { G.boostT = Math.max(G.boostT, sec || 30); }
  function begin(G, n, daily) {
    var d = G.d;
    if (!daily) d.cur = n;
    G.b = createBattle(d, n, { daily: daily || null, at: G.at != null ? G.at : undefined });
    if (!G.quiet) push(G, G.b.ev); G.b.ev = [];
  }
  function push(G, evs) { for (var i = 0; i < evs.length; i++) G.ev.push(evs[i]); if (G.ev.length > 400) G.ev.splice(0, G.ev.length - 400); }
  var LOUD = { hit: 1, heal: 1, act: 1, skill: 1, kill: 1, slam: 1, down: 1, revive: 1, wave: 1, waveClear: 1, floorClear: 1 };
  // quiet play (time away) keeps only the events a summary needs, so hours of play stay small in memory
  function note(G, e) { if (!G.quiet) G.ev.push(e); else if (LOUD[e.k]) return; G.log.push(e); }
  function applyEvents(G) {
    var b = G.b, d = G.d;
    for (var i = 0; i < b.ev.length; i++) {
      var e = b.ev[i]; e.b = b;
      if (e.k === 'kill') {
        if (G.boostT > 0) { e.gold = sat(e.gold * 2); e.boost = 1; }
        d.gold = sat(d.gold + e.gold); d.kills++; d.mobs[e.mob] = (d.mobs[e.mob] | 0) + 1;
        if (!e.daily) d.rk[e.ri] = (+d.rk[e.ri] || 0) + 1;
      } else if (e.k === 'spill') {
        if (G.boostT > 0) e.v = sat(e.v * 2);
        d.gold = sat(d.gold + e.v);   // the Treasure Ship's gold is kept like any other
      }
    }
    if (!G.quiet) push(G, b.ev);
    b.ev = [];
  }
  function settleClear(G) {
    // A chest is an earned victory, even when a menu replaces this battle before its animation ends.
    if (G.b && G.b.phase === 'chest' && !G.b.done) { G.b.done = 'clear'; finish(G); }
  }
  function startDaily(G, key) {
    settleClear(G);
    var plan = dailyPlan(key || dayKey(), G.d);
    G.dailyRun = plan; G.retry = 0; G.retryN = 0;
    begin(G, plan.base, { key: plan.key, i: 0, ri: plan.ri, rule: plan.rule });
  }
  function leaveDaily(G) { settleClear(G); G.dailyRun = null; begin(G, clamp(G.d.cur, 1, maxFloor(G.d))); }
  function setFloor(G, n) { settleClear(G); G.dailyRun = null; G.retry = 0; G.retryN = 0; begin(G, clamp(n, 1, maxFloor(G.d))); }
  function finish(G) {
    var b = G.b, d = G.d, n = b.n;
    if (b.mode === 'daily') {
      var key = b.daily.key, rec = d.daily[key] || (d.daily[key] = { best: 0, done: 0 });
      if (b.done === 'clear') {
        rec.best = Math.max(rec.best, b.daily.i + 1);
        if (b.daily.i < 4) { var p = G.dailyRun; begin(G, p.base + b.daily.i + 1, { key: key, i: b.daily.i + 1, ri: p.ri, rule: p.rule }); return; }
        var first = !rec.done; rec.done = 1;
        var rw = { embers: 0, item: null };
        if (first) { d.embers += 3; d.dailies = (d.dailies | 0) + 1; rw.embers = 3; var it = makeItem(d, b.rnd, n, 2); rw.item = it; rw.kept = gain(d, it); }
        note(G, { k: 'dailyDone', first: first, reward: rw });
      } else note(G, { k: 'dailyEnd', reached: b.daily.i });
      trimDaily(d);
      checkAch(d).forEach(function (a) { note(G, { k: 'ach', id: a.id }); });
      G.dailyRun = null; begin(G, clamp(d.cur, 1, maxFloor(d))); return;
    }
    var next = n;
    if (b.done === 'clear') {
      d.clears = (d.clears | 0) + 1;
      var firstClear = n > d.best;
      if (firstClear) d.best = n;
      if (n > (d.runBest | 0)) d.runBest = n;
      if (G.stuck === n) G.stuck = 0;
      var loot = [], embers = 0;
      if (b.bossFloor) {
        d.bosses = (d.bosses | 0) + 1;
        if (firstClear) { embers = 4 + 2 * Math.min(b.place.oi, 30); d.embers += embers; }
      }
      var ups = b.bossFloor ? starUps(d, firstClear) : [];
      var bups = addBond(d, b.H.map(function (h) { return h.id; }), 1 + (b.mods.bond || 0));
      if (b.season && b.bossFloor && !d.badges[b.season.key]) {
        d.badges[b.season.key] = { day: dayKey(new Date(G.at != null ? G.at : nowMs())), ri: b.season.ri };
        note(G, { k: 'badge', key: b.season.key, kind: b.season.kind });
      }
      var nc = b.bossFloor ? (firstClear ? 2 : b.rnd() < COPY_BOSS ? 1 : 0) : 0;
      if (nc) note(G, { k: 'copies', got: dropCopies(d, b.rnd, nc), boss: b.bossFloor });
      b.loot.forEach(function (it) { it.id = d.itemN = (d.itemN | 0) + 1; loot.push(it); });
      var got = loot.map(function (it) { return { it: it, kept: gain(d, it) }; });
      note(G, { k: 'clear', n: n, first: firstClear, boss: b.bossFloor, gold: b.gold, loot: got, embers: embers });
      if (ups.length) note(G, { k: 'starUp', ups: ups });
      bups.forEach(function (u) { note(G, { k: 'bond', id: u.id, lv: u.lv, story: u.story }); });
      checkJoins(d).forEach(function (id) { note(G, { k: 'join', id: id }); });
      if (G.retryN) { G.retry--; if (G.retry <= 0) { next = G.retryN; G.retryN = 0; } else next = n; }
      else if (d.auto && n + 1 <= maxFloor(d)) next = n + 1;
    } else {
      d.wipes = (d.wipes | 0) + 1;
      if (n === maxFloor(d)) G.stuck = n;
      note(G, { k: 'retreat', n: n });
      if (n > 1) { next = n - 1; if (d.auto) { G.retryN = n; G.retry = 6; } }
    }
    if (d.tutor && d.tutorOn) train(d);
    checkJoins(d).forEach(function (id) { note(G, { k: 'join', id: id }); });
    checkAch(d).forEach(function (a) { note(G, { k: 'ach', id: a.id }); });
    begin(G, clamp(next, 1, maxFloor(d)));
  }
  function trimDaily(d) { var ks = Object.keys(d.daily).sort(); while (ks.length > 40) delete d.daily[ks.shift()]; }
  // advance the game by sec seconds of game time
  function step(G, sec) {
    G.acc += sec;
    if (G.boostT > 0) G.boostT = Math.max(0, G.boostT - sec);
    var guard = 0;
    while (G.acc >= T - 1e-9 && guard++ < 1e7) {
      G.acc -= T;
      tick(G.b); applyEvents(G);
      if (G.b.done) finish(G);
    }
    if (G.d.tutor && G.d.tutorOn && !G.quiet) { G.trainAcc += sec; if (G.trainAcc >= 3) { G.trainAcc = 0; if (train(G.d, 30)) { refresh(G); note(G, { k: 'trained' }); } } }
  }

  // after a level-up or new gear: update the fighters in place (same party) or restart the floor (party changed)
  var LIVE = ['st', 'sr', 'sig', 'sigCd', 'atk', 'def', 'spd', 'crit', 'cmul', 'heal', 'skillDmg', 'rangedDmg', 'dmgTaken', 'execute', 'echo', 'regen', 'revive', 'gold', 'slow'];
  function refresh(G) {
    var b = G.b, d = G.d, ids = party(d);
    if (!b) return;
    if (b.H.map(function (h) { return h.id; }).join() !== ids.join()) { settleClear(G); b = G.b; if (b.mode === 'daily') begin(G, b.n, b.daily); else begin(G, clamp(d.cur, 1, maxFloor(d))); return 'restart'; }
    ids.forEach(function (id, i) {
      var s = heroStats(d, id, ids, { m: b.mods }), h = b.H[i], r = h.max ? h.hp / h.max : 1, activeChanged = h.sig !== s.sig || h.sigCd !== s.sigCd;
      LIVE.forEach(function (k) { h[k] = s[k]; });
      h.max = s.hp; if (h.alive) h.hp = Math.max(1, Math.round(s.hp * r));
      h.cdMax = s.sigCd * s.cdMul;
      if (activeChanged) h.cd = Math.min(h.cd, h.cdMax);
    });
    b.goldMul = battleGold(d, b); b.slow = b.H[0].slow;
    return 'live';
  }

  // ---------------------------------------------------------------- time away
  // Time away never stops. The first capHours() hours play at full speed; after that the company keeps going at
  // slowRate() of that pace, forever. Up to SIM_MAX is played out tick by tick; the rest follows the pace of the last hour.
  var SIM_MAX = 2 * 3600;
  var CHEST_ITEMS = 300;    // at most this many separate items come back; the rest of the chests arrive as gold
  // d.lastSeen is ms. Returns a summary and changes d, or null when there is nothing to give.
  function away(d, now, opt) {
    opt = opt || {};
    var last = +d.lastSeen || 0; d.lastSeen = now;
    if (!last || now <= last) return null;
    var secs = (now - last) / 1000;
    if (secs < 60) return null;
    var full = (capHours(d) + (weekRule(now).m.away || 0)) * 3600, rate = slowRate(d);
    var before = { gold: d.gold, kills: d.kills, best: d.best, embers: d.embers, star: d.star, clears: d.clears | 0 };
    var G = session(d, { at: now }); G.quiet = true;
    var bondBefore = {}; party(d).forEach(function (id) { bondBefore[id] = bondLevel(d, id); });
    var copyGot = {};
    var played = Math.min(secs, opt.simMax || SIM_MAX), joined = [], ups = [], items = [], sold = { gold: 0, embers: 0, n: 0 };
    // seconds after the played part, counted as full-pace equivalents
    var fullTail = Math.max(0, Math.min(secs, full) - played), slowTail = Math.max(0, secs - Math.max(full, played));
    var tail = fullTail + slowTail * rate;
    var mark = null, markT = Math.max(0, played - 3600);
    var t = 0;
    while (t < played) {
      var chunk = Math.min(60, played - t);
      step(G, chunk); t += chunk;
      if (!mark && t >= markT) mark = { t: t, gold: d.gold, kills: d.kills, clears: d.clears | 0, rk: d.rk.slice() };
    }
    G.log.forEach(function (e) {
      if (e.k === 'join') joined.push(e.id);
      if (e.k === 'starUp') e.ups.forEach(function (u) { ups.push(u); });
      if (e.k === 'copies') e.got.forEach(function (x) { copyGot[x.id] = (copyGot[x.id] || 0) + x.n; });
      if (e.k === 'clear') e.loot.forEach(function (x) { if (x.kept === 'bag' || x.kept.kept === 'bag') { items.push(x.it); if(x.kept.salvaged){sold.gold=sat(sold.gold+x.kept.gold);sold.embers+=x.kept.embers;sold.n++;} } else { sold.gold = sat(sold.gold + x.kept.gold); sold.embers += x.kept.embers; sold.n++; } });
    });
    var span = t - (mark ? mark.t : 0);
    if (tail > 0 && span > 0) {
      var k = tail / span;
      var g = sat((d.gold - mark.gold) * k), kills = Math.round(sat((d.kills - mark.kills) * k)), clears = Math.round(sat(((d.clears | 0) - mark.clears) * k));
      d.gold = sat(d.gold + Math.max(0, g)); d.kills = sat(d.kills + Math.max(0, kills)); d.clears = sat((d.clears | 0) + Math.max(0, clears));
      for (var ri = 0; ri < d.rk.length; ri++) d.rk[ri] = sat(d.rk[ri] + Math.max(0, Math.round((d.rk[ri] - (mark.rk[ri] || 0)) * k)));
      var rnd = rng(hash('away', last, now)), nChest = Math.max(0, clears) * CHEST, n = Math.max(1, d.cur - 1);
      var real = Math.min(CHEST_ITEMS, Math.round(nChest));
      for (var c = 0; c < real; c++) { var it = makeItem(d, rnd, n, 0), kept = gain(d, it); if (kept === 'bag' || kept.kept === 'bag') { items.push(it); if(kept.salvaged){sold.gold=sat(sold.gold+kept.gold);sold.embers+=kept.embers;sold.n++;} } else { sold.gold = sat(sold.gold + kept.gold); sold.embers += kept.embers; sold.n++; } }
      if (nChest > real) {   // many chests: the rest are sold as plain gear on the way home
        var extra = sat((nChest - real) * salvageValue({ l: n, r: 0 }).gold);
        d.gold = sat(d.gold + extra); sold.gold = sat(sold.gold + extra); sold.n = sat(sold.n + Math.round(nChest - real));
      }
      checkJoins(d).forEach(function (id) { joined.push(id); });
      if (clears > 0) addBond(d, party(d), clears * (1 + (weekRule(now).m.bond || 0)));
      checkAch(d);
    }
    // one copy for every few hours away at full pace (time past that keeps the slow pace, not more copies)
    dropCopies(d, rng(hash('awayc', last, now)), Math.floor(Math.min(secs, full) / 3600 / COPY_AWAY_H)).forEach(function (x) { copyGot[x.id] = (copyGot[x.id] || 0) + x.n; });
    var bonds = [], badges = [];
    party(d).forEach(function (id) { var lv = bondLevel(d, id); if (bondBefore[id] != null && lv > bondBefore[id]) bonds.push({ id: id, from: bondBefore[id], lv: lv }); });
    G.log.forEach(function (e) { if (e.k === 'badge') badges.push(e.key); });
    d.away = sat((d.away | 0) + Math.round(secs));
    d.cur = G.b.mode === 'farm' ? G.b.n : d.cur;
    return { regroupFloor: slowFight(G.b) ? G.b.n : 0, secs: Math.round(secs), slowSecs: Math.max(0, secs - full), rate: rate, full: full, gold: sat(d.gold - before.gold), kills: d.kills - before.kills,
      floors: d.best - before.best, best: d.best, embers: d.embers - before.embers, joined: joined, ups: ups, items: items, sold: sold, clears: (d.clears | 0) - before.clears, bonds: bonds, badges: badges,
      copies: Object.keys(copyGot).map(function (id) { return { id: id, n: copyGot[id] }; }) };
  }

  var api = {
    T: T, D: D, HERO: HERO, BIG: BIG, BASE_STAGES: BASE_STAGES, STAGES: STAGES, rarityWeights: rarityWeights, rarityChances: rarityChances, rng: rng, hash: hash, sat: sat, pw: pw, place: place, stageCode: stageCode, regionIndex: regionIndex, maxFloor: maxFloor, roadEnd: roadEnd, quickRoad: quickRoad,
    HS: HS, AS: AS, GS: GS, IP: IP, growth: growth, milestone: milestone, nextMilestone: nextMilestone, lookAt: lookAt,
    party: party, seats: seats, synergies: synergies, tactics: tactics, heroStats: heroStats, power: power, needPower: needPower, globalMul: globalMul, achCount: achCount,
    createBattle: createBattle, tick: tick, runBattle: runBattle,
    gainItem: gain, safeBagReplacement: safeBagReplacement, makeItem: makeItem, rollItem: rollItem, itemScore: itemScore, invCap: invCap, salvage: salvage, salvageValue: salvageValue,
    gain: gain, equip: equip, unequip: unequip, weaponFit: weaponFit, autoEquip: autoEquip, sellSpare: sellSpare, rollRarity: rollRarity,
    sigRank: sigRank, nextRankStar: nextRankStar, sigInfo: sigInfo,
    starCap: starCap, nextStarAt: nextStarAt, starOf: starOf, starMul: starMul, joinStar: joinStar, starUps: starUps, benchCatchUp: benchCatchUp, topStar: topStar, STAR_STEP: STAR_STEP, GOLDEN: GOLDEN, GOLDEN_X: GOLDEN_X, makeFoe: makeFoe,
    levelCost: levelCost, levelCostAt: levelCostAt, levelUp: levelUp, train: train, trainPreview: trainPreview, tokens: tokens, canMeet: canMeet, checkJoins: checkJoins, ownedCount: ownedCount,
    campCost: campCost, campEffect: campEffect, buyCamp: buyCamp, capHours: capHours, slowRate: slowRate, checkAch: checkAch, statOf: statOf,
    RETURN_AT: RETURN_AT, returnGain: returnGain, returnPotential: returnPotential, gainAt: gainAt, homeBoost: homeBoost, starPow: starPow, TUNE: TUNE, WALL: WALL, wallStep: wallStep, canReturn: canReturn, goHome: goHome,
    dayKey: dayKey, dailyPlan: dailyPlan,
    setClock: setClock, nowMs: nowMs, weekKey: weekKey, weekRule: weekRule, weekStart: weekStart, seasonAt: seasonAt, seasonStage: seasonStage, dayNum: dayNum,
    bondNeed: bondNeed, bondLevel: bondLevel, bondMul: bondMul, addBond: addBond, outfitsOpen: outfitsOpen, setFit: setFit, nightsOpen: nightsOpen, isNight: isNight,
    copiesOf: copiesOf, awakeOf: awakeOf, awakeMul: awakeMul, awakeCost: awakeCost, giftOf: giftOf, talentMul: talentMul, giftMods: giftMods, giftValue: giftValue, addCopies: addCopies, dropCopies: dropCopies,
    canAwaken: canAwaken, awaken: awaken, skillQuality: skillQuality, synthOdds: synthOdds, tierChance: tierChance, canSynth: canSynth, synthesize: synthesize, keepGift: keepGift, homeCopies: homeCopies, SYNTH_N: SYNTH_N,
    equippedSkill: equippedSkill, canSkillSynth: canSkillSynth, skillChoices: skillChoices, prepareSkillSynth: prepareSkillSynth, chooseSkill: chooseSkill, cancelSkillSynth: cancelSkillSynth,
    SHINY_JOIN: SHINY_JOIN, SHINY_COPY: SHINY_COPY, SHINY_X: SHINY_X, shinyOf: shinyOf, shinyMul: shinyMul, setShiny: setShiny, rollShiny: rollShiny, shinyNew: shinyNew, shinyTold: shinyTold, collection: collection,
    markDay: markDay, campLevel: campLevel, campLook: campLook, campNext: campNext, DOUBLE_MIN: DOUBLE_MIN, canDouble: canDouble, doubleAway: doubleAway, canDoubleAd: canDoubleAd, doubleAwayAd: doubleAwayAd,
    MIX_X: MIX_X, isMix: isMix, mixState: mixState, mixReady: mixReady, mixHold: mixHold, fuse: fuse, careTodo: careTodo, care: care, campNextBuy: campNextBuy, canAwakenFree: canAwakenFree, bestParty: bestParty, ownedAwaken: ownedIds,
    session: session, step: step, boost: boost, refresh: refresh, startDaily: startDaily, leaveDaily: leaveDaily, setFloor: setFloor, slowFight: slowFight, away: away
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IA = api;
})(this);
