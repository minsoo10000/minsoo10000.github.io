# 모닥불 원정대 (Campfire Company)

작은 게임 상자에 넣을 방치형 모험 게임. 동료를 모아 원정대를 꾸리면 원정대가 혼자 단계를 넘어가며 싸우고, 앱을 닫아 둔 동안에도 모험이 이어진다. 한 파일(index.html), 바깥 라이브러리 없음, 아이폰 사파리 세로 화면 기준. 한국어와 영어.

## 첫 화면
- 처음 오면 밤하늘 아래 모닥불 둘레에 앉은 원정대와 큰 "출발!" 버튼 하나. 한 번 누르면 바로 시작.
- 놀이 화면: 위에 단계(예: 4-7)와 금화·불씨·별빛, 가운데 고정된 옆모습 전투, 아래 큰 버튼 하나("모두 키우기"), 그 아래 둥근 아이콘 6개(원정대·가방·지도·야영지·귀환·도감). 할 일이 있으면 아이콘에 점.
- 따뜻한 색, 둥근 모양, 천천히 숨 쉬는 버튼. 움직임 줄이기(설정 또는 기기 설정)를 켜면 움직임이 멈춘다.
- 가끔 황금 불씨가 떠오른다. 누르면 30초 동안 금화 두 배. 놓쳐도 손해 없음.

## 단계와 지역
- 지역 10곳 × 10단계(1-1 … 10-10). 10번째 단계는 보스.
- 101–1000은 아홉 대원정(각 100단계). 원정마다 다른 적 조합·전투 규칙이 있으며 10단계마다 보스, 1000단계에 첫 불꽃 수호자. 이후 끝없는 별길이 이어진다. 기존 절대 단계 진행·장비 등급·1000 초과 저장은 보존된다.
- 전설 위 장비는 신화(201단계), 태고(501), 천상(801). 새 확률을 더하지 않고 기존 전설 1회 추첨 구간만 분배한다. 분배는 전설:신화:태고:천상 기준 201 이전 100:0:0:0, 201부터 65:35:0:0, 501부터 40:35:25:0, 801부터 25:30:25:20. 같은 단계 기본 배율은 3/3.8/4.8/6, 판매 불씨는 3/6/10/16. 지도 내 장비 도감에 현재 행운을 적용한 실제 확률과 판매·수치 상한을 표시한다.
- 기존 30일 봇 기록은 아래에 역사적 기준으로 남겨 두었다. 1000단계 전체 플레이 시간이나 실제 이용자 유지율을 검증한 수치는 아니다.
- 지면 한 단계 아래에서 6번 이긴 뒤 다시 도전. 맨 끝 단계에서 막히면 "필요한 힘" 막대와 할 일(키우기, 귀환)을 보여 준다.

## 끝없는 성장 (상한 없음)
- 동료 레벨, 야영지 강화, 단계, 금화·불씨·별빛 모두 상한 없음. 아주 큰 값도 안전하게 계산(±1e300에서 멈춤, NaN·Infinity 없음).
- 5레벨마다 능력 도약, 25레벨마다 기술 강화, 50레벨마다 고유 능력 1.5배. 외형도 5·10·25·50·100레벨에 바뀐다(목도리 색, 배지, 망토, 왕관, 빛 고리).
- 야영지 강화는 끝없이 오르고 5단계마다 크게 뛴다.
- 큰 숫자: 한국어 만·억·조·경… 그 뒤 지수 표기, 영어 K·M·B·T… 그 뒤 지수 표기.

## 별 (동료 등급)
- 동료마다 별이 있고 초상화·카드·도감·교체 목록·전투 화면 머리 위에 바로 보인다. 다섯 개까지는 ★★★, 그 위는 색 별과 숫자(★6 분홍, ★10 하늘, ★20 보라, ★50 무지개).
- 별 한계는 가장 깊이 간 단계에 따라 오른다: 처음 3, 20단계마다 하나 더, 끝 없음.
- 처음 가는 보스를 이기면 원정대 모두 별 +1, 이미 이긴 보스를 다시 이기면 가장 낮은 동료 +1 (한계까지).
- 나중에 만나는 동료는 그때의 별 한계로 온다(처음 동료 1★, 100단계 즈음 8★). 지금까지 가장 높은 별이 나오면 빛줄기와 함께 큰 등장 화면.
- 귀환하면 쉬던 동료도 한계보다 둘 아래까지 따라잡는다. 별 하나마다 능력 ×1.12(4★까지는 기존 등급 배율).
- 뽑기·유료 없음. 별은 놀이로만 오른다. 예전 저장은 그때까지 간 단계에 맞는 별로 옮겨진다.

## 동료의 개성 (2.1)
- 동료 20명이 저마다 고유 기술을 하나씩 가진다. 같은 종류가 없다. 예: 보리 방벽(모두 받는 피해 절반), 무쇠 닻(적을 끌어당기고 받은 피해 되돌림), 바위 땅울림(모든 적 기절), 노을 저녁빛(표식 단 적이 더 아픔), 파도 밀물(그동안 금화 더), 반디 반딧불(그동안 모두 치명타), 구름 순풍(모두 빨라짐), 단비 단비(쓰러진 동료 일으킴).
- 별이 오르면 기술 등급이 오른다: 3★ Ⅱ, 5★ Ⅲ, 8★ Ⅳ, 그 뒤 4★마다 하나씩, 끝 없음. 등급마다 횟수·시간·위력이 눈에 보이게 커진다(숫자는 동료 화면에 나오고, 다음 등급 값도 미리 보인다).
- 성격 한 줄: 카드, 동료 화면, 합류 화면에 나온다.
- 단짝 10쌍: 둘이 함께 원정대에 있으면 보너스(예: 보리·도토리 모든 능력 +6%, 모래·파도 금화 +20%). 동료 화면에 단짝과 켜짐/꺼짐이 보인다.
- 생김새: 동료마다 다른 머리 장식(투구, 도토리 모자, 깃털, 뿔, 혜성, 구름…)과 체격(바위는 크고 별똥은 작다).
- 전투: 기술을 쓰면 머리 위에 기술 이름과 등급이 동료 색으로 뜨고, 기술마다 다른 연출(방어막, 낙하 별, 물결, 땅울림 고리, 기절한 적 위 z z, 표식 빛, 끌어당김 고리, 반딧불·바람·새싹 효과). 화면은 흔들리지 않고, 차분한 화면 설정에서는 계속 움직이는 효과를 끈다.

## 합체와 한 번에 키우기 (2.7)
- **모두 키우기** 한 번으로 좋은 장비 갈아입기 → 각성 → 캠프 → 레벨을 모두 한다(engine `care`). 설정에서 장비·각성·캠프를 하나씩 뺄 수 있다. 캠프는 교관 → 종류마다 1레벨 → 다섯째 자리 → 가장 싼 것 순서.
- **합체**: 단짝 10쌍이 저마다 새 동료가 된다(`data.js` MIXES). 조건은 두 동료 각자의 인연(함께 넘은 단계)과 둘 중 아무의 추억 조각. 둘은 그대로 남고, 새 동료는 둘 중 높은 레벨과 별 +1로 와서 자리와 장비를 물려받는다. 힘 ×1.6, 혼자서 단짝 효과. 첫 합체(보리+도토)는 25단계를 함께 넘으면 된다(봇 기준 8분쯤).
- 합체 동료의 기술은 전투 방식을 바꾼다: 참나무 성벽(막은 만큼 터뜨림), 보물선(맞은 적마다 금화), 첫 햇살 신호(모두 함께 치명타), 앙코르(모두 기술 한 번 더), 멈춘 밤하늘(시간 정지), 작은 태양(매초 화상), 거인(커져서 모두 후려침), 산사태(묶고 두 배 피해), 무지개(아무도 안 쓰러짐), 세 그림자(분신 둘). 그림은 `mix-fx.js`, 소리는 동료마다 다른 여섯 음.
- 합체에 쓸 조각은 한 번에 각성할 때 쓰지 않는다. 기술 합성은 합체 동료를 재료나 대상으로 쓰지 않는다. 동료 20명 수와 기록은 그대로 센다.
- 동료 화면: ×1·×10·최대, 가장 센 편성, 쉬는 동료 바로 넣기. 가방: 끼기 한 번이면 가장 잘 맞는 동료에게. 큰 화면과 키 큰 폰에는 원정대 줄이 있어 누르면 바로 그 동료가 열린다.

## 창 닫기 (2.1.1)
- 모든 창 위쪽 오른쪽에 ✕가 있고, 창을 아래로 내려도 그 자리에 붙어 있다. 창 바깥 어두운 곳 누르기, Escape, 휴대폰 뒤로 가기로도 닫힌다(동료·장비 창은 동료 목록으로 돌아간다).
- 창 높이는 vh가 아니라 지금 보이는 화면 기준이라 아이폰 Safari 주소창이 있어도 창 윗부분이 화면 밖으로 밀리지 않는다.

## 귀환 (별빛) — 2.2에서 꼭 필요하고 보람 있게
- 18단계(2-8)부터 원정대를 집으로 보낼 수 있다. 첫 긴 벽(2-10 보스)에 막혔을 때 이미 할 수 있는 일이 있도록, 벽보다 두 단계 앞에서 열린다(단추만 쓰는 봇: 2-10을 넘는 때가 149분 → 86~115분). 레벨·금화·이번 원정 단계는 처음부터, 동료·장비·야영지·불씨·기록·별·인연·의상은 그대로. 두 번 눌러 확인.
- 보스마다 벽: 10·20·30… 단계부터 적이 ×5.5 단단해진다. 레벨만으로는 넘기 어렵고, 귀환 한 번이 약 ×3.4 강하게 만들어 벽 하나를 넘게 한다.
- 별빛: 별빛 1당 영원한 힘 +25%(곱이 아니라 1+0.25×별빛). 얻는 별빛은 이번 원정 단계에 따라 늘어난다(18~20단계 3, 그 뒤 단계마다 ×1.13).
- 귀환 창은 "지금 돌아가면 모두 ×N 강해져요"와 영원한 힘 ×a → ×b, 다음 귀환 선물을 보여 준다. 막힌 단계 막대에도 "귀환하면 ×N".
- 기억의 길: 한 번이라도 귀환했으면 지금까지 가장 깊이 간 단계의 60%까지는 한 단계에 적 한 무리만 나와 빠르게 지나간다.
- 별빛으로만 여는 것: 귀환할 때마다 지역 하나의 밤 모습(걷는 순서대로 10곳, 설정에서 끌 수 있음), 귀환 2·4·6·8·12·20번에 의상 6벌(동료 화면에서 아무 동료에게나 입힘).
- 2.1 저장은 벽이 생겨도 지금 단계를 그대로 넘을 수 있게 별빛이 올라간 상태로 옮겨진다(저장 형식 3).

## 자동 켜짐 표시 (2.2)
- 자동 진행이 켜져 있으면 전투 화면 왼쪽 위 "자동 진행" 칩과 지도의 자동 버튼, 교관 자동 성장 버튼 테두리에 빛이 돈다(움직임 줄이기에선 멈춘 빛). 칩을 누르면 켜고 끈다.

## 이번 주 규칙 (2.2)
- 날짜만으로 정해지는 한 주 규칙(월요일 시작, 서버 없음). 같은 주에는 모두 같은 규칙. 8가지가 8주마다 한 번씩 섞인 순서로 돈다: 황금(금화 +30%), 보물(상자 두 배), 산들바람(20% 빠르게), 별빛(귀환 별빛 +30%), 거인 사냥(보스 체력 -25%), 모닥불(쉬는 동안 전속력 +4시간), 불꽃(기술 피해 +30%), 우정(인연 두 배).
- 타이틀 화면과 지도에 이번 주 규칙과 남은 날을 보여 준다.

## 계절 원정 (2.2)
- 석 달마다(겨울 12~2월, 봄 3~5월, 여름 6~8월, 가을 9~11월) 날짜로 정해진 지역 하나에 계절 손님(꽃잎 정령·수박 게·도토리 다람쥐·눈사람 꼬마)과 계절 보스(벚꽃 사슴·소나기 구름·단풍 허수아비·겨울 부엉이)가 나온다. 그 지역에선 금화 +25%, 화면에 계절 빛과 떨어지는 꽃잎·햇살·낙엽·눈.
- 계절 보스를 이기면 그 계절 배지(예: 2026 겨울)를 도감에 남긴다. 한 계절에 하나.
- `../season.js`가 `window.GameSeason`을 주면(문자열, 함수, `.current(date)` 객체 모두 받음) 화면 계절과 이름만 그쪽을 따른다. 규칙(어느 지역, 어떤 적)은 언제나 날짜로 정해서 없어도 똑같이 돈다.

## 인연과 가장 높은 별 (2.2)
- 같이 깬 단계 수로 동료마다 인연이 쌓인다(30, 300, 3000, 그 뒤 세 배씩, 끝 없음). 단계마다 힘 +2%. 1~3단계에 동료마다 짧은 이야기 조각이 열린다(동료 20명 × 3).
- 지금까지 가장 높은 별이 나오면 빛이 번지고 "아무도 닿지 못했던 높이예요"와 날짜가 뜨며 1.4초 쉬었다가 닫을 수 있다(화면 흔들림 없음). 도감 "가장 높은 별"에 날짜와 함께 남는다.
- 처음 시작한 뒤 한 번, 브라우저에 저장을 지워지지 않게 해 달라고 요청한다(navigator.storage.persist).

## 돌아오는 재미 (2.5)
- 큰 보상 카드: 다녀와서 상자를 열면 모아 온 금화가 큰 숫자로 올라가고 빛살이 돈다. 그 아래 나머지 보상이 하나씩.
- 하루 한 번 ×2: 30분 넘게 다녀왔으면 "×2로 받기"(무료, 광고 없음)로 그 상자의 금화와 추억 조각을 한 번 더 받는다. 달력 하루에 한 번. 이미 썼으면 "내일 다시", 짧게 다녀왔으면 "30분 넘게"라고 알려 준다.
- 자라는 캠프 그림(캠프 창 맨 위): 게임을 연 날마다 하루가 쌓인다. 날이 쌓이면 꽃(14송이까지)과 나무(3일마다, 5그루까지, 점점 키가 큼), 동료 4명마다 천막, 모닥불·등불·수레·지갑·의자·안내판 업그레이드가 그림에 보인다. 캠프 Lv = 1 + 캠프 업그레이드 합 + 함께한 날÷3, 끝 없음. 다음에 무엇이 자라는지 한 줄로 알려 준다.
- 동료 모음: 동료 창과 도감에 "동료 모음 a/20 · 반짝이 n" 카드와 막대 두 개.
- 반짝이 동료: 합류할 때 5%, 그 동료 추억 조각이 나올 때 조각마다 1.5%. 몸에 은은한 빛과 반짝임, 초상에 ✦. 힘 ×1.15, 귀환해도 그대로. 나타나면 칭찬 카드(창이 열려 있으면 상자에서 알려 줌). 따로 굴리는 주사위라 나머지 진행은 그대로.

## 폰 점검 2차 (2.5.1)
- 알림은 탭을 가로막지 않는다(눌러도 아래 버튼이 눌림). 창이 열려 있으면 알림이 화면 아래쪽에 떠서 창의 ✕를 가리지 않는다.
- 이름 뒤 조사가 받침에 맞게 바뀐다: "모래가 합류했어요", "새벽이 합류했어요" (이/가, 은/는, 을/를, 과/와).
- 첫 벽(1-10처럼 귀환이 열리기 전의 보스)에서 막히면 "앞 판에서 금화를 모아 키우면 넘어요. 귀환은 2-8까지 가면 열려요", 3분 넘게 막히면 "켜 두거나 쉬다 와도 금화가 쌓여요"로 안내한다. 귀환이 열린 뒤 1분 넘게 막히면 안내가 귀환을 가리키고 아래 귀환 버튼이 금빛으로 숨쉬듯 빛난다(차분 모드·움직임 줄이기에선 멈춤).
- 합류 창의 큰 별 띠가 화면 밖으로 나가지 않는다(전체 너비 버튼 스타일과 이름이 겹쳤던 것).
- 창 맨 위 ✕ 줄이 붙는 위치를 원래 자리와 맞춰서 첫 줄(지도 "자동 전진 켜짐" 버튼)을 덮지 않는다.

## 폰 화면 (2.4.1)
- 키 큰 폰: 전투 그림이 남는 높이만큼 위로 늘어난다(하늘·별·구름이 더 보인다). 땅·원정대·적 위치와 크기는 그대로. 너비 대비 높이 210~500 사이.
- 원정대 등장 걸음은 그림 안쪽(왼쪽 끝 18)에서 시작해 흐려졌다가 나타난다. 다섯 명이 서도 맨 왼쪽 영웅이 잘리지 않는다.
- 알림(첫 안내 포함)은 머리줄과 "자동 진행" 버튼 아래에 뜬다.

## 칭찬과 손맛 (2.4)
- 별 카드: 별이 오르면 전투 화면 아래에 작은 카드가 3초쯤 뜬다. 동료 얼굴, 새 별이 하나씩 켜지고, 새 기술 이름이나 "힘 ×a → ×b" 한 줄. 창을 열지 않고 게임을 멈추지 않는다. 한 번에 넷 이상 오르면 셋만 카드, 나머지는 한 줄. 역대 최고 별은 예전처럼 큰 화면.
- 힘 막대: "모두 키우기"를 누르면 "우리 힘 a → b"가 올라가는 숫자로 뜬다. 막힌 단계 앞에서 힘이 필요한 힘을 넘는 순간 막대가 초록으로 한 번 번지고 "필요한 힘을 넘었어요! ○○에 다시 도전해 볼까요". 필요한 힘은 대략값이라 넘어도 꼭 이기는 건 아니다.
- 금빛 몬스터: 보스가 아닌 적의 약 1%. 세기는 같고 금화 ×10. 금빛으로 빛나고 잡으면 "금화 ×10!"과 금화가 많이 날아간다. 따로 굴리는 주사위라 나머지 전투는 그대로. 20초에 한 번만 알린다.
- 신기록: 한 번이라도 귀환했다면, 이번 원정에서 지난 최고 단계를 넘는 순간 한 번 "신기록!".
- 설정 "칭찬 알림"으로 별 카드·힘 숫자·신기록·금빛 알림을 끌 수 있다(끄면 예전 한 줄 알림). 흔들림·시점 이동 없음, 움직임 줄이기에선 튀어나오는 움직임도 멈춘다.

## 합성과 각성 (2.3)
- 추억 조각: 처음 이긴 보스마다 2개, 다시 이긴 보스는 15%로 1개, 자리 비운 3시간마다 1개, 귀환할 때 3 + (이번 원정 단계 ÷ 10)개. 70%는 지금 원정대 동료에게, 나머지는 가진 동료 아무에게 간다.
- 각성: 같은 동료 조각 3 + 2×(지금 각성)개로 그 동료 힘 ×1.1. 끝 없음. 발밑에 빛이 돈다.
- 합성(동료 화면 → 합성): 아무 동료 조각 3개를 녹여 고른 동료에게 무작위 재능 하나. 재능 8가지(공격·체력·치명타·빠르기·기술 피해·금화·치명 피해·회복), 등급 평범→좋은→희귀→영웅→전설→신화, 그 뒤 신화+1, +2… 끝 없음. 등급마다 값이 (등급+1)×1.3^등급.
- 좋은 재료일수록 좋은 결과: 재료마다 품질 = (별 등급−1) + (가진 재능 등급+1) + 각성×0.5. 평균이 높을수록 한 등급 오를 확률이 30%에서 80% 쪽으로(닿지는 않음) 올라간다. 재료가 가진 재능 종류는 그 종류가 나올 확률을 높인다. 녹이기 전에 등급별 확률과 잘 나올 종류를 보여 준다.
- 이미 재능이 있으면 새 것과 옛 것을 나란히 보고 고른다. 결과는 저장 시각과 합성 횟수로 정해져 새로고침해도 바뀌지 않는다.
- 저장 형식 4. 2.2 저장은 조각·각성·재능이 빈 채로 그대로 옮겨진다.

## 전투 장면 (2.3)
- 원정대가 걸어 들어온다. 전사는 적에게 달려가 베고 돌아오고, 궁수는 화살, 마법사·치유사는 빛 구슬을 쏜다. 피해는 닿는 순간 뜬다.
- 맞은 적은 뒤로 밀리고 찌그러지며, 동료가 맞으면 붉게 번쩍이고 발톱 자국. 치명타는 큰 숫자와 "치명타!", 쓰러진 적은 연기와 함께 금화가 왼쪽 위로 날아간다.
- 기술을 쓰면 위에 초상화와 기술 이름 띠, 무리를 다 잡으면 깡충 뛴다. 위에 무리 점.
- 보스: 화면이 살짝 어두워지고 위에서 내려앉아 먼지와 고리, 이름판이 미끄러져 들어오고 위에 큰 보스 체력 막대.
- 화면 흔들림과 시점 이동 없음. 움직임 줄이기에선 달리기·미끄러짐·발밑 빛이 멈춘다.

## 자리 비운 동안 (멈추지 않음)
- 돌아오면 보물 상자 하나. 누르면 금화가 세어지고 장비·별 소식이 하나씩 튀어나온다.
- 모닥불 시간(기본 8시간, 야영지로 늘어남) 동안은 제 속도, 그 뒤로도 끝없이 느린 속도(37%부터, 등불로 빨라짐)로 계속 모은다.
- 시계가 뒤로 가면 아무것도 주지 않고 기준 시각만 다시 잡는다.

## 언어
- 첫 방문 때 브라우저 언어가 한국어면 한국어, 아니면 영어. 설정과 첫 화면의 KO/EN 버튼으로 바꾸며 `localStorage["gamebox:lang"]`에 기억한다. 영어 제목 Campfire Company.

## 광고 자리 (기본 꺼짐)
- `window.GameAds.breakAt(kind, name)`은 결과 화면에서만 부른다: 보물 상자를 닫을 때(`result`, chest), 처음 이긴 보스 뒤(`next`, boss), 귀환 결과를 닫을 때(`result`, home). `GameAds.slot(el)`은 이 결과 화면에만.
- 설정은 `../ads-config.js`의 `window.GAMEBOX_ADS = { enabled: false, client: "" }`. 파일이 없거나 꺼져 있으면 광고 없음. 첫 몇 분과 3분 간격 안에는 쉬지 않고, 광고 동안 소리와 전투를 멈춘다. 진행을 막는 보상 광고 없음.

## 하지 않는 것
- 뽑기, 유료 재화, 기력, 광고 보상, 연속 접속 벌칙.

## 파일
- src/data.js 동료 20·몬스터·지역 11·조합·야영지·기록 표 (한국어/영어 짝)
- src/i18n.js 글자 표(한국어 ↔ 영어 같은 키), 숫자·시간 표기, 언어 고르기
- src/engine.js 전투(0.1초 틱, 시드 난수), 단계, 성장, 별, 귀환, 장비, 오늘의 던전, 자리 비운 동안
- src/save.js 저장(현재 `idle-adventure:v2`, 이전 `idle-adventure:v1`, schema 4, 이전 형식 자동 이전, 모르는 필드 보존, 이상한 값 정리), 백업
- src/ads.js 광고 자리, src/audio.js 합성 소리, src/render.js 캔버스 그림, src/ui.js 화면
- tools/build.js src를 합쳐 index.html 생성 (`--check`는 최신인지 확인)
- tools/bot.js 진행 속도 봇 (`--hours N` 계속 켜 둔 경우, `--home` 막히면 귀환, `--idle` 하루 세 번 들르는 경우, `--fit` 필요한 힘 곡선 맞추기)
- tests/logic.test.js 규칙·별·귀환·자리 비운 동안·저장, tests/i18n.test.js 두 언어 키 짝·빠진 글자, tests/ads.test.js 광고 꺼짐·시점, tests/extreme.test.js 아주 큰 값, tests/render.test.js 동료 20명 머리 장식·기술 연출을 엄격한 가짜 캔버스로 그려 보기, tests/panels.test.js 모든 창을 열고 ✕·바깥 누르기·Escape·뒤로 가기로 닫아 보기와 375×667·390×844 화면에서 긴 창의 ✕가 화면 안에 있는지 CSS 규칙으로 계산, tests/smoke-ui.js 가짜 화면에서 실제 index.html 돌려 보기

## 명령
```
node tools/build.js
npm test        # build --check, logic, i18n, ads, extreme, render, panels, smoke
node tools/bot.js --hours 30
node tools/bot.js --hours 30 --home
node tools/bot.js --idle
node tools/bot.js --idle --home --days 30
```

## 진행 속도 (봇, 2.5 값)
- `--idle --home --days 30`: 30일에 최고 160단계, 귀환 10번, 반짝이 6/20, 함께한 날 30, 캠프 Lv 68. 봇은 ×2를 쓰지 않는다. 벽은 그대로 귀환이 있어야 넘는다.

### 2.4 값
- 금빛 몬스터 포함 `--idle --home --days 30`: 100단계 약 19일, 30일에 최고 153단계, 귀환 9번. 벽은 그대로 귀환이 있어야 넘는다(2.3의 166과 차이는 봇 진행의 흔들림 범위).

### 2.3 값
- 합성 포함 `--idle --home --days 30`: 귀환 2.3·4.3·5.9·7.9·9.9·11.5·13.3·14.9일(10-9)… 30일에 최고 166단계, 조각 413개, 합성 29번, 가장 높은 재능 등급 4(영웅), 원정대 각성 5~8. 벽은 여전히 귀환이 있어야 넘는다. `--nosyn`이면 합성·각성 없이 2.2와 같다.

### 2.2 값
- 하루 세 번 들르고 막히면 귀환(`--idle --home`): 귀환 2.3일(3-9) → 4.3일(4-9) → 6.3일(5-9) → … → 15.9일(10-9). 8번 귀환 뒤 9번째 원정에서 17.5일째에 100단계를 넘는다. 귀환마다 약 ×3.4, 30일에 별빛 길 59층(귀환 14번). 60일까지 폭주 없이 같은 박자.
- 귀환하지 않으면 21일이 지나도 39단계(40단계 벽 앞)에 머문다.
- 계속 켜 둔 경우 귀환 없이: 20단계 약 3.7시간, 그 뒤 30단계 벽에서 거의 멈춤. 막히면 귀환하면 약 45시간에 100단계(귀환 약 16번).
- 귀환 뒤 예전 단계까지 다시 오는 데: 켜 둔 상태 8~36분, 하루 세 번 들르면 다음 방문 때.


## Return reward correction (2026-12-19)
- Ordinary returns retain their stage-earned starlight. If an unusually deep run is far ahead of current permanent strength, the excess has diminishing returns: unchanged through +200% permanent power, approaching +400% per trip. The budget scales with already-earned starlight, not a global power cap. This stops stage 130 on a first return from awarding 2,068,950 starlight / x517,238.5 at once; the same new trip earns 16 / x5.
- Existing earned starlight, companions, gear, levels, records and save format are not rewritten or confiscated. This correction changes future return rewards only. No automatic reversal is attempted without the previous save.
- The return screen explicitly distinguishes its permanent-stat multiplier from present combat power (levels still restart at 1) and the completed screen labels the total cumulative bonus.


## Skill-choice forge
Select a recipient and two **different other companions** with the same class and current star count. Only one memory copy from each donor is spent; owned companions, equipment, bonds and passive talents are never removed. Preview four active skills: recipient + two donor effective skills, plus a same-class grade bonus. Three-member classes receive a clearly labelled higher-rank variant when no unused same-class skill exists. The final choice replaces the recipient's one active skill and raises that recipient by **exactly one star**. No bench catch-up occurs.

Preview/cancel costs nothing. Pending choices persist, so reloading does not reroll. The active visible game tab owns one origin-wide Web Lock; other tabs can inspect the save but do not progress or write until the active tab hides or closes. All game writes compare the full last-read save with the current stored save before publishing synchronously, including when the active tab hides or leaves. A changed save is adopted rather than overwritten, and the forge always rechecks the exact recipe and cost. Browsers without Web Locks still have the ordinary save path, but the transactional forge is disabled. Old pending passive-talent claims remain claimable. The first launch copies the previous save into the new namespace without deleting the old bytes. Old still-open pages cannot overwrite the new save. Later progress in an old page is not merged back in; use the current version to keep playing. Both per-game and Game Box backup restores accept the old format, but only the new key is written.

Each donor exposes class, stars, copies, effective active name/rank, effect and cooldown; mismatched materials remain inspectable but cannot be selected. Skills remain one equipped active per companion; no additive stacking. Existing native skills are unchanged until a choice is committed.


### Expedition command and scene clarity

- Training stays on the same primary button. A separate retry command reports the actual remaining farm wins and the recommended-power deficit; the recommendation is not a victory guarantee.
- Field notifications use a separate rail, not the damage/health area. Background notices wait while a panel is open. Season bonuses and the actual departure region are named separately.
- Combat labels protect conservative character, health and status bounds. Companion depth rows, contact-only enemy flashes and a landscape desktop stage keep the fight readable. Arrival panels and their follow-up field note identify a companion's current party seat.
- A long no-damage gap is a hint, **not a loss condition**. The map and eligible away summary offer a deliberate step-back with auto-advance turned off. It gives no victory, defeat, boss, stage or reward credit. Slow winning battles remain unchanged.
- `npm run test:audit` runs isolated browser checks; provide `PLAYWRIGHT_MODULE` if Playwright Core is installed outside this checkout. Browser automation is not a physical-phone or controller test.
