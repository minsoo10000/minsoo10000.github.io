/* 통통 원정대 — screens, canvas drawing and touch. All rules live in engine.js (BB), all saving in save.js (BBS).
 * Calm screen: the arena never moves, zooms or shakes. Monsters slide one row after your volley, that's all. */
(function () {
  'use strict';
  var B = window.BB, S = window.BBS, A = window.BBA, ART = window.BBArt;
  function $(id) { return document.getElementById(id); }
  var store = null; try { store = window.localStorage; } catch (e) { store = null; }
  function load() { try { return S.migrate(store ? store.getItem(S.KEY) : null); } catch (e) { return S.defaults(); } }
  var d = load();
  function save() { try { if (store) store.setItem(S.KEY, JSON.stringify(d)); } catch (e) { /* storage full or blocked: keep playing */ } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  var st = null, challenge = null, paused = false, aiming = false, aimK = -1, frame = 0, flyFrames = 0, combo = 0;
  var fx = { flash: {}, parts: [], texts: [], disp: {}, last: {}, banner: null, hurt: 0, zap: [] };
  var timeouts = [];
  function later(f, ms) { timeouts.push(window.setTimeout(f, ms)); }

  // ---------------------------------------------------------------- screens
  var SCREENS = ['title', 'play', 'map', 'shop', 'codex', 'verify', 'settings'];
  var OVERLAYS = ['pick', 'pause', 'result', 'tut'];
  function show(id) {
    SCREENS.concat(OVERLAYS).forEach(function (s) { var e = $(s); if (e) e.classList.toggle('on', s === id); });
    if (OVERLAYS.indexOf(id) >= 0 && st) $('play').classList.add('on');
    if (id === 'title') renderTitle();
  }
  var toastT = 0;
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    var my = ++toastT; later(function () { if (my === toastT) t.classList.add('hidden'); }, ms || 1800);
  }
  function applySettings() {
    A.set(d.sound);
    document.body.className = 'theme-' + d.theme + (d.motion ? ' motion' : '');
    $('btnSpeed').textContent = '×' + d.speed;
  }
  function vib(ms) { if (d.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not on iPhone */ } }

  // ---------------------------------------------------------------- title
  function renderTitle() {
    var r = S.rankOf(d.xp);
    $('rankName').textContent = r.name;
    $('candyLine').textContent = '사탕 ' + fmt(d.candy);
    $('rankBar').style.width = Math.round(r.into / r.need * 100) + '%';
    var nu = S.nextUnlock(d);
    $('rankNext').textContent = nu ? '등급 ' + nu.rank + '에 열려요: ' + nu.name : '모든 것을 열었어요';
    var ml = '';
    d.missions.forEach(function (m, i) {
      var have = Math.min(m.need, S.TPL[m.t].scope === 'total' ? m.have : 0);
      ml += '<div class="mrow"><div class="mt">' + esc(S.missionText(m)) + (S.TPL[m.t].scope === 'total' ? '<div class="mbar"><i style="width:' + Math.round(have / m.need * 100) + '%"></i></div>' : '') +
        '</div><span class="mp">+' + S.reward(m).xp + ' XP</span>' + (d.swapReady ? '<button data-swap="' + i + '" aria-label="다른 임무로 바꾸기">바꾸기</button>' : '') + '</div>';
    });
    $('missionList').innerHTML = ml;
    $('swapHint').textContent = d.swapReady ? '원정 사이에 하나 바꿀 수 있어요' : '';
    var w = B.WORLDS[d.world];
    var sw = S.starOf(d, d.world);
    var resumeOk = d.run && d.run.key && d.run.log;
    var ns = S.journeyStage(d), si = B.stageInfo(ns), jg = d.journey ? B.newGame(d.journey.key) : null, carry = jg ? { hearts: jg.hearts, balls: jg.balls, power: jg.power } : null;
    $('playLabel').textContent = resumeOk ? '이어서 하기' : '스테이지 ' + ns;
    $('playSub').textContent = resumeOk ? '하던 곳부터 그대로' : B.WORLDS[si.land].name + ' ' + si.idx + '/10' + (si.boss ? ' · 두목' : '') +
      (carry ? ' · 하트 ' + carry.hearts + ' · 공 ' + carry.balls + ' · 힘 ' + carry.power : (d.journeyBest ? ' · 최고 스테이지 ' + d.journeyBest : ' · 쓰러지면 1부터'));
    $('resumeBox').classList.toggle('hidden', !resumeOk);
    if (resumeOk) $('resumeBox').textContent = '하던 판이 저장돼 있어요. 누르면 그대로 이어서 해요.';
    $('btnRun').classList.toggle('hidden', !!resumeOk);
    $('runInfo').textContent = w.name + (sw ? ' ★' + sw : '') + ' · ' + (d.worldClear[d.world] ? '깬 별 ' + Math.max(0, (d.starClear[d.world] | 0) - 1) + '/' + S.STARS : '다섯 판 이어 가기');
    var day = B.dayKey(), rec = d.daily[day];
    $('dailyInfo').textContent = B.WORLDS[B.dailyWorld(day)].name + ', 모두 같은 판' + (rec ? ' · 오늘 ' + fmt(rec.s) + '점' : '');
    $('bestLine').textContent = d.runs ? (d.journeyBest ? '최고 스테이지 ' + d.journeyBest + ' · ' : '') + '최고 ' + fmt(d.best) + '점 · 두목 ' + d.bossTotal + '마리' : '';
    var canBuy = S.JTRACK_IDS.some(function (id) { return d.candy >= S.jCost(d, id); }) || B.SHOP_IDS.some(function (id) { var c = S.shopCost(d, id, B.SHOP[id].max); return c && d.candy >= c; });
    $('shopDot').textContent = canBuy ? '●' : '';
    var cb = $('challengeBox');
    if (challenge) { cb.classList.remove('hidden'); cb.innerHTML = '<b>친구의 도전장</b><div class="small">' + esc(B.WORLDS[challenge.world].name) + ' 원정에서 ' + fmt(challenge.score) + '점. 같은 판으로 해 볼까요?</div><button class="ghost" id="btnChallenge">도전하기</button>'; }
    else cb.classList.add('hidden');
    var p = window.location.pathname || '';
    $('hubLink').innerHTML = p.indexOf('/games/') >= 0 ? '<a href="../" style="color:inherit">작은 게임 상자로</a>' : '';
  }

  // ---------------------------------------------------------------- runs
  function freeKey() {
    var seed = Math.floor(Math.random() * 2147483647);
    return B.freeKey(seed, S.unlockedUps(d, B.BASE_POOL), d.world, d.shop, S.starOf(d, d.world));
  }
  function resetFx() { fx = { flash: {}, parts: [], texts: [], disp: {}, last: {}, banner: null, hurt: 0, zap: [] }; combo = 0; flyFrames = 0; aiming = false; aimK = -1; }
  // starting something new while another saved run waits: that run ends as a rest stop (half rewards), never lost silently
  function closeSaved() {
    var old = B.replay(d.run.key, d.run.log); d.run = null;
    if (old && !old.over && old.log.length) { B.quit(old); S.recordRun(d, B.summary(old), {}); toast('하던 판은 쉬어 가기로 마쳤어요'); }
    save();
  }
  function begin(s, journey) {
    if (d.run && !(d.run.key === s.key && d.run.log === s.log.join(''))) closeSaved();
    s.journeyRun = !!journey;
    st = s; paused = false; resetFx(); syncDisp(true);
    d.run = { key: st.key, log: st.log.join(''), journey: st.journeyRun }; save();
    banner(bannerText());
    show('play'); sizeArena(); hud();
    if (st.phase === 'pick') showPick();
    if (st.over) finish();
  }
  // a journey stage in the middle waits to be finished first, so a fall can't be dodged by starting something else
  function journeyWaits(key) {
    if (!d.run || !d.run.journey || d.run.key === key) return false;
    toast('하던 스테이지 ' + (B.parseKey(d.run.key) || {}).stageNo + '를 먼저 이어서 해요'); return true;
  }
  function start(key, journey) {
    if (journeyWaits(key)) return false;
    var s = B.newGame(key); if (!s) { toast('이 원정은 열 수 없어요'); return false; }
    if (!d.tut) { d.tut = true; save(); begin(s, journey); show('tut'); return true; }
    begin(s, journey); return true;
  }
  function journeyKey() {
    var lv = S.journeyLv(d), pool = S.unlockedUps(d, B.BASE_POOL);
    if (d.journey && d.journey.key[0] === 'J' && B.newGame(d.journey.key)) return d.journey.key;
    if (d.journey && d.journey.key[0] === 'C') {
      // a journey from the version with a last stage: carry it into the endless one, same stage, same hearts, balls and picks
      var old = B.parseKey(d.journey.key);
      if (old) {
        var g = B.newGame(B.journeyKey(old.stageNo, pool, lv, { hearts: 1, balls: 5 + lv.balls, ups: old.carry.ups.filter(function (u) { return pool.indexOf(u) >= 0; }) }));
        if (g) {
          var k = B.journeyKey(old.stageNo, pool, lv, { hearts: Math.min(g.maxHearts, old.carry.hearts), balls: Math.max(g.balls, Math.min(g.ballCap, old.carry.balls)), ups: g.ups });
          if (B.newGame(k)) { d.journey = { key: k, n: old.stageNo }; return k; }
        }
      }
    }
    d.journey = null;
    return B.journeyKey(1, pool, lv);
  }
  function startJourney() { if (d.run && d.run.journey) return resume(); return start(journeyKey(), true); }
  function startFree() { return start(freeKey()); }
  function startStage(n) {
    var cur = S.journeyStage(d);
    if (n === cur) return startJourney();
    toast('스테이지는 1부터 차례로 가요. 지금은 스테이지 ' + cur + '예요'); return false;
  }
  function resume() {
    if (!d.run) return false;
    var s = B.replay(d.run.key, d.run.log);
    if (!s || s.over) { d.run = null; save(); return startFree(); }
    begin(s, d.run && d.run.journey); toast('하던 곳부터 이어서 해요'); return true;
  }
  function bannerText() {
    if (st.stageNo) return '스테이지 ' + st.stageNo + (st.bossAt ? ' · 두목' : st.waves > 1 ? ' · ' + st.stage + '/' + st.waves : '');
    return B.WORLDS[st.world].name + ' ' + st.stage + '/' + st.waves + (st.stage === st.bossAt ? ' · 두목' : '');
  }
  function persist() { if (st && !st.over) { d.run = { key: st.key, log: st.log.join(''), journey: !!st.journeyRun }; save(); } }

  // ---------------------------------------------------------------- hud
  function hud() {
    if (!st) return;
    var h = '';
    for (var i = 0; i < st.maxHearts; i++) h += i < st.hearts ? '♥' : '<span class="e">♥</span>';
    $('hHearts').innerHTML = h;
    $('hStage').textContent = st.stageNo ? '스테이지 ' + st.stageNo + ' · ' + B.WORLDS[st.world].name + (st.waves > 1 ? ' ' + st.stage + '/' + st.waves : '')
      : B.WORLDS[st.world].name + (st.star ? ' ★' + st.star : '') + ' ' + st.stage + '/' + st.waves + (st.mode === 'daily' ? ' · 오늘의 원정' : '');
    $('hScore').textContent = fmt(st.score);
    var sp = st.specials.length ? ' (특별 ' + st.specials.length + ')' : '';
    $('hBalls').textContent = '공 ' + st.balls + '개' + sp + (st.power > 1 ? ' · 힘 ' + st.power : '');
    $('hHint').textContent = st.phase === 'aim' ? (st.shots === 0 ? '누른 채로 겨누고, 떼면 쏴요' : '') : st.phase === 'fly' ? '탭하면 빨리 감기' : '';
  }

  // ---------------------------------------------------------------- canvas
  var cv = null, g = null, scale = 1, dpr = 1;
  function sizeArena() {
    cv = $('arena'); if (!cv || !cv.getContext) return;
    g = cv.getContext('2d'); if (!g) return;
    var vw = window.innerWidth || 380, vh = window.innerHeight || 700;
    var availW = Math.min(vw - 24, 460), availH = Math.max(320, vh - 170);
    scale = Math.min(availW / B.W, availH / B.H);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = Math.round(B.W * scale) + 'px'; cv.style.height = Math.round(B.H * scale) + 'px';
    cv.width = Math.round(B.W * scale * dpr); cv.height = Math.round(B.H * scale * dpr);
  }
  function syncDisp(snap) {
    if (!st) return;
    var seen = {};
    for (var i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; seen[e.id] = 1;
      var ty = e.row * B.CELL, o = fx.disp[e.id];
      if (!o) fx.disp[e.id] = o = { y: snap ? ty : ty - B.CELL * 0.6, a: snap ? 1 : 0 };
      o.ty = ty;
    }
    for (var k in fx.disp) if (!seen[k]) delete fx.disp[k];
  }
  function entRect(e) {
    var o = fx.disp[e.id], y = o ? o.y : e.row * B.CELL;
    return { x: e.col * B.CELL + 1, y: y + 1, w: e.w * B.CELL - 2, h: e.h * B.CELL - 2 };
  }
  function findEnt(id) { for (var i = 0; i < st.ents.length; i++) if (st.ents[i].id === id) return st.ents[i]; return null; }
  function centerOf(id) {
    var e = findEnt(id); if (e) { var r = entRect(e); fx.last[id] = [r.x + r.w / 2, r.y + r.h / 2]; }
    return fx.last[id] || [B.W / 2, B.H / 2];
  }
  function floatText(x, y, text, col, big) { fx.texts.push({ x: x, y: y, t: text, c: col || '#fff', life: 1, big: big }); if (fx.texts.length > 60) fx.texts.shift(); }
  function burst(x, y, col, n) {
    if (!d.motion) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.8;
      fx.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 1, c: col });
    }
    if (fx.parts.length > 260) fx.parts.splice(0, fx.parts.length - 260);
  }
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
        case 'hit': c = centerOf(e.id); fx.flash[e.id] = 1; combo++; floatText(c[0], c[1] - 8, '-' + e.n, e.src === 'fire' ? '#ffb07a' : '#fff'); A.hit(combo); break;
        case 'shield': fx.flash[e.id] = 0.6; A.shield(); break;
        case 'kill': c = centerOf(e.id); var en = findEnt(e.id); burst(c[0], c[1], FOE_TINT[en ? en.t : 'slime'], 10); A.kill(combo); vib(8); break;
        case 'coins': c = centerOf(e.id); burst(c[0], c[1], '#f2c94c', 12); floatText(c[0], c[1] - 14, '+' + e.n + ' 동전', '#ffd34d'); A.coin(); break;
        case 'orb': c = centerOf(e.id); floatText(c[0], c[1], '+1 공', '#ffffff', 1); burst(c[0], c[1], '#ffffff', 8); A.orb(); break;
        case 'heal': c = centerOf(e.id); floatText(c[0], c[1], '+♥', '#ff7aa2', 1); A.orb(); break;
        case 'boom': c = centerOf(e.id); burst(c[0], c[1], '#ff9a3d', 22); A.boom(); break;
        case 'zap': fx.zap.push({ row: e.row, life: 1 }); A.zap(); break;
        case 'freeze': A.freeze(); break;
        case 'first': c = centerOf(e.id); floatText(c[0], c[1] - 20, '첫 한 방 ×3', '#ffb84d', 1); break;
        case 'split': break;
        case 'hurt': fx.hurt = 1; A.hurt(); vib(30); break;
        case 'flee': c = centerOf(e.id); burst(c[0], c[1], '#cccccc', 6); break;
        case 'bossdown': c = centerOf(e.id); burst(c[0], c[1], '#ffd34d', 40); A.boss(); toast('두목을 쓰러뜨렸어요!', 2200); break;
        case 'syn': toast('숨은 짝: ' + B.SYNERGIES[e.id].name + ' · ' + B.SYNERGIES[e.id].text, 2600); break;
        case 'clear': A.clear(); break;
        case 'volley': if (e.dmg >= 30) floatText(B.W / 2, B.H - 60, '피해 ' + e.dmg + (e.kills ? ' · ' + e.kills + '마리' : ''), '#ffd34d', 1); break;
      }
    }
  }

  function draw(dt) {
    if (!g || !st) return;
    g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    var CELL = B.CELL, t = frame / 60;
    // arena
    g.fillStyle = getVar('--arena', '#1b2342'); g.fillRect(0, 0, B.W, B.H);
    if (LAND_TINT[st.world]) { g.fillStyle = LAND_TINT[st.world]; g.fillRect(0, 0, B.W, B.H); }
    g.fillStyle = getVar('--arena2', '#222c52');
    for (var r = 0; r < B.ROWS; r++) for (var c = 0; c < B.COLS; c++) if ((r + c) % 2 === 0) g.fillRect(c * CELL, r * CELL, CELL, CELL);
    // the line monsters must not cross
    g.fillStyle = 'rgba(255, 110, 110, ' + (0.1 + fx.hurt * 0.35) + ')'; g.fillRect(0, B.ROWS * CELL - 2, B.W, 3);
    if (fx.hurt > 0) { var grd = g.createLinearGradient ? g.createLinearGradient(0, B.H - 70, 0, B.H) : null; if (grd) { grd.addColorStop(0, 'rgba(255,90,110,0)'); grd.addColorStop(1, 'rgba(255,90,110,' + (fx.hurt * 0.35) + ')'); g.fillStyle = grd; g.fillRect(0, B.H - 70, B.W, 70); } }
    // zap lines
    for (var z = 0; z < fx.zap.length; z++) { var zz = fx.zap[z]; g.fillStyle = 'rgba(255, 230, 90, ' + (zz.life * 0.5) + ')'; g.fillRect(0, zz.row * CELL + CELL / 2 - 3, B.W, 6); }
    // monsters, crates, orbs
    for (var i = 0; i < st.ents.length; i++) {
      var e = st.ents[i]; if (e.dead) continue;
      var o = fx.disp[e.id] || { a: 1 }, rc = entRect(e);
      g.globalAlpha = o.a == null ? 1 : o.a;
      ART.foe(g, e.t, rc.x, rc.y, rc.w, rc.h, t, { flash: fx.flash[e.id] || 0, frozen: e.frozen }, st.world);
      g.globalAlpha = 1;
      var f = B.FOES[e.t];
      if (f.kind !== 'o') {
        if (f.boss) {
          var bw = rc.w - 16, frac = Math.max(0, e.hp / e.max);
          g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(rc.x + 8, rc.y - 9, bw, 7);
          g.fillStyle = '#ff6b8a'; g.fillRect(rc.x + 8, rc.y - 9, bw * frac, 7);
          label((e.name || B.WORLDS[st.world].boss) + ' ' + e.hp, rc.x + rc.w / 2, rc.y + rc.h - 8, 13);
        } else {
          label(String(e.hp), rc.x + rc.w / 2, rc.y + rc.h - 7, 13);
          if (e.shield > 0) { g.strokeStyle = 'rgba(120, 200, 255, 0.9)'; g.lineWidth = 2; ART.rr(g, rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2, 9); g.stroke(); label(String(e.shield), rc.x + rc.w - 7, rc.y + 11, 10, '#9fdcff'); }
          if (f.kind === 'm' && e.row + e.h >= B.ROWS && !e.frozen) { g.fillStyle = 'rgba(255, 120, 120, 0.9)'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('!', rc.x + 7, rc.y + 12); }
        }
      }
    }
    // aim guide and launcher
    var lx = st.lx, ly = B.H - B.R - 1;
    if (st.phase === 'aim' && aiming && aimK >= 0) {
      var pts = B.traceAim(st, aimK, st.guide ? 3 : 1);
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (var p = 1; p < pts.length; p++) {
        var ax = pts[p - 1][0], ay = pts[p - 1][1], bx = pts[p][0], by = pts[p][1], len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
        for (var s = 8; s < len; s += 12) { ART.circ(g, ax + (bx - ax) * s / len, ay + (by - ay) * s / len, p === 1 ? 2.2 : 1.6); g.fill(); }
      }
    }
    if (st.phase === 'aim' || st.phase === 'pick') {
      ART.ball(g, st.specials[0] || 'n', lx, ly, B.R + 1);
      label('×' + st.balls, lx, ly - 13, 12, '#ffffff');
    }
    // balls
    if (st.volley) {
      var v = st.volley;
      for (var bi = 0; bi < v.balls.length; bi++) { var b = v.balls[bi]; if (!b.done) ART.ball(g, b.type, b.x, b.y, B.R); }
      var left = v.list.length - v.launched; if (left > 0) label('×' + left, lx, ly - 13, 12, '#ffffff');
      ART.ball(g, 'n', lx, ly, B.R);
    }
    // particles and words
    for (var q = 0; q < fx.parts.length; q++) { var pt = fx.parts[q]; g.globalAlpha = Math.max(0, pt.life); g.fillStyle = pt.c; g.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3); }
    g.globalAlpha = 1;
    for (var w = 0; w < fx.texts.length; w++) { var tx = fx.texts[w]; g.globalAlpha = Math.max(0, Math.min(1, tx.life * 1.5)); label(tx.t, tx.x, tx.y, tx.big ? 15 : 12, tx.c); }
    g.globalAlpha = 1;
    if (fx.banner) {
      g.globalAlpha = Math.max(0, Math.min(1, fx.banner.life));
      g.fillStyle = 'rgba(10, 14, 30, 0.6)'; g.fillRect(0, B.H / 2 - 26, B.W, 52);
      label(fx.banner.t, B.W / 2, B.H / 2 + 6, 20, '#ffd34d');
      g.globalAlpha = 1;
    }
  }
  var varCache = {};
  function getVar(n, f) {
    if (varCache[n] && varCache[n].theme === d.theme) return varCache[n].v;
    var v = f; try { v = (window.getComputedStyle(document.body).getPropertyValue(n) || '').trim() || f; } catch (e) { v = f; }
    varCache[n] = { theme: d.theme, v: v }; return v;
  }
  function label(text, x, y, size, col) {
    g.font = 'bold ' + size + 'px -apple-system, "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.lineWidth = 3; g.strokeStyle = 'rgba(10, 12, 30, 0.85)'; g.strokeText(text, x, y);
    g.fillStyle = col || '#ffffff'; g.fillText(text, x, y);
  }

  function tick() {
    frame++;
    if (st && !paused) {
      if (st.phase === 'fly') {
        flyFrames++;
        var per = [1, 1, 2, 4][d.speed] || 1;
        if (flyFrames > 420) per *= 2;              // a long volley speeds up by itself
        for (var i = 0; i < per && st.phase === 'fly'; i++) { var done = B.stepVolley(st); handleEvents(); if (done) afterVolley(); }
      }
      // fades
      for (var k in fx.flash) { fx.flash[k] -= 0.12; if (fx.flash[k] <= 0) delete fx.flash[k]; }
      for (var id in fx.disp) { var o = fx.disp[id]; if (o.ty != null) o.y += (o.ty - o.y) * (d.motion ? 0.18 : 1); if (o.a < 1) o.a = Math.min(1, o.a + 0.08); }
      for (var p = fx.parts.length - 1; p >= 0; p--) { var pt = fx.parts[p]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.05; pt.life -= 0.03; if (pt.life <= 0) fx.parts.splice(p, 1); }
      for (var q = fx.texts.length - 1; q >= 0; q--) { var tx = fx.texts[q]; tx.y -= 0.4; tx.life -= 0.022; if (tx.life <= 0) fx.texts.splice(q, 1); }
      for (var z = fx.zap.length - 1; z >= 0; z--) { fx.zap[z].life -= 0.06; if (fx.zap[z].life <= 0) fx.zap.splice(z, 1); }
      if (fx.hurt > 0) fx.hurt = Math.max(0, fx.hurt - 0.02);
      if (fx.banner) { fx.banner.life -= 0.016; if (fx.banner.life <= 0) fx.banner = null; }
      draw();
    }
    if (window.requestAnimationFrame) window.requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- playing
  function fire(k) {
    if (!st || st.phase !== 'aim' || k < 0) return false;
    if (!B.input(st, B.aimCode(k))) return false;
    A.shoot(); combo = 0; flyFrames = 0; persist(); hud();
    return true;
  }
  function afterVolley() {
    syncDisp(false); hud(); persist();
    if (st.over) { later(finish, 900); return; }
    if (st.phase === 'pick') { later(showPick, 700); return; }
    if (st.turn && fx.hurt === 0) A.step();
  }
  // tests and the bot can skip the animation
  function aimNow(k) { if (!fire(k)) return false; while (st.phase === 'fly') { if (B.stepVolley(st)) { handleEvents(); afterVolley(); break; } handleEvents(); } flushLater(); return true; }
  function flushLater() { /* real timers run in the browser; the smoke test runs them itself */ }

  // touch: press anywhere, drag to aim, release to shoot. Drag below the launcher to cancel.
  function toArena(ev) { var r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale]; }
  function aimFromPoint(pt) { return B.aimFor(pt[0] - st.lx, pt[1] - (B.H - B.R)); }
  function bindArena() {
    var c = $('arena'); if (!c || !c.addEventListener) return;
    c.addEventListener('pointerdown', function (ev) {
      A.unlock(); if (!st) return;
      if (st.phase === 'fly') { d.speed = d.speed >= 3 ? 1 : d.speed + 1; save(); applySettings(); return; }
      if (st.phase !== 'aim' || paused) return;
      aiming = true; aimK = aimFromPoint(toArena(ev));
      try { c.setPointerCapture(ev.pointerId); } catch (e) { /* old browsers */ }
      ev.preventDefault && ev.preventDefault();
    });
    c.addEventListener('pointermove', function (ev) { if (aiming && st) aimK = aimFromPoint(toArena(ev)); });
    c.addEventListener('pointerup', function () { if (!aiming) return; aiming = false; var k = aimK; aimK = -1; if (k >= 0) fire(k); });
    c.addEventListener('pointercancel', function () { aiming = false; aimK = -1; });
  }
  document.addEventListener('keydown', function (ev) {
    if (!st || st.phase !== 'aim' || paused || !$('play').classList.contains('on')) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { aiming = true; if (aimK < 0) aimK = 90; aimK = Math.max(0, Math.min(180, aimK + (ev.key === 'ArrowLeft' ? -2 : 2))); }
    if ((ev.key === ' ' || ev.key === 'Enter') && aiming && aimK >= 0) { aiming = false; var k = aimK; aimK = -1; fire(k); }
  });

  // ---------------------------------------------------------------- pick an upgrade
  function iconCanvas(id, size) {
    var c = document.createElement('canvas'); c.width = size * 2; c.height = size * 2;
    var x = c.getContext && c.getContext('2d'); if (x) { x.scale(2, 2); ART.icon(x, id, size, st ? st.world : 'meadow'); }
    return c;
  }
  function showPick() {
    if (!st || st.phase !== 'pick') return;
    $('pickTitle').textContent = st.stageNo ? '스테이지 ' + st.stageNo + ' · ' + st.stage + '/' + st.waves + ' 깨기!' : B.WORLDS[st.world].name + ' ' + st.stage + '판 깨기!';
    $('pickSub').textContent = '하트 ' + st.hearts + '/' + st.maxHearts + ' · 다음 판에 가져갈 강화 하나를 골라요';
    var box = $('pickCards'); box.innerHTML = '';
    st.offer.forEach(function (u, i) {
      var b = document.createElement('button'); b.className = 'pcard'; b.setAttribute('data-pick', i);
      var synNote = '';
      B.SYN_IDS.forEach(function (sid) {
        var s = B.SYNERGIES[sid]; if (st.syn.indexOf(sid) >= 0) return;
        var j = s.need.indexOf(u); if (j < 0) return;
        if (st.ups.indexOf(s.need[1 - j]) >= 0) synNote = '숨은 짝이 켜져요: ' + s.name;
      });
      b.appendChild(iconCanvas(u, 48));
      var div = document.createElement('div');
      div.innerHTML = '<b>' + esc(B.UPS[u].name) + (d.codexU[u] ? '' : '<span class="tagn">처음</span>') + '</b><p>' + esc(B.UPS[u].text) + '</p>' + (synNote ? '<div class="syn">' + esc(synNote) + '</div>' : '');
      b.appendChild(div);
      box.appendChild(b);
    });
    $('btnReroll').classList.toggle('hidden', !(st.rerollsLeft > 0));
    show('pick');
  }
  function pick(i) {
    if (!st || st.phase !== 'pick') return false;
    if (!B.input(st, 'XYZ'.charAt(i))) return false;
    A.pick(); resetFx(); syncDisp(true); persist();
    handleEvents();
    banner(bannerText());
    show('play'); hud(); return true;
  }
  function reroll() { if (!st || !B.input(st, 'R')) return false; persist(); showPick(); return true; }

  // ---------------------------------------------------------------- end of a run
  var lastOut = null;
  function finish() {
    if (!st || !st.over || lastOut === st) return;
    lastOut = st;
    var sum = B.summary(st), code = B.shareCode(st);
    var out = S.recordRun(d, sum, { day: st.day, code: code, journey: !!st.journeyRun });
    var jr = st.chain && st.journeyRun;
    save(); A.end();
    var title = jr ? (out.journeyWin ? '모든 스테이지를 깼어요!' : st.cause === 'clear' ? '스테이지 ' + st.stageNo + ' 깸!' : st.cause === 'quit' ? '스테이지 ' + st.stageNo + '에서 멈췄어요' : '스테이지 ' + st.stageNo + '에서 쓰러졌어요')
      : st.stageNo ? (st.cause === 'clear' ? '스테이지 ' + st.stageNo + ' 깸!' : st.cause === 'quit' ? '쉬어 가기' : '스테이지 ' + st.stageNo + ', 다시 해 봐요')
      : st.cause === 'clear' ? '원정 성공!' : st.cause === 'quit' ? '쉬어 가기' : '오늘은 여기까지';
    $('resTitle').textContent = title;
    $('resScore').textContent = fmt(st.score);
    var stars = '';
    if (st.stageNo && st.cause === 'clear') { for (var si2 = 1; si2 <= 3; si2++) stars += si2 <= st.stars ? '★' : '<span class="e">★</span>'; }
    $('resBadge').innerHTML = stars ? '<div class="resStars">' + stars + '</div>' : '';
    if (!stars) $('resBadge').textContent = out.newWorld ? '새 땅이 열렸어요: ' + B.WORLDS[out.newWorld].name : out.newStar ? B.WORLDS[st.world].name + ' ★' + out.newStar + '이 열렸어요' : out.newBest ? '최고 기록!' : out.newDaily ? '오늘의 원정 기록' : '';
    var canUp = S.JTRACK_IDS.filter(function (id) { return d.candy >= S.jCost(d, id); }).length;
    var why = jr && st.cause !== 'clear' ? '다음 도전은 스테이지 1부터예요. 사탕, 상점 강화, 별은 그대로 남아요.' + (out.journeyBest ? '' : ' 이번 기록 스테이지 ' + (st.stageNo - 1) + ', 최고 ' + d.journeyBest + '.') + (canUp ? ' 지금 사탕으로 상점에서 강화할 수 있어요.' : '')
      : jr && out.journeyWin ? '별나라 두목까지 모두 넘었어요. 다음 도전은 다시 스테이지 1부터예요.'
      : jr && st.stageNo === B.STAGE_COUNT ? '별나라 두목까지 넘었어요! 81부터는 끝없는 길이에요. 땅이 다시 돌고 몬스터가 더 세져요.'
      : st.stageNo ? (st.cause === 'clear' ? (st.stars < 3 ? '하트를 잃지 않으면 별 세 개예요.' : '하트 하나 안 잃고 깼어요.') + (out.starGift ? ' 별 ' + S.GIFT_EVERY + '개마다 주는 사탕 ' + out.starGift + '개를 받았어요.' : '') + (st.bossAt ? ' ' + B.WORLDS[st.world].boss + '를 쓰러뜨렸어요.' : '')
        : st.cause === 'quit' ? '여기까지의 보상을 절반 받았어요.' : '몬스터가 너무 많이 내려왔어요. 모은 동전과 경험치는 남아요.')
      : st.cause === 'clear' ? B.WORLDS[st.world].boss + '를 쓰러뜨렸어요. 남은 하트도 점수가 돼요.'
      : st.cause === 'quit' ? '여기까지의 보상을 절반 받았어요.'
      : st.stagesCleared + '판을 깼어요. 모은 동전과 경험치는 그대로 남아요.';
    if (challenge && st.key === challenge.key) why += st.score >= challenge.score ? ' 친구 기록 ' + fmt(challenge.score) + '점을 넘었어요!' : ' 친구 기록까지 ' + fmt(challenge.score - st.score) + '점 남았어요.';
    $('resWhy').textContent = why;
    $('resStats').innerHTML = (jr ? [['하트', st.hearts + '/' + st.maxHearts], ['공', st.balls], ['힘', st.power], ['동전', st.coins]] : [['깬 판', st.stagesCleared + '/' + st.waves], ['쓰러뜨림', st.kills], ['동전', st.coins], ['한 번 최고', st.bestVolley]])
      .map(function (x) { return '<div><b>' + esc(x[1]) + '</b>' + esc(x[0]) + '</div>'; }).join('');
    $('resMissions').innerHTML = out.done.map(function (m) { return '<div class="ok">임무 완료: ' + esc(m.text) + ' (+' + m.xp + ' XP)</div>'; }).join('');
    var r = S.rankOf(d.xp);
    $('resRank').innerHTML = '<div class="rankTop"><b>' + esc(r.name) + '</b><span class="small">+' + out.xp + ' XP · 사탕 +' + out.candy + '</span></div><div class="bar"><i style="width:' + Math.round(r.into / r.need * 100) + '%"></i></div>' +
      (S.nextUnlock(d) ? '<div class="small">등급 ' + S.nextUnlock(d).rank + '에 열려요: ' + esc(S.nextUnlock(d).name) + '</div>' : '');
    var news = [];
    out.newUnlocks.forEach(function (u) { news.push('새로 열림: <b>' + esc(u.name) + '</b>'); });
    out.newFoes.forEach(function (f) { news.push('도감에 추가: ' + esc(B.FOES[f].name)); });
    out.newSyn.forEach(function (s) { news.push('숨은 짝 발견: <b>' + esc(B.SYNERGIES[s].name) + '</b>'); });
    $('resNew').innerHTML = news.slice(0, 6).join('<br>');
    $('btnShare').classList.toggle('hidden', !code);
    $('shareMsg').textContent = '';
    var hasNext = st.stageNo && st.cause === 'clear' && (st.chain ? !!sum.next : st.stageNo < B.STAGE_COUNT);
    $('btnAgain').textContent = jr ? (hasNext ? '다음 스테이지 ' + (st.stageNo + 1) : '스테이지 1부터 다시') : st.mode === 'daily' ? '오늘의 원정 다시' : st.stageNo ? '스테이지 도전 ' + S.journeyStage(d) : '다시 떠나기';
    $('btnRetry').classList.toggle('hidden', !hasNext || !!st.chain);
    show('result');
  }
  function quit() { if (!st || st.over) return false; B.quit(st); finish(); return true; }

  // ---------------------------------------------------------------- other screens
  function renderStages() {
    var html = '', next = S.journeyStage(d), far = Math.max(next, (d.stageTop | 0) + 1);
    for (var li = 0; li < B.LANDS.length; li++) {
      var land = B.LANDS[li], first = li * B.PER_LAND + 1;
      if (first > far + B.PER_LAND && li > 1) { html += '<div class="land"><div class="landHead"><b>' + esc(B.WORLDS[land].name) + '</b><span class="small">앞 땅 두목을 넘기면 보여요</span></div></div>'; break; }
      var got = 0, cells = '';
      for (var n = first; n < first + B.PER_LAND; n++) {
        var sv = d.stageStars[n] | 0, open = S.stageOpen(d, n), info = B.stageInfo(n), str = '';
        got += sv; for (var k = 1; k <= 3; k++) str += k <= sv ? '★' : '';
        cells += '<button class="sbtn' + (info.boss ? ' boss' : '') + (n === next ? ' next' : '') + (open || n === next ? '' : ' locked') + '" data-stage="' + n + '">' + n + '<small>' + (info.boss && !sv ? '두목' : str) + '</small></button>';
      }
      html += '<div class="land"><div class="landHead"><b>' + esc(B.WORLDS[land].name) + '</b><span class="small">별 ' + got + '/30 · 두목 ' + esc(B.WORLDS[land].boss) + '</span></div><div class="sgrid">' + cells + '</div></div>';
    }
    html += '<div class="land"><div class="landHead"><b>끝없는 길</b><span class="small">81부터 땅이 다시 돌고 몬스터가 계속 세져요' + (d.journeyBest > B.STAGE_COUNT ? ' · 최고 스테이지 ' + d.journeyBest : '') + '</span></div></div>';
    $('stageMap').innerHTML = html;
  }
  function renderMap() {
    renderStages();
    var html = '';
    S.WORLD_ORDER.forEach(function (w) {
      var open = S.worldOpen(d, w), W = B.WORLDS[w], n = d.worldStage[w] || 0;
      var dots = ''; for (var i = 1; i <= 5; i++) dots += i <= n ? '●' : '○';
      html += '<button class="item' + (d.world === w ? ' sel' : '') + (open ? '' : ' locked') + '" data-world="' + w + '"><canvas data-icon="boss" data-w="' + w + '" width="88" height="88"></canvas><div class="it"><b>' + esc(W.name) + (d.worldClear[w] ? ' ✓' : '') + '</b><span>' +
        (open ? '<span class="dots">' + dots + '</span> 두목: ' + esc(W.boss) + (d.worldBest[w] ? ' · 최고 ' + fmt(d.worldBest[w]) + '점' : '') : '앞 땅의 두목을 쓰러뜨리면 열려요') + '</span></div></button>';
      var so = S.starsOpen(d, w);
      if (open && so > 0) {
        html += '<div class="stars">';
        for (var k = 0; k <= so; k++) html += '<button class="star' + (d.world === w && S.starOf(d, w) === k ? ' sel' : '') + ((d.starClear[w] | 0) > k ? ' done' : '') + '" data-star="' + w + ':' + k + '">' + (k ? '★' + k : '보통') + '</button>';
        html += '</div>';
      }
    });
    $('mapList').innerHTML = html;
    var th = [{ id: 'base', name: '밤하늘' }].concat(S.UNLOCKS.filter(function (u) { return u.kind === 'theme'; }));
    $('themeList').innerHTML = th.map(function (u) {
      var ok = S.unlocked(d, u.id, 'theme');
      return '<button class="item' + (d.theme === u.id ? ' sel' : '') + (ok ? '' : ' locked') + '" data-theme="' + u.id + '"><div class="it"><b>' + esc(u.name) + '</b><span>' + (ok ? (d.theme === u.id ? '쓰는 중' : '누르면 바꿔요') : '등급 ' + u.rank + '에 열려요') + '</span></div></button>';
    }).join('');
    paintIcons($('mapList'));
  }
  function paintIcons(root) {
    var list = root.querySelectorAll ? root.querySelectorAll('canvas[data-icon]') : [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i], x = c.getContext && c.getContext('2d'); if (!x) continue;
      var size = c.width / 2; x.setTransform(2, 0, 0, 2, 0, 0);
      if (c.getAttribute('data-icon') === 'boss') ART.foe(x, 'boss', 2, 10, size - 4, size * 0.66, 0, {}, c.getAttribute('data-w'));
      else ART.icon(x, c.getAttribute('data-icon'), size, 'meadow');
    }
  }
  function renderShop() {
    $('candyNow').textContent = fmt(d.candy);
    var jl = S.journeyLv(d), now = { power: '시작 힘 ' + (1 + jl.power), balls: '시작 공 ' + (5 + jl.balls), hearts: '시작 하트 ' + (3 + jl.hearts), candy: '사탕 +' + (10 * (d.jshop.candy | 0)) + '%' };
    $('jshopList').innerHTML = S.JTRACK_IDS.map(function (id) {
      var t = S.JTRACKS[id], lv = d.jshop[id] | 0, c = S.jCost(d, id);
      return '<div class="item"><div class="it"><b>' + esc(t.name) + ' Lv ' + lv + '</b><span>' + esc(t.text) + ' · 지금 ' + esc(now[id]) + ' · 사탕 ' + fmt(c) + '개</span></div><button class="act" data-jbuy="' + id + '"' + (d.candy >= c ? '' : ' disabled') + '>올리기</button></div>';
    }).join('');
    $('shopList').innerHTML = B.SHOP_IDS.map(function (id) {
      var s = B.SHOP[id], lv = d.shop[id] | 0, c = S.shopCost(d, id, s.max), dots = '';
      for (var i = 0; i < s.max; i++) dots += i < lv ? '●' : '○';
      return '<div class="item"><div class="it"><b>' + esc(s.name) + '</b><span><span class="dots">' + dots + '</span>' + (c ? ' · 사탕 ' + c + '개' : ' · 다 배웠어요') + '</span></div><button class="act" data-buy="' + id + '"' + (c && d.candy >= c ? '' : ' disabled') + '>' + (c ? '사기' : '완료') + '</button></div>';
    }).join('');
  }
  function renderCodex() {
    var foes = B.FOE_IDS.concat(['ball', 'heart']);
    $('codexFoes').innerHTML = foes.map(function (f) {
      var seen = d.codexF[f]; return '<div class="ct' + (seen ? '' : ' locked') + '"><canvas data-icon="' + f + '" width="104" height="104"></canvas>' + (seen ? esc(B.FOES[f].name) + (d.codexK[f] ? '<br>' + d.codexK[f] : '') : '?') + '</div>';
    }).join('');
    $('codexUps').innerHTML = B.UP_IDS.map(function (u) {
      var ok = d.codexU[u]; return '<div class="cx' + (ok ? '' : ' locked') + '"><canvas data-icon="' + u + '" width="68" height="68"></canvas><div><b>' + (ok ? esc(B.UPS[u].name) : '?') + '</b>' + (ok ? esc(B.UPS[u].text) : '아직 고르지 않았어요') + '</div></div>';
    }).join('');
    $('codexSyn').innerHTML = B.SYN_IDS.map(function (s) {
      var ok = d.codexS[s], S2 = B.SYNERGIES[s];
      return '<div class="cx' + (ok ? '' : ' locked') + '"><div><b>' + (ok ? esc(S2.name) : '숨은 짝 ?') + '</b>' + (ok ? esc(B.UPS[S2.need[0]].name + ' + ' + B.UPS[S2.need[1]].name + ': ' + S2.text) : '어떤 두 강화를 함께 고르면 켜져요') + '</div></div>';
    }).join('');
    $('codexBoss').innerHTML = B.LANDS.map(function (w, i) {
      var ok = d.worldClear[w] || (d.stageTop | 0) >= (i + 1) * B.PER_LAND; return '<div class="cx' + (ok ? '' : ' locked') + '"><canvas data-icon="boss" data-w="' + w + '" width="68" height="68"></canvas><div><b>' + (ok ? esc(B.WORLDS[w].boss) : '?') + '</b>' + esc(B.WORLDS[w].name) + '</div></div>';
    }).join('');
    paintIcons($('codex'));
  }
  function renderSettings() { $('setSound').checked = d.sound; $('setVib').checked = d.vib; $('setMotion').checked = d.motion; }

  // ---------------------------------------------------------------- challenge links
  function readHash() {
    var h = String(window.location.hash || '');
    var m = /^#c=(BB1-[^&]+)/.exec(h);
    if (m) {
      var code = decodeURIComponent(m[1]), v = B.verify(code);
      if (v.ok) challenge = { key: v.key, score: v.score, world: v.world, code: code };
      else toast('도전장 코드가 맞지 않아요');
    }
    return h === '#daily' ? 'daily' : null;
  }

  // ---------------------------------------------------------------- wiring
  function on(id, f) { var e = $(id); if (e) e.addEventListener('click', function (ev) { A.unlock(); f(ev); }); }
  on('btnPlay', function () { if (d.run) resume(); else startJourney(); });
  on('btnDaily', function () { start(B.dailyKey(B.dayKey())); });
  on('btnMap', function () { renderMap(); show('map'); });
  on('btnShop', function () { renderShop(); show('shop'); });
  on('btnCodex', function () { renderCodex(); show('codex'); });
  on('btnVerify', function () { $('verifyOut').textContent = ''; $('btnTryIt').classList.add('hidden'); show('verify'); });
  on('btnSettings', function () { renderSettings(); show('settings'); });
  on('btnPause', function () {
    paused = true;
    var j = st && st.chain && st.journeyRun;
    $('pauseNote').textContent = j ? '판은 그대로 저장돼요. 여기서 마치면 다음 도전은 스테이지 1부터예요.' : '판은 그대로 저장돼요. 언제든 이어서 하면 돼요.';
    $('btnGiveUp').textContent = j ? '여기서 마치기 (다음엔 1부터)' : '여기서 마치고 보상 받기';
    show('pause');
  });
  on('btnResume', function () { paused = false; show('play'); });
  on('btnHome', function () { paused = true; persist(); st = null; show('title'); });
  on('btnGiveUp', function () { paused = false; quit(); });
  on('btnSpeed', function () { d.speed = d.speed >= 3 ? 1 : d.speed + 1; save(); applySettings(); });
  on('btnReroll', function () { reroll(); });
  on('btnRetry', function () { if (st && st.stageNo && !st.chain) start(st.key); });
  on('btnRun', function () { if (d.run) resume(); else startFree(); });
  on('btnAgain', function () {
    if (st && st.chain && st.journeyRun) { startJourney(); return; }
    if (st && st.stageNo) { startJourney(); return; }     // an old single-stage save leads into the journey
    if (st && st.mode === 'daily') start(st.key); else if (challenge && st && st.key === challenge.key) start(st.key); else startFree(); });
  on('btnMenu', function () { st = null; show('title'); });
  on('btnTutOk', function () { show(st ? 'play' : 'title'); });
  on('btnTut', function () { show('tut'); });
  on('btnShare', function () {
    if (!st) return; var code = B.shareCode(st); if (!code) return;
    var base = String(window.location.href || '').split('#')[0];
    var text = '통통 원정대 ' + B.WORLDS[st.world].name + ' 원정 ' + fmt(st.score) + '점. 같은 판으로 이겨 볼래요?\n' + base + '#c=' + code;
    $('shareMsg').textContent = text;
    try { navigator.clipboard.writeText(text).then(function () { toast('복사했어요'); }, function () { /* show the text instead */ }); } catch (e) { /* show the text instead */ }
  });
  on('btnDoVerify', function () {
    var v = B.verify($('verifyIn').value);
    if (v.ok) { $('verifyOut').textContent = '맞아요. ' + (v.stageNo ? '스테이지 ' + v.stageNo + (v.stars ? ' 별 ' + v.stars + '개' : '') : B.WORLDS[v.world].name + ' 원정, ' + v.stages + '판') + ', ' + fmt(v.score) + '점이에요.'; challenge = { key: v.key, score: v.score, world: v.world }; $('btnTryIt').classList.remove('hidden'); }
    else $('verifyOut').textContent = v.err === 'code' ? '코드 모양이 맞지 않아요.' : v.err === 'moves' ? '이 코드대로 다시 해 볼 수 없어요.' : '다시 해 보니 ' + fmt(v.score) + '점이에요. 적힌 점수와 달라요.';
  });
  on('btnTryIt', function () { if (challenge) start(challenge.key); });
  on('btnBackup', function () {
    var text = S.makeBackup(function (k) { return store ? store.getItem(k) : null; });
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'bounce-brigade-backup.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      $('backupMsg').textContent = '백업 파일을 내려받았어요.';
    } catch (e) { $('backupMsg').textContent = '이 화면에서는 내려받을 수 없어요.'; }
  });
  on('btnRestore', function () { $('restoreFile').click(); });
  var rf = $('restoreFile');
  if (rf) rf.addEventListener('change', function () {
    var f = rf.files && rf.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var b = S.readBackup(r.result);
      if (!b.ok) { $('backupMsg').textContent = '읽을 수 없는 파일이에요.'; return; }
      try { for (var k in b.entries) store.setItem(k, b.entries[k]); } catch (e) { /* ignore */ }
      d = load(); applySettings(); $('backupMsg').textContent = '불러왔어요.';
    };
    r.readAsText(f);
  });
  ['setSound', 'setVib', 'setMotion'].forEach(function (id) {
    var e = $(id); if (!e) return;
    e.addEventListener('change', function () { d.sound = $('setSound').checked; d.vib = $('setVib').checked; d.motion = $('setMotion').checked; save(); applySettings(); });
  });
  // clicks inside lists
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var b = t.closest('[data-back]'); if (b) { show('title'); return; }
    b = t.closest('[data-swap]'); if (b) { S.swapMission(d, +b.getAttribute('data-swap')); save(); renderTitle(); return; }
    b = t.closest('[data-pick]'); if (b) { pick(+b.getAttribute('data-pick')); return; }
    b = t.closest('[data-world]'); if (b) { var w = b.getAttribute('data-world'); if (S.worldOpen(d, w)) { d.world = w; save(); renderMap(); } return; }
    b = t.closest('[data-stage]'); if (b) { startStage(+b.getAttribute('data-stage')); return; }
    b = t.closest('[data-star]'); if (b) { var ps = b.getAttribute('data-star').split(':'); if (S.worldOpen(d, ps[0])) { d.world = ps[0]; d.starSel[ps[0]] = +ps[1]; save(); renderMap(); } return; }
    b = t.closest('[data-theme]'); if (b) { var th = b.getAttribute('data-theme'); if (S.unlocked(d, th, 'theme')) { d.theme = th; save(); applySettings(); renderMap(); } return; }
    b = t.closest('[data-jbuy]'); if (b) { var jid = b.getAttribute('data-jbuy'); if (S.jBuy(d, jid)) { save(); renderShop(); toast(S.JTRACKS[jid].name + ' Lv ' + d.jshop[jid] + '!'); } return; }
    b = t.closest('[data-buy]'); if (b) { var id = b.getAttribute('data-buy'); if (S.buy(d, id, B.SHOP[id].max)) { save(); renderShop(); toast('샀어요: ' + B.SHOP[id].name); } return; }
    b = t.closest('#btnChallenge'); if (b && challenge) { start(challenge.key); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && st && !st.over && $('play').classList.contains('on')) { paused = true; persist(); show('pause'); } });
  window.addEventListener && window.addEventListener('resize', function () { if (st) sizeArena(); });

  applySettings();
  bindArena();
  var go = readHash();
  show('title');
  if (go === 'daily') start(B.dailyKey(B.dayKey()));
  if (window.requestAnimationFrame) window.requestAnimationFrame(tick);

  window.BBUI = {
    start: start, startFree: startFree, resume: resume, state: function () { return st; }, data: function () { return d; },
    startStage: startStage, startJourney: startJourney, aim: aimNow, pick: pick, reroll: reroll, quit: quit, finish: finish, tick: tick, show: show
  };
})();
