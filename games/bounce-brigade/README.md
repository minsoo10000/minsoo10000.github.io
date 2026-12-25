# 통통 원정대 (Bounce Brigade)

누른 채로 겨누고, 떼면 공이 한꺼번에 날아가 몬스터와 상자를 튕기며 깨는 한 손 게임이에요.
화면은 고정이고(카메라 이동, 확대, 흔들림 없음), 시간 제한이 없고, 언제든 멈출 수 있어요.

## 2.0: 그림 벽과 합체 공 (스테이지 도전, 열쇠 앞글자 3)
- 스테이지마다 몬스터로 그린 그림 하나예요(15칸 × 20줄, 그림 20장과 두목 판 3장, `engine.js`의 `PICTURES`, `BOSS_WALLS`). 한 판은 한 벽이고, 폭탄은 옆 폭탄으로 차례차례 옮겨붙어요.
- 다른 특별한 공 둘을 모으면 하나로 합쳐져요(`FUSED`, 여섯 공의 모든 짝 15개). 합체 공마다 움직임, 모양, 소리가 달라요. 같은 짝을 또 모으면 레벨이 올라가고 한 번에 더 많이 날아가요.
- 깨면 결과 화면 없이 바로 다음 스테이지로 가요. 두목 뒤와 쓰러졌을 때만 결과 화면이 나와요.
- 봇 기준(셋 중 나은 각도를 고르는 보통 실력): 첫 도전은 14~20스테이지에서 끝나고, 80스테이지는 여섯 번째 도전쯤 깨요. 사람이 잰 값은 아니에요.
- 예전 벽에서 하던 도전은 같은 스테이지, 하트, 강화, 보물을 들고 새 벽으로 옮겨 와요. 예전 도전장 코드와 다시 보기는 그대로 돌아가요.
- 오늘의 원정은 2026-12-23부터, 이번 주 원정은 2026-12-28 주부터 같은 그림 벽이에요. 여덟 판이고 마지막 판이 두목, 판 사이마다 공을 골라 합쳐요. 키는 `4<날짜>`, `5<월요일 날짜>`이고 판마다의 세기는 `PARTY.tour`, `PARTY.tourW`(스테이지 번호)예요.
- 아래 '벽돌 벽' 규칙(30칸)은 그 전 날짜의 원정과 예전 코드에 쓰여요.

## 규칙 요약
- 한 번 쏘면 가진 공이 모두 같은 방향으로 날아가요. 벽돌 색이 체력이에요(옅은 민트가 약하고, 하늘색·파랑·보라·자주를 지나 주황, 빨강이 가장 세요. 폰에서 이웃한 두 색이 헷갈리지 않게 단계마다 밝기 차이를 크게 뒀어요). 숫자는 겨눌 때 처음 맞을 벽돌 위와 두목에만 떠요.
- 판은 가로 30칸 × 세로 30줄의 벽돌 벽이에요(벽돌 한 칸 가로 12px × 세로 15px, 공 지름 6px). 폰 점검 뒤 가로 30칸은 그대로 두고 벽돌을 세로로 25% 키웠고, 판이 화면 양옆 끝까지(좌우 2px 여백, 최대 460px) 넓어지고 벽돌 사이 틈이 1px이라, 390×844 화면에서 벽돌 한 칸이 11.8×15.0px로 보여요(Safari 툴바가 있으면 11.4×14.5px). 공 정보와 ×2 버튼은 판 바로 아래에 붙고, 판과 함께 위 막대 아래 남는 공간의 가운데에 놓여요. 벽돌마다 눈 두 개가 있고 가끔 깜빡여요. 한 줄은 30칸에 빈칸 0~5개, 빈칸에는 가끔 공 구슬이나 하트 구슬이 놓여요. 스테이지 1~5는 짧아요: 벽 하나뿐이라 1스테이지는 봇 기준 5~7발(대충 쏘면 6~12발)에 끝나요(예전엔 14~24발). 2~5스테이지는 줄 3~4개로 시작해요. 도전의 첫 판(1스테이지)은 줄 5개지만 벽돌이 모두 한 번에 깨져서, 0~180도 어느 쪽으로 쏴도 첫 발에 블록이 5개 이상(상자 포함) 깨져요. 짧은 스테이지도 끝날 때 강화를 하나 골라요. 스테이지 6부터는 줄 5~6개로 시작하는 두 번의 벽이고, 첫 발부터 벽돌이 106~176개(가운데 값 164) 있어요. 처음 하는 사람(강화 없이)의 첫 도전은 봇 기준 스테이지 10이나 20 두목에서 끝나요(예전과 같아요). 웨이브가 끝나고 남은 벽돌이 처음의 12% 이하가 되면 나머지가 "와르르" 저절로 무너져요(두목 스테이지는 빼고).
- 다 날아오면 몬스터가 한 줄 내려와요. 맨 아래까지 오면 하트 하나(그 줄에서 가장 센 몬스터만큼)를 잃고, 하트가 다 떨어지면 도전이 끝나요.
- 별 칸(노란 벽돌, ★): 맞히면 그 한 발 피해가 두 배. 새싹 칸(초록 벽돌, ♣): 맞히면 위쪽에 보물 상자(금색 벽돌)가 자라요. 별 칸은 판마다 3개, 새싹 칸은 0~1개.
- 폭탄 칸(빨간 벽돌, ●): 처음 맞으면 깜빡이고(!), 두 번째 맞으면 터져서 반경 2칸(5×5)에 큰 피해를 줘요. 옆의 폭탄 칸도 같이 터져서 연쇄가 나요. 판마다 8칸. 방패는 파란 테두리, 바닥에 닿기 직전 줄은 빨간 테두리로 깜빡여요.
- 다음 공 미리 보기: 겨눌 때 발사대 반대쪽에 다음 발에 나갈 공 종류와 개수가 쏘는 순서대로 보여요.
- 공 갈림길: 공이 10레벨, 20레벨 … 이 될 때마다 셋 중 하나를 골라요. 강타(그 공 피해 ×2, 곱해짐), 분신(그 공 2개 더), 치명타(그 공이 4번 맞힐 때마다 ×5). 겹쳐서 쌓이고 끝이 없어요.
- 두목 보상: 도전에서 10, 20, 30 … 스테이지 두목을 쓰러뜨리면 보물 셋 중 하나를 골라 남은 도전 내내 가져가요. 거인의 장갑(피해 ×1.5), 용의 심장(최대 하트 +1), 공 주머니(공 +5), 별 나침반(별 칸 +1), 화약 상자(폭탄 칸 +1, 폭발 ×2).
- 피해 계기판: 쏘는 동안 맞힌 횟수와 피해가 오르고, 끝나면 큰 숫자로 보여 줘요. 기록이면 "최고 한 발!". 한 발에 10개 이상 부수면 "와르르!"가 부순 수만큼 커져요(최대 40px). 벽이 저절로 무너질 때는 화면이 환해지고 큰 글씨가 떠요.
- 공 레벨: 가진 공을 또 고르면 레벨이 올라요(끝 없음). 레벨마다 피해 +50%, 5레벨마다 모양이 바뀌고 공이 하나 더 날아가요. 5레벨에 능력이 깨어나요(불꽃은 양옆까지, 쇠공은 상하좌우, 얼음은 언 몬스터 피해 두 배, 번개는 3번마다, 쪼개기는 두 번, 뚫기는 무엇이든 통과).
- 스테이지는 1부터 차례로 가는 한 번의 도전이에요. 하트, 공, 강화를 들고 다음 스테이지로 가요. 하트를 다 잃으면 다음 도전은 1부터예요. 사탕, 상점 강화, 별, 기록은 남아요.
- 스테이지, 공 수, 강화, 상점 단계, 등급, 별 모두 끝이 없어요. 몬스터 체력은 스테이지마다 약 1.11배씩 커지고, 상점 힘은 단계마다 피해 ×1.2(곱해짐)예요.
- 화면에 날아가는 공은 60개까지예요. 그보다 많으면 공이 빛나면서 여러 개 몫을 해요(피해 합은 같아요). 큰 숫자는 1.23만, 4.5억, 7조(영어 12.3K, 4.5M, 7B)로 줄여 써요. 10^300을 넘는 수만 컴퓨터가 담을 수 있는 끝에서 멈춰요.
- 봇 기준(벽돌 벽, 강화 없는 첫 도전): 8번 해 보면 보통 실력 평균 17, 서툰 실력 평균 12.5 스테이지에서 끝나요(대개 10이나 20 두목). 사탕으로 상점 강화를 사면 도전마다 더 멀리 가서 보통 실력은 7번째, 서툰 실력은 9번째 도전에 80을 넘겨요. 벽돌 벽 몬스터 체력은 스테이지마다 약 1.045배씩 커져요.
- 자유 원정(땅 하나, 판 5개, 별 단계)과 오늘의 원정도 같은 꽉 찬 판이에요.
- 바닥 칸: T / M / L / Z 판의 바닥은 7칸으로 나뉘어 ×1 넷, ×2 둘, ×3 하나가 있어요(스테이지마다 한 칸씩 돌아가요). 공이 떨어진 칸의 배수 × 그 공이 이번 발에 맞힌 횟수 × 2 × 스테이지 번호만큼 점수가 더해지고, ×2·×3 칸은 빛나며 "×3 +120" 같은 숫자가 떠요. 점수만 바뀌고 하트, 공, 사탕, 판은 어디에 떨어지든 같아요.
- 깜짝 선물: 실제로 플레이한 시간 30초마다 판 가운데쯤에 🎁 가 8초 동안 떠 있어요. 한 번 톡 누르면 사탕(스테이지 번호 + 3, 사탕 보너스 적용, 최소 3개)을 받아요. 끌기나 겨누기 없이 누르기만 하면 되고, 놓쳐도 잃는 건 없어요. 쉬는 중, 고르기 화면, 다른 탭에서는 시간이 멈춰요. 판 밖의 일이라 공유 코드와 다시보기에는 영향이 없어요.
- 칭찬: 공이 첫 벽돌에 닿기 전에 벽과 천장을 4번 이상 튕기면 "묘기!"(한 발에 한 번, 봇 기준 약 10발에 1번. 3번이면 3발에 1번이라 너무 흔했어요), 한 번 쏜 공으로 판의 몬스터를 다 지우면(3마리 이상, 각성 쓸기는 빼고) "한 발 정리!". 둘 다 화면을 흔들지 않고 글자, 소리, 살짝 환해지는 색만 써요. 설정 '잘 쏜 한 발 칭찬'으로 끌 수 있어요. 결과와 공유 코드에는 영향이 없어요.
- 벽돌이 다섯 개 이하로 남으면 조준선이 네 번 튕긴 뒤까지 보이고, 맞을 벽돌에 노란 테가 생겨요(`src/ui.js`의 `LAST_FEW`).
- 맞힘 소리는 한 발 안에서 계속 올라가요(예전에는 13타, 처치는 11타마다 처음으로 돌아갔어요). 올라가는 폭은 점점 줄어서 아무리 길어도 듣기 좋은 높이에 머물러요. 50, 100, 200, 400 … 타에서 화음과 "{n}타!".
- 쓰러졌을 때 결과 화면 첫 줄에 얼마나 아까웠는지 한 줄: 두목이 있으면 "두목 체력이 12% 남았어요", 아니면 이 스테이지 가장 많았을 때의 4분의 1 이하로 남았으면 "벽돌이 n개만 남아 있었어요", 아니면 역대 최고 한 발의 절반 이상이면 "최고 한 발까지 n 남았어요". 도전 중 지난 최고 스테이지를 넘는 스테이지를 깨면 "신기록!" 줄과 소리. 역대 최고 한 발은 topVolley 필드, 칭찬 설정은 praise 필드예요.
- 각성: 공이 25레벨, 50레벨 … 이 될 때마다 각성해요. 공마다 이름이 있고(불꽃: 해돋이 불꽃 → 불새, 얼음: 서리 왕관 → 빙하, 번개: 천둥 북 → 번개 용, 쪼개기: 거울 쌍둥이 → 별무리, 뚫기: 바람 화살 → 유성, 쇠공: 산 울림 → 대지 망치, 75레벨부터 ★1, ★2 …), 다음 한 발은 쏘자마자 판 전체를 쓸어요(두목을 뺀 모든 벽돌과 상자가 부서지고, 두목은 최대 체력의 15%를 잃어요). 각성한 공에는 금색 고리, 50레벨부터 흰 고리가 하나 더 생겨요. 지금 키(R, X, V, Y)에서만 일어나요.
- 이번 주 원정: 월요일마다 바뀌는 규칙이 하나 붙은 판이에요. 서버 없이 날짜로 정해져서 모두 같은 판을 해요. 여섯 규칙이 차례로 돌아요: 폭탄 두 배, 틈새 벽(줄마다 빈칸 9개), 별 잔치(별 칸 +4), 잘 무너지는 벽(25% 남으면 무너짐), 공 구슬 풍년(구슬 ×3), 큰 폭발(폭발 반경 +1). 타이틀 카드에 이번 주 규칙과 이번 주 최고 점수가 보여요. 주소 `#weekly` 로 바로 시작해요.
- 설정 '벽돌 체력 숫자 늘 보기'는 모든 벽돌 위에 체력을 작게(999, 1k, 12k, 3m …) 써요. '색과 함께 줄무늬로 체력 보기'는 체력 단계에 따라 줄 1~4개를 그어서 색을 구별하기 어려워도 단단한 벽돌을 알 수 있어요. 둘 다 처음엔 꺼져 있어요.
- 계절: 게임 상자의 `../season.js` 가 `window.GameSeason` 을 주면 그 계절을 써요(`current()` 가 돌려주는 문자열이나 `{ id | season | key | name }`, 또는 그 객체 자체. spring/summer/autumn(fall)/winter 와 봄/여름/가을/겨울을 알아봐요). 파일이 없거나 오류가 나면 달(3~5월 봄 …)로 정해요. 계절은 타이틀 칩과 판 색조만 바꾸고 규칙은 바꾸지 않아서 공유 코드는 계절과 상관없어요.

## 오래 하는 이유
- 원정마다 고르는 강화와 공 조합이 달라요. 도감(몬스터, 공과 강화, 숨은 짝, 두목)이 채워져요.
- 등급이 오르면 새 공 강화(번개, 뚫기, 쇠공)와 색 테마가 열려요.
- 임무 3개가 늘 있고, 끝내면 조금 더 큰 임무가 와요. 시간 제한이나 연속 접속 벌칙은 없어요.
- 사탕으로 상점에서 힘(피해 곱하기), 시작 공, 하트, 사탕 보너스, 다시 뽑기를 끝없이 올려요.
- 깬 땅은 별 1~5단계로 더 깊게 갈 수 있어요(몬스터 체력 +20%씩, 보상도 커짐).
- 오늘의 원정: 날짜로 정해지는 같은 판을 모두가 해요. 결과 코드로 친구에게 같은 판 도전장을 보낼 수 있어요.

## 파일
- src/engine.js 규칙(결정적, DOM 없음) · src/save.js 저장/등급/임무/상점/지도/백업 · src/ui.js 화면과 터치 · src/art.js 그림 · src/audio.js 소리
- src/i18n.js 한국어와 영어. 한국어 문장이 키, EN이 영어. 큰 숫자 표시 fmt. tests/i18n-keys.js 가 빠진 영어를 찾아요.
- src/ads.js 광고 자리(GameAds). 게임 상자 모든 게임에 같은 모듈.
- src/index.template.html, src/style.css → tools/build.js 가 index.html 한 파일로 묶어요.
- tools/bot.js 밸런스 봇 · tools/make-fixtures.js 공유 코드 고정 · tests/ 규칙 테스트, 가짜 화면 시험

## 명령
```
node tools/build.js              # index.html 만들기
node tests/logic.test.js         # 규칙과 저장 테스트
node tests/smoke-ui.js           # 브라우저 없이 화면 코드 시험
node tools/bot.js 16             # 땅별 봇 결과 (--world cave, --shop balls:2,hearts:1, --star 3)
node tools/bot.js --progress 80  # 처음 저장부터 80번 원정하는 흐름
node tools/bot.js --stages 3 --shop x  # (예전 낱개 스테이지) 땅별 깸 비율
node tools/bot.js --endless 10         # 처음 저장부터 10번 도전, 도전마다 어디까지 가는지와 강화 단계
```

## 저장
- localStorage 키 `bounce-brigade:v1` (바뀌지 않아요). 안의 schema 숫자로 이전 저장을 옮겨요. 모르는 필드는 지우지 않아요.
- 하던 원정은 매 입력마다 저장돼서 새로고침해도 이어져요. 첫 판이 끝나면 브라우저에 저장을 지우지 말아 달라고(navigator.storage.persist) 한 번 부탁해요. 이번 주 기록은 weekly 필드, 설정은 hpNums, hpMarks 필드예요.
- 저장되는 원정은 한 번에 하나예요. 한 발이라도 쏜 원정이 남아 있을 때 다른 원정(오늘, 이번 주, 도전장)을 시작하면 먼저 물어봐요(`src/ui.js`의 `askEnd`): 이어서 하기, 끝내고 시작(보상 절반), 돌아가기. 여정 스테이지 도중에는 예전처럼 그 스테이지부터 마쳐야 해요.
- 백업 파일은 게임 상자 백업과 같은 모양이고, 게임 상자 전체 백업 파일도 읽어요.
- 스테이지 기록은 stageTop, stageStars, starGifts 필드에 있어요. 옛 저장은 빈 값으로 채워져서 그대로 이어져요.
- 판 키(지금 쓰는 키, 숫자는 36진수): `T`, `M`, `L`, `Z<월요일 날짜>` 는 아래 `R`, `X`, `V`, `Y` 와 같은 규칙에 키 큰 벽돌(30×30줄, 칸 높이 15px)과 짧은 초반 스테이지를 더한 판이에요. 하던 P, Q, R 도전은 같은 스테이지, 하트, 공, 갈림길, 보물을 들고 T 로 넘어가요. 예전 키 R, X, V, Y 는 그대로 원래 판(30×36)에서 열리고 같은 결과가 나와요. 바로 전 키: `R`, `X`, `V` 는 아래 `Q`, `W`, `U` 와 모양이 같고, 계산이 모든 브라우저에서 똑같게 바뀐 판이에요(아래 계산 참고). `Y<월요일 날짜>` 는 이번 주 원정이에요(월요일이 아니면 열리지 않아요). 하던 Q 도전은 R 로 넘어가요. 바로 전 키: `Q<번호>.<공 목록>.<힘>-<시작 공>-<하트>-<다시 뽑기>.<지금 하트>-<지금 공>.<강화별 고른 횟수 12개>.<공 6종 갈림길 강타-분신-치명타, _로 구분>.<보물 5종 개수>` 벽돌 벽 끝없는 도전, `W<씨앗>.<땅><공 목록>.<상점 4개>.<별>` 벽돌 벽 자유 원정, `U<날짜>` 벽돌 벽 오늘의 원정. 바로 전 버전의 10×13 키(P, H, N)와 그보다 예전 키는 모두 그대로 원래 판에서 열리고 같은 결과가 나와요. 하던 10×13 도전(P)은 같은 스테이지, 하트, 공, 갈림길, 보물을 들고 벽돌 벽(Q)으로 넘어가요. 예전 도전(K, J, C)도 벽돌 벽으로 넘어가요.
- 예전 판 키: `K<번호>.<공 목록>.<힘>-<시작 공>-<하트>-<다시 뽑기>.<지금 하트>-<지금 공>.<강화별 고른 횟수 12개, _로 구분>` 7칸 꽉 찬 판 끝없는 도전. `G<씨앗>.<땅><공 목록>.<상점 4개>.<별>` 꽉 찬 자유 원정, `E<날짜>` 꽉 찬 오늘의 원정. 예전 키는 모두 그대로 열리고 같은 결과가 나와요: `J<번호>.<공 목록>.<힘>-<시작 공>-<하트>-<다시 뽑기>.<지금 하트>-<지금 공>.<강화별 고른 횟수>` 끝없는 스테이지 도전. `D<날짜>` 오늘의 원정, `F...` 자유 원정, 예전 `C<번호>.<공 목록>.<상점 4자리>.<하트 1자리><공 2자리>.<고른 강화>` 스테이지 도전(들고 가는 것이 키에 들어 있어서 공유 코드로 그대로 확인돼요). 예전 `S<번호>...` 키도 계속 열려요.
- 하던 도전은 `journey` 필드(다음 스테이지 키)에 있어요. 도전 중인 스테이지가 남아 있으면 다른 원정은 시작되지 않아요.
- 공유 코드 `BB1-<판 키>-<점수>-<입력>-<검사값>`. 규칙을 바꾸면 RULESET을 올리고 tests/fixtures 의 옛 코드가 계속 맞는지 확인해요.
- 계산: 판 위의 물리는 + - * / 와 sqrt 만 써서 어느 브라우저에서나 같은 결과가 나와요(IEEE 754가 정확히 정해 둔 연산). 체력 곡선의 거듭제곱(Math.pow)만 브라우저마다 마지막 자리가 다를 수 있어서, R / X / V / Y 키는 엔진 안의 `fpow`(fdlibm 의 pow 를 사칙연산과 비트 읽기만으로 옮긴 것)를 써요. Node(V8)의 Math.pow 와는 입력 약 4%에서 마지막 자리가 달라서, 이미 퍼진 Q / W / U 와 그 전 키는 예전처럼 Math.pow 를 그대로 써요. tests/logic.test.js 의 고정 결과 테스트가 fpow 결과 몇 개를 비트 단위로, 정해진 이번 주 판과 도전 스테이지의 점수를 정확한 값으로 확인해요. tests/fixtures/bb1-det-codes.json 이 R / X / V / Y 코드를, bb1-tall-codes.json 이 T / M / L / Z 코드를 얼려 둬요(T / M / L / Z 도 fpow 를 써요).

## 언어
- 처음에는 브라우저 언어(navigator.languages 첫 번째)가 한국어면 한국어, 아니면 영어예요. 설정에서 한국어/English로 바꿀 수 있어요.
- 고른 언어는 localStorage `gamebox:lang`(값 `ko` 또는 `en`)에 저장돼요. 게임 상자 전체가 같은 키를 쓰도록 만든 이름이에요(전에는 상자에 언어 키가 없었어요).

## 광고 (기본은 꺼짐)
- `../ads-config.js`(게임 상자 games/ 폴더)에 `window.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-…', slots: { result: '광고 단위 번호' } }` 를 두면 켜져요. 파일이 없으면 광고는 없어요.
- Google H5 게임 광고(Ad Placement API, adBreak/adConfig)를 써요. 게임 중에는 절대 나오지 않고, 쓰러졌을 때와 스테이지 사이에만 요청해요. 처음 4분은 없고, 한 번 나온 뒤 3분은 다시 나오지 않아요. 광고 중에는 소리를 멈춰요.
- 결과 화면 설명 아래(버튼과 떨어진 곳)에 작은 광고 자리 하나(`slots.result`). 보상형 광고나 광고를 봐야 진행되는 것은 없어요.
- 실제로 켜려면 애드센스 계정과 승인, 광고 단위 번호가 필요해요. 그건 사이트 주인이 직접 해요.

## 게임 상자 안에서
이미 게임 상자에 들어 있어요(`games/games.js`의 카드, 백업 키 `bounce-brigade:v1`·`bounce-brigade:v1:retired-free`, `games/sw.js`의 오프라인 목록, CI의 `npm test`). 고친 뒤에는 `node tools/build.js`가 `index.html`을 만들고 오프라인 캐시 이름도 맞춰요(`games/tools/stamp-sw.js`).


## Varied first-round journey (2026-12-19)
Fresh journeys now start with an I1 key: the lower three rows still break in one hit, while the upper two rows introduce six shield beetles, six two-hit slow golems and four extra exploding bugs (nine in the upper rows total) alongside the original stars, bomb cells, crates and slimes. The layout is deterministic and consumes no additional random numbers. The second round and all later rounds still use the same T keys and rules. Old T saves and BB1 replay codes retain their original opening exactly; I1 saves/replays resume without conversion. Daily, weekly, free and old-key modes are unchanged.

## Measured first-land progression (2026-12-19)
New journeys use A1 through A10. They keep the I1 varied board and the current early rounds, but introduce the first two-wall rounds gradually: monster HP in stages 6, 7 and 8 is 55%, 70% and 85% of legacy T HP; stage 9 is the normal curve. The first boss has 65% of legacy maximum HP, with the same attacks, collision box and helpers. From stage 11 every journey returns to the unchanged T rules. Rewards, shop prices and already earned progress are unchanged. Active I/T journeys resume with their original rules rather than silently being upgraded; A keys and share codes identify the new balance explicitly.

Evidence is exploratory, not a real-player retention result: `node tools/balance-audit.js --seeds 4 --stages 10 --profiles single,novice,casual --routes old,balanced` compares the same deterministic player seeds. For the four-lookahead casual bot, median stage-6 shots fell 37 to 21 while stage-5 remained 13. Novice stage-6 clears improved from 3/4 to 4/4; the first boss remains a challenge (casual 1/4 to 2/4). The single profile chooses rough aimed directions without simulating outcomes; the novice/casual profiles compare 2/4 aims and are not equivalent to a human player.

## Balance audit follows the current journey (2026-12-24)
`npm run sim:balance` (tools/balance-audit.js) now audits the journey a new player starts today by default: picture walls, every brick, party balls, and the next stage taken from the save module exactly as in the game. `--routes old,balanced` repeats the I/T and A comparison above; players meet those routes only in older saved runs. On the current route with `--seeds 4 --stages 12`, the novice, casual and strong bots clear every stage through 12, including the stage-10 boss, and the no-lookahead single profile clears the boss in the one run that reaches it. These are bot checks, not human results, so no numbers were changed.


## 무거운 그림 벽 고르게 하기 (2026-12-25)
여정 7, 14, 16, 19, 29, 36, 38, 42, 52 …스테이지(성, 로켓, 유령, 부엉이처럼 돌덩이가 많은 그림)는 앞뒤 그림보다 깰 체력이 2~3배 많아서, 봇의 여정이 거의 이 판들에서 끝났어요. 새 키 앞글자 `8`은 `7`(모든 벽돌)과 같은 규칙에, 그 스테이지 말랑이 72마리 몫을 넘는 체력을 30%만 남겨요(`engine.js`의 `EVEN`). 그림, 몬스터 종류와 자리, 두목 판, 오늘/이번 주 원정은 그대로예요. 하던 스테이지와 예전 코드(`7`, `6`)는 예전 벽 그대로 열리고, 다음 스테이지부터 `8`로 이어져요. 봇(대충 쏘기)의 여정 끝은 예전에 29·38·52에 몰렸다가 이제 고르게 퍼져요. 사람이 잰 값은 아니에요.
