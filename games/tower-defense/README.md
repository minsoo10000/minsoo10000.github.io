# 등불 정원 (Lantern Garden)

밤의 정원 타워 디펜스. 모바일 세로 화면 우선, 데스크톱도 지원. 빌드 결과 `index.html` 한 파일로 동작합니다 (하위 경로에서도 동작, 상대 경로만 사용).

- 소스: `src/engine.js`(규칙·데이터, 결정적 시뮬레이션), `src/render.js`(캔버스 그림), `src/audio.js`(효과음, 기본 켜짐), `src/view.js`(넓은 화면에서 정원을 눕혀 그리기, 규칙은 그대로), `src/ui.js`(화면), `src/style.css`, `src/index.template.html`
- 빌드: `node tools/build.js` → `index.html`
- 테스트: `npm test` (규칙·저장·공유 코드·빌드 일치, 패키지 필요 없음), 화면·오프라인 테스트 `npm run test:ui` (puppeteer-core + @sparticuz/chromium 또는 CHROME_PATH 필요)
- 밸런스: `npm run sim` (지금 규칙의 새 모험을 1-1부터 이어서, 영구 강화 없이 봇 세 종류가 몇 단계까지 가고 어디서 멈추는지), `npm run sim:maps` (예전 손으로 만든 지도 5개와 끝없는 모드), 영구 강화를 넣은 모험은 `node tools/chain-sim.js [횟수] [good|casual] [강화 레벨]`
- 저장: 진행과 구형 저장 키 `lantern-garden:v1`, `lantern-garden:v1:run`은 계속 인식합니다. 진행 중인 모험·오늘·이번 주는 각각 `:run:adventure`, `:run:daily`, `:run:weekly`에 저장합니다. 기존 진행 중 판은 종류를 확인한 뒤 새 저장 내용이 일치할 때만 옮깁니다. 설정 → 기록 백업에서 기존·신규 형식을 모두 가져오고 내보낼 수 있습니다.
- 오늘의 도전: 날짜(기기 기준 달력 날짜)만으로 지도·등불 4종·규칙이 정해져 같은 날에는 모두 같은 판입니다. 플레이 중 행동(틱, 설치/강화/판매/조준/웨이브 호출)을 기록해 `LG1-날짜-점수-행동-체크` 코드를 만들고, 받은 쪽은 같은 판을 처음부터 다시 돌려 점수를 확인합니다(`#v=코드` 링크). 나중에 온라인 순위표를 붙일 때 서버는 이 코드를 같은 방식으로 다시 돌려 검증하면 됩니다.
- 오늘의 지도(규칙 3, `LG3-d날짜-…` 코드): 오늘의 도전은 날짜로 만든 그날만의 지도(`g20261218` 같은 id)에서 합니다. 길은 3×4 격자 위의 겹치지 않는 경로라서 두 길이 붙어 있지 않고 사이에 늘 설치 칸이 2칸 이상 있습니다. 길 길이, 설치 칸 수, 길 옆 설치 칸 수를 검사해 통과한 지도만 쓰고, `tests/daily-map.test.js`가 2026–2045년 모든 날을 검사합니다. 규칙 3 오늘의 도전은 불씨 싹이 항상 들어 있고 웨이브 10의 어둠군주 대신 덩치 둘이 나옵니다(첫 어둠군주는 웨이브 20). LG1·LG2 코드와 예전에 저장된 판은 원래 지도·규칙 그대로 다시 돌아갑니다.

## Adventure balance rules 10

New adventures introduce the first flying wisps at stage 1-5 in small mixed groups (four in the early waves, at most eight in later waves). The total shadow count stays the same; the remainder are ordinary darts with their existing bounty. This is not extra income or a permanent stat bonus.

Enemy HP uses a short tutorial taper in stages 1-5 / 1-6 / 1-7 (82% / 90% / 95% of the old value), returning to the existing curve at 1-8. Stage 1-1, later campaign stages, random summon odds and all upgrade prices are unchanged. Runs already in progress retain their saved rules across a stage win, the next-stage button and reopening the title. Earlier between-stage saves without a rule marker keep rule 9. Daily and weekly LG8 codes retain their old deterministic results.

Two kinds of stage used to stand out of the adventure (rules 13, `tests/spikes.test.js`). Chapters 2 to 5 open on the hand-made gardens, whose 12 to 18 waves ended at 2.3 to 2.8 times the health of the stage after them; their climb now gives way down to a half in the last wave (`DOOR_EASE`). And flyers go straight from the gate to the heart, which was 8 tiles along the edge instead of 13 to 15 where the gate is at the side (1-10, 2-6, 2-8, 3-10 ...); there they now come in over the top corner of the same side (`buildGeo`), so every sky lane is at least 13 tiles. Before that only their health was lowered, and the lane stayed out of reach of half the garden: a well-upgraded bot (power 30) lost 2-6 in 53% of its tries and now in 13%, while bots without upgrades fare as before. When the health was first lowered (260 bot adventures without permanent upgrades) the steady bot went from losing 1-10 in 49% of its tries to 26%, the casual one from 53% to 43%; 2-1 went from 44-53% to 23%. Gardens played alone, daily and weekly runs, codes and runs under older rules are unchanged.

Most adventures lost at 1-10 and 2-7 ended in one wave: wisps, which never slow down, on top of a twist (30% faster, armour, packs of five). Under rules 13 a twisted adventure wave keeps 60% of its wisps (`WISP_EASE`), and those two stages, which stood above their neighbours, have 10% less health (`WALL_EASE`). On the same seeds the steady bot lost 1-10 in 15% of its tries instead of 29% without permanent upgrades (the middle adventure went from 10 to 13 stages), and 2-7 in 10% instead of 29% with 30 levels of power (the middle one stayed at 18).

The tile the game picks for a summon (and for the lanterns carried into a new garden) used to look at the path alone, while flyers go straight. Someone who never moved a lantern lost to flyers before the end of chapter 1 in 98% of 64 bot adventures; `autoTile` now weighs the sky lane too, by how many of the shadows still to come fly, and that is about 45% (`tests/auto-sky.test.js`). It is only a choice of tile, so rules, replays and codes are unchanged; daily and weekly gardens keep the path rule.

Balance evidence used automatic waves and one decision every four game seconds across twelve seeded adventures per policy, through the first eight stages. These are bot checks, not human success-rate estimates. Reproduce with `node tools/balance-intro.js 12`; the default compares rules 9 and 10, and reports the full stage-clear funnel so a cliff moved to the next stage is visible.

### Moonlit field presentation

The title plate and the field are original procedural artwork. Each board paints the same immutable route geometry into its existing background bitmap; the stone arrows show ground travel. Tower enamel is rasterized once per finite visual variant, independent of game time and actual upgrade level. Status text and hints remain HTML. No downloads, changes to game rules, or new save keys are required.

Drag to preview before releasing: both lanterns get their own ground-route coverage figure on an occupied tile; swapping is still distinct from merging. Ready merges sit by the hand, so they do not mask the last row. Stage clear now gives a visible preview of the next garden and carries forward the existing run unchanged.

Follow-on gameplay slice, not part of this presentation release: teach ground versus air coverage with optional contextual objectives, then prototype authored chapter constraints with separate seed/replay rules. Keep the ordinary campaign and daily challenges comparable rather than silently changing their rules.

## Tactical opening gardens (rules 11)

Only newly started adventures use the three authored opening gardens. Lookout tiles (▲) trade 10% damage for 20% reach; sunbeds (☀) trade 15% reach for 20% damage. Water blocks building. The causeway and twin-gate routes reward different placements, shown in the map preview and a persistent text legend; tap a marked empty tile or select a placed lantern for the exact tradeoff. Drag/swap preserves the lantern and updates its effective stats immediately.

Campaign IDs, old rules ≤10, daily/weekly geometry, saves and replay codes remain unchanged. Continuing an old adventure keeps its original rules/layout. New rules11 saves freeze the authored map version. Map HP is adjusted only by the ratio of new/old shortest route length to preserve its prior exposure window; no reward inflation. These are three opening encounters, not a claim that the entire campaign has been reauthored.

### Stage start, top bar and drag

- 새 단계는 가져온 등불을 바로 정원에 놓고 시작합니다(`ui.js`의 `layOut`: 강한 것부터 소환과 같은 자리 고르기, 평범한 `place`라서 규칙·기록은 그대로). 자리가 없으면 손에 남습니다.
- 맨 위 막대는 언제나 한 줄입니다. 휴대폰에서는 보스 이름을 숨기고 체력만 보여서 정원 크기가 전투 중에 바뀌지 않습니다.
- 드래그는 빈 칸이 아니라 눈에 보이는 등불(칸보다 키가 큼)을 기준으로 잡고 놓습니다. 확인: `npm run test:stage-start`.

### 초반 건너뛰기 (head start)

- 1-1부터 시작한 모험에서 깬 단계의 3분의 1만큼, 많아도 세 단계까지 건너뛰고 새 모험을 시작할 수 있습니다(`engine.js`의 `headStart`: 1-3을 깨면 1-2부터, 1-6이면 1-3부터, 1-9부터는 늘 1-4부터). 새 모험을 시작할 때마다 어디서 시작할지 묻고, 진행 중인 모험은 전처럼 바로 이어집니다.
- 세 단계로 정한 이유: 봇 두 종류로 120판을 해 보면 1-1부터 1-3까지는 한 번도 지지 않는데 1배속으로 7분 남짓 걸립니다(1-9까지 약 21분의 3분의 1). 1-4부터는 남겨 두어 등불을 키우는 재미와 첫 두목(1-10)까지의 준비가 그대로입니다.
- 공짜 힘은 없습니다. 빈 정원에서 시작하고, 건너뛴 단계가 주었을 골드(`headGold`, 봇이 실제로 번 값과 같음)와 그 단계의 조합식 고르기만 받습니다. 봇이 가는 곳은 처음부터 할 때와 비슷합니다(평균 14.5~15.2단계와 14.9~15.2단계).
- 기록은 따로입니다(`st.head`, `prog.headBest`). 별, 최고 단계, 계절 최고, 정원 장식은 1-1부터 시작한 모험에서만 오르므로 건너뛰기로 더 많은 건너뛰기를 열 수 없습니다. 빛 조각은 실제로 한 단계만큼만 받습니다. 오늘·이번 주 도전은 바뀌지 않습니다.
- 확인: `node tests/head-start.test.js`, `tests/head-start.browser.cjs`.

### Fewer taps

- "모두 합치기"(키보드 M): 같은 등불 짝이 둘 이상이면 제안 줄 맨 앞에 나옵니다. 평범한 `move`/`place`를 0.11초 간격으로 이어서 하고, 길을 더 많이 덮는 쪽 자리에 남깁니다. 조합식·신비·전설은 건드리지 않고, 신비가 먹을 수 있는 짝은 남겨 둡니다(`ui.js`의 `keptKinds`, `twinPair`).
- 강화 창: 휴대폰에서는 종류를 두 칸 타일로 보여 주고, 타일을 누르면 자세한 수치가 열립니다. 가격 단추를 길게 누르면 계속 삽니다(`holdable`, 상점도 같음). 10레벨 선택지가 나오면 멈춥니다.
- 단추를 누르고 있는 동안에는 아래 칸을 다시 그리지 않습니다(`pressing`). 전투 중 골드가 들어올 때마다 단추가 바뀌어 누름이 사라지던 것을 막습니다.
- 배속(`prog.speed`)은 저장됩니다. 확인: `tests/comfort.browser.cjs`.

### Menders (땜쟁이)

- 땜쟁이가 많이 겹치면 회복이 등불의 피해를 앞질러 라운드가 모두 샐 때까지 늘어졌습니다. 이제 한 적이 처음 치료받은 때부터 그 적이 받는 회복량이 3초(`TUNE.healHalf`)마다 절반이 되고, 약 13초 뒤에는 멈춥니다. 땜쟁이가 몇 마리든, 나중에 온 땜쟁이든 같습니다.
- 진행 중이던 모험에도 바로 적용됩니다. 적에게 `healAt`(처음 치료받은 시각)만 덧붙고, 없는 예전 저장은 그대로 읽습니다. 오늘·이번 주 도전은 공유 코드가 같은 결과로 다시 돌아가야 해서 예전 그대로입니다.
- 확인: `node tests/heal-fade.test.js`, 전후 비교 `npm run sim:heal`.
- 이끼 거인·세계수의 땅 울림도 같은 적에게는 갈수록 덜 듣습니다(매번 68%, `TUNE.stompTire`, 다른 밀기·얼리기와 같은 비율). 예전에는 거인 둘이 방패벌레를 걷는 것보다 빨리 되밀어 방패가 계속 다시 차고 라운드가 끝나지 않았습니다. 진행 중인 모험에 적용되고 오늘·이번 주 도전은 예전 그대로입니다. 확인: `node tests/stomp-fade.test.js`.

### Calling the next wave early

- 웨이브마다 따로 끝나고 따로 보상합니다. 그림자는 자기가 나온 웨이브(`w`)를 기억하고(갈래이 조각과 군주의 졸개 포함), 그 웨이브의 그림자가 모두 사라지면 완료 골드와 행운 여우의 등불이 한 번씩 나옵니다. 예전에는 길이 완전히 빌 때 한 번만 줘서, 겹쳐 부른 웨이브 수만큼 사라졌습니다. 순서는 항상 앞 웨이브부터입니다.
- 진행 중이던 모험도 바로 적용됩니다. `w`가 없는 예전 저장의 그림자가 남아 있으면 길이 빌 때 밀린 만큼 한꺼번에 줍니다. 오늘·이번 주 도전은 공유 코드 때문에 예전 그대로입니다.
- 확인: `node tests/early-call.test.js`.

### Optional standard gamepad and keyboard

Focus the board: arrows move a cell cursor; Enter picks a lantern and confirms a free move/swap, never an implicit merge; Escape cancels. A standard-mapped controller uses D-pad/left stick and A/B for that same operation. LB/RB cycle visible buttons (A explicitly activates), Start pauses/resumes. Connection, reconnection and window focus changes require neutral input before arming. No controller means no extra polling animation loop. Existing touch drag, pointer selection and Shift+arrow rearrangement remain available. Controller tests inject a standard-pad fixture through navigator.getGamepads in Chromium/WebKit; physical hardware is not verified.

Backup imports now require recognizable progress/valid run structure (including genuine legacy records), perform durable write/readback, preserve in-memory state on failure, restore prior stored keys if a partial write fails, and retain import text for retry. If rollback itself cannot be verified, the UI reports that uncertainty rather than claiming success.
