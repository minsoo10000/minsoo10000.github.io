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

  // Fused companions (2.7). Two friends of a pair fuse into a third one who fights in a way neither of them could.
  // Both friends stay. of: the pair, need: stages each has cleared with the company, pieces: memory pieces of either one.
  // They live outside HEROES on purpose: the twenty friends you meet stay twenty, and skill melting never touches a fused one.
  var MIXES = [
    { id: 'mix_oak', of: ['bori', 'doto'], syn: 'duo_neighbors', need: 25, pieces: 0, name: '참나무 기사', en: 'Oak Knight', role: 'tank', origin: 'forest', c: ['#7a4a2a', '#4f8a4a'], p: { dmgTaken: -0.15, crit: 0.1 }, pd: '받는 피해 -15%, 치명타 +10%', pdEn: 'Takes 15% less damage, +10% critical chance',
      sig: { k: 'oakwall', cd: 13, name: '참나무 성벽', en: 'Oak Rampart', desc: '{a}초 동안 혼자 다 막고, 받은 피해의 {b}%를 모아 한꺼번에 터뜨려요', descEn: 'Takes every blow for {a} s, then bursts {b}% of it back at all foes' }, quirk: ['보리의 어깨에 도토의 성질. 참았다가 한 번에 갚아요.', 'Barley\'s shoulders, Acorn\'s temper. Holds it in, then pays it all back.'], hat: 'oakcrown', size: 1.14, tune: [0, 3, 5, 7, 5, 9] },
    { id: 'mix_tide', of: ['morae', 'pado'], syn: 'duo_beach', need: 40, pieces: 1, name: '보물 선장', en: 'Treasure Captain', role: 'warrior', origin: 'harbor', c: ['#e2b866', '#2f5f8f'], p: { auraGold: 0.25, hpPct: 0.15 }, pd: '얻는 금화 +25%, 체력 +15%', pdEn: 'Party +25% gold, +15% health',
      sig: { k: 'treasure', cd: 11, name: '보물선 돌격', en: 'Treasure Ship', desc: '배가 모든 적을 들이받고, 맞은 적마다 금화를 {a}배로 쏟아요', descEn: 'A ship rams every foe, and each one spills {a}× its gold' }, quirk: ['간식도 보물도 넉넉히. 배는 어디서든 나타나요.', 'Plenty of snacks and treasure. The ship turns up anywhere.'], hat: 'tricorn', size: 1.1, tune: [4, 4, 7, 9, 7, 9] },
    { id: 'mix_dawn', of: ['saebyeok', 'bandi'], syn: 'duo_dawn', need: 50, pieces: 2, name: '여명 사냥꾼', en: 'Daybreak Hunter', role: 'ranger', origin: 'star', c: ['#2f2c55', '#f0c860'], p: { haste: 0.2, crit: 0.2 }, pd: '공격 속도 +20%, 치명타 +20%', pdEn: '+20% attack speed, +20% critical chance',
      sig: { k: 'daybreak', cd: 11, name: '첫 햇살 신호', en: 'First Light', desc: '모두가 그 자리에서 치명타로 {a}번씩 함께 쏘고 쳐요', descEn: 'The whole party strikes together {a} times, every hit critical' }, quirk: ['밤길도 새벽도 다 아는 길. 신호 한 번이면 모두 움직여요.', 'Knows the road by night and dawn. One signal and everyone moves.'], hat: 'wingcap', size: 1.04, tune: [2, 5, 7, 9, 9, 9] },
    { id: 'mix_song', of: ['sol', 'goyo'], syn: 'duo_song', need: 60, pieces: 3, name: '숲의 지휘자', en: 'Forest Maestro', role: 'bard', origin: 'forest', c: ['#4b3a5c', '#c98a3a'], p: { auraAtk: 0.12, auraCd: 0.15 }, pd: '모두 공격 +12%, 기술 대기 -15%', pdEn: 'Party +12% attack, skills 15% faster',
      sig: { k: 'encore', cd: 19, name: '앙코르', en: 'Encore', desc: '다른 동료 모두가 자기 기술을 곧바로 한 번 더 써요. 공격 +{a}%', descEn: 'Everyone else uses their own skill once more, right away. +{a}% attack' }, quirk: ['노래와 고요를 다 알아요. 손짓 하나에 모두가 다시 빛나요.', 'Knows both song and silence. One gesture and everyone shines again.'], hat: 'antlers', size: 1.05, tune: [3, 5, 7, 5, 7, 9] },
    { id: 'mix_star', of: ['byeolttong', 'neoul'], syn: 'duo_comet', need: 80, pieces: 4, name: '은하 물결', en: 'Galaxy Tide', role: 'mage', origin: 'star', c: ['#2a2f6a', '#5cc3c9'], p: { echo: 0.3, auraSlow: 0.1 }, pd: '공격이 30% 확률로 한 번 더, 적 공격 속도 -10%', pdEn: '30% chance to attack twice, foes attack 10% slower',
      sig: { k: 'galaxy', cd: 14, name: '멈춘 밤하늘', en: 'Stopped Sky', desc: '{a}초 동안 적의 시간을 멈추고 별 {b}개를 떨어뜨려요 (보스는 절반)', descEn: 'Stops time for foes for {a} s and drops {b} stars (bosses half)' }, quirk: ['파도처럼 밀려와 별처럼 떨어져요. 그동안은 모두 조용해요.', 'Rolls in like a tide, falls like stars. Everything goes quiet.'], hat: 'orbit', size: 1.04, tune: [9, 7, 5, 9, 7, 9] },
    { id: 'mix_sun', of: ['noeul', 'hae'], syn: 'duo_sky', need: 80, pieces: 4, name: '태양 마녀', en: 'Sun Witch', role: 'mage', origin: 'star', c: ['#7d2f5a', '#f0a23a'], p: { skillDmg: 0.4, atkPct: 0.2 }, pd: '기술 피해 +40%, 공격 +20%', pdEn: '+40% skill damage, +20% attack',
      sig: { k: 'solar', cd: 14, name: '작은 태양', en: 'Little Sun', desc: '{a}초 동안 해가 떠서 매초 모든 적을 태우고, 질 때 크게 터져요 (위력 ×{p})', descEn: 'A sun rises for {a} s, burning every foe each second, then bursts (power ×{p})' }, quirk: ['해 질 녘과 한낮이 한 몸에. 늘 조금 뜨거워요.', 'Dusk and noon in one. Always a little too warm.'], hat: 'sunhat2', size: 1.05, tune: [0, 4, 7, 9, 7, 9] },
    { id: 'mix_moss', of: ['musoe', 'ikki'], syn: 'duo_grove', need: 100, pieces: 5, name: '이끼 거인', en: 'Moss Giant', role: 'tank', origin: 'forest', c: ['#4a5a4a', '#6a8a5a'], p: { hpPct: 0.35, regen: 0.012 }, pd: '체력 +35%, 매초 체력 회복', pdEn: '+35% health, heals every second',
      sig: { k: 'golem', cd: 16, name: '거인의 잠꼬대', en: 'Giant Stirs', desc: '{a}초 동안 거대해져서 모든 적을 후려치고 매초 체력 {b}% 회복', descEn: 'Grows huge for {a} s, smashes every foe and heals {b}% a second' }, quirk: ['평소엔 졸아요. 일어나면 산이 하나 더 생겨요.', 'Dozes most of the time. When it wakes there is one more hill.'], hat: 'mossrock', size: 1.2, tune: [0, 0, 2, 3, 5, 7] },
    { id: 'mix_echo', of: ['siru', 'bawi'], syn: 'duo_hills', need: 100, pieces: 5, name: '산울림 사냥꾼', en: 'Echo Ranger', role: 'ranger', origin: 'mountain', c: ['#5a5048', '#b58a4a'], p: { execute: 0.3, dmgTaken: -0.15 }, pd: '체력 절반 아래 적에게 +30%, 받는 피해 -15%', pdEn: '+30% to foes under half health, takes 15% less damage',
      sig: { k: 'avalanche', cd: 13, name: '산사태', en: 'Landslide', desc: '바위가 쏟아져 모든 적을 {a}초 묶고, 묶인 적은 두 배로 아파요 (보스는 시간 절반)', descEn: 'Boulders pin every foe for {a} s; pinned foes take double damage (bosses half as long)' }, quirk: ['화살 하나에 산이 대답해요.', 'Shoot one arrow and the mountain answers.'], hat: 'stonehood', size: 1.12, tune: [2, 0, 3, 0, 5, 7] },
    { id: 'mix_rain', of: ['danbi', 'gureum'], syn: 'duo_cloud', need: 100, pieces: 5, name: '무지개 구름', en: 'Rainbow Cloud', role: 'healer', origin: 'star', c: ['#9cc6e8', '#f0b8d0'], p: { heal: 0.4, revive: 0.7 }, pd: '치유량 +40%, 층마다 한 번 동료를 일으켜요', pdEn: '+40% healing, once a stage brings a friend back',
      sig: { k: 'rainbow', cd: 15, name: '비 갠 뒤 무지개', en: 'After the Rain', desc: '쓰러진 동료를 모두 일으키고, {a}초 동안 아무도 쓰러지지 않아요', descEn: 'Lifts every fallen friend, and for {a} s nobody can fall' }, quirk: ['비가 와도 괜찮아요. 곧 무지개가 뜨니까요.', 'Rain is fine. A rainbow always follows.'], hat: 'rainbow', size: 1.03, tune: [4, 5, 7, 8, 9, 9] },
    { id: 'mix_edge', of: ['yunseul', 'byeori'], syn: 'duo_shine', need: 120, pieces: 6, name: '거울 검객', en: 'Mirror Blade', role: 'warrior', origin: 'harbor', c: ['#b8d8e8', '#4a6a9a'], p: { atkPct: 0.25, crit: 0.15, cmul: 0.5 }, pd: '공격 +25%, 치명타 +15%, 치명 피해 2.5배', pdEn: '+25% attack, +15% critical chance, critical hits deal 2.5×',
      sig: { k: 'mirrorblade', cd: 14, name: '세 개의 그림자', en: 'Three Shadows', desc: '{a}초 동안 분신 둘이 나와 함께 베어요 (분신 위력 {b}%)', descEn: 'For {a} s two mirror selves strike alongside (each at {b}%)' }, quirk: ['어느 쪽이 진짜인지 본인도 가끔 헷갈려요.', 'Sometimes even they forget which one is real.'], hat: 'mirrormask', size: 1.04, tune: [7, 9, 7, 9, 5, 9] }
  ];
  MIXES.forEach(function (h) { h.mix = h.of; h.tier = 4; h.meet = { t: 'mix' }; h.quirkEn = h.quirk[1]; h.quirk = h.quirk[0]; });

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
  // ORDER is the walking order: the original ten regions of ten stages each; the great expeditions follow.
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

  // Tactical reactions are transient battle state, not permanent stat multipliers.
  var TACTICS = [
    { id: 'shelter', roles: ['tank', 'healer'], name: '치유의 엄호', en: 'Sheltering Heal', desc: '치유사 스킬을 쓰면 가장 다친 살아 있는 수호자에게 2초 보호막. 수호자가 쓰러지면 발동하지 않아요.', descEn: 'A healer skill shields the most injured living guard for 2 s. A fallen guard cannot receive it.' },
    { id: 'sight', roles: ['ranger', 'mage'], name: '별빛 조준', en: 'Starlit Aim', desc: '마법사 스킬 뒤 앞줄 적에게 4초 조준. 다음 궁수 기본 공격이 그 적을 겨냥하고 피해 +20%, 한 번만 발동해요.', descEn: 'A mage skill exposes the front foe for 4 s. The next archer basic attack targets it for +20% damage, once.' },
    { id: 'tempo', roles: ['warrior', 'bard'], name: '진군의 박자', en: 'Marching Beat', desc: '악사 스킬을 쓰면 살아 있는 전사의 다음 기본 공격이 0.35초 빨라져요. 공격을 추가로 만들지는 않아요.', descEn: 'A bard skill advances living fighters’ next basic attack by 0.35 s. It does not create an extra attack.' }
  ];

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
    { name: '전설의', en: 'Legendary', c: '#e09a2b', m: 3 },
    { id: 'mythic', name: '신화의', en: 'Mythic', c: '#f17398', m: 3.8, at: 201 },
    { id: 'ancient', name: '태고의', en: 'Ancient', c: '#52c9bc', m: 4.8, at: 501 },
    { id: 'celestial', name: '천상의', en: 'Celestial', c: '#c0b5ff', m: 6, at: 801 }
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

  // records: each gives embers once and +2% power for good. stat 'best' counts absolute stages; the Endless Starway begins after 1000.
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
    { id: 'f61', name: '별길에 서다', en: 'Onto the Starway', desc: '100단계를 지나 아홉 대원정 열기', descEn: 'Clear stage 100 and open the nine great expeditions', stat: 'best', need: 100, e: 8 },
    { id: 'f150', name: '별길 50걸음', en: 'Fifty Starsteps', desc: '절대 150단계 지나기', descEn: 'Clear absolute stage 150', stat: 'best', need: 150, e: 12 },
    { id: 'f300', name: '별 너머', en: 'Beyond the Stars', desc: '절대 300단계 지나기', descEn: 'Clear absolute stage 300', stat: 'best', need: 300, e: 20 },
    { id: 'ret1', name: '첫 귀환', en: 'First Homecoming', desc: '원정대를 집으로 한 번 보내기', descEn: 'Send the company home once', stat: 'returns', need: 1, e: 4 },
    { id: 'ret10', name: '오래된 길', en: 'Well-Worn Road', desc: '귀환 10번', descEn: 'Go home 10 times', stat: 'returns', need: 10, e: 10 },
    { id: 'st100', name: '별빛 주머니', en: 'Pocket of Starlight', desc: '별빛 100개 모으기', descEn: 'Gather 100 starlight', stat: 'star', need: 100, e: 8 },
    { id: 'st1000', name: '은하수', en: 'Milky Way', desc: '별빛 1,000개 모으기', descEn: 'Gather 1,000 starlight', stat: 'star', need: 1000, e: 16 }
  ];


  // ---------------------------------------------------------------- 2.2: the weekly rule, seasons, night, outfits, bonds
  // One rule a week, picked from the date alone (weeks start on Monday). m: same keys as the daily rules, plus
  // chest (more chests), star (more starlight from going home), bossHp, away (hours of full-speed time away), bond.
  var WEEKLY = [
    { id: 'gold',  name: '황금 주간', en: 'Golden Week', desc: '금화 +30%', descEn: '+30% gold', m: { gold: 0.3 } },
    { id: 'chest', name: '보물 주간', en: 'Treasure Week', desc: '상자가 두 배로 자주 나와요', descEn: 'Chests show up twice as often', m: { chest: 1 } },
    { id: 'breeze', name: '산들바람 주간', en: 'Breezy Week', desc: '모두 20% 빠르게', descEn: 'Everyone moves 20% faster', m: { swift: 0.2 } },
    { id: 'star',  name: '별빛 주간', en: 'Starlight Week', desc: '귀환하면 별빛 +30%', descEn: '+30% starlight from going home', m: { star: 0.3 } },
    { id: 'hunt',  name: '거인 사냥 주간', en: 'Giant Hunt Week', desc: '보스 체력 -25%', descEn: 'Bosses have 25% less health', m: { bossHp: -0.25 } },
    { id: 'ember', name: '모닥불 주간', en: 'Campfire Week', desc: '쉬는 동안 전속력 시간 +4시간', descEn: '+4 hours of full-speed time away', m: { away: 4 } },
    { id: 'spark', name: '불꽃 주간', en: 'Spark Week', desc: '기술 피해 +30%', descEn: '+30% skill damage', m: { skillDmg: 0.3 } },
    { id: 'bond',  name: '우정 주간', en: 'Friendship Week', desc: '인연이 두 배로 쌓여요', descEn: 'Bonds grow twice as fast', m: { bond: 1 } }
  ];
  // Seasons follow the calendar: winter is Dec-Feb, spring Mar-May, summer Jun-Aug, autumn Sep-Nov. Each season one
  // region (picked from the date) gets seasonal guests and a seasonal boss; beating that boss in season gives a badge.
  var SEASONS = {
    spring: { name: '봄', en: 'Spring', c: '#f4a6c0', tint: 'rgba(255,190,210,0.22)', fx: 'petal', mob: 'petal', boss: 'deer' },
    summer: { name: '여름', en: 'Summer', c: '#6fc7e0', tint: 'rgba(255,230,140,0.18)', fx: 'sun', mob: 'melon', boss: 'shower' },
    autumn: { name: '가을', en: 'Autumn', c: '#e08a3a', tint: 'rgba(230,140,60,0.22)', fx: 'leaf', mob: 'squirrel', boss: 'maple' },
    winter: { name: '겨울', en: 'Winter', c: '#a8c8f0', tint: 'rgba(220,235,255,0.3)', fx: 'snow', mob: 'snowkid', boss: 'owlking' }
  };
  var SEASON_MOBS = {
    petal:    { name: '꽃잎 정령', en: 'Petal Sprite', shape: 'blob', c: '#f6b8cc', hp: 0.9, atk: 1.0, spd: 1.5, season: 1 },
    deer:     { name: '벚꽃 사슴', en: 'Blossom Stag', shape: 'beast', c: '#f2c4d4', hp: 1.0, atk: 1.0, spd: 1.9, boss: true, season: 1 },
    melon:    { name: '수박 게', en: 'Melon Crab', shape: 'crab', c: '#6fbf5a', hp: 1.1, atk: 0.9, spd: 1.6, season: 1 },
    shower:   { name: '소나기 구름', en: 'Rain Shower', shape: 'blob', c: '#9fb4d0', hp: 1.0, atk: 1.0, spd: 1.9, boss: true, season: 1 },
    squirrel: { name: '도토리 다람쥐', en: 'Acorn Squirrel', shape: 'beast', c: '#b07a4a', hp: 0.9, atk: 1.1, spd: 1.2, season: 1 },
    maple:    { name: '단풍 허수아비', en: 'Maple Scarecrow', shape: 'biped', c: '#d9653a', hp: 1.0, atk: 1.0, spd: 1.8, boss: true, season: 1 },
    snowkid:  { name: '눈사람 꼬마', en: 'Snow Kid', shape: 'blob', c: '#f4f8fc', hp: 1.1, atk: 0.9, spd: 1.6, season: 1 },
    owlking:  { name: '겨울 부엉이', en: 'Winter Owl', shape: 'flyer', c: '#c8d4e8', hp: 1.0, atk: 1.0, spd: 1.9, boss: true, season: 1 }
  };
  for (var smk in SEASON_MOBS) MOBS[smk] = SEASON_MOBS[smk];
  // Starlight-only outfits: each opens after this many trips home, and any companion can wear any opened outfit.
  var OUTFITS = [
    { id: 'star',   name: '별빛 망토', en: 'Starlight Cloak', need: 2, c: '#3a4290', trim: '#ffe08a' },
    { id: 'moon',   name: '달빛 옷',   en: 'Moonlight Coat', need: 4, c: '#d8dcf0', trim: '#9aa8e0' },
    { id: 'aurora', name: '오로라 옷', en: 'Aurora Coat',    need: 6, c: '#4fc0a8', trim: '#c9a6ff' },
    { id: 'comet',  name: '혜성 옷',   en: 'Comet Coat',     need: 8, c: '#ff8a5a', trim: '#fff1b8' },
    { id: 'nebula', name: '성운 옷',   en: 'Nebula Coat',    need: 12, c: '#8a52c8', trim: '#ff9fc8' },
    { id: 'dawn',   name: '첫새벽 옷', en: 'First Light Coat', need: 20, c: '#ffd6a0', trim: '#ff8fb0' }
  ];
  // Bonds: stages cleared together. Each of the first three steps opens a short story; after that the bond keeps
  // climbing (x3 each step) and each step adds 2% to that companion.
  var BOND_AT = [30, 300, 3000];
  var BONDS = {
    bori: [['보리가 처음으로 먼저 말을 걸었어요. "오늘 길, 내가 앞에 설게."', 'Barley spoke first for once. "I\'ll walk in front today."'], ['보리의 방패 안쪽에는 원정대 모두의 이름이 새겨져 있어요.', 'Inside Barley\'s shield, everyone\'s name is carved.'], ['"지키는 건 무섭지 않아. 너희가 뒤에 있으니까." 보리가 웃었어요.', '"Guarding isn\'t scary. You\'re behind me," Barley smiled.']],
    doto: [['도토가 모은 도토리 하나를 슬쩍 건넸어요. 제일 반들반들한 걸로요.', 'Acorn slipped you an acorn. The shiniest one.'], ['도토의 주머니에는 지나온 지역마다 하나씩, 도토리가 열 개 넘게 있어요.', 'Acorn keeps one acorn from every region. The pouch is getting full.'], ['"다 모으면 숲을 하나 만들 거야. 우리 원정대 숲." 도토가 말했어요.', '"When I have enough, I\'ll plant a forest. Our company\'s forest," said Acorn.']],
    saebyeok: [['새벽이 해 뜨는 쪽을 가리켰어요. "저기까지 가 보자."', 'Dawn pointed east. "Let\'s go that far."'], ['새벽은 화살마다 작은 별을 그려 넣어요. 빗나간 적이 없대요.', 'Dawn draws a tiny star on every arrow. None has missed, Dawn says.'], ['아무도 깨지 않은 새벽, 새벽이 모닥불 옆에 담요를 하나 더 덮어 줬어요.', 'Before anyone woke, Dawn laid one more blanket by the fire.']],
    morae: [['모래가 돗자리 한쪽을 비워 뒀어요. 당신 자리래요.', 'Sandy left a spot on the picnic mat. Yours, Sandy says.'], ['모래의 간식 바구니는 바닥이 없는 것 같아요. 비결은 비밀이래요.', 'Sandy\'s snack basket never seems to run out. The trick is a secret.'], ['"바다에서 주운 조개야. 집에 가면 같이 걸어 두자." 모래가 말했어요.', '"A shell from the sea. Let\'s hang it up at home together," said Sandy.']],
    sol: [['솔이 새 노래를 지었어요. 가사에 당신 이름이 나와요.', 'Pine wrote a new song. Your name is in it.'], ['솔의 노래는 매번 조금씩 달라요. 오늘은 별길 이야기였어요.', 'Pine\'s song changes every time. Today it was about the Starway.'], ['"끝나지 않는 노래를 부르고 싶어. 우리 여행처럼." 솔이 말했어요.', '"I want a song that never ends. Like our trip," said Pine.']],
    noeul: [['노을이 해 질 녘 하늘을 한참 바라봤어요. 오늘은 분홍색이래요.', 'Glow watched the evening sky a long time. Pink today, Glow says.'], ['노을은 주문을 외우기 전에 꼭 숨을 한 번 고르고 웃어요.', 'Glow always takes a breath and smiles before a spell.'], ['"하늘 색을 다 모으면 너한테 하나씩 보여 줄게." 노을이 약속했어요.', '"Once I\'ve seen every sky color, I\'ll show you each one," Glow promised.']],
    pado: [['파도가 반짝이는 단추를 주워 와서 자랑했어요.', 'Wave found a shiny button and showed it off.'], ['파도는 금화를 세다가 늘 하나를 원정대 몫으로 따로 둬요.', 'Counting gold, Wave always sets one coin aside for the company.'], ['"제일 반짝이는 건 결국 이 모닥불이더라." 파도가 말했어요.', '"Turns out the shiniest thing is this campfire," said Wave.']],
    siru: [['시루가 낮잠에서 깨 하품하며 손을 흔들었어요.', 'Clay woke from a nap, yawned and waved.'], ['시루는 느긋해 보여도 원정대 모두의 발소리를 구별해요.', 'Clay looks lazy, but knows everyone by their footsteps.'], ['"서두르지 않아도 돼. 우린 어차피 끝까지 갈 거니까." 시루가 말했어요.', '"No need to rush. We\'re going all the way anyway," said Clay.']],
    danbi: [['단비가 다친 곳 없냐고 조용히 물었어요.', 'Rain quietly asked if anyone was hurt.'], ['단비는 비 오는 날을 좋아해요. 다들 천막 안에 모이니까요.', 'Rain likes rainy days. Everyone gathers in the tent.'], ['"너희가 웃으면 나도 비가 그친 것 같아." 단비가 말했어요.', '"When you all laugh, it feels like the rain stopped," said Rain.']],
    musoe: [['무쇠가 짐수레를 혼자 번쩍 들어 올렸어요. 다들 박수를 쳤어요.', 'Iron lifted the whole cart alone. Everyone clapped.'], ['무쇠의 팔에는 배에서 생긴 밧줄 자국이 남아 있어요.', 'Iron\'s arms still show rope marks from the ship.'], ['"무거운 건 내가 들게. 너흰 가벼운 마음만 들어." 무쇠가 말했어요.', '"I\'ll carry the heavy things. You just carry light hearts," said Iron.']],
    byeolttong: [['별똥이 소원 하나를 빌어 줬어요. 내용은 비밀이에요.', 'Comet made a wish for you. What it was is a secret.'], ['별똥은 떨어지는 별을 셀 때마다 원정대 이름을 하나씩 붙여요.', 'Comet names each falling star after someone in the company.'], ['"내 소원은 벌써 이뤄졌어. 지금 여기 있잖아." 별똥이 말했어요.', '"My wish already came true. We\'re here, aren\'t we?" said Comet.']],
    goyo: [['고요가 아무 말 없이 따뜻한 차를 건넸어요.', 'Hush handed you warm tea without a word.'], ['고요가 숨을 한 번 쉬면 바람도 잠시 멈추는 것 같아요.', 'When Hush breathes out, even the wind seems to pause.'], ['"말은 적어도 다 듣고 있어." 고요가 처음으로 길게 말했어요.', '"I don\'t say much, but I hear everything," Hush said, a long sentence for once.']],
    bandi: [['반디가 어두운 길을 앞장서며 콧노래를 불렀어요.', 'Firefly led down the dark path, humming.'], ['반디는 밤마다 길 위에 작은 빛을 하나씩 남겨 둬요. 돌아올 때 보라고요.', 'Each night Firefly leaves a little light on the path, for the way back.'], ['"어두워도 괜찮아. 내가 빛날 테니까." 반디가 말했어요.', '"It\'s fine if it\'s dark. I\'ll glow," said Firefly.']],
    neoul: [['너울이 물수제비를 다섯 번이나 튀겼어요.', 'Swell skipped a stone five times.'], ['너울은 적의 박자를 듣고 춤추듯 피해요. 원정대 노래 박자도 다 외웠대요.', 'Swell dodges to the foes\' rhythm, and knows every company song by heart.'], ['"물결은 돌아와. 나도 늘 여기로 돌아올 거야." 너울이 말했어요.', '"Waves come back. I\'ll always come back here too," said Swell.']],
    ikki: [['이끼가 앉은 자리에 작은 꽃이 피었어요.', 'A tiny flower bloomed where Moss sat.'], ['이끼의 등은 폭신해서 다들 기대어 쉬어요. 이끼도 좋아해요.', 'Moss\'s back is soft, and everyone leans on it to rest. Moss likes that.'], ['"천천히 자라도 오래 가는 게 좋아." 이끼가 말했어요.', '"Growing slow but lasting long is best," said Moss.']],
    hae: [['해가 아침부터 기지개를 켜며 "오늘도 한 방!"이라고 외쳤어요.', 'Sunny stretched and shouted, "One big hit today!"'], ['해 옆에 있으면 추운 지역에서도 손이 따뜻해요.', 'Next to Sunny, your hands stay warm even in the snow.'], ['"내가 뜨거운 건 너희를 데우려고 그런 거야." 해가 말했어요.', '"I\'m this warm to keep you all warm," said Sunny.']],
    yunseul: [['윤슬이 물 위 반짝임으로 작은 거울을 만들어 줬어요.', 'Glimmer made you a little mirror from light on the water.'], ['윤슬의 거울에는 지나온 지역들이 차례로 비쳐요.', 'Glimmer\'s mirror shows every region you\'ve passed, one by one.'], ['"거울에 비친 우리, 처음보다 훨씬 많이 웃어." 윤슬이 말했어요.', '"In the mirror, we smile much more than at the start," said Glimmer.']],
    gureum: [['구름이 바람이 부는 쪽으로 손을 흔들었어요.', 'Cloud waved toward the wind.'], ['구름은 어디서 왔는지 몰라도, 어디로 갈지는 원정대랑 정했대요.', 'Cloud doesn\'t know where it came from, but chose where to go: with the company.'], ['"흘러가다 머문 곳이 여기라서 다행이야." 구름이 말했어요.', '"I\'m glad this is where I drifted to," said Cloud.']],
    bawi: [['바위가 낮잠에서 깨어 원정대가 다 있는지 하나씩 셌어요.', 'Boulder woke from a nap and counted everyone, one by one.'], ['바위가 걸으면 땅이 울려요. 그래서 다들 바위 뒤를 따라 걸어요.', 'When Boulder walks, the ground hums, so everyone follows in step.'], ['"난 움직이지 않아. 너희가 돌아올 곳이 되어 줄게." 바위가 말했어요.', '"I won\'t budge. I\'ll be the place you come back to," said Boulder.']],
    byeori: [['벼리가 칼을 닦다가 짧게 고개를 끄덕였어요. 인사래요.', 'Edge nodded once while polishing the blade. That\'s hello.'], ['벼리는 말이 짧은 대신 약속은 꼭 지켜요.', 'Edge says little, but always keeps a promise.'], ['"끝까지 간다. 같이." 벼리가 말했어요. 그거면 충분했어요.', '"All the way. Together," said Edge. That was enough.']]
  };

  // 2.3 synthesis: talents a companion can get by melting three memory copies together. The kind is random; the tier
  // climbs one step at a time with a chance that grows when the copies come from companions with strong skills.
  var TALENTS = [
    { id: 'blade', name: '칼끝 감각', en: 'Keen Blade', m: { atkPct: 0.06 }, desc: '공격 +{v}%', descEn: '+{v}% attack' },
    { id: 'heart', name: '큰 심장', en: 'Big Heart', m: { hpPct: 0.08 }, desc: '체력 +{v}%', descEn: '+{v}% health' },
    { id: 'keen', name: '매의 눈', en: 'Hawk Eye', m: { crit: 0.025 }, desc: '치명타 확률 +{v}%', descEn: '+{v}% critical chance' },
    { id: 'quick', name: '재빠른 손', en: 'Quick Hands', m: { haste: 0.04 }, desc: '공격 속도 +{v}%', descEn: '+{v}% attack speed' },
    { id: 'spark', name: '기술 불꽃', en: 'Skill Spark', m: { skillDmg: 0.1 }, desc: '기술 피해 +{v}%', descEn: '+{v}% skill damage' },
    { id: 'lucky', name: '행운 주머니', en: 'Lucky Pouch', m: { gold: 0.06 }, desc: '금화 +{v}%', descEn: '+{v}% gold' },
    { id: 'fierce', name: '사나운 일격', en: 'Fierce Strike', m: { cmul: 0.15 }, desc: '치명타 피해 +{v}%', descEn: '+{v}% critical damage' },
    { id: 'warm', name: '따뜻한 손', en: 'Warm Hands', m: { heal: 0.08 }, desc: '치유량 +{v}%', descEn: '+{v}% healing' }
  ];
  var TALENT = {}; TALENTS.forEach(function (t) { TALENT[t.id] = t; });
  // tier names; past the last one a tier reads as the last name plus a number, with no top
  var TIERS = [
    { name: '평범', en: 'Plain', c: '#9aa0a6' }, { name: '좋은', en: 'Good', c: '#5fae5a' }, { name: '희귀', en: 'Rare', c: '#4b8bd6' },
    { name: '영웅', en: 'Heroic', c: '#a35fd0' }, { name: '전설', en: 'Legendary', c: '#e09a2b' }, { name: '신화', en: 'Mythic', c: '#ff6f98' }
  ];
  // Authored expedition bands keep the original region/save indexes and seasonal calendar stable.
  MOBS.flamekeeper = Object.assign({}, MOBS.stormdragon, { name: '첫 불꽃 수호자', en: 'First Flame Guardian', c: '#ffd18a' });
  var EXPEDITIONS = [
  {
    "id": "afterglow",
    "name": "잔광의 해안",
    "en": "Afterglow Coast",
    "base": "reef",
    "foes": [
      "puffer",
      "gull",
      "moth"
    ],
    "boss": "octo",
    "m": {
      "foeHp": 0.08,
      "foeAtk": -0.08
    },
    "desc": "단단한 무리 · 공격력 감소",
    "descEn": "Armored packs · reduced attack",
    "start": 101,
    "end": 200
  },
  {
    "id": "root",
    "name": "세계수의 뿌리",
    "en": "Worldroot Depths",
    "base": "dew",
    "foes": [
      "shroom",
      "bogman",
      "sprout"
    ],
    "boss": "turtle",
    "m": {
      "foeHp": 0.12,
      "foeAtk": -0.1
    },
    "desc": "긴 전투 · 체력 증가",
    "descEn": "Endurance · increased health",
    "start": 201,
    "end": 300
  },
  {
    "id": "glass",
    "name": "유리 사막",
    "en": "Glass Desert",
    "base": "dune",
    "foes": [
      "scarab",
      "gleam",
      "vulture"
    ],
    "boss": "sphinx",
    "m": {
      "foeHp": -0.08,
      "foeAtk": 0.1
    },
    "desc": "날카로운 적 · 체력 감소",
    "descEn": "Strikers · reduced health",
    "start": 301,
    "end": 400
  },
  {
    "id": "tide",
    "name": "침묵의 심해",
    "en": "Silent Abyss",
    "base": "reef",
    "foes": [
      "eel",
      "void",
      "crab"
    ],
    "boss": "octo",
    "m": {
      "bossHp": 0.15
    },
    "desc": "수호자 · 보스 체력 증가",
    "descEn": "Guardians · increased boss health",
    "start": 401,
    "end": 500
  },
  {
    "id": "forge",
    "name": "태고의 용광로",
    "en": "Ancient Forge",
    "base": "keep",
    "foes": [
      "armor",
      "candle",
      "bones"
    ],
    "boss": "knight",
    "m": {
      "foeHp": 0.06,
      "foeAtk": 0.04
    },
    "desc": "공성전 · 균형 잡힌 정예",
    "descEn": "Siege · balanced elites",
    "start": 501,
    "end": 600
  },
  {
    "id": "aurora",
    "name": "오로라 관문",
    "en": "Aurora Gate",
    "base": "frost",
    "foes": [
      "wolf",
      "owl",
      "starcat"
    ],
    "boss": "giant",
    "m": {
      "foeHp": -0.06,
      "foeAtk": 0.08
    },
    "desc": "추격전 · 날카로운 공격",
    "descEn": "Pursuit · sharper attacks",
    "start": 601,
    "end": 700
  },
  {
    "id": "memory",
    "name": "별의 기록보관소",
    "en": "Stellar Archive",
    "base": "rift",
    "foes": [
      "shade",
      "wisp",
      "bell"
    ],
    "boss": "whale",
    "m": {
      "bossHp": 0.2,
      "foeAtk": -0.05
    },
    "desc": "기록 수호자 · 긴 보스전",
    "descEn": "Archive guardians · longer bosses",
    "start": 701,
    "end": 800
  },
  {
    "id": "zenith",
    "name": "천상의 계단",
    "en": "Celestial Stair",
    "base": "sky",
    "foes": [
      "griffin",
      "kite",
      "cloudling"
    ],
    "boss": "stormdragon",
    "m": {
      "foeHp": 0.08,
      "foeAtk": 0.06
    },
    "desc": "천상 정예 · 공방 강화",
    "descEn": "Celestial elites · strengthened offense and defense",
    "start": 801,
    "end": 900
  },
  {
    "id": "dawn",
    "name": "첫 불꽃의 성역",
    "en": "First Flame Sanctuary",
    "base": "rift",
    "foes": [
      "starcat",
      "bell",
      "armor"
    ],
    "boss": "stormdragon",
    "m": {
      "bossHp": 0.25,
      "foeHp": 0.1
    },
    "desc": "최종 원정 · 1000단계 첫 불꽃 수호자",
    "descEn": "Final expedition · First Flame guardian at stage 1000",
    "start": 901,
    "end": 1000
  }
];

  ACH.push({ id: 'f500', name: '심해 너머', en: 'Beyond the Abyss', desc: '500단계 지나기', descEn: 'Clear stage 500', stat: 'best', need: 500, e: 24 },
    { id: 'f800', name: '천상으로', en: 'Toward Heaven', desc: '800단계 지나기', descEn: 'Clear stage 800', stat: 'best', need: 800, e: 32 },
    { id: 'f1000', name: '첫 불꽃의 계승자', en: 'Heir to the First Flame', desc: '1000단계 최종 수호자 격파', descEn: 'Defeat the final guardian at stage 1000', stat: 'best', need: 1000, e: 50 });
  var api = { TACTICS: TACTICS, EXPEDITIONS: EXPEDITIONS, TALENTS: TALENTS, TALENT: TALENT, TIERS: TIERS, WEEKLY: WEEKLY, SEASONS: SEASONS, SEASON_MOBS: SEASON_MOBS, OUTFITS: OUTFITS, BOND_AT: BOND_AT, BONDS: BONDS, ROLES: ROLES, ROLE_IDS: ROLE_IDS, ORIGINS: ORIGINS, TIERM: TIERM, HEROES: HEROES, MIXES: MIXES, MOBS: MOBS, REGIONS: REGIONS, ORDER: ORDER, ENDLESS: ENDLESS,
    SYN: SYN, CAMP: CAMP, DAILY_RULES: DAILY_RULES, RARITY: RARITY, SLOTS: SLOTS, MATERIALS: MATERIALS, CHARMS: CHARMS, CHARM_IDS: CHARM_IDS, CHARM_PREF: CHARM_PREF, ACH: ACH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAD = api;
})(this);
