/* 통통 원정대 — screens, canvas drawing and touch. All rules live in engine.js (BB), all saving in save.js (BBS).
 * Calm screen: the arena never moves, zooms or shakes. Monsters slide one row after your volley, that's all. */
(function () {
  'use strict';

  // External navigation is offered only by the top-level public Game Box site.
  // Standalone exports, third-party embeds and local files keep their own navigation.
  function syncGameboxNav(ko) {
    var doc = document, root = window;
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

  function gameboxCheckpoint() { if (!st || st.over) return true;return persist(); }
  var B = window.BB, S = window.BBS, A = window.BBA, ART = window.BBArt, FINISH = window.BBFinish, PT = window.BBParty, MUSIC = window.GameMusic || null, L = window.BBL, T = L.T, ADS = window.GameAds;
  function $(id) { return document.getElementById(id); }
  // the CrazyGames build (games/crazygames/cg-core.js) sets window.CG and GAMEBOX_STORE (its saved data) before this runs;
  // the github.io page has neither, so everything below that asks CGM behaves there exactly as before
  var CGM = !!window.CG;
  var store = null, knownRaw, storageState = ''; try { store = window.GAMEBOX_STORE || window.localStorage; } catch (e) { store = null; }
  function snapshot() {
    try {
      if(!store)return {ok:false,error:'unavailable'};
      var raw=store.getItem(S.KEY),obj=raw===null?null:JSON.parse(raw);
      if(raw!==null&&(!obj||typeof obj!=='object'||Array.isArray(obj)||obj.run!=null&&(typeof obj.run!=='object'||typeof obj.run.key!=='string'||typeof obj.run.log!=='string')))return {ok:false,error:'damaged'};
      return {ok:true,raw:raw,obj:obj};
    } catch(e) { return {ok:false,error:e instanceof SyntaxError?'damaged':'unavailable'}; }
  }
  function load() {
    var z=snapshot();
    if(!z.ok){storageState=z.error;return S.defaults();}
    knownRaw=z.raw;storageState='';return S.migrate(z.obj);
  }
  var d = load();
  function retiredKey(key) {var p=B.parseKey(key);return !!(p&&!p.stageNo&&p.mode==='free');}
  function retiredNote() {return words('이전 자유 원정 링크는 플레이를 종료했어요. 기록 확인과 백업은 그대로예요. 최신 원정은 처음 화면에서 시작해 주세요.','The previous free expedition is retired. Its record and backup are kept. Start the current expedition from the title.');}
  function isRetiredFree(run) { var parsed=run&&B.parseKey(run.key);return !!(parsed&&!parsed.stageNo&&parsed.mode==='free'&&!run.journey); }
  function archiveRetiredFree(keepRun, original) {
    original=original===undefined?knownRaw:original;
    // a damaged or blocked save was never read, so there is nothing to archive: play on, and save() keeps the original bytes
    if(original===undefined)return true;
    try {
      var source=original===null?null:JSON.parse(original);
      if(!source||!isRetiredFree(source.run))return true;
      if(!store||store.getItem(S.KEY)!==original)throw Error('original changed');
      var old=store.getItem(S.RETIRED_KEY);
      if(old!==null&&old!==original){var archived=JSON.parse(old);if(!isRetiredFree(archived.run)||archived.run.key!==source.run.key||archived.run.log!==source.run.log)throw Error('archive conflict');}
      if(old===null)store.setItem(S.RETIRED_KEY,original);
      if(store.getItem(S.RETIRED_KEY)!==(old===null?original:old)||store.getItem(S.KEY)!==original)throw Error('archive unavailable');
      if(!keepRun)d.run=null;
      return true;
    }catch(e){storageState='retired';saveWarning();return false;}
  }

  function saveWarning() {
    var msg=storageState==='retired'?words('이전 자유 원정을 안전하게 보관할 수 없어 출발하지 않았어요. 저장은 바꾸지 않았어요. 백업 후 다시 시도해 주세요.','Could not safely archive the retired free run. No launch or save replacement. Export a backup and try again.')
      :storageState==='damaged'?words('저장 데이터가 손상됐어요. 지우지 않았어요. 백업을 내려받거나 다시 열어 주세요.','Saved data is damaged and was kept. Export a backup or reopen.')
      :storageState==='conflict'?words('다른 탭에 새 저장이 있어요. 지우지 않았어요. 처음 화면 또는 새로고침으로 다시 읽어 주세요.','A different tab saved progress. It was kept. Go to the title or reload.')
      :words('저장 공간을 사용할 수 없어요. 진행을 기록하지 못했어요.','Storage is unavailable. Progress was not saved.');
    if($('toast'))toast(msg,3600);
  }
  function refreshFromDisk() {
    var z=snapshot();
    if(!z.ok){storageState=z.error;return false;}
    if(z.raw!==knownRaw||storageState){d=S.migrate(z.obj);knownRaw=z.raw;}
    storageState='';return true;
  }
  function unchangedStorage() {
    var z=snapshot();
    if(!z.ok){storageState=z.error;return false;}
    if(z.raw!==knownRaw){storageState='conflict';return false;}
    return true;
  }
  function save() {
    if(practice){
      if(trialRun)return persistPractice();
      var ok=writePractice(function(raw){['sound','motion','speed','vib','hpNums','hpMarks','praise'].forEach(function(k){raw[k]=d[k];});});
      if(!ok)saveWarning();return ok;
    }
    if(!unchangedStorage()){saveWarning();return false;}
    if(!archiveRetiredFree(true))return false;
    try {
      var text=JSON.stringify(d);store.setItem(S.KEY,text);
      if(store.getItem(S.KEY)!==text){storageState='conflict';saveWarning();return false;}
      knownRaw=text;storageState='';return true;
    }catch(e){storageState='unavailable';saveWarning();return false;}
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var fmt = L.fmt;
  function nm(o) { return T(o.name); }

  var GG = B.geoOf(null);      // the board size of the game on screen (old keys 7 x 9, new ones 10 x 13)
  var practice = false, practiceCheckpoint = null, practiceId = null, trialRun=false, trialRaw=null, TRIAL_KEY='bounce-brigade:route-trial-v1';
  var st = null, challenge = null, paused = false, aiming = false, aimK = -1, frame = 0, flyFrames = 0, combo = 0, peakLeft = 0;
  // Presentation clock only: every engine step still runs in its original order.
  var flightLast = null, flightBudget = 0, flightMs = 0, quietMs = 0, quickVolley = false;
  var fx = { flash: {}, parts: [], texts: [], disp: {}, last: {}, banner: null, hurt: 0, zap: [], rings: [], contacts: [], meter: null, wash: 0 };
  var shotStartScore = 0, emptyShots = 0, bankDemo = null, bankDemoUsed = false;
  function words(ko, en) { return L.lang() === 'ko' ? ko : en; }
  function put(id, value) { var e = $(id); if (e && e.textContent !== value) e.textContent = value; }
  var timeouts = [];
  function later(f, ms) { timeouts.push(window.setTimeout(f, ms)); }

  // ---------------------------------------------------------------- screens
  var SCREENS = ['title', 'play', 'map', 'shop', 'codex', 'verify', 'settings'];
  var OVERLAYS = ['pick', 'melt', 'pause', 'ask', 'result', 'tut'];
  var screenId = '', shopReturn = 'title';
  function show(id) {
    if (id !== screenId && padFocus && document.activeElement === padFocus && padFocus.blur) padFocus.blur();
    var fresh = screenId !== id; screenId = id;
    var wasPaused = $('pause').classList.contains('on'), wasPicking = $('pick').classList.contains('on');
    SCREENS.concat(OVERLAYS).forEach(function (s) { var e = $(s); if (e) e.classList.toggle('on', s === id); });
    if (fresh && $(id)) $(id).scrollTop = 0;   // a page opened again starts at its first line
    if (OVERLAYS.indexOf(id) >= 0 && st) $('play').classList.add('on');
    if (id === 'pause') pauseFocus();
    else if (id === 'ask') { $('play').setAttribute('inert', ''); if ($('btnAskKeep').focus) $('btnAskKeep').focus({ preventScroll: true }); }
    else if (id === 'pick') {
      $('play').setAttribute('inert', '');
      var first = $('pickCards').querySelector && $('pickCards').querySelector('[data-pick]');
      if (first && first.focus) first.focus({ preventScroll: true });
    } else {
      resumeFocus(id === 'play' && wasPaused);
      if (id === 'play' && wasPicking && $('play').focus) $('play').focus({ preventScroll: true });
    }
    if (id === 'title') { refreshFromDisk();renderTitle();if(storageState)saveWarning(); }
    if (MUSIC && (id === 'title' || (id === 'play' && st))) MUSIC.start(id === 'play' && st.world !== 'meadow' ? 'bounce-' + st.world : 'bounce');   // every land has its own tune
    if (MUSIC) MUSIC.mood(id === 'play' && st && !st.over ? (st.bossAt && st.party && st.stageNo || st.stage === st.bossAt ? 'tense' : 'play') : id === 'pick' || id === 'melt' ? 'calm' : 'menu');
    if (CGM) ADS.setPlaying(id === 'play' && !!st && !st.over && !paused);   // CrazyGames: gameplay only while a board is really played
    else ADS.playing(id === 'play' || id === 'pick' || id === 'pause');   // ads never while a board is on
  }
  var toastT = 0;
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); placeToast(t);
    var my = ++toastT; later(function () { if (my === toastT) t.classList.add('hidden'); }, ms || 1800);
  }
  // during play a note stands over the top of the board, never over the hearts, the score or the bricks-left panel
  function placeToast(t) {
    var on = st && $('play').classList.contains('on') && !(document.querySelector && document.querySelector('.overlay.on')), a = on && $('arena'), r = a && a.getBoundingClientRect && a.getBoundingClientRect(), o = t.offsetParent && t.offsetParent.getBoundingClientRect && t.offsetParent.getBoundingClientRect();
    if (!r || !o || !(r.width > 0)) { t.style.top = t.style.left = t.style.bottom = t.style.maxWidth = ''; return; }
    t.style.bottom = 'auto'; t.style.top = Math.round(r.top - o.top + 10) + 'px'; t.style.left = Math.round(r.left - o.left + r.width / 2) + 'px'; t.style.maxWidth = Math.round(Math.min(440, r.width - 16)) + 'px';
  }
  function applySettings() {
    A.set(d.sound); if (MUSIC) MUSIC.sound(d.sound);
    document.body.className = 'theme-' + d.theme + (d.motion ? ' motion' : '');
    $('btnSpeed').textContent = '×' + ([1, 1, 2, 4][d.speed] || 1);
    syncNative(); syncVolleyAdvance();
  }
  function vib(ms) { if (d.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not on iPhone */ } }

  // ---------------------------------------------------------------- title
  function renderTitle() {
    var tr=readTrial(),ongoing=!!(tr&&tr.data.practiceRun);$('btnTrial').classList.toggle('hidden',!ongoing&&!(d.stageTop>=1));$('trialLabel').textContent=ongoing?words('다른 길 이어서','Resume route trial'):words('다른 길 연습','Route trial');
    if ($('btnPractice')) $('btnPractice').textContent=words(d.practiceRun?'연습 이어 하기':'같은 판 연습',d.practiceRun?'Continue practice':'Same-board practice');
    if ($('btnPractice')) $('btnPractice').classList.toggle('hidden', !d.practiceRun && !d.practiceLast);   // nothing to practise before a board is finished
    var r = S.rankOf(d.xp);
    $('rankName').textContent = rankText(r);
    $('candyLine').textContent = '🍬 ' + fmt(d.candy);
    $('rankBar').style.width = Math.round(r.into / r.need * 100) + '%';
    var nu = S.nextUnlock(d);
    $('rankNext').textContent = nu ? T('등급 {n}에 열려요: {what}', { n: nu.rank, what: T(nu.name) }) : '';
    var ml = '';
    d.missions.forEach(function (m, i) {
      var have = Math.min(m.need, S.TPL[m.t].scope === 'total' ? m.have : 0);
      ml += '<div class="mrow"><div class="mt">' + esc(missionText(m)) + (S.TPL[m.t].scope === 'total' ? '<div class="mbar"><i style="width:' + Math.round(have / m.need * 100) + '%"></i></div>' : '') +
        '</div><span class="mp">+' + S.reward(m).xp + ' XP</span>' + (d.swapReady ? '<button data-swap="' + i + '" aria-label="' + esc(T('다른 임무로 바꾸기')) + '">' + esc(T('바꾸기')) + '</button>' : '') + '</div>';
    });
    $('missionList').innerHTML = ml;
    $('missionCount').textContent = d.missions.length ? '· ' + d.missions.length : '';
    $('swapHint').textContent = d.swapReady ? T('원정 사이에 하나 바꿀 수 있어요') : '';
    var retired = isRetiredFree(d.run), resumeOk = d.run && d.run.key && typeof d.run.log === 'string' && !retired;
    var ns = S.journeyStage(d), si = B.stageInfo(ns), jg = d.journey ? B.newGame(d.journey.key) : null;
    $('playLabel').textContent = resumeOk ? T('이어서 하기') : !d.runs ? T('놀기') : T('스테이지 {n}', { n: fmt(ns) });
    $('playSub').textContent = resumeOk ? T('하던 곳부터 그대로') : !d.runs ? T('한 번 눌러서 바로 시작') : T(B.WORLDS[si.land].name) + (si.boss ? ' · ' + T('두목') : '') +
      (jg ? ' · ♥' + fmt(jg.hearts) + ' · ●' + fmt(jg.balls) : '');
    $('resumeBox').classList.toggle('hidden', !resumeOk&&!retired);
    if (resumeOk) $('resumeBox').textContent = (B.parseKey(d.run.key) || {}).allBricks ? words('모든 벽돌과 상자를 깨야 통과해요.', 'Break every brick and crate to clear.') : words('하던 원정은 이전 규칙 그대로예요. 새 원정부터는 벽돌과 상자를 모두 깨야 통과해요.', 'This expedition keeps its original rules. New expeditions require every brick and crate; existing progress and records are kept.');
    if(retired)$('resumeBox').textContent=words('이전 자유 원정은 보관돼요. 시작하면 최신 원정을 열고 기존 기록은 백업에 남겨요.','The retired free run is kept. Start opens the current expedition; the original record remains in your backup.');
    var ng = S.nextGoal(d);
    $('goalLine').textContent = ng && d.runs > 0 ? words('다음 목표: ', 'Next goal: ') + goalName(ng) + ' ' + Math.min(ng.need, S.goalValue(d, ng)) + '/' + ng.need + ' → ' + goalReward(ng) : '';
    $('bestLine').textContent = d.journeyBest ? '🏆 ' + T('최고 스테이지 {n}', { n: fmt(d.journeyBest) }) : '';
    var canBuy = S.JTRACK_IDS.some(function (id) { return d.candy >= S.jCost(d, id); });
    $('shopDot').textContent = canBuy ? '●' : '';
    var cb = $('challengeBox');
    if(challenge&&retiredKey(challenge.key)){cb.classList.remove('hidden');cb.textContent=retiredNote();}
    else if (challenge) { cb.classList.remove('hidden'); cb.innerHTML = '<b>' + esc(T('친구의 도전장') + ((B.parseKey(challenge.key) || {}).allBricks ? words(' · 전부 깨기', ' · all bricks') : words(' · 이전 규칙', ' · original rules'))) + '</b><div class="small">' + esc(T('{score}점. 같은 판으로 해 볼까요?', { score: fmt(challenge.score) })) + '</div><button class="ghost" id="btnChallenge">' + esc(T('도전하기')) + '</button>'; }
    else cb.classList.add('hidden');
    var wk = B.mondayOf(B.dayKey()), wr = B.WEEK_RULES[B.weekRule(wk)], wb = d.weeklyAll[wk];
    $('weekBox').innerHTML = '<div class="wtxt"><div class="small">' + esc(T('이번 주 규칙 · 월요일에 바뀌어요')) + '</div><div class="wname">' + esc(T(wr.name)) + '</div><div class="small">' + esc(B.weekRule(wk) === 'crumble' ? words('4분의 1만 남으면 벽돌이 받는 피해 ×2', 'Once a quarter is left, bricks take ×2 damage') : T(wr.text)) +
      (wb ? ' · ' + esc(T('이번 주 최고 {n}', { n: fmt(wb.s) })) : '') + '</div></div><button class="ghost" id="btnWeek">' + esc(T('이번 주 원정')) + '</button>';
    var sea = season();
    $('seasonChip').textContent = sea ? SEASON_ICON[sea] + ' ' + T(SEASON_NAME[sea]) : '';
    renderGift();
    var p = window.location.pathname || '';
  }
  var GIFT_CANDY_DAY = [20, 30, 40, 55, 70, 90, 180];
  function giftAmount(day) { return Math.round(GIFT_CANDY_DAY[day - 1] * (1 + 0.1 * ((d.jshop && d.jshop.candy) | 0))); }
  function renderGift() {
    if (!window.GameGift) return;
    window.GameGift.card($('title'), {
      key: 'bounce', before: $('btnPractice'), lang: L.lang, show: function () { return d.runs > 0 && !practice; },
      label: function (day) { return '🍬 ' + fmt(giftAmount(day)); },
      onClaim: function (day) { d.candy += giftAmount(day); save(); A.coin(); renderTitle(); }
    });
  }
  function rankText(r) { return T(r.band) + ' ' + r.sub; }
  function missionText(m) { return T(S.TPL[m.t].text).replace('{n}', fmt(m.need)); }

  // ---------------------------------------------------------------- runs
  function freeKey() {
    var seed = Math.floor(Math.random() * 2147483647);
    return B.freeKey(seed, S.unlockedUps(d, B.BASE_POOL), d.world, S.journeyLv(d), S.starOf(d, d.world));
  }
  function resetFx() { fx = { flash: {}, parts: [], texts: [], disp: {}, last: {}, banner: null, hurt: 0, zap: [], rings: [], contacts: [], meter: null, wash: 0 }; combo = 0; flyFrames = 0; flightLast = null; flightBudget = flightMs = quietMs = 0; quickVolley = false; aiming = false; aimK = -1; aimPointer = null; syncVolleyAdvance(); }
  // A saved run whose moves no longer replay can never be resumed. The first press says so; the second sets it aside
  // (kept in the save and in backups) so that Play is not blocked for good. True once it is set aside.
  var staleArm = '';
  function setAsideRun() {
    var id = d.run.key + '|' + d.run.log;
    if (staleArm !== id) { staleArm = id; toast(words('저장된 판을 다시 열 수 없어요. 한 번 더 누르면 그 판은 따로 두고 새로 시작해요.', 'This saved run cannot be reopened. Press again to set it aside and start fresh.'), 4000); return false; }
    staleArm = ''; d.staleRuns = (Array.isArray(d.staleRuns) ? d.staleRuns : []).concat([d.run]).slice(-5); d.run = null;
    return save();
  }
  // Only one run is saved at a time, so starting another ends the one that waits. The player is asked first (askEnd);
  // a run with no shot yet has nothing to lose and is simply replaced.
  var ask = null;
  function runId() { return d.run ? d.run.key + '|' + d.run.log : ''; }
  function runName(s) {
    if (s.stageNo) return words('스테이지 ', 'stage ') + fmt(s.stageNo);
    if (s.mode === 'daily') return s.day === B.dayKey() ? words('오늘의 원정', "today's run") : words('지난 날짜의 원정', 'an earlier daily run');
    if (s.mode === 'weekly') return s.day === B.mondayOf(B.dayKey()) ? words('이번 주 원정', "this week's run") : words('지난 주 원정', 'an earlier weekly run');
    return words('새 원정', 'the new run');
  }
  function askEnd(next, journey) {
    if (!d.run || !d.run.log || isRetiredFree(d.run)) return false;
    var old = B.replay(d.run.key, d.run.log); if (!old || old.over || !old.log.length) return false;
    ask = { key: next.key, journey: !!journey, id: runId(), from: ask ? ask.from : screenId || 'title' };
    var kept = old.mode === 'daily' || old.mode === 'weekly', name = kept || old.stageNo ? runName(old) : words('하던 원정', 'your saved run');
    $('askTitle').textContent = words('하던 판을 끝낼까요?', 'End the run you started?');
    $('askWhere').textContent = name.charAt(0).toUpperCase() + name.slice(1) + (old.stageNo ? '' : ' ' + old.stage + '/' + old.waves) + ' · ' + fmt(old.score) + words('점', ' points');
    $('askCost').textContent = words('새로 시작하면 이 판은 여기서 끝나요. 보상은 절반만 받아요.', 'Starting another run ends this one here, with half the rewards.') +
      (kept ? words(' 점수는 기록에 남지 않아요.', ' Its score is not kept as a record.') : '');
    $('btnAskKeep').textContent = words('하던 판 이어서 하기', 'Keep playing it');
    $('btnAskEnd').textContent = old.key === next.key ? words('끝내고 처음부터 다시', 'End it and start over') : words('끝내고 시작: ', 'End it and start ') + runName(next);
    $('btnAskBack').textContent = words('돌아가기', 'Back');
    // a double tap on the button that opened this must not end the run
    var end = $('btnAskEnd'), mine = ask; end.disabled = true; later(function () { if (ask === mine) end.disabled = false; }, 400);
    show('ask'); return true;
  }
  function askKeep() { if (!ask) return; var from = ask.from; ask = null; if (!resume() && screenId === 'ask') show(from); }
  function askBack() { if (!ask) return; var from = ask.from; ask = null; show(from); }
  function askGo() {
    if (!ask || $('btnAskEnd').disabled) return;
    var a = ask; if (!st) refreshFromDisk();
    start(a.key, a.journey, a.id); if (ask === a) askBack();   // could not start (the reason is in the toast): back where it was asked
  }
  // ends the saved run as a rest stop (half rewards), never lost silently
  function closeSaved() {
    var old = B.replay(d.run.key, d.run.log); if (!old) return setAsideRun(); d.run = null;
    if (old && !old.over && old.log.length) { B.quit(old); S.recordRun(d, B.summary(old), {}); toast(T('하던 판은 쉬어 가기로 마쳤어요')); }
    return save();
  }
  function begin(s, journey) {
    inputOwner = 'native'; ask = null;
    if (!practice && d.run && !(d.run.key === s.key && d.run.log === s.log.join('')) && !closeSaved())return false;
    s.journeyRun = !!journey;
    if (CGM) { cgHide(); if (s.journeyRun && num(s.stageNo) === 1) cgContMark(false); }
    st = s; ++toastT; if ($('toast')) $('toast').classList.add('hidden'); emptyShots = 0; bankDemo = null; bankDemoUsed = false; GG = B.geoOf(s); paused = false; resetFx(); syncDisp(true);
    if (practice) { if(!st.over) persistPractice(); } else { d.run = { key: st.key, log: st.log.join(''), journey: st.journeyRun }; save(); }
    banner(bannerText());
    show('play'); sizeArena(); hud();
    if (st.phase === 'pick') showPick();
    if (st.over) finish();return true;
  }
  // a journey stage in the middle waits to be finished first, so a fall can't be dodged by starting something else
  function journeyWaits(key) {
    if (!d.run || !d.run.journey || d.run.key === key) return false;
    toast(T('하던 스테이지 {n}부터 먼저 이어서 해요', { n: fmt((B.parseKey(d.run.key) || {}).stageNo) })); return true;
  }
  function start(key, journey, endId) {
    var requested=B.parseKey(key);
    if(requested&&requested.trial)return startPractice(key,false,true);
    if(requested&&retiredKey(key)){toast(retiredNote(),3600);return false;}
    if (journeyWaits(key)) return false;
    practice = false;
    var s = B.newGame(key); if (!s) { toast(T('이 원정은 열 수 없어요')); return false; }
    if (endId !== runId() && askEnd(s, journey)) return false;   // endId: the player already agreed to end exactly this run
    if(!archiveRetiredFree())return false;
    peakLeft = 0;
    // a first-time player is bouncing after one tap: no tutorial wall, just a short hint on the board (the full how-to is in settings)
    var first = !d.tut; if (first) { d.tut = true; save(); }
    if(!begin(s, journey))return false; if(storageState)saveWarning();else if (first && !s.party) toast(T('누른 채로 겨누고, 떼면 쏴요'), 4000); return true;
  }
  function journeyKey() {
    var lv = S.journeyLv(d), pool = S.unlockedUps(d, B.BASE_POOL);
    // the picture walls: a journey already there goes on, one from any earlier brick wall moves over at the same stage
    var up = d.journey && B.partyKeyOf(d.journey.key);
    if (up) { d.journey = { key: up, n: d.journey.n }; return up; }
    if (d.journey && 'KJC'.indexOf(d.journey.key[0]) >= 0) {
      // a journey from an older version: carry it onto the big field, same stage, same hearts, balls and picks
      var old = B.parseKey(d.journey.key);
      if (old) {
        var cnt = {}, ck;
        if (old.carry.counts) { for (ck in old.carry.counts) if (pool.indexOf(ck) >= 0) cnt[ck] = old.carry.counts[ck]; }
        else old.carry.ups.forEach(function (u) { if (pool.indexOf(u) >= 0) cnt[u] = (cnt[u] || 0) + 1; });
        var g = B.newGame(B.journeyKey(old.stageNo, pool, lv, { hearts: 1, balls: 5 + lv.balls, counts: cnt }));
        if (g) {
          var k = B.journeyKey(old.stageNo, pool, lv, { hearts: Math.max(1, Math.min(g.maxHearts, old.carry.hearts)), balls: Math.max(g.balls, old.carry.balls), counts: cnt });
          k = B.partyKeyOf(k); if (k) { d.journey = { key: k, n: old.stageNo }; return k; }
        }
      }
    }
    d.journey = null;
    return B.hardKey(B.partyJourneyKey(1, pool, lv));
  }
  function startJourney() {
    if(!st)refreshFromDisk();
    if (d.run && d.run.journey) return resume(); return start(journeyKey(), true);
  }
  // Old active runs resume exactly; only a fresh expedition changes rules.
  function startFree() { return startJourney(); }
  function startStage(n) {
    var cur = S.journeyStage(d);
    if (n === cur) return startJourney();
    toast(T('스테이지는 1부터 차례로 가요. 지금은 스테이지 {n}예요', { n: fmt(cur) })); return false;
  }
  function resume() {
    practice = false;
    if(!st)refreshFromDisk();if (!d.run) return false;
    if(isRetiredFree(d.run))return startJourney();
    var pending = d.run.flightScore, s = B.replay(d.run.key, d.run.log);
    if(!s)return setAsideRun()&&startJourney();
    if(s.over){d.run=null;save();return startFree();}
    begin(s, d.run && d.run.journey);
    if(storageState){saveWarning();return true;}
    toast(typeof pending === 'number' && isFinite(pending) && pending >= 0 && pending <= s.score ? words('지난 발사 점수 +', 'Last volley +') + fmt(Math.max(0, s.score - pending)) : T('하던 곳부터 이어서 해요'), 4000); return true;
  }
  function bannerText() {
    if (st.stageNo) return (st.allBricks ? '' : words('이전 규칙 · ', 'Original rules · ')) + T('스테이지 {n}', { n: fmt(st.stageNo) }) + (st.bossAt ? ' · ' + T('두목') : st.waves > 1 ? ' · ' + st.stage + '/' + st.waves : '');
    return (st.allBricks ? '' : words('이전 규칙 · ', 'Original rules · ')) + T(B.WORLDS[st.world].name) + ' ' + st.stage + '/' + st.waves + (st.stage === st.bossAt ? ' · ' + T('두목') : '');
  }
  function persist() { if(!st||st.over)return true;if(practice){var ok=persistPractice();if(!ok)saveWarning();return ok;}d.run={key:st.key,log:st.log.join(''),journey:!!st.journeyRun,flightScore:st.phase==='fly'?shotStartScore:null};return save(); }

  // ---------------------------------------------------------------- hud
  // one small challenge on every journey stage: paid once per stage, straight into the candy jar
  var RES_ICON = { fire: '🔥', ice: '❄️', thunder: '⚡', split: '✳️', pierce: '🏹', heavy: '🛡️' };
  var taskMemo = { key: '', task: null };
  function stageTask() {
    if (!st || !st.stageNo || !st.journeyRun || practice) return null;
    if (taskMemo.key !== st.key) {
      var fresh = B.newGame(st.key);
      taskMemo = { key: st.key, task: fresh ? S.stageTask(st.stageNo, fresh.waveBricks || 0, fresh.ents.filter(function (e) { return e.t === 'bomb'; }).length) : null };
    }
    return taskMemo.task;
  }
  function taskText(t) {
    var n = fmt(t.need);
    if (t.kind === 'combo') return words('한 발에 ' + n + '개 깨기', 'Break ' + n + ' in one shot');
    if (t.kind === 'quick') return words(n + '발 안에 판 깨기', 'Clear within ' + n + ' shots');
    return words('한 발에 폭탄 ' + n + '개 터뜨리기', 'Set off ' + n + ' bombs in one shot');
  }
  function checkTask(cleared) {
    var t = stageTask(); if (!t || d.stageTask === st.key) return;
    var done = t.kind === 'combo' ? st.bestCombo >= t.need : t.kind === 'quick' ? cleared && st.shots <= t.need : (fx.boomShot | 0) >= t.need;
    if (!done) return;
    d.stageTask = st.key; d.tasksDone++; d.candy += t.candy; save(); A.goal(); vib(20);
    toast(words('도전 성공! 🍬 +' + fmt(t.candy), 'Challenge done! 🍬 +' + fmt(t.candy)), 2200);
  }
  var goalKey = '', goalText = '';
  function goalLine() {
    var t = stageTask(), h = '';
    if (t) {
      var done = d.stageTask === st.key, gone = !done && t.kind === 'quick' && (st.shots > t.need || (st.shots >= t.need && st.phase === 'aim'));
      h = done ? words('🎯 보너스 도전 성공!', '🎯 Bonus challenge done!') : gone ? words('보너스 종료', 'Bonus ended') : words('선택 보너스', 'Optional bonus') + '\u00a0·\u00a0🍬\u2060' + fmt(t.candy) + '\n' + taskText(t);
    }
    // no break inside the row of resonance marks: they wrap as one piece
    var marks = []; if (st.reson) for (var el in st.res) marks.push(RES_ICON[el] + '\u2060' + (st.res[el] > 1 ? 'II' : 'I')); if (marks.length) h += (h ? '  ' : '') + marks.join('\u00a0');
    // the line may lose words mid-stage (a quick challenge that ran out): its room stays until the next stage, so the board never moves under a finger
    var g = $('hGoal'), same = goalKey === st.key; if (!same) { goalKey = st.key; g.style.minHeight = ''; } else if (goalText !== h && g.offsetHeight) g.style.minHeight = g.offsetHeight + 'px';
    goalText = h; put('hGoal', h);
  }
  var hudBalls = '';
  function hud() {
    if (!st) return;
    goalLine();
    var h = '';
    if (st.maxHearts <= 8) for (var i = 0; i < st.maxHearts; i++) h += i < st.hearts ? '♥' : '<span class="e">♥</span>';
    else h = '♥ ' + fmt(st.hearts) + '<span class="e">/' + fmt(st.maxHearts) + '</span>';
    $('hHearts').innerHTML = h;
    $('hStage').textContent = st.stageNo ? T('스테이지 {n}', { n: fmt(st.stageNo) }) + ' · ' + T(B.WORLDS[st.world].name) + (st.waves > 1 ? ' ' + st.stage + '/' + st.waves : '')
      : T(B.WORLDS[st.world].name) + (st.star ? ' ★' + fmt(st.star) : '') + ' ' + st.stage + '/' + st.waves + (st.mode === 'daily' ? ' · ' + T('오늘의 원정') : st.mode === 'weekly' ? ' · ' + T('이번 주 원정') + ': ' + T(B.WEEK_RULES[st.rule].name) : '');
    var si = st.stageNo ? B.stageInfo(st.stageNo) : null;
    if (si && B.stageInfo(st.stageNo + 1)) {
      var toBoss = 0; while (!B.stageInfo(st.stageNo + toBoss).boss && toBoss < 20) toBoss++;
      $('hStage').textContent += ' · ' + (toBoss ? words('👑\u00a0두목까지\u00a0' + toBoss, '👑\u00a0boss\u00a0in\u00a0' + toBoss) : words('👑\u00a0두목\u00a0판!', '👑 BOSS!'));
    }
    $('hScore').textContent = fmt(st.score);
    var sp = '';
    if (st.party) sp = '';      // the line-up on the board already shows them
    else if (st.dense) st.specials.forEach(function (u) { sp += ' · ' + T((B.UPS[u] || B.FUSED[u]).name) + ' Lv ' + fmt(st.bl[u] || 1); });
    else if (st.specials.length) sp = ' (' + T('특별 {n}', { n: st.specials.length }) + ')';
    var words1 = esc(T('공 {n}개', { n: fmt(st.balls) }) + (st.power > 1 ? ' · ' + T('힘 {n}', { n: fmt(st.power) }) : '') + sp);
    if (st.party) words1 = lineup() + (st.power > 1 ? '<span>' + esc(T('힘 {n}', { n: fmt(st.power) })) + '</span>' : '');
    if (hudBalls !== words1) { hudBalls = words1; $('hBalls').innerHTML = words1; }
    $('hScore').setAttribute && $('hScore').setAttribute('data-unit', words('점', ' pts'));
    var danger = st.ents.some(function (e) { return !e.dead && B.FOES[e.t].kind === 'm' && e.row + e.h >= GG.ROWS - 1 && !e.frozen; });
    if (danger && st.phase === 'aim' && fx.dangerTurn !== st.turn) { fx.dangerTurn = st.turn; A.danger(); }
    var hint = T('누른 채로 겨누고, 떼면 쏴요');
    if (danger) hint = T('바닥에 가까운 몬스터부터 노려요');
    else if (st.party) hint = partyHint();
    else if (st.extended && st.stageNo === 20) hint = words('이번 발사 '+(st.turn%2?'오른쪽':'왼쪽')+' 금빛 스위치 · 다음 발사는 반대편', 'This volley: '+(st.turn%2?'right':'left')+' gold switch · next volley changes sides');
    else if (st.arc && st.stageNo === 10) hint = words('금빛 표식을 벽 반사로 맞히면 그 발사 동안 보스 피해 ×3', 'Bank into a gold switch: boss damage ×3 for that volley');
    else if (st.extended && st.stageNo > 10) hint = words('세로 기둥은 관통 · 흩어진 날개는 분열 · 빈 옆길은 반사', 'Pierce columns · split across wings · bank through open sides');
    else if (st.arc && st.stageNo >= 5) hint = words('정면의 공을 챙기거나, 벽을 타고 폭탄·별을 노리세요', 'Take the front extra ball, or bank toward bombs and stars');
    else if (st.tactical) {
      var fuses = st.ents.filter(function (e) { return e.relay && !e.dead; }).length;
      if (fuses === 1) hint = T('도화선 1개 남음 · 두목 체력 8% 피해');
      else if (fuses) hint = T('도화선 {n}개 남음 · 하나마다 두목 체력 8% 피해', { n: fuses });
      else if (st.boss) hint = T('벽을 튕겨 두목의 옆면을 노려요');
      else if (st.course) hint = st.stageNo === 1 ? words('옆으로 튕겨 폭탄을 맞히거나, 곧장 공 구슬을 노려요', 'Bank toward a bomb or aim directly for the extra ball') : words('방패 정면을 깨거나, 옆 폭탄으로 무리를 노려요', 'Break the front shield or bank toward the bomb clusters');
      else if (st.stageNo <= 2) hint = T('점선을 벽에 튕겨 적 뒤로 보내세요');
      else hint = T('폭탄은 연쇄 · 방패부터 깨고 · 벽을 튕겨 뒤를 노려요');
    }
    if(!danger&&st.trial)hint=trialHint(st.stageNo);
    if (!danger && !practice && st.journeyRun && st.course && st.stageNo <= 2 && st.shots < 2) {
      if (st.stageNo === 1 && st.shots === 0) hint = words('첫 발: 공 구슬은 공 +1. 옆벽으로 튕겨 폭탄을 맞히면 주변도 터져요.', 'First shot: an orb adds one ball. Bank into a bomb to hit nearby enemies.');
      else if (st.stageNo === 2 && st.ents.some(function (e) { return !e.dead && e.shield > 0; })) hint = words('파란 방패가 먼저 피해를 받아요. 여러 번 맞히거나 옆 폭탄을 노려요.', 'Blue shields absorb damage first. Hit them repeatedly or aim for a nearby bomb.');
      else hint = words('공이 돌아오면 대부분의 적이 한 줄 내려와요. 바닥에 닿으면 하트를 잃어요.', 'When the balls return, most enemies move down one row. At the bottom, you lose a heart.');
    }
    $('hHint').textContent = st.phase === 'aim' ? hint : st.phase === 'fly' ? T('누르면 배속 변경') : '';
  }

  function partyHint() {
    var solo = B.soloBall(st);
    if (st.stageNo === 1 && st.shots === 0) return T('누른 채로 겨누고, 떼면 쏴요');
    if (lastFew()) return words('거의 다 깼어요! 점선이 노란 테두리 벽돌에 닿으면 쏘세요', 'Almost there! Shoot when the dotted line ends at a yellow-framed brick');
    if (st.stageNo === 1) return words('빨간 폭탄을 맞히면 옆 폭탄까지 줄줄이 터져요', 'Hit a red bomb and the ones beside it go off too');
    if (st.stageNo ? st.bossAt : st.stage === st.bossAt) return words('두목 옆 폭탄을 터뜨리면 크게 아파해요', 'Bombs next to the boss hurt it a lot');
    if (st.stageNo <= 4 && solo) return words(T(B.UPS[solo].name) + '은 다른 공을 만나면 합쳐져요', 'Your ' + T(B.UPS[solo].name) + ' melts together with the next different ball');
    return words('그림 안쪽 빈틈으로 넣으면 오래 튕겨요', 'Slip balls into the gaps and they bounce for longer');
  }

  // ---------------------------------------------------------------- canvas
  var cv = null, g = null, scale = 1, dpr = 1, live3 = false, last3 = 0;
  // 3D: arena3d.js presents the table, blocks and balls on this canvas before the HUD; words, aim dots, bars and warnings stay here
  function can3() { return !!(window.BB3 && window.BB3.on); }
  function balls3() {
    var out = [], v = st.volley, lx = st.lx, ly = GG.H - GG.R - 0.5, s0 = st.specials[0];
    function one(type, x, y, r, vx, vy, w, kid) { var f = B.FUSED[type]; out.push({ x: x, y: y, r: r, type: f ? 'n' : type, a: f && f.of[0], b: f && f.of[1], tier: st.dense && type !== 'n' && !f ? B.ballTier(st.bl[type]) : 0, vx: vx, vy: vy, w: w, kid: kid }); }
    if (v) { v.balls.forEach(function (b, i) { if (!b.done) one(b.type, b.x, b.y, GG.R * (b.kid ? .7 : i ? 1 : 1.12), b.vx, b.vy, b.w, b.kid); }); one('n', lx, ly, GG.R); }
    else if (st.phase === 'aim' || st.phase === 'pick') one(s0 || 'n', lx, ly, GG.R + 1);
    return out;
  }
  function frame3(direction, ready) {
    var list = [], mx = 1, i, e, f, wall = WALL();
    if (wall) { for (i = 0; i < st.ents.length; i++) { e = st.ents[i]; if (!e.dead && B.FOES[e.t].kind === 'm' && !B.FOES[e.t].boss && e.hp > mx) mx = e.hp; } wallMax = mx; }
    for (i = 0; i < st.ents.length; i++) {
      e = st.ents[i]; if (e.dead) continue; f = B.FOES[e.t]; var rc = entRect(e), o = fx.disp[e.id], q = { id: e.id, t: e.t, x: rc.x, y: rc.y, w: rc.w, h: rc.h, a: o && o.a != null ? o.a : 1, flash: Math.min(.6, fx.flash[e.id] || 0), frost: e.frozen ? .8 : 0, arm: e.armed };
      if (f.boss) q.boss = st.world;
      else if (e.bankFuse) { q.t = 'fuse'; if (st.extended && st.stageNo === 20 && (e.col < 10 ? 0 : 1) !== st.turn % 2) q.tint = '#606880'; }
      else if (wall && f.kind === 'm') { q.tint = WALL_RAMP[wallLevel(e)]; if (e.t === 'bomb' && (st.course || st.arc)) q.t = 'bomb', q.tint = null; else { var mt = FINISH.wallMaterial(e.t); q.t = mt === 'enamel' ? 'wall' : mt; } if (e.star && !e.starUsed) q.tint = '#ffe14d'; else if (e.sprout && !e.sproutUsed) q.tint = '#9ff08a'; else if (e.bombc && !e.blown) q.tint = '#ff5a3c'; }
      list.push(q);
    }
    var now = Date.now(), dt = last3 ? Math.min(.1, (now - last3) / 1000) : .016; last3 = now;
    window.BB3.frame(cv, { w: GG.W, h: GG.H, world: st.world, ents: list, balls: balls3(), t: frame / 60, calm: calm(), slots: B.slotsOf(st), slotFlash: fx.slotFlash, slotTop: GG.ROWS * GG.CH, zap: fx.zap.map(function (z) { return { y: (z.row + .5) * GG.CH, life: z.life }; }),
      gun: { x: st.lx, y: GG.H - GG.R - .5, dir: direction, ready: ready, k: calm() ? 0 : Math.max(fx.release || 0, fx.returned || 0), s: Math.max(.6, GG.R / 5) } }, dt);
  }
  function sizeArena() {
    // A pointer aim is tied to the old arena geometry; never fire it after a resize.
    if (aimPointer !== null) cancelAim();
    cv = $('arena'); if (!cv || !cv.getContext) return;
    g = cv.getContext('2d'); if (!g) return;
    var vw = window.innerWidth || 380, vh = window.innerHeight || 700;
    if (CGM) cgLayout();
    var landscape = vw >= 760 && vw / vh >= 1.3;
    var availW = landscape ? Math.min(vh >= 850 ? 820 : 660, vw - (vw >= 1500 && vh >= 850 ? 660 : 332)) : vw >= 760 && vh >= 900 ? vw - 48 : Math.min(vw - 4, vw >= 1000 ? 660 : 460);   // a tablet held upright: the table is as big as the glass allows
    var availH = landscape ? Math.max(240, vh - 28) : Math.max(320, vh - (vw >= 760 && vh >= 900 ? 262 : 205));
    var slot=$('arenaWrap');
    // On phones CSS reserves the controls first. Fit to the actual remaining slot instead of forcing a 320px canvas.
    if(vw<760&&slot&&slot.clientWidth>0&&slot.clientHeight>0){availW=Math.min(availW,slot.clientWidth);availH=slot.clientHeight;}
    scale = Math.min(availW / GG.W, availH / GG.H);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = Math.round(GG.W * scale) + 'px'; cv.style.height = Math.round(GG.H * scale) + 'px';
    if ($('play').style.setProperty) $('play').style.setProperty('--board-width', cv.style.width);
    cv.width = Math.round(GG.W * scale * dpr); cv.height = Math.round(GG.H * scale * dpr);
  }
  function syncDisp(snap) {
    if (!st) return;
    var seen = {};
    for (var i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; seen[e.id] = 1;
      var ty = e.row * GG.CH, o = fx.disp[e.id];
      if (!o) fx.disp[e.id] = o = { y: snap ? ty : ty - GG.CH * 0.6, a: snap ? 1 : 0 };
      o.ty = ty;
    }
    for (var k in fx.disp) if (!seen[k]) delete fx.disp[k];
  }
  function entRect(e) {
    var o = fx.disp[e.id], y = o ? o.y : e.row * GG.CH;
    if (WALL() && !B.FOES[e.t].boss) return { x: e.col * GG.CELL + 0.5, y: y + 0.5, w: e.w * GG.CELL - 1, h: e.h * GG.CH - 1 };   // the wall: a thin 1 px seam, so each brick is as big as it can be
    return { x: e.col * GG.CELL + 1, y: y + 1, w: e.w * GG.CELL - 2, h: e.h * GG.CH - 2 };
  }
  function findEnt(id) { for (var i = 0; i < st.ents.length; i++) if (st.ents[i].id === id) return st.ents[i]; return null; }
  function centerOf(id) {
    var e = findEnt(id); if (e) { var r = entRect(e); fx.last[id] = [r.x + r.w / 2, r.y + r.h / 2]; }
    return fx.last[id] || [GG.W / 2, GG.H / 2];
  }
  // balls that drop into one pocket together add up in one number; a different pocket right beside it stands a line higher
  function pocketText(m, x, pts) {
    var y = GG.ROWS * GG.CH - 6, same = null, near = 0;
    fx.texts.forEach(function (q) { if (!q.pk || q.life < 0.35 || Math.abs(q.x - x) > 62) return; if (q.pk === m) same = q; else near++; });
    if (same) { same.sum += pts; same.t = '×' + m + ' +' + fmt(same.sum); same.life = Math.max(same.life, 0.8); return; }
    if (fx.texts.length >= 24) return;
    floatText(x, y - near * 15, '×' + m + ' +' + fmt(pts), m === 3 ? '#ffd54a' : '#8fd8ff', m === 3 ? 1 : 0);
    var made = fx.texts[fx.texts.length - 1]; made.pk = m; made.sum = pts;
  }
  // words that pop up at one spot stand over each other in lines, never letters on letters
  function wordHalf(t) { var w = 0; for (var i = 0; i < t.length; i++) w += t.charCodeAt(i) > 0x2e80 ? 7.5 : 4.2; return w; }
  function freeLine(x, y, text) {
    var h = wordHalf(text), at = y, hit = function (q) { return q.big && q.life > 0.25 && Math.abs(q.y - at) < 15 && Math.abs(q.x - x) < h + wordHalf(q.t) + 4; };
    for (var k = 0; k < 6 && fx.texts.some(hit); k++) at -= 16;
    return at < 14 ? y : at;
  }
  function floatText(x, y, text, col, big) { if (big) y = freeLine(x, y, text); fx.texts.push({ x: x, y: y, t: text, c: col || '#fff', life: 1, big: big }); var cap=(window.innerWidth||380)<500?12:24; if(fx.texts.length>cap)fx.texts.splice(0,fx.texts.length-cap); }
  function burst(x, y, col, n, big, material) {
    if (calm()) return;
    if (can3()) { window.BB3.burst(x, y, n, col, big); return; }
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * (big ? 2.8 : 1.8);
      fx.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (big ? 1.2 : 0.6), life: 1, c: col, sz: big && i % 3 === 0 ? 5 : 3, shape: material && material.shape, gravity: material ? material.gravity : .05, spin: (i % 2 ? 1 : -1) * 3 });
    }
    var cap=(window.innerWidth||380)<500?180:420; if(fx.parts.length>cap)fx.parts.splice(0,fx.parts.length-cap);
  }
  function ring(x, y, col) { if (calm()) return; if (can3()) { window.BB3.ring(x, y, 40, col); return; } fx.rings.push({ x: x, y: y, r: 6, life: 1, c: col }); if (fx.rings.length > 40) fx.rings.shift(); }
  // Contact marks are paint-only copies of the existing cell, never collision geometry.
  function contactMark(id, broken) {
    if (calm()) return;
    var e = findEnt(id); if (!e) return;
    var rc = entRect(e), mat = FINISH.material(e.t);
    fx.contacts.push({ x: rc.x, y: rc.y, w: rc.w, h: rc.h, life: 1, broken: broken, c: mat.color });
    if (fx.contacts.length > 24) fx.contacts.shift();
  }
  var CANDY = ['#ff9bd2', '#ffd34d', '#7ce0c3', '#9db8ff'];
  function banner(text) { fx.banner = { t: text, life: 1.6 }; }
  // a faint wash per land so each land feels like its own place; the screen itself never moves
  var LAND_TINT = { meadow: 'rgba(95,191,85,0.07)', cave: 'rgba(106,79,160,0.10)', snow: 'rgba(207,230,245,0.07)', castle: 'rgba(143,155,176,0.08)',
    desert: 'rgba(230,180,90,0.10)', sea: 'rgba(60,150,220,0.12)', volcano: 'rgba(230,90,60,0.10)', stars: 'rgba(170,120,255,0.12)' };
  var FOE_TINT = { slime: '#7ccf6b', bat: '#9b7be0', beetle: '#3fb3a8', bomb: '#d9584a', golem: '#9a9a92', imp: '#f29a3a', crate: '#f2c94c', boss: '#ffffff' };
  function handleEvents() {
    if (!st || !st.events.length) return;
    var ev = st.events; st.events = [];
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], c;
      switch (e.k) {
        case 'hit': c = centerOf(e.id); contactMark(e.id, false); fx.flash[e.id] = 1; combo++; if (!WALL() && !st.party && (!st.dense || fx.texts.length < 30)) floatText(c[0], c[1] - 8, '-' + fmt(e.n), e.src === 'fire' ? '#ffb07a' : '#fff'); A.hit(combo);
          var struck = st.volley ? st.volley.hits : combo;                                    // the same count as the line over the board
          if (struck >= (fx.mark || 50)) {                                                     // 50, 100, 200, 400 ... hits in one volley
            var mark = fx.mark || 50; while (struck >= mark * 2) mark *= 2; fx.mark = mark * 2;
            A.chord(Math.round(Math.log(mark / 50) / Math.LN2));
            if (praiseOn()) { fx.texts = fx.texts.filter(function (q) { return !q.mark; }); floatText(GG.W / 2, 40, T('{n}타!', { n: fmt(mark) }), '#ffe14d', 1); fx.texts[fx.texts.length - 1].mark = 1; }   // 100 takes the place of 50, not a seat on top of it
          }
          break;
        case 'slot': {
          var si0 = Math.max(0, Math.min(6, Math.floor(e.x / (GG.W / 7))));
          fx.slotFlash = fx.slotFlash || [0, 0, 0, 0, 0, 0, 0]; fx.slotFlash[si0] = 1;
          if (e.m >= 2) pocketText(e.m, Math.max(34, Math.min(GG.W - 34, e.x)), e.pts);
          A.slot(e.m); break;
        }
        case 'trick': if (praiseOn()) { floatText(Math.max(30, Math.min(GG.W - 30, e.x)), Math.max(24, e.y - 12), T('묘기!'), '#ffe14d', 1); burst(e.x, e.y, '#ffe14d', 10); A.trick(); } break;
        case 'oneclear': if (praiseOn()) { banner(T('한 발 정리!')); fx.wash = Math.max(fx.wash, 0.6); A.trick(); vib(30); } break;
        case 'shield': fx.flash[e.id] = 0.6; A.shield(); break;
        case 'kill':
          c = centerOf(e.id); contactMark(e.id, true); var en = findEnt(e.id), kc = st.volley ? st.volley.kills : 0;
          if (en && !calm()) { var pr = entRect(en); fx.pops = fx.pops || []; fx.pops.push({ x: pr.x, y: pr.y, w: pr.w, h: pr.h, c: (PT && PT.FACE[en.t]) || FOE_TINT[en.t] || '#ffffff', life: 1 }); if (fx.pops.length > 40) fx.pops.shift(); }
          var mat = FINISH.material(en ? en.t : 'slime');
          if (WALL()) burst(c[0], c[1], mat.color, 5, false, mat);
          else { burst(c[0], c[1], FOE_TINT[en ? en.t : 'slime'], st.dense ? 12 : 8, st.dense, mat); ring(c[0], c[1], FOE_TINT[en ? en.t : 'slime']); }
          if (st.dense) { burst(c[0], c[1], CANDY[kc % CANDY.length], 3); A.crunch(kc); } else A.kill(combo);
          vib(8); break;
        case 'coins': c = centerOf(e.id); burst(c[0], c[1], '#f2c94c', 12); floatText(c[0], c[1] - 14, T('+{n} 동전', { n: fmt(e.n) }), '#ffd34d'); A.coin(); break;
        case 'orb': c = centerOf(e.id); floatText(c[0], c[1], T('+1 공'), '#ffffff', 1); burst(c[0], c[1], '#ffffff', 8); A.orb(); break;
        case 'heal': c = centerOf(e.id); floatText(c[0], c[1], '+♥', '#ff7aa2', 1); A.orb(); break;
        case 'boom': fx.boomShot = (fx.boomShot | 0) + 1; c = centerOf(e.id); burst(c[0], c[1], '#ff9a3d', 22, true); ring(c[0], c[1], '#ff9a3d'); A.boom();
          if (st.party && st.volley) { st.volley.chain = (st.volley.chain | 0) + 1; if (st.volley.chain >= 3) { floatText(c[0], c[1] - 14, words('연쇄 ' + st.volley.chain + '!', 'Chain ' + st.volley.chain + '!'), '#ffd34d', 1); A.chord(Math.min(7, st.volley.chain - 3)); } } break;
        case 'zap': fx.zap.push({ row: e.row, life: 1 }); A.zap(); break;
        case 'res': banner(words(RES_ICON[e.id] + ' ' + T(B.RESON[e.id].name) + (e.lv > 1 ? ' II!' : ' 켜짐!'), RES_ICON[e.id] + ' ' + T(B.RESON[e.id].name) + (e.lv > 1 ? ' II!' : '!')));
          toast(T(B.RESON[e.id].text).replace('{n}', fmt(B.RESON[e.id].n[e.lv - 1])), 2800); fx.wash = Math.max(fx.wash, 0.7); A.res(); vib(30); break;
        case 'spark': c = centerOf(e.id); link(centerOf(e.from), c, '#ffb04d'); burst(c[0], c[1], '#ff8a3d', 5); A.spark(); break;
        case 'bolt': c = centerOf(e.id); link([c[0] + (Math.random() - 0.5) * 40, 0], c, '#ffe95a'); fx.flash[e.id] = 1; burst(c[0], c[1], '#ffe95a', 6); A.zap(); break;
        case 'rfreeze': c = centerOf(e.id); ring(c[0], c[1], '#aee6ff'); A.freeze(); break;
        case 'guard': banner(words('🛡️ 바닥을 지켰어요!', '🛡️ Floor held!')); fx.wash = Math.max(fx.wash, 0.5); A.guard(); vib(30); break;
        case 'resball': toast(words('✳️ 분열 공명: 공 +' + e.n, '✳️ Split resonance: +' + e.n + (e.n === 1 ? ' ball' : ' balls')), 1600); A.orb(); break;
        case 'freeze': A.freeze(); break;
        case 'first': c = centerOf(e.id); floatText(c[0], c[1] - 20, T('첫 한 방 ×3'), '#ffb84d', 1); break;
        case 'starcell': c = centerOf(e.id); floatText(c[0], c[1] - 18, T('별 칸! 피해 ×{n}', { n: fmt(e.mult) }), '#ffe14d', 1); burst(c[0], c[1], '#ffe14d', 24, true); ring(c[0], c[1], '#ffe14d'); A.star(); break;
        case 'sprout': c = centerOf(e.id); floatText(c[0], c[1] - 18, T('새싹 칸! 상자 {n}개', { n: e.n }), '#9ff08a', 1); burst(c[0], c[1], '#9ff08a', 16); A.coin(); break;
        case 'bankopen': toast(words('약점 개방! 이번 발사 보스 피해 ×3', 'Weak point open! Boss damage ×3 this volley'), 1600); A.boss(); break;
        case 'ballup': toast(T('{ball} Lv {n}! 모양이 바뀌었어요', { ball: T(B.UPS[e.id].name), n: e.lv }) + (e.lv === 5 ? ' · ' + T(AWAKE[e.id] || '') : ''), 2600); break;
        case 'split': break;
        case 'fused': fusedFx(e); break;
        case 'melt': break;                 // the melting scene has the screen (showMelt)
        case 'arm': c = centerOf(e.id); floatText(c[0], c[1] - 16, T('한 번 더!'), '#ff9a7a', 1); ring(c[0], c[1], '#ff7a5a'); break;
        case 'blast': c = centerOf(e.id); burst(c[0], c[1], '#ff7a3d', 30, true); ring(c[0], c[1], '#ffb84d'); floatText(c[0], c[1] - 20, T('펑!'), '#ffb84d', 1); A.boom(); vib(20); break;
        case 'awaken': banner(T('{ball} 각성! {name}', { ball: T(B.UPS[e.id].name), name: awakeName(e.id, e.lv) })); fx.wash = 1; A.boss(); vib(40);
          toast(T('다음 한 발이 판 전체를 쓸어요'), 2600); break;
        case 'sweep': fx.wash = 1; fx.sweepY = GG.H; A.boom(); vib(30); break;
        case 'swept': if (e.n) banner(T('{n}개를 한 번에!', { n: fmt(e.n) })); break;
        case 'crumble': banner(T('와르르 무너져요!')); fx.wash = 1; A.boss(); vib(40); break;
        case 'crit': c = centerOf(e.id); if (fx.texts.length < (WALL() ? 8 : 40)) floatText(c[0], c[1] - 22, T('치명타!'), '#ff6bd6', 1); break;
        case 'branch': toast(T('{ball}: {name}', { ball: T(B.UPS[e.id].name), name: T(B.BRANCHES[e.pick].name) }), 2200); break;
        case 'relic': toast(T('보물 {icon} {name}', { icon: B.RELICS[e.id].icon, name: T(B.RELICS[e.id].name) }), 2400); break;
        case 'hurt': fx.hurt = 1; A.hurt(); vib(30); break;
        case 'flee': c = centerOf(e.id); burst(c[0], c[1], '#cccccc', 6); break;
        case 'relay': c = centerOf(e.id); burst(c[0], c[1], '#82f2e3', 16, true); toast(T('도화선 폭발! 두목 체력 8% 피해'), 1500); break;
        case 'bossdown': c = centerOf(e.id); burst(c[0], c[1], '#ffd34d', 40, true); A.boss(); toast(T('두목을 쓰러뜨렸어요!'), 2200); if (CGM) ADS.happy(); break;
        case 'syn': toast(T('숨은 짝: {name}', { name: T(B.SYNERGIES[e.id].name) }) + ' · ' + T(B.SYNERGIES[e.id].text), 2600); break;
        case 'clear': A.clear(); checkTask(true); break;
        case 'volley': checkTask(false); fx.boomShot = 0; cheer(e.kills | 0); peakLeft = Math.max(peakLeft, aliveMonsters()); fx.meter = { dmg: e.dmg, hits: e.hits, kills: e.kills, mult: e.mult, best: e.best && st.shots > 1, life: 1.6, end: 1 }; break;
      }
    }
    checkTask(false);
  }
  function link(a, b, col) { if (calm()) return; (fx.links = fx.links || []).push({ a: a, b: b, c: col, life: 1 }); if (fx.links.length > 40) fx.links.shift(); }
  function drawLinks(dt) {
    var l = fx.links || [];
    for (var i = l.length - 1; i >= 0; i--) {
      var q = l[i]; q.life -= (dt || 0.016) * 3.2; if (q.life <= 0) { l.splice(i, 1); continue; }
      var mx = (q.a[0] + q.b[0]) / 2 + Math.sin(i * 7.3) * 14, my = (q.a[1] + q.b[1]) / 2 + Math.cos(i * 5.1) * 10;
      g.globalAlpha = Math.min(1, q.life * 1.4); g.strokeStyle = q.c; g.lineWidth = 3.5 * q.life + 1;
      g.beginPath(); g.moveTo(q.a[0], q.a[1]); g.lineTo(mx, my); g.lineTo(q.b[0], q.b[1]); g.stroke(); g.globalAlpha = 1;
    }
  }
  // the land behind the board and, dimmed, behind the whole screen: painted once per land and kept
  var lands = {};
  function paintLand(world) {
    if (!ART.scene || !document.createElement) return;
    try {
      if (!lands[world]) {
        var made = [[720, 956, 0.16], [1600, 900, 0.46]].map(function (s) {
          var c = document.createElement('canvas'); c.width = s[0]; c.height = s[1];
          var x = c.getContext('2d'); ART.scene(x, world, s[0], s[1]);
          x.fillStyle = 'rgba(8, 12, 30, ' + s[2] + ')'; x.fillRect(0, 0, s[0], s[1]);      // bricks and words stay easy to read
          if (s[0] < s[1]) { x.fillStyle = 'rgba(8, 12, 30, 0.42)'; x.fillRect(0, s[1] * 0.91, s[0], s[1] * 0.09); }   // the slots at the bottom
          return 'url(' + c.toDataURL('image/jpeg', 0.86) + ')';
        });
        lands[world] = made;
      }
      cv.style.backgroundImage = 'linear-gradient(var(--season-paint,transparent),var(--season-paint,transparent)),' + lands[world][0];
      cv.style.backgroundSize = '100% 100%';
      var pl = $('play'); pl.style.backgroundImage = lands[world][1]; pl.style.backgroundSize = 'cover'; pl.style.backgroundPosition = 'center bottom';
    } catch (e) { /* no canvas here: the plain board stays */ }
  }
  var CHEERS = [[40, '전설이에요!!', 'LEGENDARY!!', '#ff8ae0'], [24, '굉장해요!', 'AMAZING!', '#ffb84d'], [14, '멋져요!', 'GREAT!', '#ffe14d'], [7, '좋아요!', 'NICE!', '#9ff08a']];
  function cheer(kills) {
    if (!praiseOn()) return;
    for (var i = 0; i < CHEERS.length; i++) if (kills >= CHEERS[i][0]) { fx.cheer = { t: words(CHEERS[i][1], CHEERS[i][2]), n: kills, c: CHEERS[i][3], life: 1.3, size: 34 - i * 3 }; return; }
  }
  function drawCheer(dt) {
    var pops = fx.pops || [];
    for (var i = pops.length - 1; i >= 0; i--) {
      var p = pops[i]; p.life -= (dt || 0.016) * 3.6; if (p.life <= 0) { pops.splice(i, 1); continue; }
      var grow = (1 - p.life) * p.w * 0.45;
      g.globalAlpha = p.life * 0.8; g.fillStyle = p.c; ART.rr(g, p.x - grow, p.y - grow, p.w + grow * 2, p.h + grow * 2, 7); g.fill();
      g.globalAlpha = p.life; g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    }
    g.globalAlpha = 1;
    var ch = fx.cheer; if (!ch) return;
    ch.life -= dt || 0.016; if (ch.life <= 0) { fx.cheer = null; return; }
    var k = calm() ? 1 : Math.min(1, (1.3 - ch.life) / 0.16), size = Math.round(ch.size * (0.6 + 0.4 * k)), y = GG.ROWS * GG.CH * 0.74;
    g.globalAlpha = Math.min(1, ch.life * 2.4);
    label(ch.t, GG.W / 2, y, size, ch.c); label(words(ch.n + '마리!', ch.n + ' down!'), GG.W / 2, y + 22, 15, '#ffffff');
    g.globalAlpha = 1;
  }
  function fusedFx(e) {
    var f = B.FUSED[e.id]; A.fused(e.id, f.of, e.a);
    fx.melts = fx.melts || []; if (calm()) return;
    if (fx.melts.length > 26) fx.melts.shift();
    var c = e.e ? centerOf(e.e) : [e.x, e.y];
    if (can3() && window.BB3.fused(e.a, c[0], c[1])) return;
    fx.melts.push({ a: e.a, x: c[0], y: c[1], row: e.row, col: e.col, c1: f.of[0], c2: f.of[1], life: 1, to: (e.to || []).map(centerOf) });
  }
  // the floor of the tall wall: seven slots, x1 x2 x3. A ball that lands there scores its hits times the slot.
  var SLOT_COL = { 1: 'rgba(200, 210, 240, ', 2: 'rgba(110, 200, 255, ', 3: 'rgba(255, 210, 70, ' };
  function drawSlots() {
    var sl = B.slotsOf(st); if (!sl) return;
    var top = GG.ROWS * GG.CH, h = GG.H - top, w = GG.W / 7, fl = fx.slotFlash || [];
    for (var i = 0; i < 7; i++) {
      var m = sl[i], x = i * w, f = fl[i] || 0, base = SLOT_COL[m];
      if (!live3) { g.fillStyle = base + (m === 1 ? 0.03 : m === 2 ? 0.07 : 0.11) + f * 0.35 + ')'; g.fillRect(x + 1, top + 1, w - 2, h - 1); }
      g.fillStyle = base + (m === 1 ? 0.35 : 0.85) + ')'; g.fillRect(x + 3, GG.H - 3, w - 6, 3);
      if (st.phase !== 'over' && st.lx >= x && st.lx < x + w && (st.phase !== 'fly' || st.volley && st.volley.launched < st.volley.list.length)) continue;   // the cannon stands here with a number of its own
      var mid = x + w / 2, off = mid - st.lx, room = w * .62; if (Math.abs(off) < room && Math.abs(off) > 1) mid = Math.max(w * .3, Math.min(GG.W - w * .3, st.lx + (off > 0 ? room : -room)));   // the slot beside the cannon moves its number out from under the cannon's
      label('×' + m, mid, GG.H - 6, m === 3 ? 13 : m === 2 ? 12 : 9.5, m === 3 ? '#ffe27a' : m === 2 ? '#bfe9ff' : 'rgba(225, 232, 250, 0.72)');
    }
  }
  // the next volley, in firing order: special balls first, then the plain ones. It stands under the board, so the numbers of the slots stay free
  function lineup() {
    var bl = B.ballListW(st), seen = {}, order = [], room = window.innerWidth >= 1100 && window.innerHeight >= 600 ? 12 : 4;   // the wide side panel has lines to spare
    for (var i = 0; i < bl.types.length; i++) { var ty = bl.types[i]; if (!(ty in seen)) { seen[ty] = 0; order.push(ty); } seen[ty] += bl.w[i]; }
    return '<span class="lineup"><em>' + esc(T('다음')) + '</em>' + order.slice(0, room).map(function (tp) {
      var f = B.FUSED[tp], c = f ? ART.BALL_COL[f.of[0]] : ART.BALL_COL[tp] || '#fff6e4', c2 = f ? ART.BALL_COL[f.of[1]] : tp === 'n' ? '#c3cbe2' : c;
      return '<u><i style="--a:' + c + ';--b:' + c2 + '" title="' + esc(tp === 'n' ? words('보통 공', 'Plain ball') : T((f || B.UPS[tp] || { name: tp }).name)) + '"></i>×' + fmt(seen[tp]) + '</u>';
    }).join(' ') + (order.length > room ? ' …' : '') + '</span>';
  }
  // what a ball gains when it wakes up at level 5 (packed field)
  var AWAKE = { fire: '양옆 블록도 태워요', ice: '얼어붙은 몬스터는 피해 두 배', thunder: '번개가 3번마다 쳐요', split: '두 번 쪼개져요', pierce: '무엇이든 뚫고 지나가요', heavy: '앞뒤 양옆까지 부숴요' };

  // ---- the brick wall (30 across): bricks too small for numbers, so a brick's colour tells how tough it is
  function WALL() { return GG.CELL < 20; }
  // weakest to toughest: each step differs in brightness or warmth (the old pink and red were too alike on a phone)
  var WALL_RAMP = ['#d9fff1', '#8ee8c9', '#45c6d9', '#4a8cf0', '#7a5cf0', '#c04fd8', '#ff9a3c', '#e5303f'];
  var wallMax = 1;
  function wallLevel(e) { var f = Math.max(0, Math.min(1, e.hp / wallMax)); return Math.min(7, Math.floor(Math.pow(f, 0.7) * 8)); }
  function wallCol(e) { var f = B.FOES[e.t]; return f.kind === 'c' ? '#f2c94c' : f.kind === 'o' ? '#ffffff' : WALL_RAMP[wallLevel(e)]; }
  // the bricks are the monsters of the title screen: each gets two small eyes, and now and then one blinks
  function drawEyes(buckets, t) {
    var b, i, rc, ex = [], blink = [], tick = Math.floor(t * 10);
    for (b = 0; b < 8; b++) for (i = 0; i < buckets[b].length; i++) { rc = buckets[b][i]; if (rc.w < 6) continue; ((tick + rc.id * 37) % 53 === 0 ? blink : ex).push(rc); }
    if (!ex.length && !blink.length) return;
    var w0 = (ex[0] || blink[0]).w, ew = Math.max(1.6, Math.min(2.6, w0 * 0.24)), eh = ew * 1.15, pw = ew * 0.55;
    g.fillStyle = 'rgba(255, 255, 255, 0.95)';
    for (i = 0; i < ex.length; i++) { rc = ex[i]; var ey = rc.y + rc.h * 0.3, cx = rc.x + rc.w / 2; g.fillRect(cx - ew - 0.9, ey, ew, eh); g.fillRect(cx + 0.9, ey, ew, eh); }
    g.fillStyle = '#1b1530';
    for (i = 0; i < ex.length; i++) { rc = ex[i]; var py = rc.y + rc.h * 0.3 + eh * 0.35, mx2 = rc.x + rc.w / 2; g.fillRect(mx2 - pw - 0.9, py, pw, eh * 0.6); g.fillRect(mx2 + 0.9 + ew - pw, py, pw, eh * 0.6); }
    for (i = 0; i < blink.length; i++) { rc = blink[i]; var by = rc.y + rc.h * 0.3 + eh * 0.5, bx = rc.x + rc.w / 2; g.fillRect(bx - ew - 0.9, by, ew, 0.8); g.fillRect(bx + 0.9, by, ew, 0.8); }
  }
  function drawWall(t) {
    var i, e, f, rc, mx = 1;
    for (i = 0; i < st.ents.length; i++) { e = st.ents[i]; if (!e.dead && B.FOES[e.t].kind === 'm' && !B.FOES[e.t].boss && e.hp > mx) mx = e.hp; }
    wallMax = mx;
    var buckets = [[], [], [], [], [], [], [], []], crates = [], orbs = [], marks = [], flashes = [], shields = [], danger = [], courseBombs = [];
    for (i = 0; i < st.ents.length; i++) {
      e = st.ents[i]; if (e.dead || e.bankFuse) continue; f = B.FOES[e.t]; if (f.boss) continue;
      rc = entRect(e);
      if (f.kind === 'o') { orbs.push([rc, e.t]); continue; }
      if ((e.star && !e.starUsed) || (e.sprout && !e.sproutUsed) || (e.bombc && !e.blown)) marks.push([rc, e]);
      else if (f.kind === 'c') crates.push(rc);
      else { rc.id = e.id; rc.material = FINISH.wallMaterial(e.t); buckets[wallLevel(e)].push(rc); }
      if ((st.course || st.arc) && e.t === 'bomb') courseBombs.push(rc);
      if (fx.flash[e.id]) flashes.push([rc, fx.flash[e.id]]);

      if (e.shield > 0) shields.push(rc);
      if (f.kind === 'm' && e.row + e.h >= GG.ROWS - 1 && !e.frozen) danger.push(rc);
    }
    // Packed walls keep the old rectangular batch path; one narrow bevel pass only in sparse fields.
    for (var b = 0; b < 8 && !live3; b++) {
      if (!buckets[b].length) continue;
      g.fillStyle = WALL_RAMP[b];
      for (i = 0; i < buckets[b].length; i++) { rc = buckets[b][i]; if (st.ents.length <= 220) FINISH.wallTile(g, rc, WALL_RAMP[b], rc.material); else g.fillRect(rc.x, rc.y, rc.w, rc.h); }
    }
    if (!live3) {
    g.fillStyle = 'rgba(0, 0, 0, 0.22)';     // a thin shade on each brick's lower edge so the wall reads as bricks
    for (b = 0; b < 8; b++) for (i = 0; i < buckets[b].length; i++) { rc = buckets[b][i]; g.fillRect(rc.x, rc.y + rc.h - 2, rc.w, 2); }
    if (st.ents.length <= 220) {
      g.fillStyle = 'rgba(255,244,218,0.28)';
      for (b = 0; b < 8; b++) for (i = 0; i < buckets[b].length; i++) { rc = buckets[b][i]; g.fillRect(rc.x + 0.8, rc.y + 0.4, rc.w - 1.6, 1); }
    }
    drawEyes(buckets, t);
    if (crates.length) { g.fillStyle = '#f2c94c'; for (i = 0; i < crates.length; i++) { rc = crates[i]; FINISH.tile(g, rc.x, rc.y, rc.w, rc.h, '#cfa35d', true); } g.fillStyle = '#a7731f'; for (i = 0; i < crates.length; i++) { rc = crates[i]; g.fillRect(rc.x, rc.y + rc.h / 2 - 1, rc.w, 2); } }
    }
    for (i = 0; i < marks.length; i++) {
      rc = marks[i][0]; e = marks[i][1];
      var col = e.star ? '#ffe14d' : e.sprout ? '#9ff08a' : (e.armed && Math.sin(t * 14) > 0 ? '#ffd0a0' : '#ff5a3c');
      if (!live3) FINISH.tile(g, rc.x, rc.y, rc.w, rc.h, col, true);
      g.font = 'bold ' + (CELLPX() - 3) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = e.star ? '#7a5a00' : e.sprout ? '#1f5a1a' : '#ffffff';
      g.fillText(e.star ? '★' : e.sprout ? '♣' : (e.armed ? '!' : '●'), rc.x + rc.w / 2, rc.y + rc.h / 2 + 0.5);
    }
    g.textBaseline = 'alphabetic';
    for (i = 0; i < orbs.length && !live3; i++) {
      rc = orbs[i][0]; var ox = rc.x + rc.w / 2, oy = rc.y + rc.h / 2;
      g.fillStyle = orbs[i][1] === 'heart' ? '#ff7aa2' : st.course ? '#b3ffeb' : '#ffffff'; ART.circ(g, ox, oy, rc.w / 2 - 0.5); g.fill();
      if (st.course && orbs[i][1] === 'ball') { g.fillStyle = '#153d40'; g.fillRect(ox - 4, oy - 1, 8, 2); g.fillRect(ox - 1, oy - 4, 2, 8); }
    }
    if (shields.length) { g.strokeStyle = 'rgba(120, 200, 255, 0.95)'; g.lineWidth = 1.2; for (i = 0; i < shields.length; i++) { rc = shields[i]; g.strokeRect(rc.x + 0.6, rc.y + 0.6, rc.w - 1.2, rc.h - 1.2); } }
    if (danger.length) { g.strokeStyle = 'rgba(255, 110, 110, ' + (0.6 + 0.4 * Math.sin(t * 6)) + ')'; g.lineWidth = 1.2; for (i = 0; i < danger.length; i++) { rc = danger[i]; g.strokeRect(rc.x + 0.6, rc.y + 0.6, rc.w - 1.2, rc.h - 1.2); } }
    if (d.hpMarks) {                          // stripes: one to four thin lines, more lines = tougher, so colour is not needed
      g.fillStyle = 'rgba(20, 24, 48, 0.55)';
      for (b = 0; b < 8; b++) { var lines = 1 + (b >> 1); for (i = 0; i < buckets[b].length; i++) { rc = buckets[b][i]; for (var li = 0; li < lines; li++) g.fillRect(rc.x + 1, rc.y + 1.5 + li * 2.2, rc.w - 2, 1); } }
    }
    if (d.hpNums) {
      g.font = 'bold 6.5px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#10142a';
      for (i = 0; i < st.ents.length; i++) { e = st.ents[i]; if (e.dead || B.FOES[e.t].kind === 'o' || B.FOES[e.t].boss) continue; rc = entRect(e); g.fillText(tiny(Math.ceil(e.hp)), rc.x + rc.w / 2, rc.y + rc.h / 2 + 0.5); }
      g.textBaseline = 'alphabetic';
    }
    // New-course fuses are distinguishable by shape as well as color; the
    // diamond is painted within the colliding tile, not in the aim lane.
    for (i = 0; i < courseBombs.length && !live3; i++) {
      rc = courseBombs[i]; var bx = rc.x + rc.w / 2, by = rc.y + rc.h / 2;
      FINISH.tile(g, rc.x, rc.y, rc.w, rc.h, '#e97037', true);
      g.fillStyle = '#fff3b9'; g.beginPath(); g.moveTo(bx, by - 4); g.lineTo(bx + 3, by); g.lineTo(bx, by + 4); g.lineTo(bx - 3, by); g.closePath(); g.fill();
    }
    // Fuse outline is drawn after material/HP passes so it cannot be painted over.
    for (i = 0; i < st.ents.length; i++) {
      e = st.ents[i]; if (!e.relay || e.dead) continue; rc = entRect(e);
      g.save(); g.strokeStyle = '#b2fff1'; g.lineWidth = 2; g.strokeRect(rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2);
      g.fillStyle = '#ffffff'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('!', rc.x + rc.w / 2, rc.y + rc.h / 2 + 4); g.restore();
    }
    for (i = 0; i < flashes.length && !live3; i++) { rc = flashes[i][0]; g.fillStyle = 'rgba(255, 255, 255, ' + Math.min(0.48, flashes[i][1]) + ')'; g.fillRect(rc.x, rc.y, rc.w, rc.h); }

  }
  var aimCache = null;
  // The last few bricks of a picture wall are thin targets: the dotted line then runs on through four bounces and
  // marks the brick it ends up at, so clearing them is a shot to line up and not a guess.
  var LAST_FEW = 5;
  function lastFew() { return !!st.party && !!st.allBricks && !st.boss && !st.spawnLeft && B.bricksLeft(st) <= LAST_FEW; }
  function currentAimPreview() {
    if (!aimCache || aimCache.st !== st || aimCache.k !== aimK || aimCache.shots !== st.shots || aimCache.grid !== st.grid || aimCache.lx !== st.lx || aimCache.sweep !== st.sweep || aimCache.guide !== st.guide) {
      aimCache = { st: st, k: aimK, shots: st.shots, grid: st.grid, lx: st.lx, sweep: st.sweep, guide: st.guide, value: B.aimPreview(st, aimK, lastFew() ? 4 : st.guide ? 3 : st.course ? 2 : 1) };
    }
    return aimCache.value;
  }
  function CELLPX() { return GG.CELL; }
  function aliveMonsters() { var n = 0; if (st) for (var i = 0; i < st.ents.length; i++) { var e = st.ents[i]; if (!e.dead && B.FOES[e.t].kind === 'm' && !B.FOES[e.t].boss) n++; } return n; }
  function praiseOn() { return d.praise !== false; }
  function tiny(n) {             // a number that fits a 10 px brick: 999, 1k, 12k, 3m ... then e21 and up
    if (n < 1000) return String(n);
    var u = ['k', 'm', 'b', 't'], i = -1;
    while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    if (n < 1000) return Math.floor(n) + u[i];
    return 'e' + Math.floor(Math.log(n) / Math.LN10 + 3 * (i + 1));
  }
  function awakeName(id, lv) {
    var names = B.AWAKE_NAMES[id] || ['', ''], k = Math.floor(lv / 25);
    return T(names[Math.min(1, k - 1)]) + (k > 2 ? ' ★' + fmt(k - 2) : '');
  }
  // ---- seasons: the hub's season.js (window.GameSeason) when it is there, else the month. Looks only, never the rules,
  // so share codes stay the same in every season
  var SEASON_NAME = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }, SEASON_ICON = { spring: '🌸', summer: '🌊', autumn: '🍁', winter: '❄️' };
  var SEASON_TINT = { spring: 'rgba(255, 170, 210, 0.06)', summer: 'rgba(90, 200, 255, 0.06)', autumn: 'rgba(255, 150, 60, 0.07)', winter: 'rgba(200, 230, 255, 0.08)' };
  var seasonCache = null;
  function season() {
    if (seasonCache && seasonCache.at === frame >> 8) return seasonCache.v;
    var v = null;
    try {
      var gs = window.GameSeason, x = gs && typeof gs.current === 'function' ? gs.current() : gs;
      if (x && typeof x === 'object') x = x.id || x.season || x.key || x.name;
      x = String(x || '').toLowerCase();
      var map = { spring: 'spring', '봄': 'spring', summer: 'summer', '여름': 'summer', autumn: 'autumn', fall: 'autumn', '가을': 'autumn', winter: 'winter', '겨울': 'winter' };
      for (var k in map) if (x.indexOf(k) >= 0) { v = map[k]; break; }
    } catch (e) { v = null; }
    if (!v) { var m = new Date().getMonth() + 1; v = m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
    seasonCache = { at: frame >> 8, v: v }; return v;
  }

  function combatReadout() {
    var boss = st.ents.filter(function (e) { return !e.dead && B.FOES[e.t].boss; })[0];
    var remaining = st.allBricks ? B.bricksLeft(st) : st.ents.filter(function (e) { return !e.dead && B.FOES[e.t].kind === 'm'; }).length;
    var floorDanger = !!st.allBricks && st.ents.some(function (e) { return !e.dead && !e.bankFuse && B.FOES[e.t].kind === 'm' && e.row + e.h >= GG.ROWS; });
    $('bossReadout').classList.toggle('floor-danger', floorDanger);
    var count = st.allBricks ? words('벽돌·상자 ', 'Bricks + crates: ') + fmt(remaining) + words('개 남음', ' left') : words('이전 규칙 · ', 'Original rules · ') + fmt(remaining) + words('개 남음', ' targets left');
    if (floorDanger) count += words(' · 바닥 적! ♥ 피해', ' · Floor foe! Heart damage');
    put('bossReadout', (boss ? T(boss.name || B.WORLDS[st.world].boss) + ' · HP ' + fmt(Math.ceil(boss.hp)) + ' · ' : '') + count);
    var m = st.volley || (!aiming && fx.meter), text = '';
    if (bankDemo && !aiming) text = words('예시 · 가까운 벽을 거쳐 뒤를 노려요', 'Example · bank off the near wall');
    else if (st.phase === 'aim' && aiming && aimK >= 0) {
      var first = currentAimPreview().first, target = first && first.kind === 'brick' ? findEnt(first.id) : null;
      if (target && target.bankFuse && st.extended && st.stageNo===20 && (target.col<10?0:1)!==st.turn%2) text=words('이번 발사는 반대편 금빛 스위치를 노리세요','This volley: aim for the opposite gold switch');
      else if (target && target.bankFuse) text = words('금빛 스위치 · 벽에 튕긴 공으로만 개방 · 파괴되지 않아요', 'Gold switch · bank a ball to open · cannot be destroyed');
      else if (target) text = words('첫 타격: ', 'First contact: ') + T(B.FOES[target.t].name) + (first.hp > 0 ? ' · HP ' + fmt(Math.ceil(first.hp)) : '') + (first.shield > 0 ? words(' · 방패 ', ' · shield ') + fmt(first.shield) : '');
      else text = first && first.kind === 'wall' ? words('벽에 먼저 튕겨요 · 점선을 따라 확인하세요', 'Wall bank first · follow the dotted route') : words('점선으로 첫 공의 경로를 확인하세요', 'Dotted line previews the first ball');
    }
    else if (st.phase === 'aim' && st.bossDue) {
      // endTurn checks turn >= 2 on volley completion, before advancing turn.
      var untilBoss = Math.max(1, 3 - st.turn);
      text = untilBoss === 1 ? words('다음 발사 후 두목 등장', 'Boss arrives after this volley') : words('두목 등장까지 ', 'Boss arrives in ') + fmt(untilBoss) + words('번 발사', ' volleys');
    }
    else if (st.phase === 'aim' && floorDanger) text = words('바닥 적을 깨지 않으면 발사 후 하트를 잃어요', 'Floor foes cost hearts after each volley until destroyed');
    else if (m && m.bankOpen) text=words('약점 열림 · 보스 피해 ×3 · ', 'Weak point open · boss damage ×3 · ')+fmt(m.dmg||0);
    else if (m && m.hits === 1) text = words('1번 맞힘 · 피해 ', '1 hit · ') + fmt(m.dmg || 0) + words('', ' damage');
    else if (m) text = T('{hits}번 맞힘 · 피해 {dmg}', { hits: fmt(m.hits || 0), dmg: fmt(m.dmg || 0) });
    else if (st.phase === 'aim') text = st.spawnLeft > 0 ? fmt(st.spawnLeft) + words('줄 더 내려와요 · 바닥에 닿기 전에 깨세요', ' more rows incoming · keep foes off the floor') : floorDanger ? words('바닥 적을 깨지 않으면 발사 후 하트를 잃어요', 'Floor foes cost hearts after each volley until destroyed') : st.allBricks ? words('벽돌과 상자를 모두 깨야 통과해요', 'Required clear · every brick and crate') : words('새 원정부터는 벽돌을 모두 깨야 해요', 'New expeditions require every brick');
    put('volleyReadout', text);
  }
  function offerBankDemo() {
    if (bankDemoUsed || emptyShots < 2 || st.phase !== 'aim') return;
    for (var k = 1; k < 180; k++) {
      var q = B.aimPreview(st, k, 3);
      if (q.first && q.first.kind === 'wall' && q.points.length > 2 && (q.points[1][0] < 8 || q.points[1][0] > GG.W - 8)) {
        var next = q.points[2], touches = st.ents.some(function (e) {
          return !e.dead && B.FOES[e.t].kind === 'm' && next[0] >= e.col * GG.CELL - GG.R - 1 && next[0] <= (e.col + e.w) * GG.CELL + GG.R + 1 && next[1] >= e.row * GG.CH - GG.R - 1 && next[1] <= (e.row + e.h) * GG.CH + GG.R + 1;
        });
        if (touches) { bankDemo = q; bankDemoUsed = true; return; }
      }
    }
  }
  function draw(dt) {
    if (!g || !st) return;
    g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    var CELL = GG.CELL, t = frame / 60;
    // 3D frames and the HUD share one presented canvas; fallback keeps its existing 2D field.
    g.clearRect(0, 0, GG.W, GG.H); live3 = can3();
    var ready = st.phase === 'aim' && aiming && aimK >= 0, direction = null;
    if (ready) { var route = currentAimPreview().points; if (route.length > 1) direction = [route[1][0] - st.lx, route[1][1] - (GG.H - GG.R - 0.5)]; }
    if (live3) frame3(direction, ready); else if (window.BB3) window.BB3.release(cv);
    var sea0 = season(), tintKey = st.world + ':' + sea0;
    if (cv && cv.style.setProperty && cv._tintKey !== tintKey) {
      cv.style.setProperty('--land-paint', LAND_TINT[st.world] || 'transparent');
      cv.style.setProperty('--season-paint', SEASON_TINT[sea0] || 'transparent');
      cv._tintKey = tintKey;
      paintLand(st.world);
    }
    // the line monsters must not cross
    g.fillStyle = 'rgba(255, 110, 110, ' + (0.1 + fx.hurt * 0.35) + ')'; g.fillRect(0, GG.ROWS * GG.CH - 2, GG.W, 3);
    if (fx.hurt > 0) { var grd = g.createLinearGradient ? g.createLinearGradient(0, GG.H - 70, 0, GG.H) : null; if (grd) { grd.addColorStop(0, 'rgba(255,90,110,0)'); grd.addColorStop(1, 'rgba(255,90,110,' + (fx.hurt * 0.35) + ')'); g.fillStyle = grd; g.fillRect(0, GG.H - 70, GG.W, 70); } }
    // zap lines
    for (var z = 0; z < fx.zap.length && !live3; z++) { var zz = fx.zap[z]; g.fillStyle = 'rgba(255, 230, 90, ' + (zz.life * 0.5) + ')'; g.fillRect(0, zz.row * CELL + CELL / 2 - 3, GG.W, 6); }
    // monsters, crates, orbs (the brick wall draws its small bricks in one quick pass)
    if (WALL()) drawWall(t);
    for (var i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; if (e.dead || (WALL() && !B.FOES[e.t].boss && !e.bankFuse)) continue;
      var o = fx.disp[e.id] || { a: 1 }, rc = entRect(e);
      g.globalAlpha = o.a == null ? 1 : o.a;
      if (st.party && !B.FOES[e.t].boss && B.FOES[e.t].kind !== 'o') {
        PT.brick(g, e, rc, t, { flash: fx.flash[e.id] || 0, calm: calm(), bare: live3 }); g.globalAlpha = 1;
        if (d.hpNums) label(tiny(Math.ceil(e.hp)), rc.x + rc.w / 2, rc.y + rc.h - 4, 9);
        if (e.row + e.h >= GG.ROWS && !e.frozen) { g.strokeStyle = 'rgba(255, 110, 110, ' + (0.6 + 0.4 * Math.sin(t * 6)) + ')'; g.lineWidth = 2; ART.rr(g, rc.x, rc.y, rc.w, rc.h, 5); g.stroke(); }
        continue;
      }
      if (live3) { /* the 3D table has it */ }
      else if (e.bankFuse) FINISH.tile(g, rc.x, rc.y, rc.w, rc.h, st.extended && st.stageNo===20 && (e.col<10?0:1)!==st.turn%2 ? '#555d75' : '#b88a29', true);
      else ART.foe(g, e.t, rc.x, rc.y, rc.w, rc.h, t, { flash: fx.flash[e.id] || 0, frozen: e.frozen }, st.world);
      g.globalAlpha = 1;
      if ((e.star && !e.starUsed) || (e.sprout && !e.sproutUsed)) {
        var pulse = 0.55 + 0.45 * Math.sin(t * 4 + e.id);
        g.strokeStyle = e.star ? 'rgba(255, 225, 77, ' + pulse + ')' : 'rgba(150, 240, 130, ' + pulse + ')'; g.lineWidth = 3;
        ART.rr(g, rc.x + 1.5, rc.y + 1.5, rc.w - 3, rc.h - 3, 8); g.stroke();
        label(e.star ? '★' : '🌱', rc.x + rc.w - 8, rc.y + 12, 11, e.star ? '#ffe14d' : '#9ff08a');
      }
      if (e.bombc && !e.blown) {        // a bomb cell: a calm red edge, then a fast blink once it is armed
        var bp = e.armed ? 0.5 + 0.5 * Math.sin(t * 14) : 0.7;
        g.strokeStyle = 'rgba(255, 96, 64, ' + bp + ')'; g.lineWidth = e.armed ? 3 : 2;
        ART.rr(g, rc.x + 1.5, rc.y + 1.5, rc.w - 3, rc.h - 3, 7); g.stroke();
        label(e.armed ? '💥' : '💣', rc.x + 8, rc.y + 11, 10, '#ff7a5a');
      }
      var f = B.FOES[e.t];
      if (e.bankFuse) {
        var activeFuse=!(st.extended&&st.stageNo===20)||(e.col<10?0:1)===st.turn%2;
        g.strokeStyle=st.volley&&st.volley.bankOpen?'#b8ffd5':activeFuse?'#ffd34d':'#71809b';g.lineWidth=3;
        ART.rr(g, rc.x+1, rc.y+1, rc.w-2, rc.h-2, 7); g.stroke();
        label(activeFuse?'↔':'—', rc.x+rc.w/2, rc.y+rc.h/2+4, 18, activeFuse?'#ffe5a1':'#aebcd5');
      }
      if (f.kind !== 'o' && !e.bankFuse) {
        if (f.boss && live3) { /* its bar is above the board */ }
        else if (f.boss) {
          // Health lives outside the collision field; this inset silhouette remains stable.
          g.strokeStyle = '#fff1ba'; g.lineWidth = 2;
          ART.rr(g, rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2, 7); g.stroke();
        } else {
          var hs = fmt(Math.ceil(e.hp)); label(hs, rc.x + rc.w / 2, rc.y + rc.h - (CELL < 40 ? 5 : 7), CELL < 40 ? (hs.length > 4 ? 8.5 : 11) : (hs.length > 4 ? 10 : 13));
          if (e.shield > 0) { g.strokeStyle = 'rgba(120, 200, 255, 0.9)'; g.lineWidth = 2; ART.rr(g, rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2, 9); g.stroke(); label(fmt(e.shield), rc.x + rc.w - 7, rc.y + 11, 10, '#9fdcff'); }
          if (f.kind === 'm' && e.row + e.h >= GG.ROWS && !e.frozen) { g.fillStyle = 'rgba(255, 120, 120, 0.9)'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('!', rc.x + 7, rc.y + 12); }
        }
      }
    }
    // the hint names a yellow-framed brick: the few that are left wear that frame while you aim
    if (st.phase === 'aim' && lastFew()) st.ents.forEach(function (e) {
      if (e.dead || e.bankFuse || (B.FOES[e.t].kind !== 'm' && B.FOES[e.t].kind !== 'c')) return;
      var r = entRect(e); g.strokeStyle = '#ffd34d'; g.lineWidth = 2.5; ART.rr(g, r.x - 2.5, r.y - 2.5, r.w + 5, r.h + 5, 8); g.stroke();
    });
    // aim guide and launcher
    var lx = st.lx, ly = GG.H - GG.R - 0.5;
    if (!live3) FINISH.launcher(g, lx, ly, GG.R, ready, calm() ? 0 : Math.max(fx.release || 0, fx.returned || 0), direction);
    if (st.phase === 'aim' && aiming && aimK >= 0) {
      var preview = currentAimPreview(), pts = preview.points;
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (var p = 1; p < pts.length; p++) {
        var ax = pts[p - 1][0], ay = pts[p - 1][1], bx = pts[p][0], by = pts[p][1], len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
        for (var s = 8; s < len; s += 12) { ART.circ(g, ax + (bx - ax) * s / len, ay + (by - ay) * s / len, p === 1 ? 2.2 : 1.6); g.fill(); }
      }
      var contact = preview.first, target = contact && contact.kind === 'brick' ? findEnt(contact.id) : null;
      if (contact) {
        g.strokeStyle = '#ffd34d'; g.lineWidth = 2;
        ART.circ(g, contact.x, contact.y, 5); g.stroke();
      }
      if (!target && preview.struck != null && lastFew()) {
        var end = findEnt(preview.struck);
        if (end && !end.dead) { var er = entRect(end); g.strokeStyle = '#ffd34d'; g.lineWidth = 2; g.strokeRect(er.x - 1.5, er.y - 1.5, er.w + 3, er.h + 3); }
      }
      if (target && !target.dead) {
        var tr = entRect(target);
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
        g.strokeRect(tr.x - 1, tr.y - 1, tr.w + 2, tr.h + 2);
        labelIn(target.bankFuse ? '↔' : fmt(Math.ceil(contact.hp)) + (contact.shield > 0 ? ' +' + fmt(contact.shield) : ''), tr.x + tr.w / 2, tr.y > 20 ? tr.y - 4 : tr.y + tr.h + 13, 12, '#ffffff');
      }
    }
    drawSlots();
    if (st.phase === 'aim' || st.phase === 'pick') {
      var s0 = st.specials[0];
      if (!live3) ART.ball(g, s0 || 'n', lx, ly, GG.R + 1, s0 && st.dense ? B.ballTier(st.bl[s0]) : 0);
      labelIn('×' + fmt(st.balls), lx, ly - 13, 12, '#ffffff');
    }
    // balls
    if (st.volley) {
      var v = st.volley;
      for (var bi = 0; bi < v.balls.length && !live3; bi++) { var b = v.balls[bi]; if (!b.done && st.party && PT.flying(g, b, GG.R, t, calm())) continue; if (!b.done) { if (!calm() && bi < 24) FINISH.flight(g, b.x, b.y, b.vx, b.vy, GG.R, b.type); ART.ball(g, b.type, b.x, b.y, bi === 0 ? GG.R + .7 : GG.R * .82, st.dense && b.type !== 'n' ? B.ballTier(st.bl[b.type]) : 0, b.w);
        if (bi === 0 || bi === v.list.length - 1) { g.strokeStyle = bi === 0 ? '#ffe2a0' : '#78e1dd'; g.lineWidth = 2; ART.circ(g, b.x, b.y, GG.R + 3); g.stroke(); } } }
      var left = v.list.length - v.launched; if (left > 0) labelIn('×' + left, lx, ly - 13, 12, '#ffffff');
      if (!live3) ART.ball(g, 'n', lx, ly, GG.R);
    }
    combatReadout();
    // the score climbs with the hits instead of jumping once the volley is home
    if (st.volley) { var live = fmt(st.score); if ($('hScore').textContent !== live) $('hScore').textContent = live; }
    if (bankDemo && st.phase === 'aim' && !aiming) {
      var dp = bankDemo.points; g.save(); g.strokeStyle = '#76e0d5'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath();
      dp.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); g.restore();
    }

    if (fx.melts) for (var mi = 0; mi < fx.melts.length; mi++) PT.effect(g, fx.melts[mi], GG.W, GG.ROWS * GG.CH, GG.CELL, GG.CH);
    for (var ri2 = 0; ri2 < fx.rings.length; ri2++) { var rg = fx.rings[ri2]; g.globalAlpha = Math.max(0, rg.life); g.strokeStyle = rg.c; g.lineWidth = 2; ART.circ(g, rg.x, rg.y, rg.r); g.stroke(); }
    g.globalAlpha = 1;
    if (!live3) if (!calm()) for (var ci = 0; ci < fx.contacts.length; ci++) FINISH.contact(g, fx.contacts[ci]);
    drawLinks(dt);
    drawCheer(dt);
    // particles and words
    for (var q = 0; q < fx.parts.length; q++) { var pt = fx.parts[q], ps = pt.sz || 3; g.globalAlpha = Math.max(0, pt.life); if (pt.shape) FINISH.fragment(g, pt); else { g.fillStyle = pt.c; g.fillRect(pt.x - ps / 2, pt.y - ps / 2, ps, ps); } }
    g.globalAlpha = 1;
    for (var w = 0; w < fx.texts.length; w++) { var tx = fx.texts[w]; g.globalAlpha = Math.max(0, Math.min(1, tx.life * 1.5)); (tx.big ? labelIn : label)(tx.t, tx.x, tx.y, tx.big ? 15 : 12, tx.c); }
    g.globalAlpha = 1;
    if (fx.wash > 0 && !calm()) { g.fillStyle = 'rgba(255, 244, 214, ' + (fx.wash * 0.16) + ')'; g.fillRect(0, 0, GG.W, GG.H); }
    if (fx.sweepY > 0) { g.fillStyle = 'rgba(255, 225, 120, 0.55)'; g.fillRect(0, fx.sweepY - 10, GG.W, 10); g.fillStyle = 'rgba(255, 255, 255, 0.8)'; g.fillRect(0, fx.sweepY - 3, GG.W, 3); }
    if (!live3) st.ents.forEach(function (e) { if (!e.dead && B.FOES[e.t].boss) { var br = entRect(e); g.strokeStyle = '#fff1ba'; g.lineWidth = 2; ART.rr(g, br.x + 1, br.y + 1, br.w - 2, br.h - 2, 7); g.stroke(); } });
    // Announcements share the reserved strip; no modal-sized panel crosses a shot.

  }
  // a label that stays on the board: near a side wall it slides inward instead of being cut off
  function labelIn(text, x, y, size, col) {
    g.font = 'bold ' + size + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    var w = (g.measureText(text).width || size) / 2 + 3;
    label(text, Math.max(w, Math.min(GG.W - w, x)), y, size, col);
  }
  function label(text, x, y, size, col) {
    g.font = 'bold ' + size + 'px -apple-system, "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.lineWidth = 3; g.strokeStyle = 'rgba(10, 12, 30, 0.85)'; g.strokeText(text, x, y);
    g.fillStyle = col || '#ffffff'; g.fillText(text, x, y);
  }

  // ---------------------------------------------------------------- title art: little monsters packed in rows, balls bouncing, blocks popping
  var TA = null;
  var motionQuery = null;
  try { if (window.matchMedia) motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) {}
  function calm() { return !d.motion || !!(motionQuery && motionQuery.matches); }
  function taInit() {
    var types = ['slime', 'bat', 'crate', 'beetle', 'slime', 'imp'], cells = [];
    var cv = $('titleArt'), W = cv && cv.width || 720, wide = W > 720, side = wide ? Math.round(W * .54) : W, cols = Math.floor((side - 28) / 76), rows = wide ? 5 : 3;   // a wide picture keeps its right side free for the words
    var y0 = wide ? Math.round((((cv && cv.height) || 620) - (rows * 62 - 8)) * .34) : 16;   // and its rows stand toward the middle, not in the top corner
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) cells.push({ c: c, r: r, t: types[(c * 7 + r * 3) % types.length], on: 1, back: 0 });
    TA = { cells: cells, balls: [{ x: 160, y: 300, vx: 3.1, vy: -3.6, k: 'fire' }, { x: 400, y: 320, vx: -2.7, vy: -3.9, k: 'n' }, { x: 560, y: 290, vx: 2.4, vy: -3.3, k: 'ice' }], bits: [], drawn: false, w: 'grass', side: side, x0: Math.round((side - cols * 76 + 8) / 2), y0: y0 };
  }
  function taRect(cl) { return { x: TA.x0 + cl.c * 76, y: TA.y0 + cl.r * 62, w: 68, h: 54 }; }
  function titleArt(steps) {
    var cv = $('titleArt'); if (!cv || !cv.getContext) return;
    // in a wide window the picture fills the whole title, with more monsters in it; on a phone it stays a card
    var cw = cv.clientWidth, ch = cv.clientHeight, full = cw > ch * 1.2 && cw >= (window.innerWidth || 1e9) - 2, bw = full ? Math.round(620 * cw / ch) : 720, bh = full ? 620 : 360;
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; TA = null; }
    if (!TA) taInit();
    var still = calm();
    if (still && TA.drawn && !(can3() && $('title').classList.contains('on') && window.BB3.stale(cv, cv.width / 2, cv.height / 2))) return;
    if (steps == null) steps = 1;
    if (!steps && TA.drawn && !(can3() && $('title').classList.contains('on') && window.BB3.stale(cv, cv.width / 2, cv.height / 2))) return;
    var g = cv.getContext('2d'), W = cv.width, H = cv.height, t = frame / 60;
    if (!still) for (var ts = 0; ts < steps; ts++) {
      TA.balls.forEach(function (b) {
        b.x += b.vx; b.y += b.vy;
        if (b.x < 14 || b.x > TA.side - 14) { b.vx = -b.vx; b.x = Math.max(14, Math.min(TA.side - 14, b.x)); }
        if (b.y < 14) { b.vy = Math.abs(b.vy); }
        if (b.y > H - 14) { b.vy = -Math.abs(b.vy); b.y = H - 14; }
        for (var i = 0; i < TA.cells.length; i++) {
          var cl = TA.cells[i]; if (!cl.on) continue;
          var rc = taRect(cl);
          if (b.x > rc.x - 10 && b.x < rc.x + rc.w + 10 && b.y > rc.y - 10 && b.y < rc.y + rc.h + 10) {
            cl.on = 0; cl.back = 160 + (i * 37) % 120; b.vy = Math.abs(b.vy);
            for (var k = 0; k < 8; k++) TA.bits.push({ x: rc.x + rc.w / 2, y: rc.y + rc.h / 2, vx: Math.cos(k * 0.8) * 3, vy: Math.sin(k * 0.8) * 3 - 1, life: 1, c: ['#ffd166', '#ff8fab', '#8ce99a', '#74c0fc'][k % 4] });
            break;
          }
        }
      });
      TA.cells.forEach(function (cl) { if (!cl.on && --cl.back <= 0) cl.on = 1; });
      TA.bits.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.03; });
      TA.bits = TA.bits.filter(function (p) { return p.life > 0; });
    }
    g.clearRect(0, 0, W, H);
    if (can3() && $('title').classList.contains('on')) {
      window.BB3.frame(cv, { w: W / 2, h: H / 2, world: 'meadow', title: 1, t: still ? 0 : t, calm: still, ents: TA.cells.map(function (cl, i) { var rc = taRect(cl); return cl.on ? { id: i, t: cl.t, x: rc.x / 2, y: rc.y / 2, w: rc.w / 2, h: rc.h / 2 } : null; }).filter(Boolean),
        balls: TA.balls.map(function (b) { return { x: b.x / 2, y: b.y / 2, r: 6.5, type: b.k, tier: 1, vx: b.vx, vy: b.vy }; }) }, 1 / 60);
      TA.bits.forEach(function (p) { if (p.life === 1 - .03) window.BB3.burst(p.x / 2, p.y / 2, 3, p.c, false); }); TA.drawn = true; return;
    }
    if (window.BB3) window.BB3.release(cv);
    FINISH.surface(g, W, H, 'meadow', '#334a4c');
    TA.cells.forEach(function (cl) { if (!cl.on) return; var rc = taRect(cl); ART.foe(g, cl.t, rc.x, rc.y, rc.w, rc.h, still ? 0 : t + cl.c * 0.3, { flash: 0 }, TA.w); });
    TA.bits.forEach(function (p) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 4 * p.life + 1, 0, Math.PI * 2); g.fill(); });
    g.globalAlpha = 1;
    TA.balls.forEach(function (b) { ART.ball(g, b.k, b.x, b.y, 11, 1); });
    TA.drawn = true;
  }
  // CrazyGames build: the game runs 60 steps a second whatever the screen's refresh rate (a 144 Hz screen would
  // otherwise fly the balls 2.4 times as fast). The github.io page keeps one step per drawn frame, as before.
  function tick(now) {
    frame++;
    pollPad(now); if (melting) meltTick(typeof now === 'number' ? now : Date.now());
    var clock = typeof now === 'number' && isFinite(now) ? now : Date.now();
    var dt = flightLast === null ? 1000 / 60 : Math.max(0, Math.min(100, clock - flightLast));
    flightLast = clock;
    if (st && !paused) {
      if (st.phase === 'fly') {
        flyFrames++; flightMs += dt; quietMs += dt;
        var per = [1, 1, 2, 4][d.speed] || 1;
        // Let the contact/chain reaction read before shortening an uneventful tail.
        // No ball is removed and no damage, slot score or RNG step is skipped.
        var pace = quickVolley ? 12 : flightMs > 4500 ? 4 : flightMs > 1200 && quietMs > 750 ? 2 : 1;
        flightBudget = Math.min(96, flightBudget + dt * 60 / 1000 * per * pace);
        var hitsBefore = st.hits;
        for (var i = 0, steps = Math.floor(flightBudget + 1e-7); i < steps && st.phase === 'fly'; i++) {
          flightBudget = Math.max(0, flightBudget - 1); var done = B.stepVolley(st); handleEvents(); if (done) afterVolley();
        }
        if (st.hits !== hitsBefore) quietMs = 0;
        syncVolleyAdvance();
      }
      // fades
      for (var k in fx.flash) { fx.flash[k] -= 0.12; if (fx.flash[k] <= 0) delete fx.flash[k]; }
      for (var id in fx.disp) { var o = fx.disp[id]; if (o.ty != null) o.y += (o.ty - o.y) * (calm() ? 1 : 0.18); if (o.a < 1) o.a = Math.min(1, o.a + 0.08); }
      for (var p = fx.parts.length - 1; p >= 0; p--) { var pt = fx.parts[p]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += pt.gravity == null ? .05 : pt.gravity; pt.life -= pt.shape ? .045 : .03; if (pt.life <= 0) fx.parts.splice(p, 1); }
      for (var q = fx.texts.length - 1; q >= 0; q--) { var tx = fx.texts[q]; tx.y -= 0.4; tx.life -= 0.022; if (tx.life <= 0) fx.texts.splice(q, 1); }
      for (var z = fx.zap.length - 1; z >= 0; z--) { fx.zap[z].life -= 0.06; if (fx.zap[z].life <= 0) fx.zap.splice(z, 1); }
      for (var rq = fx.rings.length - 1; rq >= 0; rq--) { var rg = fx.rings[rq]; rg.r += 1.6; rg.life -= 0.05; if (rg.life <= 0) fx.rings.splice(rq, 1); }
      if (fx.melts) for (var me = fx.melts.length - 1; me >= 0; me--) { fx.melts[me].life -= fx.melts[me].a === 'quake' ? 0.035 : 0.065; if (fx.melts[me].life <= 0) fx.melts.splice(me, 1); }
      for (var ci = fx.contacts.length - 1; ci >= 0; ci--) { fx.contacts[ci].life -= fx.contacts[ci].broken ? .09 : .16; if (fx.contacts[ci].life <= 0 || calm()) fx.contacts.splice(ci, 1); }
      if (fx.release > 0) fx.release = Math.max(0, fx.release - 0.055);
      if (fx.returned > 0) fx.returned = Math.max(0, fx.returned - 0.035);
      // Last-shot strip is hidden as soon as aiming starts; no timer or game-state changes.
      if (fx.hurt > 0) fx.hurt = Math.max(0, fx.hurt - 0.02);
      if (fx.slotFlash) for (var sf = 0; sf < 7; sf++) if (fx.slotFlash[sf] > 0) fx.slotFlash[sf] = Math.max(0, fx.slotFlash[sf] - 0.05);
      giftTick();
      if (fx.wash > 0) fx.wash = Math.max(0, fx.wash - 0.03);
      if (fx.sweepY > 0) fx.sweepY = Math.max(0, fx.sweepY - 14);
      if (fx.banner) { fx.banner.life -= 0.016; if (fx.banner.life <= 0) fx.banner = null; }
      draw();
    }
    if ($('title').classList.contains('on')) titleArt(1);
    if (window.requestAnimationFrame) window.requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- surprise present
  // Every 30 seconds of play a small present floats up over the empty part of the board for 8 seconds. One tap takes it.
  // It is candy for the shop, outside the run itself, so share codes and replays never see it. Missing one costs nothing.
  var GIFT_STAY = 8, gift = { t: 0, on: false, life: 0, last: 0 };
  function hideGift() { gift.on = false; var el = $('gift'); if (el) el.classList.add('hidden'); }
  function showGift() {
    if(practice)return;
    var el = $('gift'), c = $('arena'); if (!el || !c) return;
    gift.on = true; gift.life = GIFT_STAY; gift.t = 0;
    var fx0 = 0.18 + Math.random() * 0.64, fy0 = 0.42 + Math.random() * 0.2;
    el.style.left = Math.round(c.offsetLeft + c.offsetWidth * fx0 - 26) + 'px';
    el.style.top = Math.round(c.offsetTop + c.offsetHeight * fy0 - 26) + 'px';
    el.classList.remove('hidden'); A.star();
  }
  function giftTick() {
    var now = Date.now(), dt = gift.last ? Math.min(0.25, (now - gift.last) / 1000) : 0; gift.last = now;
    var live = !practice && st && !st.over && !paused && !document.hidden && $('play').classList.contains('on') && st.phase !== 'pick';
    if (!live) { if (gift.on) hideGift(); return; }
    if (gift.on) { gift.life -= dt; if (gift.life <= 0) hideGift(); return; }
    gift.t += dt;
    if (gift.t >= S.SURPRISE_EVERY) showGift();
  }
  function takeGift() {
    if (practice || !gift.on || !st) return false;
    hideGift(); var c = S.takeSurprise(d, st.stageNo || 1); save();
    A.gift(); toast(T('깜짝 선물! 🍬 +{n}', { n: fmt(c) }), 1800); return c;
  }

  // ---------------------------------------------------------------- playing
  function fire(k, owner) {
    if (!st || st.phase !== 'aim' || k < 0) return false;
    if (!B.input(st, B.aimCode(k))) return false;
    inputOwner = owner || 'native';
    // A completed aim no longer needs the introductory hint over its controls.
    ++toastT; $('toast').classList.add('hidden');
    bankDemo = null; flightBudget = 0; flightLast = null; flightMs = 0; quietMs = 0; quickVolley = false; shotStartScore = st.score; A.shoot(); fx.release = calm() ? 0 : 1; combo = 0; fx.mark = 50; flyFrames = 0; fx.meter = null; persist(); hud(); syncVolleyAdvance();
    return true;
  }
  function afterVolley() {
    quickVolley = false; flightBudget = 0; if (document.activeElement === $('btnAdvance') && $('play').focus) $('play').focus({ preventScroll: true }); syncVolleyAdvance();
    emptyShots = st.score === shotStartScore ? emptyShots + 1 : 0; offerBankDemo();
    fx.returned = calm() ? 0 : 1;
    if (!st.over && st.phase === 'aim') A.returned();
    syncDisp(false); hud(); persist();
    if (st.over) { later(finish, 900); return; }
    if (st.phase === 'pick') { later(showPick, 700); return; }
    if (st.turn && fx.hurt === 0) A.step();
  }
  function syncVolleyAdvance() {
    var b = $('btnAdvance'); if (!b) return;
    var flying = !!st && st.phase === 'fly';
    b.classList.toggle('hidden', !flying); $('hHint').classList.toggle('hidden', flying);
    b.disabled = !st || st.phase !== 'fly' || paused || flightMs < 400 || quickVolley;
    b.textContent = quickVolley ? words('빠르게 돌아오는 중', 'Returning faster') : words('다음 조준으로 ⏩', 'Fast-forward ⏩');
    b.setAttribute('aria-label', words('이번 발사만 빠르게 마치기. 피해와 점수는 같아요.', 'Fast-forward this volley. Damage and score stay the same.'));
  }
  function advanceVolley() {
    if (!st || st.phase !== 'fly' || paused || flightMs < 400 || quickVolley) return false;
    quickVolley = true; if (document.activeElement === $('btnAdvance') && $('play').focus) $('play').focus({ preventScroll: true }); syncVolleyAdvance(); return true;
  }
  // tests and the bot can skip the animation
  function aimNow(k) { if (!fire(k)) return false; while (st.phase === 'fly') { if (B.stepVolley(st)) { handleEvents(); afterVolley(); break; } handleEvents(); } flushLater(); return true; }
  function flushLater() { /* real timers run in the browser; the smoke test runs them itself */ }

  // touch: press anywhere, drag to aim, release to shoot. Drag below the launcher to cancel.
  function toArena(ev) { var r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale]; }
  function aimFromPoint(pt) { return B.aimFor(pt[0] - st.lx, pt[1] - (GG.H - GG.R)); }
  var aimPointer = null;
  function cancelAim() { aiming = false; aimK = -1; aimPointer = null; }
  function bindArena() {
    var c = $('arena'); if (!c || !c.addEventListener) return;
    c.addEventListener('pointerdown', function (ev) {
      if (aimPointer !== null || ev.isPrimary === false || (ev.button !== undefined && ev.button !== 0)) return;
      A.unlock(); if (!st || paused || !$('play').classList.contains('on') || $('pause').classList.contains('on')) return;
      if (st.phase === 'fly') { advanceVolley(); ev.preventDefault && ev.preventDefault(); return; }
      if (st.phase !== 'aim' || paused) return;
      takeNativeAim(); aimPointer = ev.pointerId; aiming = true; bankDemo = null; aimK = aimFromPoint(toArena(ev));
      try { c.setPointerCapture(ev.pointerId); } catch (e) { /* old browsers */ }
      ev.preventDefault && ev.preventDefault();
    });
    c.addEventListener('pointermove', function (ev) { if (ev.pointerId === aimPointer && aiming && st) aimK = aimFromPoint(toArena(ev)); });
    c.addEventListener('pointerup', function (ev) { if (ev.pointerId !== aimPointer || !aiming) return; var k = aimK; cancelAim(); if (k >= 0) fire(k); });
    c.addEventListener('pointercancel', function (ev) { if (ev.pointerId === aimPointer) cancelAim(); });
    c.addEventListener('lostpointercapture', function (ev) { if (ev.pointerId === aimPointer) cancelAim(); });
  }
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
    var panel = $('pause').classList.contains('on') ? $('pause') : $('ask').classList.contains('on') ? $('ask') : $('pick');
    if (!panel.classList.contains('on')) return false;
    var buttons = Array.prototype.filter.call(panel.querySelectorAll('button, a[href]'), function (b) { return !b.hidden && !b.disabled && !b.classList.contains('hidden') && (!b.getClientRects || b.getClientRects().length); });
    if (!buttons.length) return false;
    var at = buttons.indexOf(document.activeElement);
    var next = at < 0 ? (ev.shiftKey ? buttons.length - 1 : 0) : (at + (ev.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    ev.preventDefault(); buttons[next].focus(); return true;
  }
  // Standard mapping only. Always require a physically neutral sample after connecting,
  // changing screens or hiding the tab; release is accepted only for an armed press.
  var inputOwner = 'native';
  var padId = '', padScreen = '', padReady = false, padA = null, padBlockA = false, padBack = false, padDir = 0, padNext = 0, padFocus = null;
  function padClear() {
    padReady = false; padA = null; padBlockA = false; padBack = false; padDir = 0; padNext = 0;
    if (padFocus) { padFocus.classList.remove('pad-focus'); padFocus = null; }
  }
  // A native aim invalidates any uncommitted controller press and requires a new neutral sample.
  function takeNativeAim() { inputOwner = 'native'; padClear(); }
  function losePad() {
    var ownsPlay = inputOwner === padId && !!padId;
    padId = ''; padClear();
    if (document.documentElement) document.documentElement.classList.remove('pad-connected');
    if (!ownsPlay) return;
    inputOwner = 'native'; cancelAim();
    if (screenId === 'play' && st && !st.over && (st.phase === 'aim' || st.phase === 'fly')) pauseRun();
  }
  function padPress(p, i) { var b = p.buttons[i]; return !!(b && (b.pressed || b.value > 0.65)); }
  function padItems() {
    var el = $(screenId); if (!el || !el.querySelectorAll) return [];
    return Array.prototype.filter.call(el.querySelectorAll('button, a[href], summary'), function (b) {
      return !b.hidden && !b.disabled && !b.classList.contains('hidden') && b.getAttribute('aria-disabled') !== 'true' && b.getClientRects && b.getClientRects().length;
    });
  }
  function padMark(b) {
    if (padFocus && padFocus !== b) padFocus.classList.remove('pad-focus');
    padFocus = b; if (!b) return;
    b.classList.add('pad-focus'); if (b.focus) b.focus();
  }
  function pollPad(now) {
    var pads = [];
    try {
      if (window.navigator && typeof window.navigator.getGamepads === 'function') pads = window.navigator.getGamepads() || [];
    } catch (e) { /* denied by browser or frame policy */ }
    if (!pads.length && !padId) return;
    var p = null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected && pads[i].mapping === 'standard') {
      if (!p) p = pads[i];
      if (padId === pads[i].index + ':' + pads[i].id) { p = pads[i]; break; }
    }
    var id = p ? p.index + ':' + p.id : '';
    var rootEl = document.documentElement;
    if (id !== padId) { if (padId) losePad(); padId = id; padClear(); if (rootEl) rootEl.classList.toggle('pad-connected', !!id); }
    if (document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus()) || !p || aimPointer !== null) { if (padReady || padA || padFocus) padClear(); return; }
    var context = screenId;
    if (padScreen !== context) { padScreen = context; padClear(); }
    var a = padPress(p, 0), back = padPress(p, 1) || padPress(p, 9);
    var x = (p.axes || [])[0] || 0, y = (p.axes || [])[1] || 0;
    var dx = padPress(p, 14) ? -1 : padPress(p, 15) ? 1 : x < -0.35 ? -1 : x > 0.35 ? 1 : 0;
    var dy = padPress(p, 12) ? -1 : padPress(p, 13) ? 1 : y < -0.35 ? -1 : y > 0.35 ? 1 : 0;
    if (!padReady) { if (!a && !back && !dx && !dy && Math.abs(x) <= 0.24 && Math.abs(y) <= 0.24) padReady = true; return; }
    if (back && !padBack) {
      padBack = true; padA = null;
      if (screenId === 'pause') $('btnResume').click();
      else if (screenId === 'play' && st && !st.over && (st.phase === 'aim' || st.phase === 'fly')) $('btnPause').click();
      else { var sc = $(screenId), btn = sc && sc.querySelector && sc.querySelector('[data-back]'); if (btn) btn.click(); }
      return;
    }
    if (back) return;
    padBack = false;
    var board = screenId === 'play' && st && !st.over && !paused && st.phase === 'aim';
    if (screenId === 'play' && !board) { padA = null; padBlockA = a; return; }
    if (!a) padBlockA = false;
    var dir = board ? dx : dy || dx, stamp = typeof now === 'number' ? now : Date.now();
    if (dir && (dir !== padDir || stamp >= padNext)) {
      padNext = stamp + (dir !== padDir ? 225 : board ? 42 : 140);
      if (board) {
        var step = Math.abs(x) > 0.75 ? 4 : 2;
        inputOwner = padId; aiming = true; bankDemo = null; aimK = Math.max(0, Math.min(180, (aimK < 0 ? 90 : aimK) + dir * step));
      } else {
        var items = padItems(), at = items.indexOf(document.activeElement);
        if (items.length) padMark(items[at < 0 ? (dir < 0 ? items.length - 1 : 0) : (at + dir + items.length) % items.length]);
      }
    }
    padDir = dir;
    if (a && !padA && !padBlockA) {
      if (board) { inputOwner = padId; if (aimK < 0) aimK = 90; aiming = true; bankDemo = null; padA = { run: st, turn: st.turn }; }
      else {
        items = padItems(); at = items.indexOf(document.activeElement);
        var target = at >= 0 ? items[at] : screenId === 'title' && items.indexOf($('btnPlay')) >= 0 ? $('btnPlay') : items[0];
        if (target) { padMark(target); padA = { target: target }; }
      }
    } else if (!a && padA) {
      var armed = padA; padA = null;
      if (board && inputOwner === padId && armed.run === st && armed.turn === st.turn && aiming && aimK >= 0) {
        A.unlock(); var k = aimK; cancelAim(); fire(k, padId);
      } else if (!board && armed.target === document.activeElement && padItems().indexOf(armed.target) >= 0) armed.target.click();
    }
  }
  function nativeOwned(ev) {
    for (var node = ev.target; node && node !== document.body; node = node.parentElement) {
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
  document.addEventListener('click', function (ev) {
    if (ev.pointerType === undefined ? !(ev.detail > 0) : ev.pointerType !== 'mouse') return;
    var game = $('play'), at = document.activeElement;
    if (at && at.tagName === 'BUTTON' && game.classList.contains('on') && game.contains(at) && game.focus) game.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || dialogTab(ev)) return;
    var pauseKey = ev.key === 'Escape' || keyOf(ev) === 'p' && !typing(ev);
    if (ev.repeat && pauseKey) return;
    if (pauseKey) {
      if ($('pause').classList.contains('on')) { ev.preventDefault(); $('btnResume').click(); }
      else if (ev.key === 'Escape' && $('ask').classList.contains('on')) { ev.preventDefault(); askBack(); }
      else if (st && !st.over && $('play').classList.contains('on') && !$('pick').classList.contains('on') && !$('tut').classList.contains('on')) { ev.preventDefault(); $('btnPause').click(); }
      else if (ev.key === 'Escape' && document.querySelector && !(document.querySelector && document.querySelector('.overlay.on'))) { var out = document.querySelector('.screen.on [data-back]'); if (out) { ev.preventDefault(); out.click(); } }   // map, shop, codex, settings
      return;
    }
    if ($('pick').classList.contains('on') || $('ask').classList.contains('on')) {
      if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) ev.preventDefault();
      return;
    }
    var aimControl = ev.target && (ev.target.id === 'btnPause' || ev.target.id === 'btnSpeed');
    if (nativeOwned(ev) && (!aimControl || ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
    if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) return;
    if (!st && $('title').classList.contains('on') && ev.key === 'Enter') { ev.preventDefault(); $('btnPlay').click(); return; }
    if (st && st.phase === 'fly' && !paused && $('play').classList.contains('on') && ev.key === ' ') { ev.preventDefault(); advanceVolley(); return; }
    if (!st || st.phase !== 'aim' || paused || !$('play').classList.contains('on')) return;
    // A live pointer drag owns the preview and release, even if a keyboard key is pressed.
    var aimKey = ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === ' ' || ev.key === 'Enter';
    if (aimPointer !== null && aimKey) { ev.preventDefault(); return; }
    if (aimKey) takeNativeAim();
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); aiming = true; bankDemo = null; if (aimControl && ev.target.blur) ev.target.blur(); if (aimK < 0) aimK = 90; aimK = Math.max(0, Math.min(180, aimK + (ev.key === 'ArrowLeft' ? -2 : 2))); }
    if ((ev.key === ' ' || ev.key === 'Enter') && aiming && aimK >= 0) { ev.preventDefault(); var k = aimK; cancelAim(); fire(k); }
    // the first press with no aim yet shows the line straight up; the arrows turn it and the next press fires
    else if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); aiming = true; bankDemo = null; aimK = 90; }
  });

  // ---------------------------------------------------------------- pick an upgrade
  function iconCanvas(id, size) {
    var c = document.createElement('canvas'); c.width = size * 2; c.height = size * 2;
    var x = c.getContext && c.getContext('2d'); if (x) { x.scale(2, 2); ART.icon(x, id, size, st ? st.world : 'meadow'); }
    return c;
  }
  function plainBall(size) {
    var c = document.createElement('canvas'); c.width = c.height = size * 2; var x = c.getContext && c.getContext('2d'); if (!x || !x.createRadialGradient) return c;
    var m = size, r = size * .6, q = x.createRadialGradient(m - r * .35, m - r * .4, r * .1, m, m, r); q.addColorStop(0, '#ffffff'); q.addColorStop(.45, '#fff1d6'); q.addColorStop(1, '#c99f6a'); x.fillStyle = q; x.beginPath(); x.arc(m, m, r, 0, Math.PI * 2); x.fill();
    // three blank balls read as unfinished art on the very first win: the plain ball cheers with a face like everyone else here
    [-1, 1].forEach(function (k) {
      x.fillStyle = '#f29a8a'; x.beginPath(); x.arc(m + k * r * .54, m + r * .24, r * .13, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#3a2618'; x.beginPath(); x.arc(m + k * r * .3, m + r * .02, r * .12, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(m + k * r * .3 - r * .04, m - r * .03, r * .045, 0, Math.PI * 2); x.fill();
    });
    x.strokeStyle = '#3a2618'; x.lineWidth = r * .07; x.lineCap = 'round'; x.beginPath(); x.arc(m, m + r * .14, r * .18, .15 * Math.PI, .85 * Math.PI); x.stroke(); return c;
  }
  // a small picture over the clear and lost screens: my balls hopping under a star, or the monsters that got through
  function partyPic(el, won) {
    el = $(el); el.innerHTML = ''; el.className = 'partyPic ' + (won ? 'win' : 'lose');
    var ids = [], i, seen = {}, src;
    if (won) { src = B.ballListW(st).types; for (i = 0; i < src.length && ids.length < 5; i++) if (src[i] !== 'n' && !seen[src[i]]) { seen[src[i]] = 1; ids.push(src[i]); } while (ids.length < 3) ids.push('n'); }
    else { src = (st.ents || []).filter(function (e) { return !e.dead && B.FOES[e.t].kind === 'm'; }).sort(function (a, b) { return b.row - a.row; }); for (i = 0; i < src.length && ids.length < 3; i++) ids.push(src[i].t); if (!ids.length) ids.push('slime'); }
    ids.forEach(function (id, n) { var c = id === 'n' ? plainBall(120) : iconCanvas(id, won ? 120 : 170); if (c.style && c.style.setProperty) c.style.setProperty('--i', n); el.appendChild(c); });
    if (won) { var s = document.createElement('i'); s.textContent = '★'; el.appendChild(s); }
  }
  function rewardPreview(u, index) {
    var after = B.clone(st), before = st; B.input(after, 'XYZ'.charAt(index));
    var parts = [[words('공 ', 'Balls ') + before.balls + ' → ' + after.balls,before.balls!==after.balls], [words('타격 힘 ', 'Hit power ') + before.power + ' → ' + after.power,before.power!==after.power], [words('최대 하트 ', 'Max hearts ') + before.maxHearts + ' → ' + after.maxHearts,before.maxHearts!==after.maxHearts]];
    if (B.UPS[u] && B.UPS[u].ball) parts.push([T(B.UPS[u].name) + ' Lv ' + (before.bl[u] || 0) + ' → ' + (after.bl[u] || 0) + ' · ' + T(B.UPS[u].text),true,true]);
    if (!B.UPS[u]) { var detail = B.RELICS[u] || B.BRANCHES[u]; if (detail) parts.push([T(detail.text),true,true]); }
    if (st.party) return '<div class="rewardDelta">' + parts.filter(function (part) { return part[1] && !part[2]; }).map(function (part) { return '<span class="rewardChanged">' + esc(part[0]) + '</span>'; }).join('') + '</div>';
    return '<div class="rewardBoard" aria-hidden="true"><i></i><i></i><i></i><span>● → ▣</span></div><div class="rewardDelta">' + parts.map(function(part){return '<span class="'+(part[2]?'rewardRepetition':part[1]?'rewardChanged':'rewardUnchanged')+'">'+esc(part[0])+'</span>';}).join('') + '</div>';
  }
  // "this pick wakes fire resonance" or "fire 2/4": what makes one ball card different from another in the long run
  function resNote(u) {
    var r = B.resAfter(st, u), tier = function (v) { return v >= B.RES_AT[1] ? 2 : v >= B.RES_AT[0] ? 1 : 0; }, up = '';
    for (var el in r.after) if (tier(r.after[el]) > tier(r.before[el] || 0)) up += (up ? ' · ' : '') + RES_ICON[el] + ' ' + T(B.RESON[el].name) + (tier(r.after[el]) > 1 ? ' II' : '') + words(' 켜짐!', ' wakes!');
    if (up) return up;
    var have = r.after[u] || 0, next = have >= B.RES_AT[0] ? B.RES_AT[1] : B.RES_AT[0];
    return have < B.RES_AT[1] ? RES_ICON[u] + ' ' + T(B.RESON[u].name) + ' ' + have + '/' + next : '';
  }
  function showPick() {
    if (!st || paused || st.phase !== 'pick') return;
    if (fx.cheer || fx.banner || (fx.texts && fx.texts.length)) { fx.cheer = null; fx.banner = null; fx.texts = []; draw(); }   // the last shot's praise does not shine through the cards
    if (st.offerKind) return showSpecialPick();
    $('pickTitle').textContent = st.stageNo ? T('스테이지 {n}', { n: fmt(st.stageNo) }) + (st.waves > 1 ? ' · ' + st.stage + '/' + st.waves : '') + ' ' + T('깸!') : T(B.WORLDS[st.world].name) + ' ' + st.stage + '/' + st.waves + ' ' + T('깸!');
    $('pick').classList.toggle('party', !!st.party);
    $('pickSub').textContent = st.party ? words('하나를 골라요 · 다른 공 둘이 만나면 합쳐져요', 'Pick one · two different balls melt together') : '♥ ' + fmt(st.hearts) + '/' + fmt(st.maxHearts) + ' · ' + T('다음 판에 가져갈 강화 하나를 골라요');
    partyPic('pickArt', true);
    var box = $('pickCards'); box.innerHTML = '';
    st.offer.forEach(function (u, i) {
      var b = document.createElement('button'); b.className = 'pcard'; b.setAttribute('data-pick', i);
      var synNote = '';
      B.SYN_IDS.forEach(function (sid) {
        var s = B.SYNERGIES[sid]; if (st.syn.indexOf(sid) >= 0 || (st.party && sid !== 'clover')) return;   // picture walls melt balls instead: only the clover pair works there
        var j = s.need.indexOf(u); if (j < 0) return;
        if (st.ups.indexOf(s.need[1 - j]) >= 0) synNote = T('숨은 짝이 켜져요: {name}', { name: T(s.name) });
      });
      b.appendChild(iconCanvas(u, st.party ? 64 : 48));
      var div = document.createElement('div');
      var lvNote = '';
      var into = st.party && B.UPS[u].ball ? B.fuseOf(B.soloBall(st), u) : '';
      if (st.party) synNote = '';
      if (into) {
        b.className = 'pcard fuses'; var had = st.bl[into] || 0, pair = document.createElement('div'); pair.className = 'pairUp';
        pair.appendChild(iconCanvas(B.soloBall(st), 30)); pair.appendChild(document.createTextNode('+')); pair.appendChild(iconCanvas(u, 30)); pair.appendChild(document.createTextNode('=')); pair.appendChild(iconCanvas(into, 46));
        b.innerHTML = ''; b.appendChild(pair);
        var fd = document.createElement('div');
        var rn = st.reson ? resNote(u) : '';
        fd.innerHTML = '<b>' + esc(T(B.FUSED[into].name)) + (d.codexB[into] ? '' : '<span class="tagn">' + esc(words('새로', 'New')) + '</span>') + '</b><p>' + esc(T(B.FUSED[into].text)) + '</p>' + (had ? '<div class="syn">Lv ' + fmt(had) + ' → ' + fmt(had + st.bl[B.soloBall(st)] + 1) + '</div>' : '') + (rn ? '<div class="syn">' + esc(rn) + '</div>' : '');
        b.appendChild(fd); box.appendChild(b); return;
      }
      if (st.party && B.UPS[u].ball) lvNote = st.bl[u] ? 'Lv ' + fmt(st.bl[u]) + ' → ' + fmt(st.bl[u] + 1) : '';   // that different balls melt is said once, above the cards
      else if (st.dense && B.UPS[u].ball) {
        var L0 = st.bl[u] || 0;
        lvNote = L0 ? 'Lv ' + fmt(L0) + ' → ' + fmt(L0 + 1) + ((L0 + 1) % 5 === 0 ? ' · ' + T('모양이 바뀌고 공이 하나 더!') + (L0 + 1 === 5 ? ' ' + T(AWAKE[u]) : '') : ' · ' + T('피해 +50%')) : T('새 공');
        if (st.big && L0 && (L0 + 1) % 10 === 0) lvNote += ' · ' + T('갈림길이 열려요!');
      }
      synNote = st.reson && B.UPS[u].ball ? resNote(u) : synNote;
      div.innerHTML = '<b>' + esc(T(B.UPS[u].name)) + (d.codexU[u] ? '' : '<span class="tagn">' + esc(words('새로', 'New')) + '</span>') + '</b><p>' + esc(upText(u)) + '</p>' + (lvNote ? '<div class="syn">' + esc(lvNote) + '</div>' : '') + (synNote ? '<div class="syn">' + esc(synNote) + '</div>' : '');
      b.appendChild(div);
      var comparison = document.createElement('div'); comparison.innerHTML = rewardPreview(u, i); b.appendChild(comparison);
      box.appendChild(b);
    });
    if (st.arc && st.stageNo === 4) $('pickSub').textContent = words('첫 보스까지 함께할 공: 분열로 각도를 넓히거나, 관통으로 줄을 뚫으세요', 'Before the first boss: split widens the angles; pierce passes through broken bricks');
    $('btnReroll').classList.toggle('hidden', !(st.rerollsLeft > 0) || !!(st.arc && st.stageNo === 4));
    show('pick');
  }
  // the boards played now are fixed pictures, so the lucky pick no longer adds ball orbs there: its words say only what it does
  function upText(u) { return u === 'lucky' && !(st && !st.party) ? words('상자에서 나오는 동전이 두 배가 돼요', 'Crates give double coins') : T(B.UPS[u].text); }
  // a fork for one ball (every 10 levels) or a boss treasure: three big cards, no reroll
  function showSpecialPick() {
    var relic = st.offerKind === 'relic', bb = st.branchBall;
    $('pick').classList.toggle('party', !!st.party);
    $('pickTitle').textContent = relic ? T('두목 보상!') : T('{ball} Lv {n} 갈림길!', { ball: T(B.UPS[bb].name), n: fmt(st.bl[bb]) });
    $('pickSub').textContent = relic ? T('남은 여정 내내 가져가요') : T('셋 중 하나를 골라요. 이 공만 세져요');
    var box = $('pickCards'); box.innerHTML = '';
    st.offer.forEach(function (u, i) {
      var b = document.createElement('button'); b.className = 'pcard'; b.setAttribute('data-pick', i);
      if (relic) { var ic = document.createElement('div'); ic.className = 'relicIcon'; ic.textContent = B.RELICS[u].icon; b.appendChild(ic); }
      else b.appendChild(iconCanvas(bb, 48));
      var it = relic ? B.RELICS[u] : B.BRANCHES[u], had = relic ? st.rel[u] || 0 : (st.br[bb] || [0, 0, 0])[B.BRANCH_IDS.indexOf(u)];
      var div = document.createElement('div');
      div.innerHTML = '<b>' + esc(T(it.name)) + '</b><p>' + esc(T(it.text)) + '</p>' + (had ? '<div class="syn">' + esc(T('지금 {n}개, 하나 더 쌓여요', { n: fmt(had) })) + '</div>' : '');
      b.appendChild(div); var comparison = document.createElement('div'); comparison.innerHTML = rewardPreview(u, i); b.appendChild(comparison); box.appendChild(b);
    });
    $('btnReroll').classList.toggle('hidden', true);
    show('pick');
  }
  function pick(i) {
    if (!st || st.phase !== 'pick') return false;
    if (!B.input(st, 'XYZ'.charAt(i))) return false;
    if (st.party && st.over) {
      var ev = st.events.filter(function (q) { return q.k === 'melt'; })[0], from = st; A.pick(); handleEvents();
      if (ev) showMelt(ev, function () { if (st === from) passStage(); }); else passStage();
      return true;
    }
    if (st.over) { A.pick(); handleEvents(); show('play'); hud(); finish(); return true; }
    if (st.phase === 'pick') { A.pick(); handleEvents(); persist(); showPick(); return true; }   // a fork right after a level-up pick
    A.pick(); resetFx(); syncDisp(true); persist();
    handleEvents();
    banner(bannerText());
    show('play'); hud(); return true;
  }
  // ---- two balls melt into one: the scene, then straight on. A ball met for the first time waits for a tap; an old friend moves on by itself
  var melting = null;
  function showMelt(ev, then) {
    var f = B.FUSED[ev.id], fresh = !d.codexB[ev.id]; if (!practice) d.codexB[ev.id] = num(d.codexB[ev.id]) + 1;
    put('meltFrom', T(B.UPS[ev.a].name) + ' + ' + T(B.UPS[ev.b].name)); put('meltName', T(f.name)); put('meltText', T(f.text));
    put('meltTag', fresh ? words('처음 만났어요 · 합체 공 ' + foundFused() + '/' + B.FUSED_IDS.length, 'New! Fused balls ' + foundFused() + '/' + B.FUSED_IDS.length) : 'Lv ' + fmt(ev.lv));
    put('btnMelt', T('좋아요, 다음 판으로'));
    var c = $('meltArt'), x = c && c.getContext ? c.getContext('2d') : null;
    melting = { ev: ev, then: then, t0: 0, x: x, w: c ? c.width : 0, h: c ? c.height : 0, wait: fresh ? 0 : 2300 };
    $('melt').classList.remove('on'); show('melt'); A.melt(f.of);
    if (x && x.setTransform) x.setTransform(1, 0, 0, 1, 0, 0);
    if ($('btnMelt').focus) $('btnMelt').focus({ preventScroll: true });
  }
  function foundFused() { return B.FUSED_IDS.filter(function (id) { return d.codexB[id]; }).length; }
  function meltTick(now) {
    if (!melting) return; var m = melting; if (!m.t0) m.t0 = now;
    var ms = now - m.t0;
    if (m.x) { m.x.save(); m.x.scale(2, 2); PT.melt(m.x, m.w / 2, m.h / 2, m.ev, ms, calm()); m.x.restore(); }
    if (m.wait && ms > m.wait) endMelt();
  }
  function endMelt() { if (!melting) return false; var f = melting.then; melting = null; $('melt').classList.remove('on'); f(); return true; }
  // a cleared stage of the picture walls goes straight on to the next one. Bosses keep the full result screen: a place to rest and shop
  function passStage() {
    if (!st || !st.over) return false;
    if (st.cause !== 'clear' || st.bossAt || practice || !st.journeyRun) { show('play'); hud(); finish(); return true; }
    lastOut = st;
    var n = st.stageNo, stars = st.stars, oldBest = num(d.journeyBest), out = S.recordRun(d, B.summary(st), { journey: true });
    if (st.bestVolley > (+d.topVolley || 0)) d.topVolley = st.bestVolley;
    save(); if (storageState) { show('play'); return false; }
    var bits = ['★★★'.slice(0, stars) + ' 🍬 +' + fmt(out.candy)];
    if (out.goals && out.goals.length) { bits.unshift('🎯 ' + goalName(out.goals[0]) + ' · ' + goalReward(out.goals[0])); A.goal(); }
    out.done.forEach(function (m) { bits.push(T('임무 완료: {text}', { text: missionText(m.m) })); });
    out.newUnlocks.forEach(function (u) { bits.push(T('새로 열림') + ': ' + T(u.name)); });
    if (oldBest > 0 && n === oldBest + 1) { bits.push(words('최고 기록!', 'New best!')); A.star(); if (CGM) ADS.happy(); }
    var go = function () { if (start(journeyKey(), true)) toast(bits.slice(0, 3).join(' · '), bits.length > 1 ? 3600 : 1800); };
    if (CGM && cgBreakOk()) ADS.breakAt('next', 'stage-' + (n + 1), go);
    else { if (!CGM) ADS.breakAt('next', 'stage-' + (n + 1)); go(); }
    return true;
  }
  function reroll() { if (!st || !B.input(st, 'R')) return false; persist(); showPick(); return true; }

  // ---------------------------------------------------------------- end of a run
  var lastOut = null;
  // one line on how close it was, so the next try feels within reach: the boss, the last few bricks, or the best shot ever
  function nearMiss(top) {
    var boss = null, left = 0;
    for (var i = 0; i < st.ents.length; i++) { var e = st.ents[i]; if (e.dead) continue; var f = B.FOES[e.t]; if (f.boss) boss = e; else if (f.kind === 'm') left++; }
    if (boss && boss.max > 0) return T('두목 체력이 {p}% 남았어요. 조금만 더!', { p: Math.max(1, Math.ceil(boss.hp / boss.max * 100)) });
    if (left === 1 && peakLeft >= 4) return T(WALL() ? '벽돌이 딱 1개 남아 있었어요. 거의 다 왔어요!' : '몬스터가 딱 1마리 남아 있었어요. 거의 다 왔어요!');
    if (left > 0 && peakLeft > 0 && left <= peakLeft * 0.25) return WALL() ? T('벽돌이 {n}개만 남아 있었어요. 거의 다 왔어요!', { n: fmt(left) }) : T('몬스터가 {n}마리만 남아 있었어요. 거의 다 왔어요!', { n: fmt(left) });
    if (top > 0 && st.bestVolley > 0 && st.bestVolley < top && st.bestVolley >= top * 0.5) return T('최고 한 발까지 {n} 남았어요.', { n: fmt(top - st.bestVolley) });
    return '';
  }
  function nextGrowth() {
    var id = S.JTRACK_IDS.reduce(function(a,b){ return S.jCost(d,b)<S.jCost(d,a)?b:a; });
    return {name:T(S.JTRACKS[id].name), cost:S.jCost(d,id), gap:Math.max(0,S.jCost(d,id)-d.candy)};
  }
  function growthPrompt(id, carried, earned) {
    var target=$(id),g=nextGrowth();if(!target)return;
    var headline=earned?words('사탕 +'+fmt(earned)+' · 모두 '+fmt(d.candy)+'개 · ','Candy +'+fmt(earned)+' · '+fmt(d.candy)+' in all · ')
      :words('사탕 '+fmt(d.candy)+'개 · ','Candy '+fmt(d.candy)+' · ');
    headline+=g.gap?words(g.name+'까지 '+fmt(g.gap)+'개 더 필요',fmt(g.gap)+' more for '+g.name):words(g.name+' 강화 가능 ('+fmt(g.cost)+'개)','enough to raise '+g.name+' ('+fmt(g.cost)+')');
    if(carried)headline+=words(' · 다음 판에 하트·공·선택 강화가 이어져요.', ' · Hearts, balls and chosen upgrades carry to the next stage.');
    target.textContent=headline;target.classList.remove('hidden');
  }
  function paintResultGrowth(jr,hasNext,earned){
    var showGrowth=jr&&!storageState;
    $('resGrowth').classList.toggle('hidden',!showGrowth);$('btnResShop').classList.toggle('hidden',!showGrowth);
    if(showGrowth){growthPrompt('resGrowth',hasNext,earned);$('btnResShop').textContent=words('상점에서 강화하기','Upgrade in the shop');}
  }
  var resultGrowth=null;
  function finish() {
    if (!st || !st.over || lastOut === st) return;
    lastOut = st; bankDemo = null; ++toastT; if ($('toast')) $('toast').classList.add('hidden'); put('hHint', ''); put('volleyReadout', '');
    fx.banner = null; fx.texts = []; fx.meter = null; draw();     // no praise or banner left on the board behind the result
    if (practice) { finishPractice(); return; }
    paintTrialButton(!!st.journeyRun&&!st.party&&st.cause==='clear'&&st.stageNo<4,Math.min(4,st.stageNo+1));
    if ($('btnPracticeAgain')) $('btnPracticeAgain').classList.remove('hidden');
    var sum = B.summary(st), code = B.shareCode(st), oldBest = d.journeyBest | 0, oldTop = +d.topVolley || 0;
    var out = S.recordRun(d, sum, { day: st.day, code: code, journey: !!st.journeyRun });
    if (st.bestVolley > oldTop) d.topVolley = st.bestVolley;
    // after the first finished game, ask the browser to keep this save even when space runs low (no prompt in most browsers)
    try { if (navigator.storage && navigator.storage.persist && !window.__bbPersist) { window.__bbPersist = 1; navigator.storage.persist().catch(function () {}); } } catch (e) { /* older browsers */ }
    var jr = st.chain && st.journeyRun;
    save(); A.end();
    var sn = { n: fmt(st.stageNo) };
    var title = jr ? (st.cause === 'clear' ? T('스테이지 {n} 깸!', sn) : st.cause === 'quit' ? T('스테이지 {n}에서 멈췄어요', sn) : T('스테이지 {n}에서 쓰러졌어요', sn))
      : st.stageNo ? (st.cause === 'clear' ? T('스테이지 {n} 깸!', sn) : st.cause === 'quit' ? T('쉬어 가기') : T('스테이지 {n}, 다시 해 봐요', sn))
      : st.cause === 'clear' ? T('원정 성공!') : st.cause === 'quit' ? T('쉬어 가기') : T('오늘은 여기까지');
    $('resTitle').textContent = title; partyPic('resArt', st.cause === 'clear');
    $('resScore').textContent = fmt(st.score);
    var stars = '';
    if (st.stageNo && st.cause === 'clear') { for (var si2 = 1; si2 <= 3; si2++) stars += si2 <= st.stars ? '★' : '<span class="e">★</span>'; }
    $('resBadge').innerHTML = stars ? '<div class="resStars">' + stars + '</div>' : '';
    if (!stars) $('resBadge').textContent = out.newWorld ? T('새 땅이 열렸어요: {name}', { name: T(B.WORLDS[out.newWorld].name) }) : out.newStar ? T('{name} ★{n}이 열렸어요', { name: T(B.WORLDS[st.world].name), n: fmt(out.newStar) }) : out.newBest ? T('최고 기록!') : out.newDaily ? T('오늘의 원정 기록') : out.newWeekly ? T('이번 주 원정 기록') : '';
    var why = jr && st.cause !== 'clear' ? (st.party ? words('다음엔 1부터예요. 사탕과 강화는 그대로 남아요.', 'Next time from stage 1. Candy and upgrades stay.') : T('다음 도전은 스테이지 1부터예요. 사탕, 상점 강화, 별은 그대로 남아요.')) + (out.journeyBest || d.journeyBest <= st.stageNo - 1 ? '' : ' ' + T('최고 기록은 스테이지 {best}까지예요.', { best: fmt(d.journeyBest) }))
      : jr && st.stageNo === B.STAGE_COUNT ? T('별나라 두목까지 넘었어요! 81부터는 끝없는 길이에요. 땅이 다시 돌고 몬스터가 더 세져요.')
      : st.stageNo ? (st.cause === 'clear' ? (st.stars < 3 ? T('하트를 잃지 않으면 별 세 개예요.') : T('하트 하나 안 잃고 깼어요.')) + (out.starGift ? ' ' + T('별 {every}개마다 주는 사탕 {n}개를 받았어요.', { every: S.GIFT_EVERY, n: fmt(out.starGift) }) : '') + (st.bossAt ? ' ' + T('{boss}를 쓰러뜨렸어요.', { boss: T(B.WORLDS[st.world].boss) }) : '')
        : st.cause === 'quit' ? T('여기까지의 보상을 절반 받았어요.') : T('몬스터가 너무 많이 내려왔어요. 모은 동전과 경험치는 남아요.'))
      : st.cause === 'clear' ? T('{boss}를 쓰러뜨렸어요. 남은 하트도 점수가 돼요.', { boss: T(B.WORLDS[st.world].boss) })
      : st.cause === 'quit' ? T('여기까지의 보상을 절반 받았어요.')
      : T('{n}판을 깼어요. 모은 동전과 경험치는 그대로 남아요.', { n: st.stagesCleared });
    if (challenge && st.key === challenge.key) why += ' ' + (st.score >= challenge.score ? T('친구 기록 {n}점을 넘었어요!', { n: fmt(challenge.score) }) : T('친구 기록까지 {n}점 남았어요.', { n: fmt(challenge.score - st.score) }));
    var near = st.cause !== 'clear' && st.cause !== 'quit' ? nearMiss(oldTop) : '';
    if (near) why = near + ' ' + why;
    $('resWhy').textContent = why+(storageState?words(' 이 탭의 진행은 저장하지 못했어요. 기존 저장은 유지됐어요.',' This tab could not save progress; the existing save was kept.'):'');
    $('resStats').innerHTML = (jr ? [[T('하트'), fmt(st.hearts) + '/' + fmt(st.maxHearts)], [T('공'), fmt(st.balls)], [T('최고 한 발'), fmt(st.bestVolley)], [T('한 번에 와르르'), fmt(st.bestCombo)]] : [[T('깬 판'), st.stagesCleared + '/' + st.waves], [T('쓰러뜨림'), fmt(st.kills)], [T('동전'), fmt(st.coins)], [T('최고 한 발'), fmt(st.bestVolley)]])
      .map(function (x) { return '<div><b>' + esc(x[1]) + '</b>' + esc(x[0]) + '</div>'; }).join('');
    $('resMissions').innerHTML = out.done.map(function (m) { return '<div class="ok">' + esc(T('임무 완료: {text}', { text: m.m ? missionText(m.m) : m.text })) + ' (+' + m.xp + ' XP)</div>'; }).join('');
    var r = S.rankOf(d.xp), nu = S.nextUnlock(d);
    $('resRank').innerHTML = '<div class="rankTop"><b>' + esc(rankText(r)) + '</b><span class="small">+' + fmt(out.xp) + ' XP · 🍬 +' + fmt(out.candy) + '</span></div><div class="bar"><i style="width:' + Math.round(r.into / r.need * 100) + '%"></i></div>' +
      (nu ? '<div class="small">' + esc(T('등급 {n}에 열려요: {what}', { n: nu.rank, what: T(nu.name) })) + '</div>' : '');
    var news = [];
    out.newUnlocks.forEach(function (u) { news.push(esc(T('새로 열림')) + ': <b>' + esc(T(u.name)) + '</b>'); });
    out.newFoes.forEach(function (f) { news.push(esc(T('도감에 추가')) + ': ' + esc(T(B.FOES[f].name))); });
    (out.goals || []).forEach(function (q) { news.push('🎯 <b>' + esc(goalName(q)) + '</b> · ' + esc(goalReward(q))); });
    (out.newRes || []).forEach(function (el) { news.push(esc(words('새 공명', 'New resonance')) + ': <b>' + RES_ICON[el] + ' ' + esc(T(B.RESON[el].name)) + '</b>'); });
    out.newSyn.forEach(function (s) { news.push(esc(T('숨은 짝 발견')) + ': <b>' + esc(T(B.SYNERGIES[s].name)) + '</b>'); });
    if (jr && st.cause === 'clear' && oldBest > 0 && st.stageNo === oldBest + 1) { news.unshift('🏆 <b>' + esc(T('신기록! 지난 최고 스테이지 {n}을 넘었어요', { n: fmt(oldBest) })) + '</b>'); A.star(); if (CGM) ADS.happy(); }
    $('resNew').innerHTML = news.slice(0, 6).join('<br>');
    $('btnShare').classList.toggle('hidden', !code);
    $('btnPracticeAgain').textContent=words('이 판 그대로 연습 (보상 없음)','Practise this board (no rewards)');
    $('shareMsg').textContent = '';
    var hasNext = st.stageNo && st.cause === 'clear' && (st.chain ? !!sum.next : st.stageNo < B.STAGE_COUNT);
    $('btnAgain').textContent = jr ? (hasNext ? T('다음 스테이지 {n}', { n: fmt(st.stageNo + 1) }) : T('스테이지 1부터 다시')) : st.mode === 'daily' ? T('오늘의 원정 다시') : st.mode === 'weekly' ? T('이번 주 원정 다시') : st.stageNo ? T('스테이지 도전 {n}', { n: fmt(S.journeyStage(d)) }) : T('다시 떠나기');
    $('btnRetry').classList.toggle('hidden', !hasNext || !!st.chain);
    restartNote(jr && st.cause !== 'clear'); $('restartNote').classList.toggle('hidden', !!st.party);
    resultGrowth={jr:jr,hasNext:hasNext,earned:out.candy};paintResultGrowth(jr,hasNext,out.candy);
    var detail=$('result').querySelector && $('result').querySelector('details');if(detail)detail.open=false;
    show('result');
    // ads only at a break, never during play; GameAds itself skips the first minutes and keeps 3 minutes between breaks
    if (CGM) cgResult(st, out, jr, hasNext);
    else if (st.cause !== 'clear' && st.cause !== 'quit') ADS.breakAt('death', 'knocked-out');
    else if (hasNext) ADS.breakAt('next', 'stage-' + (st.stageNo + 1));
    ADS.slot($('resAd'), 'result');
  }
  function restartNote(fromOne) { put('restartNote', words('다음 출발: ', 'Next start: ') + (fromOne ? '1' : fmt(S.journeyStage(d))) + words(' 단계 · 사탕 ', ' · candy ') + fmt(d.candy) + words('개와 상점 강화는 유지돼요', ' and shop upgrades kept')); }
  function trialHint(n){return n===2?words('방패 골목 · 양옆 폭탄으로 중앙 방패를 노려요','Shield alley · bank at side bombs to open the middle'):n===3?words('쌍둥이 기둥 · 한쪽 기둥에 공을 오래 가둬 보세요','Twin columns · keep the volley on one column'):words('연쇄 지대 · 흩어진 폭탄을 맞혀 넓게 정리해요','Chain field · hit scattered bombs to clear wider clusters');}
  function readTrial() {
    try {if(!store)return null;var raw=store.getItem(TRIAL_KEY),data=raw===null?{v:1}:JSON.parse(raw);if(!data||data.v!==1||typeof data!=='object'||Array.isArray(data)||raw&&raw.length>16000)return null;var cp=data.practiceRun;if(cp!=null&&(typeof cp.key!=='string'||typeof cp.log!=='string'||cp.log.length>2048))return null;return{raw:raw,data:data};}catch(e){return null;}
  }
  function paintTrialButton(showTrial,n){var b=$('btnTrialAgain');b.classList.toggle('hidden',!showTrial);if(showTrial){b.setAttribute('data-trial-stage',n);var local=readTrial(),pending=local&&local.data.practiceRun;var next=pending&&B.parseKey(pending.key);if(next&&next.trial){b.setAttribute('data-trial-stage',next.stageNo);b.textContent=words('다른 길 이어서 (보상 없음)','Resume route trial (no rewards)')+' · '+trialHint(next.stageNo).split(' · ')[0];}else b.textContent=words('다른 길 연습 (보상 없음)','Try another route (no rewards)')+' · '+trialHint(n).split(' · ')[0];}}
  function startPractice(key, resumeIt, trial) {
    var local=trial?readTrial():null;if(trial&&!local){toast(words('다른 길 저장을 열지 못했어요. 기존 기록은 유지했어요.','Could not read the trial save. Existing records were kept.'));return false;}
    var own=local?local.data:d,checkpoint=resumeIt&&own.practiceRun;
    if(!resumeIt && own.practiceRun && own.practiceRun.key !== key){if(trial)return startPractice('',true,true);toast(words('저장된 연습을 먼저 이어서 마쳐 주세요.', 'Continue the saved practice first.'));return false;}
    var ps = checkpoint ? (typeof checkpoint.key==='string'&&typeof checkpoint.log==='string'?B.replay(checkpoint.key,checkpoint.log):null) : B.newGame(key);
    if(!ps || !!ps.trial!==!!trial || trial&&ps.key!==(ps.allBricks?B.allBricksKey(B.trialKey(ps.stageNo)):B.trialKey(ps.stageNo)) || (!checkpoint&&ps.over)){toast(words('시험판 저장을 열 수 없어요. 백업을 보관해 주세요.', 'Could not open practice save; keep your backup.'));return false;}
    if(st&&!st.over)persist();trialRun=!!trial;trialRaw=local?local.raw:null;
    practiceCheckpoint=JSON.stringify(own.practiceRun||null);practiceId=(checkpoint&&checkpoint.id)||(Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));practice=true;hideGift();begin(ps,false);if(ps.over)return true;
    toast(trial?trialHint(ps.stageNo):words('같은 판 연습 · 본 여정과 보상은 그대로','Same-board practice · journey and rewards untouched'),2200);return true;
  }
  // Commit only the practice fields against the last checkpoint we owned.
  // This preserves live normal data from another tab and makes settled replay
  // results idempotent if two tabs resume the same last-flight checkpoint.
  function writePractice(change) {
    try {
      if(trialRun){
        var local=readTrial();if(!local||local.raw!==trialRaw)return false;
        change(local.data);var bytes=JSON.stringify(local.data);store.setItem(TRIAL_KEY,bytes);
        if(store.getItem(TRIAL_KEY)!==bytes)return false;trialRaw=bytes;return true;
      }
      var z=snapshot();if(!z.ok){storageState=z.error;return false;}
      var next=z.raw===null?JSON.parse(JSON.stringify(d)):z.obj;
      if(JSON.stringify(next.practiceRun||null)!==practiceCheckpoint){storageState='conflict';return false;}
      if(!archiveRetiredFree(true,z.raw))return false;
      change(next);
      var text=JSON.stringify(next);store.setItem(S.KEY,text);
      if(store.getItem(S.KEY)!==text){storageState='conflict';return false;}
      knownRaw=text;storageState='';d=S.migrate(next);practiceCheckpoint=JSON.stringify(next.practiceRun||null);return true;
    }catch(e){storageState='unavailable';return false;}
  }
  function persistPractice() {
    var next={key:st.key,log:st.log.join(''),id:practiceId};
    return writePractice(function(raw){raw.practiceRun=next;});
  }
  function finishPractice() {
    var prev={},clear=st.cause==='clear',record={fewest:0,bestCombo:st.bestCombo};
    var saved=writePractice(function(next){
      var r=next.practiceRecords;if(!r||typeof r!=='object'||Array.isArray(r))r=next.practiceRecords={};
      prev=r[st.key]||{};
      if(Object.keys(r).length>=24&&!r[st.key])delete r[Object.keys(r)[0]];
      record=r[st.key]={attempts:(prev.attempts||0)+1,lastShots:st.shots,lastClear:clear,lastCombo:st.bestCombo,
        fewest:clear?Math.min(prev.fewest||Infinity,st.shots):(prev.fewest||0),bestCombo:Math.max(prev.bestCombo||0,st.bestCombo)};
      next.practiceLast=st.key;next.practiceRun=null;
    });
    $('resTitle').textContent=trialRun?trialHint(st.stageNo).split(' · ')[0]:words('같은 판 연습 결과','Same-board practice result');
    $('resScore').textContent=fmt(st.score);$('resBadge').textContent=clear?words('완료','Clear'):words('다시 조준해 봐요','Try another aim');
    $('resWhy').textContent=saved?words('본 여정·사탕·XP는 바뀌지 않아요.','Journey, candy and XP unchanged.'):words('연습 기록은 저장하지 못했어요. 기존 저장은 그대로예요.','Practice result not saved. Existing save was kept.');
    $('resStats').textContent=words('이번 발사 ','Shots ')+st.shots+words(' · 이전 ',' · previous ')+(prev.lastShots||'—')+words(' · 최소 ',' · fewest ')+(record.fewest||'—')+words(' · 최고 연쇄 ',' · best chain ')+record.bestCombo;
    ['resMissions','resRank','resNew','shareMsg','restartNote'].forEach(function(id){$(id).textContent='';});
    $('btnShare').classList.add('hidden');$('btnRetry').classList.add('hidden');resultGrowth=null;paintResultGrowth(false,false,0);
    paintTrialButton(trialRun,st.stageNo===4?2:st.stageNo+1);$('btnAgain').textContent=words('같은 판 다시','Same board again');$('btnPracticeAgain').classList.add('hidden');show('result');
  }

  function quit() { if (!st || st.over) return false; B.quit(st); finish(); return true; }

  // ---------------------------------------------------------------- CrazyGames build only (CGM): ad breaks and two optional rewarded offers
  // The github.io page never runs any of this. Rules: a midgame break only on the result screen (knocked out, or between stages),
  // none for a brand-new player's first minutes; a rewarded offer only on the result screen, never at the same break as a midgame ad.
  var CG_CONT_FROM = 3, CG_CONT_KEY = 'bounce-brigade:cg-continue', CG_FRESH_MS = 3 * 60 * 1000;
  var cg = { bootAt: Date.now(), fresh: !d.tut || num(d.runs) < 3, box: null, text: null, yes: null, no: null, offer: null, from: null, candy: 0 };
  // a new player's first 3 minutes (6 minutes while they have not cleared stage 2 yet) are free of midgame ads
  function cgBreakOk(now) {
    if (!cg.fresh) return true;
    var t = (now || Date.now()) - cg.bootAt;
    return t >= CG_FRESH_MS && (num(d.stageTop) >= 2 || t >= 2 * CG_FRESH_MS);
  }
  function cgContUsed() { try { return !!store && store.getItem(CG_CONT_KEY) === '1'; } catch (e) { return false; } }
  function cgContMark(on) { try { if (store) { if (on) store.setItem(CG_CONT_KEY, '1'); else if (store.getItem(CG_CONT_KEY) != null) store.removeItem(CG_CONT_KEY); } } catch (e) { /* keep playing */ } }
  // which offer (if any) fits this result: continue once per journey from stage 3 on after a knock-out, else double candy when a run ends
  function cgOfferFor(s, out, jr, hasNext) {
    var died = s.cause !== 'clear' && s.cause !== 'quit';
    if (died && jr && num(s.stageNo) >= CG_CONT_FROM && !cgContUsed() && ADS.canOffer('continue')) return 'continue';
    if (s.cause !== 'quit' && !hasNext && num(out.candy) >= 5 && ADS.canOffer('candy2')) return 'candy2';
    return null;
  }
  function cgResult(s, out, jr, hasNext) {
    cgHide();
    var offer = cgOfferFor(s, out, jr, hasNext);
    if (offer) { cgShow(offer, s, out); return offer; }
    if (!cgBreakOk()) return null;
    if (s.cause !== 'clear' && s.cause !== 'quit') ADS.breakAt('death', 'knocked-out');
    else if (hasNext) ADS.breakAt('next', 'stage-' + (s.stageNo + 1));
    return null;
  }
  function cgEl(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function cgBox() {
    if (cg.box) return cg.box;
    var box = cgEl('div', 'cgOffer hidden'), row = cgEl('div', 'row');
    box.id = 'cgOffer'; box.setAttribute('role', 'group');
    cg.text = cgEl('p', 'small'); cg.yes = cgEl('button', 'ghost cgYes'); cg.no = cgEl('button', 'ghost cgNo');
    box.appendChild(cg.text); row.appendChild(cg.yes); row.appendChild(cg.no); box.appendChild(row);
    var res = $('result'), at = $('restartNote');
    if (res.insertBefore && at && at.parentNode === res) res.insertBefore(box, at); else res.appendChild(box);
    cg.yes.addEventListener('click', function () { A.unlock(); cgWatch(); });
    cg.no.addEventListener('click', function () { A.unlock(); cgHide(); });
    cg.box = box; return box;
  }
  function cgShow(kind, s, out) {
    var box = cgBox(), n = fmt(s.stageNo);
    cg.offer = kind; cg.from = s; cg.candy = num(out.candy);
    cg.text.textContent = kind === 'continue'
      ? words('광고를 하나 보면 이 스테이지를 처음 그대로(하트, 공, 강화) 다시 해요. 원정마다 한 번이에요.', 'Watch one ad to replay this stage with the hearts, balls and boosts you had. Once per journey.')
      : words('광고를 하나 보면 이번에 받은 사탕 ' + fmt(cg.candy) + '개를 한 번 더 받아요.', 'Watch one ad to get the ' + fmt(cg.candy) + ' candy from this run once more.');
    cg.yes.innerHTML = window.CG.AD_ICON + esc(kind === 'continue' ? words('광고 보고 스테이지 ' + n + ' 이어 하기', 'Watch ad: continue stage ' + n) : words('광고 보고 사탕 ×2', 'Watch ad: candy ×2'));
    cg.no.textContent = words('괜찮아요', 'No thanks');
    cg.yes.disabled = false; cg.yes.classList.remove('hidden'); cg.no.classList.remove('hidden');
    box.classList.remove('hidden');
    ADS.offerShown(kind);
  }
  function cgHide() { if (cg.box) cg.box.classList.add('hidden'); cg.offer = null; cg.from = null; }
  function cgDone(msg) { cg.text.textContent = msg; cg.yes.classList.add('hidden'); cg.no.classList.add('hidden'); }
  function cgWatch() {
    var kind = cg.offer, from = cg.from, candy = cg.candy;
    if (!kind || !from || cg.yes.disabled) return false;
    cg.yes.disabled = true;
    ADS.rewarded(kind, function (granted) {
      if (cg.from !== from) return;                         // the screen moved on meanwhile: nothing to give here
      if (!granted) { cgDone(words('지금은 광고가 없어요. 나중에 다시 해 보세요.', 'No ad right now, try later.')); cg.offer = null; return; }
      if (kind === 'continue') { cgContinue(from); return; }
      d.candy = num(d.candy) + candy; save();
      cgDone(words('사탕 +' + fmt(candy) + '! 상점에서 강화해 보세요.', 'Candy +' + fmt(candy) + '! Spend it in the shop.')); cg.offer = null;
      restartNote(!!(from.chain && from.journeyRun) && from.cause !== 'clear');
      toast('🍬 +' + fmt(candy));
    });
    return true;
  }
  // continue: the stage that knocked you out starts again from its own key (the hearts, balls and boosts you brought into it)
  function cgContinue(from) {
    cgHide();
    cgContMark(true);
    d.journey = { key: from.key, n: from.stageNo }; d.journeys = Math.max(0, num(d.journeys) - 1); save();
    if (start(from.key, true)) toast(words('스테이지 ' + fmt(from.stageNo) + '부터 이어서 해요', 'Back in at stage ' + fmt(from.stageNo)), 2400);
    else { d.journey = null; save(); }
  }
  // CrazyGames shows the game in a wide 16:9 frame: the board then sits in the middle with the top bar on the left and the tools on the right
  function cgWide() { var vw = window.innerWidth || 0, vh = window.innerHeight || 0; return CGM && vw >= vh * 1.2; }
  function cgLayout() { var de = document.documentElement; if (CGM && de && de.classList) de.classList.toggle('cg-wide', cgWide()); }

  // ---------------------------------------------------------------- other screens
  function renderStages() {
    var html = '', next = S.journeyStage(d), far = Math.max(next, num(d.stageTop) + 1);
    for (var li = 0; li < B.LANDS.length; li++) {
      var land = B.LANDS[li], first = li * B.PER_LAND + 1;
      if (first > far + B.PER_LAND && li > 1) { html += '<div class="land"><div class="landHead"><b>' + esc(T(B.WORLDS[land].name)) + '</b><span class="small">' + esc(T('앞 땅 두목을 넘기면 보여요')) + '</span></div></div>'; break; }
      var got = 0, cells = '';
      for (var n = first; n < first + B.PER_LAND; n++) {
        var sv = num(d.stageStars[n]), open = S.stageOpen(d, n), info = B.stageInfo(n), str = '';
        got += sv; for (var k = 1; k <= 3; k++) str += k <= sv ? '★' : '';
        cells += '<button class="sbtn' + (info.boss ? ' boss' : '') + (n === next ? ' next' : '') + (open || n === next ? '' : ' locked') + '" data-stage="' + n + '">' + n + '<small>' + (info.boss && !sv ? esc(T('두목')) : str) + '</small></button>';
      }
      html += '<div class="land"><div class="landHead"><b>' + esc(T(B.WORLDS[land].name)) + '</b><span class="small">★ ' + got + '/30 · ' + esc(T('두목')) + ' ' + esc(T(B.WORLDS[land].boss)) + '</span></div><div class="sgrid">' + cells + '</div></div>';
    }
    html += '<div class="land"><div class="landHead"><b>' + esc(T('끝없는 길')) + '</b> <span class="small">' + esc(T('81부터 땅이 다시 돌고 몬스터가 계속 세져요')) + (d.journeyBest > B.STAGE_COUNT ? ' · 🏆 ' + fmt(d.journeyBest) : '') + '</span></div></div>';
    $('stageMap').innerHTML = html;
  }
  function mult(x) { return x < 100 ? String(Math.round(x * 100) / 100) : fmt(x); }
  function num(v) { v = Math.floor(+v); return v > 0 && isFinite(v) ? v : 0; }
  function renderMap() {
    renderStages();
    var html = '';
    S.WORLD_ORDER.forEach(function (w) {
      var open = S.worldOpen(d, w), W = B.WORLDS[w], n = d.worldStage[w] || 0;
      var dots = ''; for (var i = 1; i <= 5; i++) dots += i <= n ? '●' : '○';
      html += '<button class="item' + (d.world === w ? ' sel' : '') + (open ? '' : ' locked') + '" data-world="' + w + '"><canvas data-icon="boss" data-w="' + w + '" width="88" height="88"></canvas><div class="it"><b>' + esc(T(W.name)) + (d.worldClear[w] ? ' ✓' : '') + '</b><span>' +
        (open ? '<span class="dots">' + dots + '</span> ' + esc(T('두목')) + ': ' + esc(T(W.boss)) + (d.worldBest[w] ? ' · 🏆 ' + fmt(d.worldBest[w]) : '') : esc(T('앞 땅의 두목을 쓰러뜨리면 열려요'))) + '</span></div></button>';
      var so = S.starsOpen(d, w);
      if (open && so > 0) {
        // stars have no top: show plain, then the last few you can pick
        html += '<div class="stars">';
        var ks = [0]; for (var k = Math.max(1, so - 4); k <= so; k++) ks.push(k);
        ks.forEach(function (k) { html += '<button class="star' + (d.world === w && S.starOf(d, w) === k ? ' sel' : '') + (num(d.starClear[w]) > k ? ' done' : '') + '" data-star="' + w + ':' + k + '">' + (k ? '★' + fmt(k) : esc(T('보통'))) + '</button>'; });
        html += '</div>';
      }
    });
    $('mapList').innerHTML = html;
    var th = [{ id: 'base', name: '밤하늘' }].concat(S.UNLOCKS.filter(function (u) { return u.kind === 'theme'; }));
    $('themeList').innerHTML = th.map(function (u) {
      var ok = S.unlocked(d, u.id, 'theme');
      return '<button class="item' + (d.theme === u.id ? ' sel' : '') + (ok ? '' : ' locked') + '" data-theme="' + u.id + '"><div class="it"><b>' + esc(T(u.name)) + '</b><span>' + esc(ok ? (d.theme === u.id ? T('쓰는 중') : T('누르면 바꿔요')) : T('등급 {n}에 열려요', { n: u.rank })) + '</span></div></button>';
    }).join('');
    paintIcons($('mapList'));
  }
  // a page opened before the 3D pieces were ready showed the old flat ones and kept them: they are painted again once
  if (window.BB3) window.BB3.ready = function () { [60, 400, 1200, 3000].forEach(function (ms) { setTimeout(function () { if (can3()) paintIcons(document); }, ms); }); };
  function paintIcons(root) {
    var list = root.querySelectorAll ? root.querySelectorAll('canvas[data-icon]') : [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i], x = c.getContext && c.getContext('2d'); if (!x) continue;
      var size = c.width / 2; x.setTransform(2, 0, 0, 2, 0, 0);
      x.clearRect(0, 0, size, size);
      if (c.getAttribute('data-icon') === 'boss') ART.foe(x, 'boss', 2, 10, size - 4, size * 0.66, 0, {}, c.getAttribute('data-w'));
      else ART.icon(x, c.getAttribute('data-icon'), size, 'meadow');
    }
  }
  function renderShop() {
    $('candyNow').textContent = fmt(d.candy);
    if (shopReturn === 'result' && resultGrowth) {growthPrompt('shopGrowth',false,0); if(resultGrowth.hasNext)$('shopGrowth').textContent+=words(' · 구매한 시작 능력은 새 원정부터, 사탕 보너스는 다음 보상부터 적용돼요.',' · Starting stats apply to a new expedition; candy bonuses apply to later rewards.');}
    else $('shopGrowth').classList.add('hidden');
    function stat(id, extra) {
      var jl = S.journeyLv(d), level = num(d.jshop[id]) + extra;
      return id === 'power' ? T('피해 ×{n}', { n: mult(Math.min(1e300, B.fpow(B.TUNE.kShop, level))) })
        : id === 'balls' ? T('시작 공 {n}', { n: fmt(B.PARTY.balls + level) })
        : id === 'hearts' ? T('시작 하트 {n}', { n: fmt(3 + level) })
        : id === 'candy' ? T('사탕 +{n}%', { n: fmt(10 * level) })
        : T('판마다 {n}번', { n: fmt(jl.reroll + extra) });
    }
    var ICON = {
      power: '<path d="M27 5 11 27h10l-4 16 17-23H24Z" fill="#ffd25a" stroke="#fff3c4" stroke-width="1.5"/>',
      balls: '<circle cx="17" cy="29" r="11" fill="#7fd6ee"/><circle cx="31" cy="18" r="12" fill="#ff9a4d"/><circle cx="27" cy="14" r="4" fill="#fff9"/><circle cx="13" cy="25" r="3.4" fill="#fff9"/>',
      hearts: '<path d="M24 41C8 30 6 22 8 15q6-9 16 0 10-9 16 0c2 7 0 15-16 26Z" fill="#ff6f8f"/><path d="M13 16q3-4 7-1" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>',
      candy: '<path d="M4 15 15 21v8L4 35l3-10ZM44 15 33 21v8l11 6-3-10Z" fill="#ffb7cf"/><circle cx="24" cy="25" r="12" fill="#ff7aa2"/><path d="M17 17q9 4 8 20M25 13q8 7 8 18" stroke="#fff" stroke-width="3" fill="none" opacity=".75"/>',
      reroll: '<path d="M38 19A16 16 0 0 0 10 17M10 29a16 16 0 0 0 28 2" stroke="#8fe3b0" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M4 12l5 11 10-6ZM44 36l-5-11-10 6Z" fill="#8fe3b0"/>'
    };
    $('jshopList').innerHTML = S.JTRACK_IDS.map(function (id) {
      var t = S.JTRACKS[id], lv = num(d.jshop[id]), c = S.jCost(d, id);
      var short = Math.max(0, c - d.candy);
      return '<div class="item"><i class="shopPic ' + id + '" aria-hidden="true"><svg viewBox="0 0 48 48">' + ICON[id] + '</svg></i><div class="it"><b>' + esc(T(t.name)) + ' Lv\u00a0' + fmt(lv) + '</b><span>' + esc(T('다음 레벨 {a}', { a: T(t.text) })) + '</span><span class="shopComparison" data-shop-preview="' + id + '">' + esc(stat(id, 0)) + ' → ' + esc(stat(id, 1)) + '</span><span class="shopAfford" data-shop-shortage="' + id + '">' + esc(short > 0 ? words('사탕 ', 'Need ') + fmt(short) + words('개 더 필요', ' more candy') : words('구매 후 사탕 ', 'Candy after purchase: ') + fmt(d.candy - c)) + '</span></div><button class="act" data-jbuy="' + id + '"' + (d.candy >= c ? '' : ' disabled') + '>🍬 ' + fmt(c) + '</button></div>';
    }).join('');
  }
  if (window.GameHold) window.GameHold.list($('jshopList'), 'data-jbuy');   // ../hold.js: hold to keep buying
  function goalName(q) { return q.kind === 'res' ? words('원소 공명 ' + q.need + '가지 깨우기', 'Wake ' + q.need + (q.need === 1 ? ' resonance' : ' resonances')) : words('합체 공 ' + q.need + '가지 만들기', 'Create ' + q.need + (q.need === 1 ? ' fused ball' : ' fused balls')); }
  function goalReward(q) {
    if (q.candy) return '🍬 +' + fmt(q.candy);
    var what = { balls: words('시작 공 +', 'starting balls +'), hearts: words('하트 +', 'hearts +'), power: words('힘 +', 'power +'), reroll: words('다시 뽑기 +', 'rerolls +') }[q.track];
    return words('보상: ', 'Reward: ') + what + q.n + words(' (다음 원정부터 영구)', ' for good, from your next run');
  }
  function renderCodex() {
    var foes = B.FOE_IDS.concat(['ball', 'heart']);
    $('codexFoes').innerHTML = foes.map(function (f) {
      var seen = d.codexF[f]; return '<div class="ct' + (seen ? '' : ' locked') + '"><canvas data-icon="' + f + '" width="104" height="104"></canvas>' + (seen ? esc(T(B.FOES[f].name)) + (d.codexK[f] ? '<br>' + fmt(d.codexK[f]) : '') : '?') + '</div>';
    }).join('');
    $('codexUps').innerHTML = B.UP_IDS.map(function (u) {
      var ok = d.codexU[u]; return '<div class="cx' + (ok ? '' : ' locked') + '"><canvas data-icon="' + u + '" width="68" height="68"></canvas><div><b>' + (ok ? esc(T(B.UPS[u].name)) : '?') + '</b>' + esc(ok ? upText(u) + (B.UPS[u].ball ? ' · Lv 5: ' + T(AWAKE[u]) : '') : T('아직 고르지 않았어요')) + '</div></div>';
    }).join('');
    $('codexFusedN').textContent = foundFused() + '/' + B.FUSED_IDS.length;
    $('codexFused').innerHTML = B.FUSED_IDS.map(function (id) {
      var ok = d.codexB[id], f = B.FUSED[id];
      return '<div class="cx' + (ok ? '' : ' locked') + '">' + (ok ? '<canvas data-icon="' + id + '" width="68" height="68"></canvas>' : '<span class="qq">?</span>') + '<div><b>' + (ok ? esc(T(f.name)) : esc(T(B.UPS[f.of[0]].name) + ' + ' + T(B.UPS[f.of[1]].name))) + '</b>' + esc(ok ? T(B.UPS[f.of[0]].name) + ' + ' + T(B.UPS[f.of[1]].name) + ' · ' + T(f.text) : words('아직 못 만났어요', 'Not met yet')) + '</div></div>';
    }).join('');
    $('codexRes').innerHTML = B.BALL_IDS.map(function (el) {
      var lv = num(d.codexR[el]), R = B.RESON[el];
      return '<div class="cx' + (lv ? '' : ' locked') + '"><span class="qq">' + RES_ICON[el] + '</span><div><b>' + esc(T(R.name)) + (lv > 1 ? ' II' : '') + '</b>' + esc(T(R.text).replace('{n}', fmt(R.n[Math.max(0, lv - 1)]))) + '</div></div>';
    }).join('');
    $('codexGoals').innerHTML = S.GOALS.map(function (q) {
      var got = d.goalsTaken[q.id];
      return '<div class="cx' + (got ? '' : ' locked') + '"><span class="qq">' + (got ? '✅' : '🎯') + '</span><div><b>' + esc(goalName(q)) + ' (' + Math.min(q.need, S.goalValue(d, q)) + '/' + q.need + ')</b>' + esc(goalReward(q)) + '</div></div>';
    }).join('');
    // three of the four hidden pairs only work on the older walls; once the weekly run is a picture too, they stay only if already found
    var oldWalls = B.weeklyKey(B.dayKey()).charAt(0) !== '5';
    $('codexSyn').innerHTML = B.SYN_IDS.filter(function (s) { return s === 'clover' || oldWalls || d.codexS[s]; }).map(function (s) {
      var ok = d.codexS[s], S2 = B.SYNERGIES[s];
      return '<div class="cx' + (ok ? '' : ' locked') + '"><div><b>' + (ok ? esc(T(S2.name)) : esc(T('숨은 짝')) + ' ?') + '</b>' + esc(ok ? T(B.UPS[S2.need[0]].name) + ' + ' + T(B.UPS[S2.need[1]].name) + ': ' + T(S2.text) : T('어떤 두 강화를 함께 고르면 켜져요')) + '</div></div>';
    }).join('');
    $('codexBoss').innerHTML = B.LANDS.map(function (w, i) {
      var ok = d.worldClear[w] || num(d.stageTop) >= (i + 1) * B.PER_LAND; return '<div class="cx' + (ok ? '' : ' locked') + '"><canvas data-icon="boss" data-w="' + w + '" width="68" height="68"></canvas><div><b>' + (ok ? esc(T(B.WORLDS[w].boss)) : '?') + '</b>' + esc(T(B.WORLDS[w].name)) + '</div></div>';
    }).join('');
    paintIcons($('codex'));
  }
  function renderSettings() {
    $('setSound').checked = d.sound; $('setVib').checked = d.vib; $('setMotion').checked = d.motion; $('setHpNums').checked = !!d.hpNums; $('setPraise').checked = d.praise !== false; $('setHpMarks').checked = !!d.hpMarks;
    if ($('setMusic')) { $('setMusic').checked = !!MUSIC && MUSIC.on(); $('rowMusic').classList.toggle('hidden', !MUSIC); }
    $('langKo').classList.toggle('sel', L.lang() === 'ko'); $('langEn').classList.toggle('sel', L.lang() === 'en');
  }
  function setLang(l) { L.set(l); syncGameboxNav(L.lang() === 'ko'); L.applyDom(document); renderSettings(); syncNative(); syncVolleyAdvance(); }

  // ---------------------------------------------------------------- challenge links
  function readHash() {
    var h = String(window.location.hash || '');
    var m = /^#c=(BB1-[^&]+)/.exec(h);
    if (m) {
      var code = decodeURIComponent(m[1]), v = B.verify(code);
      if (v.ok) challenge = { key: v.key, score: v.score, world: v.world, code: code };
      else toast(T('도전장 코드가 맞지 않아요'));
    }
    return h === '#daily' ? 'daily' : h === '#weekly' ? 'weekly' : null;
  }

  function syncNative() {
    $('pauseSound').textContent = T(d.sound ? '소리 켜짐' : '소리 꺼짐');
    $('pauseSound').setAttribute('aria-pressed', String(!!d.sound));
    $('pauseMotion').textContent = T(d.motion ? '효과 켜짐' : '효과 줄임');
    $('pauseMotion').setAttribute('aria-pressed', String(!!d.motion));
    var canFull = !CGM && document.documentElement && document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;   // CrazyGames has its own full screen button
    $('pauseFull').classList.toggle('hidden', !canFull);
    $('pauseFull').textContent = T(document.fullscreenElement ? '전체 화면 닫기' : '전체 화면');
    var desktop = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    $('nativePauseKeys').textContent = T(desktop ? '방향키로 조준 · Enter로 발사 · Esc로 메뉴' : '손가락을 끌어 조준하고 놓으면 발사해요');
    $('nativeControl').textContent = T(desktop && document.activeElement === $('btnSpeed') ? 'Enter로 배속 변경 · 방향키로 조준 복귀' : desktop ? '방향키로 조준 · Enter로 발사 · Esc로 메뉴' : '손가락을 끌어 조준하고 놓으면 발사해요');
    // CrazyGames: Esc also leaves its full screen, so the key hints name P (both keys still open the menu)
    if (CGM) [$('nativePauseKeys'), $('nativeControl')].concat(Array.prototype.slice.call(document.querySelectorAll ? document.querySelectorAll('.nativeKeys') : [])).forEach(function (e) {
      if (e && /Esc/.test(e.textContent)) e.textContent = e.textContent.replace('Esc', 'P');
    });
  }
  // ---------------------------------------------------------------- wiring
  function on(id, f) { var e = $(id); if (e) e.addEventListener('click', function (ev) { A.unlock(); f(ev); }); }
  on('pauseSound', function () { d.sound = !d.sound; save(); applySettings(); });
  on('pauseMotion', function () { d.motion = !d.motion; save(); applySettings(); });
  on('pauseFull', function () {
    try { var p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () { toast(T('전체 화면을 열 수 없어요')); }); } catch (e) { toast(T('전체 화면을 열 수 없어요')); }
  });
  document.addEventListener('fullscreenchange', syncNative);
  on('btnPlay', function () { if(!st)refreshFromDisk();if (d.run&&!isRetiredFree(d.run)) resume(); else startJourney(); });
  on('btnDaily', function () { start(B.allBricksKey(B.dailyKey(B.dayKey()))); });
  on('btnAskKeep', askKeep);
  on('btnAskEnd', askGo);
  on('btnAskBack', askBack);
  on('btnMap', function () { renderMap(); show('map'); });
  on('btnShop', function () { shopReturn='title';renderShop(); show('shop'); });
  on('btnResShop', function () { if(!resultGrowth||!resultGrowth.jr||practice||storageState)return;shopReturn='result';renderShop();show('shop'); });
  on('btnCodex', function () { renderCodex(); show('codex'); });
  on('langKo', function () { setLang('ko'); });
  on('langEn', function () { setLang('en'); });
  on('btnVerify', function () { $('verifyOut').textContent = ''; $('btnTryIt').classList.add('hidden'); show('verify'); });
  on('btnSettings', function () { renderSettings(); show('settings'); });
  function pauseRun() {
    if (!st || st.over || paused) return;
    paused = true; cancelAim(); $('toast').classList.add('hidden'); persist(); syncNative();
    var j = st && st.chain && st.journeyRun;
    $('pauseNote').textContent = trialRun?words('이 시험판만 따로 저장돼요. 본 원정과 보상은 그대로예요.','Only this trial is saved here. Your expedition and rewards are unchanged.'):j ? T('판은 그대로 저장돼요. 여기서 마치면 다음 도전은 스테이지 1부터예요.') : T('판은 그대로 저장돼요. 언제든 이어서 하면 돼요.');
    $('btnGiveUp').textContent = trialRun?words('시험판 마치기 (보상 없음)','End trial (no rewards)'):j ? T('여기서 마치기 (다음엔 1부터)') : T('여기서 마치고 보상 받기');
    syncVolleyAdvance(); show('pause');
  }
  on('btnPause', pauseRun);
  on('btnResume', function () { if (!st || !paused) return; paused = false; flightLast = null; syncVolleyAdvance(); show('play'); if (st.phase === 'pick') showPick(); });
  on('btnHome', function () { paused = true; persist(); st = null; practice=false;show('title'); });
  on('btnGiveUp', function () { paused = false; quit(); });
  $('btnSpeed').addEventListener('focus', syncNative);
  $('btnSpeed').addEventListener('blur', syncNative);
  on('btnSpeed', function (ev) {
    if (ev && ev.detail && $('btnSpeed').blur) $('btnSpeed').blur();
    d.speed = d.speed >= 3 ? 1 : d.speed + 1; save(); applySettings();
  });
  on('btnAdvance', advanceVolley);
  on('btnMelt', endMelt);
  on('btnReroll', function () { reroll(); });
  on('gift', function () { takeGift(); });
  on('btnRetry', function () { if (st && st.stageNo && !st.chain) start(st.key); });
  on('btnRun', function () { startJourney(); });
  on('btnAgain', function () {
    if(practice&&st){startPractice(st.key,false,trialRun);return;}
    if (st && st.chain && st.journeyRun) { startJourney(); return; }
    if (st && st.stageNo) { startJourney(); return; }     // an old single-stage save leads into the journey
    if (st && (st.mode === 'daily' || st.mode === 'weekly')) start(st.key); else if (challenge && st && st.key === challenge.key) start(st.key); else startFree(); });
  on('btnTrial',function(){var local=readTrial();if(local&&local.data.practiceRun)startPractice('',true,true);else startPractice(B.allBricksKey(B.trialKey(2)),false,true);});
  on('btnTrialAgain',function(ev){startPractice(B.allBricksKey(B.trialKey(+ev.currentTarget.getAttribute('data-trial-stage'))),false,true);});
  on('btnPracticeAgain',function(){if(st&&st.over)startPractice(st.key);});
  on('btnPractice',function(){if(d.practiceRun)startPractice('',true);else if(d.practiceLast)startPractice(d.practiceLast);else toast(words('한 판을 마친 뒤 같은 판을 연습할 수 있어요.','Finish a board to practise the same layout.'));});
  on('btnMenu', function () { st = null; practice=false;show('title'); });
  on('btnTutOk', function () { show(st ? 'play' : 'title'); });
  on('btnTut', function () { show('tut'); });
  on('btnShare', function () {
    if (!st) return; var code = B.shareCode(st); if (!code) return;
    var base = String(window.location.href || '').split('#')[0];
    var text = T('통통 원정대 {where} {score}점. 같은 판으로 이겨 볼래요?', { where: st.stageNo ? T('스테이지 {n}', { n: fmt(st.stageNo) }) : T(B.WORLDS[st.world].name), score: fmt(st.score) }) + '\n' + (CGM ? code + '\n' + words('설정 › 기록 확인에 붙여 넣으면 같은 판을 해요', 'Paste it in Settings › Check a record to play the same board') : base + '#c=' + code);
    $('shareMsg').textContent = text;
    try { navigator.clipboard.writeText(text).then(function () { toast(T('복사했어요')); }, function () { /* show the text instead */ }); } catch (e) { /* show the text instead */ }
  });
  on('btnDoVerify', function () {
    var v = B.verify($('verifyIn').value);
    if (v.ok) { $('verifyOut').textContent = T('맞아요. {where}, {score}점이에요.', { where: v.stageNo ? T('스테이지 {n}', { n: fmt(v.stageNo) }) + (v.stars ? ' ' + '★'.repeat(v.stars) : '') : T(B.WORLDS[v.world].name) + ' ' + v.stages + '/' + v.state.waves, score: fmt(v.score) }); challenge = { key: v.key, score: v.score, world: v.world }; $('btnTryIt').classList.toggle('hidden',retiredKey(v.key));if(retiredKey(v.key))$('verifyOut').textContent+=' '+retiredNote(); }
    else $('verifyOut').textContent = v.err === 'code' ? T('코드 모양이 맞지 않아요.') : v.err === 'moves' ? T('이 코드대로 다시 해 볼 수 없어요.') : T('다시 해 보니 {n}점이에요. 적힌 점수와 달라요.', { n: fmt(v.score) });
  });
  on('btnTryIt', function () { if (challenge) start(challenge.key); });
  on('btnBackup', function () {
    var text = S.makeBackup(function (k) { return store ? store.getItem(k) : null; });
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'bounce-brigade-backup.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      $('backupMsg').textContent = T('백업 파일을 내려받았어요.');
    } catch (e) { $('backupMsg').textContent = T('이 화면에서는 내려받을 수 없어요.'); }
  });
  on('btnRestore', function () { $('restoreFile').click(); });
  var rf = $('restoreFile');
  if (rf) rf.addEventListener('change', function () {
    var f = rf.files && rf.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var b = S.readBackup(r.result);
      if (!b.ok) { $('backupMsg').textContent = T('읽을 수 없는 파일이에요.'); return; }
      try {
        if (!store) throw new Error('storage unavailable');
        if(!unchangedStorage()){saveWarning();return;}
        if(isRetiredFree(d.run)&&store.getItem(S.RETIRED_KEY)===null&&b.entries[S.RETIRED_KEY]!=null&&b.entries[S.RETIRED_KEY]!==knownRaw)throw Error('retired archive conflict');
        if(b.entries[S.RETIRED_KEY]!=null){var retiredRaw=store.getItem(S.RETIRED_KEY);if(retiredRaw!==null&&retiredRaw!==b.entries[S.RETIRED_KEY])throw Error('retired archive conflict');}
        if(!archiveRetiredFree())return;
        if(b.entries[S.RETIRED_KEY]!=null){store.setItem(S.RETIRED_KEY,b.entries[S.RETIRED_KEY]);if(store.getItem(S.RETIRED_KEY)!==b.entries[S.RETIRED_KEY])throw Error('retired archive unavailable');}
        store.setItem(S.KEY,b.entries[S.KEY]);
      } catch (e) { $('backupMsg').textContent = T('저장할 수 없어요. 현재 진행은 바뀌지 않았어요.'); return; }
      d = load(); applySettings(); $('backupMsg').textContent = T('불러왔어요.');
    };
    r.onerror = function () { $('backupMsg').textContent = T('파일을 읽지 못했어요. 다시 선택해 주세요.'); };
    r.onloadend = function () { rf.value = ''; };
    r.readAsText(f);
  });
  ['setSound', 'setVib', 'setMotion', 'setHpNums', 'setHpMarks', 'setPraise'].forEach(function (id) {
    var e = $(id); if (!e) return;
    e.addEventListener('change', function () { d.sound = $('setSound').checked; d.vib = $('setVib').checked; d.motion = $('setMotion').checked; d.hpNums = $('setHpNums').checked; d.hpMarks = $('setHpMarks').checked; d.praise = $('setPraise').checked; save(); applySettings(); });
  });
  if ($('setMusic')) $('setMusic').addEventListener('change', function () { if (!MUSIC) return; if (MUSIC.set($('setMusic').checked) && !d.sound) { d.sound = true; $('setSound').checked = true; save(); applySettings(); } });
  // clicks inside lists
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var b = t.closest('[data-back]'); if (b) { if(screenId==='shop'&&shopReturn==='result'&&resultGrowth){shopReturn='title';paintResultGrowth(resultGrowth.jr,resultGrowth.hasNext,resultGrowth.earned);show('result');$('btnResShop').focus && $('btnResShop').focus({preventScroll:true});}else show('title'); return; }
    b = t.closest('[data-swap]'); if (b) { S.swapMission(d, +b.getAttribute('data-swap')); save(); renderTitle(); return; }
    b = t.closest('[data-pick]'); if (b) { pick(+b.getAttribute('data-pick')); return; }
    b = t.closest('[data-world]'); if (b) { var w = b.getAttribute('data-world'); if (S.worldOpen(d, w)) { d.world = w; save(); renderMap(); } return; }
    b = t.closest('[data-stage]'); if (b) { startStage(+b.getAttribute('data-stage')); return; }
    b = t.closest('[data-star]'); if (b) { var ps = b.getAttribute('data-star').split(':'); if (S.worldOpen(d, ps[0])) { d.world = ps[0]; d.starSel[ps[0]] = +ps[1]; save(); renderMap(); } return; }
    b = t.closest('[data-theme]'); if (b) { var th = b.getAttribute('data-theme'); if (S.unlocked(d, th, 'theme')) { d.theme = th; save(); applySettings(); renderMap(); } return; }
    b = t.closest('[data-jbuy]'); if (b) { var jid = b.getAttribute('data-jbuy'); if (S.jBuy(d, jid)) { save(); renderShop(); toast(T(S.JTRACKS[jid].name) + ' Lv ' + fmt(d.jshop[jid]) + '!'); } return; }
    b = t.closest('#btnChallenge'); if (b && challenge) { start(challenge.key); return; }
    b = t.closest('#btnWeek'); if (b) { A.unlock(); start(B.allBricksKey(B.weeklyKey(B.dayKey()))); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) padClear(); if (document.hidden && st && !st.over && $('play').classList.contains('on')) { pauseRun(); } });
  if (window.addEventListener) { window.addEventListener('blur', function () { cancelAim(); padClear(); }); window.addEventListener('focus', padClear); }
  if (window.addEventListener) window.addEventListener('gamepaddisconnected', function (event) { if (event.gamepad && padId === event.gamepad.index + ':' + event.gamepad.id) losePad(); });
  window.addEventListener && window.addEventListener('resize', function () { if (CGM) cgLayout(); if (st) sizeArena(); });
  if(typeof ResizeObserver==='function'){var arenaSlot=$('arenaWrap');if(arenaSlot)new ResizeObserver(function(){if(st&&window.innerWidth<760)sizeArena();}).observe(arenaSlot);}

  var menuMarks = { btnMap:'M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2zM9 3v16M15 5v16', btnShop:'M3 9h18l-2-6H5zM5 9v12h14V9M9 21v-7h6v7', btnDaily:'M4 5h16v16H4zM4 10h16M8 2v6M16 2v6M8 14h3v3H8z', btnCodex:'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3zM12 6v16', btnSettings:'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6' };
  Object.keys(menuMarks).forEach(function (id) { var target = $(id), slot = target.querySelector && target.querySelector('.ic'); if (slot) slot.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' + menuMarks[id] + '"/></svg>'; });
  L.applyDom(document);
  syncGameboxNav(L.lang() === 'ko');
  if (CGM) { ADS.hooks({ pause: function () { A.hold(true); }, resume: function () { A.hold(false); } }); cgLayout(); }
  else ADS.init({ pause: function () { A.hold(true); }, resume: function () { A.hold(false); } });
  if (MUSIC) { MUSIC.sound(d.sound); MUSIC.start('bounce'); }
  applySettings();
  bindArena();
  var go = readHash();
  show('title');
  if (go === 'daily') start(B.allBricksKey(B.dailyKey(B.dayKey())));
  else if (go === 'weekly') start(B.allBricksKey(B.weeklyKey(B.dayKey())));
  if (window.requestAnimationFrame) window.requestAnimationFrame(tick);

  window.BBUI = {
    start: start, startFree: startFree, resume: resume, state: function () { return st; }, data: function () { return d; },
    note: function (m) { toast(m); }, startStage: startStage, startJourney: startJourney, aim: aimNow, pick: pick, showPick: showPick, reroll: reroll, melt: endMelt, pass: passStage, quit: quit, finish: finish, tick: tick, show: show,
    gift: { show: showGift, take: takeGift, tick: giftTick, state: function () { return gift; } }
  };
  if (CGM) window.BBUI.cg = { offerFor: cgOfferFor, result: cgResult, breakOk: cgBreakOk, watch: cgWatch, state: function () { return cg; }, contUsed: cgContUsed };
})();
