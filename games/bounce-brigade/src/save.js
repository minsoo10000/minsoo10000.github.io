/* 통통 원정대 — save data: schema version, migration, ranks, missions, shop, map, codex, backup. Pure logic, no DOM.
 * Same long-life rules as the rest of 작은 게임 상자:
 *  - The storage key never changes ('bounce-brigade:v1'); the schema number lives inside the data.
 *  - Every schema change adds one step to MIGRATIONS. Steps only add or rename fields, never drop data.
 *  - Unknown fields are kept, so a save written by a newer version survives an older one.
 */
(function (root) {
  'use strict';
  var KEY = 'bounce-brigade:v1', RETIRED_KEY = KEY + ':retired-free';
  var SCHEMA = 1;
  var APP = 'bounce-brigade';
  var BACKUP_FORMAT = 1;
  var WORLD_ORDER = ['meadow', 'cave', 'snow', 'castle'];

  function defaults() {
    return {
      schema: SCHEMA, runs: 0, best: 0, xp: 0, candy: 0, shop: {},
      killsTotal: 0, cratesTotal: 0, coinsTotal: 0, stagesTotal: 0, bossTotal: 0, shotsTotal: 0,
      world: 'meadow', worldClear: {}, worldBest: {}, worldStage: {}, starClear: {}, starSel: {}, stageTop: 0, stageStars: {}, starGifts: 0, journey: null, journeys: 0, journeyBest: 0, journeyWins: 0, jshop: {},
      codexF: {}, codexK: {}, codexB: {}, codexU: {}, codexS: {}, codexR: {}, goalsTaken: {}, stageTask: '', tasksDone: 0, daily: {}, weekly: {}, dailyAll: {}, weeklyAll: {}, recent: [], hpNums: false, hpMarks: false,
      sound: true, vib: false, motion: true, praise: true, topVolley: 0, speed: 1, theme: 'base', tut: false,
      missions: [], missionN: 0, missionsDone: 0, swapReady: true,
      run: null
    };
  }
  var MIGRATIONS = {};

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
      if (k === 'run') { if (d.run != null && !(isObj(d.run) && typeof d.run.key === 'string' && typeof d.run.log === 'string')) d.run = null; continue; }
      if (d[k] == null || typeof d[k] !== typeof def[k] || Array.isArray(def[k]) !== Array.isArray(d[k])) d[k] = def[k];
    }
    d.schema = Math.max(v, SCHEMA);
    d.missions = d.missions.filter(function (m) { return isObj(m) && TPL[m.t]; });
    d.missions.forEach(function (m) { if (CAPS[m.t] && m.need > CAPS[m.t]) m.need = CAPS[m.t]; });   // older saves may hold one nobody can finish
    fillMissions(d);
    // the old capped shop became the endless one: every level bought there moves across, nothing is lost
    var MOVE = { power: 'power', balls: 'balls', hearts: 'hearts', reroll: 'reroll', coins: 'candy' };
    for (var mk in MOVE) if (d.shop[mk] > 0) { d.jshop[MOVE[mk]] = num(d.jshop[MOVE[mk]]) + num(d.shop[mk]); delete d.shop[mk]; }
    for (var jk in d.jshop) d.jshop[jk] = num(d.jshop[jk]);
    if (d.journey != null && !(isObj(d.journey) && typeof d.journey.key === 'string' && d.journey.n >= 1)) d.journey = null;
    if (!worldOpen(d, d.world)) d.world = 'meadow';
    for (var w in d.worldClear) if (d.worldClear[w] && !(d.starClear[w] >= 1)) d.starClear[w] = 1;
    if (!unlocked(d, d.theme, 'theme')) d.theme = 'base';
    if ([1, 2, 3].indexOf(d.speed) < 0) d.speed = 1;
    return d;
  }
  function num(v) { v = Math.floor(+v); return v > 0 && isFinite(v) ? v : 0; }
  function trimKeys(o, keep) { var ks = Object.keys(o).sort(); while (ks.length > keep) delete o[ks.shift()]; }

  // ---------------------------------------------------------------- ranks
  function xpFor(level) { return 100 + 60 * (level - 1); }
  function xpTo(level) { return 100 * (level - 1) + 30 * (level - 1) * (level - 2); }
  function rankOf(xp) {
    var left = num(xp);
    // xp to reach level l is 100(l-1) + 30(l-1)(l-2); solve it so even a huge total takes no time
    var l = Math.max(1, Math.floor(1 + (-70 + Math.sqrt(4900 + 120 * left)) / 60));
    while (l > 1 && xpTo(l) > left) l--;
    while (xpTo(l + 1) <= left) l++;
    left -= xpTo(l);
    var bs = band(l);
    return { level: l, into: left, need: xpFor(l), name: bs[0] + ' ' + bs[1], band: bs[0], sub: bs[1] };
  }
  var BANDS = [[1, '신입'], [3, '견습'], [5, '대원'], [8, '숙련'], [11, '조장'], [15, '대장'], [20, '전설']];
  function band(l) { var n = BANDS[0][1], k = 0; for (var i = 0; i < BANDS.length; i++) if (l >= BANDS[i][0]) { n = BANDS[i][1]; k = l - BANDS[i][0] + 1; } return [n, k]; }
  function rankName(l) { var b = band(l); return b[0] + ' ' + b[1]; }

  // what each rank opens. Worlds open on the map by beating the world before.
  var UNLOCKS = [
    { rank: 2,  id: 'thunder', kind: 'up',    name: '번개 공 강화' },
    { rank: 3,  id: 'sunset',  kind: 'theme', name: '노을 색' },
    { rank: 4,  id: 'pierce',  kind: 'up',    name: '뚫기 공 강화' },
    { rank: 6,  id: 'heavy',   kind: 'up',    name: '쇠공 강화' },
    { rank: 7,  id: 'night',   kind: 'theme', name: '밤 색' },
    { rank: 10, id: 'mint',    kind: 'theme', name: '박하 색' },
    { rank: 14, id: 'gold',    kind: 'theme', name: '금빛 색' }
  ];
  function unlockFor(kind, id) { for (var i = 0; i < UNLOCKS.length; i++) if (UNLOCKS[i].kind === kind && UNLOCKS[i].id === id) return UNLOCKS[i]; return null; }
  function unlocked(d, id, kind) {
    if (id === 'base') return true;
    var u = unlockFor(kind, id);
    return !!u && rankOf(d.xp).level >= u.rank;
  }
  function unlockedUps(d, base) {
    var pool = base.slice(), lv = rankOf(d.xp).level;
    for (var i = 0; i < UNLOCKS.length; i++) if (UNLOCKS[i].kind === 'up' && lv >= UNLOCKS[i].rank) pool.push(UNLOCKS[i].id);
    return pool;
  }
  function nextUnlock(d) {
    var lv = rankOf(d.xp).level;
    for (var i = 0; i < UNLOCKS.length; i++) if (UNLOCKS[i].rank > lv) return UNLOCKS[i];
    return null;
  }
  // stars: after beating a world you can go back deeper, star 1 to 5. Clearing star n opens star n+1.
  var STARS = 5;
  function starsOpen(d, w) { return num(d.starClear[w]); }
  function starOf(d, w) { return Math.max(0, Math.min(starsOpen(d, w), num(d.starSel[w]))); }
  // free expedition worlds open by beating the world before, or by passing that land's boss in the numbered stages
  function worldOpen(d, w) { var i = WORLD_ORDER.indexOf(w); if (i < 0) return false; return i === 0 || !!d.worldClear[WORLD_ORDER[i - 1]] || num(d.stageTop) >= i * 10; }

  // ---------------------------------------------------------------- numbered stages
  var STAGE_COUNT = 80, GIFT_EVERY = 15, GIFT_CANDY = 40;
  function stageOpen(d, n) { return n >= 1 && n <= STAGE_COUNT && n <= num(d.stageTop) + 1; }
  function nextStage(d) { return Math.min(STAGE_COUNT, num(d.stageTop) + 1); }
  function journeyStage(d) { return d.journey && d.journey.key ? num(d.journey.n) : 1; }
  function starTotal(d) { var t = 0; for (var k in d.stageStars) t += num(d.stageStars[k]); return t; }

  // ---------------------------------------------------------------- shop (bought with candy)
  var COST = [80, 240, 600, 1200, 2000];
  var JCOST = [300, 900, 1800, 3000, 4500];     // the journey's starting power costs more, it lasts many tries
  function shopCost(d, id, max) { var lv = num(d.shop[id]); return lv >= max ? 0 : (id === 'power' ? JCOST : COST)[lv]; }
  function buy(d, id, max) {
    var c = shopCost(d, id, max);
    if (!c || d.candy < c) return false;
    d.candy -= c; d.shop[id] = num(d.shop[id]) + 1; return true;
  }

  // the journey's own upgrades: no top, each level costs a bit more than the last
  var JTRACKS = {
    power:  { name: '힘',          text: '모든 공 피해 ×1.2 (곱해져요)', base: 30,  mul: 1.18 },
    balls:  { name: '시작 공',      text: '처음 공 +1',                 base: 40,  mul: 1.2 },
    hearts: { name: '하트',        text: '최대 하트 +1',               base: 120, mul: 1.5 },
    candy:  { name: '사탕 보너스',  text: '받는 사탕 +10%',             base: 60,  mul: 1.25 },
    reroll: { name: '다시 뽑기',    text: '판마다 강화 다시 뽑기 +1번',  base: 150, mul: 1.6 }
  };
  var JTRACK_IDS = ['power', 'balls', 'hearts', 'candy', 'reroll'];
  function jCost(d, id) {
    var t = JTRACKS[id], c = t.base * Math.pow(t.mul, num(d.jshop[id]));
    if (!isFinite(c)) return Infinity;      // only past 10^308 candy, the one number a computer can't hold
    var mag = Math.pow(10, Math.max(0, Math.floor(Math.log(c) / Math.LN10) - 1));
    return Math.round(c / mag) * mag;      // two leading digits, easy to read
  }
  function jBuy(d, id) { if (!JTRACKS[id]) return false; var c = jCost(d, id); if (d.candy < c) return false; d.candy -= c; d.jshop[id] = num(d.jshop[id]) + 1; return true; }
  function journeyLv(d) { return { power: num(d.jshop.power), balls: num(d.jshop.balls), hearts: num(d.jshop.hearts), reroll: num(d.jshop.reroll) }; }
  // candy from one journey stage: more the further you are
  function journeyCandy(d, sum) {
    var base = sum.coins + 2 * sum.stagesCleared + (sum.cause === 'clear' ? 6 + 2 * sum.stageNo : 0);
    return Math.round(base * (1 + 0.1 * num(d.jshop.candy)));
  }

  // the surprise present: every 30 seconds of play, a tap takes about half a stage's candy
  var SURPRISE_EVERY = 30;
  function surpriseCandy(d, stageNo) {
    var n = Math.max(1, Math.floor(num(stageNo)) || 1);
    return Math.max(3, Math.round((3 + n) * (1 + 0.1 * num(d.jshop && d.jshop.candy))));
  }
  function takeSurprise(d, stageNo) { var c = surpriseCandy(d, stageNo); d.candy = num(d.candy) + c; d.surprises = num(d.surprises) + 1; return c; }

  // ---------------------------------------------------------------- collection goals: each pays once, for good
  var BASE_BALLS = ['fire', 'ice', 'thunder', 'split', 'pierce', 'heavy'];
  var GOALS = [
    { id: 'f2',  kind: 'fused', need: 2,  candy: 200 },
    { id: 'r1',  kind: 'res',   need: 1,  track: 'balls',  n: 1 },
    { id: 'f4',  kind: 'fused', need: 4,  track: 'hearts', n: 1 },
    { id: 'r3',  kind: 'res',   need: 3,  track: 'power',  n: 1 },
    { id: 'f7',  kind: 'fused', need: 7,  track: 'balls',  n: 2 },
    { id: 'f10', kind: 'fused', need: 10, track: 'reroll', n: 1 },
    { id: 'r6',  kind: 'res',   need: 6,  track: 'power',  n: 2 },
    { id: 'f15', kind: 'fused', need: 15, track: 'hearts', n: 2 }
  ];
  function goalValue(d, g) {
    if (g.kind === 'res') return Object.keys(d.codexR).length;
    return Object.keys(d.codexB).filter(function (k) { return BASE_BALLS.indexOf(k) < 0; }).length;
  }
  function claimGoals(d) {
    var got = [];
    GOALS.forEach(function (g) {
      if (d.goalsTaken[g.id] || goalValue(d, g) < g.need) return;
      d.goalsTaken[g.id] = 1;
      if (g.candy) d.candy += g.candy; else d.jshop[g.track] = num(d.jshop[g.track]) + g.n;
      got.push(g);
    });
    return got;
  }
  function nextGoal(d) { for (var i = 0; i < GOALS.length; i++) if (!d.goalsTaken[GOALS[i].id]) return GOALS[i]; return null; }

  // ---------------------------------------------------------------- one small challenge on every stage, paid in candy
  function stageTask(n, bricks, bombs) {
    var kind = ['combo', 'quick', 'bomb'][n % 3];
    if (kind === 'bomb' && bombs < 2) kind = 'combo';
    var need = kind === 'combo' ? Math.max(8, Math.ceil(bricks * 0.4)) : kind === 'quick' ? Math.ceil(bricks / 24) + 1 : 2;
    return { kind: kind, need: need, candy: 20 + 3 * Math.min(200, n) };
  }

  // ---------------------------------------------------------------- missions
  // Three at a time. Finishing one gives XP and candy and brings the next, a little bigger. No timers, nothing expires.
  var TPL = {
    kills:   { scope: 'run',   steps: [15, 30, 50, 70, 90, 120],        text: '한 원정에서 몬스터 {n}마리 쓰러뜨리기' },
    crates:  { scope: 'run',   steps: [3, 5, 6, 8, 8, 8],                text: '한 원정에서 상자 {n}개 열기' },
    stages:  { scope: 'run',   steps: [2, 3, 4, 5, 5, 5],                text: '한 원정에서 {n}판 깨기' },
    volley:  { scope: 'run',   steps: [20, 40, 70, 110, 160, 220],       text: '한 번 쏴서 피해 {n} 주기' },
    balls:   { scope: 'run',   steps: [10, 14, 18, 22, 26, 30],          text: '공을 {n}개까지 늘리기' },
    boss:    { scope: 'run',   steps: [1, 1, 1, 1, 1, 1],                text: '두목 쓰러뜨리기' },
    special: { scope: 'run',   steps: [1, 2, 2, 3, 3, 4],                text: '한 원정에서 특별한 공 {n}개 모으기' },
    syn:     { scope: 'run',   steps: [1, 1, 1, 2, 2, 2],                text: '합체 공 {n}개 만들기' },
    safe:    { scope: 'run',   steps: [2, 3, 3, 4, 5, 5],                text: '하트를 잃지 않고 {n}판 깨기' },
    tkills:  { scope: 'total', steps: [60, 150, 300, 500, 800, 1200],    text: '모두 몬스터 {n}마리' },
    tcoins:  { scope: 'total', steps: [30, 80, 160, 300, 500, 800],      text: '모두 동전 {n}개 모으기' },
    daily:   { scope: 'run',   steps: [1, 1, 1, 1, 1, 1],                text: '오늘의 원정 한 번 가기' }
  };
  var TPL_IDS = Object.keys(TPL);
  // the most one trip can hold: a single wall has up to 8 boxes, the eight walls of a daily trip about 600 bricks
  var CAPS = { crates: 8, kills: 600 };
  function hashN(s) { var h = 2166136261 >>> 0; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function target(t, tier) {
    var st = TPL[t].steps, n = st[Math.min(tier, st.length - 1)];
    if (tier >= st.length && TPL[t].scope === 'total') n = Math.round(n * (1 + 0.35 * (tier - st.length + 1)));
    if (tier >= st.length && (t === 'volley' || t === 'kills')) n = Math.round(n * (1 + 0.2 * (tier - st.length + 1)));
    return CAPS[t] ? Math.min(CAPS[t], n) : n;
  }
  function newMission(d) {
    var n = d.missionN++, tier = Math.floor(n / 4), used = d.missions.map(function (m) { return m.t; });
    var h = hashN('m' + n), t = null;
    for (var k = 0; k < TPL_IDS.length; k++) {
      var c = TPL_IDS[(h + k * 5) % TPL_IDS.length];
      if (used.indexOf(c) >= 0) continue;
      if (n < 3 && (c === 'syn' || c === 'boss' || c === 'safe' || c === 'special')) continue;   // first three stay simple
      t = c; break;
    }
    return { t: t, need: target(t, tier), have: 0, tier: tier };
  }
  function fillMissions(d) { while (d.missions.length < 3) d.missions.push(newMission(d)); }
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function missionText(m) { return TPL[m.t].text.replace('{n}', fmtN(m.need)); }
  function reward(m) { return { xp: 40 + 15 * m.tier, candy: 15 + 8 * m.tier }; }
  function missionValue(m, sum) {
    switch (m.t) {
      case 'kills':   return sum.kills;
      case 'crates':  return sum.crates;
      case 'stages':  return sum.stagesCleared;
      case 'volley':  return sum.bestVolley;
      case 'balls':   return sum.balls;
      case 'boss':    return sum.bossKills;
      case 'special': return (sum.specials || []).length + (sum.fused || []).length;
      case 'syn':     return (sum.syn || []).length + (sum.fused || []).length;
      case 'safe':    return sum.heartsLost === 0 ? sum.stagesCleared : num(sum.safeStages);
      case 'tkills':  return m.have + sum.kills;
      case 'tcoins':  return m.have + sum.coins;
      case 'daily':   return sum.mode === 'daily' ? 1 : 0;
    }
    return 0;
  }
  function swapMission(d, i) {
    if (!d.swapReady || !d.missions[i]) return false;
    var old = d.missions.splice(i, 1)[0], m = newMission(d);
    m.tier = old.tier; m.need = target(m.t, old.tier);
    d.missions.splice(i, 0, m); d.swapReady = false; return true;
  }

  // ---------------------------------------------------------------- after a run
  function runXp(sum) { return 10 + (18 + 4 * num(sum.star)) * sum.stagesCleared + Math.floor(sum.kills / 6); }
  function runCandy(sum) { return sum.coins + (4 + 3 * num(sum.star)) * sum.stagesCleared + (sum.cause === 'clear' ? 20 : 0); }
  function recordRun(d, sum, extra) {
    extra = extra || {};
    var r0 = rankOf(d.xp).level;
    var out = { newBest: false, prevBest: d.best, newFoes: [], newBalls: [], newSyn: [], newUps: [], newUnlocks: [], newWorld: null, done: [], xp: 0, candy: 0, rankUp: 0 };
    d.runs++; d.killsTotal += sum.kills; d.cratesTotal += sum.crates; d.coinsTotal += sum.coins; d.stagesTotal += sum.stagesCleared;
    d.bossTotal += sum.bossKills; d.shotsTotal += sum.shots;
    (sum.seen || []).forEach(function (f) { if (!d.codexF[f]) { d.codexF[f] = 1; out.newFoes.push(f); } });
    for (var f in sum.killed) d.codexK[f] = num(d.codexK[f]) + sum.killed[f];
    (sum.specials || []).forEach(function (b) { if (!d.codexB[b]) { d.codexB[b] = 1; out.newBalls.push(b); } });
    (sum.ups || []).forEach(function (u) { if (!d.codexU[u]) { d.codexU[u] = 1; out.newUps.push(u); } });
    (sum.syn || []).forEach(function (s) { if (!d.codexS[s]) { d.codexS[s] = 1; out.newSyn.push(s); } });
    out.newRes = [];
    for (var el in sum.res || {}) { if (!d.codexR[el]) out.newRes.push(el); d.codexR[el] = Math.max(num(d.codexR[el]), sum.res[el]); }
    if (sum.mode === 'free') {
      if (sum.score > d.best) { d.best = sum.score; out.newBest = out.prevBest > 0; }
      var w = sum.world;
      if (sum.score > (d.worldBest[w] || 0)) d.worldBest[w] = sum.score;
      if (sum.stagesCleared > (d.worldStage[w] || 0)) d.worldStage[w] = sum.stagesCleared;
      if (sum.cause === 'clear' && !d.worldClear[w]) {
        d.worldClear[w] = 1;
        var nx = WORLD_ORDER[WORLD_ORDER.indexOf(w) + 1]; if (nx) out.newWorld = nx;
      }
      if (sum.cause === 'clear' && num(sum.star) + 1 > num(d.starClear[w])) { d.starClear[w] = num(sum.star) + 1; out.newStar = num(sum.star) + 1; }
    }
    // a journey stage counts for stars and the journey only when it was played as your own journey (not a friend's code)
    if (sum.mode === 'stage' && sum.stageNo && (!sum.chain || extra.journey)) {
      var n = sum.stageNo, before = num(d.stageStars[n]);
      if (sum.cause === 'clear') {
        out.stageClear = n; out.stars = sum.stars; out.starsBefore = before;
        if (sum.stars > before) d.stageStars[n] = sum.stars;
        if (n > num(d.stageTop)) { d.stageTop = n; out.newStage = n + 1 <= STAGE_COUNT ? n + 1 : 0; }
        // a little candy for every 15 stars, given once
        var gifts = Math.floor(starTotal(d) / GIFT_EVERY);
        if (gifts > num(d.starGifts)) { out.starGift = (gifts - num(d.starGifts)) * GIFT_CANDY; out.candy += out.starGift; d.starGifts = gifts; }
      }
      if (sum.score > d.best) { d.best = sum.score; out.newBest = out.prevBest > 0; }
      // the journey: a cleared stage hands its key on; falling or giving up sends the next journey back to stage 1
      if (sum.chain) {
        if (sum.cause === 'clear' && n > num(d.journeyBest)) { out.journeyBest = n; d.journeyBest = n; }
        if (sum.cause === 'clear' && sum.next) d.journey = { key: sum.next, n: n + 1 };
        else {
          d.journey = null; d.journeys = num(d.journeys) + 1;
          if (sum.cause === 'clear') { out.journeyWin = true; d.journeyWins = num(d.journeyWins) + 1; }
          else out.journeyEnd = n;
        }
      }
    }
    if (sum.mode === 'weekly' && extra.day) {
      var weekly = sum.allBricks ? d.weeklyAll : d.weekly, wrec = weekly[extra.day];
      if (!wrec || sum.score > wrec.s) { weekly[extra.day] = { s: sum.score, c: extra.code || '' }; out.newWeekly = true; }
      trimKeys(weekly, 60);
    }
    if (sum.mode === 'daily' && extra.day) {
      var daily = sum.allBricks ? d.dailyAll : d.daily, rec = daily[extra.day];
      if (!rec || sum.score > rec.s) { daily[extra.day] = { s: sum.score, c: extra.code || '' }; out.newDaily = true; }
      trimKeys(daily, 120);
    }
    d.recent.push(sum.score); if (d.recent.length > 20) d.recent.shift();
    var x = runXp(sum), c = sum.jv >= 2 && extra.journey ? journeyCandy(d, sum) : Math.round(runCandy(sum) * (1 + 0.1 * num(d.jshop.candy)));
    if (sum.cause === 'quit') { x = Math.floor(x / 2); c = Math.floor(c / 2); }
    out.xp += x; out.candy += c;
    for (var i = 0; i < d.missions.length; i++) {
      var m = d.missions[i], v = missionValue(m, sum);
      if (v >= m.need) {
        var rw = reward(m); out.xp += rw.xp; out.candy += rw.candy; d.missionsDone++;
        out.done.push({ text: missionText(m), m: m, xp: rw.xp, candy: rw.candy });
        d.missions.splice(i, 1); i--;
      } else if (TPL[m.t].scope === 'total') m.have = v;
    }
    fillMissions(d); d.swapReady = true;
    d.xp += out.xp; d.candy += out.candy; d.run = null;
    out.goals = claimGoals(d);
    var r1 = rankOf(d.xp).level; out.rankUp = r1 - r0;
    for (var j = 0; j < UNLOCKS.length; j++) if (UNLOCKS[j].rank > r0 && UNLOCKS[j].rank <= r1) out.newUnlocks.push(UNLOCKS[j]);
    return out;
  }

  // ---------------------------------------------------------------- backup
  function makeBackup(get, now) {
    var data = {}, v = get(KEY); if (v != null) data[KEY] = String(v); var retired=get(RETIRED_KEY);if(retired!=null)data[RETIRED_KEY]=String(retired);
    return JSON.stringify({ app: APP, format: BACKUP_FORMAT, schema: SCHEMA, createdAt: new Date(now || Date.now()).toISOString(), data: data }, null, 1);
  }
  function readBackup(text) {
    var b;
    try { b = JSON.parse(String(text || '').trim()); } catch (e) { return { ok: false, err: 'json' }; }
    if (!isObj(b) || !isObj(b.data)) return { ok: false, err: 'shape' };
    var v = b.data[KEY];   // also works on a whole-hub backup (app: 'games-box')
    if (v == null) return { ok: false, err: 'empty' };
    if (typeof v !== 'string' || v.length > 2e6) return { ok: false, err: 'value' };
    // A corrupt inner payload must never become a valid empty save on import.
    var payload;
    try { payload = JSON.parse(v); } catch (e) { return { ok: false, err: 'value' }; }
    if (!isObj(payload)) return { ok: false, err: 'value' };
    var e = {}; e[KEY] = JSON.stringify(migrate(payload));
    if(b.data[RETIRED_KEY]!=null){var archived=b.data[RETIRED_KEY],a;try{a=JSON.parse(archived);}catch(err){return{ok:false,err:'retired'};}if(typeof archived!=='string'||archived.length>2e6||!isObj(a)||!isObj(a.run)||typeof a.run.key!=='string'||typeof a.run.log!=='string')return{ok:false,err:'retired'};e[RETIRED_KEY]=archived;}
    return { ok: true, entries: e, createdAt: b.createdAt || '' };
  }

  var api = { KEY: KEY, RETIRED_KEY: RETIRED_KEY, SCHEMA: SCHEMA, APP: APP, WORLD_ORDER: WORLD_ORDER, defaults: defaults, migrate: migrate, MIGRATIONS: MIGRATIONS,
    GOALS: GOALS, goalValue: goalValue, claimGoals: claimGoals, nextGoal: nextGoal, stageTask: stageTask, UNLOCKS: UNLOCKS, unlocked: unlocked, unlockFor: unlockFor, unlockedUps: unlockedUps, nextUnlock: nextUnlock, worldOpen: worldOpen, STAGE_COUNT: STAGE_COUNT, GIFT_EVERY: GIFT_EVERY, stageOpen: stageOpen, journeyStage: journeyStage, JTRACKS: JTRACKS, JTRACK_IDS: JTRACK_IDS, jCost: jCost, jBuy: jBuy, journeyLv: journeyLv, journeyCandy: journeyCandy, SURPRISE_EVERY: SURPRISE_EVERY, surpriseCandy: surpriseCandy, takeSurprise: takeSurprise, nextStage: nextStage, starTotal: starTotal, STARS: STARS, starsOpen: starsOpen, starOf: starOf,
    recordRun: recordRun, rankOf: rankOf, xpFor: xpFor, rankName: rankName, BANDS: BANDS, TPL: TPL, missionText: missionText, missionValue: missionValue,
    reward: reward, fillMissions: fillMissions, swapMission: swapMission, shopCost: shopCost, buy: buy, COST: COST,
    runXp: runXp, runCandy: runCandy, makeBackup: makeBackup, readBackup: readBackup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BBS = api;
})(typeof window !== 'undefined' ? window : this);
