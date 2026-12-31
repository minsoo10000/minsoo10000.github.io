# 작은 게임 상자 (/games/)

브라우저에서 바로 하는 작은 게임 모음. 서버, 외부 라이브러리, CDN, 외부 폰트 없이 표준 웹 기능만 씁니다.
목표: 2040년에도 지금 파일 그대로 열리고, 저장 기록이 깨지지 않는 것.

## 구조

| 경로 | 내용 |
|---|---|
| `index.html` | 게임 고르기 화면(게임마다 그림이 있는 큰 카드와 플레이 버튼, 맨 위 이어서 하기 카드, 오늘의 도전, 게임이 6개 이상이면 분류, 10개 이상이면 검색), 모든 게임 기록 백업·되살리기 |
| `hub/` | 첫 화면 전용: `i18n.js`(한국어/영어 문구, 언어 고르기), `art.js`(카드 그림), `stamps.js`(게임 상자 수첩 도장과 칭호, 첫 화면 저장 키), 테스트(`npm test`, `npm run test:ui`) |
| `season.js` | 모든 게임이 같이 쓰는 계절 달력: `GameSeason.current()` → 지금 계절이나 축제 주간 (서버 없이 날짜로만, 매년 반복) |
| `games.js` | 첫 화면에 나오는 게임 목록. **새 게임은 여기 항목 하나만 추가**하면 카드·최고 기록·백업에 들어갑니다(항목 형식은 파일 맨 위 설명) |
| `music.js` | 모든 게임이 같이 쓰는 배경 음악. 코드로 만든 곡이고 게임마다 하나씩(THEMES). `GameMusic.start(곡)`, `mood(분위기)`, `sound(게임 소리)`, `set(음악 켜기)`. 켜짐 여부는 `gamebox:music`에 저장, 크레이지게임즈 빌드에는 페이지 안에 들어감 |
| `sw.js` | 오프라인용 서비스 워커. `/games/` 안의 같은 사이트 요청만 다룸 |
| `manifest.webmanifest`, `icons/` | 홈 화면에 추가(설치)용 |
| `tower-defense/` | 등불 정원. `index.html`은 `src/`를 합친 빌드 결과 한 파일 |
| `idle-adventure/` | 모닥불 원정대(방치형 모험). `index.html`은 `src/`를 합친 빌드 결과 한 파일, 테스트는 `npm test` |
| `auto-battle/` | 내가 모닥불(자동 전투, 옛 이름 모닥불 지킴이). `index.html`은 `src/`를 합친 빌드 결과 한 파일, 테스트는 `npm test` |
| `bounce-brigade/` | 통통 원정대(공 튕기기 원정, 80단계). `index.html`은 `src/`를 합친 빌드 결과 한 파일, 테스트는 `npm test` |
| `skiffstamp/` | 달빛 우편선(톡 잡고 날아가는 우편 비행). 빌드 없이 ES 모듈 파일들을 그대로 씀, 자기 서비스 워커 `skiffstamp/sw.js`, 테스트는 `npm test` |
| `night-stall/` | 야시장 한 바퀴(야시장 요리·손님 맞이). `index.html`은 `src/`를 합친 빌드 결과 한 파일(빌드가 `hub/night-status.js`도 만듦), 테스트는 `npm test` |
| `hub/status.js`, `hub/night-status.js` | 첫 화면의 "이어서 하기" 카드가 각 게임 저장을 읽는 도우미(`night-status.js`는 야시장 빌드가 만드는 파일이라 손으로 고치지 않음) |
| `gift.js` | 모든 게임이 같이 쓰는 매일 선물(7일 도장). 각 게임 빌드가 페이지 안에 넣음 |
| `hold.js` | 구매 단추를 길게 누르면 계속 사는 도우미(`GameHold.list(목록, 속성)`). 내가 모닥불 야영지와 통통 원정대 상점 빌드가 페이지 안에 넣음 |
| `ads-config.js`, `game-ads.js` | 광고(기본은 꺼짐). 쉬는 화면에서만, 플레이 중에는 없음 |
| `3d/` | 3D 그림 공용 파일(아래 "3D 그림") |
| `crazygames/` | 크레이지게임즈 올리기용 한 파일 빌드 도구(아래 "크레이지게임즈 빌드") |
| `tools/stamp-sw.js` | 오프라인 캐시 이름을 캐시하는 파일들의 지문으로 맞춤(아래 "새 버전 올리는 순서") |
| `tests/` | 여러 게임에 걸친 테스트(배경 음악, 매일 선물, 브라우저 확인) |

주사위 던전은 별도 저장소(`minsoo10000/dice-dungeon`, `/dice-dungeon/`)에 있고, 같은 사이트라 허브 백업에 함께 들어갑니다.

## 3D 그림 (3d/)

- 일곱 게임의 그림은 WebGL 2로 그린 3D입니다. 규칙, 저장, 터치, 글자는 예전 그대로이고 3D는 그 아래에 그림만 그립니다.
- `3d/src/kernel.js`가 원본이고 `3d/tools/build.js`가 three.js(MIT, `3d/LICENSE-three.txt`)의 필요한 부분과 묶어 `3d/g3d.js`를 만듭니다. `3d/load.js`는 불러오기, `3d/props.js`는 나무·불꽃 같은 공용 소품입니다. 모델과 무늬는 모두 코드로 직접 만들어 외부 소재가 없습니다.
- `3d/g3d.js`는 화면을 쓸 수 있게 된 뒤에 따로 불러옵니다. CrazyGames 빌드에는 페이지 안에 들어갑니다.
- 카메라는 고정이고 화면 흔들림이 없습니다. 느리면 해상도와 그림자를 줄이고, 그래도 느리거나 WebGL 2·그래픽 칩이 없으면 예전 2D 그림으로 돌아갑니다.
- 주소 끝 `?flat`은 2D, `?3d=1`은 3D를 강제합니다. 확인은 `node games/tests/3d.browser.cjs [게임 이름]`과 `node games/tower-defense/tests/garden3d.browser.cjs`입니다.
- 주사위 던전은 다른 저장소라 `3d/` 파일의 사본을 씁니다. 이 폴더를 고치면 그쪽에도 복사하세요.

## 백업, 수첩, 계절

- 첫 화면의 백업 파일에는 `games.js`의 모든 `keys`와 첫 화면 기록(`games-box:*`, `gamebox:lang`)이 들어갑니다. 게임이 새 저장 키를 쓰면 `games.js`의 `keys`와 `hub/box.test.js`의 `KNOWN_SAVE_KEYS`에 같이 넣으세요. 빠지면 테스트가 실패합니다.
- 백업한 지 30일이 지나면(한 번도 안 했으면 기록이 생긴 지 30일 뒤) 첫 화면에 알림이 뜹니다. "나중에"는 7일 동안 조용히 합니다.
- 게임 상자 수첩: `hub/stamps.js`에 도장이 한 줄씩 있습니다. 각 게임의 저장 기록을 읽어서 찍히고, 한 번 찍히면 `games-box:stamps`에 날짜와 함께 남습니다. 도장 id는 바꾸거나 다시 쓰지 마세요.
- 계절: 게임에서 쓰려면 `<script src="../season.js"></script>`를 넣고 `var s = window.GameSeason && GameSeason.current();`처럼 파일이 없어도 돌아가게 쓰세요. `key`(예: `winter-2026`)로 계절별 기록을 나누고, `modifier`는 제안일 뿐이라 써도 되고 안 써도 됩니다.

## 한국어 / 영어

- 언어는 `localStorage`의 `gamebox:lang`(`ko` 또는 `en`)에 저장되고, 첫 화면·각 게임·루트 사이트가 같이 씁니다. 저장된 값이 없으면 브라우저 언어가 한국어면 `ko`, 아니면 `en`.
- 새 게임을 `games.js`에 넣을 때 `en`(영어 이름)과 `tagEn`(영어 한 줄)을 같이 넣으세요. 빠지면 `hub/i18n.test.js`가 실패합니다.
- `best()`가 새 모양의 기록 문구(예: "최고 N층" 말고 다른 것)를 돌려주면 `hub/i18n.js`의 `RECORDS`에 영어 줄을 하나 추가하거나, 그 게임에 `bestEn(read)`를 주세요.

## 작업 안내 (고치고 올리기 전)

### 화면을 고칠 때: Impeccable 점검

- 화면(배치, 글자, 색, 단추)을 바꾸면 [Impeccable](https://github.com/pbakaus/impeccable) 기준으로도 점검합니다. 글씨 대비 4.5 이상(큰 글씨 3 이상), 글씨 11px 이상, 누르는 곳 44px 안팎, 넘치거나 잘리는 글자 없음, 카드 한쪽만 굵은 줄이나 글자로 된 그림 단추 피하기, 으뜸 단추는 화면에 하나.
- 도구는 **저장소 밖**에 설치하고 사용 정보 전송을 끄고 돌립니다. 도구 파일, 훅, 설정은 저장소에 넣지 않습니다.

      npm install --prefix ~/impeccable impeccable
      DO_NOT_TRACK=1 IMPECCABLE_OFFLINE=1 ~/impeccable/node_modules/.bin/impeccable detect games/<게임>/src/style.css

- 파일 검사만으로는 글씨 크기와 대비를 다 보지 못합니다. 폰 세로(402×874, 320×568), 폰 가로, PC 크기로 화면을 띄워 눈으로도 봅니다.
- 도구가 짚은 것을 모두 고치지는 않습니다. 각 게임의 분위기와 그림이 먼저이고, 게임끼리 닮게 만들지 않습니다. 색감이나 구성이 크게 바뀌는 일은 전후 화면을 먼저 보여 주고 정합니다.

### 올리기 전: 검사를 직접 돌리기

GitHub의 자동 검사만 믿지 않고, 올리거나 병합하기 전에 아래를 직접 돌려 **모두 통과한 것만** 올립니다. main이 그사이 바뀌었으면 합친 뒤 다시 돌립니다. 돌리지 못한 검사가 있으면 무엇을 왜 못 돌렸는지 PR에 적습니다. 테스트를 건너뛰거나 끄지 않습니다.

저장소 맨 위 폴더에서 돌립니다. 타입 검사는 따로 없습니다.

1. 고친 게임을 빌드합니다. 달빛 우편선은 빌드가 없어 `node games/tools/stamp-sw.js`만 돌립니다.

       (cd games/<게임> && node tools/build.js)

2. 설치 없이 도는 검사입니다. 고친 게임만이 아니라 모두 돌립니다. 게임끼리 따로라 함께 돌려도 됩니다.

       for g in tower-defense idle-adventure auto-battle bounce-brigade skiffstamp night-stall hub; do (cd games/$g && npm test) || echo "실패: $g"; done
       (cd games && node tests/music.test.js && node tests/gift.test.js && node crazygames/cg-core.test.js)
       (cd games/night-stall && npm run test:pacing)
       node .github/scripts/check-site-i18n.mjs

   `test:pacing`은 몇 분 걸립니다.
3. 패키지나 브라우저가 필요한 검사(ESLint, `test:ui`, `games/tools/run-browser-tests.js`)는 `.github/workflows/games-tests.yml`에 적힌 명령 그대로 돌립니다. 그 환경이 없으면 PR의 자동 검사가 모두 통과한 뒤에 병합합니다.

## 새 버전 올리는 순서

1. 게임의 `src/` 수정 → 그 게임 폴더에서 `node tools/build.js` (달빛 우편선은 빌드 없음). `index.html`을 직접 고치지 마세요: `npm test`가 `src/`와 다르면 실패합니다(`--check` 또는 빌드 비교 테스트).
2. 그 게임 폴더에서 `npm test` (패키지 없이 돌아감). 첫 화면은 `hub/`에서 `npm test`.
3. 오프라인 캐시 이름: 각 게임의 빌드가 `tools/stamp-sw.js`를 돌려 `sw.js`의 `VERSION`(그리고 `skiffstamp/sw.js`의 `CACHE`)을 캐시 파일들의 지문으로 바꿉니다. 빌드 없이 공용 파일(`music.js`, `games.js`, 달빛 우편선 파일 등)을 고쳤다면 `node games/tools/stamp-sw.js`를 직접 돌리세요. 잊으면 `hub/`의 `npm test`(CI)가 실패합니다. 손으로 날짜를 올릴 필요는 없습니다.
4. 저장 형식을 바꿨다면 그 게임의 저장 파일(`src/save.js` 등)에서 버전을 올리고 옛 저장을 옮기는 단계를 추가, 옛 저장 예시(`tests/fixtures/` 등)로 테스트. 옛 기록은 버리지 말고 옮기세요.
5. (등불 정원) 오늘의 도전 규칙(`dailyRule`, 끝없는 웨이브, 전투 수치)을 바꾸면 예전 공유 코드가 검증에 실패합니다. 바꿔야 한다면 코드 앞머리를 `LG2`로 올리고 `LG1` 코드는 "예전 버전 기록"으로 안내하세요. 테스트가 이 경우를 잡습니다.

## GitHub Pages가 아닌 곳으로 옮길 때

모든 경로가 상대 경로라 `/games/` 폴더를 통째로 어떤 정적 호스팅(Cloudflare Pages, Netlify, 개인 서버, itch.io 업로드 등)에 올려도 됩니다.
바뀌는 것은 두 가지뿐입니다.

- 주사위 던전 링크(`games.js`의 `/dice-dungeon/`)는 그 게임을 어디에 두는지에 맞게 고쳐야 합니다.
- 브라우저 저장소는 사이트 주소마다 따로라서, 주소가 바뀌면 기록이 자동으로 따라가지 않습니다. 옛 주소에서 "모든 게임 기록 백업" → 새 주소에서 "백업에서 되살리기"로 옮깁니다.

등불 정원, 모닥불 원정대, 내가 모닥불, 통통 원정대, 야시장 한 바퀴의 `index.html`은 한 파일로 완결이라 내려받아 파일로 열어도 플레이됩니다(오프라인 캐시·설치 기능만 빠짐). 달빛 우편선은 ES 모듈 여러 파일이라 `file://`로는 브라우저가 막습니다. 웹 서버로 열거나(예: `games/`에서 `python3 -m http.server`) 크레이지게임즈 빌드(한 파일)를 쓰세요.

## 테스트와 CI

- GitHub Actions 설정은 저장소의 `.github/workflows/games-tests.yml` 하나뿐입니다. `games/` 안이 바뀔 때와 한 달에 한 번 돌고, 배포는 하지 않습니다. 새 게임이나 새 테스트 명령을 넣으면 여기에 한 줄 추가하세요.
- 각 게임의 `npm test`와 `hub/`의 `npm test`, `node tests/music.test.js`, `node tests/gift.test.js`, `node crazygames/cg-core.test.js`는 패키지 없이 돌아갑니다.
- `lint` 작업은 선언하지 않은 이름이나 절대 실행되지 않는 코드처럼 실행해야만 드러나는 실수를 잡습니다(`npx --yes eslint@10.16.0 -c games/tools/eslint.config.mjs games`). 모양 규칙은 없습니다. 게임 파일끼리 나눠 쓰는 새 전역 이름은 그 설정의 `shared`에 적으세요.
- 실제 브라우저 테스트(`*.browser.cjs`, `*-browser.cjs`)는 `tools/run-browser-tests.js`가 찾아서 돌립니다. CI의 `e2e` 작업이 PR마다 크로미움과 웹킷에서 여덟 묶음으로 나눠 돌리므로, 새 파일은 이름만 맞추면 저절로 들어갑니다. 직접 돌리려면 Playwright를 저장소 밖 폴더에 설치하고 `NODE_PATH=<폴더>/node_modules node games/tools/run-browser-tests.js [경로 일부 ...]`를 쓰세요. 스크린샷은 시스템 임시 폴더에 남습니다.
- 지금 실패하는 파일은 이유와 함께 `tests/browser-tests.json`의 `quarantine`에 있고 CI가 건너뜁니다(`--quarantined`로 돌림). 대부분 화면이나 규칙이 바뀐 뒤 고치지 않은 낡은 테스트입니다. 하나를 고치면 목록에서 지우세요. `seconds`는 묶음 길이를 맞추는 데만 쓰는 걸린 시간이고, 없어도 됩니다.
- CI의 웹킷이 진짜 3D 그림을 시간 안에 못 그리는 파일은 같은 곳의 `chromiumOnly`에 있고, 크로미움에서만 돕니다. 두 브라우저로 돌리려면 `BROWSERS=chromium,webkit`을 줍니다.

## 크레이지게임즈 빌드

- 각 게임 폴더에서 `node tools/build.js --crazygames` → `games/crazygames/dist/<게임>/index.html` (이 폴더는 `.gitignore`라 커밋되지 않음). 다른 곳에 쓰려면 `--out=<폴더>`.
- 광고·저장은 `crazygames/cg-core.js`가 크레이지게임즈 SDK로 바꿔 주고, `crazygames/cg-build.js`가 AdSense, `../` 경로, 게임 상자 링크가 남아 있으면 빌드를 멈춥니다.
