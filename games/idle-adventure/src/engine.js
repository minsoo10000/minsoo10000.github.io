/* 모닥불 원정대 — rules: stats, battles, loot, growth, camp, daily dungeon, records, time away. No DOM.
 * A battle moves in fixed 0.1 s ticks with its own seeded random numbers, so the same save and seed always play out
 * the same way. The page and the time-away calculation drive the very same tick, so time away is real adventuring. */
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.IAD;
  var T = 0.1;                 // seconds per tick
  var REGION_FLOORS = 10;
  var CHEST = 0.3;             // chance of a chest on an ordinary floor
  var HERO = {}; D.HEROES.forEach(function (h) { HERO[h.id] = h; });

  // ---------------------------------------------------------------- numbers
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash() { var h = 2166136261 >>> 0, s = Array.prototype.join.call(arguments, '|'); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function HS(n) { return Math.pow(1.155, n - 1); }       // monster life
  function AS(n) { return Math.pow(1.125, n - 1); }       // monster attack
  function GS(n) { return Math.pow(1.10, n - 1); }        // gold
  function IP(n) { return Math.pow(1.095, n - 1); }        // item power
  function growth(lv) { return Math.pow(1.09, lv - 1); }

  // ---------------------------------------------------------------- places
  function place(n) {
    var ri = Math.floor((n - 1) / REGION_FLOORS), f = (n - 1) % REGION_FLOORS + 1;
    var reg = D.REGIONS[Math.min(ri, D.REGIONS.length - 1)];
    return { n: n, ri: Math.min(ri, D.REGIONS.length - 1), f: reg.endless ? n - 60 : f, region: reg, boss: f === REGION_FLOORS };
  }
  function floorName(n) { var p = place(n); return p.region.name + ' ' + p.f + '층' + (p.boss ? ' · 우두머리' : ''); }
  function maxFloor(d) { return d.best + 1; }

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
      if (lvl >= 0) out.push({ id: s.id, name: s.name, desc: s.desc[lvl], v: s.v[lvl], lvl: lvl });
    });
    return out;
  }
  function addMods(into, m) { for (var k in m) into[k] = (into[k] || 0) + m[k]; return into; }
  // party-wide modifiers: companion auras, synergies, camp, daily rule
  function partyMods(d, ids, rule) {
    var m = {};
    ids.forEach(function (id) {
      var p = HERO[id].p;
      if (p.auraAtk) addMods(m, { atkPct: p.auraAtk });
      if (p.auraGold) addMods(m, { gold: p.auraGold });
      if (p.auraCd) addMods(m, { cd: p.auraCd });
      if (p.auraSlow) addMods(m, { slow: p.auraSlow });
      if (p.regen) addMods(m, { regenAll: p.regen / 2 });
    });
    synergies(ids).forEach(function (s) { addMods(m, s.v); });
    addMods(m, { gold: 0.1 * (d.camp.purse | 0) });
    if (rule) addMods(m, rule.m);
    return m;
  }
  function heroStats(d, id, ids, rule) {
    var h = HERO[id], R = D.ROLES[h.role], me = d.heroes[id] || { lv: 1, g: {} }, lv = me.lv, pm = partyMods(d, ids || [id], rule);
    var own = {}; addMods(own, h.p);
    var g = me.g || {}, w = g.w, a = g.a, c = g.c;
    if (c) { var o = {}; o[c.k] = c.v; addMods(own, o); }
    var k = growth(lv) * D.TIERM[h.tier];
    var hp = 60 * R.hp * k + (a ? a.v * R.hp : 0);
    hp *= 1 + (own.hpPct || 0) + (pm.allPct || 0) + (h.role === 'tank' ? (pm.tankHp || 0) : 0);
    var atk = 10 * R.atk * k + (w ? w.v * R.atk : 0) + (c ? c.v2 * R.atk : 0);
    atk *= 1 + (own.atkPct || 0) + (pm.atkPct || 0) + (pm.allPct || 0);
    var ranged = h.role === 'ranger' || h.role === 'mage';
    var regen = (h.p.regen || 0) + (pm.regenAll || 0) - (h.p.regen ? h.p.regen / 2 : 0);
    return {
      id: id, name: h.name, role: h.role, ranged: ranged,
      hp: Math.round(hp), atk: Math.max(1, atk), def: R.def + 0.25 * (lv - 1) + (a ? a.v2 : 0),
      spd: R.spd / (1 + (own.haste || 0) + (pm.haste || 0)),
      crit: clamp(0.05 + (own.crit || 0) + (pm.crit || 0), 0, 0.9), cmul: 2 + (own.cmul || 0),
      heal: Math.max(0.2, 1 + (own.heal || 0) + (pm.heal || 0)),
      skillDmg: (own.skillDmg || 0) + (pm.skillDmg || 0), rangedDmg: ranged ? (pm.rangedDmg || 0) : 0,
      cdMul: Math.max(0.4, 1 - (pm.cd || 0)), dmgTaken: Math.max(0.4, 1 + (own.dmgTaken || 0) + (pm.dmgTaken || 0)),
      execute: own.execute || 0, echo: own.echo || 0, regen: regen, revive: own.revive || 0,
      gold: 1 + (own.gold || 0) + (pm.gold || 0), slow: pm.slow || 0
    };
  }
  function power(d, ids) {
    ids = ids || party(d);
    var p = 0;
    ids.forEach(function (id) { var s = heroStats(d, id, ids); p += s.atk * (1 + s.crit * (s.cmul - 1)) / s.spd * 6 + s.hp / 8 * (60 + s.def) / 60; });
    return Math.round(p);
  }

  // ---------------------------------------------------------------- battle
  function makeFoe(b, mobId, slot, boss) {
    var M = D.MOBS[mobId], n = b.n, rule = b.rule ? b.rule.m : {};
    var hp = 30 * M.hp * HS(n) * (1 + (rule.foeHp || 0)), atk = 6 * M.atk * AS(n) * (1 + (rule.foeAtk || 0));
    if (boss) { hp *= 14; atk *= 2.1; }
    hp = Math.round(hp);
    return { mob: mobId, slot: slot, hp: hp, max: hp, atk: atk, spd: M.spd, t: M.spd * (0.4 + 0.6 * b.rnd()), back: !!M.back, boss: !!boss,
      slam: boss ? 8 : 0, alive: true, gold: Math.max(1, Math.round(2 * GS(n) * M.hp * (boss ? 15 : 1))) };
  }
  function spawn(b) {
    var reg = b.place.region, last = b.wave === b.waves - 1, bossWave = b.bossFloor && last;
    var list = [];
    if (b.rule && b.rule.m.single && !bossWave) list.push(reg.foes[Math.floor(b.rnd() * reg.foes.length)]);
    else {
      var cnt = bossWave ? 1 : 2 + (b.place.f >= 4 ? 1 : 0) + (b.place.f >= 8 || reg.endless ? 1 : 0);
      for (var i = 0; i < cnt; i++) list.push(reg.foes[Math.floor(b.rnd() * reg.foes.length)]);
    }
    b.F = [];
    if (bossWave) { b.F.push(makeFoe(b, reg.boss, 0, true)); }
    list.forEach(function (m) { b.F.push(makeFoe(b, m, b.F.length, false)); });
    b.ev.push({ k: 'wave', wave: b.wave, boss: bossWave });
  }
  // opts: { daily: { key, i, ri, rule } }
  function createBattle(d, n, opts) {
    opts = opts || {};
    var ids = party(d), dl = opts.daily, rule = dl ? dl.rule : null;
    var pl = place(n);
    if (dl) { pl = { n: n, ri: dl.ri, f: dl.i + 1, region: D.REGIONS[dl.ri], boss: dl.i === 4 }; }
    var seed = hash('b', d.att = (d.att | 0) + 1, n, dl ? dl.key : '');
    var b = { n: n, place: pl, mode: dl ? 'daily' : 'farm', daily: dl || null, rule: rule, seed: seed, rnd: rng(seed),
      wave: 0, waves: pl.boss ? 3 : 3, bossFloor: pl.boss, phase: 'enter', pt: 0, time: 0, ev: [], done: null,
      H: [], F: [], songT: 0, songV: 0, revUsed: false, gold: 0, kills: 0, luck: d.camp.luck | 0, loot: [] };
    if (dl) b.waves = dl.i === 4 ? 2 : 2;
    ids.forEach(function (id, i) {
      var s = heroStats(d, id, ids, rule);
      s.slot = i; s.max = s.hp; s.alive = true; s.t = s.spd * (0.3 + 0.5 * b.rnd()); s.cdMax = D.ROLES[s.role].skill.cd * s.cdMul; s.cd = s.cdMax * (0.4 + 0.4 * b.rnd());
      s.shieldT = 0; b.H.push(s);
    });
    b.slow = b.H.length ? b.H[0].slow : 0;
    b.goldMul = b.H.length ? b.H[0].gold : 1;
    b.swift = rule && rule.m.swift ? rule.m.swift : 0;
    spawn(b);
    return b;
  }
  function alive(list) { return list.filter(function (x) { return x.alive; }); }
  function frontFoe(b) { for (var i = 0; i < b.F.length; i++) if (b.F[i].alive) return b.F[i]; return null; }
  function weakFoe(b) { var w = null; b.F.forEach(function (f) { if (f.alive && (!w || f.hp < w.hp)) w = f; }); return w; }
  function heroTarget(b, back) {
    var a = alive(b.H); if (!a.length) return null;
    if (back) { var half = a.slice(Math.floor(a.length / 2)); return half[Math.floor(b.rnd() * half.length)]; }
    for (var i = 0; i < a.length; i++) if (a[i].role === 'tank') return a[i];
    return a[0];
  }
  function hurtFoe(b, h, f, mult, skill) {
    if (!f || !f.alive) return;
    var dmg = h.atk * mult * (1 + (b.songT > 0 ? b.songV : 0)) * (1 + h.rangedDmg) * (skill ? 1 + h.skillDmg : 1);
    if (h.execute && f.hp < f.max * 0.5) dmg *= 1 + h.execute;
    var crit = b.rnd() < h.crit; if (crit) dmg *= h.cmul;
    dmg = Math.max(1, Math.round(dmg));
    f.hp -= dmg;
    b.ev.push({ k: 'hit', side: 'f', i: f.slot, v: dmg, crit: crit, from: h.slot });
    if (f.hp <= 0) {
      f.hp = 0; f.alive = false;
      var g = Math.max(1, Math.round(f.gold * b.goldMul));
      b.gold += g; b.kills++;
      b.ev.push({ k: 'kill', i: f.slot, mob: f.mob, boss: f.boss, gold: g, ri: b.place.ri, daily: b.mode === 'daily' });
    }
  }
  function healHero(b, h, t, amt) {
    if (!t || !t.alive) return;
    var v = Math.round(Math.min(amt, t.max - t.hp)); if (v <= 0) return;
    t.hp += v; b.ev.push({ k: 'heal', i: t.slot, v: v, from: h.slot });
  }
  function hurtHero(b, f, h, mult) {
    if (!h || !h.alive) return;
    var dmg = f.atk * mult * 60 / (60 + h.def) * h.dmgTaken * (h.shieldT > 0 ? 0.5 : 1);
    dmg = Math.max(1, Math.round(dmg));
    h.hp -= dmg;
    b.ev.push({ k: 'hit', side: 'h', i: h.slot, v: dmg, from: f.slot });
    if (h.hp <= 0) {
      h.hp = 0; h.alive = false; b.ev.push({ k: 'down', i: h.slot });
      if (!b.revUsed) {
        var r = null; b.H.forEach(function (x) { if (x.alive && x.revive) r = x; });
        if (r) { b.revUsed = true; h.alive = true; h.hp = Math.round(h.max * r.revive); b.ev.push({ k: 'revive', i: h.slot, from: r.slot }); }
      }
    }
  }
  function injured(b, below) { var w = null; b.H.forEach(function (x) { if (x.alive && x.hp < x.max * below && (!w || x.hp / x.max < w.hp / w.max)) w = x; }); return w; }
  function useSkill(b, h) {
    var r = h.role;
    if (r === 'healer') { if (!injured(b, 0.8)) return false; alive(b.H).forEach(function (x) { healHero(b, h, x, h.atk * 1.5 * h.heal); }); }
    else if (!frontFoe(b)) return false;
    else if (r === 'tank') { h.shieldT = 6; }
    else if (r === 'warrior') { alive(b.F).forEach(function (f) { hurtFoe(b, h, f, 1.6, true); }); }
    else if (r === 'ranger') { for (var i = 0; i < 3; i++) hurtFoe(b, h, weakFoe(b), 0.9, true); }
    else if (r === 'mage') { alive(b.F).forEach(function (f) { hurtFoe(b, h, f, 2.2, true); }); }
    else if (r === 'bard') { b.songT = 6; b.songV = 0.3; }
    b.ev.push({ k: 'skill', i: h.slot, role: r, name: D.ROLES[r].skill.name });
    return true;
  }
  function heroAct(b, h) {
    if (h.role === 'healer') { var t = injured(b, 0.9); if (t) { healHero(b, h, t, h.atk * 2 * h.heal); b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: 'heal', to: t.slot }); return; } }
    var times = 1 + (h.echo && b.rnd() < h.echo ? 1 : 0);
    for (var n = 0; n < times; n++) {
      if (h.role === 'mage') { b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: 'magic' }); alive(b.F).forEach(function (f) { hurtFoe(b, h, f, 1, false); }); }
      else {
        var f = h.role === 'ranger' ? weakFoe(b) : frontFoe(b); if (!f) return;
        b.ev.push({ k: 'act', side: 'h', i: h.slot, kind: h.ranged ? 'shot' : 'melee', to: f.slot });
        hurtFoe(b, h, f, 1, false);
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
    if (b.songT > 0) b.songT -= sp;
    var i, h, f;
    for (i = 0; i < b.H.length; i++) {
      h = b.H[i]; if (!h.alive) continue;
      if (h.regen && h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * h.regen * sp);
      if (h.shieldT > 0) h.shieldT -= sp;
      h.cd -= sp; if (h.cd <= 0 && useSkill(b, h)) h.cd = h.cdMax;
      h.t -= sp; if (h.t <= 0) { heroAct(b, h); h.t += h.spd; }
      if (!frontFoe(b)) break;
    }
    for (i = 0; i < b.F.length; i++) {
      f = b.F[i]; if (!f.alive) continue;
      f.t -= sp * (1 - b.slow);
      if (f.t <= 0) { var tg = heroTarget(b, f.back); if (tg) { b.ev.push({ k: 'act', side: 'f', i: f.slot, to: tg.slot }); hurtHero(b, f, tg, 1); } f.t += f.spd; }
      if (f.boss) { f.slam -= sp; if (f.slam <= 0) { f.slam = 8; b.ev.push({ k: 'slam', i: f.slot }); alive(b.H).forEach(function (x) { hurtHero(b, f, x, 0.7); }); } }
    }
    if (!alive(b.H).length) { b.phase = 'wipe'; b.pt = 0; b.ev.push({ k: 'wipe' }); return; }
    if (!frontFoe(b)) {
      if (b.wave < b.waves - 1) { b.phase = 'between'; b.pt = 0; b.ev.push({ k: 'waveClear', wave: b.wave }); }
      else {
        b.phase = 'chest'; b.pt = 0;
        if (b.mode === 'farm') b.loot = b.bossFloor ? [rollItem(b.rnd, b.n, b.luck, 1), rollItem(b.rnd, b.n, b.luck, 0)] : b.rnd() < CHEST ? [rollItem(b.rnd, b.n, b.luck, 0)] : [];
        b.ev.push({ k: 'floorClear', loot: b.loot });
      }
    }
  }
  // run one battle to its end with nothing shown (tests, the pacing bot, time away)
  function runBattle(b, maxSec) { var lim = Math.round((maxSec || 600) / T); while (!b.done && lim-- > 0) tick(b); if (!b.done) b.done = 'wipe'; return b; }

  // ---------------------------------------------------------------- loot
  function rollRarity(rnd, n, luck, min) {
    var L = 1 + 0.12 * (luck | 0), x = rnd();
    var p4 = (0.002 + n * 0.0001) * L, p3 = (0.012 + n * 0.0004) * L, p2 = (0.06 + n * 0.0012) * L, p1 = 0.3;
    var r = x < p4 ? 4 : x < p4 + p3 ? 3 : x < p4 + p3 + p2 ? 2 : x < p4 + p3 + p2 + p1 ? 1 : 0;
    return Math.max(r, min | 0);
  }
  function makeItem(d, rnd, n, min) { var it = rollItem(rnd, n, d.camp.luck, min); it.id = d.itemN = (d.itemN | 0) + 1; return it; }
  function rollItem(rnd, n, luck, min) {
    var slots = ['w', 'a', 'c'], s = slots[Math.floor(rnd() * 3)], r = rollRarity(rnd, n, luck, min), Rm = D.RARITY[r].m, P = IP(n);
    var it = { id: 0, s: s, r: r, l: n };
    if (s === 'w') it.v = Math.round(4 * P * Rm);
    else if (s === 'a') { it.v = Math.round(22 * P * Rm); it.v2 = Math.round((2 + n * 0.15) * Rm); }
    else { it.k = D.CHARM_IDS[Math.floor(rnd() * D.CHARM_IDS.length)]; it.v = Math.round(D.CHARMS[it.k].per * (r + 1) * 100) / 100; it.v2 = Math.round(1.5 * P * Rm); }
    return it;
  }
  function itemName(it) {
    var mat = D.MATERIALS[Math.min(D.MATERIALS.length - 1, Math.floor((it.l - 1) / 8))];
    var noun = it.s === 'c' ? D.CHARMS[it.k].name + '의 부적' : it.s === 'w' ? '무기' : '갑옷';
    return D.RARITY[it.r].name + ' ' + mat + ' ' + noun;
  }
  function itemLine(it) {
    if (it.s === 'w') return '공격 +' + it.v;
    if (it.s === 'a') return '체력 +' + it.v + ' · 방어 +' + it.v2;
    return D.CHARMS[it.k].desc(it.v) + ' · 공격 +' + it.v2;
  }
  function itemScore(it, role) {
    if (!it) return 0;
    var R = D.ROLES[role];
    if (it.s === 'w') return it.v * R.atk * 10;
    if (it.s === 'a') return it.v * R.hp + it.v2 * 4;
    return it.v2 * R.atk * 10 + it.v * 400 * (D.CHARM_PREF[role] === it.k ? 1.6 : 1);
  }
  function invCap(d) { return 30 + 10 * (d.camp.cart | 0); }
  function salvageValue(it) { return { gold: Math.round(6 * IP(it.l) * D.RARITY[it.r].m * D.RARITY[it.r].m), embers: [0, 0, 0, 1, 3][it.r] }; }
  function salvage(d, itemId) {
    var i = indexOfItem(d, itemId); if (i < 0) return null;
    var it = d.inv.splice(i, 1)[0], v = salvageValue(it);
    d.gold += v.gold; d.embers += v.embers; return v;
  }
  function indexOfItem(d, id) { for (var i = 0; i < d.inv.length; i++) if (d.inv[i].id === id) return i; return -1; }
  // put a new item in the bag; returns 'bag' or what it was turned into when the bag is full or auto-sell is on
  function gain(d, it) {
    if (it.r > d.rare) d.rare = it.r;
    d.found = (d.found | 0) + 1;
    if ((d.autoSell && it.r === 0) || d.inv.length >= invCap(d)) { var v = salvageValue(it); d.gold += v.gold; d.embers += v.embers; return v; }
    d.inv.push(it); return 'bag';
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
  // gives each companion in the party (front first) the best item for each slot; returns how many swaps
  function autoEquip(d) {
    var n = 0;
    party(d).forEach(function (id) {
      var role = HERO[id].role, me = d.heroes[id];
      ['w', 'a', 'c'].forEach(function (s) {
        var best = null, bs = itemScore(me.g[s], role);
        d.inv.forEach(function (it) { if (it.s === s) { var sc = itemScore(it, role); if (sc > bs) { bs = sc; best = it; } } });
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
    return Math.max(1, Math.round(10 * Math.pow(1.14, lv - 1) * (1 + 0.15 * (h.tier - 1)) * (1 - 0.04 * (d.camp.drill | 0))));
  }
  function levelUp(d, id) {
    if (!d.heroes[id]) return false;
    var c = levelCost(d, id); if (d.gold < c) return false;
    d.gold -= c; d.heroes[id].lv++; if (d.heroes[id].lv > d.maxLv) d.maxLv = d.heroes[id].lv; return true;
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
  function joinLevel(d) { var ids = party(d), s = 0; ids.forEach(function (id) { s += d.heroes[id].lv; }); return Math.max(1, Math.round(ids.length ? s / ids.length : 1)); }
  function tokens(d, ri) { return Math.floor((d.rk[ri] | 0) / 10); }
  function canMeet(d, h) {
    var m = h.meet;
    if (m.t === 'start') return true;
    if (m.t === 'clear') return d.best >= m.n;
    if (m.t === 'bond') return d.best >= m.r * 10 + 1 && tokens(d, m.r) >= m.need;
    return false;
  }
  function meetText(h) {
    var m = h.meet;
    if (m.t === 'start') return '처음부터 함께';
    if (m.t === 'clear') return floorName(m.n) + '을 지나면 만나요';
    return D.REGIONS[m.r].name + '에서 적을 물리쳐 인연 ' + m.need + '개 모으기';
  }
  function checkJoins(d) {
    var out = [];
    D.HEROES.forEach(function (h) {
      if (d.heroes[h.id] || !canMeet(d, h)) return;
      d.heroes[h.id] = { lv: joinLevel(d), g: { w: null, a: null, c: null } };
      d.order.push(h.id); out.push(h.id);
      if (d.party.length < seats(d)) d.party.push(h.id);
    });
    return out;
  }
  function ownedCount(d) { return Object.keys(d.heroes).filter(function (id) { return HERO[id]; }).length; }

  // ---------------------------------------------------------------- camp
  function campDef(id) { for (var i = 0; i < D.CAMP.length; i++) if (D.CAMP[i].id === id) return D.CAMP[i]; return null; }
  function campCost(d, id) { var c = campDef(id), l = d.camp[id] | 0; return !c || l >= c.max ? 0 : c.cost[l]; }
  function buyCamp(d, id) {
    var c = campCost(d, id); if (!c || d.embers < c) return false;
    d.embers -= c; d.camp[id] = (d.camp[id] | 0) + 1;
    if (id === 'tutor') d.tutor = true;
    return true;
  }
  function capHours(d) { return 8 + 2 * (d.camp.fire | 0); }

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
    var s = hash('daily', key), reach = Math.max(1, Math.min(6, Math.floor(d.best / 10) + 1));
    var ri = s % reach, rule = D.DAILY_RULES[(s >>> 8) % D.DAILY_RULES.length];
    var base = Math.max(1, d.best - 3);
    return { key: key, ri: ri, rule: rule, base: base };
  }

  // ---------------------------------------------------------------- the running game
  // G holds one save d and the battle in progress. step() is all the page and the time-away code call.
  function session(d) { var G = { d: d, b: null, acc: 0, ev: [], quiet: false, retry: 0, retryN: 0, trainAcc: 0, log: [] }; begin(G, clamp(d.cur | 0, 1, maxFloor(d))); return G; }
  function begin(G, n, daily) {
    var d = G.d;
    if (!daily) d.cur = n;
    G.b = createBattle(d, n, daily ? { daily: daily } : null);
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
        d.gold += e.gold; d.kills++; d.mobs[e.mob] = (d.mobs[e.mob] | 0) + 1;
        if (!e.daily) d.rk[e.ri] = (d.rk[e.ri] | 0) + 1;
      }
    }
    if (!G.quiet) push(G, b.ev);
    b.ev = [];
  }
  function startDaily(G, key) {
    var plan = dailyPlan(key || dayKey(), G.d);
    G.dailyRun = plan; G.retry = 0; G.retryN = 0;
    begin(G, plan.base, { key: plan.key, i: 0, ri: plan.ri, rule: plan.rule });
  }
  function leaveDaily(G) { G.dailyRun = null; begin(G, clamp(G.d.cur, 1, maxFloor(G.d))); }
  function setFloor(G, n) { G.dailyRun = null; G.retry = 0; G.retryN = 0; begin(G, clamp(n, 1, maxFloor(G.d))); }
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
      var loot = [], embers = 0;
      if (b.bossFloor) {
        d.bosses = (d.bosses | 0) + 1;
        if (firstClear) { embers = 4 + 2 * Math.min(b.place.ri, 6); d.embers += embers; }
      }
      b.loot.forEach(function (it) { it.id = d.itemN = (d.itemN | 0) + 1; loot.push(it); });
      var got = loot.map(function (it) { return { it: it, kept: gain(d, it) }; });
      note(G, { k: 'clear', n: n, first: firstClear, boss: b.bossFloor, gold: b.gold, loot: got, embers: embers });
      checkJoins(d).forEach(function (id) { note(G, { k: 'join', id: id }); });
      if (G.retryN) { G.retry--; if (G.retry <= 0) { next = G.retryN; G.retryN = 0; } else next = n; }
      else if (d.auto && n + 1 <= maxFloor(d)) next = n + 1;
    } else {
      d.wipes = (d.wipes | 0) + 1;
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
    var guard = 0;
    while (G.acc >= T - 1e-9 && guard++ < 1e7) {
      G.acc -= T;
      tick(G.b); applyEvents(G);
      if (G.b.done) finish(G);
    }
    if (G.d.tutor && G.d.tutorOn && !G.quiet) { G.trainAcc += sec; if (G.trainAcc >= 3) { G.trainAcc = 0; if (train(G.d, 30)) note(G, { k: 'trained' }); } }
  }

  // after a level-up or new gear: update the fighters in place (same party) or restart the floor (party changed)
  var LIVE = ['atk', 'def', 'spd', 'crit', 'cmul', 'heal', 'skillDmg', 'rangedDmg', 'dmgTaken', 'execute', 'echo', 'regen', 'revive', 'gold', 'slow'];
  function refresh(G) {
    var b = G.b, d = G.d, ids = party(d);
    if (!b) return;
    if (b.H.map(function (h) { return h.id; }).join() !== ids.join()) { if (b.mode === 'daily') begin(G, b.n, b.daily); else begin(G, clamp(d.cur, 1, maxFloor(d))); return 'restart'; }
    ids.forEach(function (id, i) {
      var s = heroStats(d, id, ids, b.rule), h = b.H[i], r = h.max ? h.hp / h.max : 1;
      LIVE.forEach(function (k) { h[k] = s[k]; });
      h.max = s.hp; if (h.alive) h.hp = Math.max(1, Math.round(s.hp * r));
      h.cdMax = D.ROLES[h.role].skill.cd * s.cdMul;
    });
    b.goldMul = b.H[0].gold; b.slow = b.H[0].slow;
    return 'live';
  }

  // ---------------------------------------------------------------- time away
  var SIM_MAX = 2 * 3600;   // seconds played out tick by tick; the rest is counted from the pace of the last hour
  // d.lastSeen is ms. Returns a summary and changes d, or null when there is nothing to give.
  function away(d, now, opt) {
    opt = opt || {};
    var last = +d.lastSeen || 0; d.lastSeen = now;
    if (!last || now <= last) return null;
    var secs = Math.min((now - last) / 1000, capHours(d) * 3600);
    if (secs < 60) return null;
    var before = { gold: d.gold, kills: d.kills, best: d.best, embers: d.embers, heroes: Object.keys(d.heroes), found: d.found | 0, clears: d.clears | 0 };
    var G = session(d); G.quiet = true;
    var played = Math.min(secs, opt.simMax || SIM_MAX), tail = secs - played, joined = [], items = [], sold = { gold: 0, embers: 0, n: 0 };
    var mark = null, markT = Math.max(0, played - 3600);
    var t = 0;
    while (t < played) {
      var chunk = Math.min(60, played - t);
      step(G, chunk); t += chunk;
      if (!mark && t >= markT) mark = { t: t, gold: d.gold, kills: d.kills, clears: d.clears | 0, rk: d.rk.slice() };
    }
    G.log.forEach(function (e) {
      if (e.k === 'join') joined.push(e.id);
      if (e.k === 'clear') e.loot.forEach(function (x) { if (x.kept === 'bag') items.push(x.it); else { sold.gold += x.kept.gold; sold.embers += x.kept.embers; sold.n++; } });
    });
    var span = t - (mark ? mark.t : 0);
    if (tail > 0 && span > 0) {
      var k = tail / span;
      var g = Math.round((d.gold - mark.gold) * k), kills = Math.round((d.kills - mark.kills) * k), clears = Math.round(((d.clears | 0) - mark.clears) * k);
      d.gold += Math.max(0, g); d.kills += Math.max(0, kills); d.clears = (d.clears | 0) + Math.max(0, clears);
      for (var ri = 0; ri < d.rk.length; ri++) d.rk[ri] += Math.max(0, Math.round((d.rk[ri] - mark.rk[ri]) * k));
      var rnd = rng(hash('away', last, now)), nChest = Math.round(Math.max(0, clears) * CHEST), n = Math.max(1, d.cur - 1);
      for (var c = 0; c < nChest; c++) { var it = makeItem(d, rnd, n, 0), kept = gain(d, it); if (kept === 'bag') items.push(it); else { sold.gold += kept.gold; sold.embers += kept.embers; sold.n++; } }
      checkJoins(d).forEach(function (id) { joined.push(id); });
      checkAch(d);
    }
    d.away = (d.away | 0) + Math.round(secs);
    d.cur = G.b.mode === 'farm' ? G.b.n : d.cur;
    return { secs: Math.round(secs), capped: (now - last) / 1000 > capHours(d) * 3600, gold: d.gold - before.gold, kills: d.kills - before.kills,
      floors: d.best - before.best, best: d.best, embers: d.embers - before.embers, joined: joined, items: items, sold: sold, clears: (d.clears | 0) - before.clears };
  }

  var api = {
    T: T, D: D, HERO: HERO, rng: rng, hash: hash, place: place, floorName: floorName, maxFloor: maxFloor, HS: HS, AS: AS, GS: GS, IP: IP,
    party: party, seats: seats, synergies: synergies, heroStats: heroStats, power: power,
    createBattle: createBattle, tick: tick, runBattle: runBattle,
    makeItem: makeItem, rollItem: rollItem, itemName: itemName, itemLine: itemLine, itemScore: itemScore, invCap: invCap, salvage: salvage, salvageValue: salvageValue,
    gain: gain, equip: equip, unequip: unequip, autoEquip: autoEquip, sellSpare: sellSpare, rollRarity: rollRarity,
    levelCost: levelCost, levelCostAt: levelCostAt, levelUp: levelUp, train: train, tokens: tokens, canMeet: canMeet, meetText: meetText, checkJoins: checkJoins, ownedCount: ownedCount,
    campCost: campCost, buyCamp: buyCamp, capHours: capHours, checkAch: checkAch, statOf: statOf,
    dayKey: dayKey, dailyPlan: dailyPlan,
    session: session, step: step, refresh: refresh, startDaily: startDaily, leaveDaily: leaveDaily, setFloor: setFloor, away: away
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IA = api;
})(this);
