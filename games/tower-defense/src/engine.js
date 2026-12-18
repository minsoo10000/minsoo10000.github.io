/* 등불 정원 (Lantern Garden) — game engine.
 * Pure logic, no DOM. Deterministic (seeded RNG, fixed timestep).
 * Works in the browser (window.LG) and in Node (module.exports). */
(function (root) {
  'use strict';

  var COLS = 9, ROWS = 14;
  var TUNE = { hp: 1, g1: 0.075, g2: 0.003 };
  var DT = 1 / 60;

  // ---------------------------------------------------------------- RNG
  function rand(st) {
    var t = (st.rng = (st.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function hashSeed(s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  // ---------------------------------------------------------------- data
  var TOWERS = {
    spark: {
      name: '불씨 싹', role: '빠른 단일 공격 · 공중 가능', air: true, ground: true,
      desc: '작은 불씨를 빠르게 쏘는 기본 등불. 싸고 어디에나 잘 맞아요.',
      color: '#ffb347', target: 'first',
      levels: [
        { cost: 50, dmg: 7, rate: 0.5, range: 2.3 },
        { cost: 55, dmg: 13, rate: 0.44, range: 2.5 },
        { cost: 100, dmg: 23, rate: 0.36, range: 2.8 }
      ]
    },
    mortar: {
      name: '도토리 포', role: '범위 공격 · 지상만', air: false, ground: true,
      desc: '도토리를 높이 던져 떨어진 자리 주변을 함께 때려요. 하늘은 못 맞혀요.',
      color: '#c98b4f', target: 'first',
      levels: [
        { cost: 80, dmg: 24, rate: 1.7, range: 2.9, splash: 0.85 },
        { cost: 100, dmg: 44, rate: 1.6, range: 3.1, splash: 0.95 },
        { cost: 180, dmg: 80, rate: 1.45, range: 3.3, splash: 1.1 }
      ]
    },
    frost: {
      name: '서리꽃', role: '둔화 · 주변 전체', air: true, ground: true,
      desc: '찬 꽃가루를 퍼뜨려 주변 적을 느리게 해요. 3단계는 적이 더 아프게 맞아요.',
      color: '#8fd8ff', target: 'first',
      levels: [
        { cost: 65, dmg: 3, rate: 1.0, range: 1.9, slow: 0.35, slowDur: 1.6 },
        { cost: 80, dmg: 6, rate: 1.0, range: 2.1, slow: 0.45, slowDur: 1.7 },
        { cost: 130, dmg: 10, rate: 0.9, range: 2.4, slow: 0.55, slowDur: 1.8, brittle: 0.2 }
      ]
    },
    needle: {
      name: '민들레 저격탑', role: '긴 사거리 · 공중 2배', air: true, ground: true,
      desc: '멀리서 강한 씨앗 바늘을 쏴요. 나는 적에게 두 배로 아파요.',
      color: '#f4f1a8', target: 'strong',
      levels: [
        { cost: 110, dmg: 48, rate: 1.9, range: 4.0, airMul: 2 },
        { cost: 120, dmg: 90, rate: 1.8, range: 4.3, airMul: 2 },
        { cost: 210, dmg: 165, rate: 1.6, range: 4.7, airMul: 2 }
      ]
    },
    lens: {
      name: '햇살 렌즈', role: '갑옷 무시 광선', air: true, ground: true,
      desc: '같은 적을 오래 비출수록 뜨거워지는 광선. 단단한 껍질도 그대로 뚫어요.',
      color: '#ffe066', target: 'first',
      levels: [
        { cost: 125, dpsMin: 8, dpsMax: 55, ramp: 2.0, range: 2.5 },
        { cost: 140, dpsMin: 14, dpsMax: 95, ramp: 2.0, range: 2.7 },
        { cost: 230, dpsMin: 24, dpsMax: 170, ramp: 1.8, range: 3.0 }
      ]
    },
    hive: {
      name: '꿀벌집', role: '수입 · 약한 공격', air: true, ground: true,
      desc: '웨이브를 시작할 때마다 꿀(골드)을 벌어 와요. 벌들이 근처 적을 조금 쏘아요.',
      color: '#ffcf3f', target: 'close',
      levels: [
        { cost: 90, income: 12, dmg: 4, rate: 0.9, range: 1.7 },
        { cost: 90, income: 24, dmg: 6, rate: 0.8, range: 1.8 },
        { cost: 150, income: 40, dmg: 9, rate: 0.7, range: 2.0 }
      ]
    }
  };
  var TOWER_ORDER = ['spark', 'mortar', 'frost', 'needle', 'lens', 'hive'];

  var ENEMIES = {
    blot:   { name: '얼룩이', hp: 32, speed: 1.0, armor: 0, bounty: 4, leak: 1, r: 0.27, gap: 0.8, desc: '평범한 그림자 얼룩' },
    dart:   { name: '날쌘이', hp: 20, speed: 1.85, armor: 0, bounty: 4, leak: 1, r: 0.21, gap: 0.45, desc: '아주 빨라요' },
    shell:  { name: '껍질이', hp: 80, speed: 0.7, armor: 5, bounty: 9, leak: 2, r: 0.33, gap: 1.2, desc: '갑옷 5 — 약한 공격은 잘 안 먹혀요' },
    moth:   { name: '그늘나방', hp: 28, speed: 1.15, armor: 0, bounty: 6, leak: 1, r: 0.25, gap: 0.9, flying: true, desc: '날아서 길을 무시하고 곧장 와요' },
    split:  { name: '갈래이', hp: 60, speed: 0.85, armor: 0, bounty: 7, leak: 1, r: 0.31, gap: 1.1, splits: 3, desc: '쓰러지면 꼬맹이 셋으로 갈라져요' },
    mite:   { name: '꼬맹이', hp: 12, speed: 1.4, armor: 0, bounty: 1, leak: 1, r: 0.15, gap: 0.3, desc: '갈래이 조각' },
    mender: { name: '땜쟁이', hp: 50, speed: 0.9, armor: 0, bounty: 9, leak: 1, r: 0.27, gap: 1.4, heal: 0.1, healR: 1.6, healCd: 2.2, desc: '주변 적을 치료해요' },
    brute:  { name: '덩치', hp: 420, speed: 0.55, armor: 3, bounty: 60, leak: 5, r: 0.44, gap: 3, boss: true, desc: '체력이 많은 중간 보스' },
    lord:   { name: '어둠군주', hp: 1400, speed: 0.42, armor: 6, bounty: 200, leak: 10, r: 0.54, gap: 5, boss: true, slowCap: 0.3, summon: 'blot', summonN: 2, summonCd: 5, desc: '보스 — 졸개를 부르고 둔화에 강해요' }
  };
  var CODE = { b: 'blot', d: 'dart', s: 'shell', m: 'moth', p: 'split', h: 'mender', X: 'brute', L: 'lord' };

  // Map layouts. Path from waypoints (tile coords, axis-aligned). Deco chars:
  // T tree, R rock, W water, M mushroom, F flowers (buildable deco), . grass.
  var MAPS = [
    {
      id: 'moss', name: '이끼 오솔길', sub: '첫 번째 밤', gold: 200, lives: 20, hpMul: 1.5, grow: 0.2, unlock: 'frost',
      towers: ['spark', 'mortar'],
      paths: [[[1, -1], [1, 3], [7, 3], [7, 7], [1, 7], [1, 11], [4, 11], [4, 12]]],
      deco: [
        'T....F.TT',
        '..F......',
        '....M...T',
        '.........',
        'M.....F..',
        '...F.....',
        'T........',
        '.........',
        '..F...M..',
        '.....T...',
        'T......F.',
        '.........',
        'M.F....TT',
        'TTT...TTT'],
      waves: ['b6', 'b9', 'b6 d5', 'b10 d6', 's3 b6', 'd10 b8', 's5 d8', 'b14 s4', 'd12 s6', 'b8 X1 b8']
    },
    {
      id: 'mush', name: '버섯 고개', sub: '날개 달린 그림자', gold: 220, lives: 20, hpMul: 1.9, grow: 0.15, unlock: 'needle',
      towers: ['spark', 'mortar', 'frost'],
      paths: [[[7, -1], [7, 2], [2, 2], [2, 5], [6, 5], [6, 9], [2, 9], [2, 12], [5, 12]]],
      deco: [
        'MM...T...',
        'T........',
        '........M',
        '.M..F....',
        '........T',
        '.........',
        'T..M.....',
        '....F...M',
        '.........',
        'M........',
        '......F.T',
        '..T......',
        '.........',
        'MTT..MMTT'],
      waves: ['b10', 'd8 b6', 'm5', 'b10 m5', 'p3 b6', 's5 d8', 'm10', 'p6 s3', 'd14 m6', 's6 p5', 'b18 m8', 'X1 p6 m8']
    },
    {
      id: 'brook', name: '개울 다리', sub: '두 갈래 길', gold: 240, lives: 20, hpMul: 2.0, unlock: 'lens',
      towers: ['spark', 'mortar', 'frost', 'needle'],
      paths: [
        [[1, -1], [1, 4], [4, 4], [4, 7], [7, 7], [7, 10], [4, 10], [4, 12]],
        [[7, -1], [7, 4], [4, 4], [4, 7], [7, 7], [7, 10], [4, 10], [4, 12]]
      ],
      deco: [
        'T.T...T.T',
        '...M.....',
        '.........',
        '..F...F..',
        '.........',
        'WW.......',
        'WWW......',
        'WWWW.....',
        '.WWW.....',
        '..WW....M',
        'T..W.....',
        '.........',
        'TT.....TT',
        'TTT...TTT'],
      waves: ['b12', 'd12', 'm8', 's6 b8', 'h2 b10', 'p6 d8', 'm12 h2', 's8 h3', 'd18 p5', 'X1 b12', 'm14 s6', 'h4 s8 d10', 'p10 m10', 'X2 h4 s6']
    },
    {
      id: 'marsh', name: '반딧불 늪', sub: '구불구불한 늪길', gold: 260, lives: 20, hpMul: 2.1, unlock: 'hive',
      towers: ['spark', 'mortar', 'frost', 'needle', 'lens'],
      paths: [[[-1, 1], [7, 1], [7, 4], [1, 4], [1, 7], [7, 7], [7, 10], [1, 10], [1, 12], [4, 12]]],
      deco: [
        'W..T...WW',
        '........W',
        '.W.....W.',
        'WW..M....',
        '.........',
        '.......WW',
        'W.F.....W',
        '.........',
        'WW.......',
        '...M...WW',
        '.........',
        '..W....W.',
        '......WWW',
        'WWW...WWW'],
      waves: ['b14', 'm10', 'd14 s4', 'm12 p4', 'h3 s8', 'm16', 'p8 d12', 'X1 m10', 's10 h4', 'm18 d10', 'p10 h4', 'X2 s8', 'm20 h4', 'd20 p10 s8', 'L1 b10 m10']
    },
    {
      id: 'gate', name: '어둠의 문', sub: '마지막 밤', gold: 300, lives: 20, hpMul: 1.65, unlock: null,
      towers: ['spark', 'mortar', 'frost', 'needle', 'lens', 'hive'],
      paths: [
        [[-1, 2], [2, 2], [2, 6], [4, 6], [4, 9], [1, 9], [1, 12], [4, 12], [4, 13]],
        [[9, 2], [6, 2], [6, 6], [4, 6], [4, 9], [1, 9], [1, 12], [4, 12], [4, 13]]
      ],
      deco: [
        'RR..M..RR',
        'R.......R',
        '.........',
        '....R....',
        'M.......M',
        '.........',
        'R.......R',
        '.........',
        '......M..',
        '.........',
        '..F......',
        '.......R.',
        '.........',
        'RRR...RRR'],
      waves: ['b16', 'd16', 'm12 s4', 'p8 b10', 'h4 s8', 'm16 d12', 'X1 p8', 's12 h4', 'm20 d14', 'L1 b12', 'p12 m12', 's14 h5', 'X3 d16', 'm24 h5', 'p14 s10', 'L1 X2', 'm26 d20 h6', 'L2 s10 m14']
    }
  ];

  // ---------------------------------------------------------------- geometry
  var geoCache = {};
  function mapGeo(mapIdx) {
    if (geoCache[mapIdx]) return geoCache[mapIdx];
    var m = MAPS[mapIdx];
    var grid = [];
    for (var y = 0; y < ROWS; y++) {
      grid.push([]);
      for (var x = 0; x < COLS; x++) {
        var c = (m.deco[y] && m.deco[y][x]) || '.';
        grid[y].push(c);
      }
    }
    var paths = m.paths.map(function (wp) {
      var pts = wp.map(function (p) { return { x: p[0] + 0.5, y: p[1] + 0.5 }; });
      var segs = [], total = 0;
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        var len = Math.hypot(b.x - a.x, b.y - a.y);
        segs.push({ ax: a.x, ay: a.y, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len, len: len, start: total });
        total += len;
        // rasterize tiles
        var sx = wp[i][0], sy = wp[i][1], ex = wp[i + 1][0], ey = wp[i + 1][1];
        var stepx = Math.sign(ex - sx), stepy = Math.sign(ey - sy);
        var cx = sx, cy = sy;
        for (;;) {
          if (cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS) grid[cy][cx] = '#';
          if (cx === ex && cy === ey) break;
          cx += stepx; cy += stepy;
        }
      }
      return { pts: pts, segs: segs, total: total };
    });
    var goal = paths[0].pts[paths[0].pts.length - 1];
    var flyStarts = paths.map(function (p) { return p.pts[0]; });
    geoCache[mapIdx] = { grid: grid, paths: paths, goal: goal, flyStarts: flyStarts };
    return geoCache[mapIdx];
  }

  function pathPos(path, d) {
    if (d <= 0) { var s0 = path.segs[0]; return { x: s0.ax + s0.dx * d, y: s0.ay + s0.dy * d, dx: s0.dx, dy: s0.dy }; }
    for (var i = 0; i < path.segs.length; i++) {
      var s = path.segs[i];
      if (d <= s.start + s.len || i === path.segs.length - 1) {
        var t = d - s.start;
        return { x: s.ax + s.dx * t, y: s.ay + s.dy * t, dx: s.dx, dy: s.dy };
      }
    }
  }

  function isBuildable(mapIdx, x, y) {
    if (!(x >= 0 && y >= 0 && x < COLS && y < ROWS) || x % 1 || y % 1) return false;
    var c = mapGeo(mapIdx).grid[y][x];
    return c === '.' || c === 'F';
  }

  // ---------------------------------------------------------------- waves
  function parseWave(str) {
    return str.split(/\s+/).filter(Boolean).map(function (tok) {
      var type = CODE[tok[0]];
      if (!type) throw new Error('bad wave token ' + tok);
      return { type: type, count: parseInt(tok.slice(1), 10) || 1 };
    });
  }

  // Endless waves: procedural, deterministic per map+wave.
  // salt (daily challenge) changes the waves; no salt keeps the original endless waves unchanged.
  function endlessWave(mapIdx, n, salt) {
    var st = { rng: hashSeed('endless:' + mapIdx + ':' + n + (salt != null ? ':' + salt : '')) };
    var pool = ['blot', 'dart', 'shell', 'moth', 'split', 'mender'];
    var groups = [];
    if (n % 10 === 0) groups.push({ type: 'lord', count: Math.max(1, Math.floor(n / 20)) });
    else if (n % 5 === 0) groups.push({ type: 'brute', count: 1 + Math.floor(n / 15) });
    var k = 2 + (n > 12 ? 1 : 0);
    for (var i = 0; i < k; i++) {
      var t = pool[Math.floor(rand(st) * pool.length)];
      var base = { blot: 12, dart: 12, shell: 6, moth: 10, split: 6, mender: 3 }[t];
      groups.push({ type: t, count: base + Math.floor(n * 0.6 * (rand(st) * 0.5 + 0.75)) });
    }
    return groups;
  }

  function waveGroups(st, n) { // n is 1-based
    if (st.endless) return endlessWave(st.map, n, st.salt);
    var m = MAPS[st.map];
    return parseWave(m.waves[n - 1]);
  }
  function totalWaves(st) { return st.endless ? Infinity : MAPS[st.map].waves.length; }

  function hpScale(st, n) {
    var m = MAPS[st.map];
    var k = n - 1;
    var mul = TUNE.hp * m.hpMul * (1 + (m.grow || TUNE.g1) * k + TUNE.g2 * k * k);
    if (st.endless) mul = m.hpMul * (1 + 0.09 * k + 0.0045 * k * k);
    return mul * (st.hard ? 1.35 : 1) * (st.hpMul || 1);
  }

  // ---------------------------------------------------------------- state
  function createGame(mapIdx, opts) {
    opts = opts || {};
    var m = MAPS[mapIdx];
    mapGeo(mapIdx);
    return {
      v: 1,
      map: mapIdx,
      endless: !!opts.endless,
      hard: !!opts.hard,
      hpMul: opts.hpMul || 1,
      rng: (opts.seed != null ? opts.seed : 12345) >>> 0,
      time: 0,
      gold: m.gold + (opts.endless ? 100 : 0) + (opts.goldBonus || 0),
      lives: opts.lives || m.lives,
      maxLives: opts.lives || m.lives,
      salt: opts.salt != null ? opts.salt : null,
      daily: opts.daily || 0,
      tick: 0,
      wave: 0,
      rewarded: 0,
      queue: [],
      enemies: [],
      towers: [],
      shots: [],
      nextId: 1,
      result: null,
      events: [],
      stats: { kills: 0, leaked: 0, earned: 0, built: 0 },
      allowed: (opts.towers || m.towers).slice()
    };
  }

  function emit(st, ev) { if (st.events.length < 400) st.events.push(ev); }

  function towerAt(st, x, y) {
    for (var i = 0; i < st.towers.length; i++) if (st.towers[i].x === x && st.towers[i].y === y) return st.towers[i];
    return null;
  }
  function towerById(st, id) {
    for (var i = 0; i < st.towers.length; i++) if (st.towers[i].id === id) return st.towers[i];
    return null;
  }

  function canBuild(st, type, x, y) {
    if (st.result) return 'over';
    if (!TOWERS[type]) return 'type';
    if (st.allowed.indexOf(type) < 0) return 'locked';
    if (!isBuildable(st.map, x, y)) return 'tile';
    if (towerAt(st, x, y)) return 'occupied';
    if (st.gold < TOWERS[type].levels[0].cost) return 'gold';
    return null;
  }

  function build(st, type, x, y) {
    var err = canBuild(st, type, x, y);
    if (err) return { ok: false, err: err };
    var cost = TOWERS[type].levels[0].cost;
    st.gold -= cost;
    var t = { id: st.nextId++, type: type, x: x, y: y, cx: x + 0.5, cy: y + 0.5, lvl: 0, spent: cost, cd: 0.2, target: TOWERS[type].target, beam: 0, beamT: 0, aim: -Math.PI / 2, dealt: 0, kills: 0 };
    st.towers.push(t);
    st.stats.built++;
    logMove(st, ['b', st.allowed.indexOf(type), x, y]);
    emit(st, { k: 'build', x: t.cx, y: t.cy, type: type });
    return { ok: true, tower: t };
  }

  function upgradeCost(t) {
    var L = TOWERS[t.type].levels;
    return t.lvl + 1 < L.length ? L[t.lvl + 1].cost : null;
  }
  function upgrade(st, id) {
    var t = towerById(st, id);
    if (!t || st.result) return { ok: false, err: 'none' };
    var c = upgradeCost(t);
    if (c == null) return { ok: false, err: 'max' };
    if (st.gold < c) return { ok: false, err: 'gold' };
    st.gold -= c; t.spent += c; t.lvl++;
    logMove(st, ['u', id]);
    emit(st, { k: 'upgrade', x: t.cx, y: t.cy, type: t.type, lvl: t.lvl });
    return { ok: true, tower: t };
  }
  function sellValue(t) { return Math.floor(t.spent * 0.7); }
  function sell(st, id) {
    var t = towerById(st, id);
    if (!t || st.result) return { ok: false };
    var v = sellValue(t);
    st.gold += v;
    st.towers.splice(st.towers.indexOf(t), 1);
    logMove(st, ['s', id]);
    emit(st, { k: 'sell', x: t.cx, y: t.cy, gold: v });
    return { ok: true, gold: v };
  }
  function setTargeting(st, id, mode) {
    var t = towerById(st, id);
    if (t && t.target !== mode && TGT.indexOf(mode) >= 0) { t.target = mode; logMove(st, ['t', id, TGT.indexOf(mode)]); }
  }

  function canCallWave(st) {
    if (st.result) return false;
    if (st.wave >= totalWaves(st)) return false;
    return st.queue.length === 0;
  }
  function earlyBonus(st) {
    if (st.wave === 0 || st.enemies.length === 0) return 0;
    return Math.round(6 + st.wave * 1.5);
  }

  function callWave(st) {
    if (!canCallWave(st)) return { ok: false };
    var bonus = earlyBonus(st);
    if (bonus) { st.gold += bonus; st.stats.earned += bonus; emit(st, { k: 'early', gold: bonus }); }
    logMove(st, ['c']);
    st.wave++;
    var n = st.wave;
    // hive income
    var income = 0;
    st.towers.forEach(function (t) {
      if (t.type === 'hive') {
        var inc = TOWERS.hive.levels[t.lvl].income;
        income += inc;
        emit(st, { k: 'coin', x: t.cx, y: t.cy, gold: inc });
      }
    });
    st.gold += income; st.stats.earned += income;
    var groups = waveGroups(st, n);
    var geo = mapGeo(st.map);
    var at = st.time + 0.4, pathRot = 0;
    var scale = hpScale(st, n);
    groups.forEach(function (g) {
      var def = ENEMIES[g.type];
      for (var i = 0; i < g.count; i++) {
        st.queue.push({ at: at, type: g.type, path: pathRot % geo.paths.length, scale: scale, wave: n });
        pathRot++;
        at += def.gap * (geo.paths.length > 1 ? 0.75 : 1);
      }
      at += 1.2;
    });
    emit(st, { k: 'wave', n: n, boss: groups.some(function (g) { return ENEMIES[g.type].boss; }) });
    return { ok: true, bonus: bonus, income: income };
  }

  function spawnEnemy(st, type, pathIdx, scale, dist, x, y) {
    var def = ENEMIES[type];
    var geo = mapGeo(st.map);
    var hp = Math.round(def.hp * scale);
    var e = {
      id: st.nextId++, type: type, hp: hp, maxHp: hp, armor: def.armor, speed: def.speed,
      flying: !!def.flying, path: pathIdx, dist: dist || 0, x: 0, y: 0, slow: 0, slowT: 0, brittleT: 0,
      healCd: def.healCd || 0, summonCd: def.summonCd || 0, flash: 0, scale: scale, wob: rand(st) * 6.28
    };
    if (e.flying) {
      var s = geo.flyStarts[pathIdx % geo.flyStarts.length];
      e.fx = s.x; e.fy = s.y;
      var dx = geo.goal.x - s.x, dy = geo.goal.y - s.y, L = Math.hypot(dx, dy);
      e.fdx = dx / L; e.fdy = dy / L; e.flen = L;
    }
    placeEnemy(st, e);
    if (x != null) { e.x = x; e.y = y; }
    st.enemies.push(e);
    return e;
  }

  function placeEnemy(st, e) {
    if (e.flying) {
      e.x = e.fx + e.fdx * e.dist; e.y = e.fy + e.fdy * e.dist; e.dx = e.fdx; e.dy = e.fdy;
    } else {
      var p = pathPos(mapGeo(st.map).paths[e.path], e.dist);
      e.x = p.x; e.y = p.y; e.dx = p.dx; e.dy = p.dy;
    }
  }
  function remaining(st, e) {
    if (e.flying) return e.flen - e.dist;
    return mapGeo(st.map).paths[e.path].total - e.dist;
  }
  // predicted position after t seconds (no slow change)
  function predict(st, e, t) {
    var d = e.dist + e.speed * (1 - e.slow) * t;
    if (e.flying) return { x: e.fx + e.fdx * d, y: e.fy + e.fdy * d };
    var p = pathPos(mapGeo(st.map).paths[e.path], Math.min(d, mapGeo(st.map).paths[e.path].total));
    return { x: p.x, y: p.y };
  }

  // ---------------------------------------------------------------- combat
  function damage(st, e, raw, opt) {
    if (e.hp <= 0) return 0;
    opt = opt || {};
    var dmg = opt.pierce ? raw : Math.max(raw * 0.25, raw - e.armor);
    if (e.brittleT > 0) dmg *= 1 + e.brittleAmt;
    dmg = Math.max(0.5, dmg);
    e.hp -= dmg;
    e.flash = 0.12;
    if (opt.tower) opt.tower.dealt += Math.min(dmg, dmg + e.hp);
    if (!opt.quiet) emit(st, { k: 'hit', x: e.x, y: e.y, dmg: dmg, kind: opt.kind || 'hit', id: e.id });
    if (e.hp <= 0) kill(st, e, opt.tower);
    return dmg;
  }

  function kill(st, e, tower) {
    var def = ENEMIES[e.type];
    st.gold += def.bounty; st.stats.earned += def.bounty; st.stats.kills++;
    if (tower) tower.kills++;
    emit(st, { k: 'kill', x: e.x, y: e.y, type: e.type, gold: def.bounty, r: def.r, boss: !!def.boss });
    if (def.splits) {
      for (var i = 0; i < def.splits; i++) {
        var back = (i - 1) * 0.22;
        var m = spawnEnemy(st, 'mite', e.path, e.scale, Math.max(0, e.dist + back));
        if (e.flying) { m.x = e.x; m.y = e.y; }
      }
    }
  }

  function inRange(t, e, r) {
    var dx = e.x - t.cx, dy = e.y - t.cy;
    return dx * dx + dy * dy <= r * r;
  }
  function canHit(def, e) { return e.flying ? def.air : def.ground; }

  function pickTarget(st, t, def, lv) {
    var best = null, bestV = 0;
    for (var i = 0; i < st.enemies.length; i++) {
      var e = st.enemies[i];
      if (e.hp <= 0 || !canHit(def, e) || !inRange(t, e, lv.range)) continue;
      if (e.dist < 0 && !e.flying) continue;
      var v;
      if (t.target === 'first') v = -remaining(st, e);
      else if (t.target === 'last') v = remaining(st, e);
      else if (t.target === 'strong') v = e.hp + (e.flying && lv.airMul ? e.hp : 0);
      else v = -Math.hypot(e.x - t.cx, e.y - t.cy);
      if (!best || v > bestV) { best = e; bestV = v; }
    }
    return best;
  }

  function enemyById(st, id) {
    for (var i = 0; i < st.enemies.length; i++) if (st.enemies[i].id === id) return st.enemies[i];
    return null;
  }

  function updateTower(st, t, dt) {
    var def = TOWERS[t.type], lv = def.levels[t.lvl];
    t.cd -= dt;
    if (t.type === 'lens') {
      var cur = t.beam ? enemyById(st, t.beam) : null;
      if (!cur || cur.hp <= 0 || !inRange(t, cur, lv.range + 0.15)) {
        var nt = pickTarget(st, t, def, lv);
        if (!nt) { t.beam = 0; t.beamT = 0; return; }
        if (!cur || nt.id !== cur.id) t.beamT = 0;
        cur = nt; t.beam = nt.id;
      }
      t.beamT += dt;
      var f = Math.min(1, t.beamT / lv.ramp);
      var dps = lv.dpsMin + (lv.dpsMax - lv.dpsMin) * f;
      t.aim = Math.atan2(cur.y - t.cy, cur.x - t.cx);
      damage(st, cur, dps * dt, { pierce: true, tower: t, quiet: true });
      t.beamAcc = (t.beamAcc || 0) + dps * dt;
      if (t.beamAcc >= 12 || cur.hp <= 0) { emit(st, { k: 'hit', x: cur.x, y: cur.y, dmg: t.beamAcc, kind: 'beam' }); t.beamAcc = 0; }
      return;
    }
    if (t.cd > 0) return;
    if (t.type === 'frost') {
      var any = false;
      for (var i = 0; i < st.enemies.length; i++) {
        var e = st.enemies[i];
        if (e.hp <= 0 || !inRange(t, e, lv.range)) continue;
        any = true;
        var def2 = ENEMIES[e.type];
        var s = Math.min(lv.slow, def2.slowCap != null ? def2.slowCap : 1);
        if (s >= e.slow || e.slowT <= 0) { e.slow = s; }
        e.slowT = Math.max(e.slowT, lv.slowDur);
        if (lv.brittle) { e.brittleT = lv.slowDur; e.brittleAmt = lv.brittle; }
        damage(st, e, lv.dmg, { tower: t, kind: 'frost', quiet: true });
      }
      if (any) { emit(st, { k: 'pulse', x: t.cx, y: t.cy, r: lv.range, type: 'frost' }); t.cd = lv.rate; }
      return;
    }
    var tg = pickTarget(st, t, def, lv);
    if (!tg) return;
    t.cd = lv.rate;
    t.aim = Math.atan2(tg.y - t.cy, tg.x - t.cx);
    if (t.type === 'mortar') {
      var fl = 0.6;
      var p = predict(st, tg, fl);
      st.shots.push({ k: 'arc', sx: t.cx, sy: t.cy, tx: p.x, ty: p.y, t: 0, dur: fl, dmg: lv.dmg, splash: lv.splash, tower: t.id });
    } else {
      var spd = t.type === 'needle' ? 16 : t.type === 'hive' ? 6 : 10;
      var dmg = lv.dmg;
      st.shots.push({ k: t.type, x: t.cx, y: t.cy, target: tg.id, spd: spd, dmg: dmg, airMul: lv.airMul || 1, tower: t.id, lx: tg.x, ly: tg.y });
    }
    emit(st, { k: 'fire', type: t.type, x: t.cx, y: t.cy, lvl: t.lvl });
  }

  function updateShots(st, dt) {
    var keep = [];
    for (var i = 0; i < st.shots.length; i++) {
      var s = st.shots[i];
      var tw = towerById(st, s.tower);
      if (s.k === 'arc') {
        s.t += dt;
        if (s.t >= s.dur) {
          var hitAny = 0;
          for (var j = 0; j < st.enemies.length; j++) {
            var e = st.enemies[j];
            if (e.hp <= 0 || e.flying) continue;
            var d = Math.hypot(e.x - s.tx, e.y - s.ty);
            if (d <= s.splash + ENEMIES[e.type].r * 0.5) {
              var fall = d < s.splash * 0.4 ? 1 : 0.65;
              damage(st, e, s.dmg * fall, { tower: tw, kind: 'boom' });
              hitAny++;
            }
          }
          emit(st, { k: 'boom', x: s.tx, y: s.ty, r: s.splash, n: hitAny });
          continue;
        }
        keep.push(s);
        continue;
      }
      var tg = enemyById(st, s.target);
      if (tg && tg.hp > 0) { s.lx = tg.x; s.ly = tg.y; }
      var dx = s.lx - s.x, dy = s.ly - s.y, dist = Math.hypot(dx, dy);
      var step = s.spd * dt;
      if (dist <= step + 0.08) {
        if (tg && tg.hp > 0) damage(st, tg, s.dmg * (tg.flying ? s.airMul : 1), { tower: tw, kind: s.k });
        else if (!tg || tg.hp <= 0) {
          // retarget a nearby enemy so shots aren't wasted
          var alt = null, ad = 0.7;
          for (var k = 0; k < st.enemies.length; k++) {
            var en = st.enemies[k];
            if (en.hp <= 0) continue;
            var dd = Math.hypot(en.x - s.x, en.y - s.y);
            if (dd < ad && (en.flying ? TOWERS[s.k].air : TOWERS[s.k].ground)) { alt = en; ad = dd; }
          }
          if (alt) { s.target = alt.id; keep.push(s); continue; }
        }
        continue;
      }
      s.x += dx / dist * step; s.y += dy / dist * step;
      keep.push(s);
    }
    st.shots = keep;
  }

  function updateEnemies(st, dt) {
    var geo = mapGeo(st.map);
    for (var i = 0; i < st.enemies.length; i++) {
      var e = st.enemies[i];
      if (e.hp <= 0) continue;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
      if (e.brittleT > 0) e.brittleT -= dt;
      if (e.flash > 0) e.flash -= dt;
      var def = ENEMIES[e.type];
      e.dist += e.speed * (1 - e.slow) * dt;
      e.wob += dt * (3 + e.speed * 2);
      placeEnemy(st, e);
      if (def.heal) {
        e.healCd -= dt;
        if (e.healCd <= 0) {
          e.healCd = def.healCd;
          var healed = 0;
          for (var j = 0; j < st.enemies.length; j++) {
            var o = st.enemies[j];
            if (o === e || o.hp <= 0 || o.hp >= o.maxHp) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) <= def.healR) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * def.heal); healed++; }
          }
          if (healed) emit(st, { k: 'heal', x: e.x, y: e.y, r: def.healR });
        }
      }
      if (def.summon) {
        e.summonCd -= dt;
        if (e.summonCd <= 0 && !e.flying) {
          e.summonCd = def.summonCd;
          for (var q = 0; q < def.summonN; q++) spawnEnemy(st, def.summon, e.path, e.scale * 0.8, Math.max(0, e.dist - 0.4 - q * 0.35));
          emit(st, { k: 'summon', x: e.x, y: e.y });
        }
      }
      if (remaining(st, e) <= 0) {
        e.hp = 0; e.leaked = true;
        st.lives -= def.leak; st.stats.leaked += def.leak;
        emit(st, { k: 'leak', x: geo.goal.x, y: geo.goal.y, n: def.leak, boss: !!def.boss });
      }
    }
    st.enemies = st.enemies.filter(function (e) { return e.hp > 0; });
  }

  function step(st, dt) {
    if (st.result) return;
    dt = dt || DT;
    st.time += dt;
    st.tick = (st.tick || 0) + 1;
    // spawn
    while (st.queue.length && st.queue[0].at <= st.time) {
      var q = st.queue.shift();
      spawnEnemy(st, q.type, q.path, q.scale, -0.4);
    }
    for (var i = 0; i < st.towers.length; i++) updateTower(st, st.towers[i], dt);
    updateShots(st, dt);
    updateEnemies(st, dt);
    if (st.lives <= 0) {
      st.lives = 0; st.result = 'lose';
      emit(st, { k: 'lose' });
      return;
    }
    if (st.queue.length === 0 && st.enemies.length === 0 && st.wave > st.rewarded) {
      st.rewarded = st.wave;
      var b = 20 + st.wave * 3;
      st.gold += b; st.stats.earned += b;
      emit(st, { k: 'clear', n: st.wave, gold: b });
      if (st.wave >= totalWaves(st)) { st.result = 'win'; emit(st, { k: 'win' }); }
    }
  }

  function stars(st) {
    if (st.result !== 'win') return 0;
    if (st.lives >= st.maxLives) return 3;
    if (st.lives >= st.maxLives * 0.5) return 2;
    return 1;
  }

  // wave preview: summary of groups for wave n
  function wavePreview(st, n) {
    if (n > totalWaves(st)) return null;
    var groups = waveGroups(st, n);
    var sc = hpScale(st, n);
    return groups.map(function (g) {
      var d = ENEMIES[g.type];
      return { type: g.type, count: g.count, hp: Math.round(d.hp * sc), name: d.name, flying: !!d.flying, boss: !!d.boss, armor: d.armor };
    });
  }

  function newTypesIn(st, n) {
    if (st.endless || n < 1 || n > MAPS[st.map].waves.length) return [];
    var seen = {};
    for (var i = 0; i < st.map; i++) MAPS[i].waves.forEach(function (w) { parseWave(w).forEach(function (g) { seen[g.type] = 1; }); });
    for (var k = 1; k < n; k++) parseWave(MAPS[st.map].waves[k - 1]).forEach(function (g) { seen[g.type] = 1; });
    return parseWave(MAPS[st.map].waves[n - 1]).map(function (g) { return g.type; }).filter(function (t, i, a) { return !seen[t] && a.indexOf(t) === i; });
  }

  // ---------------------------------------------------------------- today's challenge
  // Same run for everyone on the same calendar date, computed from the date alone (no server).
  // The player's moves are logged (tick + action) so a result can be re-simulated and checked.
  var DAILY_MODS = [
    { id: 'calm', name: '고요한 밤', desc: '특별한 규칙 없음' },
    { id: 'hard', name: '단단한 그림자', desc: '그림자 체력 +20%', hpMul: 1.2 },
    { id: 'rich', name: '풍성한 정원', desc: '시작 골드 +150', goldBonus: 150 },
    { id: 'thin', name: '가느다란 불빛', desc: '등불 심장 10개', lives: 10 }
  ];
  function dayKey(d) { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function validDayKey(k) {
    k = +k; if (!(k >= 20000101 && k <= 99991231)) return false;
    var y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, d = k % 100, t = new Date(y, m - 1, d);
    return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
  }
  function dailyRule(day) {
    var st = { rng: hashSeed('daily:' + day) };
    var map = Math.floor(rand(st) * MAPS.length);
    var pool = TOWER_ORDER.slice(), towers = [];
    while (towers.length < 4) towers.push(pool.splice(Math.floor(rand(st) * pool.length), 1)[0]);
    if (!towers.some(function (t) { return TOWERS[t].air && t !== 'hive'; })) towers[0] = 'spark';
    towers = TOWER_ORDER.filter(function (t) { return towers.indexOf(t) >= 0; });
    var mod = DAILY_MODS[Math.floor(rand(st) * DAILY_MODS.length)];
    return { day: day, map: map, towers: towers, mod: mod, seed: hashSeed('daily-seed:' + day) };
  }
  function dailyGame(day) {
    var r = dailyRule(day);
    var st = createGame(r.map, { endless: true, seed: r.seed, salt: 'd' + day, daily: day, towers: r.towers, hpMul: r.mod.hpMul || 1, goldBonus: r.mod.goldBonus || 0, lives: r.mod.lives || 0 });
    st.log = [];
    return st;
  }
  // waves fully survived (the wave in progress at a loss does not count)
  function dailyScore(st) { return Math.max(0, st.wave - (st.result === 'lose' || st.enemies.length || st.queue.length ? 1 : 0)); }

  // Share code: LG1-<day>-<score>-<moves>-<check>. Moves are base36 "tick.op.a.b" joined by "_".
  var OPS = { b: 1, u: 1, s: 1, t: 1, c: 1 }, TGT = ['first', 'last', 'strong', 'close'];
  function hashStr36(s) { return (hashSeed(s) >>> 0).toString(36); }
  function shareCode(st) {
    if (!st || !st.daily || !st.log) return '';
    var moves = st.log.map(function (m) { return m.map(function (x) { return typeof x === 'number' ? x.toString(36) : x; }).join('.'); }).join('_');
    var body = 'LG1-' + st.daily + '-' + dailyScore(st) + '-' + moves;
    return body + '-' + hashStr36(body);
  }
  function parseShare(code) {
    code = String(code || '').replace(/\s+/g, '');
    var m = /^LG1-(\d{8})-(\d{1,4})-([0-9a-z._]*)-([0-9a-z]+)$/.exec(code);
    if (!m) return null;
    if (hashStr36(code.slice(0, code.length - m[4].length - 1)) !== m[4]) return null;
    if (!validDayKey(m[1])) return null;
    var moves = m[3] ? m[3].split('_').map(function (t) {
      var p = t.split('.');
      return [parseInt(p[0], 36), p[1]].concat(p.slice(2).map(function (x) { return parseInt(x, 36); }));
    }) : [];
    for (var i = 0; i < moves.length; i++) {
      if (!(moves[i][0] >= 0) || !OPS[moves[i][1]] || (i && moves[i][0] < moves[i - 1][0])) return null;
    }
    return { day: +m[1], score: +m[2], moves: moves };
  }
  // Re-simulates the shared run. Returns { ok, score, claimed, day }; ok means the moves really reach the claimed score.
  function verifyShare(code, maxSteps) {
    var p = parseShare(code); if (!p) return { ok: false, err: 'code' };
    var st = dailyGame(p.day), limit = maxSteps || 60 * 60 * 90, i = 0;
    st.tick = 0;
    while (!st.result && st.tick < limit) {
      while (i < p.moves.length && p.moves[i][0] <= st.tick) { applyMove(st, p.moves[i]); i++; }
      if (i >= p.moves.length && !st.enemies.length && !st.queue.length) break; // no more moves and nothing on the board
      step(st, DT); st.events.length = 0;
    }
    var score = dailyScore(st);
    return { ok: score >= p.score, score: score, claimed: p.score, day: p.day, rule: dailyRule(p.day) };
  }
  function applyMove(st, m) {
    var op = m[1];
    if (op === 'b') return build(st, st.allowed[m[2]], m[3], m[4]);
    if (op === 'u') return upgrade(st, m[2]);
    if (op === 's') return sell(st, m[2]);
    if (op === 't') return setTargeting(st, m[2], TGT[m[3]]);
    if (op === 'c') return callWave(st);
  }
  function logMove(st, mv) { if (st.log && st.log.length < 5000) st.log.push([st.tick || 0].concat(mv)); }

  // serialization (state is plain data; drop transient events)
  function serialize(st) { var c = JSON.parse(JSON.stringify(st)); c.events = []; return JSON.stringify(c); }
  function deserialize(s) {
    var st = JSON.parse(s);
    if (!st || st.v !== 1 || !MAPS[st.map]) return null;
    if (st.salt === undefined) st.salt = null;   // saves made before the daily challenge existed
    if (!st.daily) st.daily = 0;
    if (!st.tick) st.tick = 0;
    st.events = [];
    mapGeo(st.map);
    return st;
  }

  var api = {
    COLS: COLS, ROWS: ROWS, DT: DT, TUNE: TUNE,
    TOWERS: TOWERS, TOWER_ORDER: TOWER_ORDER, ENEMIES: ENEMIES, MAPS: MAPS,
    mapGeo: mapGeo, pathPos: pathPos, isBuildable: isBuildable,
    createGame: createGame, step: step, build: build, canBuild: canBuild, upgrade: upgrade, upgradeCost: upgradeCost,
    sell: sell, sellValue: sellValue, setTargeting: setTargeting, callWave: callWave, canCallWave: canCallWave,
    earlyBonus: earlyBonus, totalWaves: totalWaves, wavePreview: wavePreview, newTypesIn: newTypesIn, stars: stars,
    towerAt: towerAt, towerById: towerById, serialize: serialize, deserialize: deserialize,
    parseWave: parseWave, endlessWave: endlessWave, hpScale: hpScale,
    dayKey: dayKey, validDayKey: validDayKey, dailyRule: dailyRule, dailyGame: dailyGame, dailyScore: dailyScore, DAILY_MODS: DAILY_MODS,
    shareCode: shareCode, parseShare: parseShare, verifyShare: verifyShare, applyMove: applyMove, TARGETS: TGT, damage: damage, spawnEnemy: spawnEnemy, rand: rand, hashSeed: hashSeed
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LG = api;
})(typeof window !== 'undefined' ? window : this);
