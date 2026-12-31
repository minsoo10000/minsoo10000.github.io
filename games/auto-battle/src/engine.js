/* 내가 모닥불 (I Am the Campfire, once Ember Keeper) — rules and simulation. Deterministic, no DOM.
 * You are the campfire. It burns in the middle of a fixed field (no camera) and fights on its own: foes walk in
 * from every side, the fire's skills hit them, and the stage is lost only if the fire goes out. Each kill drops
 * light; every level up the player picks 1 of 3 upgrades, so the build grows until fire fills the screen.
 * The only buttons fill up over time: a fire burst (burns what is close and breaks every marked attack on the
 * field) and a log (the fire grows back a quarter). Both can be left on auto.
 *
 * Determinism rules (so a share code made on one phone replays the same on another):
 *  - fixed 30 ticks per second, every input is logged with the tick it happened on
 *  - only + - * / Math.sqrt Math.floor Math.round Math.imul in the simulation (all exactly specified);
 *    angles come from a table built with those, never Math.sin/cos/atan2/pow/exp
 *  - separate seeded random streams for spawns, offers and combat
 */
(function (root) {
  'use strict';
  var W = 400, H = 720, FIREX = 200, FIREY = 360, HX = FIREX, HY = FIREY, TPS = 30, DT = 1 / 30;
  var RULESET = 8;   // 8: chapter 1 foes grow tougher stage by stage (v3.5.1)
  var GOLDM = 0.5, CROWD = 1.0, FSPD = 1.15;
  var FIRER = 22, LOGCD = 600, LOGHEAL = 0.25, BURSTR = 100;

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
  // b to a whole power by repeated squaring: only * and /, so it gives the same bits in every browser
  function powi(b, n) { n = Math.floor(n); if (n < 0) return 1 / powi(b, -n); var r = 1; while (n > 0) { if (n % 2) r *= b; b *= b; n = Math.floor(n / 2); } return r; }

  // ------------------------------------------------------------ data
  var FOES = {
    rat:    { name: '그림자 쥐',  hp: 9,   spd: 46, dmg: 4,  r: 8,  xp: 1, gold: 0.22, d: '빠르고 약해요. 떼로 와요.' },
    slime:  { name: '이끼 방울',  hp: 22,  spd: 26, dmg: 6,  r: 11, xp: 2, gold: 0.28, d: '느리지만 조금 단단해요.' },
    bat:    { name: '밤 박쥐',    hp: 11,  spd: 56, dmg: 4,  r: 8,  xp: 1, gold: 0.22, wob: 1, d: '흔들흔들 날아와요.' },
    beetle: { name: '뿔 딱정벌레', hp: 46,  spd: 20, dmg: 9,  r: 13, xp: 3, gold: 0.4, armor: 2, charge: { range: 150, every: 230, wind: 26, spd: 6.5, dur: 24 }, d: '땅에 선을 긋고 모닥불로 돌진해요. 불꽃 폭발로 끊어요.' },
    wisp:   { name: '도깨비불',   hp: 18,  spd: 32, dmg: 6,  r: 9,  xp: 2, gold: 0.34, range: 125, shoot: 96, d: '멀리서 모닥불에 불씨를 던져요.' },
    golem:  { name: '돌 덩이',    hp: 110, spd: 13, dmg: 10, r: 18, xp: 6, gold: 0.8, armor: 4, slam: { every: 210, range: 46, wind: 32, dmg: 12 }, d: '아주 단단해요. 원을 그리면 불꽃 폭발로 끊어요.' }
  };
  var BOSSES = {
    toad:  { name: '늪 두꺼비왕',  hp: 1050,  spd: 15, dmg: 13, r: 28, xp: 0, summon: { t: 'slime', n: 3, every: 240 }, leap: { every: 170, wind: 34, fly: 16, r: 44, dmg: 14 }, d: '뛰어내릴 자리에 원을 그려요. 불꽃 폭발로 끊어요.' },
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
  // After 5-8 the journey goes on along the endless road (stage 41, 42, ...): the five places come round again, the foes keep growing.
  var PER = 8, NSTAGES = STAGES.length * PER, MAXSTAGE = 99999;   // 99999 is only how far a key can name; nobody reaches it
  function stageInfo(no) {
    var depth = Math.ceil(no / PER), ch = (depth - 1) % STAGES.length + 1, idx = (no - 1) % PER + 1, boss = idx === PER, endless = no > NSTAGES;
    return { no: no, ch: ch, depth: depth, endless: endless, idx: idx, waves: idx <= 2 && !endless ? 3 : 4, w0: idx, boss: boss, eliteW: (idx === 4 || idx === 7) ? 3 : 0, scale: ch,
      picks: 3 * (Math.min(depth, 5) - 1) + Math.floor(1.1 * (idx - 1)) };
  }
  function stageName(no) { var i = stageInfo(no); return i.endless ? '끝없는 길 ' + (no - NSTAGES) : i.ch + '-' + i.idx; }
  // how strong foes are on stage no of a journey: a step up with each place, then past 5-8 a little more on every stage, without end
  // BIG keeps every value finite however far the road goes, so the maths never turns into Infinity or NaN
  var BIG = 1e250;
  // chapter 1 gets a little tougher stage by stage (1-1 as before), so early on the fire is touched now and then
  function foeHp(no) { var d = Math.ceil(no / PER); return no <= NSTAGES ? TUNE.hpA[d - 1] * (d === 1 ? 1 + TUNE.ch1 * ((no - 1) % PER) : 1) : Math.min(BIG, TUNE.hpA[4] * powi(TUNE.hpG, no - NSTAGES)); }
  // on the endless road every boss comes back as strong as the 5-8 boss, and a little stronger on each stage after it
  function bossScale(no, ch) {
    if (no <= NSTAGES) return TUNE.boss[ch - 1];
    return Math.min(BIG, TUNE.boss[4] * BOSSES[STAGES[4].boss].hp / BOSSES[STAGES[ch - 1].boss].hp * powi(TUNE.hpG, no - NSTAGES));
  }
  function foeDmg(no) { var d = Math.ceil(no / PER); return no <= NSTAGES ? TUNE.dmA[d - 1] : Math.min(BIG, TUNE.dmA[4] * powi(TUNE.dmG, no - NSTAGES)); }
  // Recipe b1 softens only chapter entrances. It reaches the old chapter's full strength
  // by its last stage; old keys, daily runs and the endless road keep their exact rules.
  function journeyFoeHp(no) {
    var depth = Math.ceil(no / PER); if (depth < 2 || no > NSTAGES) return foeHp(no);
    var end = TUNE.hpA[depth - 1], start = Math.min(end, foeHp(no - (no - 1) % PER - 1) * 1.5);
    return start + (end - start) * ((no - 1) % PER) / (PER - 1);
  }
  // evolved weapons do more under b5, so foes keep step with them from chapter 2 on
  function deepHp(no) { return TUNE.deepHp[Math.min(5, Math.ceil(no / PER)) - 1]; }
  function journeyFoeDmg(no) {
    var depth = Math.ceil(no / PER); if (depth < 2 || no > NSTAGES) return foeDmg(no);
    var end = TUNE.dmA[depth - 1], start = Math.min(end, TUNE.dmA[depth - 2] * (depth === 2 ? 2 : 1.1));
    return start + (end - start) * ((no - 1) % PER) / (PER - 1);
  }

  var SK = {
    bolt:   { name: '빛 화살',   kind: 'w', d: ['가장 가까운 적에게 빛 화살을 쏴요', '화살 피해 +4', '화살 1개 더', '피해 +4, 더 빨리 쏴요', '화살 1개 더'] },
    orbit:  { name: '회전 등불', kind: 'w', d: ['등불 2개가 곁을 돌며 닿는 적을 쳐요', '등불 피해 +4', '등불 1개 더', '피해 +4, 더 빨리 돌아요', '등불 1개 더'] },
    nova:   { name: '불씨 폭발', kind: 'w', d: ['3초마다 불씨가 터져 주위 적을 밀어내요', '피해와 범위가 커져요', '더 자주 터져요', '피해와 범위가 커져요', '더 자주, 더 세게 터져요'] },
    chain:  { name: '번개 사슬', kind: 'w', d: ['번개가 적 사이를 3번 튀어요', '1번 더 튀고 피해 +5', '1번 더 튀고 더 자주', '1번 더 튀고 피해 +5', '1번 더 튀고 더 자주'] },
    frost:  { name: '서리 고리', kind: 'w', d: ['곁에 온 적을 느리게 하고 조금씩 얼려요', '고리가 넓어져요', '더 느리게, 더 아프게', '고리가 넓어져요', '더 느리게, 더 아프게'] },
    mortar: { name: '돌팔매',   kind: 'w', d: ['적이 모인 곳에 돌을 던져 한꺼번에 쳐요', '피해 +10', '더 자주 던져요', '피해 +10, 범위도 넓게', '돌 1개 더'] },
    thorn:  { name: '가시 덫',   kind: 'w', d: ['적이 오는 길에 가시 덫을 깔아요', '피해 +3, 오래가요', '더 자주 깔아요', '피해 +3, 넓어져요', '더 자주, 더 오래'] },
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
    ember: { name: '불씨 더하기', d: '모든 피해 +8% (몇 번이고 쌓여요)' },
    grow: { name: '모닥불 키우기', d: '모닥불 체력 +15 (몇 번이고 쌓여요)' },
    heal: { name: '마른 장작', d: '모닥불 30% 회복' },
    coins: { name: '작은 금화 자루', d: '금화 +12' }
  };
  var SYN = [
    { id: 'pierce', a: 'bolt', b: 'might', name: '꿰뚫는 빛', d: '빛 화살이 적 2명을 더 뚫고 지나가요' },
    { id: 'bigorb', a: 'orbit', b: 'area', name: '큰 등불', d: '등불 1개 더, 더 넓게 돌아요' },
    { id: 'icefire', a: 'nova', b: 'frost', name: '얼음 불꽃', d: '불씨 폭발이 적을 잠깐 얼리고, 언 적은 30% 더 아파요' },
    { id: 'storm', a: 'chain', b: 'luck', name: '폭풍 사슬', d: '번개가 치명타를 내면 2번까지 더 튀고, 치명타 +10%' },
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
  // evolution: a weapon whose combo is on. Older rules: at Lv 5, from a chest, twice the damage. b5: at Lv 3, when a wave ends,
  // and the weapon learns the move in d (tickMoves).
  var EVO = {
    bolt: { name: '별빛 창', d: '빛의 창이 줄지어 선 적을 한꺼번에 꿰뚫어요' }, orbit: { name: '해바라기 등불', d: '등불이 불타는 씨앗을 사방으로 뿌려요' },
    nova: { name: '작은 태양', d: '폭발할 때마다 훨씬 넓게 한 번 더 터져요' }, chain: { name: '천둥 왕관', d: '하늘에서 여섯 적에게 벼락이 떨어져요' },
    frost: { name: '겨울 심장', d: '둘레가 통째로 얼고, 언 적은 얼음으로 터져요' }, mortar: { name: '유성 비', d: '적이 몰린 곳에 별똥별 일곱 개가 쏟아져요' },
    thorn: { name: '가시 숲', d: '모닥불 둘레에 가시 울타리가 자라나요' }
  };
  var EVO_LV = 5, EVO_LV2 = 3, DEEP_FROM = 20261223, AIM_FROM = 20261231;   // the daily fire follows the b5 rules from this date on; earlier days replay as they were
  function evoLv(st) { return st && st.deep ? EVO_LV2 : EVO_LV; }
  // weekly rules: one rule for every stage of a journey started that week (Monday to Sunday, from the player's own date).
  // The rule is written into the run key (.w<n>), so a run replays and verifies the same way any week. Each rule is mild:
  // some give more, some change the shape of the waves.
  var WEEKLY = [null,
    { id: 'gold' }, { id: 'wise' }, { id: 'swarm' }, { id: 'spark' }, { id: 'lucky' }, { id: 'giant' }
  ];
  // which rule a date (yyyymmdd) falls in; weeks start on Monday and the six rules take turns
  function weekRule(n) {
    if (!validDate(n)) return null;
    var dn = dayNum(Math.floor(n / 10000), Math.floor(n / 100) % 100, n % 100), off = dn - 2440588 + 3;   // 2440588 = 1970-01-01, a Thursday
    var wk = Math.floor(off / 7), dow = off - wk * 7;   // 0 = Monday
    return { id: (wk % 6) + 1, name: WEEKLY[(wk % 6) + 1].id, week: wk, daysLeft: 7 - dow };
  }
  var RELICS = {
    feather: { name: '불사조 깃털', d: '한 번 더 되살아나요' },
    star: { name: '별 조각', d: '모든 피해 +15%' },
    shell: { name: '거북 등껍질', d: '받는 피해 -20%' },
    boots: { name: '바람 신발', d: '모든 기술 대기 -10%' },
    purse: { name: '황금 주머니', d: '금화 +50%' },
    bonfire: { name: '큰 모닥불', d: '모닥불 체력 +40, 모두 회복' },
    map: { name: '오래된 지도', d: '앞으로 고를 때 4개를 보여 줘요' },
    frostheart: { name: '서리 심장', d: '모든 적이 15% 느려져요' },
    crown: { name: '불씨 왕관', d: '폭발 대기 -40%, 피해 2배' },
    lens: { name: '수정 렌즈', d: '치명타 확률 +10%' },
    seed: { name: '지혜의 씨앗', d: '경험치 +25%' }
  };
  var RELIC_IDS = Object.keys(RELICS);
  var HEROES = {
    k: { name: '새벽 불꽃', start: 'bolt',  hp: 110, need: 0, d: '빛 화살로 시작해요. 조금 더 튼튼해요.' },
    m: { name: '이끼 불꽃', start: 'nova',  hp: 95,  area: 0.1, need: 1, d: '불씨 폭발로 시작해요. 범위 +10%.' },
    l: { name: '등불 불꽃', start: 'orbit', hp: 100, regen: 0.4, need: 2, d: '회전 등불로 시작해요. 조금씩 다시 타올라요.' },
    s: { name: '번개 불꽃', start: 'chain', hp: 95,  crit: 0.08, need: 3, d: '번개 사슬로 시작해요. 치명타 +8%.' },
    t: { name: '가시 불꽃', start: 'thorn', hp: 105, armor: 1, need: 4, d: '가시 덫으로 시작해요. 방어 +1.' }
  };
  var HERO_IDS = Object.keys(HEROES);
  // Camp upgrades have no top: every level costs a bit more than the one before and adds the same again.
  // cost(level) = base * grow^level. 'a' is the keeper's mastery level (earned by keeping stages, never bought); it rides in the key like the camp.
  var CAMP = [
    { id: 'd', name: '날카로운 날', d: '모든 피해 +15%', base: 40, grow: 1.43 },
    { id: 'h', name: '굵은 통나무', d: '모닥불 체력 +15', base: 30, grow: 1.41 },
    { id: 'x', name: '배움', d: '경험치 +10%', base: 50, grow: 1.47 },
    { id: 'g', name: '금화 주머니', d: '금화 +12%', base: 30, grow: 1.45 },
    { id: 'f', name: '불꽃 손', d: '불꽃 폭발 대기 -8%', base: 60, grow: 1.55 },
    { id: 'b', name: '모닥불 숨결', d: '다시 타오를 때 체력이 더 많이', base: 80, grow: 1.65 },
    { id: 'r', name: '다시 뽑기', d: '스테이지마다 다시 뽑기 +1', base: 80, grow: 1.75 },
    { id: 's', name: '첫 선택', d: '여정을 시작할 때 기술 하나 더 고르기', base: 120, grow: 1.85 }
  ];
  var CAMP_IDS = CAMP.map(function (c) { return c.id; }), KEY_IDS = CAMP_IDS.concat(['a']), CAMP_MAX = 999999;   // only how many digits a key can carry
  function campCostAt(id, l) { var c = campDef(id); return c ? Math.min(BIG, Math.round(c.base * powi(c.grow, l))) : 0; }
  // mastery: 'a' level from all the stages ever kept (each kept stage gives its number); level n needs 20n more than n-1,
  // so level L needs 10*L*(L+1) in all
  function masteryLevel(xp) { xp = Math.max(0, +xp || 0); var l = Math.floor((Math.sqrt(1 + 0.4 * xp) - 1) / 2); while (l > 0 && 10 * l * (l + 1) > xp) l--; while (10 * (l + 1) * (l + 2) <= xp) l++; return Math.min(CAMP_MAX, l); }
  // big numbers in Korean units: 12,345 -> 1.23만, then 억, 조, 경 ... and past those 1.2e52
  var UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  function fmtBig(n) {
    n = +n || 0; if (!isFinite(n)) return '아주 많이';
    var neg = n < 0, out; n = Math.floor(Math.abs(n));
    if (n < 1e4) out = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    else {
      var u = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 4)), v = n / powi(10, 4 * u);
      if (v >= 1e4) out = n.toPrecision(3).replace('+', '');
      else out = (v >= 1000 ? String(Math.floor(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : v >= 100 ? String(Math.floor(v)) : v >= 10 ? String(Math.floor(v * 10) / 10) : String(Math.floor(v * 100) / 100)) + UNITS[u];
    }
    return (neg ? '-' : '') + out;
  }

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
  function campStr(c) { var s = ''; KEY_IDS.forEach(function (id) { if (c && c[id] > 0) s += id + Math.min(CAMP_MAX, c[id] | 0); }); return s || '-'; }
  function freeKey(seed, stage, heat, hero, camp, week) { return 'F' + (seed >>> 0) + '.s' + stage + 'h' + heat + '.' + hero + '.' + campStr(camp) + (week >= 1 && week <= 6 ? '.w' + week : ''); }
  function journeyKey(seed, stage, heat, hero, camp, week) { return freeKey(seed, stage, heat, hero, camp, week) + '.b1'; }
  function staggerKey(seed, stage, heat, hero, camp, week) { return freeKey(seed, stage, heat, hero, camp, week) + '.b2'; }
  function cadenceKey(seed, stage, heat, hero, camp, week) { return freeKey(seed, stage, heat, hero, camp, week) + '.b4'; }
  // b5: the b4 rules, and an evolved weapon learns a move of its own (evolution comes at Lv 3, by itself, when a wave ends)
  function deepKey(seed, stage, heat, hero, camp, week) { return freeKey(seed, stage, heat, hero, camp, week) + '.b5'; }
  // b6: the b5 rules, and a bolt hits a foe that stands right in the fire (it used to start above it and fly past, every time)
  function aimKey(seed, stage, heat, hero, camp, week) { return freeKey(seed, stage, heat, hero, camp, week) + '.b6'; }
  function dailyKey(n) { return 'D' + n; }
  function parseKey(k) {
    if (typeof k !== 'string') return null;
    var m = /^D(\d{8})$/.exec(k);
    if (m) {
      var n = +m[1]; if (!validDate(n)) return null;
      var dn = dayNum(Math.floor(n / 10000), Math.floor(n / 100) % 100, n % 100);
      var dch = (dn % STAGES.length) + 1;
      return { mode: 'daily', deep: n >= DEEP_FROM ? 1 : 0, aim: n >= AIM_FROM ? 1 : 0, seed: hashS(k), stage: (dch - 1) * PER + 6, ch: dch, heat: 0, hero: HERO_IDS[Math.floor(dn / 5) % HERO_IDS.length], camp: {}, scale: 2, date: n,
        plan: { ch: dch, idx: 6, waves: 5, w0: 6, boss: true, eliteW: 3, scale: 2, picks: 3 + 5 } };
    }
    m = /^F(\d{1,10})\.s([1-9]\d{0,4})h([0-5])\.([a-z])\.((?:[a-z][1-9]\d{0,5})+|-)(?:\.w([1-6]))?(\.b[12456])?$/.exec(k);
    if (!m || +m[1] > 4294967295 || !HEROES[m[4]]) return null;
    var camp = {};
    if (m[5] !== '-') {
      var re = /([a-z])(\d+)/g, x;
      while ((x = re.exec(m[5]))) {
        if (KEY_IDS.indexOf(x[1]) < 0 || camp[x[1]]) return null;
        camp[x[1]] = +x[2];
      }
    }
    var info = stageInfo(+m[2]);
    return { mode: 'free', seed: +m[1], stage: +m[2], ch: info.ch, heat: +m[3], hero: m[4], camp: camp, week: m[6] ? +m[6] : 0, balance: m[7] ? 1 : 0, tactics: /[2456]$/.test(m[7]) ? 1 : 0, cadence: /[456]$/.test(m[7]) ? 1 : 0, deep: /[56]$/.test(m[7]) ? 1 : 0, aim: m[7] === '.b6' ? 1 : 0, scale: info.ch, plan: info };
  }
  function campDef(id) { for (var i = 0; i < CAMP.length; i++) if (CAMP[i].id === id) return CAMP[i]; return null; }

  // ------------------------------------------------------------ run
  // carry: what the keeper brings from the stage before on a journey (fire, level, skills, relics), as a carry string.
  // A run with a carry starts with that build instead of the prep picks.
  var TUNE = { evoMul: 1.6, hotAfter: 10, hotStep: 0.1, deepHp: [1, 1.2, 1.35, 1.5, 1.6], rest: 0.2, xpFrom: 12, xp2: 0.6, hpA: [1.3, 24, 78, 170, 315], dmA: [1.1, 4.2, 6, 7.2, 8.6], boss: [1.4, 2.6, 2.9, 3.1, 3.1], hpG: 1.05, dmG: 1.02, goldK: 0.6, ch1: 0.7 };   // tuned with tools/bot.js --journey   // rest: how much of the fire comes back between two stages of a journey; boss: boss strength per chapter on a journey
  function makeCarry(st) {
    var sk = st.order.map(function (id) { return id + ':' + st.skills[id]; }).join(','), hp = Math.max(1, Math.round(st.hp * 10));
    return 'h' + hp + ';l' + st.lv + ';x' + Math.round(st.xp * 100) + ';s' + sk + ';r' + st.relics.join(',') + ';p' + (st.pendPicks | 0) + ';q' + (st.pendRelic | 0) + ';v' + Math.max(0, st.revives | 0) + ';k' + st.stk.ember + ',' + st.stk.grow + ';e' + Object.keys(st.evo).sort().join(',') + baseStr(st);
  }
  // upgraded weapons (a combo or an evolution renamed them) show their level again from Lv 1; the level below that is kept here.
  // Only the shown number uses it: the weapon's strength is its whole level, so nothing is lost. Left out when there is none.
  function baseStr(st) { var b = st.lvBase || {}, ks = st.order.filter(function (id) { return b[id] > 0; }); return ks.length ? ';b' + ks.map(function (id) { return id + ':' + b[id]; }).join(',') : ''; }
  function parseCarry(str) {
    // no tops here either: levels, stacks and the fire's size can grow as far as a number goes
    var m = /^h(\d{1,17});l(\d{1,6});x(\d{1,17});s((?:[a-z]+:[1-9]\d{0,5})(?:,[a-z]+:[1-9]\d{0,5})*);r((?:[a-z]+(?:,[a-z]+)*)?);p(\d{1,5});q(\d{1,5});v(\d{1,5});k(\d{1,7}),(\d{1,7});e((?:[a-z]+(?:,[a-z]+)*)?)(?:;b([a-z]+:[1-9]\d{0,5}(?:,[a-z]+:[1-9]\d{0,5})*))?$/.exec(String(str || ''));
    if (!m) return null;
    var c = { hp: +m[1] / 10, lv: +m[2], xp: +m[3] / 100, skills: {}, order: [], relics: m[5] ? m[5].split(',') : [], pp: +m[6], pr: +m[7], rv: +m[8], ember: +m[9], grow: +m[10], evo: m[11] ? m[11].split(',') : [], base: {} }, used = { w: 0, p: 0 }, ok = true;
    if (c.lv < 1 || c.xp > needXp(c.lv) + 1) return null;
    c.xp = Math.min(c.xp, needXp(c.lv) - 0.01);
    m[4].split(',').forEach(function (x) {
      var a = x.split(':'), id = a[0], L = +a[1];
      if (!SK[id] || c.skills[id]) { ok = false; return; }
      c.skills[id] = L; c.order.push(id); used[SK[id].kind]++;
    });
    if (!ok || used.w > SLOTS.w || used.p > SLOTS.p) return null;
    if (c.relics.some(function (id, i) { return !RELICS[id] || c.relics.indexOf(id) !== i; })) return null;
    if (c.evo.some(function (id, i) { return !EVO[id] || c.evo.indexOf(id) !== i || (c.skills[id] | 0) < EVO_LV2; })) return null;
    if (m[12]) m[12].split(',').forEach(function (x) { var a = x.split(':'); if (!c.skills[a[0]] || c.base[a[0]] || +a[1] >= c.skills[a[0]]) ok = false; else c.base[a[0]] = +a[1]; });
    if (!ok) return null;
    return c;
  }
  function newRun(key, carry) {
    var p = parseKey(key); if (!p) throw new Error('bad run key: ' + key);
    var cr = null; if (carry) { cr = parseCarry(carry); if (!cr || p.mode !== 'free') throw new Error('bad carry: ' + carry); }
    var hero = HEROES[p.hero], pl = p.plan, stg = STAGES[pl.ch - 1], sc = p.mode === 'daily' ? DAILY : { hp: p.balance ? journeyFoeHp(p.stage) : foeHp(p.stage), dmg: p.balance ? journeyFoeDmg(p.stage) : foeDmg(p.stage) }, seedKey = p.balance ? key.slice(0, -3) : key;
    var st = {
      key: key, seedKey: seedKey, balance: p.balance || 0, mode: p.mode, stageN: pl.ch, depth: pl.depth || pl.ch, endless: !!pl.endless, stageNo: p.stage, idx: pl.idx, waves: pl.waves, w0: pl.w0, bossStage: pl.boss, eliteW: pl.eliteW, weff: pl.w0, fell: 0, stars: 0, stage: stg, heat: p.heat, heroId: p.hero, camp: p.camp,
      week: p.week | 0, wk: WEEKLY[p.week | 0] ? WEEKLY[p.week | 0].id : '', lock: '', lvBase: {},
      hpMul: sc.hp * (p.deep && p.mode !== 'daily' ? deepHp(p.stage) : 1) * (1 + 0.15 * p.heat) * (p.week === 3 ? 0.75 : p.week === 6 ? 1.35 : 1), dmgMul: sc.dmg * (1 + 0.1 * p.heat), scoreMul: 1 + 0.5 * p.heat,
      ro: rng(hashS(seedKey + '/offer')), rc: rng(hashS(seedKey + '/combat')),
      t: 0, wave: 0, phase: 'rest', phaseT: 60, over: false, won: false,
      hp: 0, maxHp: 0, inv: 0, lv: 1, px: FIREX, py: FIREY, logCd: 200, blocks: 0, taps: 0, warns: [], xp: 0, gold: 0, kills: 0, score: 0, dmgDone: 0, hurt: 0, lowFr: 1,
      skills: {}, order: [], relics: [], syn: {}, cd: {}, flareCd: 90, autoFlare: false, flares: [],
      bossMul: p.mode === 'daily' ? DAILY.hp / BOSSREF[pl.ch - 1] : (1 + 0.15 * p.heat) * bossScale(p.stage, pl.ch),
      enemies: [], shots: [], foeShots: [], drops: [], patches: [], shells: [], spawnQ: [], nextId: 1,
      pendPicks: 0, pendRelic: 0, offer: null, rerolls: 1 + (p.camp.r | 0), revives: 1, stk: { ember: 0, grow: 0 }, evo: {}, pendChest: [], ending: false, flareCdMax: 300,
      chill: 0, boss: null, bossDone: false, waveClear: 0, seen: {}, picks: [], log: [], ev: [], noEv: false
    };
    if (p.deep) { st.deep = 1; st.moves = { n: {}, seeds: 0 }; st.iceQ = []; st.suns = []; }
    if (p.aim) st.aim = 1;
    if (p.tactics) st.tactics = 1;
    if (p.cadence) { st.cadence = 1; st.pressure = {heavy:0,pair:0,other:0,blocked:0,last:''}; }
    if (cr) {
      // on a journey: the same keeper walks on, rests a little by the fire, and keeps everything it learned
      st.carry = carry; st.lv = cr.lv; st.xp = cr.xp; st.skills = cr.skills; st.order = cr.order; st.relics = cr.relics; st.picks = cr.order.slice();
      SYN.forEach(function (s) { if (lv(st, s.a) >= SYN_LV && lv(st, s.b) >= SYN_LV) st.syn[s.id] = 1; });
      if (st.syn.insight) st.rerolls += 2;
      st.revives = cr.rv; st.stk = { ember: cr.ember, grow: cr.grow }; cr.evo.forEach(function (id) { st.evo[id] = 1; }); for (var bk in cr.base) st.lvBase[bk] = cr.base[bk];   // the fire flares up again only so often on one journey: used ones stay used
      recalc(st); st.hp = Math.min(st.maxHp, cr.hp + st.maxHp * TUNE.rest);
      st.pendPicks = cr.pp; st.pendRelic = cr.pr; st.prep = 0;
      if (st.pendPicks || st.pendRelic) openOffer(st);
      return st;
    }
    st.skills[hero.start] = 1; st.order.push(hero.start); st.picks.push(hero.start);
    recalc(st); st.hp = st.maxHp;
    // later fields start with a few picks already made, so the first wave there is fair for a fresh keeper
    st.pendPicks = pl.picks + (p.camp.s | 0); st.prep = st.pendPicks;
    if (st.pendPicks) openOffer(st);
    return st;
  }
  // skills have no top level. Levels 1-5 each change how the skill works (SK[id].d); every level after that makes it
  // stronger the same way again: a weapon hits 20% harder, might/wisdom/hunter/regen/armor keep adding their own amount,
  // and haste/luck/area (which would break past a point) add 6% to all damage instead.
  function lv(st, id) { return Math.min(MAXL, st.skills[id] | 0); }
  function lvAll(st, id) { return st.skills[id] | 0; }
  function over(st, id) { return Math.max(0, (st.skills[id] | 0) - MAXL); }
  // past Lv 5 a weapon hits 20% harder per level, and every 5th level (10, 15, ...) is a milestone worth 30% more on top.
  // An evolved weapon hits twice as hard.
  function wMul(st, id) { var L = st.skills[id] | 0, o = Math.max(0, L - MAXL); return (1 + 0.2 * o) * powi(1.3, Math.floor(o / 5)) * (st.evo[id] ? (st.deep ? TUNE.evoMul : 2) : 1); }
  function evoReady(st) { return Object.keys(EVO).filter(function (id) { return !st.evo[id] && (st.skills[id] | 0) >= evoLv(st) && SYN.some(function (s) { return (s.a === id || s.b === id) && st.syn[s.id]; }); }); }
  function skillDesc(id, L) {
    var sk = SK[id]; if (!sk) return '';
    if (L < MAXL) return sk.d[L];
    if (sk.kind === 'w') return (L + 1) % 5 === 0 ? '이정표! 피해 +20%, 거기에 30% 더' : '피해 +20% 더';
    return { might: '모든 피해 +12% 더', wisdom: '경험치 +15% 더', hunter: '금화 +20% 더', regen: '회복 +0.5 더', armor: '모닥불 체력 +15 더' }[id] || '모든 피해 +6% 더';
  }
  function hasR(st, id) { return st.relics.indexOf(id) >= 0; }
  function recalc(st) {
    var h = HEROES[st.heroId], c = st.camp, m = {};
    m.dmg = (1 + 0.12 * lvAll(st, 'might') + 0.15 * (c.d | 0) + 0.08 * st.stk.ember + 0.06 * (over(st, 'haste') + over(st, 'luck') + over(st, 'area'))) * (1 + 0.03 * (c.a | 0)) * (hasR(st, 'star') ? 1.15 : 1);
    var cdr = 1; for (var i = 0; i < lv(st, 'haste'); i++) cdr *= 0.92; if (hasR(st, 'boots')) cdr *= 0.9;
    m.cdr = cdr;
    m.area = 1 + 0.12 * lv(st, 'area') + (h.area || 0);
    m.crit = 0.05 + 0.06 * lv(st, 'luck') + (h.crit || 0) + (st.syn.storm ? 0.1 : 0) + (hasR(st, 'lens') ? 0.1 : 0);
    m.armor = lv(st, 'armor') + (h.armor || 0) + (st.syn.hearth ? 2 : 0);
    m.regen = 0.5 * lvAll(st, 'regen') + (h.regen || 0);
    m.xp = 1 + 0.15 * lvAll(st, 'wisdom') + 0.1 * (c.x | 0) + (hasR(st, 'seed') ? 0.25 : 0);
    m.gold = (1 + 0.2 * lvAll(st, 'hunter') + 0.12 * (c.g | 0)) * (hasR(st, 'purse') ? 1.5 : 1);
    m.taken = hasR(st, 'shell') ? 0.8 : 1;
    m.burst = 1;
    if (st.wk === 'gold') m.gold *= 1.5; else if (st.wk === 'wise') m.xp *= 1.2; else if (st.wk === 'lucky') m.crit += 0.05;
    else if (st.wk === 'giant') { m.xp *= 1.4; m.gold *= 1.4; } else if (st.wk === 'spark') m.burst = 1.2;
    m.flareCd = Math.max(45, Math.round(300 * powi(0.92, c.f | 0) * (hasR(st, 'crown') ? 0.6 : 1) * (st.wk === 'spark' ? 0.7 : 1)));
    var old = st.maxHp;
    st.maxHp = Math.round((h.hp + 15 * (c.h | 0) + 15 * lvAll(st, 'armor') + 15 * st.stk.grow + (hasR(st, 'bonfire') ? 40 : 0)) * (1 + 0.03 * (c.a | 0)));
    if (old && st.maxHp > old) st.hp += st.maxHp - old;
    st.m = m;
  }
  function ev(st, o) { if (!st.noEv) st.ev.push(o); }

  // ------------------------------------------------------------ waves
  function startWave(st) {
    st.wave++; st.phase = 'fight'; st.phaseT = 0; st.waveT = 0; if (st.deep) { st.calmT = 0; st.hot = 1; }
    var r = rng(hashS((st.seedKey || st.key) + '/wave' + st.wave)), sn = Math.min(st.depth, 7), stg = st.stage;
    var w = st.weff = Math.min(WAVES, st.w0 + st.wave - 1);
    var boss = st.bossStage && st.wave === st.waves, n = Math.round((9 + 3 * (w - 1) + 2 * (sn - 1)) * CROWD * (st.wk === 'swarm' ? 1.3 : st.wk === 'giant' ? 0.7 : 1));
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
    // Versioned b4 route only: replace (not add) two ordinary spawns.
    // A slow heavy slam alternates with a light lead + stronger partner.
    // The first attack cannot be read as the right moment to always Burst.
    if (st.cadence && !boss) {
      var ordinary = q.filter(function (x) { return !x.boss && !x.elite; });
      if (ordinary.length >= 2) {
        var paired = (st.stageNo + st.wave) % 2 === 1;
        q.splice(q.indexOf(ordinary[0]), 1); q.splice(q.indexOf(ordinary[1]), 1);
        q.push({at:120,t:'golem',x:FIREX-145,y:FIREY,pressure:paired?'lead':'heavy',reward:ordinary[0].t});
        if (paired) q.push({at:120,t:'golem',x:FIREX+145,y:FIREY,pressure:'pair',reward:ordinary[1].t});
        else q.push(ordinary[1]);
        st.pressureKind = paired ? 'pair' : 'heavy';
      }
    }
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
    if (st.cadence && s.pressure) {
      // Keep ordinary golem silhouette but give the authored variant its own immutable attack.
      // No global foe definitions are mutated; old keys do not gain any field.
      e.pressure = s.pressure;
      e.xp=FOES[s.reward].xp; e.gold=FOES[s.reward].gold||0;
      e.def = Object.assign({}, b, {slam:{every:210,range:150,wind:s.pressure==='heavy'?60:s.pressure==='lead'?30:72,dmg:s.pressure==='lead'?2:s.pressure==='pair'?14:16}});
      e.armor=0; e.spd=15; e.sc=s.pressure==='pair'?150:210; e.dmg=s.pressure==='lead'?2:8;
      hp = 48 * st.hpMul * (1 + 0.1 * (st.weff - 1));
    }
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
        if (dist2(FIREX, FIREY, w.x, w.y) <= (w.r + FIRER) * (w.r + FIRER)) hurtFire(st, w.dmg, w.x, w.y);
        ev(st, { k: 'iceBurst', x: w.x, y: w.y, r: w.r });
      }
    }
  }
  // ------------------------------------------------------------ step
  function step(st) {
    if (st.over || st.phase === 'offer') return;
    st.t++;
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
    // a wave never drags: a while after the last foe came in, the fire burns hotter and hotter until they are gone
    if (st.deep) {
      if (st.spawnQ.length) st.calmT = st.waveT;
      var over = st.waveT - (st.calmT || 0) - TUNE.hotAfter * TPS, was = st.hot; st.hot = over > 0 ? 1 + Math.floor(over / 15) * TUNE.hotStep : 1;
      if (was === 1 && st.hot > 1) ev(st, { k: 'hot' });
    }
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
    // a level up mid-wave: the field holds still while you pick 1 of 3, then the fight goes on where it was
    if (st.pendPicks > 0 && (st.spawnQ.length || st.enemies.length)) {
      st.midFight = 1; st.phase = 'offer'; st.offer = { kind: 'skill', ch: rollSkills(st, offerSize(st)), left: st.pendPicks - 1 };
      return;
    }
    if (!st.spawnQ.length && !st.enemies.length) {
      st.phase = 'collect'; st.phaseT = 24; st.waveClear = st.wave; st.foeShots = []; st.warns = [];
      st.score += Math.round(100 * st.weff * st.scoreMul);
      ev(st, { k: 'clear', w: st.wave });
    }
  }
  function endWave(st) {
    if (st.deep) { var due = evoReady(st); if (due.length) applyReward(st, 'E:' + due[0]); }      // one a wave, the oldest weapon first: no chest needed
    if (st.syn.hearth) st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3);
    st.gold += GOLDM * (3 + (st.mode === 'free' ? TUNE.goldK * st.stageNo : st.stageN)) * st.m.gold;   // further along the journey, more gold each wave
    if (st.wave >= st.waves) { if (st.pendChest.length || st.pendRelic) { st.ending = true; openOffer(st); } else finish(st, true); return; }
    if (st.pendPicks || st.pendRelic || st.pendChest.length) openOffer(st);
    else { st.phase = 'rest'; st.phaseT = 60; }
  }
  function finish(st, won) {
    st.over = true; st.won = won; st.phase = 'over';
    // stars: 1 for keeping the fire, 1 more for never falling, 1 more for taking less than half your health in hurt, all told
    if (won) { st.stars = 1 + (st.fell ? 0 : 1) + (st.hurt < st.maxHp / 2 ? 1 : 0); st.score += Math.round((600 + 150 * st.idx) * st.depth * st.scoreMul) + 300 * st.stars; }
    st.gold = Math.floor(st.gold);
    ev(st, { k: won ? 'win' : 'lose' });
  }

  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function tickFoes(st) {
    var es = st.enemies, chillSlow = hasR(st, 'frostheart') ? 0.15 : 0, px = FIREX, py = FIREY;
    for (var i = 0; i < es.length; i++) {
      var e = es[i]; if (e.hp <= 0) continue;
      e.ox = e.x; e.oy = e.y; e.age++; if (e.exposed > 0) e.exposed--; if (e.flash > 0) e.flash--;
      var slow = e.slow; e.slow = 0;
      if (e.slowT > 0) e.slowT--; else e.slowFromT = 0;
      slow = Math.max(slow, e.slowFromT || 0);
      if (e.atk > 0) e.atk--;
      if (e.frz > 0) { e.frz--; e.wind = 0; continue; }
      var dx = px - e.x, dy = py - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
      var b = e.def || FOES[e.t], spd = e.spd * (1 - Math.min(0.85, slow + chillSlow)), reach = FIRER + e.r - 2;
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
    for (i = 0; i < es.length; i++) { es[i].x = Math.max(2, Math.min(W - 2, es[i].x)); es[i].y = Math.max(2, Math.min(H - 2, es[i].y)); }
  }
  // every attack that can really hurt is shown first: a swell before a bite, a line before a charge, a circle before a slam or a leap.
  // A fire burst breaks every marked attack on the field (the foe flinches and is stunned); one that lands hurts the fire.
  function busy(st, e, b, d, ux, uy) {
    var reach = FIRER + e.r - 2;
    if (e.wind > 0) {
      if (--e.wind === 0) { if (d <= reach + 10) hurtFire(st, e.dmg, e.x, e.y); e.atk = 36; }
      return true;
    }
    if (e.cs > 0) { if (--e.cs === 0) e.ct = b.charge.dur; return true; }
    if (e.ct > 0) {
      e.ct--; e.x += e.cvx; e.y += e.cvy;
      if (dist2(e.x, e.y, FIREX, FIREY) < (e.r + FIRER) * (e.r + FIRER)) { e.ct = 0; e.atk = 36; hurtFire(st, e.dmg * 1.3, e.x, e.y); return true; }
      if (e.x < 4 || e.x > W - 4 || e.y < 4 || e.y > H - 4) e.ct = 0;
      return true;
    }
    if (e.lp) {
      var L = b.leap, lp = e.lp; lp.t++;
      if (lp.t > L.wind) { var q = Math.min(1, (lp.t - L.wind) / L.fly); e.x = lp.x0 + (lp.tx - lp.x0) * q; e.y = lp.y0 + (lp.ty - lp.y0) * q; e.air = 1; }
      if (lp.t >= L.wind + L.fly) {
        e.lp = null; e.air = 0;
        if (dist2(FIREX, FIREY, lp.tx, lp.ty) <= (L.r + FIRER) * (L.r + FIRER)) hurtFire(st, L.dmg * st.dmgMul, lp.tx, lp.ty);
        ev(st, { k: 'slam', x: lp.tx, y: lp.ty, r: L.r });
      }
      return true;
    }
    if (e.slamT > 0) {
      if (--e.slamT === 0) {
        if (dist2(e.x, e.y, FIREX, FIREY) <= (b.slam.range + FIRER) * (b.slam.range + FIRER)) hurtFire(st, b.slam.dmg * st.dmgMul, e.x, e.y, e.pressure);
        ev(st, { k: 'slam', x: e.x, y: e.y, r: b.slam.range });
      }
      return true;
    }
    if (b.charge && !e.boss && ++e.cc >= b.charge.every && d < b.charge.range && d > reach + 30) {
      var C = b.charge; e.cc = 0; e.cs = C.wind; e.cvx = ux * C.spd; e.cvy = uy * C.spd;
      addWarn(st, { k: 'line', x: e.x, y: e.y, x2: FIREX - ux * FIRER, y2: FIREY - uy * FIRER, r: e.r, T: C.wind, e: e });
      ev(st, { k: 'warn' });
      return true;
    }
    if (b.slam && ++e.sc >= b.slam.every && d <= b.slam.range + FIRER) {
      e.sc = 0; e.slamT = b.slam.wind;
      addWarn(st, { k: 'circle', x: e.x, y: e.y, r: b.slam.range, T: b.slam.wind, e: e, c: 'slam' });
      ev(st, { k: 'warn' });
      return true;
    }
    if (b.leap && ++e.lc >= b.leap.every) {
      // lands just off the fire, on its own side
      var tx = FIREX - ux * 30, ty = FIREY - uy * 30;
      e.lc = 0; e.lp = { t: 0, x0: e.x, y0: e.y, tx: tx, ty: ty };
      addWarn(st, { k: 'circle', x: tx, y: ty, r: b.leap.r, T: b.leap.wind + b.leap.fly, e: e, c: 'slam' });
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
        addWarn(st, { k: 'circle', x: x, y: y, r: b.ice.r, T: b.ice.wind + i * 14, fn: 'ice', dmg: b.ice.dmg * st.dmgMul, c: 'ice' });
      }
      ev(st, { k: 'warn' });
    }
    if (b.chill && (e.age % b.chill.every) === 0) { st.chill = b.chill.dur; ev(st, { k: 'chill' }); }
  }
  function foeShot(st, e, ux, uy, offRad, dmg, spd) {
    var k = ai(offRad * RAD2IDX), c = COS[k], s = SIN[k], vx = ux * c - uy * s, vy = ux * s + uy * c;
    st.foeShots.push({ x: e.x, y: e.y, ox: e.x, oy: e.y, vx: vx * spd * DT, vy: vy * spd * DT, dmg: dmg, life: 200 });
  }
  function hurtFire(st, amount, x, y, pressure) {
    if (st.inv > 0 || st.over) return;
    // forgiving: armor first, then no single blow takes more than a quarter of the fire, then a short safe moment
    var d = Math.min(Math.max(1, amount - st.m.armor) * st.m.taken, st.maxHp * 0.25);
    st.hp -= d; st.hurt += d;
    if (st.pressure) { var kind=pressure==='heavy'?'heavy':pressure==='pair'||pressure==='lead'?'pair':'other';st.pressure[kind]+=d;st.pressure.last=kind; } st.inv = 8;
    if (st.hp / st.maxHp < st.lowFr) st.lowFr = st.hp / st.maxHp; // the lowest the fire got this stage (for the comeback praise)
    ev(st, { k: 'hurt', d: d, x: x, y: y });
    if (st.hp <= 0) {
      if (st.revives > 0) {
        // the fire flares back up once and pushes everything away from it
        st.revives--; st.fell++; st.hp = st.maxHp * (1 - 0.5 * powi(0.8, st.camp.b | 0)); st.inv = 60;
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
    if (SK[src] && SK[src].kind === 'w') d *= wMul(st, src);
    if (st.hot > 1) d *= st.hot;
    if (e.frz > 0 && st.syn.icefire) d *= 1.3;
    if ((st.tactics && e.boss && e.t === 'guard' || st.cadence && e.pressure) && e.exposed > 0) d *= 1.3;
    if (e.armor) d *= 1 - Math.min(0.5, e.armor * 0.08);
    d = Math.min(BIG, Math.max(1, d));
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
    if (st.deep && st.evo.frost && e.frz > 0) st.iceQ.push({ x: e.x, y: e.y });
    st.score += Math.round((e.boss ? 1500 * st.depth : e.elite ? 200 : 10 * Math.max(1, e.xp)) * st.scoreMul);
    ev(st, { k: 'die', x: e.x, y: e.y, t: e.t, boss: e.boss, elite: e.elite, r: e.r });
    if (e.xp) st.drops.push({ k: 'gem', x: e.x, y: e.y, ox: e.x, oy: e.y, v: e.xp, age: 0 });
    var gc = GOLDM * e.gold * (1 + 0.15 * lvAll(st, 'hunter'));
    if (e.boss) gc = 30; else if (e.elite) gc = 10;
    var n = Math.floor(gc); if (st.rc() < gc - n) n++;
    if (crit && st.syn.golden) n++;
    for (var i = 0; i < n; i++) st.drops.push({ k: 'coin', x: e.x + (i % 3 - 1) * 6, y: e.y + (Math.floor(i / 3) % 3 - 1) * 6, ox: e.x, oy: e.y, v: 1, age: -i });
    if (!e.boss && !e.elite && st.rc() < 0.03) st.drops.push({ k: 'heart', x: e.x, y: e.y + 4, ox: e.x, oy: e.y, v: 1, age: 0 });
    if (e.elite) { st.drops.push({ k: 'chest', x: e.x, y: e.y, ox: e.x, oy: e.y, v: 1, age: 0 }); ev(st, { k: 'chest', x: e.x, y: e.y }); }
    if (e.boss) {
      st.drops.push({ k: 'chest', x: e.x, y: e.y, ox: e.x, oy: e.y, v: 2, age: 0 }); ev(st, { k: 'chest', x: e.x, y: e.y, boss: true });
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
    if (st.deep) tickMoves(st);
    if ((L = lv(st, 'bolt')) && ready(st, 'bolt', L >= 4 ? 22 : 27)) {
      var n = L >= 5 ? 3 : L >= 3 ? 2 : 1, tg = nearestN(st, n, 340);
      for (var i = 0; i < n && tg.length; i++) {
        var e = tg[i % tg.length], dx = e.x - st.px, dy = e.y - st.py, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var vx = dx / d * 10, vy = dy / d * 10, sx = st.px, sy = st.py - 6;
        if (st.aim && d < 10) { sx = e.x - vx; sy = e.y - vy; }   // nearer than one step of the bolt: that step ends on the foe
        st.shots.push({ k: 'bolt', x: sx, y: sy, ox: sx, oy: sy, vx: vx, vy: vy, dmg: 9 + 4 * ((L >= 2) + (L >= 4)), pierce: st.syn.pierce ? 2 : 0, life: 40, hitIds: {} });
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
      if (st.deep && st.evo.nova) st.suns.push({ t: 0, r: nr * 1.5, dmg: nd * 0.8 });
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
  // ------------------------------------------------------------ what an evolved weapon can do (b5)
  function due(st, id, base) { var n = st.moves.n; if (n[id] == null) n[id] = 20; if (n[id] > 0) { n[id]--; return false; } n[id] = cdTicks(st, base); return true; }
  function tickMoves(st) {
    var m = st.m, i, j, e, q, es = st.enemies;
    // Starlight Lance: a spear of light through everything from the fire to the edge of the field
    if (st.evo.bolt && es.length && due(st, 'bolt', 120)) {
      e = densest(st, 70) || es[0]; var dx = e.x - FIREX, dy = e.y - FIREY, d = Math.sqrt(dx * dx + dy * dy) || 1, w = 17 * m.area; dx /= d; dy /= d;
      for (i = 0; i < es.length; i++) { q = es[i]; if (q.hp <= 0) continue; var ax = q.x - FIREX, ay = q.y - FIREY, f = ax * dx + ay * dy, s = Math.abs(ax * dy - ay * dx); if (f > -q.r && s <= w + q.r) hit(st, q, 46, 'bolt'); }
      ev(st, { k: 'move', id: 'bolt', r: w, pts: [{ x: FIREX, y: FIREY - 6 }, { x: FIREX + dx * 460, y: FIREY + dy * 460 }] });
    }
    // Sunflower Lanterns: the lanterns throw a ring of burning seeds
    if (st.evo.orbit && st.orbs && es.length && due(st, 'orbit', 78)) {
      st.moves.seeds = (st.moves.seeds + 11) % AN;
      for (i = 0; i < 12; i++) { j = ai(st.moves.seeds + i * AN / 12); st.shots.push({ k: 'seed', src: 'orbit', x: FIREX + COS[j] * 40, y: FIREY + SIN[j] * 40, ox: FIREX, oy: FIREY, vx: COS[j] * 7, vy: SIN[j] * 7, dmg: 15, pierce: 1, life: 40, hitIds: {} }); }
      ev(st, { k: 'move', id: 'orbit', x: FIREX, y: FIREY, r: 56 * m.area });
    }
    // Little Sun: the blast hangs in the air and goes off once more, half as wide again
    for (i = st.suns.length - 1; i >= 0; i--) { q = st.suns[i]; if (++q.t < 16) continue; aoe(st, FIREX, FIREY, q.r, q.dmg, 'nova'); ev(st, { k: 'move', id: 'nova', x: FIREX, y: FIREY, r: q.r }); st.suns.splice(i, 1); }
    // Thunder Crown: lightning falls on six foes at once, wherever they are
    if (st.evo.chain && es.length && due(st, 'chain', 105)) {
      var tg = nearestN(st, 60, 460), pts = [];
      for (i = 0; i < 6 && tg.length; i++) { q = tg.splice(ri(st.rc, tg.length), 1)[0]; pts.push({ x: q.x, y: q.y }); }
      pts.forEach(function (p) { aoe(st, p.x, p.y, 24 * m.area, 26, 'chain'); }); ev(st, { k: 'move', id: 'chain', x: FIREX, y: FIREY, r: 24 * m.area, pts: pts });
    }
    // Winter Heart: every few heartbeats the whole ring freezes solid, and what falls while frozen bursts into ice
    if (st.evo.frost && es.length && due(st, 'frost', 130)) {
      var fr = st.aura * 1.35; for (i = 0; i < es.length; i++) { e = es[i]; if (e.hp > 0 && dist2(e.x, e.y, FIREX, FIREY) <= (fr + e.r) * (fr + e.r)) { e.frz = Math.max(e.frz, e.boss ? 8 : 26); hit(st, e, 34, 'frost', true); } }
      ev(st, { k: 'move', id: 'frost', x: FIREX, y: FIREY, r: fr });
    }
    if (st.iceQ.length) { var ice = st.iceQ; st.iceQ = []; ice.slice(0, 12).forEach(function (p) { aoe(st, p.x, p.y, 32 * m.area, 14, 'frost'); ev(st, { k: 'iceBurst', x: p.x, y: p.y, r: 32 * m.area }); }); }
    // Meteor Shower: seven burning stones come down around the thickest crowd
    if (st.evo.mortar && es.length && due(st, 'mortar', 165)) {
      e = densest(st, 60) || es[0];
      for (i = 0; i < 7; i++) { j = ai(i * AN / 6 + st.t); var off = i ? 46 : 0; st.shells.push({ m: 1, x0: e.x + COS[j] * off + 90, y0: e.y + SIN[j] * off - 230, tx: e.x + COS[j] * off, ty: e.y + SIN[j] * off, t: -i * 4, T: 16, r: 36 * m.area, dmg: 34 }); }
      ev(st, { k: 'move', id: 'mortar', x: e.x, y: e.y, r: 82 });
    }
    // Bramble Wood: a hedge of thorns grows all the way round the fire
    if (st.evo.thorn && es.length && due(st, 'thorn', 210)) {
      for (i = 0; i < 8; i++) { j = ai(i * AN / 8 + 16); st.patches.push({ hedge: 1, x: FIREX + COS[j] * 92, y: FIREY + SIN[j] * 92, r: 30 * m.area, dmg: 13, life: 110, max: 110 }); }
      ev(st, { k: 'move', id: 'thorn', x: FIREX, y: FIREY, r: 118 });
    }
  }
  function addPatch(st, x, y, L) {
    if (st.patches.filter(function (p) { return !p.hedge; }).length >= 7) st.patches.splice(st.patches.findIndex(function (p) { return !p.hedge; }), 1);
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
          s.hitIds[e.id] = 1; hit(st, e, s.dmg, s.src || 'bolt');
          if (st.syn.zap && !s.src) { var z = nearest(st, e.x, e.y, 80, s.hitIds); if (z) { hit(st, z, s.dmg * 0.5, 'chain'); ev(st, { k: 'chain', pts: [{ x: e.x, y: e.y }, { x: z.x, y: z.y }], small: true }); } }
          if (s.pierce-- <= 0) { dead = true; break; }
        }
      }
      if (dead) st.shots.splice(i, 1);
    }
    for (i = st.foeShots.length - 1; i >= 0; i--) {
      var f = st.foeShots[i]; f.ox = f.x; f.oy = f.y; f.x += f.vx; f.y += f.vy;
      if (f.life-- <= 0) { st.foeShots.splice(i, 1); continue; }
      if (dist2(f.x, f.y, FIREX, FIREY) < FIRER * FIRER) { hurtFire(st, f.dmg, f.x, f.y); st.foeShots.splice(i, 1); }
    }
  }
  function tickDrops(st, all) {
    // everything the foes drop flies to the fire by itself; nothing waits for a tap
    for (var i = st.drops.length - 1; i >= 0; i--) {
      var d = st.drops[i]; d.age++; d.ox = d.x; d.oy = d.y;
      if (d.age < 10 && !all) continue;
      var dx = FIREX - d.x, dy = FIREY - d.y, dd = Math.sqrt(dx * dx + dy * dy) || 1;
      d.pa = (d.pa || 0) + 1; d.pull = 1;
      var sp = Math.min(16, (all ? 5 : 3) + d.pa * 0.4);
      if (dd <= sp + FIRER - 6) {
        st.drops.splice(i, 1);
        if (d.k === 'gem') gainXp(st, d.v);
        else if (d.k === 'coin') { st.gold += d.v * st.m.gold; ev(st, { k: 'coin' }); }
        else if (d.k === 'heart') { st.hp = Math.min(st.maxHp, st.hp + 4 + st.maxHp * 0.1); ev(st, { k: 'heal', x: FIREX, y: FIREY }); }
        else if (d.k === 'chest') { st.pendChest.push(d.v); ev(st, { k: 'relicGet', x: FIREX, y: FIREY }); }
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

  // ------------------------------------------------------------ the two buttons: a fire burst and a log for the fire
  function burstR(st) { return BURSTR * st.m.area * st.m.burst; }
  // a marked attack on the field, about to land within t ticks (the auto burst and the bots look for these)
  function threat(st, t) {
    for (var i = 0; i < st.warns.length; i++) { var w = st.warns[i]; if (w.k !== 'spawn' && w.T - w.t <= t) return true; }
    return false;
  }
  // Display-only snapshot: exact cancellable sources, real nearby enemies and direction.
  // This never starts an action, consumes randomness or changes the combat timeline.
  function flareSituation(st) {
    var n = 0, nearby = 0, source = null, nearest = Infinity, radius = burstR(st), impact = Infinity, attack = null;
    function cue(kind, ticks) { if (isFinite(ticks) && ticks >= 0 && ticks < impact) { impact = ticks; attack = kind; } }
    function consider(x, y) {
      if (!isFinite(x) || !isFinite(y)) return;
      var distance = dist2(x, y, FIREX, FIREY);
      if (!source || distance < nearest || (distance === nearest && (x < source.x || (x === source.x && y < source.y)))) {
        nearest = distance; source = { x: x, y: y };
      }
    }
    st.warns.forEach(function (w) {
      if (w.k !== 'spawn' && w.fn === 'ice') { n++; consider(w.x, w.y); if (dist2(w.x, w.y, FIREX, FIREY) <= (w.r + FIRER) * (w.r + FIRER)) cue('ice', w.T - w.t); }
    });
    st.enemies.forEach(function (e) {
      if (e.hp <= 0) return;
      if (dist2(e.x, e.y, FIREX, FIREY) <= (radius + e.r) * (radius + e.r)) nearby++;
      if (e.cs > 0 || e.ct > 0 || e.slamT > 0 || e.lp) { n++; consider(e.x, e.y); }
      var b = e.def || (e.boss ? BOSSES[e.t] : FOES[e.t]);
      if (e.cs > 0 && b && b.charge) cue('charge', e.cs + Math.max(0, (Math.sqrt(dist2(e.x, e.y, FIREX, FIREY)) - e.r - FIRER) / b.charge.spd));
      if (e.ct > 0) { var speed = Math.sqrt(e.cvx * e.cvx + e.cvy * e.cvy); if (speed > 0) cue('charge', Math.max(0, (Math.sqrt(dist2(e.x, e.y, FIREX, FIREY)) - e.r - FIRER) / speed)); }
      if (e.slamT > 0 && b && b.slam && dist2(e.x, e.y, FIREX, FIREY) <= (b.slam.range + FIRER) * (b.slam.range + FIRER)) cue('slam', e.slamT);
      if (e.lp && b && b.leap) cue('leap', b.leap.wind + b.leap.fly - e.lp.t);
    });
    // Only announce an incoming projectile whose current straight path intersects the fire.
    // The same burst already clears these projectiles; no combat or RNG is changed.
    st.foeShots.forEach(function (shot) {
      var vx = shot.vx, vy = shot.vy, v2 = vx * vx + vy * vy;
      if (!(v2 > 0)) return;
      var dx = FIREX - shot.x, dy = FIREY - shot.y, ticks = (dx * vx + dy * vy) / v2;
      var miss2 = dx * dx + dy * dy - ticks * ticks * v2;
      if (ticks >= 0 && ticks <= 45 && miss2 < FIRER * FIRER && (shot.life == null || shot.life > ticks)) {
        cue('shot', Math.max(0, ticks - Math.sqrt(Math.max(0, FIRER * FIRER - miss2) / v2)));
      }
    });
    var direction = null;
    if (source && nearest > 0) {
      var dx = source.x - FIREX, dy = source.y - FIREY;
      direction = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    }
    return { ready: !st.over && st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare, auto: !!st.autoFlare,
      blocks: n, nearby: nearby, direction: direction, attack: attack, impact: isFinite(impact) ? Math.max(0, Math.ceil(impact / TPS * 10) / 10) : null,
      bossPlan: st.boss && st.boss.hp > 0 ? st.boss.t : null,
      stagger: !!(st.tactics && st.boss && st.boss.hp > 0 && st.boss.t === 'guard'),
      staggerWindow: !!(st.tactics && st.boss && st.boss.t === 'guard' && st.boss.slamT > 0 && st.boss.slamT <= 15),
      exposed: st.tactics && st.boss && st.boss.hp > 0 ? Math.max(0, Math.ceil((st.boss.exposed || 0) / TPS * 10) / 10) : 0, cooldown: Math.max(0, Math.ceil(st.flareCd / TPS)) };
  }
  function tickFlare(st) {
    if (st.flareCd > 0) st.flareCd--;
    else if (st.autoFlare && (nearFire(st, burstR(st)) >= 5 || threat(st, 4))) doFlare(st);
    for (var i = st.flares.length - 1; i >= 0; i--) {
      var f = st.flares[i];
      if (--f.t <= 0) {
        aoe(st, FIREX, FIREY, burstR(st), (20 + 5 * st.lv) * (hasR(st, 'crown') ? 2 : 1), 'flare');
        ev(st, { k: 'flare', x: FIREX, y: FIREY, r: burstR(st) });
        st.flares.splice(i, 1);
      }
    }
  }
  function nearFire(st, r) { var n = 0; st.enemies.forEach(function (e) { if (e.hp > 0 && dist2(e.x, e.y, FIREX, FIREY) <= (r + e.r) * (r + e.r)) n += e.boss ? 4 : e.elite ? 2 : 1; }); return n; }
  // the burst flashes across the whole field at once: every marked attack is broken and its foe stunned for a moment,
  // sparks in the air go out; then the fire bursts and burns what is close
  // a burst by hand that breaks an attack in its last PERFECT ticks (0.3 s) earns the timing praise; looks only, the score is the same
  var PERFECT = 9;
  function doFlare(st, hand) {
    var near = 999;
    if (hand) {
      st.warns.forEach(function (w) { if (w.k !== 'spawn' && w.T - w.t < near) near = w.T - w.t; });
      st.enemies.forEach(function (e) {
        if (e.hp <= 0 || !(e.ct > 0)) return;
        var sp = Math.sqrt(e.cvx * e.cvx + e.cvy * e.cvy), dd = Math.sqrt(dist2(e.x, e.y, FIREX, FIREY)) - e.r - FIRER;
        if (sp > 0 && dd / sp < near) near = dd / sp;
      });
    }
    st.flareCd = st.flareCdMax = st.m.flareCd;
    st.flares.push({ t: 8 });
    var n = 0;
    st.enemies.forEach(function (e) {
      if (e.hp <= 0) return;
      if (e.wind > 0 || e.cs > 0 || e.ct > 0 || e.slamT > 0 || e.lp) {
        if (e.cs > 0 || e.ct > 0 || e.slamT > 0 || e.lp) { n++; ev(st, { k: 'guard', x: e.x, y: e.y }); }
        // b2 journeys only: a deliberate late slam interrupt opens a bounded damage window.
        // Auto/early interrupts still cancel normally, without the optional timing reward.
        if (st.tactics && hand && e.boss && e.t === 'guard' && e.slamT > 0 && e.slamT <= 15 && dist2(e.x, e.y, FIREX, FIREY) <= (e.def.slam.range + FIRER) * (e.def.slam.range + FIRER)) {
          e.exposed = 90; ev(st, { k: 'stagger', x: e.x, y: e.y });
        }
        if (st.pressure && e.pressure) {
          st.pressure.blocked++;
          if (hand && e.slamT>0 && e.slamT<=15) {e.exposed=90;ev(st,{k:'guard',x:e.x,y:e.y});}
        }
        e.wind = 0; e.cs = 0; e.ct = 0; e.slamT = 0; e.lp = null; e.air = 0; e.atk = 20;
        e.frz = Math.max(e.frz, e.boss ? 24 : 50);
      }
    });
    st.warns = st.warns.filter(function (w) { if (w.fn === 'ice') { n++; ev(st, { k: 'guard', x: w.x, y: w.y }); } return w.k === 'spawn'; });
    st.foeShots = [];
    if (n) { st.blocks += n; st.score += Math.round(40 * n * st.scoreMul); }
    if (hand && n && near <= PERFECT) ev(st, { k: 'perfect', n: n });
    ev(st, { k: 'flareWarn', x: FIREX, y: FIREY, r: burstR(st) });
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
    var L = lvAll(st, id);
    if (L === 0 && slotsUsed(st, SK[id].kind) >= SLOTS[SK[id].kind]) return false;
    return true;
  }
  // a locked choice (the lock button on a card) stays in the first slot of every skill offer, rerolls too, until it is picked
  function rollSkills(st, n) {
    var lk = st.lock && SK[st.lock] && canTake(st, st.lock) ? st.lock : '';
    var cand = SK_IDS.filter(function (id) { return id !== lk && canTake(st, id); }), out = lk ? [lk] : [];
    var wts = cand.map(function (id) {
      var w = lvAll(st, id) >= MAXL ? 1 : lv(st, id) ? 3 : 2;
      synOf(id).forEach(function (s) { var other = s.a === id ? s.b : s.a; if (lv(st, other) && !st.syn[s.id]) w += 1; });
      return w;
    });
    while (out.length < n && cand.length) {
      var tw = 0; wts.forEach(function (w) { tw += w; });
      var x = st.ro() * tw, k = 0; for (; k < cand.length - 1; k++) { x -= wts[k]; if (x < 0) break; }
      out.push(cand[k]); cand.splice(k, 1); wts.splice(k, 1);
    }
    // once the slots are full and every skill is past Lv 5, the fire itself can grow too; these stack without end
    var fill = st.hp < st.maxHp * 0.5 ? ['heal', 'ember', 'grow', 'coins'] : ['ember', 'grow', 'heal', 'coins'], fi = 0; while (out.length < n) out.push(fill[fi++ % fill.length]);
    if (out.length && out.every(function (id) { return !SK[id] || lvAll(st, id) >= MAXL; }) && out.indexOf('ember') < 0 && out.indexOf('grow') < 0) out[out.length - 1] = st.hp < st.maxHp * 0.5 ? 'grow' : 'ember';
    return out;
  }
  function rollRelics(st, n) {
    var cand = RELIC_IDS.filter(function (id) { return !hasR(st, id); }), out = [];
    while (out.length < n && cand.length) out.push(cand.splice(ri(st.ro, cand.length), 1)[0]);
    while (out.length < n) out.push(out.length % 2 ? 'coins' : 'heal');
    return out;
  }
  function offerSize(st) { return hasR(st, 'map') ? 4 : 3; }
  // a chest: 1 reward, sometimes 3, now and then 5 (a boss chest gives 3 or 5). An evolution that is ready always comes first,
  // then a relic choice if any are left, then levels for skills you have, gold or a warm fire.
  function rollChest(st, big) {
    var r = st.ro(), n = big ? (r < 0.15 ? 5 : 3) : (r < 0.05 ? 5 : r < 0.3 ? 3 : 1), out = [], evo = st.deep ? [] : evoReady(st);
    if (st.wk === 'lucky' && n < 2) n = 2;
    if (evo.length) out.push('E:' + evo[ri(st.ro, evo.length)]);
    if (out.length < n && RELIC_IDS.some(function (id) { return !hasR(st, id); }) && st.ro() < 0.6) out.push('R');
    while (out.length < n) {
      var x = st.ro();
      if (x < 0.6 && st.order.length) out.push('L:' + st.order[ri(st.ro, st.order.length)]);
      else if (x < 0.85) out.push('G');
      else out.push('H');
    }
    return out;
  }
  function applyReward(st, rw) {
    var k = rw.charAt(0), id = rw.slice(2);
    if (k === 'E') { var fr = st.skills[id] - (st.lvBase[id] | 0); st.evo[id] = 1; st.lvBase[id] = st.skills[id] - 1; recalc(st); ev(st, { k: 'evolve', id: id, from: fr }); }
    else if (k === 'R') st.pendRelic++;
    else if (k === 'L') applyChoice(st, id);
    else if (k === 'G') st.gold += 10 * st.depth * st.m.gold;
    else if (k === 'H') { st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3); ev(st, { k: 'heal' }); }
  }
  function openOffer(st) {
    st.phase = 'offer';
    if (st.pendChest.length) { var v = st.pendChest[0]; st.offer = { kind: 'chest', big: v > 1, rw: rollChest(st, v > 1), ch: ['open'], left: 0 }; ev(st, { k: 'chestOpen', n: st.offer.rw.length }); }
    else if (st.pendRelic) st.offer = { kind: 'relic', ch: rollRelics(st, 3), left: st.pendRelic + st.pendPicks - 1 };
    else st.offer = { kind: 'skill', ch: rollSkills(st, offerSize(st)), left: st.pendPicks - 1 };
  }
  function closeOffer(st) {
    if (st.offer.kind === 'chest') st.pendChest.shift(); else if (st.offer.kind === 'relic') st.pendRelic--; else st.pendPicks--;
    st.offer = null;
    if (st.midFight) {
      if (st.pendPicks) st.offer = { kind: 'skill', ch: rollSkills(st, offerSize(st)), left: st.pendPicks - 1 };
      else { st.midFight = 0; st.phase = 'fight'; }
      return;
    }
    if (st.ending) { if (st.pendChest.length || st.pendRelic) openOffer(st); else finish(st, true); return; }
    if (st.pendRelic || st.pendPicks || st.pendChest.length) openOffer(st);
    else { st.phase = 'rest'; st.phaseT = st.wave === 0 ? 30 : 60; }
  }
  function applyChoice(st, id) {
    if (id === 'heal') { st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3); ev(st, { k: 'heal' }); }
    else if (id === 'ember' || id === 'grow') { st.stk[id]++; recalc(st); }
    else if (id === 'coins') { st.gold += 12; }
    else if (RELICS[id]) {
      st.relics.push(id); st.picks.push('R:' + id);
      if (id === 'feather') st.revives++;
      recalc(st);
      if (id === 'bonfire') st.hp = st.maxHp;
    } else if (SK[id]) {
      if (st.lock === id) st.lock = '';
      if (!st.skills[id]) st.order.push(id);
      st.skills[id] = (st.skills[id] | 0) + 1; st.picks.push(id);
      SYN.forEach(function (s) {
        if (!st.syn[s.id] && lv(st, s.a) >= SYN_LV && lv(st, s.b) >= SYN_LV) {
          st.syn[s.id] = 1; if (s.id === 'insight') st.rerolls += 2;
          // a combo that leads with a weapon upgrades it: it takes the combo's name and its shown level starts again at 1
          var up = SK[s.a].kind === 'w' && !st.evo[s.a], from = up ? st.skills[s.a] - (st.lvBase[s.a] | 0) : 0;
          if (up) st.lvBase[s.a] = st.skills[s.a] - 1;
          ev(st, { k: 'syn', id: s.id, from: from });
        }
      });
      recalc(st);
    }
  }
  // Evaluate an explicit card only, in detached mutable containers. No RNG or future offer is read.
  function choiceCombat(st,id) {
    if(!SK[id]&&!RELICS[id]&&!FILLERS[id])return null;
    if(RELICS[id]&&hasR(st,id))return null;
    if(SK[id]&&!st.skills[id]&&st.order.filter(function(k){return SK[k].kind===SK[id].kind;}).length>=SLOTS[SK[id].kind])return null;
    var q=Object.assign({},st), stats=function(x){return {armor:x.m.armor,regen:x.m.regen,hp:x.maxHp,burst:x.m.flareCd/TPS,taken:x.m.taken,dmg:x.m.dmg,cdr:x.m.cdr,crit:x.m.crit,area:x.m.area};};
    ['skills','syn','evo','lvBase','stk'].forEach(function(k){q[k]=Object.assign({},st[k]||{});});
    ['order','relics','picks'].forEach(function(k){q[k]=(st[k]||[]).slice();});
    q.ev=[];q.noEv=true;var before=stats(st);applyChoice(q,id);
    return {before:before,after:stats(q)};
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
        if (st.offer.kind === 'chest') st.offer.rw.forEach(function (rw) { applyReward(st, rw); }); else applyChoice(st, st.offer.ch[i]);
        st.log.push(inp); closeOffer(st); return true;
      }
      if (c === 'k') {
        // lock or unlock one skill card: it stays in every offer after this one (and through rerolls) until picked
        var ki = +inp.slice(1); if (st.offer.kind !== 'skill' || !(ki >= 0 && ki < st.offer.ch.length) || inp !== 'k' + ki) return false;
        var kid = st.offer.ch[ki]; if (!SK[kid]) return false;
        st.lock = st.lock === kid ? '' : kid; st.log.push(inp);
        if (st.lock) { st.offer.ch.splice(ki, 1); st.offer.ch.unshift(kid); }
        return true;
      }
      if (c === 'r') {
        if (st.rerolls <= 0 || st.offer.kind === 'chest') return false;
        st.rerolls--; st.log.push('r');
        st.offer.ch = st.offer.kind === 'relic' ? rollRelics(st, 3) : rollSkills(st, offerSize(st));
        return true;
      }
      return false;
    }
    var m = /^([faql])(\d+)(?::(\d+):(\d+))?$/.exec(inp); if (!m || +m[2] !== st.t) return false;
    if (c === 'f') {
      if (st.phase !== 'fight' || st.flareCd > 0 || st.autoFlare || m[3] != null) return false;
      doFlare(st, true); st.taps++; st.log.push(inp); return true;
    }
    if (c === 'l') {
      if (st.phase !== 'fight' || st.logCd > 0 || st.autoFlare || m[3] != null || st.hp >= st.maxHp) return false;
      doLog(st); st.taps++; st.log.push(inp); return true;
    }
    if (c === 'a') { st.autoFlare = m[3] === '1' || (m[3] == null && !st.autoFlare); st.log.push('a' + st.t + ':' + (st.autoFlare ? 1 : 0) + ':0'); return true; }
    if (c === 'q') { st.log.push(inp); finish(st, false); st.quit = true; return true; }
    return false;
  }
  function pick(st, i) { return input(st, 'p' + i); }
  function reroll(st) { return input(st, 'r'); }
  function lock(st, i) { return input(st, 'k' + i); }
  function flare(st) { return input(st, 'f' + st.t); }
  function addLog(st) { return input(st, 'l' + st.t); }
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

  // ------------------------------------------------------------ share codes: EK7-<base64url of key|score|wave|log[|carry]> (EK1-EK6 = earlier rules)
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
  function shareCode(st) { var a = [st.key, st.score, st.waveClear, st.log.join(',')]; if (st.carry) a.push(st.carry); return 'EK7-' + b64(a.join('|')); }
  function decode(code) {
    var str = String(code || '').trim(); if (/^EK[1-6]-[A-Za-z0-9_-]+$/.test(str)) return { old: true };
    var m = /^EK7-([A-Za-z0-9_-]+)$/.exec(str); if (!m) return null;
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
    var out = {
      key: st.key, camp: st.camp, carry: st.carry || null, next: st.won && st.mode === 'free' ? makeCarry(st) : null, mode: st.mode, stage: st.stageNo, ch: st.stageN, idx: st.idx, waves: st.waves, stars: st.stars, fell: st.fell, low: st.hurt < st.maxHp / 2, close: st.lowFr < 0.1, heat: st.heat, hero: st.heroId, won: st.won, quit: !!st.quit,
      wave: st.waveClear, score: st.score, kills: st.kills, gold: Math.floor(st.gold), lv: st.lv, secs: Math.round(st.t / TPS),
      picks: st.picks.slice(), syn: Object.keys(st.syn), evo: Object.keys(st.evo), week: st.week, balance: st.balance || 0, tactics: st.tactics || 0, relics: st.relics.slice(), seen: Object.keys(st.seen), skills: JSON.parse(JSON.stringify(st.skills))
    };
    if(st.cadence) out.cadence=1;
    if(st.deep) out.deep=1;
    return out;
  }

  var api = {
    W: W, H: H, HX: HX, HY: HY, TPS: TPS, FIREX: FIREX, FIREY: FIREY, FIRER: FIRER, BURSTR: BURSTR, burstR: burstR, threat: threat, flareSituation: flareSituation, powi: powi, LOGCD: LOGCD, WAVES: WAVES, PER: PER, NSTAGES: NSTAGES, MAXSTAGE: MAXSTAGE, foeHp: foeHp, foeDmg: foeDmg, journeyFoeHp: journeyFoeHp, journeyFoeDmg: journeyFoeDmg, campCostAt: campCostAt, masteryLevel: masteryLevel, CAMP_MAX: CAMP_MAX, stageInfo: stageInfo, stageName: stageName, RULESET: RULESET, COS: COS, SIN: SIN, AN: AN,
    FOES: FOES, BOSSES: BOSSES, STAGES: STAGES, SK: SK, SK_IDS: SK_IDS, SYN: SYN, SYN_LV: SYN_LV, RELICS: RELICS, RELIC_IDS: RELIC_IDS,
    HEROES: HEROES, HERO_IDS: HERO_IDS, CAMP: CAMP, FILLERS: FILLERS, MAXL: MAXL, SLOTS: SLOTS, EVO: EVO, EVO_LV: EVO_LV, evoReady: evoReady, wMul: wMul, skillDesc: skillDesc, fmtBig: fmtBig, lvAll: lvAll, shownLv: function (st, id) { return Math.max(1, (st.skills[id] | 0) - ((st.lvBase && st.lvBase[id]) | 0)); }, tier: function (st, id) { return st.evo && st.evo[id] ? 2 : st.lvBase && st.lvBase[id] ? 1 : 0; }, BIG: BIG, PERFECT: PERFECT,
    parseKey: parseKey, makeCarry: makeCarry, parseCarry: parseCarry, TUNE: TUNE, freeKey: freeKey, journeyKey: journeyKey, staggerKey: staggerKey, cadenceKey: cadenceKey, deepKey: deepKey, aimKey: aimKey, AIM_FROM: AIM_FROM, evoLv: evoLv, EVO_LV2: EVO_LV2, DEEP_FROM: DEEP_FROM, dailyKey: dailyKey, validDate: validDate, campStr: campStr, hashS: hashS,
    newRun: newRun, step: step, input: input, pick: pick, reroll: reroll, lock: lock, rollChest: rollChest, WEEKLY: WEEKLY, weekRule: weekRule, flare: flare, setAuto: setAuto, quit: quit, addLog: addLog,
    canLog: function (st) { return !st.over && st.phase === 'fight' && st.logCd <= 0 && !st.autoFlare && st.hp < st.maxHp; },
    replay: replay, shareCode: shareCode, decode: decode, verify: verify, summary: summary, synHint: synHint, needXp: needXp, lv: lv,
    nearFire: nearFire,
    canFlare: function (st) { return !st.over && st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare; },
    choiceCombat: choiceCombat,
    choiceName: function (id) { return SK[id] ? SK[id].name : RELICS[id] ? RELICS[id].name : FILLERS[id] ? FILLERS[id].name : id; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EK = api;
})(typeof window !== 'undefined' ? window : this);
