// Simple bot players for balance simulation.
'use strict';
const LG = require('../src/engine.js');

function coverage(mapIdx, rules) {
  const geo = LG.mapGeo(mapIdx, rules);
  const ground = [], air = [];
  geo.paths.forEach(p => { for (let d = 0; d <= p.total; d += 0.25) ground.push(LG.pathPos(p, d)); });
  geo.flyStarts.forEach(s => {
    const L = Math.hypot(geo.goal.x - s.x, geo.goal.y - s.y);
    for (let d = 0; d <= L; d += 0.25) air.push({ x: s.x + (geo.goal.x - s.x) * d / L, y: s.y + (geo.goal.y - s.y) * d / L });
  });
  return function (x, y, r) {
    let g = 0, a = 0;
    const cx = x + 0.5, cy = y + 0.5;
    for (const p of ground) if ((p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r) g++;
    for (const p of air) if ((p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r) a++;
    return { g, a };
  };
}

function rating(type, lv, hp) {
  const L = LG.TOWERS[type].levels[lv];
  const eff = d => Math.min(d, hp * 1.1);
  switch (type) {
    case 'spark': return eff(L.dmg) / L.rate;
    case 'mortar': return eff(L.dmg) / L.rate * 2.2;
    case 'frost': return 18 + L.slow * 60;
    case 'needle': return eff(L.dmg) / L.rate * 1.2;
    case 'lens': return (L.dpsMin + L.dpsMax) / 2 * 0.8;
    case 'hive': return L.dmg / L.rate + L.income * 0.6;
  }
}

function hasFlyersSoon(st) {
  for (let n = st.wave + 1; n <= Math.min(st.wave + 2, LG.totalWaves(st)); n++) {
    const p = LG.wavePreview(st, n);
    if (p && p.some(g => g.flying)) return true;
  }
  return false;
}

// skill: 'good' (greedy w/ noise) or 'casual' (random-ish)
function makeBot(st, skill, rnd) {
  const cov = coverage(st.map, LG.gardenRules(st));
  const tiles = [];
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y, LG.gardenRules(st))) tiles.push([x, y]);
  const covCache = {};
  function covOf(type, lv, x, y) {
    const k = type + lv + ':' + x + ',' + y;
    if (!covCache[k]) covCache[k] = cov(x, y, LG.TOWERS[type].levels[lv].range);
    return covCache[k];
  }
  function valueOf(type, lv, x, y, airW) {
    const def = LG.TOWERS[type];
    const c = covOf(type, lv, x, y);
    let v = Math.pow((def.ground ? c.g : 0) + (def.air ? c.a * airW * (type === "needle" ? 2 : 1) : 0), 0.6);
    if (type === 'hive') {
      const attackers = st.towers.filter(t => t.type !== 'hive').length;
      v = attackers < 5 ? 0.1 : Math.max(v, 3) + Math.min(12, LG.totalWaves(st) - st.wave) * 0.6;
    }
    return v * rating(type, lv, avgHp());
  }
  function avgHp() {
    const p = LG.wavePreview(st, Math.min(st.wave + 1, LG.totalWaves(st))) || [];
    let n = 0, h = 0;
    p.forEach(g => { n += g.count; h += g.count * g.hp; });
    return n ? h / n : 40;
  }
  function act() {
    // adventure: set the carried lanterns down first (they are free)
    let bg = 40;
    while (st.bag && st.bag.length && bg-- > 0) {
      const it = st.bag[0], airW = hasFlyersSoon(st) ? 1.6 : 0.4;
      let best = null, bv = -1;
      for (const [x, y] of tiles) {
        if (LG.towerAt(st, x, y)) continue;
        const v = valueOf(it.t, it.l, x, y, airW) * (skill === 'casual' ? 0.5 + rnd() : 1);
        if (v > bv) { bv = v; best = [x, y]; }
      }
      if (!best || !LG.build(st, it.t, best[0], best[1]).ok) break;
    }
    let guard = 20;
    while (guard-- > 0) {
      const airW = hasFlyersSoon(st) ? 1.6 : 0.4;
      const opts = [];
      for (const type of st.allowed) {
        const cost = LG.TOWERS[type].levels[0].cost;
        let best = null, bv = -1;
        for (const [x, y] of tiles) {
          if (LG.towerAt(st, x, y)) continue;
          const v = valueOf(type, 0, x, y, airW) * (skill === 'casual' ? rnd() * 2 : 1);
          if (v > bv) { bv = v; best = [x, y]; }
        }
        if (best && bv > 0) {
          let count = st.towers.filter(t => t.type === type).length;
          let pen = 1 / (1 + count * (type === 'frost' ? 0.8 : type === 'hive' ? 1.5 : 0.25));
          opts.push({ kind: 'build', type, x: best[0], y: best[1], cost, v: bv * pen / cost });
        }
      }
      for (const t of st.towers) {
        const c = LG.upgradeCost(t);
        if (c == null) continue;
        const gain = valueOf(t.type, t.lvl + 1, t.x, t.y, airW) - valueOf(t.type, t.lvl, t.x, t.y, airW);
        opts.push({ kind: 'up', id: t.id, cost: c, v: Math.max(0, gain) / c * 1.1 });
      }
      if (!opts.length) return;
      opts.forEach(o => { o.v *= skill === 'casual' ? (0.3 + rnd() * 1.4) : (0.85 + rnd() * 0.3); });
      opts.sort((a, b) => b.v - a.v);
      const pick = opts[0];
      if (pick.cost > st.gold) {
        // good bot saves for best option; casual buys what it can
        if (skill === 'casual') {
          const alt = opts.find(o => o.cost <= st.gold);
          if (!alt) return;
          doIt(alt);
          continue;
        }
        return;
      }
      doIt(pick);
    }
  }
  function doIt(o) {
    if (o.kind === 'build') LG.build(st, o.type, o.x, o.y);
    else LG.upgrade(st, o.id);
  }
  return { act };
}


// rules 4: lanterns come at random. Merge what merges, set the rest on the best free tiles, then spend
// gold on more summons or on a kind's upgrade, whichever buys more power.
function makeBot4(st, skill, rnd) {
  const cov = coverage(st.map, LG.gardenRules(st));
  const tiles = [];
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y, LG.gardenRules(st))) tiles.push([x, y]);
  const covCache = {};
  function covAt(r, x, y) { const k = r.toFixed(2) + ':' + x + ',' + y; return covCache[k] || (covCache[k] = cov(x, y, r)); }
  function tileValue(type, g, x, y, airW) {
    const def = LG.TOWERS[type], lv = LG.gradeLv(st, { type, g, lvl: Math.min(g, 3) - 1 }), c = covAt(lv.range, x, y);
    return (def.ground ? c.g : 0) + c.a * airW * (def.air ? (type === 'needle' ? 2 : 1) : 0.6);
  }
  function airW() { return hasFlyersSoon(st) ? 1.6 : 0.5; }
  function bestTile(type, g) {
    // 'auto' leaves every lantern where the game puts it too, but upgrades like 'good'
    if (skill === 'drop' || skill === 'auto') {
      // the game itself places a summon (LG.autoTile, as in ui.js doSummon); this player never moves it.
      // OLD=1: the first free tile, top row first (the game before round 2)
      if (process.env.OLD) { for (const [x, y] of tiles) if (!LG.towerAt(st, x, y)) return [x, y, 1]; }
      const a = LG.autoTile(st, type, g); if (a) return [a.x, a.y, 1];
    }
    if (skill === 'path') {
      // a first-timer: any free tile right beside the path, no thought about range or corners
      const near = tiles.filter(([x, y]) => !LG.towerAt(st, x, y) && covAt(1.1, x, y).g > 0);
      if (near.length) { const p = near[Math.floor(rnd() * near.length)]; return [p[0], p[1], 1]; }
    }
    let best = null, bv = -1; const aw = airW();
    for (const [x, y] of tiles) {
      if (LG.towerAt(st, x, y)) continue;
      const v = tileValue(type, g, x, y, aw) * (skill === 'casual' || skill === 'naive' ? 0.4 + rnd() * 1.2 : 1);
      if (v > bv) { bv = v; best = [x, y, v]; }
    }
    return best;
  }
  function baseShare(type, out, w) {
    const d = LG.TOWERS[type];
    if (!d.special) { out[type] = (out[type] || 0) + w; return; }
    if (st.rules >= 13) { const r = d.uniq && LG.recipe13(st, type); if (r) { baseShare(r.a, out, w); baseShare(r.b, out, w); } return; }
    baseShare(d.from[0], out, w / 2); baseShare(d.from[1], out, w / 2);
  }
  function mergeBoard() {
    let guard = 30;
    while (guard-- > 0) {
      let pick = null, pr = -1;
      const T = st.towers;
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const r = LG.mergeResult({ t: T[i].type, g: T[i].g }, { t: T[j].type, g: T[j].g }, st);
        if (!r) continue;
        if (skill === 'casual' && rnd() < 0.4) continue;
        // legends first, then recipes, then twins
        const prio = r.legend ? 2 : r.recipe ? 1 : 0;
        if (prio <= pr) continue;
        const aw = airW(), vi = tileValue(r.t, r.g, T[i].x, T[i].y, aw), vj = tileValue(r.t, r.g, T[j].x, T[j].y, aw);
        pick = vi >= vj ? [T[j], T[i]] : [T[i], T[j]]; pr = prio;
      }
      if (!pick) return;
      if (!LG.move(st, pick[0].id, pick[1].x, pick[1].y).ok) return;
    }
  }
  function placeHand() {
    let guard = 20;
    while (st.hand.length && guard-- > 0) {
      let hi = 0;
      st.hand.forEach((it, i) => { if (it.g > st.hand[hi].g) hi = i; });
      const it = st.hand[hi];
      const ts = LG.mergeTargets(st, it).filter(t => skill !== 'casual' || rnd() < 0.7);
      if (ts.length) {
        const aw = airW(), pri = t => { const r = LG.mergeResult({ t: t.type, g: t.g }, it, st); return r && r.legend ? 2 : r && r.recipe ? 1 : 0; };
        ts.sort((a, b) => pri(b) - pri(a) || tileValue(it.t, it.g, b.x, b.y, aw) - tileValue(it.t, it.g, a.x, a.y, aw));
        if (LG.place(st, hi, ts[0].x, ts[0].y).ok) continue;
      }
      const b = bestTile(it.t, it.g);
      if (!b || !LG.place(st, hi, b[0], b[1]).ok) return;
    }
  }
  function spend() {
    let guard = 40;
    while (guard-- > 0) {
      const sc = LG.summonCost(st), canS = st.hand.length < LG.HAND_MAX;
      const share = {};
      st.towers.forEach(t => baseShare(t.type, share, Math.pow(2.1, t.g - 1)));
      let bestK = null, bkv = 0;
      for (const type of LG.TOWER_ORDER) {
        if (!share[type]) continue;
        const L = st.kup[type] || 0, c = LG.kupCost(st, type);
        // milestones (abilities) are worth a little extra
        const v = share[type] * (LG.kupPow(L + 1) / LG.kupPow(L) - 1 + ((L + 1) % 5 === 0 && L < 30 ? 0.15 : 0)) / c;
        if (v > bkv) { bkv = v; bestK = type; }
      }
      // legend upgrades: a legend counts like a big share of the garden
      let bestL = null, blv = 0;
      if (st.rules >= 6) for (const type of LG.LEGEND_ORDER) {
        const w = st.towers.filter(t => t.type === type).reduce((a, t) => a + 3 * Math.pow(2.1, t.g - 1), 0);
        if (!w) continue;
        const c = LG.lupCost(st, type), v = w * 0.1 / c;
        if (v > blv) { blv = v; bestL = type; }
      }
      if (bestL && blv > bkv) { bkv = blv; bestK = 'L:' + bestL; }
      const sv = canS ? 1.1 / sc : 0;
      let doSummon;
      // naive: a first-time player who only summons, places and merges (no kind upgrades)
      if (skill === 'naive' || skill === 'path' || skill === 'drop') { if (!canS) return; doSummon = true; }
      else if (skill === 'casual') doSummon = canS && (rnd() < 0.75 || !bestK);
      else doSummon = sv >= bkv;
      if (doSummon) { if (st.gold < sc || !LG.summon(st).ok) return; placeHand(); mergeBoard(); }
      else if (bestK && bestK.startsWith('L:')) { if (!LG.legendUpgrade(st, bestK.slice(2)).ok) return; }
      else if (bestK) { if (st.gold < LG.kupCost(st, bestK) || !LG.kindUpgrade(st, bestK).ok) return; }
      else return;
    }
  }
  function picks() {
    for (const type of LG.TOWER_ORDER) while (LG.kupPicks(st, type) > 0) LG.pickBranch(st, type, skill === 'casual' ? Math.floor(rnd() * 3) : 2);
  }
  function act() { picks(); placeHand(); mergeBoard(); spend(); picks(); }
  return { act };
}

function playGame(mapIdx, seed, skill, opts) {
  opts = opts || {};
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = opts.state || LG.createGame(mapIdx, { seed, endless: opts.endless, towers: opts.towers });
  const bot = st.rules >= 4 ? makeBot4(st, skill, rnd) : makeBot(st, skill, rnd);
  let t = 0, lastAct = 0, autoAt = null;
  const maxT = opts.endless ? 60 * 60 : 60 * 40;
  while (!st.result && t < maxT) {
    if (t - lastAct >= (opts.actEvery || 0.5)) { bot.act(); lastAct = t; }
    if (opts.auto) {
      // the game's automatic waves (ui.js AUTO): 10 s before the first, then 12 s while enemies are out, 4 s once the path is clear
      if (!LG.canCallWave(st)) autoAt = null;
      else {
        if (autoAt == null) autoAt = t + (st.wave === 0 ? 10 : st.enemies.length ? 12 : 4);
        else if (st.wave > 0 && !st.enemies.length && autoAt - t > 4) autoAt = t + 4;
        if (t >= autoAt) { autoAt = null; if (!opts.actEvery) bot.act(); LG.callWave(st); }
      }
    } else if (LG.canCallWave(st) && st.enemies.length === 0) { bot.act(); LG.callWave(st); }
    else if (opts.early && LG.canCallWave(st) && st.enemies.length < 3) LG.callWave(st);
    LG.step(st, LG.DT);
    if (opts.onEvents && st.events.length) opts.onEvents(st.events);
    st.events.length = 0;
    t += LG.DT;
    if (opts.endless && st.wave >= 200) break;
    if (opts.stopAt && st.wave >= opts.stopAt) break;
  }
  return { win: st.result === 'win', lives: st.lives, wave: st.wave, stars: LG.stars(st), time: t, towers: st.towers.length, st };
}

module.exports = { playGame, makeBot, coverage };
