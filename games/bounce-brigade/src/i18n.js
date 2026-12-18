/* 통통 원정대 — Korean and English. Korean text is the key; EN maps it to English. Language: saved choice in
   localStorage "gamebox:lang" (shared by the whole game box), else the browser's first language (ko → Korean, anything else → English).
   fmt() writes big numbers short: 1.23만 / 4.5억 / 7조 … in Korean, 12.3K / 4.5M / 7B … in English, e-notation past that. */
(function (root) {
  'use strict';
  var KEY = 'gamebox:lang';
  var EN = {
      "등급 {n}에 열려요: {what}": "Opens at rank {n}: {what}",
      "다른 임무로 바꾸기": "Swap for another quest",
      "바꾸기": "Swap",
      "원정 사이에 하나 바꿀 수 있어요": "You can swap one between runs",
      "이어서 하기": "Keep going",
      "놀기": "Play",
      "스테이지 {n}": "Stage {n}",
      "하던 곳부터 그대로": "Right where you left off",
      "한 번 눌러서 바로 시작": "One tap and you're bouncing",
      "두목": "Boss",
      "하던 판이 저장돼 있어요": "Your game is saved",
      "최고 스테이지 {n}": "Best: stage {n}",
      "친구의 도전장": "A friend's challenge",
      "{score}점. 같은 판으로 해 볼까요?": "{score} points. Think you can beat it on the same board?",
      "도전하기": "Take it on",
      "작은 게임 상자로": "Back to the game box",
      "하던 판은 쉬어 가기로 마쳤어요": "Your last game was wrapped up as a break",
      "하던 스테이지 {n}부터 먼저 이어서 해요": "Let's finish stage {n} first",
      "이 원정은 열 수 없어요": "This trip can't be opened",
      "스테이지는 1부터 차례로 가요. 지금은 스테이지 {n}예요": "Stages go in order from 1. You're on stage {n}",
      "하던 곳부터 이어서 해요": "Picking up where you left off",
      "오늘의 원정": "Daily trip",
      "특별 {n}": "Special {n}",
      "공 {n}개": "{n} balls",
      "힘 {n}": "Power {n}",
      "누른 채로 겨누고, 떼면 쏴요": "Hold to aim, let go to fire",
      "탭하면 빨리 감기": "Tap to speed up",
      "+{n} 동전": "+{n} coins",
      "+1 공": "+1 ball",
      "첫 한 방 ×3": "First hit ×3",
      "별 칸! 피해 ×{n}": "Star block! Damage ×{n}",
      "새싹 칸! 상자 {n}개": "Sprout block! {n} chests popped up",
      "{ball} Lv {n}! 모양이 바뀌었어요": "{ball} Lv {n}! It got a glow-up",
      "두목을 쓰러뜨렸어요!": "Boss down!",
      "숨은 짝: {name}": "Secret combo: {name}",
      "{hits}번 맞힘 · 피해 {dmg}": "{hits} hits · {dmg} damage",
      "{n}마리 와르르!": "{n} knocked out!",
      "와르르 무너져요!": "The wall comes tumbling down!",
      "피해 {dmg}": "{dmg} damage",
      "{hits}번 맞힘": "{hits} hits",
      "{n}마리": "{n} down",
      "최고 한 발!": "Best shot ever!",
      "깨기!": "Cleared!",
      "다음 판에 가져갈 강화 하나를 골라요": "Pick one boost to bring along",
      "숨은 짝이 켜져요: {name}": "Unlocks a secret combo: {name}",
      "모양이 바뀌고 공이 하나 더!": "New look and one more ball!",
      "피해 +50%": "Damage +50%",
      "새 공": "New ball",
      "처음": "Start",
      "스테이지 {n} 깸!": "Stage {n} cleared!",
      "스테이지 {n}에서 멈췄어요": "Stopped at stage {n}",
      "스테이지 {n}에서 쓰러졌어요": "Knocked out on stage {n}",
      "쉬어 가기": "Taking a break",
      "스테이지 {n}, 다시 해 봐요": "Stage {n}, give it another go",
      "원정 성공!": "Trip complete!",
      "오늘은 여기까지": "That's it for now",
      "새 땅이 열렸어요: {name}": "New land unlocked: {name}",
      "{name} ★{n}이 열렸어요": "{name} ★{n} unlocked",
      "최고 기록!": "New record!",
      "오늘의 원정 기록": "Daily trip score saved",
      "다음 도전은 스테이지 1부터예요. 사탕, 상점 강화, 별은 그대로 남아요.": "Next run starts at stage 1. Your candy, shop boosts and stars all stay.",
      "이번 기록 스테이지 {n}, 최고 {best}.": "This run: stage {n}. Best: {best}.",
      "지금 사탕으로 상점에서 강화할 수 있어요.": "You have enough candy for a shop boost right now.",
      "별나라 두목까지 넘었어요! 81부터는 끝없는 길이에요. 땅이 다시 돌고 몬스터가 더 세져요.": "You beat the Starland boss! From 81 the road never ends. The lands loop and monsters keep getting tougher.",
      "하트를 잃지 않으면 별 세 개예요.": "Keep every heart for three stars.",
      "하트 하나 안 잃고 깼어요.": "Cleared without losing a single heart.",
      "별 {every}개마다 주는 사탕 {n}개를 받았어요.": "You got {n} candy for every {every} stars.",
      "{boss}를 쓰러뜨렸어요.": "You beat {boss}.",
      "여기까지의 보상을 절반 받았어요.": "You kept half the rewards so far.",
      "몬스터가 너무 많이 내려왔어요. 모은 동전과 경험치는 남아요.": "Too many monsters reached the bottom. Your coins and XP stay.",
      "{boss}를 쓰러뜨렸어요. 남은 하트도 점수가 돼요.": "You beat {boss}. Leftover hearts count as points too.",
      "{n}판을 깼어요. 모은 동전과 경험치는 그대로 남아요.": "You cleared {n} boards. Your coins and XP stay.",
      "친구 기록 {n}점을 넘었어요!": "You beat your friend's {n} points!",
      "친구 기록까지 {n}점 남았어요.": "{n} points short of your friend.",
      "하트": "Hearts",
      "공": "Balls",
      "최고 한 발": "Best shot",
      "한 번에 와르르": "Most in one shot",
      "깬 판": "Boards",
      "쓰러뜨림": "Knockouts",
      "동전": "Coins",
      "임무 완료: {text}": "Quest done: {text}",
      "새로 열림": "Unlocked",
      "도감에 추가": "New in the book",
      "숨은 짝 발견": "Secret combo found",
      "다음 스테이지 {n}": "Next: stage {n}",
      "스테이지 1부터 다시": "Start again from stage 1",
      "오늘의 원정 다시": "Daily trip again",
      "스테이지 도전 {n}": "Play stage {n}",
      "다시 떠나기": "Go again",
      "앞 땅 두목을 넘기면 보여요": "Beat the boss before it to see this",
      "끝없는 길": "The endless road",
      "81부터 땅이 다시 돌고 몬스터가 계속 세져요": "From 81 the lands loop and monsters keep growing",
      "앞 땅의 두목을 쓰러뜨리면 열려요": "Beat the previous land's boss to open",
      "보통": "Normal",
      "쓰는 중": "In use",
      "누르면 바꿔요": "Tap to use",
      "등급 {n}에 열려요": "Opens at rank {n}",
      "시작 힘 {n}": "Start power {n}",
      "시작 공 {n}": "Start balls {n}",
      "시작 하트 {n}": "Start hearts {n}",
      "사탕 +{n}%": "Candy +{n}%",
      "판마다 {n}번": "{n} per board",
      "아직 고르지 않았어요": "Not picked yet",
      "숨은 짝": "Secret combo",
      "어떤 두 강화를 함께 고르면 켜져요": "Lights up when you pick two certain boosts together",
      "도전장 코드가 맞지 않아요": "That challenge code doesn't work",
      "판은 그대로 저장돼요. 여기서 마치면 다음 도전은 스테이지 1부터예요.": "Your game is saved. If you end here, the next run starts at stage 1.",
      "판은 그대로 저장돼요. 언제든 이어서 하면 돼요.": "Your game is saved. Come back any time.",
      "여기서 마치기 (다음엔 1부터)": "End here (next run from 1)",
      "여기서 마치고 보상 받기": "End here and collect",
      "통통 원정대 {where} {score}점. 같은 판으로 이겨 볼래요?": "Bounce Brigade, {where}: {score} points. Can you beat it on the same board?",
      "복사했어요": "Copied",
      "맞아요. {where}, {score}점이에요.": "Checks out. {where}, {score} points.",
      "코드 모양이 맞지 않아요.": "That code doesn't look right.",
      "이 코드대로 다시 해 볼 수 없어요.": "This code can't be replayed.",
      "다시 해 보니 {n}점이에요. 적힌 점수와 달라요.": "The replay scores {n}, which doesn't match.",
      "백업 파일을 내려받았어요.": "Backup downloaded.",
      "이 화면에서는 내려받을 수 없어요.": "Downloads aren't available here.",
      "읽을 수 없는 파일이에요.": "Can't read that file.",
      "불러왔어요.": "Loaded.",
      "양옆 블록도 태워요": "Also burns the blocks on each side",
      "얼어붙은 몬스터는 피해 두 배": "Frozen monsters take double damage",
      "번개가 3번마다 쳐요": "Lightning strikes every 3 hits",
      "두 번 쪼개져요": "Splits twice",
      "무엇이든 뚫고 지나가요": "Passes through anything",
      "앞뒤 양옆까지 부숴요": "Smashes all four neighbours",
      "밤하늘": "Night sky",
      "통통 원정대": "Bounce Brigade",
      "지도": "Map",
      "상점": "Shop",
      "오늘": "Daily",
      "자유": "Free",
      "도감": "Book",
      "설정": "Settings",
      "임무": "Quests",
      "쉬기": "Pause",
      "잠깐 쉬기": "Pause",
      "원정 판": "Game board",
      "다시 뽑기": "Reroll",
      "쉬는 중": "Paused",
      "이어 하기": "Resume",
      "처음 화면으로 (저장됨)": "Home (saved)",
      "다시 하기": "Retry",
      "친구에게 도전장": "Challenge a friend",
      "처음 화면": "Home",
      "이렇게 해요": "How to play",
      "알겠어요": "Got it",
      "뒤로": "Back",
      "스테이지는 1부터 차례로 가요. 하트, 공, 강화는 다음 스테이지로 이어지고, 하트를 다 잃으면 1부터 다시예요. 땅마다 10번째는 두목이에요. 80 다음에도 끝없이 이어져요.": "Stages go in order from 1. Hearts, balls and boosts carry over, and losing every heart sends you back to 1. Every 10th stage is a boss. After 80 it keeps going forever.",
      "자유 원정": "Free trip",
      "다섯 판을 이어 가며 강화를 모으는 원정이에요. 깨면 별이 하나씩 더 열리고, 별에는 끝이 없어요.": "Five boards in a row, collecting boosts as you go. Each clear opens one more star, and the stars never run out.",
      "판 색": "Board colours",
      "스테이지를 깰수록, 멀리 갈수록 사탕을 많이 받아요. 강화는 끝이 없고 한 단계 올릴 때마다 값이 조금씩 올라요. 스테이지 도전과 자유 원정 모두에 쓰여요.": "The further you get, the more candy you earn. Boosts never max out, and each level costs a little more. They work in stages and free trips alike.",
      "몬스터": "Monsters",
      "공과 강화": "Balls and boosts",
      "기록 확인": "Check a score",
      "친구가 보낸 도전장 코드를 붙여 넣으면, 같은 원정을 처음부터 다시 돌려 점수가 맞는지 확인해요.": "Paste a friend's challenge code and the game replays the same trip from the start to check the score.",
      "확인하기": "Check",
      "이 원정 해 보기": "Play this trip",
      "언어": "Language",
      "소리": "Sound",
      "진동 (맞힐 때 아주 살짝)": "Vibration (a tiny buzz on hits)",
      "반짝임과 튀는 조각": "Sparkles and flying bits",
      "처음 설명 다시 보기": "Show the tutorial again",
      "백업": "Backup",
      "기록을 파일로 내려받거나 다시 불러와요. 게임 상자 전체 백업 파일도 읽을 수 있어요.": "Download your progress as a file or load it back. Whole game box backups work too.",
      "백업 내려받기": "Download backup",
      "백업 불러오기": "Load backup",
      "말랑이": "Squishy",
      "팔랑박쥐": "Flutterbat",
      "방패벌레": "Shieldbug",
      "쾅벌레": "Boombug",
      "돌덩이": "Rocky",
      "꼬마 도깨비": "Imp",
      "보물 상자": "Treasure chest",
      "공 구슬": "Ball orb",
      "하트 구슬": "Heart orb",
      "풀밭": "Meadow",
      "왕말랑이": "King Squishy",
      "동굴": "Cave",
      "동굴 거미": "Cave Spider",
      "눈 언덕": "Snowy Hills",
      "눈 거인": "Snow Giant",
      "구름 성": "Cloud Castle",
      "구름 기사": "Cloud Knight",
      "모래 사막": "Dune Desert",
      "모래 전갈": "Sand Scorpion",
      "바닷속": "Deep Sea",
      "큰 문어": "Giant Octopus",
      "불 화산": "Fire Volcano",
      "불꽃 거북": "Blaze Turtle",
      "별나라": "Starland",
      "별 마법사": "Star Wizard",
      "공 +2": "Balls +2",
      "다음 판부터 공이 2개 많아요": "2 more balls from the next board",
      "힘 +1": "Power +1",
      "모든 공이 1 더 아프게": "Every ball hits 1 harder",
      "불꽃 공": "Fire ball",
      "맞힐 때마다 1 더 아프게": "Each hit burns for 1 more",
      "얼음 공": "Ice ball",
      "맞은 몬스터는 한 번 못 내려옴": "Hit monsters skip their next step down",
      "번개 공": "Thunder ball",
      "5번 맞힐 때마다 그 줄 전체에 1": "Every 5 hits zaps the whole row for 1",
      "쪼개기 공": "Split ball",
      "처음 맞힐 때 공 하나가 더 생김": "Pops out an extra ball on its first hit",
      "뚫기 공": "Pierce ball",
      "쓰러뜨리면 튕기지 않고 지나감": "Flies straight through whatever it knocks out",
      "쇠공": "Iron ball",
      "한 번에 3, 조금 느림": "Hits for 3, a little slower",
      "튼튼한 마음": "Big heart",
      "최대 하트 +1, 하트 하나 채우기": "Max hearts +1 and heal one",
      "행운": "Lucky",
      "상자 동전 두 배, 공 구슬이 더 자주": "Double chest coins, more ball orbs",
      "첫 한 방": "Opening punch",
      "한 번 쏠 때 첫 타격이 세 배": "First hit of each shot does triple",
      "긴 조준선": "Long sight",
      "조준선이 두 번 튕긴 곳까지 보여요": "Aim line shows two bounces ahead",
      "수증기": "Steam",
      "불꽃 공도 얼려요": "Fire balls freeze too",
      "사슬 번개": "Chain lightning",
      "대포알": "Cannonball",
      "쇠공도 쓰러뜨리면 지나가요": "Iron balls also pass through knockouts",
      "네잎클로버": "Four-leaf clover",
      "상자 5개마다 하트 하나": "One heart for every 5 chests",
      "힘": "Power",
      "시작 공": "Starting balls",
      "처음 공 +1": "Starting balls +1",
      "최대 하트 +1": "Max hearts +1",
      "사탕 보너스": "Candy bonus",
      "받는 사탕 +10%": "Candy earned +10%",
      "판마다 강화 다시 뽑기 +1번": "+1 boost reroll per board",
      "번개 공 강화": "Thunder ball boost",
      "노을 색": "Sunset colours",
      "뚫기 공 강화": "Pierce ball boost",
      "쇠공 강화": "Iron ball boost",
      "밤 색": "Night colours",
      "박하 색": "Mint colours",
      "금빛 색": "Gold colours",
      "한 원정에서 몬스터 {n}마리 쓰러뜨리기": "Knock out {n} monsters in one trip",
      "한 원정에서 상자 {n}개 열기": "Open {n} chests in one trip",
      "한 원정에서 {n}판 깨기": "Clear {n} boards in one trip",
      "한 번 쏴서 피해 {n} 주기": "Deal {n} damage in one shot",
      "공을 {n}개까지 늘리기": "Grow to {n} balls",
      "두목 쓰러뜨리기": "Beat a boss",
      "한 원정에서 특별한 공 {n}개 모으기": "Collect {n} special balls in one trip",
      "숨은 짝 {n}개 켜기": "Light up {n} secret combos",
      "하트를 잃지 않고 {n}판 깨기": "Clear {n} boards without losing a heart",
      "모두 몬스터 {n}마리": "Knock out {n} monsters in total",
      "모두 동전 {n}개 모으기": "Collect {n} coins in total",
      "오늘의 원정 한 번 가기": "Play the daily trip once",
      "신입": "Rookie",
      "견습": "Cadet",
      "대원": "Ranger",
      "숙련": "Veteran",
      "조장": "Captain",
      "대장": "Commander",
      "전설": "Legend",
      "모든 공 피해 ×1.2 (곱해져요)": "Every ball deals ×1.2 damage (it stacks)",
      "피해 ×{n}": "Damage ×{n}",
      "한 번 더!": "One more!",
      "펑!": "Boom!",
      "치명타!": "Crit!",
      "보물 {icon} {name}": "Treasure {icon} {name}",
      "다음": "Next",
      "갈림길이 열려요!": "A fork opens!",
      "두목 보상!": "Boss reward!",
      "{ball} Lv {n} 갈림길!": "{ball} Lv {n} fork!",
      "남은 여정 내내 가져가요": "Yours for the rest of the journey",
      "셋 중 하나를 골라요. 이 공만 세져요": "Pick one of three. Only this ball gets it",
      "지금 {n}개, 하나 더 쌓여요": "You have {n}, this stacks one more",
      "강타": "Smash",
      "이 공 피해 ×2 (곱해져요)": "This ball deals ×2 damage (it stacks)",
      "분신": "Twins",
      "이 공이 2개 더 날아가요": "2 more of this ball fly",
      "치명타": "Critical",
      "이 공은 4번 맞힐 때마다 ×5 피해": "Every 4th hit of this ball deals ×5",
      "거인의 장갑": "Giant's Glove",
      "모든 공 피해 ×1.5 (곱해져요)": "Every ball deals ×1.5 damage (it stacks)",
      "용의 심장": "Dragon Heart",
      "공 주머니": "Ball Pouch",
      "공 +5개": "+5 balls",
      "별 나침반": "Star Compass",
      "판마다 별 칸이 하나 더": "One more star cell every board",
      "화약 상자": "Powder Keg",
      "폭탄 칸이 하나 더, 폭발 피해 ×2": "One more bomb cell, blasts deal ×2"
  };
  var TH = { tut1: { ko: "1. 판 아무 곳이나 누른 채로 쏠 곳을 겨눠요. 점선이 공이 갈 길이에요.<br>\n       2. 손을 떼면 공이 차례로 날아가 벽돌처럼 꽉 찬 몬스터들 사이를 튕기며 와르르 부숴요.<br>\n       3. 공이 다 돌아오면 몬스터가 한 줄 내려와요. 맨 아래까지 오면 하트 하나를 잃어요.<br>\n       4. <b>+1</b> 구슬은 공을, 반짝이는 <b>별 칸</b>은 그 한 발 피해를 두 배로, <b>새싹 칸</b>은 보물 상자를 키워 줘요.<br>\n       5. 깨면 하트, 공, 강화를 들고 다음 스테이지로 가요. 하트를 다 잃으면 1부터예요. 사탕으로 상점에서 강화하면 더 멀리 가요. 강화도 스테이지도 끝이 없어요.", en: "1. Press anywhere on the board and hold to aim. The dotted line shows where your balls will go.<br>\n       2. Let go and the balls fly out one after another, bouncing through the packed wall of monsters and smashing them to bits.<br>\n       3. When every ball is back, the monsters step down one row. If they reach the bottom you lose a heart.<br>\n       4. <b>+1</b> orbs give you more balls, a glowing <b>star block</b> doubles that shot's damage, and a <b>sprout block</b> grows treasure chests.<br>\n       5. Clear a stage and you carry your hearts, balls and boosts to the next one. Lose every heart and it's back to 1. Spend candy in the shop to go further. Boosts and stages never end." } };
  var META = {
    ko: { title: '통통 원정대 · Bounce Brigade', desc: '통통 원정대 — 공을 조준해 튕겨서 몬스터와 상자를 깨는 차분한 핀볼 원정. 판마다 강화를 고르고, 두목을 쓰러뜨려 새 땅을 열어요.' },
    en: { title: 'Bounce Brigade', desc: 'Bounce Brigade: aim, let go, and watch your balls bounce through a wall of monsters. Pick a boost every stage, beat bosses and keep going forever.' }
  };
  var cur = 'ko';
  function store() { try { return root.localStorage || null; } catch (e) { return null; } }
  function detect(langs) {
    if (!langs) { var n = root.navigator; langs = n ? (n.languages && n.languages.length ? n.languages : [n.language || '']) : ['ko']; }
    return /^ko\b/i.test(String(langs[0] || '')) ? 'ko' : 'en';
  }
  function init() {
    var ls = store(), v = null;
    try { v = ls && ls.getItem(KEY); } catch (e) { v = null; }
    cur = v === 'ko' || v === 'en' ? v : detect();
    return cur;
  }
  function set(l) {
    cur = l === 'en' ? 'en' : 'ko';
    var ls = store(); try { if (ls) ls.setItem(KEY, cur); } catch (e) {}
    return cur;
  }
  function lang() { return cur; }
  function T(ko, vars) {
    var s = cur === 'en' && Object.prototype.hasOwnProperty.call(EN, ko) ? EN[ko] : ko;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
    return s;
  }
  var KO_U = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  var EN_U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function sig(x) { var s = x >= 100 ? Math.floor(x) : x >= 10 ? Math.floor(x * 10) / 10 : Math.floor(x * 100) / 100; return String(s); }
  function fmt(v, l) {
    l = l || cur;
    var n = +v;
    if (n !== n) return '0';
    if (n === Infinity) return '∞';
    if (n === -Infinity) return '-∞';
    if (n < 0) return '-' + fmt(-n, l);
    if (n < 1e4) return commas(Math.floor(n));
    var base = l === 'ko' ? 1e4 : 1e3, U = l === 'ko' ? KO_U : EN_U;
    var i = Math.floor(Math.log(n) / Math.log(base) + 1e-9);
    if (i >= U.length) { var e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e); if (m >= 10) { m /= 10; e++; } return sig(m) + 'e' + e; }
    var x = n / Math.pow(base, i);
    if (x >= base) { x /= base; i++; if (i >= U.length) return fmt(n * 1.0000001, l); }
    return sig(x) + U[i];
  }
  function applyDom(doc) {
    if (!doc || !doc.querySelectorAll) return;
    var i, els = doc.querySelectorAll('[data-t]') || [];
    for (i = 0; i < els.length; i++) els[i].textContent = T(els[i].getAttribute('data-t'));
    els = doc.querySelectorAll('[data-th]') || [];
    for (i = 0; i < els.length; i++) { var h = TH[els[i].getAttribute('data-th')]; if (h) els[i].innerHTML = h[cur]; }
    els = doc.querySelectorAll('[data-ta]') || [];
    for (i = 0; i < els.length; i++) els[i].setAttribute('aria-label', T(els[i].getAttribute('data-ta')));
    if (doc.documentElement) doc.documentElement.lang = cur;
    doc.title = META[cur].title;
    var md = doc.querySelector && doc.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', META[cur].desc);
  }
  init();
  var api = { T: T, fmt: fmt, lang: lang, set: set, detect: detect, init: init, applyDom: applyDom, EN: EN, TH: TH, KEY: KEY, META: META };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BBL = api;
})(typeof window !== 'undefined' ? window : this);
