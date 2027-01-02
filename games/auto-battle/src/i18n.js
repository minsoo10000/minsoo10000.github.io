/* 내가 모닥불 / I Am the Campfire (once 모닥불 지킴이 / Ember Keeper; the save key and EK codes keep the old name) — words in Korean and English.
 * The language comes from the browser (Korean -> ko, anything else -> en) unless the player picked one; the pick is kept
 * under 'gamebox:lang', shared with the 작은 게임 상자 hub so one choice covers every game.
 * Game data (skills, relics, foes ...) keeps its Korean words in engine.js; the English ones live here, keyed by id.
 * tests/logic.test.js fails if any key is missing in either language.
 */
(function (root) {
  'use strict';
  var EK = root.EK || (typeof require === 'function' ? require('./engine.js') : null);
  var LANG_KEY = 'gamebox:lang', LANGS = ['ko', 'en'];

  // ------------------------------------------------------------------ English names for game data
  var EN = {
    hero: {
      k: ['Dawn Flame', 'Starts with Light Arrow. A little sturdier.'],
      m: ['Moss Flame', 'Starts with Ember Burst. Area +10%.'],
      l: ['Lantern Flame', 'Starts with Circling Lanterns. Slowly burns back up.'],
      s: ['Storm Flame', 'Starts with Chain Lightning. Crit +8%.'],
      t: ['Thorn Flame', 'Starts with Thorn Traps. Armor +1.']
    },
    sk: {
      bolt: ['Light Arrow', ['Shoots light arrows at the nearest foe', 'Arrow damage +4', 'One more arrow', 'Damage +4, shoots faster', 'One more arrow']],
      orbit: ['Circling Lanterns', ['Two lanterns circle you and bonk whatever they touch', 'Lantern damage +4', 'One more lantern', 'Damage +4, spins faster', 'One more lantern']],
      nova: ['Ember Burst', ['Every 3 s embers burst and push nearby foes back', 'More damage and range', 'Bursts more often', 'More damage and range', 'More often, and harder']],
      chain: ['Chain Lightning', ['Lightning hops between foes 3 times', '1 more hop, damage +5', '1 more hop, and more often', '1 more hop, damage +5', '1 more hop, and more often']],
      frost: ['Frost Ring', ['Foes near you slow down and slowly freeze', 'The ring grows wider', 'Slows more, hurts more', 'The ring grows wider', 'Slows more, hurts more']],
      mortar: ['Pebble Toss', ['Lobs stones where foes bunch up', 'Damage +10', 'Throws more often', 'Damage +10, bigger splash', 'One more stone']],
      thorn: ['Thorn Traps', ['Drops thorn traps on the paths foes take', 'Damage +3, lasts longer', 'Drops them more often', 'Damage +3, wider', 'More often, lasts longer']],
      armor: ['Sturdy Armor', ['Fire HP +15, armor +1', 'Fire HP +15, armor +1', 'Fire HP +15, armor +1', 'Fire HP +15, armor +1', 'Fire HP +15, armor +1']],
      haste: ['Quick Hands', ['All skill cooldowns -8%', 'Cooldowns -8% more', 'Cooldowns -8% more', 'Cooldowns -8% more', 'Cooldowns -8% more']],
      might: ['Sharp Edge', ['All damage +12%', 'Damage +12% more', 'Damage +12% more', 'Damage +12% more', 'Damage +12% more']],
      wisdom: ['Insight', ['XP +15%', 'XP +15% more', 'XP +15% more', 'XP +15% more', 'XP +15% more']],
      regen: ['Warm Breath', ['The fire heals 0.5 every second', 'Healing +0.5', 'Healing +0.5', 'Healing +0.5', 'Healing +0.5']],
      luck: ['Lucky Star', ['Crit chance +6% (double damage)', 'Crit +6%', 'Crit +6%', 'Crit +6%', 'Crit +6%']],
      area: ['Wide Glow', ['All ranges +12%', 'Range +12% more', 'Range +12% more', 'Range +12% more', 'Range +12% more']],
      hunter: ['Hunter', ['Gold +20%, and foes drop gold more often', 'Gold +20%', 'Gold +20%', 'Gold +20%', 'Gold +20%']]
    },
    relic: {
      feather: ['Phoenix Feather', 'One more revive'], star: ['Star Shard', 'All damage +15%'], shell: ['Turtle Shell', 'Damage taken -20%'],
      boots: ['Wind Boots', 'All cooldowns -10%'], purse: ['Golden Purse', 'Gold +50%'], bonfire: ['Great Bonfire', 'Fire HP +40 and a full heal'],
      map: ['Old Map', 'Shows 4 choices from now on'], frostheart: ['Frost Heart', 'Every foe is 15% slower'], crown: ['Ember Crown', 'Burst cooldown -40%, double damage'],
      lens: ['Crystal Lens', 'Crit chance +10%'], seed: ['Seed of Wisdom', 'XP +25%']
    },
    foe: {
      rat: ['Shadow Rat', 'Quick and frail. Comes in packs.'], slime: ['Moss Blob', 'Slow, but a little tough.'], bat: ['Night Bat', 'Flutters in on a wobble.'],
      beetle: ['Horn Beetle', 'Draws a line on the ground and charges the fire. A burst breaks it.'],
      wisp: ['Will-o\'-Wisp', 'Throws embers at the fire from afar.'],
      golem: ['Rock Lump', 'Very tough. When it draws a circle, a burst breaks it.']
    },
    boss: {
      toad: ['Bog Toad King', 'Marks where it will land with a circle. A burst breaks it.'],
      crow: ['Shadow Crow', 'Fans out feathers and calls in bats.'],
      guard: ['Stone Warden', 'Comes close, draws a big circle and slams the ground.'],
      witch: ['Frost Witch', 'Draws ice circles, and a cold wind briefly slows your skills.'],
      drake: ['Cinder Drake', 'Sprays embers wide and leaps onto circled spots.']
    },
    syn: {
      pierce: ['Piercing Light', 'Light arrows pass through 2 more foes'], bigorb: ['Big Lantern', 'One more lantern, circling wider'],
      icefire: ['Icefire', 'Ember Burst briefly freezes foes, and frozen foes take 30% more'], storm: ['Storm Chain', 'Lightning crits hop up to 2 more times, crit +10%'],
      barrage: ['Barrage', 'Throws one more stone'], rime: ['Rime Thorns', 'Foes on thorn traps nearly stop'],
      hearth: ['Hearth Hug', 'The fire heals 30% after each wave, armor +2'], zap: ['Zap Arrow', 'Arrow hits spark lightning to a neighbor'],
      flamelamp: ['Flame Lantern', 'Lanterns pop in small blasts when they hit'], golden: ['Golden Touch', 'Crit kills drop one more coin'],
      spikeshell: ['Spike Shell', 'Stones leave thorn traps where they land'], insight: ['Eureka', 'Rerolls +2']
    },
    place: ['Forest Edge', 'Mossy Bog', 'Moonlit Ruins', 'Frost Hills', 'Ash Mountain'],
    camp: {
      d: ['Sharp Blades', 'All damage +15%'], h: ['Thick Logs', 'Fire HP +15'], x: ['Study', 'XP +10%'], g: ['Gold Pouch', 'Gold +12%'],
      f: ['Quick Spark', 'Burst cooldown -8%'], b: ['Fire\'s Breath', 'More fire when it flares back up'], r: ['Reroll', '+1 reroll every stage'],
      s: ['Head Start', 'Pick one more skill when a journey begins']
    },
    filler: {
      ember: ['Add Embers', 'All damage +8% (stacks forever)'], grow: ['Grow the Fire', 'Fire HP +15 (stacks forever)'],
      heal: ['Dry Kindling', 'Heal the fire 30%'], coins: ['Little Coin Sack', 'Gold +12']
    },
    evo: { bolt: 'Starlight Lance', orbit: 'Sunflower Lanterns', nova: 'Little Sun', chain: 'Thunder Crown', frost: 'Winter Heart', mortar: 'Meteor Shower', thorn: 'Bramble Wood' },
    evoD: { bolt: 'Spears of light run through everything in their way', orbit: 'Lanterns throw a ring of burning seeds', nova: 'Every blast goes off a second time, much wider', chain: 'Lightning falls from the sky on six foes', frost: 'The whole ring freezes, and frozen foes burst into ice', mortar: 'Seven meteors come down on the thickest crowd', thorn: 'A hedge of thorns grows all the way round the fire' }
  };

  // ------------------------------------------------------------------ words on screen
  // {a}, {b} ... are filled in by t(key, {a: ...}). Keep both languages side by side.
  var S = {
    'ch.continueQueued': ['다음 저장된 친구 도전 이어 하기', 'Continue next saved friend challenge'],
    'ch.savedCount': ['기존 도전 {a}개가 더 보관돼요. 지금 도전을 마치면 다음 도전을 이어 할 수 있어요.', '{a} older challenges are also kept. Finish this one to continue the next.'],
    'resume.preserved': ['규칙이 바뀌어 저장된 판을 이어 할 수 없어요. 한 번 더 누르면 그 판은 따로 두고 새로 시작해요.', 'The rules changed, so this saved run cannot continue. Press again to set it aside and start fresh.'],
    'best.friend': ['친구 점수를 넘기까지 {a}점', '{a} points to beat your friend'],
    'best.friendPast': ['친구 점수를 넘었어요', 'Friend score beaten'],
    "ch.resume": ["친구 도전 이어 하기", "Continue friend challenge"],
    "ch.savedOther": ["저장된 친구 도전을 먼저 이어 하거나 마쳐 주세요. 모험·일일 저장은 그대로예요.", "Continue or finish your saved friend challenge first. Journey and Daily stay saved."],
    "ch.savedSeparate": ["친구 도전은 별도 저장돼요. 모험·일일 기록과 보상에는 영향을 주지 않아요.", "Friend challenges save separately, without changing Journey/Daily records or rewards."],
    "offer.slot.w": ["무기", "weapon slots"],
    "offer.slot.p": ["보조", "support slots"],
    "offer.slotNew": ["새 {c} 자리 사용 · 선택 후 {a}/{b}", "Uses a new slot · {c} after pick: {a}/{b}"],
    "offer.slotUpgrade": ["기존 {c} 강화 · 자리 {a}/{b} 유지", "Upgrades existing skill · {c} stay {a}/{b}"],
    "offer.signalReady": ["{a} · 이번에 완성", "Activate {a}"],
    "offer.signalNext": ["{a}까지 {b}번 더", "{b} more for {a}"],
    "offer.comboNow": ["이번 선택으로 {a} 조합 완성", "This pick activates {a}"],
    "offer.comboPath": ["{a}까지 필요한 강화 {b} → {c}회", "Upgrades needed for {a}: {b} → {c}"],
    "role.bolt": ["가장 가까운 적부터 쏴요. 센 적 하나에 좋아요.", "Shoots the nearest foe. Good against one tough enemy."],
    "role.orbit": ["곁을 돌면서 다가온 적을 쳐요.", "Circles you and hits whatever comes close."],
    "role.nova": ["둘러싸였을 때 밀어내요.", "Pushes foes back when you are surrounded."],
    "role.chain": ["가까이 모인 적들에게 번개가 옮겨 가요.", "Lightning jumps between foes that bunch up."],
    "role.frost": ["적을 느리게 해서 다른 무기가 마무리할 시간을 벌어요.", "Slows foes so your other weapons can finish them."],
    "role.mortar": ["모여 있는 적을 한꺼번에 때려요.", "Hits a whole group at once."],
    "role.thorn": ["적이 오는 길에 덫을 깔아요.", "Lays traps where foes walk."],
    "role.armor": ["최대 체력과 방어가 늘어요.", "More maximum HP and armor."],
    "role.haste": ["가진 무기가 더 자주 나가요.", "Your weapons fire more often."],
    "role.might": ["가진 무기가 더 세져요.", "Your weapons hit harder."],
    "role.wisdom": ["레벨이 빨리 올라 고를 기회가 늘어요. 지금 당장 세지지는 않아요.", "Level up faster for more picks. No damage right now."],
    "role.regen": ["체력이 조금씩 차요.", "Slowly heals you."],
    "role.luck": ["치명타가 더 자주 나와요.", "Critical hits more often."],
    "role.area": ["무기가 닿는 범위가 넓어져요.", "Your weapons reach further."],
    "role.hunter": ["금화를 더 벌어요. 지금 싸움이 세지지는 않아요.", "More gold. Does not help this fight."],

    'goal.title': ['다음에 열리는 것', 'Your next unlock'],
    'goal.hero': ['{a}에서 {b} 처치 → {c}', 'Beat {b} at {a} → {c}'],
    'goal.remaining': ['첫 클리어 {a}곳 남음', '{a} first clears to go'],
    'goal.campShort': ['다음 영구 강화: {a} Lv\u00a0{b} · 금화 {c} 더', 'Next permanent upgrade: {a} Lv\u00a0{b} · {c} more gold'],
    'goal.campReady': ['지금 강화 가능: {a} Lv\u00a0{b} · 금화 {c}', 'Ready to upgrade: {a} Lv\u00a0{b} · {c} gold'],
    'goal.campScope': ['새 강화는 다음 여정부터 적용돼요.', 'New upgrades start with your next journey.'],
    'goal.campOpen': ['강화 살펴보기', 'Review camp upgrades'],
    'goal.complete': ['불꽃 5종 해금 완료 · 다른 시작 기술로 새 조합을 만들어 보세요.', 'All 5 flames unlocked. Try another starting skill for a new build.'],
    'warn.burst': ['폭발', 'BURST'], 'warn.landing': ['착지', 'LANDING'],

    'title.status': ['{a} · {b}', '{a} · {b}'],
    'offer.lastHurt': ['{b}에서 온 적에게 {a} 맞았어요', 'Last hit: {a}, {b}'],
    'offer.from.left': ['왼쪽', 'from the left'], 'offer.from.right': ['오른쪽', 'from the right'], 'offer.from.up': ['위쪽', 'from above'], 'offer.from.down': ['아래쪽', 'from below'],
    'offer.currentEffect': ['현재:', 'Current:'],
    'offer.currentLevel': ['Lv {a} 보유', 'Lv {a} learned'],
    'offer.notOwned': ['아직 없음', 'Not learned'],
    'res.bossProgress': ['보스 체력이 {a}% 남았어요. 다음에는 공격 예고와 폭발 재충전을 함께 확인하세요.', 'Boss HP: {a}% left. Watch the attack tell and Burst recharge together next time.'],
    'res.bossPlan': ['보스 체력이 {a}% 남았어요. 먼저 공격 예고를 읽고 폭발로 차단하는 연습을 해 보세요.', 'Boss HP: {a}% left. Practise reading attack tells and interrupting with Burst.'],
    'res.starAll': ['별 3/3 · 모든 별 조건 달성', 'Stars 3/3 · All star conditions met'],
    'res.starMissing': ['별 {a}/3 · 다음 목표: {b}', 'Stars {a}/3 · Next goal: {b}'],
    'res.keepSkills': ['다음 전투에 이어갈 기술: {a}', 'Skills kept for the next fight: {a}'],
    'res.skip': ['연출 건너뛰기', 'Skip flourish'],

    "native.keys": ["Space 폭발 · E 장작 · Esc 메뉴", "Space burst · E add log · Esc menu"],
    "native.start": ["Enter 키로도 시작해요", "Press Enter to play"],
    "native.soundOn": ["소리 켜짐", "Sound on"],
    "native.soundOff": ["소리 꺼짐", "Sound off"],
    "native.musicOn": ["음악 켜짐", "Music on"],
    "native.musicOff": ["음악 꺼짐", "Music off"],
    "native.numsOn": ["피해 숫자 켜짐", "Damage numbers on"],
    "native.numsOff": ["피해 숫자 꺼짐", "Damage numbers off"],
    "native.full": ["전체 화면", "Full screen"],
    "native.exitFull": ["전체 화면 닫기", "Leave full screen"],
    "native.fullFail": ["전체 화면을 열 수 없어요", "Full screen is unavailable"],
    "native.touch": ["싸움은 불길이 알아서 해요. 폭발과 장작만 눌러 주세요.", "Your fire fights by itself. You tap Burst and Log."],

    'flare.situationAuto': ['자동 폭발 켜짐 · 직접 쓰려면 자동 해제', 'Auto burst on · turn off Auto for manual timing'],
    'backup.uncertain': ['화면은 변경하지 않았지만 저장 상태를 확인할 수 없어요. 현재 진행을 파일로 보관한 뒤 저장 공간을 확인해 주세요.', 'The current screen is unchanged, but storage could not be verified. Export your progress, then check storage.'],
    'backup.unsaved': ['저장하지 못해 불러오지 않았어요. 기존 진행을 유지했어요. 저장 공간을 확인하고 다시 시도해 주세요.', 'Could not save the import. Kept the current progress; check storage and retry.'],
    'native.pad': ['패드 A: 폭발 · X: 장작 · Start: 일시정지', 'Pad A: Burst · X: Log · Start: Pause'],
    'native.padMenu': ['패드 방향키: 선택 · A: 확인 · B: 뒤로', 'Pad D-pad: Select · A: Confirm · B: Back'],
    'pad.detached': ['패드 연결이 끊겼어요. 터치나 키보드로 계속할 수 있어요.', 'Controller disconnected. Touch and keyboard are still available.'],
    'pad.lost': ['패드 연결이 끊겨 일시정지했어요. 다시 연결한 뒤 계속을 누르세요.', 'Controller disconnected. Paused; reconnect, then choose Resume.'],
    'flow.auto': ['자동 사용', 'Auto'],
    'flow.ready': ['준비 완료', 'Ready'], 'flow.readyKey': ['준비 · Space', 'Ready · Space'],
    'flow.interrupt': ['지금 차단 가능', 'Interrupt ready'],
    'gift.gold': ['금화 +{n}', 'Gold +{n}'],
    'flow.cooldown': ['재충전 {s}초', 'Charging {s}s'],
    'flow.clearedShots': ['날아오던 탄 {n}개 제거', 'Cleared {n} incoming shots'],
    'flow.damageBurst': ['차단할 예고 공격은 없었어요 · 가까운 적을 태워요', 'No telegraphed attack to interrupt · burning nearby foes'],
    'flow.emptyBurst': ['예고 공격도 가까운 적도 없었어요 · 다음 위험에 폭발을 아껴보세요', 'No telegraphed attacks or nearby foes · save Burst for the next threat'],
    'flow.choiceMore': ['자세히', 'Details'],
    'pressure.preview':['고른 뒤 능력치','Stats after picking'],
    'pressure.stat.armor':['방어','Armor'],'pressure.stat.regen':['초당 회복','Recovery/sec'],'pressure.stat.hp':['최대 체력','Max HP'],
    'pressure.stat.burst':['폭발 재충전(초)','Burst recharge(s)'],'pressure.stat.taken':['받는 피해 배율','Damage taken ×'],
    'pressure.stat.dmg':['공격 배율','Attack ×'],'pressure.stat.cdr':['무기 재충전 배율','Weapon cooldown ×'],
    'pressure.stat.crit':['치명 확률','Crit chance'],'pressure.stat.area':['범위 배율','Area ×'],
    'pressure.exposed': ['늦은 차단 성공: 3초간 파수꾼 피해 +30%.', 'Late interrupt: sentinel takes +30% damage for 3s.'],
    'pressure.build': ['이번 구성: 방어 {a} · 초당 회복 {r} · 폭발 재충전 {c}초', 'This build: armor {a} · recovery/sec {r} · Burst recharge {c}s'],
    'pressure.heavy': ['붉은 원이 다 차기 전에 폭발!', 'Burst before the red ring fills!'],
    'pressure.ahead': ['붉은 원이 뜨면 다 차기 전에 폭발!', 'When a red ring appears, burst before it fills!'],
    'pressure.pair': ['②번 큰 공격에 맞춰 폭발!', 'Save Burst for the big hit, number 2!'],
    'pressure.late': ['이번 큰 공격은 못 끊어요 · 폭발은 {c}초 뒤', 'Too late to break this one · Burst in {c}s'],
    'pressure.timer': ['{s}초 남음', '{s}s left'],
    'pressure.wait': ['폭발은 {c}초 뒤', 'Burst in {c}s'],
    'pressure.loss.heavy': ['큰 파수꾼 피해 {n} · 파수꾼 차단 {b}회. 큰 원이 완성되기 전에 폭발을 써보세요.', 'Heavy-sentinel damage {n}; sentinel interrupts {b}. Try Burst before the large ring lands.'],
    'pressure.loss.pair': ['두 파수꾼 피해 {n} · 파수꾼 차단 {b}회. 작은 선공보다 강한 후속 공격에 폭발을 남겨보세요.', 'Twin-sentinel damage {n}; sentinel interrupts {b}. Save Burst for the stronger follow-up, not the light lead.'],
    'pressure.loss.other': ['일반 공격 피해 {n} · 파수꾼 차단 {b}회. 방어 또는 회복 지원을 다음 선택에서 비교해보세요.', 'Other attack damage {n}; sentinel interrupts {b}. Compare defense or recovery support on your next choice.'],
    'pressure.loss.plain': ['평범한 적에게 잃은 체력이 {n}이에요. 다음엔 방어나 회복 기술을 골라 보세요.', 'Ordinary foes took {n} HP. Try picking armor or healing next time.'],
    'stagger.plan': ['수호자: 내려찍기 마지막 {w}초에 폭발 → {d}초간 받는 피해 +30%. 일찍 끊어도 공격은 막아요.', 'Guardian: Burst in the final {w}s of its slam → +30% damage taken for {d}s. Early interrupts still block.'],
    'stagger.hold': ['내려찍기 {s}초 후 · 마지막 {w}초에 끊으면 {d}초간 피해 +30%', 'Slam in {s}s · interrupt in the last {w}s for +30% damage for {d}s'],
    'stagger.now': ['지금 폭발! 내려찍기 {s}초 후 · 성공 시 {d}초간 피해 +30%', 'Burst NOW! Slam in {s}s · success opens +30% damage for {d}s'],
    'stagger.exposed': ['수호자 빈틈 {s}초 · 받는 피해 +30%', 'Guardian exposed: {s}s · damage taken +30%'],
    'tell.ready': ['{a} · {s}초 후! 폭발로 끊기', '{a} in {s}s! Burst to interrupt'],
    'tell.cooldown': ['{a} · {s}초 후 / 폭발 재충전 {c}초', '{a} in {s}s / Burst recharging {c}s'],
    'tell.auto': ['{a} · {s}초 후 / 자동 대응 중', '{a} in {s}s / Auto is responding'],
    'tell.shot': ['불씨 탄막', 'Incoming shots'],
    'tell.ice': ['얼음 폭발', 'Ice eruption'], 'tell.leap': ['도약 착지', 'Leap landing'],
    'tell.slam': ['내려찍기', 'Ground slam'], 'tell.charge': ['돌진 충돌', 'Charge impact'],
    'tactic.toad': ['두꺼비: 폭발을 아껴 도약 원이 차오를 때 끊으세요.', 'Toad: save Burst for the filling leap circle.'],
    'tactic.crow': ['까마귀: 부채꼴 탄이 불에 접근할 때 폭발로 지우세요.', 'Crow: Burst clears the fan of shots as it approaches.'],
    'tactic.guard': ['수호자: 큰 원은 내려찍기. 폭발로 끊고 장작은 체력 회복에 쓰세요.', 'Guardian: interrupt its large slam circle; keep Log for healing.'],
    'tactic.witch': ['마녀: 여러 얼음 원을 폭발 한 번으로 함께 끊으세요.', 'Witch: one saved Burst interrupts all ice circles together.'],
    'tactic.drake': ['용: 탄막은 지울 수 있어요. 도약 예고까지 폭발을 아끼면 함께 끊어요.', 'Drake: save Burst for the leap tell to cancel it and clear shots together.'],
    'flare.situationBlock': ['가까운 위협 {d} · 전체 차단 대상 {n} · 폭발 준비', 'Nearest threat {d} · {n} interrupt targets in all · Burst ready'],
    'flare.situationWait': ['가까운 위협 {d} · 전체 차단 대상 {n} · 폭발 {s}초 후', 'Nearest threat {d} · {n} targets in all · Burst in {s}s'],
    'flare.situationNear': ['폭발 범위 안 적 {n} · 직접 정리할 수 있어요', '{n} foes in burst range · Burst is ready'],
    'flare.resultBlock': ['공격 {n}회 차단', 'Interrupted {n} attacks'],
    'flare.dir.left': ['왼쪽', 'on the left'], 'flare.dir.right': ['오른쪽', 'on the right'],
    'flare.dir.up': ['위쪽', 'above'], 'flare.dir.down': ['아래쪽', 'below'], 'flare.dir.field': ['전장', 'on the field'],
    'goal.skill': ['다음 기술 선택 · Lv {n}까지 경험치 {x}', 'Next skill choice · {x} XP to Lv {n}'],
    'title': ['내가 모닥불', 'I Am the Campfire'],
    'tag': ['공격은 알아서 해요. 큰 공격만 폭발로 막아 주세요.', 'Attacks are automatic. Burst blocks the big ones.'],
    'meta.desc': ['내가 모닥불: 내가 모닥불이 되어 사방에서 오는 적을 알아서 태우는 느긋한 자동 전투. 레벨이 오를 때마다 기술을 골라 끝없이 커져요.', 'I Am the Campfire: a relaxed auto-battler where you are the campfire. It burns foes from every side on its own; pick a skill at every level up and grow without end.'],
    'play.start': ['시작', 'Play'],
    'play.continue': ['이어 하기', 'Continue'],
    'play.journey': ['이어 가기', 'Keep going'],
    'play.sub.first': ['한 번 누르면 바로 시작해요', 'One tap and you\'re in'],
    'play.sub.old': ['규칙이 바뀌어 새로 시작해요. 예전 판은 따로 보관해요', 'The rules changed, so this starts fresh. Your old run is kept'],
    'play.sub.new': ['1-1부터 · {a}', 'From 1-1 · {a}'],
    'map.endlessPage': ['끝없는 길 {a}–{b}', 'Endless Road {a}–{b}'],
    'ad.label': ['광고', 'Ad'],
    'set.lang.ko': ['한국어', '한국어'], 'set.lang.en': ['English', 'English'],
    'btn.newJourney': ['처음부터 새 여정', 'Start a fresh journey'],
    'btn.newJourneyArm': ['한 번 더 누르면 1\u2060-\u20601부터 다시 가요', 'Tap again to restart from 1\u2060-\u20601'],
    'ic.camp': ['야영지', 'Camp'], 'ic.codex': ['도감', 'Book'], 'ic.daily': ['오늘', 'Daily'], 'ic.settings': ['설정', 'Settings'],
    'chip.best': ['최고 {a}', 'Best {a}'],
    'chip.bestNone': ['첫 여정', 'First trip'],
    'chip.mastery': ['숙련 {a}', 'Mastery {a}'],
    'map.title': ['여정 지도', 'Journey map'],
    'map.prev': ['앞 장', 'Previous'], 'map.next': ['다음 장', 'Next'], 'map.aria': ['스테이지 지도', 'Stage map'],
    'map.chapter': ['{a}장 · {b}', 'Ch. {a} · {b}'],
    'map.endless': ['끝없는 길 {a}', 'Endless Road {a}'],
    'map.stars': ['★ {a}/{b} · 보스 {c}', '★ {a}/{b} · Boss: {c}'],
    'map.node.open': [', 별 {a}개', ', {a} stars'], 'map.node.lock': [', 잠김', ', locked'],
    'map.tip.open': ['{a} · 별 {b}개{c} · 여정은 차례대로 가요', '{a} · {b} stars{c} · journeys go in order'],
    'map.tip.best': [' · 최고 {a}점', ' · best {a}'],
    'map.tip.lock': ['여정에서 앞 스테이지를 지키면 갈 수 있어요', 'Keep the stage before it on a journey to get here'],
    'journey.now': ['{a}번째 여정 · 지금 {b}{c}', 'Journey {a} · now at {b}{c}'],
    'journey.lv': [' · 레벨 {a}', ' · Lv {a}'],
    'journey.last': ['지난 여정 {a}', 'Last journey: {a}'],
    'journey.lastTo': ['{a}까지', 'kept the fire through {a}'],
    'journey.lastNone': ['1-1에서 멈춤', 'stopped at 1-1'],
    'journey.farthest': [' · 가장 멀리 {a}', ' · farthest {a}'],
    'journey.hint': ['불이 꺼지면 1\u2060-\u20601부터 다시 가요. 야영지와 별은 남아요.', 'If the fire goes out you start again at 1\u2060-\u20601. Camp and stars stay.'],
    'hero.title': ['불꽃', 'Flame'],
    'hero.locked': ['{a}장 보스를 물리치면 열려요', 'Beat the chapter {a} boss to unlock'],
    'hero.journeyLock': ['불꽃은 새 여정을 시작할 때 고를 수 있어요', 'You can pick a flame when a new journey starts'],
    'drill.title': ['불씨 수비전', 'Quick Defense'],
    'drill.tag': ['폭발 누르는 때만 연습하는 짧은 판이에요.', 'A short round for practising when to press Burst.'],
    'drill.rules': ['빨간 원이 닿기 전에 폭발로 막으세요. 푸른 원은 모닥불 밖이에요. 한 발을 넘기고 두 발을 함께 막을 수도 있어요.', 'Burst before a red ring lands. Blue rings miss the fire. Sometimes one small hit is worth saving Burst for two.'],
    'drill.info': ['약 18초 · 금화나 저장에는 영향 없음', 'About 18 seconds · no gold or save changes'],
    'drill.start': ['수비 시작', 'Start defense'],
    'drill.leave': ['닫기', 'Close'],
    'drill.again': ['같은 배치 다시', 'Retry this route'],
    'drill.other': ['다른 배치 도전', 'Try the other route'],
    'drill.route': ['배치 {a}', 'Route {a}'],
    'drill.round': ['공세 {a} / 3', 'Volley {a} / 3'],
    'drill.danger': ['위험 {a}개 · 첫 충돌 {b}초', 'Incoming: {a} · first impact in {b}s'],
    'drill.wait': ['불꽃을 겨냥한 공격을 살펴보세요.', 'Watch for an attack aimed at the flame.'],
    'drill.cool': ['재충전 {a}초', 'Recharging {a}s'],
    'drill.burst': ['폭발', 'Burst'],
    'drill.block': ['{a}개 차단!', 'Blocked {a}!'],
    'drill.miss': ['막을 공격이 없었어요.', 'Nothing was in range to block.'],
    'drill.hurt': ['불꽃이 {a}만큼 꺼졌어요.', 'Fire took {a} damage.'],
    'drill.won': ['불씨를 지켰어요!', 'You kept the fire alive!'],
    'drill.lost': ['불씨가 꺼졌어요.', 'The fire went out.'],
    'drill.report': ['차단 {a}개 · 동시 차단 {b}회 · 빈 폭발 {c}회', '{a} blocked · {b} double blocks · {c} empty bursts'],
    'drill.hp': ['불꽃 {a}/{b}', 'Fire {a}/{b}'],
    'daily.match': ['{a} · {b} · {c}웨이브', '{a} · {c} waves as {b}'],
    'daily.fair': ['모두 같은 시작 기술: {a} · 야영지 강화 미적용', 'Same starting skill for everyone: {a} · no camp bonuses'],
    'daily.tomorrow': ['내일: {a} · {b}', 'Tomorrow: {a} · {b}'],
    'daily.start': ['오늘의 도전 시작', 'Play today’s challenge'],
    'daily.resume': ['저장된 도전 이어가기', 'Resume saved challenge'],
    'daily.resumeJourney': ['저장된 여정 이어가기', 'Resume saved journey'],
    'save.conflict': ['다른 탭에서 저장이 바뀌었어요. 새로고침해 최신 게임을 이어가 주세요. 이 탭은 덮어쓰지 않아요.', 'Another tab changed this save. Reload to continue the latest game; this tab will not overwrite it.'],
    'daily.keepOther': ['저장된 플레이가 있어요. 이어서 마친 다음 새 도전을 열 수 있어요.', 'Finish your saved game before starting a different challenge.'],
    'daily.savedDate': ['저장된 도전 날짜: {a}', 'Saved challenge date: {a}'],
    'daily.title': ['오늘의 모닥불', 'Today\'s Campfire'],
    'daily.best': ['오늘 최고 {a}점 · {b}번 함', 'Best today {a} · {b} tries'],
    'daily.info': ['{a} · {b}', '{a} · {b}'],
    'hub.back': ['작은 게임 상자로 돌아가기', 'Back to the Little Game Box'],
    'stage.boss': [' 보스', ' Boss'],
    'banner.week': ['이번 주 {a}', 'this week: {a}'],
    'banner.lv': [' · 레벨 {a} · 모닥불 {b}%', ' · Lv {a} · fire {b}%'],
    'resume.fail': ['이어 할 판을 찾지 못해 새로 시작해요', 'Couldn\'t find the saved run, so starting fresh'],
    'resume.ok': ['이어서 해요', 'Picking up where you left off'],
    'newJourney.toast': ['새 여정이에요. 1-1부터 가요', 'Fresh journey. Off to 1-1'],
    'wave.boss': ['마지막 웨이브', 'Final wave'],
    'wave.bossSub': ['{a} 다가와요', '{a} is coming'],
    'beat.cover': ['밤의 파수꾼', 'Keeper of the night'],
    'beat.entry': ['불을 밝히다', 'Light the hearth'],
    'beat.resume': ['꺼지지 않은 불', 'The hearth still burns'],
    'beat.wave': ['적이 다가와요', 'Incoming'],
    'beat.clear': ['불을 지켰어요', 'The fire holds'],
    'beat.clearWave': ['{a}번째 웨이브 방어', 'Wave {a} held'],
    'beat.win': ['새벽을 밝힌 불', 'A fire until dawn'],
    'beat.loss': ['남은 건 작은 불씨', 'The last ember'],
    'beat.quit': ['불씨를 거두고', 'The quiet hearth'],
    'wave.n': ['웨이브 {a}', 'Wave {a}'],
    'wave.elite': ['빛나는 강한 적이 섞여 와요', 'Glowing tough foes are mixed in'],
    'syn.toast': ['짝 효과: {a} · {b}', 'Combo: {a} · {b}'],
    'syn.upW': ['{a} → {b}', '{a} → {b}'], 'syn.upSub': ['무기 업그레이드! 레벨 표시는 Lv 1부터 다시, Lv {c}까지 쌓은 힘은 그대로 · {a}', 'Weapon upgraded! The level count starts again at Lv 1, and what Lv {c} built stays · {a}'],
    'evo.lv': ['레벨 표시는 Lv 1부터 다시, 피해는 2배', 'The level count starts again at Lv 1, and damage doubles'],
    'best.toNew': ['지난 최고 {a} · 신기록까지 웨이브 {b}개', 'Best so far {a} · {b} waves to a new record'], 'best.past': ['신기록 달리는 중 · 지난 최고 {a}', 'On a new record · past {a}'],
    'best.score': ['오늘 최고 점수까지 {a}점', '{a} points to today\'s best'], 'best.scorePast': ['오늘 최고 점수를 넘는 중', 'Past today\'s best'],
    'praise.journey': ['신기록!', 'New record!'], 'praise.journeySub': ['처음 와 보는 곳까지 왔어요', 'Farther than you have ever gone'],
    'grade.0': ['보통', 'Common'], 'grade.1': ['고급', 'Uncommon'], 'grade.2': ['희귀', 'Rare'], 'grade.3': ['영웅', 'Epic'], 'grade.4': ['전설', 'Legendary'],
    'tier.up': ['불꽃이 한 단계 커졌어요', 'Your fire grew a step'], 'tier.sub': ['{a} 불꽃 · 불 Lv {b}', '{a} flame · Fire Lv {b}'], 'tier.round': [' {a}바퀴째', ', round {a}'],
    'tier.c0': ['주황', 'Orange'], 'tier.c1': ['노랑', 'Yellow'], 'tier.c2': ['하양', 'White'], 'tier.c3': ['파랑', 'Blue'], 'tier.c4': ['보라', 'Violet'], 'tier.c5': ['초록', 'Green'], 'tier.c6': ['분홍', 'Pink'], 'tier.c7': ['금빛', 'Golden'],
    'praise.perfect': ['딱 맞춤!', 'Perfect timing!'], 'praise.perfectSub': ['공격 직전에 끊었어요', 'Broken just before it landed'],
    'praise.multi': ['{a}마리!', '{a} at once!'],
    'praise.clutch': ['기사회생!', 'What a comeback!'], 'praise.clutchSub': ['거의 꺼졌던 불로 버텼어요', 'The fire nearly went out, and held'],
    'praise.record': ['신기록!', 'New record!'], 'praise.recordStage': ['이 스테이지 최고 점수를 넘었어요', 'Past your best on this stage'], 'praise.recordDaily': ['오늘의 최고 점수를 넘었어요', 'Past today\'s best'],
    'res.journeyRecord': ['신기록! 처음으로 {a}까지 깼어요 (지난 최고 {b})', 'New record! You cleared {a} for the first time (best was {b})'],
    'res.clutch': ['기사회생! 불이 10% 아래로 내려갔다가 이겼어요.', 'Comeback! The fire fell below 10% and still won.'],
    'set.praise': ['칭찬 문구 보기', 'Show praise'],
    'revive': ['모닥불이 다시 타올랐어요', 'The fire flared back up'],
    'revive.sub': ['한 번 더 지킬 수 있어요', 'You get one more go'],
    'chest.drop': ['보물 상자! 웨이브가 끝나면 열어요', 'A treasure chest! It opens after the wave'],
    'hot': ['불길이 점점 뜨거워져요', 'The fire burns hotter and hotter'],
    'chill': ['찬 바람에 기술이 잠깐 느려져요', 'A cold wind slows your skills for a moment'],
    'hud.prep': ['준비', 'Get ready'],
    'hud.wave': ['웨이브 {a}/{b}', 'Wave {a}/{b}'],
    'hud.fire': ['모닥불 {a} / {b}', 'Fire {a} / {b}'],
    'hud.auto.on': ['자동 켜짐', 'Auto on'], 'hud.auto.off': ['자동 꺼짐', 'Auto off'],
    'hud.pause': ['쉬기', 'Pause'], 'hud.log': ['장작', 'Log'], 'hud.flare': ['폭발', 'Burst'],
    'hud.canvas': ['싸움터. 가운데 모닥불이 나예요. 알아서 싸우니 누를 곳은 아래 버튼 두 개뿐이에요.', 'The battlefield. You are the campfire in the middle. It fights on its own; the two buttons below are all you press.'],
    'flare.auto': ['자동이 켜져 있어서 폭발이 알아서 터져요', 'Auto is on, so the burst goes off by itself'],
    'flare.wait': ['폭발이 다시 모이는 중이에요', 'The burst is still charging'],
    'log.auto': ['자동이 켜져 있어서 장작도 알아서 넣어요', 'Auto is on, so logs go in by themselves'],
    'log.wait': ['장작을 말리는 중이에요', 'The log is still drying'],
    'log.full': ['모닥불이 이미 활활 타요', 'The fire is already roaring'],
    'auto.on': ['폭발과 장작을 알아서 써요', 'Burst and logs now go by themselves'],
    'auto.off': ['폭발과 장작을 직접 눌러요', 'You press burst and logs yourself'],
    'pause.title': ['잠깐 쉬어요', 'Taking a breather'],
    'pause.sub': ['지금 판은 저장돼요. 창을 닫아도 이어서 할 수 있어요.', 'This run is saved. Close the page any time and pick it up later.'],
    'pause.unsaved': ['저장하지 못했어요. 이 화면은 유지했으니 페이지를 닫지 말고, 저장 공간을 확인한 뒤 다시 시도해 주세요.', 'Could not save. Your run is kept on this screen. Keep the page open, check storage, then try again.'],
    'pause.resume': ['계속', 'Keep going'], 'pause.home': ['처음 화면으로', 'Back to title'],
    'pause.endJourney': ['여기서 여정 끝내기', 'End this journey here'],
    'pause.endRun': ['이번 판 마치기', 'End this run'],
    'pause.endArm': ['한 번 더 누르면 여정이 끝나요 (1\u2060-\u20601부터)', 'Tap again to end the journey (back to 1\u2060-\u20601)'],
    'offer.chest': ['보물 상자!', 'Treasure chest!'],
    'offer.chestSub': ['무엇이 나올까요?', 'What\'s inside?'],
    'offer.chestSub1': ['보상 1개', '1 reward'],
    'offer.chestSubN': ['보상 {a}개!', '{a} rewards!'],
    'offer.chestTake': ['받기', 'Take it all'],
    'offer.relic': ['유물을 골라요', 'Pick a relic'],
    'offer.relicSub': ['유물을 하나 고르세요. 이번 여정 내내 함께해요.', 'Pick one relic. It stays with you all journey.'],
    'offer.prep': ['출발 준비', 'Ready to go'],
    'offer.keys': ['숫자 1~{n} 선택', 'Press 1–{n} to pick'],
    'offer.prepSub': ['앞 스테이지에서 익힌 기술을 골라요.', 'Pick the skills you learned on the way.'],
    'offer.lvl': ['레벨이 올랐어요', 'Level up!'],
    'offer.lvlSub': ['하나를 고르세요.', 'Pick one.'],
    'offer.more': [' 이어서 {a}번 더 골라요.', ' {a} more to pick after this.'],
    'offer.reroll': ['다시 뽑기', 'Reroll'], 'offer.build': ['내 기술', 'My build'],
    'offer.relicTag': ['유물', 'Relic'],
    'offer.new.w': ['새 공격', 'New attack'], 'offer.new.p': ['새 강화', 'New boost'],
    'offer.lvUp': ['Lv {a} → {b}', 'Lv {a} → {b}'],
    'offer.synDone': ['짝 효과 완성: {a}', 'Completes combo: {a}'],
    'offer.synWith': ['짝 효과 {b} · {a}도 Lv {c}면 완성', 'Combo {b} · needs {a} at Lv {c} too'],
    'offer.evoHint': ['진화할 수 있어요! 상자에서 나와요', 'Ready to evolve! It comes from a chest'],
    'rw.E': ['진화! {a} → {b}', 'Evolved! {a} → {b}'],
    'rw.R': ['유물 하나 고르기', 'Pick a relic'],
    'rw.L': ['{a} +1레벨', '{a} +1 level'],
    'rw.G': ['금화 +{a}', '+{a} gold'],
    'rw.H': ['모닥불 30% 회복', 'Fire heals 30%'],
    'offer.evoHint2': ['진화할 수 있어요! 이번 웨이브가 끝나면 바뀌어요', 'Ready to evolve! It changes when this wave ends'],
    'evolve.banner': ['진화!', 'Evolved!'],
    'evo.first': ['처음 만난 진화예요 · 도감에 오늘 날짜로 남아요', 'Your first time · the book keeps today\'s date'],
    'evo.since': ['처음 만난 날: {a}', 'First seen: {a}'],
    'week.title': ['이번 주 규칙 · {a}', 'This week · {a}'],
    'week.n.gold': ['황금 주', 'Golden Week'], 'week.d.gold': ['금화 +50%', 'Gold +50%'],
    'week.n.wise': ['배움의 주', 'Week of Learning'], 'week.d.wise': ['경험치 +20%', 'XP +20%'],
    'week.n.swarm': ['무리의 주', 'Swarm Week'], 'week.d.swarm': ['적이 30% 많지만 25% 약해요', '30% more foes, each 25% weaker'],
    'week.n.spark': ['불꽃의 주', 'Spark Week'], 'week.d.spark': ['폭발 대기 -30%, 폭발 범위 +20%', 'Burst cooldown -30%, burst reach +20%'],
    'week.n.lucky': ['행운의 주', 'Lucky Week'], 'week.d.lucky': ['치명타 +5%, 작은 상자도 보상 2개 이상', 'Crit +5%, small chests give at least 2'],
    'week.n.giant': ['거인의 주', 'Giant Week'], 'week.d.giant': ['적이 30% 적지만 35% 단단해요. 대신 하나하나 경험치·금화 +40%', '30% fewer foes, 35% tougher, each worth 40% more XP and gold'],
    'week.left': ['새 여정에 적용돼요 · {a}일 뒤 월요일에 바뀌어요', 'Applies to new journeys · changes on Monday (days left: {a})'],
    'week.journeyOld': ['지금 여정은 시작할 때 규칙({a})으로 이어가요', 'Your current journey keeps the rule it started with ({a})'],
    'week.journeyNone': ['지금 여정은 규칙 없이 이어가요. 새 여정부터 적용돼요', 'Your current journey has no rule; the next one will'],
    'season.spring': ['봄 · 꽃잎이 날려요', 'Spring · petals in the air'], 'season.summer': ['여름 · 반딧불이가 떠요', 'Summer · fireflies out'],
    'season.autumn': ['가을 · 낙엽이 져요', 'Autumn · falling leaves'], 'season.winter': ['겨울 · 눈송이가 내려요', 'Winter · snowflakes'],
    'offer.lock': ['이 기술 잠그기', 'Lock this skill'], 'offer.unlock': ['잠금 풀기', 'Unlock'],
    'offer.lockHint': ['자물쇠를 잠그면 그 기술이 다음 선택에도 남아요', 'Close a lock to keep that skill for the next pick'],
    'offer.lockOn': ['{a} 잠금: 가져갈 때까지 계속 나와요', '{a} locked: it stays until you take it'],
    'codex.evoTab': ['진화', 'Evolved'],
    'codex.evoCount': ['진화 {a}/{b} · 처음 만난 날이 남아요', 'Evolutions {a}/{b} · each keeps the day you first saw it'],
    'codex.evoGot': ['{a}에서 · {b}', 'from {a} · {b}'], 'codex.evoDayUnknown': ['날짜 모름', 'date unknown'],
    'codex.evoHow': ['{a} Lv {b} + {c}과 짝 효과, 웨이브 끝에', '{a} Lv {b} + its combo with {c}, when a wave ends'],
    'build.syn': ['짝 효과: {a}', 'Combos: {a}'], 'build.rel': ['유물: {a}', 'Relics: {a}'],
    'build.line': ['모닥불 {a}/{b} · 다시 뽑기 {c} · 다시 타오르기 {d}', 'Fire {a}/{b} · rerolls {c} · revives {d}'],
    'build.evo': ['진화', 'evolved'],
    'res.win': ['모닥불을 지켰어요', 'You kept the fire!'],
    'res.quit': ['여기까지 했어요', 'That\'s where you stopped'],
    'res.lose': ['불이 꺼졌지만 괜찮아요', 'The fire went out, and that\'s okay'],
    'res.points': ['점', 'points'], 'res.gold': ['금화', 'gold'],
    'res.stats': ['막은 웨이브 {a}/{b} · 쓰러뜨린 적 {c} · 레벨 {d} · {e}분 {f}초', 'Waves held {a}/{b} · foes beaten {c} · Lv {d} · {e}m {f}s'],
    'res.chBeat': ['친구 기록 {a}점을 넘었어요!', 'You beat your friend\'s {a}!'],
    'res.chShort': ['친구 기록 {a}점까지 {b}점 남았어요. 도전 판은 금화와 진행에 들어가지 않아요.', '{b} short of your friend\'s {a}. Challenge runs don\'t count toward gold or progress.'],
    'res.chapter': ['{a}장을 모두 지켰어요! 다음 장이 열렸어요.', 'Chapter {a} cleared! The next one is open.'],
    'res.all40': ['40 스테이지를 모두 지켰어요! 이제 끝없는 길이 이어져요.', 'All 40 stages kept! The Endless Road goes on from here.'],
    'res.stars': ['새 별 {a}개 · 별 보상 금화 {b}개도 위 금화에 들어 있어요', 'New stars: {a} · the gold above includes {b} for them'],
    'res.hero': ['새 불꽃: {a} · {b}', 'New flame: {a} · {b}'],
    'res.codex': ['도감에 새로 올랐어요: {a}', 'New in your book: {a}'],
    'res.codexMore': [' 외 {a}', ' and {a} more'],
    'res.dailyBest': ['오늘의 모닥불 최고 기록이에요.', 'Your best Daily today.'],
    'res.stageBest': ['이 스테이지 최고 기록이에요.', 'Your best on this stage.'],
    'res.journeyDone': ['40 스테이지 여정을 마쳤어요! 여정은 끝없는 길로 계속 이어져요.', 'You finished all 40 stages! The journey keeps going down the Endless Road.'],
    'res.journeyEnd': ['이번 여정은 {a}. 다음 여정은 1\u2060-\u20601부터 가고, 야영지와 별은 그대로예요.', 'This journey {a}. The next starts at 1\u2060-\u20601; your camp and stars stay.'],
    'res.journeyTo': ['{a}까지 지켰어요', 'reached {a}'],
    'res.journeyNone': ['1\u2060-\u20601에서 멈췄어요', 'stopped at 1\u2060-\u20601'],
    'res.journeyFar': [' (가장 멀리 간 여정은 {a})', ' (your farthest: {a})'],
    'res.journeyNext': ['다음은 {b}. 레벨 {a}, 기술과 유물을 그대로 들고 가요. 쉬는 동안 모닥불이 {c}% 되살아나요.', 'Next up: {b}. You keep Lv {a}, your skills and relics. The fire recovers {c}% while you rest.'],
    'res.mastery': ['숙련 레벨 {a}! 다음 여정부터 피해와 모닥불이 더 강해요.', 'Mastery {a}! Damage and fire are stronger from your next journey.'],
    'res.nearBoss': ['보스 체력이 {a}% 남았었어요. 거의 다 왔어요.', 'The boss had {a}% left. So close!'],
    'res.nearWave': ['{a}웨이브만 더 막으면 됐어요.', '{a} more waves and you had it.'],
    'res.lastWave': ['마지막 웨이브였어요. 이것만 막으면 됐어요.', 'That was the last wave. Hold it and you had it.'],
    'res.nearCamp': ['야영지에서 올릴 수 있어요: {a}', 'Ready to upgrade at camp: {a}'],
    'res.star1': ['모닥불 지키기', 'Keep the fire'], 'res.star2': ['다시 타오르기를 쓰지 않기', 'No revives'], 'res.star3': ['받은 피해를 체력 절반 아래로 막기', 'Take less than half your health in damage'],
    'res.next': ['다음 스테이지 · {a}', 'Next stage · {a}'],
    'res.newJourney': ['새 여정 · 1-1', 'New journey · 1-1'],
    'res.withAuto': ['폭발과 장작은 자동으로 하고 다시', 'Again, with burst and logs on auto'],
    'res.again': ['다시 하기', 'Play again'],
    'res.camp': ['야영지', 'Camp'], 'res.share': ['기록 공유', 'Share'], 'res.home': ['처음으로', 'Title'],
    'share.msg': ['내가 모닥불 {a} · {b}점 · 같은 판으로 도전해 보세요: {c}', 'I Am the Campfire {a} · {b} points · try the same run: {c}'],
    'share.done': ['링크를 복사했어요. 친구가 열면 같은 판으로 도전하고 기록도 확인할 수 있어요.', 'Link copied. Your friend can play the exact same run and check your score.'],
    // CrazyGames build only (shown when the page runs inside CrazyGames)
    'cg.shareMsg': ['내가 모닥불 {a} · {b}점 · 기록 코드: {c} (설정 › 기록 코드 확인에 붙여 넣으면 같은 판으로 도전해요)', 'I Am the Campfire {a} · {b} points · score code: {c} (paste it in Settings › Check a score code to play the same run)'],
    'cg.shareDone': ['기록 코드를 복사했어요: {a}. 친구가 설정 › 기록 코드 확인에 붙여 넣으면 같은 판으로 도전해요.', 'Score code copied: {a}. A friend can paste it in Settings › Check a score code to play the same run.'],
    'cg.cont': ['광고 보고 이어 가기', 'Watch an ad to continue'],
    'cg.contSub': ['광고 한 편을 보면 이번 여정을 {a}부터 다시 이어 가요. 지킴이는 이 스테이지를 시작할 때 그대로예요 (Lv {b}). 여정마다 한 번만.', 'Watch one ad to pick this journey up again at {a}, with your keeper as it was when the stage began (Lv {b}). Once per journey.'],
    'cg.double': ['광고 보고 금화 +{a}', 'Watch an ad: +{a} gold'],
    'cg.doubleSub': ['광고 한 편을 보면 이번 판에서 모은 금화를 한 번 더 받아요.', 'Watch one ad to get the gold from this run once more.'],
    'cg.skip': ['괜찮아요', 'No thanks'],
    'cg.noAd': ['지금은 볼 수 있는 광고가 없어요. 나중에 다시 해 보세요.', 'No ad right now. Try again later.'],
    'cg.doubled': ['금화 +{a}를 받았어요.', '+{a} gold added.'],
    'camp.title': ['야영지', 'Camp'],
    'camp.sub': ['금화로 모닥불을 키워요. 끝없이 올릴 수 있어요. 여정 중에 올린 것은 다음 여정부터 함께해요.', 'Spend gold to grow stronger. No limits. Upgrades bought mid-journey kick in next journey.'],
    'camp.gold': ['금화', 'Gold'],
    'camp.lv': ['Lv\u00a0{a}', 'Lv\u00a0{a}'],
    'camp.buy': ['{a} 금화', '{a} gold'],
    'camp.bought': ['올렸어요: {a} Lv {b}', 'Upgraded: {a} Lv {b}'],
    'camp.mastery': ['숙련', 'Mastery'],
    'camp.masteryD': ['여정에서 스테이지를 지킬 때마다 올라요. 레벨마다 피해와 모닥불 +3%. 다음 레벨까지 경험치 {a}', 'Grows each time you keep a stage on a journey. +3% damage and fire per level. {a} XP to the next level'],
    'camp.revive': ['다시 타오를 때 모닥불 {a}% → {b}%', 'Revive with {a}% → {b}% fire'],
    'close': ['닫기', 'Close'],
    'codex.title': ['도감', 'Book'],
    'codex.sk': ['기술', 'Skills'], 'codex.syn': ['짝 효과', 'Combos'], 'codex.rel': ['유물', 'Relics'], 'codex.foe': ['적', 'Foes'],
    'codex.w': ['공격', 'attack'], 'codex.p': ['강화', 'boost'],
    'codex.synNeed': ['{a} + {b} (둘 다 Lv {c})', '{a} + {b} (both Lv {c})'],
    'codex.evo': ['진화 → {a}', 'Evolves into {a}'],
    'codex.evoRule': ['짝 효과를 켜고 두 기술을 합쳐 {b}레벨 이상 키우면, 웨이브가 끝날 때 진화해요.', 'A skill evolves when a wave ends, once its combo is on and the pair has {b} levels or more in all.'],
    'codex.relHidden': ['강한 적과 보스가 남긴 보물 상자에서 나와요', 'Found in chests from tough foes and bosses'],
    'codex.boss': ['보스', 'boss'], 'codex.unseen': ['아직 만나지 않았어요', 'Not met yet'],
    'set.title': ['설정', 'Settings'],
    'set.sound': ['소리', 'Sound'], 'set.music': ['음악', 'Music'], 'set.vib': ['진동 (되는 기기만)', 'Vibration (where supported)'], 'set.nums': ['피해 숫자 보기', 'Show damage numbers'],
    'set.auto': ['폭발과 장작 자동으로 쓰기', 'Use burst and logs automatically'],
    'set.lang': ['언어', 'Language'],
    'set.backup': ['기록 옮기기', 'Move your save'],
    'set.export': ['백업 파일 저장', 'Save a backup file'], 'set.import': ['백업 불러오기', 'Load a backup'],
    'set.tut': ['도움말 보기', 'How to play'],
    'set.verify': ['기록 코드 확인', 'Check a score code'],
    'set.stats': ['지금까지 {a}판 · 지킨 판 {b} · 쓰러뜨린 적 {c} · 모은 금화 {d}', '{a} runs · {b} kept · {c} foes beaten · {d} gold earned'],
    'backup.saved': ['백업 파일을 저장했어요.', 'Backup saved.'],
    'backup.fail': ['이 기기에서는 파일을 저장하지 못했어요.', 'Couldn\'t save a file on this device.'],
    'backup.bad': ['이 파일에서 내가 모닥불 기록을 찾지 못했어요.', 'No I Am the Campfire save in that file.'],
    'backup.ok': ['되살렸어요. 금화 {a}, 스테이지 {b}.', 'Restored. {a} gold, farthest stage {b}.'],
    'verify.title': ['기록 확인', 'Check a score'],
    'verify.sub': ['친구가 보낸 기록 코드를 붙여 넣으면, 같은 판을 처음부터 다시 돌려서 점수가 맞는지 확인해요.', 'Paste a code from a friend. The run is replayed from the start to check the score.'],
    'verify.go': ['확인', 'Check'],
    'verify.old': ['예전 규칙의 기록이라 지금은 다시 돌려 볼 수 없어요.', 'That code is from an older version and can\'t be replayed now.'],
    'verify.mismatch': ['판을 다시 돌려 보니 점수가 달라요 (다시 돌린 점수 {a}점). 코드가 바뀌었을 수 있어요.', 'The replay gives a different score ({a}). The code may have been changed.'],
    'verify.replay': ['이 코드로는 판을 끝까지 다시 돌릴 수 없어요.', 'This code can\'t be replayed to the end.'],
    'verify.shape': ['기록 코드 모양이 아니에요.', 'That doesn\'t look like a score code.'],
    'verify.ok': ['맞는 기록이에요. {a} · {b} · 웨이브 {c}/{d} · {e}점{f}', 'Checks out. {a} · {b} · wave {c}/{d} · {e} points{f}'],
    'verify.won': [' · 지켰어요', ' · kept'],
    'verify.daily': ['오늘의 모닥불({a})', 'Daily ({a})'],
    'ch.friend': ['친구 기록', 'Friend\'s score'],
    'ch.title': ['친구가 보낸 도전', 'A challenge from a friend'],
    'ch.go': ['같은 판 도전', 'Play the same run'],
    'tut.title': ['내가 모닥불이에요', 'You are the campfire'],
    'tut.1': ['<b>가운데 모닥불이 나예요.</b> 적은 사방에서 불로 다가와요. 한 번은 다시 타오르지만, 그다음 불이 꺼지면 여정이 끝나요.', '<b>You are the campfire in the middle.</b> Foes come at you from every side. You flare back up once; after that, if the fire goes out, the journey ends.'],
    'tut.2': ['<b>싸움은 알아서 해요.</b> 쓰러뜨린 적이 남긴 빛을 모아 레벨이 오르면, 그 자리에서 기술 3개 중 하나를 골라요.', '<b>You fight on your own.</b> Fallen foes leave light; each level up you pick 1 of 3 skills on the spot.'],
    'tut.3': ['<b>바닥에 붉은 표시가 뜨면 큰 공격이 와요.</b> <b>폭발</b>을 누르면 표시된 공격을 모두 끊어요.', '<b>A red mark on the ground means a big attack is coming.</b> Press <b>Burst</b> to break every marked attack.'],
    'tut.4': ['<b>폭발</b>은 둘레 적도 태우고, <b>장작</b>은 모닥불을 채워요. 자동으로 켜 두면 알아서 써요.', '<b>Burst</b> also burns foes close by, and a <b>log</b> refills the fire. Turn on Auto and both go by themselves.'],
    'tut.5': ['<b>강한 적과 보스는 보물 상자를 남겨요.</b> 1개, 가끔 3개, 드물게 5개 보상이 나와요. Lv 5 공격 기술에 짝 효과가 있으면 상자에서 진화해요.', '<b>Tough foes and bosses drop chests.</b> One reward, sometimes 3, rarely 5. A Lv 5 attack with its combo can evolve from a chest.'],
    'tut.6': ['<b>스테이지를 지키면 레벨과 기술을 그대로 들고 다음으로 가요.</b> 불이 꺼지면 1\u2060-\u20601부터 새 여정. 야영지 강화와 숙련은 끝없이 남아요.', '<b>Keep a stage and carry your level and skills to the next.</b> If the fire goes out, a new journey starts at 1\u2060-\u20601. Camp upgrades and mastery stay forever.'],
    'tut.7': ['<b>40 스테이지 뒤에는 끝없는 길이 이어져요.</b> 기술 레벨도, 야영지도, 숙련도 끝이 없어요.', '<b>After stage 40 the Endless Road goes on.</b> Skill levels, camp and mastery have no limit either.'],
    'tut.ok': ['알겠어요', 'Got it'],
    'coach.1': ['공격은 자동이에요. 폭발로 적의 공격을 끊고 장작으로 회복해요.', 'Attacks are automatic. Interrupt with Burst and heal with Log.'],
    'coach.2': ['붉은 표시가 떴어요. 폭발을 누르면 끊어요', 'A marked attack! Press Burst to break it'],
    'teach.flare': ['<b>지금이에요!</b> 폭발을 누르면 큰 공격이 끊겨요', '<b>Now!</b> Press Burst to break the big attack'],
    'teach.log': ['<b>불이 약해졌어요.</b> 장작을 넣으면 다시 커져요', '<b>Your fire is low.</b> Add a log and it grows back'],
    'coach.3': ['카드를 누르면 바로 내 불에 붙어요', 'Tap a card and it joins your fire at once'],
    'fx.block': ['끊었다!', 'Broken!'],
    'skill.over.w': ['피해 +20% 더', 'Damage +20% more'],
    'skill.over.wMile': ['이정표! 피해 +20%, 거기에 30% 더', 'Milestone! Damage +20%, then 30% more'],
    'skill.over.might': ['모든 피해 +12% 더', 'All damage +12% more'], 'skill.over.wisdom': ['경험치 +15% 더', 'XP +15% more'],
    'skill.over.hunter': ['금화 +20% 더', 'Gold +20% more'], 'skill.over.regen': ['회복 +0.5 더', 'Healing +0.5 more'],
    'skill.over.armor': ['모닥불 체력 +15 더', 'Fire HP +15 more'], 'skill.over.other': ['모든 피해 +6% 더', 'All damage +6% more'],
    'num.many': ['아주 많이', 'a whole lot']
  };

  var lang = 'ko';
  function detect() {
    var nav = root.navigator || {}, list = [].concat(nav.languages || [], nav.language || []);
    for (var i = 0; i < list.length; i++) { var l = String(list[i] || '').toLowerCase(); if (l) return l.indexOf('ko') === 0 ? 'ko' : 'en'; }
    return 'en';
  }
  function init(storage) {
    var saved = null; try { saved = storage && storage.getItem(LANG_KEY); } catch (e) { }
    lang = LANGS.indexOf(saved) >= 0 ? saved : detect();
    return lang;
  }
  function set(l, storage) { if (LANGS.indexOf(l) < 0) return; lang = l; try { storage && storage.setItem(LANG_KEY, l); } catch (e) { } }
  function ix() { return lang === 'ko' ? 0 : 1; }
  // Korean particles follow the word put in: 행운과 / 돌팔매와, +33을 / +34를. Digits are read the Korean way.
  var JOSA = { '이': ['이', '가'], '가': ['이', '가'], '은': ['은', '는'], '는': ['은', '는'], '을': ['을', '를'], '를': ['을', '를'], '과': ['과', '와'], '와': ['과', '와'], '이에요': ['이에요', '예요'], '예요': ['이에요', '예요'] };
  function josa(word, j) {
    var w = String(word).replace(/[\s)\]'"!?.,·]+$/, ''), c = w.charCodeAt(w.length - 1), b = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 !== 0 : c >= 48 && c <= 57 ? '0136789'.indexOf(w.charAt(w.length - 1)) >= 0 : null;
    return b === null ? j : JOSA[j][b ? 0 : 1];
  }
  // English counts of one: "1 waves" reads "1 wave"
  var ONE = /(^|[^\w.,\/-])1 (more |extra |new |heart )?(attack|ball|board|brick|burst|chest|coin|copie|day|elite|ember|enemie|fight|floor|foe|friend|fuse|guest|hour|item|kill|lantern|letter|level|light|memorie|merge|minute|monster|neighbour|pair|piece|record|relic|reroll|reward|ring|rune|run|second|shard|shot|slot|soul|stage|star|stone|target|tile|time|tree|trie|trip|turn|upgrade|wave|win)s\b/g;
  function one(s) { return s.replace(ONE, function (m, a, b, c) { return a + '1 ' + (b || '') + (/(cop|memor|enem|tr)ie$/.test(c) ? c.slice(0, -2) + 'y' : c); }); }
  function t(key, v) {
    var e = S[key]; var s = e ? e[ix()] : key;
    if (v && (!e || s === e[0])) s = s.replace(/\{([a-z])\}(이에요|예요|이|가|은|는|을|를|과|와)(?=[^가-힣]|$)/g, function (m, k, j) { return v[k] != null ? '{' + k + '}' + josa(v[k], j) : m; });
    if (v) s = s.replace(/\{([a-z])\}/g, function (m, k) { return v[k] != null ? v[k] : ''; });
    if (v && e && s && ix() === 1) s = one(s);
    return s;
  }
  // big numbers: 만/억/조/경... in Korean, K/M/B/T/Qa... in English, then 1.23e60
  var KO_U = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
  var EN_U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid'];
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function num(n) {
    n = +n || 0; if (!isFinite(n)) return t('num.many');
    var neg = n < 0, out; n = Math.floor(Math.abs(n));
    var ko = lang === 'ko', step = ko ? 4 : 3, units = ko ? KO_U : EN_U, small = ko ? 1e4 : 1e5;
    if (n < small) out = commas(n);
    else {
      var u = Math.floor(Math.log10(n) / step);
      if (u >= units.length) out = n.toPrecision(3).replace('+', '');
      else {
        var v = n / Math.pow(10, step * u); if (v >= Math.pow(10, step)) { v /= Math.pow(10, step); u++; }
        if (u >= units.length) out = n.toPrecision(3).replace('+', '');
        else out = (v >= 100 ? String(Math.floor(v)) : v >= 10 ? String(Math.floor(v * 10) / 10) : String(Math.floor(v * 100) / 100)) + units[u];
      }
    }
    return (neg ? '-' : '') + out;
  }
  // ---- game data in the current language
  function pick(ko, en) { return lang === 'ko' ? ko : en; }
  var nm = {
    hero: function (id) { return pick(EK.HEROES[id].name, EN.hero[id][0]); },
    heroD: function (id) { return pick(EK.HEROES[id].d, EN.hero[id][1]); },
    sk: function (id) { return pick(EK.SK[id].name, EN.sk[id][0]); },
    relic: function (id) { return pick(EK.RELICS[id].name, EN.relic[id][0]); },
    relicD: function (id) { return pick(EK.RELICS[id].d, EN.relic[id][1]); },
    foe: function (id) { return pick(EK.FOES[id].name, EN.foe[id][0]); },
    foeD: function (id) { return pick(EK.FOES[id].d, EN.foe[id][1]); },
    boss: function (id) { return pick(EK.BOSSES[id].name, EN.boss[id][0]); },
    bossD: function (id) { return pick(EK.BOSSES[id].d, EN.boss[id][1]); },
    syn: function (id) { var s = synDef(id); return pick(s.name, EN.syn[id][0]); },
    synD: function (id) { var s = synDef(id); return pick(s.d, EN.syn[id][1]); },
    place: function (ch) { return pick(EK.STAGES[ch - 1].name, EN.place[ch - 1]); },
    camp: function (id) { return pick(campDef(id).name, EN.camp[id][0]); },
    campD: function (id) { return pick(campDef(id).d, EN.camp[id][1]); },
    filler: function (id) { return pick(EK.FILLERS[id].name, EN.filler[id][0]); },
    fillerD: function (id) { return pick(EK.FILLERS[id].d, EN.filler[id][1]); },
    evo: function (id) { return pick(EK.EVO[id].name, EN.evo[id]); },
    evoD: function (id) { return pick(EK.EVO[id].d, EN.evoD[id]); }
  };
  function synDef(id) { for (var i = 0; i < EK.SYN.length; i++) if (EK.SYN[i].id === id) return EK.SYN[i]; return null; }
  function campDef(id) { for (var i = 0; i < EK.CAMP.length; i++) if (EK.CAMP[i].id === id) return EK.CAMP[i]; return null; }
  // what the next level of a skill does (level L is the one it has now; 0 means new)
  function skillDesc(id, L) {
    var sk = EK.SK[id];
    if (L < EK.MAXL) return pick(sk.d[L], EN.sk[id][1][L]);
    if (sk.kind === 'w') return t((L + 1) % 5 === 0 ? 'skill.over.wMile' : 'skill.over.w');
    return t(S['skill.over.' + id] ? 'skill.over.' + id : 'skill.over.other');
  }
  // the name a weapon goes by (its evolved name once evolved)
  // the name a weapon goes by now: its evolved name once evolved; otherwise, once a combo that leads with it is on, the combo's
  // name (가시 덫 + 서리 고리 -> 서리 가시), so the weapon reads as upgraded. Its level carries on; the partner keeps its own name.
  function comboOf(st, id) {
    if (!st || !st.syn || !EK.SK[id] || EK.SK[id].kind !== 'w') return '';
    var ks = Object.keys(st.syn), out = '';
    for (var i = 0; i < ks.length; i++) { var s = EK.SYN.filter(function (x) { return x.id === ks[i]; })[0]; if (s && s.a === id) out = s.id; }
    return out;
  }
  function skName(st, id) { if (st && st.evo && st.evo[id]) return nm.evo(id); var c = comboOf(st, id); return c ? nm.syn(c) : nm.sk(id); }
  // stage names: "숲 가장자리 1-3" / "Forest Edge 1-3"; past 40 "끝없는 길 5" / "Endless Road 5"
  function stageShort(no) { var i = EK.stageInfo(no); return i.endless ? t('map.endless', { a: no - EK.NSTAGES }) : i.ch + '-' + i.idx; }
  function stageName(no) { var i = EK.stageInfo(no); return (i.endless ? stageShort(no) + ' · ' + nm.place(i.ch) : nm.place(i.ch) + ' ' + stageShort(no)) + (i.boss ? t('stage.boss') : ''); }

  var api = { LANG_KEY: LANG_KEY, LANGS: LANGS, S: S, EN: EN, init: init, set: set, detect: detect, get lang() { return lang; }, t: t, num: num, nm: nm, skillDesc: skillDesc, skName: skName, comboOf: comboOf, stageShort: stageShort, stageName: stageName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EKL = api;
})(typeof window !== 'undefined' ? window : this);
