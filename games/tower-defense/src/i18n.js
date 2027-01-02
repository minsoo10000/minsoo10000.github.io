/* 등불 정원 — Korean and English. The choice is shared with the whole game box (localStorage 'gamebox:lang').
 * First visit: the browser's own language list decides (any Korean → ko, otherwise en). */
(function (root) {
  'use strict';
  var KEY = 'gamebox:lang', LANGS = ['ko', 'en'];

  function detect(langs) {
    langs = langs || [];
    for (var i = 0; i < langs.length; i++) if (/^ko\b/i.test(String(langs[i]))) return 'ko';
    return 'en';
  }
  // CrazyGames build: window.GAMEBOX_STORE (the SDK's data module, same calls) is set before this file runs
  function box() { try { return root.GAMEBOX_STORE || root.localStorage || null; } catch (e) { return null; } }
  function stored() { try { var s = box(), v = s && s.getItem(KEY); return LANGS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  function browserLangs() { var n = root.navigator || {}; return n.languages && n.languages.length ? n.languages : [n.language || n.userLanguage || '']; }

  // ---------------------------------------------------------------- UI words
  var S = {
    ko: {
      "cg.datedKeep":"기존 도전 유지",
      "cg.datedAbandon":"포기하고 새로 시작",
      "cg.datedResume":"{date} {mode} 이어하기",
      "cg.datedNew":"새 {mode} 시작…",
      "cg.datedReplace":"{date}에 저장한 {mode}를 포기하고 새 도전을 시작할까요? 저장한 도전은 되돌릴 수 없어요.",
      "cg.datedConflict":"저장 상태가 바뀌었거나 확인되지 않아요. 기존 저장을 덮어쓰지 않았어요.",
      "cg.challengeResume":"저장된 웨이브 {n} 이어하기",
      "cg.challengeGoal":"첫 기록에 도전",
      "cg.pitch":"등불을 뽑아 길가에 놓고, 같은 것끼리 합쳐서 정원을 지켜요.",
      "cg.firstGoal":"첫 목표: 같은 등불 둘을 합치고 첫 웨이브 막기",
      "cg.lesson":"첫 등불 키우기 · {n}/4",
      "input.explicitMerge":"빈 칸에 배치해 주세요. 합성은 합성 버튼으로 선택해요.",
      "bk.writeFail":"저장하지 못했어요. 기존 기록을 유지했으니 공간을 확보한 뒤 다시 시도해 주세요.",
      "bk.rollbackFail":"가져오기를 완료하지 못했고 저장소 복구도 확인하지 못했어요. 이 창을 유지하고 기존 백업을 확인해 주세요.",

      "input.help":"방향키 이동 · Enter 선택/자리 교환 · Esc 취소 | 패드: 방향/A/B · LB/RB 버튼 · Start 쉬기",
      "input.cell":"{x}열 {y}행", "input.stars":"★{n}", "input.land":"배치 가능", "input.path":"길 또는 장애물", "input.carry":"이동할 자리를 고르고 확인하세요",

      "terrain.lookout":"▲ 전망대: 사거리 +20%, 피해 −10%",
      "terrain.sunbed":"☀ 햇살터: 피해 +20%, 사거리 −15%",
      "native.checkpoint": "\ub3cc\uc544\uac08 \uc815\uc6d0",
      "native.party": "\ub4f1\ubd88 {n} \u00b7 \ube5b {l} \u00b7 \uae08\ud654 {g}",
      "native.intermission": "\uc815\uc6d0\uc0ac\uc758 \uc27c\ud130",
      "native.fullscreen": "전체 화면",
      "native.window": "\ucc3d \ubaa8\ub4dc\ub85c \ub3cc\uc544\uac00\uae30",
      "native.fullscreenFail": "\uc774 \ud658\uacbd\uc5d0\uc11c\ub294 \uc804\uccb4 \ud654\uba74\uc744 \uc5f4 \uc218 \uc5c6\uc5b4\uc694.",
      "native.keys": "Space 다음 웨이브 \u00b7 S \uc18c\ud658 \u00b7 M \ubaa8\ub450 \ud569\uce58\uae30 \u00b7 U \uac15\ud654 \u00b7 F \ubc30\uc18d \u00b7 Esc \ub2eb\uae30 / \uc26c\uae30",
      "native.wave": "웨이브 {n} / {total}",

      'title.edition': '달빛 숲을 지키는 등불 수호록',
      'board.label': '등불 정원 전장', 'drag.blocked': '등불을 놓을 수 없는 칸이에요',
      'placement.details': '등불 수치와 범위',
      'placement.ground': '길의 {n}%에 닿아요',
      'placement.air': '하늘길 {n}%',
      'placement.lowAir': '하늘 적에게는 피해 60%',
      'placement.noAir': '하늘 적은 못 맞혀요',
      'placement.note': '사거리에 들어오는 길의 비율',
      'placement.delta': '{name}: 지상 {a} → {b}% / 비행 {c} → {d}%',
      'drag.paths': '{name}: 지상 경로 {a} → {b}',
      'field.title': '수호자의 전술 수첩', 'field.entry': '그림자가 나오는 관문',
      'field.entryNote': '다음 적이 이 입구에서 나와요. 돌길의 화살표가 이동 방향을 알려줘요.',
      'field.lanterns': '놓기 전 비교', 'field.lanternsNote': '등불을 끌어 지상 경로 범위를 미리 확인하세요. 찬 칸에 놓으면 합치는 대신 자리를 바꿔요.',
      'end.kickerClear': '정원 방어 완료', 'end.kickerChapter': '챕터 방어 완료', 'end.kickerRetreat': '원정 기록',
      'end.kickerTrial': '도전 기록', 'end.onward': '다음 정원', 'end.onwardNote': '챕터 {c} / 스테이지 {s}',

      'goal.place': '손에 든 등불을 골라 빈 칸에 놓으세요', 'goal.twin': '같은 등불을 한 번 더 소환하세요', 'goal.merge': '합치기 버튼으로 두 등불을 강화하세요',
      'goal.clear': '웨이브 {n} 방어 완료', 'goal.next': '다음 적: {enemy}',
      'drag.swapPreview': '{name}와 자리 교환', 'drag.movePreview': '빈 칸으로 이동', 'drag.more': '사거리와 겹치는 길 구간 증가 {a} → {b}', 'drag.count': '사거리와 겹치는 길 구간 {a} → {b}',
      'formation.title': '전술 배치 A / B', 'formation.hint': '적이 없을 때 저장 · 배치를 바꿔 보고 한 번에 되돌려요. 등불을 합치거나 팔면 다시 저장하세요.',
      'formation.busy': '전투가 끝나면 전술 배치를 저장하거나 불러올 수 있어요.',
      'formation.saveA': 'A 저장', 'formation.useA': 'A 배치', 'formation.saveB': 'B 저장', 'formation.useB': 'B 배치',
      'formation.changed': '다시 저장', 'formation.saved': '배치 {slot} 저장 완료', 'formation.restored': '배치 {slot} 적용 완료',
      'formation.invalid': '등불이 바뀌었거나 전투 중이에요. 적이 없을 때 다시 저장하세요.',
      'goal.summon': '첫 목표 · 등불을 소환하면 빈 칸에 바로 놓여요',
      'goal.wave': '준비 완료 · 웨이브 시작을 눌러 첫 보상을 모아요',
      'goal.defend': '웨이브 {n}을 지키고 등불을 키워요',
      'goal.upgrade': '강화를 눌러 보세요 · 같은 등불이 다 함께 세져요',
      'app.title': '등불 정원', 'app.sub': 'Lantern Garden',
      'app.desc': '등불을 뽑고, 합치고, 끝없이 키워서 밤의 정원을 지키는 랜덤 디펜스',
      'gift.shards': '빛 조각 +{n}', 'lang.toggle': 'EN', 'lang.name': '한국어', 'lang.switched': '한국어로 바꿨어요',
      'title.tag': '등불을 합쳐 정원을 지켜요',
      'head.title': '어디서 시작할까요?', 'head.sub': '이미 지나 본 앞쪽은 건너뛸 수 있어요.', 'head.from': '{s}부터', 'head.gift': '건너뛴 {n}단계 몫의 금화 {g}와 조합식을 받고, 빈 정원에서 시작해요', 'head.full': '별과 최고 기록은 여기서 올라요', 'head.back': '돌아가기',
      'head.newBest': '건너뛴 모험 새 최고!', 'head.apart': '별과 최고 기록은 1-1부터 시작한 모험에서만 올라요.', 'head.start': '모아 둔 금화로 등불을 소환해 정원을 채워요', 'wonder.pageMore': '· {n}장 더',
      'title.start': '모험 시작', 'title.continue': '이어서 모험', 'title.firstTime': '한 번 눌러 바로 시작',
      'title.best': '최고 {s}', 'title.bestNone': '첫 모험을 떠나 볼까요?', 'title.shards': '빛 조각 {n}', 'sea.left': '{n}일 남음', 'sea.lastDay': '오늘까지', 'sea.best': '이번 계절 최고 {s}', 'sea.start': '{name}: {gift}', 'sea.runName': '저장된 계절 효과', 'sea.runGold': '전투 금화 +{n}%', 'sea.runHearts': '시작 목숨 +{n}%', 'sea.runSpeed': '공격 속도 +{n}%', 'sea.runLuck': '행운 +{n}레벨', 'sea.runShards': '모험 빛 조각 +{n}%',
      'title.daily': '오늘의 지도', 'title.weekly': '이번 주', 'title.shop': '강화', 'title.guide': '도감', 'title.map': '지도', 'title.settings': '설정',
      'title.locked': '1-1을 지키면 열려요', 'title.hub': '← 게임 목록',
      'title.runAt': '{s} 단계부터',
      'maps.title': '모험 지도', 'maps.chapter': '챕터 {c}', 'maps.boss': '보스', 'maps.reached': '가 본 곳', 'maps.here': '지금 여기',
      'maps.note': '모험은 단계마다 이어져요. 지면 새로 시작하지만, 별·강화·도감은 그대로 남아요.',
      'maps.go': '이 모험 이어가기', 'maps.start': '모험 시작', 'maps.notYet': '아직 못 가 본 곳', 'maps.stars': '별 {n}',
      'maps.waves': '웨이브\u00a0{n}', 'maps.endless': '끝없는 밤',
      'wonder.born': '새 조합!',
      'wonder.again': '또 만났어요!',
      'wonder.first': '처음 만난 등불이에요',
      'wonder.how': '이렇게 싸워요',
      'wonder.pageTitle': '새 조합식을 하나 골라요',
      'wonder.pageSub': '고른 조합식과 재료 등불 하나를 바로 받아요. 이번 모험이 끝날 때까지 쓸 수 있어요.',
      'wonder.pageGift': '재료 {name} ★{g} 받기',
      'wonder.pageUp': '{name} 더 세게 +40%',
      'wonder.pageUpTag': '강화',
      'wonder.pageNew': '새 등불',
      'wonder.pageGot': '{name} 조합식을 배웠어요',
      'wonder.pageUpGot': '{name}이 더 세졌어요',
      'wonder.strip': '이번 판 조합',
      'wonder.rail': '조합 목록 · 좌우로 넘기기', 'wonder.next': '다음 ›', 'wonder.nextAria': '다음 조합 보기',
      'wonder.bookTitle': '이번 모험의 조합식',
      'wonder.bookSub': '조합식은 모험을 시작할 때마다 새로 섞여요. 두 재료가 모두 ★2 이상이면 겹쳐서 만들고, 둘 중 높은 별을 이어받아요.',
      'wonder.bookGrow': '만든 등불은 같은 등불끼리, 또는 같은 별의 재료를 먹여서 키워요.',
      'wonder.bookLegend': '★6 이상인 서로 다른 특별한 등불 둘을 겹치면 전설이 돼요. 무엇이 나올지는 모험마다 달라요.',
      'wonder.need': '{name} ★2 이상',
      'wonder.lack': '{a} ★2가 더 필요해요',
      'wonder.lackBoth': '{a} ★2와 {b} ★2가 필요해요',
      'wonder.ready': '지금 만들 수 있어요',
      'wonder.have': '정원에 있어요',
      'wonder.boost': '강화 +{n}%',
      'wonder.soul': '영혼 {n}',
      'wonder.jackpot': '잭팟',
      'wonder.gift': '선물!',
      'wonder.jar': '꿀단지 {a}/12',
      'wonder.souls': '거둔 영혼 {n} · 공격력 +{p}%',
      'wonder.cd': '기술 {s}초마다',
      'wonder.auraNear': '옆 등불 {n}개가 빨라졌어요',
      'wonder.guide': '특별한 등불 {a} / {b}',
      'wonder.guideHow': '서로 다른 두 등불을 ★2 이상으로 키워 겹치면 저마다 다르게 싸우는 등불이 태어나요. 어떤 둘이 짝인지는 모험을 시작할 때마다 바뀌고, 스테이지를 깰 때마다 조합식을 하나씩 더 골라요.',
      'wonder.oldRecipes': '오늘의 도전과 주간 규칙의 조합식 {a} / {b}',
      'wonder.tip': '두 재료가 ★2가 되면 겹쳐 보세요. <b>특별한 등불</b>이 태어나요.',
      'wonder.new': '특별한 등불 열두 개가 생겼어요',
      'wonder.newKeep': '하던 모험 계속하기',
      'wonder.newStart': '여기까지 하고 새 모험 시작',
      'wonder.newBody': '이제 조합식이 모험마다 새로 섞이고, 조합한 등불은 저마다 다르게 싸워요. 하던 모험은 예전 규칙으로 이어지고, 새 모험부터 만날 수 있어요. 여기서 끝내도 별과 빛 조각은 그대로 받아요.',
      'wonder.eat': '재료를 먹고 자랐어요',
      'guide.title': '도감', 'guide.lanterns': '등불', 'guide.recipes': '조합식 {a} / {b}', 'guide.foes': '그림자', 'guide.help': '도움말',
      'guide.recipeHow': '서로 다른 두 등불(같은 별)을 겹치면 특별한 등불이 돼요. 처음 만든 조합은 여기에 남아요.',
      'guide.unknown': '???', 'guide.gate': '두 등불 모두 강화 Lv{n} 필요', 'guide.abilities': '강화 능력',
      'guide.helpText': '소환으로 등불을 뽑아 빈 칸에 놓아요. 같은 등불 두 개를 겹치면 별이 하나 올라가요(끝이 없어요). 종류별 강화는 그 종류의 모든 등불을 함께 키워요. 5레벨마다 새 능력, 10레벨마다 셋 중 하나를 골라요.',
      'guide.healFade': '한 적이 받는 회복량은 처음 치료받은 뒤 {n}초마다 절반으로 줄어요 (오늘·이번 주 도전 제외)', 'guide.hp': '체력 {n}', 'guide.armor': '갑옷 {n}',
      'shop.title': '영구 강화', 'shop.note': '모험이 끝날 때마다 빛 조각을 받아요. 더 멀리 갈수록 더 많이 받아요. 강화에는 끝이 없어요.',
      'shop.buy': '강화 · {n}', 'shop.poor': '빛 조각 {n} 필요', 'shop.lv': 'Lv {n}', 'shop.bought': '{name} Lv {n}!',
      'meta.pow.name': '등불의 힘', 'meta.pow.desc': '모든 등불 피해 +10% (레벨마다)',
      'meta.gold.name': '든든한 주머니', 'meta.gold.desc': '시작 금화 +20, 다음 단계마다 +5 (레벨마다)',
      'meta.life.name': '큰 심장', 'meta.life.desc': '등불 심장 +2 (레벨마다)',
      'meta.luck.name': '행운', 'meta.luck.desc': '소환할 때 별 2개가 나올 확률이 올라가요',
      'meta.bounty.name': '반짝 사냥', 'meta.bounty.desc': '처치 금화 +4% (레벨마다)',
      'meta.lucky.name': '대박 소환', 'meta.lucky.desc': '가끔 소환하자마자 가진 최고 등불 바로 아래 등급(최소 ★3)이 나와요. 레벨마다 확률이 올라요',
      'game.lucky': '대박 소환!', 'game.luckySub': '{name} ★{n}이 바로 나왔어요', 'guide.firstGot': '처음 얻은 날 {d}', 'fmt.day': '{y}년 {m}월 {d}일',
      'meta.now': '지금 {a} → 다음 {b}',
      'hud.wave': '웨이브', 'hud.speed': '속도', 'hud.sound': '소리', 'hud.pause': '일시정지',
      'game.summon': '소환', 'game.summonCost': '소환 {n}', 'game.pity': '{n}번 뒤 ★2 보장', 'game.pityNow': '이번엔 ★2 보장!',
      'flow.details': '안내', 'flow.short': '자동', 'flow.on': '자동 진행 끄기', 'flow.off': '자동 진행 켜기', 'flow.ready': '소환·배치 후 첫 웨이브는 직접 시작해요', 'flow.empty': '등불이 없어서 자동 시작을 기다려요', 'flow.manual': '준비되면 웨이브 시작을 눌러요', 'flow.wait': '다음 웨이브 자동 · 끄면 기다려요', 'flow.count': '{n}초 뒤 자동 · 끄면 기다려요',
      'game.upgrade': '강화', 'game.call': '웨이브 시작', 'game.next': '다음 웨이브', 'game.early': '일찍 부르면 +{n}', 'game.auto': '{n}초 뒤 자동', 'game.coming': '막는 중…', 'game.lastWave': '마지막 웨이브 진행 중',
      'game.handEmpty': '소환을 눌러 등불을 뽑아요', 'game.handHint': '등불을 고르고 빈 칸이나 같은 등불을 눌러요',
      'game.placeHere': '여기에 놓기', 'game.sellHand': '판매 +{n}', 'game.sold': '금화 +{n}',
      'game.merge': '합치기', 'game.sell': '판매 +{n}', 'game.sellSure': '정말 팔까요?', 'game.moveHint': '드래그로 이동·자리 교환 · 누르기는 선택·합치기 · 키보드: 등불 선택 후 Shift+방향키', 'game.dragHint': '드래그로 이동·자리 교환 · 누르기는 선택·합치기', 'game.keyHint': '키보드: 등불 선택 후 Shift+방향키',
      'game.noMerge': '이 둘은 합칠 수 없어요', 'game.noTile': '여기엔 놓을 수 없어요', 'game.gold': '금화가 부족해요', 'game.gate': '두 등불 모두 강화 Lv{n}이 되면 합칠 수 있어요',
      'game.recipeNear': '숨은 조합 재료 {a}/{b} 모음', 'game.ready': '지금 가능', 'game.mergeTo': '합치기 → {c}', 'game.readyMore': '+{n}개 더', 'game.comboAria': '{a} + {b} → {c} 바로 합치기', 'game.needPiece': '{a}와 짝이 될 재료가 하나 더 필요해요', 'game.recipeNew': '새 조합!', 'game.recipeFound': '조합식 발견! 도감 {a}/{b}',
      'game.stats.dmg': '피해', 'game.stats.dps': '초당 피해', 'game.stats.rate': '속도', 'game.stats.range': '사거리', 'game.stats.slow': '둔화', 'game.stats.income': '수입', 'game.stats.splash': '범위', 'game.stats.kills': '처치', 'game.stats.dealt': '누적 피해',
      'game.grade': '★{g}', 'game.air': '하늘',
      'kup.title': '종류별 강화', 'kup.lv': 'Lv {n}', 'kup.next': 'Lv {n}까지 {k}', 'kup.cost': '{n}', 'kup.max': '',
      'kup.great': '대성공! +2 레벨', 'kup.done': '{name} Lv {n}', 'kup.dmg': '★1 기본 공격력 {a} → {b}',
      'kup.milestone': '새 능력: {ab}', 'kup.star': '별 등급 상승!', 'kup.pick': '하나를 골라요', 'kup.pickTitle': '{name} Lv {n} 보너스',
      'kup.owned': '이 종류 등불 {n}개', 'kup.none': '아직 이 종류 등불이 없어요',
      'leg.tier.1': '전설', 'leg.tier.2': '신화', 'leg.tier.3': '태초',
      'leg.born': '{tier} 등불 탄생!', 'leg.summoned': '소환에서 {tier} 등불이 나왔어요!', 'leg.tap': '눌러서 계속',
      'leg.sk.chain': '번개 사슬', 'leg.sk.burst': '새벽 빛', 'leg.sk.time': '멈춘 시간', 'leg.sk.stomp': '땅 울림',
      'leg.skd.chain': '앞선 적부터 {n}마리를 번개로 꿰어요', 'leg.skd.burst': '화면의 모든 적에게 빛을 터뜨리고 더 아프게 만들어요', 'leg.skd.time': '모든 적을 {s}초 동안 아주 느리게 해요', 'leg.skd.stomp': '땅에 있는 적을 {n}칸 뒤로 밀어내요', 'leg.stompFade': '같은 적은 밀릴수록 덜 밀려요 (오늘·이번 주 도전 제외)',
      'leg.dmg': '총 피해 {n}', 'leg.every': '{s}초마다', 'leg.skillLine': '{name} · {s}초마다',
      'leg.title': '전설 등불', 'leg.note': '★4 특별 등불 두 개로 전설을, 전설 두 개로 신화를 만들어요. 3장부터는 소환에서도 가끔 나와요.',
      'leg.need': '★{g} 이상 둘', 'leg.have': '재료 {a}/2', 'leg.made': '만든 적 있어요', 'leg.inRun': '지금 있어요',
      'leg.up': '스킬 Lv {n}', 'leg.upNext': 'Lv {n}: {what}', 'leg.upDone': '{name} 스킬 Lv {n}', 'leg.upMs': '{skill} 강화!',
      'leg.f.cd': '{a}→{b}초마다', 'leg.f.chain': '번개 {a}→{b}마리', 'leg.f.echo': '빛 {a}→{b}번', 'leg.f.slowT': '멈춤 {a}→{b}초', 'leg.f.push': '밀기 {a}→{b}칸',
      'leg.chance': '전설 {p}%', 'leg.near': '{name} 재료 {a}/2',
      'guide.legends': '전설 등불 {a} / {b}', 'guide.legendHow': '모험에서는 ★6 이상인 서로 다른 특별한 등불 둘을 겹치면 전설이 돼요. 무엇이 나올지는 모험마다 달라요. ★8 이상인 서로 다른 전설 둘은 신화로, ★10 이상인 신화 둘은 태초의 빛으로. 전설은 저마다 길 전체를 흔드는 스킬이 있고, 스킬 강화에는 끝이 없어요. 아래 짝은 오늘의 도전과 주간 규칙의 조합식이에요.',
      'wave.n': '웨이브 {n}', 'wave.clear': '웨이브 {n} 클리어', 'wave.gold': '금화 +{n}', 'wave.boss': '큰 그림자가 다가와요!', 'wave.next': '다음: 웨이브 {n}', 'wave.of': ' / {n}', 'wave.nextShort': '다음 {n}', 'wave.moreFoes': '그림자 {n}종류 더 보기', 'wave.last': '마지막 웨이브예요', 'wave.lastHint': '남은 그림자를 모두 막으면 승리!', 'wave.newFoe': '새 적이 와요: {list}', 'wave.mini': '중간 보스 웨이브', 'wave.bigBoss': '보스 웨이브', 'wave.bossIn': '{name} 등장!', 'wave.tagMini': '중간 보스', 'wave.tagBoss': '보스',
      'wave.friend': '친구 기록을 넘는 웨이브!', 'wave.daily': '오늘의 도전', 'wave.weekly': '이번 주 규칙', 'wave.endless': '끝없는 밤',
      'combo.found': '새 짝꿍 발견!', 'combo.any': '짝꿍!', 'streak': '{n}연속!', 'praise.near': '아슬아슬!', 'praise.spot': '명당!', 'praise.spotTag': '명당', 'game.multi': '×{n}', 'early': '일찍 불러서 금화 +{n}',
      'end.stageWin': '{s} 지켰어요!', 'end.next': '다음 단계 {s}', 'end.carry': '등불·금화·강화가 그대로 이어져요', 'end.nextLives': '다음 단계는 등불 심장 {n}개로 시작해요',
      'end.runOver': '모험 끝', 'end.reached': '{s}까지 갔어요', 'end.shards': '빛 조각 +{n}', 'end.shardWaves': '(웨이브 {n} 도달 보상 포함)', 'end.newBest': '새 최고 기록!',
      'end.again': '다시 모험', 'end.toShop': '영구 강화하러 가기', 'end.toTitle': '처음 화면', 'end.share': '기록 공유하기', 'end.retry': '다시 하기',
      'end.chapter': '챕터 {c} 모두 지킴!', 'end.treasure': '보물 하나를 골라요',
      'tr.gold': '금화 +{n}', 'tr.heal': '등불 심장 모두 회복', 'tr.lantern': '★2 등불 2개',
      'end.dailyOver': '오늘의 도전 끝', 'end.weeklyOver': '이번 주 규칙 끝', 'end.waves': '웨이브 {n}까지 버텼어요', 'end.dayBest': '이날 최고 기록!', 'end.weekBest': '이번 주 최고 기록!', 'end.bestWas': '최고: 웨이브 {n}',
      'end.beatFriend': '친구를 이겼어요!', 'end.missFriend': '친구 기록에 못 미쳤어요',
      'end.lostAt': '가장 크게 뚫린 웨이브: {n} (심장 −{k})', 'end.bossLeft': '{name} 체력이 {p}%만 남아 있었어요. 아까워요!', 'end.leftWaves': '끝까지 {n}웨이브만 남았었어요',
      'end.tip.air': '하늘로 오는 그늘나방이 많이 샜어요. 강화로 하늘 공격을 키워 보세요.',
      'end.tip.ground': '길이 꺾이는 곳에 등불을 모으면 같은 적을 더 오래 때려요.',
      'end.tip.armor': '껍질이의 갑옷에 막혔어요. 햇살 렌즈 계열이 갑옷을 무시해요.',
      'pause.title': '잠시 멈춤', 'pause.resume': '계속하기', 'pause.quit': '처음 화면으로', 'pause.giveUp': '모험 그만두기', 'pause.giveUpSure': '한 번 더 누르면 모험이 끝나요',
      'set.title': '설정', 'set.sound': '소리', 'set.music': '음악', 'set.dmg': '피해 숫자 보기', 'set.shake': '화면 흔들림', 'set.auto': '웨이브 자동 시작', 'set.lang': '언어 · Language',
      'set.backup': '기록 백업 · 가져오기', 'set.verify': '친구 기록 확인', 'set.reset': '진행 기록 지우기', 'set.resetSure': '한 번 더 누르면 모두 지워져요', 'set.resetDone': '지웠어요', 'set.close': '닫기',
      'set.about': '등불 정원 v{v} · 그림과 소리 모두 코드로 만든 오리지널 게임 · 인터넷 없이도 돼요',
      'bk.title': '기록 백업', 'bk.note': '진행 기록은 이 기기의 브라우저에만 있어요. 브라우저 데이터를 지우거나 기기를 바꾸기 전에 파일로 저장해 두세요.',
      'bk.export': '파일로 저장', 'bk.copy': '글자로 복사', 'bk.place': '백업 글자를 여기에 붙여 넣어도 돼요', 'bk.file': '파일에서 가져오기', 'bk.import': '붙여 넣은 글자 가져오기',
      'bk.saved': '백업 파일을 저장했어요', 'bk.saveFail': '파일 저장이 안 되면 글자로 복사해 주세요', 'bk.copied': '백업 글자를 복사했어요. 메모장 같은 곳에 보관하세요', 'bk.pasteFirst': '먼저 백업 글자를 붙여 넣어 주세요',
      'bk.empty': '등불 정원 기록이 없는 백업이에요', 'bk.bad': '백업 내용을 읽을 수 없어요', 'bk.loaded': '기록을 가져왔어요',
      'vf.title': '친구 기록 확인', 'vf.note': '친구가 보낸 오늘의 도전이나 이번 주 규칙 기록 코드를 붙여 넣으면, 같은 판을 처음부터 다시 돌려서 점수가 진짜인지 확인해요.',
      'vf.check': '확인하기', 'vf.play': '같은 판으로 도전하기 · 목표 웨이브 {n}', 'vf.none': '기록 코드를 찾지 못했어요.', 'vf.running': '같은 판을 다시 돌려 보는 중…', 'vf.broken': '코드가 깨졌거나 잘못됐어요.',
      'vf.ok': '진짜 기록이에요: 웨이브 {n}', 'vf.bad': '다시 돌려 보니 웨이브 {a}까지만 가요 (주장: {b})', 'vf.mine': '내 기록: 웨이브 {n}', 'vf.dayHead': '{d} 도전 · {mod}', 'vf.weekHead': '{w} 규칙 · {mod}',
      'copy.fail': '복사가 안 돼요. 직접 복사해 주세요', 'copy.shared': '기록을 복사했어요. 친구에게 붙여 넣어 보내세요',
      'share.text': '🏮 등불 정원 {title}\n웨이브 {n}까지 버텼어요. 같은 판으로 이겨 볼래요?\n{url}',
      'day.label': '{m}월 {d}일', 'week.label': '{y}년 {w}주차',
      'daily.info': '{map} · {mod} · {rec}', 'daily.rec': '최고 웨이브 {n}', 'daily.noRec': '아직 기록 없음',
      'resume': '이어서 지켜요 · 웨이브 {n}', 'game.laidOut': '가져온 등불을 길 가까이 놓았어요 · 드래그로 자리를 바꿔요',
      'tip.0': '<b>소환</b>을 눌러 등불을 뽑아 보세요. 빈 칸에 바로 놓여요. 정원이 가득 차면 아래 손에 보관해요.',
      'tip.1': '손의 등불을 누른 뒤 <b>반짝이는 빈 칸</b>을 눌러 놓아요.',
      'tip.2': '<b>웨이브 시작</b>을 눌러요. 다음 등불은 길이 꺾이는 안쪽에 놓으면 더 오래 공격해요.',
      'tip.3': '잘 막았어요! <b>강화</b>를 누르면 한 종류의 등불이 모두 함께 세져요. 강화에는 끝이 없어요.',
      'tip.watch': '등불이 알아서 지켜요. 그동안 금화가 모이면 <b>소환</b>을 더 해 보세요.', 'tip.extra': '알아 두면 좋아요',
      'tip.ok': '알겠어요', 'tip.skip': '건너뛰기',
      'tip.m1': '좋아요! <b>소환</b>을 한 번 더 눌러요. 이번엔 <b>똑같은 등불</b>이 나와요.',
      'tip.m2': '똑같은 등불이에요! <b>합치기</b>를 누르면 둘이 합쳐져요.',
      'tip.mergeYay': '첫 합치기! 별이 올라갔어요',
      'game.shiny': '반짝이 등불!', 'game.shinyNew': '반짝이 도감 {a}/{b}', 'game.shinyTag': '반짝이',
      'guide.book': '도감 {a} / {b}', 'guide.bookParts': '조합 {r}/{rb} · 전설 {l}/{lb} · 반짝이 {s}/{sb}',
      'guide.shiny': '반짝이 등불 {a} / {b}', 'guide.shinyHow': '소환하면 아주 가끔 반짝이 등불이 나와요. 힘은 같지만 무지개빛으로 빛나고, 합쳐도 반짝임이 남아요. 반짝이로 만든 조합 등불과 전설도 도감에 들어가요.',
      'title.deco': '정원 장식 {n}개 · 챕터를 깰 때마다 하나씩 늘어요', 'title.decoNone': '챕터를 깰 때마다 정원에 장식이 하나씩 생겨요',
      'deco.new': '정원에 새 장식이 생겼어요!', 'deco.gold': '황금',
      'deco.0': '꽃밭', 'deco.1': '버섯 가족', 'deco.2': '징검다리', 'deco.3': '돌 석등', 'deco.4': '작은 연못', 'deco.5': '풍경',
      'deco.6': '나무 그네', 'deco.7': '반딧불 병', 'deco.8': '나무 벤치', 'deco.9': '꽃 아치', 'deco.10': '나비 떼', 'deco.11': '별빛 분수',
      'close': '닫기', 'back': '뒤로', 'locked': '잠김'
    },
    en: {
      "cg.datedKeep":"Keep saved run",
      "cg.datedAbandon":"Abandon and start new",
      "cg.datedResume":"Resume {mode} · {date}",
      "cg.datedNew":"Start new {mode}…",
      "cg.datedReplace":"Leave the saved {mode} from {date} and start the new challenge? The saved run cannot be restored.",
      "cg.datedConflict":"The save changed or could not be verified. The previous run was not overwritten.",
      "cg.challengeResume":"Resume saved wave {n}",
      "cg.challengeGoal":"Set your first record",
      "cg.pitch":"Summon lanterns, set them by the path and merge matching ones to hold the garden.",
      "cg.firstGoal":"First goal: merge a pair, then defend your first wave",
      "cg.lesson":"First lantern · {n}/4",
      "input.explicitMerge":"Choose an empty tile. Use the Merge button to combine lanterns.",
      "bk.writeFail":"Could not save. Your existing records were kept. Free space and try again.",
      "bk.rollbackFail":"Import failed and storage recovery could not be verified. Keep this window open and check your previous backup.",

      "input.help":"Arrows move · Enter select/swap · Esc cancel | Pad: direction/A/B · LB/RB buttons · Start pause",
      "input.cell":"Column {x}, row {y}", "input.stars":"★{n}", "input.land":"Buildable", "input.path":"Path or obstacle", "input.carry":"Choose a destination and confirm",

      "terrain.lookout":"▲ Lookout: range +20%, damage −10%",
      "terrain.sunbed":"☀ Sunbed: damage +20%, range −15%",
      "native.checkpoint": "YOUR WAITING GARDEN",
      "native.party": "{n} lanterns \u00b7 {l} light \u00b7 {g} gold",
      "native.intermission": "THE GARDENER\u2019S REST",
      "native.fullscreen": "Full screen",
      "native.window": "Return to window",
      "native.fullscreenFail": "Full screen is unavailable in this environment.",
      "native.keys": "Space next wave \u00b7 S summon \u00b7 M merge all \u00b7 U upgrade \u00b7 F speed \u00b7 Esc back / pause",
      "native.wave": "Wave {n} / {total}",

      'title.edition': 'A moonlit defense adventure',
      'board.label': 'Lantern Garden battlefield', 'drag.blocked': 'This tile cannot hold a lantern',
      'placement.details': 'Lantern stats and range',
      'placement.ground': 'Reaches {n}% of the path',
      'placement.air': '{n}% of the air route',
      'placement.lowAir': '60% air damage',
      'placement.noAir': 'Cannot hit air',
      'placement.note': 'Travel inside range, not predicted damage',
      'placement.delta': '{name}: ground {a} → {b}% / air {c} → {d}%',
      'drag.paths': '{name}: ground segments {a} → {b}',
      'field.title': 'Keeper’s field notes', 'field.entry': 'The shadow gate',
      'field.entryNote': 'The next shadow enters here. Stone arrows reveal its ground route.',
      'field.lanterns': 'Plan before dropping', 'field.lanternsNote': 'Drag a lantern to compare ground coverage. A drop on an occupied tile swaps the pair instead of merging.',
      'end.kickerClear': 'Garden secured', 'end.kickerChapter': 'Chapter secured', 'end.kickerRetreat': 'Expedition record',
      'end.kickerTrial': 'Trial record', 'end.onward': 'Next garden', 'end.onwardNote': 'Chapter {c} / Stage {s}',

      'goal.place': 'Choose a lantern from your hand and place it on an empty tile', 'goal.twin': 'Summon one more matching lantern', 'goal.merge': 'Use Merge to upgrade the pair',
      'goal.clear': 'Wave {n} cleared', 'goal.next': 'Next enemy: {enemy}',
      'drag.swapPreview': 'Swap with {name}', 'drag.movePreview': 'Move to an empty tile', 'drag.more': 'More path segments in range: {a} → {b}', 'drag.count': 'Path segments in range: {a} → {b}',
      'formation.title': 'Tactical layouts A / B', 'formation.hint': 'Save between waves, try a new layout, then restore in one tap. Save again after merging or selling lanterns.',
      'formation.busy': 'Save or restore your tactical layout after the battle ends.',
      'formation.saveA': 'Save A', 'formation.useA': 'Place A', 'formation.saveB': 'Save B', 'formation.useB': 'Place B',
      'formation.changed': 'Save again', 'formation.saved': 'Layout {slot} saved', 'formation.restored': 'Layout {slot} restored',
      'formation.invalid': 'Lanterns changed or battle is active. Save again between waves.',
      'goal.summon': 'First goal · summon a lantern onto an empty tile',
      'goal.wave': 'Ready · start the wave and earn your first reward',
      'goal.defend': 'Defend wave {n} and grow your lanterns',
      'goal.upgrade': 'Try Upgrade · every lantern of that kind gets stronger',
      'app.title': 'Lantern Garden', 'app.sub': '등불 정원',
      'app.desc': 'A cozy random defense: summon lanterns, merge them, and grow them forever to guard the night garden',
      'gift.shards': 'Light shards +{n}', 'lang.toggle': '한', 'lang.name': 'English', 'lang.switched': 'Switched to English',
      'title.tag': 'Summon, merge and grow lanterns to guard the garden',
      'head.title': 'Where shall we begin?', 'head.sub': 'You can pass the first stages you already know.', 'head.from': 'From {s}', 'head.gift': 'Start in an empty garden with {g} gold and the recipes of the stages passed ({n})', 'head.full': 'Stars and your best count here', 'head.back': 'Back',
      'head.newBest': 'New best with a head start!', 'head.apart': 'Stars and your best only grow in adventures from 1-1.', 'head.start': 'Summon lanterns with the gold you saved', 'wonder.pageMore': '· {n} more',
      'title.start': 'Start Adventure', 'title.continue': 'Continue', 'title.firstTime': 'One tap and you\'re in',
      'title.best': 'Best {s}', 'title.bestNone': 'Ready for your first adventure?', 'title.shards': '{n} light shards', 'sea.left': 'Days left: {n}', 'sea.lastDay': 'Last day', 'sea.best': 'best this season {s}', 'sea.start': '{name}: {gift}', 'sea.runName': 'Saved season effect', 'sea.runGold': 'Combat gold +{n}%', 'sea.runHearts': 'Starting heart lights +{n}%', 'sea.runSpeed': 'Attack rate +{n}%', 'sea.runLuck': 'Luck +{n} levels', 'sea.runShards': 'Adventure light shards +{n}%',
      'title.daily': 'Daily', 'title.weekly': 'Weekly', 'title.shop': 'Upgrades', 'title.guide': 'Codex', 'title.map': 'Map', 'title.settings': 'Settings',
      'title.locked': 'After stage 1-1', 'title.hub': '← All games',
      'title.runAt': 'from stage {s}',
      'maps.title': 'Adventure Map', 'maps.chapter': 'Chapter {c}', 'maps.boss': 'Boss', 'maps.reached': 'Visited', 'maps.here': 'You are here',
      'maps.note': 'Stages follow one after another. If you fall, you start over, but your stars, upgrades and codex stay.',
      'maps.go': 'Continue this adventure', 'maps.start': 'Start Adventure', 'maps.notYet': 'Not visited yet', 'maps.stars': '{n} stars',
      'maps.waves': '{n} waves', 'maps.endless': 'Endless Night',
      'wonder.born': 'New combination!',
      'wonder.again': 'Here it is again!',
      'wonder.first': 'You have never met this one',
      'wonder.how': 'How it fights',
      'wonder.pageTitle': 'Pick a new recipe',
      'wonder.pageSub': 'You learn the recipe and get one of its parts right away. It is yours until this adventure ends.',
      'wonder.pageGift': 'Comes with {name} ★{g}',
      'wonder.pageUp': '{name} hits harder +40%',
      'wonder.pageUpTag': 'Power up',
      'wonder.pageNew': 'New',
      'wonder.pageGot': 'You learned {name}',
      'wonder.pageUpGot': '{name} grew stronger',
      'wonder.strip': 'This run',
      'wonder.rail': 'Recipes · scroll horizontally', 'wonder.next': 'Next ›', 'wonder.nextAria': 'Show next recipe',
      'wonder.bookTitle': 'Recipes of this adventure',
      'wonder.bookSub': 'Recipes are shuffled every time an adventure starts. Overlap the two parts once both have ★2 or more. The result keeps the higher star.',
      'wonder.bookGrow': 'Grow a wonder with its twin, or feed it one of its parts with the same stars.',
      'wonder.bookLegend': 'Overlap two different wonders with ★6 or more to make a legend. Which one you get changes every adventure.',
      'wonder.need': '{name} ★2 or more',
      'wonder.lack': 'Needs {a} ★2',
      'wonder.lackBoth': 'Needs {a} ★2 and {b} ★2',
      'wonder.ready': 'Ready to make now',
      'wonder.have': 'In your garden',
      'wonder.boost': 'Power +{n}%',
      'wonder.soul': 'Souls {n}',
      'wonder.jackpot': 'Jackpot',
      'wonder.gift': 'A gift!',
      'wonder.jar': 'Pot {a}/12',
      'wonder.souls': '{n} souls · power +{p}%',
      'wonder.cd': 'Skill every {s}s',
      'wonder.auraNear': 'Speeding up {n} neighbours',
      'wonder.guide': 'Wonder lanterns {a} / {b}',
      'wonder.guideHow': 'Raise two different lanterns to ★2 or more and overlap them: a lantern that fights in its own way is born. Which two make which one changes every adventure, and every stage you clear lets you pick one more recipe.',
      'wonder.oldRecipes': 'Recipes of the daily and weekly challenges {a} / {b}',
      'wonder.tip': 'When both parts reach ★2, overlap them. A <b>wonder lantern</b> is born.',
      'wonder.new': 'Twelve wonder lanterns are here',
      'wonder.newKeep': 'Keep going with this adventure',
      'wonder.newStart': 'End it here and start a new one',
      'wonder.newBody': 'Recipes are now shuffled for every adventure, and every combined lantern fights in its own way. The adventure you are in keeps its old rules; the new ones start with your next adventure. Ending here still pays your stars and light shards.',
      'wonder.eat': 'It ate its part and grew',
      'guide.title': 'Codex', 'guide.lanterns': 'Lanterns', 'guide.recipes': 'Recipes {a} / {b}', 'guide.foes': 'Shadows', 'guide.help': 'How to play',
      'guide.recipeHow': 'Drop two different lanterns with the same stars onto each other to make a special lantern. Every recipe you discover is kept here.',
      'guide.unknown': '???', 'guide.gate': 'Both lanterns need upgrade Lv{n}', 'guide.abilities': 'Upgrade skills',
      'guide.helpText': 'Summon lanterns and set them on empty tiles. Drop two identical lanterns together to add a star, with no limit. Upgrading a kind powers up every lantern of that kind. Every 5 levels unlocks a skill, and every 10 levels you pick one of three bonuses.',
      'guide.healFade': 'Heals on the same shadow halve every {n} seconds (not in daily or weekly runs)', 'guide.hp': 'HP {n}', 'guide.armor': 'Armor {n}',
      'shop.title': 'Forever Upgrades', 'shop.note': 'Every adventure pays out light shards, and going further pays more. These upgrades never cap out.',
      'shop.buy': 'Upgrade · {n}', 'shop.poor': 'Need {n} shards', 'shop.lv': 'Lv {n}', 'shop.bought': '{name} Lv {n}!',
      'meta.pow.name': 'Lantern Power', 'meta.pow.desc': '+10% damage for every lantern (per level)',
      'meta.gold.name': 'Deep Pockets', 'meta.gold.desc': '+20 starting gold and +5 every new stage (per level)',
      'meta.life.name': 'Big Heart', 'meta.life.desc': '+2 heart lights (per level)',
      'meta.luck.name': 'Lucky Star', 'meta.luck.desc': 'Better odds of a 2-star summon',
      'meta.bounty.name': 'Sparkle Hunt', 'meta.bounty.desc': '+4% gold per defeat (per level)',
      'meta.lucky.name': 'Jackpot Summon', 'meta.lucky.desc': 'Now and then a summon lands one grade below your best lantern (★3 at least). Better odds every level',
      'game.lucky': 'Jackpot summon!', 'game.luckySub': '{name} ★{n}, straight away', 'guide.firstGot': 'First found {d}', 'fmt.day': '{m} {d}, {y}',
      'meta.now': 'Now {a} → next {b}',
      'hud.wave': 'Wave', 'hud.speed': 'Speed', 'hud.sound': 'Sound', 'hud.pause': 'Pause',
      'game.summon': 'Summon', 'game.summonCost': 'Summon {n}', 'game.pity': 'Sure ★2 in {n}', 'game.pityNow': 'Sure ★2 now!',
      'flow.details': 'Info', 'flow.short': 'Auto', 'flow.on': 'Turn auto off', 'flow.off': 'Turn auto on', 'flow.ready': 'Summon and place, then start the first wave yourself', 'flow.empty': 'Auto-start waits until a lantern is placed', 'flow.manual': 'Start the wave when you are ready', 'flow.wait': 'Next wave is automatic · turn off to wait', 'flow.count': 'Auto in {n}s · turn off to wait',
      'game.upgrade': 'Upgrade', 'game.call': 'Start Wave', 'game.next': 'Next Wave', 'game.early': 'Call early +{n}', 'game.auto': 'auto in {n}s', 'game.coming': 'Incoming…', 'game.lastWave': 'Final wave underway',
      'game.handEmpty': 'Tap Summon to get a lantern', 'game.handHint': 'Pick a lantern, then tap an empty tile or a matching lantern',
      'game.placeHere': 'Place here', 'game.sellHand': 'Sell +{n}', 'game.sold': '+{n} gold',
      'game.merge': 'Merge', 'game.sell': 'Sell +{n}', 'game.sellSure': 'Sell it?', 'game.moveHint': 'Drag to move or swap · Tap to select or merge · Keyboard: select, then Shift+arrow', 'game.dragHint': 'Drag to move or swap · Tap to select or merge', 'game.keyHint': 'Keyboard: select, then Shift+arrow',
      'game.noMerge': 'These two can\'t merge', 'game.noTile': 'Can\'t place it here', 'game.gold': 'Not enough gold', 'game.gate': 'Both kinds need upgrade Lv{n} to merge',
      'game.recipeNear': 'Hidden recipe: {a} of {b} found', 'game.ready': 'Ready now', 'game.mergeTo': 'Merge → {c}', 'game.readyMore': '+{n} more', 'game.comboAria': 'Combine {a} + {b} → {c} now', 'game.needPiece': '{a} needs one more ingredient to pair with', 'game.recipeNew': 'New recipe!', 'game.recipeFound': 'Recipe found! Codex {a}/{b}',
      'game.stats.dmg': 'Damage', 'game.stats.dps': 'DPS', 'game.stats.rate': 'Speed', 'game.stats.range': 'Range', 'game.stats.slow': 'Slow', 'game.stats.income': 'Income', 'game.stats.splash': 'Splash', 'game.stats.kills': 'Defeats', 'game.stats.dealt': 'Total dmg',
      'game.grade': '★{g}', 'game.air': 'Air',
      'kup.title': 'Upgrade by type', 'kup.lv': 'Lv {n}', 'kup.next': '{k} to Lv {n}', 'kup.cost': '{n}', 'kup.max': '',
      'kup.great': 'Great success! +2 levels', 'kup.done': '{name} Lv {n}', 'kup.dmg': '★1 basic attack {a} → {b}',
      'kup.milestone': 'New skill: {ab}', 'kup.star': 'Star rank up!', 'kup.pick': 'Pick one', 'kup.pickTitle': '{name} Lv {n} bonus',
      'kup.owned': '{n} of this kind on the field', 'kup.none': 'None of this kind yet',
      'leg.tier.1': 'Legendary', 'leg.tier.2': 'Mythic', 'leg.tier.3': 'Primordial',
      'leg.born': 'A {tier} lantern awakens!', 'leg.summoned': 'A {tier} lantern from a summon!', 'leg.tap': 'Tap to continue',
      'leg.sk.chain': 'Chain Lightning', 'leg.sk.burst': 'Dawnburst', 'leg.sk.time': 'Time Stop', 'leg.sk.stomp': 'Earthshake',
      'leg.skd.chain': 'Lightning threads the {n} shadows nearest the garden', 'leg.skd.burst': 'Light bursts on every shadow on screen and makes them fragile', 'leg.skd.time': 'Every shadow crawls for {s}s', 'leg.skd.stomp': 'Pushes ground shadows {n} tiles back', 'leg.stompFade': 'Each push on the same shadow is shorter (not in daily or weekly runs)',
      'leg.dmg': '{n} damage in total', 'leg.every': 'every {s}s', 'leg.skillLine': '{name} · every {s}s',
      'leg.title': 'Legendary lanterns', 'leg.note': 'Two ★4 special lanterns make a legend, two legends make a myth. From chapter 3, a summon can bring one too.',
      'leg.need': 'two at ★{g}+', 'leg.have': 'Parts {a}/2', 'leg.made': 'Made before', 'leg.inRun': 'In this run',
      'leg.up': 'Skill Lv {n}', 'leg.upNext': 'Lv {n}: {what}', 'leg.upDone': '{name} skill Lv {n}', 'leg.upMs': '{skill} grows!',
      'leg.f.cd': 'every {a}→{b}s', 'leg.f.chain': 'lightning {a}→{b}', 'leg.f.echo': 'light {a}→{b} bursts', 'leg.f.slowT': 'stop {a}→{b}s', 'leg.f.push': 'push {a}→{b} tiles',
      'leg.chance': 'Legend {p}%', 'leg.near': '{name} parts {a}/2',
      'guide.legends': 'Legendary lanterns {a} / {b}', 'guide.legendHow': 'In an adventure, overlap two different wonders at ★6 or more to make a legend; which one you get changes every adventure. Two different legends at ★8 or more make a myth, two myths at ★10 or more the first light. Every legend has a skill that shakes the whole path, and its skill upgrades never end. The pairs below are the recipes of the daily and weekly challenges.',
      'wave.n': 'Wave {n}', 'wave.clear': 'Wave {n} cleared', 'wave.gold': '+{n} gold', 'wave.boss': 'A big shadow is coming!', 'wave.next': 'Next: wave {n}', 'wave.of': ' / {n}', 'wave.nextShort': 'Next {n}', 'wave.moreFoes': 'Show {n} more kinds of shadow', 'wave.last': 'This is the final wave', 'wave.lastHint': 'Stop every last shadow to win!', 'wave.newFoe': 'New shadows: {list}', 'wave.mini': 'Mini boss wave', 'wave.bigBoss': 'Boss wave', 'wave.bossIn': '{name} is here!', 'wave.tagMini': 'Mini boss', 'wave.tagBoss': 'Boss',
      'wave.friend': 'This wave beats your friend!', 'wave.daily': 'Daily Challenge', 'wave.weekly': 'Weekly Rule', 'wave.endless': 'Endless Night',
      'combo.found': 'New buddy pair!', 'combo.any': 'Buddies!', 'streak': '{n} in a row!', 'praise.near': 'Close call!', 'praise.spot': 'Best spot!', 'praise.spotTag': 'Best spot', 'game.multi': '×{n}', 'early': 'Called early: +{n} gold',
      'end.stageWin': 'Stage {s} saved!', 'end.next': 'Next stage {s}', 'end.carry': 'Your lanterns, gold and upgrades come along', 'end.nextLives': 'The next stage starts with {n} heart lights',
      'end.runOver': 'Adventure over', 'end.reached': 'You reached {s}', 'end.shards': '+{n} light shards', 'end.shardWaves': '(includes {n} for the wave reached)', 'end.newBest': 'New best!',
      'end.again': 'New Adventure', 'end.toShop': 'Spend shards', 'end.toTitle': 'Home', 'end.share': 'Share result', 'end.retry': 'Play again',
      'end.chapter': 'Chapter {c} complete!', 'end.treasure': 'Pick a treasure',
      'tr.gold': '+{n} gold', 'tr.heal': 'Refill all heart lights', 'tr.lantern': 'Two ★2 lanterns',
      'end.dailyOver': 'Daily Challenge done', 'end.weeklyOver': 'Weekly Rule done', 'end.waves': 'You held out to wave {n}', 'end.dayBest': 'Best of the day!', 'end.weekBest': 'Best this week!', 'end.bestWas': 'Best: wave {n}',
      'end.beatFriend': 'You beat your friend!', 'end.missFriend': 'Just short of your friend',
      'end.lostAt': 'Worst wave: {n} (−{k} heart lights)', 'end.bossLeft': '{name} had only {p}% HP left. So close!', 'end.leftWaves': 'Only {n} waves to go',
      'end.tip.air': 'Lots of flying moths got through. Upgrades that boost air attacks help.',
      'end.tip.ground': 'Lanterns grouped at the bends of the path hit each shadow for longer.',
      'end.tip.armor': 'Armored shells held out. Sun Lens lanterns ignore armor.',
      'pause.title': 'Paused', 'pause.resume': 'Resume', 'pause.quit': 'Home', 'pause.giveUp': 'End adventure', 'pause.giveUpSure': 'Tap again to end the adventure',
      'set.title': 'Settings', 'set.sound': 'Sound', 'set.music': 'Music', 'set.dmg': 'Damage numbers', 'set.shake': 'Screen shake', 'set.auto': 'Auto-start waves', 'set.lang': 'Language · 언어',
      'set.backup': 'Back up · restore', 'set.verify': 'Check a friend\'s score', 'set.reset': 'Erase progress', 'set.resetSure': 'Tap again to erase everything', 'set.resetDone': 'Erased', 'set.close': 'Close',
      'set.about': 'Lantern Garden v{v} · an original game, art and sound all made in code · works offline',
      'bk.title': 'Backup', 'bk.note': 'Your progress lives only in this browser. Save a file before clearing browser data or switching devices.',
      'bk.export': 'Save to file', 'bk.copy': 'Copy as text', 'bk.place': 'You can paste backup text here', 'bk.file': 'Load from file', 'bk.import': 'Load pasted text',
      'bk.saved': 'Backup file saved', 'bk.saveFail': 'If saving a file fails, copy it as text instead', 'bk.copied': 'Backup copied. Keep it somewhere safe', 'bk.pasteFirst': 'Paste your backup text first',
      'bk.empty': 'That backup has no Lantern Garden progress', 'bk.bad': 'Couldn\'t read that backup', 'bk.loaded': 'Progress restored',
      'vf.title': 'Check a friend\'s score', 'vf.note': 'Paste a Daily or Weekly code from a friend. The game replays the same run from the start to check the score is real.',
      'vf.check': 'Check', 'vf.play': 'Play the same run · beat wave {n}', 'vf.none': 'No score code found.', 'vf.running': 'Replaying the run…', 'vf.broken': 'That code is broken or wrong.',
      'vf.ok': 'It\'s real: wave {n}', 'vf.bad': 'The replay only reaches wave {a} (claimed {b})', 'vf.mine': 'Your best: wave {n}', 'vf.dayHead': '{d} challenge · {mod}', 'vf.weekHead': '{w} rule · {mod}',
      'copy.fail': 'Copy failed. Please copy it by hand', 'copy.shared': 'Copied! Paste it to a friend',
      'share.text': '🏮 Lantern Garden {title}\nI held out to wave {n}. Can you beat it on the same run?\n{url}',
      'day.label': '{mon} {d}', 'week.label': 'Week {w}, {y}',
      'daily.info': '{map} · {mod} · {rec}', 'daily.rec': 'best wave {n}', 'daily.noRec': 'no score yet',
      'resume': 'Back in action · wave {n}', 'game.laidOut': 'Your lanterns are placed by the path · drag to rearrange',
      'tip.0': 'Tap <b>Summon</b> to get a lantern. It appears on a free tile. A full garden keeps it in your hand below.',
      'tip.1': 'Tap a lantern in your hand, then a <b>glowing empty tile</b> to set it down.',
      'tip.2': 'Press <b>Start Wave</b>. Place the next lantern inside a bend to keep enemies in range longer.',
      'tip.3': 'Well held! <b>Upgrade</b> powers up every lantern of one kind at once, and it never caps out.',
      'tip.watch': 'The lanterns fight by themselves. Tap <b>Summon</b> again whenever you have the gold.', 'tip.extra': 'Good to know',
      'tip.ok': 'Got it', 'tip.skip': 'Skip',
      'tip.m1': 'Nice! Tap <b>Summon</b> once more. This one will be <b>the same lantern</b>.',
      'tip.m2': 'A matching lantern! Select a lantern, then tap <b>Merge</b> to combine the two.',
      'tip.mergeYay': 'First merge! A star went up',
      'game.shiny': 'Sparkle lantern!', 'game.shinyNew': 'Sparkle book {a}/{b}', 'game.shinyTag': 'Sparkle',
      'guide.book': 'Book {a} / {b}', 'guide.bookParts': 'Recipes {r}/{rb} · Legends {l}/{lb} · Sparkles {s}/{sb}',
      'guide.shiny': 'Sparkle lanterns {a} / {b}', 'guide.shinyHow': 'Once in a while a summon is a sparkle lantern. It is just as strong but shines in rainbow colours, and it keeps its sparkle when merged. Recipe lanterns and legends made from a sparkle count too.',
      'title.deco': '{n} garden decorations · one more for every chapter', 'title.decoNone': 'Every chapter you clear adds a decoration to your garden',
      'deco.new': 'A new decoration for your garden!', 'deco.gold': 'Golden',
      'deco.0': 'Flower bed', 'deco.1': 'Mushroom family', 'deco.2': 'Stepping stones', 'deco.3': 'Stone lantern', 'deco.4': 'Little pond', 'deco.5': 'Wind chime',
      'deco.6': 'Tree swing', 'deco.7': 'Firefly jar', 'deco.8': 'Wooden bench', 'deco.9': 'Flower arch', 'deco.10': 'Butterflies', 'deco.11': 'Starlight fountain',
      'close': 'Close', 'back': 'Back', 'locked': 'Locked'
    }
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---------------------------------------------------------------- game data in English (Korean lives in the engine)
  var EN = {
    tower: {
      spark: ['Ember Sprout', 'Fast single shots · hits air', 'A little lantern that flicks quick sparks. Cheap and good anywhere.'],
      mortar: ['Acorn Cannon', 'Splash · ground only', 'Lobs acorns that burst on a whole group. Can\'t reach the sky.'],
      frost: ['Frost Bloom', 'Slows everything nearby', 'Puffs cold pollen that slows shadows around it.'],
      needle: ['Dandelion Sniper', 'Long range · double vs air', 'Fires seed needles from far away. Flyers take double.'],
      lens: ['Sun Lens', 'Armor-piercing beam', 'A beam that heats up the longer it stays on one shadow. Melts right through shells.'],
      hive: ['Honey Hive', 'Income · light attack', 'Brings back honey (gold) every wave, and its bees sting nearby shadows.'],
      ember: ['Frost Ember', 'Fast shots that slow', 'A spark with a chill in it. Shadows it hits slow down.'],
      meteor: ['Shooting Star Cannon', 'Long-range splash · ground only', 'Drops falling stars on far-off groups with a sniper\'s eye.'],
      prism: ['Rainbow Lens', 'Armor-piercing beam · long range', 'Gathers light from seven colors to burn strong shadows from afar.'],
      blizzard: ['Blizzard Bloom', 'Big slow · makes shadows fragile', 'Scatters acorn-sized snowflakes that slow and weaken everything nearby.'],
      swarm: ['Bee Swarm Lantern', 'Very fast attacks · income', 'Spark-carrying bees sting nonstop and bring a little honey each wave.'],
      honeypot: ['Sunny Honey Pot', 'Big income · beam', 'A honey pot full of sunshine. Earns lots of honey and shines a gentle beam.'],
      sun: ['Tiny Sun', 'Huge beam · huge range', 'A little sun rising over the garden. Its beam melts any armor from far away.'],
      aurora: ['Aurora', 'Wide slow · big weaken', 'A curtain of night sky that slows every shadow and makes them very fragile.'],
      storm: ['Thunder Stag', 'Chain lightning · fast shots', 'A stag with lightning in its antlers. Now and then it threads the whole path with a chain of lightning.'],
      giant: ['Moss Giant', 'Earthshake · push back', 'A great giant who guards the garden. When it stamps, every shadow is pushed back.'],
      dawn: ['Dawn Crown', 'Light burst · fragile', 'A crown that holds the moment the sun comes up. It bursts with light and burns every shadow on screen.'],
      moon: ['Moon Clock', 'Time stop · big slow', 'A clock that runs on moonlight. When its hands stop, every shadow crawls.'],
      eclipse: ['Eclipse', 'Chain lightning · time stop', 'Sun and moon overlap. Time stops, and lightning threads the whole path.'],
      grove: ['World Tree', 'Light burst · push back', 'A great tree in the middle of the garden. Its roots shake the ground and its leaves burst with light.'],
      origin: ['First Light', 'Every power · endless light', 'The first light that ever shone in the garden. Lightning, light, time and earth move at once.'],
      icejail: ['Ice Jail', 'Freezes solid · shatters in chains', 'Freezes every shadow around it. One that falls while frozen shatters and takes its neighbours with it.'],
      starfall: ['Starfall', 'Stars that land anywhere', 'Finds the thickest crowd on the whole path and drops a shower of stars on it. Distance does not matter.'],
      rainbow: ['Rainbow Bridge', 'Light that grows as it bounces', 'One ray leaps from shadow to shadow and hurts more with every bounce. The bigger the crowd, the better.'],
      beequeen: ['Bee Queen', 'Every fallen shadow hatches a bee', 'Wherever a shadow falls, a new bee is born and chases the next one. Bees left over wait for the next wave.'],
      honey: ['Golden Honeypot', 'Double gold · jackpots', 'Shadows that fall near it drop twice the gold. After twelve the pot bursts open and coins pour out.'],
      bigsun: ['Noon Sun', 'A beam that never stops heating · boss hunter', 'Shines on the strongest shadow anywhere in the garden. The longer it shines the hotter it gets, until bosses melt.'],
      goblin: ['Goblin Fire', 'Fire that runs up the path', 'A green fire runs the path backwards from its end, burning every shadow it meets and shoving it back.'],
      whirl: ['Whirlpool', 'Pulls a crowd into one spot', 'Drags every shadow around it back to a single point. Bunched together, they take far more damage for a while.'],
      bell: ['Echo Bell', 'Makes its neighbours twice as busy', 'Lanterns on the eight tiles around it work much faster. When the bell rings, their skills are ready at once.'],
      reaper: ['Crescent Scythe', 'Reaps the weak · grows for good', 'Finishes weakened shadows in one stroke. Every ten it reaps make it stronger for the rest of the adventure.'],
      fox: ['Lucky Fox', 'A lantern every wave · lucky strikes', 'Brings you a free lantern after every wave you hold. Every seventh strike always hurts ten times as much.'],
      thorn: ['Thorn Vine', 'Plants thorns on the path', 'Keeps planting thorns on the path, even while you rest. Shadows that step on one are badly hurt and stuck for a moment.']
    },
    enemy: {
      blot: ['Blot', 'An ordinary inky shadow'], dart: ['Dart', 'Very fast'], shell: ['Shell', 'Armor 5: weak hits barely scratch it'],
      moth: ['Shade Moth', 'Flies straight over the path'], split: ['Splitter', 'Breaks into three Mites when defeated'], mite: ['Mite', 'A Splitter piece'],
      mender: ['Mender', 'Heals shadows nearby'], brute: ['Brute', 'A tough mini boss'], lord: ['Shadow Lord', 'Boss: calls minions and shrugs off slows'],
      wisp: ['Wisp', 'Flies in fast and never slows down'], guard: ['Shieldbug', 'A shield takes the hits first and refills when left alone']
    },
    chapter: [['Mossy Woods', 'The first night'], ['Mushroom Pass', 'Winged shadows'], ['Brookside Village', 'Two streams'], ['Firefly Marsh', 'The night deepens'], ['Gate of Shadows', 'Land of the Shadow Lord'], ['Dawn Hill', 'Before the morning']],
    beyond: ['Beyond the Stars {k}', 'The endless night'],
    map: [['Mossy Trail', 'The first night'], ['Mushroom Pass', 'Winged shadows'], ['Brook Bridge', 'Two paths'], ['Firefly Marsh', 'A winding marsh path'], ['Gate of Shadows', 'The last night']],
    words: { '이끼': 'Moss', '버섯': 'Mushroom', '개울': 'Brook', '반딧불': 'Firefly', '바위': 'Rock',
      '오솔길': 'Trail', '굽이길': 'Bend', '산책길': 'Stroll', '언덕길': 'Hill Road', '샛길': 'Byway', '구불길': 'Winding Way', '미로길': 'Maze Path', '먼 길': 'Long Road', '갈림길': 'Crossroads', '두 갈래 길': 'Forked Path',
      '오늘의 정원': 'Today\'s garden', '챕터 보스': 'Chapter boss', '중간 보스': 'Mid boss' },
    wtwist: { swift: ['Swift Pack', 'Everyone 30% faster, a little less HP'], hard: ['Hard Shells', 'Everyone +3 armor'], swarm: ['Swarm', '1.5× as many, less HP each'], rush: ['Rush', 'They charge in packs of five'] },
    dmod: { calm: ['Quiet Night', 'No special rule'], hard: ['Tough Shadows', 'Shadows +20% HP'], rich: ['Lush Garden', '+150 starting gold'], thin: ['Faint Light', 'Only 10 heart lights'] },
    wmod: { gold: ['Golden Shadows', '1.5× gold per defeat, shadows +15% HP'], fog: ['Thick Fog', 'All lantern range −15%, +120 starting gold'], swarm: ['Swarm Night', '1.5× shadows, each with −35% HP'],
      rush: ['Busy Shadows', 'Shadows +20% speed, +100 starting gold'], bond: ['Buddy Night', 'Buddy pair effects doubled'], glass: ['Glass Lanterns', '5 heart lights, +250 starting gold'] },
    combo: { steam: ['Frost Flame', 'Ember Sprout sparks briefly slow what they hit (20%).'], icenut: ['Ice Acorn', 'Acorn Cannon blasts are 25% wider.'], focus: ['Focus', 'Sniper range +0.6, Lens range +0.3.'],
      spotter: ['High Lookout', 'Acorn Cannon damage +20%.'], icelens: ['Ice Lens', 'Sun Lens heats up 40% faster.'], frostpin: ['Frost Needle', 'Sniper hits make shadows take 15% more damage for a moment.'],
      escort: ['Bee Escort', 'Ember Sprout attack speed +20%.'], sunhoney: ['Sun Honey', 'Honey Hive income +30%.'], bonfire: ['Bonfire', 'Ember Sprouts side by side give each other +3% damage (up to +6%).'] },
    ability: {
      spark: [['Sparkle Pop', '15% chance of triple damage'], ['Twin Sparks', 'Hits 2 shadows at once'], ['Quick Wick', 'Attack speed +20%'], ['Scorch', 'Shadows hit take 10% more damage'], ['Triple Sparks', 'Hits 3 shadows at once'], ['Firestorm', '30% chance of triple damage']],
      mortar: [['Big Acorn', 'Blast area +20%'], ['Cracked Shell', 'Shadows hit take 15% more damage'], ['Heavy Acorn', 'Damage +25%'], ['High Battery', 'Range +0.6'], ['Acorn Rain', 'Blast area +30%'], ['Bullseye', '20% chance of triple damage']],
      frost: [['Long Winter', 'Slow lasts 0.5s longer'], ['Ice Crack', 'Shadows take 10% more damage'], ['Cold Wind', 'Area +0.4'], ['Cold Snap', 'Slow +10%'], ['Ice Thorns', 'Damage ×2'], ['Shatter', 'Shadows take 15% more damage']],
      needle: [['Shell Piercer', 'Ignores armor'], ['Weak Spot', '25% chance of triple damage'], ['Far Sight', 'Range +0.8'], ['Bird Hunter', '3× damage to flyers'], ['Twin Needles', 'Hits 2 shadows at once'], ['One Shot', '40% chance of triple damage']],
      lens: [['Quick Heat', 'Heats up 40% faster'], ['Wide Lens', 'Range +0.4'], ['Dazzle', 'Lit shadows slow by 20%'], ['Ever Warm', 'Starts half heated'], ['Big Lens', 'Range +0.5'], ['Melting Light', 'Lit shadows take 20% more damage']],
      hive: [['Busy Bees', 'Income +30%'], ['Swift Bees', 'Attack speed +30%'], ['Flower Field', 'Income +40%'], ['Bee Swarm', 'Hits 3 shadows at once'], ['Honey Store', 'Income +50%'], ['Flower Trail', 'Range +0.6']]
    },
    branch: [['Wider', 'Range +0.3'], ['Faster', 'Attack speed +15%'], ['Stronger', 'Damage +30%']],
    titles: ['', 'Shining', 'Radiant', 'Legendary']
  };

  // ---------------------------------------------------------------- big numbers
  var KO_U = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  var EN_U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function trimNum(v) { return v >= 100 ? String(Math.floor(v)) : v >= 10 ? (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, '') : (Math.floor(v * 100) / 100).toFixed(2).replace(/\.?0+$/, ''); }
  function sci(n) { var e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e); if (m >= 9.995) { m = 1; e++; } return m.toFixed(2) + 'e' + e; }
  function num(n, lang) {
    lang = lang === 'ko' || lang === 'en' ? lang : I.lang;
    if (typeof n !== 'number' || n !== n) return '0';
    if (!isFinite(n)) return '∞';
    var neg = n < 0; n = Math.abs(n);
    var s;
    if (n < 10000) s = Math.floor(n).toLocaleString('en-US');
    else if (lang === 'ko') {
      var k = Math.floor(Math.log10(n) / 4);
      s = k < KO_U.length ? trimNum(n / Math.pow(10, 4 * k)) + KO_U[k] : sci(n);
      if (s.indexOf('e') < 0 && Number(s.replace(/[^\d.]/g, '')) >= 10000 && k + 1 < KO_U.length) s = '1' + KO_U[k + 1];
    } else {
      var j = Math.floor(Math.log10(n) / 3);
      s = j < EN_U.length ? trimNum(n / Math.pow(10, 3 * j)) + EN_U[j] : sci(n);
      if (s.indexOf('e') < 0 && Number(s.replace(/[^\d.]/g, '')) >= 1000 && j + 1 < EN_U.length) s = '1' + EN_U[j + 1];
    }
    return (neg ? '-' : '') + s;
  }

  // ---------------------------------------------------------------- the API
  // Korean particles that follow a filled-in word change with its last sound: 불씨 싹과, 별빛 등불과; ★2가, ★3이.
  // A string may be written with either form ('{a}와', '{a}과'); fill() picks the right one for the word.
  var JOSA = { '을': ['을', '를'], '를': ['을', '를'], '이': ['이', '가'], '가': ['이', '가'], '은': ['은', '는'], '는': ['은', '는'], '과': ['과', '와'], '와': ['과', '와'], '으로': ['으로', '로'], '로': ['으로', '로'] };
  var DIGIT_FINAL = { '0': 1, '1': 8, '2': 0, '3': 1, '4': 0, '5': 0, '6': 1, '7': 8, '8': 8, '9': 0 }; // 영 일 이 삼 사 오 육 칠 팔 구
  function finalOf(word) {
    var w = String(word).replace(/[\s)\]'"’”.!?]+$/, ''), c = w.charAt(w.length - 1), code = c.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28; // 0 = no final sound, 8 = ㄹ
    if (DIGIT_FINAL[c] != null) return DIGIT_FINAL[c];
    return -1; // unknown (latin letters, symbols): keep what the string says
  }
  function particle(word, p) {
    var f = finalOf(word), pair = JOSA[p];
    if (!pair || f < 0) return p;
    if (pair[0] === '으로') return (f === 0 || f === 8) ? '로' : '으로';
    return f ? pair[0] : pair[1];
  }
  // English counts of one: "1 waves" reads "1 wave"
  var ONE = /(^|[^\w.,\/-])1 (more |extra |new |heart )?(attack|ball|board|brick|burst|chest|coin|copie|day|elite|ember|enemie|fight|floor|foe|friend|fuse|guest|hour|item|kill|lantern|letter|level|light|memorie|merge|minute|monster|neighbour|pair|piece|record|relic|reroll|reward|ring|rune|run|second|shard|shot|slot|soul|stage|star|stone|target|tile|time|tree|trie|trip|turn|upgrade|wave|win)s\b/g;
  function one(s) { return s.replace(ONE, function (m, a, b, c) { return a + '1 ' + (b || '') + (/(cop|memor|enem|tr)ie$/.test(c) ? c.slice(0, -2) + 'y' : c); }); }
  function fill(s, v) {
    return one(String(s).replace(/\{(\w+)\}(으로|로|을|를|이|가|은|는|과|와)?/g, function (m, k, p) {
      if (!(v && v[k] != null)) return m;
      return String(v[k]) + (p ? particle(v[k], p) : '');
    }));
  }
  // the saved rules still say 골드; every screen says 금화, the word on the purse
  function coin(text) { return String(text || '').replace(/골드/g, '금화'); }
  var I = {
    KEY: KEY, LANGS: LANGS, S: S, EN: EN, detect: detect, num: num, particle: particle,
    lang: stored() || detect(browserLangs()),
    set: function (l) {
      if (LANGS.indexOf(l) < 0) return I.lang;
      I.lang = l;
      try { var s = box(); if (s) s.setItem(KEY, l); } catch (e) { /* private mode */ }
      return l;
    },
    t: function (key, v) { var d = S[I.lang] || S.ko; return fill(d[key] != null ? d[key] : (S.ko[key] != null ? S.ko[key] : key), v); },
    has: function (key, lang) { return S[lang || I.lang][key] != null; },
    // names of game things in the current language
    coin: coin,
    tower: function (id) {
      var d = root.LG && root.LG.TOWERS[id];
      if (I.lang === 'en' && EN.tower[id]) return { name: EN.tower[id][0], role: EN.tower[id][1], desc: EN.tower[id][2] };
      return d ? { name: d.name, role: d.role, desc: coin(d.desc) } : { name: id, role: '', desc: '' };
    },
    enemy: function (id) {
      var d = root.LG && root.LG.ENEMIES[id];
      if (I.lang === 'en' && EN.enemy[id]) return { name: EN.enemy[id][0], desc: EN.enemy[id][1] };
      return d ? { name: d.name, desc: d.desc } : { name: id, desc: '' };
    },
    chapter: function (c) {
      var LG = root.LG, d = LG.chapterDef ? LG.chapterDef(c) : LG.CHAPTERS[c - 1];
      if (I.lang !== 'en') return { name: d.name, sub: d.sub };
      if (c <= EN.chapter.length) return { name: EN.chapter[c - 1][0], sub: EN.chapter[c - 1][1] };
      return { name: fill(EN.beyond[0], { k: num(c - EN.chapter.length) }), sub: EN.beyond[1] };
    },
    word: function (ko) { if (I.lang !== 'en') return ko; return EN.words[ko] || ko; },
    map: function (id, rules) {
      var LG = root.LG, m = LG.getMap(id, rules);
      if (!m) return { name: '', sub: '' };
      if (I.lang !== 'en') return { name: m.name, sub: m.sub };
      if (m.tactic) return { name:m.tactic.en, sub:m.tactic.enSub };
      if (typeof id === 'number' && EN.map[id]) return { name: EN.map[id][0], sub: EN.map[id][1] };
      var name = m.name.split(' '), first = name.shift();
      var en = I.word(first) + ' ' + I.word(name.join(' '));
      var sub = m.stage ? (EN.words[m.sub] || I.chapter(m.chapter).name) : I.word(m.sub);
      return { name: en, sub: sub };
    },
    twist: function (id) { var d = root.LG.WMOD[id]; if (!d) return { name: id, desc: '' }; return I.lang === 'en' && EN.wtwist[id] ? { name: EN.wtwist[id][0], desc: EN.wtwist[id][1] } : { name: d.name, desc: d.desc }; },
    dmod: function (mod) { return I.lang === 'en' && EN.dmod[mod.id] ? { name: EN.dmod[mod.id][0], desc: EN.dmod[mod.id][1] } : { name: mod.name, desc: coin(mod.desc) }; },
    wmod: function (mod) { return I.lang === 'en' && EN.wmod[mod.id] ? { name: EN.wmod[mod.id][0], desc: EN.wmod[mod.id][1] } : { name: mod.name, desc: coin(mod.desc) }; },
    combo: function (c) { return I.lang === 'en' && EN.combo[c.id] ? { name: EN.combo[c.id][0], desc: EN.combo[c.id][1] } : { name: c.name, desc: c.desc }; },
    ability: function (type, i) { var a = root.LG.KUP_ABIL[type][i]; return I.lang === 'en' ? { name: EN.ability[type][i][0], desc: EN.ability[type][i][1] } : { name: a[0], desc: a[1] }; },
    abilityByName: function (type, ko) { var L = root.LG.KUP_ABIL[type]; for (var i = 0; i < L.length; i++) if (L[i][0] === ko) return I.ability(type, i); return { name: ko, desc: '' }; },
    // a beam has no shots to speed up: its "attack speed" pick makes the light stronger
    branch: function (i, beam) { if (beam && i === 1) return I.lang === 'en' ? { name: 'Brighter', desc: 'Beam damage +15%' } : { name: '밝게', desc: '광선 피해 +15%' }; var b = root.LG.KUP_BRANCH[i]; return I.lang === 'en' ? { name: EN.branch[i][0], desc: EN.branch[i][1] } : { name: b[0], desc: b[1] }; },
    title: function (L) {
      var s = Math.floor(L / 50);
      if (s) return '★' + num(s) + ' ';
      var i = Math.min(3, Math.floor(L / 10));
      return I.lang === 'en' ? (EN.titles[i] ? EN.titles[i] + ' ' : '') : (root.LG.KUP_TITLES ? (root.LG.KUP_TITLES[i] ? root.LG.KUP_TITLES[i] + ' ' : '') : '');
    },
    stage: function (id) { var o = root.LG.stageOf(id); return o ? num(o.chapter) + '-' + o.n : ''; },
    day: function (day) { var m = Math.floor(day / 100) % 100, d = day % 100; return fill(I.t('day.label'), { m: m, d: d, mon: MONTHS[m - 1] }); },
    week: function (wk) { return fill(I.t('week.label'), { y: Math.floor(wk / 100), w: wk % 100 }); },
    // fills [data-i18n] text, [data-i18n-aria] labels and [data-i18n-ph] placeholders
    apply: function (doc) {
      doc = doc || root.document; if (!doc) return;
      doc.documentElement.setAttribute('lang', I.lang);
      Array.prototype.forEach.call(doc.querySelectorAll('[data-i18n]'), function (e) { e.innerHTML = I.t(e.getAttribute('data-i18n'), { v: e.getAttribute('data-v') || '' }); });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-i18n-aria]'), function (e) { e.setAttribute('aria-label', I.t(e.getAttribute('data-i18n-aria'))); });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-i18n-ph]'), function (e) { e.setAttribute('placeholder', I.t(e.getAttribute('data-i18n-ph'))); });
      doc.title = I.lang === 'en' ? 'Lantern Garden · 등불 정원' : '등불 정원 · Lantern Garden';
      var md = doc.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', I.t('app.desc'));
    }
  };
  S.ko["audit.saved"]="저장된 정원 · 남은 적 {n} · 금화 {g}"; S.en["audit.saved"]="Saved garden \u00b7 foes left {n} \u00b7 gold {g}";
  S.ko["audit.savedIdle"]="저장된 정원 · 금화 {g}"; S.en["audit.savedIdle"]="Saved garden \u00b7 gold {g}";
  S.ko["audit.carryResume"]="이전 정원의 등불과 금화로 계속해요."; S.en["audit.carryResume"]="Continue with the lanterns and gold you carried.";
  S.ko["audit.fresh"]="새 모험을 준비해요."; S.en["audit.fresh"]="Prepare a new adventure.";
  S.ko["plan.buyAria"]="{name} 강화 · {n}금화"; S.en["plan.buyAria"]="Upgrade {name} for {n} gold";
  S.ko["plan.shortGold"]="금화 {n} 더 필요"; S.en["plan.shortGold"]="Need {n} more gold";
  S.ko["audit.carryMore"]="그 밖에 {n}종류"; S.en["audit.carryMore"]="and {n} more kinds";
  S.ko["plan.hit"]="한 발 {n}"; S.en["plan.hit"]="Hit {n}";
  S.ko["plan.beam"]="광선 DPS {a}~{b}"; S.en["plan.beam"]="Beam DPS {a}–{b}";
  S.ko["plan.rate"]="간격 {a}→{b}초"; S.en["plan.rate"]="Interval {a}→{b}s";
  S.ko["plan.crit"]="치명 확률 {a}→{b}%"; S.en["plan.crit"]="Critical chance {a}→{b}%";
  S.ko["plan.range"]="사거리 {a}→{b}"; S.en["plan.range"]="Range {a}→{b}";
  S.ko["plan.sampleField"]="현재 ★{g} 등불 ({x},{y}) 기준"; S.en["plan.sampleField"]="Current ★{g} lantern at ({x},{y})";
  S.ko["plan.sampleEmpty"]="아직 놓지 않은 등불"; S.en["plan.sampleEmpty"]="not placed yet";
  S.ko["plan.normal"]="일반 {p}% · Lv{a}→{b}"; S.en["plan.normal"]="Normal {p}% · Lv{a}→{b}";
  S.ko["plan.great"]="{p}% 확률로 두 레벨,"; S.en["plan.great"]="{p}% chance of two levels:";
  S.ko["plan.excludes"]="기본 공격 기준 · 적 방어·범위·스킬 피해는 별도"; S.en["plan.excludes"]="Basic attack only · enemy armor, area and skill damage are separate";
  S.ko["plan.mergeTitle"]="합성 전 확인"; S.en["plan.mergeTitle"]="Before merging";
  S.ko["plan.mergeField"]="두 등불이 한자리로 모여요"; S.en["plan.mergeField"]="Two lanterns become one on this tile";
  S.ko["plan.mergeHand"]="손에 든 등불을 하나 써요"; S.en["plan.mergeHand"]="Uses one lantern from your hand";
  S.ko["plan.mergeGrade"]="합치면 ★{n}"; S.en["plan.mergeGrade"]="Merged: ★{n}";
  S.ko["plan.materialField"]="재료: {name} ★{g} · {row}행 {col}열"; S.en["plan.materialField"]="Uses {name} ★{g} · row {row}, col {col}";
  S.ko["plan.materialHand"]="재료: 손의 {name} ★{g}"; S.en["plan.materialHand"]="Uses {name} ★{g} from hand";
  S.ko["plan.fieldCount"]="정원 {a} → {b}개"; S.en["plan.fieldCount"]="Field {a} → {b}";
  S.ko["plan.afterReach"]="합성 후: 길 {ground}% · 하늘길 {air}%"; S.en["plan.afterReach"]="After merge: ground {ground}% · air {air}%";
  S.ko["plan.mergeNote"]="합치면 두 자리가 한 자리로 줄어요."; S.en["plan.mergeNote"]="Merging turns two firing spots into one.";
  S.ko["plan.airReady"]="하늘길이 하늘 적을 치는 등불의 사거리에 드는지 보세요"; S.en["plan.airReady"]="Check that air lantern range covers the flight path";
  S.ko["plan.airLow"]="보통 등불은 하늘 적에게 약해요. 하늘을 치는 등불을 하늘길 옆에 놓으세요"; S.en["plan.airLow"]="Ordinary lanterns have low air damage. Place an air lantern beside the flight path";
  S.ko["plan.armor"]="갑옷에는 작은 연타보다 강한 한 발이나 방어 무시 수단을 확인해요"; S.en["plan.armor"]="Armor favors a strong hit or an armor-piercing option over weak repeated hits";
  S.ko["plan.heal"]="같은 적은 치료를 받을수록 회복량이 줄어요"; S.en["plan.heal"]="Heals on the same shadow fade over time";
  S.ko["plan.shield"]="보호막이 회복되기 전에 같은 적을 집중 공격해요"; S.en["plan.shield"]="Focus the same enemy before its shield recovers";
  S.ko["plan.fast"]="빠른 적이 사거리 안에 오래 머물도록 배치해요"; S.en["plan.fast"]="Place lanterns so fast enemies stay in range longer";
  S.ko["plan.ground"]="굽이 안쪽에서 긴 구간을 공격하도록 배치해요"; S.en["plan.ground"]="Cover a long section of a bend from the inside";
  S.ko["plan.early"]="+{n}금 · 적 {k}와 겹침"; S.en["plan.early"]="+{n} gold · {k} foes overlap";
  S.ko["plan.earlyRisk"]="지금 부르면 +{n}금화 · 남은 적 {k}마리"; S.en["plan.earlyRisk"]="Call now for +{n} gold · {k} still walking";
  S.ko["plan.overlap"]="남은 적 {n}마리와 겹쳐요"; S.en["plan.overlap"]="Overlaps {n} remaining foes";
  S.ko["plan.leak"]="가장 많이 놓친 적: {name} (모두 심장 −{n})"; S.en["plan.leak"]="Most got past you: {name} (−{n} in all)";
  S.ko["plan.mergeMore"]="등불을 {n}번 더 합칠 수 있었어요. 모두 합치기를 누르면 세지고 빈 칸도 생겨요"; S.en["plan.mergeMore"]="{n} more merges were ready. Merge all makes lanterns stronger and frees tiles";
  S.ko["plan.summonFirst"]="등불이 하나도 없었어요. 웨이브를 부르기 전에 소환을 눌러 보세요"; S.en["plan.summonFirst"]="No lantern was out. Press Summon before you call a wave";
  S.ko["plan.upFirst"]="강화를 한 번도 안 했어요. 가장 많은 등불부터 강화해 보세요"; S.en["plan.upFirst"]="No upgrades were bought. Start with the lantern you have most of";
  S.ko["plan.upMore"]="강화가 아직 {n}번뿐이에요. 가장 많은 등불에 금화를 더 써 보세요"; S.en["plan.upMore"]="Only {n} upgrades so far. Spend more gold on the lantern you have most of";
  S.ko["plan.retryAction"]="다음 시도: {action}"; S.en["plan.retryAction"]="Next attempt: {action}";
  S.ko["plan.neighbours"]="곁의 등불 효과"; S.en["plan.neighbours"]="Neighbor effects";
  S.ko["plan.moveHit"]="한 발 피해 {a}→{b}"; S.en["plan.moveHit"]="Hit damage {a}→{b}";
  S.ko["plan.locked"]="아직 재료가 없는 상위 조합 {n}개 보기"; S.en["plan.locked"]="View {n} higher recipes with no materials yet";
  S.ko["audit.outcome"]="도달 웨이브 {n} / 완료 웨이브 {d}"; S.en["audit.outcome"]="Wave reached {n} / waves cleared {d}";
  S.ko["audit.carryTitle"]="다음 정원으로 함께 가요"; S.en["audit.carryTitle"]="Carried to the next garden";
  S.ko["audit.carrySummary"]="금화 {g}, 등불 심장 {l}개로 시작"; S.en["audit.carrySummary"]="Start with {g} gold and {l} heart lights";
  S.ko['tactics.full']='정원이 가득 찼어요. 새 등불은 손에 들고 있어요. 합치거나 팔아서 자리를 만드세요.';
  S.en['tactics.full']='Garden full: the summoned lantern is safe in your hand. Merge or sell to free a tile.';
  S.ko['game.mergeAll']='모두 합치기'; S.en['game.mergeAll']='Merge all';
  S.ko['game.mergeAllAria']='같은 등불끼리 모두 합치기, {n}번'; S.en['game.mergeAllAria']='Merge every pair of twins, {n} merges';
  if (typeof module !== 'undefined' && module.exports) module.exports = I;
  else root.LGI = I;
})(typeof window !== 'undefined' ? window : this);
