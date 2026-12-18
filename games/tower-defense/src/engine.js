/* 등불 정원 (Lantern Garden) — game engine.
 * Pure logic, no DOM. Deterministic (seeded RNG, fixed timestep).
 * Works in the browser (window.LG) and in Node (module.exports). */
(function (root) {
  'use strict';

  var COLS = 9, ROWS = 14;
  var TUNE = { hp: 1, g1: 0.075, g2: 0.003 };
  // Rule set. 1 = launch rules (Dec 2026, LG1 share codes). 2 = tower combos (LG2 codes).
  // 3 = today's challenge is played on a new map made from the date (LG3 codes); nothing else changes.
  // A saved run or a share code keeps the rule set it was made with, so old results replay the same forever.
  var RULES = 3;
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

  // ---------------------------------------------------------------- combos (rules 2+)
  // Two towers on neighbouring tiles (diagonals count) link up. Each combo changes one or both towers.
  // fx keys: dmg (x), rate (x faster), range (+tiles), splash (x), income (x), ramp (x faster heat-up),
  //          chill (shots slow by this much for a moment), brittle (shots make the target take this much more damage)
  var COMBOS = [
    { id: 'steam', a: 'spark', b: 'frost', name: '서리 불꽃', color: '#bfe8ff', desc: '불씨 싹의 불씨가 맞은 적을 잠깐 느리게 해요 (20%).', fx: { a: { chill: 0.2 } } },
    { id: 'icenut', a: 'mortar', b: 'frost', name: '얼음 도토리', color: '#9fd8ff', desc: '도토리 포가 터지는 범위가 25% 넓어져요.', fx: { a: { splash: 1.25 } } },
    { id: 'focus', a: 'needle', b: 'lens', name: '초점 맞추기', color: '#fff3a0', desc: '저격탑 사거리 +0.6, 렌즈 사거리 +0.3.', fx: { a: { range: 0.6 }, b: { range: 0.3 } } },
    { id: 'spotter', a: 'mortar', b: 'needle', name: '높은 곳 관측', color: '#ffd9a0', desc: '도토리 포 피해 +20%.', fx: { a: { dmg: 1.2 } } },
    { id: 'icelens', a: 'frost', b: 'lens', name: '얼음 렌즈', color: '#d6f4ff', desc: '햇살 렌즈가 40% 더 빨리 뜨거워져요.', fx: { b: { ramp: 1.4 } } },
    { id: 'frostpin', a: 'needle', b: 'frost', name: '서리 바늘', color: '#e0f6ff', desc: '저격탑에 맞은 적이 잠깐 15% 더 아프게 맞아요.', fx: { a: { brit: 0.15 } } },
    { id: 'escort', a: 'spark', b: 'hive', name: '벌 호위대', color: '#ffe27a', desc: '불씨 싹 공격 속도 +20%.', fx: { a: { rate: 1.2 } } },
    { id: 'sunhoney', a: 'lens', b: 'hive', name: '햇살 꿀', color: '#ffd84a', desc: '꿀벌집 수입 +30%.', fx: { b: { income: 1.3 } } },
    { id: 'bonfire', a: 'spark', b: 'spark', name: '모닥불', color: '#ffb347', desc: '불씨 싹끼리 붙어 있으면 서로 피해 +3% (최대 +6%).', fx: { a: { dmg: 1.03 }, b: { dmg: 1.03 } }, cap: { dmg: 1.06 } }
  ];
  var COMBO_BY_ID = {}; COMBOS.forEach(function (c) { COMBO_BY_ID[c.id] = c; });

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
  function buildGeo(m) {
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
    return { grid: grid, paths: paths, goal: goal, flyStarts: flyStarts };
  }
  function mapGeo(mapIdx) {
    if (geoCache[mapIdx]) return geoCache[mapIdx];
    return (geoCache[mapIdx] = buildGeo(getMap(mapIdx)));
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

  // ---------------------------------------------------------------- today's map (rules 3)
  // A new garden every day, built from the date alone, so everyone gets the same map on the same day.
  // Paths run on a coarse lattice (3 columns x 4 rows, 3 or more tiles apart): two stretches of path
  // never touch, and there are always at least two buildable tiles between them.
  // Every map is checked (path length, buildable tiles next to the path) before it is used.
  var GEN_X = [[1, 4, 7], [1, 4, 7], [1, 4, 7], [0, 4, 7], [1, 4, 8], [1, 5, 8]];
  var GEN_Y = [[1, 4, 7, 10], [1, 5, 8, 11], [2, 5, 8, 11], [1, 4, 8, 11], [1, 4, 7, 11], [0, 4, 7, 10]];
  var GEN_THEMES = [
    { id: 'moss', name: '이끼', deco: 'TTFM', tint: '#173225' },
    { id: 'mush', name: '버섯', deco: 'MMTF', tint: '#1a2d2a' },
    { id: 'brook', name: '개울', deco: 'TMF', water: 1, tint: '#14302e' },
    { id: 'marsh', name: '반딧불', deco: 'MF', water: 2, tint: '#132a26' },
    { id: 'stone', name: '바위', deco: 'RRMT', tint: '#1c1f2c' }
  ];
  var GEN_LIMITS = { single: [26, 44], fork: [18, 36], forkOwn: 4, tiles: 48, build: 55, near: 44 };
  var walkCache = {};
  // all self-avoiding lattice walks from node s that end on the bottom row (node = row * 3 + col)
  function latticeWalks(s) {
    if (walkCache[s]) return walkCache[s];
    var out = [], seen = {};
    seen[s] = 1;
    (function dfs(path) {
      var n = path[path.length - 1];
      if (Math.floor(n / 3) === 3) out.push(path.slice());
      var r = Math.floor(n / 3), c = n % 3;
      [[r + 1, c], [r, c - 1], [r, c + 1], [r - 1, c]].forEach(function (q) {
        if (q[0] < 0 || q[0] > 3 || q[1] < 0 || q[1] > 2) return;
        var m = q[0] * 3 + q[1];
        if (seen[m]) return;
        seen[m] = 1; path.push(m); dfs(path); path.pop(); seen[m] = 0;
      });
    })([s]);
    return (walkCache[s] = out);
  }
  // walks from s through free nodes that stop as soon as they step onto a node of `onto` (a merge)
  function mergeWalks(s, onto) {
    var out = [], seen = {}, on = {};
    onto.forEach(function (n, i) { on[n] = i + 1; });
    seen[s] = 1;
    (function dfs(path) {
      var n = path[path.length - 1], r = Math.floor(n / 3), c = n % 3;
      [[r + 1, c], [r, c - 1], [r, c + 1], [r - 1, c]].forEach(function (q) {
        if (q[0] < 0 || q[0] > 3 || q[1] < 0 || q[1] > 2) return;
        var m = q[0] * 3 + q[1];
        if (on[m]) { out.push({ own: path.slice(), at: on[m] - 1 }); return; }
        if (seen[m]) return;
        seen[m] = 1; path.push(m); dfs(path); path.pop(); seen[m] = 0;
      });
    })([s]);
    return out;
  }
  function genEntry(st, X, Y, taken) {
    // top: enter above node (0,c); side: enter from the left or right edge at row 0 or 1
    var opts = [];
    for (var c = 0; c < 3; c++) opts.push({ node: c, from: [X[c], -1], w: 3 });
    [0, 1].forEach(function (r) {
      opts.push({ node: r * 3, from: [-1, Y[r]], w: 1 });
      opts.push({ node: r * 3 + 2, from: [COLS, Y[r]], w: 1 });
    });
    opts = opts.filter(function (o) { return !taken || taken.indexOf(o.node) < 0; });
    if (!opts.length) return null;
    var tot = 0; opts.forEach(function (o) { tot += o.w; });
    var x = rand(st) * tot;
    for (var i = 0; i < opts.length; i++) { x -= opts[i].w; if (x < 0) return opts[i]; }
    return opts[opts.length - 1];
  }
  function pickOf(st, arr) { return arr[Math.floor(rand(st) * arr.length)]; }
  function nodePt(X, Y, n) { return [X[n % 3], Y[Math.floor(n / 3)]]; }
  function genLayout(st) {
    var X = pickOf(st, GEN_X), Y = pickOf(st, GEN_Y), gy = Math.min(ROWS - 1, Y[3] + 2);
    var fork = rand(st) < 0.3;
    var ea = genEntry(st, X, Y);
    var walksA = latticeWalks(ea.node);
    var a = pickOf(st, walksA);
    var end = nodePt(X, Y, a[a.length - 1]);
    var goal = [end[0], gy];
    var wpA = [ea.from].concat(a.map(function (n) { return nodePt(X, Y, n); })).concat([goal]);
    var paths = [wpA];
    if (fork) {
      var eb = genEntry(st, X, Y, a);
      if (!eb) return null;
      var mw = mergeWalks(eb.node, a).filter(function (w) { return w.at > 0; });
      if (!mw.length) return null;
      var b = pickOf(st, mw);
      var wpB = [eb.from].concat(b.own.concat(a.slice(b.at)).map(function (n) { return nodePt(X, Y, n); })).concat([goal]);
      // the first map path is the longer one (flying enemies and the goal use path 0 either way)
      paths.push(wpB);
    }
    return { paths: paths.map(simplify), goal: goal, X: X, Y: Y, fork: fork };
  }
  // drop waypoints in the middle of a straight line
  function simplify(wp) {
    var out = [wp[0]];
    for (var i = 1; i < wp.length - 1; i++) {
      var p = out[out.length - 1], q = wp[i], r = wp[i + 1];
      if ((p[0] === q[0] && q[0] === r[0]) || (p[1] === q[1] && q[1] === r[1])) continue;
      out.push(q);
    }
    out.push(wp[wp.length - 1]);
    return out;
  }
  function genStats(m) {
    var g = buildGeo(m), tiles = 0, build = 0, near = 0;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var c = g.grid[y][x];
      if (c === '#') { tiles++; continue; }
      if (c !== '.' && c !== 'F') continue;
      build++;
      var nb = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var row = g.grid[y + dy]; if (row && row[x + dx] === '#') nb = 1; }
      near += nb;
    }
    return { tiles: tiles, build: build, near: near, lens: g.paths.map(function (p) { return p.total; }) };
  }
  function genOk(m, s) {
    var L = GEN_LIMITS, lim = m.paths.length > 1 ? L.fork : L.single;
    if (s.tiles > L.tiles || s.build < L.build || s.near < L.near) return false;
    for (var i = 0; i < s.lens.length; i++) if (s.lens[i] < lim[0] || s.lens[i] > lim[1]) return false;
    if (m.paths.length > 1 && s.lens[1] - sharedLen(m.paths) < L.forkOwn) return false;
    return true;
  }
  function sharedLen(paths) {
    var a = buildGeo({ deco: [], paths: [paths[0]] }).grid, b = buildGeo({ deco: [], paths: [paths[1]] }).grid, n = 0;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) if (a[y][x] === '#' && b[y][x] === '#') n++;
    return n;
  }
  function genDeco(st, paths, theme, goal) {
    var g = buildGeo({ deco: [], paths: paths }).grid, rows = [];
    function free(x, y) { return y >= 0 && y < ROWS && x >= 0 && x < COLS && g[y][x] === '.'; }
    function nearPath(x, y) {
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var r = g[y + dy]; if (r && r[x + dx] === '#') return true; }
      return false;
    }
    // water pools away from the path
    for (var w = 0; w < (theme.water || 0); w++) {
      var cand = [];
      for (var y = 0; y < ROWS - 1; y++) for (var x = 0; x < COLS; x++) if (free(x, y) && !nearPath(x, y)) cand.push([x, y]);
      if (!cand.length) break;
      var blob = [pickOf(st, cand)], size = 3 + Math.floor(rand(st) * 4);
      g[blob[0][1]][blob[0][0]] = 'W';
      for (var k = 0; k < 20 && blob.length < size; k++) {
        var b = pickOf(st, blob), d = pickOf(st, [[1, 0], [-1, 0], [0, 1], [0, -1]]), nx = b[0] + d[0], ny = b[1] + d[1];
        if (ny < ROWS - 1 && free(nx, ny) && !nearPath(nx, ny)) { g[ny][nx] = 'W'; blob.push([nx, ny]); }
      }
    }
    // a hedge along the bottom edge, open around the lantern
    for (x = 0; x < COLS; x++) if (free(x, ROWS - 1) && Math.abs(x - goal[0]) > 1) g[ROWS - 1][x] = theme.deco[0] === 'F' ? 'T' : theme.deco[0];
    // scattered trees, rocks, mushrooms and flowers (flowers can still be built on)
    for (y = 0; y < ROWS - 1; y++) for (x = 0; x < COLS; x++) {
      if (!free(x, y)) continue;
      var p = nearPath(x, y) ? 0.05 : 0.16;
      if (rand(st) < p) g[y][x] = pickOf(st, theme.deco.split(''));
    }
    for (y = 0; y < ROWS; y++) rows.push(g[y].join('').replace(/#/g, '.'));
    return rows;
  }
  var GEN_NAMES = { single: ['오솔길', '굽이길', '산책길'], long: ['구불길', '미로길'], fork: ['갈림길', '두 갈래 길'] };
  function genMap(day) {
    var st = { rng: hashSeed('map:' + day) }, tries = 0, lay = null, m = null, stats = null;
    for (; tries < 60; tries++) {
      lay = genLayout(st);
      if (!lay) continue;
      var theme = GEN_THEMES[Math.floor(rand(st) * GEN_THEMES.length)];
      m = { paths: lay.paths, deco: genDeco(st, lay.paths, theme, lay.goal), theme: theme };
      stats = genStats(m);
      if (genOk(m, stats)) break;
      m = null;
    }
    if (!m) { // never expected (tests check 2026-2045): a plain, fair fallback
      m = { paths: [[[1, -1], [1, 3], [7, 3], [7, 7], [1, 7], [1, 11], [4, 11], [4, 12]]], deco: [], theme: GEN_THEMES[0] };
      stats = genStats(m);
    }
    var long = Math.max.apply(null, stats.lens);
    var kind = m.paths.length > 1 ? 'fork' : long >= 36 ? 'long' : 'single';
    var nm = m.theme.name + ' ' + pickOf(st, GEN_NAMES[kind]);
    return {
      id: 'g' + day, name: nm, sub: '오늘의 정원', gen: true, day: day, tint: m.theme.tint, theme: m.theme.id,
      gold: 250, lives: 20, hpMul: genHp(stats), unlock: null, towers: TOWER_ORDER.slice(),
      paths: m.paths, deco: m.deco, waves: [], stats: stats, tries: tries
    };
  }
  // shorter paths and fewer tiles to build next to them make a map harder; even it out a little
  function genHp(s) {
    var len = s.lens.length > 1 ? Math.max(s.lens[0], s.lens[1]) * 0.85 : s.lens[0];
    var f = Math.pow(len / 30, 0.5) * Math.pow(s.near / 52, 0.3);
    return Math.round(1.5 * Math.max(0.85, Math.min(1.2, f)) * 100) / 100;
  }
  var genCache = {};
  // map id: a number for the campaign maps, 'gYYYYMMDD' for a day's generated map
  function getMap(id) {
    if (typeof id === 'number') return MAPS[id];
    var k = /^g(\d{8})$/.exec(String(id));
    if (!k || !validDayKey(k[1])) return undefined;
    return genCache[id] || (genCache[id] = genMap(+k[1]));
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
    // rules 2: endless, daily and weekly runs open with 3 gentle waves (no armour, healers or splitters),
    // so no day or week can be lost at wave 1 just by an unlucky draw
    if (st.endless && st.rules >= 2 && n <= 3) return [{ type: 'blot', count: 6 + 3 * n }, { type: n === 3 ? 'moth' : 'dart', count: 3 + 2 * n }];
    // rules 3 today's challenge: the first Shadow Lord comes at wave 20; wave 10 has two brutes instead
    if (st.endless && st.daily && st.rules >= 3 && n === 10) return [{ type: 'brute', count: 2 }].concat(endlessWave(st.map, n, st.salt).slice(1));
    if (st.endless) return endlessWave(st.map, n, st.salt);
    var m = getMap(st.map);
    return parseWave(m.waves[n - 1]);
  }
  function totalWaves(st) { return st.endless ? Infinity : getMap(st.map).waves.length; }

  function hpScale(st, n) {
    var m = getMap(st.map);
    var k = n - 1;
    var mul = TUNE.hp * m.hpMul * (1 + (m.grow || TUNE.g1) * k + TUNE.g2 * k * k);
    if (st.endless) mul = m.hpMul * (1 + 0.09 * k + 0.0045 * k * k);
    // rules 2 campaign: +10% HP to balance tower combos (bot win rates stay near rules 1)
    return mul * (st.hard ? 1.35 : 1) * (st.hpMul || 1) * (st.mut && st.mut.hp || 1) * (st.rules >= 2 && !st.endless ? 1.1 : 1);
  }

  // ---------------------------------------------------------------- state
  function createGame(mapIdx, opts) {
    opts = opts || {};
    var m = getMap(mapIdx);
    mapGeo(mapIdx);
    return {
      v: 1,
      rules: opts.rules || RULES,
      map: mapIdx,
      endless: !!opts.endless,
      hard: !!opts.hard,
      hpMul: opts.hpMul || 1,
      rng: (opts.seed != null ? opts.seed : 12345) >>> 0,
      time: 0,
      gold: m.gold + (opts.endless ? 100 : 0) + (opts.goldBonus || 0) + (opts.mut && opts.mut.gold || 0),
      lives: opts.lives || (opts.mut && opts.mut.lives) || m.lives,
      maxLives: opts.lives || (opts.mut && opts.mut.lives) || m.lives,
      salt: opts.salt != null ? opts.salt : null,
      daily: opts.daily || 0,
      week: opts.week || 0,
      mut: opts.mut || null,
      found: [],
      links: [],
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
      stats: { kills: 0, leaked: 0, earned: 0, built: 0, leakType: {}, leakWave: {} },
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

  // tower level stats with combo effects applied (rules 2+); weekly range mutator too
  function effLv(st, t) {
    var lv = TOWERS[t.type].levels[t.lvl], fx = t.fx, rm = st.mut && st.mut.range;
    if (!fx && !rm) return lv;
    var o = {};
    for (var k in lv) o[k] = lv[k];
    if (fx) {
      if (fx.dmg && o.dmg != null) o.dmg = o.dmg * fx.dmg;
      if (fx.dmg && o.dpsMax != null) { o.dpsMin *= fx.dmg; o.dpsMax *= fx.dmg; }
      if (fx.rate && o.rate) o.rate = o.rate / fx.rate;
      if (fx.range) o.range = o.range + fx.range;
      if (fx.splash && o.splash) o.splash = o.splash * fx.splash;
      if (fx.ramp && o.ramp) o.ramp = o.ramp / fx.ramp;
      if (fx.chill) o.chill = fx.chill;
      if (fx.brit) o.brit = fx.brit;
    }
    if (rm) o.range = o.range * rm;
    return o;
  }
  function neighbours(a, b) { return a !== b && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1; }
  function combosBetween(ta, tb) {
    var out = [];
    for (var i = 0; i < COMBOS.length; i++) {
      var c = COMBOS[i];
      if (c.a === ta && c.b === tb) out.push({ c: c, flip: false });
      else if (c.a === tb && c.b === ta) out.push({ c: c, flip: true });
    }
    return out;
  }
  function addFx(fx, add, cap, mul) {
    for (var k in add) {
      var v = add[k];
      if (k === 'range' || k === 'chill' || k === 'brit') { v *= mul; fx[k] = k === 'range' ? (fx[k] || 0) + v : Math.max(fx[k] || 0, v); }
      else { v = 1 + (v - 1) * mul; fx[k] = (fx[k] || 1) * v; if (cap && cap[k]) fx[k] = Math.min(fx[k], 1 + (cap[k] - 1) * mul); }
    }
  }
  // Recompute every tower's combo effects. Called after build/sell; deterministic (towers in build order).
  function relink(st) {
    if (!(st.rules >= 2)) return;
    var T = st.towers, links = [], mul = st.mut && st.mut.combo || 1;
    for (var i = 0; i < T.length; i++) T[i].fx = null;
    for (i = 0; i < T.length; i++) {
      for (var j = i + 1; j < T.length; j++) {
        var a = T[i], b = T[j];
        if (!neighbours(a, b)) continue;
        var cs = combosBetween(a.type, b.type);
        for (var k = 0; k < cs.length; k++) {
          var c = cs[k].c, ta = cs[k].flip ? b : a, tb = cs[k].flip ? a : b;
          if (c.fx.a) { ta.fx = ta.fx || {}; addFx(ta.fx, c.fx.a, c.cap, mul); }
          if (c.fx.b) { tb.fx = tb.fx || {}; addFx(tb.fx, c.fx.b, c.cap, mul); }
          links.push([a.id, b.id, c.id]);
          if (st.found.indexOf(c.id) < 0) { st.found.push(c.id); emit(st, { k: 'combo', id: c.id, x: (a.cx + b.cx) / 2, y: (a.cy + b.cy) / 2 }); }
        }
      }
    }
    st.links = links;
  }
  // combos a new tower of this type would make at (x,y) — for the build panel preview
  function combosAt(st, type, x, y) {
    if (!(st.rules >= 2)) return [];
    var out = [], me = { x: x, y: y };
    st.towers.forEach(function (t) {
      if (!neighbours(me, t)) return;
      combosBetween(type, t.type).forEach(function (r) { if (out.indexOf(r.c.id) < 0) out.push(r.c.id); });
    });
    return out;
  }
  function towerCombos(st, t) {
    var out = [];
    (st.links || []).forEach(function (l) { if ((l[0] === t.id || l[1] === t.id) && out.indexOf(l[2]) < 0) out.push(l[2]); });
    return out;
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
    relink(st);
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
    relink(st);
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
        var inc = Math.round(TOWERS.hive.levels[t.lvl].income * (t.fx && t.fx.income || 1));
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
      var cnt = st.mut && st.mut.count ? Math.ceil(g.count * st.mut.count) : g.count;
      for (var i = 0; i < cnt; i++) {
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
      id: st.nextId++, type: type, hp: hp, maxHp: hp, armor: def.armor, speed: def.speed * (st.mut && st.mut.speed || 1),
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
    var bounty = st.mut && st.mut.bounty ? Math.round(def.bounty * st.mut.bounty) : def.bounty;
    st.gold += bounty; st.stats.earned += bounty; st.stats.kills++;
    if (tower) tower.kills++;
    emit(st, { k: 'kill', x: e.x, y: e.y, type: e.type, gold: bounty, r: def.r, boss: !!def.boss });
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
    var def = TOWERS[t.type], lv = effLv(st, t);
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
      var shot = { k: t.type, x: t.cx, y: t.cy, target: tg.id, spd: spd, dmg: dmg, airMul: lv.airMul || 1, tower: t.id, lx: tg.x, ly: tg.y };
      if (lv.chill) shot.chill = lv.chill;
      if (lv.brit) shot.brit = lv.brit;
      st.shots.push(shot);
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
        if (tg && tg.hp > 0) {
          if (s.chill) { var cap = ENEMIES[tg.type].slowCap; var cs = Math.min(s.chill, cap != null ? cap : 1); if (cs > tg.slow || tg.slowT <= 0) tg.slow = Math.max(tg.slow, cs); tg.slowT = Math.max(tg.slowT, 0.8); }
          if (s.brit) { tg.brittleAmt = tg.brittleT > 0 ? Math.max(tg.brittleAmt || 0, s.brit) : s.brit; tg.brittleT = Math.max(tg.brittleT, 1.5); }
          damage(st, tg, s.dmg * (tg.flying ? s.airMul : 1), { tower: tw, kind: s.k });
        }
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
        if (st.stats.leakType) { st.stats.leakType[e.type] = (st.stats.leakType[e.type] || 0) + def.leak; st.stats.leakWave[st.wave] = (st.stats.leakWave[st.wave] || 0) + def.leak; }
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
  // rules 3+: the day's own generated map ('gYYYYMMDD'); before that, one of the campaign maps
  function dailyRule(day, rules) {
    var st = { rng: hashSeed('daily:' + day) };
    var map = Math.floor(rand(st) * MAPS.length);
    var pool = TOWER_ORDER.slice(), towers = [];
    while (towers.length < 4) towers.push(pool.splice(Math.floor(rand(st) * pool.length), 1)[0]);
    if (!towers.some(function (t) { return TOWERS[t].air && t !== 'hive'; })) towers[0] = 'spark';
    // rules 3+: the cheap all-rounder is always there, so no day is lost to an unlucky tower set
    if ((rules || RULES) >= 3 && towers.indexOf('spark') < 0) towers[0] = 'spark';
    towers = TOWER_ORDER.filter(function (t) { return towers.indexOf(t) >= 0; });
    var mod = DAILY_MODS[Math.floor(rand(st) * DAILY_MODS.length)];
    if ((rules || RULES) >= 3) map = 'g' + day;
    return { day: day, map: map, towers: towers, mod: mod, seed: hashSeed('daily-seed:' + day) };
  }
  function dailyGame(day, rules) {
    var r = dailyRule(day, rules || RULES);
    var st = createGame(r.map, { endless: true, seed: r.seed, salt: 'd' + day, daily: day, towers: r.towers, hpMul: r.mod.hpMul || 1, goldBonus: r.mod.goldBonus || 0, lives: r.mod.lives || 0, rules: rules || RULES });
    st.log = [];
    return st;
  }
  // waves fully survived (the wave in progress at a loss does not count)
  function dailyScore(st) { return Math.max(0, st.wave - (st.result === 'lose' || st.enemies.length || st.queue.length ? 1 : 0)); }

  // ---------------------------------------------------------------- weekly rule
  // One special rule per week (Monday to Sunday, local calendar), chosen from the week number alone.
  var WEEK_MODS = [
    { id: 'gold', name: '황금 그림자', desc: '처치 골드 1.5배, 그림자 체력 +15%', mut: { bounty: 1.5, hp: 1.15 } },
    { id: 'fog', name: '짙은 안개', desc: '모든 등불 사거리 -15%, 시작 골드 +120', mut: { range: 0.85, gold: 120 } },
    { id: 'swarm', name: '떼거리 밤', desc: '그림자 수 1.5배, 하나하나는 체력 -35%', mut: { count: 1.5, hp: 0.65 } },
    { id: 'rush', name: '바쁜 그림자', desc: '그림자 속도 +20%, 시작 골드 +100', mut: { speed: 1.2, gold: 100 } },
    { id: 'bond', name: '단짝의 밤', desc: '등불 조합 효과 2배', mut: { combo: 2 } },
    { id: 'glass', name: '유리 등불', desc: '등불 심장 5개, 시작 골드 +250', mut: { lives: 5, gold: 250 } }
  ];
  // ISO-style week key YYYYWW (week starts Monday; the year is the year of that week's Thursday)
  function weekKey(d) {
    d = d || new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dow = (t.getDay() + 6) % 7; // Monday 0
    t.setDate(t.getDate() - dow + 3); // Thursday of this week
    var y = t.getFullYear(), jan4 = new Date(y, 0, 4);
    var wk = 1 + Math.round(((t - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
    return y * 100 + wk;
  }
  function validWeekKey(k) { k = +k; var w = k % 100, y = Math.floor(k / 100); return y >= 2000 && y <= 9999 && w >= 1 && w <= 53; }
  function weeklyRule(week) {
    var st = { rng: hashSeed('weekly:' + week) };
    var map = Math.floor(rand(st) * MAPS.length);
    var mod = WEEK_MODS[Math.floor(rand(st) * WEEK_MODS.length)];
    return { week: week, map: map, towers: TOWER_ORDER.slice(), mod: mod, seed: hashSeed('weekly-seed:' + week) };
  }
  function weeklyGame(week) {
    var r = weeklyRule(week);
    var st = createGame(r.map, { endless: true, seed: r.seed, salt: 'w' + week, week: week, towers: r.towers, mut: r.mod.mut, rules: 2 });
    st.log = [];
    return st;
  }

  // ---------------------------------------------------------------- share codes
  // LG1-<day>-<score>-<moves>-<check>          today's challenge, rules 1 (Dec 2026 launch)
  // LG2-<d|w><key>-<score>-<moves>-<check>     rules 2: d = today's challenge (YYYYMMDD), w = weekly rule (YYYYWW)
  // LG3-d<day>-<score>-<moves>-<check>         rules 3: today's challenge on that day's own map
  // Moves are base36 "tick.op.a.b" joined by "_". The check is a hash of everything before it.
  var OPS = { b: 1, u: 1, s: 1, t: 1, c: 1 }, TGT = ['first', 'last', 'strong', 'close'];
  function hashStr36(s) { return (hashSeed(s) >>> 0).toString(36); }
  function runScore(st) { return dailyScore(st); }
  function shareCode(st) {
    if (!st || !st.log || !(st.daily || st.week)) return '';
    var moves = st.log.map(function (m) { return m.map(function (x) { return typeof x === 'number' ? x.toString(36) : x; }).join('.'); }).join('_');
    var body = st.rules >= 3 && !st.week
      ? 'LG3-d' + st.daily + '-' + runScore(st) + '-' + moves
      : st.rules >= 2
        ? 'LG2-' + (st.week ? 'w' + st.week : 'd' + st.daily) + '-' + runScore(st) + '-' + moves
        : 'LG1-' + st.daily + '-' + runScore(st) + '-' + moves;
    return body + '-' + hashStr36(body);
  }
  function parseShare(code) {
    code = String(code || '').replace(/\s+/g, '');
    var m = /^LG1-(\d{8})-(\d{1,4})-([0-9a-z._]*)-([0-9a-z]+)$/.exec(code), kind = 'd', rules = 1, key, score, mv, chk;
    if (m) { key = m[1]; score = m[2]; mv = m[3]; chk = m[4]; }
    else {
      m = /^LG([23])-([dw])(\d{6,8})-(\d{1,4})-([0-9a-z._]*)-([0-9a-z]+)$/.exec(code);
      if (!m || (m[1] === '3' && m[2] !== 'd')) return null;
      rules = +m[1]; kind = m[2]; key = m[3]; score = m[4]; mv = m[5]; chk = m[6];
    }
    if (hashStr36(code.slice(0, code.length - chk.length - 1)) !== chk) return null;
    if (kind === 'd' ? (key.length !== 8 || !validDayKey(key)) : (key.length !== 6 || !validWeekKey(key))) return null;
    var moves = mv ? mv.split('_').map(function (t) {
      var p = t.split('.');
      return [parseInt(p[0], 36), p[1]].concat(p.slice(2).map(function (x) { return parseInt(x, 36); }));
    }) : [];
    for (var i = 0; i < moves.length; i++) {
      if (!(moves[i][0] >= 0) || !OPS[moves[i][1]] || (i && moves[i][0] < moves[i - 1][0])) return null;
    }
    return { kind: kind, rules: rules, day: kind === 'd' ? +key : 0, week: kind === 'w' ? +key : 0, score: +score, moves: moves };
  }
  // the fresh starting state a code was played from
  function gameFor(p) {
    if (p.kind === 'w') return weeklyGame(p.week);
    return dailyGame(p.day, p.rules);
  }
  // Re-simulates the shared run. Returns { ok, score, claimed, day|week, rule }; ok means the moves really reach the claimed score.
  function verifyShare(code, maxSteps) {
    var p = parseShare(code); if (!p) return { ok: false, err: 'code' };
    var st = gameFor(p), limit = maxSteps || 60 * 60 * 90, i = 0;
    st.tick = 0;
    while (!st.result && st.tick < limit) {
      while (i < p.moves.length && p.moves[i][0] <= st.tick) { applyMove(st, p.moves[i]); i++; }
      if (i >= p.moves.length && !st.enemies.length && !st.queue.length) break; // no more moves and nothing on the board
      step(st, DT); st.events.length = 0;
    }
    var score = runScore(st);
    return { ok: score >= p.score, score: score, claimed: p.score, kind: p.kind, rules: p.rules, day: p.day, week: p.week, rule: p.kind === 'w' ? weeklyRule(p.week) : dailyRule(p.day, p.rules) };
  }

  // ---------------------------------------------------------------- after a run
  // What went wrong and how close it was, for the result screen.
  function runReport(st) {
    var lt = st.stats.leakType || {}, lw = st.stats.leakWave || {}, top = null, worst = 0, worstN = 0;
    for (var k in lt) if (!top || lt[k] > lt[top]) top = k;
    for (var w in lw) if (lw[w] > worstN) { worst = +w; worstN = lw[w]; }
    var boss = null;
    st.enemies.forEach(function (e) { if (ENEMIES[e.type].boss && (!boss || e.hp / e.maxHp < boss.frac)) boss = { type: e.type, frac: e.hp / e.maxHp }; });
    var tw = totalWaves(st);
    return {
      wave: st.wave, total: tw, left: st.endless ? 0 : Math.max(0, tw - st.wave + (st.result === 'lose' ? 1 : 0)),
      topLeak: top, topLeakN: top ? lt[top] : 0, worstWave: worst, worstWaveN: worstN,
      lostLives: st.maxLives - st.lives, boss: boss, combos: (st.found || []).slice()
    };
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
    if (!st || st.v !== 1 || !getMap(st.map)) return null;
    if (st.salt === undefined) st.salt = null;   // saves made before the daily challenge existed
    if (!st.daily) st.daily = 0;
    if (!st.tick) st.tick = 0;
    if (!st.rules) st.rules = 1;               // runs saved before combos keep the launch rules
    if (!st.week) st.week = 0;
    if (st.mut === undefined) st.mut = null;
    if (!st.found) st.found = [];
    if (!st.links) st.links = [];
    if (!st.stats.leakType) { st.stats.leakType = {}; st.stats.leakWave = {}; }
    st.events = [];
    mapGeo(st.map);
    if (st.rules >= 2) { var ev = st.events; relink(st); st.events = []; void ev; }
    return st;
  }

  var api = {
    COLS: COLS, ROWS: ROWS, DT: DT, TUNE: TUNE,
    TOWERS: TOWERS, TOWER_ORDER: TOWER_ORDER, ENEMIES: ENEMIES, MAPS: MAPS,
    mapGeo: mapGeo, getMap: getMap, GEN_LIMITS: GEN_LIMITS, pathPos: pathPos, isBuildable: isBuildable,
    createGame: createGame, step: step, build: build, canBuild: canBuild, upgrade: upgrade, upgradeCost: upgradeCost,
    sell: sell, sellValue: sellValue, setTargeting: setTargeting, callWave: callWave, canCallWave: canCallWave,
    earlyBonus: earlyBonus, totalWaves: totalWaves, wavePreview: wavePreview, newTypesIn: newTypesIn, stars: stars,
    towerAt: towerAt, towerById: towerById, serialize: serialize, deserialize: deserialize,
    parseWave: parseWave, endlessWave: endlessWave, hpScale: hpScale,
    dayKey: dayKey, validDayKey: validDayKey, dailyRule: dailyRule, dailyGame: dailyGame, dailyScore: dailyScore, DAILY_MODS: DAILY_MODS,
    shareCode: shareCode, parseShare: parseShare, verifyShare: verifyShare, applyMove: applyMove, TARGETS: TGT,
    RULES: RULES, COMBOS: COMBOS, COMBO_BY_ID: COMBO_BY_ID, effLv: effLv, combosAt: combosAt, towerCombos: towerCombos, relink: relink,
    WEEK_MODS: WEEK_MODS, weekKey: weekKey, validWeekKey: validWeekKey, weeklyRule: weeklyRule, weeklyGame: weeklyGame, gameFor: gameFor, runScore: runScore, runReport: runReport, damage: damage, spawnEnemy: spawnEnemy, rand: rand, hashSeed: hashSeed
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LG = api;
})(typeof window !== 'undefined' ? window : this);
