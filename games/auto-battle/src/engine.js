/* 모닥불 지킴이 (Ember Keeper) — rules and simulation. Deterministic, no DOM.
 * A campfire burns in the middle of a fixed field (no camera). Foes walk in from every side toward the fire;
 * the stage is lost only if the fire goes out. The keeper fights on its own beside the fire. The player taps
 * now and then: tap a spot once and the keeper walks there (to block a marked attack or fetch far loot, then
 * it walks back), and two buttons that fill up over time (a fire burst, a log for the fire). Between waves the
 * player picks 1 of 3 skills.
 *
 * Determinism rules (so a share code made on one phone replays the same on another):
 *  - fixed 30 ticks per second, every input is logged with the tick it happened on
 *  - only + - * / Math.sqrt Math.floor Math.round Math.imul in the simulation (all exactly specified);
 *    angles come from a table built with those, never Math.sin/cos/atan2/pow/exp
 *  - separate seeded random streams for spawns, offers and combat
 */
(function (root) {
  'use strict';
  var W = 400, H = 720, FIREX = 200, FIREY = 360, HX = 200, HY = 394, TPS = 30, DT = 1 / 30;
  var RULESET = 5;
  var GOLDM = 0.5, CROWD = 1.0, FSPD = 1.15;
  var HSPD = 3.2, PICKR = 40, PULLR = 96, FIRER = 20, KEEPR = 12, BLOCKR = 26, HOMER = 60, BACKT = 45, LOGCD = 600, LOGHEAL = 0.25, BURSTR = 92;

  // ------------------------------------------------------------ angle table (deterministic)
  var AN = 256, COS = [], SIN = [];
  (function () {
    var c = 1, s = 0, cs = 0.9996988186962042, sn = 0.024541228522912288;
    for (var i = 0; i < AN; i++) {
      var m = Math.sqrt(c * c + s * s); COS.push(c / m); SIN.push(s / m);
      var nc = c * cs - s * sn; s = s * cs + c * sn; c = nc;
    }
  })();
  var RAD2IDX = 40.743665431525205;
  function ai(k) { k = Math.round(k) % AN; return k < 0 ? k + AN : k; }

  // ------------------------------------------------------------ random
  function hashS(s) { var h = 2166136261 >>> 0; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ri(r, n) { return Math.floor(r() * n); }

  // ------------------------------------------------------------ data
  var FOES = {
    rat:    { name: '그림자 쥐',  hp: 9,   spd: 46, dmg: 4,  r: 8,  xp: 1, gold: 0.22, d: '빠르고 약해요. 떼로 와요.' },
    slime:  { name: '이끼 방울',  hp: 22,  spd: 26, dmg: 6,  r: 11, xp: 2, gold: 0.28, d: '느리지만 조금 단단해요.' },
    bat:    { name: '밤 박쥐',    hp: 11,  spd: 56, dmg: 4,  r: 8,  xp: 1, gold: 0.22, wob: 1, d: '흔들흔들 날아와요.' },
    beetle: { name: '뿔 딱정벌레', hp: 46,  spd: 20, dmg: 9,  r: 13, xp: 3, gold: 0.4, armor: 2, charge: { range: 150, every: 230, wind: 26, spd: 6.5, dur: 24 }, d: '땅에 선을 긋고 모닥불로 돌진해요. 금빛 방패 자리에서 막아요.' },
    wisp:   { name: '도깨비불',   hp: 18,  spd: 32, dmg: 6,  r: 9,  xp: 2, gold: 0.34, range: 125, shoot: 96, d: '멀리서 모닥불에 불씨를 던져요. 지킴이가 길목에 서면 막아요.' },
    golem:  { name: '돌 덩이',    hp: 110, spd: 13, dmg: 10, r: 18, xp: 6, gold: 0.8, armor: 4, slam: { every: 210, range: 46, wind: 32, dmg: 12 }, d: '아주 단단해요. 원을 그리면 방패 자리로 지킴이를 보내요.' }
  };
  var BOSSES = {
    toad:  { name: '늪 두꺼비왕',  hp: 1050,  spd: 15, dmg: 13, r: 28, xp: 0, summon: { t: 'slime', n: 3, every: 240 }, leap: { every: 170, wind: 34, fly: 16, r: 44, dmg: 14 }, d: '뛰어내릴 자리에 원을 그려요. 방패 자리에서 받아내요.' },
    crow:  { name: '까마귀 그림자', hp: 2250, spd: 22, dmg: 13, r: 24, xp: 0, range: 150, shoot: { every: 120, n: 5, spread: 0.6, dmg: 7, spd: 95 }, summon: { t: 'bat', n: 4, every: 210 }, d: '깃털을 부채꼴로 날리고 박쥐를 불러요.' },
    guard: { name: '돌 수호자',   hp: 4200, spd: 12, dmg: 22, r: 30, xp: 0, armor: 3, slam: { every: 150, range: 95, wind: 40, dmg: 16 }, summon: { t: 'golem', n: 1, every: 330 }, d: '가까이 오면 큰 원을 그리고 땅을 내려쳐요.' },
    witch: { name: '서리 마녀',   hp: 5700, spd: 18, dmg: 17, r: 24, xp: 0, range: 165, shoot: { every: 96, n: 7, spread: 0.9, dmg: 8, spd: 85 }, summon: { t: 'wisp', n: 3, every: 270 }, chill: { every: 300, dur: 120 }, ice: { every: 230, n: 3, r: 34, wind: 48, dmg: 10 }, d: '얼음 원을 그리고, 찬 바람으로 기술을 잠깐 느리게 해요.' },
    drake: { name: '잿불 도마뱀왕', hp: 6800, spd: 15, dmg: 24, r: 32, xp: 0, range: 150, shoot: { every: 100, n: 9, spread: 1.2, dmg: 9, spd: 100 }, summon: { t: 'beetle', n: 3, every: 240 }, leap: { every: 210, wind: 34, fly: 18, r: 52, dmg: 18 }, d: '불씨를 넓게 뿜고, 원을 그린 곳으로 뛰어내려요.' }
  };
  var STAGES = [
    { id: 1, name: '숲 가장자리', pool: [['rat', 5, 1], ['slime', 4, 1], ['bat', 2, 4]], elite: 'slime', boss: 'toad', hp: 1.3, dmg: 1.1 },
    { id: 2, name: '이끼 늪', pool: [['slime', 4, 1], ['rat', 3, 1], ['bat', 3, 1], ['beetle', 2, 2], ['wisp', 2, 4]], elite: 'beetle', boss: 'crow', hp: 7.5, dmg: 2.8 },
    { id: 3, name: '달빛 폐허', pool: [['rat', 3, 1], ['beetle', 3, 1], ['wisp', 3, 1], ['bat', 2, 1], ['golem', 1, 4]], elite: 'golem', boss: 'guard', hp: 18, dmg: 3.7 },
    { id: 4, name: '서리 언덕', pool: [['bat', 4, 1], ['wisp', 3, 1], ['beetle', 3, 1], ['golem', 2, 3]], elite: 'wisp', boss: 'witch', hp: 25, dmg: 4 },
    { id: 5, name: '잿빛 산', pool: [['rat', 3, 1], ['bat', 3, 1], ['beetle', 3, 1], ['wisp', 3, 1], ['golem', 2, 2]], elite: 'golem', boss: 'drake', hp: 34, dmg: 4.3 }
  ];
  // the daily run is a single stage with a ready-made build, so it keeps its own fixed strength
  var DAILY = { hp: 2.8, dmg: 1.3 }, BOSSREF = [1.2, 2.8, 5.6, 8.2, 13.5];
  var WAVES = 10;     // the effective wave scale tops out here
  // 40 short stages: 5 chapters of 8. Stages 1-2 of a chapter have 3 waves, 3-7 have 4, and stage 8 ends with the chapter boss.
  var PER = 8, NSTAGES = STAGES.length * PER;
  function stageInfo(no) {
    var ch = Math.ceil(no / PER), idx = (no - 1) % PER + 1, boss = idx === PER;
    return { no: no, ch: ch, idx: idx, waves: idx <= 2 ? 3 : 4, w0: idx, boss: boss, eliteW: (idx === 4 || idx === 7) ? 3 : 0, scale: ch,
      picks: 3 * (ch - 1) + Math.floor(1.1 * (idx - 1)) };
  }
  function stageName(no) { var i = stageInfo(no); return i.ch + '-' + i.idx; }

  var SK = {
    bolt:   { name: '빛 화살',   kind: 'w', d: ['가장 가까운 적에게 빛 화살을 쏴요', '화살 피해 +4', '화살 1개 더', '피해 +4, 더 빨리 쏴요', '화살 1개 더'] },
    orbit:  { name: '회전 등불', kind: 'w', d: ['등불 2개가 곁을 돌며 닿는 적을 쳐요', '등불 피해 +3', '등불 1개 더', '피해 +3, 더 빨리 돌아요', '등불 1개 더'] },
    nova:   { name: '불씨 폭발', kind: 'w', d: ['3초마다 불씨가 터져 주위 적을 밀어내요', '피해와 범위가 커져요', '더 자주 터져요', '피해와 범위가 커져요', '더 자주, 더 세게 터져요'] },
    chain:  { name: '번개 사슬', kind: 'w', d: ['번개가 적 사이를 3번 튀어요', '1번 더 튀고 피해 +5', '1번 더 튀고 더 자주', '1번 더 튀고 피해 +5', '1번 더 튀고 더 자주'] },
    frost:  { name: '서리 고리', kind: 'w', d: ['곁에 온 적을 느리게 하고 조금씩 얼려요', '고리가 넓어져요', '더 느리게, 더 아프게', '고리가 넓어져요', '더 느리게, 더 아프게'] },
    mortar: { name: '돌팔매',   kind: 'w', d: ['적이 모인 곳에 돌을 던져 한꺼번에 쳐요', '피해 +10', '더 자주 던져요', '피해 +10, 범위 +', '돌 1개 더'] },
    thorn:  { name: '가시 덫',   kind: 'w', d: ['적이 오는 길에 가시 덫을 깔아요', '피해 +2, 오래가요', '더 자주 깔아요', '피해 +2, 넓어져요', '더 자주, 더 오래'] },
    armor:  { name: '단단한 갑옷', kind: 'p', d: ['모닥불 체력 +15, 방어 +1', '모닥불 체력 +15, 방어 +1', '모닥불 체력 +15, 방어 +1', '모닥불 체력 +15, 방어 +1', '모닥불 체력 +15, 방어 +1'] },
    haste:  { name: '빠른 손',   kind: 'p', d: ['모든 기술 대기 -8%', '대기 -8% 더', '대기 -8% 더', '대기 -8% 더', '대기 -8% 더'] },
    might:  { name: '예리함',   kind: 'p', d: ['모든 피해 +12%', '피해 +12% 더', '피해 +12% 더', '피해 +12% 더', '피해 +12% 더'] },
    wisdom: { name: '깨우침',   kind: 'p', d: ['경험치 +15%', '경험치 +15% 더', '경험치 +15% 더', '경험치 +15% 더', '경험치 +15% 더'] },
    regen:  { name: '따뜻한 숨', kind: 'p', d: ['1초마다 모닥불 0.5 회복', '회복 +0.5', '회복 +0.5', '회복 +0.5', '회복 +0.5'] },
    luck:   { name: '행운',     kind: 'p', d: ['치명타 확률 +6% (피해 2배)', '치명타 +6%', '치명타 +6%', '치명타 +6%', '치명타 +6%'] },
    area:   { name: '넓은 불빛', kind: 'p', d: ['모든 범위 +12%', '범위 +12% 더', '범위 +12% 더', '범위 +12% 더', '범위 +12% 더'] },
    hunter: { name: '사냥꾼',   kind: 'p', d: ['금화 +20%, 금화가 더 자주 떨어져요', '금화 +20%', '금화 +20%', '금화 +20%', '금화 +20%'] }
  };
  var SK_IDS = Object.keys(SK);
  var MAXL = 5, SLOTS = { w: 4, p: 4 };
  var FILLERS = {
    heal: { name: '마른 장작', d: '모닥불 30% 회복' },
    coins: { name: '작은 금화 자루', d: '금화 +12' }
  };
  var SYN = [
    { id: 'pierce', a: 'bolt', b: 'might', name: '꿰뚫는 빛', d: '빛 화살이 적 2명을 더 뚫고 지나가요' },
    { id: 'bigorb', a: 'orbit', b: 'area', name: '큰 등불', d: '등불 1개 더, 더 넓게 돌아요' },
    { id: 'icefire', a: 'nova', b: 'frost', name: '얼음 불꽃', d: '불씨 폭발이 적을 잠깐 얼리고, 언 적은 30% 더 아파요' },
    { id: 'storm', a: 'chain', b: 'luck', name: '폭풍 사슬', d: '번개가 2번 더 튀고 치명타 +10%' },
    { id: 'barrage', a: 'mortar', b: 'haste', name: '연속 포격', d: '돌팔매를 한 번 더 던져요' },
    { id: 'rime', a: 'thorn', b: 'frost', name: '서리 가시', d: '가시 덫 위의 적이 거의 멈춰요' },
    { id: 'hearth', a: 'regen', b: 'armor', name: '모닥불 품', d: '웨이브가 끝나면 모닥불 30% 회복, 방어 +2' },
    { id: 'zap', a: 'bolt', b: 'chain', name: '번개 화살', d: '빛 화살이 맞히면 옆 적에게 번개가 튀어요' },
    { id: 'flamelamp', a: 'orbit', b: 'nova', name: '불꽃 등불', d: '등불이 적을 치면 작게 터져요' },
    { id: 'golden', a: 'hunter', b: 'luck', name: '황금 손', d: '치명타로 쓰러뜨리면 금화가 하나 더' },
    { id: 'spikeshell', a: 'mortar', b: 'thorn', name: '가시 포탄', d: '돌이 떨어진 자리에 가시 덫이 생겨요' },
    { id: 'insight', a: 'wisdom', b: 'haste', name: '깨달음', d: '다시 뽑기 +2' }
  ];
  var SYN_LV = 2;
  var RELICS = {
    feather: { name: '불사조 깃털', d: '한 번 더 되살아나요' },
    star: { name: '별 조각', d: '모든 피해 +15%' },
    shell: { name: '거북 등껍질', d: '받는 피해 -20%' },
    boots: { name: '바람 신발', d: '모든 기술 대기 -10%' },
    purse: { name: '황금 주머니', d: '금화 +50%' },
    bonfire: { name: '큰 모닥불', d: '모닥불 체력 +40, 모두 회복' },
    map: { name: '오래된 지도', d: '앞으로 고를 때 4개를 보여 줘요' },
    frostheart: { name: '서리 심장', d: '모든 적이 15% 느려져요' },
    crown: { name: '불씨 왕관', d: '불꽃 대기 -40%, 피해 2배' },
    lens: { name: '수정 렌즈', d: '치명타 확률 +10%' },
    seed: { name: '지혜의 씨앗', d: '경험치 +25%' }
  };
  var RELIC_IDS = Object.keys(RELICS);
  var HEROES = {
    k: { name: '견습 기사',   start: 'bolt',  hp: 110, need: 0, d: '빛 화살로 시작해요. 모닥불이 조금 더 튼튼해요.' },
    m: { name: '숲 마법사',   start: 'nova',  hp: 95,  area: 0.1, need: 1, d: '불씨 폭발로 시작해요. 범위 +10%.' },
    l: { name: '등불지기',    start: 'orbit', hp: 100, regen: 0.4, need: 2, d: '회전 등불로 시작해요. 모닥불이 조금씩 차요.' },
    s: { name: '번개 순례자', start: 'chain', hp: 95,  crit: 0.08, need: 3, d: '번개 사슬로 시작해요. 치명타 +8%.' },
    t: { name: '가시 정원사', start: 'thorn', hp: 105, armor: 1, need: 4, d: '가시 덫으로 시작해요. 방어 +1.' }
  };
  var HERO_IDS = Object.keys(HEROES);
  var CAMP = [
    { id: 'h', name: '굵은 통나무', d: '모닥불 체력 +10', max: 5, cost: [20, 40, 70, 110, 160] },
    { id: 'd', name: '날카로운 날', d: '모든 피해 +6%', max: 5, cost: [25, 50, 85, 130, 190] },
    { id: 'x', name: '배움', d: '경험치 +8%', max: 5, cost: [20, 40, 70, 110, 160] },
    { id: 'g', name: '금화 주머니', d: '금화 +10%', max: 5, cost: [15, 35, 60, 95, 140] },
    { id: 'r', name: '다시 뽑기', d: '판마다 다시 뽑기 +1', max: 3, cost: [30, 70, 130] },
    { id: 'f', name: '불꽃 손', d: '불꽃 대기 -12%', max: 3, cost: [30, 70, 120] },
    { id: 'b', name: '모닥불 숨결', d: '다시 타오를 때 체력 +20%', max: 2, cost: [50, 120] },
    { id: 's', name: '첫 선택', d: '첫 웨이브 전에 기술 하나 고르기', max: 1, cost: [60] }
  ];
  var CAMP_IDS = CAMP.map(function (c) { return c.id; });

  // ------------------------------------------------------------ keys
  // F<seed>.s<stage>h<heat>.<hero>.<camp levels like h2d1 or ->   free run (camp upgrades count)
  // D<yyyymmdd>                                                   daily run (same for everyone, no camp upgrades)
  function dayNum(y, m, d) { var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; }
  function validDate(n) {
    var y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, d = n % 100;
    if (y < 2020 || y > 2200 || m < 1 || m > 12 || d < 1) return false;
    var dim = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return d <= dim;
  }
  function campStr(c) { var s = ''; CAMP_IDS.forEach(function (id) { if (c && c[id] > 0) s += id + c[id]; }); return s || '-'; }
  function freeKey(seed, stage, heat, hero, camp) { return 'F' + (seed >>> 0) + '.s' + stage + 'h' + heat + '.' + hero + '.' + campStr(camp); }
  function dailyKey(n) { return 'D' + n; }
  function parseKey(k) {
    if (typeof k !== 'string') return null;
    var m = /^D(\d{8})$/.exec(k);
    if (m) {
      var n = +m[1]; if (!validDate(n)) return null;
      var dn = dayNum(Math.floor(n / 10000), Math.floor(n / 100) % 100, n % 100);
      var dch = (dn % STAGES.length) + 1;
      return { mode: 'daily', seed: hashS(k), stage: (dch - 1) * PER + 6, ch: dch, heat: 0, hero: HERO_IDS[Math.floor(dn / 5) % HERO_IDS.length], camp: {}, scale: 2, date: n,
        plan: { ch: dch, idx: 6, waves: 5, w0: 6, boss: true, eliteW: 3, scale: 2, picks: 3 + 5 } };
    }
    m = /^F(\d{1,10})\.s([1-9]|[1-3]\d|40)h([0-5])\.([a-z])\.((?:[a-z]\d)+|-)$/.exec(k);
    if (!m || +m[1] > 4294967295 || !HEROES[m[4]]) return null;
    var camp = {};
    if (m[5] !== '-') {
      var re = /([a-z])(\d)/g, x;
      while ((x = re.exec(m[5]))) {
        var c = campDef(x[1]); if (!c || +x[2] < 1 || +x[2] > c.max || camp[x[1]]) return null;
        camp[x[1]] = +x[2];
      }
    }
    var info = stageInfo(+m[2]);
    return { mode: 'free', seed: +m[1], stage: +m[2], ch: info.ch, heat: +m[3], hero: m[4], camp: camp, scale: info.ch, plan: info };
  }
  function campDef(id) { for (var i = 0; i < CAMP.length; i++) if (CAMP[i].id === id) return CAMP[i]; return null; }

  // ------------------------------------------------------------ run
  // carry: what the keeper brings from the stage before on a journey (fire, level, skills, relics), as a carry string.
  // A run with a carry starts with that build instead of the prep picks.
  var TUNE = { rest: 0.2, xpFrom: 12, xp2: 0.6, boss: [1.4, 2.6, 2.9, 3.1, 3.1] };   // tuned with tools/bot.js --journey   // rest: how much of the fire comes back between two stages of a journey; boss: boss strength per chapter on a journey
  function makeCarry(st) {
    var sk = st.order.map(function (id) { return id + ':' + st.skills[id]; }).join(','), hp = Math.max(1, Math.round(st.hp * 10));
    return 'h' + hp + ';l' + st.lv + ';x' + Math.round(st.xp * 100) + ';s' + sk + ';r' + st.relics.join(',') + ';p' + (st.pendPicks | 0) + ';q' + (st.pendRelic | 0) + ';v' + Math.max(0, Math.min(9, st.revives | 0));
  }
  function parseCarry(str) {
    var m = /^h(\d{1,6});l(\d{1,3});x(\d{1,7});s((?:[a-z]+:[1-9])(?:,[a-z]+:[1-9])*);r((?:[a-z]+(?:,[a-z]+)*)?);p(\d{1,2});q(\d{1,2});v(\d)$/.exec(String(str || ''));
    if (!m) return null;
    var c = { hp: +m[1] / 10, lv: +m[2], xp: +m[3] / 100, skills: {}, order: [], relics: m[5] ? m[5].split(',') : [], pp: +m[6], pr: +m[7], rv: +m[8] }, used = { w: 0, p: 0 }, ok = true;
    if (c.lv < 1 || c.xp > needXp(c.lv) + 1) return null;
    c.xp = Math.min(c.xp, needXp(c.lv) - 0.01);
    m[4].split(',').forEach(function (x) {
      var a = x.split(':'), id = a[0], L = +a[1];
      if (!SK[id] || c.skills[id] || L > MAXL) { ok = false; return; }
      c.skills[id] = L; c.order.push(id); used[SK[id].kind]++;
    });
    if (!ok || used.w > SLOTS.w || used.p > SLOTS.p) return null;
    if (c.relics.some(function (id, i) { return !RELICS[id] || c.relics.indexOf(id) !== i; })) return null;
    return c;
  }
  function newRun(key, carry) {
    var p = parseKey(key); if (!p) throw new Error('bad run key: ' + key);
    var cr = null; if (carry) { cr = parseCarry(carry); if (!cr || p.mode !== 'free') throw new Error('bad carry: ' + carry); }
    var hero = HEROES[p.hero], pl = p.plan, stg = STAGES[pl.ch - 1], sc = p.mode === 'daily' ? DAILY : STAGES[p.scale - 1];
    var st = {
      key: key, mode: p.mode, stageN: pl.ch, stageNo: p.stage, idx: pl.idx, waves: pl.waves, w0: pl.w0, bossStage: pl.boss, eliteW: pl.eliteW, weff: pl.w0, fell: 0, stars: 0, stage: stg, heat: p.heat, heroId: p.hero, camp: p.camp,
      hpMul: sc.hp * (1 + 0.15 * p.heat), dmgMul: sc.dmg * (1 + 0.1 * p.heat), scoreMul: 1 + 0.5 * p.heat,
      ro: rng(hashS(key + '/offer')), rc: rng(hashS(key + '/combat')),
      t: 0, wave: 0, phase: 'rest', phaseT: 60, over: false, won: false,
      hp: 0, maxHp: 0, inv: 0, lv: 1, px: HX, py: HY, opx: HX, opy: HY, tx: -1, ty: -1, back: 0, face: 1, moving: 0, logCd: 200, blocks: 0, taps: 0, warns: [], xp: 0, gold: 0, kills: 0, score: 0, dmgDone: 0, hurt: 0,
      skills: {}, order: [], relics: [], syn: {}, cd: {}, flareCd: 90, autoFlare: false, flares: [],
      bossMul: p.mode === 'daily' ? DAILY.hp / BOSSREF[pl.ch - 1] : (1 + 0.15 * p.heat) * TUNE.boss[pl.ch - 1],
      enemies: [], shots: [], foeShots: [], drops: [], patches: [], shells: [], spawnQ: [], nextId: 1,
      pendPicks: 0, pendRelic: 0, offer: null, rerolls: 1 + (p.camp.r | 0), revives: 1, flareCdMax: 300,
      chill: 0, boss: null, bossDone: false, waveClear: 0, seen: {}, picks: [], log: [], ev: [], noEv: false
    };
    if (cr) {
      // on a journey: the same keeper walks on, rests a little by the fire, and keeps everything it learned
      st.carry = carry; st.lv = cr.lv; st.xp = cr.xp; st.skills = cr.skills; st.order = cr.order; st.relics = cr.relics; st.picks = cr.order.slice();
      SYN.forEach(function (s) { if (lv(st, s.a) >= SYN_LV && lv(st, s.b) >= SYN_LV) st.syn[s.id] = 1; });
      if (st.syn.insight) st.rerolls += 2;
      st.revives = cr.rv;   // the fire flares up again only so often on one journey: used ones stay used
      recalc(st); st.hp = Math.min(st.maxHp, cr.hp + st.maxHp * TUNE.rest);
      st.pendPicks = cr.pp; st.pendRelic = cr.pr; st.prep = 0;
      if (st.pendPicks || st.pendRelic) openOffer(st);
      return st;
    }
    st.skills[hero.start] = 1; st.order.push(hero.start); st.picks.push(hero.start);
    recalc(st); st.hp = st.maxHp;
    // later fields start with a few picks already made, so the first wave there is fair for a fresh keeper
    st.pendPicks = pl.picks + (p.camp.s ? 1 : 0); st.prep = st.pendPicks;
    if (st.pendPicks) openOffer(st);
    return st;
  }
  function lv(st, id) { return st.skills[id] | 0; }
  function hasR(st, id) { return st.relics.indexOf(id) >= 0; }
  function recalc(st) {
    var h = HEROES[st.heroId], c = st.camp, m = {};
    m.dmg = (1 + 0.12 * lv(st, 'might') + 0.06 * (c.d | 0)) * (hasR(st, 'star') ? 1.15 : 1);
    var cdr = 1; for (var i = 0; i < lv(st, 'haste'); i++) cdr *= 0.92; if (hasR(st, 'boots')) cdr *= 0.9;
    m.cdr = cdr;
    m.area = 1 + 0.12 * lv(st, 'area') + (h.area || 0);
    m.crit = 0.05 + 0.06 * lv(st, 'luck') + (h.crit || 0) + (st.syn.storm ? 0.1 : 0) + (hasR(st, 'lens') ? 0.1 : 0);
    m.armor = lv(st, 'armor') + (h.armor || 0) + (st.syn.hearth ? 2 : 0);
    m.regen = 0.5 * lv(st, 'regen') + (h.regen || 0);
    m.xp = 1 + 0.15 * lv(st, 'wisdom') + 0.08 * (c.x | 0) + (hasR(st, 'seed') ? 0.25 : 0);
    m.gold = (1 + 0.2 * lv(st, 'hunter') + 0.1 * (c.g | 0)) * (hasR(st, 'purse') ? 1.5 : 1);
    m.taken = hasR(st, 'shell') ? 0.8 : 1;
    m.flareCd = Math.round(300 * (1 - 0.12 * (c.f | 0)) * (hasR(st, 'crown') ? 0.6 : 1));
    var old = st.maxHp;
    st.maxHp = h.hp + 10 * (c.h | 0) + 15 * lv(st, 'armor') + (hasR(st, 'bonfire') ? 40 : 0);
    if (old && st.maxHp > old) st.hp += st.maxHp - old;
    st.m = m;
  }
  function ev(st, o) { if (!st.noEv) st.ev.push(o); }

  // ------------------------------------------------------------ waves
  function startWave(st) {
    st.wave++; st.phase = 'fight'; st.phaseT = 0; st.waveT = 0;
    var r = rng(hashS(st.key + '/wave' + st.wave)), sn = st.stageN, stg = st.stage;
    var w = st.weff = Math.min(WAVES, st.w0 + st.wave - 1);
    var boss = st.bossStage && st.wave === st.waves, n = Math.round((9 + 3 * (w - 1) + 2 * (sn - 1)) * CROWD);
    if (boss) n = Math.floor(n / 2);
    var span = (11 + w) * TPS, pool = stg.pool.filter(function (p) { return w >= p[2]; }), tw = 0;
    pool.forEach(function (p) { tw += p[1]; });
    var q = [];
    while (q.length < n) {
      var x = r() * tw, pick = pool[0][0];
      for (var i = 0; i < pool.length; i++) { x -= pool[i][1]; if (x < 0) { pick = pool[i][0]; break; } }
      var at = 20 + Math.floor(r() * span), pos = edgePoint(r);
      var pack = pick === 'rat' && r() < 0.35 ? 3 : 1;
      for (var j = 0; j < pack && q.length < n; j++) q.push({ at: at + j * 4, t: pick, x: pos.x + (j - 1) * 14, y: pos.y + (j - 1) * 6 });
    }
    if (st.wave === st.eliteW) q.push({ at: Math.floor(span / 2), t: stg.elite, x: HX, y: 30, elite: true });
    if (boss) q.push({ at: 30, t: stg.boss, x: HX, y: 40, boss: true });
    q.sort(function (a, b) { return a.at - b.at; });
    st.spawnQ = q;
    ev(st, { k: 'wave', w: st.wave, boss: boss });
  }
  function edgePoint(r) {
    var per = 2 * (W + H), d = r() * per, x, y;
    if (d < W) { x = d; y = 4; } else if (d < W + H) { x = W - 4; y = d - W; } else if (d < 2 * W + H) { x = 2 * W + H - d; y = H - 4; } else { x = 4; y = per - d; }
    // keep away from the corners near the HUD a little
    return { x: Math.max(6, Math.min(W - 6, x)), y: Math.max(6, Math.min(H - 6, y)) };
  }
  function spawn(st, s) {
    var b = s.boss ? BOSSES[s.t] : FOES[s.t], e = {
      id: st.nextId++, t: s.t, x: s.x, y: s.y, ox: s.x, oy: s.y, r: b.r, spd: b.spd * (s.boss ? 1.2 : FSPD), armor: b.armor || 0,
      hp: 0, max: 0, dmg: b.dmg * st.dmgMul, xp: b.xp, gold: b.gold || 0, atk: 0, slow: 0, slowT: 0, frz: 0, lt: -99, age: 0,
      boss: !!s.boss, elite: !!s.elite, sh: 30 + ri(st.rc, 60), su: 0, wob: ri(st.rc, AN), flash: 0,
      wind: 0, cc: ri(st.rc, 90), sc: ri(st.rc, 90), lc: 0, ic: 0, cs: 0, ct: 0, slamT: 0, lp: null
    };
    var hp = b.hp * st.hpMul * (1 + 0.1 * (st.weff - 1));
    if (e.elite) { hp = (b.hp * 3 + 150) * st.hpMul * (1 + 0.1 * (st.weff - 1)); e.r = Math.round(e.r * 1.5); e.dmg *= 1.2; e.xp = 20; e.gold = 0; }
    if (e.boss) { hp = b.hp * st.bossMul; e.def = b; st.boss = e; }
    e.hp = e.max = Math.round(hp);
    st.enemies.push(e); st.seen[s.boss ? 'b:' + s.t : 'f:' + s.t] = 1;
    ev(st, { k: 'spawn', x: e.x, y: e.y, boss: e.boss, elite: e.elite });
    return e;
  }
  // a faint mark shows where something will come in, a moment before it does; nothing ever appears near the fire
  function markSpawns(st) {
    var q = st.spawnQ;
    for (var i = 0; i < q.length && q[i].at - 24 <= st.waveT; i++) {
      var s = q[i]; if (s.mk) continue; s.mk = 1;
      addWarn(st, { k: 'spawn', x: s.x, y: s.y, r: s.boss ? 40 : s.elite ? 28 : 11, T: Math.max(1, s.at - st.waveT) });
    }
  }
  function addWarn(st, w) { w.t = 0; st.warns.push(w); return w; }
  function tickWarns(st) {
    for (var i = st.warns.length - 1; i >= 0; i--) {
      var w = st.warns[i];
      if (w.e && w.e.hp <= 0) { st.warns.splice(i, 1); continue; }
      if (++w.t < w.T) continue;
      st.warns.splice(i, 1);
      if (w.fn === 'ice') {
        if (blocked(st, w)) { block(st, w.bx, w.by, null); }
        else if (dist2(FIREX, FIREY, w.x, w.y) <= (w.r + FIRER) * (w.r + FIRER)) hurtFire(st, w.dmg, w.x, w.y);
        ev(st, { k: 'iceBurst', x: w.x, y: w.y, r: w.r });
      }
    }
  }
  // a big marked attack is caught when the keeper stands on its shield spot when it lands
  function blocked(st, w) { return w.bx != null && dist2(st.px, st.py, w.bx, w.by) <= (w.br || BLOCKR) * (w.br || BLOCKR); }
  function block(st, x, y, e) {
    st.blocks++; st.score += Math.round(40 * st.scoreMul);
    if (e && e.hp > 0) { e.frz = Math.max(e.frz, e.boss ? 45 : 60); e.wind = 0; hit(st, e, 12 + 2 * st.lv, 'block', true); }
    ev(st, { k: 'guard', x: x, y: y });
  }
  function moveHero(st) {
    st.opx = st.px; st.opy = st.py;
    // after an errand the keeper walks back to the fire by itself
    if (st.tx < 0 && dist2(st.px, st.py, FIREX, FIREY) > HOMER * HOMER && ++st.back >= BACKT) { st.tx = HX; st.ty = HY; st.home = 1; }
    var vx = 0, vy = 0;
    if (st.tx >= 0) {
      var dx = st.tx - st.px, dy = st.ty - st.py, d = Math.sqrt(dx * dx + dy * dy), sp = HSPD * (st.chill > 0 ? 0.85 : 1);
      if (d <= sp) { st.px = st.tx; st.py = st.ty; st.tx = -1; st.back = 0; st.home = 0; }
      else { vx = dx / d * sp; vy = dy / d * sp; }
    }
    st.moving = vx || vy ? 1 : 0;
    if (vx > 0.2) st.face = 1; else if (vx < -0.2) st.face = -1;
    st.px = Math.max(12, Math.min(W - 12, st.px + vx)); st.py = Math.max(18, Math.min(H - 12, st.py + vy));
  }

  // ------------------------------------------------------------ step
  function step(st) {
    if (st.over || st.phase === 'offer') return;
    st.t++;
    moveHero(st);
    tickWarns(st); if (st.over) return;
    if (st.phase === 'rest') { if (--st.phaseT <= 0) startWave(st); tickDrops(st, true); return; }
    if (st.phase === 'collect') {
      tickDrops(st, true); tickShots(st);
      if (--st.phaseT <= 0 && !st.drops.length) endWave(st);
      return;
    }
    st.waveT++;
    markSpawns(st);
    while (st.spawnQ.length && st.spawnQ[0].at <= st.waveT) spawn(st, st.spawnQ.shift());
    if (st.chill > 0) st.chill--;
    if (st.inv > 0) st.inv--;
    if (st.logCd > 0) st.logCd--;
    else if (st.autoFlare && st.hp < st.maxHp * 0.6) doLog(st);
    if (st.m.regen && st.hp < st.maxHp) st.hp = Math.min(st.maxHp, st.hp + st.m.regen * DT);
    tickFoes(st);
    if (st.over) return;
    tickWeapons(st);
    tickFlare(st);
    tickShots(st);
    if (st.over) return;
    tickDrops(st, false);
    st.enemies = st.enemies.filter(function (e) { return e.hp > 0; });
    if (!st.spawnQ.length && !st.enemies.length) {
      st.phase = 'collect'; st.phaseT = 24; st.waveClear = st.wave; st.foeShots = []; st.warns = [];
      st.score += Math.round(100 * st.weff * st.scoreMul);
      ev(st, { k: 'clear', w: st.wave });
    }
  }
  function endWave(st) {
    if (st.syn.hearth) st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3);
    st.gold += GOLDM * (3 + st.stageN) * st.m.gold;
    if (st.wave >= st.waves) { finish(st, true); return; }
    if (st.pendPicks || st.pendRelic) openOffer(st);
    else { st.phase = 'rest'; st.phaseT = 60; }
  }
  function finish(st, won) {
    st.over = true; st.won = won; st.phase = 'over';
    // stars: 1 for keeping the fire, 1 more for never falling, 1 more for taking less than half your health in hurt, all told
    if (won) { st.stars = 1 + (st.fell ? 0 : 1) + (st.hurt < st.maxHp / 2 ? 1 : 0); st.score += Math.round((600 + 150 * st.idx) * st.stageN * st.scoreMul) + 300 * st.stars; }
    st.gold = Math.floor(st.gold);
    ev(st, { k: won ? 'win' : 'lose' });
  }

  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function tickFoes(st) {
    var es = st.enemies, chillSlow = hasR(st, 'frostheart') ? 0.15 : 0, px = FIREX, py = FIREY;
    for (var i = 0; i < es.length; i++) {
      var e = es[i]; if (e.hp <= 0) continue;
      e.ox = e.x; e.oy = e.y; e.age++; if (e.flash > 0) e.flash--;
      var slow = e.slow; e.slow = 0;
      if (e.slowT > 0) e.slowT--; else e.slowFromT = 0;
      slow = Math.max(slow, e.slowFromT || 0);
      if (e.atk > 0) e.atk--;
      if (e.frz > 0) { e.frz--; e.wind = 0; continue; }
      var dx = px - e.x, dy = py - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
      var b = e.boss ? e.def : FOES[e.t], spd = e.spd * (1 - Math.min(0.85, slow + chillSlow)), reach = FIRER + e.r - 2;
      if (e.boss) bossAct(st, e, b, d, ux, uy);
      if (busy(st, e, b, d, ux, uy)) continue;
      // shooters hold back at first, then slowly step in, so every build can reach them in the end
      var stopAt = b.range ? Math.max(reach, b.range - e.age * (e.boss ? 0.08 : 0.15)) : reach;
      if (d > stopAt) {
        var mv = Math.min(spd * DT, d - stopAt), wx = 0, wy = 0;
        if (b.wob) { var s = SIN[(e.wob + st.t * 6) % AN] * 0.9; wx = -uy * s; wy = ux * s; }
        e.x += ux * mv + wx; e.y += uy * mv + wy;
      }
      if (d <= reach + 1) { if (e.atk <= 0) e.wind = e.boss ? 20 : e.t === 'golem' ? 22 : 16; }
      else if (FOES[e.t] && FOES[e.t].range && d <= stopAt + 2) {
        if (--e.sh <= 0) { e.sh = b.shoot; foeShot(st, e, ux, uy, 0, 5 * st.dmgMul, 70); }
      }
    }
    // keep foes from piling into one spot (bosses push, are not pushed)
    for (i = 0; i < es.length; i++) {
      var a = es[i]; if (a.hp <= 0) continue;
      for (var j = i + 1; j < es.length; j++) {
        var c = es[j]; if (c.hp <= 0) continue;
        var ddx = c.x - a.x, ddy = c.y - a.y, rr = a.r + c.r - 2, q = ddx * ddx + ddy * ddy;
        if (q >= rr * rr || q === 0) continue;
        var dd = Math.sqrt(q), push = (rr - dd) / dd;
        var fa = a.boss ? 0 : c.boss ? 1 : 0.5, fc = 1 - fa;
        a.x -= ddx * push * fa * 0.5; a.y -= ddy * push * fa * 0.5; c.x += ddx * push * fc * 0.5; c.y += ddy * push * fc * 0.5;
      }
    }
    // the keeper is a wall: foes walk around it, which is how standing in their way guards the fire
    for (i = 0; i < es.length; i++) {
      var g = es[i]; if (g.hp <= 0 || g.air) continue;
      var gx = g.x - st.px, gy = g.y - st.py, gr = g.r + KEEPR, gq = gx * gx + gy * gy;
      if (gq < gr * gr && gq > 0) { var gd = Math.sqrt(gq); g.x = st.px + gx / gd * gr; g.y = st.py + gy / gd * gr; }
    }
    for (i = 0; i < es.length; i++) { es[i].x = Math.max(2, Math.min(W - 2, es[i].x)); es[i].y = Math.max(2, Math.min(H - 2, es[i].y)); }
  }
  // every attack that can really hurt is shown first: a swell before a bite, a line before a charge, a circle before a slam or a leap
  // every attack that can really hurt is shown first: a swell before a bite, a line before a charge, a circle before a slam or a leap.
  // Bites hit the fire. Big attacks come with a shield spot: the keeper standing there when it lands catches it.
  function busy(st, e, b, d, ux, uy) {
    var reach = FIRER + e.r - 2;
    if (e.wind > 0) {
      if (--e.wind === 0) { if (d <= reach + 10) hurtFire(st, e.dmg, e.x, e.y); e.atk = 36; }
      return true;
    }
    if (e.cs > 0) { if (--e.cs === 0) e.ct = b.charge.dur; return true; }
    if (e.ct > 0) {
      e.ct--; e.x += e.cvx; e.y += e.cvy;
      if (dist2(e.x, e.y, st.px, st.py) < (e.r + KEEPR + 4) * (e.r + KEEPR + 4)) { e.ct = 0; block(st, st.px, st.py, e); return true; }
      if (dist2(e.x, e.y, FIREX, FIREY) < (e.r + FIRER) * (e.r + FIRER)) { e.ct = 0; e.atk = 36; hurtFire(st, e.dmg * 1.3, e.x, e.y); return true; }
      if (e.x < 4 || e.x > W - 4 || e.y < 4 || e.y > H - 4) e.ct = 0;
      return true;
    }
    if (e.lp) {
      var L = b.leap, lp = e.lp; lp.t++;
      if (lp.t > L.wind) { var q = Math.min(1, (lp.t - L.wind) / L.fly); e.x = lp.x0 + (lp.tx - lp.x0) * q; e.y = lp.y0 + (lp.ty - lp.y0) * q; e.air = 1; }
      if (lp.t >= L.wind + L.fly) {
        e.lp = null; e.air = 0;
        if (blocked(st, lp.w)) block(st, lp.tx, lp.ty, e);
        else if (dist2(FIREX, FIREY, lp.tx, lp.ty) <= (L.r + FIRER) * (L.r + FIRER)) hurtFire(st, L.dmg * st.dmgMul, lp.tx, lp.ty);
        ev(st, { k: 'slam', x: lp.tx, y: lp.ty, r: L.r });
      }
      return true;
    }
    if (e.slamT > 0) {
      if (--e.slamT === 0) {
        if (blocked(st, e.slw)) block(st, e.x, e.y, e);
        else if (dist2(e.x, e.y, FIREX, FIREY) <= (b.slam.range + FIRER) * (b.slam.range + FIRER)) hurtFire(st, b.slam.dmg * st.dmgMul, e.x, e.y);
        ev(st, { k: 'slam', x: e.x, y: e.y, r: b.slam.range });
      }
      return true;
    }
    if (b.charge && !e.boss && ++e.cc >= b.charge.every && d < b.charge.range && d > reach + 30) {
      var C = b.charge; e.cc = 0; e.cs = C.wind; e.cvx = ux * C.spd; e.cvy = uy * C.spd;
      // the shield spot sits on the line, a step out from the fire
      var bx = FIREX - ux * (FIRER + 26), by = FIREY - uy * (FIRER + 26);
      addWarn(st, { k: 'line', x: e.x, y: e.y, x2: FIREX - ux * FIRER, y2: FIREY - uy * FIRER, r: e.r, T: C.wind, e: e, bx: bx, by: by, br: BLOCKR });
      ev(st, { k: 'warn' });
      return true;
    }
    if (b.slam && ++e.sc >= b.slam.every && d <= b.slam.range + FIRER) {
      e.sc = 0; e.slamT = b.slam.wind;
      e.slw = addWarn(st, { k: 'circle', x: e.x, y: e.y, r: b.slam.range, T: b.slam.wind, e: e, c: 'slam', bx: e.x, by: e.y, br: e.r + KEEPR + 14 });
      ev(st, { k: 'warn' });
      return true;
    }
    if (b.leap && ++e.lc >= b.leap.every) {
      // lands just off the fire, on its own side
      var tx = FIREX - ux * 30, ty = FIREY - uy * 30;
      e.lc = 0; e.lp = { t: 0, x0: e.x, y0: e.y, tx: tx, ty: ty };
      e.lp.w = addWarn(st, { k: 'circle', x: tx, y: ty, r: b.leap.r, T: b.leap.wind + b.leap.fly, e: e, c: 'slam', bx: tx, by: ty, br: BLOCKR });
      ev(st, { k: 'warn' });
      return true;
    }
    return false;
  }
  function bossAct(st, e, b, d, ux, uy) {
    if (b.summon && ++e.su >= b.summon.every) {
      e.su = 0;
      for (var k = 0; k < b.summon.n; k++) {
        if (st.enemies.length > 70) break;
        spawn(st, { t: b.summon.t, x: e.x + (k - 1) * 22, y: e.y + 10 });
      }
      ev(st, { k: 'summon', x: e.x, y: e.y });
    }
    if (b.shoot && !e.lp && d <= (b.range || 999) + 4 && d > FIRER + e.r && (e.age % b.shoot.every) === 0) {
      for (var n = 0; n < b.shoot.n; n++) {
        var off = b.shoot.n > 1 ? (n / (b.shoot.n - 1) - 0.5) * b.shoot.spread : 0;
        foeShot(st, e, ux, uy, off, b.shoot.dmg * st.dmgMul, b.shoot.spd);
      }
    }
    if (b.ice && ++e.ic >= b.ice.every) {
      e.ic = 0;
      for (var i = 0; i < b.ice.n; i++) {
        var a = ri(st.rc, AN), rr = i ? 50 + ri(st.rc, 40) : 10 + ri(st.rc, 14);
        var x = Math.max(20, Math.min(W - 20, FIREX + COS[a] * rr)), y = Math.max(20, Math.min(H - 20, FIREY + SIN[a] * rr));
        addWarn(st, { k: 'circle', x: x, y: y, r: b.ice.r, T: b.ice.wind + i * 14, fn: 'ice', dmg: b.ice.dmg * st.dmgMul, c: 'ice', bx: x, by: y, br: BLOCKR });
      }
      ev(st, { k: 'warn' });
    }
    if (b.chill && (e.age % b.chill.every) === 0) { st.chill = b.chill.dur; ev(st, { k: 'chill' }); }
  }
  function foeShot(st, e, ux, uy, offRad, dmg, spd) {
    var k = ai(offRad * RAD2IDX), c = COS[k], s = SIN[k], vx = ux * c - uy * s, vy = ux * s + uy * c;
    st.foeShots.push({ x: e.x, y: e.y, ox: e.x, oy: e.y, vx: vx * spd * DT, vy: vy * spd * DT, dmg: dmg, life: 200 });
  }
  function hurtFire(st, amount, x, y) {
    if (st.inv > 0 || st.over) return;
    // forgiving: armor first, then no single blow takes more than a quarter of the fire, then a short safe moment
    var d = Math.min(Math.max(1, amount - st.m.armor) * st.m.taken, st.maxHp * 0.25);
    st.hp -= d; st.hurt += d; st.inv = 8;
    ev(st, { k: 'hurt', d: d, x: x, y: y });
    if (st.hp <= 0) {
      if (st.revives > 0) {
        // the fire flares back up once and pushes everything away from it
        st.revives--; st.fell++; st.hp = st.maxHp * (0.5 + 0.2 * (st.camp.b | 0)); st.inv = 60;
        st.enemies.forEach(function (o) {
          o.wind = 0; o.cs = 0; o.ct = 0;
          if (o.boss) return;
          var dx = o.x - FIREX, dy = o.y - FIREY, dd = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dd < 150) { o.x = FIREX + dx / dd * 150; o.y = FIREY + dy / dd * 150; o.x = Math.max(4, Math.min(W - 4, o.x)); o.y = Math.max(4, Math.min(H - 4, o.y)); }
        });
        st.foeShots.forEach(function (f) { f.life = 0; });
        st.warns = st.warns.filter(function (w) { return w.k === 'spawn'; });
        ev(st, { k: 'revive', x: FIREX, y: FIREY });
      } else { st.hp = 0; finish(st, false); }
    }
  }
  // ------------------------------------------------------------ damage
  var KB = { bolt: 3, orbit: 5, mortar: 6, flare: 16, chain: 1.5, block: 10 };
  function hit(st, e, base, src, noCrit) {
    if (e.hp <= 0) return 0;
    var crit = !noCrit && st.rc() < st.m.crit; st.lastCrit = crit; var d = base * st.m.dmg * (crit ? 2 : 1);
    if (e.frz > 0 && st.syn.icefire) d *= 1.3;
    if (e.armor) d *= 1 - Math.min(0.5, e.armor * 0.08);
    d = Math.max(1, d);
    d = Math.round(d * 10) / 10;
    e.hp -= d; e.flash = 4; st.dmgDone += d;
    // small knock-back so every hit is felt (not while charging or leaping)
    if (KB[src] && !e.boss && !(e.ct > 0)) {
      var kb = KB[src] * (e.elite ? 0.4 : 1) * (crit ? 1.5 : 1), kx = e.x - FIREX, ky = e.y - FIREY, kd = Math.sqrt(kx * kx + ky * ky) || 1;
      e.x += kx / kd * kb; e.y += ky / kd * kb;
    }
    ev(st, { k: 'hit', x: e.x, y: e.y - e.r, d: d, crit: crit, src: src });
    if (e.hp <= 0) kill(st, e, crit);
    return d;
  }
  function kill(st, e, crit) {
    st.kills++;
    st.score += Math.round((e.boss ? 1500 * st.stageN : e.elite ? 200 : 10 * Math.max(1, e.xp)) * st.scoreMul);
    ev(st, { k: 'die', x: e.x, y: e.y, t: e.t, boss: e.boss, elite: e.elite, r: e.r });
    if (e.xp) st.drops.push({ k: 'gem', x: e.x, y: e.y, ox: e.x, oy: e.y, v: e.xp, age: 0 });
    var gc = GOLDM * e.gold * (1 + 0.15 * lv(st, 'hunter'));
    if (e.boss) gc = 30; else if (e.elite) gc = 10;
    var n = Math.floor(gc); if (st.rc() < gc - n) n++;
    if (crit && st.syn.golden) n++;
    for (var i = 0; i < n; i++) st.drops.push({ k: 'coin', x: e.x + (i % 3 - 1) * 6, y: e.y + (Math.floor(i / 3) % 3 - 1) * 6, ox: e.x, oy: e.y, v: 1, age: -i });
    if (!e.boss && !e.elite && st.rc() < 0.03) st.drops.push({ k: 'heart', x: e.x, y: e.y + 4, ox: e.x, oy: e.y, v: 1, age: 0 });
    if (e.elite) { st.drops.push({ k: 'chest', x: e.x, y: e.y, ox: e.x, oy: e.y, v: 1, age: 0 }); ev(st, { k: 'chest', x: e.x, y: e.y }); }
    if (e.boss) {
      st.boss = null; st.bossDone = true; st.spawnQ = []; st.foeShots = []; st.warns = [];
      st.enemies.forEach(function (o) { if (o.hp > 0 && o !== e) { o.hp = 0; ev(st, { k: 'fade', x: o.x, y: o.y, t: o.t, r: o.r }); } });
    }
  }
  function nearest(st, x, y, maxD, skip) {
    var best = null, bd = maxD * maxD, es = st.enemies;
    for (var i = 0; i < es.length; i++) {
      var e = es[i]; if (e.hp <= 0 || (skip && skip[e.id])) continue;
      var q = dist2(x, y, e.x, e.y); if (q < bd) { bd = q; best = e; }
    }
    return best;
  }
  function nearestN(st, n, maxD) {
    var c = [], es = st.enemies;
    for (var i = 0; i < es.length; i++) { var e = es[i]; if (e.hp <= 0) continue; var q = dist2(st.px, st.py, e.x, e.y); if (q <= maxD * maxD) c.push([q, e.id, e]); }
    c.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return c.slice(0, n).map(function (x) { return x[2]; });
  }
  function aoe(st, x, y, r, dmg, src, fn) {
    var es = st.enemies, n = 0;
    for (var i = 0; i < es.length; i++) {
      var e = es[i]; if (e.hp <= 0) continue;
      var rr = r + e.r; if (dist2(x, y, e.x, e.y) <= rr * rr) { if (fn) fn(e); hit(st, e, dmg, src); n++; }
    }
    return n;
  }
  function densest(st, rad) {
    var es = st.enemies, best = null, bn = -1;
    for (var i = 0; i < es.length; i++) {
      var e = es[i]; if (e.hp <= 0) continue;
      var n = e.boss ? 3 : e.elite ? 2 : 0;
      for (var j = 0; j < es.length; j++) if (es[j].hp > 0 && dist2(e.x, e.y, es[j].x, es[j].y) <= rad * rad) n++;
      if (n > bn) { bn = n; best = e; }
    }
    return best;
  }

  // ------------------------------------------------------------ weapons
  function cdTicks(st, base) { return Math.max(6, Math.round(base * st.m.cdr * (st.chill > 0 ? 1.35 : 1))); }
  function ready(st, id, base) {
    if (st.cd[id] == null) st.cd[id] = Math.round(base / 2);
    if (st.cd[id] > 0) { st.cd[id]--; return false; }
    st.cd[id] = cdTicks(st, base); return true;
  }
  function tickWeapons(st) {
    var L, m = st.m;
    if ((L = lv(st, 'bolt')) && ready(st, 'bolt', L >= 4 ? 22 : 27)) {
      var n = L >= 5 ? 3 : L >= 3 ? 2 : 1, tg = nearestN(st, n, 340);
      for (var i = 0; i < n && tg.length; i++) {
        var e = tg[i % tg.length], dx = e.x - st.px, dy = e.y - st.py, d = Math.sqrt(dx * dx + dy * dy) || 1;
        st.shots.push({ k: 'bolt', x: st.px, y: st.py - 6, ox: st.px, oy: st.py - 6, vx: dx / d * 10, vy: dy / d * 10, dmg: 9 + 4 * ((L >= 2) + (L >= 4)), pierce: st.syn.pierce ? 2 : 0, life: 40, hitIds: {} });
      }
      if (tg.length) ev(st, { k: 'shoot', w: 'bolt' });
    }
    if ((L = lv(st, 'orbit'))) {
      var no = [2, 2, 3, 3, 4][L - 1] + (st.syn.bigorb ? 1 : 0), rad = 50 * m.area * (st.syn.bigorb ? 1.3 : 1), sp = L >= 4 ? 5 : 4;
      var od = 8 + 4 * ((L >= 2) + (L >= 4));
      st.orbs = [];
      for (var o = 0; o < no; o++) {
        var k = ai(st.t * sp * (st.chill > 0 ? 0.75 : 1) + o * AN / no), x = st.px + COS[k] * rad, y = st.py + SIN[k] * rad;
        st.orbs.push({ x: x, y: y });
        var es = st.enemies;
        for (var j = 0; j < es.length; j++) {
          var e2 = es[j]; if (e2.hp <= 0 || st.t - e2.lt < 14) continue;
          var rr = 9 + e2.r; if (dist2(x, y, e2.x, e2.y) > rr * rr) continue;
          e2.lt = st.t; hit(st, e2, od, 'orbit');
          if (st.syn.flamelamp && !(st.orbBoom > st.t)) { st.orbBoom = st.t + 20; aoe(st, x, y, 26 * m.area, od, 'orbit'); ev(st, { k: 'boom', x: x, y: y, r: 26 * m.area, small: true }); }
        }
        for (var f = 0; f < st.foeShots.length; f++) { var fs = st.foeShots[f]; if (dist2(x, y, fs.x, fs.y) < 144) { fs.life = 0; ev(st, { k: 'block', x: fs.x, y: fs.y }); } }
      }
    } else st.orbs = null;
    if ((L = lv(st, 'nova')) && ready(st, 'nova', [96, 92, 80, 76, 66][L - 1])) {
      var nr = (68 + 7 * Math.min(L, 4)) * m.area, nd = 14 + 7 * L + (L >= 5 ? 6 : 0);
      aoe(st, st.px, st.py, nr, nd, 'nova', function (e) {
        if (st.syn.icefire && !e.boss) e.frz = Math.max(e.frz, 30);
        if (e.boss) return;
        var dx = e.x - st.px, dy = e.y - st.py, d = Math.sqrt(dx * dx + dy * dy) || 1, kb = e.elite ? 6 : 18;
        e.x += dx / d * kb; e.y += dy / d * kb;
      });
      ev(st, { k: 'nova', x: st.px, y: st.py, r: nr, ice: !!st.syn.icefire });
    }
    if ((L = lv(st, 'chain')) && ready(st, 'chain', [54, 52, 46, 44, 38][L - 1])) {
      var first = nearest(st, st.px, st.py, 230);
      if (first) {
        var hops = 2 + L, cd = 12 + 5 * ((L >= 2) + (L >= 4)), pts = [{ x: st.px, y: st.py - 8 }], cur = first, seen = {}, crits = 0;
        while (cur && hops-- >= 0) {
          seen[cur.id] = 1; pts.push({ x: cur.x, y: cur.y });
          hit(st, cur, cd, 'chain');
          if (st.syn.storm && st.lastCrit && crits < 2) { crits++; hops++; }
          cur = nearest(st, cur.x, cur.y, 100, seen);
        }
        ev(st, { k: 'chain', pts: pts });
      }
    }
    if ((L = lv(st, 'frost'))) {
      var fr = (56 + 8 * Math.min(L, 4)) * m.area, slow = 0.25 + 0.06 * L, tickD = (st.t % 15) === 0, fd = 2 + 1.5 * L;
      st.aura = fr;
      var es2 = st.enemies;
      for (var q = 0; q < es2.length; q++) {
        var e3 = es2[q]; if (e3.hp <= 0) continue;
        var r3 = fr + e3.r; if (dist2(st.px, st.py, e3.x, e3.y) > r3 * r3) continue;
        e3.slow = Math.max(e3.slow, e3.boss ? slow / 2 : slow);
        if (tickD) hit(st, e3, fd, 'frost', true);
      }
    } else st.aura = 0;
    if ((L = lv(st, 'mortar')) && ready(st, 'mortar', [72, 66, 60, 56, 52][L - 1])) {
      var cnt = (L >= 5 ? 2 : 1) + (st.syn.barrage ? 1 : 0), tgt = densest(st, 45);
      for (var c = 0; c < cnt && tgt; c++) {
        var tx = tgt.x, ty = tgt.y;
        if (c > 0) { var alt = st.enemies[ri(st.rc, st.enemies.length)]; if (alt && alt.hp > 0) { tx = alt.x; ty = alt.y; } }
        st.shells.push({ x0: st.px, y0: st.py - 10, tx: tx, ty: ty, t: 0, T: 18 + c * 4, r: (32 + 3 * L + (L >= 4 ? 6 : 0)) * m.area, dmg: 20 + 10 * Math.min(L, 4) });
      }
    }
    if ((L = lv(st, 'thorn')) && ready(st, 'thorn', [84, 78, 72, 66, 58][L - 1])) {
      var tt = st.enemies.length ? st.enemies[ri(st.rc, st.enemies.length)] : null;
      if (tt && tt.hp > 0) {
        // traps go down on the way a foe will walk to the fire
        var px = tt.x + (FIREX - tt.x) * 0.4, py = tt.y + (FIREY - tt.y) * 0.4;
        addPatch(st, px, py, L);
      }
    }
    for (var s = st.shells.length - 1; s >= 0; s--) {
      var sh = st.shells[s]; sh.t++;
      if (sh.t >= sh.T) {
        aoe(st, sh.tx, sh.ty, sh.r, sh.dmg, 'mortar');
        ev(st, { k: 'boom', x: sh.tx, y: sh.ty, r: sh.r });
        if (st.syn.spikeshell) addPatch(st, sh.tx, sh.ty, Math.max(1, lv(st, 'thorn')));
        st.shells.splice(s, 1);
      }
    }
    for (var p = st.patches.length - 1; p >= 0; p--) {
      var pa = st.patches[p];
      if (--pa.life <= 0) { st.patches.splice(p, 1); continue; }
      var es4 = st.enemies, tk = (pa.life % 10) === 0;
      for (var z = 0; z < es4.length; z++) {
        var e4 = es4[z]; if (e4.hp <= 0) continue;
        var r4 = pa.r + e4.r * 0.6; if (dist2(pa.x, pa.y, e4.x, e4.y) > r4 * r4) continue;
        e4.slowT = 2; e4.slowFromT = e4.boss ? 0.2 : (st.syn.rime ? 0.75 : 0.4);
        if (tk) hit(st, e4, pa.dmg, 'thorn', false);
      }
    }
  }
  function addPatch(st, x, y, L) {
    if (st.patches.length >= 7) st.patches.shift();
    st.patches.push({ x: x, y: y, r: (24 + 3 * Math.min(L, 4)) * st.m.area, dmg: 3 + 2 * ((L >= 2) + (L >= 4)) + L, life: 120 + 15 * L + (L >= 5 ? 30 : 0), max: 120 + 15 * L + (L >= 5 ? 30 : 0) });
  }
  function tickShots(st) {
    for (var i = st.shots.length - 1; i >= 0; i--) {
      var s = st.shots[i]; s.ox = s.x; s.oy = s.y; s.x += s.vx; s.y += s.vy;
      var dead = --s.life <= 0 || s.x < -10 || s.x > W + 10 || s.y < -10 || s.y > H + 10;
      if (!dead) {
        var es = st.enemies;
        for (var j = 0; j < es.length; j++) {
          var e = es[j]; if (e.hp <= 0 || s.hitIds[e.id]) continue;
          var rr = e.r + 5; if (dist2(s.x, s.y, e.x, e.y) > rr * rr) continue;
          s.hitIds[e.id] = 1; hit(st, e, s.dmg, 'bolt');
          if (st.syn.zap) { var z = nearest(st, e.x, e.y, 80, s.hitIds); if (z) { hit(st, z, s.dmg * 0.5, 'chain'); ev(st, { k: 'chain', pts: [{ x: e.x, y: e.y }, { x: z.x, y: z.y }], small: true }); } }
          if (s.pierce-- <= 0) { dead = true; break; }
        }
      }
      if (dead) st.shots.splice(i, 1);
    }
    for (i = st.foeShots.length - 1; i >= 0; i--) {
      var f = st.foeShots[i]; f.ox = f.x; f.oy = f.y; f.x += f.vx; f.y += f.vy;
      if (f.life-- <= 0) { st.foeShots.splice(i, 1); continue; }
      // the keeper soaks up any spark that touches it; the rest burn the fire
      if (dist2(f.x, f.y, st.px, st.py) < (KEEPR + 3) * (KEEPR + 3)) { ev(st, { k: 'block', x: f.x, y: f.y }); st.foeShots.splice(i, 1); continue; }
      if (dist2(f.x, f.y, FIREX, FIREY) < FIRER * FIRER) { hurtFire(st, f.dmg, f.x, f.y); st.foeShots.splice(i, 1); }
    }
  }
  function tickDrops(st, all) {
    var R = PICKR * (1 + 0.1 * lv(st, 'wisdom')), P = PULLR * (1 + 0.1 * lv(st, 'wisdom'));
    for (var i = st.drops.length - 1; i >= 0; i--) {
      var d = st.drops[i]; d.age++; d.ox = d.x; d.oy = d.y;
      if (d.k === 'heart' && !all && d.age > 450) { st.drops.splice(i, 1); continue; }
      if (d.age < 10 && !all) continue;
      var dx = st.px - d.x, dy = st.py - d.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
      // loot near the fire, or near the keeper, flies over by itself; far loot waits for a tap; when a wave ends everything comes
      if (!all && !d.pull) { if (dd > R && dist2(d.x, d.y, FIREX, FIREY) > P * P) continue; d.pull = 1; }
      d.pa = (d.pa || 0) + 1;
      var sp = Math.min(14, (all ? 4 : 2.5) + d.pa * 0.35);
      if (dd <= sp + 7) {
        st.drops.splice(i, 1);
        if (d.k === 'gem') gainXp(st, d.v);
        else if (d.k === 'coin') { st.gold += d.v * st.m.gold; ev(st, { k: 'coin' }); }
        else if (d.k === 'heart') { st.hp = Math.min(st.maxHp, st.hp + 4 + st.maxHp * 0.1); ev(st, { k: 'heal', x: FIREX, y: FIREY }); }
        else if (d.k === 'chest') { st.pendRelic++; ev(st, { k: 'relicGet', x: st.px, y: st.py }); }
        continue;
      }
      d.x += dx / dd * sp; d.y += dy / dd * sp;
    }
  }
  // past level 12 each level asks a little more, so a keeper carried along a journey keeps growing all the way instead of filling up early
  function needXp(l) { var o = Math.max(0, l - TUNE.xpFrom); return 5 + 4 * l + TUNE.xp2 * o * o; }
  function gainXp(st, v) {
    st.xp += v * st.m.xp;
    while (st.xp >= needXp(st.lv)) { st.xp -= needXp(st.lv); st.lv++; st.pendPicks++; ev(st, { k: 'lvl', lv: st.lv }); }
  }

  // ------------------------------------------------------------ the keeper's own flare (tap)
  // ------------------------------------------------------------ the two buttons: a fire burst and a log for the fire
  function tickFlare(st) {
    if (st.flareCd > 0) st.flareCd--;
    else if (st.autoFlare && nearFire(st, BURSTR) >= 4) doFlare(st);
    for (var i = st.flares.length - 1; i >= 0; i--) {
      var f = st.flares[i];
      if (--f.t <= 0) {
        aoe(st, FIREX, FIREY, BURSTR, (20 + 5 * st.lv) * (hasR(st, 'crown') ? 2 : 1), 'flare');
        ev(st, { k: 'flare', x: FIREX, y: FIREY, r: BURSTR });
        st.flares.splice(i, 1);
      }
    }
  }
  function nearFire(st, r) { var n = 0; st.enemies.forEach(function (e) { if (e.hp > 0 && dist2(e.x, e.y, FIREX, FIREY) <= (r + e.r) * (r + e.r)) n += e.boss ? 4 : e.elite ? 2 : 1; }); return n; }
  function doFlare(st) {
    st.flareCd = st.flareCdMax = st.m.flareCd;
    st.flares.push({ t: 8 });
    ev(st, { k: 'flareWarn', x: FIREX, y: FIREY, r: BURSTR });
  }
  function doLog(st) {
    st.logCd = LOGCD;
    st.hp = Math.min(st.maxHp, st.hp + st.maxHp * LOGHEAL);
    ev(st, { k: 'log', x: FIREX, y: FIREY });
  }
  // ------------------------------------------------------------ offers
  function synOf(id) { return SYN.filter(function (s) { return s.a === id || s.b === id; }); }
  function slotsUsed(st, kind) { return st.order.filter(function (id) { return SK[id].kind === kind; }).length; }
  function canTake(st, id) {
    var L = lv(st, id); if (L >= MAXL) return false;
    if (L === 0 && slotsUsed(st, SK[id].kind) >= SLOTS[SK[id].kind]) return false;
    return true;
  }
  function rollSkills(st, n) {
    var cand = SK_IDS.filter(function (id) { return canTake(st, id); }), out = [];
    var wts = cand.map(function (id) {
      var w = lv(st, id) ? 3 : 2;
      synOf(id).forEach(function (s) { var other = s.a === id ? s.b : s.a; if (lv(st, other) && !st.syn[s.id]) w += 1; });
      return w;
    });
    while (out.length < n && cand.length) {
      var tw = 0; wts.forEach(function (w) { tw += w; });
      var x = st.ro() * tw, k = 0; for (; k < cand.length - 1; k++) { x -= wts[k]; if (x < 0) break; }
      out.push(cand[k]); cand.splice(k, 1); wts.splice(k, 1);
    }
    var fill = ['heal', 'coins']; while (out.length < n) out.push(fill[out.length % 2]);
    return out;
  }
  function rollRelics(st, n) {
    var cand = RELIC_IDS.filter(function (id) { return !hasR(st, id); }), out = [];
    while (out.length < n && cand.length) out.push(cand.splice(ri(st.ro, cand.length), 1)[0]);
    while (out.length < n) out.push(out.length % 2 ? 'coins' : 'heal');
    return out;
  }
  function offerSize(st) { return hasR(st, 'map') ? 4 : 3; }
  function openOffer(st) {
    st.phase = 'offer';
    if (st.pendRelic) st.offer = { kind: 'relic', ch: rollRelics(st, 3), left: st.pendRelic + st.pendPicks - 1 };
    else st.offer = { kind: 'skill', ch: rollSkills(st, offerSize(st)), left: st.pendPicks - 1 };
  }
  function closeOffer(st) {
    if (st.offer.kind === 'relic') st.pendRelic--; else st.pendPicks--;
    st.offer = null;
    if (st.pendRelic || st.pendPicks) openOffer(st);
    else { st.phase = 'rest'; st.phaseT = st.wave === 0 ? 30 : 60; }
  }
  function applyChoice(st, id) {
    if (id === 'heal') { st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3); ev(st, { k: 'heal' }); }
    else if (id === 'coins') { st.gold += 12; }
    else if (RELICS[id]) {
      st.relics.push(id); st.picks.push('R:' + id);
      if (id === 'feather') st.revives++;
      recalc(st);
      if (id === 'bonfire') st.hp = st.maxHp;
    } else if (SK[id]) {
      if (!st.skills[id]) st.order.push(id);
      st.skills[id] = (st.skills[id] | 0) + 1; st.picks.push(id);
      SYN.forEach(function (s) {
        if (!st.syn[s.id] && lv(st, s.a) >= SYN_LV && lv(st, s.b) >= SYN_LV) {
          st.syn[s.id] = 1; if (s.id === 'insight') st.rerolls += 2;
          ev(st, { k: 'syn', id: s.id });
        }
      });
      recalc(st);
    }
  }
  // what a pick would do for combos: names of combos it finishes now, and combos it starts toward
  function synHint(st, id) {
    var out = [];
    if (!SK[id]) return out;
    synOf(id).forEach(function (s) {
      if (st.syn[s.id]) return;
      var other = s.a === id ? s.b : s.a, mine = lv(st, id) + 1, theirs = lv(st, other);
      if (mine >= SYN_LV && theirs >= SYN_LV) out.push({ id: s.id, name: s.name, done: true });
      else if (theirs > 0) out.push({ id: s.id, name: s.name, done: false, with: SK[other].name });
    });
    return out;
  }

  // ------------------------------------------------------------ inputs (everything a player does is one of these)
  function input(st, inp) {
    if (st.over) return false;
    var c = inp.charAt(0);
    if (st.phase === 'offer') {
      if (c === 'p') {
        var i = +inp.slice(1); if (!(i >= 0 && i < st.offer.ch.length)) return false;
        applyChoice(st, st.offer.ch[i]); st.log.push(inp); closeOffer(st); return true;
      }
      if (c === 'r') {
        if (st.rerolls <= 0) return false;
        st.rerolls--; st.log.push('r');
        st.offer.ch = st.offer.kind === 'relic' ? rollRelics(st, 3) : rollSkills(st, offerSize(st));
        return true;
      }
      return false;
    }
    var m = /^([faqgl])(\d+)(?::(\d+):(\d+))?$/.exec(inp); if (!m || +m[2] !== st.t) return false;
    if (c === 'g') {
      var gx = +m[3], gy = +m[4]; if (m[3] == null || !(gx >= 0 && gx <= W && gy >= 0 && gy <= H)) return false;
      st.tx = Math.max(12, Math.min(W - 12, gx)); st.ty = Math.max(18, Math.min(H - 12, gy)); st.back = 0; st.home = 0; st.taps++;
      st.log.push(inp); return true;
    }
    if (c === 'f') {
      if (st.phase !== 'fight' || st.flareCd > 0 || st.autoFlare || m[3] != null) return false;
      doFlare(st); st.log.push(inp); return true;
    }
    if (c === 'l') {
      if (st.phase !== 'fight' || st.logCd > 0 || st.autoFlare || m[3] != null || st.hp >= st.maxHp) return false;
      doLog(st); st.log.push(inp); return true;
    }
    if (c === 'a') { st.autoFlare = m[3] === '1' || (m[3] == null && !st.autoFlare); st.log.push('a' + st.t + ':' + (st.autoFlare ? 1 : 0) + ':0'); return true; }
    if (c === 'q') { st.log.push(inp); finish(st, false); st.quit = true; return true; }
    return false;
  }
  function pick(st, i) { return input(st, 'p' + i); }
  function reroll(st) { return input(st, 'r'); }
  function flare(st) { return input(st, 'f' + st.t); }
  function addLog(st) { return input(st, 'l' + st.t); }
  function go(st, x, y) { return input(st, 'g' + st.t + ':' + Math.max(0, Math.min(W, Math.round(x))) + ':' + Math.max(0, Math.min(H, Math.round(y)))); }
  function setAuto(st, on) { return input(st, 'a' + st.t + ':' + (on ? 1 : 0) + ':0'); }
  function quit(st) { return input(st, 'q' + st.t); }

  // replay a log. upTo: stop once the log is used and the clock reaches this tick (for resuming).
  function replay(key, log, upTo, keepEv, carry) {
    var st = newRun(key, carry); st.noEv = !keepEv;
    var L = typeof log === 'string' ? (log ? log.split(',') : []) : log.slice(), i = 0, guard = 0;
    while (!st.over && guard++ < 400000) {
      if (st.phase === 'offer') { if (i >= L.length) break; if (!input(st, L[i++])) return { st: st, bad: true }; continue; }
      while (i < L.length && /^[faqgl]/.test(L[i]) && +/^\w(\d+)/.exec(L[i])[1] === st.t) { if (!input(st, L[i++])) return { st: st, bad: true }; if (st.over) break; }
      if (st.over) break;
      if (i < L.length && /^[faqgl]/.test(L[i]) && +/^\w(\d+)/.exec(L[i])[1] < st.t) return { st: st, bad: true };
      if (upTo != null && i >= L.length && st.t >= upTo) break;
      step(st);
    }
    st.noEv = false; st.ev = [];
    return { st: st, bad: i < L.length, used: i };
  }

  // ------------------------------------------------------------ share codes: EK4-<base64url of key|score|wave|log[|carry]> (EK1-EK3 = earlier rules)
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64(s) {
    var out = '', i = 0;
    for (; i < s.length; i += 3) {
      var a = s.charCodeAt(i), b = i + 1 < s.length ? s.charCodeAt(i + 1) : 0, c = i + 2 < s.length ? s.charCodeAt(i + 2) : 0, n = (a << 16) | (b << 8) | c;
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < s.length ? B64[(n >> 6) & 63] : '') + (i + 2 < s.length ? B64[n & 63] : '');
    }
    return out;
  }
  function unb64(s) {
    var out = '', buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s[i]); if (v < 0) return null;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 255); buf &= (1 << bits) - 1; }
    }
    return out;
  }
  function shareCode(st) { var a = [st.key, st.score, st.waveClear, st.log.join(',')]; if (st.carry) a.push(st.carry); return 'EK4-' + b64(a.join('|')); }
  function decode(code) {
    var str = String(code || '').trim(); if (/^EK[123]-[A-Za-z0-9_-]+$/.test(str)) return { old: true };
    var m = /^EK4-([A-Za-z0-9_-]+)$/.exec(str); if (!m) return null;
    var s = unb64(m[1]); if (!s) return null;
    var p = s.split('|'); if ((p.length !== 4 && p.length !== 5) || !parseKey(p[0]) || (p.length === 5 && !parseCarry(p[4]))) return null;
    return { key: p[0], score: +p[1], wave: +p[2], log: p[3], carry: p[4] || null };
  }
  function verify(code) {
    var d = decode(code); if (!d) return { ok: false, why: 'code' }; if (d.old) return { ok: false, why: 'old' };
    var r; try { r = replay(d.key, d.log, null, false, d.carry); } catch (e) { return { ok: false, why: 'code' }; }
    var st = r.st;
    if (r.bad || !st.over) return { ok: false, why: 'replay', key: d.key };
    var ok = st.score === d.score && st.waveClear === d.wave;
    return { ok: ok, why: ok ? '' : 'mismatch', key: d.key, carry: d.carry, score: st.score, wave: st.waveClear, won: st.won, hero: st.heroId, stage: st.stageNo, ch: st.stageN, stars: st.stars, waves: st.waves, kills: st.kills, picks: st.picks.slice(), syn: Object.keys(st.syn), mode: st.mode };
  }

  function summary(st) {
    return {
      key: st.key, camp: st.camp, carry: st.carry || null, next: st.won && st.mode === 'free' ? makeCarry(st) : null, mode: st.mode, stage: st.stageNo, ch: st.stageN, idx: st.idx, waves: st.waves, stars: st.stars, fell: st.fell, low: st.hurt < st.maxHp / 2, heat: st.heat, hero: st.heroId, won: st.won, quit: !!st.quit,
      wave: st.waveClear, score: st.score, kills: st.kills, gold: Math.floor(st.gold), lv: st.lv, secs: Math.round(st.t / TPS),
      picks: st.picks.slice(), syn: Object.keys(st.syn), relics: st.relics.slice(), seen: Object.keys(st.seen), skills: JSON.parse(JSON.stringify(st.skills))
    };
  }

  var api = {
    W: W, H: H, HX: HX, HY: HY, TPS: TPS, HSPD: HSPD, FIREX: FIREX, FIREY: FIREY, FIRER: FIRER, KEEPR: KEEPR, BLOCKR: BLOCKR, PICKR: PICKR, PULLR: PULLR, BURSTR: BURSTR, LOGCD: LOGCD, WAVES: WAVES, PER: PER, NSTAGES: NSTAGES, stageInfo: stageInfo, stageName: stageName, RULESET: RULESET, COS: COS, SIN: SIN, AN: AN,
    FOES: FOES, BOSSES: BOSSES, STAGES: STAGES, SK: SK, SK_IDS: SK_IDS, SYN: SYN, SYN_LV: SYN_LV, RELICS: RELICS, RELIC_IDS: RELIC_IDS,
    HEROES: HEROES, HERO_IDS: HERO_IDS, CAMP: CAMP, FILLERS: FILLERS, MAXL: MAXL, SLOTS: SLOTS,
    parseKey: parseKey, makeCarry: makeCarry, parseCarry: parseCarry, TUNE: TUNE, freeKey: freeKey, dailyKey: dailyKey, validDate: validDate, campStr: campStr, hashS: hashS,
    newRun: newRun, step: step, input: input, pick: pick, reroll: reroll, flare: flare, setAuto: setAuto, quit: quit, go: go, addLog: addLog,
    canLog: function (st) { return !st.over && st.phase === 'fight' && st.logCd <= 0 && !st.autoFlare && st.hp < st.maxHp; },
    replay: replay, shareCode: shareCode, decode: decode, verify: verify, summary: summary, synHint: synHint, needXp: needXp, lv: lv,
    nearFire: nearFire,
    canFlare: function (st) { return !st.over && st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare; },
    choiceName: function (id) { return SK[id] ? SK[id].name : RELICS[id] ? RELICS[id].name : FILLERS[id] ? FILLERS[id].name : id; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EK = api;
})(typeof window !== 'undefined' ? window : this);
