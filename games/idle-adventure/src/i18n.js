/* 모닥불 원정대 (Campfire Company) — Korean and English words, and big-number writing.
 * Language: the saved choice in localStorage "gamebox:lang" (shared by the whole game box), else the browser's first
 * language (ko → Korean, anything else → English). fmt() writes huge numbers short: 1.23만 / 4.5억 / 7조 … or 12.3K / 4.5M / 7B …,
 * then e-notation, so no number ever breaks the screen. tests/i18n.test.js checks both tables have the same keys. */
(function (root) {
  'use strict';
  var KEY = 'gamebox:lang', LANGS = ['ko', 'en'];
  var IA = function () { return root.IA || (typeof module !== 'undefined' && module.exports ? require('./engine.js') : null); };
  var DD = function () { return root.IAD || (typeof module !== 'undefined' && module.exports ? require('./data.js') : null); };

  var STR = {
    ko: {
      'bag.soldIncoming': '가방 가득 참 · 안전하게 바꿀 여분이 없어 {a} 판매 · 금화 +{g}',
      'decision.capped': '저장 가능한 레벨 상한에 도달했어요',
      'decision.grow': 'Lv {n}까지 성장',
      'decision.gearRule': '무기는 원정대 전체가 가장 세지게 나눠 끼고, 갑옷과 부적은 앞줄부터 직업에 맞는 걸로 바꿔요. 직접 고를 땐 능력치와 효과를 함께 보세요.',
      "decision.title": "다음 성장 선택",
      "decision.note": "함께 싸우는 동료의 다음 성장과 드는 금화예요. 동료를 누르면 장비와 기술도 볼 수 있어요.",
      "decision.cost": "필요 금화 {n}",
      "decision.ready": "현재 금화로 가능",
      "decision.missing": "금화 {n} 부족",
      "decision.notBattle": "기본 능력치만 보여 줘요. 누구를 키울지는 함께 가는 동료와 적에 따라 달라요.",
      "decision.hp": "체력",
      "decision.atk": "공격",
      "decision.def": "방어",
      "decision.spd": "공격 간격(초)",
      "decision.crit": "치명타",
      "decision.heal": "회복 계수",
      "decision.skillDmg": "스킬 피해",
      "decision.sameStats": "표시된 기본 능력치는 같아요. 장신구 효과도 확인하세요.",
      "bag.protected": "가방 가득 참: {a} 보관 · 모든 동료에게 여분인 {b} 판매",

      'drill.title':'모닥불 훈련장',
      'drill.entry':'조합을 시험해 보기',
      'drill.note':'빌린 Lv 5 동료로 같은 전투를 연습해요. 실제 원정은 계속되고, 훈련 결과는 저장되거나 보상에 영향을 주지 않아요.',
      'drill.teams':'연습 편성',
      'drill.shield':'방패 + 치유',
      'drill.shieldHint':'새벽을 데려가 치유의 엄호를 관찰해요.',
      'drill.tempo':'방패 + 치유 + 진군',
      'drill.tempoHint':'새벽 대신 솔을 데려가 전사 공격을 앞당겨요.',
      'drill.ready':'편성을 하나 골라 같은 적과 싸워 보세요.',
      'drill.running':'훈련 중',
      'drill.paused':'훈련 일시정지',
      'drill.clear':'훈련 승리 · 편성을 눌러 다시 시작',
      'drill.wipe':'훈련 종료 · 편성을 눌러 다시 시작',
      'drill.time':'훈련 시간 종료 · 편성을 눌러 다시 시작',
      'drill.count':'치유의 엄호 {a}회 · 진군의 박자 {b}회',
      'drill.last.shelter':'방패 동료에게 보호막',
      'drill.last.tempo':'전사의 다음 공격이 빨라짐',
      'drill.pause':'훈련만 일시정지',
      'drill.resume':'훈련 계속하기',
      'lead.recruit':'다음 동료 · {stage} 완료 → {name} ({role}) · 경로 보기',
      'lead.gear':'장비로 더 강하게 · 현재 장비보다 좋은 후보 보기',
      'lead.seat':'빈 자리에 {name} 배치하기 · 원정대 보기',
      'lead.daily':'오늘의 원정 · 지도에서 도전 기록 보기',
      'lead.team':'나만의 조합 · 동료의 직군과 연계 효과 보기',
      "need.fighting":"지금 도전하고 있어요.",
      "retry.active":"{s} 도전 중",
      "title.seasonTarget": "시즌 보너스 대상 · {season} · {region}",
      "title.departure": "지금 출발할 곳 · {region}",
      "retry.none": "도전할 벽이 아직 없어요",
      "retry.count": "{n}번 더 승리하면 {s} 자동 재도전",
      "retry.count1": "{n}번 더 승리하면 {s} 자동 재도전",
      "retry.auto": "자동 진행 켜짐 · 이기면 다음 단계로 가요",
      "retry.manual": "자동 진행 꺼짐 · 지도에서 단계를 골라요",
      "retry.need": "권장 전투력까지 {n} 부족",
      "retry.enough": "권장 전투력을 넘었어요",
      "retry.growth": "최근 후퇴 대비 +{n}",
      "join.seat": "전투 대열 {n}번 자리에 합류했어요.",
      "join.settled": "{name} · 대열 {n}번 자리에 합류",
      'home.tripGain': '이번 귀환의 영구 강화', 'home.noGain': '영구 배율 변화 없음', 'home.smallGain': '×1 초과, ×1.01 미만',
      'home.previewOnly': '별빛만 반영한 예상 강화', 'home.previewNote': '귀환 후엔 새 기록 보너스까지 넣은 실제 배율을 보여줘요.',
      "route.title": "1000단계 대원정",
      "flow.planNote": "비교 계산 조건과 주의사항",
      "flow.routeResume": "원정으로 돌아가면 다음 돌파 {n}",
      "flow.partyMore": "합성·별 성장·직업 연계 자세히",
      "flow.equippedOnly": "여분 장비는 없어요. 장착 중인 장비도 가장 좋은 것 끼기로 동료끼리 교체할 수 있어요.",
      "flow.firstGear": "일반 단계에서는 상자가 확률로 나와요. 10단계마다 수호자를 이기면 장비 상자 2개를 받아요.",
      "flow.seeRoute": "현재 경로와 다음 수호자 보기",
      "flow.routeNow": "지금 {s} · 다음 돌파 {n}",
      "flow.nextBoss": "다음 수호자 {n} · 장비 상자 2개",
      "flow.events": "일일 도전·이번 주·계절 원정",
      "flow.routeLocked": "100단계 돌파 후 아홉 원정이 열려요",
      "flow.meetHero": "능력과 배치 살펴보기",
      "route.note": "첫 100단계 이후 아홉 원정을 진행해요. 10단계마다 수호자, 100단계마다 관문이 있어요. 완료 후에는 끝없는 별길이 이어져요.",
      "route.goal": "다음 목표: {n} / 1000단계",
      "route.complete": "1000단계 완주 · 끝없는 별길 개방",
      "route.record": "최고 기록: {n} / 1000",
      "route.locked": "잠김",
      "route.guardian": "{n}단계 관문: {name}",
      "loot.title": "장비 등급·실제 획득 확률",
      "loot.note": "현재 {n}단계, 현재 행운 기준 일반 장비 1개의 확률이에요. 신화·태고·천상은 기존 전설 확률만 나눠 가져요. 보스 첫 장비는 최소 튼튼, 일일 보상은 최소 빛남으로 낮은 등급만 올려요.",
      "loot.unlock": "{n}단계부터",
      "loot.salvage": "판매 불씨 {n}",
      "loot.caps": "배율은 같은 단계의 기본 공격·체력 기준이에요. 단계·부위·직업에 따라 낮은 등급이 더 좋을 수 있어요. 장신구 보조 효과는 등급당 증가, 방어는 100만 한도예요. 가방이 가득 차면 새 장비는 등급에 상관없이 자동 판매돼요. 대량 부재 보상에서 실제 생성 한도를 넘는 상자는 평범 등급 판매가로만 계산돼요.",

      "home.recapNote": "단계와 동료 레벨은 처음부터. 별빛, 동료, 장비와 기록은 그대로예요.",
      "home.permanent": "누적 영구 배율",
      "home.combat": "전투력 · 귀환 직전과 직후",
      "skill.wrongRole": "직군이 달라요",
      "skill.wrongStars": "별 등급이 달라요",
      "skill.noMemory": "사용할 기억이 없어요",
      "skill.details": "스킬 상세 보기",
      "skill.target": "스킬을 배우고 별이 1개 오를 동료",
      "skill.rules": "받는 동료와 직군·별 등급이 같은 다른 동료 2명의 기억을 1개씩 사용해요. 보유 동료는 사라지지 않아요.",
      "skill.copies": "기억 {n}개",
      "skill.selected": "재료 {n}/2 · 동료당 기억 1개",
      "skill.notEnough": "이 직군·별 등급의 다른 동료 2명과 기억이 필요해요.",
      "skill.preview": "기억 사용 없이 후보 4개 보기",
      "skill.choose": "{name}: 별 {a} → {b} · 스킬 하나 선택",
      "skill.cost": "선택하면 기억 2개를 한 번만 사용하고, 받는 동료의 별이 정확히 1개 올라요. 액티브 스킬은 선택한 스킬로 교체돼요.",
      "skill.inherit": "{name}의 스킬 계승",
      "skill.bonus": "스킬 등급 보너스 후보",
      "skill.fourth": "같은 직군의 다른 스킬을 제안해요. 남은 종류가 없으면 기존 후보의 상위 등급을 제안해요.",
      "skill.cancel": "기억을 쓰지 않고 돌아가기",
      "save.otherTab": "다른 탭에서 원정이 진행 중이에요. 그 탭을 닫거나 숨기면 여기서 이어갈 수 있어요.",
      "save.unavailable": "안전한 저장 연결을 열지 못했어요. 이 탭은 읽기 전용이에요. 새로고침해 보세요.",
      "save.notSaved": "이 기기에 원정 기록을 저장하지 못했어요. 저장 공간을 확인하고, 기존 기록은 지우지 마세요.",
      "skill.storage": "안전한 저장을 위해 HTTPS 최신 브라우저와 저장 공간이 필요해요.",
      "skill.failed": "저장하지 못해 기억을 사용하지 않았어요. 저장 공간을 확인해 주세요.",
      "skill.stale": "다른 탭에서 변경됐거나 재료가 달라졌어요. 현재 후보를 다시 확인해 주세요.",
      "skill.next": "별 {n}에서 기본 스킬 등급도 올라가요. 계승한 더 높은 등급은 유지돼요.",
      'train.preview': '총 {n}회 · {name} 중심 · 전투력\u00a0{p}\u00a0→\u00a0{q}',
      'train.result': '{n}회 강화 · 전투력 {p} → {q}',
      'train.return': '계속한 뒤 모두 키우기: {n}회 가능 · 전투력 {p} → {q}',
      'regroup.map': '90초간 적에게 준 피해 0 · 지도 열기',
      'regroup.changed': '전투가 바뀌어 이동하지 않았어요.',
      'regroup.live': '지금 전투를 계속하려면 지도를 닫으세요. 이전 구간으로 옮기면 이 전투는 끝나요.',
      'regroup.away': '자리를 비운 동안 {s}에서 90초 이상 적에게 피해를 주지 못했어요. 계속하거나 이전 구간에서 훈련할 수 있어요.',
      'regroup.back': '{s}로 이동 · 자동 진행 끄기',
      'goal.ready': '{name} Lv {lv}까지 지금 성장할 수 있어요',
      'map.train': '보스에 막히면 이전 구간에서 금화를 모아 동료를 키워요.',
      'goal.upgrade': '다음 성장 · {name} Lv {lv}까지 금화 {gold} 더',
      'goal.daily': '오늘의 목표 · 원정대가 쓰러지기 전까지 더 멀리',
      'home.boost': "이번 귀환의 영구 보너스 ×{x}", 'home.road': '돌아온 뒤 {s}까지는 한 번에 지나가요 (기억의 길)',
      'home.wall': '보스마다 높은 벽이 있어요. 벽에 막히면 귀환이 벽을 넘게 해 줘요', 'home.unlock': '다음 귀환 선물: {what}',
      'home.night': '{name}의 밤 모습', 'home.fit': '의상 「{name}」', 'home.bonusX': '영원한 힘 ×{a} → ×{b}',
      'need.homeX': "이번 귀환의 영구 보너스 ×{x}. 레벨을 다시 올리면 벽을 넘기 쉬워져요",
      'week.title': '이번 주 규칙', 'week.left': '{n}일 남음', 'week.line': '{name} · {desc}',
      'season.title': '계절 원정', 'season.line': '{region}에 {mob}와 {boss}가 찾아왔어요', 'season.goal': '{s} 보스를 이기면 {season} 배지',
      'season.got': '{season} 배지를 받았어요', 'season.badges': '계절 배지', 'season.none': '아직 없어요. 계절마다 하나씩 모을 수 있어요',
      'season.chip': '{season} · {region}', 'season.at': '{s} 보스', 'toast.badge': '{season} 배지를 받았어요!',
      'set.night': '귀환으로 연 밤 모습 보기',
      'hero.bond': '인연 {n}단계', 'hero.bondNext': '함께 깬 단계 {a}/{b}', 'hero.bondPow': '힘 +{p}%',
      'hero.stories': '이야기 조각', 'hero.storyLocked': '인연 {n}단계에서 열려요',
      'hero.fit': '의상', 'hero.fitNone': '평소 옷', 'hero.fitLocked': '귀환 {n}번이면 열려요', 'hero.fitPick': '{name}의 의상',
      'toast.bondStory': '{name}와 인연 {n}단계! 새 이야기 조각이 열렸어요', 'toast.bond': '{name}와 인연 {n}단계', 'toast.fit': '{name}: {fit}',
      'away.bonds': '인연이 깊어진 동료 {n}명', 'away.badges': '계절 배지 {n}개',
      'codex.tops': '가장 높은 별', 'codex.topLine': '{date} · {name} 별 {n}개', 'codex.topNone': '아직 기록이 없어요',
      'star.moment': '아무도 닿지 못했던 높이예요', 'star.firstDay': '{date}, 처음으로 닿은 별',
      'map.wall': '♛ 보스는 벽이에요. 막히면 귀환해서 넘어요', 'map.night': '밤', 'map.season': '계절 손님',
      'app.title': '모닥불 원정대',
      'title.tag': '싸움은 동료들이 알아서 해요. 장비를 챙기고 새 친구를 만나요.',
      'title.go': '출발!',
      'title.lobby': '첫 화면으로',
      'title.continue': '원정 계속하기',
      'title.resumeLine': '{stage} · {region} · 출전 동료 {party}명',
      'title.nextFloor': '원정 복귀 · {stage} · {region}',
      'away.continuePlain': '그대로 받고 원정 계속하기',
      'title.hub': '게임 상자로',
      'menu.party': '동료', 'menu.bag': '가방', 'menu.map': '지도', 'menu.camp': '캠프', 'menu.home': '귀환', 'menu.codex': '도감',
      'aria.settings': '설정', 'aria.close': '닫기', 'aria.ember': '반짝이는 불씨',
      'hud.permanentShort': '영구', 'hud.permanentHelp': '별빛과 업적으로 기본 능력치가 {x} 올랐어요. 레벨, 장비, 잠깐 받는 효과는 빼고 셌어요.',
      'hud.label': '원정대 상태', 'hud.power': '현재 전투력', 'hud.floor': '현재 {n}단계', 'hud.local': '구간 {s}',
      'hud.expedition': '원정 {r} · {n}/100', 'hud.finale': '최종 보스',
      'hud.starway': '별길 {n}층', 'hud.repeat': '반복 전투', 'hud.push': '새 단계 도전', 'hud.boss': '보스 스테이지', 'hud.best': '최고 통과 {n}단계', 'hud.daily': '일일 전투',
      'hud.tinyUp': '+1% 미만', 'hud.tinyDown': '-1% 미만', 'hud.grow': '최근 훈련', 'hud.gear': '장비 변경', 'hud.home': '귀환 직후', 'hud.recent': '{what}: {a} → {b} ({x})',
      'chip.daily': '오늘의 던전 {i}/5', 'chip.autoOn': '자동 진행', 'chip.autoOff': '자동 꺼짐',
      'care.gear': '장비 {n}',
      'care.awaken': '각성 {n}',
      'care.camp': '캠프',
      'care.level': '레벨 +{n}',
      'care.none': '금화를 모으는 중',
      'care.power': '전투력 {p} → {q}',
      'care.did': '{what} · 전투력 {p} → {q}',
      'care.set': '모두 키우기에 함께 하기',
      'care.setGear': '좋은 장비로 갈아입기',
      'care.setAwaken': '동료 각성',
      'care.setCamp': '캠프 올리기',
      'mix.title': '합체',
      'mix.sub': '{a}/{b}명 만남',
      'mix.note': '단짝 둘이 합체하면 둘과는 전혀 다르게 싸우는 새 동료가 와요. 둘은 그대로 남아요.',
      'mix.go': '합체!',
      'mix.ready': '{a} + {b}, 합체할 수 있어요!',
      'mix.lead': '{a}와 {b}가 합체할 수 있어요!',
      'mix.bond': '함께 넘은 단계 {a}/{b}',
      'mix.pieces': '둘의 추억 조각 {a}/{b}',
      'mix.meet': '{name}를 먼저 만나야 해요',
      'mix.unknown': '아직 아무도 몰라요',
      'mix.pair': '둘을 원정대에 넣기',
      'mix.paired': '{a}와 {b}가 함께 나섰어요',
      'mix.pairOn': '함께 걷는 중',
      'mix.see': '만나 보기',
      'mix.born': '{name}가 나타났어요!',
      'mix.of': '{a} + {b}',
      'mix.stay': '{a}와 {b}도 그대로 있어요.',
      'mix.seat': '{out}의 자리에 서고 장비도 물려받았어요.',
      'mix.seatNew': '원정대에 바로 들어왔어요.',
      'mix.bench': '원정대 자리가 차서 야영지에서 기다려요.',
      'mix.power': '혼자서 단짝 효과까지 내고, 힘은 보통 동료의 ×{x}예요.',
      'mix.ok': '함께 가요',
      'mix.next': '다음 합체',
      'mix.nextLine': '{a} + {b} · {what}',
      'mix.tag': '합체 동료',
      'mix.wait': '합체에 쓸 조각은 따로 남겨 둬요',
      'awk.all': '모두 각성 ({n}명)',
      'awk.allNone': '각성할 조각을 모으는 중',
      'awk.allDone': '{n}명이 각성했어요',
      'awk.short': '조각을 모으면 힘 ×1.1씩 끝없이 올라요',
      'forge.learn': '기술 배우기 (기억 합성)',
      'forge.learnNote': '같은 직군 동료의 기억으로 다른 기술을 배워요',
      'party.buy': '한 번에',
      'party.max': '최대',
      'party.best': '가장 센 편성',
      'party.bestDone': '가장 센 편성으로 바꿨어요. 전투력 {p} → {q}',
      'party.bestOn': '이미 가장 센 편성이에요',
      'party.join': '넣기',
      'party.more': '교관, 자동 합성, 다음 단계 계획',
      'party.squad': '원정대',
      'bag.wear': '{name}에게',
      'bag.other': '다른 동료에게 끼우기',
      'bag.help': '어떻게 고르나요?',
      'meet.mix': '{a}와 {b}가 합체하면 만나요',
      'menu.forge': '합체와 각성', 'forge.open': '합체와 각성', 'forge.openN': '추억 조각 {n}개', 'forge.intro': '보스를 이기거나, 쉬다 오거나, 귀환하면 동료의 추억 조각이 모여요. 같은 동료 조각은 각성에, 아무 조각 3개는 재능 합성에 써요.',
      'forge.target': '재능을 받을 동료', 'forge.now': '{name}의 지금 재능: {gift}', 'forge.noneYet': '{name}은 아직 재능이 없어요. 처음 나온 재능은 바로 붙어요.',
      'forge.mats': '재료 조각 {n}개', 'forge.matsNote': '좋은 기술을 가진 동료의 조각일수록 높은 등급이 잘 나와요', 'forge.noCopies': '아직 조각이 없어요. 보스를 이기면 꼭 하나씩 생겨요.',
      'forge.q': '기술 {q}', 'forge.auto': '좋은 조각으로 채우기', 'forge.clear': '비우기', 'forge.up': '한 등급씩 오를 확률 {p}%', 'forge.kindUp': '재료의 재능이 더 잘 나와요: {names}',
      'forge.go': '합성하기', 'forge.result': '합성 결과', 'forge.got': '{name}에게 {gift}!', 'forge.choose': '어느 재능을 남길까요?', 'forge.keepNew': '새 재능 쓰기', 'forge.keepOld': '지금 재능 두기',
      'forge.wait': '{name}의 새 재능을 고르는 중이에요', 'forge.old': '지금', 'forge.new': '새로', 'forge.awkTitle': '각성 (같은 동료 겹치기)', 'forge.awkNote': '같은 동료의 조각을 모아 겹치면 각성 단계가 오르고 힘이 10%씩 곱해져요. 끝이 없어요.',
      'forge.awk': '각성 {n}', 'forge.awkNext': '조각 {a}/{b} · 다음 단계 힘 ×{p}', 'forge.awkGo': '각성', 'forge.hero': '추억 조각 ×{n} · 각성 {a}단계 (힘 ×{p})', 'forge.heroNoGift': '재능: 아직 없음',
      'toast.awaken': '{name} 각성 {n}단계!', 'toast.copies': '추억 조각: {names}', 'toast.giftKept': '{name}의 재능을 정했어요', 'away.copies': '추억 조각 {n}개', 'home.copies': '추억 조각 {n}개를 챙겨 왔어요',
      'r.boss': '보스 등장', 'r.crit': '치명타!', 'r.wave': '{a}/{b} 무리', 'r.go': '출발!',
      'main.grow': '모두 키우기', 'main.growSub': '모인 금화로 동료를 한꺼번에 키워요',
      'main.retry': '{s} 다시 도전', 'main.retrySub': '조금 강해졌어요. 다시 가 볼까요?',
      'main.wait': '금화 모으는 중', 'main.waitSub': '다음 성장까지 금화 {g}',
      'cheer.starPow': '힘 ×{a} → ×{b}', 'cheer.starsMore': '그리고 {n}명 더 별이 올랐어요', 'cheer.power': '우리 힘 {a} → {b}', 'cheer.homeOpen': '귀환이 열렸어요!', 'cheer.homeOpenSub': '앞에서 막히면 집에서 귀환하세요. 받은 별빛으로 모두 영원히 강해져요', 'cheer.ready': '필요한 힘을 넘었어요!', 'cheer.readySub': '{s}에 다시 도전해 볼까요', 'need.ready': '필요한 힘을 넘었어요. 이제 갈 수 있어요!', 'cheer.golden': '금빛 몬스터!', 'cheer.goldenSub': '잡으면 금화 ×{x}', 'cheer.record': '신기록!', 'cheer.recordSub': '지난 최고 {s}를 넘었어요', 'set.cheer': '칭찬 알림 (별 카드·신기록·금빛 몬스터)', 'r.golden': '금화 ×10!',
      'need.line': '{s} · 우리 힘 {p} / 필요한 힘 약 {n}',
      'need.hint': '동료를 키우거나 장비를 바꾸면 넘을 수 있어요',
      'need.home': '귀환해서 별빛을 받으면 훨씬 빨라져요',
      'need.early': '앞 판에서 금화를 모아 키우면 넘을 수 있어요. 귀환은 {s}까지 가면 열려요',
      'need.slow': '조금 긴 벽이에요. 켜 두거나 쉬다 와도 금화가 쌓여요. 귀환은 {s}까지 가면 열려요',
      'start.hint': '원정대가 알아서 싸워요. 금화가 모이면 큰 버튼을 눌러 주세요',
      'word.ember': '불씨', 'word.close': '닫기', 'word.nice': '좋아요', 'word.gold': '금화', 'word.star': '별빛',
      'stat.hp': '체력', 'stat.atk': '공격', 'stat.def': '방어', 'stat.spd': '공격 간격', 'stat.crit': '치명타', 'stat.skill': '기술 피해',
      'hero.from': '{o} 출신', 'hero.grow': '키우기', 'hero.grow1': '1레벨', 'hero.grow10': '10레벨',
      'hero.nextIn': '{n}레벨 뒤 변화', 'hero.gift': '고유 능력', 'hero.skill': '기술', 'hero.every': '{s}초마다',
      'hero.empty': '비어 있어요', 'hero.front': '앞으로', 'hero.backward': '뒤로', 'hero.rest': '쉬게 하기',
      'hero.add': '원정대에 넣기', 'hero.swap': '누구와 바꿀까요?',
      'party.title': '원정대 {n}/{m}', 'party.front': '맨 위가 앞줄이에요', 'party.trainAll': '금화로 모두 키우기',
      'party.tutorOn': '교관 훈련 켜짐', 'party.tutorOff': '교관 훈련 꺼짐', 'party.syn': '함께라서 강해요',
      'pad.controls': '방향키 이동 · A 선택 · B 뒤로 · 메뉴 일시정지 · 재화 사용은 화면에서',
      'party.tactics': '전투 연계', 'party.tacticsHint': '직업을 함께 배치하면 스킬 뒤에 아래 행동이 이어져요. 계승한 스킬도 원래의 공격·회복·기절 효과와 재사용 시간을 그대로 사용해요.', 'party.tacticOn': '활성', 'party.tacticOff': '필요 직업',
      'party.synNone': '같은 출신이나 역할 조합을 맞추면 힘이 붙어요', 'party.bench': '쉬는 동료', 'party.met': '만난 동료 {n}/{m}',
      'party.next': '다음 동료: {how}', 'party.all': '모든 동료를 만났어요',
      'bag.title': '가방 {n}/{m}', 'bag.auto': '가장 좋은 것 끼기', 'bag.sellSpare': '가방 전체 여분 팔기',
      'bag.allSlots': '전체', 'bag.filterBy': '장비 종류', 'bag.sortBy': '정렬', 'bag.byEffect': '실제 효과순', 'bag.byRarity': '희귀도순', 'bag.companion': '비교할 동료',
      'bag.rankAttack': '공격력 높은 순', 'bag.rankCompanion': '{name}에게 효과가 큰 순', 'bag.rankRarity': '희귀도 높은 순',
      'bag.fromStage': '{s}에서 획득', 'bag.filterEmpty': '이 종류의 장비가 없어요.', 'bag.pages': '가방 페이지', 'bag.prevPage': '이전', 'bag.nextPage': '다음',
      'bag.rarityHelp': '최고 희귀도: {max}. 같은 단계라면 희귀도가 유리하지만, 깊은 단계의 낮은 등급 장비가 더 강할 수 있어요. 재료명은 획득 지역이에요.',
      'bag.weaponsPreview': '무기 교체 미리보기', 'bag.weaponsDone': '무기를 교체했어요',
      'bag.teamPower': '무기 교체 전후 원정대 전투력 {a} → {b}', 'bag.weaker': '무기 공격력 감소',
      'bag.fromHero': '{name}의 무기', 'bag.fromBag': '가방에 있던 무기', 'bag.noLoss': '남은 무기는 팔지 않고 가방에 넣어요.',
      'bag.tradeoff': '원정대는 더 강해지지만 일부 동료는 약한 무기로 바꿰어요.', 'bag.confirmFit': '이대로 교체', 'bag.cancelFit': '취소',
      'bag.fitChanged': '장비가 바뀌었어요. 다시 확인해 주세요.',
      'bag.note': '가방이 차면 유용한 새 장비가 같은 종류의 낮은 등급 여분을 대신할 수 있어요. 모든 동료에게 불필요한 희귀 이하만 판매하며, 영웅 이상·다른 장신구 효과는 보존해요. 안전한 자리가 없으면 새 장비가 판매돼요.', 'bag.empty': '가방이 비었어요. 단계를 넘을 때 상자가 나와요',
      'bag.better': '{name}에게 더 좋아요', 'bag.equip': '끼기', 'bag.sell': '팔기', 'bag.more': '그 밖에 {n}개 더',
      'map.autoOn': '자동 진행 켜짐', 'map.autoOff': '자동 진행 꺼짐',
      'map.daily': '오늘의 던전', 'map.dailyNote': '하루 한 번 특별 보상', 'map.dailyLen': '5단계',
      'map.dailyDone': '오늘은 끝까지 갔어요. 내일 새 던전이 열려요', 'map.dailyPrize': '끝까지 가면 좋은 장비와 불씨',
      'map.dailyReached': '{n}단계까지 갔어요', 'map.dailyGo': '들어가기', 'map.dailyIn': '진행 중',
      'map.regions': '지역', 'map.tapStage': '단계를 눌러 그곳에서 싸워요', 'map.far': '가장 멀리 {n}층',
      'map.nextRegion': '다음 지역: {name}', 'map.allTime': '역대 가장 멀리 간 곳: {s}',
      'map.bond': '새 친구 {name} · 인연 {n}/{m}', 'map.bondDone': '{name}이 함께해요',
      'camp.title': '캠프', 'camp.note': '불씨는 수호자 첫 승리, 업적, 매일 선물로 모여요. 불씨 성장은 끝이 없고 5레벨마다 크게 뛰어요',
      'camp.five': '다음 레벨에서 크게 뛰어요!', 'camp.up': '올리기', 'camp.have': '갖췄어요', 'camp.done': '완료',
      'home.lead': '원정대를 집으로 보내면 별빛을 받아요. 별빛은 모든 동료를 영원히 강하게 해요',
      'home.star': '별빛', 'home.bonus': '영원한 힘', 'home.returns': '귀환', 'home.run': '이번 원정',
      'home.notYet': '{s}까지 가면 귀환할 수 있어요', 'home.gain': '지금 돌아가면 별빛 +{n}',
      'home.after': '영원한 힘 +{a}% → +{b}%', 'home.keep': '남아요: 동료, 장비, 캠프, 불씨, 별빛, 기록',
      'home.reset': '처음부터: 단계 1-1, 금화, 동료 레벨', "home.diminish": "워낙 멀리 다녀와서 이번엔 별빛 일부를 덜 받아요. 모은 별빛이 많을수록 한 번에 받는 양도 커져요.", 'home.deeper': "더 깊이 갈수록 별빛을 많이 받아요",
      'home.go': '집으로 돌아가기', 'home.sure': '한 번 더 누르면 돌아가요',
      'home.doneTitle': '다녀왔어요!', 'home.doneLine': '별빛 +{n}',
      'codex.heroes': '동료', 'codex.foes': '만난 적', 'codex.foesNote': '물리친 수', 'codex.records': '기록',
      'codex.recBonus': '기록 {n}개 · 힘 +{p}%', 'codex.totals': '물리친 적 {k} · 보스 {b} · 쉬는 동안 모험 {a}',
      'cg.x2': '광고 보고 ×2', 'cg.adPlays': '짧은 광고가 나와요', 'cg.asIs': '금화 그대로', 'cg.noAd': '지금은 광고가 없어요. 나중에 다시 해 보세요',
      'cg.boostTitle': '모닥불 행운', 'cg.boostLine': '{m}분 동안 금화 2배', 'cg.boostBtn': '광고 보고 받기', 'cg.boostOn': '금화 2배 · {t} 남음', 'cg.boostGot': '{m}분 동안 금화 2배!', 'cg.boostHud': '금화 ×2 · {t}', 'cg.boostLeft': '오늘 {n}번 남음', 'cg.boostDone': '오늘 {n}번 다 받았어요. 내일 다시 받을 수 있어요',
      'away.big': '모아 온 금화', 'away.dbl': '×2로 받기', 'away.dblSub': '오늘 한 번 · 무료', 'away.plain': '그냥 받기', 'away.dblDone': '×2! 금화와 추억 조각을 두 배로 받았어요', 'away.dblUsed': '×2는 내일 다시 받을 수 있어요', 'away.dblShort': '30분 넘게 다녀오면 하루 한 번 ×2로 받을 수 있어요', 'away.day': '캠프가 하루 더 자랐어요 · 함께한 지 {n}일째', 'away.shiny': '반짝이 {name}! 힘 ×{x}',
      'camp.lv': '캠프 Lv {n}', 'camp.days': '함께한 날 {n}일', 'camp.next.flower': '내일 또 오면 꽃이 하나 더 피어요', 'camp.next.tree': '{n}일 더 오면 나무가 한 그루 자라요', 'camp.next.lv': '{n}일 더 오면 캠프 Lv이 하나 올라요', 'camp.grow': '모닥불, 등불, 수레를 키우면 그림에도 보여요. 동료가 늘면 천막도 늘어요',
      'coll.title': '동료 모음 {a}/{b}', 'coll.shiny': '반짝이 ✦ {n}', 'coll.note': '반짝이 동료는 힘 ×{x}이고 귀환해도 그대로예요. 합류할 때나 추억 조각이 나올 때 가끔 나타나요', 'coll.all': '모든 동료를 만났어요! 이제 반짝이를 모아 보세요',
      'cheer.shiny': '반짝이 동료가 나타났어요!', 'cheer.shinySub': '{name} 힘 ×{x}, 계속 유지돼요', 'join.shiny': '반짝이로 합류했어요! 힘 ×{x}', 'word.shiny': '반짝이',
      'away.title': '보물 상자가 기다려요', 'away.time': '{d} 동안 모험했어요', 'away.open': '열어 보기',
      'away.gold': '금화', 'away.kills': '물리친 적', 'away.clears': '단계 {n}번 통과', 'away.floors': '새 단계 {n}개 · 지금 {s}',
      'away.moreItems': '장비 {n}개 더', 'away.sold': '가방이 차서 {n}개를 금화 {g}로 팔았어요',
      'away.slow': '{h}시간이 지난 뒤로는 {p}% 속도로 계속 모았어요', 'away.joined': '새 동료 {n}명!', 'away.ok': '챙기기',
      'join.title': '{name}이 합류했어요!', 'join.inParty': '원정대에 들어왔어요.', 'join.bench': '쉬는 동료로 기다려요.',
      'star.aria': '별 {n}개', 'star.upTitle': '별이 올랐어요!', 'star.newTop': '처음 보는 별 {n}개!',
      'star.cap': '별은 지금 {n}개까지 · {s}에 닿으면 하나 더', 'star.power': '별 힘 ×{p}',
      'star.why': '보스를 이기면 원정대의 별이 올라요. 더 깊이 갈수록 별 한계도 끝없이 올라가요.',
      'star.bench': '집에 다녀오면 쉬던 동료도 별을 따라잡아요.', 'join.stars': '별 {n}개로 왔어요', 'join.grand': '가장 빛나는 동료예요!',
      'toast.starUp': '{name} 별 {n}개!', 'away.stars': '별이 오른 동료 {n}번', 'home.stars': '쉬던 동료 {n}번 별이 올랐어요',
      'syn.duo': '{a} · {b}', 'hero.sig': '고유 기술', 'hero.nextRank': '별 {n}개가 되면 {name}', 'hero.duo': '단짝 {name} · {syn}: {d}',
      'hero.duoOn': '함께 있어요', 'hero.duoOff': '같이 데려가면 켜져요', 'star.sigUp': '이제 {name}!',
      'join.level': '레벨 {n}부터 시작해요.', 'join.ok': '반가워요',
      'pick.swap': '{name}과 바꿀 동료', 'pick.swapNote': '고른 동료는 쉬러 가요', 'pick.unequip': '빼기',
      'pick.unequipNote': '가방으로 돌아가요', 'pick.slot': '{name}의 {slot}', 'pick.now': '지금:', 'pick.none': '없음',
      'pick.resting': '쉬는 중', 'pick.better': '더 좋아요',
      'ms.toast': '{name} Lv {lv}! {what}',
      'ms.stats': '능력치가 크게 올라요', 'ms.skill': '기술 피해 +25%', 'ms.passive': '고유 능력이 더 강해져요', 'ms.look': '새 모습',
      'ms.l1': '목도리', 'ms.l2': '배지', 'ms.l3': '망토', 'ms.l4': '왕관', 'ms.l5': '빛나는 고리',
      'toast.noGold': '금화가 조금 모자라요', 'toast.trained': '{n}번 성장했어요!', 'toast.wait': '원정대가 금화를 모으고 있어요',
      'toast.tutorOn': '교관이 금화로 알아서 키워요', 'toast.tutorOff': '교관 훈련을 쉬어요',
      'toast.autoOn': '이길 때마다 다음 단계로 가요', 'toast.autoOff': '지금 단계에 머물러요',
      'toast.moved': '자리를 바꿨어요', 'toast.rest': '{name}이 쉬러 가요', 'toast.joined': '{name}이 원정대에 들어왔어요',
      'toast.swapped': '바꿨어요', 'toast.noSlot': '가방에 {slot}가 없어요', 'toast.bagFull': '가방이 가득 찼어요',
      'toast.equipped': '{name}이 꼈어요', 'toast.sold': '금화 +{g}', 'toast.autoEquip': '{n}개를 더 좋은 걸로 바꿨어요',
      'toast.bestOn': '희귀도보다 실제 효과를 비교했어요. 더 좋은 교체가 없어요.', 'toast.soldSpare': '{n}개 팔아서 금화 +{g}', 'toast.nothingToSell': '팔 게 없어요',
      'toast.dailyIn': '오늘의 던전에 들어가요', 'toast.stay': '{s}에 머물러요', 'toast.camp': '{name} 올렸어요!',
      'toast.record': '기록 달성: {name} · 불씨 +{e}', 'toast.bossFirst': '보스를 처음 물리쳤어요! 불씨 +{e}',
      'toast.found': '좋은 장비: {name}', 'toast.retreat': '{s}는 아직 버거워요. 한 단계 쉬며 힘을 모아요',
      'toast.dailyFirst': '오늘의 던전 완주! {name}', 'toast.dailyAgain': '다시 완주했어요. 보상은 내일 또',
      'toast.dailyEnd': '{n}단계에서 멈췄어요. 내일 또 와요', 'toast.ember': '반짝! 30초 동안 금화 2배',
      'set.title': '설정', 'set.lang': '언어', 'set.sound': '소리', 'set.music': '음악', 'set.fast': '두 배 빠르게', 'set.motion': '움직임 줄이기',
      'set.sell': '가방이 차면 자동 판매', 'set.backup': '저장 백업', 'set.export': '파일로 저장', 'set.import': '파일 불러오기',
      'set.backupNote': '이 기기의 브라우저에만 저장돼요. 기기를 바꿀 땐 파일로 옮겨 주세요',
      'io.saved': '{name} 파일로 저장했어요', 'io.cannot': '이 브라우저에선 파일로 저장할 수 없어요', 'io.loaded': '불러왔어요. 다시 열어요',
      'io.unreadable': '읽을 수 없는 파일이에요', 'io.shape': '모닥불 원정대 백업 파일이 아니에요', 'io.missing': '저장 내용이 비어 있어요',
      'r.bossUp': '보스가 나타났어요!', 'r.bossDown': '보스를 물리쳤어요!', 'r.wipe': '모닥불로 돌아가 쉬어요', 'r.revive': '다시 일어나요',
      'r.boost': '금화 2배!',
      'meet.start': '처음부터 함께', 'meet.clear': '{s} ({r})을 지나면 만나요', 'meet.bond': '{r}에서 적을 물리쳐 인연 {n}개 모으기',
      'floor.boss': '보스', 'floor.endless': '{r} {n}층',
      'syn.origin': '{o} 출신 {n}명', 'syn.pair': '{a}+{b}', 'syn.twice': '{a} 2명', 'syn.distinct': '역할 {n}가지',
      'camp.purse': '금화 +{p}%', 'camp.drill': '성장 비용 {p}% 할인', 'camp.fire': '자리를 비워도 {h}시간은 제 속도로 모아요',
      'camp.lantern': '그 뒤로도 {p}% 속도로 끝없이 모아요', 'camp.cart': '가방 {n}칸', 'camp.luck': '좋은 장비 운 +{p}%',
      'camp.tutor': '금화가 모이면 교관이 알아서 키워요', 'camp.seat': '다섯 번째 동료 자리',
      'item.w': '{r} {m} 무기', 'item.a': '{r} {m} 갑옷', 'item.c': '{r} {m} {k}의 부적',
      'item.lw': '공격 +{v}', 'item.la': '체력 +{v} · 방어 +{v2}', 'item.lc': '{k} +{p}% · 공격 +{v2}',
      'dur.d': '{n}일', 'dur.h': '{n}시간', 'dur.m': '{n}분', 'dur.s': '{n}초'
    },
    en: {
      'bag.soldIncoming': 'Bag full: no safe spare slot; {a} sold for +{g} gold',
      'decision.capped': 'Save-compatible level limit reached',
      'decision.grow': 'Grow to Lv {n}',
      'decision.gearRule': 'Weapons go where they add the most to the whole party. Armor and charms go front first, by class. When choosing yourself, compare stats and effects.',
      "decision.title": "Choose your next growth step",
      "decision.note": "Each fighting companion's next step and its price. Tap one to see gear and skills.",
      "decision.cost": "Gold needed {n}",
      "decision.ready": "Affordable now",
      "decision.missing": "Need {n} more gold",
      "decision.notBattle": "Base stats only. Who to grow depends on your party and the foes.",
      "decision.hp": "HP",
      "decision.atk": "Attack",
      "decision.def": "Defense",
      "decision.spd": "Attack interval (s)",
      "decision.crit": "Critical",
      "decision.heal": "Healing factor",
      "decision.skillDmg": "Skill damage",
      "decision.sameStats": "Listed base stats are unchanged. Also check the charm effect.",
      "bag.protected": "Bag full: kept {a}; sold {b}, obsolete for every companion",

      'drill.title':'Campfire Drill',
      'drill.entry':'Try a practice formation',
      'drill.note':'Borrow Lv 5 companions for the same fight. Your expedition keeps going. Practice grants no rewards and is not saved.',
      'drill.teams':'Practice formations',
      'drill.shield':'Guard + Healer',
      'drill.shieldHint':'Bring Dawn and look for Sheltering Heal.',
      'drill.tempo':'Guard + Healer + Tempo',
      'drill.tempoHint':'Swap Dawn for Pine to speed up the Fighter’s attack.',
      'drill.ready':'Pick a formation to face the same enemies.',
      'drill.running':'Practice in progress',
      'drill.paused':'Practice paused',
      'drill.clear':'Practice won · Pick a formation to replay',
      'drill.wipe':'Practice ended · Pick a formation to replay',
      'drill.time':'Practice timed out · Pick a formation to replay',
      'drill.count':'Sheltering Heal ×{a} · Marching Beat ×{b}',
      'drill.last.shelter':'Guard shielded',
      'drill.last.tempo':'Fighter’s next attack sped up',
      'drill.pause':'Pause practice only',
      'drill.resume':'Resume practice',
      'lead.recruit':'Next friend · Clear {stage} → {name} ({role}) · View route',
      'lead.gear':'A better fit · Compare gear with your equipped items',
      'lead.seat':'An empty seat for {name} · Review your party',
      'lead.daily':"Today’s expedition · View your challenge record",
      'lead.team':'Build your company · Review classes and team effects',
      "need.fighting":"Fighting it now.",
      "retry.active":"Attempting {s}",
      "title.seasonTarget": "Season bonus · {season} · {region}",
      "title.departure": "Departing for {region}",
      "retry.none": "No blocked stage yet",
      "retry.count": "{n} more wins until auto-retry at {s}",
      "retry.count1": "{n} more win until auto-retry at {s}",
      "retry.auto": "Auto advance on · a new stage follows victory",
      "retry.manual": "Auto advance off · choose a stage on the map",
      "retry.need": "{n} below recommended power",
      "retry.enough": "above the recommended power",
      "retry.growth": "+{n} since last retreat",
      "join.seat": "Joined battle position {n}.",
      "join.settled": "{name} · joined position {n}",
      'home.tripGain': 'Permanent increase from this return', 'home.noGain': 'Permanent multiplier unchanged', 'home.smallGain': 'Over ×1, under ×1.01',
      'home.previewOnly': 'Expected boost from starlight alone', 'home.previewNote': 'The result includes any new record bonuses.',
      "route.title": "The 1,000-stage expedition",
      "flow.planNote": "Preview conditions and limits",
      "flow.routeResume": "When back on the journey, next clear {n}",
      "flow.partyMore": "Fusion, stars and class synergies",
      "flow.equippedOnly": "No spare gear. “Wear the best” can still reassign the gear your companions are wearing.",
      "flow.firstGear": "Ordinary stages have a chance to drop a chest. Defeat a guardian every 10 stages for two gear chests.",
      "flow.seeRoute": "See my route and next guardian",
      "flow.routeNow": "Now {s} · next clear {n}",
      "flow.nextBoss": "Next guardian {n} · two gear chests",
      "flow.events": "Daily challenge, weekly rule and season",
      "flow.routeLocked": "Clear stage 100 to open the nine expeditions",
      "flow.meetHero": "See skills and formation",
      "route.note": "Nine expeditions follow the first 100 stages. Guardians await every 10 stages, with gates every 100. Clear stage 1000 to continue on the Endless Starway.",
      "route.goal": "Next target: stage {n} / 1000",
      "route.complete": "Stage 1000 cleared · Endless Starway open",
      "route.record": "All-time record: {n} / 1000",
      "route.locked": "Locked",
      "route.guardian": "Stage {n} gate: {name}",
      "loot.title": "Equipment tiers & actual drop rates",
      "loot.note": "Per ordinary gear drop at stage {n}, using current luck. Mythic, Ancient and Celestial only divide the original Legendary chance. The first boss item has a Sturdy minimum; daily prizes have a Shining minimum, only upgrading lower results.",
      "loot.unlock": "From stage {n}",
      "loot.salvage": "Sells for {n} embers",
      "loot.caps": "Multipliers compare base attack/health at the same stage. Stage, slot and role can make lower-rarity gear better. Charm utility increases per rank; armor defense caps at 1 million. A full bag auto-sells incoming gear of ANY tier. Away chests beyond the generated-item cap pay only Plain salvage gold.",

      "home.recapNote": "Stages and friend levels restart. Starlight, companions, gear and records stay.",
      "home.permanent": "Total permanent multiplier",
      "home.combat": "Combat power · before and after return",
      "skill.wrongRole": "Different class",
      "skill.wrongStars": "Different star count",
      "skill.noMemory": "No memory available",
      "skill.details": "View skill details",
      "skill.target": "Choose who learns and gains one star",
      "skill.rules": "Use one memory from each of 2 other companions with the recipient's class and stars. Owned companions stay.",
      "skill.copies": "{n} memories",
      "skill.selected": "Materials {n}/2 · one memory each",
      "skill.notEnough": "You need memories of 2 other companions with this class and star count.",
      "skill.preview": "Preview 4 choices without spending",
      "skill.choose": "{name}: stars {a} → {b} · choose one skill",
      "skill.cost": "Choosing spends 2 memories once, gives the recipient exactly one star, and replaces their active skill.",
      "skill.inherit": "Inherited from {name}",
      "skill.bonus": "Skill-grade bonus choice",
      "skill.fourth": "A different skill from the same class is offered. If none remain, a higher-rank variant is offered.",
      "skill.cancel": "Back without spending memories",
      "save.otherTab": "The expedition is active in another tab. Close or hide that tab to continue here.",
      "save.unavailable": "Safe saving could not start. This tab is read-only. Try reloading.",
      "save.notSaved": "This device could not save the expedition. Check available storage without deleting your existing game records.",
      "skill.storage": "Safe saving needs a current HTTPS browser and available storage.",
      "skill.failed": "Saving failed; no memories were spent. Check available storage.",
      "skill.stale": "Another tab or your materials changed. Check the current choices again.",
      "skill.next": "The base skill rank also grows at {n} stars. A higher inherited rank is retained.",
      'train.preview': '{n} levels · mainly {name} · Power\u00a0{p}\u00a0→\u00a0{q}',
      'train.result': '{n} levels bought · Power {p} → {q}',
      'train.return': 'After Continue, Grow everyone: {n} levels available · Power {p} → {q}',
      'regroup.map': 'No damage dealt for 90s · Open map',
      'regroup.changed': 'The battle changed. Your party stayed in place.',
      'regroup.live': 'Close the map to keep fighting. Moving back ends this battle.',
      'regroup.away': 'No enemy damage for at least 90s at {s} while away. Continue or train one stage back.',
      'regroup.back': 'Go to {s} · Turn off auto-advance',
      'goal.ready': 'Ready to train {name} to Lv {lv}',
      'map.train': 'Stuck on a boss? Earn gold one stage back and train the party.',
      'goal.upgrade': 'Next upgrade · {name} Lv {lv}, {gold} more gold',
      'goal.daily': 'Today’s goal · see how far your company can go',
      'app.title': 'Campfire Company',

      'home.boost': "Permanent bonus from this trip: ×{x}", 'home.road': 'After that, stages up to {s} go by in one wave (the remembered road)',
      'home.wall': 'Every boss is a tall wall. When one stops you, a trip home gets you over it', 'home.unlock': 'Next trip home brings: {what}',
      'home.night': '{name} at night', 'home.fit': 'the "{name}" outfit', 'home.bonusX': 'Forever power ×{a} → ×{b}',
      'need.homeX': "This trip gives ×{x} permanent bonus. Train back up to pass the wall",
      'week.title': 'This week', 'week.left': 'Days left: {n}', 'week.line': '{name} · {desc}',
      'season.title': 'Seasonal trip', 'season.line': '{mob} and {boss} have come to {region}', 'season.goal': 'Beat the boss at {s} for the {season} badge',
      'season.got': '{season} badge earned', 'season.badges': 'Season badges', 'season.none': 'None yet. You can earn one each season',
      'season.chip': '{season} · {region}', 'season.at': '{s} boss', 'toast.badge': 'You earned the {season} badge!',
      'set.night': 'Show the night looks you opened',
      'hero.bond': 'Bond level {n}', 'hero.bondNext': 'Stages together {a}/{b}', 'hero.bondPow': '+{p}% power',
      'hero.stories': 'Story pieces', 'hero.storyLocked': 'Opens at bond level {n}',
      'hero.fit': 'Outfit', 'hero.fitNone': 'Usual clothes', 'hero.fitLocked': 'Opens after {n} trips home', 'hero.fitPick': "{name}'s outfit",
      'toast.bondStory': 'Bond level {n} with {name}! A new story piece', 'toast.bond': 'Bond level {n} with {name}', 'toast.fit': '{name}: {fit}',
      'away.bonds': 'Bonds grew with {n} friends', 'away.badges': '{n} season badges',
      'codex.tops': 'Highest stars', 'codex.topLine': '{date} · {name} reached {n} stars', 'codex.topNone': 'No record yet',
      'star.moment': 'Higher than anyone has been', 'star.firstDay': '{date}, the first time this star was reached',
      'map.wall': '♛ Bosses are walls. If one stops you, head home to pass it', 'map.night': 'Night', 'map.season': 'Seasonal guests',
      'title.tag': 'Your party fights by itself. Sort their gear and meet new friends.',
      'title.go': "Let's go!",
      'title.lobby': 'Back to title',
      'title.continue': 'Continue expedition',
      'title.resumeLine': '{stage} · {region} · {party} in party',
      'title.nextFloor': 'Back to the expedition · {stage} · {region}',
      'away.continuePlain': 'Collect as-is and continue',
      'title.hub': 'Game box',
      'menu.party': 'Party', 'menu.bag': 'Bag', 'menu.map': 'Map', 'menu.camp': 'Camp', 'menu.home': 'Go home', 'menu.codex': 'Book',
      'aria.settings': 'Settings', 'aria.close': 'Close', 'aria.ember': 'Sparkling ember',
      'hud.permanentShort': 'Growth', 'hud.permanentHelp': 'Starlight and achievements raise your base stats {x}. Levels, gear and temporary effects are not counted here.',
      'hud.label': 'Expedition status', 'hud.power': 'Party power', 'hud.floor': 'Stage {n}', 'hud.local': 'Path {s}',
      'hud.expedition': 'Expedition {r} · {n}/100', 'hud.finale': 'Final boss',
      'hud.starway': 'Starway {n}', 'hud.repeat': 'Farming', 'hud.push': 'Pushing', 'hud.boss': 'Boss floor', 'hud.best': 'Best clear: {n}', 'hud.daily': 'Daily battle',
      'hud.tinyUp': 'less than +1%', 'hud.tinyDown': 'less than -1%', 'hud.grow': 'Training', 'hud.gear': 'Gear change', 'hud.home': 'Return reset', 'hud.recent': '{what}: {a} → {b} ({x})',
      'chip.daily': 'Daily {i}/5',
      'chip.autoOn': 'Auto on', 'chip.autoOff': 'Auto off',
      'care.gear': 'gear {n}',
      'care.awaken': 'awaken {n}',
      'care.camp': 'camp',
      'care.level': '+{n} levels',
      'care.none': 'Gathering gold',
      'care.power': 'Power {p} → {q}',
      'care.did': '{what} · Power {p} → {q}',
      'care.set': 'The big button also does',
      'care.setGear': 'Put on better gear',
      'care.setAwaken': 'Awaken friends',
      'care.setCamp': 'Upgrade the camp',
      'mix.title': 'Fusion',
      'mix.sub': '{a}/{b} met',
      'mix.note': 'When two best friends fuse, someone new arrives who fights nothing like either of them. Both friends stay.',
      'mix.go': 'Fuse!',
      'mix.ready': '{a} + {b} can fuse!',
      'mix.lead': '{a} and {b} can fuse!',
      'mix.bond': 'Stages together {a}/{b}',
      'mix.pieces': 'Memory pieces of the two {a}/{b}',
      'mix.meet': 'Meet {name} first',
      'mix.unknown': 'Nobody knows yet',
      'mix.pair': 'Put both in the party',
      'mix.paired': '{a} and {b} set out together',
      'mix.pairOn': 'Walking together',
      'mix.see': 'See them',
      'mix.born': '{name} is here!',
      'mix.of': '{a} + {b}',
      'mix.stay': '{a} and {b} are still with you.',
      'mix.seat': 'Took the place and the gear of {out}.',
      'mix.seatNew': 'Joined the party right away.',
      'mix.bench': 'The party is full, so they wait at camp.',
      'mix.power': 'Carries the pair bonus alone, with ×{x} the strength of a normal friend.',
      'mix.ok': 'Off we go',
      'mix.next': 'Next fusion',
      'mix.nextLine': '{a} + {b} · {what}',
      'mix.tag': 'Fused friend',
      'mix.wait': 'Pieces a fusion needs are kept aside',
      'awk.all': 'Awaken all ({n})',
      'awk.allNone': 'Gathering pieces to awaken',
      'awk.allDone': '{n} friends awakened',
      'awk.short': 'Gather pieces for ×1.1 strength each step, without end',
      'forge.learn': 'Learn skills (memory melting)',
      'forge.learnNote': 'Use memories of friends with the same role to learn another skill',
      'party.buy': 'Buy',
      'party.max': 'Max',
      'party.best': 'Strongest party',
      'party.bestDone': 'Switched to the strongest party. Power {p} → {q}',
      'party.bestOn': 'This is already the strongest party',
      'party.join': 'Join',
      'party.more': 'Coach, auto-merge, next stage plan',
      'party.squad': 'Party',
      'bag.wear': 'To {name}',
      'bag.other': 'Give to someone else',
      'bag.help': 'How is this chosen?',
      'meet.mix': 'Arrives when {a} and {b} fuse',
      'menu.forge': 'Fusion and awakening', 'forge.open': 'Fusion and awakening', 'forge.openN': '{n} memory copies', 'forge.intro': 'Beating bosses, time away and trips home bring memory copies of your friends. Copies of one friend awaken them; any three copies melt into a talent.',
      'forge.target': 'Who gets the talent', 'forge.now': "{name}'s talent now: {gift}", 'forge.noneYet': '{name} has no talent yet. The first one sticks right away.',
      'forge.mats': '{n} copies to melt', 'forge.matsNote': 'Copies of friends with strong skills roll higher tiers more often', 'forge.noCopies': 'No copies yet. Every boss you beat gives one.',
      'forge.q': 'skill {q}', 'forge.auto': 'Fill with the best', 'forge.clear': 'Empty', 'forge.up': '{p}% chance to climb each tier', 'forge.kindUp': 'Their talents show up more: {names}',
      'forge.go': 'Melt', 'forge.result': 'Forge result', 'forge.got': '{gift} for {name}!', 'forge.choose': 'Which talent stays?', 'forge.keepNew': 'Use the new one', 'forge.keepOld': 'Keep the old one',
      'forge.wait': 'Picking a talent for {name}', 'forge.old': 'Now', 'forge.new': 'New', 'forge.awkTitle': 'Awakening (stack the same friend)', 'forge.awkNote': 'Stack copies of the same friend to awaken them: each step multiplies their power by 1.1, with no top.',
      'forge.awk': 'Awake {n}', 'forge.awkNext': 'Copies {a}/{b} · next step power ×{p}', 'forge.awkGo': 'Awaken', 'forge.hero': '{n} memory copies · awake {a} (power ×{p})', 'forge.heroNoGift': 'Talent: none yet',
      'toast.awaken': '{name} awakened to step {n}!', 'toast.copies': 'Memory copies: {names}', 'toast.giftKept': "{name}'s talent is set", 'away.copies': '{n} memory copies', 'home.copies': 'Brought home {n} memory copies',
      'r.boss': 'Boss!', 'r.crit': 'Critical!', 'r.wave': 'Pack {a}/{b}', 'r.go': 'Go!',
      'main.grow': 'Level everyone', 'main.growSub': 'Spend your gold on the whole party at once',
      'main.retry': 'Try {s} again', 'main.retrySub': "You're a bit stronger now. Give it another go?",
      'main.wait': 'Gathering gold', 'main.waitSub': '{g} more until the next level',
      'cheer.starPow': 'Power ×{a} → ×{b}', 'cheer.starsMore': 'and {n} more friends gained stars', 'cheer.power': 'Our power {a} → {b}', 'cheer.homeOpen': 'Going home is open!', 'cheer.homeOpenSub': 'Stuck ahead? Head home: the starlight makes everyone stronger for good', 'cheer.ready': 'Power is past the mark!', 'cheer.readySub': 'Try {s} again?', 'need.ready': 'Past the power you need. Onward!', 'cheer.golden': 'Golden monster!', 'cheer.goldenSub': 'Catch it for ×{x} gold', 'cheer.record': 'New record!', 'cheer.recordSub': 'Past your best, {s}', 'set.cheer': 'Cheers (star cards, records, golden monsters)', 'r.golden': '×10 gold!',
      'need.line': '{s} · our power {p} / needed about {n}',
      'need.hint': 'Level up or swap gear to get past it',
      'need.home': 'Going home for starlight makes this much faster',
      'need.early': 'Gather gold on earlier stages and level up to pass. Going home opens once you reach {s}',
      'need.slow': 'A long wall. Leave it running or take a break, the gold keeps coming. Going home opens at {s}',
      'start.hint': 'Your party fights on its own. When gold piles up, tap the big button',
      'word.ember': 'Embers', 'word.close': 'Close', 'word.nice': 'Nice!', 'word.gold': 'Gold', 'word.star': 'Starlight',
      'stat.hp': 'HP', 'stat.atk': 'ATK', 'stat.def': 'DEF', 'stat.spd': 'Swing time', 'stat.crit': 'Crit', 'stat.skill': 'Skill dmg',
      'hero.from': 'from the {o}', 'hero.grow': 'Level up', 'hero.grow1': '+1 level', 'hero.grow10': '+10 levels',
      'hero.nextIn': 'Next change +{n} Lv', 'hero.gift': 'Gift', 'hero.skill': 'Skill', 'hero.every': 'every {s}s',
      'hero.empty': 'Empty', 'hero.front': 'Forward', 'hero.backward': 'Back', 'hero.rest': 'Rest',
      'hero.add': 'Add to party', 'hero.swap': 'Swap with…',
      'party.title': 'Party {n}/{m}', 'party.front': 'Top of the list stands in front', 'party.trainAll': 'Level everyone with gold',
      'party.tutorOn': 'Coach: on', 'party.tutorOff': 'Coach: off', 'party.syn': 'Better together',
      'pad.controls': 'D-pad: move · A: select · B: back · Menu: pause · Spend with touch or mouse',
      'party.tactics': 'Combat reactions', 'party.tacticsHint': 'Field these roles to chain the actions below after skills. Inherited skills keep their own attacks, healing, stuns and cooldowns.', 'party.tacticOn': 'Active', 'party.tacticOff': 'Needs roles',
      'party.synNone': 'Match homelands or roles to unlock team bonuses', 'party.bench': 'Resting friends', 'party.met': 'Met {n}/{m}',
      'party.next': 'Next friend: {how}', 'party.all': "You've met everyone",
      'bag.title': 'Bag {n}/{m}', 'bag.auto': 'Wear the best', 'bag.sellSpare': 'Sell spares (whole bag)',
      'bag.allSlots': 'All', 'bag.filterBy': 'Equipment type', 'bag.sortBy': 'Sort', 'bag.byEffect': 'By effect', 'bag.byRarity': 'By rarity', 'bag.companion': 'Compare for',
      'bag.rankAttack': 'Highest attack first', 'bag.rankCompanion': 'Best effects for {name}', 'bag.rankRarity': 'Highest rarity first',
      'bag.fromStage': 'Found at {s}', 'bag.filterEmpty': 'No equipment of this type.', 'bag.pages': 'Bag pages', 'bag.prevPage': 'Previous', 'bag.nextPage': 'Next',
      'bag.rarityHelp': '{max} is the top rarity. Rarity helps at the same stage, but later gear can be stronger even at lower rarity. Materials show where gear was found.',
      'bag.weaponsPreview': 'Preview weapon reassignment', 'bag.weaponsDone': 'Weapons reassigned',
      'bag.teamPower': 'Party power from weapon changes: {a} → {b}', 'bag.weaker': 'lower weapon attack',
      'bag.fromHero': 'From {name}', 'bag.fromBag': 'From the bag', 'bag.noLoss': 'Unused weapons go back in the bag, never sold.',
      'bag.tradeoff': 'The party is stronger overall, but some companions will get a weaker weapon.', 'bag.confirmFit': 'Apply changes', 'bag.cancelFit': 'Cancel',
      'bag.fitChanged': 'Gear has changed. Please review the new preview.',
      'bag.note': 'A useful full-bag drop may replace strictly weaker same-kind spare gear, only rare or lower and obsolete for every companion. Epic+ and other charm effects stay. Without a safe slot the new item is sold.', 'bag.empty': 'Your bag is empty. Chests drop as you clear stages',
      'bag.better': 'better for {name}', 'bag.equip': 'Wear', 'bag.sell': 'Sell', 'bag.more': '{n} more',
      'map.autoOn': 'Auto-advance: on', 'map.autoOff': 'Auto-advance: off',
      'map.daily': 'Daily dungeon', 'map.dailyNote': 'A special prize once a day', 'map.dailyLen': '5 stages',
      'map.dailyDone': 'Done for today. A new dungeon opens tomorrow', 'map.dailyPrize': 'Reach the end for great gear and embers',
      'map.dailyReached': 'Reached stage {n}', 'map.dailyGo': 'Enter', 'map.dailyIn': 'In progress',
      'map.regions': 'Regions', 'map.tapStage': 'Tap a stage to fight there', 'map.far': 'Furthest: floor {n}',
      'map.nextRegion': 'Next region: {name}', 'map.allTime': 'Furthest ever: {s}',
      'map.bond': 'New friend {name} · bond {n}/{m}', 'map.bondDone': '{name} is with you',
      'camp.title': 'Camp', 'camp.note': 'Earn embers from first guardian wins, achievements and the daily gift. Ember upgrades never run out, with a big jump every 5th level',
      'camp.five': 'Big jump next level!', 'camp.up': 'Upgrade', 'camp.have': 'Owned', 'camp.done': 'Done',
      'home.lead': 'Send the party home to earn starlight. Starlight makes every friend stronger forever',
      'home.star': 'Starlight', 'home.bonus': 'Forever power', 'home.returns': 'Trips home', 'home.run': 'This trip',
      'home.notYet': 'Reach {s} to head home', 'home.gain': 'Head home now for +{n} starlight',
      'home.after': 'Forever power +{a}% → +{b}%', 'home.keep': 'Kept: friends, gear, camp, embers, starlight, records',
      'home.reset': 'Starts over: stage 1-1, gold, friend levels', "home.diminish": "You went so far that part of the starlight is held back this time. The more starlight you own, the more one trip can bring.", 'home.deeper': "Deeper trips earn more starlight",
      'home.go': 'Head home', 'home.sure': 'Tap again to head home',
      'home.doneTitle': "We're home!", 'home.doneLine': 'Starlight +{n}',
      'codex.heroes': 'Friends', 'codex.foes': 'Monsters met', 'codex.foesNote': 'times defeated', 'codex.records': 'Records',
      'codex.recBonus': '{n} records · +{p}% power', 'codex.totals': 'Foes {k} · Bosses {b} · Adventuring while away {a}',
      'cg.x2': 'Watch an ad: ×2', 'cg.adPlays': 'A short ad plays', 'cg.asIs': 'Gold as it is', 'cg.noAd': 'No ad right now. Try again later',
      'cg.boostTitle': 'Campfire luck', 'cg.boostLine': 'Double gold for {m} minutes', 'cg.boostBtn': 'Watch an ad', 'cg.boostOn': 'Double gold · {t} left', 'cg.boostGot': 'Double gold for {m} minutes!', 'cg.boostHud': 'Gold ×2 · {t}', 'cg.boostLeft': '{n} left today', 'cg.boostDone': 'All {n} used today. More tomorrow',
      'away.big': 'Gold brought back', 'away.dbl': 'Take ×2', 'away.dblSub': 'Once today · free', 'away.plain': 'Just take it', 'away.dblDone': '×2! Gold and memory copies doubled', 'away.dblUsed': 'You can take ×2 again tomorrow', 'away.dblShort': 'Away for 30 minutes or more, you can take it ×2 once a day', 'away.day': 'The camp grew by a day · day {n} together', 'away.shiny': 'Sparkling {name}! Power ×{x}',
      'camp.lv': 'Camp Lv {n}', 'camp.days': 'Day {n} together', 'camp.next.flower': 'Come back tomorrow and one more flower blooms', 'camp.next.tree': '{n} more days and a tree grows', 'camp.next.lv': '{n} more days and the camp gains a level', 'camp.grow': 'The campfire, lanterns and cart show in the picture as they grow. More friends, more tents',
      'coll.title': 'Friends collected {a}/{b}', 'coll.shiny': 'Sparkling ✦ {n}', 'coll.note': 'A sparkling friend has ×{x} power and keeps it after going home. They turn up now and then when a friend joins or memory copies drop', 'coll.all': 'You have met every friend! Now collect the sparkling ones',
      'cheer.shiny': 'A sparkling friend appeared!', 'cheer.shinySub': '{name} power ×{x}, for good', 'join.shiny': 'Joined sparkling! Power ×{x}', 'word.shiny': 'Sparkling',
      'away.title': 'A treasure chest is waiting', 'away.time': 'Your party adventured for {d}', 'away.open': 'Open it',
      'away.gold': 'Gold', 'away.kills': 'Foes defeated', 'away.clears': '{n} stages cleared', 'away.floors': '{n} new stages · now at {s}',
      'away.moreItems': '{n} more pieces of gear', 'away.sold': 'The bag was full, so {n} items sold for {g} gold',
      'away.slow': 'After {h} hours they kept going at {p}% speed', 'away.joined': '{n} new friends!', 'away.ok': 'Collect',
      'join.title': '{name} joined you!', 'join.inParty': "They're in the party.", 'join.bench': "They're waiting on the bench.",
      'star.aria': '{n} stars', 'star.upTitle': 'Stars went up!', 'star.newTop': 'First ever {n}-star friend!',
      'star.cap': 'Stars go up to {n} for now · one more at {s}', 'star.power': 'Star power ×{p}',
      'star.why': 'Beating a boss raises your party\'s stars. The deeper you go, the higher stars can climb, with no top.',
      'star.bench': 'Going home lets friends on the bench catch up on stars.', 'join.stars': 'Arrived with {n} stars', 'join.grand': 'Your brightest friend yet!',
      'toast.starUp': '{name} reached {n} stars!', 'away.stars': 'Stars went up {n} times', 'home.stars': 'Friends on the bench gained {n} stars',
      'syn.duo': '{a} & {b}', 'hero.sig': 'Signature', 'hero.nextRank': 'At {n} stars: {name}', 'hero.duo': 'Best friend {name} · {syn}: {d}',
      'hero.duoOn': 'together now', 'hero.duoOff': 'bring them both to turn it on', 'star.sigUp': 'Now {name}!',
      'join.level': 'Starting at level {n}.', 'join.ok': 'Welcome!',
      'pick.swap': 'Who makes room for {name}?', 'pick.swapNote': 'They go rest on the bench', 'pick.unequip': 'Take off',
      'pick.unequipNote': 'Goes back to the bag', 'pick.slot': "{name}'s {slot}", 'pick.now': 'Now:', 'pick.none': 'nothing',
      'pick.resting': 'resting', 'pick.better': 'better',
      'ms.toast': '{name} Lv {lv}! {what}',
      'ms.stats': 'big stat boost', 'ms.skill': 'skill damage +25%', 'ms.passive': 'gift gets stronger', 'ms.look': 'new look',
      'ms.l1': 'scarf', 'ms.l2': 'badge', 'ms.l3': 'cape', 'ms.l4': 'crown', 'ms.l5': 'glowing halo',
      'toast.noGold': 'Not quite enough gold', 'toast.trained': '{n} level-ups!', 'toast.wait': 'Your party is gathering gold',
      'toast.tutorOn': 'The coach will spend gold for you', 'toast.tutorOff': 'Coach is taking a break',
      'toast.autoOn': 'Moving to the next stage after each win', 'toast.autoOff': 'Staying on this stage',
      'toast.moved': 'Moved', 'toast.rest': '{name} is resting', 'toast.joined': '{name} joined the party',
      'toast.swapped': 'Swapped', 'toast.noSlot': 'No {slot} in the bag', 'toast.bagFull': 'The bag is full',
      'toast.equipped': '{name} put it on', 'toast.sold': '+{g} gold', 'toast.autoEquip': 'Upgraded {n} pieces of gear',
      'toast.bestOn': 'No stronger fit found. Actual effects matter, not rarity color.', 'toast.soldSpare': 'Sold {n} for +{g} gold', 'toast.nothingToSell': 'Nothing to sell',
      'toast.dailyIn': 'Into the daily dungeon', 'toast.stay': 'Staying at {s}', 'toast.camp': '{name} upgraded!',
      'toast.record': 'Record: {name} · +{e} embers', 'toast.bossFirst': 'First win against this boss! +{e} embers',
      'toast.found': 'Nice find: {name}', 'toast.retreat': '{s} is still tough. Resting a stage back to build up',
      'toast.dailyFirst': 'Daily dungeon cleared! {name}', 'toast.dailyAgain': 'Cleared again. New prize tomorrow',
      'toast.dailyEnd': 'Stopped at stage {n}. Come back tomorrow', 'toast.ember': 'Sparkle! Double gold for 30 seconds',
      'set.title': 'Settings', 'set.lang': 'Language', 'set.sound': 'Sound', 'set.music': 'Music', 'set.fast': 'Double speed', 'set.motion': 'Less motion',
      'set.sell': 'Auto-sell when the bag is full', 'set.backup': 'Backup', 'set.export': 'Save to file', 'set.import': 'Load from file',
      'set.backupNote': "Progress lives in this browser only. Use a file to move it to another device",
      'io.saved': 'Saved as {name}', 'io.cannot': "This browser can't save files", 'io.loaded': 'Loaded. Restarting…',
      'io.unreadable': "That file can't be read", 'io.shape': "That's not a Campfire Company backup", 'io.missing': 'That backup is empty',
      'r.bossUp': 'A boss appears!', 'r.bossDown': 'Boss defeated!', 'r.wipe': 'Back to the campfire for a rest', 'r.revive': 'Back on their feet',
      'r.boost': 'Double gold!',
      'meet.start': 'With you from the start', 'meet.clear': 'Meet after clearing {s} ({r})', 'meet.bond': 'Collect {n} bond tokens by defeating foes in {r}',
      'floor.boss': 'Boss', 'floor.endless': '{r} floor {n}',
      'syn.origin': '{n} from the {o}', 'syn.pair': '{a} + {b}', 'syn.twice': '2 {a}s', 'syn.distinct': '{n} different roles',
      'camp.purse': '+{p}% gold', 'camp.drill': 'Level-ups cost {p}% less', 'camp.fire': 'Full-speed adventuring for {h} hours while away',
      'camp.lantern': 'After that, keeps going at {p}% speed forever', 'camp.cart': '{n} bag slots', 'camp.luck': '+{p}% gear luck',
      'camp.tutor': 'The coach levels your party when gold piles up', 'camp.seat': 'A fifth seat in the party',
      'item.w': '{r} {m} Blade', 'item.a': '{r} {m} Armor', 'item.c': '{r} {m} {k} Charm',
      'item.lw': 'ATK +{v}', 'item.la': 'HP +{v} · DEF +{v2}', 'item.lc': '{k} +{p}% · ATK +{v2}',
      'dur.d': '{n}d', 'dur.h': '{n}h', 'dur.m': '{n}m', 'dur.s': '{n}s'
    }
  };

  // ---------------------------------------------------------------- language choice
  function store() { try { return root.GAMEBOX_STORE || root.localStorage || null; } catch (e) { return null; } } // GAMEBOX_STORE: CrazyGames build
  function detect(nav) {
    var list = (nav && (nav.languages && nav.languages.length ? nav.languages : [nav.language])) || [];
    return String(list[0] || '').toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en';
  }
  function initial() {
    var s = store(), v = null;
    try { v = s && s.getItem(KEY); } catch (e) { }
    return LANGS.indexOf(v) >= 0 ? v : detect(root.navigator);
  }
  var cur = initial();
  function lang() { return cur; }
  function setLang(code) {
    if (LANGS.indexOf(code) < 0) return cur;
    cur = code;
    var s = store(); try { s && s.setItem(KEY, code); } catch (e) { }
    if (root.document) { if (root.document.documentElement) root.document.documentElement.lang = code; root.document.title = t('app.title'); }
    return cur;
  }

  // ---------------------------------------------------------------- words
  // English counts of one: "1 waves" reads "1 wave"
  var ONE = /(^|[^\w.,\/-])1 (more |extra |new |heart )?(attack|ball|board|brick|burst|chest|coin|copie|day|elite|ember|enemie|fight|floor|foe|friend|fuse|guest|hour|item|kill|lantern|letter|level|light|memorie|merge|minute|monster|neighbour|pair|piece|record|relic|reroll|reward|ring|rune|run|second|shard|shot|slot|soul|stage|star|stone|target|tile|time|tree|trie|trip|turn|upgrade|wave|win)s\b/g;
  function one(s) { return s.replace(ONE, function (m, a, b, c) { return a + '1 ' + (b || '') + (/(cop|memor|enem|tr)ie$/.test(c) ? c.slice(0, -2) + 'y' : c); }); }
  function t(key, p) {
    var s = STR[cur][key]; if (s == null) s = STR.ko[key]; if (s == null) return key;
    if (p) {
      // Korean particles follow the word put in: 모래가 / 새벽이, 보리와 / 해솔과 (2.5.1)
      if (cur === 'ko' || STR[cur][key] == null) s = s.replace(/\{(\w+)\}(이에요|예요|이|가|은|는|을|를|과|와|로)(?=[^가-힣]|의|$)/g, function (m, k, j) { return p[k] != null ? '{' + k + '}' + josa(String(p[k]), j) : m; });
      s = s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] != null ? String(p[k]) : m; });
      if (cur === 'en') s = one(s);
    }
    return s;
  }
  var JOSA = { '이': ['이', '가'], '가': ['이', '가'], '은': ['은', '는'], '는': ['은', '는'], '을': ['을', '를'], '를': ['을', '를'], '과': ['과', '와'], '와': ['과', '와'], '이에요': ['이에요', '예요'], '예요': ['이에요', '예요'] };
  // true when the word ends in a final consonant (받침); digits are read the Korean way; other letters keep the written particle
  function batchim(w) {
    w = String(w).replace(/[\s)\]'"!?.,·]+$/, ''); var c = w.charCodeAt(w.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0;
    if (c >= 48 && c <= 57) return '0136789'.indexOf(w.charAt(w.length - 1)) >= 0;
    return null;
  }
  // 로 / 으로 has its own rule: a word ending in ㄹ (and 1, 7, 8) takes 로
  function rieul(w) {
    w = String(w).replace(/[\s)\]'"!?.,·]+$/, ''); var c = w.charCodeAt(w.length - 1);
    return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 === 8 : '178'.indexOf(w.charAt(w.length - 1)) >= 0;
  }
  function josa(word, j) {
    var b = batchim(word), pair = JOSA[j];
    if (j === '로') return b && !rieul(word) ? '으로' : j;
    return b == null || !pair ? j : pair[b ? 0 : 1];
  }
  function nm(o) { if (!o) return ''; return cur === 'en' && o.en ? o.en : (o.name || ''); }
  function desc(o) { if (!o) return ''; return cur === 'en' && o.descEn != null ? o.descEn : (o.desc || ''); }
  function pd(h) { return cur === 'en' ? h.pdEn : h.pd; }

  // ---------------------------------------------------------------- numbers
  var KO_U = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  var EN_U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function short(v) { return v < 9.995 ? String(Math.round(v * 100) / 100) : v < 99.95 ? String(Math.round(v * 10) / 10) : commas(Math.round(v)); }
  function sci(v) { var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e); if (m >= 9.995) { m = 1; e++; } return m.toFixed(2) + 'e' + e; }
  function fmt(v, lc) {
    v = +v; if (!isFinite(v) || v !== v) return v === Infinity ? '∞' : '0';
    var neg = v < 0; v = Math.abs(v); var l = lc || cur, s;
    if (l === 'ko') {
      if (v < 1e4) s = v < 100 && v % 1 ? String(Math.round(v * 10) / 10) : commas(v);
      else { var k = Math.floor(Math.log10(v) / 4); if (k >= KO_U.length) s = sci(v); else { var q = v / Math.pow(1e4, k); if (q >= 9999.5) { k++; q = v / Math.pow(1e4, k); } s = k >= KO_U.length ? sci(v) : short(q) + KO_U[k]; } }
    } else {
      if (v < 1e3) s = v < 100 && v % 1 ? String(Math.round(v * 10) / 10) : commas(v);
      else { var j = Math.floor(Math.log10(v) / 3); if (j >= EN_U.length) s = sci(v); else { var r = v / Math.pow(1e3, j); if (r >= 999.5) { j++; r = v / Math.pow(1e3, j); } s = j >= EN_U.length ? sci(v) : short(r) + EN_U[j]; } }
    }
    return (neg ? '-' : '') + s;
  }
  // Combat-only compact notation. Units advance only at their real threshold. Korean counts in 만 and 억 here too, so the
  // same power never reads "89.8B" on one line and "898억" on the next.
  function combatFmt(value) {
    var abs = Math.abs(+value); if (!isFinite(abs) || abs === 0) return '0';
    var ko = cur === 'ko', neg = value < 0 ? '-' : '', units = ko ? KO_U : ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
    var i = 0, unit = 1, step = ko ? 10000 : 1000;
    while (i < units.length && abs >= unit * step) { i++; unit *= step; }
    if (i === units.length) {
      var sciParts = abs.toExponential().split('e+');
      return neg + (Math.floor(+sciParts[0] * 10) / 10) + 'e' + sciParts[1];
    }
    if (!i) return neg + (ko ? commas(Math.floor(abs)) : Math.floor(abs));
    var scaled = abs / unit, precision = scaled >= 100 ? 1 : scaled >= 10 ? 10 : 100;
    var raw = Math.floor(abs / (unit / precision));
    raw = Math.min(raw, step * precision - 1) / precision;
    return neg + (ko && raw >= 1000 ? commas(raw) : raw) + units[i];
  }
  function dur(secs) {
    secs = Math.max(0, Math.round(+secs || 0));
    var d = Math.floor(secs / 86400), h = Math.floor(secs % 86400 / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60, out = [];
    if (d) out.push(t('dur.d', { n: fmt(d) })); if (h) out.push(t('dur.h', { n: h })); if (!d && m) out.push(t('dur.m', { n: m })); if (!d && !h && (s || !m)) out.push(t('dur.s', { n: s }));
    return out.slice(0, 2).join(' ');
  }

  // ---------------------------------------------------------------- game words
  function floorName(n) {
    var A = IA(), p = A.place(n);
    if (p.endless) return t('floor.endless', { r: nm(p.region), n: fmt(p.f) }) + (p.boss ? ' · ' + t('floor.boss') : '');
    return nm(p.region) + ' ' + A.stageCode(n) + (p.boss ? ' · ' + t('floor.boss') : '');
  }
  function itemName(it) {
    var D = DD(), mat = D.MATERIALS[Math.max(0, Math.min(D.MATERIALS.length - 1, Math.floor((it.l - 1) / 10)))];
    return t('item.' + it.s, { r: nm(D.RARITY[it.r]), m: nm(mat), k: it.s === 'c' ? nm(D.CHARMS[it.k]) : '' });
  }
  function itemLine(it) {
    var D = DD();
    if (it.s === 'w') return t('item.lw', { v: fmt(it.v) });
    if (it.s === 'a') return t('item.la', { v: fmt(it.v), v2: fmt(it.v2) });
    return t('item.lc', { k: desc(D.CHARMS[it.k]), p: Math.round(it.v * 100), v2: fmt(it.v2) });
  }
  function meetText(h) {
    var A = IA(), D = DD(), m = h.meet;
    if (m.t === 'start') return t('meet.start');
    if (m.t === 'mix') return t('meet.mix', { a: nm(A.HERO[h.of[0]]), b: nm(A.HERO[h.of[1]]) });
    if (m.t === 'clear') return t('meet.clear', { s: A.stageCode(m.n), r: nm(A.place(m.n).region) });
    return t('meet.bond', { r: nm(D.REGIONS[A.regionIndex(m.r)]), n: m.need });
  }
  // now and after the next level, with as many digits as it takes to see them differ (the Training Yard read "97.6% → 97.6%" from level 62)
  function campNow(id, l) { for (var d = 0, a, b; d < 4; d++) { a = campDesc(id, l, d); b = campDesc(id, l + 1, d); if (a !== b) break; }
    // "8 → 10 hours" in one sentence, when one number is all that changes
    var num = /\+?\d[\d.,]*(?:[KMBT]|만|억|조)?%?/g, x = a.match(num) || [], y = b.match(num) || [], at = [];
    x.forEach(function (v, i) { if (v !== y[i]) at.push(i); });
    if (at.length === 1 && x.length === y.length && a.replace(num, '#') === b.replace(num, '#')) { var k = 0; return [a.replace(num, function (v) { return k++ === at[0] ? v + ' → ' + y[at[0]] : v; })]; }
    return [a, b]; }
  function campDesc(id, l, d) {
    var A = IA(), d0 = { camp: {} }, v = A.campEffect(d0, id, l | 0), pct = function (x) { return fmt(Math.round(x * 100)); }, part = function (x) { var e = Math.pow(10, 1 + (d || 0)); return Math.min(100 - 1 / e, Math.round(x * 100 * e) / e); };
    if (id === 'purse') return t('camp.purse', { p: pct(v) });
    if (id === 'drill') return t('camp.drill', { p: part(1 - v) });
    if (id === 'fire') return t('camp.fire', { h: fmt(v) });
    if (id === 'lantern') return t('camp.lantern', { p: part(v) });
    if (id === 'cart') return t('camp.cart', { n: fmt(v) });
    if (id === 'luck') return t('camp.luck', { p: pct(v) });
    return t('camp.' + id);
  }
  function milestoneText(ms) {
    var A = IA(), s = t('ms.' + ms.kind);
    if (ms.look) { var k = A.lookAt(ms.lv); s += ' · ' + t('ms.look') + ': ' + t('ms.l' + Math.min(5, k)); }
    return s;
  }
  function synDesc(syn, lvl) { var a = cur === 'en' ? syn.descEn : syn.desc; return a[Math.max(0, Math.min(a.length - 1, lvl | 0))]; }
  function synAll(syn) { return (cur === 'en' ? syn.descEn : syn.desc).join(' / '); }
  function synCond(syn) {
    var D = DD();
    if (syn.kind === 'origin') return t('syn.origin', { o: nm(D.ORIGINS[syn.k]), n: syn.lv.join('/') });
    if (syn.kind === 'pair') return t('syn.pair', { a: nm(D.ROLES[syn.k[0]]), b: nm(D.ROLES[syn.k[1]]) });
    if (syn.kind === 'twice') return t('syn.twice', { a: nm(D.ROLES[syn.k]) });
    if (syn.kind === 'duo') return t('syn.duo', { a: nm(IA().HERO[syn.k[0]]), b: nm(IA().HERO[syn.k[1]]) });
    return t('syn.distinct', { n: syn.k });
  }
  function skillName(role) { return nm(DD().ROLES[role].skill); }
  // signature skills: name with its rank in roman numerals (I to X, then a number), description with this rank's numbers
  var ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ'];
  function rankMark(r) { r = Math.max(1, Math.floor(r)); return r <= 10 ? ROMAN[r] : fmt(r); }
  function num1(v) { return v >= 1e4 ? fmt(v) : String(Math.round(v * 100) / 100); }
  function sigName(h, r) { return nm(h.sig) + (r ? ' ' + rankMark(r) : ''); }
  function sigDesc(h, info) {
    var s = desc(h.sig);
    return s.replace(/\{(a|b|p)\}/g, function (m, k) { return info && info[k] != null ? num1(info[k]) : m; });
  }
  function quirk(h) { return cur === 'en' ? h.quirkEn : h.quirk; }

  var api = { KEY: KEY, LANGS: LANGS, STR: STR, detect: detect, lang: lang, setLang: setLang, t: t, josa: josa, nm: nm, desc: desc, pd: pd, fmt: fmt, combatFmt: combatFmt, dur: dur,
    floorName: floorName, itemName: itemName, itemLine: itemLine, meetText: meetText, campDesc: campDesc, campNow: campNow, milestoneText: milestoneText,
    synDesc: synDesc, synAll: synAll, synCond: synCond, skillName: skillName, sigName: sigName, sigDesc: sigDesc, rankMark: rankMark, quirk: quirk };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IAL = api;
})(this);
