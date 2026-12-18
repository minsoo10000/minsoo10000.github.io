/* 모닥불 원정대 — screens and input. The rules live in engine.js; this file shows them and passes taps on.
 * The battle scene stays still at the top; menus scroll underneath it. */
(function (root) {
  'use strict';
  var doc = root.document, IA = root.IA, IAS = root.IAS, IAR = root.IAR, IAA = root.IAA, D = root.IAD;
  var LS = null; try { LS = root.localStorage; } catch (e) { /* private mode */ }
  function $(id) { return doc.getElementById(id); }
  function load() { var raw = null; try { raw = LS && LS.getItem(IAS.KEY); } catch (e) { } return IAS.migrate(raw); }
  var d = load(), G = null, tab = 'party', lastFrame = 0, saveAcc = 0, uiAcc = 0, dotAcc = 9, joinQ = [], panelDirty = false, open = null, pickCb = null;
  function save() { d.lastSeen = Date.now(); try { LS && LS.setItem(IAS.KEY, JSON.stringify(d)); } catch (e) { } }

  // ---------------------------------------------------------------- helpers
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var UNITS = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
  function fmt(n) {
    n = Math.floor(n || 0);
    if (n < 10000) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    for (var i = 0; i < UNITS.length; i++) if (n >= UNITS[i][0]) { var v = n / UNITS[i][0]; return (v >= 100 ? Math.floor(v) : v.toFixed(1).replace(/\.0$/, '')) + UNITS[i][1]; }
    return String(n);
  }
  function dur(s) { var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + '시간' + (m ? ' ' + m + '분' : '') : m + '분'; }
  var toastT = 0;
  function toast(msg, ms) { var t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, ms || 2400); }
  function H(id) { return IA.HERO[id]; }
  function roleLine(id) { var h = H(id); return D.ROLES[h.role].name + ' · ' + D.ORIGINS[h.origin] + ' 출신' + (h.tier > 1 ? ' · ' + (h.tier === 2 ? '★★' : '★★★') : ' · ★'); }
  function inParty(id) { return IA.party(d).indexOf(id) >= 0; }
  function today() { return IA.dayKey(); }
  function portraitHTML(id, cls) { return '<canvas data-hero="' + id + '" width="108" height="108"' + (cls ? ' class="' + cls + '"' : '') + '></canvas>'; }
  function drawPortraits(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    var list = rootEl.querySelectorAll('canvas[data-hero],canvas[data-mob]');
    for (var i = 0; i < list.length; i++) {
      var c = list[i], g = c.getContext && c.getContext('2d'); if (!g) continue;
      g.clearRect(0, 0, c.width, c.height);
      var id = c.getAttribute('data-hero'), mob = c.getAttribute('data-mob'), k = c.width / 108;
      g.save(); g.scale(k, k);
      if (id) { var h = H(id); IAR.drawHero(g, { id: id, role: h.role }, 54, 98, 1, 1.55); }
      else { var M = D.MOBS[mob]; IAR.drawFoe(g, { mob: mob, slot: 0, boss: false }, 58, M.shape === 'flyer' || M.shape === 'eye' ? 118 : 92, 1, false); }
      g.restore();
      if (c.getAttribute('data-locked')) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,16,30,0.92)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
    }
  }
  function gearDots(id) {
    var g = d.heroes[id].g;
    return ['w', 'a', 'c'].map(function (s) { var it = g[s]; return '<span class="dot" title="' + D.SLOTS[s] + '" style="' + (it ? 'background:' + D.RARITY[it.r].c : '') + '"></span>'; }).join('');
  }
  function liveRefresh() { if (IA.refresh(G) === 'restart') IAR.reset(); }

  // ---------------------------------------------------------------- header
  function hud() {
    var b = G.b;
    $('hFloor').textContent = b.mode === 'daily' ? '오늘의 던전 ' + (b.daily.i + 1) + '/5 · ' + b.place.region.name : IA.floorName(b.n);
    var w = b.mode === 'daily' && b.daily.i === 4 ? '우두머리' : '무리 ' + Math.min(b.wave + 1, b.waves) + '/' + b.waves;
    $('hWave').textContent = w + (G.retryN ? ' · ' + G.retry + '번 더 돌고 ' + G.retryN + '층에 다시 도전' : !d.auto && d.cur <= d.best ? ' · 이 층을 계속 돌아요' : '');
    $('hGold').textContent = fmt(d.gold); $('hEmber').textContent = fmt(d.embers);
    $('hPower').textContent = '원정대 힘 ' + fmt(IA.power(d));
    var A = $('btnAuto'); A.textContent = d.auto ? '자동 전진 켜짐' : '자동 전진 꺼짐'; A.classList.toggle('on', d.auto);
    var target = G.retryN || (d.cur <= d.best ? d.best + 1 : 0), R = $('btnRetry');
    R.classList.toggle('hidden', !target || b.mode === 'daily'); if (target) { R.textContent = target + '층 지금 도전'; R.dataset.n = target; R.classList.add('warm'); }
    $('btnLeaveDaily').classList.toggle('hidden', b.mode !== 'daily');
    var tag = $('dailyTag'); tag.classList.toggle('hidden', b.mode !== 'daily'); if (b.mode === 'daily') tag.textContent = b.rule.name + ' · ' + b.rule.desc;
  }
  function dots() {
    var better = d.inv.some(function (it) { return IA.party(d).some(function (id) { return IA.itemScore(it, H(id).role) > IA.itemScore(d.heroes[id].g[it.s], H(id).role); }); });
    $('bagDot').classList.toggle('on', better);
    $('campDot').classList.toggle('on', D.CAMP.some(function (c) { var k = IA.campCost(d, c.id); return k && d.embers >= k; }));
    var rec = d.daily[today()]; $('mapDot').classList.toggle('on', !(rec && rec.done));
  }
  function markCosts() {
    var p = $('panel'); if (!p.querySelectorAll) return;
    var list = p.querySelectorAll('[data-gold],[data-ember]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i], g = el.getAttribute('data-gold'), e = el.getAttribute('data-ember');
      el.disabled = (g != null && d.gold < +g) || (e != null && d.embers < +e);
    }
  }

  // ---------------------------------------------------------------- tabs
  function setTab(t) {
    tab = t;
    var bs = doc.querySelectorAll('.tabs button'); for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-tab') === t);
    renderPanel();
  }
  function renderPanel() {
    var p = $('panel'), html = tab === 'party' ? partyHTML() : tab === 'bag' ? bagHTML() : tab === 'map' ? mapHTML() : tab === 'camp' ? campHTML() : codexHTML();
    p.innerHTML = html; drawPortraits(p); markCosts(); panelDirty = false;
  }

  function lvButton(id) { var c = IA.levelCost(d, id); return '<button class="btn" data-act="lv" data-id="' + id + '" data-gold="' + c + '">성장<small>' + fmt(c) + '</small></button>'; }
  function partyHTML() {
    var ids = IA.party(d), syn = IA.synergies(ids), s = '';
    s += '<h3>원정대 ' + ids.length + '/' + IA.seats(d) + '<span class="small">앞에서부터 싸워요</span></h3>';
    ids.forEach(function (id) {
      var st = IA.heroStats(d, id, ids);
      s += '<div class="card hero">' + portraitHTML(id) + '<div class="info" data-act="hero" data-id="' + id + '"><div class="nm">' + esc(H(id).name) + '<span>Lv ' + d.heroes[id].lv + ' · ' + D.ROLES[H(id).role].name + '</span></div>' +
        '<div class="small">체력 ' + fmt(st.hp) + ' · 공격 ' + fmt(st.atk) + '</div><div class="gear">' + gearDots(id) + '</div></div>' + lvButton(id) + '</div>';
    });
    s += '<div class="row"><button class="ghost" data-act="trainAll">금화로 모두 키우기</button>' + (d.camp.tutor ? '<button class="ghost" data-act="tutor">훈련 교관 ' + (d.tutorOn ? '켜짐' : '꺼짐') + '</button>' : '') + '</div>';
    s += '<h3>짝 효과</h3><div class="card">' + (syn.length ? syn.map(function (x) { return '<span class="syn">' + esc(x.name) + ' · ' + esc(x.desc) + '</span>'; }).join('') : '<span class="small">같은 고향 동료 둘, 또는 방패와 치유사처럼 잘 맞는 역할이 모이면 생겨요.</span>') + '</div>';
    var bench = d.order.filter(function (id) { return d.heroes[id] && ids.indexOf(id) < 0; });
    s += '<h3>쉬는 동료<span class="small">' + IA.ownedCount(d) + '/' + D.HEROES.length + '명 만남</span></h3>';
    if (bench.length) {
      s += '<div class="bench">' + bench.map(function (id) {
        return '<div class="card hero" data-act="hero" data-id="' + id + '">' + portraitHTML(id) + '<div class="info"><div class="nm">' + esc(H(id).name) + '</div><div class="small">Lv ' + d.heroes[id].lv + ' · ' + D.ROLES[H(id).role].name + '</div></div></div>';
      }).join('') + '</div>';
    } else s += '<p class="small">' + esc(nextMeetLine()) + '</p>';
    return s;
  }
  function nextMeetLine() {
    var n = null; D.HEROES.forEach(function (h) { if (!n && !d.heroes[h.id]) n = h; });
    return n ? '다음 동료: ' + IA.meetText(n) : '동료를 모두 만났어요.';
  }

  function bagHTML() {
    var s = '<h3>가방 ' + d.inv.length + '/' + IA.invCap(d) + '<span class="small">상자에서 나온 장비</span></h3>';
    s += '<div class="row"><button class="ghost" data-act="autoEquip">좋은 장비 입히기</button><button class="ghost" data-act="sellSpare">남는 장비 팔기</button></div>';
    s += '<p class="small">남는 장비 팔기는 원정대 누구에게도 더 좋지 않은 것만 팔아요. 영웅·전설 장비는 직접 팔 때만 팔려요. 가방이 차면 새 장비는 금화로 바뀌어요.</p>';
    var items = d.inv.slice().sort(function (a, b) { return b.r - a.r || b.l - a.l; });
    if (!items.length) return s + '<div class="card small">아직 비어 있어요. 층을 지날 때 상자가 나와요. 우두머리는 장비를 꼭 두 개 줘요.</div>';
    s += '<div class="card">' + items.map(function (it) {
      var who = null, gainBy = 0;
      IA.party(d).forEach(function (id) { var role = H(id).role, dlt = IA.itemScore(it, role) - IA.itemScore(d.heroes[id].g[it.s], role); if (dlt > gainBy) { gainBy = dlt; who = id; } });
      var v = IA.salvageValue(it);
      return '<div class="item"><span class="gem" style="background:' + D.RARITY[it.r].c + '">' + D.SLOTS[it.s][0] + '</span><div class="info"><div class="nm" style="color:' + D.RARITY[it.r].c + '">' + esc(IA.itemName(it)) + '</div>' +
        '<div class="small">' + esc(IA.itemLine(it)) + ' · ' + it.l + '층' + (who ? ' · <span class="up">' + esc(H(who).name) + '에게 더 좋아요</span>' : '') + '</div></div>' +
        '<button class="btn" data-act="equipPick" data-item="' + it.id + '">입히기</button><button class="btn soft" data-act="sell" data-item="' + it.id + '">팔기<small>' + fmt(v.gold) + (v.embers ? ' · 불씨 ' + v.embers : '') + '</small></button></div>';
    }).join('') + '</div>';
    return s;
  }

  function mapHTML() {
    var s = '', key = today(), plan = IA.dailyPlan(key, d), rec = d.daily[key];
    s += '<h3>오늘의 던전<span class="small">날마다 바뀌어요</span></h3><div class="card"><div class="reg"><div><b>' + esc(D.REGIONS[plan.ri].name) + ' · ' + esc(plan.rule.name) + '</b><div class="small">' + esc(plan.rule.desc) + ' · 5층, 마지막은 우두머리</div>' +
      '<div class="small">' + (rec && rec.done ? '오늘 보상을 받았어요. 다시 해도 괜찮아요.' : '처음 끝까지 가면 불씨 3개와 빛나는 장비' + (rec ? ' · 오늘 ' + rec.best + '층까지 갔어요' : '')) + '</div></div>' +
      '<button class="btn" data-act="daily">' + (G.b.mode === 'daily' ? '진행 중' : '도전') + '</button></div></div>';
    s += '<h3>지역<span class="small">층을 눌러 그곳을 돌아요</span></h3>';
    var top = Math.min(D.REGIONS.length - 1, Math.floor(d.best / 10));
    for (var ri = 0; ri <= top; ri++) {
      var reg = D.REGIONS[ri], start = ri * 10 + 1, cleared = Math.max(0, Math.min(10, d.best - ri * 10));
      if (reg.endless) { start = Math.max(61, d.best - 8); }
      s += '<div class="card"><div class="reg"><b>' + esc(reg.name) + '</b><span class="small">' + (reg.endless ? '가장 멀리 ' + Math.max(0, d.best - 60) + '층' : cleared + '/10층') + '</span></div><div class="floors">';
      for (var n = start; n < start + 10; n++) {
        var p = IA.place(n), cls = (n <= d.best ? 'done ' : '') + (n === G.b.n && G.b.mode === 'farm' ? 'cur ' : '') + (p.boss ? 'boss' : '');
        s += '<button class="' + cls + '" data-act="floor" data-n="' + n + '"' + (n > d.best + 1 ? ' disabled' : '') + '>' + (p.boss ? '♛' : p.f) + '</button>';
      }
      s += '</div>';
      D.HEROES.forEach(function (h) {
        if (h.meet.t !== 'bond' || h.meet.r !== ri) return;
        var have = IA.tokens(d, ri);
        s += '<div class="bond small">' + (d.heroes[h.id] ? esc(h.name) + '과(와) 인연을 맺었어요 ✓' : '인연 · ' + esc(h.name) + ' ' + Math.min(have, h.meet.need) + '/' + h.meet.need + ' (이 지역 적 10마리마다 1개)') +
          (d.heroes[h.id] ? '' : '<div class="bar"><i style="width:' + Math.min(100, 100 * have / h.meet.need) + '%"></i></div>') + '</div>';
      });
      s += '</div>';
    }
    if (top < D.REGIONS.length - 1) s += '<p class="small">다음 지역: ' + esc(D.REGIONS[top + 1].name) + ' · ' + esc(D.REGIONS[top].name) + ' 우두머리를 물리치면 열려요.</p>';
    return s;
  }

  function campHTML() {
    var s = '<h3>모닥불 캠프<span class="small">불씨 ' + fmt(d.embers) + '</span></h3>';
    s += '<p class="small">불씨는 우두머리를 처음 물리칠 때, 오늘의 던전, 기록, 영웅·전설 장비를 팔 때 얻어요. 쉬는 동안 모험은 지금 최대 ' + IA.capHours(d) + '시간이에요.</p>';
    D.CAMP.forEach(function (c) {
      var l = d.camp[c.id] | 0, cost = IA.campCost(d, c.id);
      s += '<div class="card reg"><div><b>' + esc(c.name) + '</b> <span class="small">' + (c.max > 1 ? l + '/' + c.max : l ? '있음' : '') + '</span><div class="small">' + esc(c.desc(l)) + (cost && l && c.max > 1 ? ' → ' + esc(c.desc(l + 1)) : '') + '</div></div>' +
        (cost ? '<button class="btn" data-act="camp" data-id="' + c.id + '" data-ember="' + cost + '">올리기<small>불씨 ' + cost + '</small></button>' : '<span class="small">다 올렸어요</span>') + '</div>';
    });
    return s;
  }

  function codexHTML() {
    var s = '<h3>동료<span class="small">' + IA.ownedCount(d) + '/' + D.HEROES.length + '</span></h3><div class="grid4">';
    D.HEROES.forEach(function (h) {
      var own = !!d.heroes[h.id];
      s += '<div class="cx" data-act="' + (own ? 'hero' : 'meet') + '" data-id="' + h.id + '"><canvas data-hero="' + h.id + '" width="108" height="108"' + (own ? '' : ' data-locked="1"') + '></canvas>' + (own ? esc(h.name) : '?') + '</div>';
    });
    s += '</div><h3>적<span class="small">물리친 수</span></h3><div class="grid4">';
    Object.keys(D.MOBS).forEach(function (id) {
      var n = d.mobs[id] | 0;
      s += '<div class="cx"><canvas data-mob="' + id + '" width="108" height="108"' + (n ? '' : ' data-locked="1"') + '></canvas>' + (n ? esc(D.MOBS[id].name) + '<br><span class="small">' + fmt(n) + '</span>' : '?') + '</div>';
    });
    s += '</div><h3>짝 효과</h3><div class="card">' + D.SYN.map(function (x) {
      var on = IA.synergies(IA.party(d)).some(function (y) { return y.id === x.id; });
      return '<div class="ach' + (on ? ' done' : '') + '"><b>' + esc(x.name) + '</b><span class="small">' + esc(synCond(x)) + ' · ' + esc(x.desc.join(' / ')) + '</span></div>';
    }).join('') + '</div>';
    s += '<h3>기록<span class="small">처음 이루면 불씨</span></h3><div class="card">' + D.ACH.map(function (a) {
      var v = IA.statOf(d, a.stat), done = !!d.ach[a.id];
      var shown = a.stat === 'rare' ? (done ? '' : '') : ' · ' + fmt(Math.min(v, a.need)) + '/' + fmt(a.need);
      return '<div class="ach' + (done ? ' done' : '') + '"><span><b>' + esc(a.name) + '</b><br><span class="small">' + esc(a.desc) + (done ? '' : shown) + '</span></span><span class="small">' + (done ? '✓' : '불씨 ' + a.e) + '</span></div>';
    }).join('') + '</div>';
    s += '<p class="small">원정대가 물리친 적 ' + fmt(d.kills) + ' · 우두머리 ' + fmt(d.bosses) + ' · 쉬는 동안 모험 ' + dur(d.away || 0) + '</p>';
    return s;
  }
  function synCond(x) {
    if (x.kind === 'origin') return D.ORIGINS[x.k] + ' 출신 2명 / 3명';
    if (x.kind === 'pair') return D.ROLES[x.k[0]].name + ' + ' + D.ROLES[x.k[1]].name;
    if (x.kind === 'twice') return D.ROLES[x.k].name + ' 2명';
    return '역할 ' + x.k + '가지';
  }

  // ---------------------------------------------------------------- overlays
  var OVS = ['ovAway', 'ovJoin', 'ovHero', 'ovPick', 'ovTut', 'ovSettings'];
  function show(id) { OVS.forEach(function (o) { $(o).classList.toggle('on', o === id); }); open = id; }
  function closeAll() { show(null); open = null; nextOverlay(); }
  function nextOverlay() { if (open) return; if (joinQ.length) showJoin(joinQ.shift()); }

  function showAway(s) {
    var lines = [];
    lines.push('<li>금화 <b>+' + fmt(s.gold) + '</b></li>');
    lines.push('<li>물리친 적 <b>' + fmt(s.kills) + '</b>' + (s.clears ? ' · 지난 층 ' + fmt(s.clears) + '번' : '') + '</li>');
    if (s.floors > 0) lines.push('<li>새로 간 곳 <b>+' + s.floors + '층</b> · 지금 ' + esc(IA.floorName(Math.max(1, s.best))) + '</li>');
    if (s.embers > 0) lines.push('<li>불씨 <b>+' + s.embers + '</b></li>');
    if (s.items.length) lines.push('<li>장비 <b>' + s.items.length + '개</b>: ' + s.items.slice().sort(function (a, b) { return b.r - a.r; }).slice(0, 4).map(function (it) { return '<span style="color:' + D.RARITY[it.r].c + '">' + esc(IA.itemName(it)) + '</span>'; }).join(', ') + (s.items.length > 4 ? ' 외' : '') + '</li>');
    if (s.sold.n) lines.push('<li>평범한 장비와 가방에 못 넣은 장비 ' + fmt(s.sold.n) + '개는 금화 ' + fmt(s.sold.gold) + '으로 바꿨어요</li>');
    $('awayBody').innerHTML = '<h2>원정대가 돌아왔어요</h2><p class="small" style="text-align:center">' + dur(s.secs) + ' 동안 모험했어요' + (s.capped ? ' (최대 ' + IA.capHours(d) + '시간까지 모아요. 캠프의 모닥불을 키우면 늘어요)' : '') + '</p><ul class="tips">' + lines.join('') + '</ul><button class="big" data-act="close">좋아요</button>';
    s.joined.forEach(function (id) { joinQ.push(id); });
    show('ovAway');
  }
  function showJoin(id) {
    var h = H(id), here = inParty(id);
    $('joinBody').innerHTML = '<h2>새 동료 ' + esc(h.name) + '</h2>' + portraitHTML(id, 'portrait') + '<p style="text-align:center"><b>' + esc(roleLine(id)) + '</b></p>' +
      '<p class="small" style="text-align:center">' + esc(h.pd) + ' · 기술 ' + esc(D.ROLES[h.role].skill.name) + ': ' + esc(D.ROLES[h.role].skill.desc) + '</p>' +
      '<p class="small" style="text-align:center">' + (here ? '바로 원정대에 들어왔어요.' : '원정대가 가득 차서 쉬는 동료로 왔어요. 원정대 탭에서 바꿀 수 있어요.') + ' 레벨 ' + d.heroes[id].lv + '로 시작해요.</p>' +
      '<button class="big" data-act="close">함께 가요</button>';
    drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
  }
  function showHero(id) {
    var h = H(id), me = d.heroes[id], ids = IA.party(d), st = IA.heroStats(d, id, inParty(id) ? ids : [id]), R = D.ROLES[h.role];
    var c1 = IA.levelCost(d, id), c10 = 0, lv = me.lv, k = 0;
    for (; k < 10; k++) c10 += IA.levelCostAt(d, id, lv + k);
    var s = '<h2>' + esc(h.name) + ' <span class="small">Lv ' + me.lv + '</span></h2>' + portraitHTML(id, 'portrait') + '<p style="text-align:center" class="small">' + esc(roleLine(id)) + '</p>';
    s += '<p class="small"><b>타고난 힘</b> ' + esc(h.pd) + '<br><b>기술 · ' + esc(R.skill.name) + '</b> ' + esc(R.skill.desc) + ' (' + Math.round(st.cdMul * R.skill.cd) + '초마다)</p>';
    s += '<div class="stat"><div><span>체력</span> ' + fmt(st.hp) + '</div><div><span>공격</span> ' + fmt(st.atk) + '</div><div><span>방어</span> ' + Math.round(st.def) + '</div><div><span>공격 간격</span> ' + st.spd.toFixed(2) + '초</div><div><span>치명타</span> ' + Math.round(st.crit * 100) + '%</div><div><span>치유</span> ' + Math.round(st.heal * 100) + '%</div></div>';
    ['w', 'a', 'c'].forEach(function (sl) {
      var it = me.g[sl];
      s += '<button class="slot" data-act="slot" data-id="' + id + '" data-slot="' + sl + '"><span class="gem dot" style="width:22px;height:22px;' + (it ? 'background:' + D.RARITY[it.r].c : '') + '"></span><span><b>' + D.SLOTS[sl] + '</b> ' + (it ? '<span style="color:' + D.RARITY[it.r].c + '">' + esc(IA.itemName(it)) + '</span><br><span class="small">' + esc(IA.itemLine(it)) + '</span>' : '<span class="small">비어 있어요. 눌러서 고르기</span>') + '</span></button>';
    });
    s += '<div class="row"><button class="btn" data-act="lv" data-id="' + id + '" data-gold="' + c1 + '">성장 +1<small>' + fmt(c1) + '</small></button><button class="btn" data-act="lv10" data-id="' + id + '" data-gold="' + c10 + '">성장 +10<small>' + fmt(c10) + '</small></button></div>';
    var pi = ids.indexOf(id);
    if (pi >= 0) s += '<div class="row" style="margin-top:8px"><button class="ghost" data-act="move" data-id="' + id + '" data-dir="-1"' + (pi === 0 ? ' disabled' : '') + '>앞으로</button><button class="ghost" data-act="move" data-id="' + id + '" data-dir="1"' + (pi === ids.length - 1 ? ' disabled' : '') + '>뒤로</button><button class="ghost" data-act="rest" data-id="' + id + '"' + (ids.length <= 1 ? ' disabled' : '') + '>쉬게 하기</button></div>';
    else s += '<div class="row" style="margin-top:8px"><button class="ghost" data-act="join" data-id="' + id + '">' + (ids.length < IA.seats(d) ? '원정대에 넣기' : '누구와 바꿀까요') + '</button></div>';
    s += '<button class="big" data-act="close">닫기</button>';
    $('heroBody').innerHTML = s; drawPortraits($('heroBody')); show('ovHero'); open = 'ovHero:' + id; heroOpen = id;
    if ($('heroBody').querySelectorAll) { var bs = $('heroBody').querySelectorAll('[data-gold]'); for (var i = 0; i < bs.length; i++) bs[i].disabled = d.gold < +bs[i].getAttribute('data-gold'); }
  }
  var heroOpen = null;
  function showPick(title, note, opts, cb) {
    pickCb = cb;
    $('pickBody').innerHTML = '<h2>' + esc(title) + '</h2>' + (note ? '<p class="small" style="text-align:center">' + note + '</p>' : '') +
      opts.map(function (o, i) { return '<button class="slot" data-act="pick" data-i="' + i + '"' + (o.disabled ? ' disabled' : '') + '><span><b>' + o.label + '</b><br><span class="small">' + o.sub + '</span></span></button>'; }).join('') +
      '<button class="big" data-act="close">닫기</button>';
    show('ovPick');
  }

  // ---------------------------------------------------------------- actions
  function act(a, el) {
    var id = el && el.getAttribute ? el.getAttribute('data-id') : null;
    if (el && el.dataset && el.dataset.id) id = el.dataset.id;
    var attr = function (k) { return el ? (el.dataset && el.dataset[k] != null ? el.dataset[k] : el.getAttribute ? el.getAttribute('data-' + k) : null) : null; };
    IAA.unlock();
    if (a === 'close') { if (heroOpen && open && String(open).indexOf('ovHero') === 0) heroOpen = null; closeAll(); return; }
    if (a === 'lv' || a === 'lv10') {
      var n = 0, times = a === 'lv10' ? 10 : 1; while (n < times && IA.levelUp(d, id)) n++;
      if (!n) { toast('금화가 조금 모자라요.'); return; }
      liveRefresh(); IAA.soft(); afterChange(); if (heroOpen === id) showHero(id); return;
    }
    if (a === 'trainAll') { var k = IA.train(d); if (!k) toast('금화가 조금 모자라요.'); else { toast('모두 ' + k + '레벨 키웠어요.'); liveRefresh(); IAA.soft(); } afterChange(); return; }
    if (a === 'tutor') { d.tutorOn = !d.tutorOn; toast(d.tutorOn ? '훈련 교관이 금화로 원정대를 키워요.' : '훈련 교관이 쉬어요.'); afterChange(); return; }
    if (a === 'hero') { showHero(id); return; }
    if (a === 'meet') { toast(IA.meetText(H(id)), 3200); return; }
    if (a === 'move') {
      var p = d.party.slice(0, IA.seats(d)), i = p.indexOf(id), j = i + (+attr('dir'));
      if (i < 0 || j < 0 || j >= p.length) return;
      p[i] = p[j]; p[j] = id; d.party = p; liveRefresh(); afterChange(); showHero(id); toast('자리를 바꿨어요. 지금 층을 처음부터 다시 해요.'); return;
    }
    if (a === 'rest') { d.party = IA.party(d).filter(function (x) { return x !== id; }); liveRefresh(); afterChange(); closeAll(); toast(H(id).name + '이(가) 모닥불 곁에서 쉬어요.'); return; }
    if (a === 'join') {
      var ids = IA.party(d);
      if (ids.length < IA.seats(d)) { d.party = ids.concat([id]); liveRefresh(); afterChange(); closeAll(); toast(H(id).name + '이(가) 원정대에 들어왔어요.'); return; }
      showPick(H(id).name + '와(과) 바꿀 동료', '바꾸면 지금 층을 처음부터 다시 해요.', ids.map(function (x) { return { label: esc(H(x).name) + ' · Lv ' + d.heroes[x].lv, sub: esc(D.ROLES[H(x).role].name) }; }), function (k) {
        var p = IA.party(d); p[k] = id; d.party = p; liveRefresh(); afterChange(); closeAll(); toast('원정대를 바꿨어요.');
      });
      return;
    }
    if (a === 'slot') {
      var sl = attr('slot'), role = H(id).role, cur = d.heroes[id].g[sl];
      var cand = d.inv.filter(function (it) { return it.s === sl; }).sort(function (x, y) { return IA.itemScore(y, role) - IA.itemScore(x, role); });
      var opts = cand.map(function (it) { var up = IA.itemScore(it, role) > IA.itemScore(cur, role); return { label: '<span style="color:' + D.RARITY[it.r].c + '">' + esc(IA.itemName(it)) + '</span>' + (up ? ' <span class="up">▲</span>' : ''), sub: esc(IA.itemLine(it)) }; });
      if (cur) opts.push({ label: '벗기', sub: '가방으로 돌려놓아요' });
      if (!opts.length) { toast('가방에 ' + D.SLOTS[sl] + '이(가) 없어요.'); return; }
      showPick(H(id).name + '의 ' + D.SLOTS[sl], cur ? '지금: ' + esc(IA.itemName(cur)) + ' · ' + esc(IA.itemLine(cur)) : '', opts, function (k) {
        if (k < cand.length) IA.equip(d, id, cand[k].id); else if (!IA.unequip(d, id, sl)) { toast('가방이 가득 찼어요.'); return; }
        liveRefresh(); afterChange(); showHero(id);
      });
      return;
    }
    if (a === 'equipPick') {
      var itemId = +attr('item'), it = null; d.inv.forEach(function (x) { if (x.id === itemId) it = x; });
      if (!it) return;
      var who = IA.party(d).concat(d.order.filter(function (x) { return d.heroes[x] && !inParty(x); }));
      showPick(IA.itemName(it), esc(IA.itemLine(it)), who.map(function (x) {
        var cur2 = d.heroes[x].g[it.s], up = IA.itemScore(it, H(x).role) > IA.itemScore(cur2, H(x).role);
        return { label: esc(H(x).name) + (inParty(x) ? '' : ' (쉬는 중)') + (up ? ' <span class="up">▲ 더 좋아요</span>' : ''), sub: '지금: ' + (cur2 ? esc(IA.itemName(cur2)) + ' · ' + esc(IA.itemLine(cur2)) : '없음') };
      }), function (k) { IA.equip(d, who[k], itemId); liveRefresh(); afterChange(); closeAll(); toast(H(who[k]).name + '에게 입혔어요.'); });
      return;
    }
    if (a === 'pick') { var cb = pickCb; pickCb = null; if (cb) cb(+attr('i')); return; }
    if (a === 'sell') { var v = IA.salvage(d, +attr('item')); if (v) { toast('금화 +' + fmt(v.gold) + (v.embers ? ', 불씨 +' + v.embers : '')); IAA.coin(); } afterChange(); return; }
    if (a === 'autoEquip') { var m = IA.autoEquip(d); toast(m ? '장비 ' + m + '개를 바꿔 입혔어요.' : '지금 입은 게 가장 좋아요.'); if (m) liveRefresh(); afterChange(); return; }
    if (a === 'sellSpare') { var r = IA.sellSpare(d); toast(r.n ? r.n + '개를 팔았어요. 금화 +' + fmt(r.gold) + (r.embers ? ', 불씨 +' + r.embers : '') : '팔 만한 장비가 없어요.'); afterChange(); return; }
    if (a === 'daily') { if (G.b.mode === 'daily') return; IA.startDaily(G); IAR.reset(); toast('오늘의 던전에 들어가요. 지면 원래 층으로 돌아와요.'); afterChange(); return; }
    if (a === 'floor') {
      var fl = +attr('n');
      if (fl > d.best + 1) return;
      if (fl <= d.best && d.auto) { d.auto = false; toast(IA.floorName(fl) + '을(를) 계속 돌아요. 자동 전진은 껐어요.'); }
      IA.setFloor(G, fl); IAR.reset(); afterChange(); return;
    }
    if (a === 'camp') { if (IA.buyCamp(d, id)) { toast(campName(id) + '을(를) 올렸어요.'); IAA.chest(); liveRefresh(); } afterChange(); return; }
  }
  function campName(id) { for (var i = 0; i < D.CAMP.length; i++) if (D.CAMP[i].id === id) return D.CAMP[i].name; return ''; }
  function afterChange() { IA.checkAch(d).forEach(function (a) { toast('기록 · ' + a.name + ' · 불씨 +' + a.e); }); renderPanel(); hud(); dots(); save(); }

  // ---------------------------------------------------------------- events from the game
  function drain() {
    var ev = G.ev; if (!ev.length) return; G.ev = []; G.log.length = 0;
    IAR.onEvents(G, ev);
    var dirty = false;
    ev.forEach(function (e) {
      if (e.k === 'hit' && e.side === 'f') IAA.hit(e.crit);
      else if (e.k === 'kill') IAA.coin();
      else if (e.k === 'heal') IAA.heal();
      else if (e.k === 'skill') IAA.skill();
      else if (e.k === 'floorClear' && e.loot && e.loot.length) IAA.chest();
      else if (e.k === 'wave' && e.boss) IAA.boss();
      else if (e.k === 'clear') {
        dirty = true;
        if (e.first && e.boss) toast('우두머리를 처음 물리쳤어요. 불씨 +' + e.embers, 3000);
        e.loot.forEach(function (x) { if (x.it.r >= 2 && x.kept === 'bag') toast(D.RARITY[x.it.r].name + ' 장비를 얻었어요: ' + IA.itemName(x.it), 3000); });
      } else if (e.k === 'join') { joinQ.push(e.id); dirty = true; }
      else if (e.k === 'retreat') { toast('원정대가 한 층 아래에서 힘을 기른 뒤 ' + e.n + '층에 다시 도전해요.', 3200); }
      else if (e.k === 'ach') { var a = null; D.ACH.forEach(function (x) { if (x.id === e.id) a = x; }); if (a) toast('기록 · ' + a.name + ' · 불씨 +' + a.e, 3000); dirty = true; }
      else if (e.k === 'dailyDone') { toast(e.first ? '오늘의 던전을 끝까지 갔어요. 불씨 +3, ' + IA.itemName(e.reward.item) : '오늘의 던전을 다시 끝까지 갔어요.', 3600); dirty = true; IAR.reset(); }
      else if (e.k === 'dailyEnd') { toast('오늘의 던전은 ' + (e.reached + 1) + '층에서 멈췄어요. 원래 층으로 돌아가요.', 3200); dirty = true; IAR.reset(); }
      else if (e.k === 'trained') { dirty = true; }
    });
    if (dirty) { panelDirty = true; hud(); dots(); }
    if (joinQ.length && !open) nextOverlay();
  }

  // ---------------------------------------------------------------- loop
  function loop(ts) {
    var dt = lastFrame ? Math.min(0.25, (ts - lastFrame) / 1000) : 0; lastFrame = ts;
    var mul = d.speed === 2 ? 2 : 1;
    if (d.tut) IA.step(G, dt * mul);
    drain();
    IAR.frame(G, dt * mul);
    saveAcc += dt; if (saveAcc > 5) { saveAcc = 0; save(); }
    uiAcc += dt; if (uiAcc > 0.4) { uiAcc = 0; hud(); markCosts(); if (panelDirty && tab !== 'bag') renderPanel(); }
    dotAcc += dt; if (dotAcc > 2) { dotAcc = 0; dots(); }
    if (root.requestAnimationFrame) root.requestAnimationFrame(loop);
  }
  function comeBack() {
    var now = Date.now(), gap = (now - (d.lastSeen || now)) / 1000;
    if (gap >= 60) {
      var s = IA.away(d, now); G = IA.session(d); IAR.reset(); renderPanel(); hud(); dots(); save();
      if (s) showAway(s);
    } else if (gap > 1 && d.tut) { G.quiet = true; IA.step(G, gap * (d.speed === 2 ? 2 : 1)); G.quiet = false; G.ev = []; G.log.length = 0; }
    lastFrame = 0;
  }

  // ---------------------------------------------------------------- settings and backup
  function openSettings() {
    $('optSound').checked = d.sound; $('optFast').checked = d.speed === 2; $('optMotion').checked = d.reduce; $('optSell').checked = d.autoSell; $('ioMsg').textContent = '';
    show('ovSettings');
  }
  function exportBackup() {
    save();
    var text = IAS.makeBackup(function (k) { try { return LS && LS.getItem(k); } catch (e) { return null; } }), name = 'campfire-company-backup-' + today() + '.json';
    try {
      var blob = new root.Blob([text], { type: 'application/json' }), a = doc.createElement('a');
      a.href = root.URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click();
      setTimeout(function () { root.URL.revokeObjectURL(a.href); if (a.remove) a.remove(); }, 1000);
      $('ioMsg').textContent = name + ' 파일을 받았어요.';
    } catch (e) { $('ioMsg').textContent = '이 화면에서는 파일을 받을 수 없어요.'; }
  }
  function importBackup(file) {
    var r = new root.FileReader();
    r.onload = function () {
      try { var s = IAS.readBackup(String(r.result)); LS.setItem(IAS.KEY, s); $('ioMsg').textContent = '불러왔어요. 다시 시작해요.'; setTimeout(function () { root.location.reload(); }, 600); }
      catch (e) { $('ioMsg').textContent = e.message; }
    };
    r.readAsText(file);
  }

  // ---------------------------------------------------------------- wiring
  function wire() {
    doc.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-act]') : null; if (!t || t.disabled) return;
      act(t.getAttribute('data-act'), t);
    });
    var tabs = doc.querySelectorAll('.tabs button'); for (var i = 0; i < tabs.length; i++) (function (b) { b.addEventListener('click', function () { IAA.unlock(); setTab(b.getAttribute('data-tab')); }); })(tabs[i]);
    $('btnAuto').addEventListener('click', function () { d.auto = !d.auto; if (d.auto && !G.retryN && G.b.mode === 'farm' && G.b.n <= d.best && G.b.phase !== 'fight') IA.setFloor(G, Math.min(d.best + 1, G.b.n + 1)); hud(); save(); toast(d.auto ? '층을 지나면 다음 층으로 가요.' : '지금 층을 계속 돌아요.'); });
    $('btnRetry').addEventListener('click', function () { var n = +$('btnRetry').dataset.n; if (n) { IA.setFloor(G, n); IAR.reset(); hud(); } });
    $('btnLeaveDaily').addEventListener('click', function () { IA.leaveDaily(G); IAR.reset(); hud(); renderPanel(); });
    $('btnSettings').addEventListener('click', openSettings);
    $('btnSetClose').addEventListener('click', function () { closeAll(); });
    $('optSound').addEventListener('change', function () { d.sound = $('optSound').checked; IAA.set(d.sound); save(); });
    $('optFast').addEventListener('change', function () { d.speed = $('optFast').checked ? 2 : 1; save(); });
    $('optMotion').addEventListener('change', function () { d.reduce = $('optMotion').checked; IAR.setReduce(d.reduce); save(); });
    $('optSell').addEventListener('change', function () { d.autoSell = $('optSell').checked; save(); });
    $('btnExport').addEventListener('click', exportBackup);
    $('btnImport').addEventListener('click', function () { $('fileImport').click(); });
    $('fileImport').addEventListener('change', function () { var f = $('fileImport').files && $('fileImport').files[0]; if (f) importBackup(f); });
    $('btnTutOk').addEventListener('click', function () { d.tut = true; IAA.unlock(); save(); closeAll(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) save(); else comeBack(); });
    if (root.addEventListener) { root.addEventListener('pagehide', save); root.addEventListener('resize', function () { IAR.resize(); }); }
    if (root.location && /\/games\//.test(root.location.pathname || '')) $('hubLink').innerHTML = '<a href="../">작은 게임 상자로 돌아가기</a>';
  }

  function boot() {
    var now = Date.now();
    if (!d.created) d.created = now;
    var s = d.lastSeen && d.tut ? IA.away(d, now) : null;
    d.lastSeen = now;
    G = IA.session(d);
    IAR.init($('scene')); IAR.setReduce(d.reduce); IAA.set(d.sound);
    wire(); renderPanel(); hud(); dots(); save();
    if (!d.tut) show('ovTut'); else if (s) showAway(s);
    if (root.requestAnimationFrame) root.requestAnimationFrame(loop);
  }
  boot();

  // for tests
  root.IAUI = { G: function () { return G; }, d: function () { return d; }, act: act, setTab: setTab, loop: loop, comeBack: comeBack, showHero: showHero, fmt: fmt, open: function () { return open; } };
})(this);
