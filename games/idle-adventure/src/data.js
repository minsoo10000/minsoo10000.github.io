/* 모닥불 원정대 — game data: roles, companions, regions, monsters, synergies, camp, daily rules, achievements.
 * Plain tables, no logic. Ids are saved in player data, so never rename or reuse an id; add new ones instead. */
(function (root) {
  'use strict';
  var ROLES = {
    tank:    { name: '방패', hp: 2.3, atk: 0.55, def: 16, spd: 1.5, skill: { name: '굳건히', cd: 12, desc: '6초 동안 받는 피해가 절반이 돼요' } },
    warrior: { name: '전사', hp: 1.35, atk: 1.15, def: 7, spd: 1.25, skill: { name: '휘두르기', cd: 9, desc: '모든 적에게 공격력 1.6배 피해' } },
    ranger:  { name: '궁수', hp: 0.95, atk: 0.9, def: 3, spd: 0.95, skill: { name: '연발', cd: 8, desc: '가장 약한 적에게 화살 세 발' } },
    mage:    { name: '마법사', hp: 0.85, atk: 0.62, def: 2, spd: 1.7, aoe: true, skill: { name: '별불', cd: 12, desc: '모든 적에게 공격력 2.2배 피해' } },
    healer:  { name: '치유사', hp: 1.05, atk: 0.45, def: 4, spd: 1.4, skill: { name: '빛 물결', cd: 10, desc: '모든 동료를 치유' } },
    bard:    { name: '악사', hp: 1.0, atk: 0.5, def: 4, spd: 1.3, skill: { name: '응원가', cd: 14, desc: '6초 동안 모두의 공격 +30%' } }
  };
  var ROLE_IDS = ['tank', 'warrior', 'ranger', 'mage', 'healer', 'bard'];
  var ORIGINS = { forest: '숲', harbor: '항구', mountain: '산', star: '별' };
  var TIERM = [1, 1, 1.15, 1.32];

  // meet: start | clear (global floor n) | bond (region index, tokens). Every companion is earned by playing; nothing is bought.
  var HEROES = [
    { id: 'bori',  name: '보리',   role: 'tank',    origin: 'mountain', tier: 1, c: ['#b5713d', '#6d7f9a'], p: { dmgTaken: -0.1 }, pd: '받는 피해 -10%', meet: { t: 'start' } },
    { id: 'doto',  name: '도토',   role: 'warrior', origin: 'forest',   tier: 1, c: ['#7a4a2a', '#c0533f'], p: { crit: 0.1 }, pd: '치명타 확률 +10%', meet: { t: 'start' } },
    { id: 'saebyeok', name: '새벽', role: 'ranger', origin: 'forest',   tier: 1, c: ['#3c3a5c', '#5f9e57'], p: { haste: 0.1 }, pd: '공격 속도 +10%', meet: { t: 'clear', n: 3 } },
    { id: 'morae', name: '모래',   role: 'healer',  origin: 'harbor',   tier: 1, c: ['#e2b866', '#f2efe2'], p: { heal: 0.2 }, pd: '치유량 +20%', meet: { t: 'clear', n: 7 } },
    { id: 'sol',   name: '솔',     role: 'bard',    origin: 'forest',   tier: 1, c: ['#6b4b2b', '#d28a35'], p: { auraAtk: 0.05 }, pd: '모두의 공격 +5%', meet: { t: 'bond', r: 0, need: 12 } },
    { id: 'noeul', name: '노을',   role: 'mage',    origin: 'star',     tier: 2, c: ['#d8634a', '#7d4a9e'], p: { skillDmg: 0.25 }, pd: '기술 피해 +25%', meet: { t: 'clear', n: 10 } },
    { id: 'pado',  name: '파도',   role: 'warrior', origin: 'harbor',   tier: 2, c: ['#2d4f7a', '#3d8fb5'], p: { auraGold: 0.1 }, pd: '얻는 금화 +10%', meet: { t: 'clear', n: 15 } },
    { id: 'siru',  name: '시루',   role: 'ranger',  origin: 'mountain', tier: 2, c: ['#4a3a2f', '#8c9a5b'], p: { execute: 0.3 }, pd: '체력이 절반 아래인 적에게 피해 +30%', meet: { t: 'bond', r: 1, need: 20 } },
    { id: 'danbi', name: '단비',   role: 'healer',  origin: 'star',     tier: 2, c: ['#9cc6e8', '#e8f1fa'], p: { revive: 0.5 }, pd: '층마다 한 번, 쓰러진 동료를 일으켜요', meet: { t: 'clear', n: 20 } },
    { id: 'musoe', name: '무쇠',   role: 'tank',    origin: 'harbor',   tier: 2, c: ['#3b3b3b', '#8a8f96'], p: { hpPct: 0.2 }, pd: '체력 +20%', meet: { t: 'clear', n: 25 } },
    { id: 'byeolttong', name: '별똥', role: 'mage', origin: 'star',     tier: 2, c: ['#f2d36b', '#3a3f7a'], p: { echo: 0.25 }, pd: '공격이 25% 확률로 한 번 더', meet: { t: 'bond', r: 2, need: 25 } },
    { id: 'goyo',  name: '고요',   role: 'bard',    origin: 'mountain', tier: 3, c: ['#2f2f3a', '#6c8f8a'], p: { auraCd: 0.2 }, pd: '모두의 기술 대기 -20%', meet: { t: 'clear', n: 40 } },
    { id: 'bandi', name: '반디',   role: 'ranger',  origin: 'star',     tier: 3, c: ['#2c3a2a', '#c8e06a'], p: { crit: 0.2, cmul: 0.5 }, pd: '치명타 +20%, 치명 피해 2.5배', meet: { t: 'bond', r: 3, need: 30 } },
    { id: 'neoul', name: '너울',   role: 'mage',    origin: 'harbor',   tier: 3, c: ['#1f5c6b', '#5cc3c9'], p: { auraSlow: 0.1 }, pd: '적의 공격 속도 -10%', meet: { t: 'clear', n: 50 } },
    { id: 'ikki',  name: '이끼',   role: 'tank',    origin: 'forest',   tier: 3, c: ['#3e5a2e', '#7fae5a'], p: { regen: 0.01 }, pd: '매초 체력 1% 회복, 동료는 0.5%', meet: { t: 'bond', r: 4, need: 35 } },
    { id: 'hae',   name: '해',     role: 'warrior', origin: 'star',     tier: 3, c: ['#f0a23a', '#c93b3b'], p: { atkPct: 0.25 }, pd: '공격 +25%', meet: { t: 'clear', n: 60 } }
  ];

  // shape: blob | shroom | flyer | biped | beast | crab | eye. back: hits the back row. hp/atk are multipliers.
  var MOBS = {
    jelly:   { name: '이슬 방울', shape: 'blob', c: '#7cc6d6', hp: 0.8, atk: 0.8, spd: 1.6 },
    shroom:  { name: '버섯 꼬마', shape: 'shroom', c: '#d9694f', hp: 1.0, atk: 1.0, spd: 1.7 },
    moth:    { name: '밤나방', shape: 'flyer', c: '#9b86c2', hp: 0.6, atk: 0.9, spd: 1.3, back: true },
    turtle:  { name: '이끼 등 거북', shape: 'beast', c: '#5f8f4e', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    sprout:  { name: '들풀 도깨비', shape: 'biped', c: '#7f9b4a', hp: 1.0, atk: 1.0, spd: 1.4 },
    hare:    { name: '바람 토끼', shape: 'beast', c: '#c9b28d', hp: 0.7, atk: 1.1, spd: 1.1 },
    kite:    { name: '찢어진 연', shape: 'flyer', c: '#e07a7a', hp: 0.7, atk: 1.0, spd: 1.4, back: true },
    scare:   { name: '허수아비 왕', shape: 'biped', c: '#c99a45', hp: 1.0, atk: 1.0, spd: 1.8, boss: true },
    bones:   { name: '소금 뼈', shape: 'biped', c: '#e8e2d2', hp: 1.0, atk: 1.1, spd: 1.5 },
    crab:    { name: '동굴 게', shape: 'crab', c: '#d86a4a', hp: 1.4, atk: 0.8, spd: 1.8 },
    gleam:   { name: '수정 벌레', shape: 'flyer', c: '#8fe0e0', hp: 0.7, atk: 1.0, spd: 1.3, back: true },
    queen:   { name: '소금 게 여왕', shape: 'crab', c: '#f0eadc', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    armor:   { name: '빈 갑옷', shape: 'biped', c: '#8d96a3', hp: 1.5, atk: 0.9, spd: 1.8 },
    rat:     { name: '성 쥐', shape: 'beast', c: '#8a7a6a', hp: 0.7, atk: 1.1, spd: 1.1 },
    candle:  { name: '촛불 요정', shape: 'eye', c: '#f6c65b', hp: 0.7, atk: 1.1, spd: 1.4, back: true },
    knight:  { name: '녹슨 기사', shape: 'biped', c: '#a0643a', hp: 1.0, atk: 1.0, spd: 1.7, boss: true },
    snowb:   { name: '눈덩이', shape: 'blob', c: '#eef4fa', hp: 1.3, atk: 0.9, spd: 1.7 },
    wolf:    { name: '서리 늑대', shape: 'beast', c: '#aebccc', hp: 0.9, atk: 1.2, spd: 1.2 },
    owl:     { name: '눈 올빼미', shape: 'flyer', c: '#d8dde6', hp: 0.7, atk: 1.1, spd: 1.3, back: true },
    giant:   { name: '서리 거인', shape: 'biped', c: '#8fb7d8', hp: 1.0, atk: 1.0, spd: 2.0, boss: true },
    shade:   { name: '그림자', shape: 'biped', c: '#4a4560', hp: 1.0, atk: 1.2, spd: 1.4 },
    void:    { name: '빈 눈', shape: 'eye', c: '#8c6bd6', hp: 0.9, atk: 1.2, spd: 1.4, back: true },
    starcat: { name: '별 고양이', shape: 'beast', c: '#e8d6ff', hp: 0.9, atk: 1.2, spd: 1.1 },
    whale:   { name: '밤하늘 고래', shape: 'blob', c: '#3b4f8f', hp: 1.0, atk: 1.0, spd: 2.0, boss: true }
  };

  // sky: two gradient stops; ground; deco kind for the still background.
  var REGIONS = [
    { id: 'dew',   name: '이슬 숲',     sky: ['#cfe8d6', '#f2f6e4'], ground: '#7aa860', deco: 'trees', foes: ['jelly', 'shroom', 'moth'], boss: 'turtle' },
    { id: 'wind',  name: '바람 언덕',   sky: ['#cfe3f2', '#fbf3dc'], ground: '#a9b765', deco: 'hills', foes: ['sprout', 'hare', 'kite'], boss: 'scare' },
    { id: 'salt',  name: '소금 동굴',   sky: ['#3d4a5c', '#6c7c8c'], ground: '#8c8a7c', deco: 'cave', foes: ['bones', 'crab', 'gleam'], boss: 'queen' },
    { id: 'keep',  name: '잠든 성',     sky: ['#5b5170', '#b59fa8'], ground: '#7d7266', deco: 'castle', foes: ['armor', 'rat', 'candle'], boss: 'knight' },
    { id: 'frost', name: '눈꽃 봉우리', sky: ['#b8d3ea', '#eef5fb'], ground: '#e4edf3', deco: 'peaks', foes: ['snowb', 'wolf', 'owl'], boss: 'giant' },
    { id: 'rift',  name: '별빛 틈',     sky: ['#1d2140', '#463d74'], ground: '#3c3560', deco: 'stars', foes: ['shade', 'void', 'starcat'], boss: 'whale' },
    { id: 'path',  name: '끝없는 별길', sky: ['#14182e', '#2e2a54'], ground: '#2f2a4c', deco: 'stars', foes: ['shade', 'void', 'starcat', 'wolf', 'armor', 'crab'], boss: 'whale', endless: true }
  ];

  // party synergies, checked from the 4 or 5 companions in the party
  var SYN = [
    { id: 'forest', name: '숲의 걸음', kind: 'origin', k: 'forest', lv: [2, 3], desc: ['공격 속도 +10%', '공격 속도 +20%'], v: [{ haste: 0.1 }, { haste: 0.2 }] },
    { id: 'mountain', name: '산의 뿌리', kind: 'origin', k: 'mountain', lv: [2, 3], desc: ['받는 피해 -10%', '받는 피해 -20%'], v: [{ dmgTaken: -0.1 }, { dmgTaken: -0.2 }] },
    { id: 'harbor', name: '항구의 셈', kind: 'origin', k: 'harbor', lv: [2, 3], desc: ['금화 +15%', '금화 +30%'], v: [{ gold: 0.15 }, { gold: 0.3 }] },
    { id: 'star', name: '별의 노래', kind: 'origin', k: 'star', lv: [2, 3], desc: ['기술 대기 -15%', '기술 대기 -30%'], v: [{ cd: 0.15 }, { cd: 0.3 }] },
    { id: 'wall', name: '든든한 앞뒤', kind: 'pair', k: ['tank', 'healer'], desc: ['방패의 체력 +25%'], v: [{ tankHp: 0.25 }] },
    { id: 'blades', name: '쌍검', kind: 'twice', k: 'warrior', desc: ['치명타 확률 +10%'], v: [{ crit: 0.1 }] },
    { id: 'volley', name: '멀리서 함께', kind: 'pair', k: ['ranger', 'mage'], desc: ['궁수·마법사 피해 +15%'], v: [{ rangedDmg: 0.15 }] },
    { id: 'mixed', name: '고른 원정대', kind: 'distinct', k: 4, desc: ['역할이 4가지 이상이면 모든 피해·체력 +8%'], v: [{ allPct: 0.08 }] }
  ];

  // bought with embers (불씨), earned from bosses, the daily dungeon and records
  var CAMP = [
    { id: 'fire',   name: '모닥불',     max: 8, cost: [3, 5, 8, 12, 16, 20, 25, 30], desc: function (l) { return '쉬는 동안 모험 최대 ' + (8 + 2 * l) + '시간'; } },
    { id: 'purse',  name: '금화 주머니', max: 10, cost: [2, 3, 5, 7, 9, 12, 15, 18, 22, 26], desc: function (l) { return '얻는 금화 +' + 10 * l + '%'; } },
    { id: 'drill',  name: '훈련장',     max: 8, cost: [2, 4, 6, 8, 11, 14, 18, 22], desc: function (l) { return '동료 성장 비용 -' + 4 * l + '%'; } },
    { id: 'cart',   name: '짐수레',     max: 6, cost: [2, 4, 6, 9, 12, 16], desc: function (l) { return '가방 ' + (30 + 10 * l) + '칸'; } },
    { id: 'luck',   name: '네잎 부적',   max: 6, cost: [4, 6, 9, 13, 18, 24], desc: function (l) { return '좋은 장비가 나올 확률 +' + 12 * l + '%'; } },
    { id: 'tutor',  name: '훈련 교관',   max: 1, cost: [4], desc: function (l) { return l ? '켜 두면 금화로 동료를 알아서 키워요' : '금화로 동료를 알아서 키우는 기능'; } },
    { id: 'seat',   name: '다섯째 자리', max: 1, cost: [15], desc: function (l) { return l ? '원정대 5명' : '원정대가 5명이 돼요'; } }
  ];

  var DAILY_RULES = [
    { id: 'fire',  name: '불꽃의 날', desc: '기술 피해 +50%', m: { skillDmg: 0.5 } },
    { id: 'giant', name: '거인의 날', desc: '적이 하나씩, 대신 체력 3배', m: { single: 1, foeHp: 2 } },
    { id: 'swift', name: '바람의 날', desc: '모두 1.5배 빠르게', m: { swift: 0.5 } },
    { id: 'gold',  name: '황금의 날', desc: '금화 2배, 적 체력 +30%', m: { gold: 1, foeHp: 0.3 } },
    { id: 'mist',  name: '안개의 날', desc: '적 공격 -25%, 치유 -40%', m: { foeAtk: -0.25, heal: -0.4 } },
    { id: 'echo',  name: '메아리의 날', desc: '기술 대기 -40%', m: { cd: 0.4 } }
  ];

  var RARITY = [
    { name: '평범한', c: '#9aa0a6', m: 1 },
    { name: '튼튼한', c: '#5fae5a', m: 1.3 },
    { name: '빛나는', c: '#4b8bd6', m: 1.7 },
    { name: '영웅의', c: '#a35fd0', m: 2.2 },
    { name: '전설의', c: '#e09a2b', m: 3 }
  ];
  var SLOTS = { w: '무기', a: '갑옷', c: '부적' };
  var MATERIALS = ['참나무', '구리', '바람돌', '소금 수정', '은', '서리 쇠', '별가루', '새벽빛'];
  var CHARMS = {
    crit:  { name: '날카로움', per: 0.03, desc: function (v) { return '치명타 +' + Math.round(v * 100) + '%'; } },
    haste: { name: '재빠름', per: 0.035, desc: function (v) { return '공격 속도 +' + Math.round(v * 100) + '%'; } },
    heal:  { name: '따뜻함', per: 0.07, desc: function (v) { return '치유 +' + Math.round(v * 100) + '%'; } },
    hpPct: { name: '단단함', per: 0.05, desc: function (v) { return '체력 +' + Math.round(v * 100) + '%'; } },
    gold:  { name: '반짝임', per: 0.05, desc: function (v) { return '금화 +' + Math.round(v * 100) + '%'; } }
  };
  var CHARM_IDS = ['crit', 'haste', 'heal', 'hpPct', 'gold'];
  var CHARM_PREF = { tank: 'hpPct', warrior: 'crit', ranger: 'haste', mage: 'crit', healer: 'heal', bard: 'haste' };

  // records: each gives embers once
  var ACH = [
    { id: 'k100', name: '첫 백 마리', desc: '적 100마리 물리치기', stat: 'kills', need: 100, e: 2 },
    { id: 'k1000', name: '천 번의 승리', desc: '적 1,000마리 물리치기', stat: 'kills', need: 1000, e: 4 },
    { id: 'k10000', name: '전설의 원정대', desc: '적 10,000마리 물리치기', stat: 'kills', need: 10000, e: 8 },
    { id: 'b1', name: '첫 우두머리', desc: '우두머리 1번 물리치기', stat: 'bosses', need: 1, e: 2 },
    { id: 'b25', name: '우두머리 사냥꾼', desc: '우두머리 25번 물리치기', stat: 'bosses', need: 25, e: 5 },
    { id: 'h6', name: '모닥불 가족', desc: '동료 6명 만나기', stat: 'heroes', need: 6, e: 3 },
    { id: 'h12', name: '큰 원정대', desc: '동료 12명 만나기', stat: 'heroes', need: 12, e: 5 },
    { id: 'h16', name: '모두 모였어요', desc: '동료 16명 모두 만나기', stat: 'heroes', need: 16, e: 8 },
    { id: 'r3', name: '빛나는 발견', desc: '빛나는 장비 얻기', stat: 'rare', need: 2, e: 2 },
    { id: 'r5', name: '전설을 손에', desc: '전설의 장비 얻기', stat: 'rare', need: 4, e: 6 },
    { id: 'd1', name: '오늘의 손님', desc: '오늘의 던전 끝까지 가기', stat: 'dailies', need: 1, e: 2 },
    { id: 'd7', name: '단골 모험가', desc: '오늘의 던전 7번 끝까지 가기 (아무 날이나)', stat: 'dailies', need: 7, e: 5 },
    { id: 'lv50', name: '든든한 성장', desc: '동료 한 명을 50레벨까지', stat: 'maxLv', need: 50, e: 3 },
    { id: 'f61', name: '별길에 서다', desc: '끝없는 별길에 들어서기', stat: 'best', need: 60, e: 6 }
  ];

  var api = { ROLES: ROLES, ROLE_IDS: ROLE_IDS, ORIGINS: ORIGINS, TIERM: TIERM, HEROES: HEROES, MOBS: MOBS, REGIONS: REGIONS, SYN: SYN, CAMP: CAMP,
    DAILY_RULES: DAILY_RULES, RARITY: RARITY, SLOTS: SLOTS, MATERIALS: MATERIALS, CHARMS: CHARMS, CHARM_IDS: CHARM_IDS, CHARM_PREF: CHARM_PREF, ACH: ACH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAD = api;
})(this);
