# 등불 정원 (Lantern Garden)

밤의 정원 타워 디펜스. 모바일 세로 화면 우선, 데스크톱도 지원. 빌드 결과 `index.html` 한 파일로 동작합니다 (하위 경로에서도 동작, 상대 경로만 사용).

- 소스: `src/engine.js`(규칙·데이터, 결정적 시뮬레이션), `src/render.js`(캔버스 그림), `src/audio.js`(효과음, 기본 꺼짐), `src/ui.js`(화면), `src/style.css`, `src/index.template.html`
- 빌드: `node tools/build.js` → `index.html`
- 테스트: `npm test` (규칙·저장·공유 코드·빌드 일치, 패키지 필요 없음), 화면·오프라인 테스트 `npm run test:ui` (puppeteer-core + @sparticuz/chromium 또는 CHROME_PATH 필요)
- 밸런스: `node tools/sim.js` (봇 플레이), `node tools/sim.js --endless`
- 저장: localStorage `lantern-garden:v1`(진행, 안에 `schema` 번호), `lantern-garden:v1:run`(진행 중 판). 키 이름은 바꾸지 않고, 형식 변경은 `src/save.js`의 `MIGRATIONS`로만 합니다. 설정 → 기록 백업에서 파일/글자로 내보내고 가져옵니다.
- 오늘의 도전: 날짜(기기 기준 달력 날짜)만으로 지도·등불 4종·규칙이 정해져 같은 날에는 모두 같은 판입니다. 플레이 중 행동(틱, 설치/강화/판매/조준/웨이브 호출)을 기록해 `LG1-날짜-점수-행동-체크` 코드를 만들고, 받은 쪽은 같은 판을 처음부터 다시 돌려 점수를 확인합니다(`#v=코드` 링크). 나중에 온라인 순위표를 붙일 때 서버는 이 코드를 같은 방식으로 다시 돌려 검증하면 됩니다.
