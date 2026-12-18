# 모닥불 원정대 (Campfire Company)

작은 게임 상자에 넣을 방치형 모험 게임. 동료를 모아 원정대를 꾸리면 원정대가 혼자 던전을 내려가며 싸우고, 앱을 닫아 둔 동안에도 모닥불 시간만큼 모험이 이어진다. 한 파일(index.html), 바깥 라이브러리 없음, 아이폰 사파리 세로 화면 기준.

## 놀이 규칙
- 화면은 고정된 옆모습 한 장. 왼쪽 원정대, 오른쪽 몬스터. 카메라 이동·확대·큰 흔들림 없음 (설정에서 움직임 줄이기 가능).
- 지역 6곳 × 10층, 10층마다 우두머리. 그 뒤는 끝없는 별길. 층을 깨면 자동으로 다음 층, 지면 한 층 아래에서 6번 이긴 뒤 다시 도전 (벌칙 없음).
- 동료 16명: 역할 6가지(방패·전사·사수·마법사·치유사·음유시인), 출신 4곳. 층을 깨거나, 지역에서 몬스터를 물리쳐 모은 인연 표식으로 만난다. 새 동료는 원정대 평균 레벨로 합류.
- 조합 효과: 같은 출신 2·3명, 방패+치유사, 전사 둘, 사수+마법사, 역할 4가지.
- 장비 3칸(무기·갑옷·부적), 등급 5단계. 가방이 차거나 자동 정리가 켜져 있으면 평범한 장비는 금화로 바뀐다.
- 야영지(불씨로 강화): 모닥불 시간(기본 8시간, 최대 24시간), 금화 주머니, 훈련장, 수레(가방), 네잎 부적(좋은 장비), 스승(자동 레벨업), 다섯째 자리.
- 오늘의 던전: 날짜로 정해지는 규칙 1개, 5층. 하루 첫 완주에 불씨 3개와 좋은 장비.
- 기록 14개, 도감(동료·몬스터).
- 하지 않는 것: 뽑기, 유료 재화, 광고 보상, 연속 접속 벌칙, 기력 타이머.

## 자리 비운 동안
- 마지막 방문 시각부터 지금까지(모닥불 시간까지)를 계산. 처음 2시간은 실제 전투를 한 틱씩 돌리고, 나머지는 마지막 1시간의 속도로 이어 붙인다. 같은 기록과 같은 시각이면 결과가 늘 같다.
- 시계가 뒤로 가면 아무것도 주지 않고 기준 시각만 다시 잡는다. 1분 미만은 요약 없이 조용히 진행.

## 파일
- src/data.js 동료·몬스터·지역·조합·야영지·기록 표
- src/engine.js 전투(0.1초 틱, 시드 난수), 진행, 장비, 성장, 오늘의 던전, 자리 비운 동안
- src/save.js 저장(키 `idle-adventure:v1`, schema 1, 모르는 필드 보존), 백업 읽기/쓰기
- src/render.js 캔버스 그림, src/audio.js 합성 소리, src/ui.js 화면 조작
- tools/build.js src 를 합쳐 index.html 생성 (`--check` 는 최신인지 확인)
- tools/bot.js 진행 속도 봇 (`--hours N` 계속 켜 둔 경우, `--idle` 하루 세 번 5분씩 들르는 경우)
- tests/logic.test.js 규칙·자리 비운 동안·저장 테스트, tests/smoke-ui.js 가짜 화면으로 실제 index.html 돌려 보기

## 명령
```
node tools/build.js
node tools/build.js --check && node tests/logic.test.js && node tests/smoke-ui.js
node tools/bot.js --hours 20
node tools/bot.js --idle
```

## 진행 속도 (봇, 지금 값)
- 계속 켜 둔 경우 우두머리: 1번 4분, 3번 36분, 4번 1.3시간, 5번 3.4시간, 6번 7.5시간, 끝없는 별길 10층 16.7시간.
- 하루 세 번 5분씩 들르는 경우: 2번째 우두머리 첫날, 5번째 1일째 밤, 6번째 1.5일, 별길 10층 3.3일, 별길 20층 6.5일. 동료 15명.
- 소금 동굴 인연 동료(별똥)는 그 지역에 머물러야 만난다 (봇은 일부러 안 함).

## 저장 형식
- 백업 파일: `{ app: "idle-adventure", format: 1, schema, createdAt, data }` (게임 상자 백업과 같은 꼴).
- 새 버전에서 필드를 바꿀 때는 save.js 의 MIGRATIONS 에 단계를 추가하고, tests/fixtures/save-v1.json 이 계속 읽히는지 테스트가 확인한다.

## 게임 상자에 넣는 법 (minsoo10000.github.io) — 아직 하지 않음
1. 이 폴더를 `games/idle-adventure/` 로 복사 (index.html, src, tools, tests)
2. games/games.js 목록에 모닥불 원정대 카드 추가, 백업 KEYS 에 `idle-adventure:v1` 추가
3. sw.js CORE 에 `games/idle-adventure/` 추가하고 VERSION 올리기
4. CI 워크플로에 `node games/idle-adventure/tools/build.js --check && node games/idle-adventure/tests/logic.test.js && node games/idle-adventure/tests/smoke-ui.js` 추가
