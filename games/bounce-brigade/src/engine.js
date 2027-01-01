/* 통통 원정대 (Bounce Brigade) — game rules.
 * Pure logic, no DOM, no clock. Aim and release a volley of balls; they bounce off walls,
 * monsters and crates; after the volley every monster steps down one row.
 * A run is a key plus a list of inputs (aims and upgrade picks), so the same key and the same
 * inputs give the same result in every browser: the physics only uses + - * / and sqrt.
 * Calm by design: nothing moves while you aim, there is no timer, and a monster that gets
 * through costs one heart, never the run.
 */
(function (root) {
  'use strict';

  var RULESET = 1;
  var PREFIX = 'BB1';

  // ---------------------------------------------------------------- rng + hashing
  function rand(o, key) {
    var t = (o[key] = (o[key] + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function hashSeed(s) {
    var h = 2166136261 >>> 0; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function hash36(s) { return (hashSeed('bb|' + s) % 1679616).toString(36); }
  function ri(o, k, n) { return Math.floor(rand(o, k) * n); }

  // ---------------------------------------------------------------- arena
  // two board sizes: the old 7 x 9 (every older key replays on it) and the big 10 x 13 field of the newest keys (P, H, N)
  // three board sizes: the old 7 x 9 (every older key replays on it), the 10 x 13 field (P, H, N keys)
  // and the brick wall, 30 wide and 36 deep with small bricks (Q, W, U keys, the newest)
  var G1 = { COLS: 7, ROWS: 9, CELL: 40, R: 5, GAP: 2, STRIP: 40 }, G4 = { COLS: 10, ROWS: 13, CELL: 32, R: 4, GAP: 2, STRIP: 32 },
    G5 = { COLS: 30, ROWS: 36, CELL: 12, R: 3, GAP: 1, STRIP: 28 },
    // the tall-brick wall (T, M, L, Z keys, the newest): still 30 across, but each brick is 12 wide and 15 tall, 30 rows deep,
    // so on a phone the bricks are a quarter bigger and the board keeps the same shape
    G6 = { COLS: 30, ROWS: 30, CELL: 12, CH: 15, R: 3, GAP: 1, STRIP: 28 },
    // the picture walls (key prefix 3, the newest journey): 15 across, monsters big enough to have a face, livelier balls
    G7 = { COLS: 15, ROWS: 20, CELL: 24, CH: 22, R: 5, GAP: 2, STRIP: 38, SPEED: 7 };
  var COLS, ROWS, CELL, CH, W, H, R, GAP, curG = null;  // below the last row is the free strip with the launcher
  var SPEED = 5, SUB = 2;                          // units per step, sub-steps per step
  function gOf(st) { return st && st.party ? G7 : st && st.big === 2 ? (st.tall ? G6 : G5) : st && st.big ? G4 : G1; }
  // R, X, V and Y keys (the newest) use fpow below, so every browser gets the same numbers; older keys keep Math.pow,
  // so codes made with them still replay exactly as they did
  var POW = Math.pow;
  function geo(st) {
    POW = st && st.det ? fpow : Math.pow;
    var g = gOf(st); if (g === curG) return; curG = g;
    COLS = g.COLS; ROWS = g.ROWS; CELL = g.CELL; CH = g.CH || g.CELL; R = g.R; GAP = g.GAP; SPEED = g.SPEED || 5; W = COLS * CELL; H = ROWS * CH + g.STRIP;
  }
  // ---- pow that gives the same bits in every browser. Math.pow may differ in the last digit between browsers, so this
  // is fdlibm's textbook pow written with + - * / and bit reads only (no Math function but sqrt and abs, which are exact).
  // A test pins some of its results bit for bit.
  var FP_DV = new DataView(new ArrayBuffer(8));
  function fpHi(x) { FP_DV.setFloat64(0, x); return FP_DV.getInt32(0); }
  function fpLo(x) { FP_DV.setFloat64(0, x); return FP_DV.getUint32(4); }
  function fpWith(hi, lo) { FP_DV.setInt32(0, hi | 0); FP_DV.setUint32(4, lo >>> 0); return FP_DV.getFloat64(0); }
  function fpLo0(x) { return fpWith(fpHi(x), 0); }
  var FP_BP = [1.0, 1.5], FP_DPH = [0.0, 5.84962487220764160156e-01], FP_DPL = [0.0, 1.35003920212974897128e-08];
  function fpow(x, y) {
    var huge = 1e300, tiny = 1e-300, two53 = 9007199254740992.0;
    var hx = fpHi(x), lx = fpLo(x), hy = fpHi(y), ly = fpLo(y), ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
    var z, ax, zh, zl, ph, pl, y1, t1, t2, r, s, t, u, v, w, i, j, k, yisint, n;
    if ((iy | ly) === 0) return 1;
    if (hx === 0x3ff00000 && lx === 0) return 1;
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lx !== 0) || iy > 0x7ff00000 || (iy === 0x7ff00000 && ly !== 0)) return x + y;
    yisint = 0;
    if (hx < 0) {
      if (iy >= 0x43400000) yisint = 2;
      else if (iy >= 0x3ff00000) {
        k = (iy >> 20) - 0x3ff;
        if (k > 20) { j = ly >>> (52 - k); if (((j << (52 - k)) >>> 0) === ly) yisint = 2 - (j & 1); }
        else if (ly === 0) { j = iy >> (20 - k); if ((j << (20 - k)) === iy) yisint = 2 - (j & 1); }
      }
    }
    if (ly === 0) {
      if (iy === 0x7ff00000) {
        if (((ix - 0x3ff00000) | lx) === 0) return 1;
        else if (ix >= 0x3ff00000) return hy >= 0 ? y : 0;
        else return hy < 0 ? -y : 0;
      }
      if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x;
      if (hy === 0x40000000) return x * x;
      if (hy === 0x3fe00000 && hx >= 0) return Math.sqrt(x);
    }
    ax = Math.abs(x);
    if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) {
      z = ax; if (hy < 0) z = 1 / z;
      if (hx < 0) { if (((ix - 0x3ff00000) | yisint) === 0) z = NaN; else if (yisint === 1) z = -z; }
      return z;
    }
    n = (hx >>> 31) - 1;
    if ((n | yisint) === 0) return NaN;
    s = 1; if ((n | (yisint - 1)) === 0) s = -1;
    if (iy > 0x41e00000) {
      if (iy > 0x43f00000) { if (ix <= 0x3fefffff) return hy < 0 ? huge * huge : tiny * tiny; if (ix >= 0x3ff00000) return hy > 0 ? huge * huge : tiny * tiny; }
      if (ix < 0x3fefffff) return hy < 0 ? s * huge * huge : s * tiny * tiny;
      if (ix > 0x3ff00000) return hy > 0 ? s * huge * huge : s * tiny * tiny;
      t = ax - 1; w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
      u = 1.44269502162933349609e+00 * t; v = t * 1.92596299112661746887e-08 - w * 1.44269504088896338700e+00;
      t1 = fpLo0(u + v); t2 = v - (t1 - u);
    } else {
      var ss, s2, sh, sl, th, tl;
      n = 0;
      if (ix < 0x00100000) { ax *= two53; n -= 53; ix = fpHi(ax); }
      n += (ix >> 20) - 0x3ff; j = ix & 0x000fffff; ix = j | 0x3ff00000;
      if (j <= 0x3988E) k = 0; else if (j < 0xBB67A) k = 1; else { k = 0; n += 1; ix -= 0x00100000; }
      ax = fpWith(ix, fpLo(ax));
      u = ax - FP_BP[k]; v = 1 / (ax + FP_BP[k]); ss = u * v; sh = fpLo0(ss);
      th = fpWith(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0); tl = ax - (th - FP_BP[k]);
      sl = v * ((u - sh * th) - sh * tl);
      s2 = ss * ss;
      r = s2 * s2 * (5.99999999999994648725e-01 + s2 * (4.28571428578550184252e-01 + s2 * (3.33333329818377432918e-01 + s2 * (2.72728123808534006489e-01 + s2 * (2.30660745775561754067e-01 + s2 * 2.06975017800338417784e-01)))));
      r += sl * (sh + ss); s2 = sh * sh; th = fpLo0(3.0 + s2 + r); tl = r - ((th - 3.0) - s2);
      u = sh * th; v = sl * th + tl * ss; ph = fpLo0(u + v); pl = v - (ph - u);
      zh = 9.61796700954437255859e-01 * ph; zl = -7.02846165095275826516e-09 * ph + pl * 9.61796693925975554329e-01 + FP_DPL[k];
      t = n; t1 = fpLo0(((zh + zl) + FP_DPH[k]) + t); t2 = zl - (((t1 - t) - FP_DPH[k]) - zh);
    }
    y1 = fpLo0(y); pl = (y - y1) * t1 + y * t2; ph = y1 * t1; z = pl + ph;
    j = fpHi(z); i = fpLo(z);
    if (j >= 0x40900000) { if (((j - 0x40900000) | i) !== 0) return s * huge * huge; if (pl + 8.0085662595372944372e-17 > z - ph) return s * huge * huge; }
    else if ((j & 0x7fffffff) >= 0x4090cc00) { if (((j - 0xc090cc00) | i) !== 0) return s * tiny * tiny; if (pl <= z - ph) return s * tiny * tiny; }
    i = j & 0x7fffffff; k = (i >> 20) - 0x3ff; n = 0;
    if (i > 0x3fe00000) {
      n = j + (0x00100000 >> (k + 1)); k = ((n & 0x7fffffff) >> 20) - 0x3ff;
      t = fpWith(n & ~(0x000fffff >> k), 0); n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
      if (j < 0) n = -n; ph -= t;
    }
    t = fpLo0(pl + ph); u = t * 6.93147182464599609375e-01; v = (pl - (t - ph)) * 6.93147180559945286227e-01 + t * -1.90465429995776804525e-09;
    z = u + v; w = v - (z - u); t = z * z;
    t1 = z - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05 + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
    r = (z * t1) / (t1 - 2) - (w + z * w); z = 1 - (r - z);
    j = fpHi(z) + (n << 20);
    if ((j >> 20) <= 0) { while (n < 0) { var st2 = Math.max(n, -1000); z *= fpWith((st2 + 1023) << 20, 0); n -= st2; } }   // tiny results: scale by exact powers of two
    else z = fpWith(j, fpLo(z));
    return s * z;
  }
  geo(null);
  function geoOf(st) { var g = gOf(st), ch = g.CH || g.CELL; return { COLS: g.COLS, ROWS: g.ROWS, CELL: g.CELL, CH: ch, R: g.R, GAP: g.GAP, W: g.COLS * g.CELL, H: g.ROWS * ch + g.STRIP }; }
  var LAUNCH_GAP = 4;                               // steps between balls
  var AIMS = 181;                                   // aim index 0..180, left to right

  // aim index -> unit vector, using only sqrt so every browser agrees
  var AIM = [];
  (function () {
    for (var k = 0; k < AIMS; k++) {
      var t = k - 90, dx = t, dy = -(90 - Math.abs(t) * 0.85), l = Math.sqrt(dx * dx + dy * dy);
      AIM.push([dx / l, dy / l]);
    }
  })();
  function aimFor(dx, dy) {            // nearest aim index to a drag direction (screen units, dy < 0 is up)
    var l = Math.sqrt(dx * dx + dy * dy); if (!(l > 0) || dy > -2) return -1;
    var best = -1, bd = -2;
    for (var k = 0; k < AIMS; k++) { var d = (AIM[k][0] * dx + AIM[k][1] * dy) / l; if (d > bd) { bd = d; best = k; } }
    return best;
  }

  // ---------------------------------------------------------------- monsters and things
  // kind: m monster (blocks balls, steps down, hurts a heart), c crate (blocks, coins), o orb (no block, picked up)
  var FOES = {
    slime:  { name: '말랑이',   kind: 'm', hp: 1.0, dmg: 1 },
    bat:    { name: '팔랑박쥐', kind: 'm', hp: 0.6, dmg: 1 },
    beetle: { name: '방패벌레', kind: 'm', hp: 0.8, dmg: 1, shield: 0.5 },
    bomb:   { name: '쾅벌레',   kind: 'm', hp: 0.7, dmg: 1, boom: 3 },
    golem:  { name: '돌덩이',   kind: 'm', hp: 2.2, dmg: 2, slow: 1 },
    imp:    { name: '꼬마 도깨비', kind: 'm', hp: 0.9, dmg: 1 },
    crate:  { name: '보물 상자', kind: 'c', hp: 0.5, coins: 2 },
    ball:   { name: '공 구슬',  kind: 'o' },
    heart:  { name: '하트 구슬', kind: 'o' },
    boss:   { name: '두목',     kind: 'm', boss: 1, dmg: 2 }
  };
  var FOE_IDS = ['slime', 'bat', 'beetle', 'bomb', 'golem', 'imp', 'crate'];

  var WORLDS = {
    meadow: { name: '풀밭',   c: 'm', mix: { slime: 6, bat: 3, crate: 2 }, boss: '왕말랑이', bossHp: 70 },
    cave:   { name: '동굴',   c: 'c', mix: { slime: 3, bat: 4, beetle: 3, bomb: 2, crate: 2 }, boss: '동굴 거미', bossHp: 95 },
    snow:   { name: '눈 언덕', c: 's', mix: { slime: 3, beetle: 3, golem: 2, bomb: 2, crate: 2 }, boss: '눈 거인', bossHp: 125 },
    castle: { name: '구름 성', c: 'k', mix: { imp: 4, beetle: 3, golem: 2, bomb: 2, bat: 2, crate: 2 }, boss: '구름 기사', bossHp: 160 },
    // lands that only the numbered stages visit (the free expedition keeps the first four)
    desert: { name: '모래 사막', c: 'd', mix: { slime: 2, beetle: 4, bomb: 3, golem: 2, crate: 2 }, boss: '모래 전갈', bossHp: 190 },
    sea:    { name: '바닷속',   c: 'o', mix: { slime: 4, bat: 4, beetle: 2, imp: 2, crate: 2 }, boss: '큰 문어', bossHp: 220 },
    volcano:{ name: '불 화산',  c: 'v', mix: { bomb: 4, golem: 3, imp: 3, beetle: 2, crate: 2 }, boss: '불꽃 거북', bossHp: 250 },
    stars:  { name: '별나라',   c: 'x', mix: { imp: 3, bat: 3, beetle: 3, bomb: 2, golem: 2, crate: 2 }, boss: '별 마법사', bossHp: 240 }
  };
  var WORLD_IDS = ['meadow', 'cave', 'snow', 'castle'];
  // numbered stages: 8 lands x 10, the 10th of each land is its boss
  var LANDS = ['meadow', 'cave', 'snow', 'castle', 'desert', 'sea', 'volcano', 'stars'];
  var PER_LAND = 10, STAGE_COUNT = LANDS.length * PER_LAND;
  var STAGE_MAX = Number.MAX_SAFE_INTEGER;     // the journey never ends: after 80 the lands come round again, tougher each time
  function stageInfo(n) {
    n = Math.floor(+n); if (!(n >= 1 && n <= STAGE_MAX)) return null;
    var li = Math.floor((n - 1) / PER_LAND) % LANDS.length, idx = (n - 1) % PER_LAND + 1, boss = idx === PER_LAND;
    return { n: n, land: LANDS[li], landIdx: li, idx: idx, boss: boss, waves: boss ? 1 : 2, lap: Math.floor((n - 1) / STAGE_COUNT) };
  }
  var STAGES = 5, STARS = 5;
  var TUNE = { hp0: 3, hpS: 3.2, hpT: 0.8, hpW: 0.35, orb: 0.3, boss: 1, star: 0.2,
    // numbered stages: hp grows with the stage number, and so do the balls you start with
    sHp: 3.8, sGrow: 0.068, sWave: 1.6, sBall: 0.34, sBoss: 1,
    // the stage journey (C keys): one long run from stage 1, hearts, balls and upgrades carry over, falling sends you back to 1
    cHp: 3.6, cGrow: 0.3, cExp: 1.75, cWave: 1.4, cBoss: 1, cHeal: 1, cHealBoss: 9, cOrb: 0.18, cCap: 30,
    // the endless journey (J keys): shop levels have no top, so the stages keep getting tougher with no top either
    jHp: 6, jGrow: 0.3, jExp: 1.95, jWave: 1.5, jBoss: 1, jOrb: 0.18, jCap: 30,
    // the packed field (K, G and E keys): rows wall to wall, softer blocks, nothing has a top
    kHp: 6, kGrow: 0.3, kExp: 1.95, kWave: 1.5, kBoss: 1, kOrb: 0.3, kDense: 0.3, kBomb: 0.07, kPre: 4, kRows: 3, kPow: 1.11, kShop: 1.2,
    gStar: 0.3, gExp: 1.95,
    // the big field (P, H and N keys): 10 x 13, five rows already down, bomb cells, branches and relics
    bHp: 1, bPow: 1.027, bPre: 5, bRows: 3, bBombs: 2, bBlast: 1.5, bStars: 0, bGaps: 2, bRad: 1, bBossW: 3, bBossH: 2,
    // the brick wall (Q, W and U keys): 30 x 36, a dozen rows down at the start, more bombs and star cells, bigger blasts
    wHp: 0.8, wPow: 1.045, wPre: 7, wRows: 1, wBombs: 8, wBlast: 1.5, wStars: 2, wGaps: 5, wRad: 2, wBossW: 8, wBossH: 4, wOrb: 0.08, wCrumble: 0.12,
    // the tall-brick wall (newest keys): early stages start with fewer rows and only one wall, so stage 1 ends in a handful of shots
    tShortTo: 5, tPre0: 3, tPreEvery: 3, tPreLess: 1, tSoftRows: 9, tFirstRows: 5, slotPts: 2 };
  // the week's rule (Y keys): one small twist to the brick wall, the same for everyone that week, picked from the date alone
  var WEEK_RULES = {
    bombs:   { name: '폭탄 두 배',      text: '폭탄 칸이 두 배로 깔려요',            k: 'Bombs',   mul: 2 },
    stars:   { name: '별 잔치',          text: '별 칸이 판마다 4개 더 있어요',        k: 'Stars',   add: 4 },
    orbs:    { name: '공 구슬 풍년',     text: '빈칸에 공 구슬이 세 배로 놓여요',     k: 'Orb',     mul: 3 },
    boom:    { name: '큰 폭발',          text: '폭탄이 한 칸 더 넓게 터져요',         k: 'Rad',     add: 1 },
    crumble: { name: '잘 무너지는 벽',   text: '4분의 1만 남으면 와르르 무너져요',    k: 'Crumble', set: 0.25 },
    gaps:    { name: '틈새 벽',          text: '줄마다 빈칸이 더 많아요',             k: 'Gaps',    set: 9 }
  };
  var WEEK_ORDER = ['bombs', 'gaps', 'stars', 'crumble', 'orbs', 'boom'];
  function tb(st, k) {
    var v = TUNE[(st.big === 2 ? 'w' : 'b') + k], r = st.rule && st.big === 2 ? WEEK_RULES[st.rule] : null;
    if (r && r.k === k) v = r.set != null ? r.set : r.mul ? v * r.mul : v + r.add;
    return v;
  }
  var MAXPHYS = 60;          // most balls drawn and simulated at once; past that each ball glows and counts for several

  // ---------------------------------------------------------------- balls and upgrades
  var BALLS = {
    fire:    { name: '불꽃 공', text: '맞힐 때마다 피해 +1' },
    ice:     { name: '얼음 공', text: '맞은 몬스터는 한 번 안 내려와요' },
    thunder: { name: '번개 공', text: '5번 맞힐 때마다 그 줄 전체에 1' },
    split:   { name: '쪼개기 공', text: '처음 맞히면 공이 하나 더 생겨요' },
    pierce:  { name: '뚫기 공', text: '쓰러뜨리면 튕기지 않고 지나가요' },
    heavy:   { name: '쇠공', text: '한 번에 피해 3, 조금 느려요' }
  };
  var BALL_IDS = ['fire', 'ice', 'thunder', 'split', 'pierce', 'heavy'];
  var UPS = {
    more:   { name: '공 +2',       text: '다음 판부터 공이 2개 많아요' },
    power:  { name: '힘 +1',       text: '모든 공의 피해 +1' },
    fire:   { name: '불꽃 공',     text: BALLS.fire.text, ball: 1 },
    ice:    { name: '얼음 공',     text: BALLS.ice.text, ball: 1 },
    thunder:{ name: '번개 공',     text: BALLS.thunder.text, ball: 1 },
    split:  { name: '쪼개기 공',   text: BALLS.split.text, ball: 1 },
    pierce: { name: '뚫기 공',     text: BALLS.pierce.text, ball: 1 },
    heavy:  { name: '쇠공',        text: BALLS.heavy.text, ball: 1 },
    heart:  { name: '튼튼한 마음', text: '최대 하트 +1, 하트 하나 채우기' },
    lucky:  { name: '행운',        text: '상자 동전 두 배, 공 구슬이 더 자주' },
    first:  { name: '첫 한 방',    text: '한 번 쏠 때 첫 타격이 세 배' },
    guide:  { name: '긴 조준선',   text: '조준선이 두 번 튕긴 곳까지 보여요' }
  };
  var UP_IDS = Object.keys(UPS);
  var BASE_POOL = ['more', 'power', 'fire', 'ice', 'split', 'heart', 'lucky', 'first', 'guide'];
  var SYNERGIES = {
    steam:  { name: '수증기',   need: ['fire', 'ice'],      text: '불꽃 공도 얼려요' },
    chain:  { name: '사슬 번개', need: ['thunder', 'split'], text: '번개가 3번마다 쳐요' },
    cannon: { name: '대포알',   need: ['heavy', 'pierce'],  text: '쇠공도 쓰러뜨리면 지나가요' },
    clover: { name: '네잎클로버', need: ['lucky', 'heart'],  text: '상자 5개마다 하트 하나' }
  };
  var SYN_IDS = Object.keys(SYNERGIES);
  // two different special balls melt into one ball that plays by its own rule (picture-wall journey)
  var FUSED = {
    steam:    { of: ['fire', 'ice'],      name: '김 폭탄 공',    text: '맞을 때마다 뜨거운 김이 둘레 여덟 칸을 데워요' },
    plasma:   { of: ['fire', 'thunder'],  name: '플라스마 공',   text: '맞을 때마다 번개가 가까운 셋에게 옮겨붙어요' },
    firework: { of: ['fire', 'split'],    name: '불꽃놀이 공',   text: '맞으면 불꽃 여섯 개로 터져 사방으로 날아가요' },
    lava:     { of: ['fire', 'pierce'],   name: '용암 공',       text: '무엇이든 뚫고 가며 양옆까지 태워요' },
    meteor:   { of: ['fire', 'heavy'],    name: '운석 공',       text: '천장을 찍고 내려와 다섯 칸 넓이로 터져요' },
    blizzard: { of: ['ice', 'thunder'],   name: '눈보라 공',     text: '두 번 맞힐 때마다 한 줄을 얼리고 때려요' },
    shard:    { of: ['ice', 'split'],     name: '얼음 조각 공',  text: '맞을 때마다 얼음 조각 둘이 튀어 나가요' },
    lance:    { of: ['ice', 'pierce'],    name: '서리 창 공',    text: '맞은 세로줄을 통째로 꿰뚫고 얼려요' },
    iceberg:  { of: ['ice', 'heavy'],     name: '빙산 공',       text: '둘레를 얼리고, 언 몬스터는 네 배로 부숴요' },
    twin:     { of: ['thunder', 'split'], name: '쌍둥이 번개 공', text: '셋으로 갈라져 저마다 가로줄에 번개를 쳐요' },
    cross:    { of: ['thunder', 'pierce'], name: '십자 번개 공', text: '천장에 닿을 때마다 십자 번개를 다시 쏴요' },
    quake:    { of: ['thunder', 'heavy'], name: '천둥 망치 공',  text: '세 번 맞힐 때마다 판 전체가 피해를 입어요' },
    pinwheel: { of: ['split', 'pierce'],  name: '바람개비 공',   text: '뚫고 가는 칼날 넷으로 갈라져요' },
    cascade:  { of: ['split', 'heavy'],   name: '구슬 폭포 공',  text: '맞으면 천장에서 무거운 구슬 다섯이 쏟아져요' },
    comet:    { of: ['pierce', 'heavy'],  name: '혜성 공',       text: '앞을 막는 것을 세 배로 부수며 곧장 뚫어요' }
  };
  var FUSED_IDS = Object.keys(FUSED);
  var LV_IDS = BALL_IDS.concat(FUSED_IDS);
  function fuseOf(a, b) {
    if (a === b) return '';
    for (var i = 0; i < FUSED_IDS.length; i++) { var o = FUSED[FUSED_IDS[i]].of; if (o.indexOf(a) >= 0 && o.indexOf(b) >= 0) return FUSED_IDS[i]; }
    return '';
  }
  // the one special ball still waiting for a partner
  function soloBall(st) { for (var i = 0; i < BALL_IDS.length; i++) if (st.bl[BALL_IDS[i]]) return BALL_IDS[i]; return ''; }
  // many balls at once (a journey moving over): they pair up in order, forks turn into levels
  function meltAll(counts, br) {
    var out = {}, wait = '', wl = 0;
    BALL_IDS.forEach(function (u) {
      var l = counts[u] || 0; if (!l) return;
      var f = br && br[u]; if (f) l = Math.min(l * 8, l * Math.pow(2, Math.min(3, f[0])) + 2 * f[1] + 2 * f[2]);
      if (!wait) { wait = u; wl = l; return; }
      var id = fuseOf(wait, u); out[id] = (out[id] || 0) + wl + l; wait = '';
    });
    if (wait) out[wait] = wl;
    return out;
  }
  // every 10 levels a ball comes to a fork: one of three, and only that ball gets it (stacks with no top)
  var BRANCHES = {
    a: { name: '강타', text: '이 공 피해 ×2 (곱해져요)' },
    b: { name: '분신', text: '이 공이 2개 더 날아가요' },
    c: { name: '치명타', text: '이 공은 4번 맞힐 때마다 ×5 피해' }
  };
  var BRANCH_IDS = ['a', 'b', 'c'];
  // element resonance (journey keys that start with 6): every ball level counts for its elements, a fused ball for both.
  // Enough of one element wakes its resonance for as long as you carry the balls. Levels never go down, so neither does this.
  var RESON = {
    fire:    { name: '불 공명',   text: '몬스터가 쓰러지면 가까운 {n}마리에게 불씨가 튀어요', n: [1, 2] },
    ice:     { name: '얼음 공명', text: '한 발이 끝나면 맨 아래 몬스터 {n}마리를 얼려요',     n: [2, 4] },
    thunder: { name: '번개 공명', text: '한 발이 끝나면 번개가 {n}마리를 때려요',           n: [2, 4] },
    split:   { name: '분열 공명', text: '스테이지를 깰 때마다 공 +{n}',                    n: [1, 2] },
    pierce:  { name: '관통 공명', text: '두목과 방패에 피해 ×{n}',                         n: [2, 3] },
    heavy:   { name: '쇠 공명',   text: '바닥까지 온 몬스터를 판마다 {n}번 막아 줘요',       n: [1, 2] }
  };
  var RES_AT = [4, 9];
  function resCount(bl) {
    var c = {};
    LV_IDS.forEach(function (id) { var l = bl[id] || 0; if (l) (FUSED[id] ? FUSED[id].of : [id]).forEach(function (el) { c[el] = (c[el] || 0) + l; }); });
    return c;
  }
  function resOf(bl) { var c = resCount(bl), out = {}; BALL_IDS.forEach(function (el) { var v = c[el] || 0; if (v >= RES_AT[0]) out[el] = v >= RES_AT[1] ? 2 : 1; }); return out; }
  // what a ball card would do to the resonances, without changing the game
  function resAfter(st, u) {
    var sim = { bl: {}, events: [], specials: [], balls: st.balls };
    for (var k in st.bl) sim.bl[k] = st.bl[k];
    meltIn(sim, u);
    return { before: resCount(st.bl), after: resCount(sim.bl) };
  }
  function resN(st, el) { var l = st.reson && st.res[el] || 0; return l ? RESON[el].n[l - 1] : 0; }
  function liveMonsters(st, skip) { return st.ents.filter(function (e) { return !e.dead && e !== skip && FOES[e.t].kind === 'm'; }); }
  // fire: the fallen monster throws embers at its nearest neighbours (embers never throw more embers)
  function ember(st, e) {
    var n = resN(st, 'fire'); if (!n || st.resBusy) return;
    var cx = e.col + e.w / 2, cy = e.row + e.h / 2;
    var far = function (o) { return Math.abs(o.col + o.w / 2 - cx) + Math.abs(o.row + o.h / 2 - cy); };
    var near = liveMonsters(st, e).sort(function (a, b) { return far(a) - far(b) || a.id - b.id; }).slice(0, n);
    st.resBusy = 1;
    near.forEach(function (o) { st.events.push({ k: 'spark', id: o.id, from: e.id }); damage(st, o, Math.max(1, Math.ceil(e.max * 0.25)), 'res'); });
    st.resBusy = 0;
  }
  // thunder and ice answer at the end of every shot, before the monsters come down
  function resShot(st) {
    var n = resN(st, 'thunder'), list = liveMonsters(st), i;
    for (i = 0; i < n && list.length; i++) {
      var o = list.splice(ri(st, 'rs', list.length), 1)[0]; if (o.dead) continue;
      st.events.push({ k: 'bolt', id: o.id });
      damage(st, o, Math.max(1, Math.ceil(o.max * (FOES[o.t].boss ? 0.03 : 0.2))), 'res');
    }
    n = resN(st, 'ice');
    if (n) liveMonsters(st).filter(function (o) { return !FOES[o.t].boss && !o.frozen; })
      .sort(function (a, b) { return (b.row + b.h) - (a.row + a.h) || a.id - b.id; }).slice(0, n)
      .forEach(function (o) { o.frozen = 1; st.events.push({ k: 'rfreeze', id: o.id }); });
  }
  // after a boss: one of three treasures, kept for the rest of the journey
  var RELICS = {
    might: { name: '거인의 장갑', text: '모든 공 피해 ×1.5 (곱해져요)', icon: '🧤' },
    heart: { name: '용의 심장',   text: '최대 하트 +1, 하트 하나 채우기', icon: '❤️' },
    pouch: { name: '공 주머니',   text: '공 +5개', icon: '👝' },
    star:  { name: '별 나침반',   text: '판마다 별 칸이 하나 더', icon: '🧭' },
    boom:  { name: '화약 상자',   text: '폭탄 칸이 더 생기고, 폭발 피해 ×2', icon: '🧨' }
  };
  var RELIC_IDS = ['might', 'heart', 'pouch', 'star', 'boom'];

  // shop (bought with candy outside runs). Daily and challenge runs ignore it.
  var SHOP = {
    balls:  { name: '처음 공 +1',   max: 5 },
    hearts: { name: '처음 하트 +1', max: 3 },
    reroll: { name: '강화 다시 뽑기', max: 1 },
    coins:  { name: '동전 +25%',    max: 2 },
    power:  { name: '도전 시작 힘 +1', max: 5, journey: 1 }    // stage journey only, so it sits outside the old 4-digit keys
  };
  var JSHOP_IDS = ['power'];
  var SHOP_IDS = ['balls', 'hearts', 'reroll', 'coins'];

  // ---------------------------------------------------------------- dates
  function dayKey(d) { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function validDayKey(k) {
    k = +k; if (!(k >= 20000101 && k <= 99991231)) return false;
    var y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, dd = k % 100, t = new Date(y, m - 1, dd);
    return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === dd;
  }
  function dayNumber(k) { var y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, d = k % 100; return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
  function mondayOf(k) {         // the Monday on or before day k (yyyymmdd), as yyyymmdd
    var y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, d = k % 100, t = new Date(Date.UTC(y, m - 1, d));
    var back = (t.getUTCDay() + 6) % 7; t = new Date(Date.UTC(y, m - 1, d - back));
    return t.getUTCFullYear() * 10000 + (t.getUTCMonth() + 1) * 100 + t.getUTCDate();
  }
  function weekRule(k) { return WEEK_ORDER[((Math.floor(dayNumber(k) / 7) % WEEK_ORDER.length) + WEEK_ORDER.length) % WEEK_ORDER.length]; }
  function dailyWorld(k) { return WORLD_IDS[((dayNumber(k) % 4) + 4) % 4]; }

  // ---------------------------------------------------------------- run keys
  // D20261218 · F<seed36>.<world char><mask36>.<shop digits>
  function poolMask(pool) { var m = 0; for (var i = 0; i < UP_IDS.length; i++) if (pool.indexOf(UP_IDS[i]) >= 0) m |= 1 << i; return m; }
  function maskPool(m) { var p = []; for (var i = 0; i < UP_IDS.length; i++) if (m & (1 << i)) p.push(UP_IDS[i]); return p; }
  function worldByChar(c) { for (var i = 0; i < WORLD_IDS.length; i++) if (WORLDS[WORLD_IDS[i]].c === c) return WORLD_IDS[i]; return null; }
  var BASE_MASK = poolMask(BASE_POOL);
  function parseKey(key) {
    key = String(key || '');
    // Prefix 7 opts into the all-bricks rules. Older keys/logs retain their exact replay.
    if (key.charAt(0) === '7') {
      if (key.charAt(1) === '7') return null;
      var all = parseKey(key.slice(1)); if (!all) return null;
      all.allBricks = 1; return all;
    }
    // Prefix 8 is prefix 7 on a picture-wall journey stage, with the heaviest pictures eased (EVEN). A 7 key keeps its old wall.
    if (key.charAt(0) === '8') {
      var even = key.charAt(1) === '6' ? parseKey(key.slice(1)) : null; if (!even) return null;
      even.allBricks = even.even = 1; return even;
    }
    // Prefix 9 is prefix 8 with the later stages made tougher (PARTY.late). Journeys that began before it keep their 8 walls.
    if (key.charAt(0) === '9') {
      var hard = key.charAt(1) === '6' ? parseKey(key.slice(1)) : null; if (!hard) return null;
      hard.allBricks = hard.even = hard.hard = 1; return hard;
    }
    var m = /^([NUVL])(\d{8})$/.exec(key);
    if (m) { if (!validDayKey(m[2])) return null; return { mode: 'daily', dense: 1, big: m[1] === 'N' ? 1 : 2, det: m[1] === 'V' || m[1] === 'L' ? 1 : 0, tall: m[1] === 'L' ? 1 : 0, seed: hashSeed('day' + m[2]), world: dailyWorld(+m[2]), pool: BASE_POOL.slice(), shop: {}, day: +m[2] }; }
    // 4<day> and 5<monday>: the day's and the week's expedition on picture walls, eight boards with a pick after each
    m = /^([45])(\d{8})$/.exec(key);
    if (m) {
      var wk5 = m[1] === '5'; if (!validDayKey(m[2]) || (wk5 && mondayOf(+m[2]) !== +m[2])) return null;
      return { mode: wk5 ? 'weekly' : 'daily', dense: 1, big: 2, det: 1, tall: 1, party: 1, rule: wk5 ? weekRule(+m[2]) : '', seed: hashSeed((wk5 ? 'week' : 'day') + m[2]), world: dailyWorld(+m[2]), pool: BASE_POOL.slice(), shop: {}, day: +m[2] };
    }
    // Y<monday>: the week's expedition, the brick wall with that week's rule
    m = /^([YZ])(\d{8})$/.exec(key);
    if (m) { if (!validDayKey(m[2]) || mondayOf(+m[2]) !== +m[2]) return null; return { mode: 'weekly', dense: 1, big: 2, det: 1, tall: m[1] === 'Z' ? 1 : 0, rule: weekRule(+m[2]), seed: hashSeed('week' + m[2]), world: dailyWorld(+m[2]), pool: BASE_POOL.slice(), shop: {}, day: +m[2] }; }
    // P<n>.<pool>.<power>-<balls>-<hearts>-<rerolls>.<hearts now>-<balls now>.<pick counts>.<branches>.<relics>: the big-field journey
    // 3<the same fields>.<levels>: the picture-wall journey. The last field holds the levels of the balls and the fused balls you carry
    var party = null;
    if (key[0] === '3' || key[0] === '6') {
      var cut = key.lastIndexOf('.'); party = readCounts(key.slice(cut + 1), LV_IDS); if (cut < 0 || !party) return null;
      key = key.slice(0, cut);
    }
    m = /^([PQRTIABOVE236])(\d{1,16})\.([0-9a-z]{1,4})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z_]*)\.([0-9a-z_-]*)\.([0-9a-z_]*)$/.exec(key);
    if (party && !m) return null;
    if (m) {
      // I1 is the varied opening only. Existing T journey/replay keys keep the old first board.
      if ((m[1] === '3' || m[1] === '6') !== !!party) return null;
      var trial=m[1]==='2',extended = m[1] === 'E', parc = m[1] === 'V' || extended || trial, pcourse = m[1] === 'O' || (parc && +m[2] <= 4), ptactical = m[1] === 'B' || pcourse || parc, pbalanced = m[1] === 'A' || ptactical, popening = m[1] === 'I' || (pbalanced && m[2] === '1');
      if (trial && (+m[2]<2 || +m[2]>4) || m[1] === 'I' && m[2] !== '1' || pbalanced && (+m[2] < 1 || +m[2] > (extended ? 20 : 10))) return null;
      if ((pcourse && +m[2] > 4) || (parc && (+m[2] < 1 || +m[2] > (extended ? 20 : 10)))) return null;
      var pbig = m[1] === 'P' ? 1 : 2, pdet = party || m[1] === 'R' || m[1] === 'T' || popening || pbalanced ? 1 : 0, ptall = party || m[1] === 'T' || popening || pbalanced ? 1 : 0; m.splice(1, 1);
      var pi = stageInfo(+m[1]), pmask = parseInt(m[2], 36); if (!pi || String(+m[1]) !== m[1]) return null;
      if ((pmask & BASE_MASK) !== BASE_MASK || pmask >= (1 << UP_IDS.length)) return null;
      var plv = { power: parseInt(m[3], 36), balls: parseInt(m[4], 36), hearts: parseInt(m[5], 36), reroll: parseInt(m[6], 36) };
      var ppool = maskPool(pmask), pc = readCounts(m[9], UP_IDS); if (!pc) return null;
      var ptot = 0; for (var pk in pc) { if (ppool.indexOf(pk) < 0) return null; ptot += pc[pk]; }
      if (ptot > picksBefore(pi.n)) return null;
      var pr = readCounts(m[11], RELIC_IDS); if (!pr) return null;
      var rtot = 0; for (pk in pr) rtot += pr[pk];
      if (rtot > Math.floor((pi.n - 1) / PER_LAND)) return null;
      var pb = {};
      if (m[10]) {
        var grp = m[10].split('_'); if (grp.length !== BALL_IDS.length) return null;
        for (var gi = 0; gi < grp.length; gi++) {
          if (!grp[gi]) continue;
          var abc = grp[gi].split('-'); if (abc.length !== 3) return null;
          var arr = [], bt = 0;
          for (var ai = 0; ai < 3; ai++) { if (!/^[0-9a-z]{1,11}$/.test(abc[ai])) return null; arr.push(parseInt(abc[ai], 36)); bt += arr[ai]; }
          if (bt > Math.floor((pc[BALL_IDS[gi]] || 0) / 10)) return null;
          if (bt) pb[BALL_IDS[gi]] = arr;
        }
      }
      var parsed={ mode: 'stage', chain: true, jv: 3, dense: 1, big: pbig, det: pdet, tall: ptall, arc: parc ? 1 : 0, extended: extended ? 1 : 0, opening: popening ? 1 : 0, course: pcourse ? 1 : 0, balanced: pbalanced ? 1 : 0, tactical: ptactical ? 1 : 0, seed: hashSeed('stage' + pi.n), world: pi.land, pool: ppool, shop: { reroll: plv.reroll }, lv: plv, stageNo: pi.n,
        carry: { hearts: parseInt(m[7], 36), balls: parseInt(m[8], 36), counts: pc, br: pb, rel: pr } };
      if (party) {
        var bcount = 0, lcount = 0;
        for (var bi = 0; bi < BALL_IDS.length; bi++) bcount += pc[BALL_IDS[bi]] || 0;
        for (var li in party) lcount += party[li];
        if (lcount > bcount * 8 || (bcount && !lcount)) return null;
        parsed.party = 1; parsed.carry.lvs = party; if (key[0] === '6') parsed.reson = 1;
      }
      if(trial)parsed.trial=1;return parsed;
    }
    // H: the big-field free expedition, the same fields as G
    m = /^([HWXM])([0-9a-z]{1,7})\.([mcsk])([0-9a-z]{1,4})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z]{1,11})$/.exec(key);
    if (m) {
      var hbig = m[1] === 'H' ? 1 : 2, hdet = m[1] === 'X' || m[1] === 'M' ? 1 : 0, htall = m[1] === 'M' ? 1 : 0; m.splice(1, 1);
      var hmask = parseInt(m[3], 36);
      if ((hmask & BASE_MASK) !== BASE_MASK || hmask >= (1 << UP_IDS.length)) return null;
      var hlv = { power: parseInt(m[4], 36), balls: parseInt(m[5], 36), hearts: parseInt(m[6], 36), reroll: parseInt(m[7], 36) };
      return { mode: 'free', dense: 1, big: hbig, det: hdet, tall: htall, seed: parseInt(m[1], 36), world: worldByChar(m[2]), pool: maskPool(hmask), shop: { reroll: hlv.reroll }, lv: hlv, star: parseInt(m[8], 36) };
    }
    m = /^([DE])(\d{8})$/.exec(key);
    if (m) { if (!validDayKey(m[2])) return null; return { mode: 'daily', dense: m[1] === 'E' ? 1 : 0, seed: hashSeed('day' + m[2]), world: dailyWorld(+m[2]), pool: BASE_POOL.slice(), shop: {}, day: +m[2] }; }
    // K<n>.<pool>.<power>-<balls>-<hearts>-<rerolls>.<hearts now>-<balls now>.<pick counts>: the packed endless journey, no field has a top
    m = /^K(\d{1,16})\.([0-9a-z]{1,4})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z_]*)$/.exec(key);
    if (m) {
      var ki = stageInfo(+m[1]), kmask = parseInt(m[2], 36); if (!ki || String(+m[1]) !== m[1]) return null;
      if ((kmask & BASE_MASK) !== BASE_MASK || kmask >= (1 << UP_IDS.length)) return null;
      var klv = { power: parseInt(m[3], 36), balls: parseInt(m[4], 36), hearts: parseInt(m[5], 36), reroll: parseInt(m[6], 36) };
      var kcnt = m[9] ? m[9].split('_') : [];
      if (kcnt.length && kcnt.length !== UP_IDS.length) return null;
      var kpool = maskPool(kmask), kcounts = {}, ktotal = 0;
      for (var kq = 0; kq < kcnt.length; kq++) {
        if (!/^[0-9a-z]{1,11}$/.test(kcnt[kq])) return null;
        var kc = parseInt(kcnt[kq], 36); ktotal += kc;
        if (kc && kpool.indexOf(UP_IDS[kq]) < 0) return null;
        if (kc) kcounts[UP_IDS[kq]] = kc;
      }
      if (ktotal > picksBefore(ki.n)) return null;
      return { mode: 'stage', chain: true, jv: 3, dense: 1, seed: hashSeed('stage' + ki.n), world: ki.land, pool: kpool, shop: { reroll: klv.reroll }, lv: klv, stageNo: ki.n,
        carry: { hearts: parseInt(m[7], 36), balls: parseInt(m[8], 36), counts: kcounts } };
    }
    // G<seed>.<world><pool>.<power>-<balls>-<hearts>-<rerolls>.<star>: the packed free expedition, endless shop levels, stars with no top
    m = /^G([0-9a-z]{1,7})\.([mcsk])([0-9a-z]{1,4})\.([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})-([0-9a-z]{1,11})\.([0-9a-z]{1,11})$/.exec(key);
    if (m) {
      var gmask = parseInt(m[3], 36);
      if ((gmask & BASE_MASK) !== BASE_MASK || gmask >= (1 << UP_IDS.length)) return null;
      var glv = { power: parseInt(m[4], 36), balls: parseInt(m[5], 36), hearts: parseInt(m[6], 36), reroll: parseInt(m[7], 36) };
      return { mode: 'free', dense: 1, seed: parseInt(m[1], 36), world: worldByChar(m[2]), pool: maskPool(gmask), shop: { reroll: glv.reroll }, lv: glv, star: parseInt(m[8], 36) };
    }
    m = /^S(\d{1,3})\.([0-9a-z]{1,4})\.([0-9]{4})$/.exec(key);
    if (m) {
      var si = stageInfo(+m[1]), smask = parseInt(m[2], 36); if (!si || si.n > STAGE_COUNT || String(+m[1]) !== m[1]) return null;
      if ((smask & BASE_MASK) !== BASE_MASK || smask >= (1 << UP_IDS.length)) return null;
      var sshop = {};
      for (var q = 0; q < SHOP_IDS.length; q++) { var sv = +m[3].charAt(q); if (sv > SHOP[SHOP_IDS[q]].max) return null; if (sv) sshop[SHOP_IDS[q]] = sv; }
      return { mode: 'stage', seed: hashSeed('stage' + si.n), world: si.land, pool: maskPool(smask), shop: sshop, stageNo: si.n };
    }
    m = /^C(\d{1,3})\.([0-9a-z]{1,4})\.([0-9]{5})\.([1-9a-z])([0-9a-z]{2})\.([0-9ab]*)$/.exec(key);
    if (m) {
      var ci = stageInfo(+m[1]), cmask = parseInt(m[2], 36); if (!ci || ci.n > STAGE_COUNT || String(+m[1]) !== m[1]) return null;
      if ((cmask & BASE_MASK) !== BASE_MASK || cmask >= (1 << UP_IDS.length)) return null;
      var cshop = {};
      var cids = SHOP_IDS.concat(JSHOP_IDS);
      for (var cq = 0; cq < cids.length; cq++) { var cv = +m[3].charAt(cq); if (cv > SHOP[cids[cq]].max) return null; if (cv) cshop[cids[cq]] = cv; }
      var cups = m[6].split('').map(function (c) { return UP_IDS[parseInt(c, 36)]; });
      if (cups.length > picksBefore(ci.n)) return null;
      var cpool = maskPool(cmask);
      for (cq = 0; cq < cups.length; cq++) if (cpool.indexOf(cups[cq]) < 0) return null;
      return { mode: 'stage', chain: true, seed: hashSeed('stage' + ci.n), world: ci.land, pool: cpool, shop: cshop, stageNo: ci.n,
        carry: { hearts: parseInt(m[4], 36), balls: parseInt(m[5], 36), ups: cups } };
    }
    // J<n>.<pool>.<power>-<balls>-<hearts>-<reroll>.<hearts now>-<balls now>.<pick counts, one per upgrade>
    m = /^J(\d{1,5})\.([0-9a-z]{1,4})\.([0-9a-z]{1,3})-([0-9a-z]{1,3})-([0-9a-z]{1,3})-([01])\.([0-9a-z]{1,3})-([0-9a-z]{1,3})\.([0-9a-z_]*)$/.exec(key);
    if (m) {
      var ji = stageInfo(+m[1]), jmask = parseInt(m[2], 36); if (!ji || String(+m[1]) !== m[1]) return null;
      if ((jmask & BASE_MASK) !== BASE_MASK || jmask >= (1 << UP_IDS.length)) return null;
      var lv = { power: parseInt(m[3], 36), balls: parseInt(m[4], 36), hearts: parseInt(m[5], 36), reroll: +m[6] };
      var cnt = m[9] ? m[9].split('_') : [];
      if (cnt.length && cnt.length !== UP_IDS.length) return null;
      var jpool = maskPool(jmask), jups = [], total = 0;
      for (var jq = 0; jq < cnt.length; jq++) {
        if (!/^[0-9a-z]{1,2}$/.test(cnt[jq])) return null;
        var c = parseInt(cnt[jq], 36); total += c;
        if (c && jpool.indexOf(UP_IDS[jq]) < 0) return null;
        for (var r = 0; r < c; r++) jups.push(UP_IDS[jq]);
      }
      if (total > picksBefore(ji.n)) return null;
      return { mode: 'stage', chain: true, jv: 2, seed: hashSeed('stage' + ji.n), world: ji.land, pool: jpool, shop: { reroll: lv.reroll }, lv: lv, stageNo: ji.n,
        carry: { hearts: parseInt(m[7], 36), balls: parseInt(m[8], 36), ups: jups } };
    }
    m = /^F([0-9a-z]{1,7})\.([mcsk])([0-9a-z]{1,4})\.([0-9]{4})([1-5])?$/.exec(key);
    if (!m) return null;
    var seed = parseInt(m[1], 36), mask = parseInt(m[3], 36);
    if (!(seed >= 0) || (mask & BASE_MASK) !== BASE_MASK || mask >= (1 << UP_IDS.length)) return null;
    var shop = {};
    for (var i = 0; i < SHOP_IDS.length; i++) { var v = +m[4].charAt(i); if (v > SHOP[SHOP_IDS[i]].max) return null; if (v) shop[SHOP_IDS[i]] = v; }
    return { mode: 'free', seed: seed, world: worldByChar(m[2]), pool: maskPool(mask), shop: shop, star: m[5] ? +m[5] : 0 };
  }
  // counts in a fixed order, '_' between them, empty when all are 0
  function readCounts(str, ids) {
    var out = {}; if (!str) return out;
    var parts = str.split('_'); if (parts.length !== ids.length) return null;
    for (var i = 0; i < parts.length; i++) { if (!/^[0-9a-z]{1,11}$/.test(parts[i])) return null; var c = parseInt(parts[i], 36); if (c) out[ids[i]] = c; }
    return out;
  }
  function writeCounts(obj, ids) {
    obj = obj || {}; var any = false; for (var i = 0; i < ids.length; i++) if (obj[ids[i]] > 0) any = true;
    return any ? ids.map(function (k) { return b36(obj[k] || 0); }).join('_') : '';
  }
  function writeBranches(br) {
    br = br || {}; var any = false; for (var i = 0; i < BALL_IDS.length; i++) if (br[BALL_IDS[i]]) any = true;
    return any ? BALL_IDS.map(function (k) { var a = br[k]; return a && (a[0] || a[1] || a[2]) ? a.map(b36).join('-') : ''; }).join('_') : '';
  }
  function dailyKeyE(k) { return 'E' + k; }
  function dailyKeyN(k) { return 'N' + k; }
  function dailyKeyU(k) { return 'U' + k; }
  function dailyKeyV(k) { return 'V' + k; }
  var PICTURE_DAY = 20261223, PICTURE_WEEK = 20261228;     // from these dates the daily and the weekly run are picture walls too; earlier ones keep their old wall
  function dailyKey(k) { return (+k >= PICTURE_DAY ? '4' : 'L') + k; }
  function weeklyKeyY(k) { return 'Y' + mondayOf(+k); }
  function weeklyKey(k) { var w = mondayOf(+k); return (w >= PICTURE_WEEK ? '5' : 'Z') + w; }
  // the journey: how many upgrade picks can have come before stage n (one in every stage but a boss stage)
  function picksBefore(n) { return (n - 1) - Math.floor((n - 1) / PER_LAND); }
  function pad2(v) { var s = (v | 0).toString(36); return s.length < 2 ? '0' + s : s; }
  function chainKey(n, pool, shop, carry) {
    shop = shop || {};
    var h = carry ? carry.hearts : 3 + (shop.hearts | 0), b = carry ? carry.balls : 5 + (shop.balls | 0), ups = carry ? carry.ups : [];
    return 'C' + n + '.' + poolMask(pool).toString(36) + '.' + SHOP_IDS.concat(JSHOP_IDS).map(function (i) { return shop[i] | 0; }).join('') + '.' +
      Math.max(1, Math.min(35, h)).toString(36) + pad2(Math.min(1295, b)) + '.' + ups.map(function (u) { return UP_IDS.indexOf(u).toString(36); }).join('');
  }
  // the endless journey. lv = shop levels { power, balls, hearts, reroll }, all without a top except reroll (0 or 1)
  function journeyKeyJ(n, pool, lv, carry) {
    lv = lv || {};
    var h = carry ? carry.hearts : 3 + (lv.hearts | 0), b = carry ? carry.balls : 5 + (lv.balls | 0), ups = carry ? carry.ups : [];
    var counts = UP_IDS.map(function (u) { var c = 0; for (var i = 0; i < ups.length; i++) if (ups[i] === u) c++; return c; });
    var any = counts.some(function (c) { return c > 0; });
    return 'J' + n + '.' + poolMask(pool).toString(36) + '.' + [lv.power | 0, lv.balls | 0, lv.hearts | 0].map(function (v) { return Math.min(46655, v).toString(36); }).join('-') + '-' + (lv.reroll ? 1 : 0) +
      '.' + Math.max(1, Math.min(46655, h)).toString(36) + '-' + Math.min(46655, b).toString(36) + '.' + (any ? counts.map(function (c) { return c.toString(36); }).join('_') : '');
  }
  function b36(v) { v = Math.max(0, Math.floor(+v || 0)); return v.toString(36); }
  // the packed endless journey. lv = shop levels { power, balls, hearts, reroll }, none of them has a top
  function journeyKeyK(n, pool, lv, carry) {
    lv = lv || {};
    var h = carry ? carry.hearts : 3 + (+lv.hearts || 0), b = carry ? carry.balls : 5 + (+lv.balls || 0);
    var counts = {}, k;
    if (carry && carry.counts) for (k in carry.counts) counts[k] = carry.counts[k];
    else if (carry && carry.ups) for (var i = 0; i < carry.ups.length; i++) counts[carry.ups[i]] = (counts[carry.ups[i]] || 0) + 1;
    var any = false; for (k in counts) if (counts[k] > 0) any = true;
    return 'K' + n + '.' + poolMask(pool).toString(36) + '.' + [lv.power, lv.balls, lv.hearts, lv.reroll].map(b36).join('-') +
      '.' + b36(Math.max(1, h)) + '-' + b36(b) + '.' + (any ? UP_IDS.map(function (u) { return b36(counts[u] || 0); }).join('_') : '');
  }
  // the big-field journey: the K fields plus the ball forks and the boss treasures. Q is the brick wall, P the 10 x 13 field
  function journeyKey(n, pool, lv, carry) { return (+n === 1 ? 'I' : 'T') + journeyKeyP(n, pool, lv, carry).slice(1); }
  // The new opening route smooths only the first two-wall transition and first boss.
  // Old I/T keys and every stage after 10 keep their exact recorded rules.
  function balancedJourneyKey(n, pool, lv, carry) { return +n <= 10 ? 'A' + journeyKeyP(n, pool, lv, carry).slice(1) : journeyKey(n, pool, lv, carry); }
  function tacticalJourneyKey(n, pool, lv, carry) { return +n <= 10 ? 'B' + journeyKeyP(n, pool, lv, carry).slice(1) : journeyKey(n, pool, lv, carry); }
  function courseJourneyKey(n, pool, lv, carry) { return +n >= 1 && +n <= 4 ? 'O' + journeyKeyP(n, pool, lv, carry).slice(1) : tacticalJourneyKey(n, pool, lv, carry); }
  // V is a separate authored first-boss journey. O/B and all recorded logs stay immutable.
  function arcJourneyKey(n, pool, lv, carry) {
    if (+n < 1 || +n > 10) return journeyKey(n, pool, lv, carry);
    pool = (pool || BASE_POOL).slice(); if (pool.indexOf('pierce') < 0) pool.push('pierce');
    return 'V' + journeyKeyP(n, pool, lv, carry).slice(1);
  }
  function extendedJourneyKey(n, pool, lv, carry) {
    if (+n < 1 || +n > 20) return journeyKey(n, pool, lv, carry);
    pool = (pool || BASE_POOL).slice(); if (pool.indexOf('pierce') < 0) pool.push('pierce');
    return 'E' + journeyKeyP(n, pool, lv, carry).slice(1);
  }
  // the newest journey: picture walls, livelier balls, and two different special balls melt into one new ball
  function partyJourneyKey(n, pool, lv, carry) {
    pool = (pool || BASE_POOL).slice(); if (pool.indexOf('pierce') < 0) pool.push('pierce');
    lv = lv || {};
    var c = { hearts: 3 + (+lv.hearts || 0), balls: PARTY.balls + (+lv.balls || 0), counts: {}, rel: {} }, lvs = {};
    if (carry) {
      c = { hearts: carry.hearts, balls: carry.balls, counts: carry.counts || countsOf(carry.ups || []), rel: carry.rel };
      lvs = carry.lvs;
      if (!lvs) { lvs = meltAll(c.counts, carry.br); c.balls += PARTY.balls - 5; }     // a journey from the older walls: its balls pair up on the way in
    }
    return '6' + journeyKeyP(n, pool, lv, c).slice(1) + '.' + writeCounts(lvs, LV_IDS);
  }
  // the same journey on the picture walls: same stage, hearts, picks, treasures and shop levels. '' when the key can't move
  function allBricksKey(key) { var p = parseKey(key); return p ? p.allBricks ? key : '7' + key : ''; }
  // the picture-wall journey a player starts or goes on with today: every brick counts and no wall towers over its neighbours
  function evenKey(key) { key = String(key); if (key.charAt(0) === '7') key = key.slice(1); return key.charAt(0) === '6' && parseKey(key) ? '8' + key : parseKey(key) ? key : ''; }
  // the key a new journey starts on
  function hardKey(key) { var k = evenKey(key); return k.charAt(0) === '8' ? '9' + k.slice(1) : k.charAt(0) === '9' ? k : ''; }
  function partyKeyOf(key) {
    if (String(key).charAt(0) === '9') return parseKey(key) ? String(key) : '';
    if (/^[78]/.test(String(key))) { var up = partyKeyOf(key.slice(1)); return up ? evenKey(up) || allBricksKey(up) : ''; }
    var p = parseKey(key); if (!p || !p.chain || p.jv !== 3 || !p.big || p.trial) return '';
    if (p.party) return key.charAt(0) === '3' ? '6' + key.slice(1) : key;     // an older picture-wall journey gets resonance from its next stage
    var k = partyJourneyKey(p.stageNo, p.pool, p.lv, { hearts: p.carry.hearts, balls: p.carry.balls, counts: p.carry.counts, br: p.carry.br, rel: p.carry.rel });
    return newGame(k) ? k : '';
  }
  function trialKey(n) { return n>=2&&n<=4&&Number.isInteger(n)?'2'+journeyKeyP(n, BASE_POOL.concat(['pierce','split']), {}).slice(1):''; }
  function journeyKeyT(n, pool, lv, carry) { return 'T' + journeyKeyP(n, pool, lv, carry).slice(1); }
  function journeyKeyR(n, pool, lv, carry) { return 'R' + journeyKeyP(n, pool, lv, carry).slice(1); }
  function journeyKeyQ(n, pool, lv, carry) { return 'Q' + journeyKeyP(n, pool, lv, carry).slice(1); }
  function journeyKeyP(n, pool, lv, carry) {
    lv = lv || {};
    var h = carry ? carry.hearts : 3 + (+lv.hearts || 0), b = carry ? carry.balls : 5 + (+lv.balls || 0);
    var counts = {}, k;
    if (carry && carry.counts) for (k in carry.counts) counts[k] = carry.counts[k];
    else if (carry && carry.ups) for (var i = 0; i < carry.ups.length; i++) counts[carry.ups[i]] = (counts[carry.ups[i]] || 0) + 1;
    return 'P' + n + '.' + poolMask(pool).toString(36) + '.' + [lv.power, lv.balls, lv.hearts, lv.reroll].map(b36).join('-') +
      '.' + b36(Math.max(1, h)) + '-' + b36(b) + '.' + writeCounts(counts, UP_IDS) + '.' + writeBranches(carry && carry.br) + '.' + writeCounts(carry && carry.rel, RELIC_IDS);
  }
  function countsOf(ups) { var c = {}; for (var i = 0; i < ups.length; i++) c[ups[i]] = (c[ups[i]] || 0) + 1; return c; }
  // after a cleared journey stage: the key of the next one, with what you carry
  function nextChainKey(st) { var key = nextChainKeyOld(st); return key && st.hard ? hardKey(key) : key && st.allBricks ? key.charAt(0) === '6' ? evenKey(key) : allBricksKey(key) : key; }
  function nextChainKeyOld(st) {
    if (!st || !st.chain || !st.over || st.cause !== 'clear') return '';
    var boss = stageInfo(st.stageNo).boss, h = Math.min(st.maxHearts, st.hearts + (boss ? TUNE.cHealBoss : TUNE.cHeal));
    // every journey, whatever key it started on, goes on to a big-field key
    if (st.jv >= 2) return st.stageNo >= STAGE_MAX ? '' : (st.party ? partyJourneyKey : st.extended ? extendedJourneyKey : st.arc ? arcJourneyKey : st.course ? courseJourneyKey : st.tactical ? tacticalJourneyKey : st.balanced ? balancedJourneyKey : journeyKey)(st.stageNo + 1, st.pool, st.lv, { hearts: h, balls: st.balls, counts: st.jv === 3 ? st.counts : countsOf(st.ups), br: st.br, rel: st.rel, lvs: st.party ? st.bl : null });
    if (st.stageNo >= STAGE_COUNT) return '';
    return chainKey(st.stageNo + 1, st.pool, st.shop, { hearts: h, balls: st.balls, ups: st.ups });
  }
  function stageKey(n, pool, shop) { shop = shop || {}; return 'S' + n + '.' + poolMask(pool).toString(36) + '.' + SHOP_IDS.map(function (i) { return shop[i] | 0; }).join(''); }
  // star 1..5 = a deeper run of a world you already beat (monsters a bit tougher). Star 0 adds nothing to the key, so old keys stay the same.
  function freeKeyF(seed, pool, world, shop, star) {
    shop = shop || {}; star = Math.max(0, Math.min(STARS, star | 0));
    return 'F' + (seed >>> 0).toString(36) + '.' + WORLDS[world].c + poolMask(pool).toString(36) + '.' + SHOP_IDS.map(function (i) { return shop[i] | 0; }).join('') + (star ? star : '');
  }

  // the packed free expedition: lv = the endless shop levels, star = how deep (no top). H is the big field, G the old one
  function freeKey(seed, pool, world, lv, star) { return 'M' + freeKeyG(seed, pool, world, lv, star).slice(1); }
  function freeKeyX(seed, pool, world, lv, star) { return 'X' + freeKeyG(seed, pool, world, lv, star).slice(1); }
  function freeKeyW(seed, pool, world, lv, star) { return 'W' + freeKeyG(seed, pool, world, lv, star).slice(1); }
  function freeKeyH(seed, pool, world, lv, star) { return 'H' + freeKeyG(seed, pool, world, lv, star).slice(1); }
  function freeKeyG(seed, pool, world, lv, star) {
    lv = lv || {};
    return 'G' + (seed >>> 0).toString(36) + '.' + WORLDS[world].c + poolMask(pool).toString(36) + '.' + [lv.power, lv.balls, lv.hearts, lv.reroll].map(b36).join('-') + '.' + b36(star);
  }

  // ---------------------------------------------------------------- new run
  function newGame(key) {
    var p = parseKey(key); if (!p) return null;
    geo(p);
    var st = {
      key: key, mode: p.mode, world: p.world, pool: p.pool, shop: p.shop, day: p.day || 0, star: p.star || 0,
      stageNo: p.stageNo || 0, chain: !!p.chain, jv: p.jv || (p.chain ? 1 : 0), lv: p.lv || null, ballCap: 0, dense: p.dense | 0, big: p.big | 0, tall: p.tall | 0, det: p.det | 0, rule: p.rule || '', sweep: 0, awk: {}, br: {}, rel: {}, offerKind: '', counts: {}, waves: STAGES, bossAt: STAGES, stars: 0,
      seed0: p.seed >>> 0, rs: p.seed, rp: (p.seed ^ 0x9e3779b9) >>> 0, rb: (p.seed ^ 0x85ebca6b) >>> 0,
      stage: 1, turn: 0, spawnLeft: 0, phase: 'aim', over: false, cause: '',
      hearts: 3 + (p.shop.hearts | 0), maxHearts: 3 + (p.shop.hearts | 0),
      balls: 6 + (p.shop.balls | 0), power: 1, specials: [], ups: [], syn: [], firstX: 0, guide: 0, lucky: 0,
      rerolls: +p.shop.reroll || 0, rerollsLeft: 0, coinMult: 1 + 0.25 * (p.shop.coins | 0),
      lx: W / 2, ents: [], nextId: 1, bl: {}, grid: null, offer: null,
      score: 0, coins: 0, kills: 0, crates: 0, hits: 0, dmgTotal: 0, stagesCleared: 0, bossKills: 0,
      shots: 0, heartsLost: 0, bestVolley: 0, bestCombo: 0, orbs: 0, seen: {}, killed: {}, log: [], volley: null, events: []
    };
    if (p.allBricks) st.allBricks = 1;
    if (p.even) st.even = 1;
    if (p.hard) st.hard = 1;
    if (p.stageNo) {
      var si = stageInfo(p.stageNo);
      st.waves = si.waves; st.bossAt = si.boss ? 1 : 0;
      if (p.tall && si.n <= TUNE.tShortTo && !si.boss) st.waves = 1;    // the first few stages of the newest keys are one wall, not two
      st.balls = 5 + Math.floor((si.n - 1) * TUNE.sBall) + (p.shop.balls | 0);
    }
    if (p.dense && p.mode === 'free') {
      st.maxHearts = 3 + p.lv.hearts; st.hearts = st.maxHearts; st.balls = 6 + p.lv.balls; st.dmgMul = Math.min(BIG, POW(TUNE.kShop, p.lv.power));
    }
    if (p.jv === 3) {
      st.maxHearts = 3 + p.lv.hearts; st.hearts = st.maxHearts; st.balls = (p.party ? PARTY.balls : 5) + p.lv.balls; st.dmgMul = Math.min(BIG, POW(TUNE.kShop, p.lv.power));
      if (p.party) { st.party = 1; st.waves = 1; }
      applyCounts(st, p.carry.counts);
      if (p.party) { st.bl = {}; for (var pl in p.carry.lvs) st.bl[pl] = p.carry.lvs[pl]; st.specials = LV_IDS.filter(function (u) { return st.bl[u]; }); }
      if (p.big) {
        for (var bk in p.carry.br) st.br[bk] = p.carry.br[bk].slice();
        for (var rk in p.carry.rel) st.rel[rk] = p.carry.rel[rk];
        if (st.rel.might) st.dmgMul = Math.min(BIG, st.dmgMul * POW(1.5, st.rel.might));
        if (st.rel.heart) { st.maxHearts += st.rel.heart; st.hearts = st.maxHearts; }
      }
      if (p.carry.hearts > st.maxHearts || p.carry.balls < st.balls) return null;
      st.hearts = p.carry.hearts; st.balls = p.carry.balls; st.events = [];
    } else if (p.jv === 2) {
      st.maxHearts = 3 + p.lv.hearts; st.hearts = st.maxHearts; st.ballCap = TUNE.jCap + p.lv.balls;
      st.balls = 5 + p.lv.balls; st.power = 1 + p.lv.power;
      for (var ju = 0; ju < p.carry.ups.length; ju++) applyUp(st, p.carry.ups[ju]);
      if (p.carry.hearts > st.maxHearts || p.carry.balls < st.balls || p.carry.balls > Math.max(st.ballCap, st.balls)) return null;
      st.hearts = p.carry.hearts; st.balls = p.carry.balls; st.events = [];
    } else if (p.chain) {
      // rebuild what was carried: the same picks in the same order, then the hearts and balls you had
      st.balls = 5 + (p.shop.balls | 0); st.power = 1 + (p.shop.power | 0); st.ballCap = TUNE.cCap;
      for (var u = 0; u < p.carry.ups.length; u++) applyUp(st, p.carry.ups[u]);
      if (p.carry.hearts > st.maxHearts || p.carry.balls < st.balls) return null;
      st.hearts = p.carry.hearts; st.balls = p.carry.balls; st.events = [];
    }
    if (p.party && p.day) { st.party = 1; st.waves = st.bossAt = PARTY.tour.length; st.balls = PARTY.balls; }
    if (p.reson) { st.reson = 1; st.res = resOf(st.bl); st.guardUsed = 0; }
    if (p.opening) st.opening = 1;
    if (p.balanced) st.balanced = 1;
    if (p.tactical) st.tactical = 1;
    if (p.course) st.course = 1;
    if (p.trial) st.trial = 1;
    if (p.extended) st.extended = 1;
    if (p.arc) { st.arc = 1; if (st.stageNo >= 5) st.waves = 1; }
    startStage(st);
    return st;
  }
  function difficulty(st) {
    if (st.stageNo) return Math.min(14, 1 + Math.floor((st.stageNo - 1) / 6) + (st.stage - 1));
    return WORLD_IDS.indexOf(st.world) * 3 + st.stage;      // 1..14
  }
  function addEnt(st, t, col, row, hp, w, h) {
    hp = Math.floor(Math.min(hp, BIG)) || 0;     // past 10^300 a computer can't count, so the number holds there
    var f = FOES[t], e = { id: st.nextId++, t: t, col: col, row: row, w: w || 1, h: h || 1, hp: hp, max: hp, shield: 0, frozen: 0, skip: 0 };
    if (f.shield) { e.shield = Math.max(1, Math.round(hp * f.shield)); }
    st.ents.push(e); st.seen[t] = 1; return e;
  }
  // the very first board of a journey: the lowest rows break in one hit, so the first shot always breaks a handful
  function softFirst(st) {
    var low = -1, i, e;
    for (i = 0; i < st.ents.length; i++) { e = st.ents[i]; if (!e.dead && FOES[e.t].kind === 'm' && e.row > low) low = e.row; }
    for (i = 0; i < st.ents.length; i++) { e = st.ents[i]; if (!e.dead && FOES[e.t].kind === 'm' && e.h === 1 && e.row > low - TUNE.tSoftRows) { e.hp = e.max = 1; e.shield = 0; } }
  }
  // A gradual introduction: soft lower rows, then three genuinely different upper bricks.
  // No extra random draws: old seed streams, later boards and old key replays are unchanged.
  function variedFirst(st) {
    var upper = st.ents.filter(function (e) {
      return !e.dead && e.row < 2 && e.w === 1 && e.h === 1 && FOES[e.t].kind === 'm' && !e.star && !e.sprout && !e.bombc;
    }).sort(function (a, b) { return a.row - b.row || a.col - b.col; });
    var count = Math.min(18, upper.length), types = ['beetle', 'golem', 'bomb'];
    for (var i = 0; i < count; i++) {
      var e = upper[Math.floor((i + 0.5) * upper.length / count)];
      e.t = types[i % types.length]; e.hp = e.max = e.t === 'golem' ? 2 : 1;
      e.shield = e.t === 'beetle' ? 1 : 0; st.seen[e.t] = 1;
    }
  }
  // New B route only: repeat the opening vocabulary on later meadow walls.
  // Existing keys retain byte-identical boards and RNG streams.
  function tacticalWall(st) {
    if (st.stageNo === 1) return;
    var upper = st.ents.filter(function (e) { return !e.dead && e.row < 2 && e.w === 1 && FOES[e.t].kind === 'm' && !e.star && !e.sprout && !e.bombc; })
      .sort(function (a,b) { return a.row - b.row || a.col - b.col; });
    var types = ['bomb', 'beetle', 'golem'];
    for (var i = 0; i < Math.min(9, upper.length); i++) {
      var e = upper[Math.floor((i + 0.5) * upper.length / Math.min(9, upper.length))];
      // Move a fixed durability budget into shields, not a hidden HP spike.
      var budget = Math.max(2, e.hp + e.shield); e.t = types[i % 3];
      e.shield = e.t === 'beetle' ? Math.floor(budget / 2) : 0;
      e.hp = e.max = budget - e.shield; st.seen[e.t] = 1;
    }
  }
  function openingHpScale(st) {
    return st.balanced && st.stageNo >= 6 && st.stageNo <= 8 ? 0.55 + (st.stageNo - 6) * 0.15 : 1;
  }
  function rowHp(st, turnIdx) {
    var bm = st.big ? bigGrow(st) : 1;
    if (st.jv === 3) return (TUNE.kHp + (st.stage - 1) * TUNE.kWave + turnIdx * TUNE.hpT) * kGrow(st.stageNo) * TUNE.kDense * bm * openingHpScale(st);
    if (st.dense) { var gw = WORLD_IDS.indexOf(st.world);
      return (TUNE.hp0 + (st.stage - 1) * TUNE.hpS + turnIdx * TUNE.hpT) * (1 + TUNE.hpW * gw) * starGrow(st.star) * TUNE.kDense * bm; }
    if (st.jv === 2) return (TUNE.jHp + (st.stage - 1) * TUNE.jWave + turnIdx * TUNE.hpT) * journeyGrow(st.stageNo);
    if (st.chain) return (TUNE.cHp + (st.stage - 1) * TUNE.cWave + turnIdx * TUNE.hpT) * chainGrow(st.stageNo);
    if (st.stageNo) return (TUNE.sHp + (st.stage - 1) * TUNE.sWave + turnIdx * TUNE.hpT) * (1 + TUNE.sGrow * (st.stageNo - 1));
    var wi = WORLD_IDS.indexOf(st.world);
    return (TUNE.hp0 + (st.stage - 1) * TUNE.hpS + turnIdx * TUNE.hpT) * (1 + TUNE.hpW * wi) * (1 + TUNE.star * (st.star | 0));
  }
  var BIG = 1e300, SCORE_TOP = 9e20;   // the largest numbers a share code and a computer can carry
  function bigGrow(st) { return tb(st, 'Hp') * (st.stageNo ? POW(tb(st, 'Pow'), st.stageNo - 1) : 1); }
  function kGrow(n) { return POW(1 + TUNE.kGrow * (n - 1), TUNE.kExp) * POW(TUNE.kPow, n - 1); }
  function starGrow(s) { return POW(1 + TUNE.gStar * (s || 0), TUNE.gExp); }
  function journeyGrow(n) { return POW(1 + TUNE.jGrow * (n - 1), TUNE.jExp); }
  function chainGrow(n) { return POW(1 + TUNE.cGrow * (n - 1), TUNE.cExp); }
  function pick(st, mix) {
    var tot = 0, k; for (k in mix) tot += mix[k];
    var r = rand(st, 'rs') * tot;
    for (k in mix) { r -= mix[k]; if (r < 0) return k; }
    return 'slime';
  }
  // a sprout cell: hitting it grows treasure crates in empty spots near the top
  function sprout(st, e) {
    var grown = 0;
    for (var r = 0; r < 3 && grown < 3; r++) for (var c = 0; c < COLS && grown < 3; c++) {
      var cc = (c + e.id) % COLS; if (occupied(st, cc, r)) continue;
      addEnt(st, 'crate', cc, r, Math.max(1, Math.round(rowHp(st, 0) * 0.3))); grown++;
    }
    rebuild(st); st.events.push({ k: 'sprout', id: e.id, n: grown });
  }
  // one or two special cells a stage: a star cell doubles the volley that hits it, a sprout cell grows crates
  function markCells(st) {
    var ms = st.ents.filter(function (e) { return !e.dead && FOES[e.t].kind === 'm' && !e.star && !e.sprout && e.w === 1; });
    if (!ms.length) return;
    ms[ri(st, 'rs', ms.length)].star = 1;
    if (rand(st, 'rs') < 0.6) { var m2 = ms[ri(st, 'rs', ms.length)]; if (!m2.star) m2.sprout = 1; }
    if (!st.big) return;
    // the big field: more star cells with the compass, and bomb cells that burst on their second hit
    var free = function () { return ms.filter(function (e) { return !e.star && !e.sprout && !e.bombc; }); };
    for (var s = 0; s < (st.rel.star || 0) + tb(st, 'Stars'); s++) { var f1 = free(); if (!f1.length) break; f1[ri(st, 'rs', f1.length)].star = 1; }
    for (var b = 0; b < tb(st, 'Bombs') + (st.rel.boom || 0) * (st.big === 2 ? 3 : 1); b++) { var f2 = free(); if (!f2.length) break; f2[ri(st, 'rs', f2.length)].bombc = 1; }
  }
  // the packed field: a row runs wall to wall with at most two gaps, and a gap may hold an orb
  function spawnDense(st, row) {
    var w = WORLDS[st.world], cols = [];
    for (var i = 0; i < COLS; i++) cols.push(i);
    for (i = cols.length - 1; i > 0; i--) { var j = ri(st, 'rs', i + 1), t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
    var g = rand(st, 'rs'), gaps = g < 0.3 ? 0 : g < 0.8 ? 1 : 2;
    if (st.big === 2) gaps = ri(st, 'rs', tb(st, 'Gaps') + 1);
    var base = rowHp(st, Math.min(st.turn, 9));
    for (i = gaps; i < COLS; i++) {
      var c = cols[i]; if (occupied(st, c, row)) continue;
      var t2 = rand(st, 'rs') < TUNE.kBomb ? 'bomb' : pick(st, w.mix);
      addEnt(st, t2, c, row, Math.max(1, Math.round(base * FOES[t2].hp * (0.8 + rand(st, 'rs') * 0.4))));
    }
    for (i = 0; i < gaps; i++) {
      if (occupied(st, cols[i], row)) continue;
      var o = rand(st, 'rs');
      if (o < (st.big === 2 ? tb(st, 'Orb') : TUNE.kOrb) + (st.lucky ? (st.big === 2 ? 0.05 : 0.2) : 0)) addEnt(st, 'ball', cols[i], row, 0);
      else if (o > 0.93) addEnt(st, 'heart', cols[i], row, 0);
    }
  }
  function spawnRow(st, row) {
    if (st.dense) return spawnDense(st, row);
    var d = difficulty(st), w = WORLDS[st.world], cols = [0, 1, 2, 3, 4, 5, 6];
    for (var i = cols.length - 1; i > 0; i--) { var j = ri(st, 'rs', i + 1), t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
    var n = 2 + ri(st, 'rs', 3) + (d > 5 ? 1 : 0) + (d > 10 ? 1 : 0);
    if (n > 6) n = 6;
    var base = rowHp(st, Math.min(st.turn, 9)), used = 0;
    for (i = 0; i < n; i++) {
      var c = cols[used++], t2 = pick(st, w.mix), hp = Math.max(1, Math.round(base * FOES[t2].hp * (0.8 + rand(st, 'rs') * 0.4)));
      if (occupied(st, c, row)) continue;
      addEnt(st, t2, c, row, hp);
    }
    // a ball orb in most rows, a heart orb now and then
    var orbChance = (st.jv === 2 ? TUNE.jOrb : st.chain ? TUNE.cOrb : TUNE.orb) + (st.lucky ? 0.2 : 0);
    if (used < 7 && rand(st, 'rs') < orbChance && !occupied(st, cols[used], row)) addEnt(st, 'ball', cols[used++], row, 0);
    if (used < 7 && rand(st, 'rs') < 0.07 && !occupied(st, cols[used], row)) addEnt(st, 'heart', cols[used++], row, 0);
  }
  function occupied(st, c, r) {
    for (var i = 0; i < st.ents.length; i++) { var e = st.ents[i]; if (c >= e.col && c < e.col + e.w && r >= e.row && r < e.row + e.h) return e; }
    return null;
  }
  // The first four boards of new journeys only: readable targets, intentional
  // shot lanes and clusters. O keys isolate geometry from previous replays.
  // Each tuple is [type, column, row, health, width, height].
  var COURSE = [null,
    [ ['slime',3,7,1,2], ['bomb',5,7,1], ['bat',6,7,1,2], ['slime',5,6,1], ['bat',5,8,1],
      ['slime',22,8,1,2], ['bomb',24,8,1], ['bat',25,8,1,2], ['slime',24,7,1], ['bat',24,9,1],
      ['slime',12,11,1,2], ['bomb',14,11,1], ['bat',15,11,1,2], ['slime',14,10,1],
      ['beetle',8,13,2,3], ['golem',20,12,2,3], ['ball',15,15,0,2], ['bat',17,6,1,3] ],
    [ ['slime',2,6,2,2], ['bomb',4,6,1], ['bat',5,6,2,2], ['slime',4,5,1], ['slime',4,7,1],
      ['slime',23,6,2,2], ['bomb',25,6,1], ['bat',26,6,2,2], ['slime',25,5,1], ['slime',25,7,1],
      ['beetle',11,12,3,3,2], ['golem',16,12,4,3,2], ['bat',12,9,2,2], ['bomb',14,9,1], ['bat',15,9,2,2], ['slime',14,8,2],
      ['bat',7,10,2,2], ['bat',21,10,2,2], ['ball',15,16,0,2], ['golem',5,3,2,3], ['golem',21,3,2,3] ],
    [ ['slime',1,5,2,3], ['bomb',4,5,1], ['bat',5,5,2,2], ['slime',4,4,2], ['slime',4,6,2],
      ['bat',23,5,2,2], ['bomb',25,5,1], ['slime',26,5,2,3], ['slime',25,4,2], ['slime',25,6,2],
      ['beetle',6,10,4,3,2], ['golem',21,10,4,3,2], ['slime',10,8,2,2], ['slime',18,8,2,2],
      ['slime',11,4,2,2], ['bomb',13,4,1], ['bomb',14,4,1], ['bat',15,4,2,2], ['slime',14,3,2], ['slime',14,5,2],
      ['beetle',11,13,3,3], ['golem',17,13,3,3], ['slime',12,11,2,2], ['slime',17,11,2,2],
      ['ball',14,16,0,2], ['bat',8,6,2,2], ['bat',20,6,2,2] ],
    [ ['slime',0,4,3,2], ['bomb',2,4,1], ['bat',3,4,3,2], ['slime',2,3,2], ['slime',2,5,2],
      ['slime',25,4,3,2], ['bomb',27,4,1], ['bat',28,4,3,2], ['slime',27,3,2], ['slime',27,5,2],
      ['slime',8,4,3,2], ['bomb',10,4,1], ['slime',11,4,3,2], ['bat',10,3,3], ['bat',10,5,3],
      ['slime',17,4,3,2], ['bomb',19,4,1], ['slime',20,4,3,2], ['bat',19,3,3], ['bat',19,5,3],
      ['beetle',3,9,4,3], ['golem',24,9,5,3], ['beetle',9,11,4,3], ['golem',18,11,5,3],
      ['slime',12,8,3,2], ['bomb',14,8,1], ['bomb',15,8,1], ['slime',16,8,3,2], ['bat',14,7,3], ['bat',15,9,3],
      ['bat',7,6,3,2], ['bat',21,6,3,2], ['golem',11,6,4,2], ['golem',17,6,4,2],
      ['slime',1,10,3,2], ['slime',27,10,3,2], ['beetle',13,12,4,2], ['beetle',15,12,4,2],
      ['ball',14,16,0,2], ['bat',5,13,3,2], ['bat',23,13,3,2] ]
  ];
  // Optional, reward-free route boards (key prefix 2). Do not mutate E/O replays.
  var TRIALS = {
    2: [['beetle',12,11,4,2],['beetle',15,11,4,2],['beetle',18,11,4,2],['golem',14,7,5,2],['bomb',5,8,1,2],['bomb',23,8,1,2],['slime',5,6,2,2],['slime',23,6,2,2],['slime',7,8,2,2],['slime',21,8,2,2],['ball',3,15,0,2],['ball',24,15,0,2],['slime',12,3,2,2],['slime',17,3,2,2]],
    3: [['golem',7,4,4,2],['golem',7,7,4,2],['golem',7,10,4,2],['golem',22,4,4,2],['golem',22,7,4,2],['golem',22,10,4,2],['bat',14,6,2,2],['bomb',14,8,1,2],['slime',13,10,2,2],['slime',16,10,2,2],['ball',14,15,0,2],['slime',4,13,2,2],['slime',24,13,2,2]],
    4: [['bomb',4,6,1,2],['bomb',10,9,1,2],['bomb',18,7,1,2],['bomb',25,9,1,2],['bat',2,6,2,2],['bat',6,6,2,2],['bat',8,9,2,2],['bat',12,9,2,2],['bat',16,7,2,2],['bat',20,7,2,2],['slime',23,9,2,2],['slime',27,9,2,2],['beetle',14,3,4,2],['ball',14,14,0,2]]
  };
  function courseReinforcements(st) {
    // A sparse second row on board 3, two on board 4. Keep open bank lanes
    // while introducing pressure before the old dense meadow walls resume.
    var columns = st.spawnLeft === 2 ? [0,3,6,9,12,16,20,24,27] : [1,4,8,11,14,16,19,22,26];
    columns.forEach(function (col, i) {
      if (occupied(st, col, 0) || occupied(st, col + 1, 0)) return;
      addEnt(st, i === 3 || i === 5 ? 'bomb' : i % 3 === 0 ? 'beetle' : 'slime', col, 0, i === 3 || i === 5 ? 1 : st.stageNo - 1, 2);
    });
  }
  // Sparse authored encounters reuse the exact ball/collision/economy rules.
  // Wings remain open; bombs reward alternate approaches instead of a dense HP wall.
  function arcField(st) {
    var n = st.stageNo, hp = [0,0,0,0,0,7,9,11,13,15][n] || 4;
    var offset = n % 2 ? 0 : 1;
    var columns = [2,7,12,17,22,27];
    columns.forEach(function (c, i) {
      addEnt(st, i % 3 === 0 ? 'beetle' : 'slime', c - offset, 13 + (i % 2), hp, 2, 2);
      addEnt(st, i % 2 ? 'bat' : 'slime', c - offset, 2 + (i % 2), hp, 2, 2);
    });
    [[5,8],[20,8]].forEach(function (q) {
      addEnt(st, 'bomb', q[0], q[1], 1, 2, 2);
      addEnt(st, 'slime', q[0]-2, q[1], hp, 2, 2);
      addEnt(st, 'slime', q[0]+2, q[1], hp, 2, 2);
    });
    if (n >= 7) {
      var star = addEnt(st, 'slime', n % 2 ? 0 : 28, 4, hp, 2, 2); star.star = 1;
      addEnt(st, 'golem', 13, 19, hp + 2, 4, 2);
    }
    if (n >= 9) { addEnt(st, 'bomb', 14, 10, 1, 2, 2); }
    addEnt(st, 'ball', 14, 23, 0, 2, 2);
  }
  // E11–E19: alternating authored formations, no effect on V/T recorded boards.
  function secondArcField(st) {
    var n = st.stageNo, hp = 16 + (n - 11) * 2, k = (n - 11) % 3;
    if (k === 0) { // vertical stacks reward carrying a piercing ball through the column
      [5,14,23].forEach(function(c) { [3,6,9,12].forEach(function(r) { addEnt(st, 'slime', c, r, hp, 2, 2); }); });
      [8,20].forEach(function(c) { addEnt(st,'bomb',c,9,1,2,2); });
    } else if (k === 1) { // scattered wings offer separate split-ball targets
      [[2,3],[9,5],[20,3],[26,6],[4,12],[12,14],[21,11],[27,15]].forEach(function(q,i) {
        addEnt(st,i%3===0?'beetle':'slime',q[0],q[1],Math.max(3,Math.floor(hp/4)),2,2);
      });
      addEnt(st,'bomb',13,8,1,2,2);
    } else { // open sides and shielded centre encourage a deliberate bank
      [5,11,17,23].forEach(function(c) { addEnt(st,'beetle',c,12,hp,3,2); addEnt(st,'slime',c,3,hp,2,2); });
      [2,26].forEach(function(c) { var t=addEnt(st,'slime',c,7,hp,2,2);t.star=1; });
    }
    addEnt(st,'ball',14,23,0,2,2);
  }
  function arcBoss(st) {
    // Gold side sigils are bumper switches, not destructible loot or mandatory damage gates.
    // A bank into either opens triple boss damage for the rest of that volley.
    var b = addEnt(st, 'boss', 12, 4, 280, 6, 3); b.name = WORLDS[st.world].boss;
    st.boss = b.id; st.bossDue = 0;
    [1,26].forEach(function (c) { var e = addEnt(st, 'beetle', c, 5, 1, 3, 3); e.bankFuse = 1; e.shield = 0; });
    [7,11,15,19].forEach(function(c) { addEnt(st, 'slime', c, 12, 2, 2, 2); });
    addEnt(st, 'bomb', 13, 10, 1, 2, 2);
    addEnt(st, 'ball', 14, 22, 0, 2, 2);
  }
  function startStage(st) {
    st.ents = []; st.turn = 0; st.rerollsLeft = st.rerolls; st.lx = W / 2;
    var boss = st.stage === st.bossAt;
    st.spawnLeft = boss ? 6 : st.stageNo ? 2 + ((st.stage > 1 && (st.stageNo - 1) % PER_LAND >= 5) ? 1 : 0) : 4 + Math.floor(st.stage / 2);
    st.bossDue = boss ? 1 : 0; st.helpers = 0;
    if (st.party) { partyWall(st); return; }
    if (st.arc && st.stageNo >= 5) {
      st.spawnLeft = 0; st.bossDue = 0;
      if (st.stageNo === 10 || st.extended && st.stageNo === 20) {
        arcBoss(st);
        if (st.stageNo === 20) { var bb = st.ents.filter(function(e){return e.t==='boss';})[0]; bb.hp=bb.max=600; }
      } else if (st.extended && st.stageNo > 10) secondArcField(st); else arcField(st);
      st.waveBricks = st.ents.filter(function(e) { return FOES[e.t].kind === 'm'; }).length;
      st.phase = 'aim'; rebuild(st); return;
    }
    if (st.course) {
      st.spawnLeft = st.trial ? 0 : Math.max(0, st.stageNo - 2);
      (st.trial?TRIALS:COURSE)[st.stageNo].forEach(function (cell) { addEnt(st, cell[0], cell[1], cell[2], cell[3], cell[4], cell[5]); });
      st.waveBricks = st.ents.filter(function (e) { return FOES[e.t].kind === 'm'; }).length;
      st.phase = 'aim'; rebuild(st); return;
    }
    if (st.dense) {
      st.spawnLeft = boss ? 8 : (st.big ? tb(st, 'Rows') : TUNE.kRows) + (st.stageNo && st.stage > 1 && (st.stageNo - 1) % PER_LAND >= 5 ? 1 : 0) + (st.stageNo ? 0 : Math.floor(st.stage / 2));
      var pre = st.big ? (st.tall ? Math.max(1, tb(st, 'Pre') - TUNE.tPreLess) : tb(st, 'Pre')) : boss ? TUNE.kPre - 1 : TUNE.kPre;
      // the tall wall is 30 rows, not 36: a row fewer to start, and its early stages start lower still
      if (st.big && st.tall && st.stageNo && !boss) pre = Math.min(pre, TUNE.tPre0 + Math.floor((st.stageNo - 1) / TUNE.tPreEvery));
      if (st.big && st.tall && st.chain && st.stageNo === 1 && st.stage === 1) pre = TUNE.tFirstRows;   // the first board: more rows, but every brick breaks in one hit
      for (var pr = 0; pr < pre; pr++) { if (pr) shiftDown(st, true); spawnRow(st, 0); st.turn++; }
      markCells(st);
      if (st.tall && st.chain && st.stageNo === 1 && st.stage === 1) { softFirst(st); if (st.opening) variedFirst(st); }
      if (st.tactical && !boss) tacticalWall(st);
      st.waveBricks = st.ents.filter(function (e) { return FOES[e.t].kind === 'm'; }).length;
      st.phase = 'aim'; rebuild(st); return;
    }
    // two rows already on the board, the newer one on top
    spawnRow(st, 1); st.turn++; shiftDown(st, true); spawnRow(st, 1); st.turn++;
    if (!boss) { shiftDown(st, true); spawnRow(st, 1); st.turn++; }
    st.phase = 'aim';
    rebuild(st);
  }
  function placeBoss(st) {
    var w = WORLDS[st.world], hp = st.jv === 3 ? Math.round(Math.min(BIG, w.bossHp * TUNE.kBoss * 0.65 * kGrow(st.stageNo) * (st.big ? bigGrow(st) : 1))) : st.dense ? Math.round(w.bossHp * TUNE.boss * (1 + 0.35 * WORLD_IDS.indexOf(st.world)) * 0.5 * starGrow(st.star)) : st.jv === 2 ? Math.round(w.bossHp * TUNE.jBoss * 0.65 * journeyGrow(st.stageNo)) : st.chain ? Math.round(w.bossHp * TUNE.cBoss * 0.65 * chainGrow(st.stageNo)) : st.stageNo ? Math.round(w.bossHp * TUNE.sBoss * (0.6 + 0.012 * st.stageNo)) : Math.round(w.bossHp * TUNE.boss * (1 + 0.05 * (st.balls - 6)) * (st.power > 1 ? 1 + 0.25 * (st.power - 1) : 1) * (1 + TUNE.star * (st.star | 0)));
    if (st.balanced && st.stageNo === 10) hp = Math.max(1, Math.round(hp * 0.65));
    // clear the 3x2 top middle for the boss
    var bw = st.big ? tb(st, 'BossW') : 3, bh = st.big ? tb(st, 'BossH') : 2, bc = Math.floor((COLS - bw) / 2);
    st.ents = st.ents.filter(function (e) { return !(e.row < bh && e.col + e.w > bc && e.col < bc + bw); });
    var b = addEnt(st, 'boss', bc, 0, hp, bw, bh); b.name = w.boss; st.bossDue = 0; st.boss = b.id;
    if (st.tactical && st.stageNo === 10) {
      // Three large, separately aimable fuses: bank into either wing or under the boss.
      var spots = [[bc - 3, 1], [bc + bw + 1, 1], [Math.floor(COLS / 2) - 1, bh + 2]];
      for (var si = 0; si < spots.length; si++) {
        var sc = spots[si][0], sr = spots[si][1];
        st.ents = st.ents.filter(function (e) { return e === b || !(e.row < sr + 2 && e.row + e.h > sr && e.col < sc + 2 && e.col + e.w > sc); });
        var fuse = addEnt(st, 'bomb', sc, sr, Math.max(2, Math.round(hp * 0.015)), 2, 2);
        fuse.relay = 1;
      }
    }
    return b;
  }

  // ---------------------------------------------------------------- the picture walls (key prefix 3)
  // Every stage is one picture made of monsters, 15 across. Half pictures are 8 wide and mirrored; the rest are drawn in full.
  // s slime, b bat, t shield beetle, g golem, i imp, c treasure, X bomb, * star, o extra ball, h heart
  var PARTY = { balls: 10, fuse: 7, bomb: 2.6, hp0: 1, hpA: 0.35, hpE: 1.9, hpP: 1.095, boss: 24, kidMax: 150, crumble: 0.18, golem: 1.6, late: 1.04, lateFrom: 10, tour: [1, 2, 3, 5, 7, 9, 11, 13], tourW: [1, 2, 4, 6, 8, 10, 12, 14] };   // how strong each board of the daily and the weekly run is, in stage numbers
  var PICTURES = [
    { id: 'smile', rows: ['....ssss', '..ssssss', '.sssssss', '.ssXssss', '.sssssss', '.ssbssss', '.sssbbbX', '..ssssss', '....sssh'] },
    { id: 'heart', rows: ['..iii...', '.iiiii..', '.iiXiiio', '.iiiiiii', '..iiiiii', '...iiXii', '....iiii', '.....iii', '......ii', '.......i'] },
    { id: 'fish', rows: ['............s..', '....ssss...ss..', '..ssssssss.ss..', '.ssXsssssssssX.', '.ssssssXssssss.', '..ssssssss.ss..', '....ssss...ss..', '..o...s.....s..'] },
    { id: 'mushroom', rows: ['....iiii', '..iiggii', '.iiigXii', '.iXiiiii', '.iiiiigg', '....tttt', '....tXtt', '....tttt', '...o....'] },
    { id: 'cat', rows: ['.b......', '.bb.....', '.bbb.bbb', '.bbbbbbb', '.bXXbbbb', '.bbbbbbi', '.bbbbbiX', '..bbbbbb', '....bbbb', 'o.......'] },
    { id: 'tree', rows: ['.......*', '......ss', '.....sXs', '....ssss', '...ssssX', '..ssXsss', '.sssssss', '......gg', '..o...gg'] },
    { id: 'castle', rows: ['g.g....t', 'ggg..g.t', 'gXg..ggg', 'gggggXgg', 'gggggggg', 'ggtggccc', 'gXtggc.c', 'ggggg..o'] },
    { id: 'moon', rows: ['......iiii.....', '....iiiii......', '...iiiXi.....*.', '..iiiii........', '..iiii.....o...', '..iiiii........', '...iiiXi....i..', '....iiiiiiXii..', '......iiiiii...'] },
    { id: 'butterfly', rows: ['.bb.....', 'bbbb....', 'bbXbb..t', 'bbbbbb.t', '.bbbbbXt', '...bbbbt', '..iiiiit', '.iiXii..', '.iiii..o', '..ii....'] },
    { id: 'boat', rows: ['.......c.......', '.......cb......', '.......cbbb....', '.......cbbXb...', '.o.....cbbbbbb.', '.......c.......', '.iiiiiiiiiiiii.', '..iXiiiiiiiXi..', '...iiiiXiiii...'] },
    { id: 'rocket', rows: ['.......g', '......gg', '.....ggg', '.....gtt', '.....gtX', '.....ggg', '..i..gXg', '.iiiiggg', '.ii..ggg', '......Xi', '..o....i'] },
    { id: 'crown', rows: ['*......i', 'i...i..i', 'ii..ii.i', 'iii.iiii', 'iiiiiiii', 'iiXiiXii', 'iiiiiiii', 'ttttttXt', '..o.....'] },
    { id: 'ghost', rows: ['....gggg', '..gggggg', '..gXXggg', '..gXXggg', '..gggggg', '..gggbbb', '..ggbbXb', '..gggggg', '..g.gg.g', 'o.......'] },
    { id: 'rainbow', rows: ['....iiii', '..iiiiii', '.iiiXsss', '.iisssss', 'iiisXbbb', 'iissbbbb', 'iissbb..', 'iXsXbX.o'] },
    { id: 'robot', rows: ['.......X', '......tt', '...ttttt', '...tXXtt', '...ttttt', '....tbbb', 't.gggggg', 't.ggXggg', 'tgggggcc', '..gggggg', '..gg...o'] },
    { id: 'flower', rows: ['...bb.bb', '..bbbbbb', '..bbXbii', '...bbiiX', '..bbXbii', '..bbbbbb', '...bb.bb', '.......s', '...ss..s', '....sXss', 'o......s'] },
    { id: 'gem', rows: ['...ttttt', '..tttttt', '.ttXttXt', 'tttttttt', '.ttttttt', '..ttXttt', '...ttttt', '....tttX', '.....ttt', '......tt', '.o.....t'] },
    { id: 'owl', rows: ['..g....g', '..ggggg.', '.ggttggg', '.gtXXtgi', '.gtXXtgX', '.ggttggi', '.gggggggg'.slice(0, 8), '.gigigig', '..gggggg', '...i.i..', 'o.......'] },
    { id: 'invader', rows: ['..s....', '...s....', '..ssssss', '.ssXssss', 'ssssssss', 's.ssssXs', 's.s.....', '....sss.', '..o.....'].map(function (r) { return (r + '........').slice(0, 8); }) },
    { id: 'whale', rows: ['...t.t.........', '....t..........', '..ttttttt....t.', '.tttttttttt.tt.', '.tXtttttttttt..', '.tttttXttttXt..', '..ttttttttt....', '...bbbbbb..o...'] }
  ];
  var BOSS_WALLS = [
    ['........', '.tt.X...', '.tt.X...', '.ttsX...', '..ssssss', '..X..X.X', 's.s.s.s.', '...o....'],
    ['X.......', '.X.gg...', '..Xgg...', '.X.gg...', 'X.bbbbbb', '..b.b.bX', '.b.b.b.b', 'o.......'],
    ['iii.....', 'iXi.X...', 'iii.X...', '....X...', '.t.t.t.t', 'tXt.tXt.', '.t.t.t.X', '...h...o']
  ];
  // the strength of the board you are on, as a stage number
  function partyNo(st) { return st.stageNo || (st.mode === 'weekly' ? PARTY.tourW : PARTY.tour)[st.stage - 1] || 1; }
  function pictureOf(n) { return PICTURES[(n - 1 - Math.floor((n - 1) / PER_LAND)) % PICTURES.length]; }
  function partyHp(n) { return PARTY.hp0 * POW(1 + PARTY.hpA * (n - 1), PARTY.hpE) * POW(PARTY.hpP, n - 1); }
  // how tough this board's blocks are; new journeys grow a little faster after the first land
  function partyBase(st) { var n = partyNo(st); return partyHp(n) * (st.hard && st.stageNo ? POW(PARTY.late, Math.max(0, n - PARTY.lateFrom)) : 1); }
  var CELL_OF = { s: 'slime', b: 'bat', t: 'beetle', g: 'golem', i: 'imp', c: 'crate', X: 'bomb', '*': 'slime', o: 'ball', h: 'heart' };
  function putPicture(st, rows, top, base) {
    var flip = (st.stageNo || st.stage) % 2 === 0;
    rows.forEach(function (r, y) {
      for (var c = 0; c < COLS; c++) {
        var ch = r.length === 8 ? r.charAt(c < 8 ? c : 14 - c) : r.charAt(flip ? 14 - c : c), t = CELL_OF[ch];
        if (!t || occupied(st, c, top + y)) continue;
        // one extra ball or heart a stage, not a mirrored pair
        if ((t === 'ball' || t === 'heart') && r.length === 8 && c > 7) continue;
        var e = addEnt(st, t, c, top + y, FOES[t].kind === 'o' ? 0 : Math.max(1, Math.round(base * (t === 'golem' ? PARTY.golem : FOES[t].hp))));
        if (ch === '*') e.star = 1;
      }
    });
  }
  function partyWall(st) {
    var n = partyNo(st), base = partyBase(st), tour = !st.stageNo, boss = tour ? st.stage === st.waves : stageInfo(n).boss, i, m, spare;
    st.spawnLeft = 0; st.bossDue = 0; if (!tour) st.bossAt = boss ? 1 : 0;
    if (boss) {
      var b = addEnt(st, 'boss', 5, 2, Math.max(10, Math.round(base * PARTY.boss)), 5, 3); b.name = WORLDS[st.world].boss; st.boss = b.id;
      putPicture(st, BOSS_WALLS[(tour ? st.seed0 : Math.floor(n / PER_LAND - 1)) % BOSS_WALLS.length], 1, base);
    } else putPicture(st, (tour ? PICTURES[(st.seed0 % PICTURES.length + (st.stage - 1) * 7) % PICTURES.length] : pictureOf(n)).rows, 3, n === 1 ? 1 : base);
    if (st.rule) partyRule(st, base);
    // the treasures from bosses: more bombs and more star cells
    spare = st.ents.filter(function (e) { return FOES[e.t].kind === 'm' && !FOES[e.t].boss && !FOES[e.t].boom && !e.star; });
    for (i = 0; i < (st.rel.boom || 0) * 2 && spare.length; i++) { m = spare.splice(ri(st, 'rs', spare.length), 1)[0]; m.t = 'bomb'; m.shield = 0; m.hp = m.max = Math.max(1, Math.round(base * FOES.bomb.hp)); }
    for (i = 0; i < (st.rel.star || 0) && spare.length; i++) spare.splice(ri(st, 'rs', spare.length), 1)[0].star = 1;
    if (st.even && !boss) evenWall(st, base);
    st.waveBricks = st.ents.filter(function (e) { return FOES[e.t].kind === 'm'; }).length;
    st.phase = 'aim'; rebuild(st);
  }
  // Pictures differ in how much there is to break: stone castles and ghosts held 2 to 3 times what the pictures around them do,
  // so most journeys ended on the same few stages. Above EVEN.from (in slimes of that stage) only EVEN.keep of the rest stays.
  var EVEN = { from: 72, keep: 0.3 };
  function evenWall(st, base) {
    var ms = st.ents.filter(function (e) { return FOES[e.t].kind === 'm'; }), sum = 0;
    ms.forEach(function (e) { sum += e.hp + e.shield; });
    var want = base * EVEN.from, k = (want + (sum - want) * EVEN.keep) / sum;
    if (sum <= want) return;
    ms.forEach(function (e) { e.hp = e.max = Math.max(1, Math.round(e.hp * k)); if (e.shield) e.shield = Math.max(1, Math.round(e.shield * k)); });
  }
  // the week's rule on a picture wall
  function partyRule(st, base) {
    var ms = st.ents.filter(function (e) { return FOES[e.t].kind === 'm' && !FOES[e.t].boss && !FOES[e.t].boom && !e.star; }), bombs = st.ents.filter(function (e) { return FOES[e.t].boom; }).length, i, e, c, r;
    function some() { return ms.length ? ms.splice(ri(st, 'rs', ms.length), 1)[0] : null; }
    if (st.rule === 'bombs') for (i = 0; i < Math.max(3, bombs); i++) { if ((e = some())) { e.t = 'bomb'; e.shield = 0; e.hp = e.max = Math.max(1, Math.round(base * FOES.bomb.hp)); } }
    else if (st.rule === 'stars') for (i = 0; i < 4; i++) { if ((e = some())) e.star = 1; }
    else if (st.rule === 'gaps') { for (i = Math.floor(ms.length / 5); i > 0; i--) { e = some(); st.ents.splice(st.ents.indexOf(e), 1); } }
    else if (st.rule === 'orbs') for (i = 0; i < 2; i++) for (var t = 0; t < 12; t++) { c = 1 + ri(st, 'rs', COLS - 2); r = 3 + ri(st, 'rs', 10); if (!occupied(st, c, r)) { addEnt(st, 'ball', c, r, 0); break; } }
  }
  // a boss calls five friends to the top row now and then
  function partyHelpers(st) {
    [1, 3, 11, 13].forEach(function (c) { if (!occupied(st, c, 0)) addEnt(st, st.helpers % 2 ? 'bat' : 'bomb', c, 0, Math.max(1, Math.round(partyBase(st)))); });
  }

  // everything next to a cell once, however many cells it covers
  function around(st, col, row, w, h, rad, amt, src, freeze, skip) {
    var seen = {};
    for (var r = row - rad; r < row + h + rad; r++) for (var c = col - rad; c < col + w + rad; c++) {
      var o = at(st, c, r); if (!o || o.dead || o.id === skip || seen[o.id] || FOES[o.t].kind === 'o') continue;
      seen[o.id] = 1; if (freeze && FOES[o.t].kind === 'm') o.frozen = 1;
      damage(st, o, amt, src);
    }
  }
  function partyBoom(st, q) {
    st.events.push({ k: 'boom', id: q.id });
    around(st, q.col, q.row, 1, 1, st.rule === 'boom' ? 2 : 1, Math.max(3, Math.ceil(partyBase(st) * PARTY.bomb)) * (st.rel.boom ? POW(2, st.rel.boom) : 1), 'boom', 0, q.id);
  }
  function partyFuses(st, v) {
    var left = [];
    for (var i = 0; i < v.booms.length; i++) { if (v.booms[i].at <= v.steps) { var q = v.booms[i]; v.booms.splice(i, 1); i--; partyBoom(st, q); } }
    return v.booms.length;
  }

  // ---- fused balls. fusedHit runs in place of the plain hit and returns true when the ball flies on through
  var FAN = [[0.94, -0.34], [0.5, -0.866], [0.17, -0.985], [-0.17, -0.985], [-0.5, -0.866], [-0.94, -0.34]];
  function kid(st, b, kind, dx, dy, life) {
    var v = st.volley; if (v.balls.length >= PARTY.kidMax) return null;
    var k = newBall(st, v, b.type, b.x, b.y, dx, dy); k.kid = kind; k.life = life; k.w = b.w; k.temp = 1; k.split = 0;
    k.pass = b.pass; k.passAt = 0; return k;
  }
  function fxEvent(st, b, e, a, more) {
    var ev = { k: 'fused', id: b.type, a: a, x: b.x, y: b.y, e: e ? e.id : 0 }; for (var m in more) ev[m] = more[m]; st.events.push(ev);
  }
  function fusedHit(st, b, e, amt) {
    var v = st.volley, t = b.type, half = Math.max(1, Math.ceil(amt / 2)), most = Math.max(1, Math.ceil(amt * 0.7)), i, o, list;
    if (b.pass === e.id && b.steps - b.passAt <= 1) { b.passAt = b.steps; return true; }   // still inside the monster it is flying through
    st.hits++; b.hits++; v.hits++;
    if (b.kid) {
      b.life--;
      if (b.kid === 'ice' && FOES[e.t].kind === 'm') e.frozen = 1;
      if (b.kid === 'twin' && b.hits % 3 === 0) { fxEvent(st, b, e, 'row', { row: e.row }); line(st, e, 'row', half, t); }
      damage(st, e, b.kid === 'blade' ? half : amt, t);
      if (b.kid === 'blade') { b.pass = e.id; b.passAt = b.steps; return true; }
      return false;
    }
    var fly = t === 'lava' || t === 'lance' || t === 'pinwheel' || t === 'comet' || t === 'cross';
    if (t === 'comet' || t === 'iceberg' || t === 'meteor' || t === 'quake' || t === 'cascade') amt *= t === 'comet' ? 3 : 2;
    if (t === 'iceberg' && e.frozen) amt *= 2;
    damage(st, e, amt, t);
    switch (t) {
      case 'steam': fxEvent(st, b, e, 'puff'); around(st, e.col, e.row, e.w, e.h, 1, half, t, 0, e.id); break;
      case 'plasma':
        list = st.ents.filter(function (q) { return !q.dead && q.id !== e.id && FOES[q.t].kind === 'm'; }).sort(function (p, q) { return dist2(p, e) - dist2(q, e) || p.id - q.id; }).slice(0, 3);
        if (list.length) fxEvent(st, b, e, 'arc', { to: list.map(function (q) { return q.id; }) });
        list.forEach(function (q) { damage(st, q, half, t); }); break;
      case 'firework': if (!b.used) { b.used = 1; fxEvent(st, b, e, 'spark'); for (i = 0; i < 6; i++) kid(st, b, 'spark', FAN[i][0], b.vy > 0 ? -FAN[i][1] : FAN[i][1], 4); } break;
      case 'lava': fxEvent(st, b, e, 'ember'); [-1, 1].forEach(function (dx) { o = at(st, dx < 0 ? e.col - 1 : e.col + e.w, e.row); if (o && !o.dead) damage(st, o, half, t); }); break;
      case 'meteor': if (!b.used) { b.used = 1; fxEvent(st, b, e, 'blast'); around(st, e.col, e.row, e.w, e.h, 2, most, t, 0, e.id); } break;
      case 'blizzard': if (!e.dead) e.frozen = 1; if (b.hits % 2 === 1) { fxEvent(st, b, e, 'snow', { row: e.row }); line(st, e, 'row', amt, t, 1); } break;
      case 'shard': if (!e.dead) e.frozen = 1; else { fxEvent(st, b, e, 'crack'); kid(st, b, 'ice', 0, -1, 4); } kid(st, b, 'ice', -0.7071, -0.7071, 4); kid(st, b, 'ice', 0.7071, -0.7071, 4); break;
      case 'lance': if (!e.dead) e.frozen = 1; if (!b.used) { b.used = 1; fxEvent(st, b, e, 'col', { col: e.col }); line(st, e, 'col', most, t, 1); } break;
      case 'iceberg': fxEvent(st, b, e, 'frost'); around(st, e.col, e.row, e.w, e.h, 1, 1, t, 1, e.id); if (!e.dead) e.frozen = 1; break;
      case 'twin':
        if (!b.used) { b.used = 1; kid(st, b, 'twin', -0.5, b.vy > 0 ? 0.866 : -0.866, 14); kid(st, b, 'twin', 0.5, b.vy > 0 ? 0.866 : -0.866, 14); }
        if (b.hits % 3 === 1) { fxEvent(st, b, e, 'row', { row: e.row }); line(st, e, 'row', half, t); } break;
      case 'cross': if (!b.used) { b.used = 1; fxEvent(st, b, e, 'cross', { row: e.row, col: e.col }); line(st, e, 'row', half, t); line(st, e, 'col', half, t); } break;
      case 'quake': v.drum = (v.drum | 0) + 1; if (v.drum % 3 === 0) { fxEvent(st, b, e, 'quake'); list = st.ents.slice(); for (i = 0; i < list.length; i++) if (!list[i].dead && FOES[list[i].t].kind === 'm') damage(st, list[i], Math.max(1, Math.ceil(amt / 3)), t); } break;
      case 'pinwheel': if (!b.used) { b.used = 1; fxEvent(st, b, e, 'spark'); [1, 2, 3, 4].forEach(function (q) { kid(st, b, 'blade', FAN[q][0], b.vy > 0 ? -FAN[q][1] : FAN[q][1], 7); }); } break;
      case 'comet': fxEvent(st, b, e, 'smash'); break;
      case 'cascade': fxEvent(st, b, e, 'smash'); if (!b.used) { b.used = 1; fxEvent(st, b, e, 'pour'); for (i = 0; i < 5; i++) { o = kid(st, b, 'pebble', i % 2 ? 0.17 : -0.17, 0.985, 3); if (o) { o.x = W * (i + 0.5) / 5; o.y = R + 2; } } } break;
    }
    if (fly) { b.pass = e.id; b.passAt = b.steps; }
    return fly;
  }
  function dist2(p, q) { var x = (p.col - q.col) * CELL, y = (p.row - q.row) * CH; return x * x + y * y; }
  function line(st, e, dir, amt, src, freeze) {
    var seen = {}; seen[e.id] = 1;
    for (var i = 0; i < (dir === 'row' ? COLS : ROWS); i++) {
      var o = dir === 'row' ? at(st, i, e.row) : at(st, e.col, i); if (!o || o.dead || seen[o.id] || FOES[o.t].kind === 'o') continue;
      seen[o.id] = 1; if (freeze && FOES[o.t].kind === 'm') o.frozen = 1; damage(st, o, amt, src);
    }
  }
  // the ceiling winds some fused balls up again
  function ceilingHit(st, b) {
    if (b.kid || !FUSED[b.type]) return;
    b.ceil = (b.ceil | 0) + 1;
    if (b.type === 'meteor' || b.type === 'cross' || b.type === 'lance' || b.type === 'cascade' && b.ceil <= 1) b.used = 0;
  }
  // a picked ball: alone it waits, with a different one waiting the two melt into one
  function meltIn(st, u) {
    var solo = soloBall(st), id = solo && fuseOf(solo, u);
    if (!id) { st.bl[u] = (st.bl[u] || 0) + 1; }
    else {
      var had = st.bl[id] || 0; st.bl[id] = had + st.bl[solo] + 1; delete st.bl[solo];
      st.events.push({ k: 'melt', id: id, a: solo, b: u, lv: st.bl[id], had: had });
    }
    st.specials = LV_IDS.filter(function (q) { return st.bl[q]; });
    if (st.specials.length > st.balls) st.balls = st.specials.length;
    if (st.reson) {
      var res = resOf(st.bl);
      BALL_IDS.forEach(function (el) { if ((res[el] || 0) > (st.res[el] || 0)) st.events.push({ k: 'res', id: el, lv: res[el] }); });
      st.res = res;
    }
  }
  // three cards: a partner for the ball that waits always comes up, and never three balls once you have one
  function partyOffer(st) {
    var solo = soloBall(st), balls = st.pool.filter(function (u) { return UPS[u].ball; });
    var rest = st.pool.filter(function (u) { return !UPS[u].ball && !(u === 'guide' && st.guide) && !(u === 'first' && st.firstX) && !(u === 'lucky' && st.lucky); });
    function take(list) { return list.length ? list.splice(ri(st, 'rp', list.length), 1)[0] : null; }
    var first = !solo && !FUSED_IDS.some(function (q) { return st.bl[q]; }), offer = [];
    if (solo) balls = balls.filter(function (u) { return u !== solo; });
    offer.push(take(balls)); offer.push(first || rand(st, 'rp') < 0.45 ? take(balls) : take(rest)); offer.push(first ? take(balls) : take(rest));
    st.offer = offer.filter(Boolean); st.offerKind = ''; st.phase = 'pick';
  }

  // ---------------------------------------------------------------- grid
  function rebuild(st) {
    var g = new Array(COLS * ROWS); for (var i = 0; i < g.length; i++) g[i] = null;
    for (i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; if (e.dead) continue;
      for (var r = e.row; r < e.row + e.h; r++) for (var c = e.col; c < e.col + e.w; c++) if (r >= 0 && r < ROWS && c >= 0 && c < COLS) g[r * COLS + c] = e;
    }
    st.grid = g;
  }
  function at(st, c, r) { if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null; return st.grid[r * COLS + c]; }
  function solidHit(st, x, y, orbs) {
    var c0 = Math.floor((x - R) / CELL), c1 = Math.floor((x + R) / CELL), r0 = Math.floor((y - R) / CH), r1 = Math.floor((y + R) / CH);
    var hit = null;
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
      var e = at(st, c, r); if (!e || e.dead) continue;
      var ex0 = e.col * CELL + GAP / 2, ey0 = e.row * CH + GAP / 2, ex1 = (e.col + e.w) * CELL - GAP / 2, ey1 = (e.row + e.h) * CH - GAP / 2;
      if (x + R <= ex0 || x - R >= ex1 || y + R <= ey0 || y - R >= ey1) continue;
      if (FOES[e.t].kind === 'o') { if (orbs) orbs.push(e); continue; }
      if (!hit) hit = e;
    }
    return hit;
  }

  // Geometry shared with real movement. Reflect overshoot, never clamp or skip a sub-step.
  function reflectedNext(value, velocity, low, high) {
    var next = value + velocity;
    return next < low ? low + (low - next) : next > high ? high - (next - high) : next;
  }
  // Read-only guide for the first actual ball, with exactly the launch position, type speed,
  // x-then-y collision order and radius used by moveBall. Later guide segments assume
  // unchanged bricks (damage/piercing/collecting are intentionally not predicted).
  function aimPreview(st, k, bounces) {
    if (!st || !AIM[k]) return null;
    // A pending sweep changes the board before the first ball launches. Simulate only
    // that existing start-of-volley step on a private clone, then read its resulting grid.
    var list;
    if (st.det && st.sweep > 0) { st = clone(st); startVolley(st, k); list = st.volley.list; }
    else list = st.dense ? ballListW(st).types : ballList(st);
    var type = list[0] || 'n';
    var sp = (type === 'heavy' ? SPEED * 0.8 : SPEED) / SUB;
    var x = st.lx, y = H - R - 0.5, vx = AIM[k][0] * sp, vy = AIM[k][1] * sp;
    var pts = [[x, y]], first = null, struck = null, count = 0;      // struck: the first brick on the route, however many walls it takes
    bounces = Math.max(1, Math.min(6, bounces | 0));
    for (var n = 0; n < 6000; n++) {
      var raw = x + vx, wallX = raw < R || raw > W - R;
      var nx = reflectedNext(x, vx, R, W - R);
      if (wallX) vx = -vx;
      var ex = solidHit(st, nx, y);
      if (ex) vx = -vx; else x = nx;
      // A vertical wall is an earlier contact than y in this same sub-step.
      if (wallX || ex) {
        var cx = nx;
        if (!first) first = { kind: wallX ? 'wall' : 'brick', id: wallX ? null : ex.id, hp: wallX ? null : ex.hp, shield: wallX ? null : (ex.shield || 0), x: cx, y: y, axis: 'x', step: n };
        if (ex && struck == null) struck = ex.id;
        pts.push([cx, y]);
        if (++count >= bounces) return { points: pts, first: first, struck: struck, type: type };
      }
      raw = y + vy;
      var wallY = raw < R, ny = wallY ? reflectedNext(y, vy, R, Infinity) : raw;
      if (wallY) vy = -vy;
      var ey = solidHit(st, x, ny);
      if (ey) vy = -vy; else y = ny;
      if (wallY || ey) {
        var cy = ny;
        if (!first) first = { kind: wallY ? 'wall' : 'brick', id: wallY ? null : ey.id, hp: wallY ? null : ey.hp, shield: wallY ? null : (ey.shield || 0), x: x, y: cy, axis: 'y', step: n };
        if (ey && struck == null) struck = ey.id;
        pts.push([x, cy]);
        if (++count >= bounces) return { points: pts, first: first, struck: struck, type: type };
      }
      if (y >= H - R && vy > 0) break;
    }
    pts.push([x, y]); return { points: pts, first: first, struck: struck, type: type };
  }
  function traceAim(st, k, bounces) {
    var preview = aimPreview(st, k, bounces || 1);
    return preview ? preview.points : [];
  }

  // ---------------------------------------------------------------- the volley
  function has(st, id) { return st.ups.indexOf(id) >= 0; }
  function synOn(st, id) { return st.syn.indexOf(id) >= 0; }
  function ballList(st) {
    var list = [];
    if (st.dense) return ballListW(st).types;
    for (var i = 0; i < st.specials.length; i++) list.push(st.specials[i]);
    while (list.length < st.balls) list.push('n');
    return list;
  }
  // every ball you have flies; past MAXPHYS they share out into glowing balls that each count for several
  function ballListW(st) {
    var cnt = {}, order = [], total = 0, i;
    for (i = 0; i < st.specials.length; i++) { var s = st.specials[i]; if (!cnt[s]) { cnt[s] = (st.party ? (FUSED[s] ? 1 + Math.floor(st.bl[s] / 2) : 1) : ballCopies(st.bl[s])) + (st.br && st.br[s] ? 2 * st.br[s][1] : 0); order.push(s); } }
    for (i = 0; i < order.length; i++) total += cnt[order[i]];
    var normals = Math.max(0, st.balls - st.specials.length); if (normals) { cnt.n = normals; order.push('n'); total += normals; }
    var types = [], w = [];
    if (total <= MAXPHYS) { for (i = 0; i < order.length; i++) for (var j = 0; j < cnt[order[i]]; j++) { types.push(order[i]); w.push(1); } return { types: types, w: w }; }
    for (i = 0; i < order.length; i++) {
      var t = order[i], c = cnt[t], slots = Math.max(1, Math.min(c, Math.floor(MAXPHYS * c / total))), base = Math.floor(c / slots), extra = c - base * slots;
      for (j = 0; j < slots; j++) { types.push(t); w.push(base + (j < extra ? 1 : 0)); }
    }
    return { types: types, w: w };
  }
  function startVolley(st, k) {
    var d = AIM[k], bl = st.dense ? ballListW(st) : null, list = bl ? bl.types : ballList(st);
    st.volley = { k: k, dx: d[0], dy: d[1], list: list, wts: bl ? bl.w : null, mult: 1, hits: 0, launched: 0, balls: [], booms: [], steps: 0, landX: -1, dmg: 0, kills: 0, firstDone: false, sinceLaunch: LAUNCH_GAP };
    st.phase = 'fly'; st.shots++; st.events = [];
    if (st.det && st.sweep > 0) {
      st.sweep--; var sw = 0;
      st.events.push({ k: 'sweep' });
      for (var i = 0; i < st.ents.length; i++) {
        var e = st.ents[i]; if (e.dead || FOES[e.t].kind === 'o') continue;
        damage(st, e, FOES[e.t].boss ? e.max * 0.15 : e.hp + (e.shield || 0), 'sweep'); if (e.dead) sw++;
      }
      st.events.push({ k: 'swept', n: sw }); st.volley.swept = 1;
    }
    for (var mi = 0, mc = 0; mi < st.ents.length; mi++) if (!st.ents[mi].dead && FOES[st.ents[mi].t].kind === 'm') mc++;
    st.volley.startM = mc;
  }
  function newBall(st, v, type, x, y, dx, dy) {
    var sp = type === 'heavy' ? SPEED * 0.8 : SPEED;
    var b = { type: type, x: x, y: y, vx: dx * sp / SUB, vy: dy * sp / SUB, steps: 0, done: false, hits: 0, split: type === 'split' ? 1 : 0, w: 1 };
    v.balls.push(b); return b;
  }
  function damage(st, e, amount, src) {
    if (e.dead || e.bankFuse || FOES[e.t].kind === 'o') return 0;
    // The rubble weekly rule helps the finishing shots, never destroys targets for free.
    if (st.allBricks && st.rule === 'crumble' && bricksLeft(st) <= Math.max(3, Math.round((st.waveBricks || 0) * 0.25))) amount *= 2;
    if (st.reson && st.res.pierce && (e.shield > 0 || FOES[e.t].boss)) amount = Math.min(BIG, amount * resN(st, 'pierce'));
    if (e.shield > 0) { var s = Math.min(e.shield, amount); e.shield -= s; amount -= s; st.events.push({ k: 'shield', id: e.id, n: s }); if (amount <= 0) return 0; }
    var dealt = Math.min(e.hp, amount);
    e.hp -= dealt; if (e.hp < 1e-9) e.hp = 0; st.dmgTotal += dealt; st.score = Math.min(SCORE_TOP, st.score + Math.round(dealt)); if (st.volley) st.volley.dmg += dealt;
    st.events.push({ k: 'hit', id: e.id, n: dealt, src: src || 'n' });
    if (e.hp <= 0) kill(st, e);
    return dealt;
  }
  function kill(st, e) {
    if (e.dead) return;
    e.dead = true; var f = FOES[e.t];
    st.killed[e.t] = (st.killed[e.t] | 0) + 1;
    if (f.kind === 'c') {
      var c = Math.round(f.coins * st.coinMult * (st.lucky ? 2 : 1));
      st.coins += c; st.crates++; st.score += 5;
      st.events.push({ k: 'coins', id: e.id, n: c });
      if (synOn(st, 'clover') && st.crates % 5 === 0 && st.hearts < st.maxHearts) { st.hearts++; st.events.push({ k: 'heal', id: e.id }); }
    } else {
      st.kills++; st.score += f.boss ? 1000 : 5; if (st.volley) { st.volley.kills++; if (st.volley.kills > st.bestCombo) st.bestCombo = st.volley.kills; }
      if (f.boss) {
        st.bossKills++;
        st.events.push({ k: 'bossdown', id: e.id });
        // the boss falls and its little helpers run away
        if (!st.allBricks) for (var i = 0; i < st.ents.length; i++) { var o = st.ents[i]; if (!o.dead && FOES[o.t].kind === 'm') { o.dead = true; st.score += 5; st.events.push({ k: 'flee', id: o.id }); } }
      } else { st.events.push({ k: 'kill', id: e.id }); if (st.reson) ember(st, e); }
      if (e.relay && st.tactical) {
        var leader = st.ents.filter(function (o) { return o.id === st.boss && !o.dead; })[0];
        if (leader) { st.events.push({ k: 'relay', id: e.id }); damage(st, leader, Math.max(1, Math.round(leader.max * 0.08)), 'relay'); }
      }
      if (f.boom && st.party) {
        // a short fuse, so a chain runs through the picture instead of going off all at once
        if (st.volley) st.volley.booms.push({ id: e.id, col: e.col, row: e.row, at: st.volley.steps + PARTY.fuse });
        else partyBoom(st, { id: e.id, col: e.col, row: e.row });
      } else if (f.boom) {
        st.events.push({ k: 'boom', id: e.id });
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          var n = at(st, e.col + dc, e.row + dr); if (n && n !== e) damage(st, n, f.boom + st.power - 1 + (st.dense ? Math.ceil(e.max * 0.8) : 0), 'boom');
        }
      }
    }
    rebuildSoon(st);
  }
  function rebuildSoon(st) { rebuild(st); }
  function hitBy(st, b, e) {
    var v = st.volley, amt = st.power;
    if (st.arc && e.bankFuse) {
      if (b.sideBanks && (!st.extended || st.stageNo !== 20 || (e.col < 10 ? 0 : 1) === st.turn % 2) && !v.bankOpen) { v.bankOpen = 1; st.events.push({ k: 'bankopen', id: e.id }); }
      return false;
    }
    if (b.type === 'fire') amt += 1;
    if (b.type === 'heavy') amt = 3 + (st.power - 1);
    amt *= b.w;
    var fu = st.party && b.type !== 'n' && (FUSED[b.type] || b.kid);
    var L = st.dense && b.type !== 'n' ? st.bl[b.type] || 1 : 0, awake = L >= 5;
    if (L) amt = Math.round(amt * lvMul(L));
    var br = L && st.big ? st.br[b.type] : null, bombNow = false;
    if (br) {
      if (br[0]) amt = Math.min(BIG, amt * POW(2, br[0]));
      if (br[2] && (b.hits + 1) % 4 === 0) { amt = Math.min(BIG, amt * (1 + 4 * br[2])); st.events.push({ k: 'crit', id: e.id }); }
    }
    if (e.bombc && !e.blown && FOES[e.t].kind === 'm') { if (e.armed) bombNow = true; else { e.armed = 1; st.events.push({ k: 'arm', id: e.id }); } }
    if (st.dense) {
      if (e.frozen && st.bl.ice >= 5) amt *= 2;                    // awakened ice: frozen monsters take double
      if (e.star && !e.starUsed) { e.starUsed = 1; v.mult *= 2; st.events.push({ k: 'starcell', id: e.id, mult: v.mult }); }
      if (e.sprout && !e.sproutUsed) { e.sproutUsed = 1; sprout(st, e); }
      amt = Math.min(BIG, amt * v.mult * (st.dmgMul || 1));
      amt = amt > 9 ? Math.round(amt) : Math.round(amt * 100) / 100;
    }
    if (st.arc && e.t === 'boss' && v.bankOpen) amt *= 3;
    if (!v.firstDone && st.firstX && FOES[e.t].kind !== 'o') { amt *= 3; v.firstDone = true; st.events.push({ k: 'first', id: e.id }); }
    if (fu) return fusedHit(st, b, e, amt);
    st.hits++; b.hits++; v.hits++;
    var killed = damage(st, e, amt, b.type) > 0 && e.dead;
    if (bombNow) blast(st, e, amt);
    if (awake && (b.type === 'fire' || b.type === 'heavy')) {        // awakened fire and iron: the blocks beside it take half
      var nbs = b.type === 'fire' ? [[-1, 0], [1, 0]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (var q = 0; q < nbs.length; q++) { var o2 = at(st, e.col + nbs[q][0], e.row + nbs[q][1]); if (o2 && o2 !== e && !o2.dead) damage(st, o2, Math.ceil(amt / 2), b.type); }
    }
    if ((b.type === 'ice' || (b.type === 'fire' && synOn(st, 'steam'))) && !e.dead && FOES[e.t].kind === 'm') { e.frozen = 1; st.events.push({ k: 'freeze', id: e.id }); }
    if (b.type === 'thunder') {
      var every = synOn(st, 'chain') || (st.dense && st.bl.thunder >= 5) ? 3 : 5;
      if (b.hits % every === 0) {
        st.events.push({ k: 'zap', row: e.row });
        for (var c = 0; c < COLS; c++) { var o = at(st, c, e.row); if (o && o !== e) damage(st, o, st.dense ? st.power * b.w : 1, 'thunder'); }
      }
    }
    if (b.split === 1 || (b.split === 2 && st.dense && st.bl.split >= 5 && !b.split2)) {
      if (b.split === 2) b.split2 = 1;
      b.split = 2;
      var nb = newBall(st, v, 'n', b.x, b.y, -b.vx / (SPEED / SUB), b.vy / (SPEED / SUB));
      nb.temp = 1; nb.w = b.w; st.events.push({ k: 'split' });
    }
    if (b.type === 'pierce' && awake && FOES[e.t].kind === 'm') return true;   // awakened pierce goes through everything
    return killed && (b.type === 'pierce' || (b.type === 'heavy' && synOn(st, 'cannon')));
  }
  // a bomb cell on its second hit: it bursts, and the 3 x 3 around it takes a big share; a bomb cell caught in it bursts too
  function blast(st, e0, amt) {
    var q = [e0]; e0.blown = 1;
    while (q.length) {
      var e = q.shift(), hit = Math.min(BIG, Math.max(amt * 3, e.max * tb(st, 'Blast')) * (st.rel.boom ? POW(2, st.rel.boom) : 1)), rad = tb(st, 'Rad');
      hit = hit > 9 ? Math.round(hit) : Math.ceil(hit);
      st.events.push({ k: 'blast', id: e.id });
      if (!e.dead) damage(st, e, e.hp, 'boom');
      for (var dr = -rad; dr <= rad; dr++) for (var dc = -rad; dc <= rad; dc++) {
        var n = at(st, e.col + dc, e.row + dr); if (!n || n === e || n.dead) continue;
        if (n.bombc && !n.blown && FOES[n.t].kind === 'm') { n.blown = 1; q.push(n); continue; }
        damage(st, n, hit, 'boom');
      }
    }
  }
  function collect(st, e) {
    if (e.dead) return;
    e.dead = true; st.orbs++;
    if (e.t === 'ball') { if (st.chain && st.ballCap && st.balls >= st.ballCap) st.score += 50; else st.balls++; st.events.push({ k: 'orb', id: e.id }); }
    else if (e.t === 'heart') { if (st.hearts < st.maxHearts) st.hearts++; else st.score += 50; st.events.push({ k: 'heal', id: e.id }); }
    rebuild(st);
  }
  // praise only (no effect on the game or the share code): a ball that bounced off the walls 4+ times before its first hit (about 1 shot in 10 for the bot; 3 was 1 in 3)
  function trickShot(st, b) {
    var v = st.volley; if (!v || v.trick || (b.wb | 0) < 4) return;
    v.trick = 1; st.events.push({ k: 'trick', n: b.wb, x: b.x, y: b.y });
  }
  function moveBall(st, b) {
    var orbs = [], e, through;
    for (var s = 0; s < SUB; s++) {
      var rawX = b.x + b.vx, nx = reflectedNext(b.x, b.vx, R, W - R);
      if (rawX < R) { b.vx = -b.vx; b.wb = (b.wb | 0) + 1; if (st.arc) b.sideBanks = (b.sideBanks | 0) + 1; }
      else if (rawX > W - R) { b.vx = -b.vx; b.wb = (b.wb | 0) + 1; if (st.arc) b.sideBanks = (b.sideBanks | 0) + 1; }
      e = solidHit(st, nx, b.y, orbs);
      if (e && !b.hits) trickShot(st, b);
      if (e) { through = hitBy(st, b, e); if (!through) b.vx = -b.vx; else b.x = nx; } else b.x = nx;
      var rawY = b.y + b.vy, ny = rawY < R ? reflectedNext(b.y, b.vy, R, Infinity) : rawY;
      if (rawY < R) { b.vy = -b.vy; b.wb = (b.wb | 0) + 1; if (st.party) ceilingHit(st, b); }
      e = solidHit(st, b.x, ny, orbs);
      if (e && !b.hits) trickShot(st, b);
      if (e) { through = hitBy(st, b, e); if (!through) b.vy = -b.vy; else b.y = ny; } else b.y = ny;
      for (var i = 0; i < orbs.length; i++) collect(st, orbs[i]);
      orbs.length = 0;
      if (b.kid && b.life <= 0) { b.done = true; b.gone = 1; return true; }
      if (b.y >= H - R && b.vy > 0) { b.done = true; b.y = H - R; return true; }
    }
    // long flights curve gently down so every volley ends
    b.steps++;
    if (b.steps > 900) { b.vy += 0.01; if (b.vy > -0.2 && b.vy < 0.2) b.vy = 0.2; }
    return false;
  }
  function stepVolley(st) {
    var v = st.volley; if (!v || st.phase !== 'fly') return true;
    v.steps++;
    if (v.launched < v.list.length) {
      if (++v.sinceLaunch >= LAUNCH_GAP) { v.sinceLaunch = 0; var nb0 = newBall(st, v, v.list[v.launched], st.lx, H - R - 0.5, v.dx, v.dy); if (v.wts) nb0.w = v.wts[v.launched]; v.launched++; }
    }
    var alive = 0;
    for (var i = 0; i < v.balls.length; i++) {
      var b = v.balls[i]; if (b.done) continue;
      if (moveBall(st, b)) { if (b.gone) continue; if (v.landX < 0 && !b.temp) v.landX = b.x; if (st.tall && !b.temp) floorSlot(st, v, b); }
      else alive++;
    }
    if (st.party) alive += partyFuses(st, v);
    if (v.steps > 6000) for (i = 0; i < v.balls.length; i++) v.balls[i].done = true, alive = 0;
    if (alive === 0 && v.launched >= v.list.length) { endVolley(st); return true; }
    return false;
  }
  // the floor of the tall wall: seven slots marked x1, x2 or x3. A ball that lands scores its hits times the slot under it.
  // The pattern turns one step each stage. Score only: hearts, balls and candy are the same wherever a ball lands.
  var SLOT_BASE = [1, 2, 1, 3, 1, 2, 1];
  function slotsOf(st) {
    if (!st || !st.tall) return null;
    var turn = ((st.stageNo || 0) + (st.stage || 1) - 1 + (st.seed0 % 7)) % 7, out = [];
    for (var i = 0; i < 7; i++) out.push(SLOT_BASE[(i + turn) % 7]);
    return out;
  }
  function slotAt(st, x) { var sl = slotsOf(st); if (!sl) return 0; var i = Math.floor(x / (W / 7)); return sl[Math.max(0, Math.min(6, i))]; }
  function floorSlot(st, v, b) {
    if (!b.hits) return;
    var m = slotAt(st, b.x), pts = Math.min(BIG, b.hits * m * TUNE.slotPts * Math.max(1, st.stageNo || 1));
    st.score = Math.min(BIG, st.score + pts); v.slotPts = (v.slotPts || 0) + pts; if (m === 3) v.slot3 = (v.slot3 || 0) + 1;
    st.events.push({ k: 'slot', x: b.x, m: m, pts: pts });
  }
  function runVolley(st) { var n = 0; while (!stepVolley(st) && n++ < 100000) { /* go */ } }

  // ---------------------------------------------------------------- after the volley
  // on the packed field a whole row arrives at once, so a row costs one heart (two with a golem or the boss), not one per monster
  function hurtMax(st) { var h = st.hurtMax || 1; st.hurtMax = 0; return h; }
  // Required targets cannot escape at the floor. Move bottom-first and stop above
  // occupied cells, so a parked brick never overlaps/hides the bricks behind it.
  // Monsters on the floor keep dealing normal damage each volley until hit;
  // this pressure ends an underpowered run instead of leaving it stuck forever.
  function shiftAllBricks(st, quiet) {
    var hurt = 0, blows = []; st.hurtMax = 0;
    var order = st.ents.filter(function (e) { return !e.dead && !e.bankFuse; }).slice().sort(function (a, b) { return (b.row + b.h) - (a.row + a.h) || b.row - a.row || a.id - b.id; });
    order.forEach(function (e) {
      var f = FOES[e.t];
      if (!quiet && e.frozen) { e.frozen = 0; return; }
      if (f.slow && !quiet && !st.party) { e.skip = (e.skip + 1) % 2; if (e.skip) return; }
      if (f.boss && !quiet) { e.skip = (e.skip + 1) % 2; if (e.skip) return; }
      if (f.kind === 'o' && e.row + 1 + e.h > ROWS) { e.dead = true; return; }
      var next = Math.min(ROWS - e.h, e.row + 1);
      var blocked = st.ents.some(function (o) { return o !== e && !o.dead && next < o.row + o.h && next + e.h > o.row && e.col < o.col + o.w && e.col + e.w > o.col; });
      if (!blocked) e.row = next;
      if (e.row + e.h >= ROWS && !quiet && f.kind === 'm') {
        hurt += f.dmg; st.hurtMax = Math.max(st.hurtMax, f.dmg); blows.push({ k: 'hurt', id: e.id, n: f.dmg });
      }
    });
    if (hurt && !quiet && st.guardUsed < resN(st, 'heavy')) { st.guardUsed++; hurt = 0; st.events.push({ k: 'guard', n: resN(st, 'heavy') - st.guardUsed }); }
    else blows.forEach(function (b) { st.events.push(b); });
    if (hurt && st.dense) hurt = hurtMax(st);
    if (hurt) { st.hearts = Math.max(0, st.hearts - hurt); st.heartsLost += hurt; }
  }
  function shiftDown(st, quiet) {
    if (st.allBricks) return shiftAllBricks(st, quiet);
    var hurt = 0, blows = []; st.hurtMax = 0;
    for (var i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; if (e.dead) continue;
      var f = FOES[e.t];
      if (e.bankFuse) continue; // persistent harmless bumper switches never reach the floor
      if (!quiet && e.frozen) { e.frozen = 0; continue; }
      if (f.slow && !quiet && !st.party) { e.skip = (e.skip + 1) % 2; if (e.skip) continue; }
      if (f.boss && !quiet) { e.skip = (e.skip + 1) % 2; if (e.skip) continue; }
      e.row++;
      if (e.row + e.h > ROWS) {
        if (f.kind === 'm') {
          hurt += f.dmg; st.hurtMax = Math.max(st.hurtMax || 0, f.dmg); blows.push({ k: 'hurt', id: e.id, n: f.dmg });
          if (f.boss) { e.row = 0; continue; }      // the boss steps back to the top instead of leaving
        }
        e.dead = true;
      }
    }
    if (hurt && !quiet && st.guardUsed < resN(st, 'heavy')) { st.guardUsed++; hurt = 0; st.events.push({ k: 'guard', n: resN(st, 'heavy') - st.guardUsed }); }
    else blows.forEach(function (b) { st.events.push(b); });
    if (hurt && st.dense) hurt = hurtMax(st);
    if (hurt) { st.hearts = Math.max(0, st.hearts - hurt); st.heartsLost += hurt; }
  }
  function bricksLeft(st) { return st.ents.filter(function (e) { return !e.dead && !e.bankFuse && (FOES[e.t].kind === 'm' || FOES[e.t].kind === 'c'); }).length; }
  function targetsLeft(st) { return st.allBricks ? bricksLeft(st) > 0 : monstersLeft(st); }
  function monstersLeft(st) { for (var i = 0; i < st.ents.length; i++) { var e = st.ents[i]; if (!e.dead && FOES[e.t].kind === 'm') return true; } return false; }
  function endVolley(st) {
    var v = st.volley;
    if (v.landX >= 0) st.lx = Math.max(R + 2, Math.min(W - R - 2, v.landX));
    var rec = v.dmg > st.bestVolley; if (rec) st.bestVolley = v.dmg;
    st.volley = null;
    st.events.push({ k: 'volley', dmg: v.dmg, kills: v.kills, hits: v.hits, mult: v.mult, best: rec, slotPts: v.slotPts || 0, slot3: v.slot3 || 0 });
    // praise only: one volley cleared every monster that was on the board (3 or more, not counting a sweep shot)
    if (v.startM >= 3 && !v.swept && !monstersLeft(st)) st.events.push({ k: 'oneclear', n: v.startM });
    if (st.reson) resShot(st);
    endTurn(st);
  }
  // the brick wall: once the last rows are in and only a few bricks are left, they crumble by themselves
  function crumble(st) {
    if (st.allBricks || st.big !== 2 || st.spawnLeft > 0 || st.bossDue || st.stage === st.bossAt) return;
    var left = st.ents.filter(function (e) { return !e.dead && FOES[e.t].kind === 'm'; });
    var limit=st.trial&&st.shots>=2?4:3;
    if (!left.length || left.length > Math.max(limit, Math.round((st.waveBricks || 0) * (st.party ? st.rule === 'crumble' ? 0.25 : PARTY.crumble : tb(st, 'Crumble'))))) return;
    st.events.push({ k: 'crumble', n: left.length });
    for (var i = 0; i < left.length; i++) damage(st, left[i], left[i].hp + left[i].shield, 'boom');
  }
  function endTurn(st) {
    st.ents = st.ents.filter(function (e) { return !e.dead; });
    crumble(st); st.ents = st.ents.filter(function (e) { return !e.dead; });
    var stageOver = !targetsLeft(st) && st.spawnLeft <= 0 && !st.bossDue;
    if (!stageOver) {
      shiftDown(st, false);
      st.ents = st.ents.filter(function (e) { return !e.dead; });
      if (st.hearts <= 0) { rebuild(st); return finish(st, 'out'); }
      if (st.bossDue && st.turn >= 2) { placeBoss(st); }
      else if (st.spawnLeft > 0) { if (st.course) courseReinforcements(st); else spawnRow(st, 0); st.spawnLeft--; }
      else if (st.party) { if ((!st.allBricks || st.ents.some(function (e) { return !e.dead && FOES[e.t].boss; })) && (st.stageNo ? st.bossAt : st.stage === st.bossAt) && st.turn % 3 === 2 && st.helpers < 6) { st.helpers++; partyHelpers(st); } }
      else if ((!st.allBricks || st.ents.some(function (e) { return !e.dead && FOES[e.t].boss; })) && !st.arc && st.stage === st.bossAt && st.helpers < 5 && monstersLeft(st) && st.turn % (st.dense ? 2 : 3) === 0) { st.helpers++; spawnRow(st, 0); }   // the boss calls a few helpers
      st.turn++;
      rebuild(st);
      if (targetsLeft(st) || st.spawnLeft > 0 || st.bossDue) { st.phase = 'aim'; return; }
    }
    clearStage(st);
  }
  function clearStage(st) {
    if (st.allBricks && (bricksLeft(st) || st.spawnLeft > 0 || st.bossDue)) { st.phase = 'aim'; return; }
    // crates and orbs left on the board open by themselves
    for (var i = 0; i < st.ents.length; i++) { var e = st.ents[i]; if (!e.dead && FOES[e.t].kind === 'c') kill(st, e); }
    st.ents = []; rebuild(st);
    if (resN(st, 'split')) { st.balls += resN(st, 'split'); st.events.push({ k: 'resball', n: resN(st, 'split') }); }
    st.stagesCleared++; if (!st.heartsLost) st.safeStages = st.stagesCleared; st.score += 100 * st.stage + 50 * difficulty(st) + 60 * st.stage * (st.star || 0);
    st.events.push({ k: 'clear', stage: st.stage });
    if (st.stage >= st.waves) {
      st.score += 200 * st.hearts;
      st.stars = st.heartsLost === 0 ? 3 : st.heartsLost === 1 ? 2 : 1;      // stars only say how cleanly, a clear is a clear
      if (st.big && st.chain && stageInfo(st.stageNo).boss) return relicOffer(st);
      // a short early stage of the tall wall has one wave, so its pick comes at the end instead of between waves
      if (st.tall && st.chain && st.waves === 1) { st.endPick = 1; makeOffer(st); return; }
      return finish(st, 'clear');
    }
    if (st.hearts < st.maxHearts) st.hearts++;
    makeOffer(st);
  }
  function relicOffer(st) {
    var pool = RELIC_IDS.slice(), offer = [];
    while (offer.length < 3) { var j = ri(st, 'rp', pool.length); offer.push(pool.splice(j, 1)[0]); }
    st.offer = offer; st.offerKind = 'relic'; st.phase = 'pick'; st.events.push({ k: 'relicoffer' });
  }
  function applyRelic(st, r) {
    st.rel[r] = (st.rel[r] || 0) + 1;
    if (r === 'might') st.dmgMul = Math.min(BIG, (st.dmgMul || 1) * 1.5);
    else if (r === 'heart') { st.maxHearts++; st.hearts = Math.min(st.maxHearts, st.hearts + 1); }
    else if (r === 'pouch') st.balls += 5;
    st.events.push({ k: 'relic', id: r });
  }
  function makeOffer(st) {
    if (st.party) return partyOffer(st);
    var pool = st.pool.filter(function (u) {
      if (u === 'guide' && st.guide) return false;
      if (u === 'more' && st.chain && st.ballCap && st.balls >= st.ballCap) return false;
      if (u === 'first' && st.firstX) return false;
      if (u === 'lucky' && st.lucky) return false;
      return true;
    }), offer = [];
    while (offer.length < 3 && pool.length) { var j = ri(st, 'rp', pool.length); offer.push(pool.splice(j, 1)[0]); }
    if (st.arc && st.stageNo === 4) offer = ['split', 'pierce', 'power'];
    st.offer = offer; st.offerKind = ''; st.phase = 'pick';
  }
  function applyUp(st, u, counted) {
    st.ups.push(u);
    if (st.jv === 3 && !counted) st.counts[u] = (st.counts[u] || 0) + 1;
    if (u === 'more') st.balls = st.chain && st.ballCap ? Math.max(st.balls, Math.min(st.ballCap, st.balls + 2)) : st.balls + 2;
    else if (u === 'power') st.power++;
    else if (u === 'heart') { st.maxHearts++; st.hearts = Math.min(st.maxHearts, st.hearts + 1); }
    else if (u === 'lucky') st.lucky = 1;
    else if (u === 'first') st.firstX = 1;
    else if (u === 'guide') st.guide = 1;
    else if (UPS[u].ball && st.dense) {
      // the packed field: a ball you already have levels up instead (no top). Every 5 levels it changes look and gets one more copy; at 5 it wakes up
      if (st.party && !counted) return meltIn(st, u);
      if (!st.bl[u]) st.specials.push(u);
      st.bl[u] = (st.bl[u] || 0) + 1;
      if (st.bl[u] % 5 === 0) st.events.push({ k: 'ballup', id: u, lv: st.bl[u] });
      // every 25 levels the ball awakens (newest keys): a name of its own and one shot that sweeps the whole board
      if (st.det && !counted && st.bl[u] % 25 === 0) { st.sweep++; st.awk[u] = st.bl[u] / 25; st.events.push({ k: 'awaken', id: u, lv: st.bl[u] }); }
    }
    else if (UPS[u].ball) { st.specials.push(u); if (st.specials.length > st.balls) st.balls = st.specials.length; }
    synCheck(st);
  }
  var AWAKE_NAMES = { fire: ['해돋이 불꽃', '불새'], ice: ['서리 왕관', '빙하'], thunder: ['천둥 북', '번개 용'], split: ['거울 쌍둥이', '별무리'], pierce: ['바람 화살', '유성'], heavy: ['산 울림', '대지 망치'] };
  function lvMul(L) { return 1 + 0.5 * ((L || 1) - 1); }
  function ballCopies(L) { return 1 + Math.floor((L || 1) / 5); }
  function ballTier(L) { return Math.floor((L || 1) / 5); }
  // many picks at once (a journey key carries counts, not a list): the same as applying them one by one, in UP_IDS order
  function applyCounts(st, counts) {
    for (var i = 0; i < UP_IDS.length; i++) {
      var u = UP_IDS[i], c = counts[u] || 0; if (!c) continue;
      st.counts[u] = (st.counts[u] || 0) + c;
      if (c <= 64) { for (var j = 0; j < c; j++) applyUp(st, u, true); continue; }
      st.ups.push(u);
      if (u === 'more') st.balls += 2 * c;
      else if (u === 'power') st.power += c;
      else if (u === 'heart') { st.maxHearts += c; st.hearts = Math.min(st.maxHearts, st.hearts + c); }
      else if (u === 'lucky') st.lucky = 1; else if (u === 'first') st.firstX = 1; else if (u === 'guide') st.guide = 1;
      else if (UPS[u].ball) { if (!st.bl[u]) st.specials.push(u); st.bl[u] = (st.bl[u] || 0) + c; }
      synCheck(st);
    }
  }
  function synCheck(st) {
    if (st.party) { if (st.syn.indexOf('clover') < 0 && has(st, 'lucky') && has(st, 'heart')) { st.syn.push('clover'); st.events.push({ k: 'syn', id: 'clover' }); } return; }
    for (var i = 0; i < SYN_IDS.length; i++) {
      var s = SYNERGIES[SYN_IDS[i]];
      if (st.syn.indexOf(SYN_IDS[i]) < 0 && has(st, s.need[0]) && has(st, s.need[1])) { st.syn.push(SYN_IDS[i]); st.events.push({ k: 'syn', id: SYN_IDS[i] }); }
    }
  }
  function finish(st, cause) {
    st.over = true; st.cause = cause; st.phase = 'over'; st.offer = null; st.volley = null;
    st.events.push({ k: 'over', cause: cause });
    return true;
  }

  // ---------------------------------------------------------------- input
  // aim: two base-36 chars (00..50 = 0..180) · pick: X Y Z · reroll: R
  // after a pick: the next wave, or, on a short early stage of the tall wall, the end of the stage
  function nextWave(st) {
    if (st.endPick) { st.endPick = 0; return finish(st, 'clear'); }
    st.stage++; startStage(st); return true;
  }
  function aimCode(k) { var s = k.toString(36); return s.length < 2 ? '0' + s : s; }
  function input(st, tok) {
    if (!st || st.over) return false;
    st.events = [];
    if (tok === 'X' || tok === 'Y' || tok === 'Z') {
      if (st.phase !== 'pick') return false;
      var u = st.offer['XYZ'.indexOf(tok)]; if (!u) return false;
      st.log.push(tok);
      if (st.offerKind === 'relic') { applyRelic(st, u); st.offer = null; st.offerKind = ''; return finish(st, 'clear'); }
      if (st.offerKind === 'branch') {
        var bb = st.branchBall, arr = st.br[bb] || (st.br[bb] = [0, 0, 0]); arr[BRANCH_IDS.indexOf(u)]++;
        st.events.push({ k: 'branch', id: bb, pick: u }); st.offer = null; st.offerKind = ''; st.branchBall = '';
        return nextWave(st);
      }
      applyUp(st, u); st.offer = null;
      if (st.big && !st.party && UPS[u].ball && st.bl[u] % 10 === 0) {    // a fork every 10 levels: pick one of three for this ball
        st.offer = BRANCH_IDS.slice(); st.offerKind = 'branch'; st.branchBall = u; st.events.push({ k: 'fork', id: u, lv: st.bl[u] });
        return true;
      }
      return nextWave(st);
    }
    if (tok === 'R') {
      if (st.phase !== 'pick' || st.offerKind || st.rerollsLeft <= 0 || (st.arc && st.stageNo === 4)) return false;
      st.rerollsLeft--; makeOffer(st); st.log.push(tok); return true;
    }
    if (st.phase !== 'aim' || !/^[0-9a-z]{2}$/.test(tok)) return false;
    var k = parseInt(tok, 36); if (!(k >= 0 && k < AIMS)) return false;
    st.log.push(tok);
    startVolley(st, k);
    return true;
  }
  function shoot(st, k) { if (!input(st, aimCode(k))) return false; runVolley(st); return true; }
  function quit(st) { if (!st || st.over) return false; finish(st, 'quit'); return true; }
  function summary(st) {
    return { allBricks: st.allBricks | 0, mode: st.mode, world: st.world, star: st.star || 0, stageNo: st.stageNo | 0, chain: !!st.chain, jv: st.jv | 0, power0: st.lv ? 1 + st.lv.power : 1, dmgMul: st.dmgMul || 1, next: nextChainKey(st), maxHearts: st.maxHearts, stars: st.stars | 0, waves: st.waves, score: st.score, cause: st.cause, stagesCleared: st.stagesCleared, stage: st.stage,
      kills: st.kills, crates: st.crates, coins: st.coins, hits: st.hits, shots: st.shots, bossKills: st.bossKills, safeStages: st.safeStages | 0, bestVolley: st.bestVolley,
      balls: st.balls, power: st.power, orbs: st.orbs, dense: st.dense | 0, big: st.big | 0, br: JSON.parse(JSON.stringify(st.br || {})), rel: JSON.parse(JSON.stringify(st.rel || {})), bestCombo: st.bestCombo | 0, heartsLost: st.heartsLost, hearts: st.hearts, ups: st.ups.slice(), syn: st.syn.slice(),
      party: st.party | 0, res: st.reson ? JSON.parse(JSON.stringify(st.res)) : {}, fused: st.party ? FUSED_IDS.filter(function (u) { return st.bl[u]; }) : [], specials: st.specials.slice(), bl: JSON.parse(JSON.stringify(st.bl || {})), seen: Object.keys(st.seen), killed: JSON.parse(JSON.stringify(st.killed)) };
  }

  // ---------------------------------------------------------------- share and verify
  function logString(st) { return st.log.join(''); }
  function shareCode(st) {
    if (!st || !st.over || st.cause === 'quit') return '';
    var log = logString(st);
    return [PREFIX, st.key, st.score, log, hash36(st.key + '|' + st.score + '|' + log)].join('-');
  }
  function parseShare(code) {
    var m = /^BB1-([789]?(?:[DENUVYLZ45]\d{8}|[36]\d{1,16}\.[0-9a-z]{1,4}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z_]*\.[0-9a-z_-]*\.[0-9a-z_]*\.[0-9a-z_]*|[PQRTIABOVE2]\d{1,16}\.[0-9a-z]{1,4}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z_]*\.[0-9a-z_-]*\.[0-9a-z_]*|[HWXM][0-9a-z]{1,7}\.[mcsk][0-9a-z]{1,4}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z]{1,11}|K\d{1,16}\.[0-9a-z]{1,4}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z_]*|G[0-9a-z]{1,7}\.[mcsk][0-9a-z]{1,4}\.[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}-[0-9a-z]{1,11}\.[0-9a-z]{1,11}|F[0-9a-z]{1,7}\.[mcsk][0-9a-z]{1,4}\.\d{4}[1-5]?|S\d{1,3}\.[0-9a-z]{1,4}\.\d{4}|C\d{1,3}\.[0-9a-z]{1,4}\.\d{5}\.[1-9a-z][0-9a-z]{2}\.[0-9ab]*|J\d{1,5}\.[0-9a-z]{1,4}\.[0-9a-z]{1,3}-[0-9a-z]{1,3}-[0-9a-z]{1,3}-[01]\.[0-9a-z]{1,3}-[0-9a-z]{1,3}\.[0-9a-z_]*))-(\d{1,21})-([0-9a-zXYZR]*)-([0-9a-z]{1,4})$/.exec(String(code || '').trim());
    if (!m || !parseKey(m[1])) return null;
    if (hash36(m[1] + '|' + m[2] + '|' + m[3]) !== m[4]) return null;
    return { key: m[1], score: +m[2], log: m[3] };
  }
  function tokens(log) {
    var out = [], i = 0;
    while (i < log.length) { var c = log.charAt(i); if (c === 'X' || c === 'Y' || c === 'Z' || c === 'R') { out.push(c); i++; } else { out.push(log.substr(i, 2)); i += 2; } }
    return out;
  }
  function replay(key, log) {
    var st = newGame(key); if (!st) return null;
    var t = tokens(log);
    for (var i = 0; i < t.length; i++) { if (!input(st, t[i])) return null; if (st.phase === 'fly') runVolley(st); }
    return st;
  }
  function verify(code) {
    var p = parseShare(code); if (!p) return { ok: false, err: 'code' };
    var st = replay(p.key, p.log); if (!st) return { ok: false, err: 'moves', key: p.key };
    return { ok: st.over && st.score === p.score, score: st.score, claimed: p.score, key: p.key, mode: st.mode, world: st.world, star: st.star || 0, stageNo: st.stageNo | 0, stars: st.stars | 0, stages: st.stagesCleared, state: st };
  }
  function clone(st) {
    geo(st);
    var c = JSON.parse(JSON.stringify(st, function (k, v) { return k === 'grid' ? undefined : v; }));
    rebuild(c); return c;
  }

  var api = {
    allBricksKey: allBricksKey, evenKey: evenKey, hardKey: hardKey, bricksLeft: bricksLeft, RULESET: RULESET, TUNE: TUNE, PREFIX: PREFIX, COLS: G1.COLS, ROWS: G1.ROWS, CELL: G1.CELL, W: G1.COLS * G1.CELL, H: (G1.ROWS + 1) * G1.CELL, R: G1.R, geoOf: geoOf, slotsOf: slotsOf,
    BRANCHES: BRANCHES, BRANCH_IDS: BRANCH_IDS, RELICS: RELICS, RELIC_IDS: RELIC_IDS, RESON: RESON, RES_AT: RES_AT, resCount: resCount, resOf: resOf, resAfter: resAfter, journeyKeyK: journeyKeyK, freeKeyG: freeKeyG, dailyKeyE: dailyKeyE, journeyKeyP: journeyKeyP, freeKeyH: freeKeyH, dailyKeyN: dailyKeyN, journeyKeyQ: journeyKeyQ, freeKeyW: freeKeyW, dailyKeyU: dailyKeyU,
    weeklyKey: weeklyKey, weeklyKeyY: weeklyKeyY, dailyKeyV: dailyKeyV, journeyKeyR: journeyKeyR, freeKeyX: freeKeyX, mondayOf: mondayOf, weekRule: weekRule, WEEK_RULES: WEEK_RULES, fpow: fpow, AWAKE_NAMES: AWAKE_NAMES, AIMS: AIMS, AIM: AIM, STAGES: STAGES, STARS: STARS, LANDS: LANDS, PER_LAND: PER_LAND, STAGE_COUNT: STAGE_COUNT, stageInfo: stageInfo, stageKey: stageKey, chainKey: chainKey, journeyKey: journeyKey, balancedJourneyKey: balancedJourneyKey, tacticalJourneyKey: tacticalJourneyKey, courseJourneyKey: courseJourneyKey, arcJourneyKey: arcJourneyKey, extendedJourneyKey: extendedJourneyKey, partyJourneyKey: partyJourneyKey, partyKeyOf: partyKeyOf, FUSED: FUSED, FUSED_IDS: FUSED_IDS, LV_IDS: LV_IDS, fuseOf: fuseOf, soloBall: soloBall, PARTY: PARTY, PICTURES: PICTURES, pictureOf: pictureOf, trialKey:trialKey, journeyKeyT: journeyKeyT, journeyKeyJ: journeyKeyJ, freeKeyF: freeKeyF, MAXPHYS: MAXPHYS, ballListW: ballListW, lvMul: lvMul, ballCopies: ballCopies, ballTier: ballTier, hitBy: hitBy, applyUp: applyUp, STAGE_MAX: STAGE_MAX, nextChainKey: nextChainKey, picksBefore: picksBefore,
    FOES: FOES, FOE_IDS: FOE_IDS, WORLDS: WORLDS, WORLD_IDS: WORLD_IDS, BALLS: BALLS, BALL_IDS: BALL_IDS, UPS: UPS, UP_IDS: UP_IDS,
    BASE_POOL: BASE_POOL, SYNERGIES: SYNERGIES, SYN_IDS: SYN_IDS, SHOP: SHOP, SHOP_IDS: SHOP_IDS, JSHOP_IDS: JSHOP_IDS,
    dayKey: dayKey, validDayKey: validDayKey, dailyWorld: dailyWorld, parseKey: parseKey, dailyKey: dailyKey, freeKey: freeKey,
    poolMask: poolMask, maskPool: maskPool, newGame: newGame, input: input, shoot: shoot, stepVolley: stepVolley, runVolley: runVolley,
    quit: quit, aimFor: aimFor, aimCode: aimCode, traceAim: traceAim, aimPreview: aimPreview, summary: summary, shareCode: shareCode, parseShare: parseShare,
    replay: replay, verify: verify, tokens: tokens, clone: clone, rebuild: rebuild, difficulty: difficulty, hashSeed: hashSeed, monstersLeft: monstersLeft
  };
  // every call that takes a game first switches to that game's board size
  ['newGame', 'input', 'shoot', 'stepVolley', 'runVolley', 'quit', 'traceAim', 'aimPreview', 'summary', 'clone', 'rebuild', 'hitBy', 'applyUp', 'ballListW', 'monstersLeft', 'difficulty', 'nextChainKey'].forEach(function (n) {
    var f = api[n]; api[n] = function (st) { if (st && typeof st === 'object') geo(st); return f.apply(null, arguments); };
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BB = api;
})(typeof window !== 'undefined' ? window : this);
