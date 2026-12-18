// Simple bot players for balance simulation.
'use strict';
const LG = require('../src/engine.js');

function coverage(mapIdx) {
  const geo = LG.mapGeo(mapIdx);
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
  const cov = coverage(st.map);
  const tiles = [];
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y)) tiles.push([x, y]);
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

function playGame(mapIdx, seed, skill, opts) {
  opts = opts || {};
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = opts.state || LG.createGame(mapIdx, { seed, endless: opts.endless, towers: opts.towers });
  const bot = makeBot(st, skill, rnd);
  let t = 0, lastAct = 0;
  const maxT = opts.endless ? 60 * 60 : 60 * 40;
  while (!st.result && t < maxT) {
    if (t - lastAct >= 0.5) { bot.act(); lastAct = t; }
    if (LG.canCallWave(st) && st.enemies.length === 0) { bot.act(); LG.callWave(st); }
    else if (opts.early && LG.canCallWave(st) && st.enemies.length < 3) LG.callWave(st);
    LG.step(st, LG.DT);
    st.events.length = 0;
    t += LG.DT;
    if (opts.endless && st.wave >= 200) break;
    if (opts.stopAt && st.wave >= opts.stopAt) break;
  }
  return { win: st.result === 'win', lives: st.lives, wave: st.wave, stars: LG.stars(st), time: t, towers: st.towers.length, st };
}

module.exports = { playGame, makeBot, coverage };
