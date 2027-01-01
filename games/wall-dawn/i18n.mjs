/* Words, Korean and English. The choice is shared with the whole game box (localStorage 'gamebox:lang'). */
const LANG_KEY = 'gamebox:lang';
const WORDS = {
  ko: {
    title: '성벽의 새벽', box: '작은 게임 상자', about: '성벽을 두르고, 밤마다 몰려오는 것들을 해 뜰 때까지 막으세요.',
    start: '{place} 시작', resume: '이어하기 · {place} {n}번째 밤', resumeDay: '이어하기 · {place} 낮', places: '원정지', locked: '앞 원정지를 넘기면 열려요',
    best: '가장 오래 {n}밤', untried: '아직 안 가 봤어요',
    light: '새벽빛 {n}', lightHint: '원정에서 밤을 버틸수록 쌓여요. 영구 강화에 써요.', upgrades: '영구 강화', buy: '{n} 새벽빛',
    up_gold: '시작 골드', up_gold_e: '+{n} 골드', up_wall: '튼튼한 자재', up_wall_e: '건물 체력 +{n}%', up_tower: '날 선 무기', up_tower_e: '탑 피해 +{n}%',
    up_mine: '광부의 솜씨', up_mine_e: '금광 수입 +{n}%', up_repair: '목수의 연장', up_repair_e: '수리 속도 +{n}%',
    help: '놀이 방법', soundOn: '소리 켬', soundOff: '소리 끔', otherLang: 'English',
    night: '{n}번째 밤', day: '낮', nightOf: '{n}/{m}밤', endless: '{n}번째 밤', rateShort: '+{n}/초', gold: '골드', keep: '본채', toDawn: '새벽까지 {t}', sunrise: '해가 떠요',
    pause: '멈춤', menu: '차림', speed: '{n}배속', startNight: '밤 시작', rebuild: '{k}개 다시 세우기 {n}', raiseWalls: '성벽 {k}칸 올리기 {n}', left: '남은 적 {n}',
    wall: '성벽', arrow: '화살탑', cannon: '대포', frost: '서리탑', mine: '금광', keepName: '본채',
    d_wall: '길을 막아요. 올릴수록 훨씬 단단해져요.', d_arrow: '하나씩 빠르게 쏴요.', d_cannon: '뭉친 적을 한꺼번에 때려요.', d_frost: '주위의 적을 느리게 해요.', d_mine: '골드가 계속 나와요. 금맥 위면 더 많이.',
    tiers: ['나무 울타리', '통나무 벽', '돌담', '벽돌 성벽', '철벽', '강철벽', '흑요석 벽', '월석 벽', '황금 성벽'],
    lv: '{n}단계', hp: '체력 {a} / {b}', perSec: '초당 +{n}', thornsInfo: '때리는 적이 다쳐요',
    raise: '올리기 {n}', mend: '지금 고치기 {n}', sell: '팔기 +{n}', close: '닫기', send: '목수 먼저 보내기',
    b_arrow_a: '연발', b_arrow_a_d: '세 마리를 한꺼번에', b_arrow_b: '장궁', b_arrow_b_d: '멀리, 센 놈부터 크게',
    b_cannon_a: '화염포', b_cannon_a_d: '불이 붙어 더 타요', b_cannon_b: '강타포', b_cannon_b_d: '맞으면 잠깐 멈춰요',
    b_frost_a: '눈보라', b_frost_a_d: '더 넓게, 더 느리게', b_frost_b: '얼음가시', b_frost_b_d: '서리 피해 다섯 배',
    pickShape: '갈래를 고르세요',
    from: '다음 밤: {sides}에서 와요', side: ['위', '오른쪽', '아래', '왼쪽'], newFoe: '새로 오는 적: {name}', bossNext: '이번 밤에 {name}이 와요',
    gap: '성벽에 틈이 있어요. 빨간 길을 막으세요.', guideGap: '빛나는 세 칸을 눌러 성벽의 틈을 막으세요.', guideTower: '성벽 안쪽, 빨간 화살표 가까이에 화살탑을 세우세요.', guideNight: '준비가 됐으면 밤 시작을 누르세요.', guideMend: '부서지는 성벽을 누르면 목수가 그쪽부터 고쳐요.',
    e_shade: '그림자', e_wolf: '들늑대', e_bat: '박쥐', e_thrower: '돌팔매꾼', e_bomber: '불덩이', e_brute: '바위곰', e_giant: '돌거인', e_devourer: '밤을 삼키는 것',
    h_bat: '박쥐는 성벽을 날아 넘어요.', h_thrower: '돌팔매꾼은 멀리서 던져요.', h_bomber: '불덩이는 닿으면 터져요.', h_brute: '바위곰은 느리지만 벽을 크게 부숴요.',
    e_gold: '골드가 모자라요', e_ground: '바위, 물, 나무 위에는 지을 수 없어요', e_edge: '맨 바깥 줄은 적이 들어오는 길이에요', e_taken: '이미 무언가 있어요', e_foe: '적이 붙어 있어요', e_whole: '멀쩡해요', e_other: '지금은 할 수 없어요',
    perkTitle: '해가 떴어요', perkSub: '골드 +{n}. 하나를 고르세요.',
    p_stakes: '굵은 말뚝', p_stakes_d: '성벽 체력 +20%', p_thorns: '가시 덩굴', p_thorns_d: '성벽을 때리는 적이 다쳐요', p_whet: '숫돌', p_whet_d: '화살탑 피해 +25%',
    p_powder: '화약 창고', p_powder_d: '대포 피해 +20%, 더 넓게', p_winter: '한겨울 바람', p_winter_d: '서리탑이 더 멀리 닿아요', p_pickaxe: '좋은 곡괭이', p_pickaxe_d: '금광 수입 +30%',
    p_hands: '손 빠른 목수', p_hands_d: '수리 속도 +40%', p_purse: '두둑한 주머니', p_purse_d: '지금 골드를 {n} 받아요', p_keep: '새 대들보', p_keep_d: '본채 체력 +25%, 모두 회복',
    p_reach: '높은 망루', p_reach_d: '모든 탑 사거리가 늘어요', p_bounty: '현상금', p_bounty_d: '처치 골드 +25%', p_masonry: '석공 초대', p_masonry_d: '모든 성벽이 한 단계 올라가요',
    won: '{place}을 지켰어요', lost: '본채가 무너졌어요', wonSub: '열 번의 밤을 모두 넘겼어요.', lostSub: '{n}번의 밤을 버텼어요.', gained: '새벽빛 +{n}', kills: '물리친 적 {n}', lostWalls: '무너진 건물 {n}',
    star1: '열 밤 버티기', star2: '본채 체력 70% 이상 지키기', star3: '무너진 건물 6개 이하',
    keepGoing: '계속 버티기', again: '다시 하기', home: '처음 화면', opened: '새 원정지가 열렸어요: {place}',
    paused: '잠깐 멈춤', goOn: '계속', saveOut: '저장하고 나가기', giveUp: '원정 그만두기', giveUpAsk: '지금까지 버틴 만큼 새벽빛을 받고 원정을 끝내요.', replaceAsk: '저장해 둔 원정은 버틴 만큼 새벽빛으로 바뀌고 새로 시작해요.', yes: '그렇게 하기', no: '아니요',
    noSave: '이 기기에 저장할 수 없어요. 창을 닫으면 기록이 사라져요.', badSave: '저장한 원정을 읽지 못했어요. 새로 시작해 주세요.', oldSave: '예전 규칙으로 하던 원정은 이어 할 수 없어요. 새로 시작해 주세요.',
    board: '전장. 방향키로 칸을 옮기고 Space로 짓거나 고릅니다.',
    helpBody: [
      ['목표', '본채가 무너지지 않게 열 번의 밤을 버티세요. 해가 뜨면 남은 적은 타서 사라져요.'],
      ['낮', '시간 제한이 없어요. 성벽을 두르고 안쪽에 탑과 금광을 지으세요. 빨간 화살표가 이번 밤에 적이 오는 쪽이에요.'],
      ['밤', '골드가 계속 들어와요. 맞는 성벽을 올리거나, 눌러서 목수를 보내세요.'],
      ['올리기', '성벽은 끝없이 올릴 수 있어요. 탑은 3단계에서 두 갈래 중 하나를 골라요.'],
      ['오래 하기', '밤을 버틴 만큼 새벽빛이 쌓이고, 영구 강화로 더 먼 원정지에 도전해요.'],
      ['키보드', '방향키 이동, Space 짓기·고르기, 1~5 건물, U 올리기, W 성벽 모두, R 다시 세우기, N 밤 시작, F 빨리, Esc 멈춤']
    ]
  },
  en: {
    title: 'Walls at Dawn', box: 'Little Game Box', about: 'Ring your keep with walls and hold off what comes at night until the sun is up.',
    start: 'Start {place}', resume: 'Continue · {place}, night {n}', resumeDay: 'Continue · {place}, daytime', places: 'Places', locked: 'Survive the place before this one',
    best: 'Longest: {n} nights', untried: 'Not tried yet',
    light: 'Dawnlight {n}', lightHint: 'Every night you survive earns it. Spend it on permanent upgrades.', upgrades: 'Permanent upgrades', buy: '{n} light',
    up_gold: 'Starting gold', up_gold_e: '+{n} gold', up_wall: 'Sound timber', up_wall_e: 'Building health +{n}%', up_tower: 'Keen weapons', up_tower_e: 'Tower damage +{n}%',
    up_mine: "Miner's knack", up_mine_e: 'Mine income +{n}%', up_repair: "Carpenter's kit", up_repair_e: 'Repair speed +{n}%',
    help: 'How to play', soundOn: 'Sound on', soundOff: 'Sound off', otherLang: '한국어',
    night: 'Night {n}', day: 'Day', nightOf: 'Night {n}/{m}', endless: 'Night {n}', rateShort: '+{n}/s', gold: 'Gold', keep: 'Keep', toDawn: 'Dawn in {t}', sunrise: 'The sun is up',
    pause: 'Pause', menu: 'Menu', speed: '{n}× speed', startNight: 'Start night', rebuild: 'Rebuild {k} · {n}', raiseWalls: 'Raise {k} walls · {n}', left: 'Foes left: {n}',
    wall: 'Wall', arrow: 'Arrow', cannon: 'Cannon', frost: 'Frost', mine: 'Mine', keepName: 'Keep',
    d_wall: 'Blocks the way. Each level is far tougher.', d_arrow: 'Quick shots at one foe.', d_cannon: 'Hits a whole crowd.', d_frost: 'Slows everything around it.', d_mine: 'Steady gold. More on a gold vein.',
    tiers: ['Stake fence', 'Log wall', 'Stone wall', 'Brick rampart', 'Iron wall', 'Steel wall', 'Obsidian wall', 'Moonstone wall', 'Golden rampart'],
    lv: 'level {n}', hp: 'Health {a} / {b}', perSec: '+{n} a second', thornsInfo: 'hurts whoever hits it',
    raise: 'Raise {n}', mend: 'Mend now {n}', sell: 'Sell +{n}', close: 'Close', send: 'Send the carpenter',
    b_arrow_a: 'Volley', b_arrow_a_d: 'Three foes at once', b_arrow_b: 'Longbow', b_arrow_b_d: 'Far and heavy, biggest first',
    b_cannon_a: 'Fire pot', b_cannon_a_d: 'Sets them alight', b_cannon_b: 'Hammer', b_cannon_b_d: 'Stuns what it hits',
    b_frost_a: 'Blizzard', b_frost_a_d: 'Wider and slower', b_frost_b: 'Ice thorns', b_frost_b_d: 'Five times the damage',
    pickShape: 'Pick a shape',
    from: 'Tonight they come from the {sides}', side: ['top', 'right', 'bottom', 'left'], newFoe: 'New tonight: {name}', bossNext: '{name} comes tonight',
    gap: 'Your walls have a gap. Close the red path.', guideGap: 'Tap the three glowing spots to close the wall.', guideTower: 'Put an arrow tower inside the walls, near the red arrows.', guideNight: 'Ready? Start the night.', guideMend: 'Tap a wall that is taking hits and the carpenter goes there first.',
    e_shade: 'Shade', e_wolf: 'Wolf', e_bat: 'Bat', e_thrower: 'Slinger', e_bomber: 'Ember sack', e_brute: 'Rock bear', e_giant: 'Stone giant', e_devourer: 'The Night Eater',
    h_bat: 'Bats fly over walls.', h_thrower: 'Slingers throw from a distance.', h_bomber: 'Ember sacks burst on contact.', h_brute: 'Rock bears are slow and break walls fast.',
    e_gold: 'Not enough gold', e_ground: "You can't build on rock, water or trees", e_edge: 'The outer row is where they come in', e_taken: 'Something is already there', e_foe: 'A foe is too close', e_whole: 'Nothing to mend', e_other: "You can't do that now",
    perkTitle: 'The sun is up', perkSub: '+{n} gold. Pick one.',
    p_stakes: 'Thick stakes', p_stakes_d: 'Wall health +20%', p_thorns: 'Briar', p_thorns_d: 'Walls hurt whoever hits them', p_whet: 'Whetstone', p_whet_d: 'Arrow damage +25%',
    p_powder: 'Powder store', p_powder_d: 'Cannon damage +20%, wider blast', p_winter: 'Midwinter wind', p_winter_d: 'Frost reaches farther', p_pickaxe: 'Good pickaxes', p_pickaxe_d: 'Mine income +30%',
    p_hands: 'Quick hands', p_hands_d: 'Repair speed +40%', p_purse: 'Full purse', p_purse_d: 'Take {n} gold now', p_keep: 'New beams', p_keep_d: 'Keep health +25%, fully healed',
    p_reach: 'Tall lookouts', p_reach_d: 'All towers reach farther', p_bounty: 'Bounty', p_bounty_d: 'Kill gold +25%', p_masonry: 'Visiting mason', p_masonry_d: 'Every wall goes up a level',
    won: '{place} held', lost: 'The keep has fallen', wonSub: 'You made it through all ten nights.', lostSub: 'Nights survived: {n}', gained: 'Dawnlight +{n}', kills: 'Foes beaten {n}', lostWalls: 'Buildings lost {n}',
    star1: 'Survive ten nights', star2: 'Keep the keep above 70%', star3: 'Lose 6 buildings or fewer',
    keepGoing: 'Keep going', again: 'Play again', home: 'Home', opened: 'New place open: {place}',
    paused: 'Paused', goOn: 'Resume', saveOut: 'Save and leave', giveUp: 'End this run', giveUpAsk: 'You get dawnlight for the nights you survived and the run ends.', replaceAsk: 'Your saved run turns into dawnlight for the nights survived, and a new one starts.', yes: 'Do it', no: 'No',
    noSave: "This device won't save. Closing the page loses your progress.", badSave: "The saved run couldn't be read. Start a new one.", oldSave: "A run from the old rules can't be continued. Start a new one.",
    board: 'Battlefield. Arrow keys move, Space builds or selects.',
    helpBody: [
      ['Goal', 'Keep the keep standing for ten nights. At sunrise whatever is left burns away.'],
      ['Day', 'No time limit. Ring the keep with walls and put towers and mines inside. Red arrows show where tonight comes from.'],
      ['Night', 'Gold keeps coming in. Raise the walls under attack, or tap one to send the carpenter.'],
      ['Raising', 'Walls have no top level. At level 3 a tower takes one of two shapes.'],
      ['Long game', 'Nights survived earn dawnlight. Permanent upgrades get you through the harder places.'],
      ['Keyboard', 'Arrows move, Space builds or selects, 1–5 building, U raise, W all walls, R rebuild, N night, F faster, Esc pause']
    ]
  },
  places: {
    meadow: { ko: ['풀빛 언덕', '탁 트인 첫 원정지'], en: ['Green Hill', 'Open ground to learn on'] },
    river: { ko: ['여울목', '물길이 길을 가르고, 박쥐가 날아요'], en: ['The Shallows', 'Water splits the ground, bats fly'] },
    canyon: { ko: ['바위 골짜기', '좁은 길, 돌팔매꾼'], en: ['Stone Gorge', 'Narrow ways and slingers'] },
    snow: { ko: ['눈고개', '터지는 불덩이가 내려와요'], en: ['Snow Pass', 'Ember sacks come down'] },
    ruins: { ko: ['옛 성터', '온갖 것이 한꺼번에'], en: ['Old Ruins', 'Everything at once'] }
  }
};

let lang = 'ko';
export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch { /* private mode */ }
  lang = saved === 'ko' || saved === 'en' ? saved : /^ko/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'ko' : 'en';
  return lang;
}
export const currentLang = () => lang;
export function setLang(v) { lang = v === 'en' ? 'en' : 'ko'; try { localStorage.setItem(LANG_KEY, lang); } catch { /* private mode */ } }
export function t(key, vars = {}) {
  const v = WORDS[lang][key] ?? WORDS.ko[key] ?? key;
  return typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : v;
}
export const placeName = id => WORDS.places[id][lang][0];
export const placeNote = id => WORDS.places[id][lang][1];
export const wallName = lv => t('tiers')[Math.min(lv, t('tiers').length) - 1];
