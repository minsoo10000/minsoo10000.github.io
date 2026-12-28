# 내가 모닥불 / I Am the Campfire

예전 이름은 모닥불 지킴이 / Ember Keeper예요. 이름만 바뀌었고 저장 키(`ember-keeper:v1`)와 기록은 그대로 이어져요. 도전 코드는 v3.5.1에서 규칙이 바뀌어 `EK7-`가 되었고, 예전 `EK6-` 코드는 "예전 규칙"으로 안내돼요.

작은 게임 상자용 자동 전투 성장 게임. 정적 HTML 한 장(`index.html`), 외부 의존성 없음, 휴대폰 세로 한 손 플레이. 한국어/영어.

## 규칙 (v3.7: 진화 기술)
- **진화가 더 일찍, 저절로 와요.** 짝 효과가 켜진 무기가 합쳐서 Lv 3이 되면 웨이브가 끝나는 순간 진화해요(웨이브마다 하나, 상자 필요 없음). 첫 진화가 11분쯤에서 4~8분쯤으로 당겨졌어요(봇 12판).
- **진화마다 자기 기술을 써요**(`tickMoves`): 별빛 창(줄지어 선 적을 꿰뚫는 창), 해바라기 등불(불씨 열두 개), 작은 태양(한 번 더 터지는 넓은 폭발), 천둥 왕관(벼락 여섯 줄기), 겨울 심장(둘레가 얼고, 언 채 쓰러지면 얼음이 터짐), 유성비(유성 일곱 개), 가시 숲(가시 울타리). 진화의 순간과 도감에 그 설명이 나와요.
- **싸움이 늘어지지 않아요.** 마지막 적이 들어오고 10초가 지나면 0.5초마다 피해가 10%씩 올라요(`TUNE.hotAfter`, `hotStep`). 불이 커지고 둘레가 달아올라요. 봇 기준 한 스테이지 가장 길 때 14분 → 3~6분.
- 규칙 키는 `.b5`. 진행 중이던 여정은 다음 스테이지부터, 오늘의 모닥불은 2026-12-23부터 새 규칙이에요. 그 전 키와 도전 코드는 그대로 재생돼요. `.b6`은 `.b5`에 불 한가운데까지 밀려 들어온 적을 별빛 화살이 늘 빗나가던 것만 고친 규칙이에요(새 스테이지부터, 오늘의 모닥불은 2026-12-31부터; `tests/close-bolt.test.js`). 봇 8판 기준 첫 여정 11~22스테이지, 2~10번째(보통 5~9번째) 여정에서 완주해요.

## 규칙 (v3.5: 내가 모닥불 + 주간 규칙·진화의 순간·날씨·불 색·상자 등급·기록 줄)
- **내가 화면 가운데 모닥불이에요.** 움직이지 않고, 걷는 캐릭터도 화면 터치 이동도 없어요. 적은 네 가장자리에서 불로 몰려오고, 불은 가진 기술로 알아서 공격해요.
- **싸우는 중에 레벨이 오르면 바로 3개 중 하나를 골라요**(새 기술, 기술 레벨, 조합, 패시브). 고르는 동안 싸움은 멈춰 있어요. 레벨·진화·유물이 쌓일수록 불이 커지고 밝아져요.
- 버튼 두 개, 가끔만 눌러요(자동으로 켜 두면 알아서 씀): **폭발**(불 둘레 적을 한꺼번에 치고, 바닥에 그려진 큰 공격을 모두 끊음, 끊을 공격이 있으면 버튼이 반짝), **장작**(모닥불 25% 회복, 20초 대기).
- 첫 장에서 자동을 끈 채 지면 결과 화면에 "폭발과 장작은 자동으로 하고 다시" 버튼이 나와요(`btnRetry`). 아무것도 안 누르는 봇은 처음 열 번의 여정이 0~3스테이지에서 끝나요.
- 큰 공격(돌진 선, 내려치기·뛰어내리기·얼음 원)은 먼저 바닥에 그려져요. 폭발로 끊으면 적이 잠깐 멈추고 점수 +40, 놓치면 불이 조금 다쳐요. 한 번에 최대 체력의 25%를 넘지 않아요.
- 떨어진 빛 조각·금화·하트·상자는 전부 불로 날아와요. 상자는 웨이브가 끝나면 열려서 보상이 하나씩 드러나요(1개, 가끔 3개, 드물게 5개). Lv 5 이상 무기가 조합까지 켜져 있으면 상자에서 **진화**(이름이 바뀌고 피해 2배)가 먼저 나와요.
- **진화의 순간:** 진화하면 싸움이 1.5초 멈추고 화면이 어두워지면서 불이 진화마다 다른 색으로 터지고, 큰 이름과 "처음 만난 진화" 또는 처음 만난 날이 떠요(카메라는 안 움직임). 그 뒤 불은 그 색의 빛무리와 진화마다 작은 불꽃을 계속 둘러요. 도감 **진화** 탭에 7칸, 처음 만난 날짜가 남아요.
- **주간 규칙:** 기기 날짜로 정해지고(서버 없음) 월요일마다 6종이 돌아가요: 황금(금화 +50%), 배움(경험치 +20%), 무리(적 30% 많고 25% 약함), 불꽃(폭발 대기 -30%·범위 +20%), 행운(치명타 +5%, 작은 상자도 보상 2개 이상), 거인(적 30% 적고 35% 단단, 하나하나 경험치·금화 +40%). 첫 화면에 이번 주 규칙과 바뀌기까지 남은 날이 보여요. 새 여정을 시작할 때의 규칙이 그 여정 끝까지 가고, 스테이지 키 끝에 `.w1`~`.w6`로 들어가서 도전 코드도 그대로 검증돼요. 오늘의 모닥불에는 적용 안 돼요.
- **짝 효과로 무기 업그레이드:** 무기가 앞에 오는 짝 효과가 켜지면 그 무기 이름이 짝 효과 이름으로 바뀌고(가시 덫 + 서리 고리 → **서리 가시**) 표시 레벨은 **Lv 1부터 새로** 시작하고 가시 덫에서 쌓은 힘은 그대로 물려받아요(약해지지 않음). 업그레이드된 무기는 이름 앞에 ★, 진화하면 ★★가 붙고 진화도 같은 규칙(Lv 1부터, 힘 유지)이에요. 두 번째 짝 효과가 켜지면 한 번 더 Lv 1로. 표시만 바뀌므로 규칙·도전 코드는 그대로이고, 다음 스테이지로 넘어가는 이어하기 문자열에 `;b<무기:기준>`가 붙어요(없으면 예전과 똑같음). 상대 기술은 이름 그대로. 서리 가시 덫은 얼음색 바닥·서리 테두리·흰 가시로 바뀌어요. 진화하면 진화 이름이 우선.
- **자동 켜짐 표시:** 게임 상자 공통 모양(`games-hub/auto-glow.md`, 클래스 `autoglow`). 자동이 켜져 있으면 자동 버튼, 자동이 누르는 폭발 버튼, 설정의 자동 줄 테두리를 따라 빛이 돌아요(움직임 줄이기 설정이면 멈춘 빛 테두리).
- **폰 화면 배치:** 전장(400×720)은 위 막대와 아래 기술 줄·버튼 사이에 맞춰 그려서 적이 버튼 밑으로 지나가지 않아요(남는 가장자리는 숲으로 채움). 클리어 화면 금화 숫자는 하나(판에서 번 금화 + 별 보상)로 보여 줘요.
- **칭찬(이미 하는 행동에만, 화면 흔들림 없음):** 표시된 공격이 들어오기 0.3초(9틱) 안에 손으로 폭발해 끊으면 "딱 맞춤!"(자동 폭발은 해당 없음), 1초 안에 3마리 이상 잡으면 "N마리!"가 불 아래에 뜨고 연속 처치마다 처치 소리가 한 단계씩 올라가요. 불이 10% 아래로 내려갔다가(되살아난 경우 포함) 이기면 "기사회생!"과 결과 화면 한 줄. 판 도중 이 스테이지 최고 점수(오늘의 판은 오늘 최고)를 넘는 순간 "신기록!" 한 번. 같은 칭찬은 3초에 한 번, 설정 "칭찬 문구 보기"로 끌 수 있어요. 칭찬은 점수에 더하지 않아서 규칙(RULESET 7)과 도전 코드는 그대로예요.
- **불이 자라는 게 보여요(v3.5):** 불 아래에 "Lv N"이 늘 떠 있고, 5레벨마다 불꽃 색이 한 단계 바뀌어요(주황 → 노랑 → 하양 → 파랑 → 보라 → 초록 → 분홍 → 금빛, 그다음은 한 바퀴 더 돌면서 불 둘레에 얇은 고리가 하나씩 늘어남, 상한 없음). 바뀌는 순간 불에서 빛 고리가 한 번 퍼지고, 기술 고르기를 닫은 뒤 "불꽃이 한 단계 커졌어요 · 노랑 불꽃 · 불 Lv 6" 띠가 떠요. 그림만 바뀌고 규칙은 그대로(엔진 `lvl` 이벤트, `EKR.fireTier`).
- **상자 등급 공개(v3.5):** 상자를 열면 이름이 보통(흰색) → 고급(초록) → 희귀(파랑) → 영웅(보라) → 전설(금색)으로 0.22초마다 한 칸씩 올라가다 멈추고, 그다음 보상 칸이 하나씩 열려요. 등급은 이미 정해진 상자 내용으로만 정해요(보상 1개 보통, 2개 고급, 3개 희귀, 보스 상자 3개 영웅, 5개 전설, 진화가 들어 있으면 한 칸 위). 상자 확률·보상은 그대로. 누르면 바로 끝까지, 움직임 줄이기면 바로 멈춘 등급.
- **최고 기록 줄(v3.5):** 여정 중에는 위 막대 바로 아래에 얇게 "지난 최고 3-4 · 신기록까지 웨이브 N개"가 떠요(여정을 시작할 때의 최고 기록 `journey.b0` 기준, 처음 여정이면 줄 없음). 그 스테이지를 처음으로 깨는 순간 "신기록!" 칭찬과 결과 화면 한 줄, 그 뒤로는 금색 "신기록 달리는 중". 오늘의 모닥불은 "오늘 최고 점수까지 N점". 줄은 판 내내 보이거나 아예 없어서 전장이 중간에 움직이지 않아요. 여정 중에는 스테이지 점수 "신기록!"은 띄우지 않아요(기록 두 가지가 겹치지 않게).
- **폰 점검 반영(v3.5.1):** 1장 적은 스테이지마다 조금씩 단단해져요(1-1 그대로, 1-7은 1-1의 약 5배 체력, `TUNE.ch1 = 0.7`). 초반에도 모닥불이 가끔 다치지만 첫 여정은 여전히 9~11스테이지쯤(약 1/4)까지 가고, 7~8번 여정이면 40스테이지를 모두 지켜요(`npm run sim:journey`). 2장 이후와 오늘의 모닥불은 그대로. 규칙이 바뀌어 RULESET 8, 도전 코드 `EK7-`, 고정 판 기록을 새로 만들었어요. 야영지 강화 알림은 화면 위쪽에 떠서 목록을 가리지 않아요. 진화 문구는 "레벨 표시는 Lv 1부터 다시, 피해는 2배". 위 막대 스테이지 이름·모닥불 체력 글자 12px. 유물마다 다른 그림과 색.
- **잠금:** 기술 고르기 카드마다 🔓 버튼. 잠근 기술은 다시 뽑기를 해도, 다른 걸 골라도 다음 기술 고르기 맨 앞에 남고 가져가면 풀려요(입력 기록 `k<n>`).
- **날씨와 계절(보이는 것만, 규칙엔 영향 없음):** 1장 낙엽, 2장 비와 낮은 안개, 3장 느린 안개, 4장 눈, 5장 올라가는 재. 계절은 사이트의 `../season.js`가 `window.GameSeason`을 주면 그걸, 없으면 기기의 달로 정해서 봄 꽃잎 / 여름 반딧불 / 가을 낙엽 / 겨울 눈송이가 조금 더해져요. 움직임 줄이기 설정이면 입자 없이 옅은 색만.
- **여정:** 1-1부터 이어서 가요. 레벨·기술·유물·남은 불이 다음 스테이지로 이어지고, 불이 꺼지면(여정마다 한 번은 다시 타오름) 다음 여정은 1-1부터. 야영지·별·기록·도감·숙련은 남아요.
- **스테이지 40개(5장 × 8) + 끝없는 길.** 장마다 x-4, x-7에 강한 적, x-8에 장 보스. 5-8을 지키면 여정 완주로 세고, 그 뒤로도 끝없이 이어져요.
- **상한 없음:** 야영지 강화, 레벨, 기술 레벨(5마다 표시되는 이정표), 불씨·모닥불 키우기, 숙련 모두 끝이 없어요. 큰 수는 만/억/조… 또는 K/M/B… 로 줄여 보여요.
- 별: 지키기 / 다시 타오르기 안 쓰기 / 절반보다 적게 다치기. 새 별마다 금화.
- 오늘의 모닥불(날짜 시드), 친구 도전 링크(검증 가능 코드 `EK7-`, RULESET 8). 뽑기, 연속 접속 벌칙, 보상형 광고 없음.

- **넓은 화면(v3.6):** 화면이 옆으로 넓으면 전장을 옆으로 눕혀 그려요(`render.js`의 `turned`). 위에서 오던 적이 왼쪽에서 오고, 불과 적이 거의 두 배로 커져요. 규칙·저장·도전 코드는 눕힌 줄 몰라요(`tests/wide-field.test.js`). 방향 글은 `EKR.dir()`로 그림에 맞춰요. 버튼은 화면 아래 양쪽 끝에 있어요.
- **첫 방문:** 처음 온 사람에게는 그림, 시작 버튼, 아이콘 네 개만 보여요(`#title.fresh`). 한 판 하거나 "오늘"을 누르면 나머지가 나와요.
- **배경 음악:** `../music.js`의 `ember` 곡. 설정과 쉬는 화면에서 켜고 꺼요(`gamebox:music`, 모든 게임 공통).

## 밸런스 (봇, `npm run sim:journey`, 테스트의 `B.journey`; 주간 규칙은 `--week 1`~`6`)
- 보통 봇은 버튼 자동, 잘하는 봇(`--sharp`)은 폭발을 직접 맞춰 누름, 손 놓은 봇(`--idle`)은 아무것도 안 누름.
- 야영지 없이 첫 여정: 8번 중간값 약 11~12스테이지에서 끝나요(8~17). 손 놓으면 약 10.
- 처음부터 금화로 야영지를 올리며: 5~9번째 여정에 40스테이지 완주(누적 약 4~8시간). 완주 뒤 끝없는 길 55~70까지.
- 스테이지 평균 2분 안팎, 버튼은 웨이브당 몇 번.
- 주간 규칙별 첫 여정 중간값(8번): 규칙 없음 12, 황금 11, 배움 11, 무리 11, 불꽃 11, 행운 12, 거인 12. 테스트가 9~15 안에 있는지 봐요.

## 언어
`navigator.languages` 첫 항목이 `ko`로 시작하면 한국어, 그 밖은 영어. 설정에서 바꾸면 `localStorage['gamebox:lang']`에 저장(게임 상자 전체 공유). 글은 모두 `src/i18n.js`, 테스트가 빠진 키를 찾아요.

## 계절 파일
`../season.js`(없어도 됨)가 `window.GameSeason`을 이렇게 주면 읽어요: 문자열(`'spring'`·`'summer'`·`'autumn'`/`'fall'`·`'winter'`), 그 문자열을 돌려주는 함수, 또는 `.current()`·`.id`·`.season`을 가진 객체(돌려준 값이 `{ id }`여도 됨). 그 밖의 값이나 오류는 무시하고 달로 정해요.

## 광고
`src/ads.js`의 `window.GameAds`. 사이트 루트의 `../ads-config.js`가 `window.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-…' }`일 때만 Google H5 게임 광고를 불러요. 파일이 없거나 `enabled:false`면 광고 없음(기본값).
- `breakAt('death'|'next'|'result', name)`: 불이 꺼졌을 때, 다음 스테이지 넘어갈 때(홀수 스테이지), 결과 화면에서만. 플레이 중에는 절대 안 뜸, 처음 3분 없음, 3분에 한 번까지, 광고 동안 소리 멈춤.
- `slot(el)`: 결과 화면 표시형 광고(설정에 `slot`이 있을 때만). 보상형 광고 없음.

## 파일
- `src/engine.js` 규칙·시뮬레이션(30틱/초, 시드 난수, 기기마다 같은 결과 위해 `Math.pow` 등 대신 직접 계산한 `powi`·삼각함수 표. 테스트가 `Math.sin/cos/pow/random…` 사용을 막고, `tests/fixtures/golden.json`의 고정 판 3개(주간 규칙·이어 온 지킴이·오늘의 모닥불)가 점수·틱·처치 수·최종 상태 해시까지 정확히 같은지 확인해요)
- `src/save.js` 저장(`ember-keeper:v1`, 스키마 4, 마이그레이션, 백업) · `src/i18n.js` 한/영 · `src/ads.js` 광고 · `src/render.js` 캔버스 · `src/audio.js` 효과음 · `src/ui.js` 화면 · `src/index.template.html` · `src/style.css`
- `tools/build.js` → `index.html` 한 장, `tools/bot.js` 밸런스 봇, `tools/make-fixtures.js` 검증 코드 고정본
- `tests/logic.test.js` 규칙·저장·언어·광고·큰 수·주간 규칙·잠금·진화 도감·고정 판·무기 업그레이드·칭찬 테스트(55), `tests/smoke-ui.js` 가짜 DOM 화면 흐름, `tests/fixtures/ek6-codes.json`(지금 규칙), `ek1`~`ek4`(예전 규칙, "예전 방식"으로 안내)

## 명령
```
npm run build    # index.html 다시 만들기
npm test         # 빌드 최신인지 + 규칙 테스트 + 화면 흐름 테스트
npm run sim:journey                  # 새 저장으로 여정을 거듭하며 야영지를 사는 플레이어 6명 (--idle --sharp --week 2)
npm run sim:all -- --camp h3d2       # 같은 야영지로 1-1부터 여정 40번: 스테이지마다 도착한 수, 지킨 비율, 도착 레벨
npm run sim -- --stage 1 --n 60      # 한 스테이지를 레벨 1 지킴이로 (게임에서 이렇게 하는 건 1-1뿐)
```
입력 기록: `f<틱>` 폭발, `l<틱>` 장작, `a<틱>:<0|1>:0` 자동, `q<틱>` 그만, `p<n>`/`r`/`k<n>` 고르기·다시 뽑기·잠금. (예전 `g` 이동은 없어져서 거부돼요.)
규칙을 바꿨다면 `RULESET`을 올리고 `node tools/make-fixtures.js`로 고정본을 새로 만들어요.

## 저장
스키마 4(v3.3에서 진화 도감 `codexE`와 여정의 `week`가 늘었지만, 없으면 기본값으로 채워서 스키마는 그대로). 3에서 오면 야영지·기록·여정은 그대로, 숙련은 이미 지킨 스테이지에서 계산, 열려 있던 스테이지만 새로 시작. 진행 중인 판은 저장된 `rs`(규칙 버전)가 다르면 이어 하지 않고 같은 스테이지를 새로 시작해요(여정은 유지). 알 수 없는 필드는 보존, 깨진 값은 안전하게 되돌림. 백업은 게임 상자 백업과 같은 모양.

## Journey balance recipe b1 (v3.5.2)

New journeys use an explicit `.b1` run-key suffix. Chapter entrances now ramp to the existing chapter-end foe HP and damage instead of an abrupt full-chapter jump. Chapter 1, every chapter boss, rewards, camp prices, skill multipliers and the endless road are unchanged. A journey already in progress keeps its old recipe through every stage; old run keys, saved input logs and EK7 challenge codes retain their original results. The daily challenge is unchanged. No save reset or removal of earned camp progress.

Paired exploratory runs (seeds 1--5, default keeper, no camp, same RNG streams): casual-auto first journey reaches `[11,17,13,8,10]` before and `[12,18,14,10,11]` after; manual-timing bot `[11,16,11,8,9]` before and `[13,18,14,10,12]` after. This is deterministic simulation, not measured human retention. Chapter 2 entry base foe HP falls from 24 to 11.505 (previous chapter ends at 7.67), and damage from 4.2 to 2.2 (previous chapter 1.1), returning to 24/4.2 by 2-8.

### Action tells (display-only)
The fight HUD names the soonest intersecting charge, leap, slam, ice eruption or projectile and shows its simulation-time countdown. Burst ready/recharging/auto are explicit; the final half-second has a static high-contrast cue, with no flash. Each boss also explains what to save Burst for. These expose existing mechanics: no damage, timers, score, auto behavior, save keys or replay rules change.
`node tests/action-tells.test.js` tests cue geometry, expiry, cancellation and read-only state. `node tests/action-tells-browser.cjs` runs the built user entry point in Chromium and WebKit at 320/390/960/1280px in Korean and English (requires playwright-core with installed browsers; optionally set PLAYWRIGHT_MODULE to its absolute path). Physical iPhone and gamepad are not validated by these checks.

### New-journey Guardian counterplay (.b2)
Only newly started journeys use `.b2` (the old `journeyKey` API still creates `.b1`; `staggerKey` creates `.b2`). Existing saved journeys without `tactics: 1`, old share codes and daily runs keep their exact combat behavior. The seed suffix is removed just like `.b1`, so the encounter RNG is paired. A manual Burst in the last 15 simulation ticks (0.5 seconds at 1x) of Guardian's in-range slam cancels it and exposes the boss for 90 ticks (3 seconds at 1x), taking 30% more damage. Early or auto Burst still cancels normally, with no bonus; HP, attack cadence, cooldown, score and other bosses are unchanged. The HUD shows the wait/window and exposure duration, plus a static dashed mint outline (no extra flashes). Fast speed scales simulation seconds, just like existing cooldowns.

Standard-mapping gamepads: A = Burst in combat, X = Log, Start = pause/resume; D-pad/stick selects visible menu controls, A confirms, B closes safe menus. Offers still require a choice; B cannot skip a reward or abandon a journey. Connection, reconnection and focus return require all buttons/sticks neutral before input is armed; held input cannot resume or fire repeatedly. Disconnect/focus loss pauses only when the pad owns active play, rather than auto-resuming. Pointer/touch/keyboard interaction hands ownership back; visible unfocused pages reject pad input. An unavailable or policy-denied Gamepad API is optional and guarded. Only connected standard pads are polled; there is no network dependency. Text input/file pickers still use the platform keyboard and picker.

`node tests/stagger.test.js` covers keyed mechanics/save continuation and deterministic replay, `node tests/stagger-balance.test.js` pairs old/new bot encounters. Optional browser tests `stagger-browser.cjs`, `gamepad-browser.cjs`, and `restore-browser.cjs` cover real user buttons, keyboard, emulated standard pads, menu/upgrade/pause/reconnect, mobile 44px targets, and export/cold restore/failure/retry. Real hardware controllers and physical iPhones remain unverified.

Backup restore now validates the inner save, writes and reads back before adopting it, keeps the previous in-memory progress on failure, and attempts/verifies rollback. If storage itself cannot be verified, the message says so instead of claiming success. Same-file retries are possible after quota errors; successful import refreshes preferences as well as progress.

### Independent Journey and Daily checkpoints (next candidate)
Journey keeps `run`; Daily keeps `dailyRun` within the same `ember-keeper:v1` backup.
Schema 4 Daily checkpoints migrate to schema 5 without replaying or completing them.
Journey completion/abandonment cannot remove Daily, and Daily results cannot clear Journey.
An unfinished earlier Daily explicitly shows its actual date and resumes that exact seed;
finish/end it before starting a later Daily. No daily reward or difficulty changes.
A stale tab never overwrites a save changed by another tab; return-to-title reports reload required.
Actual cross-browser checks: `node tests/independent-slots-browser.cjs` (PLAYWRIGHT_MODULE as needed).
Physical iPhone, player enjoyment, and long-device sessions remain unverified.
