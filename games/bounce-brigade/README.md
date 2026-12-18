# 통통 원정대 (Bounce Brigade)

누른 채로 겨누고, 떼면 공이 한꺼번에 날아가 몬스터와 상자를 튕기며 깨는 한 손 게임이에요.
화면은 고정이고(카메라 이동, 확대, 흔들림 없음), 시간 제한이 없고, 언제든 멈출 수 있어요.

## 규칙 요약
- 한 번 쏘면 가진 공이 모두 같은 방향으로 날아가요. 숫자는 몬스터 체력이에요.
- 다 날아오면 몬스터가 한 칸 내려와요. 맨 아래까지 오면 하트 하나(돌덩이와 두목은 둘)를 잃고, 하트가 다 떨어지면 원정이 끝나요. 한 번 놓쳐도 바로 끝나지 않아요.
- 공 구슬을 먹으면 공 +1, 하트 구슬은 하트 +1. 상자를 깨면 동전.
- 한 판을 깨면 하트가 하나 차고, 강화 3개 중 하나를 골라요. 다섯 번째 판은 두목.
- 특별한 공 6종(불꽃, 얼음, 번개, 쪼개기, 뚫기, 쇠공)과 숨은 짝 4개(수증기, 사슬 번개, 대포알, 네잎클로버).
- 스테이지 80개: 땅 8곳(풀밭, 동굴, 눈 언덕, 구름 성, 모래 사막, 바닷속, 불 화산, 별나라)에 10개씩. 한 스테이지는 짧은 판 2개(공 10~20번 쏘기 안팎), 10번째는 두목 스테이지예요.
- 스테이지를 깨면 잃은 하트 수로 별 1~3개를 받고, 다음 스테이지 버튼 한 번으로 이어가요. 별 15개마다 사탕 선물.
- 자유 원정: 땅 하나를 골라 판 5개를 이어 가는 긴 원정(강화 고르기, 별 1~5단계)도 그대로 있어요.

## 오래 하는 이유
- 원정마다 고르는 강화와 공 조합이 달라요. 도감(몬스터, 공과 강화, 숨은 짝, 두목)이 채워져요.
- 등급이 오르면 새 공 강화(번개, 뚫기, 쇠공)와 색 테마가 열려요.
- 임무 3개가 늘 있고, 끝내면 조금 더 큰 임무가 와요. 시간 제한이나 연속 접속 벌칙은 없어요.
- 사탕으로 상점에서 처음 공, 처음 하트, 다시 뽑기, 동전 보너스를 영구로 사요.
- 깬 땅은 별 1~5단계로 더 깊게 갈 수 있어요(몬스터 체력 +20%씩, 보상도 커짐).
- 오늘의 원정: 날짜로 정해지는 같은 판을 모두가 해요. 결과 코드로 친구에게 같은 판 도전장을 보낼 수 있어요.

## 파일
- src/engine.js 규칙(결정적, DOM 없음) · src/save.js 저장/등급/임무/상점/지도/백업 · src/ui.js 화면과 터치 · src/art.js 그림 · src/audio.js 소리
- src/index.template.html, src/style.css → tools/build.js 가 index.html 한 파일로 묶어요.
- tools/bot.js 밸런스 봇 · tools/make-fixtures.js 공유 코드 고정 · tests/ 규칙 테스트, 가짜 화면 시험

## 명령
```
node tools/build.js              # index.html 만들기
node tests/logic.test.js         # 규칙과 저장 테스트
node tests/smoke-ui.js           # 브라우저 없이 화면 코드 시험
node tools/bot.js 16             # 땅별 봇 결과 (--world cave, --shop balls:2,hearts:1, --star 3)
node tools/bot.js --progress 80  # 처음 저장부터 80번 원정하는 흐름
node tools/bot.js --stages 3 --shop x  # 스테이지 1~80 땅별 깸 비율, 별 3개 비율, 쏜 횟수
```

## 저장
- localStorage 키 `bounce-brigade:v1` (바뀌지 않아요). 안의 schema 숫자로 이전 저장을 옮겨요. 모르는 필드는 지우지 않아요.
- 하던 원정은 매 입력마다 저장돼서 새로고침해도 이어져요.
- 백업 파일은 게임 상자 백업과 같은 모양이고, 게임 상자 전체 백업 파일도 읽어요.
- 스테이지 기록은 stageTop, stageStars, starGifts 필드에 있어요. 옛 저장은 빈 값으로 채워져서 그대로 이어져요.
- 판 키: `D<날짜>` 오늘의 원정, `F...` 자유 원정, `S<번호>.<공 목록>.<상점 4자리>` 스테이지.
- 공유 코드 `BB1-<판 키>-<점수>-<입력>-<검사값>`. 규칙을 바꾸면 RULESET을 올리고 tests/fixtures 의 옛 코드가 계속 맞는지 확인해요.

## 게임 상자에 넣는 법 (minsoo10000.github.io)
1. 이 폴더를 games/bounce-brigade/ 로 복사
2. games/games.js 목록에 통통 원정대 카드 추가, 백업 KEYS 에 `bounce-brigade:v1` 추가
3. sw.js CORE 에 `games/bounce-brigade/` 추가하고 VERSION 올리기
4. CI 워크플로에 `node games/bounce-brigade/tools/build.js --check && node games/bounce-brigade/tests/logic.test.js && node games/bounce-brigade/tests/smoke-ui.js` 추가
