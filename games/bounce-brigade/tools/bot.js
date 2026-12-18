// Balance bot for 통통 원정대. node tools/bot.js [runs] [--world cave] [--progress N]
// careful = tries 19 aims and keeps the best, casual = 4 random aims, novice = 2 random aims (a person who aims roughly).
'use strict';
const B = require('../src/engine.js');
if (process.env.TUNE) Object.assign(B.TUNE, JSON.parse(process.env.TUNE));
const args = process.argv.slice(2);
const runs = +(args.find(a => /^\d+$/.test(a)) || 16);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const PROFILES = { careful: 19, casual: 4, novice: 2 };
function lcg(s) { return () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296; }
function danger(st) { const top = B.geoOf(st).ROWS - 4; let d = 0; for (const e of st.ents) if (!e.dead && B.FOES[e.t].kind === 'm') d += Math.max(0, e.row + e.h - top) * (e.hp + e.shield); return d; }
function value(c) { return c.score - c.heartsLost * 400 - danger(c) * 2 - (c.over && c.cause === 'out' ? 1e6 : 0); }
function chooseAim(st, prof, rnd) {
  const n = PROFILES[prof]; let best = 90, bv = -Infinity;
  for (let i = 0; i < n; i++) {
    const k = prof === 'careful' ? 5 + i * 9 + Math.floor(rnd() * 9) : 8 + Math.floor(rnd() * 165);
    const c = B.clone(st); B.shoot(c, k); const v = value(c);
    if (v > bv) { bv = v; best = k; }
  }
  return best;
}
function pickUp(st, rnd) {
  const pref = st.offerKind === 'branch' ? ['a', 'b', 'c'] : st.offerKind === 'relic' ? ['might', 'pouch', 'heart', 'boom', 'star'] : ['more', 'power', 'fire', 'heart', 'split', 'ice', 'thunder', 'heavy', 'pierce', 'first', 'lucky', 'guide'];
  if (rnd() < 0.4) return 'XYZ'[Math.floor(rnd() * st.offer.length)];
  let bi = 0, bp = 99; st.offer.forEach((u, i) => { const p = pref.indexOf(u); if (p < bp) { bp = p; bi = i; } });
  return 'XYZ'[bi];
}
function play(key, prof, seed) {
  const st = B.newGame(key), rnd = lcg(seed); let n = 0;
  while (!st.over && n++ < 400) { if (st.phase === 'pick') { B.input(st, pickUp(st, rnd)); continue; } B.shoot(st, chooseAim(st, prof, rnd)); }
  return st;
}
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
module.exports = { play, chooseAim, pickUp };
// --progress N: one player from a fresh save, N runs in a row with ranks, missions, shop and the map, like a real person would.
function progress(runs, prof) {
  const S = require('../src/save.js'), d = S.defaults(); S.fillMissions(d);
  const log = [], firstClear = {};
  for (let i = 0; i < runs; i++) {
    const key = B.freeKey(5000 + i * 97, S.unlockedUps(d, B.BASE_POOL), d.world, S.journeyLv(d), S.starOf(d, d.world));
    const st = play(key, prof, 11 + i), out = S.recordRun(d, B.summary(st), {});
    if (st.cause === 'clear' && !firstClear[st.world]) firstClear[st.world] = i + 1;
    if (out.newWorld) d.world = out.newWorld;
    else if (d.worldClear.castle) { // after the last world: go deeper where it's easiest
      let pickW = null; for (const w of S.WORLD_ORDER) if ((d.starClear[w] | 0) <= S.STARS && (!pickW || (d.starClear[w] | 0) < (d.starClear[pickW] | 0))) pickW = w;
      if (pickW) { d.world = pickW; d.starSel[pickW] = S.starsOpen(d, pickW); }
    }
    for (;;) { let best = null; for (const id of S.JTRACK_IDS) if (!best || S.jCost(d, id) < S.jCost(d, best)) best = id; if (!S.jBuy(d, best)) break; }
    if ([5, 10, 20, 30, 40, 60, 80].includes(i + 1)) log.push({ run: i + 1, rank: S.rankOf(d.xp).name, world: d.world, stars: Object.values(d.starClear).reduce((a, b) => a + b, 0), candy: d.candy, shop: Object.values(d.jshop).reduce((a, b) => a + b, 0), missionsDone: d.missionsDone });
  }
  return { prof, firstClear, log };
}
// --stages N: every numbered stage, N tries each per profile. Reports clear % and 3-star % per land.
function stages(tries, shopAt) {
  const res = {};
  for (const prof of ['casual', 'novice']) {
    for (let n = 1; n <= B.STAGE_COUNT; n++) {
      const si = B.stageInfo(n), lvl = Math.floor(n / 16), shop = shopAt ? { balls: Math.min(5, lvl), hearts: Math.min(3, Math.floor(lvl / 2)) } : {};
      const pool = B.BASE_POOL.concat(n > 12 ? ['thunder'] : [], n > 30 ? ['pierce'] : [], n > 50 ? ['heavy'] : []);
      const r = res[si.land] = res[si.land] || {}; const p = r[prof] = r[prof] || { n: 0, clear: 0, three: 0, shots: [], boss: 0, bossClear: 0, worst: [] };
      let c = 0;
      for (let t = 0; t < tries; t++) { const st = play(B.stageKey(n, pool, shop), prof, 7 + t * 13 + n); p.n++; p.shots.push(st.shots); if (st.cause === 'clear') { p.clear++; c++; if (st.stars === 3) p.three++; } if (si.boss) { p.boss++; if (st.cause === 'clear') p.bossClear++; } }
      if (c / tries < 0.5) p.worst.push(n);
    }
  }
  for (const l in res) for (const prof in res[l]) { const p = res[l][prof]; res[l][prof] = 'clear ' + Math.round(p.clear / p.n * 100) + '% 3star ' + Math.round(p.three / p.n * 100) + '% shots ' + q(p.shots, 0.5) + ' boss ' + p.bossClear + '/' + p.boss + (p.worst.length ? ' hard ' + p.worst.join(',') : ''); }
  return res;
}
// --endless TRIES [--prof casual]: one player from a fresh save. Each try runs from stage 1 until the hearts run out,
// then the candy goes into the cheapest endless upgrade, again and again. Shows how far each try gets.
function endless(prof, tries, seed, cap) {
  const S = require('../src/save.js'), d = S.defaults(); S.fillMissions(d); const rows = [];
  for (let a = 1; a <= tries; a++) {
    let key = B.journeyKey(1, S.unlockedUps(d, B.BASE_POOL), S.journeyLv(d)), last = 0, shots = 0, earned = 0;
    while (key) {
      const st = play(key, prof, seed++); shots += st.shots; earned += S.recordRun(d, B.summary(st), { journey: true }).candy; last = st.stageNo;
      if (st.cause !== 'clear' || st.stageNo >= cap) break; key = d.journey.key;
    }
    d.journey = null;
    for (;;) { let best = null; for (const id of S.JTRACK_IDS) if (!best || S.jCost(d, id) < S.jCost(d, best)) best = id; if (!S.jBuy(d, best)) break; }
    rows.push({ try: a, reached: last, shots, candy: earned, levels: Object.assign({}, d.jshop) });
  }
  return rows;
}
module.exports.endless = endless;
if (require.main === module && opt('--endless')) {
  for (const prof of (opt('--prof') || 'casual,novice').split(',')) for (const r of endless(prof, +opt('--endless'), 31, +(opt('--cap') || 130))) console.log(prof.padEnd(7), 'try', r.try, 'reached stage', r.reached, '| shots', r.shots, '| candy', r.candy, '| levels', JSON.stringify(r.levels));
} else if (require.main === module && opt('--stages')) {
  const r = stages(+opt('--stages'), args.includes('--shop'));
  for (const l in r) console.log(l.padEnd(8), '|', r.l || '', Object.entries(r[l]).map(([k, v]) => k + ': ' + v).join(' | '));
} else if (require.main === module && opt('--progress')) {
  for (const prof of ['casual', 'novice']) console.log(JSON.stringify(progress(+opt('--progress'), prof)));
} else if (require.main === module) {
  const worlds = opt('--world') ? [opt('--world')] : B.WORLD_IDS;
  const shop = opt('--shop') ? Object.fromEntries(opt('--shop').split(',').map(x => x.split(':')).map(([a, b]) => [a, +b])) : {};
  const out = {};
  for (const w of worlds) {
    out[w] = {};
    for (const prof of Object.keys(PROFILES)) {
      const R = []; for (let i = 0; i < runs; i++) R.push(play(B.freeKey(1000 + i * 31, B.UP_IDS, w, shop, +(opt('--star') || 0)), prof, i + 7));
      out[w][prof] = { clear: (R.filter(s => s.cause === 'clear').length / runs * 100).toFixed(0) + '%', stages: q(R.map(s => s.stagesCleared), 0.5), shots: q(R.map(s => s.shots), 0.5), heartsLost: q(R.map(s => s.heartsLost), 0.5), balls: q(R.map(s => s.balls), 0.5) };
    }
  }
  const st = play('D20261218', 'casual', 3), code = B.shareCode(st);
  out.codeVerifies = B.verify(code).ok;
  console.log(JSON.stringify(out, null, 1));
}
