/* 모닥불 지킴이 — screens, input, the game loop. */
(function (root) {
  'use strict';
  var EK = root.EK, EKS = root.EKS, EKR = root.EKR, EKA = root.EKA, doc = root.document;
  var $ = function (id) { return doc.getElementById(id); };
  var LS = null; try { LS = root.localStorage; } catch (e) { }
  function load() { var raw = null; try { raw = LS && LS.getItem(EKS.KEY); } catch (e) { } return EKS.migrate(raw); }
  var d = load();
  function save() { try { LS && LS.setItem(EKS.KEY, JSON.stringify(d)); } catch (e) { } }
  var raf = root.requestAnimationFrame ? root.requestAnimationFrame.bind(root) : function (f) { return root.setTimeout(function () { f(Date.now()); }, 16); };
  var STEP = 1000 / EK.TPS;
  var st = null, paused = false, acc = 0, lastT = 0, looping = false, challenge = null, offerOpen = false, resultShown = false, lastSave = 0, picksShown = -1, vibAt = 0, autoToastShown = false;
  var ui = { stage: EKS.journeyNext(d).stage, hero: EKS.journeyNext(d).hero, heat: 0, ch: 0, hud: {} };

  var ICON = {
    bolt: ['빛', '#ffe58a'], orbit: ['등', '#ffc77a'], nova: ['폭', '#ff9a5a'], chain: ['번', '#a9d8ff'], frost: ['서', '#cfeaff'], mortar: ['돌', '#d9c3a0'], thorn: ['가', '#a8cf6a'],
    armor: ['갑', '#b8c2d0'], haste: ['손', '#9fe3c9'], might: ['예', '#ff9f9f'], wisdom: ['깨', '#c9b8ff'], regen: ['숨', '#ffb8d0'], luck: ['운', '#ffe08a'], area: ['넓', '#ffd2a0'], hunter: ['사', '#ffd34d'],
    heal: ['차', '#f0c0a0'], coins: ['금', '#ffd34d']
  };
  function icon(id) { var c = ICON[id] || (EK.RELICS[id] ? ['유', '#e8c46a'] : ['?', '#aaa']); return '<i class="ic" style="background:' + c[1] + '">' + c[0] + '</i>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function today() { var t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); }
  function josa(w, a, b) { var c = String(w).charCodeAt(String(w).length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b); }
  function rndSeed() { return Math.floor(Math.random() * 4294967295) >>> 0; }

  function show(id) { ['title', 'play'].forEach(function (s) { $(s).classList.toggle('on', s === id); }); }
  function openO(id) { $(id).classList.add('on'); }
  function closeO(id) { $(id).classList.remove('on'); }
  var toastT = 0;
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); root.clearTimeout(toastT); toastT = root.setTimeout(function () { t.classList.remove('on'); }, 2200); }
  var bannerT = 0;
  function banner(html, ms) { var b = $('banner'); b.innerHTML = html; b.classList.add('on'); root.clearTimeout(bannerT); bannerT = root.setTimeout(function () { b.classList.remove('on'); }, ms || 1400); }

  // ---------------------------------------------------------------- title
  // stage names: chapter name and its number, like "숲 가장자리 1-3"
  function stName(no) { var i = EK.stageInfo(no); return EK.STAGES[i.ch - 1].name + ' ' + EK.stageName(no) + (i.boss ? ' 보스' : ''); }
  function runName(o) { return o.mode === 'daily' ? '오늘의 모닥불' : stName(o.stage); }
  function starStr(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '★' : '<s>★</s>'; return s; }
  // nodes sit on a fixed winding path: four along the top, four back along the bottom, the boss at the end
  var NODE = [[11, 26], [35, 18], [61, 26], [86, 22], [82, 72], [57, 80], [32, 72], [12, 76]];
  function refreshTitle() {
    $('goldN').textContent = fmt(d.gold);
    $('clearLine').textContent = d.cleared ? '가장 멀리 ' + EK.stageName(d.cleared) + ' · ★ ' + EKS.starCount(d) + '/' + (EK.NSTAGES * 3) : '1-1부터 모닥불을 지키며 나아가요';
    var jn = EKS.journeyNext(d), runF = d.run && d.run.key.charAt(0) === 'F' && EK.parseKey(d.run.key);
    ui.stage = runF ? runF.stage : jn.stage;
    if (d.journey) ui.hero = d.journey.hero; else if (!EKS.heroOpen(d, ui.hero)) ui.hero = 'k';
    ui.heat = 0;
    var maxCh = Math.max(Math.ceil(ui.stage / EK.PER), Math.ceil(EKS.nextStage(d) / EK.PER));
    if (!ui.ch || ui.ch > maxCh) ui.ch = Math.ceil(ui.stage / EK.PER);
    var ch = ui.ch, chd = EK.STAGES[ch - 1], first = (ch - 1) * EK.PER;
    $('chName').textContent = ch + '장 · ' + chd.name;
    $('chStars').textContent = '★ ' + EKS.starCount(d, ch) + '/' + (EK.PER * 3) + ' · 보스 ' + EK.BOSSES[chd.boss].name;
    $('chPrev').disabled = ch <= 1; $('chNext').disabled = ch >= maxCh;
    var path = '', lit = '';
    NODE.forEach(function (p, i) {
      if (!i) return;
      var q = NODE[i - 1], seg = 'M' + q[0] + ' ' + q[1] + 'L' + p[0] + ' ' + p[1];
      if (d.cleared >= first + i) lit += seg; else path += seg;
    });
    var html = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '" stroke="#3a4a60" stroke-width="1.2" stroke-dasharray="2 2" fill="none" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + lit + '" stroke="#c9873e" stroke-width="2.4" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    var nxt = EKS.nextStage(d);
    for (var i = 1; i <= EK.PER; i++) {
      var no = first + i, open = EKS.stageOpen(d, no), stars = d.stars[no] | 0, boss = i === EK.PER;
      var cls = 'node' + (boss ? ' boss' : '') + (stars ? ' done' : '') + (open ? '' : ' lock') + (no === ui.stage ? ' next sel' : '');
      html += '<button class="' + cls + '" data-stage="' + no + '" style="left:' + NODE[i - 1][0] + '%;top:' + NODE[i - 1][1] + '%" aria-label="' + esc(stName(no)) + (open ? ', 별 ' + stars + '개' : ', 잠김') + '">' +
        (boss ? '<b>' + (open ? '♛' : '·') + '</b>' : ch + '-' + i) + (open ? '<em>' + starStr(stars) + '</em>' : '') + '</button>';
    }
    $('stageMap').innerHTML = html;
    var info = EK.stageInfo(ui.stage), b = d.best[ui.stage];
    $('stageBest').textContent = d.journey ? (d.journeys + '번째 여정 · 지금 ' + EK.stageName(ui.stage) + (d.journey.carry ? ' · 레벨 ' + EK.parseCarry(d.journey.carry).lv : '')) :
      (d.journeys ? '지난 여정 ' + (d.lastJourney ? EK.stageName(d.lastJourney) + '까지' : '1-1에서 멈춤') + (d.journeyBest ? ' · 가장 멀리 ' + EK.stageName(d.journeyBest) : '') : '불이 꺼지면 1-1부터 다시 가요. 야영지와 별은 남아요.');
    $('heroList').innerHTML = EK.HERO_IDS.map(function (id) {
      var h = EK.HEROES[id], open = EKS.heroOpen(d, id);
      return '<button class="chip' + (id === ui.hero ? ' on' : '') + (open ? '' : ' lock') + '" data-hero="' + id + '">' + esc(h.name) + '</button>';
    }).join('');
    var hh = EK.HEROES[ui.hero]; $('heroDesc').textContent = hh.d;
    var run = d.run && EK.parseKey(d.run.key);
    $('btnPlay').textContent = run && (run.mode === 'free' || !d.journey) ? '이어 하기 · ' + runName(run) : d.journey ? '여정 이어 가기 · ' + EK.stageName(ui.stage) + (info.boss ? ' 보스' : '') : '새 여정 · 1-1';
    $('btnNew').textContent = ui.newArm ? '한 번 더 누르면 1-1부터 다시 가요' : '처음부터 새 여정';
    $('btnNew').classList.toggle('hidden', !d.journey);
    var td = today(), dk = EK.dailyKey(td), dp = EK.parseKey(dk), dr = d.daily[String(td)];
    $('dailyInfo').textContent = dr ? '오늘 최고 ' + fmt(dr.score) + '점 · ' + dr.tries + '번 함' : EK.STAGES[dp.ch - 1].name + ' · ' + EK.HEROES[dp.hero].name;
    $('campDot').classList.toggle('hidden', !EKS.canBuyAny(d));
    if (root.location && /\/games\//.test(root.location.pathname || '')) $('hubLink').innerHTML = '<a href="../">작은 게임 상자로 돌아가기</a>';
  }
  $('stageMap').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-stage]') : e.target; if (!t || !t.dataset.stage) return;
    var s = +t.dataset.stage, b = d.best[s], st0 = d.stars[s] | 0;
    toast(EKS.stageOpen(d, s) && st0 ? stName(s) + ' · 별 ' + st0 + '개' + (b ? ' · 최고 ' + fmt(b.score) + '점' : '') + ' · 여정은 차례대로 가요' : '여정에서 앞 스테이지를 지키면 갈 수 있어요');
  });
  $('chPrev').addEventListener('click', function () { if (ui.ch > 1) { ui.ch--; refreshTitle(); } });
  $('chNext').addEventListener('click', function () { ui.ch++; refreshTitle(); });
  $('heroList').addEventListener('click', function (e) { var t = e.target.closest ? e.target.closest('[data-hero]') : e.target; if (!t || !t.dataset.hero) return; var id = t.dataset.hero; if (d.journey && id !== d.journey.hero) { toast('지킴이는 새 여정을 시작할 때 고를 수 있어요'); return; } if (!EKS.heroOpen(d, id)) { toast(EK.HEROES[id].need + '장 보스를 물리치면 열려요'); return; } ui.hero = id; d.hero = id; save(); refreshTitle(); });

  // ---------------------------------------------------------------- runs
  // a free run is always the next stage of the journey; with no journey going, a new one starts at 1-1
  function journeyRun() {
    if (!d.journey) EKS.startJourney(d, ui.hero);
    var j = EKS.journeyNext(d); ui.stage = j.stage; ui.hero = j.hero; save();
    startRun(EK.freeKey(rndSeed(), j.stage, 0, j.hero, j.camp), null, j.carry);
  }
  function beginPlay() {
    show('play'); fit(); EKR.setStage(st.stageN); paused = false; acc = 0; offerOpen = false; resultShown = false; picksShown = -1; ui.hud = {};
    closeO('pause'); closeO('result'); closeO('offer');
    lastT = 0; if (!looping) { looping = true; raf(loop); }
    saveRun();
  }
  function startRun(key, ch, carry) {
    EKA.unlock();
    challenge = ch || null; st = EK.newRun(key, carry || null);
    if (!d.tut) { openO('tut'); }
    beginPlay();
    banner(esc(st.mode === 'daily' ? '오늘의 모닥불' : stName(st.stageNo)) + '<small>' + esc(EK.HEROES[st.heroId].name) + (st.carry ? ' · 레벨 ' + st.lv + ' · 모닥불 ' + Math.round(100 * st.hp / st.maxHp) + '%' : '') + '</small>', 1600);
  }
  function resumeRun() {
    var r = null; if ((d.run.rs || 1) === EK.RULESET) { try { r = EK.replay(d.run.key, d.run.log, d.run.t, false, d.run.carry || null); } catch (e) { r = null; } }
    if (!r || r.bad || r.st.over) { d.run = null; save(); toast('이어 할 판을 찾지 못해 새로 시작해요'); refreshTitle(); return false; }
    challenge = d.run.ch != null ? { score: d.run.ch } : null;
    st = r.st; EKA.unlock(); beginPlay(); banner('이어서 해요', 1200); return true;
  }
  function saveRun() {
    if (!st || st.over) return;
    d.run = { key: st.key, log: st.log.join(','), t: st.t, ch: challenge ? challenge.score : null, rs: EK.RULESET, carry: st.carry || null }; save(); lastSave = Date.now();
  }
  $('btnPlay').addEventListener('click', function () {
    ui.newArm = false;
    if (d.run && (d.run.key.charAt(0) === 'F' || !d.journey)) { if (resumeRun()) return; }
    journeyRun();
  });
  // ending a journey on purpose takes two taps, so a stray tap never throws one away
  $('btnNew').addEventListener('click', function () {
    if (!ui.newArm) { ui.newArm = true; refreshTitle(); root.setTimeout(function () { if (ui.newArm) { ui.newArm = false; refreshTitle(); } }, 3500); return; }
    ui.newArm = false; EKS.endJourney(d); save(); refreshTitle(); toast('새 여정이에요. 1-1부터 가요');
  });
  $('btnDaily').addEventListener('click', function () { if (d.run && /^D/.test(d.run.key) && d.run.key === EK.dailyKey(today())) { if (resumeRun()) return; } startRun(EK.dailyKey(today())); });

  // ---------------------------------------------------------------- loop
  function syncAuto() { if (st && !st.over && st.phase !== 'offer' && st.autoFlare !== !!d.autoFlare) EK.setAuto(st, !!d.autoFlare); }
  function loop(now) {
    if (!$('play').classList.contains('on') || !st) { looping = false; return; }
    raf(loop);
    if (!lastT) lastT = now;
    var dt = Math.min(100, now - lastT); lastT = now;
    var live = !paused && !offerOpen && !$('tut').classList.contains('on') && st.phase !== 'offer' && !st.over;
    if (live) {
      syncAuto();
      acc += dt * (d.speed || 1);
      var n = 0;
      while (acc >= STEP && n < 12) { EK.step(st); acc -= STEP; n++; if (st.phase === 'offer' || st.over) { acc = 0; break; } }
      if (acc > STEP * 4) acc = 0;
    }
    handleEv();
    EKR.frame(st, live ? acc / STEP : 1, now, { nums: d.nums, paused: !live });
    hud();
    if (st.phase === 'offer' && !offerOpen) showOffer();
    if (st.over && !resultShown) endRun();
    if (live && Date.now() - lastSave > 5000) saveRun();
  }
  function handleEv() {
    var bossName = null;
    for (var i = 0; i < st.ev.length; i++) {
      var e = st.ev[i];
      switch (e.k) {
        case 'wave':
          if (e.boss) { bossName = EK.BOSSES[st.stage.boss].name; banner('마지막 웨이브<small>' + esc(josa(bossName, '이', '가')) + ' 다가와요</small>', 2000); }
          else banner('웨이브 ' + e.w + (e.w === st.eliteW ? '<small>빛나는 강한 적이 섞여 와요</small>' : ''), 1200);
          EKA.wave(e.boss); saveRun(); break;
        case 'clear': EKA.clear(); break;
        case 'hit': EKA.hit(e.crit); break;
        case 'die': EKA.kill(); break;
        case 'coin': EKA.coin(); break;
        case 'lvl': EKA.lvl(); break;
        case 'nova': EKA.nova(); break;
        case 'flareWarn': EKA.flare(); break;
        case 'syn': EKA.syn(); var s = synDef(e.id); if (s) toast('짝 효과: ' + s.name + ' · ' + s.d); break;
        case 'hurt': EKA.hurt(); if (d.vib && root.navigator && root.navigator.vibrate && Date.now() - vibAt > 400) { vibAt = Date.now(); try { root.navigator.vibrate(12); } catch (x) { } } break;
        case 'revive': EKA.revive(); banner('모닥불이 다시 타올랐어요<small>한 번 더 지킬 수 있어요</small>', 1800); break;
        case 'guard': EKA.lvl(); break;
        case 'log': EKA.pick(); break;
        case 'chest': toast('보물 상자! 웨이브가 끝나면 유물을 골라요'); break;
        case 'chill': banner('<small>찬 바람에 기술이 잠깐 느려져요</small>', 1200); break;
        case 'win': EKA.win(); break;
        case 'lose': EKA.lose(); break;
      }
    }
  }
  function synDef(id) { for (var i = 0; i < EK.SYN.length; i++) if (EK.SYN[i].id === id) return EK.SYN[i]; return null; }
  function setW(el, key, v) { if (ui.hud[key] !== v) { ui.hud[key] = v; el.style.width = v; } }
  function setT(el, key, v) { if (ui.hud[key] !== v) { ui.hud[key] = v; el.textContent = v; } }
  function hud() {
    setT($('hWave'), 'w', st.wave ? '웨이브 ' + st.wave + '/' + st.waves : '준비');
    setT($('hStage'), 's', st.mode === 'daily' ? '오늘의 모닥불' : stName(st.stageNo));
    setW($('hHp'), 'hp', Math.max(0, 100 * st.hp / st.maxHp).toFixed(1) + '%');
    setT($('hHpT'), 'hpt', '모닥불 ' + Math.ceil(Math.max(0, st.hp)) + ' / ' + st.maxHp);
    setW($('hXp'), 'xp', (100 * st.xp / EK.needXp(st.lv)).toFixed(1) + '%');
    setT($('hGold'), 'g', fmt(st.gold));
    var bb = st.boss && st.boss.hp > 0;
    if (ui.hud.boss !== bb) { ui.hud.boss = bb; $('bossBar').classList.toggle('hidden', !bb); }
    if (bb) { setT($('bossName'), 'bn', st.boss.def.name); setW($('bossHp'), 'bh', (100 * st.boss.hp / st.boss.max).toFixed(1) + '%'); }
    var fr = 1 - st.flareCd / (st.flareCdMax || 1);
    setW($('flareFill'), 'ff', (100 * Math.max(0, Math.min(1, fr))).toFixed(0) + '%');
    var rd = EK.canFlare(st) || (st.autoFlare && st.flareCd <= 0); if (ui.hud.fr !== rd) { ui.hud.fr = rd; $('btnFlare').classList.toggle('ready', rd); }
    setW($('logFill'), 'lf', (100 * Math.max(0, Math.min(1, 1 - st.logCd / EK.LOGCD))).toFixed(0) + '%');
    var lr = st.phase === 'fight' && st.logCd <= 0; if (ui.hud.lr !== lr) { ui.hud.lr = lr; $('btnLog').classList.toggle('ready', lr); }
    setT($('btnAuto'), 'au', d.autoFlare ? '자동 켜짐' : '자동 꺼짐');
    setT($('btnSpeed'), 'sp', (d.speed || 1) + '×');
    if (picksShown !== st.picks.length) { picksShown = st.picks.length; renderSkills(); }
  }
  function renderSkills() {
    var synSk = {}; Object.keys(st.syn).forEach(function (id) { var s = synDef(id); synSk[s.a] = synSk[s.b] = 1; });
    $('skillRow').innerHTML = st.order.map(function (id) { return '<span class="sk' + (synSk[id] ? ' syn' : '') + '">' + icon(id) + esc(EK.SK[id].name) + ' ' + st.skills[id] + '</span>'; }).join('') +
      st.relics.map(function (id) { return '<span class="sk">' + icon(id) + esc(EK.RELICS[id].name) + '</span>'; }).join('');
  }
  // the canvas fills the play screen; the renderer fits the field inside it
  function fit() { if (!$('play').classList.contains('on')) return; EKR.resize(); }
  root.addEventListener && root.addEventListener('resize', fit);
  root.addEventListener && root.addEventListener('orientationchange', function () { root.setTimeout(fit, 250); });

  // ---------------------------------------------------------------- one tap sends the keeper there (no holding, no dragging)
  function tapField(clientX, clientY) {
    if (!st || paused || st.over || st.phase === 'offer') return;
    var p = EKR.toField(clientX, clientY);
    p.x = Math.max(0, Math.min(EK.W, p.x)); p.y = Math.max(0, Math.min(EK.H, p.y));
    if (EK.go(st, p.x, p.y)) EKR.ping(p.x, p.y);
    EKA.unlock();
  }
  var cvEl = $('cv');
  if (root.PointerEvent) cvEl.addEventListener('pointerdown', function (e) { if (e.isPrimary === false) return; e.preventDefault && e.preventDefault(); tapField(e.clientX, e.clientY); });
  else cvEl.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; e.preventDefault(); tapField(t.clientX, t.clientY); }, { passive: false });
  root.addEventListener && root.addEventListener('keydown', function (e) {
    if (!st || !$('play').classList.contains('on')) return;
    if (e.key === ' ' || e.key === 'f' || e.key === 'F' || e.key === 'Enter') { doFlareBtn(); e.preventDefault && e.preventDefault(); }
    else if (e.key === 'l' || e.key === 'L' || e.key === 'e' || e.key === 'E') doLogBtn();
    else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pauseGame();
  });
  function doFlareBtn() {
    if (!st || paused || st.over) return;
    if (st.autoFlare) { toast('자동이 켜져 있어서 불꽃이 알아서 터져요'); return; }
    if (!EK.canFlare(st)) { if (st.phase === 'fight') toast('불꽃이 다시 모이는 중이에요'); return; }
    EK.flare(st);
  }
  function doLogBtn() {
    if (!st || paused || st.over) return;
    if (st.autoFlare) { toast('자동이 켜져 있어서 장작도 알아서 넣어요'); return; }
    if (st.phase !== 'fight') return;
    if (st.logCd > 0) { toast('장작을 말리는 중이에요'); return; }
    if (st.hp >= st.maxHp) { toast('모닥불이 이미 활활 타요'); return; }
    EK.addLog(st);
  }
  $('btnFlare').addEventListener('click', doFlareBtn);
  $('btnLog').addEventListener('click', doLogBtn);
  $('btnAuto').addEventListener('click', function () { d.autoFlare = !d.autoFlare; save(); syncAuto(); toast(d.autoFlare ? '불꽃과 장작을 알아서 써요' : '불꽃과 장작을 직접 눌러요'); });
  $('btnSpeed').addEventListener('click', function () { d.speed = d.speed === 2 ? 1 : 2; save(); });
  function pauseGame() {
    if (!st || st.over || paused) return; paused = true; saveRun(); EKA.pause(); $('pauseBuild').innerHTML = buildHtml();
    ui.quitArm = false; $('btnGiveUp').textContent = st.mode === 'free' && !challenge ? '여기서 여정 끝내기' : '이번 판 마치기';
    openO('pause');
  }
  $('btnPause').addEventListener('click', pauseGame);
  $('btnResume').addEventListener('click', function () { closeO('pause'); paused = false; lastT = 0; EKA.unlock(); });
  $('btnHome').addEventListener('click', function () { saveRun(); closeO('pause'); paused = false; st = null; show('title'); refreshTitle(); });
  $('btnGiveUp').addEventListener('click', function () {
    // ending a journey throws away the carried keeper, so it asks for a second tap
    if (st.mode === 'free' && !challenge && !ui.quitArm) { ui.quitArm = true; $('btnGiveUp').textContent = '한 번 더 누르면 여정이 끝나요 (1-1부터)'; return; }
    closeO('pause'); paused = false; EK.quit(st);
  });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) { if (st && !st.over && $('play').classList.contains('on')) { if (!offerOpen) pauseGame(); else saveRun(); } } });
  root.addEventListener && root.addEventListener('pagehide', function () { if (st && !st.over) saveRun(); });

  // ---------------------------------------------------------------- picking
  function showOffer() {
    offerOpen = true;
    var o = st.offer, relic = o.kind === 'relic', prep = st.wave === 0;
    $('offerTitle').textContent = relic ? '보물 상자를 열었어요' : prep ? '출발 준비' : '레벨이 올랐어요';
    $('offerSub').textContent = (relic ? '유물을 하나 고르세요. 이번 판 내내 함께해요.' : prep ? '앞 스테이지에서 익힌 기술을 골라요.' : '하나를 고르세요.') + (o.left > 0 ? ' 이어서 ' + o.left + '번 더 골라요.' : '');
    $('offerCards').innerHTML = o.ch.map(function (id, i) {
      if (EK.RELICS[id]) return '<button class="ocard relic" data-i="' + i + '">' + icon(id) + '<div><b>' + esc(EK.RELICS[id].name) + '</b><span class="lv">유물</span><p>' + esc(EK.RELICS[id].d) + '</p></div></button>';
      if (EK.FILLERS[id]) return '<button class="ocard" data-i="' + i + '">' + icon(id) + '<div><b>' + esc(EK.FILLERS[id].name) + '</b><p>' + esc(EK.FILLERS[id].d) + '</p></div></button>';
      var L = EK.lv(st, id), sk = EK.SK[id], hints = EK.synHint(st, id);
      return '<button class="ocard" data-i="' + i + '">' + icon(id) + '<div><b>' + esc(sk.name) + '</b><span class="lv">' + (L ? 'Lv ' + L + ' → ' + (L + 1) : '새 ' + (sk.kind === 'w' ? '공격' : '강화')) + '</span><p>' + esc(sk.d[L]) + '</p>' +
        hints.map(function (h) { return '<div class="hint' + (h.done ? ' done' : '') + '">' + (h.done ? '짝 효과 완성: ' + esc(h.name) : '짝: ' + esc(h.with) + '와 함께 ' + esc(h.name)) + '</div>'; }).join('') + '</div></button>';
    }).join('');
    $('rerollN').textContent = st.rerolls; $('btnReroll').disabled = st.rerolls <= 0; $('btnReroll').style.opacity = st.rerolls > 0 ? 1 : 0.45;
    $('buildBox').classList.add('hidden');
    openO('offer');
  }
  $('offerCards').addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-i]') : e.target; if (!t || t.dataset.i == null) return;
    doPick(+t.dataset.i);
  });
  function doPick(i) { if (!st || st.phase !== 'offer') return; if (EK.pick(st, i)) { EKA.pick(); closeO('offer'); offerOpen = false; picksShown = -1; saveRun(); handleEv(); } }
  $('btnReroll').addEventListener('click', function () { if (st && EK.reroll(st)) { offerOpen = false; showOffer(); saveRun(); } });
  $('btnBuild').addEventListener('click', function () { var b = $('buildBox'); b.innerHTML = buildHtml(); b.classList.toggle('hidden'); });
  function buildHtml() {
    if (!st) return '';
    var s = st.order.map(function (id) { return esc(EK.SK[id].name) + ' ' + st.skills[id]; }).join(' · ');
    var syn = Object.keys(st.syn).map(function (id) { return esc(synDef(id).name); }).join(', ');
    var rel = st.relics.map(function (id) { return esc(EK.RELICS[id].name); }).join(', ');
    return '<div>' + s + '</div>' + (syn ? '<div>짝 효과: ' + syn + '</div>' : '') + (rel ? '<div>유물: ' + rel + '</div>' : '') + '<div>모닥불 ' + Math.ceil(st.hp) + '/' + st.maxHp + ' · 다시 뽑기 ' + st.rerolls + ' · 다시 타오르기 ' + st.revives + '</div>';
  }

  // ---------------------------------------------------------------- result
  function endRun() {
    resultShown = true; offerOpen = false; closeO('offer');
    var sum = EK.summary(st), code = EK.shareCode(st), out = null, news = [];
    ui.lastCode = code;
    if (challenge) { sum.gold = 0; d.run = null; save(); }
    else { out = EKS.recordRun(d, sum, { code: code }); save(); ui.ch = 0; }
    var name = runName(sum);
    $('resTitle').textContent = sum.won ? '모닥불을 지켰어요' : sum.quit ? '여기까지 했어요' : '불이 꺼졌지만 괜찮아요';
    $('resSub').textContent = name + ' · ' + EK.HEROES[sum.hero].name + (sum.heat ? ' · 불길 ' + sum.heat : '');
    $('resScore').textContent = fmt(sum.score); $('resGold').textContent = '+' + fmt(sum.gold);
    $('resStats').innerHTML = '웨이브 ' + sum.wave + '/' + sum.waves + ' · 쓰러뜨린 적 ' + fmt(sum.kills) + ' · 레벨 ' + sum.lv + ' · ' + Math.floor(sum.secs / 60) + '분 ' + (sum.secs % 60) + '초<br>' +
      st.order.map(function (id) { return esc(EK.SK[id].name) + ' ' + st.skills[id]; }).join(' · ');
    if (challenge) news.push(sum.score > challenge.score ? '친구 기록 ' + fmt(challenge.score) + '점을 넘었어요!' : '친구 기록 ' + fmt(challenge.score) + '점까지 ' + fmt(challenge.score - sum.score) + '점 남았어요. 도전 판은 금화와 진행에 들어가지 않아요.');
    if (out) {
      if (out.chapterDone) news.push(out.chapterDone < EK.STAGES.length ? out.chapterDone + '장을 모두 지켰어요! ' + (out.chapterDone + 1) + '장 ' + josa(EK.STAGES[out.chapterDone].name, '이', '가') + ' 열렸어요.' : '40 스테이지를 모두 지켰어요! 별 3개를 모아 보세요.');
      if (out.starGold) news.push('새 별 ' + out.newStars + '개 · 금화 +' + out.starGold);
      out.newHeroes.forEach(function (h) { news.push('새 지킴이: ' + EK.HEROES[h].name + ' · ' + EK.HEROES[h].d); });
      if (out.newCodex.length) news.push('도감에 새로 올랐어요: ' + out.newCodex.slice(0, 6).join(', ') + (out.newCodex.length > 6 ? ' 외 ' + (out.newCodex.length - 6) : ''));
      if (sum.mode === 'daily' && out.dailyBest) news.push('오늘의 모닥불 최고 기록이에요.');
      if (sum.mode === 'free' && out.newBest && !out.newClear) news.push('이 스테이지 최고 기록이에요.');
      if (out.journeyDone) news.push('40 스테이지 여정을 끝까지 마쳤어요! 다음 여정도 1-1부터 시작해요.');
      else if (out.journeyEnd) news.push('이번 여정은 ' + (out.journeyReached ? EK.stageName(out.journeyReached) + '까지 지켰어요' : '1-1에서 멈췄어요') + (d.journeyBest > out.journeyReached ? ' (가장 멀리 간 여정은 ' + EK.stageName(d.journeyBest) + ')' : '') + '. 다음 여정은 1-1부터 가고, 야영지와 별은 그대로예요.');
      else if (out.journeyNext) news.push('레벨 ' + sum.lv + ', 기술과 유물을 그대로 들고 ' + EK.stageName(out.journeyNext) + '로 가요. 쉬는 동안 모닥불이 ' + Math.round(100 * EK.TUNE.rest) + '% 되살아나요.');
    }
    var near = '';
    if (!sum.won && !sum.quit) {
      var boss = st.enemies.filter(function (e) { return e.boss && e.hp > 0; })[0];
      if (boss) near = '보스 체력이 ' + Math.max(1, Math.round(100 * boss.hp / boss.max)) + '% 남았었어요. 거의 다 왔어요.';
      else if (sum.wave >= 1 && sum.waves - sum.wave <= 2) near = '마지막 웨이브까지 ' + (sum.waves - sum.wave) + '개 남았었어요.';
      var c = cheapestCamp(); if (c) near += (near ? ' ' : '') + '야영지에서 ' + josa(c.name, '을', '를') + ' 올릴 수 있어요.';
    }
    $('resNews').innerHTML = news.map(function (n) { return '<div>' + esc(n) + '</div>'; }).join('') + (near ? '<div class="near">' + esc(near) + '</div>' : '');
    $('resStars').innerHTML = sum.won ? '<div class="st">' + starStr(sum.stars) + '</div><p class="small">' +
      ['모닥불 지키기', '다시 타오르기를 쓰지 않기', '모닥불이 절반보다 적게 다치기'].map(function (t, i) { var got = i === 0 || (i === 1 ? !sum.fell : sum.low); return (got ? '✓ ' : '· ') + t; }).join('<br>') + '</p>' : '';
    // after a win there is always somewhere to go next
    ui.nextNo = sum.mode === 'free' && !challenge && d.journey ? d.journey.stage : 0;
    $('btnAgain').textContent = ui.nextNo ? '다음 스테이지 · ' + EK.stageName(ui.nextNo) + (EK.stageInfo(ui.nextNo).boss ? ' 보스' : '') : sum.mode === 'free' && !challenge ? '새 여정 · 1-1' : '다시 하기';
    $('btnRetry').classList.add('hidden');
    $('resCampDot').classList.toggle('hidden', !EKS.canBuyAny(d));
    $('btnShare').classList.toggle('hidden', sum.quit);
    $('shareMsg').textContent = '';
    openO('result');
  }
  function cheapestCamp() { var best = null, bc = 1e9; EK.CAMP.forEach(function (c) { var k = EKS.campCost(d, c.id); if (k && k <= d.gold && k < bc) { bc = k; best = c; } }); return best; }
  function again(next) {
    closeO('result');
    var p = EK.parseKey(st.key);
    if (challenge) startRun(st.key, challenge, st.carry);
    else if (p.mode === 'daily') startRun(st.key);
    else { ui.ch = 0; journeyRun(); }
  }
  $('btnAgain').addEventListener('click', function () { again(true); });
  $('btnRetry').addEventListener('click', function () { again(false); });
  $('btnResHome').addEventListener('click', function () { closeO('result'); st = null; challenge = null; show('title'); refreshTitle(); });
  $('btnResCamp').addEventListener('click', function () { renderCamp(); openO('camp'); });
  $('btnShare').addEventListener('click', function () {
    var base = root.location ? String(root.location.href).split('#')[0] : '', link = base + '#c=' + ui.lastCode;
    var msg = '모닥불 지킴이 ' + $('resSub').textContent + ' · ' + $('resScore').textContent + '점 · 같은 판으로 도전해 보세요: ' + link;
    var done = function () { $('shareMsg').textContent = '링크를 복사했어요. 친구가 열면 같은 판으로 도전하고 기록도 확인할 수 있어요. #c=' + ui.lastCode; };
    try { root.navigator.clipboard.writeText(msg).then(done, function () { $('shareMsg').textContent = msg; }); } catch (e) { $('shareMsg').textContent = msg; }
  });

  // ---------------------------------------------------------------- camp
  function renderCamp() {
    $('campGold').textContent = fmt(d.gold);
    $('campList').innerHTML = EK.CAMP.map(function (c) {
      var l = d.camp[c.id] | 0, k = EKS.campCost(d, c.id), pips = '';
      for (var i = 0; i < c.max; i++) pips += '<i class="' + (i < l ? 'on' : '') + '"></i>';
      return '<div class="item"><span></span><div><b>' + esc(c.name) + '</b><span class="pips">' + pips + '</span><p>' + esc(c.d) + '</p></div>' +
        (k ? '<button class="buy" data-buy="' + c.id + '"' + (d.gold < k ? ' disabled' : '') + '>' + k + ' 금화</button>' : '<span class="small">다 올렸어요</span>') + '</div>';
    }).join('');
  }
  $('campList').addEventListener('click', function (e) { var t = e.target; if (!t || !t.dataset || !t.dataset.buy) return; if (EKS.buyCamp(d, t.dataset.buy)) { save(); renderCamp(); toast('올렸어요: ' + t.parentNode.querySelector('b').textContent); } });
  $('btnCamp').addEventListener('click', function () { renderCamp(); openO('camp'); });
  $('btnCampClose').addEventListener('click', function () { closeO('camp'); refreshTitle(); $('resCampDot').classList.toggle('hidden', !EKS.canBuyAny(d)); });

  // ---------------------------------------------------------------- codex
  var codexTab = 'sk';
  function renderCodex() {
    var h = '';
    if (codexTab === 'sk') h = EK.SK_IDS.map(function (id) { var s = EK.SK[id], seen = d.codexK[id]; return '<div class="item' + (seen ? '' : ' off') + '">' + icon(id) + '<div><b>' + esc(s.name) + '</b> <span class="small">' + (s.kind === 'w' ? '공격' : '강화') + '</span><p>' + esc(s.d[0]) + '</p></div><span></span></div>'; }).join('');
    else if (codexTab === 'syn') h = EK.SYN.map(function (s) { var seen = d.codexS[s.id]; return '<div class="item' + (seen ? '' : ' off') + '">' + icon(s.a) + '<div><b>' + (seen ? esc(s.name) : '???') + '</b><p>' + esc(EK.SK[s.a].name) + ' + ' + esc(EK.SK[s.b].name) + ' (둘 다 Lv ' + EK.SYN_LV + ')' + (seen ? ' · ' + esc(s.d) : '') + '</p></div>' + icon(s.b) + '</div>'; }).join('');
    else if (codexTab === 'rel') h = EK.RELIC_IDS.map(function (id) { var seen = d.codexR[id], r = EK.RELICS[id]; return '<div class="item' + (seen ? '' : ' off') + '">' + icon(id) + '<div><b>' + (seen ? esc(r.name) : '???') + '</b><p>' + (seen ? esc(r.d) : '강한 적이 남긴 보물 상자에서 나와요') + '</p></div><span></span></div>'; }).join('');
    else {
      var all = Object.keys(EK.FOES).map(function (t) { return ['f:' + t, t, EK.FOES[t]]; }).concat(Object.keys(EK.BOSSES).map(function (t) { return ['b:' + t, t, EK.BOSSES[t]]; }));
      h = all.map(function (a) { var seen = d.codexF[a[0]]; return '<div class="item' + (seen ? '' : ' off') + '"><canvas width="72" height="72" data-foe="' + (seen ? a[1] : '') + '"></canvas><div><b>' + (seen ? esc(a[2].name) : '???') + '</b>' + (a[0][0] === 'b' ? ' <span class="small">보스</span>' : '') + '<p>' + (seen ? esc(a[2].d) : '아직 만나지 않았어요') + '</p></div><span></span></div>'; }).join('');
    }
    $('codexBody').innerHTML = h;
    if (codexTab === 'foe' && $('codexBody').querySelectorAll) Array.prototype.forEach.call($('codexBody').querySelectorAll('canvas[data-foe]'), function (c) { if (c.dataset.foe && c.getContext) EKR.foeIcon(c, c.dataset.foe); });
    Array.prototype.forEach.call($('codexTabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === codexTab); });
  }
  $('codexTabs').addEventListener('click', function (e) { var t = e.target; if (t && t.dataset && t.dataset.tab) { codexTab = t.dataset.tab; renderCodex(); } });
  $('btnCodex').addEventListener('click', function () { renderCodex(); openO('codex'); });
  $('btnCodexClose').addEventListener('click', function () { closeO('codex'); });

  // ---------------------------------------------------------------- settings, backup
  function bindOpt(id, key, after) { var el = $(id); el.checked = !!d[key]; el.addEventListener('change', function () { d[key] = !!el.checked; save(); if (after) after(); }); }
  bindOpt('optSound', 'sound', function () { EKA.set(d.sound); });
  bindOpt('optVib', 'vib'); bindOpt('optNums', 'nums'); bindOpt('optAuto', 'autoFlare');
  EKA.set(d.sound);
  $('btnSettings').addEventListener('click', function () {
    ['optSound', 'optVib', 'optNums', 'optAuto'].forEach(function (id) { $(id).checked = !!d[{ optSound: 'sound', optVib: 'vib', optNums: 'nums', optAuto: 'autoFlare' }[id]]; });
    $('statsLine').textContent = '지금까지 ' + d.runs + '판 · 지킨 판 ' + d.wins + ' · 쓰러뜨린 적 ' + fmt(d.kills) + ' · 모은 금화 ' + fmt(d.goldTotal);
    $('backupMsg').textContent = ''; openO('settings');
  });
  $('btnSetClose').addEventListener('click', function () { closeO('settings'); refreshTitle(); });
  $('btnTutAgain').addEventListener('click', function () { closeO('settings'); openO('tut'); });
  $('btnTutOk').addEventListener('click', function () { d.tut = true; save(); closeO('tut'); lastT = 0; EKA.unlock(); });
  $('btnExport').addEventListener('click', function () {
    var text = EKS.makeBackup(function (k) { try { return LS.getItem(k); } catch (e) { return null; } });
    try {
      var blob = new root.Blob([text], { type: 'application/json' }), a = doc.createElement('a');
      a.href = root.URL.createObjectURL(blob); a.download = 'ember-keeper-backup-' + today() + '.json'; doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
      $('backupMsg').textContent = '백업 파일을 저장했어요.';
    } catch (e) { $('backupMsg').textContent = '이 기기에서는 파일을 저장하지 못했어요.'; }
  });
  $('btnImport').addEventListener('click', function () { $('fileIn').click(); });
  $('fileIn').addEventListener('change', function () {
    var f = $('fileIn').files && $('fileIn').files[0]; if (!f) return;
    var fr = new root.FileReader();
    fr.onload = function () {
      var r = EKS.readBackup(fr.result);
      if (!r.ok) { $('backupMsg').textContent = '이 파일에서 모닥불 지킴이 기록을 찾지 못했어요.'; return; }
      try { Object.keys(r.entries).forEach(function (k) { LS.setItem(k, r.entries[k]); }); } catch (e) { }
      d = load(); ui.stage = EKS.journeyNext(d).stage; ui.hero = EKS.journeyNext(d).hero; ui.heat = 0; ui.ch = 0;
      $('backupMsg').textContent = '되살렸어요. 금화 ' + fmt(d.gold) + ', 스테이지 ' + d.cleared + '/' + EK.NSTAGES + '.';
      refreshTitle();
    };
    fr.readAsText(f);
  });

  // ---------------------------------------------------------------- verify + challenge links
  function verifyText(v) {
    if (!v.ok) return v.why === 'old' ? '예전 방식(가만히 서서 싸우던 때)의 기록이라 지금은 다시 돌려 볼 수 없어요.' : v.why === 'mismatch' ? '판을 다시 돌려 보니 점수가 달라요 (다시 돌린 점수 ' + fmt(v.score) + '점). 코드가 바뀌었을 수 있어요.' : v.why === 'replay' ? '이 코드로는 판을 끝까지 다시 돌릴 수 없어요.' : '기록 코드 모양이 아니에요.';
    return '맞는 기록이에요. ' + (v.mode === 'daily' ? '오늘의 모닥불(' + v.key.slice(1) + ')' : stName(v.stage)) + ' · ' + EK.HEROES[v.hero].name + ' · 웨이브 ' + v.wave + '/' + v.waves + ' · ' + fmt(v.score) + '점' + (v.won ? ' · 지켰어요' : '');
  }
  $('btnVerify').addEventListener('click', function () { $('verifyOut').textContent = ''; openO('verify'); });
  $('btnVerifyClose').addEventListener('click', function () { closeO('verify'); });
  $('btnVerifyGo').addEventListener('click', function () { var v = EK.verify($('verifyIn').value); $('verifyOut').textContent = verifyText(v); });
  function readHash() {
    var h = root.location ? String(root.location.hash || '') : '', m = /#c=(EK\d-[A-Za-z0-9_-]+)/.exec(h);
    if (!m) return;
    var v = EK.verify(m[1]), box = $('challengeBox');
    if (!v.ok) { box.innerHTML = '<b>친구 기록</b><p class="small">' + esc(verifyText(v)) + '</p>'; box.classList.remove('hidden'); return; }
    box.innerHTML = '<b>친구가 보낸 도전</b><p class="small">' + esc(verifyText(v)) + '</p><div class="row2"><button class="ghost" id="btnChGo">같은 판 도전</button><button class="ghost" id="btnChNo">닫기</button></div>';
    box.classList.remove('hidden');
    $('btnChGo') && $('btnChGo').addEventListener('click', function () { box.classList.add('hidden'); startRun(v.key, { score: v.score }, v.carry); });
    $('btnChNo') && $('btnChNo').addEventListener('click', function () { box.classList.add('hidden'); });
    ui.challengeV = v;
  }

  EKR.init($('cv'));
  refreshTitle();
  readHash();

  // a small handle for the automated smoke test
  root.EKUI = {
    state: function () { return st; }, data: function () { return d; },
    tick: function (n) { for (var i = 0; i < n && st && !st.over && st.phase !== 'offer'; i++) EK.step(st); handleEv(); if (st && st.phase === 'offer' && !offerOpen) showOffer(); if (st && st.over && !resultShown) endRun(); },
    pick: function (i) { doPick(i); }, reroll: function () { $('btnReroll').click(); },
    startChallenge: function () { if (ui.challengeV) startRun(ui.challengeV.key, { score: ui.challengeV.score }, ui.challengeV.carry); }
  };
})(typeof window !== 'undefined' ? window : this);
