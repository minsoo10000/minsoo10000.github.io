/* I Am the Campfire (Ember Keeper) — screens, input, the game loop. Every word on screen comes from EKL (src/i18n.js), so this file holds no Korean text. */
(function (root) {
  'use strict';

  // External navigation is offered only by the top-level public Game Box site.
  // Standalone exports, third-party embeds and local files keep their own navigation.
  function syncGameboxNav(ko) {
    if (!doc.querySelectorAll) return;
    var loc = root.location || {}, hosted = false;
    try { hosted = /^https?:$/.test(loc.protocol || '') && loc.hostname === 'minsoo10000.github.io' && /^\/games\/(?:idle-adventure|auto-battle|bounce-brigade|tower-defense)(?:\/|$)/.test(loc.pathname || '') && (!root.top || root.top === root.self); } catch (e) { }
    var label = ko ? '\uac8c\uc784 \uc0c1\uc790' : 'Game Box', full = ko ? '\uac8c\uc784 \uc0c1\uc790\ub85c \ub3cc\uc544\uac00\uae30' : 'Back to Game Box';
    Array.prototype.forEach.call(doc.querySelectorAll('[data-gamebox-back]'), function (a) {
      a.hidden = !hosted; a.setAttribute('href', '/games/'); a.setAttribute('title', full); a.setAttribute('aria-label', full);
      var text = a.querySelector && a.querySelector('span'); if (text) text.textContent = label;
      if (!a.__gameboxBound && a.addEventListener) { a.__gameboxBound = true; a.addEventListener('click', function (ev) {
        var saved = false; try { saved = gameboxCheckpoint(); } catch (e) { }
        // when saving cannot work (full storage, another tab), the second press leaves anyway
        if (saved || a.__gameboxLeave) { a.__gameboxLeave = false; return; }
        a.__gameboxLeave = true; ev.preventDefault();
        var scope = a.closest && a.closest('[role=dialog], .overlay, .screen');
        var note = scope && scope.querySelector('[data-gamebox-save-note]');
        if (note) { note.hidden = false; note.textContent = doc.documentElement.lang === 'ko' ? '\uc800\uc7a5\ud558\uc9c0 \ubabb\ud588\uc5b4\uc694. \ud55c \ubc88 \ub354 \ub204\ub974\uba74 \uc800\uc7a5\ud558\uc9c0 \uc54a\uace0 \ub098\uac00\uc694.' : 'Could not save. Press again to leave without saving.'; }
      }); }
    });
  }

  function gameboxCheckpoint() { if (!st || st.over) return true; saveRun(); return !!LS && LS.getItem(EKS.KEY) === JSON.stringify(d); }
  var EK = root.EK, EKS = root.EKS, EKR = root.EKR, EKA = root.EKA, EKL = root.EKL, GA = root.GameAds, doc = root.document, MUSIC = root.GameMusic || null;   // ../music.js, optional
  var t = EKL.t, num = EKL.num, nm = EKL.nm;
  var $ = function (id) { return doc.getElementById(id); };
  // the CrazyGames build (root.CG) keeps saves in the CrazyGames data module (GAMEBOX_STORE, same calls as localStorage)
  var LS = null; try { LS = root.GAMEBOX_STORE || root.localStorage; } catch (e) { }
  var CGM = !!root.CG;
  EKL.init(LS);
  var lastRaw = null, saveConflict = false;
  function load() { var raw = null; try { raw = LS && LS.getItem(EKS.KEY); } catch (e) { } lastRaw = raw; return EKS.migrate(raw); }
  var d = load();
  function save() { try { if (!LS || saveConflict) return false; if (LS.getItem(EKS.KEY) !== lastRaw) { saveConflict = true; toast(t('save.conflict')); return false; } var raw = JSON.stringify(d); LS.setItem(EKS.KEY, raw); if (LS.getItem(EKS.KEY) !== raw) return false; lastRaw = raw; return true; } catch (e) { return false; } }
  var raf = root.requestAnimationFrame ? root.requestAnimationFrame.bind(root) : function (f) { return root.setTimeout(function () { f(Date.now()); }, 16); };
  var STEP = 1000 / EK.TPS;
  var padOwnsPlay = false, padConnected = false, padIndex = null, padId = null, padArmed = false, padPrev = [], padDir = 0, padLooping = false;
  var st = null, paused = false, acc = 0, lastT = 0, looping = false, challenge = null, offerOpen = false, resultShown = false, lastSave = 0, picksShown = -1, vibAt = 0, coach = null, teach = '';
  var ui = { stage: EKS.journeyNext(d).stage, hero: EKS.journeyNext(d).hero, heat: 0, ch: 0, hud: {} };
  var calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var COL = { bolt: '#ffe58a', orbit: '#ffc77a', nova: '#ff9a5a', chain: '#a9d8ff', frost: '#cfeaff', mortar: '#d9c3a0', thorn: '#a8cf6a', armor: '#b8c2d0', haste: '#9fe3c9', might: '#ff9f9f', wisdom: '#c9b8ff', regen: '#ffb8d0', luck: '#ffe08a', area: '#ffd2a0', hunter: '#ffd34d' };
  // the daily present: camp gold for coming back
  var GIFT_GOLD = [10, 15, 20, 25, 35, 45, 90];
  function drawGift() {
    if (!root.GameGift) return;
    root.GameGift.card($('btnPlay') && $('btnPlay').parentNode, {
      key: 'ember', before: $('btnDrill'), lang: function () { return EKL.lang; },
      show: function () { return (d.runs | 0) > 0 && !d.run; },
      label: function (day) { return t('gift.gold', { n: num(GIFT_GOLD[day - 1]) }); },
      onClaim: function (day) { d.gold += GIFT_GOLD[day - 1]; d.goldTotal += GIFT_GOLD[day - 1]; save(); $('goldN').textContent = num(d.gold); }
    });
  }
  var FILL = { ember: ['✦', '#ffb07a'], grow: ['▲', '#ff9a5a'], heal: ['+', '#f0c0a0'], coins: ['●', '#ffd34d'] };
  // the camp's own little paintings: [drawing, light behind it]
  var CAMPIC = {
    m: ['<path fill="#e6dcff" d="M20 5l4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z"/><path fill="#b49cf0" d="M20 5v23l-10 6 3-11-8-7 11-1z" opacity=".6"/>', '#8a6be0'],
    d: ['<path fill="#eef4fb" d="M31 4l5 1-1 6-17 18-5-5z"/><path fill="#a9bdd2" d="M36 5l-1 6-17 18-2.500-2.500z"/><path fill="#d8a24a" d="M8 21l11 11-3 3L5 24z"/><path fill="#7a4a2c" d="M10 28l3 3-6 6-3-3z"/>', '#5a8fc4'],
    h: ['<rect x="4" y="12" width="29" height="16" rx="7" fill="#8a5530"/><path fill="#a86c40" d="M10 14h20v3H10z"/><path d="M12 22h9M15 25h12" stroke="#5e371d" stroke-width="1.800" stroke-linecap="round"/><ellipse cx="30" cy="20" rx="6" ry="8" fill="#f0cf96"/><ellipse cx="30" cy="20" rx="3.200" ry="4.600" fill="none" stroke="#b9854c" stroke-width="1.500"/>', '#a8703c'],
    x: ['<path fill="#4a83c8" d="M4 9c6-2 12-1 16 2 4-3 10-4 16-2v23c-6-2-12-1-16 2-4-3-10-4-16-2z"/><path fill="#fff4dc" d="M7 10c5-1 9 0 12 2v18c-3-2-7-3-12-2zM33 10c-5-1-9 0-12 2v18c3-2 7-3 12-2z"/><path d="M10 15l6 1M10 20l6 1M30 15l-6 1M30 20l-6 1" stroke="#c6ab7c" stroke-width="1.600" stroke-linecap="round"/>', '#4a83c8'],
    g: ['<path fill="#c98a3c" d="M14 12h12c6 6 9 11 9 16 0 6-6 8-15 8S5 34 5 28c0-5 3-10 9-16z"/><path fill="#e8b265" d="M13 14c-4 5-6 9-6 14 0 3 2 5 5 6-2-7 0-14 4-20z"/><path fill="#8c5a24" d="M12 5l4 3 4-3 4 3 4-3-3 8H15z"/><circle cx="21" cy="25" r="6" fill="#ffd95e"/><circle cx="21" cy="25" r="3.500" fill="none" stroke="#c48a1e" stroke-width="1.600"/>', '#d09a3c'],
    f: ['<path fill="#ff7a2e" d="M21 3c2 8 12 11 12 21 0 8-6 13-13 13S7 32 7 24c0-6 4-9 6-14 2 2 3 4 3 6 4-3 5-8 5-13z"/><path fill="#ffd35c" d="M20 17c1 5 7 7 7 12 0 5-3 7-7 7s-7-3-7-7c0-4 5-6 7-12z"/>', '#ff7a2e'],
    b: ['<path d="M4 15h20c7 0 7-10 0-10-3 0-5 2-5 4M4 22h27c7 0 7 11 0 11-3 0-5-2-5-4M4 29h14" fill="none" stroke="#c9f2ff" stroke-width="3.400" stroke-linecap="round"/>', '#4aa9c8'],
    r: ['<rect x="6" y="7" width="27" height="27" rx="7" fill="#fff3da"/><path fill="#e0c79a" d="M6 27c0 4 3 7 7 7h13c4 0 7-3 7-7v-3c0 4-3 6-7 6H13c-4 0-7-2-7-6z"/><g fill="#a83a34"><circle cx="13" cy="14" r="2.600"/><circle cx="26" cy="14" r="2.600"/><circle cx="19.500" cy="19.500" r="2.600"/><circle cx="13" cy="25" r="2.600"/><circle cx="26" cy="25" r="2.600"/></g>', '#c06a5a'],
    s: ['<path fill="#ffd95e" d="M20 3l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/><path fill="#fff1b0" d="M20 8l3 8 7 1-10 4z"/>', '#e0a83a']
  };
  function campIcon(id) { var c = CAMPIC[id] || CAMPIC.s; return '<i class="ic campic" style="--cl:' + c[1] + '"><svg viewBox="0 0 40 40" aria-hidden="true">' + c[0] + '</svg></i>'; }
  // each relic has its own picture and colour, so the relic choice is told apart at a glance
  var REL = { feather: ['🪶', '#f08a5a'], star: ['⭐', '#6a5acd'], shell: ['🐢', '#4f9a6a'], boots: ['👟', '#5ab0d8'], purse: ['💰', '#c9a23a'], bonfire: ['🔥', '#d8643a'],
    map: ['🗺️', '#a0805a'], frostheart: ['❄️', '#4a8ad8'], crown: ['👑', '#b0569a'], lens: ['🔍', '#5a7ab0'], seed: ['🌱', '#6aa04a'] };
  var SYMBOL = {
    bolt:'M13 2 5 13h6l-1 9 9-13h-6Z', orbit:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 8v8M8 12h8',
    nova:'M12 2v5M12 17v5M2 12h5M17 12h5M5 5l4 4M15 15l4 4M5 19l4-4M15 9l4-4',
    chain:'M4 5h7l-3 7h8l-4 8M3 12h3M18 5h3M18 18h3', frost:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
    mortar:'M5 18h14M7 18 4 9l8-4 5 10M15 3l2 2M19 7l2 1', thorn:'M6 21 15 3M9 15H4M12 9h6M8 18l5 1M15 5l-3-2',
    armor:'M12 2 21 6v7q-2 6-9 9-7-3-9-9V6ZM8 11l3 3 5-6', haste:'M3 7h10M1 12h10M3 17h10M15 4l6 8-6 8',
    might:'M5 19 17 7M13 5l6 6M17 3l4 4M3 17l4 4', wisdom:'M4 4h7l1 2 1-2h7v15h-7l-1 2-1-2H4ZM12 6v15',
    regen:'M12 3v18M3 12h18', luck:'M12 2 15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8Z',
    area:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 12h8M12 8v8', hunter:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 1v7M12 16v7M1 12h7M16 12h7',
    camp:'M3 20 12 3l9 17ZM8 20l4-8 4 8', codex:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3ZM12 6v15',
    daily:'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
    settings:'M9 2h6l1 4 4 1 2 5-3 3v5l-5 2-3-3-5-1-2-5 3-3V5ZM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
    ember:'M9 20q-8-5 1-14 0 5 3 5l2-8q11 12 1 17ZM12 15l-2 4 5-1'
  };
  function symbol(id) { return '<svg class="sigil" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + (SYMBOL[id] || SYMBOL.ember) + '"/></svg>'; }
  function icon(id) {
    var c = '#aaa', ch = '?';
    if (EK.SK[id]) { c = COL[id]; ch = symbol(id); } else if (EK.RELICS[id]) { c = (REL[id] || REL.star)[1]; ch = symbol({feather:'haste',star:'luck',shell:'armor',boots:'bolt',purse:'hunter',bonfire:'ember',map:'area',frostheart:'frost',crown:'might',lens:'orbit',seed:'thorn'}[id] || 'wisdom'); } else if (FILL[id]) { ch = symbol(id === 'grow' || id === 'heal' ? 'regen' : id === 'coins' ? 'luck' : 'ember'); c = FILL[id][1]; }
    return '<i class="ic" style="--sigil-color:' + c + '">' + ch + '</i>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function calendarDay(x) { return x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate(); }
  function today() { return calendarDay(new Date()); }
  function dailyPreview() {
    var now = new Date(), day = calendarDay(now), match = EK.parseKey(EK.dailyKey(day));
    var nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
    var tomorrow = EK.parseKey(EK.dailyKey(calendarDay(nextDay)));
    if (!match || !tomorrow) return;
    ui.dailyDate = day;
    var boss = EK.STAGES[match.ch - 1].boss, nextBoss = EK.STAGES[tomorrow.ch - 1].boss;
    $('dailyMatch').textContent = t('daily.match', { a: nm.boss(boss), b: nm.hero(match.hero), c: match.plan.waves });
    $('dailyTactic').textContent = t('tactic.' + boss);
    $('dailyRules').textContent = t('daily.fair', { a: nm.sk(EK.HEROES[match.hero].start) });
    $('dailyNext').textContent = t('daily.tomorrow', { a: nm.boss(nextBoss), b: nm.hero(tomorrow.hero) });
    var record = d.daily[String(day)], saved = d.dailyRun && EK.parseKey(d.dailyRun.key);
    $('dailyRecord').classList.toggle('hidden', !record);
    $('dailyRecord').textContent = record ? t('daily.best', { a: num(record.score), b: record.tries }) : '';
    $('dailySaveHold').classList.toggle('hidden', !saved);
    $('dailySaveHold').textContent = saved ? saved.mode === 'daily' ? t('daily.savedDate', { a: isoDay(saved.date) }) : t('daily.keepOther') : '';
    $('btnDailyPreview').textContent = t(saved ? saved.mode === 'daily' ? 'daily.resume' : 'daily.resumeJourney' : 'daily.start');
  }
  function isoDay(n) { n = n || today(); var y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, dd = n % 100; return y + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd; }
  // this week's rule, from the player's own date (no server): it goes into every stage key of a journey started this week
  function thisWeek() { return EK.weekRule(today()); }
  // the season: ../season.js (the game box's shared season file) may set window.GameSeason. Accepted: a string, a function that
  // returns one, or an object with .current() / .id / .season (any of those may also give an object with .id). Values: spring,
  // summer, autumn (or fall), winter. If the file is missing or says something else, the month decides. Only the look changes.
  function seasonNow() {
    var g = root.GameSeason, v = null, S = ['spring', 'summer', 'autumn', 'winter'];
    try {
      if (typeof g === 'function') v = g(); else if (typeof g === 'string') v = g;
      else if (g && typeof g === 'object') v = typeof g.current === 'function' ? g.current() : (g.id || g.season);
      if (v && typeof v === 'object') v = v.id || v.season;
    } catch (e) { v = null; }
    v = typeof v === 'string' ? v.toLowerCase() : ''; if (v === 'fall') v = 'autumn';
    if (S.indexOf(v) >= 0) return v;
    var m = new Date().getMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
  }
  function rndSeed() { return Math.floor(Math.random() * 4294967295) >>> 0; }

  function show(id) { ['title', 'play'].forEach(function (s) { $(s).classList.toggle('on', s === id); }); }
  // a window opened again starts at its first line, wherever it was left
  function toTop(e) { e.scrollTop = 0; if (e.querySelectorAll) Array.prototype.forEach.call(e.querySelectorAll('div,section'), function (x) { if (x.scrollTop) x.scrollTop = 0; }); }
  function openO(id) {
    var was = $(id).classList.contains('on');
    $(id).classList.add('on'); if (!was) toTop($(id));
    if (id === 'pause') pauseFocus();
    if (id === 'offer') {
      $('toast').classList.remove('on');   // a short note never lies on the cards
      $('play').setAttribute('inert', '');
      var box = $('offerCards');
      var first = box.classList.contains('hidden') ? $('btnChestTake') : box.querySelector && box.querySelector('.ocard');
      if (!padOwnsPlay && first && first.focus) first.focus({ preventScroll: true });
    }
  }
  function closeO(id, restore) {
    $(id).classList.remove('on');
    if (id === 'pause') resumeFocus(restore);
    if (id === 'offer' && $('play').removeAttribute) {
      $('play').removeAttribute('inert');
      if (restore && $('play').focus) $('play').focus({ preventScroll: true });
    }
  }
  var toastT = 0, hotRun = '';
  function toast(msg, top) { var x = $('toast'); if ($('offer').classList.contains('on')) top = true; x.textContent = msg; x.classList.toggle('top', !!top); x.classList.add('on');
    // in battle the notice stands above the buttons and however many rows of skills there are, never on them
    var bar = !top && root.document.querySelector && root.document.querySelector('#play.on .bottom'); if (x.style) x.style.bottom = bar && bar.offsetHeight ? (bar.offsetHeight + 6) + 'px' : ''; root.clearTimeout(toastT); toastT = root.setTimeout(function () { x.classList.remove('on'); }, 2200); }
  var bannerT = 0;
  function banner(html, ms, cls) { var b = $('banner'); b.innerHTML = html; b.className = 'banner on' + (cls ? ' ' + cls : ''); b.classList.add('on'); root.clearTimeout(bannerT); bannerT = root.setTimeout(function () { b.classList.remove('on'); }, ms || 1400); }

  function beat(label, html, ms, kind) {
    banner('<span class="beatLabel">' + esc(t(label)) + '</span><div>' + html + '</div>', ms, 'beat ' + kind);
  }

  // ---------------------------------------------------------------- language
  function applyLang() {
    syncGameboxNav(EKL.lang === 'ko');
    var de = doc.documentElement; if (de) de.lang = EKL.lang;
    try { doc.title = EKL.lang === 'ko' ? t('title') + ' · ' + EKL.S.title[1] : EKL.S.title[1] + ' · ' + EKL.S.title[0]; } catch (e) { }
    if ($('metaDesc') && $('metaDesc').setAttribute) $('metaDesc').setAttribute('content', t('meta.desc'));
    if (doc.querySelectorAll) {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-i18n]'), function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-i18n-html]'), function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    }
    $('cv').setAttribute('aria-label', t('hud.canvas'));
    $('btnPause').setAttribute('aria-label', t('hud.pause'));
    $('chPrev').setAttribute('aria-label', t('map.prev')); $('chNext').setAttribute('aria-label', t('map.next')); $('stageMap').setAttribute('aria-label', t('map.aria'));
    $('langKo').classList.toggle('on', EKL.lang === 'ko'); $('langEn').classList.toggle('on', EKL.lang === 'en');
    ['camp','codex','daily','settings'].forEach(function (id) { var button = $('btn' + id.charAt(0).toUpperCase() + id.slice(1)); var span = button && button.querySelector && button.querySelector('span'); if (span) span.innerHTML = symbol(id); });
    syncNative();
  }
  function setLang(l) { EKL.set(l, LS); applyLang(); refreshTitle(); statsLine(); if (st) { ui.hud = {}; picksShown = -1; } }
  $('langKo').addEventListener('click', function () { setLang('ko'); });
  $('langEn').addEventListener('click', function () { setLang('en'); });

  // ---------------------------------------------------------------- title
  var stName = EKL.stageName;
  function runName(o) { return o.mode === 'daily' ? t('daily.title') : stName(o.stage); }
  function starStr(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '★' : '<s>★</s>'; return s; }
  // nodes sit on a fixed winding path: four along the top, four back along the bottom, the boss at the end
  var NODE = [[11, 26], [35, 18], [61, 26], [86, 22], [82, 72], [57, 80], [32, 72], [12, 76]];
  var NCH = EK.NSTAGES / EK.PER;
  function bossOfPage(ch) { return EK.STAGES[EK.stageInfo(ch * EK.PER).ch - 1].boss; }
  function renderProgression() {
    var goal = EKS.progressionGoals(d), h = goal.hero, c = goal.camp;
    var html = '<b>' + esc(t('goal.title')) + '</b>';
    if (h) html += '<span>' + esc(t('goal.hero', { a: EKL.stageShort(h.target), b: nm.boss(bossOfPage(h.target / EK.PER)), c: nm.hero(h.id) })) + '</span><small>' + esc(t('goal.remaining', { a: h.remaining })) + ' · ' + esc(nm.heroD(h.id)) + '</small>';
    else html += '<span>' + esc(t('goal.complete')) + '</span>';
    if (c) html += '<span class="campTarget">' + esc(t(c.short ? 'goal.campShort' : 'goal.campReady', { a: nm.camp(c.id), b: c.level, c: num(c.short || c.cost) })) + '</span><small>' + esc(nm.campD(c.id)) + '</small>';
    if (c) html += '<small>' + esc(t('goal.campScope')) + '</small><button class="goalCamp" type="button">' + esc(t('goal.campOpen')) + '</button>';
    ['routeGoal', 'resGoal'].forEach(function (id) {
      $(id).innerHTML = html;
      var button = $(id).querySelector && $(id).querySelector('.goalCamp');
      if (button) button.addEventListener('click', function () { renderCamp(); openO('camp'); });
    });
  }
  function refreshTitle() {
    renderProgression(); dailyPreview();
    $('goldN').textContent = num(d.gold);
    var best = Math.max(d.journeyBest | 0, d.cleared | 0);
    $('bestN').textContent = best ? t('chip.best', { a: EKL.stageShort(best) }) : t('chip.bestNone');
    var mst = EKS.mastery(d); $('mastN').textContent = t('chip.mastery', { a: num(mst) }); $('mastPill').classList.toggle('hidden', !mst);
    var jn = EKS.journeyNext(d), runF = d.run && d.run.key.charAt(0) === 'F' && EK.parseKey(d.run.key);
    ui.stage = runF ? runF.stage : jn.stage;
    if (d.journey) ui.hero = d.journey.hero; else if (!EKS.heroOpen(d, ui.hero)) ui.hero = 'k';
    ui.heat = 0;
    var maxCh = Math.max(Math.ceil(ui.stage / EK.PER), Math.ceil(EKS.nextStage(d) / EK.PER));
    if (!ui.ch || ui.ch > maxCh) ui.ch = Math.ceil(ui.stage / EK.PER);
    var ch = ui.ch, first = (ch - 1) * EK.PER, endless = ch > NCH;
    $('chName').textContent = endless ? t('map.endlessPage', { a: first + 1 - EK.NSTAGES, b: first + EK.PER - EK.NSTAGES }) : t('map.chapter', { a: ch, b: nm.place(ch) });
    $('chStars').textContent = t('map.stars', { a: EKS.starCount(d, ch), b: EK.PER * 3, c: nm.boss(bossOfPage(ch)) });
    $('chPrev').disabled = ch <= 1; $('chNext').disabled = ch >= maxCh;
    var path = '', lit = '';
    NODE.forEach(function (p, i) {
      if (!i) return;
      var q = NODE[i - 1], seg = 'M' + q[0] + ' ' + q[1] + 'L' + p[0] + ' ' + p[1];
      if (d.cleared >= first + i) lit += seg; else path += seg;
    });
    var html = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '" stroke="#5a4a40" stroke-width="1.2" stroke-dasharray="2 2" fill="none" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + lit + '" stroke="#c9873e" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    for (var i = 1; i <= EK.PER; i++) {
      var no = first + i, open = EKS.stageOpen(d, no), stars = d.stars[no] | 0, boss = i === EK.PER;
      var cls = 'node' + (boss ? ' boss' : '') + (stars ? ' done' : '') + (open ? '' : ' lock') + (no === ui.stage ? ' next sel' : '');
      html += '<button class="' + cls + '" data-stage="' + no + '" style="left:' + NODE[i - 1][0] + '%;top:' + NODE[i - 1][1] + '%" aria-label="' + esc(stName(no)) + esc(open ? t('map.node.open', { a: stars }) : t('map.node.lock')) + '">' +
        (boss ? '<b>' + (open ? '♛' : '·') + '</b>' : endless ? (no - EK.NSTAGES) : ch + '-' + i) + (open ? '<em>' + starStr(stars) + '</em>' : '') + '</button>';
    }
    $('stageMap').innerHTML = html;
    $('stageBest').textContent = d.journey ? t('journey.now', { a: d.journeys, b: stName(ui.stage), c: d.journey.carry ? t('journey.lv', { a: EK.parseCarry(d.journey.carry).lv }) : '' }) :
      d.journeys ? t('journey.last', { a: d.lastJourney ? t('journey.lastTo', { a: EKL.stageShort(d.lastJourney) }) : t('journey.lastNone') }) + (d.journeyBest ? t('journey.farthest', { a: EKL.stageShort(d.journeyBest) }) : '') : t('journey.hint');
    $('heroCard').classList.toggle('hidden', !!d.journey);
    $('heroList').innerHTML = EK.HERO_IDS.map(function (id) {
      return '<button class="chip' + (id === ui.hero ? ' on' : '') + (EKS.heroOpen(d, id) ? '' : ' lock') + '" data-hero="' + id + '">' + esc(nm.hero(id)) + '</button>';
    }).join('');
    $('heroDesc').textContent = nm.heroD(ui.hero);
    // one big button: it always does the obvious next thing
    var run = d.run && EK.parseKey(d.run.key), main, sub;
    // a checkpoint from older rules cannot continue: say so on the button itself, and one press starts afresh (the old run is kept aside)
    var old = !!run && (d.run.rs || 1) !== EK.RULESET;
    if (old) { staleArm = 'run' + d.run.key; main = t('play.start'); sub = t('play.sub.old'); }
    else if (run) { main = t('play.continue'); sub = runName(run) + (run.mode === 'daily' ? ' · ' + isoDay(run.date) : ''); }
    else if (d.journey) { main = t('play.journey'); sub = stName(ui.stage) + (d.journey.carry ? t('journey.lv', { a: EK.parseCarry(d.journey.carry).lv }) : ''); }
    else if (!d.runs) { main = t('play.start'); sub = t('play.sub.first'); }
    else { main = t('play.start'); sub = t('play.sub.new', { a: nm.hero(ui.hero) }); }
    $('title').classList.toggle('fresh', !d.runs && !d.run && !d.journey && !d.challengeRun && !d.dailyRun && !ui.more);
    $('titleStatus').textContent = t('title.status', { a: nm.hero(ui.hero), b: stName(ui.stage) });
    $('playMain').textContent = main; $('playSub').textContent = sub; $('btnPlay').setAttribute('aria-label', main + ' · ' + sub);
    drawGift();
    $('btnChallengeResume').classList.toggle('hidden', !d.challengeRun);
    $('btnChallengeResume').textContent = t('ch.resume');
    $('challengeSaveNote').classList.toggle('hidden', !d.challengeRun);
    $('challengeSaveNote').textContent = t('ch.savedSeparate') + (d.challengeBacklog.length ? ' ' + t('ch.savedCount', { a: d.challengeBacklog.length }) : '');
    $('btnNew').textContent = ui.newArm ? t('btn.newJourneyArm') : t('btn.newJourney');
    $('btnNew').classList.toggle('hidden', !d.journey);
    var td = today(), dr = d.daily[String(td)];
    $('dailyDot').classList.toggle('hidden', !!dr);
    $('btnDaily').setAttribute('aria-label', t('daily.title') + (dr ? ' · ' + t('daily.best', { a: num(dr.score), b: dr.tries }) : ''));
    $('campDot').classList.toggle('hidden', !EKS.canBuyAny(d));
    var wr = thisWeek(), jw = d.journey ? d.journey.week | 0 : 0, se = seasonNow();
    $('weekCard').innerHTML = (wr ? '<b>' + esc(t('week.title', { a: t('week.n.' + EK.WEEKLY[wr.id].id) })) + '</b><span>' + esc(t('week.d.' + EK.WEEKLY[wr.id].id)) + '</span>' +
      '<small>' + esc(d.journey && jw !== wr.id ? (jw ? t('week.journeyOld', { a: t('week.n.' + EK.WEEKLY[jw].id) }) : t('week.journeyNone')) : t('week.left', { a: wr.daysLeft })) + '</small>' : '') +
      '<small class="season">' + esc(t('season.' + se)) + '</small>';
    doc.body.setAttribute('data-season', se);
  }
  $('stageMap').addEventListener('click', function (e) {
    var x = e.target.closest ? e.target.closest('[data-stage]') : e.target; if (!x || !x.dataset.stage) return;
    var s = +x.dataset.stage, b = d.best[s], s0 = d.stars[s] | 0;
    toast(EKS.stageOpen(d, s) && s0 ? t('map.tip.open', { a: stName(s), b: s0, c: b ? t('map.tip.best', { a: num(b.score) }) : '' }) : t('map.tip.lock'));
  });
  $('chPrev').addEventListener('click', function () { if (ui.ch > 1) { ui.ch--; refreshTitle(); } });
  $('chNext').addEventListener('click', function () { ui.ch++; refreshTitle(); });
  $('heroList').addEventListener('click', function (e) {
    var x = e.target.closest ? e.target.closest('[data-hero]') : e.target; if (!x || !x.dataset.hero) return; var id = x.dataset.hero;
    if (d.journey && id !== d.journey.hero) { toast(t('hero.journeyLock')); return; }
    if (!EKS.heroOpen(d, id)) { toast(t('hero.locked', { a: EK.HEROES[id].need })); return; }
    ui.hero = id; d.hero = id; save(); refreshTitle();
  });

  // ---------------------------------------------------------------- runs
  // a free run is always the next stage of the journey; with no journey going, a new one starts at 1-1
  function journeyRun() {
    if (!d.journey) EKS.startJourney(d, ui.hero, (thisWeek() || {}).id);
    var j = EKS.journeyNext(d); ui.stage = j.stage; ui.hero = j.hero; save();
    startRun((j.cadence === 1 ? EK.aimKey : j.tactics === 1 ? EK.staggerKey : j.balance === 1 ? EK.journeyKey : EK.freeKey)(rndSeed(), j.stage, 0, j.hero, j.camp, j.week), null, j.carry);
  }
  function beginPlay() {
    show('play'); fit(); EKR.setStage(st.stageN); paused = false; acc = 0; offerOpen = false; resultShown = false; picksShown = -1; ui.hud = {}; ui.lastHurt = null; ui.reportedBlocks = st.blocks || 0;
    closeO('pause'); closeO('result'); closeO('offer'); $('adWrap').classList.add('hidden'); holdUntil = 0; $('evoMoment').classList.remove('on');
    $('praise').classList.remove('on'); $('multi').classList.remove('on'); killN = 0; killT = -99; praiseAt = {}; recordBase(); bestSetup(); pendTier = 0; fit();
    if (CGM) syncPlay(); else GA.setPlaying(true);
    lastT = 0; if (!looping) { looping = true; raf(loop); }
    saveRun();
  }
  function startRun(key, ch, carry) {
    if (ch && d.challengeRun) {
      if (d.challengeRun.key === key && (d.challengeRun.carry || null) === (carry || null) && d.challengeRun.ch === ch.score) return resumeRun('challengeRun');
      toast(t('ch.savedOther')); return false;
    }
    EKA.unlock();
    challenge = ch || null; st = EK.newRun(key, carry || null);
    // a first-time player starts with one tap; three short hints show up as the moments come
    coach = d.tut ? null : { w: 0, o: 0 }; endTeach();
    beginPlay();
    beat('beat.entry', esc(runName(st.mode === 'daily' ? { mode: 'daily' } : { stage: st.stageNo })) + '<small>' + (coach ? esc(t('coach.1')) : esc(nm.hero(st.heroId)) + (st.carry ? esc(t('banner.lv', { a: st.lv, b: Math.round(100 * st.hp / st.maxHp) })) : '') + (st.wk ? ' · ' + esc(t('banner.week', { a: t('week.n.' + st.wk) })) : '')) + '</small>', coach ? 2600 : 1600, 'entry');
  }
  // A checkpoint from older rules cannot be replayed. The first press says so; the second sets it aside
  // (kept in the save and in backups) so that Daily, the journey stage or friend links are not blocked for good.
  var staleArm = '';
  function setAside(slot, saved) {
    if (staleArm !== slot + saved.key) { staleArm = slot + saved.key; toast(t('resume.preserved')); return; }
    staleArm = '';
    d.staleRuns = (Array.isArray(d.staleRuns) ? d.staleRuns : []).concat([{ slot: slot, run: saved }]).slice(-5);
    if (slot === 'challengeRun') EKS.finishChallenge(d); else d[slot] = null;
    save(); if ($('title').classList.contains('on')) refreshTitle();
  }
  function resumeRun(slot) {
    slot = slot || 'run'; var saved = d[slot];
    if (!saved) return false;
    var r = null; if ((saved.rs || 1) === EK.RULESET) { try { r = EK.replay(saved.key, saved.log, saved.t, false, saved.carry || null); } catch (e) { r = null; } }
    if (!r || r.bad || r.st.over) { setAside(slot, saved); return false; }
    challenge = saved.ch != null ? { score: saved.ch } : null; coach = null; endTeach();
    st = r.st; EKA.unlock(); beginPlay(); beat('beat.resume', esc(t('resume.ok')), 1200, 'resume'); return true;
  }
  function saveRun() {
    if (!st || st.over) return;
    d[challenge ? 'challengeRun' : st.mode === 'daily' ? 'dailyRun' : 'run'] = { key: st.key, log: st.log.join(','), t: st.t, ch: challenge ? challenge.score : null, rs: EK.RULESET, carry: st.carry || null }; var ok = save(); lastSave = Date.now(); return ok;
  }
  $('btnPlay').addEventListener('click', function () {
    ui.newArm = false;
    if (d.run && (resumeRun() || d.run)) return;
    journeyRun();
  });
  $('btnChallengeResume').addEventListener('click', function () { resumeRun('challengeRun'); });
  // ending a journey on purpose takes two taps, so a stray tap never throws one away
  $('btnNew').addEventListener('click', function () {
    if (!ui.newArm) { ui.newArm = true; refreshTitle(); root.setTimeout(function () { if (ui.newArm) { ui.newArm = false; refreshTitle(); } }, 3500); return; }
    ui.newArm = false; EKS.endJourney(d); save(); refreshTitle(); toast(t('newJourney.toast'));
  });
  function beginDaily() {
    // Daily and Journey have independent checkpoints. Old Daily dates resume exactly.
    if (d.dailyRun && (resumeRun('dailyRun') || d.dailyRun)) return;
    var day = today();
    if (ui.dailyDate !== day) { dailyPreview(); return; }
    startRun(EK.dailyKey(day));
  }
  $('btnDaily').addEventListener('click', function () {
    ui.more = true; $('title').classList.remove('fresh'); dailyPreview(); var panel = $('dailyPreview'), action = $('btnDailyPreview');
    if (panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (action.focus) action.focus({ preventScroll: true });
  });
  $('btnDailyPreview').addEventListener('click', beginDaily);

  // ---------------------------------------------------------------- optional short defense, no normal/daily/save state
  var drillState = null, drillToken = 0, drillLast = -1, drillAcc = 0, drillMarkup = '', drillEvent = null, drillFxAt = -20;
  var drillPositions = [[50,34],[33,73],[67,73],[86,24]];
  function drillTime(n) { return (Math.ceil(n / 3) / 10).toFixed(1); }
  function drillText(id, text) { var el = $(id); if (el.textContent !== text) el.textContent = text; }
  function drillShow(working, result) {
    ['drillIntro','drillRules','drillInfo','drillStart'].forEach(function (id) { $(id).classList.toggle('hidden', working || result); });
    $('drillField').classList.toggle('hidden', !working && !result);
    $('drillBurst').classList.toggle('hidden', !working);
    $('drillResults').classList.toggle('hidden', !result);
  }
  function drillDraw() {
    var q = drillState, model = root.EKD;
    if (!q) return;
    drillText('drillRound', t('drill.round', { a: q.round + 1 }));
    drillText('drillHP', t('drill.hp', { a: q.hp, b: model.HP }));
    drillText('drillRoute', t('drill.route', { a: q.route + 1 }));
    var threats = q.result ? [] : model.threats(q), danger = threats.filter(function (a) { return a.dmg; });
    var arena = $('drillArena'), clock = q.round * model.ROUND + q.tick;
    arena.classList.toggle('hasDanger', !!danger.length);
    if (q.event !== drillEvent) { drillEvent = q.event; drillFxAt = clock; }
    var effect = !q.result && drillEvent && clock - drillFxAt < 16 ? drillEvent.kind : '';
    arena.classList.toggle('burstFX', effect === 'block');
    arena.classList.toggle('hitFX', effect === 'hurt');
    var marks = threats.map(function (a) {
      var p = drillPositions[a.position], rest = a.hit - q.tick;
      return '<div class="drillMark' + (!a.dmg ? ' safe' : rest <= 12 ? ' close' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%">' + (!a.dmg ? '–' : drillTime(rest)) + '</div>';
    }).join('');
    if (marks !== drillMarkup) { $('drillMarks').innerHTML = marks; drillMarkup = marks; }
    var impact = danger.length ? Math.min.apply(null, danger.map(function (a) { return a.hit; })) - q.tick : 0;
    drillText('drillCue', q.result ? '' : danger.length ? t('drill.danger', { a: danger.length, b: drillTime(impact) }) : t('drill.wait'));
    drillText('drillBurst', q.cd ? t('drill.cool', { a: drillTime(q.cd) }) : t('drill.burst'));
    $('drillBurst').setAttribute('aria-disabled', String(!!q.cd));
    drillText('drillFeedback', q.event && q.event.kind !== 'round' ? t('drill.' + q.event.kind, { a: q.event.count }) : '');
  }
  function drillFocus(id) { var el = $(id); if (el.focus) el.focus({ preventScroll: true }); }
  function drillEnd() {
    drillShow(false, true);
    drillText('drillVerdict', t('drill.' + drillState.result));
    drillText('drillReport', t('drill.report', { a: drillState.blocked, b: drillState.pairs, c: drillState.wasted }));
    drillFocus('drillAgain');
  }
  function drillFrame(now, token) {
    if (token !== drillToken || !drillState || drillState.result) return;
    if (doc.hidden) drillLast = -1;
    else {
      if (drillLast >= 0) drillAcc += Math.min(100, Math.max(0, now - drillLast));
      drillLast = now;
      while (drillAcc >= STEP && !drillState.result) { root.EKD.step(drillState); drillAcc -= STEP; }
      drillDraw();
      if (drillState.result) { drillEnd(); return; }
    }
    raf(function (next) { drillFrame(next, token); });
  }
  function drillStart(route) {
    drillState = root.EKD.make(route); drillLast = -1; drillAcc = 0; drillEvent = null; drillFxAt = -20;
    drillShow(true, false); drillDraw(); drillFocus('drillBurst');
    var token = ++drillToken; raf(function (now) { drillFrame(now, token); });
  }
  function drillBurst() { if (drillState && !doc.hidden && root.EKD.burst(drillState)) drillDraw(); }
  function drillClose() {
    drillToken++; drillState = null; closeO('drill');
    if ($('title').removeAttribute) $('title').removeAttribute('inert'); drillFocus('btnDrill');
  }
  $('btnDrill').addEventListener('click', function () {
    if (!$('title').classList.contains('on')) return;
    $('title').setAttribute('inert', ''); openO('drill'); drillShow(false, false); drillFocus('drillStart');
  });
  $('drillStart').addEventListener('click', function () { drillStart(0); });
  $('drillAgain').addEventListener('click', function () { drillStart(drillState.route); });
  $('drillOther').addEventListener('click', function () { drillStart(1 - drillState.route); });
  $('drillClose').addEventListener('click', drillClose);
  $('drillBurst').addEventListener('click', drillBurst);
  function drillKeys(e) {
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) drillClose(); }
    else if (e.key === 'Tab') {
      var buttons = drillState ? drillState.result ? ['drillClose','drillAgain','drillOther'] : ['drillClose','drillBurst'] : ['drillClose','drillStart'];
      var index = buttons.map($).indexOf(doc.activeElement);
      e.preventDefault(); drillFocus(index < 0 ? buttons[0] : buttons[(index + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length]);
    } else if (keyOf(e) === 'f' && drillState && !drillState.result) { e.preventDefault(); if (!e.repeat) drillBurst(); }
    else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  }

  // ---------------------------------------------------------------- loop
  function syncAuto() { if (st && !st.over && st.phase !== 'offer' && st.autoFlare !== !!d.autoFlare) EK.setAuto(st, !!d.autoFlare); }
  function loop(now) {
    if (!$('play').classList.contains('on') || !st) { looping = false; return; }
    raf(loop);
    if (!lastT) lastT = now;
    var dt = Math.min(100, now - lastT); lastT = now;
    var live = !teach && !paused && !offerOpen && !$('tut').classList.contains('on') && st.phase !== 'offer' && !st.over && Date.now() >= holdUntil;
    if (live) {
      syncAuto();
      acc += dt * (d.speed || 1);
      var n = 0;
      while (acc >= STEP && n < 12) { EK.step(st); acc -= STEP; n++; if (st.phase === 'offer' || st.over) { acc = 0; break; } }
      if (acc > STEP * 4) acc = 0;
    }
    handleEv();
    var situation = EK.flareSituation(st);
    EKR.frame(st, live ? acc / STEP : 1, now, { nums: d.nums, paused: !live, situation: situation });
    hud(situation); teaching(situation, live);
    if (st.phase === 'offer' && !offerOpen) showOffer();
    if (st.over && !resultShown) endRun();
    if (live && Date.now() - lastSave > 5000) saveRun();
    if (CGM) syncPlay();
    if (moodN++ % 20 === 0) tuneMood();
  }
  var moodN = 0;
  // The very first journey: just before the first marked attack lands, and once when the fire runs low, the fight holds its
  // breath until the right button is pressed. Everybody meets both buttons once, at the moment they matter; nothing in the rules changes.
  function teaching(s, live) {
    if (teach) { if (st.over || !coach || !(teach === 'flare' ? EK.canFlare(st) : EK.canLog(st))) endTeach(); return; }
    if (!live || !coach || st.over || d.autoFlare) return;
    if (!coach.f && s.ready && s.attack && s.attack !== 'shot' && s.impact != null && s.impact <= .7) { coach.f = 1; startTeach('flare', 'btnFlare', 'teach.flare'); }
    else if (coach.f && !coach.l && EK.canLog(st) && st.hp < st.maxHp * .65 && !s.attack) { coach.l = 1; startTeach('log', 'btnLog', 'teach.log'); }
  }
  function startTeach(k, id, words) {
    teach = k; var b = $(id); b.classList.add('teachMe'); $('teach').innerHTML = t(words); placeTeach(b);
    try { b.focus({ preventScroll: true }); } catch (e) { /* the button works without it */ }
  }
  function placeTeach(b) {   // also after the phone is turned while the fight waits
    var el = $('teach'), p = $('play').getBoundingClientRect(), q = b.getBoundingClientRect();
    el.style.bottom = Math.round(p.bottom - q.top + 16) + 'px'; if (el.style.setProperty) el.style.setProperty('--at', Math.round(q.left - p.left + q.width / 2) + 'px'); el.classList.toggle('atRight', q.left - p.left > p.width / 2); el.classList.remove('hidden');
  }
  function endTeach() { teach = ''; $('teach').classList.add('hidden'); $('btnFlare').classList.remove('teachMe'); $('btnLog').classList.remove('teachMe'); lastT = 0; }
  // CrazyGames: gameplayStart only while the fight is really on screen; menus, the pause screen, level-up choices and results stop it
  function syncPlay() {
    if (!CGM) return;
    var on = !!st && !st.over && !resultShown && !paused && !offerOpen && st.phase !== 'offer' && $('play').classList.contains('on') && !$('tut').classList.contains('on');
    if (GA.isPlaying() !== on) GA.setPlaying(on);
  }
  var holdUntil = 0, evoT = 0;
  // the evolution moment: the fight holds for a breath while the field darkens and the name comes up; the book keeps the day
  // the name a weapon had just before an upgrade: an earlier combo's name if it had one, else its own
  function prevName(id, except) { var ks = Object.keys(st.syn), out = nm.sk(id); ks.forEach(function (k) { var s = synDef(k); if (k !== except && s && s.a === id) out = nm.syn(k); }); return out; }
  function evoMoment(id, from) {
    var first = !d.codexE[id], el = $('evoMoment');
    el.innerHTML = '<small>' + esc(t('evolve.banner')) + '</small><b>' + esc(nm.evo(id)) + '</b><span>' + esc(prevName(id, '') + ' → ' + nm.evo(id)) + '<br>' + esc(st && st.deep ? nm.evoD(id) : t('evo.lv', { a: num(from || EK.EVO_LV) })) + '</span><em>' + esc(first ? t('evo.first') : t('evo.since', { a: d.codexE[id] })) + '</em>';
    if (el.style.setProperty) el.style.setProperty('--evo', EKR.EVO_COL[id] || '#fff1a0'); el.classList.add('on');
    root.clearTimeout(bannerT); $('banner').className = 'banner'; $('banner').innerHTML = '';   // nothing else speaks behind the evolution's words
    holdUntil = Date.now() + 1900; root.clearTimeout(evoT); evoT = root.setTimeout(function () { el.classList.remove('on'); }, 3200);
  }
  // praise for what the player already does: one line at a time, the same praise at most once in 3 s, off in settings
  var killN = 0, killT = -99, praiseT = 0, praiseAt = {}, multiT = 0, recBase = 0, recShown = true;
  function praise(big, small, kind) {
    if (!d.praise) return; var n = Date.now(); if (praiseAt[kind] && n - praiseAt[kind] < 3000) return; praiseAt[kind] = n;
    var el = $('praise'); el.innerHTML = '<b>' + esc(big) + '</b>' + (small ? '<small>' + esc(small) + '</small>' : ''); el.className = 'praise ' + kind; el.classList.add('on');
    root.clearTimeout(praiseT); praiseT = root.setTimeout(function () { el.classList.remove('on'); }, 1600);
  }
  function showMulti(n) {
    if (!d.praise) return; var el = $('multi'); el.textContent = t('praise.multi', { a: num(n) }); el.className = 'multi' + (n >= 10 ? ' big' : '');
    var under = root.EKR && EKR.lvY ? EKR.lvY() : 0; el.style.top = under ? Math.round($('cv').offsetTop + under + 11) + 'px' : '';   // under the fire's level, in every window
    el.classList.add('on');
    root.clearTimeout(multiT); multiT = root.setTimeout(function () { el.classList.remove('on'); }, 900);
  }
  // the run's record to beat: this stage's best (free) or today's best (daily); a resumed run that is past it already says nothing
  function recordBase() {
    var b = st.mode === 'free' ? d.best[st.stageNo] : st.mode === 'daily' ? d.daily[st.key.slice(1)] : null;
    recBase = challenge ? Math.max(0, challenge.score) : b && b.score > 0 ? b.score : 0; recShown = !recBase || st.score > recBase;
  }
  // a thin line under the top bar: how far the record of the last journeys still is, and a short cheer the moment it falls
  // journey: waves left until a stage never cleared before is cleared; daily: points to today's best. Shown for the whole run or not at all, so the field never moves
  var bl = null, pendTier = 0, pendLv = 1;
  function bestSetup() {
    bl = null;
    var jr = st.mode === 'free' && !challenge && d.journey && st.stageNo === d.journey.stage;
    if (challenge) bl = { k: 'c' };
    else if (jr) { var b0 = d.journey.b0 != null ? d.journey.b0 | 0 : d.journeyBest | 0; if (b0 > 0) { bl = { k: 'j', b0: b0, T: b0 + 1, key: '' }; recShown = true; } }
    else if (st.mode === 'daily' && recBase > 0) bl = { k: 's' };
    var el = $('bestLine'); el.classList.toggle('hidden', !bl); el.classList.remove('past'); el.textContent = ''; ui.hud.bl = null; ui.hud.blp = null;
  }
  function bestUpdate() {
    if (!bl) return; var txt, past = false;
    if (bl.k === 'j') {
      if (st.stageNo > bl.T || (st.stageNo === bl.T && st.won)) { past = true; txt = t('best.past', { a: EKL.stageShort(bl.b0) }); }
      else {
        var key = st.stageNo + '/' + st.waveClear;
        if (bl.key !== key) { bl.key = key; var r = st.waves - st.waveClear; for (var s2 = st.stageNo + 1; s2 <= bl.T; s2++) r += EK.stageInfo(s2).waves; bl.r = r; }
        txt = t('best.toNew', { a: EKL.stageShort(bl.b0), b: num(bl.r) });
      }
    } else { past = st.score > recBase; txt = bl.k === 'c' ? t(past ? 'best.friendPast' : 'best.friend', { a: num(Math.max(0, recBase + 1 - st.score)) }) : past ? t('best.scorePast') : t('best.score', { a: num(recBase - st.score) }); }
    var el = $('bestLine'); setT(el, 'bl', txt); if (ui.hud.blp !== past) { ui.hud.blp = past; el.classList.toggle('past', past); }
  }
  // the fire grew a colour step: say so once the level-up choice is closed, so the banner is not hidden under the cards
  function tierName(tier) { var nmT = t('tier.c' + (tier <= 0 ? 0 : (tier - 1) % 7 + 1)), r = tier <= 0 ? 0 : Math.floor((tier - 1) / 7); return r ? nmT + t('tier.round', { a: num(r + 1) }) : nmT; }
  function tierBanner() {
    if (!pendTier || offerOpen || st.phase === 'offer' || st.over || $('evoMoment').classList.contains('on')) return; var tr = pendTier; pendTier = 0;
    banner(esc(t('tier.up')) + '<small>' + esc(t('tier.sub', { a: tierName(tr), b: num(pendLv) })) + '</small>', 1800);
  }
  function checkRecord() {
    if (recShown || st.over || st.score <= recBase) return; recShown = true;
    if (!d.praise) return; EKA.record(); praise(t('praise.record'), t(st.mode === 'daily' ? 'praise.recordDaily' : 'praise.recordStage'), 'record');
  }
  function handleEv() {
    var blocks = Math.max(0, (st.blocks || 0) - (ui.reportedBlocks || 0)), perfect = false, burst = false;
    ui.reportedBlocks = st.blocks || 0;
    st.ev.forEach(function (e) { if (e.k === 'perfect') perfect = true; if (e.k === 'flareWarn') burst = true; });
    // Report only events the engine actually produced; never promise an avoided hit.
    if (burst && blocks && !perfect) toast(t('flare.resultBlock', { n: num(blocks) }));

    for (var i = 0; i < st.ev.length; i++) {
      var e = st.ev[i];
      switch (e.k) {
        case 'wave':
          if (e.boss) beat('beat.wave', esc(t('wave.boss')) + '<small>' + esc(t('wave.bossSub', { a: nm.boss(st.stage.boss) })) + '</small>', 2000, 'bossBeat');
          else beat('beat.wave', esc(t('wave.n', { a: e.w })) + (e.w === st.eliteW ? '<small>' + esc(t('wave.elite')) + '</small>' : ''), 1200, 'waveBeat');
          EKA.wave(e.boss); saveRun(); break;
        case 'clear': EKA.clear(); beat('beat.clear', esc(t('beat.clearWave', { a: num(e.w) })), 780, 'held'); break;
        case 'hit': EKA.hit(e.crit); break;
        case 'die': killN = st.t - killT <= 30 ? killN + 1 : 1; killT = st.t; EKA.kill(killN); if (killN >= 3) showMulti(killN); break;
        case 'perfect': EKA.perfect(); praise(t('praise.perfect'), t('praise.perfectSub'), 'perfect'); break;
        case 'coin': EKA.coin(); break;
        case 'lvl': EKA.lvl(); if (EKR.fireTier(e.lv) > EKR.fireTier(e.lv - 1)) { pendTier = EKR.fireTier(e.lv); pendLv = e.lv; } break;
        case 'nova': EKA.nova(); break;
        case 'move': EKA.move(e.id); break;
        case 'flareWarn': EKA.flare(); break;
        case 'syn': EKA.syn(); var sd = synDef(e.id);
          // a combo that leads with a weapon upgrades that weapon's name and look: say so on the banner, level kept
          if (sd && EKL.comboOf(st, sd.a) === e.id) banner(esc(t('syn.upW', { a: prevName(sd.a, e.id), b: nm.syn(e.id) })) + '<small>' + esc(t('syn.upSub', { a: nm.synD(e.id), c: num(e.from || 1) })) + '</small>', 2600, 'evo');
          else toast(t('syn.toast', { a: nm.syn(e.id), b: nm.synD(e.id) }));
          break;
        case 'hurt': ui.lastHurt = { amount: e.d, x: e.x, y: e.y }; EKA.hurt(); if (d.vib && root.navigator && root.navigator.vibrate && Date.now() - vibAt > 400) { vibAt = Date.now(); try { root.navigator.vibrate(12); } catch (x) { } } break;
        case 'revive': EKA.revive(); banner(esc(t('revive')) + '<small>' + esc(t('revive.sub')) + '</small>', 1800); break;
        case 'guard': EKA.lvl(); if (coach && !coach.g) { coach.g = 1; } break;
        case 'log': EKA.pick(); break;
        case 'warn': if (coach && !coach.w && st.flareCd <= 0 && !st.autoFlare) { coach.w = 1; banner(esc(t('coach.2')), 2200, 'beat coach'); } break;
        case 'chest': if (st.phase !== 'offer') toast(t('chest.drop')); break;   // already open: the note would lie over the chest
        case 'evolve': EKA.evolve(); picksShown = -1; evoMoment(e.id, e.from); break;
        case 'hot': if (hotRun !== st.key) { hotRun = st.key; banner('<small>' + esc(t('hot')) + '</small>', 1600); } break;
        case 'chill': banner('<small>' + esc(t('chill')) + '</small>', 1200); break;
        case 'win': EKA.win(); if (bl && bl.k === 'j' && st.stageNo === bl.T && d.praise) { EKA.record(); praise(t('praise.journey'), t('praise.journeySub'), 'record'); }
          if (st.lowFr < 0.1 && d.praise) banner(esc(t('praise.clutch')) + '<small>' + esc(t('praise.clutchSub')) + '</small>', 2400, 'evo'); break;
        case 'lose': EKA.lose(); break;
      }
    }
  }
  function setW(el, key, v) { if (ui.hud[key] !== v) { ui.hud[key] = v; el.style.width = v; } }
  // The text node stays and only its words change: Safari drops a click when the pressed text is replaced before the release.
  function setT(el, key, v) {
    if (ui.hud[key] === v) return; ui.hud[key] = v; var n = el.firstChild;
    if (n && n.nodeType === 3 && n === el.lastChild) n.nodeValue = v; else el.textContent = v;
  }
  // the shared game box look: while auto is on, a light runs around the auto button, the burst it drives and the settings switch
  function syncGlow() { ['btnAuto', 'btnFlare', 'optAutoRow'].forEach(function (id) { $(id).classList.toggle('autoglow', !!d.autoFlare); }); }
  function hud(situation) {
    if ($('skillRow').offsetHeight !== fitB) fit();   // the skill row grew a line: make room
    setT($('hWave'), 'w', st.wave ? t('hud.wave', { a: st.wave, b: st.waves }) : t('hud.prep'));
    setT($('hStage'), 's', runName(st.mode === 'daily' ? { mode: 'daily' } : { stage: st.stageNo }));
    setW($('hHp'), 'hp', Math.max(0, 100 * st.hp / st.maxHp).toFixed(1) + '%');
    setT($('hHpT'), 'hpt', t('hud.fire', { a: num(Math.ceil(Math.max(0, st.hp))), b: num(st.maxHp) }));
    setW($('hXp'), 'xp', Math.min(100, 100 * st.xp / EK.needXp(st.lv)).toFixed(1) + '%');
    setT($('hLv'), 'lv', 'Lv ' + num(st.lv));
    setT($('hGold'), 'g', num(st.gold));
    situation = situation || EK.flareSituation(st);
    var speed = d.speed || 1, seconds = EK.TPS * speed;
    var cd = Math.max(0, Math.ceil(st.flareCd / seconds));
    var impact = (situation.impact / speed).toFixed(speed > 1 ? 2 : 1);
    var timing = { w: Math.round(50 / speed) / 100, d: 3 / speed, s: impact };
    setT($('flareTime'), 'ft', situation.auto ? t('flow.auto') : cd ? t('flow.cooldown', { s: cd }) : t(situation.attack || situation.blocks ? 'flow.interrupt' : ui.desk ? 'flow.readyKey' : 'flow.ready'));
    setT($('logTime'), 'lt', st.logCd > 0 ? t('flow.cooldown', { s: Math.ceil(st.logCd / seconds) }) : '');
    var goal = t('goal.skill', { n: num(st.lv + 1), x: num(Math.max(0, Math.ceil(EK.needXp(st.lv) - st.xp))) });
    if (st.phase === 'fight' && !st.over) {
      if (situation.auto) goal = t('flare.situationAuto');
      else if (situation.blocks) goal = t(situation.ready ? 'flare.situationBlock' : 'flare.situationWait', { n: num(situation.blocks), d: situation.direction ? t('flare.dir.' + EKR.dir(situation.direction)) : t('flare.dir.field'), s: num(cd) });
      else if (situation.bossPlan) goal = t('tactic.' + situation.bossPlan);
      else if (situation.ready && situation.nearby) goal = t('flare.situationNear', { n: num(situation.nearby) });
    }
    if (st.phase === 'fight' && !st.over && situation.attack) goal = t(situation.ready ? 'tell.ready' : situation.auto ? 'tell.auto' : 'tell.cooldown', { a: t('tell.' + situation.attack), s: impact, c: cd });
    if (st.phase === 'fight' && !st.over && situation.stagger) {
      if (!situation.attack && situation.exposed) goal = t('stagger.exposed', { s: (situation.exposed / speed).toFixed(1) });
      else if (!situation.attack) goal = t('stagger.plan', timing);
      else if (situation.attack === 'slam' && situation.ready) goal = t(situation.staggerWindow ? 'stagger.now' : 'stagger.hold', timing);
    }
    if (st.cadence && st.phase === 'fight' && !st.over) {
      var sentinels = st.enemies.filter(function(e){return e.hp>0&&e.pressure;}).sort(function(a,b){return (a.slamT||999)-(b.slamT||999);});
      if (sentinels.length) {
        var si = sentinels[0];
        // "burst now" is only said when the button can do it: not while auto presses it, and not when the recharge outlasts the blow
        if (!situation.auto) { goal = si.slamT > 0 && st.flareCd > si.slamT ? t('pressure.late', { c: cd }) : t('pressure.' + (si.pressure !== 'heavy' ? 'pair' : si.slamT > 0 ? 'heavy' : 'ahead')); if (si.slamT > 0 && st.flareCd <= si.slamT) goal += ' · ' + t('pressure.timer', { s: (si.slamT / seconds).toFixed(1) }) + (cd > 0 ? ' · ' + t('pressure.wait', { c: cd }) : ''); }
        if (sentinels.some(function(e){return e.exposed>0;})) goal = t('pressure.exposed');
      }
    }
    setT($('nextGoal'), 'goal', goal);
    $('nextGoal').classList.toggle('dangerCue', !!(situation.attack && situation.impact <= 0.5));
    $('btnFlare').classList.toggle('leapTarget', !!(situation.attack === 'leap'));
    $('btnFlare').setAttribute('aria-label', t('hud.flare') + (situation.attack ? ': ' + goal : cd ? ' ' + cd + 's' : ''));
    var gh = $('nextGoal').offsetHeight; if (ui.goalHeight !== gh) { ui.goalHeight = gh; fit(); }
    var bb = st.boss && st.boss.hp > 0;
    if (ui.hud.boss !== bb) { ui.hud.boss = bb; $('bossBar').classList.toggle('hidden', !bb); }
    if (bb) { setT($('bossName'), 'bn', nm.boss(st.stage.boss)); setW($('bossHp'), 'bh', (100 * st.boss.hp / st.boss.max).toFixed(1) + '%'); }
    var fr = 1 - st.flareCd / (st.flareCdMax || 1);
    setW($('flareFill'), 'ff', (100 * Math.max(0, Math.min(1, fr))).toFixed(0) + '%');
    var rd = EK.canFlare(st) || (st.autoFlare && st.flareCd <= 0); if (ui.hud.fr !== rd) { ui.hud.fr = rd; $('btnFlare').classList.toggle('ready', rd); }
    // a marked attack is on the field and the burst could break it: the button glows a little more
    var ur = rd && !st.autoFlare && (situation.blocks > 0 || situation.attack === 'shot'); if (ui.hud.ur !== ur) { ui.hud.ur = ur; $('btnFlare').classList.toggle('urge', ur); }
    setW($('logFill'), 'lf', (100 * Math.max(0, Math.min(1, 1 - st.logCd / EK.LOGCD))).toFixed(0) + '%');
    var lr = st.phase === 'fight' && st.logCd <= 0; if (ui.hud.lr !== lr) { ui.hud.lr = lr; $('btnLog').classList.toggle('ready', lr); }
    setT($('btnAuto'), 'au', t(d.autoFlare ? 'hud.auto.on' : 'hud.auto.off'));
    // while auto is on, a light runs round the button's edge so it is plain at a glance
    if (ui.hud.auOn !== !!d.autoFlare) { ui.hud.auOn = !!d.autoFlare; syncGlow(); $('btnAuto').setAttribute('aria-pressed', String(!!d.autoFlare)); }
    checkRecord(); bestUpdate(); tierBanner();
    setT($('btnSpeed'), 'sp', (d.speed || 1) + '×');
    if (picksShown !== st.picks.length) { picksShown = st.picks.length; renderSkills(); }
  }
  function synSkills() { var o = {}; Object.keys(st.syn).forEach(function (id) { var s = synDef(id); o[s.a] = o[s.b] = 1; }); return o; }
  function renderSkills() {
    var syn = synSkills();
    $('skillRow').innerHTML = st.order.map(function (id) { return '<span class="sk' + (syn[id] ? ' syn' : '') + (st.evo[id] ? ' evo' : '') + (EK.tier(st, id) ? ' up' : '') + '">' + icon(id) + tierMark(st, id) + '<u class="skn">' + esc(EKL.skName(st, id)) + ' </u>' + num(EK.shownLv(st, id)) + '</span>'; }).join('') +
      ['ember', 'grow'].map(function (id) { return st.stk[id] ? '<span class="sk">' + icon(id) + '×' + num(st.stk[id]) + '</span>' : ''; }).join('') +
      st.relics.map(function (id) { return '<span class="sk">' + icon(id) + '<u class="skn">' + esc(nm.relic(id)) + '</u></span>'; }).join('');
  }
  // upgraded weapons wear a mark: one star after a combo upgrade, two once evolved
  function tierMark(st, id) { var k = EK.tier(st, id); return k ? '<em class="tier">' + (k > 1 ? '\u2605\u2605' : '\u2605') + '</em>' : ''; }
  function synDef(id) { for (var i = 0; i < EK.SYN.length; i++) if (EK.SYN[i].id === id) return EK.SYN[i]; return null; }
  // the canvas fills the play screen; the renderer fits the field inside it
  // the field sits between the top bar and the skill row above the buttons, so foes never pass under the buttons
  var fitB = -1;
  function fit() {
    if (!$('play').classList.contains('on')) return;
    var ins = null;
    try { var pr = $('play').getBoundingClientRect(), hr = ($('bestLine').classList.contains('hidden') ? $('nextGoal') : $('bestLine')).getBoundingClientRect(), sr = [$('nativeControl'), $('skillRow'), $('btnFlare')].map(function (el) { return el.getBoundingClientRect(); }).filter(function (q) { return q.height; }).reduce(function (m, q) { return Math.min(m, q.top); }, pr.bottom); if (pr.height > 0) ins = { t: hr.bottom - pr.top + 2, b: pr.bottom - sr + 2 }; } catch (e) { ins = null; }
    fitB = $('skillRow').offsetHeight; EKR.resize(ins);
  }
  root.addEventListener && root.addEventListener('resize', function () { fit(); if (teach) placeTeach($(teach === 'flare' ? 'btnFlare' : 'btnLog')); });
  root.addEventListener && root.addEventListener('orientationchange', function () { root.setTimeout(fit, 250); });

  // ---------------------------------------------------------------- the field itself needs no taps: you are the fire, it fights on its own
  var cvEl = $('cv');
  if (root.PointerEvent) cvEl.addEventListener('pointerdown', function () { EKA.unlock(); });
  else cvEl.addEventListener('touchstart', function () { EKA.unlock(); }, { passive: true });
  function pauseFocus() {
    var game = $('play'), trigger = $('btnResume');
    game.setAttribute('inert', '');
    if (trigger.focus) trigger.focus({ preventScroll: true });
  }
  function resumeFocus(restore) {
    var game = $('play'), trigger = $('btnPause');
    if (game.removeAttribute) game.removeAttribute('inert');
    if (restore && trigger.focus) trigger.focus({ preventScroll: true });
  }
  function dialogTab(ev) {
    if (ev.key !== 'Tab') return false;
    // Every open overlay owns Tab; never send keyboard focus to the covered screen.
    var panel = padScope();
    if (!panel || !panel.classList.contains('overlay') || !panel.classList.contains('on')) return false;
    var buttons = Array.prototype.filter.call(panel.querySelectorAll('button, a[href], input, textarea, select, summary'), function (b) { return b.tabIndex >= 0 && !b.hidden && !b.disabled && !b.closest('[inert]') && !b.classList.contains('hidden') && (!b.getClientRects || b.getClientRects().length); });
    if (!buttons.length) return false;
    var at = buttons.indexOf(doc.activeElement);
    var next = at < 0 ? (ev.shiftKey ? buttons.length - 1 : 0) : (at + (ev.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    ev.preventDefault(); buttons[next].focus(); return true;
  }
  function nativeOwned(e) {
    for (var node = e.target; node && node !== doc.body; node = node.parentElement) {
      if (/^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(node.tagName) || node.isContentEditable) return true;
    }
    return false;
  }
  // A letter shortcut follows the physical key when the key itself is not a Latin letter (Korean input mode), and ignores Caps Lock.
  function keyOf(e) {
    var k = e.key || '', m = /^Key([A-Z])$/.exec(e.code || '');
    if (/^[a-z]$/i.test(k)) return k.toLowerCase();
    return m && (k.length <= 1 || k === 'Process' || k === 'Unidentified') ? m[1].toLowerCase() : k;
  }
  function typing(e) { var n = e.target; return !!n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)); }
  // A button pressed with the mouse keeps focus, so the next Space would press it again (pause, speed) instead of playing.
  // Hand the keyboard back to the field. Keyboard and touch presses keep their focus.
  doc.addEventListener('click', function (ev) {
    if (ev.pointerType === undefined ? !(ev.detail > 0) : ev.pointerType !== 'mouse') return;
    var game = $('play'), at = doc.activeElement;
    if (at && at.tagName === 'BUTTON' && game.classList.contains('on') && game.contains(at) && game.focus) game.focus({ preventScroll: true });
  });
  root.addEventListener && root.addEventListener('keydown', function (e) {
    // A held pause shortcut must not resume the run on keyboard auto-repeat.
    // Tab intentionally keeps repeating so keyboard traversal remains native.
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var k = keyOf(e);
    if ($('drill').classList.contains('on')) { drillKeys(e); return; }
    if (dialogTab(e)) return;
    if ($('offer').classList.contains('on')) {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      if (!e.repeat && st && st.offer && st.offer.kind === 'chest' && !nativeOwned(e) && (e.key === 'Enter' || e.key === ' ' || k === 'f')) {
        e.preventDefault(); takeChest(); return;
      }
      if (!e.repeat && e.key === 'Escape' && !$('buildBox').classList.contains('hidden')) {
        e.preventDefault(); $('buildBox').classList.add('hidden'); $('btnBuild').focus();
      }
      if (!e.repeat && /^[1-4]$/.test(e.key) && st && st.offer && st.offer.kind !== 'chest') {
        var card = $('offerCards').querySelector('[data-i="' + (+e.key - 1) + '"]');
        if (card) { e.preventDefault(); card.click(); }
      }
      return;
    }
    if (e.repeat) return;
    if (e.key === 'Escape' && !$('pause').classList.contains('on')) {
      var panel = padScope();
      if (panel && CLOSER[panel.id]) { e.preventDefault(); $(CLOSER[panel.id]).click(); return; }
    }
    if (e.key === 'Escape' || (k === 'p' && !typing(e))) {
      if ($('pause').classList.contains('on')) { e.preventDefault(); $('btnResume').click(); }
      else if (st && !$('offer').classList.contains('on') && !$('tut').classList.contains('on') && !$('result').classList.contains('on')) { e.preventDefault(); pauseGame(); }
      return;
    }
    if (nativeOwned(e) && !($('play').contains(e.target) && /^[fel]$/.test(k))) return;
    if (!st && $('title').classList.contains('on') && e.key === 'Enter' && !(doc.querySelector && doc.querySelector('.overlay.on'))) { e.preventDefault(); $('btnPlay').click(); return; }
    if (!st || paused || !$('play').classList.contains('on')) return;
    if (e.key === ' ' || k === 'f' || e.key === 'Enter') { doFlareBtn(); e.preventDefault && e.preventDefault(); }
    else if (k === 'l' || k === 'e') { e.preventDefault(); doLogBtn(); }
  });
  // Standard pads only. Device index and id together identify the selected controller.
  // Edge-triggered input and neutral arming prevent a held A/Start
  // from starting, spending a burst or resuming after connection/focus changes.
  var CLOSER = { drill: 'drillClose', pause: 'btnResume', camp: 'btnCampClose', codex: 'btnCodexClose', settings: 'btnSetClose', verify: 'btnVerifyClose', tut: 'btnTutOk' };
  function standardPad() {
    var pads = []; try { pads = root.navigator && root.navigator.getGamepads ? root.navigator.getGamepads() : []; } catch (e) { }
    if (padIndex != null && pads[padIndex] && pads[padIndex].connected !== false && pads[padIndex].mapping === 'standard') return pads[padIndex];
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected !== false && pads[i].mapping === 'standard') return pads[i];
    return null;
  }
  function padScope() {
    var overlays = doc.querySelectorAll ? doc.querySelectorAll('.overlay.on') : [], visible = null;
    for (var i = 0; i < overlays.length; i++) if (overlays[i].getClientRects().length) visible = overlays[i];
    return visible || ($('title').classList.contains('on') ? $('title') : null);
  }
  function padTargets(scope) {
    if (!scope || !scope.querySelectorAll) return [];
    return Array.prototype.filter.call(scope.querySelectorAll('button, a[href], input[type=checkbox], input[type=radio]'), function (b) {
      return !b.disabled && !b.hidden && !b.closest('[inert]') && b.getClientRects().length;
    });
  }
  function padBack(scope) {
    if (!scope) return;
    if (scope.id === 'offer' && !$('buildBox').classList.contains('hidden')) { $('buildBox').classList.add('hidden'); $('btnBuild').focus(); return; }
    var close = CLOSER[scope.id];
    if (close && $(close)) $(close).click();
  }
  function pollPad() {
    padLooping = false;
    if (doc.hidden || (doc.hasFocus && !doc.hasFocus())) { if (padOwnsPlay && st && !st.over) pauseGame(); padArmed = false; padPrev = []; padDir = 0; return; }
    var p = standardPad();
    if (!p) {
      if (padConnected) { var owned = padOwnsPlay && st && !st.over; padConnected = false; padIndex = null; padId = null; padArmed = false; padPrev = []; padDir = 0; if (owned) pauseGame(); padOwnsPlay = false; syncNative(); toast(t(owned ? 'pad.lost' : 'pad.detached')); }
      return;
    }
    if (!padConnected || padIndex !== p.index || padId !== p.id) { if (padConnected && padOwnsPlay && st && !st.over) pauseGame(); padOwnsPlay = false; padConnected = true; padIndex = p.index; padId = p.id; padArmed = false; padPrev = []; padDir = 0; syncNative(); fit(); }
    var down = Array.prototype.map.call(p.buttons || [], function (b) { return !!(b && (b.pressed || b.value > 0.5)); });
    // CrazyGames: while an ad is asked for or plays, the pad does nothing, and a button held through it must be let go first
    if (CGM && GA.busy && GA.busy()) { padArmed = false; padPrev = down; padLooping = true; raf(pollPad); return; }
    var ax = p.axes || [], dir = down[12] || ax[1] < -0.6 ? -1 : down[13] || ax[1] > 0.6 ? 1 : down[14] || ax[0] < -0.6 ? -1 : down[15] || ax[0] > 0.6 ? 1 : 0;
    if (!dir && padDir && ax.some(function (v) { return Math.abs(v) >= 0.3; })) dir = padDir;
    var neutral = !down.some(Boolean) && ax.every(function (v) { return Math.abs(v) < 0.3; });
    if (!padArmed) { if (neutral) padArmed = true; padPrev = down; padDir = dir; }
    else {
      var edge = function (n) { return down[n] && !padPrev[n]; }, scope = padScope();
      if (edge(9)) { if (scope && scope.id === 'pause') { padOwnsPlay = true; $('btnResume').click(); } else if (!scope && st && !st.over) { padOwnsPlay = true; pauseGame(); } }
      else if (edge(1)) { if (scope && scope.id === 'pause') padOwnsPlay = true; padBack(scope); }
      else if (scope) {
        var targets = padTargets(scope), at = targets.indexOf(doc.activeElement);
        if (dir && !padDir && targets.length) { at = at < 0 ? (dir > 0 ? 0 : targets.length - 1) : (at + dir + targets.length) % targets.length; targets[at].focus(); targets[at].scrollIntoView({ block: 'nearest' }); }
        if (edge(0)) { var chosen = targets.indexOf(doc.activeElement) >= 0 ? doc.activeElement : scope.id === 'title' ? $('btnPlay') : targets[0]; if (chosen) { chosen.click(); if (st && !paused && $('play').classList.contains('on')) padOwnsPlay = true; } }
      } else if (st && !paused && !st.over && !offerOpen) { if (edge(0)) { padOwnsPlay = true; doFlareBtn(); } if (edge(2)) { padOwnsPlay = true; doLogBtn(); } }
      padPrev = down; padDir = dir;
    }
    padLooping = true; raf(pollPad);
  }
  function wakePad() { if (!padLooping && !doc.hidden) { padLooping = true; raf(pollPad); } }
  if (root.addEventListener) {
    root.addEventListener('gamepadconnected', function (ev) { if (ev.gamepad && ev.gamepad.mapping !== 'standard') return; padArmed = false; padPrev = []; padDir = 0; wakePad(); });
    root.addEventListener('gamepaddisconnected', function (ev) { if (ev.gamepad && ev.gamepad.index !== padIndex) return; var owned = padConnected && padOwnsPlay && st && !st.over; if (owned) pauseGame(); padOwnsPlay = false; padConnected = false; padIndex = null; padId = null; padArmed = false; padPrev = []; padDir = 0; syncNative(); toast(t(owned ? 'pad.lost' : 'pad.detached')); wakePad(); });
    root.addEventListener('blur', function () { padArmed = false; padPrev = []; padDir = 0; if (padConnected && padOwnsPlay && st && !st.over) pauseGame(); });
    root.addEventListener('focus', function () { padArmed = false; padPrev = []; padDir = 0; if (standardPad()) wakePad(); });
    root.addEventListener('pointerdown', function () { padOwnsPlay = false; }, true);
    root.addEventListener('touchstart', function () { padOwnsPlay = false; }, { passive: true, capture: true });
    root.addEventListener('keydown', function () { padOwnsPlay = false; }, true);
    doc.addEventListener('visibilitychange', function () { padArmed = false; padPrev = []; padDir = 0; if (!doc.hidden && standardPad()) wakePad(); });
  }
  if (standardPad()) wakePad();
  function doFlareBtn() {
    if (!st || paused || st.over) return;
    if (st.autoFlare) { toast(t('flare.auto')); return; }
    if (!EK.canFlare(st)) { if (st.phase === 'fight') toast(t('flare.wait')); return; }
    var before = EK.flareSituation(st), blocks = st.blocks || 0, shots = st.foeShots.length;
    if (EK.flare(st) && (st.blocks || 0) === blocks) {
      toast(t(shots > st.foeShots.length ? 'flow.clearedShots' : before.nearby ? 'flow.damageBurst' : 'flow.emptyBurst', { n: shots - st.foeShots.length }));
    }
  }
  function doLogBtn() {
    if (!st || paused || st.over) return;
    if (st.autoFlare) { toast(t('log.auto')); return; }
    if (st.phase !== 'fight') return;
    if (st.logCd > 0) { toast(t('log.wait')); return; }
    if (st.hp >= st.maxHp) { toast(t('log.full')); return; }
    EK.addLog(st);
  }
  $('btnFlare').addEventListener('click', doFlareBtn);
  $('btnLog').addEventListener('click', doLogBtn);
  $('btnAuto').addEventListener('click', function () { d.autoFlare = !d.autoFlare; save(); syncAuto(); toast(t(d.autoFlare ? 'auto.on' : 'auto.off')); });
  $('btnSpeed').addEventListener('click', function () { d.speed = d.speed === 1 ? 2 : d.speed === 2 ? 3 : 1; save(); });
  function pauseGame() {
    if (!st || st.over || paused || offerOpen) return;
    // a first-time tip stands above everything, so it steps aside for the pause screen and comes back with the fight
    if (teach) { coach[teach === 'flare' ? 'f' : 'l'] = 0; endTeach(); }
    paused = true; $('toast').classList.remove('on'); var saved = saveRun(); EKA.pause(); tuneMood(); $('pauseBuild').innerHTML = buildHtml();
    ui.quitArm = false; $('btnGiveUp').textContent = t(st.mode === 'free' && !challenge ? 'pause.endJourney' : 'pause.endRun');
    syncNative(); $('pauseSaveStatus').textContent = t(saved ? 'pause.sub' : 'pause.unsaved'); openO('pause'); syncPlay();
  }
  $('btnPause').addEventListener('click', pauseGame);
  $('btnResume').addEventListener('click', function () { if (!st || !paused) return; closeO('pause', true); paused = false; lastT = 0; EKA.unlock(); syncPlay(); });
  function goHome() { st = null; challenge = null; GA.setPlaying(false); show('title'); refreshTitle(); tuneMood(); readHash(); }
  $('btnHome').addEventListener('click', function () { if (!saveRun()) { $('pauseSaveStatus').textContent = t(saveConflict ? 'save.conflict' : 'pause.unsaved'); return; } closeO('pause'); paused = false; goHome(); });
  $('btnGiveUp').addEventListener('click', function () {
    // ending a journey throws away the carried keeper, so it asks for a second tap
    if (st.mode === 'free' && !challenge && !ui.quitArm) { ui.quitArm = true; $('btnGiveUp').textContent = t('pause.endArm'); return; }
    closeO('pause'); paused = false; EK.quit(st);
  });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) { if (st && !st.over && $('play').classList.contains('on')) { if (!offerOpen) pauseGame(); else saveRun(); } } else if ($('title').classList.contains('on')) dailyPreview(); });
  root.addEventListener && root.addEventListener('pagehide', function () { if (st && !st.over) saveRun(); });
  // an ad break (only ever between runs) pauses the sound, and the game if one is somehow open
  var adPause = function () { if (st && !st.over && $('play').classList.contains('on')) pauseGame(); EKA.pause(); };
  if (GA.onPause) GA.onPause(adPause); else if (GA.hooks) GA.hooks({ pause: adPause });

  // ---------------------------------------------------------------- picking
  function combatPreview(id) {
    var p=EK.choiceCombat(st,id);if(!p)return '';
    var keys=['armor','regen','burst','hp','taken','dmg','cdr','crit','area'];
    var rows=keys.filter(function(k){return Math.abs(p.before[k]-p.after[k])>0.00001;}).slice(0,2);
    var fmt=function(n){return String(Math.round(n*100)/100);};
    return rows.length?'<p class="choiceCombat">'+esc(t('pressure.preview'))+' '+rows.map(function(k){return esc(t('pressure.stat.'+k))+' '+(k==='crit'?fmt(p.before[k]*100)+'%':fmt(p.before[k]))+' → '+(k==='crit'?fmt(p.after[k]*100)+'%':fmt(p.after[k]));}).join(' · ')+'</p>':'';
  }
  // an open and a closed padlock, drawn like the skill marks beside them
  var LOCK = ['M8 11V7.5a4 4 0 0 1 7.6-1.7', 'M8 11V7.5a4 4 0 0 1 8 0V11'].map(function (d, i) { return '<svg class="lockIcon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="' + d + '"/><rect x="5.5" y="11" width="13" height="9" rx="2.5"' + (i ? ' fill="currentColor"' : '') + '/></svg>'; });
  function showOffer() {
    offerOpen = true; syncPlay();
    var o = st.offer, chest = o.kind === 'chest';
    $('offerThreat').classList.toggle('hidden', chest);
    $('offerCards').classList.toggle('hidden', chest); $('chestBox').classList.toggle('hidden', !chest);
    $('btnChestTake').classList.toggle('hidden', !chest); $('offerTools').classList.toggle('hidden', chest);
    $('buildBox').classList.add('hidden');
    if (chest) { $('offerLockHint').textContent = ''; showChest(o); openO('offer'); return; }
    var relic = o.kind === 'relic', prep = st.wave === 0;
    $('offerTitle').textContent = t(relic ? 'offer.relic' : prep ? 'offer.prep' : 'offer.lvl');
    var sub = t(relic ? 'offer.relicSub' : prep ? 'offer.prepSub' : 'offer.lvlSub') + (o.left > 0 ? t('offer.more', { a: o.left }) : '');
    if (coach && !coach.o && !relic) { coach.o = 1; sub = t('coach.3') + ' · ' + sub; }
    var lh = ui.lastHurt; $('offerThreat').classList.toggle('hidden', !lh);   // before the first hit there is nothing to tell
    $('offerThreat').textContent = lh ? t('offer.lastHurt', { a: num(Math.ceil(lh.amount)), b: t('offer.from.' + EKR.dir(Math.abs(lh.x - EK.FIREX) >= Math.abs(lh.y - EK.FIREY) ? (lh.x < EK.FIREX ? 'left' : 'right') : (lh.y < EK.FIREY ? 'up' : 'down'))) }) : '';
    $('offerSub').textContent = sub + (root.matchMedia && root.matchMedia('(pointer:fine)').matches ? ' · ' + t('offer.keys', { n: o.ch.length }) : '');
    $('offerCards').innerHTML = o.ch.map(function (id, i) {
      var exactPreview=combatPreview(id);
      if (EK.RELICS[id]) return '<button class="ocard relic" style="--c:' + (REL[id] || REL.star)[1] + '" data-i="' + i + '">' + icon(id) + '<div><b>' + esc(nm.relic(id)) + '</b><span class="lv">' + esc(t('offer.relicTag')) + '</span><p>' + esc(nm.relicD(id)) + '</p>'+exactPreview+'</div></button>';
      if (EK.FILLERS[id]) return '<button class="ocard" style="--c:' + (FILL[id] ? FILL[id][1] : '#8fa3b8') + '" data-i="' + i + '">' + icon(id) + '<div><b>' + esc(nm.filler(id)) + '</b><p>' + esc(nm.fillerD(id)) + '</p></div></button>';
      var L = EK.lvAll(st, id), LS = L ? EK.shownLv(st, id) : 0, sk = EK.SK[id], hints = EK.synHint(st, id);
      var evoSoon = EK.EVO[id] && !st.evo[id] && L + 1 >= EK.evoLv(st) && EK.SYN.some(function (s) { return st.syn[s.id] && (s.a === id || s.b === id); });
      var locked = st.lock === id, plan = EKS.choicePlan(st, id), combo = plan.combos[0];
      // Show the nearest combination already supported by the player's build.
      // These are exact engine level requirements, never a recommendation or simulated pick.
      var signal = plan.combos.filter(function (path) { return EK.lvAll(st, path.other) > 0 && path.after < path.before; })[0];
      var signalHtml = signal ? '<span class="choiceSignal' + (signal.ready ? ' ready' : '') + '" data-choice-synergy="' + esc(signal.id) + '" title="' + esc(t(signal.ready ? 'offer.comboNow' : 'offer.comboPath', { a: nm.syn(signal.id), b: signal.before, c: signal.after })) + '">' +
        esc(t(signal.ready ? 'offer.signalReady' : 'offer.signalNext', { a: nm.syn(signal.id), b: signal.after })) +
        '<span class="choiceTrack" aria-hidden="true"><span style="width:' + (100 * (2 * EK.SYN_LV - signal.after) / (2 * EK.SYN_LV)) + '%"></span></span></span>' : '';
      var intent = '<p class="choiceCost">' + esc(t(plan.newSlot ? 'offer.slotNew' : 'offer.slotUpgrade', { a: plan.used + (plan.newSlot ? 1 : 0), b: plan.cap, c: t('offer.slot.' + plan.kind) })) + '</p>';
      if (combo) intent += '<p class="choiceCombo">' + esc(t(combo.ready ? 'offer.comboNow' : 'offer.comboPath', { a: nm.syn(combo.id), b: combo.before, c: combo.after })) + '</p>';
      return '<div class="ocw" style="--c:' + COL[id] + '"><button class="ocard' + (locked ? ' locked' : '') + (signal && signal.ready ? ' comboReady' : '') + '" data-i="' + i + '">' + icon(id) + '<div><b>' + tierMark(st, id) + esc(EKL.skName(st, id)) + '</b><span class="lv">' + esc(L ? t('offer.lvUp', { a: num(LS), b: num(LS + 1) }) : t(sk.kind === 'w' ? 'offer.new.w' : 'offer.new.p')) + '</span><p>' + esc(EKL.skillDesc(id, L)).replace(/ (?=[+−×]\d)/g, '\u00a0') + '</p>' + signalHtml + '</div></button>' +
        (o.kind === 'skill' ? '<button class="lockb' + (locked ? ' on' : '') + '" data-lock="' + i + '" aria-pressed="' + locked + '" aria-label="' + esc(t(locked ? 'offer.unlock' : 'offer.lock')) + '">' + LOCK[locked ? 1 : 0] + '</button>' : '') +
        '<details class="choiceMore"><summary>' + esc(t('flow.choiceMore')) + '</summary>' + exactPreview + '<p class="choiceRole">' + esc(t('role.' + id)) + '</p>' + intent + '<p class="currentEffect">' + esc(t('offer.currentEffect')) + ' ' + esc(L ? t('offer.currentLevel', { a: num(LS) }) : t('offer.notOwned')) + '</p>' +
        hints.map(function (h) { var s = synDef(h.id), other = s.a === id ? s.b : s.a; return '<div class="hint' + (h.done ? ' done' : '') + '">' + esc(h.done ? t('offer.synDone', { a: nm.syn(h.id) }) : t('offer.synWith', { a: nm.sk(other), b: nm.syn(h.id), c: EK.SYN_LV })) + '</div>'; }).join('') +
        (evoSoon ? '<div class="hint done">' + esc(t(st.deep ? 'offer.evoHint2' : 'offer.evoHint')) + '</div>' : '') + '</details></div>';
    }).join('');
    $('offerLockHint').textContent = o.kind === 'skill' ? t(st.lock ? 'offer.lockOn' : 'offer.lockHint', { a: st.lock ? EKL.skName(st, st.lock) : '' }) : '';
    $('rerollN').textContent = st.rerolls; $('btnReroll').disabled = st.rerolls <= 0; $('btnReroll').style.opacity = st.rerolls > 0 ? 1 : 0.45;
    openO('offer');
  }
  // a chest: the reward slots spin and stop one by one, each a little higher in pitch; a tap shows the rest at once
  var chestT = 0;
  function rwInfo(rw) {
    var k = rw.charAt(0), id = rw.slice(2);
    if (k === 'E') return { ic: '<b>✨</b>', txt: t('rw.E', { a: nm.sk(id), b: nm.evo(id) }), evo: 1 };
    if (k === 'R') return { ic: '<b>◆</b>', txt: t('rw.R') };
    if (k === 'L') return { ic: icon(id), txt: t('rw.L', { a: EKL.skName(st, id) }) };
    if (k === 'G') return { ic: '<b>●</b>', txt: t('rw.G', { a: num(10 * st.depth * st.m.gold) }) };
    return { ic: '<b>♥</b>', txt: t('rw.H') };
  }
  // the chest's grade: its colour climbs white, green, blue, purple, gold one step at a time and stops; what is inside is the same as before
  // (the grade only names how good the chest already is: more rewards and an evolution make a better grade)
  var GRADE_N = 5;
  function chestGrade(o) {
    var n = o.rw.length, g = n >= 5 ? 4 : (o.big && n >= 3) ? 3 : n >= 3 ? 2 : n >= 2 ? 1 : 0;
    if (o.rw.some(function (rw) { return rw.charAt(0) === 'E'; })) g++;
    return Math.min(GRADE_N - 1, g);
  }
  // a painted chest: shut while its colour climbs, then the lid stands open with light coming out; a boss's chest wears a crown
  function chestPic(big, open) {
    return '<svg class="chestPic' + (open ? ' open' : '') + '" viewBox="0 0 160 136" aria-hidden="true">' +
      (open ? '<defs><linearGradient id="chestBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></linearGradient></defs><path class="cbeam" d="M34 66 4 2h152l-30 64Z"/><path class="cbeam in" d="M54 66 42 6h76l-12 60Z"/>' : '') + '<ellipse cx="80" cy="126" rx="64" ry="8" fill="#0006"/>' +
      (open ? '<path d="M22 60Q26 28 44 28h72q18 0 22 32Z" fill="#4a2a16"/><path d="M30 58q4-23 18-23h64q14 0 18 23Z" fill="#2b170c"/><path class="cband" d="M22 60q4-32 22-32h72q18 0 22 32h-7q-3-25-16-25H45q-13 0-16 25Z"/><ellipse class="cglow" cx="80" cy="62" rx="54" ry="10"/><path class="cgold" d="M34 66q8-16 18-8 8-13 20-4 10-12 21-1 11-9 18 4 10-6 15 9Z"/>'
        : '<path d="M20 68V52q0-26 26-26h68q26 0 26 26v16Z" fill="#8a4f28"/><path d="M28 50q2-16 18-16h68q16 0 18 16Z" fill="#ffffff1c"/><path class="cband" d="M20 68V52q0-26 26-26h6q-20 4-20 26v16ZM140 68V52q0-26-26-26h-6q20 4 20 26v16ZM20 62h120v7H20Z"/>') +
      '<path d="M20 66h120v46q0 10-10 10H30q-10 0-10-10Z" fill="#7a431f"/><path d="M20 84h120M20 102h120" stroke="#5a2f15" stroke-width="3"/><path class="cband" d="M20 66h12v56h-2q-10 0-10-10ZM128 66h12v46q0 10-10 10h-2ZM20 66h120v7H20Z"/>' +
      '<rect class="cband" x="67" y="' + (open ? 66 : 58) + '" width="26" height="28" rx="6"/><path d="M80 ' + (open ? 75 : 67) + 'a5 5 0 0 1 3 9l1 5h-8l1-5a5 5 0 0 1 3-9Z" fill="#3a2010"/>' +
      (big ? '<path d="M62 24 58 4l12 8 10-12 10 12 12-8-4 20Z" fill="#ffd34d" stroke="#8a5a10" stroke-width="2"' + (open ? ' transform="translate(0 2)"' : '') + '/>' : '') + '</svg>';
  }
  function drawChest() {
    var o = ui.chest, n = o.rw.length, gs = o.step >= o.g;
    $('chestBox').innerHTML = '<div class="chestHead g' + o.step + (gs ? ' stop' : '') + '" style="flex-basis:100%">' + chestPic(o.big, o.shown > 0) + '<span class="grade">' + esc(t('grade.' + o.step)) + '</span></div>' + o.rw.map(function (rw, i) {
      if (i >= o.shown) return '<div class="slot' + (calm || !gs ? '' : ' spin') + '"><b>?</b></div>';
      var r = rwInfo(rw); return '<div class="slot got' + (i < o.shown - 1 && !calm ? ' was' : '') + (r.evo ? ' evo' : '') + '">' + r.ic + '<span>' + esc(r.txt) + '</span></div>';
    }).join('');
    if (o.shown >= n) $('offerSub').textContent = n > 1 ? t('offer.chestSubN', { a: n }) : t('offer.chestSub1');
  }
  function climb() {
    var o = ui.chest; if (!o || !offerOpen || st.offer !== o.offer) return;
    if (o.step < o.g) { o.step++; EKA.grade(o.step, o.step >= o.g); drawChest(); }
    chestT = root.setTimeout(o.step < o.g ? climb : revealNext, o.step < o.g ? 220 : 420);
  }
  function revealNext() {
    var o = ui.chest; if (!o || !offerOpen || st.offer !== o.offer || o.shown >= o.rw.length) return;
    EKA.chest(o.shown, o.rw.length); o.shown++; drawChest();
    if (o.shown < o.rw.length) chestT = root.setTimeout(revealNext, 420);
  }
  function showChest(o) {
    root.clearTimeout(chestT);
    ui.chest = { offer: o, rw: o.rw, big: o.big, shown: calm ? o.rw.length : 0 };
    ui.chest.g = chestGrade(ui.chest); ui.chest.step = calm ? ui.chest.g : 0;
    $('offerTitle').textContent = t('offer.chest'); $('offerSub').textContent = t('offer.chestSub');
    drawChest();
    if (!calm) chestT = root.setTimeout(ui.chest.g > 0 ? climb : revealNext, 380); else EKA.chest(o.rw.length - 1, o.rw.length);
  }
  function revealAll() { var o = ui.chest; if (!o) return; root.clearTimeout(chestT); if (o.shown < o.rw.length || o.step < o.g) { o.step = o.g; o.shown = o.rw.length; EKA.chest(o.shown - 1, o.shown); drawChest(); } }
  function takeChest() {
    var o = ui.chest;
    if (o && o.offer === st.offer && (o.shown < o.rw.length || o.step < o.g)) { revealAll(); return; }
    root.clearTimeout(chestT); ui.chest = null; doPick(0);
  }
  $('chestBox').addEventListener('click', revealAll);
  $('btnChestTake').addEventListener('click', takeChest);
  $('offerCards').addEventListener('click', function (e) {
    var lk = e.target.closest ? e.target.closest('[data-lock]') : null;
    if (lk) {
      var index = +lk.dataset.lock;
      if (st && st.phase === 'offer' && EK.lock(st, index)) {
        EKA.pick(); offerOpen = false; showOffer(); saveRun();
        var lock = $('offerCards').querySelector && $('offerCards').querySelector('[data-lock="' + index + '"]');
        if (lock && lock.focus) lock.focus({ preventScroll: true });
      }
      return;
    }
    var x = e.target.closest ? e.target.closest('[data-i]') : e.target; if (!x || x.dataset.i == null) return;
    doPick(+x.dataset.i);
  });
  function doPick(i) { if (!st || st.phase !== 'offer') return; if (EK.pick(st, i)) { EKA.pick(); closeO('offer', true); offerOpen = false; picksShown = -1; saveRun(); handleEv(); } }
  $('btnReroll').addEventListener('click', function () { if (st && EK.reroll(st)) { offerOpen = false; showOffer(); saveRun(); } });
  $('btnBuild').addEventListener('click', function () { var b = $('buildBox'); b.innerHTML = buildHtml(); b.classList.toggle('hidden'); if (!b.classList.contains('hidden') && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); });
  function buildHtml() {
    if (!st) return '';
    var s = st.order.map(function (id) { return tierMark(st, id) + esc(EKL.skName(st, id)) + ' ' + num(EK.shownLv(st, id)) + (st.evo[id] ? ' (' + esc(t('build.evo')) + ')' : ''); }).join(' · ');
    var syn = Object.keys(st.syn).map(function (id) { return nm.syn(id); }).join(', ');
    var rel = st.relics.map(function (id) { return nm.relic(id); }).join(', ');
    return '<div>' + s + '</div>' + (syn ? '<div>' + esc(t('build.syn', { a: syn })) + '</div>' : '') + (rel ? '<div>' + esc(t('build.rel', { a: rel })) + '</div>' : '') +
      '<div>' + esc(t('build.line', { a: num(Math.ceil(st.hp)), b: num(st.maxHp), c: st.rerolls, d: st.revives })) + '</div>';
  }

  // ---------------------------------------------------------------- result
  $('btnResSkip').addEventListener('click', function () { $('result').classList.remove('revealStars'); $('btnResSkip').classList.add('hidden'); });
  function codexName(c) { var k = c.charAt(0), id = c.slice(2); return k === 'k' ? nm.sk(id) : k === 's' ? nm.syn(id) : k === 'r' ? nm.relic(id) : k === 'e' ? nm.evo(id) : id; }
  function endRun() {
    resultShown = true; offerOpen = false; closeO('offer'); root.clearTimeout(chestT);
    GA.setPlaying(false); tuneMood();
    var sum = EK.summary(st), code = EK.shareCode(st), out = null, news = [];
    ui.lastCode = code;
    var jSnap = CGM && d.journey ? JSON.parse(JSON.stringify(d.journey)) : null;   // CrazyGames continue: the journey as it stood when this stage began
    if (challenge) { sum.gold = 0; EKS.finishChallenge(d); save(); }
    else { out = EKS.recordRun(d, sum, { code: code, day: isoDay() }); save(); ui.ch = 0; }
    if (!d.tut) { d.tut = true; save(); }
    coach = null;
    $('result').classList.toggle('victory', sum.won);
    $('resTitle').textContent = t(sum.won ? 'res.win' : sum.quit ? 'res.quit' : 'res.lose');
    $('resSub').textContent = runName(sum) + ' · ' + nm.hero(sum.hero);
    $('resScore').textContent = num(sum.score); $('resGold').textContent = '+' + num(sum.gold + (out && out.starGold ? out.starGold : 0));   // one gold number: the run's gold and the star reward together
    $('resStats').innerHTML = esc(t('res.stats', { a: sum.wave, b: sum.waves, c: num(sum.kills), d: num(sum.lv), e: Math.floor(sum.secs / 60), f: sum.secs % 60 })) + '<br>' +
      (out && out.journeyNext ? '' : st.order.map(function (id) { return tierMark(st, id) + esc(EKL.skName(st, id)) + ' ' + num(EK.shownLv(st, id)); }).join('\u00a0· '));   // a won stage lists the same skills above, as the ones that go on
    if (challenge) news.push(sum.score > challenge.score ? t('res.chBeat', { a: num(challenge.score) }) : t('res.chShort', { a: num(challenge.score), b: num(challenge.score - sum.score) }));
    if (out) {
      if (out.chapterDone) news.push(out.chapterDone < NCH ? t('res.chapter', { a: out.chapterDone }) : t('res.all40'));
      if (out.starGold) news.push(t('res.stars', { a: out.newStars, b: num(out.starGold) }));
      out.newHeroes.forEach(function (h) { news.push(t('res.hero', { a: nm.hero(h), b: nm.heroD(h) })); });
      if (out.newCodex.length) news.push(t('res.codex', { a: out.newCodex.slice(0, 6).map(codexName).join(', ') }) + (out.newCodex.length > 6 ? t('res.codexMore', { a: out.newCodex.length - 6 }) : ''));
      if (out.masteryUp) news.push(t('res.mastery', { a: num(out.masteryUp) }));
      if (sum.mode === 'daily' && out.dailyBest) news.push(t('res.dailyBest'));
      if (sum.mode === 'free' && out.newBest && !out.newClear) news.push(t('res.stageBest'));
      if (sum.won && sum.close) news.push(t('res.clutch'));
      if (sum.won && bl && bl.k === 'j' && sum.stage === bl.T) news.unshift(t('res.journeyRecord', { a: EKL.stageShort(bl.T), b: EKL.stageShort(bl.b0) }));
      if (out.journeyDone) news.push(t('res.journeyDone'));
      else if (out.journeyEnd) news.push(t('res.journeyEnd', { a: (out.journeyReached ? t('res.journeyTo', { a: EKL.stageShort(out.journeyReached) }) : t('res.journeyNone')) + (d.journeyBest > out.journeyReached ? t('res.journeyFar', { a: EKL.stageShort(d.journeyBest) }) : '') }));
      else if (out.journeyNext) news.push(t('res.journeyNext', { a: num(sum.lv), b: stName(out.journeyNext), c: Math.round(100 * EK.TUNE.rest) }));
    }
    if (st.cadence) news.push(t('pressure.build', {a:Math.round(st.m.armor*10)/10,r:Math.round(st.m.regen*10)/10,c:(st.m.flareCd/EK.TPS).toFixed(1)}));
    var near = '';
    if (!sum.won && !sum.quit) {
      var boss = st.enemies.filter(function (e) { return e.boss && e.hp > 0; })[0];
      if (boss) { var left = Math.max(1, Math.round(100 * boss.hp / boss.max)); near = t(left <= 10 ? 'res.nearBoss' : left <= 35 ? 'res.bossProgress' : 'res.bossPlan', { a: left }); }
      else if (sum.wave >= 1 && sum.waves - sum.wave <= 2) near = sum.waves - sum.wave === 1 ? t('res.lastWave') : t('res.nearWave', { a: sum.waves - sum.wave });
      if (st.pressure) {
        var pk = ['heavy','pair','other'].reduce(function(a,b){return st.pressure[b]>st.pressure[a]?b:a;},'heavy');
        if (pk==='other' && !st.pressure.blocked && !(st.pressure.heavy>0) && !(st.pressure.pair>0)) pk = 'plain';   // no sentinel met yet: do not count them
        near = t('pressure.loss.'+pk, {n:Math.round(st.pressure[pk]),b:st.pressure.blocked}) + (near ? ' '+near : '');
      }
      var c = cheapestCamp(); if (c) near += (near ? ' ' : '') + t('res.nearCamp', { a: nm.camp(c.id) });
    }
    $('resNews').innerHTML = news.map(function (n) { return '<div>' + esc(n) + '</div>'; }).join('') + (near ? '<div class="near">' + esc(near) + '</div>' : '');
    $('resCarry').textContent = sum.won ? !sum.fell && sum.low ? t('res.starAll') : t('res.starMissing', { a: sum.stars, b: [sum.fell ? t('res.star2') : '', !sum.low ? t('res.star3') : ''].filter(Boolean).join(' · ') }) : '';
    $('resKeep').textContent = out && out.journeyNext ? t('res.keepSkills', { a: st.order.map(function (id) { return EKL.skName(st, id) + '\u00a0' + num(EK.shownLv(st, id)); }).join('\u00a0· ') }) : '';
    root.clearTimeout(toastT); $('toast').classList.remove('on'); $('toast').textContent = '';   // the fight's last small note does not lie on the numbers of the result
    $('result').classList.toggle('revealStars', !!sum.won && !calm); $('btnResSkip').classList.add('hidden');   // the stars land in half a second; a button that came and went pushed the whole page up under the finger
    $('resStars').innerHTML = sum.won ? '<div class="st">' + starStr(sum.stars) + '</div><p class="small starList">' +
      ['res.star1', 'res.star2', 'res.star3'].map(function (k, i) { var got = i === 0 || (i === 1 ? !sum.fell : sum.low); return '<span class="' + (got ? 'got' : 'not') + '"><i>' + (got ? '★' : '☆') + '</i>' + esc(t(k)) + '</span>'; }).join('') + '</p>' : '';
    // after a win there is always somewhere to go next
    ui.nextNo = sum.mode === 'free' && !challenge && d.journey ? d.journey.stage : 0;
    var goOn = challenge && d.challengeRun ? t('ch.continueQueued') : ui.nextNo ? t('res.next', { a: stName(ui.nextNo) }) : sum.mode === 'free' && !challenge ? t('res.newJourney') : t('res.again'); $('btnAgain').textContent = goOn; if (/\d-\d+$/.test(goOn)) $('btnAgain').innerHTML = esc(goOn).replace(/\d+-\d+$/, '<span class="nb">$&</span>');   // a stage's number stays in one piece
    // An early loss with both buttons left to the player: most of that damage is a burst that never came. Offer to hand them over.
    var early = !sum.won && !sum.quit && !challenge && !d.autoFlare && sum.stage <= EK.PER;
    $('btnRetry').textContent = early ? t('res.withAuto') : ''; $('btnRetry').classList.toggle('hidden', !early);
    $('resCampDot').classList.toggle('hidden', !EKS.canBuyAny(d));
    $('btnShare').classList.toggle('hidden', sum.quit);
    $('shareMsg').textContent = '';
    renderProgression();
    $('toast').classList.remove('on'); openO('result');
    // ads, only now that the run is over: a break when the fire goes out, a small unit at the bottom of the result if the site set one up
    ui.lost = !sum.won && !sum.quit && !challenge;
    if (CGM) cgResult(sum, out, jSnap); else if (ui.lost) GA.breakAt('death', 'fire-out');
    $('adWrap').classList.toggle('hidden', !GA.slot($('adSlot')));
  }
  // ---------------------------------------------------------------- CrazyGames build only (root.CG): rewarded offers and ad breaks
  // a brand-new player sees no ad break in the first runs / first 3 minutes of play
  function cgEarly() { return (d.runs | 0) < 3 || (d.secs | 0) < 180; }
  function cgBox() {
    var b = $('cgOffer');
    if (!b) {
      b = doc.createElement('div'); b.id = 'cgOffer'; b.className = 'cgOffer hidden'; b.setAttribute('role', 'group');
      $('result').insertBefore(b, $('btnResSkip'));
      b.addEventListener('click', function (e) {
        var x = e.target && e.target.closest ? e.target.closest('[data-cg]') : e.target; if (!x || !x.getAttribute) return;
        var a = x.getAttribute('data-cg'); if (a === 'yes') cgTake(); else if (a === 'no') cgHide();
      });
    }
    return b;
  }
  function cgHide() { var b = cgBox(); b.innerHTML = ''; b.classList.add('hidden'); }
  function cgOfferHtml(sub, label) {
    return '<p class="small">' + esc(sub) + '</p><div class="cgRow"><button class="cgBtn cgYes" data-cg="yes">' + root.CG.AD_ICON + '<span>' + esc(label) + '</span></button>' +
      '<button class="cgBtn cgNo" data-cg="no">' + esc(t('cg.skip')) + '</button></div>';
  }
  // one offer at most per result screen: continue the journey after the fire went out (once per journey, from stage 3 on),
  // or the run's gold once more after a kept stage. A result that shows an offer gets no ad break.
  function cgResult(sum, out, jSnap) {
    ui.cg = { kind: '', j: null, gold: 0, brk: false, offered: false, shown: sum.gold + (out && out.starGold ? out.starGold : 0) };
    cgHide();
    var free = !challenge && sum.mode === 'free' && !sum.quit, kind = '';
    if (free && !sum.won && jSnap && (jSnap.stage | 0) >= 3 && jSnap.carry && d.cgCont !== d.journeys && GA.canOffer('continue')) kind = 'continue';
    else if (free && sum.won && sum.gold >= 5 && !cgEarly() && GA.canOffer('double')) kind = 'double';
    if (kind) {
      var b = cgBox();
      if (kind === 'continue') { ui.cg.j = jSnap; var c = EK.parseCarry(jSnap.carry); b.innerHTML = cgOfferHtml(t('cg.contSub', { a: stName(jSnap.stage), b: num(c ? c.lv : 1) }), t('cg.cont')); }
      else { ui.cg.gold = sum.gold; b.innerHTML = cgOfferHtml(t('cg.doubleSub'), t('cg.double', { a: num(sum.gold) })); }
      ui.cg.kind = kind; ui.cg.offered = true; b.classList.remove('hidden'); GA.offerShown(kind);
    } else if (ui.lost && !cgEarly()) { ui.cg.brk = true; GA.breakAt('death', 'fire-out'); }
    // happytime: a boss kept (end of a chapter) or a new farthest journey stage
    if (out && sum.won && (out.chapterDone || out.journeyDone || sum.stage % EK.PER === 0 || (bl && bl.k === 'j' && sum.stage === bl.T)) && GA.happy) GA.happy();
  }
  function cgTake() {
    var o = ui.cg; if (!o || !o.kind || o.busy) return; o.busy = true;
    var kind = o.kind, b = cgBox();
    Array.prototype.forEach.call(b.querySelectorAll ? b.querySelectorAll('button') : [], function (x) { x.disabled = true; });
    GA.rewarded(kind, function (ok) {
      o.busy = false; o.kind = '';
      if (!ok) { b.innerHTML = '<p class="small">' + esc(t('cg.noAd')) + '</p>'; return; }
      if (kind === 'continue') cgContinue(o.j);
      else { d.gold += o.gold; d.goldTotal += o.gold; save(); b.innerHTML = '<p class="small cgGot">' + esc(t('cg.doubled', { a: num(o.gold) })) + '</p>';
        o.shown += o.gold; $('resGold').textContent = '+' + num(o.shown); $('resCampDot').classList.toggle('hidden', !EKS.canBuyAny(d)); }
    });
  }
  // the journey picks up again at the stage where the fire went out, with the keeper it had when that stage began
  function cgContinue(j) {
    if (!j) return;
    d.journey = j; d.cgCont = d.journeys; d.run = null; save();
    cgHide(); closeO('result'); $('adWrap').classList.add('hidden'); ui.ch = 0; journeyRun();
  }
  function cheapestCamp() { var best = null, bc = Infinity; EK.CAMP.forEach(function (c) { var k = EKS.campCost(d, c.id); if (k && k <= d.gold && k < bc) { bc = k; best = c; } }); return best; }
  function again() {
    // The queued friend run is the advertised next action; resume preflights
    // its checkpoint before beginPlay closes the existing result.
    if (challenge) return d.challengeRun ? resumeRun('challengeRun') : startRun(st.key, challenge, st.carry);
    closeO('result'); $('adWrap').classList.add('hidden');
    var p = EK.parseKey(st.key);
    if (CGM) {
      // CrazyGames: a break between two runs (CrazyGames paces them); the next run starts only once the ad is over
      var cs = st, cch = challenge, cdone = false, go = function () { if (cdone) return; cdone = true; if (cch) startRun(cs.key, cch, cs.carry); else if (p.mode === 'daily') startRun(cs.key); else { ui.ch = 0; journeyRun(); } };
      cgHide();
      if (ui.cg && !ui.cg.brk && !ui.cg.offered && !cgEarly()) { ui.cg.brk = true; GA.breakAt('next', 'stage-' + (ui.nextNo || p.stage || 0), go); } else go();
      return;
    }
    // between two stages of a journey there may be a short break (the ad module keeps them rare)
    if (!challenge && p.mode === 'free' && ui.nextNo && ui.nextNo % 2 === 1) GA.breakAt('next', 'stage-' + ui.nextNo);
    if (p.mode === 'daily') startRun(st.key);
    else { ui.ch = 0; journeyRun(); }
  }
  $('btnAgain').addEventListener('click', again);
  $('btnRetry').addEventListener('click', function () { d.autoFlare = true; save(); syncGlow(); again(); toast(t('auto.on')); });
  $('btnResHome').addEventListener('click', function () { closeO('result'); goHome(); });
  $('btnResCamp').addEventListener('click', function () { renderCamp(); openO('camp'); });
  $('btnShare').addEventListener('click', function () {
    // the CrazyGames build copies the code only (no page links): a friend pastes it in Settings > Check a score
    var base = !CGM && root.location ? String(root.location.href).split('#')[0] : '', link = CGM ? ui.lastCode : base + '#c=' + ui.lastCode;
    var msg = t(CGM ? 'cg.shareMsg' : 'share.msg', { a: $('resSub').textContent, b: $('resScore').textContent, c: link });
    var done = function () { $('shareMsg').textContent = CGM ? t('cg.shareDone', { a: ui.lastCode }) : t('share.done') + ' #c=' + ui.lastCode; };
    try { root.navigator.clipboard.writeText(msg).then(done, function () { $('shareMsg').textContent = msg; }); } catch (e) { $('shareMsg').textContent = msg; }
  });

  // ---------------------------------------------------------------- camp (no top: every level costs a little more)
  function renderCamp() {
    $('campGold').textContent = num(d.gold);
    var m = EKS.mastery(d), need = Math.max(0, 10 * (m + 1) * (m + 2) - d.mxp);
    $('campList').innerHTML = '<div class="item">' + campIcon('m') + '<div><b>' + esc(t('camp.mastery')) + '</b><span class="lv"> ' + esc(t('camp.lv', { a: num(m) })) + '</span><p>' + esc(t('camp.masteryD', { a: num(need) })) + '</p></div><span></span></div>' +
      EK.CAMP.map(function (c) {
        var l = d.camp[c.id] | 0, k = EKS.campCost(d, c.id);
        var desc = c.id === 'b' ? t('camp.revive', { a: Math.round(100 * (1 - 0.5 * Math.pow(0.8, l))), b: Math.round(100 * (1 - 0.5 * Math.pow(0.8, l + 1))) }) : nm.campD(c.id);
        return '<div class="item">' + campIcon(c.id) + '<div><b>' + esc(nm.camp(c.id)) + '</b><span class="lv"> ' + esc(t('camp.lv', { a: num(l) })) + '</span><p>' + esc(desc) + '</p></div>' +
          (k ? '<button class="buy" data-buy="' + c.id + '"' + (d.gold < k ? ' disabled' : '') + '>' + esc(t('camp.buy', { a: num(k) })) + '</button>' : '<span></span>') + '</div>';
      }).join('');
  }
  $('campList').addEventListener('click', function (e) {
    var x = e.target; if (!x || !x.dataset || !x.dataset.buy) return; var id = x.dataset.buy;
    if (EKS.buyCamp(d, id)) { save(); renderCamp(); renderProgression(); toast(t('camp.bought', { a: nm.camp(id), b: num(d.camp[id]) }), true); /* at the top, so it never covers the list */ }
  });
  if (root.GameHold) root.GameHold.list($('campList'), 'data-buy');   // ../hold.js: hold to keep buying
  $('btnCamp').addEventListener('click', function () { renderCamp(); openO('camp'); });
  $('btnCampClose').addEventListener('click', function () { closeO('camp'); refreshTitle(); $('resCampDot').classList.toggle('hidden', !EKS.canBuyAny(d)); });

  // ---------------------------------------------------------------- codex
  var codexTab = 'sk';
  function renderCodex() {
    var h = '';
    if (codexTab === 'sk') h = '<p class="small">' + esc(t('codex.evoRule', { b: EK.EVO_LV2 })) + '</p>' + EK.SK_IDS.map(function (id) {
      var s = EK.SK[id], seen = d.codexK[id];
      return '<div class="item' + (seen ? '' : ' off') + '">' + icon(id) + '<div><b>' + esc(nm.sk(id)) + '</b> <span class="small">' + esc(t(s.kind === 'w' ? 'codex.w' : 'codex.p')) + '</span><p>' + esc(EKL.skillDesc(id, 0)) +
        (EK.EVO[id] ? '<br><span class="evoTo">' + esc(t('codex.evo', { a: nm.evo(id) })) + '</span>' : '') + '</p></div><span></span></div>';
    }).join('');
    else if (codexTab === 'syn') h = EK.SYN.map(function (s) { var seen = d.codexS[s.id]; return '<div class="item' + (seen ? '' : ' off') + '">' + icon(s.a) + '<div><b>' + (seen ? esc(nm.syn(s.id)) : '???') + '</b><p>' + esc(t('codex.synNeed', { a: nm.sk(s.a), b: nm.sk(s.b), c: EK.SYN_LV })) + (seen ? ' · ' + esc(nm.synD(s.id)) : '') + '</p></div>' + icon(s.b) + '</div>'; }).join('');
    else if (codexTab === 'evo') {
      var got = Object.keys(EK.EVO).filter(function (id) { return d.codexE[id]; }).length;
      h = '<p class="small">' + esc(t('codex.evoCount', { a: got, b: Object.keys(EK.EVO).length })) + '</p>' + Object.keys(EK.EVO).map(function (id) {
        var day = d.codexE[id], pair = EK.SYN.filter(function (s) { return s.a === id || s.b === id; })[0], other = pair ? (pair.a === id ? pair.b : pair.a) : '';
        return '<div class="item evoItem' + (day ? '' : ' off') + '" style="--evo:' + (EKR.EVO_COL[id] || '#fff1a0') + '">' + icon(id) + '<div><b>' + (day ? esc(nm.evo(id)) : '???') + '</b><p>' +
          esc(day ? nm.evoD(id) + ' · ' + t('codex.evoGot', { a: nm.sk(id), b: day === '?' ? t('codex.evoDayUnknown') : day }) : t('codex.evoHow', { a: nm.sk(id), b: EK.EVO_LV2, c: other ? nm.sk(other) : '' })) + '</p></div><span>' + (day ? '✨' : '') + '</span></div>';
      }).join('');
    }
    else if (codexTab === 'rel') h = EK.RELIC_IDS.map(function (id) { var seen = d.codexR[id]; return '<div class="item' + (seen ? '' : ' off') + '">' + icon(id) + '<div><b>' + (seen ? esc(nm.relic(id)) : '???') + '</b><p>' + esc(seen ? nm.relicD(id) : t('codex.relHidden')) + '</p></div><span></span></div>'; }).join('');
    else {
      var all = Object.keys(EK.FOES).map(function (x) { return ['f:' + x, x, nm.foe(x), nm.foeD(x)]; }).concat(Object.keys(EK.BOSSES).map(function (x) { return ['b:' + x, x, nm.boss(x), nm.bossD(x)]; }));
      h = all.map(function (a) { var seen = d.codexF[a[0]]; return '<div class="item' + (seen ? '' : ' off') + '"><canvas width="72" height="72" data-foe="' + (seen ? a[1] : '') + '"></canvas><div><b>' + (seen ? esc(a[2]) : '???') + '</b>' + (a[0][0] === 'b' ? ' <span class="small">' + esc(t('codex.boss')) + '</span>' : '') + '<p>' + esc(seen ? a[3] : t('codex.unseen')) + '</p></div><span></span></div>'; }).join('');
    }
    $('codexBody').innerHTML = h;
    if (codexTab === 'foe' && $('codexBody').querySelectorAll) Array.prototype.forEach.call($('codexBody').querySelectorAll('canvas[data-foe]'), function (c) { if (c.dataset.foe && c.getContext) EKR.foeIcon(c, c.dataset.foe); });
    Array.prototype.forEach.call($('codexTabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === codexTab); });
  }
  $('codexTabs').addEventListener('click', function (e) { var x = e.target; if (x && x.dataset && x.dataset.tab) { codexTab = x.dataset.tab; renderCodex(); toTop($('codex')); } });
  $('btnCodex').addEventListener('click', function () { renderCodex(); openO('codex'); });
  $('btnCodexClose').addEventListener('click', function () { closeO('codex'); });

  function syncNative() {
    $('pauseSound').textContent = t(d.sound ? 'native.soundOn' : 'native.soundOff');
    $('pauseSound').setAttribute('aria-pressed', String(!!d.sound));
    var tune = !!MUSIC && MUSIC.on(); $('pauseMusic').textContent = t(tune ? 'native.musicOn' : 'native.musicOff'); $('pauseMusic').setAttribute('aria-pressed', String(tune)); $('optMusic').checked = tune;
    ['pauseMusic', 'optMusicRow'].forEach(function (id) { $(id).classList.toggle('hidden', !MUSIC); });
    $('pauseNums').textContent = t(d.nums ? 'native.numsOn' : 'native.numsOff');
    $('pauseNums').setAttribute('aria-pressed', String(!!d.nums));
    var canFull = !CGM && doc.documentElement && doc.documentElement.requestFullscreen && doc.fullscreenEnabled !== false;   // CrazyGames has its own full screen button
    $('pauseFull').classList.toggle('hidden', !canFull);
    $('pauseFull').textContent = t(doc.fullscreenElement ? 'native.exitFull' : 'native.full');
    var desktop = root.matchMedia && root.matchMedia('(hover: hover) and (pointer: fine)').matches;
    ui.desk = desktop && !padConnected;
    $('nativePauseKeys').textContent = t(padConnected ? 'native.pad' : desktop ? 'native.keys' : 'native.touch');
    if ($('nativeStart')) $('nativeStart').textContent = t(padConnected ? 'native.padMenu' : 'native.start');
    $('nativeControl').textContent = t(padConnected ? 'native.pad' : desktop ? 'native.keys' : 'native.touch');
    $('nativeControl').classList.toggle('hidden', !padConnected && (d.runs | 0) >= 6);   // known by now; the pause screen still lists the keys
  }
  function setSound(on) { d.sound = !!on; save(); EKA.set(d.sound); if (MUSIC) MUSIC.sound(d.sound); $('optSound').checked = d.sound; syncNative(); }
  // turning the music on while all sound is off turns the sound on too, so the switch always does something you can hear
  function toggleMusic() { if (!MUSIC) return; if (MUSIC.set(!MUSIC.on()) && !d.sound) setSound(true); else syncNative(); }
  $('pauseSound').addEventListener('click', function () { setSound(!d.sound); });
  $('pauseMusic').addEventListener('click', toggleMusic); $('optMusic').addEventListener('change', toggleMusic);
  function tuneMood() {
    if (!MUSIC) return;
    if (!st || !$('play').classList.contains('on') || st.over || paused) return MUSIC.mood('menu');
    MUSIC.mood(st.boss && st.boss.hp > 0 ? 'tense' : st.phase === 'fight' ? 'play' : 'calm');
  }
  if (MUSIC) { MUSIC.sound(d.sound); MUSIC.start('ember'); tuneMood(); }
  $('pauseNums').addEventListener('click', function () { d.nums = !d.nums; save(); syncNative(); });
  $('pauseFull').addEventListener('click', function () {
    try { var p = doc.fullscreenElement ? doc.exitFullscreen() : doc.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () { toast(t('native.fullFail')); }); } catch (e) { toast(t('native.fullFail')); }
  });
  doc.addEventListener('fullscreenchange', syncNative);
  // ---------------------------------------------------------------- settings, backup
  function bindOpt(id, key, after) { var el = $(id); el.checked = !!d[key]; el.addEventListener('change', function () { d[key] = !!el.checked; save(); if (after) after(); }); }
  bindOpt('optSound', 'sound', function () { setSound(d.sound); });
  bindOpt('optVib', 'vib'); bindOpt('optNums', 'nums'); bindOpt('optAuto', 'autoFlare', syncGlow); bindOpt('optPraise', 'praise');
  EKA.set(d.sound);
  syncGlow();
  function statsLine() { $('statsLine').textContent = t('set.stats', { a: num(d.runs), b: num(d.wins), c: num(d.kills), d: num(d.goldTotal) }); }
  $('btnSettings').addEventListener('click', function () {
    ['optSound', 'optVib', 'optNums', 'optAuto', 'optPraise'].forEach(function (id) { $(id).checked = !!d[{ optSound: 'sound', optVib: 'vib', optNums: 'nums', optAuto: 'autoFlare', optPraise: 'praise' }[id]]; });
    statsLine(); $('backupMsg').textContent = ''; openO('settings');
  });
  $('btnSetClose').addEventListener('click', function () { closeO('settings'); refreshTitle(); });
  $('btnTutAgain').addEventListener('click', function () { closeO('settings'); openO('tut'); });
  $('btnTutOk').addEventListener('click', function () { d.tut = true; save(); closeO('tut'); lastT = 0; EKA.unlock(); });
  $('btnExport').addEventListener('click', function () {
    var text = EKS.makeBackup(function (k) { try { return LS.getItem(k); } catch (e) { return null; } });
    try {
      var blob = new root.Blob([text], { type: 'application/json' }), a = doc.createElement('a');
      a.href = root.URL.createObjectURL(blob); a.download = 'ember-keeper-backup-' + today() + '.json'; doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
      $('backupMsg').textContent = t('backup.saved');
    } catch (e) { $('backupMsg').textContent = t('backup.fail'); }
  });
  $('btnImport').addEventListener('click', function () { $('fileIn').click(); });
  $('fileIn').addEventListener('change', function () {
    var f = $('fileIn').files && $('fileIn').files[0]; if (!f) return;
    var fr = new root.FileReader();
    fr.onload = function () {
      var r = EKS.readBackup(fr.result);
      if (!r.ok) { $('backupMsg').textContent = t('backup.bad'); $('fileIn').value = ''; return; }
      // Do not adopt an import until every entry survives a durable read-back.
      // Roll back only attempted keys so an unrelated tab's storage is not cleared.
      var previous = {}, attempted = [], keys = Object.keys(r.entries), imported = null;
      try {
        if (!LS) throw new Error('storage unavailable');
        keys.forEach(function (k) { previous[k] = LS.getItem(k); });
        keys.forEach(function (k) { attempted.push(k); LS.setItem(k, r.entries[k]); if (LS.getItem(k) !== r.entries[k]) throw new Error('storage readback'); });
        imported = EKS.migrate(LS.getItem(EKS.KEY));
      } catch (e) {
        var restored = true;
        attempted.reverse().forEach(function (k) { try { if (LS.getItem(k) !== previous[k]) { if (previous[k] == null) LS.removeItem(k); else LS.setItem(k, previous[k]); } if (LS.getItem(k) !== previous[k]) restored = false; } catch (ignored) { restored = false; } });
        $('backupMsg').textContent = t(restored ? 'backup.unsaved' : 'backup.uncertain'); $('fileIn').value = ''; return;
      }
      d = imported; lastRaw = LS.getItem(EKS.KEY); saveConflict = false; ui.stage = EKS.journeyNext(d).stage; ui.hero = EKS.journeyNext(d).hero; ui.heat = 0; ui.ch = 0;
      ['optSound', 'optVib', 'optNums', 'optAuto', 'optPraise'].forEach(function (id) { $(id).checked = !!d[{ optSound: 'sound', optVib: 'vib', optNums: 'nums', optAuto: 'autoFlare', optPraise: 'praise' }[id]]; });
      setSound(d.sound);
      $('backupMsg').textContent = t('backup.ok', { a: num(d.gold), b: d.cleared ? EKL.stageShort(d.cleared) : '1-1' });
      $('fileIn').value = ''; refreshTitle();
    };
    fr.onerror = function () { $('backupMsg').textContent = t('backup.fail'); $('fileIn').value = ''; };
    fr.readAsText(f);
  });

  // ---------------------------------------------------------------- verify + challenge links
  function verifyText(v) {
    if (!v.ok) return v.why === 'old' ? t('verify.old') : v.why === 'mismatch' ? t('verify.mismatch', { a: num(v.score) }) : v.why === 'replay' ? t('verify.replay') : t('verify.shape');
    return t('verify.ok', { a: v.mode === 'daily' ? t('verify.daily', { a: v.key.slice(1) }) : stName(v.stage), b: nm.hero(v.hero), c: v.wave, d: v.waves, e: num(v.score), f: v.won ? t('verify.won') : '' });
  }
  $('btnVerify').addEventListener('click', function () { closeO('settings'); $('verifyOut').textContent = ''; openO('verify'); });
  $('btnVerifyClose').addEventListener('click', function () { closeO('verify'); });
  $('btnVerifyGo').addEventListener('click', function () {
    var v = EK.verify($('verifyIn').value); $('verifyOut').textContent = verifyText(v);
    // CrazyGames build: a shared code is the only way to pass a run on, so a checked code can be played from here too
    if (CGM && v.ok) {
      var go = doc.createElement('button'); go.className = 'ghost'; go.textContent = t('ch.go'); $('verifyOut').appendChild(go);
      go.addEventListener('click', function () { closeO('verify'); startRun(v.key, { score: v.score }, v.carry); });
    }
  });
  function readHash() {
    var h = root.location ? String(root.location.hash || '') : '', m = /#c=(EK\d-[A-Za-z0-9_-]+)/.exec(h);
    if (!m) return;
    var v = EK.verify(m[1]), box = $('challengeBox');
    if (!v.ok) { box.innerHTML = '<b>' + esc(t('ch.friend')) + '</b><p class="small">' + esc(verifyText(v)) + '</p>'; box.classList.remove('hidden'); return; }
    box.innerHTML = '<b>' + esc(t('ch.title')) + '</b><p class="small">' + esc(verifyText(v)) + '</p><div class="row2"><button class="ghost" id="btnChGo">' + esc(t('ch.go')) + '</button><button class="ghost" id="btnChNo">' + esc(t('close')) + '</button></div>';
    box.classList.remove('hidden');
    $('btnChGo') && $('btnChGo').addEventListener('click', function () { box.classList.add('hidden'); startRun(v.key, { score: v.score }, v.carry); });
    $('btnChNo') && $('btnChNo').addEventListener('click', function () { box.classList.add('hidden'); });
    ui.challengeV = v;
  }

  root.addEventListener && root.addEventListener('hashchange', function () { if ($('title').classList.contains('on')) readHash(); });

  EKR.init($('cv'));
  EKR.setCalm(calm); EKR.setSeason(seasonNow());
  applyLang();
  refreshTitle();
  readHash();

  // a small handle for the automated smoke test
  root.EKUI = {
    state: function () { return st; }, data: function () { return d; },
    tick: function (n) { for (var i = 0; i < n && st && !st.over && st.phase !== 'offer'; i++) EK.step(st); handleEv(); if (st && st.phase === 'offer' && !offerOpen) showOffer(); if (st && st.over && !resultShown) endRun(); },
    season: seasonNow, recordBase: function () { recordBase(); },
    pick: function (i) { doPick(i); }, reroll: function () { $('btnReroll').click(); }, setLang: setLang, takeChest: function () { takeChest(); },
    startChallenge: function () { if (ui.challengeV) startRun(ui.challengeV.key, { score: ui.challengeV.score }, ui.challengeV.carry); }
  };
})(typeof window !== 'undefined' ? window : this);
