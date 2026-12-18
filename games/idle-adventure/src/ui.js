/* 모닥불 원정대 (Campfire Company) — screens and taps. The rules live in engine.js, the words in i18n.js.
 * The main screen is kept small: the battle scene, one big button, and a row of round icons that open sheets. */
(function (root) {
  'use strict';
  var doc = root.document, IA = root.IA, IAS = root.IAS, IAR = root.IAR, IAA = root.IAA, D = root.IAD, L = root.IAL, ADS = root.GameAds;
  var t = L.t, fmt = L.fmt, nm = L.nm;
  var LS = null; try { LS = root.localStorage; } catch (e) { /* private mode */ }
  function $(id) { return doc.getElementById(id); }
  function load() { var raw = null; try { raw = LS && LS.getItem(IAS.KEY); } catch (e) { } return IAS.migrate(raw); }
  var d = load(), G = null, sheet = null, lastFrame = 0, saveAcc = 0, uiAcc = 0, dotAcc = 9, joinQ = [], starQ = [], sheetDirty = false, open = null, pickCb = null;
  var heroOpen = null, lastLv = {}, adPause = false, homeArm = false, clock = 0;
  var ember = { next: 90, on: false, left: 0 };
  function save() { d.lastSeen = Date.now(); try { LS && LS.setItem(IAS.KEY, JSON.stringify(d)); } catch (e) { } }

  // ---------------------------------------------------------------- helpers
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var toastT = 0;
  function toast(msg, ms) { var el = $('toast'); el.textContent = msg; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.add('hidden'); }, ms || 2400); }
  function H(id) { return IA.HERO[id]; }
  function roleLine(id) { var h = H(id); return nm(D.ROLES[h.role]) + ' · ' + t('hero.from', { o: nm(D.ORIGINS[h.origin]) }); }
  // each companion's own skill, at the rank their stars give, and their best friend (a pair bonus when both go)
  function rankOf(id) { return IA.sigRank(IA.starOf(d, id)); }
  function sigLine(id) { return '<span class="sig" style="--hc:' + H(id).c[1] + '">' + esc(L.sigName(H(id), rankOf(id))) + '</span>'; }
  function duoOf(id) { var out = null; D.SYN.forEach(function (x) { if (x.kind === 'duo' && x.k.indexOf(id) >= 0) out = x; }); return out; }
  function quirkLine(id) { return '<span class="quirk">' + esc(L.quirk(H(id))) + '</span>'; }
  function inParty(id) { return IA.party(d).indexOf(id) >= 0; }
  function today() { return IA.dayKey(); }
  // stars: up to five drawn one by one, past that a colored star and the number (the color deepens at 10, 20 and 50)
  function starBand(n) { return n <= 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : n < 50 ? 4 : 5; }
  function starText(n) { n = Math.max(1, Math.floor(n)); return n <= 5 ? new Array(n + 1).join('★') : '★' + fmt(n); }
  function starHTML(n, cls) { n = Math.max(1, Math.floor(n)); return '<b class="stars b' + starBand(n) + (cls ? ' ' + cls : '') + '" aria-label="' + esc(t('star.aria', { n: fmt(n) })) + '">' + starText(n) + '</b>'; }
  function portraitHTML(id, cls) {
    var c = '<canvas data-hero="' + id + '" width="108" height="108"' + (cls ? ' class="' + cls + '"' : '') + '></canvas>';
    return '<span class="pw' + (cls ? ' pwBig' : '') + '">' + c + (d.heroes[id] ? starHTML(IA.starOf(d, id)) : '') + '</span>';
  }
  function drawPortraits(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    var list = rootEl.querySelectorAll('canvas[data-hero],canvas[data-mob]');
    for (var i = 0; i < list.length; i++) {
      var c = list[i], g = c.getContext && c.getContext('2d'); if (!g) continue;
      g.clearRect(0, 0, c.width, c.height);
      var id = c.getAttribute('data-hero'), mob = c.getAttribute('data-mob'), k = c.width / 108;
      g.save(); g.scale(k, k);
      if (id) { var h = H(id); IAR.drawHero(g, { id: id, role: h.role, lv: d.heroes[id] ? d.heroes[id].lv : 1 }, 54, 98, 1, 1.55 / Math.max(1, h.size || 1)); }
      else { var M = D.MOBS[mob]; IAR.drawFoe(g, { mob: mob, slot: 0, boss: false }, 58, M.shape === 'flyer' || M.shape === 'eye' ? 118 : 92, 1, false); }
      g.restore();
      if (c.getAttribute('data-locked')) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,26,20,0.92)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
    }
  }
  function gearDots(id) {
    var g = d.heroes[id].g;
    return ['w', 'a', 'c'].map(function (s) { var it = g[s]; return '<span class="dot" title="' + esc(nm(D.SLOTS[s])) + '" style="' + (it ? 'background:' + D.RARITY[it.r].c : '') + '"></span>'; }).join('');
  }
  function liveRefresh() { if (IA.refresh(G) === 'restart') IAR.reset(); }
  function cheapest() { var c = Infinity; IA.party(d).forEach(function (id) { c = Math.min(c, IA.levelCost(d, id)); }); return c; }

  // ---------------------------------------------------------------- language
  function applyLang() {
    var list = doc.querySelectorAll ? doc.querySelectorAll('[data-t]') : [];
    for (var i = 0; i < list.length; i++) list[i].textContent = t(list[i].getAttribute('data-t'));
    var al = doc.querySelectorAll ? doc.querySelectorAll('[data-ta]') : [];
    for (i = 0; i < al.length; i++) al[i].setAttribute('aria-label', t(al[i].getAttribute('data-ta')));
    if (doc.documentElement) doc.documentElement.lang = L.lang();
    doc.title = t('app.title');
    var lb = doc.querySelectorAll ? doc.querySelectorAll('[data-lang]') : [];
    for (i = 0; i < lb.length; i++) lb[i].classList.toggle('on', lb[i].getAttribute('data-lang') === L.lang());
  }
  function setLang(code) { L.setLang(code); applyLang(); IAR.reset(); hud(); dots(); if (sheet) renderSheet(); }

  // ---------------------------------------------------------------- the main screen
  function hud() {
    var b = G.b;
    if (b.mode === 'daily') { $('hStage').textContent = t('chip.daily', { i: b.daily.i + 1 }); $('hRegion').textContent = nm(b.place.region); }
    else { $('hStage').textContent = IA.stageCode(b.n); $('hRegion').textContent = nm(b.place.region); }
    $('chip').classList.toggle('boss', !!b.place.boss);
    $('hGold').textContent = fmt(d.gold); $('hEmber').textContent = fmt(d.embers);
    $('pillStar').classList.toggle('hidden', !(d.star > 0)); $('hStar').textContent = fmt(d.star);
    $('pillGold').classList.toggle('boost', G.boostT > 0);
    $('btnLeaveDaily').classList.toggle('hidden', b.mode !== 'daily');
    var tag = $('dailyTag'); tag.classList.toggle('hidden', b.mode !== 'daily'); if (b.mode === 'daily') tag.textContent = nm(b.rule) + ' · ' + L.desc(b.rule);
    // the power bar shows only while a stage keeps sending the company back
    var stuck = G.stuck && b.mode === 'farm' ? G.stuck : 0, need = $('need');
    need.classList.toggle('hidden', !stuck);
    if (stuck) {
      var pw = IA.power(d), np = IA.needPower(stuck);
      $('needFill').style.width = Math.min(100, Math.round(100 * pw / np)) + '%';
      $('needText').textContent = t('need.line', { s: IA.stageCode(stuck), p: fmt(pw), n: fmt(np) });
      $('needHint').textContent = IA.canReturn(d) && pw < np * 0.5 ? t('need.home') : t('need.hint');
    }
    mainButton();
  }
  // one big button: grow everyone when there is gold, try the hard stage again when waiting on it, otherwise show the gold filling up
  function mainButton() {
    var B = $('btnMain'), c = cheapest(), st;
    if (d.gold >= c) st = { act: 'trainAll', label: t('main.grow'), sub: t('main.growSub'), ready: true, fill: 1 };
    else if (G.stuck && G.b.mode === 'farm' && G.b.n !== G.stuck) st = { act: 'retry', label: t('main.retry', { s: IA.stageCode(G.stuck) }), sub: t('main.retrySub'), ready: true, fill: 1 };
    else st = { act: 'wait', label: t('main.wait'), sub: t('main.waitSub', { g: fmt(c - d.gold) }), ready: false, fill: c > 0 ? Math.min(1, d.gold / c) : 0 };
    B.setAttribute('data-act', st.act); B.classList.toggle('ready', st.ready);
    $('mainLabel').textContent = st.label; $('mainSub').textContent = st.sub;
    $('mainFill').style.width = Math.round(st.fill * 100) + '%';
  }
  function dots() {
    var better = d.inv.some(function (it) { return IA.party(d).some(function (id) { return IA.itemScore(it, H(id).role) > IA.itemScore(d.heroes[id].g[it.s], H(id).role); }); });
    $('dotBag').classList.toggle('on', better);
    $('dotCamp').classList.toggle('on', D.CAMP.some(function (c) { var k = IA.campCost(d, c.id); return k && d.embers >= k; }));
    var rec = d.daily[today()]; $('dotMap').classList.toggle('on', !(rec && rec.done));
    $('dotHome').classList.toggle('on', IA.canReturn(d) && !!G.stuck);
    $('dotParty').classList.toggle('on', d.order.some(function (id) { return d.heroes[id] && !inParty(id); }) && IA.party(d).length < IA.seats(d));
  }
  function markCosts(el) {
    el = el || $('sheetBody'); if (!el || !el.querySelectorAll) return;
    var list = el.querySelectorAll('[data-gold],[data-ember]');
    for (var i = 0; i < list.length; i++) {
      var b = list[i], g = b.getAttribute('data-gold'), e = b.getAttribute('data-ember');
      b.disabled = (g != null && d.gold < +g) || (e != null && d.embers < +e);
    }
  }

  // ---------------------------------------------------------------- sheets (opened from the round icons)
  function openSheet(name) { sheet = name; homeArm = false; renderSheet(); show('ovSheet'); }
  function renderSheet() {
    if (!sheet) return;
    var html = sheet === 'party' ? partyHTML() : sheet === 'bag' ? bagHTML() : sheet === 'map' ? mapHTML() : sheet === 'camp' ? campHTML() : sheet === 'home' ? homeHTML() : codexHTML();
    $('sheetTitle').textContent = t('menu.' + sheet);
    $('sheetBody').innerHTML = html; drawPortraits($('sheetBody')); markCosts(); sheetDirty = false;
  }
  function lvButton(id) { var c = IA.levelCost(d, id); return '<button class="btn" data-act="lv" data-id="' + id + '" data-gold="' + c + '">' + esc(t('hero.grow')) + '<small>' + fmt(c) + '</small></button>'; }
  function partyHTML() {
    var ids = IA.party(d), syn = IA.synergies(ids), s = '';
    s += '<h3>' + esc(t('party.title', { n: ids.length, m: IA.seats(d) })) + '<span class="small">' + esc(t('party.front')) + '</span></h3>';
    s += '<div class="card starcap small">' + starHTML(IA.starCap(d)) + ' ' + esc(t('star.cap', { n: fmt(IA.starCap(d)), s: IA.stageCode(IA.nextStarAt(d)) })) + '<br><span class="soft">' + esc(t('star.why')) + '</span></div>';
    ids.forEach(function (id) {
      var st = IA.heroStats(d, id, ids), lv = d.heroes[id].lv;
      s += '<div class="card hero">' + portraitHTML(id) + '<div class="info" data-act="hero" data-id="' + id + '"><div class="nm">' + esc(nm(H(id))) + '<span>Lv ' + fmt(lv) + '</span></div>' +
        '<div class="small">' + sigLine(id) + '</div><div class="small">' + quirkLine(id) + '</div>' +
        '<div class="small soft">' + esc(t('stat.hp')) + ' ' + fmt(st.hp) + ' · ' + esc(t('stat.atk')) + ' ' + fmt(st.atk) + ' · ' + esc(t('hero.nextIn', { n: IA.nextMilestone(lv) - lv })) + '</div><div class="gear">' + gearDots(id) + '</div></div>' + lvButton(id) + '</div>';
    });
    s += '<div class="row"><button class="ghost" data-act="trainAll">' + esc(t('party.trainAll')) + '</button>' + (d.tutor ? '<button class="ghost" data-act="tutor">' + esc(t(d.tutorOn ? 'party.tutorOn' : 'party.tutorOff')) + '</button>' : '') + '</div>';
    s += '<h3>' + esc(t('party.syn')) + '</h3><div class="card">' + (syn.length ? syn.map(function (x) { return '<span class="syn">' + esc(nm(x.syn)) + ' · ' + esc(L.synDesc(x.syn, x.lvl)) + '</span>'; }).join('') : '<span class="small">' + esc(t('party.synNone')) + '</span>') + '</div>';
    var bench = d.order.filter(function (id) { return d.heroes[id] && H(id) && ids.indexOf(id) < 0; });
    s += '<h3>' + esc(t('party.bench')) + '<span class="small">' + esc(t('party.met', { n: IA.ownedCount(d), m: D.HEROES.length })) + '</span></h3>';
    if (bench.length) {
      s += '<div class="bench">' + bench.map(function (id) {
        return '<div class="card hero" data-act="hero" data-id="' + id + '">' + portraitHTML(id) + '<div class="info"><div class="nm">' + esc(nm(H(id))) + '</div><div class="small">Lv ' + fmt(d.heroes[id].lv) + ' · ' + esc(nm(D.ROLES[H(id).role])) + '</div><div class="small">' + sigLine(id) + '</div></div></div>';
      }).join('') + '</div>';
    } else s += '<p class="small">' + esc(nextMeetLine()) + '</p>';
    return s;
  }
  function nextMeetLine() {
    var n = null; D.HEROES.forEach(function (h) { if (!n && !d.heroes[h.id]) n = h; });
    return n ? t('party.next', { how: L.meetText(n) }) : t('party.all');
  }

  function bagHTML() {
    var s = '<h3>' + esc(t('bag.title', { n: d.inv.length, m: IA.invCap(d) })) + '</h3>';
    s += '<div class="row"><button class="ghost" data-act="autoEquip">' + esc(t('bag.auto')) + '</button><button class="ghost" data-act="sellSpare">' + esc(t('bag.sellSpare')) + '</button></div>';
    s += '<p class="small">' + esc(t('bag.note')) + '</p>';
    var items = d.inv.slice().sort(function (a, b) { return b.r - a.r || b.l - a.l; });
    if (!items.length) return s + '<div class="card small">' + esc(t('bag.empty')) + '</div>';
    s += '<div class="card">' + items.slice(0, 200).map(function (it) {
      var who = null, gainBy = 0;
      IA.party(d).forEach(function (id) { var role = H(id).role, dlt = IA.itemScore(it, role) - IA.itemScore(d.heroes[id].g[it.s], role); if (dlt > gainBy) { gainBy = dlt; who = id; } });
      var v = IA.salvageValue(it);
      return '<div class="item"><span class="gem" style="background:' + D.RARITY[it.r].c + '">' + esc(nm(D.SLOTS[it.s]).charAt(0)) + '</span><div class="info"><div class="nm" style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</div>' +
        '<div class="small">' + esc(L.itemLine(it)) + ' · ' + esc(IA.stageCode(it.l)) + (who ? ' · <span class="up">' + esc(t('bag.better', { name: nm(H(who)) })) + '</span>' : '') + '</div></div>' +
        '<button class="btn" data-act="equipPick" data-item="' + it.id + '">' + esc(t('bag.equip')) + '</button><button class="btn soft" data-act="sell" data-item="' + it.id + '">' + esc(t('bag.sell')) + '<small>' + fmt(v.gold) + (v.embers ? ' · ' + esc(t('word.ember')) + ' ' + v.embers : '') + '</small></button></div>';
    }).join('') + '</div>';
    if (items.length > 200) s += '<p class="small">' + esc(t('bag.more', { n: items.length - 200 })) + '</p>';
    return s;
  }

  function mapHTML() {
    var s = '', key = today(), plan = IA.dailyPlan(key, d), rec = d.daily[key];
    s += '<div class="row"><button class="ghost' + (d.auto ? ' on' : '') + '" data-act="auto">' + esc(t(d.auto ? 'map.autoOn' : 'map.autoOff')) + '</button></div>';
    s += '<h3>' + esc(t('map.daily')) + '<span class="small">' + esc(t('map.dailyNote')) + '</span></h3><div class="card"><div class="reg"><div><b>' + esc(nm(D.REGIONS[plan.ri])) + ' · ' + esc(nm(plan.rule)) + '</b><div class="small">' + esc(L.desc(plan.rule)) + ' · ' + esc(t('map.dailyLen')) + '</div>' +
      '<div class="small">' + esc(rec && rec.done ? t('map.dailyDone') : t('map.dailyPrize') + (rec ? ' · ' + t('map.dailyReached', { n: rec.best }) : '')) + '</div></div>' +
      '<button class="btn" data-act="daily">' + esc(t(G.b.mode === 'daily' ? 'map.dailyIn' : 'map.dailyGo')) + '</button></div></div>';
    s += '<h3>' + esc(t('map.regions')) + '<span class="small">' + esc(t('map.tapStage')) + '</span></h3>';
    var rb = d.runBest | 0, top = Math.min(D.ORDER.length - 1, Math.floor(rb / 10));
    for (var oi = 0; oi <= top; oi++) {
      var ri = IA.regionIndex(D.ORDER[oi]), reg = D.REGIONS[ri], start = oi * 10 + 1, cleared = Math.max(0, Math.min(10, rb - oi * 10));
      s += '<div class="card"><div class="reg"><b>' + (oi + 1) + '. ' + esc(nm(reg)) + '</b><span class="small">' + cleared + '/10</span></div>' + floorsHTML(start, rb);
      s += bondsHTML(reg.id, ri) + '</div>';
    }
    if (rb >= IA.STAGES) {
      var pi = IA.regionIndex(D.ENDLESS), ps = Math.max(IA.STAGES + 1, Math.floor((rb - IA.STAGES) / 10) * 10 + IA.STAGES + 1);
      s += '<div class="card"><div class="reg"><b>★ ' + esc(nm(D.REGIONS[pi])) + '</b><span class="small">' + esc(t('map.far', { n: fmt(Math.max(0, d.best - IA.STAGES)) })) + '</span></div>' + floorsHTML(ps, rb) + '</div>';
    } else {
      var nx = top + 1 < D.ORDER.length ? nm(D.REGIONS[IA.regionIndex(D.ORDER[top + 1])]) : nm(D.REGIONS[IA.regionIndex(D.ENDLESS)]);
      s += '<p class="small">' + esc(t('map.nextRegion', { name: nx })) + '</p>';
    }
    if (d.best > rb) s += '<p class="small soft">' + esc(t('map.allTime', { s: IA.stageCode(d.best) })) + '</p>';
    return s;
  }
  function floorsHTML(start, rb) {
    var s = '<div class="floors">';
    for (var n = start; n < start + 10; n++) {
      var p = IA.place(n), cls = (n <= rb ? 'done ' : '') + (n === G.b.n && G.b.mode === 'farm' ? 'cur ' : '') + (p.boss ? 'boss' : '');
      s += '<button class="' + cls + '" data-act="floor" data-n="' + n + '"' + (n > rb + 1 ? ' disabled' : '') + '>' + (p.boss ? '♛' : (p.endless ? p.f : p.f)) + '</button>';
    }
    return s + '</div>';
  }
  function bondsHTML(rid, ri) {
    var s = '';
    D.HEROES.forEach(function (h) {
      if (h.meet.t !== 'bond' || h.meet.r !== rid) return;
      var have = IA.tokens(d, ri);
      s += '<div class="bond small">' + (d.heroes[h.id] ? esc(t('map.bondDone', { name: nm(h) })) : esc(t('map.bond', { name: nm(h), n: Math.min(have, h.meet.need), m: h.meet.need }))) +
        (d.heroes[h.id] ? '' : '<div class="bar"><i style="width:' + Math.min(100, 100 * have / h.meet.need) + '%"></i></div>') + '</div>';
    });
    return s;
  }

  function campHTML() {
    var s = '<h3>' + esc(t('camp.title')) + '<span class="small">' + esc(t('word.ember')) + ' ' + fmt(d.embers) + '</span></h3>';
    s += '<p class="small">' + esc(t('camp.note')) + '</p>';
    D.CAMP.forEach(function (c) {
      var l = d.camp[c.id] | 0, cost = IA.campCost(d, c.id), five = !c.feature && (l + 1) % 5 === 0;
      s += '<div class="card reg"><div><b>' + esc(nm(c)) + '</b> <span class="small">' + (c.feature ? (l ? esc(t('camp.have')) : '') : 'Lv ' + fmt(l)) + '</span>' +
        '<div class="small">' + esc(L.campDesc(c.id, l)) + (cost && !c.feature ? ' → ' + esc(L.campDesc(c.id, l + 1)) : '') + '</div>' +
        (five ? '<div class="small up">' + esc(t('camp.five')) + '</div>' : '') + '</div>' +
        (cost ? '<button class="btn" data-act="camp" data-id="' + c.id + '" data-ember="' + cost + '">' + esc(t('camp.up')) + '<small>' + esc(t('word.ember')) + ' ' + fmt(cost) + '</small></button>' : '<span class="small">' + esc(t('camp.done')) + '</span>') + '</div>';
    });
    return s;
  }

  function homeHTML() {
    var rb = d.runBest | 0, gain = IA.returnGain(d), now = Math.round((IA.globalMul(d) - 1) * 100);
    var s = '<div class="homeArt">' + starSVG() + '</div>';
    s += '<p class="lead">' + esc(t('home.lead')) + '</p>';
    s += '<div class="card"><div class="stat"><div><span>' + esc(t('home.star')) + '</span> ' + fmt(d.star) + '</div><div><span>' + esc(t('home.bonus')) + '</span> +' + fmt(now) + '%</div>' +
      '<div><span>' + esc(t('home.returns')) + '</span> ' + fmt(d.returns) + '</div><div><span>' + esc(t('home.run')) + '</span> ' + esc(rb ? IA.stageCode(rb) : '-') + '</div></div></div>';
    if (!gain) {
      s += '<div class="card"><b>' + esc(t('home.notYet', { s: IA.stageCode(IA.RETURN_AT) })) + '</b><div class="bar"><i style="width:' + Math.min(100, 100 * rb / IA.RETURN_AT) + '%"></i></div></div>';
      return s;
    }
    var after = Math.round(((1 + 0.04 * (d.star + gain)) * (1 + 0.02 * IA.achCount(d)) - 1) * 100);
    s += '<div class="card glow"><b>' + esc(t('home.gain', { n: fmt(gain) })) + '</b><div class="small">' + esc(t('home.after', { a: fmt(now), b: fmt(after) })) + '</div></div>';
    s += '<ul class="tips"><li>' + esc(t('home.keep')) + '</li><li>' + esc(t('home.reset')) + '</li><li>' + esc(t('home.deeper')) + '</li></ul>';
    s += '<button class="big' + (homeArm ? ' warm' : '') + '" data-act="home">' + esc(t(homeArm ? 'home.sure' : 'home.go')) + '</button>';
    return s;
  }
  function starSVG() { return '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#4a3366"/><path d="M32 12l5.6 12.4 13.4 1.4-10 9 2.9 13.2L32 41.4 20.1 48l2.9-13.2-10-9 13.4-1.4z" fill="#ffd877"/></svg>'; }

  function codexHTML() {
    var s = '<h3>' + esc(t('codex.heroes')) + '<span class="small">' + IA.ownedCount(d) + '/' + D.HEROES.length + '</span></h3><div class="grid4">';
    D.HEROES.forEach(function (h) {
      var own = !!d.heroes[h.id];
      s += '<div class="cx" data-act="' + (own ? 'hero' : 'meet') + '" data-id="' + h.id + '"><span class="pw"><canvas data-hero="' + h.id + '" width="108" height="108"' + (own ? '' : ' data-locked="1"') + '></canvas>' + (own ? starHTML(IA.starOf(d, h.id)) : '') + '</span>' + (own ? esc(nm(h)) : '?') + '</div>';
    });
    s += '</div><h3>' + esc(t('codex.foes')) + '<span class="small">' + esc(t('codex.foesNote')) + '</span></h3><div class="grid4">';
    Object.keys(D.MOBS).forEach(function (id) {
      var n = d.mobs[id] | 0;
      s += '<div class="cx"><canvas data-mob="' + id + '" width="108" height="108"' + (n ? '' : ' data-locked="1"') + '></canvas>' + (n ? esc(nm(D.MOBS[id])) + '<br><span class="small">' + fmt(n) + '</span>' : '?') + '</div>';
    });
    s += '</div><h3>' + esc(t('party.syn')) + '</h3><div class="card">' + D.SYN.map(function (x) {
      var on = IA.synergies(IA.party(d)).some(function (y) { return y.id === x.id; });
      return '<div class="ach' + (on ? ' done' : '') + '"><b>' + esc(nm(x)) + '</b><span class="small">' + esc(L.synCond(x)) + ' · ' + esc(L.synAll(x)) + '</span></div>';
    }).join('') + '</div>';
    s += '<h3>' + esc(t('codex.records')) + '<span class="small">' + esc(t('codex.recBonus', { n: IA.achCount(d), p: IA.achCount(d) * 2 })) + '</span></h3><div class="card">' + D.ACH.map(function (a) {
      var v = IA.statOf(d, a.stat), done = !!d.ach[a.id];
      var shown = a.stat === 'rare' ? '' : ' · ' + fmt(Math.min(v, a.need)) + '/' + fmt(a.need);
      return '<div class="ach' + (done ? ' done' : '') + '"><span><b>' + esc(nm(a)) + '</b><br><span class="small">' + esc(L.desc(a)) + (done ? '' : shown) + '</span></span><span class="small">' + (done ? '✓' : esc(t('word.ember')) + ' ' + a.e) + '</span></div>';
    }).join('') + '</div>';
    s += '<p class="small">' + esc(t('codex.totals', { k: fmt(d.kills), b: fmt(d.bosses), a: L.dur(d.away || 0) })) + '</p>';
    return s;
  }

  // ---------------------------------------------------------------- overlays
  var OVS = ['ovSheet', 'ovAway', 'ovJoin', 'ovHero', 'ovPick', 'ovSettings', 'ovDone', 'ovTitle'];
  function show(id) {
    OVS.forEach(function (o) { var el = $(o); if (el) el.classList.toggle('on', o === id); }); open = id; if (ADS) ADS.setPlaying(!id);
    if (id && id !== 'ovTitle') { closeBtn(id); histOpen(); } else if (!id) histClose();
  }
  // every sheet gets a close button that stays on screen; sheets built from scratch get a small one at the top right
  function closeBtn(id) {
    var ov = $(id), sh = ov && ov.querySelector ? ov.querySelector('.sheet') : null; if (!sh) return;
    var first = sh.firstElementChild || (sh.children && sh.children[0]);
    if (first && first.classList && first.classList.contains('sheetHead')) return;
    var head = doc.createElement('div'); head.className = 'sheetHead slim';
    head.innerHTML = '<button class="round" data-act="dismiss" aria-label="' + esc(t('aria.close')) + '">✕</button>';
    if (sh.insertBefore) sh.insertBefore(head, first || null); else if (sh.appendChild) sh.appendChild(head);
  }
  // one way to close whatever is open: the ✕, a tap on the dark space around a sheet, Escape, or the phone's back gesture
  function dismiss() {
    if (!open || open === 'ovTitle') return false;
    if (open === 'ovHero' || open === 'ovPick') back();
    else if (open === 'ovAway') act('awayOk', null);
    else if (open === 'ovDone') { var ok = $('doneBody').querySelector ? $('doneBody').querySelector('[data-act="doneOk"]') : null; act('doneOk', ok); }
    else closeAll();
    return true;
  }
  // the back gesture closes the sheet instead of leaving the game
  var hist = { on: false, skip: false };
  function histOpen() { if (hist.on || !root.history || !root.history.pushState) return; try { root.history.pushState({ ia: 1 }, ''); hist.on = true; } catch (e) { } }
  function histClose() {
    if (!hist.on) return;
    root.setTimeout(function () { if (open || !hist.on) return; hist.on = false; hist.skip = true; try { root.history.back(); } catch (e) { hist.skip = false; } }, 0);
  }
  function onPop() { if (hist.skip) { hist.skip = false; return; } hist.on = false; dismiss(); }
  function closeAll() { if (open === 'ovSheet') sheet = null; heroOpen = null; show(null); nextOverlay(); }
  // closing the hero or pick sheet goes back to the menu sheet it came from
  function back() { if (sheet && (open === 'ovHero' || open === 'ovPick')) { heroOpen = null; renderSheet(); show('ovSheet'); } else closeAll(); }
  function nextOverlay() { if (open) return; if (joinQ.length) showJoin(joinQ.shift()); else if (starQ.length) showStars(starQ.shift()); }

  // the chest that waits when the company comes back: tap to open, then everything pops out one by one
  var awayS = null;
  function showAway(s) {
    awayS = s; s.joined.forEach(function (id) { joinQ.push(id); });
    var tops = (s.ups || []).filter(function (u) { return u.top; }); if (tops.length) starQ.push(tops);
    $('awayBody').innerHTML = '<h2>' + esc(t('away.title')) + '</h2><p class="small center">' + esc(t('away.time', { d: L.dur(s.secs) })) + '</p>' +
      '<div class="chestBox" data-act="openChest">' + chestSVG() + '</div><button class="big ready" data-act="openChest">' + esc(t('away.open')) + '</button>';
    show('ovAway');
  }
  function chestSVG() {
    return '<svg class="chest" viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="92" rx="44" ry="6" fill="rgba(0,0,0,.25)"/>' +
      '<rect x="18" y="44" width="84" height="46" rx="10" fill="#b4733a"/><rect x="18" y="58" width="84" height="8" fill="#8f5527"/>' +
      '<g class="lid"><path d="M16 46 Q60 6 104 46 Z" fill="#cf8a45"/><rect x="16" y="40" width="88" height="10" rx="5" fill="#a9652f"/></g>' +
      '<rect x="52" y="50" width="16" height="18" rx="4" fill="#ffd36b"/><circle cx="60" cy="58" r="3" fill="#8f5527"/></svg>';
  }
  function openChest() {
    var s = awayS; if (!s) return;
    IAA.chest();
    var rows = [];
    rows.push({ k: 'gold', html: '<span class="ico coin"></span>' + esc(t('away.gold')) + ' <b data-count="' + s.gold + '">0</b>' });
    rows.push({ html: '<span class="ico sword"></span>' + esc(t('away.kills')) + ' <b>' + fmt(s.kills) + '</b>' + (s.clears ? ' · ' + esc(t('away.clears', { n: fmt(s.clears) })) : '') });
    if (s.floors > 0) rows.push({ html: '<span class="ico flag"></span>' + esc(t('away.floors', { n: s.floors, s: IA.stageCode(Math.max(1, s.best)) })) });
    if (s.embers > 0) rows.push({ html: '<span class="ico emb"></span>' + esc(t('word.ember')) + ' <b>+' + fmt(s.embers) + '</b>' });
    var items = s.items.slice().sort(function (a, b) { return b.r - a.r || b.l - a.l; });
    items.slice(0, 5).forEach(function (it, i) {
      rows.push({ html: '<span class="gem" style="background:' + D.RARITY[it.r].c + '">' + esc(nm(D.SLOTS[it.s]).charAt(0)) + '</span><span style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</span>', glow: i === 0 && it.r >= 2 });
    });
    if (items.length > 5) rows.push({ html: esc(t('away.moreItems', { n: items.length - 5 })) });
    if (s.sold.n) rows.push({ html: esc(t('away.sold', { n: fmt(s.sold.n), g: fmt(s.sold.gold) })) });
    if (s.slowSecs > 0) rows.push({ html: '<span class="small">' + esc(t('away.slow', { h: fmt(IA.capHours(d)), p: Math.round(s.rate * 100) })) + '</span>' });
    if (s.joined.length) rows.push({ html: esc(t('away.joined', { n: s.joined.length })) });
    if (s.ups && s.ups.length) rows.push({ html: starHTML(s.ups.reduce(function (m, u) { return Math.max(m, u.to); }, 1)) + ' ' + esc(t('away.stars', { n: s.ups.length })) });
    var body = '<h2>' + esc(t('away.title')) + '</h2><div class="chestBox opened">' + chestSVG() + '</div><ul class="loot">' +
      rows.map(function (r, i) { return '<li class="' + (r.glow ? 'glow ' : '') + '" style="animation-delay:' + (d.reduce ? 0 : i * 0.18) + 's">' + r.html + '</li>'; }).join('') + '</ul>' +
      '<button class="big ready" data-act="awayOk">' + esc(t('away.ok')) + '</button><div class="adslot hidden" id="adAway"></div>';
    $('awayBody').innerHTML = body; closeBtn('ovAway');
    var ab = $('awayBody'); countUp(ab.querySelector ? ab.querySelector('[data-count]') : null);
    if (ADS) ADS.slot($('adAway'));
  }
  function countUp(el) {
    if (!el) return; var to = +el.getAttribute('data-count'), t0 = 0;
    if (d.reduce || !root.requestAnimationFrame) { el.textContent = '+' + fmt(to); return; }
    function stepF(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 900), e = 1 - Math.pow(1 - k, 3); el.textContent = '+' + fmt(to * e); if (k < 1) root.requestAnimationFrame(stepF); }
    root.requestAnimationFrame(stepF);
  }
  function showJoin(id) {
    var h = H(id), here = inParty(id);
    var sn = IA.starOf(d, id), grand = sn >= 4 && sn >= (d.topStar | 0);
    $('joinBody').classList.toggle('grand', !!grand);
    $('joinBody').innerHTML = '<h2>' + esc(t('join.title', { name: nm(h) })) + '</h2>' + (grand ? '<div class="rays" aria-hidden="true"></div>' : '') + portraitHTML(id, 'portrait') +
      '<p class="center reveal">' + starHTML(sn, 'big') + '<br><b>' + esc(t(grand ? 'join.grand' : 'join.stars', { n: fmt(sn) })) + '</b></p><p class="center"><b>' + esc(roleLine(id)) + '</b></p><p class="center">' + quirkLine(id) + '</p>' +
      '<div class="card sigcard" style="--hc:' + h.c[1] + '"><b>' + esc(L.sigName(h, rankOf(id))) + '</b><div class="small">' + esc(L.sigDesc(h, IA.sigInfo(h.sig.k, rankOf(id)))) + '</div></div>' +
      '<p class="small center">' + esc(L.pd(h)) + '</p>' +
      '<p class="small center">' + esc(t(here ? 'join.inParty' : 'join.bench')) + ' ' + esc(t('join.level', { n: fmt(d.heroes[id].lv) })) + '</p>' +
      '<button class="big ready" data-act="close">' + esc(t('join.ok')) + '</button>';
    drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
  }
  // a star going higher than any companion has had before gets the big reveal; smaller rises are a toast
  function showStars(ups) {
    var top = 0; ups.forEach(function (u) { if (u.to > top) top = u.to; });
    $('joinBody').classList.add('grand');
    $('joinBody').innerHTML = '<h2>' + esc(t('star.upTitle')) + '</h2><div class="rays" aria-hidden="true"></div><p class="center reveal">' + starHTML(top, 'big') + '<br><b>' + esc(t('star.newTop', { n: fmt(top) })) + '</b></p>' +
      '<div class="ups">' + ups.slice(0, 6).map(function (u) {
        var r0 = IA.sigRank(u.from), r1 = IA.sigRank(u.to);
        return '<div class="up">' + portraitHTML(u.id) + '<div class="small">' + esc(nm(H(u.id))) + '</div><div class="small soft">' + starText(u.from) + ' → </div>' + starHTML(u.to) +
          (r1 > r0 ? '<div class="small sig" style="--hc:' + H(u.id).c[1] + '">' + esc(t('star.sigUp', { name: L.sigName(H(u.id), r1) })) + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
      (ups.length > 6 ? '<p class="small center">' + esc(t('away.moreItems', { n: ups.length - 6 })) + '</p>' : '') +
      '<button class="big ready" data-act="close">' + esc(t('word.nice')) + '</button>';
    drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
  }
  function starNews(ups) {
    if (!ups || !ups.length) return;
    if (ups.some(function (u) { return u.top; })) { starQ.push(ups); return; }
    if (ups.length <= 2) ups.forEach(function (u) {
      var r1 = IA.sigRank(u.to);
      toast(t('toast.starUp', { name: nm(H(u.id)), n: fmt(u.to) }) + (r1 > IA.sigRank(u.from) ? ' ' + t('star.sigUp', { name: L.sigName(H(u.id), r1) }) : ''), 3000);
    });
    else toast(t('away.stars', { n: ups.length }), 2800);
  }
  function fmtMul(v) { return v < 10 ? (Math.round(v * 100) / 100).toString() : fmt(v); }
  function showHero(id) {
    var h = H(id), me = d.heroes[id], ids = IA.party(d), st = IA.heroStats(d, id, inParty(id) ? ids : [id]), R = D.ROLES[h.role];
    var c1 = IA.levelCost(d, id), c10 = 0, lv = me.lv, k = 0, nx = IA.nextMilestone(lv), ms = IA.milestone(nx);
    for (; k < 10; k++) c10 = IA.sat(c10 + IA.levelCostAt(d, id, lv + k));
    var sn = IA.starOf(d, id);
    var s = '<h2>' + esc(nm(h)) + ' <span class="small">Lv ' + fmt(me.lv) + '</span></h2>' + portraitHTML(id, 'portrait') + '<p class="center small">' + esc(roleLine(id)) + '</p>' +
      '<p class="center small">' + starHTML(sn) + ' ' + esc(t('star.power', { p: fmtMul(IA.starMul(sn)) })) + (inParty(id) ? '' : '<br><span class="soft">' + esc(t('star.bench')) + '</span>') + '</p>';
    s += '<div class="card glow small"><b>' + esc(t('hero.nextIn', { n: nx - lv })) + '</b> · ' + esc(L.milestoneText(ms)) + '</div>';
    var rk = rankOf(id), nrs = IA.nextRankStar(sn), du = duoOf(id), mate = du ? (du.k[0] === id ? du.k[1] : du.k[0]) : null;
    s += '<p class="center">' + quirkLine(id) + '</p>';
    s += '<div class="card sigcard" style="--hc:' + h.c[1] + '"><div class="small soft">' + esc(t('hero.sig')) + '</div><b>' + esc(L.sigName(h, rk)) + '</b><div class="small">' + esc(L.sigDesc(h, IA.sigInfo(h.sig.k, rk))) + ' (' + esc(t('hero.every', { s: Math.round(st.cdMul * h.sig.cd) })) + ')</div>' +
      '<div class="small soft">' + esc(t('hero.nextRank', { n: fmt(nrs), name: L.sigName(h, IA.sigRank(nrs)) })) + ' · ' + esc(L.sigDesc(h, IA.sigInfo(h.sig.k, IA.sigRank(nrs)))) + '</div></div>';
    s += '<p class="small"><b>' + esc(t('hero.gift')) + '</b> ' + esc(L.pd(h)) + (lv >= 50 ? ' ×' + (1 + 0.5 * Math.floor(lv / 50)) : '') +
      (du ? '<br><b>' + esc(t('hero.duo', { name: nm(H(mate)), syn: nm(du), d: L.synDesc(du, 0) })) + '</b> <span class="soft">(' + esc(t(inParty(id) && inParty(mate) ? 'hero.duoOn' : 'hero.duoOff')) + ')</span>' : '') + '</p>';
    s += '<div class="stat"><div><span>' + esc(t('stat.hp')) + '</span> ' + fmt(st.hp) + '</div><div><span>' + esc(t('stat.atk')) + '</span> ' + fmt(st.atk) + '</div><div><span>' + esc(t('stat.def')) + '</span> ' + fmt(st.def) + '</div><div><span>' + esc(t('stat.spd')) + '</span> ' + st.spd.toFixed(2) + '</div><div><span>' + esc(t('stat.crit')) + '</span> ' + Math.round(st.crit * 100) + '%</div><div><span>' + esc(t('stat.skill')) + '</span> +' + Math.round(st.skillDmg * 100) + '%</div></div>';
    ['w', 'a', 'c'].forEach(function (sl) {
      var it = me.g[sl];
      s += '<button class="slot" data-act="slot" data-id="' + id + '" data-slot="' + sl + '"><span class="gem dot" style="width:22px;height:22px;' + (it ? 'background:' + D.RARITY[it.r].c : '') + '"></span><span><b>' + esc(nm(D.SLOTS[sl])) + '</b> ' + (it ? '<span style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</span><br><span class="small">' + esc(L.itemLine(it)) + '</span>' : '<span class="small">' + esc(t('hero.empty')) + '</span>') + '</span></button>';
    });
    s += '<div class="row"><button class="btn" data-act="lv" data-id="' + id + '" data-gold="' + c1 + '">' + esc(t('hero.grow1')) + '<small>' + fmt(c1) + '</small></button><button class="btn" data-act="lv10" data-id="' + id + '" data-gold="' + c10 + '">' + esc(t('hero.grow10')) + '<small>' + fmt(c10) + '</small></button></div>';
    var pi = ids.indexOf(id);
    if (pi >= 0) s += '<div class="row"><button class="ghost" data-act="move" data-id="' + id + '" data-dir="-1"' + (pi === 0 ? ' disabled' : '') + '>' + esc(t('hero.front')) + '</button><button class="ghost" data-act="move" data-id="' + id + '" data-dir="1"' + (pi === ids.length - 1 ? ' disabled' : '') + '>' + esc(t('hero.backward')) + '</button><button class="ghost" data-act="rest" data-id="' + id + '"' + (ids.length <= 1 ? ' disabled' : '') + '>' + esc(t('hero.rest')) + '</button></div>';
    else s += '<div class="row"><button class="ghost" data-act="join" data-id="' + id + '">' + esc(t(ids.length < IA.seats(d) ? 'hero.add' : 'hero.swap')) + '</button></div>';
    s += '<button class="big" data-act="back">' + esc(t('word.close')) + '</button>';
    $('heroBody').innerHTML = s; drawPortraits($('heroBody')); show('ovHero'); heroOpen = id; markCosts($('heroBody'));
  }
  function showPick(title, note, opts, cb) {
    pickCb = cb;
    $('pickBody').innerHTML = '<h2>' + esc(title) + '</h2>' + (note ? '<p class="small center">' + note + '</p>' : '') +
      opts.map(function (o, i) { return '<button class="slot" data-act="pick" data-i="' + i + '"' + (o.disabled ? ' disabled' : '') + '><span><b>' + o.label + '</b><br><span class="small">' + o.sub + '</span></span></button>'; }).join('') +
      '<button class="big" data-act="back">' + esc(t('word.close')) + '</button>';
    show('ovPick');
  }
  function showDone(html, kind) {
    $('doneBody').innerHTML = html + '<button class="big ready" data-act="doneOk" data-kind="' + kind + '">' + esc(t('word.nice')) + '</button><div class="adslot hidden" id="adDone"></div>';
    show('ovDone'); if (ADS) ADS.slot($('adDone'));
  }

  // ---------------------------------------------------------------- milestones (every 5 levels)
  function checkMilestones() {
    var shown = 0;
    Object.keys(d.heroes).forEach(function (id) {
      if (!H(id)) return;
      var lv = d.heroes[id].lv, was = lastLv[id]; lastLv[id] = lv;
      if (!was || lv <= was || shown >= 1) return;
      var m = Math.floor(lv / 5) * 5; if (m <= was || m < 5) return;
      var ms = IA.milestone(m); if (!ms) return;
      shown++; IAA.join();
      toast(t('ms.toast', { name: nm(H(id)), lv: fmt(m), what: L.milestoneText(ms) }), 3200);
    });
  }

  // ---------------------------------------------------------------- actions
  function act(a, el) {
    var id = el && el.getAttribute ? el.getAttribute('data-id') : null;
    var attr = function (k) { return el && el.getAttribute ? el.getAttribute('data-' + k) : null; };
    IAA.unlock();
    if (a === 'close') { closeAll(); return; }
    if (a === 'dismiss') { dismiss(); return; }
    if (a === 'back') { back(); return; }
    if (a === 'start') { d.started = true; d.tut = true; save(); show(null); toast(t('start.hint'), 4200); return; }
    if (a === 'lang') { setLang(attr('lang')); return; }
    if (a === 'open') { openSheet(attr('sheet')); return; }
    if (a === 'trainAll') { var k = IA.train(d, 100000); if (!k) toast(t('toast.noGold')); else { toast(t('toast.trained', { n: fmt(k) })); liveRefresh(); IAA.soft(); } afterChange(); return; }
    if (a === 'wait') { toast(t('toast.wait'), 2600); return; }
    if (a === 'retry') { if (G.stuck) { IA.setFloor(G, G.stuck); IAR.reset(); hud(); } return; }
    if (a === 'lv' || a === 'lv10') {
      var n = 0, times = a === 'lv10' ? 10 : 1; while (n < times && IA.levelUp(d, id)) n++;
      if (!n) { toast(t('toast.noGold')); return; }
      liveRefresh(); IAA.soft(); afterChange(); if (heroOpen === id) showHero(id); return;
    }
    if (a === 'tutor') { d.tutorOn = !d.tutorOn; toast(t(d.tutorOn ? 'toast.tutorOn' : 'toast.tutorOff')); afterChange(); return; }
    if (a === 'auto') { d.auto = !d.auto; if (d.auto && !G.retryN && G.b.mode === 'farm' && G.b.n <= d.runBest && G.b.phase !== 'fight') IA.setFloor(G, Math.min(d.runBest + 1, G.b.n + 1)); toast(t(d.auto ? 'toast.autoOn' : 'toast.autoOff')); afterChange(); return; }
    if (a === 'hero') { showHero(id); return; }
    if (a === 'meet') { toast(L.meetText(H(id)), 3200); return; }
    if (a === 'move') {
      var p = d.party.slice(0, IA.seats(d)), i = p.indexOf(id), j = i + (+attr('dir'));
      if (i < 0 || j < 0 || j >= p.length) return;
      p[i] = p[j]; p[j] = id; d.party = p; liveRefresh(); afterChange(); showHero(id); toast(t('toast.moved')); return;
    }
    if (a === 'rest') { d.party = IA.party(d).filter(function (x) { return x !== id; }); liveRefresh(); afterChange(); back(); toast(t('toast.rest', { name: nm(H(id)) })); return; }
    if (a === 'join') {
      var ids = IA.party(d);
      if (ids.length < IA.seats(d)) { d.party = ids.concat([id]); liveRefresh(); afterChange(); back(); toast(t('toast.joined', { name: nm(H(id)) })); return; }
      showPick(t('pick.swap', { name: nm(H(id)) }), esc(t('pick.swapNote')), ids.map(function (x) { return { label: esc(nm(H(x))) + ' ' + starHTML(IA.starOf(d, x)) + ' · Lv ' + fmt(d.heroes[x].lv), sub: esc(nm(D.ROLES[H(x).role])) }; }), function (k) {
        var pp = IA.party(d); pp[k] = id; d.party = pp; liveRefresh(); afterChange(); back(); toast(t('toast.swapped'));
      });
      return;
    }
    if (a === 'slot') {
      var sl = attr('slot'), role = H(id).role, cur = d.heroes[id].g[sl];
      var cand = d.inv.filter(function (it) { return it.s === sl; }).sort(function (x, y) { return IA.itemScore(y, role) - IA.itemScore(x, role); }).slice(0, 60);
      var opts = cand.map(function (it) { var up = IA.itemScore(it, role) > IA.itemScore(cur, role); return { label: '<span style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</span>' + (up ? ' <span class="up">▲</span>' : ''), sub: esc(L.itemLine(it)) }; });
      if (cur) opts.push({ label: esc(t('pick.unequip')), sub: esc(t('pick.unequipNote')) });
      if (!opts.length) { toast(t('toast.noSlot', { slot: nm(D.SLOTS[sl]) })); return; }
      showPick(t('pick.slot', { name: nm(H(id)), slot: nm(D.SLOTS[sl]) }), cur ? esc(t('pick.now')) + ' ' + esc(L.itemName(cur)) + ' · ' + esc(L.itemLine(cur)) : '', opts, function (k) {
        if (k < cand.length) IA.equip(d, id, cand[k].id); else if (!IA.unequip(d, id, sl)) { toast(t('toast.bagFull')); return; }
        liveRefresh(); afterChange(); showHero(id);
      });
      return;
    }
    if (a === 'equipPick') {
      var itemId = +attr('item'), it = null; d.inv.forEach(function (x) { if (x.id === itemId) it = x; });
      if (!it) return;
      var who = IA.party(d).concat(d.order.filter(function (x) { return d.heroes[x] && H(x) && !inParty(x); }));
      showPick(L.itemName(it), esc(L.itemLine(it)), who.map(function (x) {
        var cur2 = d.heroes[x].g[it.s], up = IA.itemScore(it, H(x).role) > IA.itemScore(cur2, H(x).role);
        return { label: esc(nm(H(x))) + (inParty(x) ? '' : ' (' + esc(t('pick.resting')) + ')') + (up ? ' <span class="up">▲ ' + esc(t('pick.better')) + '</span>' : ''), sub: esc(t('pick.now')) + ' ' + (cur2 ? esc(L.itemName(cur2)) + ' · ' + esc(L.itemLine(cur2)) : esc(t('pick.none'))) };
      }), function (k) { IA.equip(d, who[k], itemId); liveRefresh(); afterChange(); back(); toast(t('toast.equipped', { name: nm(H(who[k])) })); });
      return;
    }
    if (a === 'pick') { var cb = pickCb; pickCb = null; if (cb) cb(+attr('i')); return; }
    if (a === 'sell') { var v = IA.salvage(d, +attr('item')); if (v) { toast(t('toast.sold', { g: fmt(v.gold) }) + (v.embers ? ' · ' + t('word.ember') + ' +' + v.embers : '')); IAA.coin(); } afterChange(); return; }
    if (a === 'autoEquip') { var m = IA.autoEquip(d); toast(m ? t('toast.autoEquip', { n: m }) : t('toast.bestOn')); if (m) liveRefresh(); afterChange(); return; }
    if (a === 'sellSpare') { var r = IA.sellSpare(d); toast(r.n ? t('toast.soldSpare', { n: fmt(r.n), g: fmt(r.gold) }) : t('toast.nothingToSell')); afterChange(); return; }
    if (a === 'daily') { if (G.b.mode === 'daily') return; IA.startDaily(G); IAR.reset(); closeAll(); toast(t('toast.dailyIn')); afterChange(); return; }
    if (a === 'leaveDaily') { IA.leaveDaily(G); IAR.reset(); afterChange(); return; }
    if (a === 'floor') {
      var fl = +attr('n');
      if (fl > IA.maxFloor(d)) return;
      if (fl <= d.runBest && d.auto) { d.auto = false; toast(t('toast.stay', { s: IA.stageCode(fl) })); }
      IA.setFloor(G, fl); IAR.reset(); closeAll(); afterChange(); return;
    }
    if (a === 'camp') { if (IA.buyCamp(d, id)) { toast(t('toast.camp', { name: nm(campDef(id)) })); IAA.chest(); liveRefresh(); } afterChange(); return; }
    if (a === 'home') {
      if (!homeArm) { homeArm = true; renderSheet(); return; }
      homeArm = false;
      var hu = [], gn = IA.goHome(d, hu); if (!gn) return;
      G = IA.session(d); IAR.reset(); lastLv = {}; sheet = null; afterChange();
      showDone('<div class="homeArt">' + starSVG() + '</div><h2>' + esc(t('home.doneTitle')) + '</h2><p class="center">' + esc(t('home.doneLine', { n: fmt(gn), p: fmt(Math.round((IA.globalMul(d) - 1) * 100)) })) + '</p>' +
        (hu.length ? '<p class="center small">' + starHTML(IA.starCap(d) - 2) + ' ' + esc(t('home.stars', { n: hu.length })) + '</p>' : ''), 'home');
      IAA.join(); return;
    }
    if (a === 'openChest') { openChest(); return; }
    if (a === 'awayOk') { awayS = null; show(null); if (ADS) ADS.breakAt('result', 'chest'); nextOverlay(); return; }
    if (a === 'doneOk') { show(null); if (ADS) ADS.breakAt('result', attr('kind') || 'result'); nextOverlay(); return; }
  }
  function campDef(id) { for (var i = 0; i < D.CAMP.length; i++) if (D.CAMP[i].id === id) return D.CAMP[i]; return null; }
  function afterChange() {
    IA.checkAch(d).forEach(function (a) { toast(t('toast.record', { name: nm(a), e: a.e })); });
    checkMilestones(); if (sheet && open === 'ovSheet') renderSheet(); hud(); dots(); save();
  }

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
        if (e.first && e.boss) {
          toast(t('toast.bossFirst', { e: e.embers }), 3000);
          // a first boss win is a natural pause: an ad break may show here (never mid-fight, rarely, and only when ads are on)
          if (ADS && !open) { ADS.setPlaying(false); ADS.breakAt('next', 'boss'); ADS.setPlaying(true); }
        }
        e.loot.forEach(function (x) { if (x.it.r >= 2 && x.kept === 'bag') toast(t('toast.found', { name: L.itemName(x.it) }), 3000); });
      } else if (e.k === 'join') { joinQ.push(e.id); dirty = true; }
      else if (e.k === 'starUp') { starNews(e.ups); dirty = true; IAA.chest(); }
      else if (e.k === 'retreat') { toast(t('toast.retreat', { s: IA.stageCode(e.n) }), 3200); dirty = true; }
      else if (e.k === 'ach') { var a = null; D.ACH.forEach(function (x) { if (x.id === e.id) a = x; }); if (a) toast(t('toast.record', { name: nm(a), e: a.e }), 3000); dirty = true; }
      else if (e.k === 'dailyDone') { toast(e.first ? t('toast.dailyFirst', { name: L.itemName(e.reward.item) }) : t('toast.dailyAgain'), 3600); dirty = true; IAR.reset(); }
      else if (e.k === 'dailyEnd') { toast(t('toast.dailyEnd', { n: e.reached + 1 }), 3200); dirty = true; IAR.reset(); }
      else if (e.k === 'trained') { dirty = true; }
    });
    if (dirty) { sheetDirty = true; hud(); dots(); checkMilestones(); }
    if ((joinQ.length || starQ.length) && !open) nextOverlay();
  }

  // ---------------------------------------------------------------- the golden ember
  function emberTick(dt) {
    var el = $('ember'); if (!el) return;
    if (!d.started || open === 'ovTitle') return;
    if (ember.on) {
      ember.left -= dt;
      if (ember.left <= 0) { ember.on = false; el.classList.add('hidden'); ember.next = 180 + Math.random() * 180; }
    } else if (!open) {
      ember.next -= dt;
      if (ember.next <= 0) {
        ember.on = true; ember.left = 20;
        el.style.left = (12 + Math.random() * 60) + '%'; el.style.top = (14 + Math.random() * 30) + '%';
        el.classList.remove('hidden');
      }
    }
  }
  function catchEmber() {
    if (!ember.on) return;
    ember.on = false; $('ember').classList.add('hidden'); ember.next = 180 + Math.random() * 180;
    IA.boost(G, 30); IAA.ember(); toast(t('toast.ember'), 2600); hud();
  }

  // ---------------------------------------------------------------- loop
  function loop(ts) {
    var dt = lastFrame ? Math.min(0.25, (ts - lastFrame) / 1000) : 0; lastFrame = ts; clock += dt;
    var mul = d.speed === 2 ? 2 : 1;
    if (d.started && !adPause) IA.step(G, dt * mul);
    drain();
    if (open === 'ovTitle') IAR.title($('titleScene'), dt, titleParty());
    else IAR.frame(G, adPause ? 0 : dt * mul);
    emberTick(dt);
    saveAcc += dt; if (saveAcc > 5) { saveAcc = 0; save(); }
    uiAcc += dt; if (uiAcc > 0.4) { uiAcc = 0; hud(); if (open === 'ovSheet') { markCosts(); if (sheetDirty && sheet !== 'bag') renderSheet(); } }
    dotAcc += dt; if (dotAcc > 2) { dotAcc = 0; dots(); }
    if (root.requestAnimationFrame) root.requestAnimationFrame(loop);
  }
  function titleParty() { return d.order.filter(function (id) { return H(id); }).slice(0, 5); }
  function comeBack() {
    var now = Date.now(), gap = (now - (d.lastSeen || now)) / 1000;
    if (!d.started) { lastFrame = 0; return; }
    if (gap >= 60) {
      var s = IA.away(d, now); G = IA.session(d); IAR.reset(); hud(); dots(); save();
      if (s) showAway(s);
    } else if (gap > 1) { G.quiet = true; IA.step(G, gap * (d.speed === 2 ? 2 : 1)); G.quiet = false; G.ev = []; G.log.length = 0; }
    lastFrame = 0;
  }

  // ---------------------------------------------------------------- settings and backup
  function openSettings() {
    $('optSound').checked = d.sound; $('optFast').checked = d.speed === 2; $('optMotion').checked = d.reduce; $('optSell').checked = d.autoSell; $('ioMsg').textContent = '';
    applyLang(); show('ovSettings');
  }
  function exportBackup() {
    save();
    var text = IAS.makeBackup(function (k) { try { return LS && LS.getItem(k); } catch (e) { return null; } }), name = 'campfire-company-backup-' + today() + '.json';
    try {
      var blob = new root.Blob([text], { type: 'application/json' }), a = doc.createElement('a');
      a.href = root.URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click();
      setTimeout(function () { root.URL.revokeObjectURL(a.href); if (a.remove) a.remove(); }, 1000);
      $('ioMsg').textContent = t('io.saved', { name: name });
    } catch (e) { $('ioMsg').textContent = t('io.cannot'); }
  }
  function importBackup(file) {
    var r = new root.FileReader();
    r.onload = function () {
      try { var s = IAS.readBackup(String(r.result)); LS.setItem(IAS.KEY, s); $('ioMsg').textContent = t('io.loaded'); setTimeout(function () { root.location.reload(); }, 600); }
      catch (e) { $('ioMsg').textContent = t('io.' + (e.code || 'unreadable')); }
    };
    r.readAsText(file);
  }

  // ---------------------------------------------------------------- wiring
  function wire() {
    doc.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null; if (!el || el.disabled) return;
      act(el.getAttribute('data-act'), el);
    });
    OVS.forEach(function (o) { var ov = $(o); if (ov && o !== 'ovTitle') ov.addEventListener('click', function (e) { if (e.target === ov) dismiss(); }); });
    doc.addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && dismiss() && e.preventDefault) e.preventDefault(); });
    if (root.addEventListener) root.addEventListener('popstate', onPop);
    $('btnSettings').addEventListener('click', openSettings);
    $('ember').addEventListener('click', catchEmber);
    $('optSound').addEventListener('change', function () { d.sound = $('optSound').checked; IAA.set(d.sound); save(); });
    $('optFast').addEventListener('change', function () { d.speed = $('optFast').checked ? 2 : 1; save(); });
    $('optMotion').addEventListener('change', function () { d.reduce = $('optMotion').checked; IAR.setReduce(d.reduce); setMotionClass(); save(); });
    $('optSell').addEventListener('change', function () { d.autoSell = $('optSell').checked; save(); });
    $('btnExport').addEventListener('click', exportBackup);
    $('btnImport').addEventListener('click', function () { $('fileImport').click(); });
    $('fileImport').addEventListener('change', function () { var f = $('fileImport').files && $('fileImport').files[0]; if (f) importBackup(f); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) save(); else comeBack(); });
    if (root.addEventListener) { root.addEventListener('pagehide', save); root.addEventListener('resize', function () { IAR.resize(); }); }
    if (root.location && /\/games\//.test(root.location.pathname || '')) $('hubLink').classList.remove('hidden');
    if (ADS) { ADS.onPause(function () { adPause = true; IAA.pause(); }); ADS.onResume(function () { adPause = false; lastFrame = 0; IAA.resume(); }); }
  }
  // the system "reduce motion" setting counts too
  function setMotionClass() {
    var sys = false; try { sys = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
    var calm = d.reduce || sys;
    if (doc.body && doc.body.classList) doc.body.classList.toggle('calm', calm);
    IAR.setReduce(calm);
  }

  function boot() {
    var now = Date.now();
    if (!d.created) d.created = now;
    var s = d.lastSeen && d.started ? IA.away(d, now) : null;
    d.lastSeen = now;
    G = IA.session(d);
    Object.keys(d.heroes).forEach(function (id) { lastLv[id] = d.heroes[id].lv; });
    IAR.init($('scene')); IAA.set(d.sound); setMotionClass();
    wire(); applyLang(); hud(); dots(); save();
    if (!d.started) show('ovTitle'); else if (s) showAway(s); else show(null);
    if (root.requestAnimationFrame) root.requestAnimationFrame(loop);
  }
  boot();

  // for tests
  root.IAUI = { G: function () { return G; }, d: function () { return d; }, act: act, loop: loop, comeBack: comeBack, showHero: showHero, openSheet: openSheet, setLang: setLang, open: function () { return open; }, catchEmber: catchEmber, ember: ember, _showJoin: showJoin };
})(this);
