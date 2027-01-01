/* 작은 게임 상자 — the list of games on the main screen.
 *
 * To add a game: add ONE entry below (and put the game in its own folder under /games/).
 *   id     unique, letters only; also used to remember "recently played"
 *   name   Korean name shown on the card;  en: English name (optional, also searched)
 *   href   link to the game (relative to /games/, or a full https address)
 *   cat    one category word; the filter chips are made from these
 *   tag    one short line under the name;  tagEn: the same line in English (the hub shows it to English players)
 *   color  card accent colour
 *   icon   small square picture: inline SVG drawn on a 64x64 grid (keep it simple)
 *   keys   localStorage keys the game saves to (the hub backup copies these)
 *   best   optional function(read) → short text like "별 9개"; read(key) returns the parsed JSON or null
 *   today  optional function(read) → { href, text } for the "오늘의 도전" bar
 *   soon   true for a "곧 나와요" placeholder (not clickable)
 *   isNew  optional 'YYYY-MM-DD', the day the game came out: a small "NEW" sticker for NEW_DAYS days after it (see isNewGame)
 * English: the hub (hub/i18n.js) turns best()/today() text like "최고 12단계" into English; a new text shape needs a line in
 * its RECORDS list, or give the game its own bestEn(read). hub/i18n.test.js checks every game has en + tagEn.
 * Order in this list = order on the screen.
 */
'use strict';
(function (root) {
  var onPages = typeof location !== 'undefined' && /github\.io$/.test(location.hostname);
  // Dice Dungeon's adventure: 6 chapters of 8 stages, then an endless tower. chainBest counts the stages cleared in one go.
  // `best` is the floor reached in its older ten-floor runs (now the daily and weekly ones), used when there is no adventure yet.
  function diceStage(p) {
    var n = p ? Math.floor(+p.chainBest) : 0;
    return !(n > 0) ? null : n > 48 ? { tower: n - 48 } : { id: (Math.floor((n - 1) / 8) + 1) + '-' + ((n - 1) % 8 + 1) };
  }
  root.GAMES = [
    {
      id: 'lantern', name: '등불 정원', en: 'Lantern Garden', href: 'tower-defense/index.html',
      cat: '전략', tag: '등불을 뽑고 합쳐서 정원을 지켜요', tagEn: 'Summon, merge and grow lanterns', color: '#ffb347',
      keys: ['gamebox:gift:lantern', 'lantern-garden:v1', 'lantern-garden:v1:run', 'lantern-garden:v1:run:adventure', 'lantern-garden:v1:run:daily', 'lantern-garden:v1:run:weekly'],
      icon: '<rect width="64" height="64" rx="14" fill="#13302f"/><circle cx="32" cy="30" r="22" fill="#ffb347" opacity=".22"/>' +
        '<rect x="22" y="16" width="20" height="28" rx="6" fill="#ffd77a"/><rect x="19" y="12" width="26" height="5" rx="2" fill="#3a2f22"/>' +
        '<rect x="19" y="43" width="26" height="5" rx="2" fill="#3a2f22"/><ellipse cx="32" cy="30" rx="4" ry="7" fill="#fff6d8"/><rect x="30" y="48" width="4" height="8" fill="#3a2f22"/>',
      // the furthest stage reached in the adventure (no cap: chapters go on forever), else the stars of an older save
      best: function (read) {
        var p = read('lantern-garden:v1'), n = 0;
        if (p && +p.bestStage >= 0) return '최고 ' + (Math.floor(+p.bestStage) + 1) + '단계';
        if (p && p.stars) for (var k in p.stars) n += +p.stars[k] || 0;
        return n ? '별 ' + n + '개' : '';
      },
      bestEn: function (read) {
        var p = read('lantern-garden:v1');
        if (p && +p.bestStage >= 0) { var i = Math.floor(+p.bestStage); return 'Best: stage ' + (Math.floor(i / 10) + 1) + '-' + (i % 10 + 1); }
        return '';
      },
      today: function (read) {
        var p = read('lantern-garden:v1'), d = new Date(), day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
        var opened = !!(p && ((+p.bestStage >= 0) || (p.cleared && p.cleared[0]))), rec = p && p.daily && p.daily[day];
        return { href: 'tower-defense/index.html' + (opened ? '#daily' : ''), locked: !opened,
          text: '등불 정원 · ' + (opened ? (rec ? '오늘 최고 웨이브 ' + (+rec.s || 0) : '오늘의 새 지도가 기다려요') : '첫 지도를 지키면 열려요') };
      }
    },
    {
      id: 'dice', name: '주사위 던전', en: 'Dice Dungeon', href: onPages ? '/dice-dungeon/' : 'https://claude.ai/artifact/9SJq6NXarBJqLtfrLbjPhA',
      cat: '로그라이크', tag: '주사위를 굴려 던전 아래로', tagEn: 'Roll the dice, dive deeper', color: '#9c8cff',
      keys: ['gamebox:gift:dice', 'diceDungeon.v1', 'diceDungeon.run', 'diceDungeon.map', 'diceDungeon.dailyRun', 'diceDungeon.weeklyRun', 'diceDungeon.challengeRun'],
      icon: '<rect width="64" height="64" rx="14" fill="#2a1f3a"/><g transform="rotate(-12 26 34)"><rect x="10" y="18" width="30" height="30" rx="7" fill="#f4eee4"/>' +
        '<g fill="#2a1f3a"><circle cx="18" cy="26" r="3"/><circle cx="32" cy="40" r="3"/><circle cx="25" cy="33" r="3"/></g></g>' +
        '<g transform="rotate(10 46 40)"><rect x="34" y="28" width="24" height="24" rx="6" fill="#9c8cff"/><g fill="#fff"><circle cx="41" cy="35" r="2.6"/><circle cx="51" cy="45" r="2.6"/></g></g>',
      best: function (read) {
        var p = read('diceDungeon.v1'), n = diceStage(p);
        return n ? '최고 ' + (n.tower ? '탑 ' + n.tower + '층' : n.id) : p && +p.best ? '최고 ' + (+p.best) + '층' : '';
      },
      bestEn: function (read) {
        var p = read('diceDungeon.v1'), n = diceStage(p);
        return n ? 'Best: ' + (n.tower ? 'Tower ' + n.tower : n.id) : p && +p.best ? 'Best: floor ' + (+p.best) : '';
      }
    },
    {
      id: 'company', name: '모닥불 원정대', en: 'Campfire Company', href: 'idle-adventure/index.html',
      cat: '방치형', tag: '창을 닫아도 원정대가 모험해요', tagEn: "Your party explores while you're away", color: '#ffa53c',
      keys: ['gamebox:gift:company', 'idle-adventure:v2','idle-adventure:v1'],
      restoreSave: { key: 'idle-adventure:v2', legacy: 'idle-adventure:v1', lock: 'idle-adventure:save-v2' },
      icon: '<rect width="64" height="64" rx="14" fill="#2b2236"/><circle cx="32" cy="38" r="20" fill="#ffa53c" opacity=".18"/>' +
        '<rect x="20" y="46" width="24" height="5" rx="2.5" fill="#8a5a2a"/><ellipse cx="32" cy="38" rx="8" ry="11" fill="#ffa53c"/><ellipse cx="32" cy="41" rx="4" ry="6" fill="#ffe08a"/>' +
        '<g fill="#cfc4e6"><circle cx="11" cy="32" r="4"/><rect x="7" y="37" width="8" height="12" rx="3"/><circle cx="53" cy="32" r="4"/><rect x="49" y="37" width="8" height="12" rx="3"/></g>',
      best: function (read) {
        var p = read('idle-adventure:v2') || read('idle-adventure:v1');
        return p && +p.best ? '최고 ' + (+p.best) + '단계' : '';
      },
      bestEn: function (read) {
        var p = read('idle-adventure:v2') || read('idle-adventure:v1');
        return p && +p.best ? 'Best: stage ' + (+p.best) : '';
      }
    },
    {
      id: 'ember', name: '내가 모닥불', en: 'I Am the Campfire', href: 'auto-battle/index.html',
      cat: '액션', tag: '모닥불이 되어 밤새 적을 막아요', tagEn: 'Burn bright and hold off the night', color: '#ff7a45',
      keys: ['gamebox:gift:ember', 'ember-keeper:v1'],
      icon: '<rect width="64" height="64" rx="14" fill="#2a1d1a"/><circle cx="32" cy="36" r="22" fill="#ff7a45" opacity=".16"/>' +
        '<rect x="18" y="47" width="28" height="5" rx="2.5" fill="#6b4226"/><path d="M32 14c7 9 12 15 10 24a10 10 0 0 1-20 0c-1-6 4-11 6-16 1 4 2 6 4 7 0-5-1-10 0-15z" fill="#ff7a45"/>' +
        '<circle cx="28.5" cy="38" r="1.6" fill="#3a1a0a"/><circle cx="35.5" cy="38" r="1.6" fill="#3a1a0a"/><path d="M29.5 42q2.5 2 5 0" stroke="#3a1a0a" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
        '<g fill="#ffe08a"><circle cx="12" cy="30" r="4"/><circle cx="52" cy="30" r="4"/></g>',
      best: function (read) {
        var p = read('ember-keeper:v1');
        return p && +p.cleared ? '최고 ' + (+p.cleared) + '단계' : '';
      },
      bestEn: function (read) {
        var p = read('ember-keeper:v1');
        return p && +p.cleared ? 'Best: stage ' + (+p.cleared) : '';
      }
    },
    {
      id: 'bounce', name: '통통 원정대', en: 'Bounce Brigade', href: 'bounce-brigade/index.html',
      cat: '캐주얼', tag: '공을 튕겨 몬스터를 물리치는 원정', tagEn: 'Bounce balls, bop monsters', color: '#5ec8ff',
      keys: ['gamebox:gift:bounce', 'bounce-brigade:v1','bounce-brigade:v1:retired-free'],
      icon: '<rect width="64" height="64" rx="14" fill="#16263a"/><path d="M10 50 L26 22 L40 40" stroke="#5ec8ff" stroke-width="2.5" fill="none" stroke-dasharray="3 3"/>' +
        '<circle cx="40" cy="40" r="7" fill="#fff6d8"/><circle cx="38" cy="38" r="2" fill="#5ec8ff"/><rect x="42" y="12" width="12" height="12" rx="3" fill="#9be15d"/>' +
        '<rect x="48" y="28" width="10" height="10" rx="3" fill="#ff8fb1"/><circle cx="46" cy="17" r="1.6" fill="#16263a"/><circle cx="50" cy="17" r="1.6" fill="#16263a"/>',
      best: function (read) {
        var p = read('bounce-brigade:v1');
        return p && +p.stageTop ? '최고 ' + (+p.stageTop) + '단계' : '';
      },
      bestEn: function (read) {
        var p = read('bounce-brigade:v1');
        return p && +p.stageTop ? 'Best: stage ' + (+p.stageTop) : '';
      }
    },
    {
      id: 'skiffstamp', name: '달빛 우편선', en: 'Moonlight Airmail', href: 'skiffstamp/index.html',
      cat: '캐주얼', tag: '톡 잡고 휙 날아, 달까지 편지를 전해요', tagEn: 'Tap to catch rings and fly the mail to the moon', color: '#79d6cd', isNew: '2026-12-20',
      // skiffstamp-local-*: records of the retired boat edition. The game no longer reads them, but they stay in backups
      // so nobody loses them and older backup files still restore them. The flight saves to skiffstamp-flight-v1.
      keys: ['gamebox:gift:skiff', 'skiffstamp-local-v1','skiffstamp-local-v2','skiffstamp-local-v2-voyage','skiffstamp-local-v2-daily','skiffstamp-flight-v1'],
      icon: '<rect width="64" height="64" rx="14" fill="#172b45"/><circle cx="49" cy="14" r="6" fill="#f3d99b"/><path d="M8 44Q28 30 53 38" stroke="#e9d5a3" stroke-width="2" fill="none" stroke-dasharray="3 4"/><g transform="translate(31 31) rotate(-12)"><path d="M-20 2L14-4Q25-3 27 1L13 5H-19z" fill="#e8dbb8"/><path d="M-7 0L-13-14H-6L7 0zM-4 3L-12 17H-3L12 3z" fill="#d68460"/><path d="M-17 1L-25-8H-20L-8 2z" fill="#e8dbb8"/></g>',
      best: function (read) { var f=read('skiffstamp-flight-v1');return f&&[1,2,3,4].includes(f.version)&&Number.isFinite(f.best)&&f.best>0?'최고 비행 '+f.best+'m':''; },
      bestEn: function (read) { var f=read('skiffstamp-flight-v1');return f&&[1,2,3,4].includes(f.version)&&Number.isFinite(f.best)&&f.best>0?'Flight best: '+f.best+'m':''; }
    },
    {
      id: 'nightstall', name: '야시장 한 바퀴', en: 'Night Stall Tour', href: 'night-stall/',
      cat: '캐주얼', tag: '요리하고 손님을 맞으며 야시장 여섯 곳을 돌아요', tagEn: 'Cook, serve guests, and tour six night markets',
      color: '#ffb347', isNew: '2026-12-21', keys: ['gamebox:gift:stall', 'nst.director.save', 'nst.management.save', 'nst.save'],
      icon: '<rect width="64" height="64" rx="14" fill="#252343"/><circle cx="46" cy="15" r="6" fill="#ffdc9d"/><path d="M10 28l7-11h30l7 11z" fill="#e86b4c"/><path d="M15 29h34v22H15z" fill="#b46d41"/><path d="M18 39h28v5H18z" fill="#ffdc9d"/>',
      best: function (read) { var n=root.NightStatus?root.NightStatus.best(function(k){return root.localStorage.getItem(k);}):0;return Number.isSafeInteger(n)&&n>0?'가장 멀리 '+n+'밤':''; },
      bestEn: function (read) { var n=root.NightStatus?root.NightStatus.best(function(k){return root.localStorage.getItem(k);}):0;return Number.isSafeInteger(n)&&n>0?'Farthest night: '+n:''; }
    },
    {
      id: 'walldawn', name: '성벽의 새벽', en: 'Walls at Dawn', href: 'wall-dawn/index.html',
      cat: '전략', tag: '성벽을 두르고 해 뜰 때까지 버텨요', tagEn: 'Wall in your keep and hold out until sunrise', color: '#a0b886', isNew: '2026-12-29',
      keys: ['walls-at-dawn.v2', 'walls-at-dawn.run.v2', 'walls-at-dawn.solo.v1'], // the last is the first version's run
      icon: '<rect width="64" height="64" rx="14" fill="#294737"/><circle cx="47" cy="13" r="8" fill="#f6d38b"/><path d="M8 49h48v-7H8z" fill="#485d44"/><path d="M10 40V22h7v6h8v-6h7v18zM32 40V28h7v6h8v-6h7v12z" fill="#b7bea0"/><path d="M22 28V17h5v-6h4v6h5v11z" fill="#d9b77a"/><path d="M18 39h8v-9h-8z" fill="#685d45"/>',
      best: function (read) { var p = read('walls-at-dawn.v2'), n = p && Array.isArray(p.stars) ? p.stars.reduce(function (a, v) { return a + (+v || 0); }, 0) : 0; return n > 0 ? '별 ' + n + '개' : ''; },
      bestEn: function (read) { var p = read('walls-at-dawn.v2'), n = p && Array.isArray(p.stars) ? p.stars.reduce(function (a, v) { return a + (+v || 0); }, 0) : 0; return n > 0 ? 'Stars: ' + n : ''; }
    },
    { id: 'soon1', name: '다음 게임', en: 'Next game', cat: '', tag: '새 게임을 만들고 있어요', tagEn: 'A new game is on the way', soon: true }
  ];
  // The NEW sticker: shown from the game's isNew day for NEW_DAYS days, so it never stays on an old game.
  var NEW_DAYS = 30;
  root.isNewGame = function (g, now) {
    var m = g && typeof g.isNew === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(g.isNew);
    if (!m) return false;
    var start = new Date(+m[1], +m[2] - 1, +m[3]).getTime(), t = (now || new Date()).getTime();
    return t >= start && t < start + NEW_DAYS * 864e5;
  };
})(typeof window !== 'undefined' ? window : globalThis);
