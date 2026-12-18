/* 모닥불 원정대 (Campfire Company) — game data: roles, companions, regions, monsters, synergies, camp, daily rules, records.
 * Plain tables, no logic. Ids are saved in player data, so never rename or reuse an id; add new ones instead.
 * Every shown text has a Korean field (name, desc, pd ...) and an English twin (en, descEn, pdEn ...). tests/i18n.test.js checks both. */
(function (root) {
  'use strict';
  var ROLES = {
    tank:    { name: '방패', en: 'Guard', hp: 2.3, atk: 0.55, def: 16, spd: 1.5, skill: { name: '굳건히', en: 'Stand Firm', cd: 12, desc: '6초 동안 받는 피해가 절반이 돼요', descEn: 'Takes half damage for 6 s' } },
    warrior: { name: '전사', en: 'Fighter', hp: 1.35, atk: 1.15, def: 7, spd: 1.25, skill: { name: '휘두르기', en: 'Big Swing', cd: 9, desc: '모든 적에게 공격력 1.6배 피해', descEn: 'Hits every foe for 1.6× attack' } },
    ranger:  { name: '궁수', en: 'Archer', hp: 0.95, atk: 0.9, def: 3, spd: 0.95, skill: { name: '연발', en: 'Triple Shot', cd: 8, desc: '가장 약한 적에게 화살 세 발', descEn: 'Three arrows at the weakest foe' } },
    mage:    { name: '마법사', en: 'Mage', hp: 0.85, atk: 0.62, def: 2, spd: 1.7, aoe: true, skill: { name: '별불', en: 'Starfire', cd: 12, desc: '모든 적에게 공격력 2.2배 피해', descEn: 'Hits every foe for 2.2× attack' } },
    healer:  { name: '치유사', en: 'Healer', hp: 1.05, atk: 0.45, def: 4, spd: 1.4, skill: { name: '빛 물결', en: 'Light Wave', cd: 10, desc: '모든 동료를 치유', descEn: 'Heals the whole party' } },
    bard:    { name: '악사', en: 'Bard', hp: 1.0, atk: 0.5, def: 4, spd: 1.3, skill: { name: '응원가', en: 'Cheer Song', cd: 14, desc: '6초 동안 모두의 공격 +30%', descEn: 'Everyone +30% attack for 6 s' } }
  };
  var ROLE_IDS = ['tank', 'warrior', 'ranger', 'mage', 'healer', 'bard'];
  var ORIGINS = { forest: { name: '숲', en: 'Forest' }, harbor: { name: '항구', en: 'Harbor' }, mountain: { name: '산', en: 'Mountain' }, star: { name: '별', en: 'Star' } };
  var TIERM = [1, 1, 1.15, 1.32, 1.5];

  // meet: start | clear (stage n) | bond (region id, tokens). Every companion is earned by playing; nothing is bought.
  var HEROES = [
    { id: 'bori',  name: '보리',   en: 'Barley',  role: 'tank',    origin: 'mountain', tier: 1, c: ['#b5713d', '#6d7f9a'], p: { dmgTaken: -0.1 }, pd: '받는 피해 -10%', pdEn: 'Takes 10% less damage', meet: { t: 'start' } },
    { id: 'doto',  name: '도토',   en: 'Acorn',   role: 'warrior', origin: 'forest',   tier: 1, c: ['#7a4a2a', '#c0533f'], p: { crit: 0.1 }, pd: '치명타 확률 +10%', pdEn: '+10% critical chance', meet: { t: 'start' } },
    { id: 'saebyeok', name: '새벽', en: 'Dawn',   role: 'ranger',  origin: 'forest',   tier: 1, c: ['#3c3a5c', '#5f9e57'], p: { haste: 0.1 }, pd: '공격 속도 +10%', pdEn: '+10% attack speed', meet: { t: 'clear', n: 3 } },
    { id: 'morae', name: '모래',   en: 'Sandy',   role: 'healer',  origin: 'harbor',   tier: 1, c: ['#e2b866', '#f2efe2'], p: { heal: 0.2 }, pd: '치유량 +20%', pdEn: '+20% healing', meet: { t: 'clear', n: 7 } },
    { id: 'sol',   name: '솔',     en: 'Pine',    role: 'bard',    origin: 'forest',   tier: 1, c: ['#6b4b2b', '#d28a35'], p: { auraAtk: 0.05 }, pd: '모두의 공격 +5%', pdEn: 'Party +5% attack', meet: { t: 'bond', r: 'dew', need: 12 } },
    { id: 'noeul', name: '노을',   en: 'Glow',    role: 'mage',    origin: 'star',     tier: 2, c: ['#d8634a', '#7d4a9e'], p: { skillDmg: 0.25 }, pd: '기술 피해 +25%', pdEn: '+25% skill damage', meet: { t: 'clear', n: 10 } },
    { id: 'pado',  name: '파도',   en: 'Wave',    role: 'warrior', origin: 'harbor',   tier: 2, c: ['#2d4f7a', '#3d8fb5'], p: { auraGold: 0.1 }, pd: '얻는 금화 +10%', pdEn: 'Party +10% gold', meet: { t: 'clear', n: 15 } },
    { id: 'siru',  name: '시루',   en: 'Clay',    role: 'ranger',  origin: 'mountain', tier: 2, c: ['#4a3a2f', '#8c9a5b'], p: { execute: 0.3 }, pd: '체력이 절반 아래인 적에게 피해 +30%', pdEn: '+30% damage to foes under half health', meet: { t: 'bond', r: 'wind', need: 20 } },
    { id: 'danbi', name: '단비',   en: 'Rain',    role: 'healer',  origin: 'star',     tier: 2, c: ['#9cc6e8', '#e8f1fa'], p: { revive: 0.5 }, pd: '층마다 한 번, 쓰러진 동료를 일으켜요', pdEn: 'Once a stage, brings a fallen friend back', meet: { t: 'clear', n: 20 } },
    { id: 'musoe', name: '무쇠',   en: 'Iron',    role: 'tank',    origin: 'harbor',   tier: 2, c: ['#3b3b3b', '#8a8f96'], p: { hpPct: 0.2 }, pd: '체력 +20%', pdEn: '+20% health', meet: { t: 'clear', n: 25 } },
    { id: 'byeolttong', name: '별똥', en: 'Comet', role: 'mage',   origin: 'star',     tier: 2, c: ['#f2d36b', '#3a3f7a'], p: { echo: 0.25 }, pd: '공격이 25% 확률로 한 번 더', pdEn: '25% chance to attack twice', meet: { t: 'bond', r: 'salt', need: 25 } },
    { id: 'goyo',  name: '고요',   en: 'Hush',    role: 'bard',    origin: 'mountain', tier: 3, c: ['#2f2f3a', '#6c8f8a'], p: { auraCd: 0.2 }, pd: '모두의 기술 대기 -20%', pdEn: 'Party skills 20% faster', meet: { t: 'clear', n: 40 } },
    { id: 'bandi', name: '반디',   en: 'Firefly', role: 'ranger',  origin: 'star',     tier: 3, c: ['#2c3a2a', '#c8e06a'], p: { crit: 0.2, cmul: 0.5 }, pd: '치명타 +20%, 치명 피해 2.5배', pdEn: '+20% critical chance, critical hits deal 2.5×', meet: { t: 'bond', r: 'keep', need: 30 } },
    { id: 'neoul', name: '너울',   en: 'Swell',   role: 'mage',    origin: 'harbor',   tier: 3, c: ['#1f5c6b', '#5cc3c9'], p: { auraSlow: 0.1 }, pd: '적의 공격 속도 -10%', pdEn: 'Foes attack 10% slower', meet: { t: 'clear', n: 50 } },
    { id: 'ikki',  name: '이끼',   en: 'Moss',    role: 'tank',    origin: 'forest',   tier: 3, c: ['#3e5a2e', '#7fae5a'], p: { regen: 0.01 }, pd: '매초 체력 1% 회복, 동료는 0.5%', pdEn: 'Heals 1% health a second, friends 0.5%', meet: { t: 'bond', r: 'frost', need: 35 } },
    { id: 'hae',   name: '해',     en: 'Sunny',   role: 'warrior', origin: 'star',     tier: 3, c: ['#f0a23a', '#c93b3b'], p: { atkPct: 0.25 }, pd: '공격 +25%', pdEn: '+25% attack', meet: { t: 'clear', n: 60 } },
    { id: 'yunseul', name: '윤슬', en: 'Glimmer', role: 'healer',  origin: 'harbor',   tier: 3, c: ['#5aa6c8', '#fff3d6'], p: { heal: 0.3, hpPct: 0.1 }, pd: '치유량 +30%, 체력 +10%', pdEn: '+30% healing, +10% health', meet: { t: 'clear', n: 70 } },
    { id: 'gureum', name: '구름',  en: 'Cloud',   role: 'bard',    origin: 'star',     tier: 4, c: ['#e9eef6', '#8fa6d8'], p: { auraAtk: 0.1 }, pd: '모두의 공격 +10%', pdEn: 'Party +10% attack', meet: { t: 'bond', r: 'reef', need: 40 } },
    { id: 'bawi',  name: '바위',   en: 'Boulder', role: 'tank',    origin: 'mountain', tier: 4, c: ['#6a6058', '#a39684'], p: { dmgTaken: -0.2 }, pd: '받는 피해 -20%', pdEn: 'Takes 20% less damage', meet: { t: 'clear', n: 85 } },
    { id: 'byeori', name: '벼리',  en: 'Edge',    role: 'warrior', origin: 'forest',   tier: 4, c: ['#2e4a3a', '#d9c36a'], p: { crit: 0.15, cmul: 0.5 }, pd: '치명타 +15%, 치명 피해 2.5배', pdEn: '+15% critical chance, critical hits deal 2.5×', meet: { t: 'clear', n: 100 } }
  ];

  // Each companion's own signature skill (used in place of the role's skill), a line of personality, a look of their own
  // and a size. Skills grow in ranks as stars rise (ranks at 3, 5 and 8 stars, then every 4 stars, no top): numbers in
  // {a} {b} come from engine.sigInfo, {p} is the rank's power multiplier.
  var SIGS = {
    bori:  { k: 'bulwark', cd: 13, name: '보리 방벽', en: 'Barley Wall', desc: '모두 {a}초 동안 받는 피해 절반, 체력 {b}% 회복', descEn: 'Whole party takes half damage for {a} s and heals {b}%' },
    doto:  { k: 'rush', cd: 8, name: '도토리 돌진', en: 'Acorn Rush', desc: '맨 앞 적을 {a}번 연달아 쳐요 (위력 ×{p})', descEn: 'Hits the front foe {a} times in a row (power ×{p})' },
    saebyeok: { k: 'volley', cd: 8, name: '새벽 화살비', en: 'Dawn Arrows', desc: '화살 {a}발이 적들에게 흩어져 내려요 (위력 ×{p})', descEn: '{a} arrows rain across the foes (power ×{p})' },
    morae: { k: 'picnic', cd: 10, name: '모래밭 소풍', en: 'Beach Picnic', desc: '모두 치유하고 4초 동안 공격 +{b}%', descEn: 'Heals everyone, then +{b}% attack for 4 s' },
    sol:   { k: 'song', cd: 14, name: '모닥불 노래', en: 'Campfire Tune', desc: '6초 동안 모두의 공격 +{a}%', descEn: 'Everyone +{a}% attack for 6 s' },
    noeul: { k: 'dusk', cd: 12, name: '노을빛 표식', en: 'Sunset Mark', desc: '모든 적에게 피해, 5초 동안 적이 받는 피해 +{b}%', descEn: 'Hits every foe; for 5 s foes take +{b}% damage' },
    pado:  { k: 'tide', cd: 10, name: '보물 밀물', en: 'Treasure Tide', desc: '모든 적을 쓸고 6초 동안 금화 ×{a}', descEn: 'Sweeps every foe; gold ×{a} for 6 s' },
    siru:  { k: 'pin', cd: 9, name: '진흙 화살', en: 'Mud Arrow', desc: '가장 약한 적을 쏘고 {a}초 동안 묶어요', descEn: 'Shoots the weakest foe and pins it for {a} s' },
    danbi: { k: 'rain', cd: 11, name: '단비 내리기', en: 'Gentle Rain', desc: '쓰러진 동료를 체력 {b}%로 일으켜요. 없으면 모두 치유', descEn: 'Lifts a fallen friend back up at {b}% health, or heals everyone' },
    musoe: { k: 'anchor', cd: 12, name: '닻 내리기', en: 'Drop Anchor', desc: '{a}초 동안 모든 적을 끌어당기고 받은 피해의 {b}%를 되돌려요', descEn: 'Draws every foe for {a} s and returns {b}% of the damage' },
    byeolttong: { k: 'meteor', cd: 11, name: '별똥 소나기', en: 'Comet Shower', desc: '별똥 {a}개가 떨어져요 (위력 ×{p})', descEn: '{a} comets fall on the foes (power ×{p})' },
    goyo:  { k: 'still', cd: 15, name: '고요한 숨', en: 'Quiet Breath', desc: '다른 동료들의 기술을 {a}초 앞당겨요', descEn: "Brings everyone else's skill {a} s sooner" },
    bandi: { k: 'firefly', cd: 12, name: '반딧불 길잡이', en: 'Firefly Guide', desc: '{a}초 동안 모두의 공격이 치명타', descEn: "Every friend's hits are critical for {a} s" },
    neoul: { k: 'riptide', cd: 12, name: '되돌이 물결', en: 'Riptide', desc: '모든 적에게 피해, 공격을 {a}초 늦춰요', descEn: 'Hits every foe and delays their attacks by {a} s' },
    ikki:  { k: 'grow', cd: 12, name: '이끼 이불', en: 'Moss Blanket', desc: '5초 동안 모두 매초 체력 {a}% 회복', descEn: 'Everyone heals {a}% health a second for 5 s' },
    hae:   { k: 'sunburst', cd: 10, name: '한낮 일격', en: 'Noon Strike', desc: '맨 앞 적에게 공격력 {a}배 일격 (위력 ×{p})', descEn: 'One blow of {a}× attack on the front foe (power ×{p})' },
    yunseul: { k: 'mirror', cd: 10, name: '물비늘 거울', en: 'Ripple Mirror', desc: '모두 치유, 가장 다친 동료는 {a}초 동안 보호', descEn: 'Heals everyone and shields the most hurt friend for {a} s' },
    gureum: { k: 'lift', cd: 14, name: '구름 바람', en: 'Cloud Breeze', desc: '6초 동안 모두의 공격 속도 +{a}%', descEn: 'Everyone attacks {a}% faster for 6 s' },
    bawi:  { k: 'quake', cd: 13, name: '바위 쿵', en: 'Rock Stomp', desc: '모든 적에게 피해, {a}초 동안 기절 (보스는 절반)', descEn: 'Hits every foe and stuns them for {a} s (bosses half)' },
    byeori: { k: 'edge', cd: 9, name: '끝맺음', en: 'Final Edge', desc: '체력 {b}% 아래인 적은 단번에, 아니면 공격력 3배', descEn: 'Ends a foe under {b}% health at once, else 3× attack' }
  };
  var QUIRKS = {
    bori: ['문을 지키듯 원정대를 지켜요. 말보다 어깨가 먼저 나가요.', 'Guards the party like a front door. Shoulders first, words later.'],
    doto: ['도토리를 모으는 게 취미. 싸움도 모으듯 몰아쳐요.', 'Collects acorns for fun, and hits in bunches too.'],
    saebyeok: ['해 뜨기 전에 일어나 화살 깃을 하나씩 다듬어요.', 'Up before sunrise, trimming every arrow feather.'],
    morae: ['어디서든 돗자리를 펴고 간식을 나눠 줘요.', 'Spreads a picnic blanket anywhere and shares snacks.'],
    sol: ['노래 가사를 자꾸 바꿔 불러요. 그래도 다들 따라 불러요.', 'Keeps changing the lyrics, and everyone sings along anyway.'],
    noeul: ['해 질 녘이 제일 좋대요. 주문도 그때 제일 잘 돼요.', 'Loves the hour before dark. Spells work best then too.'],
    pado: ['반짝이는 건 다 주워 와요. 금화 냄새를 맡아요.', 'Picks up anything shiny. Can smell gold.'],
    siru: ['느긋하지만 한번 노린 적은 놓치지 않아요.', 'Slow to start, but never lets a target go.'],
    danbi: ['조용히 와서 모두를 살피고 조용히 가요.', 'Arrives quietly, checks on everyone, leaves quietly.'],
    musoe: ['배에서 자라 무거운 것만 보면 들어 보고 싶어해요.', 'Grew up on ships and wants to lift anything heavy.'],
    byeolttong: ['소원 빌 일이 있으면 언제든 부르래요.', 'Says to call any time you need a wish.'],
    goyo: ['말수가 적어요. 숨 한 번에 모두가 차분해져요.', 'Few words. One breath and everyone calms down.'],
    bandi: ['밤길 안내가 특기. 어두울수록 신나요.', 'Best guide at night. The darker, the happier.'],
    neoul: ['물결처럼 왔다 갔다. 적의 박자를 흐트러뜨려요.', 'Comes and goes like the tide, throwing foes off beat.'],
    ikki: ['어디에 앉든 그 자리가 폭신해져요.', 'Wherever they sit, the ground turns soft.'],
    hae: ['늘 한낮처럼 뜨거워요. 한 방이면 충분하대요.', 'Always as hot as noon. One blow is plenty, they say.'],
    yunseul: ['물 위 반짝임을 모아 거울을 만들어요.', 'Makes mirrors out of the sparkles on water.'],
    gureum: ['바람 따라 흘러왔어요. 모두의 발걸음이 가벼워져요.', 'Drifted in on the wind. Everyone walks lighter.'],
    bawi: ['움직이면 땅이 울려요. 낮잠도 아주 길어요.', 'The ground shakes when they move. Naps are very long.'],
    byeori: ['칼날처럼 말도 짧아요. 끝맺음이 깔끔해요.', 'Words as short as the blade. Always a clean finish.']
  };
  // hat: a little head piece so everyone reads differently at a glance; size: body scale
  var LOOKS = {
    bori: ['helm', 1.08], doto: ['acorn', 0.95], saebyeok: ['feather', 0.96], morae: ['sunhat', 1], sol: ['leaf', 1], noeul: ['ribbon', 1],
    pado: ['bandana', 1.02], siru: ['beanie', 1], danbi: ['drop', 0.97], musoe: ['horns', 1.1], byeolttong: ['comet', 0.92], goyo: ['band', 1],
    bandi: ['antenna', 0.93], neoul: ['shell', 1], ikki: ['moss', 1.04], hae: ['crest', 1.03], yunseul: ['pearl', 0.98], gureum: ['cloud', 1],
    bawi: ['rock', 1.18], byeori: ['tail', 1]
  };
  HEROES.forEach(function (h) { h.sig = SIGS[h.id]; h.quirk = QUIRKS[h.id][0]; h.quirkEn = QUIRKS[h.id][1]; h.hat = LOOKS[h.id][0]; h.size = LOOKS[h.id][1]; });

  // shape: blob | shroom | flyer | biped | beast | crab | eye. back: hits the back row. hp/atk are multipliers.
  var MOBS = {
    jelly:   { name: '이슬 방울', en: 'Dewdrop', shape: 'blob', c: '#7cc6d6', hp: 0.8, atk: 0.8, spd: 1.6 },
    shroom:  { name: '버섯 꼬마', en: 'Mushkid', shape: 'shroom', c: '#d9694f', hp: 1.0, atk: 1.0, spd: 1.7 },
    moth:    { name: '밤나방', en: 'Night Moth', shape: 'flyer', c: '#9b86c2', hp: 0.6, atk: 0.9, spd: 1.3, back: true },
    turtle:  { name: '이끼 등 거북', en: 'Mossback Turtle', shape: 'beast', c: '#5f8f4e', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    sprout:  { name: '들풀 도깨비', en: 'Grass Imp', shape: 'biped', c: '#7f9b4a', hp: 1.0, atk: 1.0, spd: 1.4 },
    hare:    { name: '바람 토끼', en: 'Gust Hare', shape: 'beast', c: '#c9b28d', hp: 0.7, atk: 1.1, spd: 1.1 },
    kite:    { name: '찢어진 연', en: 'Torn Kite', shape: 'flyer', c: '#e07a7a', hp: 0.7, atk: 1.0, spd: 1.4, back: true },
    scare:   { name: '허수아비 왕', en: 'Scarecrow King', shape: 'biped', c: '#c99a45', hp: 1.0, atk: 1.0, spd: 1.8, boss: true },
    bones:   { name: '소금 뼈', en: 'Salt Bones', shape: 'biped', c: '#e8e2d2', hp: 1.0, atk: 1.1, spd: 1.5 },
    crab:    { name: '동굴 게', en: 'Cave Crab', shape: 'crab', c: '#d86a4a', hp: 1.4, atk: 0.8, spd: 1.8 },
    gleam:   { name: '수정 벌레', en: 'Crystal Bug', shape: 'flyer', c: '#8fe0e0', hp: 0.7, atk: 1.0, spd: 1.3, back: true },
    queen:   { name: '소금 게 여왕', en: 'Salt Crab Queen', shape: 'crab', c: '#f0eadc', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    armor:   { name: '빈 갑옷', en: 'Empty Armor', shape: 'biped', c: '#8d96a3', hp: 1.5, atk: 0.9, spd: 1.8 },
    rat:     { name: '성 쥐', en: 'Castle Rat', shape: 'beast', c: '#8a7a6a', hp: 0.7, atk: 1.1, spd: 1.1 },
    candle:  { name: '촛불 요정', en: 'Candle Sprite', shape: 'eye', c: '#f6c65b', hp: 0.7, atk: 1.1, spd: 1.4, back: true },
    knight:  { name: '녹슨 기사', en: 'Rusty Knight', shape: 'biped', c: '#a0643a', hp: 1.0, atk: 1.0, spd: 1.7, boss: true },
    snowb:   { name: '눈덩이', en: 'Snowball', shape: 'blob', c: '#eef4fa', hp: 1.3, atk: 0.9, spd: 1.7 },
    wolf:    { name: '서리 늑대', en: 'Frost Wolf', shape: 'beast', c: '#aebccc', hp: 0.9, atk: 1.2, spd: 1.2 },
    owl:     { name: '눈 올빼미', en: 'Snow Owl', shape: 'flyer', c: '#d8dde6', hp: 0.7, atk: 1.1, spd: 1.3, back: true },
    giant:   { name: '서리 거인', en: 'Frost Giant', shape: 'biped', c: '#8fb7d8', hp: 1.0, atk: 1.0, spd: 2.0, boss: true },
    shade:   { name: '그림자', en: 'Shade', shape: 'biped', c: '#4a4560', hp: 1.0, atk: 1.2, spd: 1.4 },
    void:    { name: '빈 눈', en: 'Hollow Eye', shape: 'eye', c: '#8c6bd6', hp: 0.9, atk: 1.2, spd: 1.4, back: true },
    starcat: { name: '별 고양이', en: 'Star Cat', shape: 'beast', c: '#e8d6ff', hp: 0.9, atk: 1.2, spd: 1.1 },
    whale:   { name: '밤하늘 고래', en: 'Night Sky Whale', shape: 'blob', c: '#3b4f8f', hp: 1.0, atk: 1.0, spd: 2.0, boss: true },
    puffer:  { name: '복어 풍선', en: 'Puffer Pop', shape: 'blob', c: '#f2c45a', hp: 1.1, atk: 0.9, spd: 1.6 },
    eel:     { name: '줄무늬 장어', en: 'Stripe Eel', shape: 'beast', c: '#4f9c8c', hp: 0.8, atk: 1.2, spd: 1.1 },
    gull:    { name: '장난꾸러기 갈매기', en: 'Cheeky Gull', shape: 'flyer', c: '#f4f1ea', hp: 0.7, atk: 1.0, spd: 1.3, back: true },
    octo:    { name: '산호 문어', en: 'Coral Octopus', shape: 'blob', c: '#e2706a', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    scarab:  { name: '모래 풍뎅이', en: 'Sand Beetle', shape: 'crab', c: '#c98a3a', hp: 1.4, atk: 0.85, spd: 1.8 },
    cactus:  { name: '선인장 씨름꾼', en: 'Cactus Wrestler', shape: 'biped', c: '#6aa05a', hp: 1.2, atk: 1.0, spd: 1.6 },
    vulture: { name: '노을 독수리', en: 'Dusk Vulture', shape: 'flyer', c: '#9c6a4a', hp: 0.7, atk: 1.1, spd: 1.3, back: true },
    sphinx:  { name: '모래 사자', en: 'Dune Lion', shape: 'beast', c: '#e0b66a', hp: 1.0, atk: 1.0, spd: 1.9, boss: true },
    frog:    { name: '통통 개구리', en: 'Chubby Frog', shape: 'blob', c: '#7cbf5a', hp: 1.0, atk: 1.0, spd: 1.5 },
    wisp:    { name: '반딧불 정령', en: 'Glow Wisp', shape: 'eye', c: '#d9f07a', hp: 0.7, atk: 1.15, spd: 1.3, back: true },
    bogman:  { name: '진흙 덩어리', en: 'Mud Lump', shape: 'biped', c: '#6a5a3a', hp: 1.5, atk: 0.9, spd: 1.8 },
    toadking: { name: '두꺼비 왕', en: 'Toad King', shape: 'blob', c: '#5a8a3a', hp: 1.0, atk: 1.0, spd: 2.0, boss: true },
    cloudling: { name: '구름 아기', en: 'Cloudling', shape: 'blob', c: '#f3f6fb', hp: 1.0, atk: 1.0, spd: 1.5 },
    griffin: { name: '날개 사자', en: 'Wing Lion', shape: 'beast', c: '#d9b07a', hp: 1.0, atk: 1.2, spd: 1.2 },
    bell:    { name: '바람 종', en: 'Wind Bell', shape: 'eye', c: '#a8c8f0', hp: 0.8, atk: 1.15, spd: 1.4, back: true },
    stormdragon: { name: '폭풍 용', en: 'Storm Dragon', shape: 'flyer', c: '#6a7ad8', hp: 1.0, atk: 1.0, spd: 2.0, boss: true }
  };

  // REGIONS keeps its array order forever (the save counts kills per region by this index).
  // ORDER is the walking order: ten regions of ten stages each (stage 10 is the boss), then the endless path.
  var REGIONS = [
    { id: 'dew',   name: '이슬 숲',     en: 'Dew Woods',      sky: ['#cfe8d6', '#f2f6e4'], ground: '#7aa860', deco: 'trees', foes: ['jelly', 'shroom', 'moth'], boss: 'turtle' },
    { id: 'wind',  name: '바람 언덕',   en: 'Windy Hills',    sky: ['#cfe3f2', '#fbf3dc'], ground: '#a9b765', deco: 'hills', foes: ['sprout', 'hare', 'kite'], boss: 'scare' },
    { id: 'salt',  name: '소금 동굴',   en: 'Salt Caves',     sky: ['#3d4a5c', '#6c7c8c'], ground: '#8c8a7c', deco: 'cave', foes: ['bones', 'crab', 'gleam'], boss: 'queen' },
    { id: 'keep',  name: '잠든 성',     en: 'Sleepy Keep',    sky: ['#5b5170', '#b59fa8'], ground: '#7d7266', deco: 'castle', foes: ['armor', 'rat', 'candle'], boss: 'knight' },
    { id: 'frost', name: '눈꽃 봉우리', en: 'Snowflake Peaks', sky: ['#b8d3ea', '#eef5fb'], ground: '#e4edf3', deco: 'peaks', foes: ['snowb', 'wolf', 'owl'], boss: 'giant' },
    { id: 'rift',  name: '별빛 틈',     en: 'Starlight Rift', sky: ['#1d2140', '#463d74'], ground: '#3c3560', deco: 'stars', foes: ['shade', 'void', 'starcat'], boss: 'whale' },
    { id: 'path',  name: '끝없는 별길', en: 'Endless Starway', sky: ['#14182e', '#2e2a54'], ground: '#2f2a4c', deco: 'stars', foes: ['shade', 'void', 'starcat', 'wolf', 'armor', 'crab', 'puffer', 'cactus', 'wisp', 'griffin'], bosses: ['whale', 'stormdragon', 'octo', 'sphinx', 'toadking', 'giant'], boss: 'whale', endless: true },
    { id: 'reef',  name: '산호 바다',   en: 'Coral Shallows', sky: ['#bfe7ea', '#f4f0dc'], ground: '#e8d6a8', deco: 'sea', foes: ['puffer', 'eel', 'gull'], boss: 'octo' },
    { id: 'dune',  name: '노을 사막',   en: 'Sunset Dunes',   sky: ['#f3b27a', '#fbe2b6'], ground: '#e0b673', deco: 'dunes', foes: ['scarab', 'cactus', 'vulture'], boss: 'sphinx' },
    { id: 'mire',  name: '반딧불 늪',   en: 'Firefly Bog',    sky: ['#2c3a3a', '#55705a'], ground: '#4e5e3a', deco: 'mire', foes: ['frog', 'wisp', 'bogman'], boss: 'toadking' },
    { id: 'sky',   name: '구름 성',     en: 'Cloud Castle',   sky: ['#a8c4f0', '#fdf3e6'], ground: '#f2f2f6', deco: 'clouds', foes: ['cloudling', 'griffin', 'bell'], boss: 'stormdragon' }
  ];
  var ORDER = ['dew', 'wind', 'salt', 'keep', 'frost', 'rift', 'reef', 'dune', 'mire', 'sky'];
  var ENDLESS = 'path';

  // party synergies, checked from the 4 or 5 companions in the party
  var SYN = [
    { id: 'forest', name: '숲의 걸음', en: 'Forest Stride', kind: 'origin', k: 'forest', lv: [2, 3], desc: ['공격 속도 +10%', '공격 속도 +20%'], descEn: ['+10% attack speed', '+20% attack speed'], v: [{ haste: 0.1 }, { haste: 0.2 }] },
    { id: 'mountain', name: '산의 뿌리', en: 'Mountain Roots', kind: 'origin', k: 'mountain', lv: [2, 3], desc: ['받는 피해 -10%', '받는 피해 -20%'], descEn: ['10% less damage taken', '20% less damage taken'], v: [{ dmgTaken: -0.1 }, { dmgTaken: -0.2 }] },
    { id: 'harbor', name: '항구의 셈', en: 'Harbor Sums', kind: 'origin', k: 'harbor', lv: [2, 3], desc: ['금화 +15%', '금화 +30%'], descEn: ['+15% gold', '+30% gold'], v: [{ gold: 0.15 }, { gold: 0.3 }] },
    { id: 'star', name: '별의 노래', en: 'Star Song', kind: 'origin', k: 'star', lv: [2, 3], desc: ['기술 대기 -15%', '기술 대기 -30%'], descEn: ['Skills 15% faster', 'Skills 30% faster'], v: [{ cd: 0.15 }, { cd: 0.3 }] },
    { id: 'wall', name: '든든한 앞뒤', en: 'Front and Back', kind: 'pair', k: ['tank', 'healer'], desc: ['방패의 체력 +25%'], descEn: ['Guards get +25% health'], v: [{ tankHp: 0.25 }] },
    { id: 'blades', name: '쌍검', en: 'Twin Blades', kind: 'twice', k: 'warrior', desc: ['치명타 확률 +10%'], descEn: ['+10% critical chance'], v: [{ crit: 0.1 }] },
    { id: 'volley', name: '멀리서 함께', en: 'Volley', kind: 'pair', k: ['ranger', 'mage'], desc: ['궁수·마법사 피해 +15%'], descEn: ['Archers and mages +15% damage'], v: [{ rangedDmg: 0.15 }] },
    { id: 'mixed', name: '고른 원정대', en: 'Well Rounded', kind: 'distinct', k: 4, desc: ['역할이 4가지 이상이면 모든 피해·체력 +8%'], descEn: ['4+ different roles: +8% damage and health'], v: [{ allPct: 0.08 }] },
    { id: 'duo_neighbors', name: '오랜 이웃', en: 'Old Neighbors', kind: 'duo', k: ['bori', 'doto'], desc: ['모든 피해·체력 +6%'], descEn: ['+6% damage and health'], v: [{ allPct: 0.06 }] },
    { id: 'duo_dawn', name: '밤과 새벽', en: 'Night and Dawn', kind: 'duo', k: ['saebyeok', 'bandi'], desc: ['치명타 확률 +10%'], descEn: ['+10% critical chance'], v: [{ crit: 0.1 }] },
    { id: 'duo_beach', name: '바닷가 소풍', en: 'Seaside Picnic', kind: 'duo', k: ['morae', 'pado'], desc: ['금화 +20%'], descEn: ['+20% gold'], v: [{ gold: 0.2 }] },
    { id: 'duo_sky', name: '하늘 끝', en: 'Edge of the Sky', kind: 'duo', k: ['noeul', 'hae'], desc: ['기술 피해 +30%'], descEn: ['+30% skill damage'], v: [{ skillDmg: 0.3 }] },
    { id: 'duo_song', name: '같은 노래', en: 'Same Song', kind: 'duo', k: ['sol', 'goyo'], desc: ['기술 대기 -15%'], descEn: ['Skills 15% faster'], v: [{ cd: 0.15 }] },
    { id: 'duo_hills', name: '산 사람들', en: 'Hill Folk', kind: 'duo', k: ['siru', 'bawi'], desc: ['받는 피해 -10%'], descEn: ['10% less damage taken'], v: [{ dmgTaken: -0.1 }] },
    { id: 'duo_cloud', name: '비구름', en: 'Raincloud', kind: 'duo', k: ['danbi', 'gureum'], desc: ['치유량 +25%'], descEn: ['+25% healing'], v: [{ heal: 0.25 }] },
    { id: 'duo_grove', name: '녹슨 숲', en: 'Rusty Grove', kind: 'duo', k: ['musoe', 'ikki'], desc: ['모두 매초 체력 0.5% 회복'], descEn: ['Everyone heals 0.5% a second'], v: [{ regenAll: 0.005 }] },
    { id: 'duo_comet', name: '별똥 물결', en: 'Comet Swell', kind: 'duo', k: ['byeolttong', 'neoul'], desc: ['궁수·마법사 피해 +20%'], descEn: ['Archers and mages +20% damage'], v: [{ rangedDmg: 0.2 }] },
    { id: 'duo_shine', name: '빛나는 칼날', en: 'Shining Edge', kind: 'duo', k: ['yunseul', 'byeori'], desc: ['공격 +15%'], descEn: ['+15% attack'], v: [{ atkPct: 0.15 }] }
  ];

  // Bought with embers. Every upgrade except the two features goes on forever: each level costs a little more,
  // and every 5th level gives an extra jump. Effects and costs live in engine.js (campEffect, campCost).
  var CAMP = [
    { id: 'purse',   name: '금화 주머니', en: 'Coin Pouch', base: 2, grow: 1.4 },
    { id: 'drill',   name: '훈련장',     en: 'Training Yard', base: 2, grow: 1.45 },
    { id: 'fire',    name: '모닥불',     en: 'Campfire', base: 3, grow: 1.45 },
    { id: 'lantern', name: '길잡이 등불', en: 'Guide Lantern', base: 5, grow: 1.5 },
    { id: 'cart',    name: '짐수레',     en: 'Supply Cart', base: 2, grow: 1.5 },
    { id: 'luck',    name: '네잎 부적',   en: 'Clover Charm', base: 4, grow: 1.45 },
    { id: 'tutor',   name: '훈련 교관',   en: 'Coach', base: 4, feature: true },
    { id: 'seat',    name: '다섯째 자리', en: 'Fifth Seat', base: 15, feature: true }
  ];

  var DAILY_RULES = [
    { id: 'fire',  name: '불꽃의 날', en: 'Day of Flames', desc: '기술 피해 +50%', descEn: '+50% skill damage', m: { skillDmg: 0.5 } },
    { id: 'giant', name: '거인의 날', en: 'Day of Giants', desc: '적이 하나씩, 대신 체력 3배', descEn: 'One foe at a time, with 3× health', m: { single: 1, foeHp: 2 } },
    { id: 'swift', name: '바람의 날', en: 'Day of Wind', desc: '모두 1.5배 빠르게', descEn: 'Everyone moves 1.5× faster', m: { swift: 0.5 } },
    { id: 'gold',  name: '황금의 날', en: 'Day of Gold', desc: '금화 2배, 적 체력 +30%', descEn: '2× gold, foes +30% health', m: { gold: 1, foeHp: 0.3 } },
    { id: 'mist',  name: '안개의 날', en: 'Day of Mist', desc: '적 공격 -25%, 치유 -40%', descEn: 'Foes -25% attack, healing -40%', m: { foeAtk: -0.25, heal: -0.4 } },
    { id: 'echo',  name: '메아리의 날', en: 'Day of Echoes', desc: '기술 대기 -40%', descEn: 'Skills 40% faster', m: { cd: 0.4 } }
  ];

  var RARITY = [
    { name: '평범한', en: 'Plain', c: '#9aa0a6', m: 1 },
    { name: '튼튼한', en: 'Sturdy', c: '#5fae5a', m: 1.3 },
    { name: '빛나는', en: 'Shining', c: '#4b8bd6', m: 1.7 },
    { name: '영웅의', en: 'Heroic', c: '#a35fd0', m: 2.2 },
    { name: '전설의', en: 'Legendary', c: '#e09a2b', m: 3 }
  ];
  var SLOTS = { w: { name: '무기', en: 'Weapon' }, a: { name: '갑옷', en: 'Armor' }, c: { name: '부적', en: 'Charm' } };
  var MATERIALS = [
    { name: '참나무', en: 'Oak' }, { name: '구리', en: 'Copper' }, { name: '바람돌', en: 'Windstone' }, { name: '소금 수정', en: 'Salt Crystal' },
    { name: '은', en: 'Silver' }, { name: '서리 쇠', en: 'Frost Iron' }, { name: '별가루', en: 'Stardust' }, { name: '산호', en: 'Coral' },
    { name: '노을 금', en: 'Sunset Gold' }, { name: '반딧불 유리', en: 'Glowglass' }, { name: '구름 비단', en: 'Cloudsilk' }, { name: '새벽빛', en: 'Daybreak' }
  ];
  var CHARMS = {
    crit:  { name: '날카로움', en: 'Keen', per: 0.03, desc: '치명타', descEn: 'Crit' },
    haste: { name: '재빠름', en: 'Swift', per: 0.035, desc: '공격 속도', descEn: 'Speed' },
    heal:  { name: '따뜻함', en: 'Warm', per: 0.07, desc: '치유', descEn: 'Healing' },
    hpPct: { name: '단단함', en: 'Sturdy', per: 0.05, desc: '체력', descEn: 'Health' },
    gold:  { name: '반짝임', en: 'Glitter', per: 0.05, desc: '금화', descEn: 'Gold' }
  };
  var CHARM_IDS = ['crit', 'haste', 'heal', 'hpPct', 'gold'];
  var CHARM_PREF = { tank: 'hpPct', warrior: 'crit', ranger: 'haste', mage: 'crit', healer: 'heal', bard: 'haste' };

  // records: each gives embers once and +2% power for good. stat 'best' counts stages (101+ is the Starway).
  var ACH = [
    { id: 'k100', name: '첫 백 마리', en: 'First Hundred', desc: '적 100마리 물리치기', descEn: 'Defeat 100 foes', stat: 'kills', need: 100, e: 2 },
    { id: 'k1000', name: '천 번의 승리', en: 'A Thousand Wins', desc: '적 1,000마리 물리치기', descEn: 'Defeat 1,000 foes', stat: 'kills', need: 1000, e: 4 },
    { id: 'k10000', name: '전설의 원정대', en: 'Legendary Company', desc: '적 10,000마리 물리치기', descEn: 'Defeat 10,000 foes', stat: 'kills', need: 10000, e: 8 },
    { id: 'k100000', name: '끝없는 행진', en: 'Endless March', desc: '적 100,000마리 물리치기', descEn: 'Defeat 100,000 foes', stat: 'kills', need: 100000, e: 12 },
    { id: 'k1m', name: '백만 대군', en: 'A Million Down', desc: '적 1,000,000마리 물리치기', descEn: 'Defeat 1,000,000 foes', stat: 'kills', need: 1000000, e: 20 },
    { id: 'b1', name: '첫 우두머리', en: 'First Boss', desc: '우두머리 1번 물리치기', descEn: 'Beat a boss', stat: 'bosses', need: 1, e: 2 },
    { id: 'b25', name: '우두머리 사냥꾼', en: 'Boss Hunter', desc: '우두머리 25번 물리치기', descEn: 'Beat 25 bosses', stat: 'bosses', need: 25, e: 5 },
    { id: 'b250', name: '우두머리 수집가', en: 'Boss Collector', desc: '우두머리 250번 물리치기', descEn: 'Beat 250 bosses', stat: 'bosses', need: 250, e: 10 },
    { id: 'h6', name: '모닥불 가족', en: 'Campfire Family', desc: '동료 6명 만나기', descEn: 'Meet 6 companions', stat: 'heroes', need: 6, e: 3 },
    { id: 'h12', name: '큰 원정대', en: 'Big Company', desc: '동료 12명 만나기', descEn: 'Meet 12 companions', stat: 'heroes', need: 12, e: 5 },
    { id: 'h16', name: '모두 모였어요', en: 'All Together', desc: '동료 16명 만나기', descEn: 'Meet 16 companions', stat: 'heroes', need: 16, e: 8 },
    { id: 'h20', name: '스무 명의 노래', en: 'Song of Twenty', desc: '동료 20명 모두 만나기', descEn: 'Meet all 20 companions', stat: 'heroes', need: 20, e: 12 },
    { id: 'r3', name: '빛나는 발견', en: 'Shiny Find', desc: '빛나는 장비 얻기', descEn: 'Find shining gear', stat: 'rare', need: 2, e: 2 },
    { id: 'r5', name: '전설을 손에', en: 'Legend in Hand', desc: '전설의 장비 얻기', descEn: 'Find legendary gear', stat: 'rare', need: 4, e: 6 },
    { id: 'd1', name: '오늘의 손님', en: 'Guest of the Day', desc: '오늘의 던전 끝까지 가기', descEn: 'Finish a daily dungeon', stat: 'dailies', need: 1, e: 2 },
    { id: 'd7', name: '단골 모험가', en: 'Regular', desc: '오늘의 던전 7번 끝까지 가기 (아무 날이나)', descEn: 'Finish 7 daily dungeons (any days)', stat: 'dailies', need: 7, e: 5 },
    { id: 'd30', name: '동네 전설', en: 'Local Legend', desc: '오늘의 던전 30번 끝까지 가기', descEn: 'Finish 30 daily dungeons', stat: 'dailies', need: 30, e: 10 },
    { id: 'lv50', name: '든든한 성장', en: 'Growing Strong', desc: '동료 한 명을 50레벨까지', descEn: 'Raise a companion to level 50', stat: 'maxLv', need: 50, e: 3 },
    { id: 'lv100', name: '백 레벨', en: 'Level 100', desc: '동료 한 명을 100레벨까지', descEn: 'Raise a companion to level 100', stat: 'maxLv', need: 100, e: 6 },
    { id: 'lv250', name: '하늘 높이', en: 'Sky High', desc: '동료 한 명을 250레벨까지', descEn: 'Raise a companion to level 250', stat: 'maxLv', need: 250, e: 12 },
    { id: 'f50', name: '절반의 길', en: 'Halfway', desc: '50단계 지나기', descEn: 'Clear stage 50', stat: 'best', need: 50, e: 4 },
    { id: 'f61', name: '별길에 서다', en: 'Onto the Starway', desc: '100단계를 지나 끝없는 별길에 들어서기', descEn: 'Clear stage 100 and step onto the Endless Starway', stat: 'best', need: 100, e: 8 },
    { id: 'f150', name: '별길 50걸음', en: 'Fifty Starsteps', desc: '끝없는 별길 50층 지나기', descEn: 'Clear Starway floor 50', stat: 'best', need: 150, e: 12 },
    { id: 'f300', name: '별 너머', en: 'Beyond the Stars', desc: '끝없는 별길 200층 지나기', descEn: 'Clear Starway floor 200', stat: 'best', need: 300, e: 20 },
    { id: 'ret1', name: '첫 귀환', en: 'First Homecoming', desc: '원정대를 집으로 한 번 보내기', descEn: 'Send the company home once', stat: 'returns', need: 1, e: 4 },
    { id: 'ret10', name: '오래된 길', en: 'Well-Worn Road', desc: '귀환 10번', descEn: 'Go home 10 times', stat: 'returns', need: 10, e: 10 },
    { id: 'st100', name: '별빛 주머니', en: 'Pocket of Starlight', desc: '별빛 100개 모으기', descEn: 'Gather 100 starlight', stat: 'star', need: 100, e: 8 },
    { id: 'st1000', name: '은하수', en: 'Milky Way', desc: '별빛 1,000개 모으기', descEn: 'Gather 1,000 starlight', stat: 'star', need: 1000, e: 16 }
  ];

  var api = { ROLES: ROLES, ROLE_IDS: ROLE_IDS, ORIGINS: ORIGINS, TIERM: TIERM, HEROES: HEROES, MOBS: MOBS, REGIONS: REGIONS, ORDER: ORDER, ENDLESS: ENDLESS,
    SYN: SYN, CAMP: CAMP, DAILY_RULES: DAILY_RULES, RARITY: RARITY, SLOTS: SLOTS, MATERIALS: MATERIALS, CHARMS: CHARMS, CHARM_IDS: CHARM_IDS, CHARM_PREF: CHARM_PREF, ACH: ACH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAD = api;
})(this);
