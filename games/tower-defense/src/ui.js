/* 등불 정원 — UI, input, game loop, save. */
(function (root) {
  'use strict';
  var LG = root.LG, LGR = root.LGR, SND = root.LGA, LGS = root.LGS;
  var doc = root.document;
  var $ = function (id) { return doc.getElementById(id); };
  var KEY = LGS.KEY, RUN_KEY = LGS.RUN_KEY;

  // ------------------------------------------------------------ storage
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function lsDel(k) { try { root.localStorage.removeItem(k); } catch (e) { /* */ } }
  var prog = loadProg();
  function loadProg() {
    var raw = lsGet(KEY), d = LGS.migrate(raw);
    // screen shake starts off for people who asked their device for less motion
    if (!/"shake"/.test(raw || '')) { try { if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) d.shake = false; } catch (e) { /* */ } }
    return d;
  }
  var persistAsked = false;
  function saveProg() {
    lsSet(KEY, JSON.stringify(LGS.trimDaily(prog)));
    // ask the browser not to clear this site's storage on its own (standard API; may be ignored)
    if (!persistAsked) { persistAsked = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* */ } }
  }
  function unlockedTowers() {
    var u = ['spark', 'mortar'];
    LG.MAPS.forEach(function (m, i) { if (prog.cleared[i] && m.unlock) u.push(m.unlock); });
    return LG.TOWER_ORDER.filter(function (t) { return u.indexOf(t) >= 0; });
  }
  function mapOpen(i) { return i === 0 || !!prog.cleared[i - 1]; }

  // ------------------------------------------------------------ helpers
  var toastT = 0;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }
  function show(id) {
    ['title', 'maps', 'guide', 'game'].forEach(function (s) { $(s).classList.toggle('on', s === id); });
    if (id === 'title') drawTitle();
  }
  function bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function sfx(n, a) { SND.play(n, a); }
  function setSoundIcons() {
    $('bSound').innerHTML = '<svg><use href="#i-snd-' + (prog.sound ? 'on' : 'off') + '"/></svg>';
    $('pSound').classList.toggle('on', prog.sound); $('sSound').classList.toggle('on', prog.sound);
    $('pDmg').classList.toggle('on', prog.dmg); $('sDmg').classList.toggle('on', prog.dmg);
    $('pShake').classList.toggle('on', prog.shake); $('sShake').classList.toggle('on', prog.shake);
  }
  function toggleShake() { prog.shake = !prog.shake; saveProg(); setSoundIcons(); if (G.r) G.r.shakeMul = prog.shake ? 1 : 0; }
  function toggleSound() { prog.sound = SND.set(!prog.sound); saveProg(); setSoundIcons(); sfx('tap'); }
  function toggleDmg() { prog.dmg = !prog.dmg; saveProg(); setSoundIcons(); if (G.r) G.r.showDamage = prog.dmg; }
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function icon(kind, type, size, lvl) {
    var c = doc.createElement('canvas'); c.style.width = c.style.height = size + 'px';
    requestAnimationFrame(function () { LGR.iconCanvas(c, kind, type, lvl); });
    return c;
  }
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }

  // ------------------------------------------------------------ title
  function drawTitle() {
    var cv = $('titleArt'); var dpr = Math.min(2.5, root.devicePixelRatio || 1);
    var w = 340, h = 240; cv.width = w * dpr; cv.height = h * dpr;
    var g = cv.getContext('2d'); if (!g) return; g.scale(dpr, dpr);
    var T = 46;
    var gr = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.6);
    gr.addColorStop(0, 'rgba(40,80,55,0.9)'); gr.addColorStop(1, 'rgba(11,20,24,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4f4130'; g.lineWidth = T * 0.7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-20, h * 0.86); g.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.5, h * 0.8); g.quadraticCurveTo(w * 0.7, h * 0.98, w + 20, h * 0.78); g.stroke();
    LGR.drawLamp(g, w / 2, h * 0.5, T * 1.5, 0.3, 1, 0);
    LGR.drawTower(g, 'spark', 2, w * 0.2, h * 0.55, T, -0.5, 1.2);
    LGR.drawTower(g, 'frost', 1, w * 0.8, h * 0.55, T, -1, 0.7);
    LGR.drawTower(g, 'needle', 1, w * 0.33, h * 0.3, T * 0.8, -1, 0.2);
    LGR.drawTower(g, 'hive', 0, w * 0.68, h * 0.3, T * 0.8, -1, 0.4);
    LGR.drawEnemy(g, 'blot', w * 0.1, h * 0.86, T, 0.2, { dx: 1, dy: 0 });
    LGR.drawEnemy(g, 'shell', w * 0.88, h * 0.82, T, 0.6, { dx: -1, dy: 0 });
    LGR.drawEnemy(g, 'moth', w * 0.93, h * 0.25, T, 0.3, { dx: -1, dy: 0.3, wob: 0.3 });
    var run = lsGet(RUN_KEY), st = run && LG.deserialize(run);
    var b = $('btnContinue');
    if (st && !st.result) { b.style.display = ''; b.textContent = '이어하기 · ' + (st.daily ? '오늘의 도전' : st.week ? '이번 주 규칙' : LG.getMap(st.map).name + (st.endless ? ' 무한' : '')) + ' 웨이브 ' + st.wave; }
    else b.style.display = 'none';
    drawDaily();
    drawWeekly();
  }

  // ------------------------------------------------------------ today's challenge
  function dayLabel(day) { return Math.floor(day / 100) % 100 + '월 ' + day % 100 + '일'; }
  function drawDaily() {
    var day = LG.dayKey(), r = LG.dailyRule(day), rec = prog.daily[day];
    var b = $('btnDaily'), info = $('dailyInfo');
    var cv = $('dailyMap');
    if (!prog.cleared[0]) { b.disabled = true; $('dailyLabel').textContent = '오늘의 도전'; cv.style.display = 'none'; info.textContent = '첫 지도를 지키면 열려요'; return; }
    b.disabled = false;
    $('dailyLabel').textContent = '오늘의 도전 · ' + dayLabel(day);
    // a small look at today's own map (tomorrow's stays a surprise)
    cv.style.display = '';
    if (cv.getAttribute('data-map') !== String(r.map)) { cv.setAttribute('data-map', String(r.map)); requestAnimationFrame(function () { LGR.mapThumb(cv, r.map); }); }
    info.textContent = '오늘의 지도 ' + LG.getMap(r.map).name + ' · ' + r.mod.name + ' · ' + (rec ? '오늘 최고 웨이브 ' + rec.s : '아직 기록 없음');
  }
  function startDaily() {
    var day = LG.dayKey();
    var run = LG.deserialize(lsGet(RUN_KEY) || 'null');
    if (run && run.daily === day && !run.rival && !run.result) { startGame(run.map, {}, run); return; }
    startGame(0, { daily: day });
  }
  function weekLabel(wk) { return Math.floor(wk / 100) + '년 ' + wk % 100 + '주차'; }
  function drawWeekly() {
    var wk = LG.weekKey(), r = LG.weeklyRule(wk), rec = prog.weekly[wk];
    var b = $('btnWeekly'), info = $('weeklyInfo');
    if (!prog.cleared[0]) { b.disabled = true; b.textContent = '이번 주 규칙'; info.textContent = ''; return; }
    b.disabled = false;
    b.textContent = '이번 주 규칙 · ' + r.mod.name;
    info.textContent = LG.getMap(r.map).name + ' · ' + r.mod.desc + ' · ' + (rec ? '이번 주 최고 웨이브 ' + rec.s : '아직 기록 없음');
  }
  function startWeekly() {
    var wk = LG.weekKey();
    var run = LG.deserialize(lsGet(RUN_KEY) || 'null');
    if (run && run.week === wk && !run.rival && !run.result) { startGame(run.map, {}, run); return; }
    startGame(0, { week: wk });
  }
  // records for today's challenge and the weekly rule (both re-playable from a code)
  function recordRun(st) {
    var sc = LG.runScore(st), book = st.week ? prog.weekly : prog.daily, key = st.week || st.daily, rec = book[key], code = LG.shareCode(st);
    var isNew = !rec || sc > rec.s;
    if (isNew) { book[key] = { s: sc, c: code }; saveProg(); }
    return { score: sc, best: isNew ? sc : rec.s, isNew: isNew, code: code };
  }
  function runTitle(st) {
    if (st.week) { var w = LG.weeklyRule(st.week); return '이번 주 규칙 ' + weekLabel(st.week) + '\n' + LG.getMap(w.map).name + ' · ' + w.mod.name; }
    var r = LG.dailyRule(st.daily, st.rules); return '오늘의 도전 ' + dayLabel(st.daily) + '\n' + LG.getMap(r.map).name + ' · ' + r.mod.name;
  }
  function shareText(st, sc, code) {
    var url = root.location.href.split('#')[0] + '#v=' + code;
    return '🏮 등불 정원 ' + runTitle(st) + '\n웨이브 ' + sc + '까지 버텼어요. 같은 판으로 이겨 볼래요?\n' + url;
  }
  function copyText(t, okMsg) {
    function fallback() { var ta = $('bText'); ta.value = t; ta.select(); try { doc.execCommand('copy'); toast(okMsg); } catch (e) { toast('복사가 안 돼요. 직접 복사해 주세요'); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast(okMsg); }, fallback); else fallback();
  }
  function shareResult(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* user closed */ }); return; }
    copyText(text, '기록을 복사했어요. 친구에게 붙여 넣어 보내세요');
  }

  // ------------------------------------------------------------ backup
  function exportBackup() {
    var text = LGS.makeBackup(lsGet);
    $('bText').value = text;
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var a = doc.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'lantern-garden-backup-' + LG.dayKey() + '.json';
      doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('백업 파일을 저장했어요');
    } catch (e) { toast('파일 저장이 안 되면 글자로 복사해 주세요'); }
  }
  function importBackup(text) {
    var r = LGS.readBackup(text);
    if (!r.ok) { toast(r.err === 'empty' ? '등불 정원 기록이 없는 백업이에요' : '백업 내용을 읽을 수 없어요'); return false; }
    for (var k in r.entries) lsSet(k, r.entries[k]);
    prog = loadProg(); SND.set(prog.sound); setSoundIcons(); drawTitle();
    toast('기록을 가져왔어요');
    return true;
  }

  // ------------------------------------------------------------ verify a friend's code
  function verifyCode(text) {
    var m = /LG[123]-[0-9a-z._-]+/.exec(String(text || '').replace(/\s+/g, ''));
    var out = $('vOut'), go = $('vPlay');
    go.style.display = 'none'; G.challenge = null;
    if (!m) { out.textContent = '기록 코드를 찾지 못했어요.'; return; }
    out.textContent = '같은 판을 다시 돌려 보는 중…';
    setTimeout(function () {
      var v = LG.verifyShare(m[0]);
      if (v.err) { out.textContent = '코드가 깨졌거나 잘못됐어요.'; return; }
      var head = (v.kind === 'w' ? weekLabel(v.week) + ' 규칙 · ' + v.rule.mod.name : dayLabel(v.day) + ' 도전 · ' + v.rule.mod.name) + ' · ' + LG.getMap(v.rule.map).name;
      var mine = v.kind === 'w' ? prog.weekly[v.week] : prog.daily[v.day];
      out.innerHTML = head + '<br>' + (v.ok ? '✅ 진짜 기록이에요: <b>웨이브 ' + v.claimed + '</b>' : '❌ 다시 돌려 보니 웨이브 ' + v.score + '까지만 가요 (주장: ' + v.claimed + ')') +
        (mine ? '<br>내 기록: 웨이브 ' + mine.s : '');
      // the same run can be played again: friend's verified score becomes the target
      G.challenge = { kind: v.kind, rules: v.rules, day: v.day, week: v.week, score: v.ok ? v.claimed : v.score };
      go.textContent = '같은 판으로 도전하기 · 목표 웨이브 ' + (G.challenge.score + 1);
      go.style.display = '';
    }, 30);
  }
  function startChallenge(c) {
    $('verifyOv').classList.remove('on');
    startGame(0, { daily: c.kind === 'd' ? c.day : 0, week: c.kind === 'w' ? c.week : 0, rules: c.rules, rival: { s: c.score } });
  }

  // ------------------------------------------------------------ maps
  function renderMaps() {
    var list = $('mapList'); list.innerHTML = '';
    var total = 0;
    LG.MAPS.forEach(function (m, i) {
      var open = mapOpen(i), s = prog.stars[i] || 0; total += s;
      var card = el('div', 'mapcard' + (open ? '' : ' locked'));
      var cv = doc.createElement('canvas'); card.appendChild(cv);
      var info = el('div', 'info');
      info.appendChild(el('h3', null, (i + 1) + '. ' + m.name));
      info.appendChild(el('div', 'sub', m.sub + ' · 웨이브 ' + m.waves.length));
      info.appendChild(el('div', 'stars', [0, 1, 2].map(function (k) { return '<span class="' + (k < s ? '' : 'off') + '">★</span>'; }).join('')));
      if (m.unlock && !prog.cleared[i]) info.appendChild(el('div', 'newtower', '지키면 새 등불: ' + LG.TOWERS[m.unlock].name));
      if (prog.best[i]) info.appendChild(el('div', 'sub', '무한 모드 최고: 웨이브 ' + prog.best[i]));
      var btns = el('div', 'btns');
      var play = el('button', null, open ? '지키기' : '잠김');
      play.disabled = !open;
      play.onclick = function () { sfx('tap'); startGame(i, {}); };
      btns.appendChild(play);
      if (prog.cleared[i]) {
        var en = el('button', 'alt', '무한 모드');
        en.onclick = function () { sfx('tap'); startGame(i, { endless: true }); };
        btns.appendChild(en);
      }
      info.appendChild(btns);
      card.appendChild(info);
      list.appendChild(card);
      requestAnimationFrame(function () { LGR.mapThumb(cv, i); });
    });
    $('starTotal').textContent = '★ ' + total + ' / ' + LG.MAPS.length * 3;
  }

  // ------------------------------------------------------------ guide
  function renderGuide() {
    var list = $('guideList'); list.innerHTML = '';
    var un = unlockedTowers();
    list.appendChild(el('div', 'gsec', '등불'));
    LG.TOWER_ORDER.forEach(function (t) {
      var d = LG.TOWERS[t], lock = un.indexOf(t) < 0;
      var it = el('div', 'gitem' + (lock ? ' lock' : ''));
      it.appendChild(icon('tower', t, 46, 2));
      var by = '';
      if (lock) LG.MAPS.forEach(function (m) { if (m.unlock === t) by = m.name + '을(를) 지키면 해금'; });
      it.appendChild(el('div', null, '<b>' + d.name + '</b> · ' + d.role + ' · ' + d.levels[0].cost + '골드<br>' + (lock ? by : d.desc)));
      list.appendChild(it);
    });
    list.appendChild(el('div', 'gsec', '그림자'));
    Object.keys(LG.ENEMIES).forEach(function (t) {
      var d = LG.ENEMIES[t];
      var it = el('div', 'gitem');
      it.appendChild(icon('enemy', t, 46));
      it.appendChild(el('div', null, '<b>' + d.name + '</b> · 체력 ' + d.hp + (d.armor ? ' · 갑옷 ' + d.armor : '') + '<br>' + d.desc));
      list.appendChild(it);
    });
    var nf = LG.COMBOS.filter(function (c) { return prog.codex[c.id]; }).length;
    list.appendChild(el('div', 'gsec', '등불 조합 ' + nf + ' / ' + LG.COMBOS.length));
    list.appendChild(el('div', 'gitem', '<div class="small">두 등불을 바로 옆 칸(대각선 포함)에 세우면 이어져요. 처음 찾은 조합은 여기에 기록돼요.</div>'));
    LG.COMBOS.forEach(function (c) {
      var got = !!prog.codex[c.id];
      var it = el('div', 'gitem' + (got ? '' : ' lock'));
      it.appendChild(icon('tower', c.a, 34, 1));
      it.appendChild(icon('tower', got ? c.b : c.a === c.b ? c.b : c.a, 34, 1));
      it.appendChild(el('div', null, got ? '<b>' + c.name + '</b> · ' + LG.TOWERS[c.a].name + ' + ' + LG.TOWERS[c.b].name + '<br>' + c.desc : '<b>???</b> · ' + LG.TOWERS[c.a].name + ' 옆에 어떤 등불을 두면…?'));
      list.appendChild(it);
    });
    list.appendChild(el('div', 'gsec', '도움말'));
    list.appendChild(el('div', 'gitem', '<div>빈 칸을 눌러 등불을 세우고, 등불을 눌러 강화하거나 팔 수 있어요. 앞 웨이브가 다 나온 뒤 다음 웨이브를 일찍 부르면 보너스 골드를 받아요. 갑옷은 한 번 맞을 때마다 피해를 그만큼 줄여요. 햇살 렌즈는 갑옷을 무시해요.</div>'));
  }

  // ------------------------------------------------------------ game
  var G = { st: null, r: null, speed: 1, paused: false, mode: 'wave', sel: null, bType: null, tId: 0, acc: 0, last: 0, tut: -1, lastGold: -1, lastLives: -1, lastWave: -1, dirty: true, raf: 0, ended: false };

  function startGame(mapIdx, opts, restored) {
    var m = LG.getMap(mapIdx);
    var st = restored || (opts.week ? LG.weeklyGame(opts.week) : opts.daily ? LG.dailyGame(opts.daily, opts.rules) : LG.createGame(mapIdx, { seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, endless: !!opts.endless, towers: opts.endless ? unlockedTowers() : m.towers }));
    if (!restored && opts.rival) st.rival = opts.rival;
    mapIdx = st.map; m = LG.getMap(mapIdx);
    G.st = st; G.opts = { endless: st.endless };
    G.speed = 1; G.paused = false; G.acc = 0; G.ended = false; clearTimeout(G.endTimer); G.endTimer = 0; G.dirty = true; G.lastGold = G.lastLives = G.lastWave = -1;
    if (!G.r) { G.r = LGR.create($('board')); }
    G.r.reset(); G.r.showDamage = prog.dmg; G.r.shakeMul = prog.shake ? 1 : 0;
    $('bSpeed').textContent = '1×';
    $('pauseOv').classList.remove('on'); $('endOv').classList.remove('on');
    setMode('wave');
    show('game');
    resize();
    G.tut = (!prog.tutorial && mapIdx === 0 && !st.endless && st.wave === 0 && st.towers.length === 0) ? 0 : -1;
    showTip();
    if (!restored) lsDel(RUN_KEY); else toast('이어서 지켜요 · 웨이브 ' + st.wave);
    saveRun();
    G.last = 0;
    if (!G.raf) G.raf = requestAnimationFrame(frame);
  }

  function saveRun() {
    var st = G.st; if (!st) return;
    if (st.result) { lsDel(RUN_KEY); return; }
    if (st.wave === 0 && st.towers.length === 0) return;
    lsSet(RUN_KEY, LG.serialize(st));
  }

  function resize() {
    if (!G.r || !$('game').classList.contains('on')) return;
    var wrap = $('boardWrap');
    var w = wrap.clientWidth - 12, h = wrap.clientHeight - 8;
    var T = Math.max(20, Math.floor(Math.min(w / LG.COLS, h / LG.ROWS)));
    var dpr = Math.min(2.5, root.devicePixelRatio || 1);
    G.r.resize(T, dpr);
    var bh = $('board').getBoundingClientRect();
    $('tip').style.top = '8px';
    void bh;
  }

  function frame(ts) {
    G.raf = requestAnimationFrame(frame);
    if (!$('game').classList.contains('on') || !G.st) { G.last = ts; return; }
    var dt = G.last ? Math.min(0.1, (ts - G.last) / 1000) : 0.016; G.last = ts;
    var st = G.st;
    if (G.r.hold > 0 && !G.paused) { G.r.hold -= dt; G.acc = 0; }
    else if (!G.paused && !st.result) {
      G.acc += dt * G.speed;
      var n = 0;
      while (G.acc >= LG.DT && n < 4 * G.speed + 2) { LG.step(st, LG.DT); G.acc -= LG.DT; n++; }
      if (n >= 4 * G.speed + 2) G.acc = 0;
    }
    handleEvents(st.events);
    st.events.length = 0;
    if (st.result && !G.endTimer) { var me = st; G.endTimer = setTimeout(function () { if (G.st === me) endGame(); }, 700); }
    G.r.draw(st, uiState(), G.paused ? 0 : dt * Math.min(G.speed, 2));
    hud();
  }

  function uiState() {
    var s = null, ghost = null;
    if (G.mode === 'build' && G.sel) {
      var def = LG.TOWERS[G.bType];
      s = { x: G.sel.x, y: G.sel.y, range: def ? LG.effLv(G.st, { type: G.bType, lvl: 0 }).range : 0 };
      if (def) ghost = { type: G.bType, x: G.sel.x, y: G.sel.y };
    } else if (G.mode === 'tower') {
      var t = LG.towerById(G.st, G.tId);
      if (t) s = { x: t.x, y: t.y, range: LG.effLv(G.st, t).range };
    }
    var hint = null;
    if (G.tut === 0) hint = { x: 4, y: 5 };
    return { sel: s, ghost: ghost, hint: hint };
  }

  function handleEvents(evs) {
    if (!evs.length) return;
    G.r.events(evs, function (n, a) { sfx(n, a); });
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (e.k === 'wave') {
        banner('웨이브 ' + e.n, e.boss ? '큰 그림자가 다가와요!' : (G.st.rival && G.st.wave === G.st.rival.s + 1 ? '친구 기록을 넘는 웨이브!' : G.st.daily ? (G.st.wave === 1 && LG.getMap(G.st.map).gen ? '오늘의 지도 · ' + LG.getMap(G.st.map).name : '오늘의 도전') : G.st.week ? '이번 주 규칙' : G.st.endless ? '무한 모드' : LG.MAPS[G.st.map].name));
        sfx(e.boss ? 'boss' : 'wave');
        G.dirty = true;
      } else if (e.k === 'clear') {
        if (!G.st.result) banner('웨이브 ' + e.n + ' 클리어', '+' + e.gold + ' 골드');
        sfx('clear');
        G.dirty = true;
        saveRun();
        if (G.tut === 3) showTip();
      } else if (e.k === 'leak') {
        bump($('hLives'), 'hurt');
        if (navigator.vibrate) try { navigator.vibrate(40); } catch (x) { /* */ }
      } else if (e.k === 'combo') {
        var c = LG.COMBO_BY_ID[e.id];
        if (c && !prog.codex[c.id]) {
          prog.codex[c.id] = LG.dayKey(); saveProg();
          var nf = Object.keys(prog.codex).filter(function (k) { return LG.COMBO_BY_ID[k]; }).length;
          banner('새 조합 발견!', c.name + ' · 도감 ' + nf + '/' + LG.COMBOS.length);
          toastLater(c.name + ': ' + c.desc);
        } else if (c) toast('조합: ' + c.name);
        G.dirty = true;
      } else if (e.k === 'early') {
        toast('일찍 불러서 +' + e.gold + ' 골드');
      }
    }
  }

  function banner(a, b) {
    var bn = $('banner'); bn.innerHTML = a + (b ? '<small>' + b + '</small>' : '');
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
  }

  function hud() {
    var st = G.st;
    if (st.gold !== G.lastGold) {
      if (G.lastGold >= 0 && st.gold > G.lastGold) bump($('hGold'), 'bump');
      G.lastGold = st.gold; $('hGold').lastChild.textContent = fmt(st.gold); G.dirty = true;
    }
    if (st.lives !== G.lastLives) { G.lastLives = st.lives; $('hLives').lastChild.textContent = st.lives; }
    var tw = LG.totalWaves(st);
    var wtxt = st.endless ? String(st.wave) : st.wave + '/' + tw;
    if ($('hWave').lastChild.textContent !== wtxt) $('hWave').lastChild.textContent = wtxt;
    var qState = st.queue.length > 0 ? 1 : 0;
    if (qState !== G.lastWave) { G.lastWave = qState; G.dirty = true; }
    if (G.dirty) { G.dirty = false; refreshPanels(); }
  }

  // ------------------------------------------------------------ panels
  function setMode(m) {
    G.mode = m;
    $('wavePanel').classList.toggle('on', m === 'wave');
    $('buildPanel').classList.toggle('on', m === 'build');
    $('towerPanel').classList.toggle('on', m === 'tower');
    if (m === 'build') buildCards();
    refreshPanels();
  }

  function refreshPanels() {
    if (!G.st) return;
    if (G.mode === 'wave') refreshWave();
    else if (G.mode === 'build') refreshBuild();
    else if (G.mode === 'tower') refreshTower();
  }

  var lastPreviewKey = '';
  function refreshWave() {
    var st = G.st, tw = LG.totalWaves(st), n = st.wave + 1;
    var btn = $('callBtn');
    var key = st.map + ':' + n + ':' + st.endless;
    if (key !== lastPreviewKey) {
      lastPreviewKey = key;
      var list = $('wpList'); list.innerHTML = '';
      var pv = LG.wavePreview(st, n);
      var news = LG.newTypesIn(st, n);
      if (pv) {
        pv.forEach(function (g) {
          var chip = el('button', 'foe' + (news.indexOf(g.type) >= 0 && g.type !== 'blot' ? ' new' : ''));
          chip.appendChild(icon('enemy', g.type, 30));
          chip.appendChild(el('span', null, '×' + g.count + (g.flying ? ' <span class="air">하늘</span>' : '')));
          chip.onclick = function () { var d = LG.ENEMIES[g.type]; toast(d.name + ' · 체력 ' + g.hp + (g.armor ? ' · 갑옷 ' + g.armor : '') + ' — ' + d.desc); };
          list.appendChild(chip);
        });
        $('wpLabel').textContent = '다음: 웨이브 ' + n + (st.endless ? '' : ' / ' + tw);
        news = news.filter(function (t) { return t !== 'blot'; });
        if (news.length) toastLater('새 적이 와요: ' + news.map(function (t) { return LG.ENEMIES[t].name + ' — ' + LG.ENEMIES[t].desc; }).join(', '));
      } else {
        $('wpLabel').textContent = '마지막 웨이브예요';
        list.appendChild(el('span', 'small', '남은 그림자를 모두 막으면 승리!'));
      }
    }
    var can = LG.canCallWave(st);
    btn.disabled = !can;
    var bonus = LG.earlyBonus(st);
    if (!can) btn.innerHTML = st.wave >= tw ? '마지막 웨이브 진행 중' : '그림자가 오는 중…';
    else btn.innerHTML = (st.wave === 0 ? '웨이브 시작' : '다음 웨이브') + (bonus ? ' <span class="bonus">일찍 부르면 +' + bonus + '</span>' : '');
    $('wpHint').textContent = st.wave === 0 ? '빈 칸을 눌러 등불 세우기' : '';
  }
  var toastLaterT = 0;
  function toastLater(m) { clearTimeout(toastLaterT); toastLaterT = setTimeout(function () { toast(m); }, 350); }

  function buildCards() {
    var wrap = $('bpCards'); wrap.innerHTML = '';
    var allowed = G.st.allowed;
    if (!G.bType || allowed.indexOf(G.bType) < 0) G.bType = allowed[0];
    allowed.forEach(function (t, i) {
      var d = LG.TOWERS[t];
      var c = el('button', 'tcard'); c.dataset.t = t;
      c.appendChild(icon('tower', t, 34));
      c.appendChild(el('span', 'c', String(d.levels[0].cost)));
      c.onclick = function () {
        if (G.bType === t) { tryBuild(); return; }
        G.bType = t; sfx('tap'); refreshBuild();
      };
      wrap.appendChild(c);
      void i;
    });
  }
  function statText(type, lv, next) {
    var a = LG.TOWERS[type].levels[lv], b = next != null ? LG.TOWERS[type].levels[next] : null;
    function f(label, key, fn) {
      var va = fn ? fn(a) : a[key];
      if (va == null) return '';
      var s = label + ' <b>' + va + '</b>';
      if (b) { var vb = fn ? fn(b) : b[key]; if (vb !== va) s += ' <span class="up">→ ' + vb + '</span>'; }
      return s;
    }
    var parts = [];
    if (type === 'lens') parts.push(f('초당 피해', null, function (l) { return l.dpsMin + '~' + l.dpsMax; }));
    else if (type === 'frost') { parts.push(f('둔화', null, function (l) { return Math.round(l.slow * 100) + '%'; })); parts.push(f('피해', 'dmg')); }
    else parts.push(f('피해', 'dmg'));
    if (type === 'mortar') parts.push(f('범위', 'splash'));
    if (type === 'hive') parts.push(f('수입', 'income'));
    if (type !== 'lens' && type !== 'frost') parts.push(f('속도', null, function (l) { return (1 / l.rate).toFixed(1) + '/초'; }));
    parts.push(f('사거리', 'range'));
    return parts.filter(Boolean).join(' · ');
  }
  function refreshBuild() {
    var st = G.st, t = G.bType, d = LG.TOWERS[t];
    Array.prototype.forEach.call($('bpCards').children, function (c) {
      var cost = LG.TOWERS[c.dataset.t].levels[0].cost;
      c.classList.toggle('sel', c.dataset.t === t);
      c.classList.toggle('poor', st.gold < cost);
    });
    var cb = G.sel ? LG.combosAt(st, t, G.sel.x, G.sel.y) : [];
    var cbHtml = cb.length ? '<br><span class="combo">✨ ' + cb.map(function (id) { return prog.codex[id] ? '조합 ' + LG.COMBO_BY_ID[id].name : '새 조합이 생길 것 같아요!'; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · ') + '</span>' : '';
    $('bpDesc').innerHTML = '<b>' + d.name + '</b> · ' + d.role + '<br>' + statText(t, 0) + '<br>' + d.desc + cbHtml;
    var cost = d.levels[0].cost, b = $('bpBuild');
    b.disabled = st.gold < cost;
    b.textContent = st.gold < cost ? '골드 부족 · ' + cost : '설치 · ' + cost;
  }
  function tryBuild() {
    var st = G.st;
    var r = LG.build(st, G.bType, G.sel.x, G.sel.y);
    if (!r.ok) { toast(r.err === 'gold' ? '골드가 부족해요' : '여기엔 세울 수 없어요'); return; }
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* */ }
    G.tId = r.tower.id;
    setMode('wave');
    if (G.tut === 0 || G.tut === 1) { G.tut = 2; showTip(); }
    saveRun();
  }

  function refreshTower() {
    var st = G.st, t = LG.towerById(st, G.tId);
    if (!t) { setMode('wave'); return; }
    var d = LG.TOWERS[t.type], L = d.levels.length;
    $('tpName').textContent = d.name;
    $('tpPips').textContent = '★'.repeat(t.lvl + 1) + '☆'.repeat(L - 1 - t.lvl);
    var nxt = t.lvl + 1 < L ? t.lvl + 1 : null;
    var tc = LG.towerCombos(st, t);
    $('tpStats').innerHTML = statText(t.type, t.lvl, nxt) + ' · 처치 <b>' + t.kills + '</b> · 누적 피해 <b>' + fmt(t.dealt) + '</b>' +
      (tc.length ? '<br><span class="combo">✨ ' + tc.map(function (id) { return LG.COMBO_BY_ID[id].name; }).join(' · ') + '</span>' : '');
    var seg = $('tpSeg');
    var modes = t.type === 'frost' ? [] : [['first', '앞'], ['strong', '강한'], ['close', '가까운']];
    var key = t.id + ':' + t.target;
    if (seg.dataset.k !== key) {
      seg.dataset.k = key; seg.innerHTML = '';
      seg.style.display = modes.length ? '' : 'none';
      modes.forEach(function (m) {
        var b = el('button', t.target === m[0] ? 'on' : '', m[1]);
        b.onclick = function () { LG.setTargeting(st, t.id, m[0]); sfx('tap'); refreshTower(); saveRun(); };
        seg.appendChild(b);
      });
    }
    var c = LG.upgradeCost(t), up = $('tpUp');
    if (c == null) { up.disabled = true; up.textContent = '최고 단계'; }
    else { up.disabled = st.gold < c; up.textContent = (st.gold < c ? '골드 부족 · ' : '강화 · ') + c; }
    $('tpSell').textContent = '판매 +' + LG.sellValue(t);
  }

  // ------------------------------------------------------------ input
  function boardTap(cx, cy) {
    var st = G.st; if (!st || st.result) return;
    var rect = $('board').getBoundingClientRect();
    var T = G.r.T;
    var x = Math.floor((cx - rect.left) / T), y = Math.floor((cy - rect.top) / T);
    if (x < 0 || y < 0 || x >= LG.COLS || y >= LG.ROWS) return;
    var t = LG.towerAt(st, x, y);
    if (t) { G.tId = t.id; G.sel = null; sfx('tap'); $('tpSeg').dataset.k = ''; setMode('tower'); return; }
    if (LG.isBuildable(st.map, x, y)) {
      var again = G.mode === 'build' && G.sel && G.sel.x === x && G.sel.y === y;
      G.sel = { x: x, y: y }; sfx('tap');
      if (again) { tryBuild(); return; }
      setMode('build');
      if (G.tut === 0) { G.tut = 1; showTip(); }
      return;
    }
    if (G.mode !== 'wave') setMode('wave');
  }

  // ------------------------------------------------------------ tutorial
  var TIPS = [
    '그림자들이 흙길을 따라 아래 <b>등불 심장</b>으로 와요. 반짝이는 칸을 눌러 등불을 세워 보세요.',
    '<b>불씨 싹</b>을 고르고 <b>설치</b>를 누르세요. 같은 카드를 한 번 더 눌러도 세워져요. <b>도토리 포</b>는 땅 위의 여러 적을 한 번에 맞혀요.',
    '좋아요! 골드가 남으면 하나 더 세워도 돼요. 준비되면 아래 <b>웨이브 시작</b>을 누르세요. 다음에 올 적은 버튼 위에 미리 보여요.',
    '잘 막았어요! 세운 등불을 누르면 <b>강화</b>하거나 팔 수 있어요. 적이 다 나오기 전이라도 다음 웨이브를 일찍 부르면 보너스 골드를 받아요.'
  ];
  function showTip() {
    var tip = $('tip');
    if (G.tut < 0 || G.tut >= TIPS.length) { tip.classList.remove('on'); return; }
    if (G.tut === 3 && G.st.rewarded < 1) { tip.classList.remove('on'); return; }
    $('tipText').innerHTML = TIPS[G.tut];
    $('tipOk').style.display = G.tut === 3 ? '' : 'none';
    tip.classList.add('on');
  }
  function endTut() { G.tut = -1; prog.tutorial = true; saveProg(); showTip(); }

  // ------------------------------------------------------------ end
  // what to say about a loss: where it broke and one concrete thing to try
  var LEAK_TIP = {
    moth: ['needle', '하늘로 오는 그늘나방이 많이 샜어요. 민들레 저격탑이나 불씨 싹을 등불 심장 가까이에 두세요.'],
    dart: ['frost', '날쌘이가 빨리 빠져나갔어요. 서리꽃으로 늦추면 다른 등불이 더 오래 때려요.'],
    mite: ['mortar', '꼬맹이 떼가 샜어요. 도토리 포가 한 번에 여러 마리를 맞혀요.'],
    split: ['mortar', '갈래이가 갈라진 뒤가 문제였어요. 도토리 포로 조각까지 한 번에 맞혀 보세요.'],
    shell: ['lens', '껍질이의 갑옷에 막혔어요. 햇살 렌즈는 갑옷을 무시해요.'],
    mender: ['needle', '땜쟁이가 동료를 고쳤어요. 저격탑 표적을 "강한"으로 두고 먼저 잡아 보세요.'],
    brute: ['lens', '덩치가 끝까지 갔어요. 강화한 렌즈나 저격탑을 길이 꺾이는 곳에 모아 보세요.'],
    lord: ['lens', '어둠군주가 버텼어요. 서리꽃은 군주에게 약하니 렌즈와 저격탑에 골드를 모으세요.'],
    blot: ['spark', '길이 꺾이는 곳에 등불을 모으면 같은 적을 더 오래 때려요.']
  };
  function lossHtml(st) {
    var r = LG.runReport(st), out = [];
    if (r.worstWaveN) out.push('<b>웨이브 ' + r.worstWave + '</b>에서 등불 ' + r.worstWaveN + '개를 잃었어요');
    if (r.boss && r.boss.frac < 0.35) out.push(LG.ENEMIES[r.boss.type].name + ' 체력이 <b>' + Math.max(1, Math.round(r.boss.frac * 100)) + '%</b>만 남아 있었어요. 아까워요!');
    else if (!st.endless && r.left > 0 && r.left <= 3) out.push('끝까지 <b>' + r.left + '웨이브</b>만 남았었어요');
    var tip = r.topLeak && LEAK_TIP[r.topLeak];
    if (tip) out.push('<span class="small">' + (st.allowed.indexOf(tip[0]) >= 0 || r.topLeak === 'blot' ? tip[1] : LG.ENEMIES[r.topLeak].name + '이(가) 제일 많이 샜어요. 다음 지도의 새 등불이 도와줄 거예요.') + '</span>');
    return out.join('<br>');
  }
  // the nearest thing still to unlock or beat, so the next run has a reason
  function nextGoals(st) {
    var g = [], i = st.map;
    if (!st.endless && !st.daily && !st.week) {
      if (!prog.cleared[i] && LG.MAPS[i].unlock) g.push('이 지도를 지키면 새 등불 <b>' + LG.TOWERS[LG.MAPS[i].unlock].name + '</b>');
      else if (!prog.cleared[i]) g.push('이 지도를 지키면 <b>무한 모드</b>가 열려요');
      else if ((prog.stars[i] || 0) < 3) g.push('별 3개까지: 등불을 하나도 잃지 않기');
    }
    if (st.endless && !st.daily && !st.week) {
      var best = prog.best[i] || 0, sc = LG.runScore(st);
      if (sc < best) g.push('최고 기록 웨이브 ' + best + '까지 <b>' + (best - sc) + '웨이브</b>');
    }
    if (st.rival) {
      var me = LG.runScore(st);
      g.push(me > st.rival.s ? '친구 기록 웨이브 ' + st.rival.s + '를 <b>넘었어요!</b> 기록을 보내 보세요' : '친구 기록 웨이브 ' + st.rival.s + '까지 <b>' + (st.rival.s - me + 1) + '웨이브</b> 더');
    }
    var miss = LG.COMBOS.filter(function (c) { return !prog.codex[c.id]; });
    if (miss.length) {
      var h = miss[(LG.dayKey() + (typeof st.map === 'number' ? st.map : 7)) % miss.length];
      g.push('조합 도감 ' + (LG.COMBOS.length - miss.length) + '/' + LG.COMBOS.length + ' · 힌트: <b>' + LG.TOWERS[h.a].name + '</b> 옆에 무엇을 두면…?');
    }
    return g.slice(0, 2);
  }
  function endGame() {
    var st = G.st; if (G.ended) return; G.ended = true;
    lsDel(RUN_KEY);
    var win = st.result === 'win', i = st.map, m = LG.getMap(i);
    var unlockHtml = '', firstClear = false, retryFirst = !win;
    $('eNext').style.display = 'none'; $('eShare').style.display = 'none';
    if (st.daily || st.week) {
      var dr = recordRun(st);
      $('eTitle').textContent = st.rival ? (dr.score > st.rival.s ? '친구를 이겼어요!' : '친구 기록에 못 미쳤어요') : st.week ? '이번 주 규칙 끝' : '오늘의 도전 끝';
      $('eStars').innerHTML = '';
      $('eText').innerHTML = (st.week ? weekLabel(st.week) + ' 규칙' : dayLabel(st.daily)) + ' · <b>웨이브 ' + dr.score + '</b>까지 버텼어요' +
        (dr.isNew ? '<br>' + (st.week ? '이번 주' : '이날') + ' 최고 기록!' : '<br>최고: 웨이브 ' + dr.best) +
        (st.result === 'lose' ? '<br>' + lossHtml(st) : '');
      if (dr.code) { $('eShare').style.display = ''; G.share = shareText(st, dr.score, dr.code); }
      sfx(st.result === 'lose' ? 'lose' : 'win');
    } else if (st.endless) {
      var sc = LG.runScore(st);
      var best = Math.max(prog.best[i] || 0, sc);
      var isNew = best > (prog.best[i] || 0);
      prog.best[i] = best; saveProg();
      $('eTitle').textContent = isNew ? '새 최고 기록!' : '등불이 꺼졌어요';
      $('eStars').innerHTML = '';
      $('eText').innerHTML = '무한 모드 · <b>웨이브 ' + sc + '</b>까지 버텼어요' + (isNew ? '' : '<br>최고 기록: 웨이브 ' + best) + '<br>' + lossHtml(st);
      sfx('lose');
    } else if (win) {
      var s = LG.stars(st);
      firstClear = !prog.cleared[i];
      prog.cleared[i] = true; prog.stars[i] = Math.max(prog.stars[i] || 0, s); saveProg();
      $('eTitle').textContent = '정원을 지켰어요!';
      $('eStars').innerHTML = [0, 1, 2].map(function (k) { return '<span class="' + (k < s ? '' : 'off') + '" style="animation-delay:' + (0.15 + k * 0.2) + 's">★</span>'; }).join('');
      $('eText').innerHTML = '남은 등불 ' + st.lives + '/' + st.maxLives + ' · 처치 ' + st.stats.kills + (s < 3 ? '<br><span class="small">별 3개: 등불을 하나도 잃지 않기</span>' : '');
      if (firstClear && m.unlock) unlockHtml = '<div class="toggle" style="justify-content:flex-start;gap:10px" id="eUnlockRow"><span>새 등불 해금: <b>' + LG.TOWERS[m.unlock].name + '</b><br><span class="small">' + LG.TOWERS[m.unlock].role + '</span></span></div>';
      if (firstClear) unlockHtml += '<p class="small" style="margin:6px 0 0">이 지도의 무한 모드가 열렸어요.</p>';
      if (firstClear && i === 0) unlockHtml += '<p class="small" style="margin:4px 0 0">오늘의 도전과 이번 주 규칙도 열렸어요.</p>';
      if (i + 1 < LG.MAPS.length) { $('eNext').style.display = ''; }
      else unlockHtml += '<p class="tag" style="margin:8px 0 0">모든 밤을 지켜냈어요. 아침이 와요!</p>';
      sfx('win');
    } else {
      $('eTitle').textContent = '등불이 꺼졌어요';
      $('eStars').innerHTML = '';
      $('eText').innerHTML = '웨이브 ' + st.wave + ' / ' + LG.totalWaves(st) + '에서 멈췄어요.<br>' + lossHtml(st);
      sfx('lose');
    }
    var goals = nextGoals(st);
    $('eUnlock').innerHTML = unlockHtml + (goals.length ? '<div class="goals">' + goals.map(function (x) { return '<p>' + x + '</p>'; }).join('') + '</div>' : '');
    var row = $('eUnlockRow'); if (row) row.insertBefore(icon('tower', m.unlock, 46, 1), row.firstChild);
    // after a loss the quickest way back in is the biggest button
    var retry = $('eRetry');
    retry.className = retryFirst ? 'big' : 'ghost';
    retry.textContent = retryFirst ? '바로 다시 하기' : '다시 하기';
    var dlg = retry.parentNode;
    if (retryFirst) dlg.insertBefore(retry, $('eShare')); else dlg.insertBefore(retry, $('eMaps'));
    $('endOv').classList.add('on');
    if (retryFirst) setTimeout(function () { try { retry.focus({ preventScroll: true }); } catch (e) { /* */ } }, 50);
  }

  // ------------------------------------------------------------ pause
  function pause(on) {
    if (!G.st || G.st.result) return;
    G.paused = on;
    $('pauseOv').classList.toggle('on', on);
    setSoundIcons();
    if (on) { saveRun(); SND.suspend(); } else SND.resume();
  }

  function retryRun() {
    var st = G.st;
    startGame(st.map, { endless: st.endless, daily: st.daily, week: st.week, rules: st.rules, rival: st.rival });
  }

  // ------------------------------------------------------------ wire up
  function wire() {
    $('btnPlay').onclick = function () { sfx('tap'); renderMaps(); show('maps'); };
    $('btnContinue').onclick = function () {
      var st = LG.deserialize(lsGet(RUN_KEY) || 'null');
      if (st) startGame(st.map, {}, st); else drawTitle();
    };
    $('btnGuide').onclick = function () { renderGuide(); show('guide'); };
    $('btnSettings').onclick = function () { setSoundIcons(); $('sReset').textContent = '진행 기록 지우기'; $('setOv').classList.add('on'); };
    $('btnDaily').onclick = function () { sfx('tap'); startDaily(); };
    $('btnWeekly').onclick = function () { sfx('tap'); startWeekly(); };
    $('vPlay').onclick = function () { if (G.challenge) startChallenge(G.challenge); };
    $('sShake').onclick = toggleShake; $('pShake').onclick = toggleShake;
    $('eShare').onclick = function () { if (G.share) shareResult(G.share); };
    $('sBackup').onclick = function () { $('setOv').classList.remove('on'); $('bText').value = ''; $('backupOv').classList.add('on'); };
    $('bExport').onclick = exportBackup;
    $('bCopy').onclick = function () { var t = LGS.makeBackup(lsGet); $('bText').value = t; copyText(t, '백업 글자를 복사했어요. 메모장 같은 곳에 보관하세요'); };
    $('bImport').onclick = function () { if ($('bText').value.trim()) importBackup($('bText').value); else toast('먼저 백업 글자를 붙여 넣어 주세요'); };
    $('bFileBtn').onclick = function () { $('bFile').click(); };
    $('bFile').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { importBackup(String(rd.result)); }; rd.readAsText(f); this.value = '';
    };
    $('bClose').onclick = function () { $('backupOv').classList.remove('on'); drawTitle(); };
    $('sVerify').onclick = function () { $('setOv').classList.remove('on'); $('vOut').textContent = ''; $('vPlay').style.display = 'none'; $('verifyOv').classList.add('on'); };
    $('vCheck').onclick = function () { verifyCode($('vText').value); };
    $('vClose').onclick = function () { $('verifyOv').classList.remove('on'); };
    $('mapsBack').onclick = function () { show('title'); };
    $('guideBack').onclick = function () { show('title'); };
    $('sClose').onclick = function () { $('setOv').classList.remove('on'); drawTitle(); };
    $('sSound').onclick = toggleSound; $('pSound').onclick = toggleSound; $('bSound').onclick = toggleSound;
    $('sDmg').onclick = toggleDmg; $('pDmg').onclick = toggleDmg;
    $('sReset').onclick = function () {
      var b = $('sReset');
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = '한 번 더 누르면 모두 지워져요'; return; }
      b.dataset.arm = ''; var snd = prog.sound;
      lsDel(KEY); lsDel(RUN_KEY); prog = loadProg(); prog.sound = snd; saveProg();
      b.textContent = '지웠어요'; toast('진행 기록을 지웠어요');
    };
    $('bSpeed').onclick = function () { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1; $('bSpeed').textContent = G.speed + '×'; sfx('tap'); };
    $('bPause').onclick = function () { pause(true); };
    $('pResume').onclick = function () { pause(false); };
    $('pRestart').onclick = function () { pause(false); retryRun(); };
    $('pQuit').onclick = function () { saveRun(); G.paused = false; $('pauseOv').classList.remove('on'); renderMaps(); show('maps'); };
    $('eRetry').onclick = function () { sfx('tap'); retryRun(); };
    $('eMaps').onclick = function () { $('endOv').classList.remove('on'); renderMaps(); show('maps'); };
    $('eNext').onclick = function () { startGame(G.st.map + 1, {}); };
    $('callBtn').onclick = function () {
      var r = LG.callWave(G.st);
      if (r.ok) { if (G.mode !== 'wave') setMode('wave'); G.dirty = true; if (G.tut === 2) { G.tut = 3; showTip(); } }
    };
    $('bpClose').onclick = function () { G.sel = null; setMode('wave'); };
    $('tpClose').onclick = function () { setMode('wave'); };
    $('bpBuild').onclick = tryBuild;
    $('tpUp').onclick = function () {
      var r = LG.upgrade(G.st, G.tId);
      if (!r.ok) toast(r.err === 'gold' ? '골드가 부족해요' : '이미 최고 단계예요');
      else { refreshTower(); saveRun(); }
    };
    $('tpSell').onclick = function () {
      var b = $('tpSell');
      if (b.dataset.arm !== String(G.tId)) { b.dataset.arm = String(G.tId); b.textContent = '정말 팔까요?'; return; }
      b.dataset.arm = '';
      LG.sell(G.st, G.tId); setMode('wave'); saveRun();
    };
    $('tipSkip').onclick = endTut; $('tipOk').onclick = endTut;

    var board = $('board'), down = null;
    board.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; });
    board.addEventListener('pointerup', function (e) {
      if (!down) return;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14) boardTap(e.clientX, e.clientY);
      down = null;
    });
    root.addEventListener('resize', function () { resize(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && $('game').classList.contains('on')) { if (G.st && !G.st.result && !G.paused) pause(true); else saveRun(); } });
    root.addEventListener('pagehide', saveRun);
    doc.addEventListener('keydown', function (e) {
      if (!$('game').classList.contains('on') || !G.st) return;
      if ($('endOv').classList.contains('on')) { if (e.key === 'r' || e.key === 'R') $('eRetry').click(); return; }
      if (e.key === ' ') { e.preventDefault(); $('callBtn').click(); }
      else if (e.key === 'p' || e.key === 'Escape') { if (G.mode !== 'wave' && e.key === 'Escape') setMode('wave'); else pause(!G.paused); }
      else if (e.key === 'f') $('bSpeed').click();
      else if (G.mode === 'build' && /^[1-6]$/.test(e.key)) { var t = G.st.allowed[+e.key - 1]; if (t) { G.bType = t; refreshBuild(); } }
      else if (e.key === 'Enter' && G.mode === 'build') tryBuild();
      else if (e.key === 'u' && G.mode === 'tower') $('tpUp').click();
    });
    if (/\/tower-defense\/?/.test(root.location.pathname) || root.location.search.indexOf('hub=1') >= 0) {
      $('hubLink').innerHTML = '<a href="../index.html" style="color:var(--muted)">← 게임 목록으로</a>';
    }
    SND.set(prog.sound);
    setSoundIcons();
    drawTitle();
    // links: #daily opens today's challenge, #v=CODE checks a friend's result
    function route() {
      var h = root.location.hash || '';
      if (/^#v=/.test(h)) { $('vText').value = decodeURIComponent(h.slice(3)); $('verifyOv').classList.add('on'); verifyCode($('vText').value); }
      else if (h === '#daily' && prog.cleared[0] && !$('game').classList.contains('on')) startDaily();
      else if (h === '#weekly' && prog.cleared[0] && !$('game').classList.contains('on')) startWeekly();
    }
    route();
    root.addEventListener('hashchange', route);
    // offline play: register the games service worker when served over http(s)
    if ('serviceWorker' in navigator && /^https?:$/.test(root.location.protocol) && /\/tower-defense\/?/.test(root.location.pathname)) {
      try { navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(function () {}); } catch (e) { /* */ }
      [['manifest', '../manifest.webmanifest'], ['apple-touch-icon', '../icons/apple-touch-icon.png']].forEach(function (l) {
        var ln = doc.createElement('link'); ln.rel = l[0]; ln.href = l[1]; doc.head.appendChild(ln);
      });
    }
  }

  root.LGUI = { G: G, startGame: startGame, startDaily: startDaily, startWeekly: startWeekly, startChallenge: startChallenge, endGame: endGame, prog: function () { return prog; }, boardTap: boardTap, importBackup: importBackup, verifyCode: verifyCode };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
