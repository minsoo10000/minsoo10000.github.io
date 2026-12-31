/* 등불 정원 (Lantern Garden) — game engine.
 * Pure logic, no DOM. Deterministic (seeded RNG, fixed timestep).
 * Works in the browser (window.LG) and in Node (module.exports). */
(function (root) {
  'use strict';

  var COLS = 9, ROWS = 14;
  var TUNE = { hp: 1, g1: 0.075, g2: 0.003, c1: 0.06, c2: 0, c41: 0.3, c42: 0.06, bag: Infinity, carry: Infinity, boss: 0.5, r4: 1, r4g: 0.05, r4end: 1, r5: 0.95, r5end: 0.75, lopen: 20, lp0: 30, lp1: 0.002, lsk: 0.6, uq: 1, c131: 0.3, c132: 0.06, c133: 0.05, c13x: 1.05, healHalf: 3, stompTire: 0.68 };
  // Rule set. 1 = launch rules (Dec 2026, LG1 share codes). 2 = tower combos (LG2 codes).
  // 3 = today's challenge is played on a new map made from the date (LG3 codes); nothing else changes.
  // 4 = random lanterns (LG4). 5 = short waves that grow denser, wave twists, new shadows, a boss every 5 waves (LG5).
  // 6 = legends, myths and the first light: rare lanterns with a skill for the whole path (LG6).
  // 7 = lucky summons (LG7). 8 = the second summon of a run matches the first, so the first merge comes
  // in seconds, and now and then a summon is a sparkle (shiny) lantern, a look of its own to collect (LG8).
  // 9 = 1-1's last waves are gentler and every adventure stage starts with at least half the lights.
  //     Neither touches today's or this week's run, so those still make (and replay as) LG8 codes.
  // 10 = first flying shadows arrive in small mixed packs and the 1-5 difficulty step is smoother.
  // 12 = three later authored air/ground tactical gardens, frozen separately from rules 11.
  // 13 = wonder lanterns: twelve that each fight in their own way, from recipes drawn anew for every adventure.
  // Outside the numbers: in every run except today's and this week's, a Mender's heals fade and a giant's stomps wear off (roundsEnd), saved runs included.
  // A saved run or a share code keeps the rule set it was made with, so old results replay the same forever.
  var RULES = 3;
  // the rules a new adventure starts with (ui.js and tools/sim.js read this; saved adventures keep their own)
  var ADVENTURE_RULES = 13;
  var DT = 1 / 60;

  // ---------------------------------------------------------------- portable math
  // Share codes and replays must come out the same in every browser. Math.pow, Math.exp, Math.log,
  // Math.hypot and Math.atan2 may round differently from engine to engine, so the simulation uses
  // these instead: only + - * / and Math.sqrt, which IEEE 754 fixes exactly.
  var LN2_HI = 0.6931471803691238, LN2_LO = 1.9082149292705877e-10;
  function ipow(b, n) {
    var neg = n < 0, r = 1;
    if (neg) n = -n;
    while (n > 0) { if (n & 1) r *= b; n = Math.floor(n / 2); if (n) b *= b; }
    return neg ? 1 / r : r;
  }
  function dexp(x) {
    if (x !== x) return x;
    if (x > 709.78) return Infinity;
    if (x < -745.2) return 0;
    var k = Math.round(x / 0.6931471805599453), r = (x - k * LN2_HI) - k * LN2_LO;
    var t = 1, sum = 1;
    for (var i = 1; i <= 15; i++) { t = t * r / i; sum += t; }
    // 2^k in two halves so a big k doesn't overflow before the multiply
    var h = k >> 1;
    return sum * ipow(2, h) * ipow(2, k - h);
  }
  function dlog(x) {
    if (!(x > 0)) return x === 0 ? -Infinity : NaN;
    if (x === Infinity) return Infinity;
    var e = 0;
    while (x >= 1.4142135623730951) { x *= 0.5; e++; }
    while (x < 0.7071067811865476) { x *= 2; e--; }
    var s = (x - 1) / (x + 1), s2 = s * s, t = s, sum = 0;
    for (var i = 1; i <= 25; i += 2) { sum += t / i; t *= s2; }
    return 2 * sum + e * LN2_LO + e * LN2_HI;
  }
  function dpow(b, e) {
    if (e === 0) return 1;
    if (e === Math.floor(e) && Math.abs(e) < 1073741824) return ipow(b, e);
    if (e === 0.5) return Math.sqrt(b);
    if (b === 0) return e > 0 ? 0 : Infinity;
    return dexp(e * dlog(b));
  }
  function dhypot(x, y) { return Math.sqrt(x * x + y * y); }
  // only used to point a lantern at its target on screen; still kept portable
  function datan2(y, x) {
    if (x === 0 && y === 0) return 0;
    var ax = Math.abs(x), ay = Math.abs(y), swap = ay > ax, z = swap ? ax / ay : ay / ax, off = 0;
    if (z > 0.2679491924311227) { z = (z - 0.5773502691896257) / (1 + 0.5773502691896257 * z); off = 0.5235987755982988; }
    var z2 = z * z, t = z, sum = 0, sg = 1;
    for (var i = 1; i <= 31; i += 2) { sum += sg * t / i; t *= z2; sg = -sg; }
    var a = off + sum;
    if (swap) a = 1.5707963267948966 - a;
    if (x < 0) a = 3.141592653589793 - a;
    return y < 0 ? -a : a;
  }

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
  // how each lantern attacks (the six first lanterns keep their own code paths)
  var KIND = { spark: 'shot', mortar: 'arc', frost: 'pulse', needle: 'shot', lens: 'beam', hive: 'shot' };

  // ---------------------------------------------------------------- rules 4: lanterns come at random
  // A summon gives a random lantern (star 1) into the hand. Two of the same lantern and star become one
  // lantern a star higher, with no top star. Some pairs of different lanterns at the same star make a
  // special lantern (a recipe); specials merge and craft further. Each kind of lantern can be made
  // stronger with gold without end, and the garden's own growth (shards) carries between adventures.
  var SPECIALS = {
    ember: { name: '서리 불씨', role: '빠른 공격 · 맞으면 느려짐', air: true, ground: true, color: '#9fe3ff', target: 'first', kind: 'shot', shot: 'spark', look: 'spark', tint: '#8fd8ff',
      desc: '얼음 기운이 서린 불씨. 맞은 적이 잠깐 느려져요.',
      levels: [{ cost: 0, dmg: 13, rate: 0.44, range: 2.6, chill: 0.3 }, { cost: 0, dmg: 24, rate: 0.38, range: 2.8, chill: 0.35 }, { cost: 0, dmg: 44, rate: 0.32, range: 3.0, chill: 0.4 }] },
    meteor: { name: '별똥 포', role: '먼 범위 공격 · 지상만', air: false, ground: true, color: '#ffb070', target: 'first', kind: 'arc', look: 'mortar', tint: '#f4f1a8',
      desc: '저격탑의 눈으로 멀리 있는 무리에 별똥을 떨어뜨려요.',
      levels: [{ cost: 0, dmg: 50, rate: 1.7, range: 3.8, splash: 1.0 }, { cost: 0, dmg: 95, rate: 1.6, range: 4.1, splash: 1.1 }, { cost: 0, dmg: 175, rate: 1.45, range: 4.4, splash: 1.25 }] },
    prism: { name: '무지개 렌즈', role: '갑옷 무시 광선 · 긴 사거리', air: true, ground: true, color: '#e6b3ff', target: 'strong', kind: 'beam', look: 'lens', tint: '#d8a8ff',
      desc: '빛을 일곱 갈래로 모아 강한 적을 오래, 멀리서 비춰요.',
      levels: [{ cost: 0, dpsMin: 16, dpsMax: 100, ramp: 1.4, range: 3.4 }, { cost: 0, dpsMin: 28, dpsMax: 170, ramp: 1.3, range: 3.7 }, { cost: 0, dpsMin: 48, dpsMax: 300, ramp: 1.2, range: 4.0 }] },
    blizzard: { name: '눈보라 꽃', role: '강한 둔화 · 더 아프게', air: true, ground: true, color: '#cfefff', target: 'first', kind: 'pulse', look: 'frost', tint: '#c98b4f',
      desc: '도토리만 한 눈송이를 흩뿌려 주변 적을 크게 늦추고 약하게 만들어요.',
      levels: [{ cost: 0, dmg: 10, rate: 1.0, range: 2.3, slow: 0.45, slowDur: 1.8, brittle: 0.15 }, { cost: 0, dmg: 18, rate: 0.95, range: 2.5, slow: 0.5, slowDur: 1.9, brittle: 0.2 }, { cost: 0, dmg: 30, rate: 0.9, range: 2.8, slow: 0.55, slowDur: 2.0, brittle: 0.25 }] },
    swarm: { name: '벌떼 등불', role: '아주 빠른 공격 · 수입', air: true, ground: true, color: '#ffd84a', target: 'close', kind: 'shot', shot: 'hive', look: 'hive', tint: '#ffb347',
      desc: '불씨를 문 벌떼가 쉴 새 없이 쏘고, 웨이브마다 꿀도 조금 벌어요.',
      levels: [{ cost: 0, dmg: 9, rate: 0.3, range: 2.2, income: 10 }, { cost: 0, dmg: 17, rate: 0.27, range: 2.4, income: 18 }, { cost: 0, dmg: 30, rate: 0.24, range: 2.6, income: 30 }] },
    honeypot: { name: '햇살 꿀단지', role: '큰 수입 · 광선', air: true, ground: true, color: '#ffc83a', target: 'first', kind: 'beam', look: 'hive', tint: '#ffe066',
      desc: '햇살을 머금은 꿀단지. 웨이브마다 꿀을 많이 벌고 약한 광선도 쏴요.',
      levels: [{ cost: 0, dpsMin: 8, dpsMax: 50, ramp: 1.6, range: 2.6, income: 22 }, { cost: 0, dpsMin: 14, dpsMax: 90, ramp: 1.5, range: 2.8, income: 40 }, { cost: 0, dpsMin: 24, dpsMax: 160, ramp: 1.4, range: 3.0, income: 65 }] },
    sun: { name: '작은 해님', role: '아주 강한 광선 · 아주 긴 사거리', air: true, ground: true, color: '#ffef9a', target: 'strong', kind: 'beam', look: 'lens', tint: '#ff9a3c',
      desc: '정원에 뜬 작은 해. 어떤 갑옷도 녹이는 광선을 멀리까지 쏴요.',
      levels: [{ cost: 0, dpsMin: 40, dpsMax: 260, ramp: 1.0, range: 4.4 }, { cost: 0, dpsMin: 70, dpsMax: 450, ramp: 0.9, range: 4.7 }, { cost: 0, dpsMin: 120, dpsMax: 780, ramp: 0.8, range: 5.0 }] },
    aurora: { name: '오로라', role: '넓은 둔화 · 큰 약화', air: true, ground: true, color: '#9cffd8', target: 'first', kind: 'pulse', look: 'frost', tint: '#9cffd8',
      desc: '밤하늘의 커튼이 넓게 내려와 모든 적을 늦추고 아주 약하게 만들어요.',
      levels: [{ cost: 0, dmg: 30, rate: 0.8, range: 3.0, slow: 0.55, slowDur: 2.0, brittle: 0.3 }, { cost: 0, dmg: 55, rate: 0.75, range: 3.2, slow: 0.6, slowDur: 2.1, brittle: 0.35 }, { cost: 0, dmg: 95, rate: 0.7, range: 3.5, slow: 0.6, slowDur: 2.2, brittle: 0.4 }] }
  };
  var SPECIAL_ORDER = ['ember', 'meteor', 'prism', 'blizzard', 'swarm', 'honeypot', 'sun', 'aurora'];
  SPECIAL_ORDER.forEach(function (k) { var d = SPECIALS[k]; d.special = true; TOWERS[k] = d; KIND[k] = d.kind; });
  var RECIPES = [
    { id: 'r-ember', gate: 0, a: 'spark', b: 'frost', out: 'ember' },
    { id: 'r-meteor', gate: 0, a: 'mortar', b: 'needle', out: 'meteor' },
    { id: 'r-prism', gate: 5, a: 'lens', b: 'needle', out: 'prism' },
    { id: 'r-blizzard', gate: 5, a: 'frost', b: 'mortar', out: 'blizzard' },
    { id: 'r-swarm', gate: 0, a: 'spark', b: 'hive', out: 'swarm' },
    { id: 'r-honeypot', gate: 5, a: 'lens', b: 'hive', out: 'honeypot' },
    { id: 'r-sun', gate: 20, a: 'meteor', b: 'prism', out: 'sun' },
    { id: 'r-aurora', gate: 15, a: 'blizzard', b: 'ember', out: 'aurora' }
  ];
  var RECIPE_BY_ID = {}; RECIPES.forEach(function (r) { RECIPE_BY_ID[r.id] = r; SPECIALS[r.out].from = [r.a, r.b]; });
  // ---------------------------------------------------------------- rules 6: legends
  // Two specials of the right pair at three stars or more become a legend; two legends become a myth;
  // two myths become the first light. They also come, rarely, from a summon: the chance grows with
  // every summon that brought none. Each one has a skill that hits the whole path now and then, and
  // its own upgrades that never end (every 5th level changes how the skill looks and works).
  var LEGENDS = {
    storm: { tier: 1, skill: ['chain'], cd: 10, name: '천둥 사슴', role: '번개 사슬 · 빠른 공격', air: true, ground: true, color: '#bfe0ff', target: 'first', kind: 'shot', shot: 'spark', look: 'spark', tint: '#7fb8ff',
      desc: '뿔에서 번개가 튀는 사슴. 때때로 길 위의 적을 번개 사슬로 줄줄이 꿰어요.',
      levels: [{ cost: 0, dmg: 30, rate: 0.3, range: 3.0, multi: 1, sk: 90 }, { cost: 0, dmg: 56, rate: 0.27, range: 3.2, multi: 1, sk: 170 }, { cost: 0, dmg: 104, rate: 0.24, range: 3.4, multi: 1, sk: 320 }] },
    giant: { tier: 1, skill: ['stomp'], cd: 12, name: '이끼 거인', role: '땅 울림 · 밀어내기', air: false, ground: true, color: '#9fe0a0', target: 'first', kind: 'arc', look: 'mortar', tint: '#6fcf7f',
      desc: '정원을 지키는 큰 거인. 발을 구르면 적이 모두 뒤로 밀려나요.',
      levels: [{ cost: 0, dmg: 120, rate: 1.5, range: 3.8, splash: 1.3, sk: 110 }, { cost: 0, dmg: 225, rate: 1.4, range: 4.1, splash: 1.4, sk: 205 }, { cost: 0, dmg: 420, rate: 1.3, range: 4.4, splash: 1.5, sk: 385 }] },
    dawn: { tier: 1, skill: ['burst'], cd: 12, name: '새벽 왕관', role: '빛 폭발 · 더 아프게', air: true, ground: true, color: '#fff2a8', target: 'strong', kind: 'beam', look: 'lens', tint: '#ffd23c',
      desc: '해가 뜨는 순간을 담은 왕관. 빛을 터뜨려 화면의 모든 적을 태워요.',
      levels: [{ cost: 0, dpsMin: 60, dpsMax: 360, ramp: 1.0, range: 4.2, sk: 100 }, { cost: 0, dpsMin: 105, dpsMax: 640, ramp: 0.9, range: 4.5, sk: 190 }, { cost: 0, dpsMin: 190, dpsMax: 1150, ramp: 0.8, range: 4.8, sk: 360 }] },
    moon: { tier: 1, skill: ['time'], cd: 14, name: '달 시계', role: '시간 멈춤 · 큰 둔화', air: true, ground: true, color: '#d6c8ff', target: 'first', kind: 'pulse', look: 'frost', tint: '#b49cff',
      desc: '달빛으로 가는 시계. 바늘을 멈추면 모든 적이 아주 느려져요.',
      levels: [{ cost: 0, dmg: 60, rate: 0.8, range: 3.2, slow: 0.55, slowDur: 2.0, brittle: 0.3, sk: 70 }, { cost: 0, dmg: 110, rate: 0.75, range: 3.4, slow: 0.6, slowDur: 2.1, brittle: 0.35, sk: 130 }, { cost: 0, dmg: 200, rate: 0.7, range: 3.7, slow: 0.6, slowDur: 2.2, brittle: 0.4, sk: 245 }] },
    eclipse: { tier: 2, skill: ['chain', 'time'], cd: 11, name: '일식', role: '번개 사슬 · 시간 멈춤', air: true, ground: true, color: '#ff9ae6', target: 'strong', kind: 'beam', look: 'lens', tint: '#ff6fd1',
      desc: '해와 달이 겹친 순간. 시간을 멈추고 번개로 길 전체를 꿰어요.',
      levels: [{ cost: 0, dpsMin: 150, dpsMax: 900, ramp: 0.8, range: 4.6, sk: 260 }, { cost: 0, dpsMin: 270, dpsMax: 1600, ramp: 0.7, range: 4.9, sk: 480 }, { cost: 0, dpsMin: 480, dpsMax: 2900, ramp: 0.6, range: 5.2, sk: 900 }] },
    grove: { tier: 2, skill: ['burst', 'stomp'], cd: 11, name: '세계수', role: '빛 폭발 · 밀어내기', air: true, ground: true, color: '#9dffc8', target: 'first', kind: 'arc', look: 'mortar', tint: '#3fe08f',
      desc: '정원 한가운데 자라난 큰 나무. 뿌리로 땅을 울리고 잎으로 빛을 터뜨려요.',
      levels: [{ cost: 0, dmg: 380, rate: 1.3, range: 4.4, splash: 1.6, sk: 280 }, { cost: 0, dmg: 700, rate: 1.2, range: 4.7, splash: 1.7, sk: 520 }, { cost: 0, dmg: 1300, rate: 1.1, range: 5.0, splash: 1.8, sk: 970 }] },
    origin: { tier: 3, skill: ['chain', 'burst', 'time', 'stomp'], cd: 10, name: '첫 빛', role: '모든 힘 · 끝없는 빛', air: true, ground: true, color: '#ffffff', target: 'strong', kind: 'beam', look: 'lens', tint: '#ffffff',
      desc: '정원에 처음 켜졌던 빛. 번개, 빛, 시간, 땅이 한 번에 움직여요.',
      levels: [{ cost: 0, dpsMin: 500, dpsMax: 3000, ramp: 0.6, range: 5.2, sk: 800 }, { cost: 0, dpsMin: 900, dpsMax: 5400, ramp: 0.55, range: 5.5, sk: 1500 }, { cost: 0, dpsMin: 1600, dpsMax: 9600, ramp: 0.5, range: 5.8, sk: 2800 }] }
  };
  var LEGEND_ORDER = ['storm', 'giant', 'dawn', 'moon', 'eclipse', 'grove', 'origin'];
  // min: the stars both parts need (the legend keeps their stars)
  var LRECIPES = [
    { id: 'l-storm', a: 'ember', b: 'swarm', out: 'storm', min: 4 },
    { id: 'l-giant', a: 'meteor', b: 'blizzard', out: 'giant', min: 4 },
    { id: 'l-dawn', a: 'prism', b: 'honeypot', out: 'dawn', min: 4 },
    { id: 'l-moon', a: 'sun', b: 'aurora', out: 'moon', min: 4 },
    { id: 'l-eclipse', a: 'storm', b: 'moon', out: 'eclipse', min: 4 },
    { id: 'l-grove', a: 'dawn', b: 'giant', out: 'grove', min: 4 },
    { id: 'l-origin', a: 'eclipse', b: 'grove', out: 'origin', min: 4 }
  ];
  var LRECIPE_BY_ID = {};
  LEGEND_ORDER.forEach(function (k) { var d = LEGENDS[k]; d.special = true; d.legend = d.tier; TOWERS[k] = d; KIND[k] = d.kind; });
  LRECIPES.forEach(function (r) { LRECIPE_BY_ID[r.id] = r; LEGENDS[r.out].from = [r.a, r.b]; LEGENDS[r.out].recipe = r.id; });
  var LSKILL_ORDER = ['chain', 'burst', 'time', 'stomp'];
  var LEGEND_BOSS = 0.4;          // bosses take this share of a skill (a skill turns a wave, it does not end a boss)
  // legend upgrades: +12% power a level and 8% more at every 5th level, where the skill itself grows
  function lupLv(st, type) { return (st.lup && st.lup[type]) || 0; }
  function lupPow(L) { return (1 + 0.12 * L) * dpow(1.08, Math.floor(L / 5)); }
  function lupCost(st, type) { var l = lupLv(st, type); return Math.round(120 + 45 * l + 3 * l * l); }
  // what the skill is at this many milestones (m = floor(level / 5))
  function lskillAt(type, L) {
    var d = LEGENDS[type], m = Math.floor(L / 5);
    return {
      cd: Math.max(3, d.cd * dpow(0.93, m)),
      chain: 6 + 3 * m,                               // lightning targets
      brit: 0.3 + 0.03 * m, britT: 3 + 0.3 * m,        // light burst makes them hurt more
      echo: 1 + Math.floor(m / 2),                     // bursts in a row
      slow: 0.75, slowT: 3 + 0.5 * m,                  // time stop
      push: 1 + 0.5 * Math.sqrt(m)                     // stomp: tiles pushed back
    };
  }
  // a summon can bring a legend once the garden is past its first two chapters (or wave 20 of the endless)
  function legendOpen(st) { return st.rules >= 6 && ((st.chain || 0) >= TUNE.lopen || (st.endless && st.wave >= 20)); }
  // how full the legend gauge is: 0 until legends open, then it climbs with every summon and is full when a legend is certain
  function legendGauge(st) {
    if (!legendOpen(st)) return { open: false, fill: 0, chance: 0 };
    var full = TUNE.lp0 - 1 + 1 / (TUNE.lp1 * (1 + 0.02 * metaLuck(st)));
    return { open: true, fill: Math.max(0, Math.min(1, (st.lpity || 0) / full)), chance: legendChance(st) };
  }
  function legendChance(st) {
    var p = st.lpity || 0, l = metaLuck(st);
    return p < TUNE.lp0 ? 0 : Math.min(1, TUNE.lp1 * (p - TUNE.lp0 + 1) * (1 + 0.02 * l));
  }
  // ---------------------------------------------------------------- rules 13: wonder lanterns
  // Twelve lanterns that each change how the fight plays. Which two first lanterns make which wonder is
  // drawn anew for every adventure (st.rb); an adventure starts knowing three of them, one for every pair
  // of the six first kinds, and finds one more page after each stage (pick one of three).
  // Both parts need two stars or more, and the wonder takes the higher of the two. A wonder grows by
  // joining its twin, or by eating one of its own parts with the same stars.
  // sk: the skill's damage (grows with stars like everything else). cd: seconds between skills.
  var UNIQUES = {
    icejail: { cd: 6.5, name: '얼음 감옥', role: '꽁꽁 얼리기 · 깨지면 연쇄 폭발', air: true, ground: true, color: '#9fe6ff', target: 'first', kind: 'pulse', look: 'frost', tint: '#9fe6ff',
      desc: '둘레의 그림자를 통째로 얼려요. 언 채로 쓰러지면 산산이 깨지며 옆 그림자까지 함께 터져요.',
      levels: [{ cost: 0, dmg: 7.5, rate: 0.9, range: 2.4, slow: 0.25, slowDur: 1, sk: 29 }, { cost: 0, dmg: 14, rate: 0.9, range: 2.6, slow: 0.25, slowDur: 1, sk: 54 }, { cost: 0, dmg: 26, rate: 0.85, range: 2.8, slow: 0.3, slowDur: 1.1, sk: 101 }] },
    starfall: { cd: 6, name: '별똥비', role: '어디든 떨어지는 별', air: true, ground: true, color: '#ffb8f0', target: 'first', kind: 'arc', look: 'mortar', tint: '#ffb8f0',
      desc: '그림자가 가장 많이 몰린 곳을 찾아 별을 우수수 떨어뜨려요. 거리는 상관없어요.',
      levels: [{ cost: 0, dmg: 16, rate: 1.5, range: 3.0, splash: 0.8, sk: 34 }, { cost: 0, dmg: 30, rate: 1.45, range: 3.2, splash: 0.85, sk: 64 }, { cost: 0, dmg: 56, rate: 1.4, range: 3.4, splash: 0.9, sk: 120 }] },
    rainbow: { cd: 0, name: '무지개 다리', role: '튕길수록 세지는 빛', air: true, ground: true, color: '#d9a8ff', target: 'first', kind: 'shot', shot: 'spark', look: 'lens', tint: '#d9a8ff',
      desc: '빛 한 줄기가 그림자 사이를 튕겨 다녀요. 튕길 때마다 더 아파져서 떼로 올수록 신나요.',
      levels: [{ cost: 0, dmg: 10, rate: 0.95, range: 3.0, bow: 5 }, { cost: 0, dmg: 19, rate: 0.9, range: 3.2, bow: 6 }, { cost: 0, dmg: 35, rate: 0.85, range: 3.4, bow: 7 }] },
    beequeen: { cd: 0, name: '여왕벌', role: '쓰러질 때마다 벌이 늘어요', air: true, ground: true, color: '#ffd23c', target: 'close', kind: 'shot', shot: 'hive', look: 'hive', tint: '#ffd23c',
      desc: '정원 어디서든 그림자가 쓰러지면 새 벌이 태어나 다음 그림자를 쫓아가요. 모인 벌은 다음 웨이브까지 기다려요.',
      levels: [{ cost: 0, dmg: 8, rate: 0.8, range: 2.4, sk: 9, bees: 8 }, { cost: 0, dmg: 15, rate: 0.75, range: 2.6, sk: 17, bees: 10 }, { cost: 0, dmg: 28, rate: 0.7, range: 2.8, sk: 32, bees: 12 }] },
    honey: { cd: 0, name: '황금 꿀단지', role: '금화 두 배 · 잭팟', air: true, ground: true, color: '#ffb52e', target: 'first', kind: 'beam', look: 'hive', tint: '#ffb52e',
      desc: '둘레에서 쓰러진 그림자가 금화를 두 배로 떨어뜨려요. 열둘이 모이면 단지가 터지며 금화가 쏟아져요.',
      levels: [{ cost: 0, dpsMin: 8, dpsMax: 34, ramp: 1.4, range: 2.8, sk: 40 }, { cost: 0, dpsMin: 15, dpsMax: 64, ramp: 1.4, range: 3.0, sk: 75 }, { cost: 0, dpsMin: 28, dpsMax: 120, ramp: 1.3, range: 3.2, sk: 140 }] },
    bigsun: { cd: 0, name: '한낮의 해님', role: '끝까지 뜨거워지는 광선 · 보스 사냥', air: true, ground: true, color: '#ffe06a', target: 'strong', kind: 'beam', look: 'lens', tint: '#ff9a3c',
      desc: '정원 어디에 있든 가장 센 그림자를 비춰요. 오래 비출수록 끝없이 뜨거워져서 보스가 녹아내려요.',
      levels: [{ cost: 0, dpsMin: 28, dpsMax: 60, ramp: 1.5, range: 40, heat: 0.22 }, { cost: 0, dpsMin: 52, dpsMax: 112, ramp: 1.5, range: 40, heat: 0.24 }, { cost: 0, dpsMin: 96, dpsMax: 208, ramp: 1.4, range: 40, heat: 0.26 }] },
    goblin: { cd: 7, name: '도깨비불', role: '길을 거슬러 달리는 불', air: true, ground: true, color: '#7dffb0', target: 'first', kind: 'shot', shot: 'spark', look: 'spark', tint: '#7dffb0',
      desc: '파란 불덩이가 길 끝에서 거꾸로 달려 나가요. 마주친 그림자를 모두 태우고 뒤로 밀어내요.',
      levels: [{ cost: 0, dmg: 8, rate: 0.6, range: 2.5, sk: 22 }, { cost: 0, dmg: 15, rate: 0.55, range: 2.7, sk: 41 }, { cost: 0, dmg: 28, rate: 0.5, range: 2.9, sk: 76 }] },
    whirl: { cd: 7.5, name: '소용돌이', role: '한곳으로 끌어모으기', air: true, ground: true, color: '#6fb8ff', target: 'first', kind: 'pulse', look: 'frost', tint: '#6fb8ff',
      desc: '둘레의 그림자를 맨 뒤쪽 한 점으로 빨아들여요. 한데 뭉친 그림자는 잠깐 훨씬 더 아프게 맞아요.',
      levels: [{ cost: 0, dmg: 6, rate: 1.0, range: 2.6, slow: 0.2, slowDur: 1, sk: 27 }, { cost: 0, dmg: 11, rate: 0.95, range: 2.8, slow: 0.2, slowDur: 1, sk: 50 }, { cost: 0, dmg: 20, rate: 0.9, range: 3.0, slow: 0.25, slowDur: 1, sk: 93 }] },
    bell: { cd: 9, name: '메아리 종', role: '옆 등불을 두 배로 바쁘게', air: true, ground: true, color: '#ffcf8a', target: 'first', kind: 'pulse', look: 'spark', tint: '#ffcf8a',
      desc: '맞닿은 여덟 칸의 등불이 훨씬 빨라져요. 종이 울리면 옆 등불의 기술이 곧바로 준비돼요.',
      levels: [{ cost: 0, dmg: 11, rate: 1.1, range: 2.2, slow: 0.1, slowDur: 0.6, haste: 0.3 }, { cost: 0, dmg: 20, rate: 1.1, range: 2.3, slow: 0.1, slowDur: 0.6, haste: 0.4 }, { cost: 0, dmg: 36, rate: 1.0, range: 2.4, slow: 0.1, slowDur: 0.6, haste: 0.5 }] },
    reaper: { cd: 0, name: '그믐달 낫', role: '거두기 · 거둘수록 영원히 세져요', air: true, ground: true, color: '#c9a2ff', target: 'last', kind: 'shot', shot: 'needle', look: 'needle', tint: '#c9a2ff',
      desc: '약해진 그림자를 단번에 거둬요. 열을 거둘 때마다 영원히 더 세져서 이 판의 주인공으로 자라요.',
      levels: [{ cost: 0, dmg: 26, rate: 1.0, range: 2.8, reap: 0.16 }, { cost: 0, dmg: 49, rate: 0.95, range: 3.0, reap: 0.18 }, { cost: 0, dmg: 91, rate: 0.9, range: 3.2, reap: 0.2 }] },
    fox: { cd: 0, name: '행운 여우', role: '웨이브마다 등불 선물 · 대박 한 방', air: true, ground: true, color: '#ff9f5c', target: 'first', kind: 'shot', shot: 'spark', look: 'spark', tint: '#ff9f5c',
      desc: '웨이브를 막을 때마다 등불 하나를 물어 와요. 일곱 번째 공격은 언제나 열 배로 아파요.',
      levels: [{ cost: 0, dmg: 11, rate: 0.55, range: 2.7 }, { cost: 0, dmg: 20, rate: 0.5, range: 2.9 }, { cost: 0, dmg: 37, rate: 0.46, range: 3.1 }] },
    thorn: { cd: 2.1, name: '가시덩굴', role: '길에 가시를 심어요', air: true, ground: true, color: '#9be36a', target: 'first', kind: 'shot', shot: 'needle', look: 'needle', tint: '#9be36a',
      desc: '쉬는 동안에도 길 위에 가시를 심어 둬요. 밟은 그림자는 크게 다치고 잠깐 발이 묶여요.',
      levels: [{ cost: 0, dmg: 12, rate: 0.9, range: 2.6, sk: 58, traps: 8 }, { cost: 0, dmg: 22, rate: 0.85, range: 2.8, sk: 109, traps: 10 }, { cost: 0, dmg: 40, rate: 0.8, range: 3.0, sk: 201, traps: 12 }] }
  };
  var UNIQUE_ORDER = ['starfall', 'beequeen', 'icejail', 'goblin', 'rainbow', 'thorn', 'honey', 'bigsun', 'whirl', 'reaper', 'fox', 'bell'];
  UNIQUE_ORDER.forEach(function (k) { var d = UNIQUES[k]; d.special = true; d.uniq = true; d.from = []; TOWERS[k] = d; KIND[k] = d.kind; });
  var UNIQUE_MIN = 2, LEGEND_MIN = 6;
  // the ones that hurt by themselves: an adventure's first pages always hold at least two of these
  var UNIQUE_HIT = ['starfall', 'beequeen', 'goblin', 'rainbow', 'thorn', 'bigsun', 'reaper'];
  function shuffled(list, dice) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand(dice) * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  // every adventure's own recipes: pages[0..2] are known from the start and use each first kind once
  function drawRecipes(seed, first) {
    var dice = { rng: hashSeed('pages:' + seed) }, k = shuffled(TOWER_ORDER, dice), u = shuffled(UNIQUE_ORDER, dice);
    if (first) { k = ['spark', 'frost', 'mortar', 'needle', 'hive', 'lens']; u = ['starfall', 'beequeen', 'icejail'].concat(u.filter(function (x) { return ['starfall', 'beequeen', 'icejail'].indexOf(x) < 0; })); }
    else for (var g = 0; g < 9 && u.slice(0, 3).filter(function (x) { return UNIQUE_HIT.indexOf(x) >= 0; }).length < 2; g++) u.push(u.shift());
    var pairs = [[k[0], k[1]], [k[2], k[3]], [k[4], k[5]]], rest = [];
    for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) if (!(i % 2 === 0 && j === i + 1)) rest.push([k[i], k[j]]);
    pairs = pairs.concat(shuffled(rest, dice));
    return u.map(function (t, n) { return { a: pairs[n][0], b: pairs[n][1], out: t, on: n < 3 ? 1 : 0 }; });
  }
  function recipe13(st, out) { for (var i = 0; i < (st.rb || []).length; i++) if (st.rb[i].out === out) return st.rb[i]; return null; }
  function knownRecipes(st) { return (st.rb || []).filter(function (r) { return r.on; }); }
  // three pages to pick from: new recipes first, then a stronger copy of one already known
  function drawPages(st) {
    var dice = { rng: hashSeed('offer:' + st.srng + ':' + st.chain + (st.morePages ? '+' + st.morePages : '')) }, unknown = shuffled(st.rb.filter(function (r) { return !r.on; }), dice), known = shuffled(knownRecipes(st), dice);
    st.pages = unknown.slice(0, 3).map(function (r) { return { t: r.out }; });
    while (st.pages.length < 3 && known.length) st.pages.push({ t: known.shift().out, up: 1 });
  }
  function takePage(st, i) {
    var p = st.pages && st.pages[i];
    if (!p) return { ok: false };
    if (p.up) { if (!st.ub) st.ub = {}; st.ub[p.t] = (st.ub[p.t] || 0) + 1; } else {
      // a new page comes with one of its two parts (the one the garden has less of), so the wonder is close at once
      var r = recipe13(st, p.t), best = 1, n = {}; r.on = 1;
      st.towers.concat(st.hand.map(function (h) { return { type: h.t, g: h.g }; })).forEach(function (x) { if (!TOWERS[x.type].special) { best = Math.max(best, x.g); if (x.g >= UNIQUE_MIN) n[x.type] = (n[x.type] || 0) + 1; } });
      p.gift = (n[r.a] || 0) <= (n[r.b] || 0) ? r.a : r.b; p.g = Math.max(UNIQUE_MIN, best - 2);
      st.hand.push({ t: p.gift, g: p.g, s: 0 });
    }
    st.pages = null; st.pv++;
    if (st.morePages) { st.morePages--; drawPages(st); }   // a head start still shows the pages of the stages it passed
    logMove(st, ['g', i]);
    emit(st, { k: 'page', type: p.t, up: !!p.up, gift: p.gift || null, g: p.g || 0 });
    return { ok: true, type: p.t, up: !!p.up, gift: p.gift || null, g: p.g || 0 };
  }
  function pageBoost(st, type) { return 1 + 0.4 * ((st.ub && st.ub[type]) || 0); }
  // which legend two different wonders become this adventure, and which myth two legends become
  function legend13(st, a, b) {
    var x = a < b ? a : b, y = a < b ? b : a;
    return LEGEND_ORDER[hashSeed('legend:' + (st.rseed || 0) + ':' + x + ':' + y) % 4];
  }
  function mergeResult13(a, b, st) {
    var da = TOWERS[a.t], db = TOWERS[b.t], hi = Math.max(a.g, b.g), lo = Math.min(a.g, b.g);
    if (a.t === b.t) return a.g === b.g ? { t: a.t, g: a.g + 1, merge: true } : null;
    if (!da.special && !db.special) {
      if (lo < UNIQUE_MIN) return null;
      for (var i = 0; i < st.rb.length; i++) {
        var r = st.rb[i];
        if (r.on && ((r.a === a.t && r.b === b.t) || (r.a === b.t && r.b === a.t))) return { t: r.out, g: hi, recipe: 'u-' + r.out, uniq: true };
      }
      return null;
    }
    // a wonder eats one of its own parts
    if (da.uniq !== db.uniq && !da.legend && !db.legend) {
      var u = da.uniq ? a : b, p = da.uniq ? b : a, q = recipe13(st, u.t);
      return q && (q.a === p.t || q.b === p.t) && p.g === u.g ? { t: u.t, g: u.g + 1, merge: true, fed: true } : null;
    }
    if (da.uniq && db.uniq) return lo >= (TUNE.lmin || LEGEND_MIN) ? { t: legend13(st, a.t, b.t), g: hi, recipe: 'l-any', legend: 1 } : null;
    if (da.legend && db.legend && da.legend === db.legend) {
      if (lo < (TUNE.lmin || LEGEND_MIN) + 2 * da.legend) return null;
      if (da.legend === 1) return { t: a.t === 'storm' || b.t === 'storm' ? 'eclipse' : 'grove', g: hi, recipe: 'l-any', legend: 2 };
      if (da.legend === 2) return { t: 'origin', g: hi, recipe: 'l-any', legend: 3 };
    }
    return null;
  }
  var GRADE_MUL = 2.2;            // power per star past the third

  // Upgrades per kind never end. Every level is +12% power; every 5th level is a milestone that opens a
  // new ability (to Lv30), then +10% more power each; every 10th level offers a pick of 3; every 50th
  // level is a star title (power x1.5). Sometimes an upgrade is a great success (+2 levels).
  var KUP_ABIL = {
    spark: [['불꽃 튀김', '15% 확률로 3배 피해', { crit: 0.15 }], ['두 갈래 불씨', '적 2마리를 함께 쏴요', { multi: 1 }], ['빠른 심지', '공격 속도 +20%', { rate: 1.2 }], ['그을림', '맞은 적이 10% 더 아프게 맞아요', { brit: 0.1 }], ['세 갈래 불씨', '적 3마리를 함께 쏴요', { multi: 2 }], ['불꽃 폭풍', '30% 확률로 3배 피해', { crit: 0.3 }]],
    mortar: [['큰 도토리', '터지는 범위 +20%', { splash: 1.2 }], ['금 가는 껍질', '맞은 적이 15% 더 아프게 맞아요', { brit: 0.15 }], ['무거운 도토리', '피해 +25%', { dmg: 1.25 }], ['높은 포대', '사거리 +0.6', { range: 0.6 }], ['도토리 비', '터지는 범위 +30%', { splash: 1.3 }], ['명중', '20% 확률로 3배 피해', { crit: 0.2 }]],
    frost: [['긴 겨울', '둔화가 0.5초 더 가요', { slowDur: 0.5 }], ['얼음 금', '맞은 적이 10% 더 아프게 맞아요', { brittle: 0.1 }], ['찬 바람', '범위 +0.4', { range: 0.4 }], ['한파', '둔화 +10%', { slow: 0.1 }], ['얼음 가시', '피해 2배', { dmg: 2 }], ['깨지는 얼음', '15% 더 아프게 맞아요', { brittle: 0.15 }]],
    needle: [['껍질 뚫기', '갑옷을 무시해요', { pierce: 1 }], ['급소', '25% 확률로 3배 피해', { crit: 0.25 }], ['먼 시야', '사거리 +0.8', { range: 0.8 }], ['새 사냥', '나는 적에게 3배', { airMul: 3 }], ['쌍 바늘', '적 2마리를 함께 쏴요', { multi: 1 }], ['한 방', '40% 확률로 3배 피해', { crit: 0.4 }]],
    lens: [['빠른 달굼', '40% 더 빨리 뜨거워져요', { ramp: 0.6 }], ['넓은 렌즈', '사거리 +0.4', { range: 0.4 }], ['눈부심', '비춘 적이 20% 느려져요', { chill: 0.2 }], ['식지 않는 빛', '처음부터 반쯤 뜨거워요', { warm: 0.5 }], ['큰 렌즈', '사거리 +0.5', { range: 0.5 }], ['녹이는 빛', '비춘 적이 20% 더 아프게 맞아요', { brit: 0.2 }]],
    hive: [['부지런한 벌', '수입 +30%', { income: 1.3 }], ['날쌘 벌', '공격 속도 +30%', { rate: 1.3 }], ['꽃밭', '수입 +40%', { income: 1.4 }], ['벌떼', '적 3마리를 함께 쏴요', { multi: 2 }], ['꿀 창고', '수입 +50%', { income: 1.5 }], ['넓은 꽃길', '사거리 +0.6', { range: 0.6 }]]
  };
  var KUP_BRANCH = [['넓게', '사거리 +0.3', { range: 0.3 }], ['빠르게', '공격 속도 +15%', { rate: 1.15 }], ['강하게', '피해 +30%', { dmg: 1.3 }]];
  var KUP_TITLES = ['', '빛나는', '눈부신', '전설의'];
  // power from a kind's level (not counting abilities)
  function kupPow(L) { return (1 + 0.12 * L) * dpow(1.1, Math.max(0, Math.floor((L - 30) / 5))) * dpow(1.5, Math.floor(L / 50)); }
  function kupStar(L) { return Math.floor(L / 50); }
  function kupTitle(L) { var s = kupStar(L); return s ? '★' + s + ' ' : KUP_TITLES[Math.min(3, Math.floor(L / 10))]; }
  // the milestone this level reached (5, 10, ...), or 0
  function kupMilestone(L) { return L > 0 && L % 5 === 0 ? L : 0; }
  function nextMilestone(L) { return (Math.floor(L / 5) + 1) * 5; }
  function applyMod(o, m) {
    for (var k in m) {
      var v = m[k];
      if (k === 'dmg') { if (o.dmg != null) o.dmg *= v; if (o.dpsMax != null) { o.dpsMin *= v; o.dpsMax *= v; } }
      else if (k === 'rate') { if (o.rate) o.rate /= v; }
      else if (k === 'range') o.range += v;
      else if (k === 'splash') { if (o.splash) o.splash *= v; }
      else if (k === 'income') { if (o.income) o.income = Math.round(o.income * v); }
      else if (k === 'ramp') { if (o.ramp) o.ramp *= v; }
      else if (k === 'slow') { if (o.slow != null) o.slow = Math.min(0.75, o.slow + v); }
      else if (k === 'slowDur') { if (o.slowDur) o.slowDur += v; }
      else if (k === 'brittle') { if (o.slow != null) o.brittle = (o.brittle || 0) + v; }
      else if (k === 'crit' || k === 'chill' || k === 'brit' || k === 'warm') o[k] = Math.max(o[k] || 0, v);
      else if (k === 'multi') o.multi = Math.max(o.multi || 0, v);
      else if (k === 'pierce') o.pierce = 1;
      else if (k === 'airMul') o.airMul = Math.max(o.airMul || 1, v);
    }
  }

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
    lord:   { name: '어둠군주', hp: 1400, speed: 0.42, armor: 6, bounty: 200, leak: 10, r: 0.54, gap: 5, boss: true, slowCap: 0.3, summon: 'blot', summonN: 2, summonCd: 5, desc: '보스 — 졸개를 부르고 둔화에 강해요' },
    // rules 5 only: they come in later waves in place of their older cousins
    wisp:   { name: '떠돌이불', hp: 22, speed: 1.9, armor: 0, bounty: 6, leak: 1, r: 0.21, gap: 0.5, flying: true, slowCap: 0, desc: '빠르게 날아오고 느려지지 않아요' },
    guard:  { name: '방패벌레', hp: 55, speed: 0.8, armor: 0, bounty: 8, leak: 1, r: 0.3, gap: 1.0, shield: 0.9, desc: '방패가 먼저 막아요. 잠깐 안 맞으면 방패가 다시 차요' }
  };
  var CODE = { b: 'blot', d: 'dart', s: 'shell', m: 'moth', p: 'split', h: 'mender', X: 'brute', L: 'lord', w: 'wisp', g: 'guard' };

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
  function buildGeo(m, rules) {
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
        var len = dhypot(b.x - a.x, b.y - a.y);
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
    // Flyers go straight from the gate to the garden heart. Where the gate is at the side (1-10, 2-6, 2-8 ...) that was 8 tiles along
    // the edge, out of reach of half the garden, so they come in over the top corner of the same side: 13 or 14 tiles, as elsewhere.
    var flyStarts = paths.map(function (p) {
      var s = p.pts[0];
      return rules >= 13 && s.y > 0 && goal.y > ROWS / 2 && dhypot(goal.x - s.x, goal.y - s.y) < 13 ? { x: s.x < COLS / 2 ? 0.5 : COLS - 0.5, y: -0.5 } : s;
    });
    return { grid: grid, paths: paths, goal: goal, flyStarts: flyStarts };
  }
  function geoKey(mapIdx, rules) { return String(mapIdx) + (rules >= 13 ? ":sky13" : rules >= 12 ? ":terrain12" : rules >= 11 ? ":terrain11" : ""); }
  function mapGeo(mapIdx, rules) {
    var key = geoKey(mapIdx, rules);
    if (geoCache[key]) return geoCache[key];
    return (geoCache[key] = buildGeo(getMap(mapIdx, rules), rules));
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

  function isBuildable(mapIdx, x, y, rules) {
    if (!(x >= 0 && y >= 0 && x < COLS && y < ROWS) || x % 1 || y % 1) return false;
    var c = mapGeo(mapIdx, rules).grid[y][x];
    return c === '.' || c === 'F' || c === 'H' || c === 'S';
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
    var f = dpow(len / 30, 0.5) * dpow(s.near / 52, 0.3);
    return Math.round(1.5 * Math.max(0.85, Math.min(1.2, f)) * 100) / 100;
  }
  // ---------------------------------------------------------------- campaign stages
  // 6 chapters x 10 stages. In chapters 1-5 the first stage is the hand-made map of the same name
  // (its id stays the number 0-4, so old saves keep their stars and towers). The other stages are
  // made from their id ('s<chapter>-<stage>') with the same map maker as today's challenge, so they
  // are the same on every device and never change (a test freezes every stage).
  var CHAPTERS = [
    { name: '이끼 숲', sub: '첫 번째 밤', theme: 0, hp: 1.45, gold: 210, pool: 'bds', mid: '', boss: 'X1' },
    { name: '버섯 고개', sub: '날개 달린 그림자', theme: 1, hp: 1.7, gold: 230, pool: 'bdsmp', mid: 'X1', boss: 'X1 p4' },
    { name: '개울 마을', sub: '두 갈래 물길', theme: 2, hp: 1.8, gold: 250, pool: 'bdsmph', mid: 'X1', boss: 'X2 h3' },
    { name: '반딧불 늪', sub: '깊어지는 밤', theme: 3, hp: 1.9, gold: 270, pool: 'bdsmph', mid: 'X1', boss: 'L1' },
    { name: '어둠의 문', sub: '어둠군주의 땅', theme: 4, hp: 1.6, gold: 300, pool: 'bdsmph', mid: 'X2', boss: 'L1 X1' },
    { name: '새벽 언덕', sub: '아침이 오기 전', theme: -1, hp: 1.7, gold: 320, pool: 'bdsmph', mid: 'L1', boss: 'L2' }
  ];
  var STAGE_N = 10;
  // shadow HP for each made stage, found once with tools/calibrate-stages.js (the good bot wins 8 of 8,
  // the casual bot most tries). Frozen here so a stage never gets harder after people have played it.
  var STAGE_HP = {
    's1-2': 1.31, 's1-3': 1.78, 's1-4': 1.52, 's1-5': 1.87, 's1-6': 1.61, 's1-7': 1.42, 's1-8': 1.53, 's1-9': 1.73, 's1-10': 2,
    's2-2': 1.58, 's2-3': 1.82, 's2-4': 1.82, 's2-5': 1.69, 's2-6': 1.83, 's2-7': 2.09, 's2-8': 1.88, 's2-9': 1.86, 's2-10': 1.88,
    's3-2': 1.5, 's3-3': 1.56, 's3-4': 2, 's3-5': 1.88, 's3-6': 2.06, 's3-7': 1.75, 's3-8': 2.22, 's3-9': 1.79, 's3-10': 2.12,
    's4-2': 1.61, 's4-3': 2.12, 's4-4': 1.8, 's4-5': 1.52, 's4-6': 2.12, 's4-7': 1.88, 's4-8': 2.27, 's4-9': 1.85, 's4-10': 2.43,
    's5-2': 1.38, 's5-3': 1.48, 's5-4': 2.02, 's5-5': 1.55, 's5-6': 2.05, 's5-7': 1.55, 's5-8': 1.96, 's5-9': 1.91, 's5-10': 2.02,
    's6-1': 1.8, 's6-2': 1.68, 's6-3': 1.48, 's6-4': 2.14, 's6-5': 1.69, 's6-6': 2.14, 's6-7': 2.09, 's6-8': 2.12, 's6-9': 1.85,
    's6-10': 1.21
  };
  var STAGE_WORDS = { single: ['굽이길', '산책길', '언덕길', '샛길'], long: ['구불길', '미로길', '먼 길'], fork: ['갈림길', '두 갈래 길'] };
  var STAGES = [];
  CHAPTERS.forEach(function (ch, ci) {
    for (var k = 1; k <= STAGE_N; k++) STAGES.push(k === 1 && ci < MAPS.length ? ci : 's' + (ci + 1) + '-' + k);
  });
  // Past the sixth chapter the night goes on: chapters 7, 8, ... are made the same way and never end.
  var MAX_CHAPTER = 1e12;          // no end in practice
  function chapterDef(c) {
    if (c <= CHAPTERS.length) return CHAPTERS[c - 1];
    var k = c - CHAPTERS.length;
    return { name: '별빛 너머 ' + k, sub: '끝없는 밤', theme: -1, hp: 1.7, gold: 320, pool: 'bdsmph', mid: 'L1', boss: 'L' + Math.min(4, 1 + Math.floor(k / 3)) + ' X' + Math.min(3, 1 + Math.floor(k / 4)), endless: true };
  }
  function stageIndex(id) {
    if (typeof id === 'number') return id >= 0 && id < MAPS.length && id === Math.floor(id) ? id * STAGE_N : -1;
    var mm = /^s(\d{1,13})-(\d{1,2})$/.exec(String(id));
    if (!mm) return -1;
    var c = +mm[1], k = +mm[2];
    if (c < 1 || c > MAX_CHAPTER || k < 1 || k > STAGE_N || String(c) !== mm[1] || String(k) !== mm[2]) return -1;
    if (k === 1 && c <= MAPS.length) return -1;   // the first stage of chapters 1-5 is a hand-made map
    return (c - 1) * STAGE_N + k - 1;
  }
  function stageAt(i) {
    if (i < 0) return null;
    if (i < STAGES.length) return STAGES[i];
    return 's' + (Math.floor(i / STAGE_N) + 1) + '-' + (i % STAGE_N + 1);
  }
  // { chapter, n: 1-10, index } or null for maps outside the campaign (today's map)
  function stageOf(id) {
    var i = stageIndex(id);
    return i < 0 ? null : { chapter: Math.floor(i / STAGE_N) + 1, n: i % STAGE_N + 1, index: i, endless: i >= STAGES.length };
  }
  function chapterTowers(c) {
    if (c > MAPS.length) c = MAPS.length;
    var m = MAPS[Math.min(c, MAPS.length) - 1], t = m.towers.slice();
    if (m.unlock) t.push(m.unlock);
    return TOWER_ORDER.filter(function (x) { return t.indexOf(x) >= 0; });
  }
  var UNIT = { b: 1, d: 0.8, s: 2.4, m: 1.2, p: 2, h: 3 };
  function stageWaves(st, c, k) {
    var ch = chapterDef(c), pool = ch.pool.split(''), n = 5 + Math.ceil(k / 2) + Math.floor((Math.min(c, 9) - 1) / 2), out = [];
    for (var i = 1; i <= n; i++) {
      var budget = (6 + 2.3 * i) * (1 + 0.12 * (c - 1)) * (1 + 0.03 * (k - 2));
      var groups = i <= 2 ? 1 : i >= n - 1 ? 3 : 2, used = {}, toks = [];
      // the first two waves of a stage stay light: no armour, splitters or healers
      var pool2 = i <= 2 ? pool.filter(function (t) { return t === 'b' || t === 'd' || t === 'm'; }) : pool;
      for (var g = 0; g < groups; g++) {
        var t = pickOf(st, pool2), guard = 0;
        while (used[t] && guard++ < 8) t = pickOf(st, pool2);
        if (used[t]) continue;
        used[t] = 1;
        toks.push(t + Math.max(2, Math.round(budget / groups / UNIT[t])));
      }
      if (i === n && k === STAGE_N && ch.boss) toks = [ch.boss].concat(toks.slice(0, 2));
      else if (i === n && k === 5 && ch.mid) toks = [ch.mid].concat(toks.slice(0, 2));
      out.push(toks.join(' '));
    }
    return out;
  }
  function genStage(id) {
    var mm = /^s(\d{1,13})-(\d{1,2})$/.exec(id), c = +mm[1], k = +mm[2], ch = chapterDef(c);
    var st = { rng: hashSeed('stage:' + id) }, m = null, stats = null, tries = 0;
    for (; tries < 60; tries++) {
      var lay = genLayout(st);
      if (!lay) continue;
      var theme = ch.theme >= 0 ? GEN_THEMES[ch.theme] : pickOf(st, GEN_THEMES);
      m = { paths: lay.paths, deco: genDeco(st, lay.paths, theme, lay.goal), theme: theme };
      stats = genStats(m);
      if (genOk(m, stats)) break;
      m = null;
    }
    if (!m) { // not expected: the stage test checks every stage passes
      m = { paths: [[[1, -1], [1, 3], [7, 3], [7, 7], [1, 7], [1, 11], [4, 11], [4, 12]]], deco: [], theme: GEN_THEMES[0] };
      stats = genStats(m);
    }
    var long = Math.max.apply(null, stats.lens);
    var kind = m.paths.length > 1 ? 'fork' : long >= 36 ? 'long' : 'single';
    var ws = { rng: hashSeed('stage-waves:' + id) };
    return {
      id: id, name: m.theme.name + ' ' + pickOf(st, STAGE_WORDS[kind]), sub: k === STAGE_N ? '챕터 보스' : k === 5 && ch.mid ? '중간 보스' : ch.name,
      gen: true, stage: true, chapter: c, n: k, tint: m.theme.tint, theme: m.theme.id,
      gold: ch.gold, lives: 20, hpMul: STAGE_HP[id] || Math.round(ch.hp * genHp(stats) / 1.5 * (1 + 0.025 * (k - 2)) * (ch.endless ? Math.min(1e250, dpow(1.22, c - CHAPTERS.length)) : 1) * 100) / 100,
      endlessCh: !!ch.endless,
      unlock: null, towers: chapterTowers(c), paths: m.paths, deco: m.deco, waves: stageWaves(ws, c, k), stats: stats, tries: tries
    };
  }
  // a stage is open when the one before it is cleared, or a later one already is
  // (saves from before the chapters keep every map they had). cleared: the save's cleared object.
  function stageOpen(cleared, id) {
    var i = stageIndex(id), far = -1;
    if (i < 0) return false;
    if (i === 0 || cleared[stageAt(i - 1)]) return true;
    if (i >= STAGES.length) return false;
    STAGES.forEach(function (sid, j) { if (cleared[sid]) far = j; });
    return i <= far;
  }
  function nextStage(id) {
    var i = stageIndex(id);
    return i >= 0 && i + 1 < MAX_CHAPTER * STAGE_N ? stageAt(i + 1) : null;
  }
  var genCache = {}, genKeys = [];
  // map id: a number for the campaign maps, 'gYYYYMMDD' for a day's generated map
  function legacyMap(id) {
    if (typeof id === 'number') return MAPS[id];
    if (/^s\d{1,13}-\d{1,2}$/.test(String(id))) {
      if (stageIndex(id) < 0) return undefined;
      if (!genCache[id]) { genKeys.push(id); if (genKeys.length > 300) delete genCache[genKeys.shift()]; genCache[id] = genStage(id); }
      return genCache[id];
    }
    var k = /^g(\d{8})$/.exec(String(id));
    if (!k || !validDayKey(k[1])) return undefined;
    return genCache[id] || (genCache[id] = genMap(+k[1]));
  }

  // Rules 11: three authored tactical gardens. IDs and campaign progression stay the
  // same; rules <=10 and every daily/weekly keep their original geometry forever.
  var TACTICAL = [
    { name: '전망대 굽잇길', en: 'Lookout Bend', sub: '긴 사거리로 두 굽이를 함께 지켜요', enSub: 'Cover two bends from a lookout',
      paths: [[[1,-1],[1,3],[7,3],[7,7],[1,7],[1,11],[4,11],[4,12]]],
      tiles: [[4,5,'H'],[5,9,'H'],[6,6,'S'],[3,10,'S']],
      hint: '▲ 전망대: 사거리 +20%, 피해 -10%. 두 굽이를 함께 덮어 보세요.', enHint: '▲ Lookout: +20% range, -10% damage. Cover both bends.' },
    { name: '햇살 물길', en: 'Sunlit Causeway', sub: '물가의 짧은 사거리와 긴 사거리 자리를 나눠요', enSub: 'Choose close damage or reach across the water',
      paths: [[[7,-1],[7,2],[2,2],[2,6],[6,6],[6,10],[2,10],[2,12],[4,12]]],
      water: [[4,4],[5,4],[4,5],[5,5],[3,8],[4,8]],
      tiles: [[5,3,'H'],[3,9,'H'],[1,6,'S'],[7,9,'S']],
      hint: '☀ 햇살터: 피해 +20%, 사거리 -15%. 물은 건설할 수 없어요.', enHint: '☀ Sunbed: +20% damage, -15% range. Water blocks building.' },
    { name: '쌍문 정원', en: 'Twin Gate Garden', sub: '두 입구를 나누어 막거나 합류점에 집중해요', enSub: 'Split your defence or guard the shared lane',
      paths: [[[1,-1],[1,4],[4,4],[4,7],[7,7],[7,10],[4,10],[4,12]],[[7,-1],[7,4],[4,4],[4,7],[7,7],[7,10],[4,10],[4,12]]],
      tiles: [[2,3,'H'],[6,3,'H'],[3,6,'S'],[6,9,'S']],
      hint: '두 입구에서 번갈아 와요. 전망대로 입구를 나눠 지키고 햇살터로 합류점을 지켜요.', enHint: 'Arrivals alternate gates. Watch both entrances or focus on the shared lane.' }
  ];
  // Rules 12 only: later first-chapter gardens teach distinct lane decisions.
  // Flying enemies follow the direct entrance-to-goal rays, never the ground bends.
  var TACTICAL12 = [
    { name: '갈대 하늘길', en: 'Reed Skyway', sub: '굽은 지상길과 곧은 하늘길을 나눠 지켜요', enSub: 'Guard the winding road and the direct skyway',
      paths: [[[1,-1],[1,3],[7,3],[7,8],[2,8],[2,11],[4,11],[4,12]]],
      water: [[4,4],[5,4],[4,5],[5,5]], tiles: [[3,6,'H'],[5,7,'S'],[1,9,'S']],
      hint: '하늘길은 굽이를 건너뛰어요. 첫 나방은 3웨이브에 3마리예요. 중앙 사거리와 지상 굽이 화력을 나눠 보세요.', enHint: 'Flyers skip bends. Wave 3 introduces only 3 moths. Balance central reach with bend damage.',
      waves: ['b9','b7 d4','m3 b8','b12 s3','X1 b9','m5 d8','s5 b12','m6 b12'] },
    { name: '두 갈래 바람문', en: 'Crosswind Gates', sub: '두 입구를 지킬지 합류점에 모을지 골라요', enSub: 'Split between two gates or guard the confluence',
      paths: [[[1,-1],[1,4],[4,4],[4,8],[7,8],[7,11],[4,11],[4,12]],[[7,-1],[7,4],[4,4],[4,8],[7,8],[7,11],[4,11],[4,12]]],
      tiles: [[2,3,'H'],[6,3,'H'],[3,6,'S'],[5,10,'S']],
      hint: '지상은 합류하지만 하늘길은 따로 와요. 입구 사거리와 합류점 범위 피해 중 무엇을 먼저 보강할까요?', enHint: 'Ground lanes meet; air lanes remain separate. Choose gate coverage or shared-lane splash.',
      waves: ['b10','d8 b5','m4 b8','s4 b12','X1 m4','m8 d8','b18 s5','m9 b12'] },
    { name: '달물 징검길', en: 'Moonwater Steps', sub: '물 너머 사거리와 가까운 범위 피해를 바꿔요', enSub: 'Trade reach across water against close splash',
      paths: [[[7,-1],[7,2],[2,2],[2,5],[6,5],[6,9],[2,9],[2,12],[4,12]]],
      water: [[3,3],[4,3],[5,3],[3,7],[4,7],[5,7]], tiles: [[5,4,'H'],[3,8,'H'],[1,6,'S'],[7,8,'S']],
      hint: '3웨이브는 지상 무리, 4웨이브는 나방이에요. 박격포의 지상 범위 피해와 불꽃의 하늘길 화력을 함께 준비하세요.', enHint: 'Wave 3 is ground crowd; wave 4 is moths. Pair ground splash with direct air coverage.',
      waves: ['b10','d10','b18','m6','X1 b10','s6 b15','m10 d8','b20 s7','m10 b12'] }
  ];
  var tacticalCache = {};
  function getMap(id, rules) {
    var base = legacyMap(id), i = stageIndex(id);
    var spec = i >= 0 && i < TACTICAL.length ? TACTICAL[i] : rules >= 12 ? TACTICAL12[i - TACTICAL.length] : null;
    if (!base || !(rules >= 11) || !spec) return base;
    var cacheKey = String(id) + (rules >= 12 ? ':12' : ':11');
    if (tacticalCache[cacheKey]) return tacticalCache[cacheKey];
    var m = Object.assign({}, base), grid = [];
    for (var y = 0; y < ROWS; y++) grid.push('.........'.split(''));
    // Deliberately authored clear building land, water barriers, and marked tradeoffs.
    (spec.water || []).forEach(function (p) { grid[p[1]][p[0]] = 'W'; });
    spec.tiles.forEach(function (p) { grid[p[1]][p[0]] = p[2]; });
    m.paths = spec.paths; m.deco = grid.map(function (r) { return r.join(''); });
    m.name = spec.name; m.sub = spec.sub; m.tactic = spec;
    if (spec.waves) { m.waves = spec.waves.slice(); m.authored12 = true; }
    m.stats = genStats(m);
    // Match the prior map's shortest exposure window, not its palette or HP alone.
    var oldLens = buildGeo(base).paths.map(function (p) { return p.total; });
    var newLens = buildGeo(m).paths.map(function (p) { return p.total; });
    m.hpMul = base.hpMul * Math.min.apply(null,newLens) / Math.min.apply(null,oldLens);
    return (tacticalCache[cacheKey] = m);
  }
  function gardenRules(st) { return st && !st.daily && !st.week ? st.rules : 0; }
  function terrainAt(st, x, y) {
    if (!st || !(st.rules >= 11) || st.daily || st.week) return null;
    var m = getMap(st.map, gardenRules(st));
    if (!m || !m.tactic || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= COLS || y < 0 || y >= ROWS) return null;
    var c = mapGeo(st.map, gardenRules(st)).grid[y][x];
    return c === 'H' ? { id:'lookout', range:1.2, damage:.9 } : c === 'S' ? { id:'sunbed', range:.85, damage:1.2 } : null;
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
    var m = getMap(st.map, gardenRules(st));
    return parseWave(m.waves[n - 1]);
  }
  function totalWaves(st) { return st.endless ? Infinity : getMap(st.map, gardenRules(st)).waves.length; }

  // ---------------------------------------------------------------- rules 5: short, dense, varied waves
  // Every wave spawns inside a short window (about 16-22 s), so later waves get denser instead of longer.
  // From wave 3 most waves carry a twist that is shown before the wave; newer shadows replace their
  // older cousins as the adventure goes on; every 5th wave brings a mini boss and every 10th a boss.
  var WMOD = {
    swift: { name: '빠른 무리', desc: '모두 30% 빨라요, 체력은 조금 낮아요', spd: 1.3, hp: 0.85 },
    hard:  { name: '단단한 껍질', desc: '모두 갑옷 +3', arm: 3 },
    swarm: { name: '떼 지어', desc: '1.5배 많이, 체력은 낮게', cnt: 1.5, hp: 0.6 },
    rush:  { name: '몰아치기', desc: '다섯씩 한꺼번에 몰려와요', pack: 5 }
  };
  var WMOD_ROLL = [null, null, 'swift', 'hard', 'swarm', 'rush'];
  var W5_UNLOCK = { wisp: { stage: 4, wave: 8 }, guard: { stage: 11, wave: 12 } };
  function w5Window(n) { return 16 + Math.min(n, 10) * 0.6; }
  function w5Open(st, type, n) {
    var u = W5_UNLOCK[type], i = st.endless ? -1 : stageIndex(st.map);
    return i >= 0 ? i >= u.stage : n >= u.wave;
  }
  // { groups, mod, tier } for wave n (1-based); the same every time for a map, wave and day
  function wavePlan(st, n) {
    var authored = !st.endless && !st.daily && !st.week && st.rules >= 12 && getMap(st.map,12);
    if (authored && authored.authored12) {
      var ag = parseWave(authored.waves[n - 1]);
      return { groups: ag, mod:null, tier:ag.some(function(g){return ENEMIES[g.type].boss;}) ? 'mini' : null };
    }
    var groups = waveGroups(st, n).map(function (g) { return { type: g.type, count: g.count }; });
    if (!(st.rules >= 5)) return { groups: groups, mod: null, tier: groups.some(function (g) { return ENEMIES[g.type].boss; }) ? 'boss' : null };
    var r = { rng: hashSeed('w5:' + st.map + ':' + n + ':' + (st.salt || '')) };
    var gentle = st.endless && n <= 3;
    groups.forEach(function (g) {
      var roll = rand(r);
      if (gentle) return;
      if (g.type === 'dart' && roll < 0.5 && w5Open(st, 'wisp', n)) { g.type = 'wisp'; g.count = Math.max(2, Math.round(g.count * 0.8)); }
      else if (g.type === 'moth' && roll < 0.3 && w5Open(st, 'wisp', n)) { g.type = 'wisp'; }
      else if (g.type === 'shell' && roll < 0.5 && w5Open(st, 'guard', n)) { g.type = 'guard'; g.count = Math.max(2, Math.round(g.count * 1.2)); }
      else if (g.type === 'blot' && roll < 0.2 && w5Open(st, 'guard', n)) { g.type = 'guard'; g.count = Math.max(2, Math.round(g.count * 0.5)); }
    });
    var hasBoss = groups.some(function (g) { return ENEMIES[g.type].boss; }), tier = null;
    var big = st.endless || (stageOf(st.map) || { chapter: 9 }).chapter >= 4;
    if (n % 10 === 0) { tier = 'boss'; if (!hasBoss) groups.unshift(big ? { type: 'lord', count: 1 } : { type: 'brute', count: 2 }); }
    else if (n % 5 === 0) { tier = 'mini'; if (!hasBoss) groups.unshift({ type: 'brute', count: 1 }); }
    else if (hasBoss) tier = groups.some(function (g) { return g.type === 'lord'; }) ? 'boss' : 'mini';
    var mod = n >= 3 && !tier && !gentle ? WMOD_ROLL[Math.floor(rand(r) * WMOD_ROLL.length)] : null;
    if (mod === 'swarm') groups.forEach(function (g) { if (!ENEMIES[g.type].boss) g.count = Math.ceil(g.count * WMOD.swarm.cnt); });
    // Rules 13, adventure: wisps fly past the path and never slow down. Sped up, armoured or in packs of five on top of that,
    // one such wave ended most lost runs at 1-10 and 2-7, so a twisted wave brings fewer of them.
    if (mod && st.rules >= 13 && st.chain != null) groups.forEach(function (g) { if (g.type === 'wisp') g.count = Math.max(2, Math.round(g.count * WISP_EASE)); });
    // Rules 10: teach the first flying shadow in small groups, not a sudden full pack.
    // Keep the total count: the rest remain familiar darts (with their ordinary bounty). No random draw is added.
    if (st.rules >= 10 && !st.endless && !st.daily && !st.week && stageIndex(st.map) === 4) {
      var flight = [], cap = n <= 3 ? 4 : n <= 6 ? 6 : 8, firstFlight = false;
      groups.forEach(function (g) {
        if (g.type !== 'wisp' || g.count <= cap) { flight.push(g); return; }
        flight.push({ type: 'wisp', count: cap }, { type: 'dart', count: g.count - cap });
        if (n <= 3) firstFlight = true;
      });
      groups = flight;
      if (firstFlight) mod = null;
    }
    return { groups: groups, mod: mod, tier: tier };
  }
  function waveMod(st, n) { if (n > totalWaves(st)) return null; var p = wavePlan(st, n); return p.mod ? { id: p.mod, name: WMOD[p.mod].name, desc: WMOD[p.mod].desc } : null; }
  function waveTier(st, n) { return n > totalWaves(st) ? null : wavePlan(st, n).tier; }
  // spawn times for one wave under rules 5: groups run side by side inside the window
  function schedule5(st, plan, n, t0, scale) {
    var geo = mapGeo(st.map, gardenRules(st)), W = w5Window(n), mod = plan.mod ? WMOD[plan.mod] : {}, out = [], pathRot = 0, gi = 0;
    var bossAt = t0 + Math.min(4, W * 0.25);
    plan.groups.forEach(function (g) {
      var def = ENEMIES[g.type], cnt = st.mut && st.mut.count ? Math.ceil(g.count * st.mut.count) : g.count;
      if (def.boss) {
        for (var b = 0; b < cnt; b++) out.push({ at: bossAt + b * Math.min(2.5, W * 0.6 / cnt), type: g.type, path: pathRot++ % geo.paths.length, scale: bossSoft(st, def, scale), wave: n, boss: plan.tier || 'mini' });
        return;
      }
      var gap = def.gap * (geo.paths.length > 1 ? 0.75 : 1), start = t0 + gi * 1.6, room = Math.max(3, W - gi * 1.6);
      var pack = mod.pack || (n >= 6 && gi === 0 ? 3 : 1), packs = Math.ceil(cnt / pack);
      var span = Math.min((cnt - 1) * gap, room);
      var pg = packs > 1 ? Math.max(0.05, span / (packs - 1)) : 0;
      for (var i = 0; i < cnt; i++) {
        var k = Math.floor(i / pack), j = i % pack;
        out.push({ at: start + k * pg + j * 0.14, type: g.type, path: pathRot++ % geo.paths.length, scale: scale * (mod.hp || 1), wave: n, spd: mod.spd, arm: mod.arm });
      }
      gi++;
    });
    return out.map(function (q, i) { q.i = i; return q; }).sort(function (a, b) { return a.at - b.at || a.i - b.i; }).map(function (q) { delete q.i; return q; });
  }

  function hpScale(st, n) {
    var m = getMap(st.map, gardenRules(st));
    var k = n - 1;
    var mul = TUNE.hp * m.hpMul * (1 + (m.grow || TUNE.g1) * k + TUNE.g2 * k * k);
    if (st.endless) mul = m.hpMul * (1 + 0.09 * k + 0.0045 * k * k);
    // rules 2 campaign: +10% HP to balance tower combos (bot win rates stay near rules 1)
    // rules 9: the very first stage (1-1) is gentler in its last waves, so a first-timer clears it
    if (st.rules >= 9 && st.map === 0 && !st.endless && !st.daily && !st.week && k >= 5) mul *= FIRST_EASE;
    // Ease the first flying-shadow stages, then taper back to normal instead of moving the cliff to 1-6.
    // Existing saves retain rules 1-9; daily, weekly and endless runs are never retuned.
    if (st.rules >= 10 && !st.endless && !st.daily && !st.week) {
      var introAt = stageIndex(st.map);
      if (introAt >= 4 && introAt <= 6) mul *= [0.82, 0.90, 0.95][introAt - 4];
    }
    // Chapters 2 to 5 open on the old hand-made gardens, whose 12 to 18 waves were tuned to be played alone. In the adventure
    // their last waves came at 2.3 to 2.8 times the health of the stage after them. They now end about where the boss before them did.
    if (st.rules >= 13 && st.chain != null && typeof st.map === 'number' && st.map > 0) mul *= 1 - DOOR_EASE * Math.min(1, k / (m.waves.length - 1));
    // 1-10 and 2-7 stood well above the stages on either side of them
    if (st.rules >= 13 && st.chain != null && WALL_EASE[st.map]) mul *= WALL_EASE[st.map];
    return mul * (st.hard ? 1.35 : 1) * (st.hpMul || 1) * (st.mut && st.mut.hp || 1) * (st.rules >= 2 && !st.endless ? 1.1 : 1) * (st.rules >= 4 ? (st.endless ? TUNE.r4end : TUNE.r4) * (1 + TUNE.r4g * k) : 1) * (st.rules >= 5 ? (st.endless ? TUNE.r5end : TUNE.r5) : 1);
  }

  // ---------------------------------------------------------------- state
  function createGame(mapIdx, opts) {
    opts = opts || {};
    var mr = !opts.daily && !opts.week ? opts.rules : 0;
    var m = getMap(mapIdx, mr);
    mapGeo(mapIdx, mr);
    var st = {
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
    if (st.rules >= 4) {
      // random lanterns: the hand, its own dice (so summons never change the fight), upgrades per kind
      st.hand = []; st.srng = hashSeed('summon:' + st.rng); st.summons = 0; st.kup = {}; st.kbr = {}; st.recipes = []; st.pv = 1;
      if (st.rules >= 6) { st.lup = {}; st.lpity = 0; st.legends = []; }
      st.meta = opts.meta ? cleanMeta(opts.meta) : null;
      if (st.rules >= 13) { st.rseed = st.rng; st.rb = drawRecipes(st.rseed, opts.first); if (opts.first) st.first1 = 1; st.ub = {}; st.pages = null; st.walk = []; st.traps = []; }
      if (st.meta) {
        st.maxLives += 2 * st.meta.life; st.lives = st.maxLives;
        if (!opts.chain) st.gold += 20 * st.meta.gold;
      }
    }
    if (opts.season && !st.daily && !st.week) {
      st.sea = cleanSeason(opts.season);
      if (st.sea && st.sea.stat === 'hp') { st.maxLives = Math.round(st.maxLives * st.sea.mult); st.lives = st.maxLives; }
    }
    if (opts.chain) startChain(st, opts.chain);
    return st;
  }

  // ---------------------------------------------------------------- the adventure (stages in a row)
  // In the adventure the garden's lights, gold and lanterns go with you from stage to stage. Each map
  // is different, so lanterns travel in a bag: they can be set down again for free, at the level they
  // had. Losing ends the adventure; the next one starts again at 1-1 (stars and records stay).
  var CHAIN_GIFT = 60;           // gold every new stage adds to what you carried
  var CHAIN_HEAL = 5;            // lights back after a chapter boss
  var DOOR_EASE = 0.5;           // 2-1, 3-1, 4-1 and 5-1 of an adventure: how much the health of their last wave gives way
  var WISP_EASE = 0.6;           // rules 13: how many wisps a twisted adventure wave keeps
  var WALL_EASE = { 's1-10': 0.9, 's2-7': 0.9 };
  var FIRST_EASE = 0.7;          // rules 9: HP of 1-1's waves 6 on
  function chainHp(n, rules) {
    if (rules >= 13) return Math.round((1 + TUNE.c131 * n + TUNE.c132 * n * n + TUNE.c133 * n * n * n) * dpow(TUNE.c13x, Math.max(0, n - 10)) * 100) / 100;
    var a = rules >= 4 ? TUNE.c41 : TUNE.c1, b = rules >= 4 ? TUNE.c42 : TUNE.c2; return Math.round((1 + a * n + b * n * n) * 100) / 100;
  }
  // chain: { n: stages cleared in this adventure, gold, lives, bag: [{ t, l, s }], bonus: star gold every stage }
  function startChain(st, chain) {
    st.chain = chain.n || 0;
    st.chainBonus = chain.bonus || 0;
    st.hpMul = chainHp(st.chain, st.rules);
    if (chain.head) st.head = Math.min(HEAD_MAX, chain.head | 0);
    if (st.rules >= 4) {
      var mg = st.meta ? st.meta.gold : 0;
      st.gold = st.chain ? (chain.gold || 0) + CHAIN_GIFT + 5 * mg : st.gold + 20 * mg;
      st.lives = Math.max(1, Math.min(st.maxLives, chain.lives || st.maxLives));
      // rules 9: every stage starts with at least half the garden's lights, so one leak at a low count can't end the next stage at once
      if (st.rules >= 9) st.lives = Math.max(st.lives, Math.ceil(st.maxLives / 2));
      st.lives0 = st.lives;
      (chain.bag || []).forEach(function (b) { if (TOWERS[b.t]) { var h = { t: b.t, g: Math.max(1, b.g | 0), s: b.s | 0 }; if (b.sh) h.sh = 1; if (b.sl) h.sl = b.sl | 0; st.hand.push(h); } });
      for (var k in (chain.kup || {})) if (TOWERS[k] && !TOWERS[k].special) st.kup[k] = Math.max(0, chain.kup[k] | 0);
      for (k in (chain.kbr || {})) if (KUP_BRANCH && TOWERS[k] && Array.isArray(chain.kbr[k])) st.kbr[k] = chain.kbr[k].filter(function (b) { return KUP_BRANCH[b]; }).slice(0, Math.floor(st.kup[k] / 10 || 0));
      st.summons = Math.max(0, chain.summons | 0);
      if (st.rules >= 6) {
        st.lpity = Math.max(0, chain.lpity | 0);
        for (k in (chain.lup || {})) if (LEGENDS[k]) st.lup[k] = Math.max(0, chain.lup[k] | 0);
      }
      if (st.rules >= 13) {
        if (Array.isArray(chain.rb) && chain.rb.length) {
          st.rseed = chain.rseed >>> 0;
          var on = {}; chain.rb.forEach(function (o) { on[o] = 1; });
          st.rb = drawRecipes(st.rseed, chain.first); st.rb.forEach(function (r) { r.on = on[r.out] ? 1 : 0; });
          for (k in (chain.ub || {})) if (UNIQUES[k]) st.ub[k] = Math.max(0, chain.ub[k] | 0);
        }
        if (chain.first) st.first1 = 1;
        if (chain.pages > 0) st.morePages = Math.min(HEAD_MAX, chain.pages | 0);
        if (st.chain) drawPages(st);
      }
      st.pv++;
      return;
    }
    st.gold = (chain.gold || 0) + (st.chain ? CHAIN_GIFT : 0) + (chain.bonus || 0) + (st.chain ? 0 : st.gold);
    // every chapter boss ever beaten makes the garden 3 lights bigger in later adventures
    st.maxLives += 3 * Math.max(0, Math.min(CHAPTERS.length, chain.memory | 0));
    st.chainMemory = chain.memory | 0;
    st.lives = Math.max(1, Math.min(st.maxLives, chain.lives || st.maxLives));
    st.lives0 = st.lives;
    st.bag = [];
    (chain.bag || []).forEach(function (b) {
      if (TOWERS[b.t] && st.allowed.indexOf(b.t) >= 0) st.bag.push({ t: b.t, l: Math.min(b.l | 0, TOWERS[b.t].levels.length - 1), s: b.s | 0 });
      else st.gold += b.s | 0;   // a lantern this stage can't use is paid back in full
    });
  }
  // ---------------------------------------------------------------- a head start
  // A player who has cleared stages may start a new adventure a little further on: a third of what was cleared from 1-1,
  // never more than three stages (measured: nobody loses there, and it is about seven of the first twenty-one minutes).
  // It is no present: the garden starts empty, with exactly the gold those stages would have paid, and the recipe pages
  // they would have shown. Its records are kept apart (ui.js), and it never unlocks a longer head start.
  var HEAD_MAX = 3, HEAD_PART = 3;
  function headStart(cleared) { return Math.max(0, Math.min(HEAD_MAX, Math.floor((cleared | 0) / HEAD_PART))); }
  // the gold stages 1..n pay when nothing gets through, with the gold every stage starts with
  function headGold(n, opts) {
    opts = opts || {};
    var gold = 0, sea = opts.season && opts.season.stat === 'gold' && opts.season.mult > 0 ? opts.season.mult : 1;
    for (var i = 0; i < n; i++) {
      var st = createGame(stageAt(i), { seed: 1, rules: ADVENTURE_RULES, meta: opts.meta }), more = 1 + 0.04 * (st.meta ? st.meta.bounty : 0);
      gold += i ? CHAIN_GIFT + 5 * (st.meta ? st.meta.gold : 0) : st.gold;
      for (var w = 1; w <= totalWaves(st); w++) {
        gold += Math.round((20 + 3 * w) * sea);
        wavePreview(st, w).forEach(function (g) {
          var d = ENEMIES[g.type], one = Math.round(Math.round(d.bounty * more) * sea);
          if (d.splits) one += d.splits * Math.round(Math.round(ENEMIES.mite.bounty * more) * sea);
          gold += g.count * one;
        });
      }
    }
    return gold;
  }
  function headChain(n, opts) { n = Math.max(0, Math.min(HEAD_MAX, n | 0)); return n ? { n: n, head: n, gold: headGold(n, opts), lives: 0, bag: [], pages: n - 1 } : null; }

  function bagItem(st, type) {
    var best = -1;
    (st.bag || []).forEach(function (b, i) { if (b.t === type && (best < 0 || b.l > st.bag[best].l)) best = i; });
    return best;
  }
  // what goes on to the next stage after a win
  function chainCarry(st) {
    if (st.rules >= 4) return chainCarry4(st);
    var o = stageOf(st.map), bag = (st.bag || []).map(function (b) { return { t: b.t, l: b.l, s: b.s }; });
    st.towers.forEach(function (t) { bag.push({ t: t.type, l: t.lvl, s: t.spent }); });
    bag.sort(function (a, b) { return b.s - a.s; });
    // the bag holds the strongest lanterns; the rest are sold as usual, and gold carried has a ceiling
    var gold = st.gold;
    bag.slice(TUNE.bag).forEach(function (b) { gold += Math.floor(b.s * 0.7); });
    bag = bag.slice(0, TUNE.bag);
    return { n: (st.chain || 0) + 1, bonus: st.chainBonus || 0, memory: st.chainMemory || 0, gold: Math.min(gold, TUNE.carry), lives: Math.min(st.maxLives, st.lives + (o && o.n === STAGE_N ? CHAIN_HEAL : 0)), bag: bag };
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
  // rules 4: stats from the star (no top star), the kind's gold upgrades and the garden's growth
  var LVC = typeof WeakMap === 'function' ? new WeakMap() : null;
  function gradeLv(st, t) {
    var L = TOWERS[t.type].levels, g = Math.max(1, t.g || t.lvl + 1), base = L[Math.min(g, L.length) - 1], o = {};
    for (var k in base) o[k] = base[k];
    var extra = g - L.length, kl = kupLv(st, t.type), p = kupPow(kl) * metaPow(st);
    if (TOWERS[t.type].legend) p *= lupPow(lupLv(st, t.type));
    if (TOWERS[t.type].uniq) { p *= pageBoost(st, t.type) * TUNE.uq; if (t.sl) p *= 1 + 0.06 * Math.floor(t.sl / 10); }
    if (st.sea && st.sea.stat === 'speed' && o.rate) o.rate = o.rate / st.sea.mult;
    if (extra > 0) {
      p *= dpow(GRADE_MUL, extra);
      o.range += Math.min(1.2, 0.12 * extra);
      if (o.splash) o.splash *= 1 + Math.min(0.4, 0.04 * extra);
      if (o.income) o.income = Math.round(o.income * (1 + 0.45 * extra));
    }
    if (o.dmg != null) o.dmg *= p;
    if (o.dpsMax != null) { o.dpsMin *= p; o.dpsMax *= p; }
    if (o.sk != null) o.sk *= p;
    // abilities and picks belong to the six first kinds; specials grow by their parents' levels
    var ab = KUP_ABIL[t.type];
    if (ab) {
      for (var i = 0; i < ab.length && (i + 1) * 5 <= kl; i++) applyMod(o, ab[i][2]);
      // a beam has no shot rate, so the quicker pick makes its light stronger instead; daily and weekly codes replay the old way
      (st.kbr && st.kbr[t.type] || []).forEach(function (b) { var m = KUP_BRANCH[b][2]; applyMod(o, m.rate && o.dpsMax != null && beamPick(st) ? { dmg: m.rate } : m); });
    }
    return o;
  }
  function effLv(st, t) {
    if (st.rules >= 4) {
      var c = LVC && LVC.get(t);
      if (c && c.k === st.pv && c.x === t.x && c.y === t.y) return c.v;
    }
    var lv = st.rules >= 4 ? gradeLv(st, t) : TOWERS[t.type].levels[t.lvl], fx = t.fx, rm = st.mut && st.mut.range, terrain = terrainAt(st, t.x, t.y);
    if (!fx && !rm && !terrain) { if (st.rules >= 4 && LVC) LVC.set(t, { k: st.pv, x:t.x, y:t.y, v: lv }); return lv; }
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
      if (fx.income && o.income && st.rules >= 4) o.income = o.income * fx.income;
    }
    if (rm) o.range = o.range * rm;
    if (terrain) {
      o.range *= terrain.range;
      ['dmg','dpsMin','dpsMax'].forEach(function (k) { if (o[k] != null) o[k] *= terrain.damage; });
    }
    if (st.rules >= 4 && LVC) LVC.set(t, { k: st.pv, x:t.x, y:t.y, v: o });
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
    st.pv = (st.pv || 0) + 1;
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
    if (st.rules >= 13) for (i = 0; i < T.length; i++) {
      if (T[i].type !== 'bell') continue;
      var hs = 1 + Math.min(1.2, gradeLv(st, T[i]).haste + 0.06 * Math.max(0, T[i].g - 3));
      for (j = 0; j < T.length; j++) {
        if (!neighbours(T[i], T[j]) || T[j].type === 'bell') continue;
        var f = T[j].fx = T[j].fx || {};
        if (f.bell >= hs) continue;   // two bells do not add up: the better one counts
        var was = f.bell || 1; f.bell = hs;
        if (KIND[T[j].type] === 'beam') f.dmg = (f.dmg || 1) * hs / was; else f.rate = (f.rate || 1) * hs / was;
      }
    }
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
    if (st.rules >= 4) return 'random';
    if (!TOWERS[type]) return 'type';
    if (st.allowed.indexOf(type) < 0) return 'locked';
    if (!isBuildable(st.map, x, y, gardenRules(st))) return 'tile';
    if (towerAt(st, x, y)) return 'occupied';
    if (st.gold < TOWERS[type].levels[0].cost && bagItem(st, type) < 0) return 'gold';
    return null;
  }

  function build(st, type, x, y) {
    var err = canBuild(st, type, x, y);
    if (err) return { ok: false, err: err };
    var cost = TOWERS[type].levels[0].cost, lvl = 0, bi = bagItem(st, type);
    if (bi >= 0) { lvl = st.bag[bi].l; cost = st.bag[bi].s; st.bag.splice(bi, 1); }  // from the bag: free, at its level
    else st.gold -= cost;
    var t = { id: st.nextId++, type: type, x: x, y: y, cx: x + 0.5, cy: y + 0.5, lvl: lvl, spent: cost, cd: 0.2, target: TOWERS[type].target, beam: 0, beamT: 0, aim: -Math.PI / 2, dealt: 0, kills: 0 };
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
    if (st.rules >= 4) return { ok: false, err: 'random' };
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


  // ---------------------------------------------------------------- rules 4 actions
  var HAND_MAX = Infinity;         // the hand never fills up
  var META_KEYS = ['pow', 'gold', 'life', 'luck', 'bounty', 'lucky'];
  function cleanMeta(m) { var o = {}; META_KEYS.forEach(function (k) { o[k] = Math.max(0, Math.floor(+m[k] || 0)); }); return o; }
  function metaPow(st) { return st.meta ? 1 + 0.1 * st.meta.pow : 1; }
  function luckChance(st) { var l = metaLuck(st); return l / (l + 25); }
  // ---------------------------------------------------------------- seasons (adventure only)
  // The game box calendar (../season.js) may give the adventure a small seasonal gift: more gold, faster lanterns,
  // more lights or more luck. Daily and weekly runs never get it, so shared codes stay the same for everyone.
  var SEA_STATS = { gold: 1, speed: 1, hp: 1, luck: 1, xp: 1, drops: 1 };
  function cleanSeason(s) {
    if (!s || !SEA_STATS[s.stat] || !(s.mult >= 1) || !(s.mult <= 1.5)) return null;
    return { id: String(s.id || '').slice(0, 20), key: String(s.key || '').slice(0, 30), stat: s.stat, mult: Math.round(s.mult * 100) / 100 };
  }
  function seaMult(st, stat) { return st.sea && st.sea.stat === stat ? st.sea.mult : 1; }
  // a luck season counts as extra luck levels: +10% = 1 level, +20% = 2
  function metaLuck(st) { return (st.meta ? st.meta.luck : 0) + Math.round((seaMult(st, 'luck') - 1) * 10); }
  function srand(st) { var o = { rng: st.srng }, v = rand(o); st.srng = o.rng; return v; }
  // a special's upgrade level is the average of the kinds it was made from
  function kupLv(st, type) {
    var d = TOWERS[type];
    if (!d) return 0;
    if (d.uniq) { var r13 = recipe13(st, type); return r13 ? (kupLv(st, r13.a) + kupLv(st, r13.b)) / 2 : 0; }
    // rules 13: a legend grows by the two kinds that were upgraded the most
    if (d.legend && st.rules >= 13) { var ks = TOWER_ORDER.map(function (k) { return (st.kup && st.kup[k]) || 0; }).sort(function (a, b) { return b - a; }); return (ks[0] + ks[1]) / 2; }
    if (d.special) return (kupLv(st, d.from[0]) + kupLv(st, d.from[1])) / 2;
    return (st.kup && st.kup[type]) || 0;
  }
  function kupCost(st, type) { var l = (st.kup && st.kup[type]) || 0; return Math.round(30 + 12 * l + 0.6 * l * l); }
  // the "attack speed" pick for a beam: stronger light. Not in daily and weekly runs, where the menu leaves it out for beams
  function beamPick(st) { return !st.daily && !st.week; }
  // picks still owed for a kind (one at Lv10, Lv20, ...)
  function kupPicks(st, type) { return Math.max(0, Math.floor(((st.kup && st.kup[type]) || 0) / 10) - ((st.kbr && st.kbr[type]) || []).length); }
  function pickBranch(st, type, b) {
    if (st.result || !(kupPicks(st, type) > 0) || !KUP_BRANCH[b]) return { ok: false };
    st.kbr[type] = (st.kbr[type] || []).concat([b]); st.pv++;
    logMove(st, ['q', TOWER_ORDER.indexOf(type), b]);
    emit(st, { k: 'branch', type: type, b: b });
    return { ok: true };
  }
  // a sample of the kind's power, for the before/after number
  function kindDmg(st, type) {
    var lv = gradeLv(st, { type: type, g: 1, lvl: 0 });
    return Math.round(lv.dmg != null ? lv.dmg / (lv.rate || 1) * (1 + (lv.multi || 0)) * (1 + 2 * (lv.crit || 0)) : (lv.dpsMax + lv.dpsMin) / 2);
  }
  var PITY = 10;
  var SHARD_RATE = 8;
  var SHINY = 1 / 40;   // rules 8: chance a summon is a sparkle lantern (looks only, kept through merges)
  function pityLeft(st) { return PITY - ((st.summons || 0) % PITY); }
  // light shards (permanent upgrade currency) for an adventure that cleared n stages: more the further it got
  function runShards(n) {
    n = Math.max(0, Math.floor(n) || 0);
    var F = Math.floor(n / STAGE_N), r = n - F * STAGE_N;
    return SHARD_RATE * (2 * n + STAGE_N * F * (F + 1) / 2 + r * (F + 1) + 5 * F);
  }
  // the price climbs by a steady step, so five to ten adventures of upgrades are enough to reach the end of chapter 5
  function metaCost(L) { L = Math.max(0, L | 0); return 8 + 4 * L; }
  // rules 7: a lucky summon now and then skips straight to a high grade (one below the best lantern you own,
  // at least ★3), from the 11th summon of a run on. Its chance starts at 1% and the permanent Jackpot upgrade raises it with no top (it nears 50%).
  function luckyChance(st) { var L = st.meta ? (st.meta.lucky || 0) : 0; return (1 + L * 0.5) / (100 + L); }
  function luckyGrade(st) {
    var best = 1, k;
    for (k = 0; k < st.towers.length; k++) if (!(TOWERS[st.towers[k].type] || {}).legend) best = Math.max(best, st.towers[k].g || 1);
    for (k = 0; k < st.hand.length; k++) if (!(TOWERS[st.hand[k].t] || {}).legend) best = Math.max(best, st.hand[k].g || 1);
    return Math.max(3, best - 1);
  }
  function summonCost(st) { return 40 + 4 * Math.min(st.summons || 0, 40) + Math.max(0, (st.summons || 0) - 40); }
  function canSummon(st) {
    if (st.result) return 'over';
    if (!(st.rules >= 4)) return 'rules';
    if (st.gold < summonCost(st)) return 'gold';
    return null;
  }
  function summon(st) {
    var err = canSummon(st);
    if (err) return { ok: false, err: err };
    var cost = summonCost(st), pool = st.allowed.filter(function (t) { return !TOWERS[t].special; });
    st.gold -= cost; st.summons++;
    var t = pool[Math.floor(srand(st) * pool.length)], g = 1;
    if (srand(st) < luckChance(st)) g = 2;
    // no bad luck streaks: every 10th summon is at least two stars
    if (st.summons % PITY === 0) g = Math.max(g, 2);
    // rules 8: the run's second summon is the first one's twin, so a merge is ready within seconds
    if (st.rules >= 8) {
      if (st.summons === 1) { st.ft = t; st.fg = g; }
      else if (st.summons === 2 && st.ft && pool.indexOf(st.ft) >= 0) { t = st.ft; g = st.fg || 1; }
    }
    // rules 13: the partner of the first kind comes as the 4th and 6th lantern, so the first wonder is always within six summons
    if (st.rules >= 13 && !st.chain && st.ft && (st.summons === 4 || st.summons === 6)) {
      var fr = knownRecipes(st).filter(function (r) { return r.a === st.ft || r.b === st.ft; })[0];
      if (fr) { t = fr.a === st.ft ? fr.b : fr.a; if (st.summons === 4) st.fg2 = g; else g = st.fg2 || 1; }
    }
    var leg = null;
    if (st.rules >= 6) {
      if (legendOpen(st)) {
        st.lpity = (st.lpity || 0) + 1;
        if (srand(st) < legendChance(st)) { leg = LEGEND_ORDER[Math.floor(srand(st) * 4)]; t = leg; g = 4; st.lpity = 0; }
      }
    }
    var lucky = false;
    if (st.rules >= 7 && !leg && st.summons > PITY && srand(st) < luckyChance(st)) { var lg2 = luckyGrade(st); if (lg2 > g) { g = lg2; lucky = true; } }
    var item = { t: t, g: g, s: cost };
    if (st.rules >= 8 && srand(st) < SHINY) item.sh = 1;
    st.hand.push(item);
    logMove(st, ['r']);
    emit(st, { k: 'draw', type: t, g: g, pity: !leg && !lucky && st.summons % PITY === 0, legend: !!leg, lucky: lucky, shiny: !!item.sh });
    if (leg) legendBorn(st, leg, g, null, null, 'summon');
    return { ok: true, item: item };
  }
  // what two lanterns become together, or null
  // a recipe opens when both kinds it uses have reached its level (specials: their parents' average)
  function recipeOpen(st, r) { return !r.gate || (kupLv(st, r.a) >= r.gate && kupLv(st, r.b) >= r.gate); }
  function mergeResult(a, b, st) {
    if (st && st.rules >= 13) return mergeResult13(a, b, st);
    if (a.g !== b.g) return null;
    if (a.t === b.t) return { t: a.t, g: a.g + 1, merge: true };
    for (var i = 0; i < RECIPES.length; i++) {
      var r = RECIPES[i];
      if ((r.a === a.t && r.b === b.t) || (r.a === b.t && r.b === a.t)) return !st || recipeOpen(st, r) ? { t: r.out, g: a.g, recipe: r.id } : null;
    }
    if (st && st.rules >= 6) {
      for (i = 0; i < LRECIPES.length; i++) {
        var q = LRECIPES[i];
        if ((q.a === a.t && q.b === b.t) || (q.a === b.t && q.b === a.t)) return a.g >= q.min ? { t: q.out, g: a.g, recipe: q.id, legend: LEGENDS[q.out].tier } : null;
      }
    }
    return null;
  }
  // a legend was just made (or summoned): it shows itself and its skill comes soon
  function legendBorn(st, type, g, x, y, how) {
    if (!st.legends) st.legends = [];
    if (st.legends.indexOf(type) < 0) st.legends.push(type);
    emit(st, { k: 'legend', type: type, tier: LEGENDS[type].tier, g: g, x: x, y: y, how: how });
  }
  // a wonder was just made: `fresh` the first time this adventure
  function uniqueBorn(st, type, g, x, y, how) {
    var id = 'u-' + type, fresh = st.recipes.indexOf(id) < 0;
    if (fresh) st.recipes.push(id);
    emit(st, { k: 'unique', type: type, g: g, x: x, y: y, how: how, fresh: fresh });
  }
  function newTower(st, type, g, x, y, spent) {
    var t = { id: st.nextId++, type: type, x: x, y: y, cx: x + 0.5, cy: y + 0.5, g: g, lvl: Math.min(g, 3) - 1, spent: spent, cd: 0.2, target: TOWERS[type].target, beam: 0, beamT: 0, aim: -Math.PI / 2, dealt: 0, kills: 0 };
    st.towers.push(t);
    return t;
  }
  function combine(st, into, other) {
    var res = mergeResult({ t: into.type, g: into.g }, { t: other.t, g: other.g }, st);
    if (!res) return null;
    into.type = res.t; into.g = res.g; into.lvl = Math.min(res.g, 3) - 1; into.spent += other.s;
    into.target = TOWERS[res.t].target; into.beam = 0; into.beamT = 0; into.cd = Math.max(into.cd, 0.2);
    if (other.sh) into.sh = 1;   // a sparkle lantern stays a sparkle whatever it joins
    if (st.rules >= 13) { if (into.sl || other.sl) into.sl = (into.sl || 0) + (other.sl || 0); if (res.uniq) { into.sl = 0; into.sk = 0.5; uniqueBorn(st, into.type, into.g, into.cx, into.cy, 'field'); } }
    if (res.legend) { into.sk = 2; legendBorn(st, res.t, res.g, into.cx, into.cy, 'field'); }
    else if (res.recipe && !res.uniq && st.recipes.indexOf(res.recipe) < 0) { st.recipes.push(res.recipe); emit(st, { k: 'recipe', id: res.recipe, x: into.cx, y: into.cy }); }
    emit(st, { k: 'merge', x: into.cx, y: into.cy, type: res.t, g: res.g, recipe: res.recipe || null, shiny: !!into.sh });
    return res;
  }
  // set a lantern from the hand on a free tile, or onto a lantern it merges with
  function canPlace(st, hi, x, y) {
    if (st.result) return 'over';
    var it = st.hand && st.hand[hi];
    if (!it) return 'none';
    var t = towerAt(st, x, y);
    if (t) return mergeResult({ t: t.type, g: t.g }, it, st) ? null : 'nomerge';
    return isBuildable(st.map, x, y, gardenRules(st)) ? null : 'tile';
  }
  function place(st, hi, x, y) {
    var err = canPlace(st, hi, x, y);
    if (err) return { ok: false, err: err };
    var it = st.hand.splice(hi, 1)[0], t = towerAt(st, x, y), res = null;
    if (t) res = combine(st, t, it);
    else { t = newTower(st, it.t, it.g, x, y, it.s); if (it.sh) t.sh = 1; if (it.sl) t.sl = it.sl; if (TOWERS[it.t].uniq) t.sk = 1; st.stats.built++; emit(st, { k: 'build', x: t.cx, y: t.cy, type: t.type }); }
    relink(st);
    logMove(st, ['p', hi, x, y]);
    return { ok: true, tower: t, merged: res };
  }
  // move a placed lantern to a free tile, or onto another lantern it merges with
  function canMove(st, id, x, y) {
    if (st.result) return 'over';
    var a = towerById(st, id); if (!a) return 'none';
    var b = towerAt(st, x, y);
    if (b === a) return 'same';
    if (b) return mergeResult({ t: b.type, g: b.g }, { t: a.type, g: a.g }, st) ? null : 'nomerge';
    return isBuildable(st.map, x, y, gardenRules(st)) ? null : 'tile';
  }
  function move(st, id, x, y) {
    var err = canMove(st, id, x, y);
    if (err) return { ok: false, err: err };
    var a = towerById(st, id), b = towerAt(st, x, y), res = null;
    if (b) { st.towers.splice(st.towers.indexOf(a), 1); res = combine(st, b, { t: a.type, g: a.g, s: a.spent, sh: a.sh, sl: a.sl }); a = b; }
    else { a.x = x; a.y = y; a.cx = x + 0.5; a.cy = y + 0.5; a.beam = 0; a.beamT = 0; emit(st, { k: 'move', x: a.cx, y: a.cy }); }
    relink(st);
    logMove(st, ['m', id, x, y]);
    return { ok: true, tower: a, merged: res };
  }
  // Explicit rearrangement never merges: dragging onto an occupied tile swaps both lanterns.
  // Existing m actions retain their exact merge semantics for old saves and replays.
  function rearrange(st, id, x, y) {
    if (!st || st.result) return { ok: false, err: 'over' };
    var a = towerById(st, id);
    if (!a) return { ok: false, err: 'none' };
    if (!Number.isInteger(x) || !Number.isInteger(y) || !isBuildable(st.map, x, y, gardenRules(st))) return { ok: false, err: 'tile' };
    var b = towerAt(st, x, y);
    if (b === a) return { ok: false, err: 'same' };
    var ox = a.x, oy = a.y;
    if (b) { b.x = ox; b.y = oy; b.cx = ox + .5; b.cy = oy + .5; b.beam = 0; b.beamT = 0; }
    a.x = x; a.y = y; a.cx = x + .5; a.cy = y + .5; a.beam = 0; a.beamT = 0;
    relink(st);
    emit(st, { k: 'move', x: a.cx, y: a.cy });
    logMove(st, ['z', id, x, y]);
    return { ok: true, tower: a, swapped: !!b };
  }
  // Where a fresh summon lands on its own (the game places it for the player): the free tile whose reach
  // covers the most of what is still to come, so a player who never moves a lantern still has it working.
  // Walkers count by the share of the path in reach, flyers by the share of their straight way, each by how many
  // of them the rest of the stage sends. A garden without flyers ahead is placed by the path alone.
  // Ties go to the earliest tile, top row first. Not a move itself: the game then calls place() with this tile, so
  // replays and share codes stay exactly as before. Returns { x, y } or null when the garden is full.
  var autoCov = {}, SKY_K = 1.5, SKY_MAX = 0.8;   // a leak from the sky is over in a third of the time, so flyers count a little more than their number
  function lanePoints(st) {
    var geo = mapGeo(st.map, gardenRules(st)), key = geoKey(st.map, gardenRules(st)), pts = autoCov[key];
    if (pts) return pts;
    pts = { ground: [], air: [] };
    geo.paths.forEach(function (p) { for (var d = 0; d <= p.total; d += 0.25) pts.ground.push(pathPos(p, d)); });
    geo.flyStarts.forEach(function (s) {
      var len = dhypot(geo.goal.x - s.x, geo.goal.y - s.y);
      for (var d = 0; d <= len; d += 0.25) pts.air.push({ x: s.x + (geo.goal.x - s.x) * d / len, y: s.y + (geo.goal.y - s.y) * d / len });
    });
    if (Object.keys(autoCov).length > 40) autoCov = {};
    return (autoCov[key] = pts);
  }
  // the share of flyers among the shadows the stage still has to send (0 where the waves have no end)
  function flyersAhead(st) {
    if (st.endless || !(st.rules >= 13)) return 0;   // older saved adventures go on as they began
    var fly = 0, all = 0;
    for (var n = st.wave + 1; n <= totalWaves(st); n++) (wavePreview(st, n) || []).forEach(function (g) { all += g.count; if (g.flying) fly += g.count; });
    return all ? fly / all : 0;
  }
  function autoTile(st, type, g) {
    var pts = lanePoints(st), def = TOWERS[type], sky = def && def.air ? Math.min(SKY_MAX, flyersAhead(st) * SKY_K) : 0;
    var r = 1.5;
    try { var lv = TOWERS[type] ? gradeLv(st, { type: type, g: g || 1, lvl: 0 }) : null; if (lv && lv.range) r = lv.range > 9 ? 3 : lv.range; } catch (e) { /* default reach */ }
    function reach(list, cx, cy) { for (var k = 0, n = 0, q; k < list.length; k++) { q = list[k]; if ((q.x - cx) * (q.x - cx) + (q.y - cy) * (q.y - cy) <= r * r) n++; } return n; }
    var best = null, bv = -1, n;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (!isBuildable(st.map, x, y, gardenRules(st)) || towerAt(st, x, y)) continue;
      n = reach(pts.ground, x + 0.5, y + 0.5);
      if (sky) n = (1 - sky) * n / pts.ground.length + sky * reach(pts.air, x + 0.5, y + 0.5) / pts.air.length;
      if (n > bv) { bv = n; best = { x: x, y: y }; }
    }
    return best;
  }
  // Formation bookmarks are optional run metadata, never stat or economy modifiers.
  // Restoring emits the same z actions as individual non-merging drags, so old replay rules stay intact.
  function coveredPathSegments(st, t, x, y) {
    // Relink / swap on a shadow with its own towers, discovery and event lists.
    // The combat state, replay and RNG stay untouched even if the move reveals a new combo.
    if (x !== t.x || y !== t.y) {
      var shadow = Object.assign({}, st, {
        towers: st.towers.map(function (tower) { return Object.assign({}, tower); }),
        found: (st.found || []).slice(), events: [], log: null
      });
      var move = rearrange(shadow, t.id, x, y);
      if (!move.ok) return 0;
      st = shadow; t = move.tower;
    }
    var r = effLv(st, t).range, count = 0;
    mapGeo(st.map, gardenRules(st)).paths.forEach(function (path) {
      path.segs.forEach(function (seg) {
        var ox = x + .5 - seg.ax, oy = y + .5 - seg.ay;
        var d = Math.max(0, Math.min(seg.len, ox * seg.dx + oy * seg.dy));
        if (inRange({ cx: x + .5, cy: y + .5 }, { x: seg.ax + d * seg.dx, y: seg.ay + d * seg.dy }, r)) count++;
      });
    });
    return count;
  }
  // Read-only geometry, not a DPS or win forecast. Each lane keeps its own denominator.
  // Circle/segment intersection measures real covered travel, rather than counting
  // a tiny corner contact as a whole segment. Candidate swaps use recomputed links.
  function placementFootprint(st, tower, x, y) {
    if (!st || !tower || !Number.isInteger(x) || !Number.isInteger(y) || !isBuildable(st.map,x,y,gardenRules(st))) return null;
    if (x !== tower.x || y !== tower.y) {
      var shadow = Object.assign({},st,{ towers:st.towers.map(function(t){return Object.assign({},t);}), found:(st.found||[]).slice(),events:[],log:null });
      var moved = rearrange(shadow,tower.id,x,y);
      if (!moved.ok) return null;
      st=shadow; tower=moved.tower;
    }
    var geo=mapGeo(st.map,gardenRules(st)), lv=effLv(st,tower), r=lv.range, cx=x+.5, cy=y+.5;
    function span(ax,ay,dx,dy,len) {
      var ox=cx-ax,oy=cy-ay,u=ox*dx+oy*dy,perp=Math.max(0,ox*ox+oy*oy-u*u);
      if (perp>=r*r) return 0;
      var reach=Math.sqrt(r*r-perp);
      return Math.max(0,Math.min(len,u+reach)-Math.max(0,u-reach));
    }
    function lane(covered,total){return {covered:covered,total:total,percent:total>0?Math.max(0,Math.min(100,Math.round(100*covered/total))):0};}
    return { range:r, damage:lv.dmg == null ? null : lv.dmg,
      ground:geo.paths.map(function(p){var n=0;p.segs.forEach(function(s){n+=span(s.ax,s.ay,s.dx,s.dy,s.len);});return lane(n,p.total);}),
      air:geo.flyStarts.map(function(s){var dx=geo.goal.x-s.x,dy=geo.goal.y-s.y,len=Math.sqrt(dx*dx+dy*dy);return lane(len?span(s.x,s.y,dx/len,dy/len,len):0,len);}),
      airPower:TOWERS[tower.type].air?1:(st.rules>=4?AIR4:0)
    };
  }
  function formationReady(st) { return !!(st && st.rules >= 4 && !st.result && !st.enemies.length && !st.queue.length); }
  function captureFormation(st) {
    if (!formationReady(st) || !st.towers.length) return null;
    return st.towers.map(function (t) { return [t.id, t.x, t.y, t.type, t.g]; });
  }
  function checkFormation(st, layout) {
    if (!formationReady(st)) return 'busy';
    if (!Array.isArray(layout) || !layout.length || layout.length > COLS * ROWS || layout.length !== st.towers.length) return 'changed';
    var ids = {}, tiles = {};
    for (var i = 0; i < layout.length; i++) {
      var p = layout[i];
      if (!Array.isArray(p) || p.length !== 5 || !Number.isInteger(p[0]) || !Number.isInteger(p[1]) || !Number.isInteger(p[2])) return 'changed';
      var t = towerById(st, p[0]), key = p[1] + ',' + p[2];
      if (!t || ids[p[0]] || tiles[key] || t.type !== p[3] || t.g !== p[4] || !isBuildable(st.map, p[1], p[2], gardenRules(st))) return 'changed';
      ids[p[0]] = tiles[key] = true;
    }
    return null;
  }
  function restoreFormation(st, layout) {
    var err = checkFormation(st, layout); if (err) return { ok: false, err: err };
    if (st.log && st.log.length + layout.length > 5000) return { ok: false, err: 'log' };
    var count = 0;
    layout.forEach(function (p) { var t = towerById(st, p[0]); if (t.x !== p[1] || t.y !== p[2]) { rearrange(st, p[0], p[1], p[2]); count++; } });
    return { ok: true, moved: count };
  }
  // merge two lanterns that are both still waiting in the hand: hand[i] joins hand[j]
  function canMergeHand(st, i, j) {
    if (st.result) return 'over';
    var a = st.hand && st.hand[i], b = st.hand && st.hand[j];
    if (!a || !b || i === j) return 'none';
    return mergeResult(b, a, st) ? null : 'nomerge';
  }
  function mergeHand(st, i, j) {
    var err = canMergeHand(st, i, j);
    if (err) return { ok: false, err: err };
    var a = st.hand[i], b = st.hand[j], res = mergeResult(b, a, st);
    var it = { t: res.t, g: res.g, s: a.s + b.s };
    if (a.sh || b.sh) it.sh = 1;
    if (!res.uniq && (a.sl || b.sl)) it.sl = (a.sl || 0) + (b.sl || 0);
    st.hand[j] = it; st.hand.splice(i, 1);
    if (res.legend) legendBorn(st, res.t, res.g, null, null, 'hand');
    else if (res.uniq) uniqueBorn(st, res.t, res.g, null, null, 'hand');
    else if (res.recipe && st.recipes.indexOf(res.recipe) < 0) { st.recipes.push(res.recipe); emit(st, { k: 'recipe', id: res.recipe, hand: true }); }
    emit(st, { k: 'merge', type: res.t, g: res.g, recipe: res.recipe || null, hand: true, shiny: !!it.sh });
    logMove(st, ['h', i, j]);
    return { ok: true, item: it, index: j > i ? j - 1 : j, merged: res };
  }
  // every lantern pair that would merge right now (for hints and the bot)
  function mergeTargets(st, item) {
    return st.towers.filter(function (t) { return mergeResult({ t: t.type, g: t.g }, item, st); });
  }
  var KIND_GREAT_CHANCE = 0.1; // One authoritative probability for both purchase and read-only preview.
  function kindUpgrade(st, type) {
    if (st.result || !(st.rules >= 4) || TOWER_ORDER.indexOf(type) < 0) return { ok: false, err: 'none' };
    var c = kupCost(st, type);
    if (st.gold < c) return { ok: false, err: 'gold' };
    var before = kindDmg(st, type), from = st.kup[type] || 0;
    // a great success now and then: two levels at once (never a failure)
    var great = srand(st) < KIND_GREAT_CHANCE;
    st.gold -= c; st.kup[type] = from + (great ? 2 : 1); st.pv++;
    var to = st.kup[type], ms = 0;
    for (var l = from + 1; l <= to; l++) if (kupMilestone(l)) ms = l;
    // the kind feels it at once: every lantern of it fires straight away
    st.towers.forEach(function (t) { if (t.type === type || (TOWERS[t.type].special && kupLv(st, t.type) > 0)) { t.cd = 0; if (t.type === type) emit(st, { k: 'kupfx', x: t.cx, y: t.cy, type: type }); } });
    logMove(st, ['k', TOWER_ORDER.indexOf(type)]);
    var ab = ms && ms <= 30 ? KUP_ABIL[type][ms / 5 - 1] : null;
    emit(st, { k: 'kup', type: type, lvl: to, great: great, ms: ms, ab: ab ? ab[0] : null, star: kupStar(to) > kupStar(from), before: before, after: kindDmg(st, type), pick: kupPicks(st, type) > 0 });
    return { ok: true, lvl: to, great: great, milestone: ms };
  }
  // legend upgrades: only for a legend that is in the garden or the hand
  function ownsLegend(st, type) {
    return st.towers.some(function (t) { return t.type === type; }) || st.hand.some(function (h) { return h.t === type; });
  }
  function lskillDmg(st, type) {
    var lv = gradeLv(st, { type: type, g: 3, lvl: 2 });
    return Math.round(lv.sk || 0);
  }
  function canLegendUp(st, type) {
    if (st.result) return 'over';
    if (!(st.rules >= 6) || !LEGENDS[type]) return 'none';
    if (!ownsLegend(st, type)) return 'none';
    if (st.gold < lupCost(st, type)) return 'gold';
    return null;
  }
  function legendUpgrade(st, type) {
    var err = canLegendUp(st, type);
    if (err) return { ok: false, err: err };
    var c = lupCost(st, type), before = lskillDmg(st, type);
    if (!st.lup) st.lup = {};
    st.gold -= c; st.lup[type] = lupLv(st, type) + 1; st.pv++;
    var to = st.lup[type], ms = to % 5 === 0 ? to : 0;
    logMove(st, ['l', LEGEND_ORDER.indexOf(type)]);
    // a milestone fires the skill at once, so the change is seen right away
    if (ms) st.towers.forEach(function (t) { if (t.type === type) t.sk = Math.min(t.sk == null ? 0 : t.sk, 0.3); });
    emit(st, { k: 'lup', type: type, lvl: to, ms: ms, before: before, after: lskillDmg(st, type) });
    return { ok: true, lvl: to, milestone: ms };
  }
  function sellHand(st, hi) {
    var it = st.hand && st.hand[hi];
    if (!it || st.result) return { ok: false };
    var v = Math.floor(it.s * 0.7);
    st.hand.splice(hi, 1); st.gold += v;
    logMove(st, ['x', hi]);
    return { ok: true, gold: v };
  }
  // a lantern's strength as one number (for sorting what the adventure carries)
  function power(it) { return dpow(2.1, it.g - 1) * (TOWERS[it.t].special ? 2 : 1); }
  function chainCarry4(st) {
    var o = stageOf(st.map), bag = st.hand.map(function (b) { var c = { t: b.t, g: b.g, s: b.s }; if (b.sh) c.sh = 1; if (b.sl) c.sl = b.sl; return c; });
    st.towers.forEach(function (t) { var c = { t: t.type, g: t.g, s: t.spent }; if (t.sh) c.sh = 1; if (t.sl) c.sl = t.sl; bag.push(c); });
    bag.sort(function (a, b) { return power(b) - power(a) || b.s - a.s; });
    var gold = st.gold;
    bag.slice(TUNE.bag).forEach(function (b) { gold += Math.floor(b.s * 0.7); });
    var kup = {}, kbr = {}; for (var k in st.kup) kup[k] = st.kup[k];
    for (k in st.kbr) kbr[k] = st.kbr[k].slice();
    var out = { n: (st.chain || 0) + 1, gold: Math.min(gold, TUNE.carry), lives: Math.min(st.maxLives, st.lives + (o && o.n === STAGE_N ? CHAIN_HEAL : 0)), bag: bag.slice(0, TUNE.bag), kup: kup, kbr: kbr, summons: st.summons || 0 };
    if (st.head) out.head = st.head;
    if (st.rules >= 6) { out.lpity = st.lpity || 0; out.lup = {}; for (k in (st.lup || {})) out.lup[k] = st.lup[k]; }
    if (st.rules >= 13) { out.rseed = st.rseed; out.rb = knownRecipes(st).map(function (r) { return r.out; }); out.ub = {}; for (k in (st.ub || {})) out.ub[k] = st.ub[k]; if (st.first1) out.first = 1; }
    return out;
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
      var lvI = st.rules >= 4 ? effLv(st, t) : TOWERS[t.type].levels[t.lvl];
      if (lvI.income) {
        var inc = Math.round(lvI.income * (st.rules >= 4 ? 1 : (t.fx && t.fx.income || 1)));
        income += inc;
        emit(st, { k: 'coin', x: t.cx, y: t.cy, gold: inc });
      }
    });
    if (st.sea) income = Math.round(income * seaMult(st, 'gold'));
    st.gold += income; st.stats.earned += income;
    var scale = hpScale(st, n);
    if (st.rules >= 5) {
      var plan = wavePlan(st, n);
      schedule5(st, plan, n, st.time + 0.4, scale).forEach(function (q) { st.queue.push(q); });
      emit(st, { k: 'wave', n: n, boss: !!plan.tier, tier: plan.tier, mod: plan.mod });
      return { ok: true, bonus: bonus, income: income };
    }
    var groups = waveGroups(st, n);
    var geo = mapGeo(st.map, gardenRules(st));
    var at = st.time + 0.4, pathRot = 0;
    groups.forEach(function (g) {
      var def = ENEMIES[g.type];
      var cnt = st.mut && st.mut.count ? Math.ceil(g.count * st.mut.count) : g.count;
      for (var i = 0; i < cnt; i++) {
        st.queue.push({ at: at, type: g.type, path: pathRot % geo.paths.length, scale: bossSoft(st, def, scale), wave: n });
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
    var geo = mapGeo(st.map, gardenRules(st));
    var hp = Math.min(1e300, Math.round(def.hp * scale));
    var e = {
      id: st.nextId++, type: type, hp: hp, maxHp: hp, armor: def.armor, speed: def.speed * (st.mut && st.mut.speed || 1),
      flying: !!def.flying, path: pathIdx, dist: dist || 0, x: 0, y: 0, slow: 0, slowT: 0, brittleT: 0,
      healCd: def.healCd || 0, summonCd: def.summonCd || 0, flash: 0, scale: scale, wob: rand(st) * 6.28
    };
    if (def.shield) { e.sh = e.shMax = Math.round(hp * def.shield); e.shT = 0; }
    if (e.flying) {
      var s = geo.flyStarts[pathIdx % geo.flyStarts.length];
      e.fx = s.x; e.fy = s.y;
      var dx = geo.goal.x - s.x, dy = geo.goal.y - s.y, L = dhypot(dx, dy);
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
      var p = pathPos(mapGeo(st.map, gardenRules(st)).paths[e.path], e.dist);
      e.x = p.x; e.y = p.y; e.dx = p.dx; e.dy = p.dy;
    }
  }
  function remaining(st, e) {
    if (e.flying) return e.flen - e.dist;
    return mapGeo(st.map, gardenRules(st)).paths[e.path].total - e.dist;
  }
  // predicted position after t seconds (no slow change)
  function predict(st, e, t) {
    var d = e.dist + e.speed * (1 - e.slow) * t;
    if (e.flying) return { x: e.fx + e.fdx * d, y: e.fy + e.fdy * d };
    var p = pathPos(mapGeo(st.map, gardenRules(st)).paths[e.path], Math.min(d, mapGeo(st.map, gardenRules(st)).paths[e.path].total));
    return { x: p.x, y: p.y };
  }

  // ---------------------------------------------------------------- combat
  function damage(st, e, raw, opt) {
    if (e.hp <= 0) return 0;
    opt = opt || {};
    var dmg = opt.pierce ? raw : Math.max(raw * 0.25, raw - e.armor);
    if (e.brittleT > 0) dmg *= 1 + e.brittleAmt;
    dmg = Math.max(0.5, dmg);
    if (e.sh > 0) {
      var ab = Math.min(e.sh, dmg); e.sh -= ab; e.shT = 2;
      if (e.sh <= 0) emit(st, { k: 'shieldBreak', x: e.x, y: e.y });
      if (dmg - ab <= 0) { e.flash = 0.12; if (!opt.quiet) emit(st, { k: 'hit', x: e.x, y: e.y, dmg: ab, kind: 'shield', id: e.id }); return ab; }
      dmg -= ab;
    }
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
    if (st.meta && st.meta.bounty) bounty = Math.round(bounty * (1 + 0.04 * st.meta.bounty));
    if (st.sea) bounty = Math.round(bounty * seaMult(st, 'gold'));
    st.gold += bounty; st.stats.earned += bounty; st.stats.kills++;
    if (tower) tower.kills++;
    // events only (never saved): how close to the end of the path it fell, and which lantern got it
    var tot = e.flying ? e.flen : mapGeo(st.map, gardenRules(st)).paths[e.path].total;
    emit(st, { k: 'kill', x: e.x, y: e.y, type: e.type, gold: bounty, r: def.r, boss: !!def.boss, near: tot > 0 && e.dist > 0 && remaining(st, e) <= tot * 0.1, tw: tower ? tower.id : 0 });
    if (st.rules >= 13) wonderKill(st, e, def, bounty);
    if (def.splits) {
      for (var i = 0; i < def.splits; i++) {
        var back = (i - 1) * 0.22;
        var m = spawnEnemy(st, 'mite', e.path, e.scale, Math.max(0, e.dist + back));
        if (e.flying) { m.x = e.x; m.y = e.y; }
        if (e.w) m.w = e.w;
      }
    }
  }

  function inRange(t, e, r) {
    var dx = e.x - t.cx, dy = e.y - t.cy;
    return dx * dx + dy * dy <= r * r;
  }
  // rules 4: every lantern can reach the sky (ground-only ones at 60%), so a draw is never useless
  var AIR4 = 0.6;
  function canHit(def, e, st) { return e.flying ? def.air || (st && st.rules >= 4) : def.ground; }

  function pickTarget(st, t, def, lv) {
    var best = null, bestV = 0;
    for (var i = 0; i < st.enemies.length; i++) {
      var e = st.enemies[i];
      if (e.hp <= 0 || !canHit(def, e, st) || !inRange(t, e, lv.range)) continue;
      if (e.dist < 0 && !e.flying) continue;
      var v;
      if (t.target === 'first') v = -remaining(st, e);
      else if (t.target === 'last') v = remaining(st, e);
      else if (t.target === 'strong') v = e.hp + (e.flying && lv.airMul ? e.hp : 0);
      else v = -dhypot(e.x - t.cx, e.y - t.cy);
      if (!best || v > bestV) { best = e; bestV = v; }
    }
    return best;
  }

  function enemyById(st, id) {
    for (var i = 0; i < st.enemies.length; i++) if (st.enemies[i].id === id) return st.enemies[i];
    return null;
  }

  function updateTower(st, t, dt) {
    var def = TOWERS[t.type], lv = effLv(st, t), kind = KIND[t.type];
    t.cd -= dt;
    if (kind === 'beam') {
      var cur = t.beam ? enemyById(st, t.beam) : null;
      if (!cur || cur.hp <= 0 || !inRange(t, cur, lv.range + 0.15)) {
        var nt = pickTarget(st, t, def, lv);
        if (!nt) { t.beam = 0; t.beamT = 0; return; }
        if (!cur || nt.id !== cur.id) t.beamT = lv.heat ? t.beamT * 0.5 : 0;   // the noon sun keeps half its heat for the next one
        cur = nt; t.beam = nt.id;
      }
      t.beamT += dt;
      var f = Math.min(1, (lv.warm || 0) + t.beamT / lv.ramp);
      if (lv.chill) { var cap0 = ENEMIES[cur.type].slowCap, cs0 = Math.min(lv.chill, cap0 != null ? cap0 : 1); if (cs0 >= cur.slow || cur.slowT <= 0) cur.slow = cs0; cur.slowT = Math.max(cur.slowT, 0.3); }
      if (lv.brit) { cur.brittleAmt = Math.max(cur.brittleT > 0 ? cur.brittleAmt || 0 : 0, lv.brit); cur.brittleT = Math.max(cur.brittleT, 0.5); }
      var dps = lv.dpsMin + (lv.dpsMax - lv.dpsMin) * f;
      if (lv.heat) dps *= 1 + lv.heat * t.beamT;   // the noon sun never stops heating up on one shadow
      t.aim = datan2(cur.y - t.cy, cur.x - t.cx);
      damage(st, cur, dps * dt, { pierce: true, tower: t, quiet: true });
      t.beamAcc = (t.beamAcc || 0) + dps * dt;
      if (t.beamAcc >= 12 || cur.hp <= 0) { emit(st, { k: 'hit', x: cur.x, y: cur.y, dmg: t.beamAcc, kind: 'beam' }); t.beamAcc = 0; }
      return;
    }
    if (t.cd > 0) return;
    if (kind === 'pulse') {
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
      if (any) { emit(st, { k: 'pulse', x: t.cx, y: t.cy, r: lv.range, type: 'frost', tw: t.type, tint: def.special ? def.color : null }); t.cd = lv.rate; }
      return;
    }
    var tg = pickTarget(st, t, def, lv);
    if (!tg) return;
    t.cd = lv.rate;
    t.aim = datan2(tg.y - t.cy, tg.x - t.cx);
    // critical hits come in a fixed, even pattern (no dice), so replays stay exact
    var crit = 1;
    if (t.type === 'fox') { t.nshot = (t.nshot || 0) + 1; if (t.nshot % 7 === 0) { crit = 10; emit(st, { k: 'crit', x: tg.x, y: tg.y }); emit(st, { k: 'paw', x: tg.x, y: tg.y }); } }
    else if (lv.crit) { t.nshot = (t.nshot || 0) + 1; if ((t.nshot * 0.6180339887) % 1 < lv.crit) { crit = 3; emit(st, { k: 'crit', x: tg.x, y: tg.y }); } }
    if (kind === 'arc') {
      var fl = 0.6;
      var p = predict(st, tg, fl);
      st.shots.push({ k: 'arc', sx: t.cx, sy: t.cy, tx: p.x, ty: p.y, t: 0, dur: fl, dmg: lv.dmg * crit, splash: lv.splash, tower: t.id, brit: lv.brit || 0 });
    } else {
      var sk = def.shot || t.type;
      var spd = sk === 'needle' ? 16 : sk === 'hive' ? 6 : 10;
      var tgs = [tg];
      if (lv.multi) {
        // more targets: the next ones the lantern would have picked
        var others = st.enemies.filter(function (e) { return e !== tg && e.hp > 0 && canHit(def, e, st) && inRange(t, e, lv.range) && (e.dist >= 0 || e.flying); });
        others.sort(function (a, b) { return remaining(st, a) - remaining(st, b); });
        tgs = tgs.concat(others.slice(0, lv.multi));
      }
      tgs.forEach(function (e) {
        var shot = { k: sk, x: t.cx, y: t.cy, target: e.id, spd: spd, dmg: lv.dmg * crit, airMul: lv.airMul || 1, tower: t.id, lx: e.x, ly: e.y };
        if (lv.chill) shot.chill = lv.chill;
        if (lv.brit) shot.brit = lv.brit;
        if (lv.pierce) shot.pierce = 1;
        if (lv.bow) { shot.bow = Math.floor(lv.bow + Math.max(0, (t.g || 1) - 3)); shot.seen = []; }
        if (def.uniq) shot.u = t.type;
        st.shots.push(shot);
      });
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
            if (e.hp <= 0 || (e.flying && !(st.rules >= 4))) continue;
            var d = dhypot(e.x - s.tx, e.y - s.ty);
            if (d <= s.splash + ENEMIES[e.type].r * 0.5) {
              var fall = d < s.splash * 0.4 ? 1 : 0.65;
              if (s.brit) { e.brittleAmt = e.brittleT > 0 ? Math.max(e.brittleAmt || 0, s.brit) : s.brit; e.brittleT = Math.max(e.brittleT, 1.5); }
              damage(st, e, s.dmg * fall * (e.flying ? AIR4 : 1), { tower: tw, kind: 'boom' });
              hitAny++;
            }
          }
          emit(st, { k: 'boom', x: s.tx, y: s.ty, r: s.splash, n: hitAny });
          continue;
        }
        keep.push(s);
        continue;
      }
      if (s.bee) { if (stepBee(st, s, dt, tw)) keep.push(s); continue; }
      var tg = enemyById(st, s.target);
      if (tg && tg.hp > 0) { s.lx = tg.x; s.ly = tg.y; }
      var dx = s.lx - s.x, dy = s.ly - s.y, dist = dhypot(dx, dy);
      var step = s.spd * dt;
      if (dist <= step + 0.08) {
        if (tg && tg.hp > 0) {
          if (s.chill) { var cap = ENEMIES[tg.type].slowCap; var cs = Math.min(s.chill, cap != null ? cap : 1); if (cs > tg.slow || tg.slowT <= 0) tg.slow = Math.max(tg.slow, cs); tg.slowT = Math.max(tg.slowT, 0.8); }
          if (s.brit) { tg.brittleAmt = tg.brittleT > 0 ? Math.max(tg.brittleAmt || 0, s.brit) : s.brit; tg.brittleT = Math.max(tg.brittleT, 1.5); }
          damage(st, tg, s.dmg * (tg.flying ? (TOWERS[s.k].air ? s.airMul : AIR4) : 1), { tower: tw, kind: s.k, pierce: !!s.pierce });
          if (s.bow > 0) {
            // the rainbow leaps to the nearest shadow it has not touched yet, stronger every time
            s.seen.push(tg.id); var nx = null, nd = 2.6;
            for (var b = 0; b < st.enemies.length; b++) { var be = st.enemies[b]; if (be.hp <= 0 || s.seen.indexOf(be.id) >= 0) continue; var bd = dhypot(be.x - tg.x, be.y - tg.y); if (bd < nd) { nx = be; nd = bd; } }
            if (!nx && s.seen.length > 1 && st.enemies.some(function (o) { return o.hp > 0 && o.id !== tg.id && dhypot(o.x - tg.x, o.y - tg.y) < 2.6; })) { s.seen = [tg.id]; s.bow--; keep.push(s); s.target = tg.id; continue; }
            if (nx) { emit(st, { k: 'bow', x: tg.x, y: tg.y, x2: nx.x, y2: nx.y, n: s.seen.length }); s.x = tg.x; s.y = tg.y; s.target = nx.id; s.bow--; s.dmg *= 1.18; s.spd = 16; keep.push(s); continue; }
          }
        }
        else if (!tg || tg.hp <= 0) {
          // retarget a nearby enemy so shots aren't wasted
          var alt = null, ad = 0.7;
          for (var k = 0; k < st.enemies.length; k++) {
            var en = st.enemies[k];
            if (en.hp <= 0) continue;
            var dd = dhypot(en.x - s.x, en.y - s.y);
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

  // ---------------------------------------------------------------- legend skills
  function updateLegends(st, dt) {
    for (var i = 0; i < st.towers.length; i++) {
      var t = st.towers[i], d = LEGENDS[t.type];
      if (!d) continue;
      if (t.sk == null) t.sk = 3;
      t.sk -= dt;
      if (t.sk > 0) continue;
      var any = false;
      for (var j = 0; j < st.enemies.length && !any; j++) if (st.enemies[j].hp > 0 && st.enemies[j].dist > 0) any = true;
      if (!any) { t.sk = 0; continue; }
      var L = lupLv(st, t.type), sk = lskillAt(t.type, L);
      fireLegend(st, t, d, sk, L);
      t.sk = sk.cd;
    }
  }
  // Two rules keep a round from going on forever: heals fade (healFade) and stomps wear off (stompPush). Every run has
  // them, saved ones too, except today's and this week's, whose share codes replay move for move.
  function roundsEnd(st) { return !st.daily && !st.week; }
  // how far a stomp throws shadow e: each one works less on a shadow already stomped, whichever giant did it.
  // Before, two giants threw a Shield Bug back faster than it walked, again and again, and no lantern could break its shield.
  function stompPush(st, e, amt) {
    if (!roundsEnd(st)) return amt;
    var k = e.stomped || 0; e.stomped = k + 1;
    return amt * dpow(TUNE.stompTire, k);
  }
  function fireLegend(st, t, d, sk, L) {
    var lv = effLv(st, t), D = (lv.sk || 0) * TUNE.lsk, total = 0, pts = [], live = [];
    st.enemies.forEach(function (e) { if (e.hp > 0 && e.dist > 0) live.push(e); });
    function hit(e, amt) {
      if (e.hp <= 0) return;
      var before = e.hp + (e.sh || 0);
      damage(st, e, amt * (ENEMIES[e.type].boss ? LEGEND_BOSS : 1), { pierce: true, tower: t, quiet: true, kind: 'legend' });
      total += Math.max(0, before - Math.max(0, e.hp) - (e.sh || 0));
    }
    d.skill.forEach(function (s) {
      if (s === 'chain') {
        // lightning jumps from the shadow nearest the garden back along the path
        var order = live.slice().sort(function (a, b) { return remaining(st, a) - remaining(st, b); }).slice(0, sk.chain);
        order.forEach(function (e, k) { if (pts.length < 40) pts.push(Math.round(e.x * 100) / 100, Math.round(e.y * 100) / 100); hit(e, D * (1 - Math.min(0.5, 0.04 * k))); });
      } else if (s === 'burst') {
        for (var n = 0; n < sk.echo; n++) live.forEach(function (e) {
          if (e.hp <= 0) return;
          if (n === 0) { e.brittleAmt = Math.max(e.brittleT > 0 ? e.brittleAmt || 0 : 0, sk.brit); e.brittleT = Math.max(e.brittleT, sk.britT); }
          hit(e, D * (n ? 0.5 : 0.8));
        });
      } else if (s === 'time') {
        live.forEach(function (e) {
          if (e.hp <= 0) return;
          var def = ENEMIES[e.type], cap = def.slowCap != null ? def.slowCap : 1, v = Math.min(def.boss ? 0.35 : sk.slow, cap);
          if (v >= e.slow || e.slowT <= 0) e.slow = v;
          e.slowT = Math.max(e.slowT, def.boss ? sk.slowT * 0.5 : sk.slowT);
          hit(e, D * 0.4);
        });
      } else if (s === 'stomp') {
        live.forEach(function (e) {
          if (e.hp <= 0) return;
          if (!e.flying && !ENEMIES[e.type].boss) { e.dist = Math.max(0, e.dist - stompPush(st, e, sk.push)); placeEnemy(st, e); }
          hit(e, D * (e.flying ? 0.5 : 1));
        });
      }
    });
    emit(st, { k: 'lskill', type: t.type, tier: d.tier, skill: d.skill.slice(), x: t.cx, y: t.cy, dmg: Math.round(total), n: live.length, pts: pts, lv: L, m: Math.floor(L / 5) });
  }

  // ---------------------------------------------------------------- rules 13: what the wonders do
  function wonderKill(st, e, def, bounty) {
    var i, t, lv, paid = false;
    if (e.frz > 0 && !def.boss) {
      // a frozen shadow bursts into shards: its neighbours lose a share of what it had, and may burst in turn
      var amt = e.maxHp * 0.35; e.frz = 0;
      emit(st, { k: 'shatter', x: e.x, y: e.y });
      for (i = 0; i < st.enemies.length; i++) { var o = st.enemies[i]; if (o !== e && o.hp > 0 && dhypot(o.x - e.x, o.y - e.y) <= 1.15) damage(st, o, amt, { pierce: true, quiet: true, kind: 'legend' }); }
    }
    for (i = 0; i < st.towers.length; i++) {
      t = st.towers[i];
      if (t.type === 'beequeen') {
        lv = effLv(st, t);
        var cap = lv.bees + 2 * Math.max(0, t.g - 3), have = 0;
        for (var k = 0; k < st.shots.length; k++) if (st.shots[k].bee && st.shots[k].tower === t.id) have++;
        if (have + (t.nb || 0) < cap) { t.nb = (t.nb || 0) + 1; emit(st, { k: 'bee', x: e.x, y: e.y, tx: t.cx, ty: t.cy }); if (!t.nbx) t.nbx = []; t.nbx.push(e.x, e.y); }
      } else if (t.type === 'honey' && !paid) {
        lv = effLv(st, t);
        if (!inRange(t, e, lv.range)) continue;
        paid = true;                                        // one shadow fills one pot
        st.gold += bounty; st.stats.earned += bounty; t.jar = (t.jar || 0) + 1;
        emit(st, { k: 'coin', x: e.x, y: e.y, gold: bounty });
        if (t.jar >= 12) {
          t.jar = 0;
          var pot = Math.round((10 + 2 * st.wave + 4 * (st.chain || 0)) * (1 + 0.25 * (t.g - 2)));
          st.gold += pot; st.stats.earned += pot;
          emit(st, { k: 'jackpot', x: t.cx, y: t.cy, gold: pot, r: lv.range });
          st.enemies.slice().forEach(function (o) { if (o.hp > 0 && inRange(t, o, lv.range)) damage(st, o, lv.sk, { pierce: true, tower: t, kind: 'boom' }); });
        }
      }
    }
  }
  // a bee follows one shadow after another; bees left over circle their queen until the next wave
  function stepBee(st, s, dt, queen) {
    if (!queen || queen.type !== 'beequeen') return false;
    var tg = s.target ? enemyById(st, s.target) : null, i;
    if (s.wait > 0) { s.wait -= dt; s.x += s.vx * dt; s.y += s.vy * dt; return true; }
    if (!tg || tg.hp <= 0) {
      tg = null; var bd = 1e9;
      for (i = 0; i < st.enemies.length; i++) { var e = st.enemies[i]; if (e.hp <= 0 || (e.dist < 0 && !e.flying)) continue; var d = dhypot(e.x - s.x, e.y - s.y) + (s.id % 5) * 0.4 * (i % 3); if (d < bd) { bd = d; tg = e; } }
      s.target = tg ? tg.id : 0;
    }
    var gx, gy;
    if (tg) { gx = tg.x; gy = tg.y; } else { var a = st.time * 1.6 + s.id * 2.4; gx = queen.cx + 0.7 * cosT(a); gy = queen.cy - 0.2 + 0.45 * cosT(a - 1.5707963267948966); }
    var dx = gx - s.x, dy = gy - s.y, dist = dhypot(dx, dy), stp = (tg ? 5.5 : 3) * dt;
    if (tg && dist <= stp + 0.1) {
      damage(st, tg, effLv(st, queen).sk, { tower: queen, kind: 'hive' });
      s.hits--; s.wait = 0.28; s.vx = -dy / (dist || 1) * 2.2; s.vy = dx / (dist || 1) * 2.2 - 0.6;
      return s.hits > 0;
    }
    if (dist > 0.01) { s.x += dx / dist * Math.min(stp, dist); s.y += dy / dist * Math.min(stp, dist); }
    return true;
  }
  // cosine from a short table, the same in every browser
  var COS_T = [1, 0.9238795325112867, 0.7071067811865476, 0.3826834323650898, 0, -0.3826834323650898, -0.7071067811865476, -0.9238795325112867, -1, -0.9238795325112867, -0.7071067811865476, -0.3826834323650898, 0, 0.3826834323650898, 0.7071067811865476, 0.9238795325112867];
  function cosT(a) { var u = a / 6.283185307179586 * 16, i = Math.floor(u), f = u - i; i = ((i % 16) + 16) % 16; return COS_T[i] * (1 - f) + COS_T[(i + 1) % 16] * f; }
  function foxGifts(st) {
    st.towers.forEach(function (t) {
      if (t.type !== 'fox') return;
      var pool = st.allowed.filter(function (k) { return !TOWERS[k].special; }), k = pool[Math.floor(srand(st) * pool.length)], g = 1 + Math.floor(Math.max(0, t.g - 2) / 2);
      if (srand(st) < 0.25) g++;
      st.hand.push({ t: k, g: g, s: 0 });
      emit(st, { k: 'gift', type: k, g: g, x: t.cx, y: t.cy, i: st.hand.length - 1 });
    });
  }
  function anyLive(st, t, r) { for (var i = 0; i < st.enemies.length; i++) { var e = st.enemies[i]; if (e.hp > 0 && e.dist > 0 && (!r || inRange(t, e, r))) return true; } return false; }
  function updateWonders(st, dt) {
    var i, j, t, d, lv, e, geo = mapGeo(st.map, gardenRules(st));
    for (i = 0; i < st.towers.length; i++) {
      t = st.towers[i]; d = UNIQUES[t.type];
      if (!d) continue;
      if (t.type === 'beequeen') {
        while (t.nb > 0) { t.nb--; var by = t.nbx.pop(), bx = t.nbx.pop(); st.shots.push({ k: 'hive', bee: 1, id: st.nextId++, x: bx, y: by, target: 0, hits: 4 + Math.floor(t.g / 2), wait: 0.35, vx: 0, vy: -1.2, tower: t.id, lx: bx, ly: by, dmg: 0, spd: 5.5 }); }
        continue;
      }
      if (t.type === 'reaper') {
        lv = effLv(st, t);
        for (j = 0; j < st.enemies.length; j++) {
          e = st.enemies[j];
          if (e.hp <= 0 || e.dist < 0 || !inRange(t, e, lv.range)) continue;
          if (e.hp > e.maxHp * (ENEMIES[e.type].boss ? 0.05 : Math.min(0.4, lv.reap + 0.01 * Math.max(0, t.g - 3)))) continue;
          e.sh = 0; t.sl = (t.sl || 0) + 1;
          emit(st, { k: 'reap', x: e.x, y: e.y, fx: t.cx, fy: t.cy, n: t.sl });
          if (t.sl % 10 === 0) { st.pv++; emit(st, { k: 'soul', x: t.cx, y: t.cy, n: t.sl }); }
          e.hp = 0; t.dealt += e.maxHp * lv.reap; kill(st, e, t);
        }
        continue;
      }
      if (!d.cd) continue;
      if (t.sk == null) t.sk = 1;
      t.sk -= dt;
      if (t.sk > 0) continue;
      if (t.type === 'thorn') { layThorn(st, t, geo); t.sk = d.cd; continue; }
      lv = effLv(st, t);
      var local = t.type === 'icejail' || t.type === 'whirl';
      if (!anyLive(st, t, local ? lv.range : 0)) { t.sk = 0; continue; }
      castWonder(st, t, lv, geo);
      t.sk = d.cd;
    }
    // goblin fire runs up the path, burning and pushing back whatever it meets
    for (i = st.walk.length - 1; i >= 0; i--) {
      var w = st.walk[i], P = geo.paths[w.path % geo.paths.length];
      w.d -= 2.6 * dt;
      var pp = pathPos(P, Math.max(0, w.d)); w.x = pp.x; w.y = pp.y;
      var src = towerById(st, w.tower);
      for (j = 0; j < st.enemies.length; j++) {
        e = st.enemies[j];
        if (e.hp <= 0 || e.dist < 0 || w.hit[e.id] > st.time || dhypot(e.x - w.x, e.y - w.y) > 0.62) continue;
        w.hit[e.id] = st.time + 0.6;
        damage(st, e, w.dmg, { tower: src, pierce: true, kind: 'boom' });
        if (e.hp > 0 && !ENEMIES[e.type].boss) { e.dist = Math.max(0, e.dist - tire(e, 0.6)); placeEnemy(st, e); }
      }
      if (w.d <= 0) st.walk.splice(i, 1);
    }
    for (i = st.traps.length - 1; i >= 0; i--) {
      var tp = st.traps[i];
      for (j = 0; j < st.enemies.length; j++) {
        e = st.enemies[j];
        if (e.hp <= 0 || e.flying || e.dist < 0 || dhypot(e.x - tp.x, e.y - tp.y) > 0.32) continue;
        var ts = towerById(st, tp.tower), amtT = tp.dmg;
        st.traps.splice(i, 1);
        emit(st, { k: 'thorn', x: tp.x, y: tp.y });
        st.enemies.slice().forEach(function (o) {
          if (o.hp <= 0 || o.flying || dhypot(o.x - tp.x, o.y - tp.y) > 0.75) return;
          var c = ENEMIES[o.type].slowCap; o.slow = Math.max(o.slow, Math.min(0.85, c != null ? c : 1)); o.slowT = Math.max(o.slowT, 0.8);
          damage(st, o, amtT, { tower: ts, pierce: true, kind: 'boom' });
        });
        break;
      }
    }
  }
  // every shove or freeze works less on a shadow that has already been through one, so nothing is held forever
  function tire(e, amt) { var k = e.tired || 0; e.tired = k + 1; return amt * dpow(0.68, k); }
  function layThorn(st, t, geo) {
    var lv = effLv(st, t), cap = lv.traps + 2 * Math.max(0, t.g - 3), mine = 0, i;
    for (i = 0; i < st.traps.length; i++) if (st.traps[i].tower === t.id) { mine++; st.traps[i].dmg = lv.sk; }
    if (mine >= cap) return;
    // the free spot of the path in reach that is furthest from the thorns already there
    var best = null, bv = -1;
    geo.paths.forEach(function (P) {
      for (var d = 0.6; d < P.total - 0.4; d += 0.4) {
        var p = pathPos(P, d);
        if (dhypot(p.x - t.cx, p.y - t.cy) > lv.range) continue;
        var near = 9;
        for (var k = 0; k < st.traps.length; k++) near = Math.min(near, dhypot(p.x - st.traps[k].x, p.y - st.traps[k].y));
        if (near > bv + 0.001) { bv = near; best = p; }
      }
    });
    if (!best || bv < 0.2) return;
    st.traps.push({ x: best.x, y: best.y, tower: t.id, dmg: lv.sk, at: st.time });
    emit(st, { k: 'plant', x: best.x, y: best.y });
  }
  function castWonder(st, t, lv, geo) {
    var live = st.enemies.filter(function (e) { return e.hp > 0 && e.dist > 0; }), i;
    if (t.type === 'icejail') {
      var n = 0;
      live.forEach(function (e) {
        if (!inRange(t, e, lv.range)) return;
        e.frz = Math.max(e.frz || 0, tire(e, 2.4 + 0.1 * Math.min(10, t.g - 2))); n++;
        damage(st, e, lv.sk, { tower: t, pierce: true, kind: 'frost' });
      });
      emit(st, { k: 'wonder', type: t.type, x: t.cx, y: t.cy, r: lv.range, n: n });
    } else if (t.type === 'starfall') {
      // the thickest crowd first, then the next one away from it
      var spots = [], cnt = 5 + Math.min(8, t.g - 2);
      var val = live.map(function (e) { var c = 0; live.forEach(function (o) { if (dhypot(o.x - e.x, o.y - e.y) < 1) c++; }); return { e: e, c: c + (ENEMIES[e.type].boss ? 4 : 0) }; });
      val.sort(function (a, b) { return b.c - a.c || remaining(st, a.e) - remaining(st, b.e); });
      for (i = 0; i < cnt; i++) {
        var v = val[i % val.length].e, dur = 0.55 + i * 0.13, p = predict(st, v, dur * (v.frz > 0 ? 0 : 1));
        spots.push(p.x, p.y);
        st.shots.push({ k: 'arc', star: 1, sx: p.x + 3, sy: p.y - 7, tx: p.x, ty: p.y, t: 0, dur: dur, dmg: lv.sk, splash: 0.95, tower: t.id, brit: 0 });
      }
      emit(st, { k: 'wonder', type: t.type, x: t.cx, y: t.cy, n: cnt, pts: spots });
    } else if (t.type === 'goblin') {
      for (i = 0; i < geo.paths.length; i++) st.walk.push({ path: i, d: geo.paths[i].total, dmg: lv.sk, tower: t.id, hit: {}, x: geo.goal.x, y: geo.goal.y, g: t.g });
      emit(st, { k: 'wonder', type: t.type, x: t.cx, y: t.cy, tx: geo.goal.x, ty: geo.goal.y });
    } else if (t.type === 'whirl') {
      var by = {}, pts = [];
      live.forEach(function (e) { if (inRange(t, e, lv.range) && !e.flying && !ENEMIES[e.type].boss) by[e.path] = Math.min(by[e.path] == null ? 1e9 : by[e.path], e.dist); });
      live.forEach(function (e) {
        if (!inRange(t, e, lv.range)) return;
        if (!ENEMIES[e.type].boss) {
          pts.push(e.x, e.y);
          var pull = tire(e, 3); e.dist = e.flying ? Math.max(0, e.dist - pull * 0.4) : Math.max(0, Math.max(e.dist - pull, by[e.path] - 0.4)); placeEnemy(st, e);
        }
        e.brittleAmt = Math.max(e.brittleT > 0 ? e.brittleAmt || 0 : 0, 0.45); e.brittleT = Math.max(e.brittleT, 2.6);
        damage(st, e, lv.sk, { tower: t, pierce: true, kind: 'frost' });
      });
      emit(st, { k: 'wonder', type: t.type, x: t.cx, y: t.cy, r: lv.range, pts: pts });
    } else if (t.type === 'bell') {
      var got = [];
      st.towers.forEach(function (o) { if (!neighbours(t, o) || o.type === 'bell') return; o.cd = 0; if (o.sk != null) o.sk = Math.min(o.sk, 0.15); got.push(o.cx, o.cy); });
      emit(st, { k: 'wonder', type: t.type, x: t.cx, y: t.cy, r: 1.6, pts: got });
    }
  }

  // Menders: a crowd of them healed faster than a garden could hurt, so a round went on until everything leaked.
  // From a shadow's first heal on, every heal it gets is worth half as much each TUNE.healHalf seconds and nothing
  // once under HEAL_MIN of a full one (about 13 s), however many Menders there are and whenever they arrived.
  var HEAL_MIN = 0.05;
  // how much of a full heal shadow o gets now (1 = all of it); healAt is the time of its first heal
  function healFade(st, o) {
    if (!roundsEnd(st) || o.healAt == null) return 1;
    var f = dpow(0.5, (st.time - o.healAt) / TUNE.healHalf);
    return f < HEAL_MIN ? 0 : f;
  }

  function updateEnemies(st, dt) {
    var geo = mapGeo(st.map, gardenRules(st));
    for (var i = 0; i < st.enemies.length; i++) {
      var e = st.enemies[i];
      if (e.hp <= 0) continue;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
      if (e.brittleT > 0) e.brittleT -= dt;
      if (e.flash > 0) e.flash -= dt;
      var def = ENEMIES[e.type];
      if (def.shield) { if (e.shT > 0) e.shT -= dt; else if (e.sh < e.shMax) e.sh = Math.min(e.shMax, e.sh + e.shMax * 0.3 * dt); }
      if (e.frz > 0) { e.frz -= dt; if (!def.boss) { if (def.shield && e.shT > 0) e.shT -= dt; continue; } }
      e.dist += e.speed * (1 - e.slow) * (e.frz > 0 ? 0.5 : 1) * dt;
      e.wob += dt * (3 + e.speed * 2);
      placeEnemy(st, e);
      if (def.heal) {
        e.healCd -= dt;
        if (e.healCd <= 0) {
          e.healCd = def.healCd;
          var healed = 0, fade;
          for (var j = 0; j < st.enemies.length; j++) {
            var o = st.enemies[j];
            if (o === e || o.hp <= 0 || o.hp >= o.maxHp) continue;
            if (dhypot(o.x - e.x, o.y - e.y) > def.healR || !(fade = healFade(st, o))) continue;
            if (o.healAt == null && roundsEnd(st)) o.healAt = st.time;
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * def.heal * fade); healed++;
          }
          if (healed) emit(st, { k: 'heal', x: e.x, y: e.y, r: def.healR });
        }
      }
      if (def.summon) {
        e.summonCd -= dt;
        if (e.summonCd <= 0 && !e.flying) {
          e.summonCd = def.summonCd;
          for (var q = 0; q < def.summonN; q++) { var kid = spawnEnemy(st, def.summon, e.path, e.scale * 0.8, Math.max(0, e.dist - 0.4 - q * 0.35)); if (e.w) kid.w = e.w; }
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

  // Every shadow remembers the wave it came with (e.w), so each wave is over, and pays its gold and its foxes'
  // lanterns, when its own shadows are gone, even with later waves already on the path. Shadows saved before this
  // have no wave: nothing is over until they are gone. Today's and this week's runs keep the old rule (one payment
  // when the whole path is clear): their share codes replay move for move.
  function waveTagged(st) { return !st.daily && !st.week; }
  function waveOver(st, n) {
    if (n === st.wave && st.queue.length) return false;   // only the newest wave can still be coming out
    for (var i = 0; i < st.enemies.length; i++) if ((st.enemies[i].w || 0) <= n) return false;
    return true;
  }

  function step(st, dt) {
    if (st.result) return;
    dt = dt || DT;
    st.time += dt;
    st.tick = (st.tick || 0) + 1;
    // spawn
    while (st.queue.length && st.queue[0].at <= st.time) {
      var q = st.queue.shift();
      var ne = spawnEnemy(st, q.type, q.path, q.scale, -0.4);
      if (q.spd) ne.speed *= q.spd;
      if (q.arm) ne.armor += q.arm;
      if (waveTagged(st)) ne.w = q.wave;
      if (q.boss) emit(st, { k: 'bossIn', type: q.type, tier: q.boss, x: ne.x, y: ne.y, id: ne.id });
    }
    for (var i = 0; i < st.towers.length; i++) updateTower(st, st.towers[i], dt);
    if (st.rules >= 6) updateLegends(st, dt);
    if (st.rules >= 13) updateWonders(st, dt);
    updateShots(st, dt);
    updateEnemies(st, dt);
    if (st.lives <= 0) {
      st.lives = 0; st.result = 'lose';
      emit(st, { k: 'lose' });
      return;
    }
    // one payment per wave, in order, so a wave called early never swallows the one before it
    while (st.rewarded < st.wave && waveOver(st, waveTagged(st) ? st.rewarded + 1 : st.wave)) {
      st.rewarded = waveTagged(st) ? st.rewarded + 1 : st.wave;
      var b = Math.round((20 + st.rewarded * 3) * seaMult(st, 'gold'));
      st.gold += b; st.stats.earned += b;
      emit(st, { k: 'clear', n: st.rewarded, gold: b });
      if (st.rules >= 13) foxGifts(st);
      if (st.rewarded >= totalWaves(st)) { st.result = 'win'; emit(st, { k: 'win' }); }
    }
  }

  function stars(st) {
    if (st.result !== 'win') return 0;
    if (st.lives0 != null) { var lost = st.lives0 - st.lives; return lost <= 0 ? 3 : lost <= 5 ? 2 : 1; }
    if (st.lives >= st.maxLives) return 3;
    if (st.lives >= st.maxLives * 0.5) return 2;
    return 1;
  }

  // in the adventure bosses grow more slowly than the rest, so a chapter boss is a big fight, not a wall
  function bossSoft(st, def, scale) { return st.chain != null && def.boss && st.hpMul > 1 ? scale / dpow(st.hpMul, 1 - TUNE.boss) : scale; }

  // wave preview: summary of groups for wave n
  function wavePreview(st, n) {
    if (n > totalWaves(st)) return null;
    var plan = wavePlan(st, n), md = plan.mod ? WMOD[plan.mod] : {};
    var sc = hpScale(st, n);
    return plan.groups.map(function (g) {
      var d = ENEMIES[g.type];
      return { type: g.type, count: g.count, hp: Math.round(d.hp * (d.boss ? bossSoft(st, d, sc) : sc * (md.hp || 1))), name: d.name, flying: !!d.flying, boss: !!d.boss, armor: d.armor + (d.boss ? 0 : md.arm || 0), shield: d.shield ? Math.round(d.hp * sc * (md.hp || 1) * d.shield) : 0 };
    });
  }

  function newTypesIn(st, n) {
    var at = stageIndex(st.map), m = getMap(st.map, gardenRules(st));
    if (st.endless || at < 0 || n < 1 || n > m.waves.length) return [];
    var seen = {};
    // every enemy from the stages before this one counts as already seen
    // Later procedural chapters reuse the authored enemy pool; do not scan unbounded stage indices.
    for (var i = 0; i < Math.min(at, STAGES.length); i++) getMap(stageAt(i),st.rules >= 12 ? gardenRules(st) : 0).waves.forEach(function (w) { parseWave(w).forEach(function (g) { seen[g.type] = 1; }); });
    for (var k = 1; k < n; k++) parseWave(m.waves[k - 1]).forEach(function (g) { seen[g.type] = 1; });
    return parseWave(m.waves[n - 1]).map(function (g) { return g.type; }).filter(function (t, i, a) { return !seen[t] && a.indexOf(t) === i; });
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
  function weeklyGame(week, rules) {
    var r = weeklyRule(week);
    var st = createGame(r.map, { endless: true, seed: r.seed, salt: 'w' + week, week: week, towers: r.towers, mut: r.mod.mut, rules: rules >= 4 ? rules : 2 });
    st.log = [];
    return st;
  }

  // ---------------------------------------------------------------- share codes
  // LG1-<day>-<score>-<moves>-<check>          today's challenge, rules 1 (Dec 2026 launch)
  // LG2-<d|w><key>-<score>-<moves>-<check>     rules 2: d = today's challenge (YYYYMMDD), w = weekly rule (YYYYWW)
  // LG3-d<day>-<score>-<moves>-<check>         rules 3: today's challenge on that day's own map
  // LG4- … LG8-<d|w><key>-<score>-<moves>-<check>  rules 4 (random lanterns), 5 (short, dense waves), 6 (legends), 7 (lucky summons), 8 (twin start, sparkle lanterns)
  // Moves are base36 "tick.op.a.b" joined by "_". The check is a hash of everything before it.
  var OPS = { z: 1, b: 1, u: 1, s: 1, t: 1, c: 1, r: 1, p: 1, m: 1, k: 1, x: 1, q: 1, h: 1, l: 1 }, TGT = ['first', 'last', 'strong', 'close'];
  function hashStr36(s) { return (hashSeed(s) >>> 0).toString(36); }
  function runScore(st) { return dailyScore(st); }
  function shareCode(st) {
    if (!st || !st.log || !(st.daily || st.week)) return '';
    var moves = st.log.map(function (m) { return m.map(function (x) { return typeof x === 'number' ? x.toString(36) : x; }).join('.'); }).join('_');
    var body = st.rules >= 4
      ? 'LG' + Math.min(8, Math.max(4, st.rules)) + '-' + (st.week ? 'w' + st.week : 'd' + st.daily) + '-' + runScore(st) + '-' + moves
      : st.rules >= 3 && !st.week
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
      m = /^LG([2-8])-([dw])(\d{6,8})-(\d{1,4})-([0-9a-z._]*)-([0-9a-z]+)$/.exec(code);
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
    if (p.kind === 'w') return weeklyGame(p.week, p.rules);
    return dailyGame(p.day, p.rules);
  }
  // Plays a share code's moves again from the fresh starting state. Returns { p, st } or null.
  function replayShare(code, maxSteps) {
    var p = parseShare(code); if (!p) return null;
    var st = gameFor(p), limit = maxSteps || 60 * 60 * 90, i = 0;
    st.tick = 0;
    while (!st.result && st.tick < limit) {
      while (i < p.moves.length && p.moves[i][0] <= st.tick) { applyMove(st, p.moves[i]); i++; }
      if (i >= p.moves.length && !st.enemies.length && !st.queue.length) break; // no more moves and nothing on the board
      step(st, DT); st.events.length = 0;
    }
    return { p: p, st: st, score: runScore(st) };
  }
  // Re-simulates the shared run. Returns { ok, score, claimed, day|week, rule }; ok means the moves really reach the claimed score.
  function verifyShare(code, maxSteps) {
    var r = replayShare(code, maxSteps); if (!r) return { ok: false, err: 'code' };
    var p = r.p, score = r.score;
    return { ok: score >= p.score, score: score, claimed: p.score, kind: p.kind, rules: p.rules, day: p.day, week: p.week, rule: p.kind === 'w' ? weeklyRule(p.week) : dailyRule(p.day, p.rules) };
  }
  // A short hash of the whole state, every number to the last bit. Two browsers that replay the same code
  // must get the same fingerprint.
  function fingerprint(st) { return hashStr36(serialize(st)) + '.' + serialize(st).length.toString(36); }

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
    if (op === 'r') return summon(st);
    if (op === 'p') return place(st, m[2], m[3], m[4]);
    if (op === 'm') return move(st, m[2], m[3], m[4]);
    if (op === 'z') return rearrange(st, m[2], m[3], m[4]);
    if (op === 'k') return kindUpgrade(st, TOWER_ORDER[m[2]]);
    if (op === 'x') return sellHand(st, m[2]);
    if (op === 'q') return pickBranch(st, TOWER_ORDER[m[2]], m[3]);
    if (op === 'h') return mergeHand(st, m[2], m[3]);
    if (op === 'l') return legendUpgrade(st, LEGEND_ORDER[m[2]]);
  }
  function logMove(st, mv) { if (st.log && st.log.length < 5000) st.log.push([st.tick || 0].concat(mv)); }

  // serialization (state is plain data; drop transient events)
  function serialize(st) { var c = JSON.parse(JSON.stringify(st)); c.events = []; delete c.pv; return JSON.stringify(c); }
  function deserialize(s) {
    var st = JSON.parse(s);
    if (!st || st.v !== 1 || !getMap(st.map, gardenRules(st))) return null;
    if (st.salt === undefined) st.salt = null;   // saves made before the daily challenge existed
    if (!st.daily) st.daily = 0;
    if (!st.tick) st.tick = 0;
    if (!st.rules) st.rules = 1;               // runs saved before combos keep the launch rules
    if (!st.week) st.week = 0;
    if (st.mut === undefined) st.mut = null;
    if (!st.found) st.found = [];
    if (!st.links) st.links = [];
    if (st.rules >= 4) { if (!st.hand) st.hand = []; if (!st.kup) st.kup = {}; if (!st.kbr) st.kbr = {}; if (!st.recipes) st.recipes = []; st.pv = 1; }
    if (st.rules >= 13) { if (!st.rb) st.rb = drawRecipes(st.rseed || 1); if (!st.ub) st.ub = {}; if (!st.walk) st.walk = []; if (!st.traps) st.traps = []; }
    if (st.rules >= 6) { if (!st.lup) st.lup = {}; if (!st.legends) st.legends = []; if (!st.lpity) st.lpity = 0; }
    if (!st.stats.leakType) { st.stats.leakType = {}; st.stats.leakWave = {}; }
    st.events = [];
    mapGeo(st.map, gardenRules(st));
    if (st.rules >= 2) { var ev = st.events; relink(st); st.events = []; void ev; }
    return st;
  }

  var api = {
    dpow: dpow, dexp: dexp, dlog: dlog, dhypot: dhypot, datan2: datan2,
    COLS: COLS, ROWS: ROWS, DT: DT, TUNE: TUNE,
    TOWERS: TOWERS, TOWER_ORDER: TOWER_ORDER, ENEMIES: ENEMIES, MAPS: MAPS,
    mapGeo: mapGeo, getMap: getMap, terrainAt: terrainAt, gardenRules: gardenRules, CHAPTERS: CHAPTERS, STAGES: STAGES, STAGE_N: STAGE_N, stageOf: stageOf, stageIndex: stageIndex, nextStage: nextStage, stageOpen: stageOpen, chainCarry: chainCarry, headStart: headStart, headGold: headGold, headChain: headChain, chainHp: chainHp, CHAIN_GIFT: CHAIN_GIFT, chapterTowers: chapterTowers, GEN_LIMITS: GEN_LIMITS, pathPos: pathPos, isBuildable: isBuildable,
    createGame: createGame, step: step, build: build, canBuild: canBuild, upgrade: upgrade, upgradeCost: upgradeCost,
    mergeHand: mergeHand, canMergeHand: canMergeHand, sell: sell, sellValue: sellValue, setTargeting: setTargeting, callWave: callWave, canCallWave: canCallWave,
    earlyBonus: earlyBonus, totalWaves: totalWaves, wavePreview: wavePreview, wavePlan: wavePlan, waveMod: waveMod, waveTier: waveTier, WMOD: WMOD, w5Window: w5Window, newTypesIn: newTypesIn, stars: stars,
    towerAt: towerAt, towerById: towerById, serialize: serialize, deserialize: deserialize,
    parseWave: parseWave, endlessWave: endlessWave, hpScale: hpScale,
    dayKey: dayKey, validDayKey: validDayKey, dailyRule: dailyRule, dailyGame: dailyGame, dailyScore: dailyScore, DAILY_MODS: DAILY_MODS,
    shareCode: shareCode, parseShare: parseShare, verifyShare: verifyShare, cleanSeason: cleanSeason, seaMult: seaMult, replayShare: replayShare, fingerprint: fingerprint, applyMove: applyMove, TARGETS: TGT,
    RULES: RULES, ADVENTURE_RULES: ADVENTURE_RULES, COMBOS: COMBOS, SPECIALS: SPECIALS, SPECIAL_ORDER: SPECIAL_ORDER, RECIPES: RECIPES, RECIPE_BY_ID: RECIPE_BY_ID, KIND: KIND, HAND_MAX: HAND_MAX, META_KEYS: META_KEYS,
    summon: summon, canSummon: canSummon, pityLeft: pityLeft, PITY: PITY, runShards: runShards, metaCost: metaCost, summonCost: summonCost, place: place, canPlace: canPlace, move: move, canMove: canMove, rearrange: rearrange, autoTile: autoTile, coveredPathSegments: coveredPathSegments, placementFootprint: placementFootprint, formationReady: formationReady, captureFormation: captureFormation, checkFormation: checkFormation, restoreFormation: restoreFormation, mergeResult: mergeResult, mergeTargets: mergeTargets,
    kindUpgrade: kindUpgrade, KIND_GREAT_CHANCE: KIND_GREAT_CHANCE, kupCost: kupCost, kupPicks: kupPicks, pickBranch: pickBranch, KUP_ABIL: KUP_ABIL, KUP_BRANCH: KUP_BRANCH, kupTitle: kupTitle, KUP_TITLES: KUP_TITLES, kupStar: kupStar, kupPow: kupPow, nextMilestone: nextMilestone, recipeOpen: recipeOpen, kindDmg: kindDmg, kupLv: kupLv, sellHand: sellHand, luckChance: luckChance, luckyChance: luckyChance, luckyGrade: luckyGrade, SHINY: SHINY, chapterDef: chapterDef, stageAt: stageAt, MAX_CHAPTER: MAX_CHAPTER, gradeLv: gradeLv, power: power, COMBO_BY_ID: COMBO_BY_ID, effLv: effLv, combosAt: combosAt, towerCombos: towerCombos, relink: relink,
    UNIQUES: UNIQUES, UNIQUE_ORDER: UNIQUE_ORDER, UNIQUE_MIN: UNIQUE_MIN, LEGEND_MIN: LEGEND_MIN, drawRecipes: drawRecipes, recipe13: recipe13, knownRecipes: knownRecipes, takePage: takePage, pageBoost: pageBoost, castWonder: castWonder,
    LEGENDS: LEGENDS, LEGEND_ORDER: LEGEND_ORDER, LRECIPES: LRECIPES, LRECIPE_BY_ID: LRECIPE_BY_ID, LSKILL_ORDER: LSKILL_ORDER, LEGEND_BOSS: LEGEND_BOSS, lupLv: lupLv, lupPow: lupPow, lupCost: lupCost, lskillAt: lskillAt, legendChance: legendChance, legendOpen: legendOpen, legendGauge: legendGauge,
    legendUpgrade: legendUpgrade, canLegendUp: canLegendUp, ownsLegend: ownsLegend, lskillDmg: lskillDmg,
    WEEK_MODS: WEEK_MODS, weekKey: weekKey, validWeekKey: validWeekKey, weeklyRule: weeklyRule, weeklyGame: weeklyGame, gameFor: gameFor, runScore: runScore, runReport: runReport, damage: damage, spawnEnemy: spawnEnemy, healFade: healFade, beamPick: beamPick, roundsEnd: roundsEnd, rand: rand, hashSeed: hashSeed
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LG = api;
})(typeof window !== 'undefined' ? window : this);
