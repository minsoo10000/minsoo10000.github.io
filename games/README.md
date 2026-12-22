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
| `ci/games-tests.yml` | GitHub Actions 테스트 설정 (켜려면 `.github/workflows/`로 복사) |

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

## 새 버전 올리는 순서

1. `tower-defense/src/` 수정 → `node tools/build.js`
2. `npm test` (패키지 없이 돌아감), 가능하면 `npm run test:ui`
3. `sw.js`의 `VERSION` 날짜 올리기 (안 올리면 오프라인 사용자는 옛 파일을 계속 씀)
4. 저장 형식을 바꿨다면 `src/save.js`의 `SCHEMA`를 올리고 `MIGRATIONS`에 한 단계 추가, `tests/fixtures/`의 옛 저장으로 테스트
5. 오늘의 도전 규칙(`dailyRule`, 끝없는 웨이브, 전투 수치)을 바꾸면 예전 공유 코드가 검증에 실패합니다. 바꿔야 한다면 코드 앞머리를 `LG2`로 올리고 `LG1` 코드는 "예전 버전 기록"으로 안내하세요. 테스트가 이 경우를 잡습니다.

## GitHub Pages가 아닌 곳으로 옮길 때

모든 경로가 상대 경로라 `/games/` 폴더를 통째로 어떤 정적 호스팅(Cloudflare Pages, Netlify, 개인 서버, itch.io 업로드 등)에 올려도 됩니다.
바뀌는 것은 두 가지뿐입니다.

- 주사위 던전 링크(`games.js`의 `/dice-dungeon/`)는 그 게임을 어디에 두는지에 맞게 고쳐야 합니다.
- 브라우저 저장소는 사이트 주소마다 따로라서, 주소가 바뀌면 기록이 자동으로 따라가지 않습니다. 옛 주소에서 "모든 게임 기록 백업" → 새 주소에서 "백업에서 되살리기"로 옮깁니다.

각 게임 `index.html`은 한 파일로 완결이라 내려받아 파일로 열어도 플레이됩니다(오프라인 캐시·설치 기능만 빠짐).
