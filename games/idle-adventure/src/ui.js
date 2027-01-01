/* 모닥불 원정대 (Campfire Company) — screens and taps. The rules live in engine.js, the words in i18n.js.
 * The main screen is kept small: the battle scene, one big button, and a row of round icons that open sheets. */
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

  function gameboxCheckpoint() { if (!d.started || !writable()) return true; return save(); }
  var doc = root.document, IA = root.IA, IAS = root.IAS, IAR = root.IAR, IAA = root.IAA, D = root.IAD, L = root.IAL, ADS = root.GameAds, MUSIC = root.GameMusic || null;   // ../music.js, optional
  var t = L.t, fmt = L.fmt, nm = L.nm;
  var motionQuery = null;
  try { if (root.matchMedia) motionQuery = root.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { }
  // the CrazyGames build sets GAMEBOX_STORE (its account-synced storage, same calls) before this runs; github.io has none
  var LS = null; try { LS = root.GAMEBOX_STORE || root.localStorage; } catch (e) { /* private mode */ }
  // ---- CrazyGames build only (root.CG exists). The github.io build never takes these paths: CGM is null there.
  // CrazyGames paces midgame ads itself; the game only keeps them away from a brand-new player (first 3 minutes and
  // first 2 stages) and from the first minute after opening the game. Rewarded ads: ×2 on the away chest after the
  // free daily ×2 is used, and a 5-minute double-gold boost offered on the camp sheet (a visible timer while it runs).
  var CGM = root.CG || null, bootAt = Date.now();
  var CG_FIRST_MS = 180000, CG_WARM_MS = 60000, CG_BOOST_MIN = 5, CG_BOOST_KEY = 'idle-adventure:cg-boost';
  // at most CG_BOOST_DAY boosts a local day, so nobody feels they must keep watching ads (stored as 'YYYYMMDD:n')
  var CG_BOOST_DAY = 3, CG_BOOST_DAY_KEY = 'idle-adventure:cg-boost-day';
  var cgBoostEnd = 0;
  if (CGM) { try { cgBoostEnd = +(LS && LS.getItem(CG_BOOST_KEY)) || 0; } catch (e) { } if (!(cgBoostEnd <= Date.now() + CG_BOOST_MIN * 60000)) cgBoostEnd = 0; }
  function adWaiting() { return !!(ADS && ADS.busy && ADS.busy()); }
  function breakOk(now) {
    if (!CGM) return true;
    now = now || Date.now();
    return now - bootAt >= CG_WARM_MS && (d.best | 0) >= 2 && !!d.created && now - d.created >= CG_FIRST_MS;
  }
  function canAdOffer(name) { return !!(CGM && ADS && ADS.rewarded && ADS.canOffer && ADS.canOffer(name)); }
  function boostsToday() {
    var v = ''; try { v = String((LS && LS.getItem(CG_BOOST_DAY_KEY)) || ''); } catch (e) { }
    var m = /^(\d+):(\d+)$/.exec(v); return m && +m[1] === IA.dayKey() ? +m[2] : 0;
  }
  function boostsLeftToday() { return Math.max(0, CG_BOOST_DAY - boostsToday()); }
  function boostLeft(now) { return CGM && cgBoostEnd ? Math.max(0, (cgBoostEnd - (now || Date.now())) / 1000) : 0; }
  function mmss(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); }
  function $(id) { return doc.getElementById(id); }
  // The exact bytes last read/written are the base of every save, not just the forge counter.
  // undefined means storage could not be read; null is a known absent save.
  function readRaw(key) { try { if (LS) return LS.getItem(key || IAS.KEY); } catch (e) { } }
  var savedRaw = readRaw(), d = IAS.migrate(savedRaw === null ? readRaw(IAS.LEGACY_KEY) : savedRaw);
  var G = null, sheet = null, lastFrame = 0, saveAcc = 0, uiAcc = 0, dotAcc = 9, joinQ = [], starQ = [], sheetDirty = false, open = null, pickCb = null;
  var heroOpen = null, lastLv = {}, adPause = false, homeArm = false, clock = 0;
  var gearOffer = null, gearReceipt = null, autoMergePreview = null;
  var drillRun=null, drillPaused=false;
  var planPreview=null;
  var recentGrowth = null, lastChallengePower = null, joiningId = null;
  var bagSlot = 'all', bagOrder = 'effect', bagCompanion = null, bagPage = 0, gearLootNotes = [];
  var ember = { next: 90, on: false, left: 0 };
  var locks = LS && root.navigator && root.navigator.locks;
  var managedSave = !!(locks && typeof locks.request === 'function');
  var writerRelease = null, writerRequested = false, writerFailed = false, suspended = false, activated = false;
  var storageFailed = false;
  function writable() { return !managedSave || !!writerRelease; }
  function skillStorageReady() { return managedSave && writable() && savedRaw !== undefined; }
  function updateWriterNote() {
    var message = t(writerFailed ? 'save.unavailable' : !writable() ? 'save.otherTab' : 'save.notSaved');
    ['saveTabNote','saveTitleNote'].forEach(function(id){
      var note=$(id);if(!note)return;
      note.classList.toggle('hidden',writable()&&!storageFailed);note.textContent=message;
    });
  }
  function adoptSave(latest, external) {
    d=latest; forge.mats=[]; lastLv={};
    if(!G)return;
    if(external){
      recentGrowth = null; lastChallengePower=null; joiningId=null; clearTimeout(trainReceiptT); $('trainReceipt').classList.add('hidden');
      G=IA.session(d);IAR.reset();lastFrame=0;joinQ=[];starQ=[];pickCb=null;awayS=null;homeArm=false;gearOffer=null;gearReceipt=null;routes=[];
      IAA.set(d.sound);if(MUSIC)MUSIC.sound(d.sound);setMotionClass();
      if(!d.started)show('ovTitle');
      else if(open==='ovDrill'&&!d.heroes.morae)show(null);
      else if(open==='ovTitle'||open==='ovPick'||open==='ovAway'||open==='ovJoin'||open==='ovDone')show(sheet?'ovSheet':null);
      if(open==='ovHero'){if(heroOpen&&d.heroes[heroOpen])showHero(heroOpen);else show(sheet?'ovSheet':null);}
      if(open==='ovSettings')openSettings();
    }else{G.d=d;liveRefresh();}
    hud();dots();if(sheet&&open==='ovSheet')renderSheet();
  }
  function adoptRaw(raw) {
    if(raw===undefined||raw===savedRaw)return false;
    savedRaw=raw;adoptSave(IAS.migrate(raw),true);return true;
  }
  function guardWrite() {
    if(!writable()){toast(t(writerFailed?'save.unavailable':'save.otherTab'));return false;}
    if(adoptRaw(readRaw())){toast(t('skill.stale'));return false;}
    return true;
  }
  function publish(raw) {
    if(!writable())return false;
    var current=readRaw();
    if(current===undefined)return false;
    if(adoptRaw(current))return false;
    try{LS.setItem(IAS.KEY,raw);}catch(e){storageFailed=true;updateWriterNote();return false;}
    savedRaw=raw;if(storageFailed){storageFailed=false;updateWriterNote();if(sheet&&open==='ovSheet')renderSheet();}return true;
  }
  function save() {
    if(!writable())return false;
    d.lastSeen=Date.now();IA.markDay(d,d.lastSeen);
    try{return publish(JSON.stringify(d));}catch(e){return false;}
  }
  // A visible document holds the single writer lease. Saving remains synchronous even on pagehide.
  // Other documents can inspect the newest saved state but cannot start a second simulation or commit edits.
  function requestWriter() {
    if(!managedSave||writerRequested||writerFailed||writerRelease||suspended||doc.hidden)return;
    writerRequested=true;
    function failed(){writerFailed=true;updateWriterNote();}
    try{
      locks.request(IAS.LOCK,function(){
        if(suspended||doc.hidden)return;
        return new Promise(function(done,reject){
          writerRelease=done;
          try{
            updateWriterNote();adoptRaw(readRaw());activateGame();drawGift();
            if(sheet&&open==='ovSheet')renderSheet();
          }catch(e){writerRelease=null;reject(e);}
        });
      }).catch(failed).finally(function(){writerRequested=false;requestWriter();});
    }catch(e){writerRequested=false;failed();}
  }
  function leaveWriter() {
    if(writable())save();
    if(writerRelease){var release=writerRelease;writerRelease=null;release();updateWriterNote();}
  }
  function skillTransaction(change) {
    if(!skillStorageReady()){toast(t(managedSave&&!writable()?'save.otherTab':'skill.storage'));return;}
    if(!guardWrite())return;
    var working=IAS.migrate(JSON.stringify(d));
    if(!change(working)){toast(t('skill.stale'));return;}
    working.lastSeen=Date.now();IA.markDay(working,working.lastSeen);
    var written=false;
    try{written=publish(JSON.stringify(working));}catch(e){}
    if(!written){toast(t('skill.failed'));return;}
    adoptSave(working,false);
    return true;
  }

  // ---------------------------------------------------------------- helpers
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var toastT = 0, drainingEvents=false, pendingFieldNote=null;
  // With a window open the note sits just above its top edge, over the dimmed game. Only a window that fills the screen leaves no
  // room there; then it goes to the bottom, still clear of the window's ✕.
  function placeLow(el) {
    var win = open && $(open), box = win && win.querySelector ? win.querySelector('.sheet') : null, top = box && box.offsetTop || 0;   // where it will rest: the window may still be sliding in
    var room = el.classList.contains('low') && top >= (el.offsetHeight || 0) + 24;
    el.style.bottom = room ? Math.round(root.innerHeight - top + 10) + 'px' : '';
  }
  function toast(msg, ms) {
    if(drainingEvents && open){pendingFieldNote={msg:msg,ms:ms};return;}
    var el = $('toast'); el.textContent = msg; el.classList.remove('hidden'); el.classList.toggle('low', !!open && open !== 'ovTitle'); placeLow(el);
    var live = announce[open || 'playScene']; if (live) live.textContent = msg;
    clearTimeout(toastT); toastT = setTimeout(function () {
      el.classList.add('hidden'); var active = announce[open || 'playScene']; if (active) active.textContent = '';
    }, ms || 2400);
  }
  function H(id) { return IA.HERO[id]; }
  function roleLine(id) { var h = H(id); return nm(D.ROLES[h.role]) + ' · ' + t('hero.from', { o: nm(D.ORIGINS[h.origin]) }); }
  // each companion's own skill, at the rank their stars give, and their best friend (a pair bonus when both go)
  function rankOf(id) { return IA.equippedSkill(d, id).rank; }
  function skillHero(id) { return IA.equippedSkill(d, id).hero; }
  function sigLine(id) { var eq = IA.equippedSkill(d, id); return '<span class="sig" style="--hc:' + H(id).c[1] + '" title="' + esc(L.sigDesc(eq.hero, IA.sigInfo(eq.hero.sig.k, eq.rank))) + '">' + esc(L.sigName(eq.hero, eq.rank)) + '</span>' + (eq.source !== id ? '<span class="small"> · ' + esc(t('skill.inherit', {name:nm(eq.hero)})) + '</span>' : ''); }
  function duoOf(id) { var out = null; D.SYN.forEach(function (x) { if (x.kind === 'duo' && x.k.indexOf(id) >= 0) out = x; }); return out; }
  function quirkLine(id) { return '<span class="quirk">' + esc(L.quirk(H(id))) + '</span>'; }
  function inParty(id) { return IA.party(d).indexOf(id) >= 0; }
  function today() { return IA.dayKey(); }
  function pad2(x) { return (x < 10 ? '0' : '') + x; }
  function dateText(n) { n = +n || 0; var y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, dd = n % 100; return L.lang() === 'en' ? y + '-' + pad2(m) + '-' + pad2(dd) : y + '년 ' + m + '월 ' + dd + '일'; }
  // the week's rule and the season come from the date alone; ../season.js (the game box's shared file) may set
  // window.GameSeason, which only changes the look (tint, falling things, the season's name); the rules stay the date's
  function weekNow() { return IA.weekRule(Date.now()); }
  function weekLeft() { return Math.max(1, (IA.weekKey(Date.now()) + 1) * 7 - 3 - IA.dayNum(Date.now())); }
  function seasonNow() { return IA.seasonAt(Date.now()); }
  function hubSeason() {
    var g = root.GameSeason, v = null, map = { spring: 'spring', '봄': 'spring', summer: 'summer', '여름': 'summer', autumn: 'autumn', fall: 'autumn', '가을': 'autumn', winter: 'winter', '겨울': 'winter' };
    try {
      if (typeof g === 'function') v = g(); else if (g && typeof g === 'object') v = typeof g.current === 'function' ? g.current(new Date()) : g; else v = g;
      var name = null;
      if (v && typeof v === 'object') { name = L.lang() === 'en' ? v.nameEn : v.nameKo; v = v.id || v.season || v.key || v.name; }
      v = String(v || '').toLowerCase(); for (var k in map) if (v.indexOf(k) >= 0) return { kind: map[k], name: typeof name === 'string' && name.length < 40 ? name : null };
    } catch (e) { }
    return null;
  }
  function seasonLook() { var h = hubSeason(), se = seasonNow(); return { kind: h ? h.kind : se.kind, name: h && h.name ? h.name : nm(D.SEASONS[h ? h.kind : se.kind]) }; }
  function regName(ri) { return nm(D.REGIONS[ri]); }
  // stars: up to five drawn one by one, past that a colored star and the number (the color deepens at 10, 20 and 50)
  function starBand(n) { return n <= 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : n < 50 ? 4 : 5; }
  function starText(n) { n = Math.max(1, Math.floor(n)); return n <= 5 ? new Array(n + 1).join('★') : '★' + fmt(n); }
  function starHTML(n, cls) { n = Math.max(1, Math.floor(n)); return '<b class="stars b' + starBand(n) + (cls ? ' ' + cls : '') + '" aria-label="' + esc(t('star.aria', { n: fmt(n) })) + '">' + starText(n) + '</b>'; }
  function portraitHTML(id, cls, noStar) {
    var c = '<canvas data-hero="' + id + '" width="108" height="108"' + (cls ? ' class="' + cls + '"' : '') + '></canvas>';
    return '<span class="pw' + (cls ? ' pwBig' : '') + (IA.shinyOf(d, id) ? ' pwShiny' : '') + '">' + c + (d.heroes[id] && !noStar ? starHTML(IA.starOf(d, id)) : '') + shinyMark(id) + '</span>';
  }
  function shinyMark(id) { return IA.shinyOf(d, id) ? '<i class="shinyMark" aria-label="' + esc(t('word.shiny')) + '">✦</i>' : ''; }
  // 2.5: how many friends are met and how many sparkle
  function collectHTML() {
    var c = IA.collection(d);
    return '<div class="card collect"><div class="nm"><b>' + esc(t('coll.title', { a: c.have, b: c.all })) + '</b> <span class="shinyCount">' + esc(t('coll.shiny', { n: c.shiny })) + '</span></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, 100 * c.have / c.all) + '%"></i></div><div class="bar shinyBar"><i style="width:' + Math.min(100, 100 * c.shiny / c.all) + '%"></i></div>' +
      '<div class="small soft">' + esc(c.have >= c.all ? t('coll.all') : t('coll.note', { x: fmtMul(IA.SHINY_X) })) + '</div></div>';
  }
  var portraitQueue = [], portraitPending = new WeakSet(), portraitHot = new WeakSet(), portraitWarmTask = false;
  function schedulePortraits() {
    if (portraitWarmTask || !portraitQueue.length || typeof root.OffscreenCanvas !== 'function') return;
    portraitWarmTask = true;
    var warm = function () {
      portraitWarmTask = false;
      while (portraitQueue.length) {
        var c = portraitQueue.shift(); portraitPending.delete(c);
        if (!c.isConnected || !c.getClientRects().length) continue;
        paintPortrait(c, false); portraitHot.add(c); break;
      }
      schedulePortraits();
    };
    // One warmed portrait per idle slice, never a whole 20-model block.
    if (root.requestIdleCallback) root.requestIdleCallback(warm, { timeout: 180 });
    else if (root.requestAnimationFrame) root.requestAnimationFrame(function () { root.setTimeout(warm, 0); });
  }
  function paintPortrait(c, compact) {
      var g = c.getContext && c.getContext('2d'); if (!g) return;
      g.clearRect(0, 0, c.width, c.height);
      var id = c.getAttribute('data-hero'), mob = c.getAttribute('data-mob'), k = c.width / 108;
      g.save(); g.scale(k, k);
      if (id) { var h = H(id); IAR.drawHero(g, { id: id, role: h.role, lv: d.heroes[id] ? d.heroes[id].lv : 1, fit: d.fit && d.heroes[id] ? d.fit[id] : null, aw: d.heroes[id] ? IA.awakeOf(d, id) : 0, gift: d.heroes[id] ? IA.giftOf(d, id) : null, shiny: IA.shinyOf(d, id) }, 54, 99, 1, 1.42 / Math.max(1, h.size || 1), { compact: compact }); }
      else { var M = D.MOBS[mob]; IAR.drawFoe(g, { mob: mob, slot: 0, boss: false }, 58, M.shape === 'flyer' || M.shape === 'eye' ? 118 : 92, 1, false, 0, compact); }
      g.restore();
      if (c.getAttribute('data-locked')) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = id && H(id).mix ? 'rgba(96,88,72,.96)' : 'rgba(40,26,20,0.92)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  }
  function drawPortraits(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    var list = rootEl.querySelectorAll('canvas[data-hero],canvas[data-mob]');
    // Recreated sheet DOM should not keep portraits of old pages alive.
    portraitQueue = portraitQueue.filter(function (c) { if (c.isConnected) return true; portraitPending.delete(c); return false; });
    var async = list.length > 2 && typeof root.OffscreenCanvas === 'function' && (root.requestIdleCallback || root.requestAnimationFrame);
    for (var i = 0; i < list.length; i++) {
      var c = list[i], cold = !!async && !portraitHot.has(c); paintPortrait(c, cold);
      if (cold && !portraitPending.has(c)) { portraitQueue.push(c); portraitPending.add(c); }
    }
    if (async) schedulePortraits();
  }
  if (root.IA3) root.IA3.ready = function () { drawPortraits(doc); };   // cards painted flat while the 3D was still loading
  function gearDots(id) {
    var g = d.heroes[id].g;
    return ['w', 'a', 'c'].map(function (s) { var it = g[s]; return '<span class="dot" title="' + esc(nm(D.SLOTS[s])) + '" style="' + (it ? 'background:' + D.RARITY[it.r].c : '') + '"></span>'; }).join('');
  }
  function liveRefresh() { if (IA.refresh(G) === 'restart') IAR.reset(); }
  function cheapest() { var c = Infinity; IA.party(d).forEach(function (id) { c = Math.min(c, IA.levelCost(d, id)); }); return c; }

  // ---------------------------------------------------------------- language
  function applyLang() {
    syncGameboxNav(L.lang() === 'ko');
    var list = doc.querySelectorAll ? doc.querySelectorAll('[data-t]') : [];
    for (var i = 0; i < list.length; i++) list[i].textContent = t(list[i].getAttribute('data-t'));
    var al = doc.querySelectorAll ? doc.querySelectorAll('[data-ta]') : [];
    for (i = 0; i < al.length; i++) al[i].setAttribute('aria-label', t(al[i].getAttribute('data-ta')));
    if (doc.documentElement) doc.documentElement.lang = L.lang();
    doc.title = t('app.title'); updateWriterNote();
    var lb = doc.querySelectorAll ? doc.querySelectorAll('[data-lang]') : [];
    for (i = 0; i < lb.length; i++) lb[i].classList.toggle('on', lb[i].getAttribute('data-lang') === L.lang());
    titleInfo(); resumeInfo();
  }
  // the title screen names this week's rule and the season, so a returning player sees what is different this time
  function titleInfo() {
    var tw = $('titleWeek'), ts = $('titleSeason'); if (!tw || !ts) return;
    $('ovTitle').classList.toggle('fresh', !d.started);   // before the very first start the words of the week and the season mean nothing yet
    var w = weekNow().rule, se = seasonNow(), lk = seasonLook();
    tw.textContent = t('week.title') + ' · ' + t('week.line', { name: nm(w), desc: L.desc(w) });
    ts.textContent = t('title.seasonTarget', { season: lk.name, region: regName(se.ri) });
    $('titleDeparture').textContent = t('title.departure', {region: nm(IA.place(d.started ? d.cur : 1).region)});
    ts.className = 'titleSeason s-' + lk.kind;
  }
  function setLang(code) { L.setLang(code); applyLang(); IAR.reset(); hud(); dots(); if (sheet) renderSheet(); }

  // ---------------------------------------------------------------- the main screen
  // The text node stays and only its words change: Safari drops a click when the pressed text is replaced before the release.
  function hudText(id, value) {
    var el = $(id), n = el.firstChild; if (el.textContent === value) return;
    if (n && n.nodeType === 3 && n === el.lastChild) n.nodeValue = value; else el.textContent = value;
  }
  function stageNumber(n) { return Math.floor(n).toLocaleString(L.lang() === 'ko' ? 'ko-KR' : 'en-US'); }
  function resumeInfo() {
    var go = $('titleGo'), row = $('titleSave');
    if (!go || !row || !G) return;
    var b = G.b, region = nm(b.place.region), daily = b.mode === 'daily';
    var stage = daily ? t('chip.daily', { i: b.daily.i + 1 }) : t('hud.floor', { n: stageNumber(b.n) });
    hudText('titleGo', t(d.started ? 'title.continue' : 'title.go'));
    go.setAttribute('data-act', d.started ? 'resume' : 'start');
    row.classList.toggle('hidden', !d.started);
    if (d.started) hudText('titleSave', t('title.resumeLine', { stage: stage, region: region, party: IA.party(d).length }));
    ['resumeAway', 'resumeReturn'].forEach(function (id) {
      if ($(id)) hudText(id, t('title.nextFloor', { stage: stage, region: region }));
    });
  }
  // the daily present for a company that comes back on a later day: camp embers, laid over the foot of the road.
  // Redrawn only when something about it changed.
  var GIFT_EMBERS = [2, 3, 4, 5, 6, 8, 14], giftKey = '', giftTaken = false;
  function drawGift() {
    var at = $('playScene'); if (!root.GameGift || !at) return;
    var gs = root.GameGift.state('company'), due = !!d.started && (d.days | 0) >= 2 && writable() && (giftTaken || gs.claimable);
    var key = [due, gs.claimable, gs.day, L.lang()].join();
    if (key === giftKey) return;
    giftKey = key;
    root.GameGift.card(at, {
      key: 'company', lang: L.lang, show: function () { return due; },
      label: function (day) { return t('word.ember') + ' +' + GIFT_EMBERS[day - 1]; },
      onClaim: function (day) { giftTaken = true; d.embers += GIFT_EMBERS[day - 1]; save(); $('hEmber').textContent = fmt(d.embers); IAA.coin(); setTimeout(function () { giftTaken = false; giftKey = ''; drawGift(); }, 5000); }
    });
  }
  function growthRatio(x) {
    if (x >= 1000) return '×' + L.combatFmt(x);
    if (!x) return '×0';
    if (x < .01) return '×' + x.toExponential(1).replace('e+', 'e');
    if (x > 1 && x < 1.01) return t('hud.tinyUp');
    if (x < 1 && x > .99) return t('hud.tinyDown');
    return '×' + +x.toFixed(x >= 100 ? 0 : x >= 10 ? 1 : 2);
  }
  function showRecentGrowth() {
    $('hGrowth').classList.toggle('hidden', !recentGrowth);
    if (!recentGrowth) return;
    var z = recentGrowth;
    if (L.combatFmt(z.before) === L.combatFmt(z.after)) { $('hGrowth').classList.add('hidden'); return; }   // "213M → 213M" tells nobody anything
    hudText('hGrowth', t('hud.recent', { what: t('hud.' + z.kind), a: L.combatFmt(z.before), b: L.combatFmt(z.after), x: growthRatio(z.after / z.before) }));
  }
  function recordGrowth(kind, before, after) {
    if (!isFinite(before) || !isFinite(after) || before <= 0 || after < 0) return;
    recentGrowth = { kind: kind, before: before, after: after };
    showRecentGrowth();
  }
  // the place name on the top row stays whole or steps aside: with no room for it, the line below says the name instead
  var topKey = '';
  function fitTop() {
    var name = $('hRegion'), app = $('app'), key = [root.innerWidth, root.innerHeight, name.textContent, String($('hGold').textContent).length, String($('hEmber').textContent).length, $('hMultiplier').textContent, $('pillGrowth').classList.contains('hidden')].join();
    if (key === topKey) return false;
    topKey = key; var was = app.classList.contains('noChip'); app.classList.remove('noChip');
    var cut = name.scrollWidth > name.clientWidth; /* squeezed to nothing it has no width at all, and an empty chip stood there */ app.classList.toggle('noChip', cut);
    return cut !== was;
  }
  function battleHud(b, pw) {
    var daily = b.mode === 'daily', boss = !!b.bossFloor;
    hudText('hStage', daily ? t('chip.daily', { i: b.daily.i + 1 }) : t('hud.floor', { n: stageNumber(b.n) }));
    hudText('hRegion', nm(b.place.region));
    hudText('hStageType', boss ? t(b.place.finale ? 'hud.finale' : 'hud.boss') : '');
    $('hStageType').classList.toggle('hidden', !boss);
    $('chip').classList.toggle('boss', boss);
    var local;
    if (daily) local = t('hud.daily');
    else {
      if (b.place.endless) local = t('hud.starway', { n: stageNumber(b.place.f) });
      else if (b.place.expedition) local = t('hud.expedition', { r: b.place.expedition, n: (b.n - IA.BASE_STAGES - 1) % 100 + 1 });
      else local = $('app').classList.contains('noChip') ? nm(b.place.region) + ' ' + IA.stageCode(b.n) : t('hud.local', { s: IA.stageCode(b.n) });
      local += ' · ' + t(b.n <= d.runBest ? 'hud.repeat' : 'hud.push');
    }
    hudText('hLocal', local);
    $('hBest').classList.toggle('hidden', !(d.best > 0));
    if (d.best > 0) hudText('hBest', t('hud.best', { n: stageNumber(d.best) }));
    hudText('hPower', L.combatFmt(pw));
    showRecentGrowth();
  }
  // CrazyGames: the double-gold boost bought with an ad shows its own countdown under the stage numbers
  var cgBoostEl = null;
  function cgBoostHud() {
    var left = boostLeft(), host = doc.querySelector ? doc.querySelector('.hudDetail') : null;
    if (!cgBoostEl && left > 0 && host && host.appendChild) { cgBoostEl = doc.createElement('span'); cgBoostEl.className = 'cgBoostT'; cgBoostEl.setAttribute('role', 'timer'); host.appendChild(cgBoostEl); }
    if (cgBoostEl) { cgBoostEl.classList.toggle('hidden', !(left > 0)); cgBoostEl.textContent = left > 0 ? t('cg.boostHud', { t: mmss(left) }) : ''; }
    var c = $('cgBoostCardT'); if (c) c.textContent = left > 0 ? t('cg.boostOn', { t: mmss(left) }) : '';
  }
  // Advice is derived from the current save, never a second reward/quest state.
  function expeditionLead() {
    if (G.b.mode === 'daily') return { text:t('lead.daily'), sheet:'map' };
    var fuse=IA.mixReady(d)[0];
    if(fuse)return {text:t('mix.lead',{a:nm(H(H(fuse).of[0])),b:nm(H(H(fuse).of[1]))}),sheet:'forge',hot:true};
    var ids=IA.party(d), reserve=d.order.find(function(id){return d.heroes[id]&&ids.indexOf(id)<0;});
    if(reserve&&ids.length<IA.seats(d))return {text:t('lead.seat',{name:nm(H(reserve))}),sheet:'party'};
    var better=d.inv.some(function(it){return ids.some(function(id){return IA.itemScore(it,H(id).role)>IA.itemScore(d.heroes[id].g[it.s],H(id).role);});});
    if(better)return {text:t('lead.gear'),sheet:'bag'};
    var recruits=D.HEROES.filter(function(h){return !d.heroes[h.id]&&h.meet.t==='clear';}).sort(function(a,b){return a.meet.n-b.meet.n;});
    if(recruits.length){var h=recruits[0];return {text:t('lead.recruit',{stage:IA.stageCode(h.meet.n),name:nm(h),role:nm(D.ROLES[h.role])}),sheet:'map'};}
    return {text:t('lead.team'),sheet:'party'};
  }
  function hud() {
    var b = G.b, pw = IA.power(d);
    battleHud(b, pw);
    if (open === 'ovTitle' || open === 'ovAway' || open === 'ovDone') resumeInfo();
    $('hGold').textContent = fmt(d.gold); $('hEmber').textContent = fmt(d.embers); drawGift();
    var permanent = IA.globalMul(d), strength = '×' + (permanent < 1000 ? String(Math.floor(permanent * 100 + 1e-9) / 100) : L.combatFmt(permanent));
    hudText('hMultiplier', strength); $('pillGrowth').classList.toggle('hidden', /^×?1$/.test(strength));   // nothing to show before the first permanent growth
    var growthHelp = t('hud.permanentHelp', { x: strength });
    $('pillGrowth').title = growthHelp; $('pillGrowth').setAttribute('aria-label', growthHelp);
    $('pillGold').classList.toggle('boost', G.boostT > 0);
    if (CGM) cgBoostHud();
    if (fitTop()) battleHud(b, pw);
    $('btnLeaveDaily').classList.toggle('hidden', b.mode !== 'daily');
    var ac = $('autoChip'); if (ac) { ac.classList.toggle('on', !!d.auto); ac.classList.toggle('hidden', b.mode === 'daily'); hudText('autoChip', t(d.auto ? 'chip.autoOn' : 'chip.autoOff')); }
    var tag = $('dailyTag'); tag.classList.toggle('hidden', b.mode !== 'daily'); if (b.mode === 'daily') tag.textContent = nm(b.rule) + ' · ' + L.desc(b.rule);
    // the power bar shows only while a stage keeps sending the company back
    var stuck = G.stuck && b.mode === 'farm' ? G.stuck : 0, need = $('need');
    need.classList.toggle('hidden', !stuck);
    if (!stuck) G.needWas = null;
    if (stuck) {
      var np = IA.needPower(stuck);
      $('needFill').style.width = Math.min(100, Math.round(100 * pw / np)) + '%';
      $('needText').textContent = t('need.line', { s: IA.stageCode(stuck), p: L.combatFmt(pw), n: L.combatFmt(np) });
      var hb = IA.canReturn(d) ? IA.homeBoost(d) : 1, ready = pw >= np;
      // the moment growth carries the power past what the stage needs: the bar lights up once
      if (G.needWas && G.needWas.s === stuck && !G.needWas.ready && ready && b.n !== stuck) {
        need.classList.remove('burst'); void need.offsetWidth; need.classList.add('burst'); IAA.cheer();
        plainCheer('ready', t('cheer.ready'), t('cheer.readySub', { s: IA.stageCode(stuck) }), 'chReady', 2600, 6);
      }
      G.needWas = { s: stuck, ready: ready };
      need.classList.toggle('ready', ready);
      $('needHint').textContent = b.n===stuck ? t('need.fighting') : needHintText(d, stuck, pw, np, hb, stuckFor(stuck));
    }
    var lead=expeditionLead();
    hudText('nextGoal',lead.text);
    $('nextGoal').setAttribute('data-sheet',lead.sheet); $('nextGoal').classList.toggle('hot',!!lead.hot);
    $('nextGoal').setAttribute('aria-label',lead.text+' · '+t('menu.'+lead.sheet));
    var slow = IA.slowFight(b);
    $('nextGoal').classList.toggle('hidden', slow);
    $('regroupMap').classList.toggle('hidden', !slow);
    if (slow) hudText('regroupMap', t('regroup.map'));
    mainButton(); squadHud();
    var retryTo = G.retryN || G.stuck, retry = $('btnRetry');
    if (retryTo) wallSeen = true;
    $('btnRetry').parentNode && $('btnRetry').parentNode.classList && $('btnRetry').parentNode.classList.toggle('quiet', !wallSeen);   // no wall met yet: no button that does nothing
    retry.disabled = !retryTo || b.mode !== 'farm' || b.n === retryTo;
    retry.setAttribute('data-target', retryTo || 0);
    hudText('btnRetry', retryTo && b.mode==='farm' && b.n===retryTo ? t('retry.active',{s:IA.stageCode(retryTo)}) : retryTo ? t('main.retry', {s:IA.stageCode(retryTo)}) : t('retry.none'));
    $('retryStatus').textContent = b.mode === 'daily' ? t('goal.daily') : G.retryN ? t(+G.retry === 1 ? 'retry.count1' : 'retry.count', {n:fmt(G.retry), s:IA.stageCode(G.retryN)}) : t(d.auto ? 'retry.auto' : 'retry.manual');
    var delta = lastChallengePower == null || fmt(Math.max(0, pw - lastChallengePower)) === fmt(0) ? '' : t('retry.growth', {n:fmt(Math.max(0,pw-lastChallengePower))});
    if (retryTo && b.mode === 'farm') $('retryStatus').textContent += ' · ' + (IA.needPower(retryTo) > pw ? t('retry.need', {n:fmt(IA.needPower(retryTo)-pw)}) : t('retry.enough')) + (delta ? ' · ' + delta : '');
  }
  var wallSeen = false, moodN = 0;
  function setSound(on) { d.sound = !!on; IAA.set(d.sound); if (MUSIC) MUSIC.sound(d.sound); save(); }
  function tuneMood() { if (!MUSIC) return; var b = G && G.b; MUSIC.mood(open === 'ovTitle' || !d.started || !b ? 'menu' : b.bossFloor && b.phase === 'fight' ? 'tense' : b.phase === 'fight' ? 'play' : 'calm'); }
  // 2.5.1: how long the company has been held at the same wall (seconds), so the hint can say more the longer it lasts
  var STUCK_HOME = 60, STUCK_SLOW = 180, stuckMark = null;
  function stuckFor(s) {
    if (!s) { stuckMark = null; return 0; }
    var now = IA.nowMs(); if (!stuckMark || stuckMark.s !== s) stuckMark = { s: s, at: now };
    return Math.max(0, (now - stuckMark.at) / 1000);
  }
  // before going home opens (the first walls), the hint says how to pass and when going home opens; after, it points home
  function needHintText(d, stuck, pw, np, hb, secs) {
    if (pw >= np) return t('need.ready');
    if (IA.canReturn(d)) {
      if (hb >= 2 && pw < np * 0.6) return t('need.homeX', { x: fmtMul(hb) });
      if (pw < np * 0.5 || secs >= STUCK_HOME) return t('need.home');
      return t('need.hint');
    }
    var at = IA.stageCode(IA.RETURN_AT);
    if (stuck < IA.RETURN_AT) return t(secs >= STUCK_SLOW && pw < np * 0.8 ? 'need.slow' : 'need.early', { s: at });
    return t('need.hint');
  }
  function callHome() { return !!(G.stuck && G.b && G.b.mode === 'farm' && IA.canReturn(d) && IA.power(d) < IA.needPower(G.stuck) && stuckFor(G.stuck) >= STUCK_HOME); }
  function homeBub() { var b = doc.querySelector && doc.querySelector('.dock [data-sheet="home"] .bub'); return b || null; }
  // one big button: grow everyone when there is gold, try the hard stage again when waiting on it, otherwise show the gold filling up
  var trainCacheKey = '', trainCache = null;
  function trainingPreview() {
    var key = JSON.stringify([d.gold, IA.party(d).map(function (id) { return [id, d.heroes[id].lv, IA.levelCost(d, id)]; }), IA.power(d)]);
    if (key !== trainCacheKey || !trainCache) { trainCacheKey = key; trainCache = IA.trainPreview(d, 100000); }
    return trainCache;
  }
  // The big button does the whole round in one tap (engine care()). What it will do is written under its name.
  function careOpt() { var c = d.care || {}; return { gear: c.gear !== false, awaken: c.awaken !== false, camp: c.camp !== false }; }
  var todoKey = null, todoCache = { gear: 0, awaken: 0, camp: 0 };
  function careTodo() {
    var o = careOpt(), key = [d.itemN, d.inv.length, d.embers, d.copyN, d.order.length, o.gear, o.awaken, o.camp].join() + IA.party(d).map(function (id) { var g = d.heroes[id].g; return id + (g.w ? g.w.id : 0) + '.' + (g.a ? g.a.id : 0) + '.' + (g.c ? g.c.id : 0) + '.' + IA.awakeOf(d, id); }).join() + JSON.stringify(d.camp);
    if (key !== todoKey) { todoKey = key; todoCache = IA.careTodo(d, o); }
    return todoCache;
  }
  function careWords(x) { var w = []; if (x.levels) w.push(t('care.level', { n: fmt(x.levels) })); if (x.gear) w.push(t('care.gear', { n: x.gear })); if (x.awaken) w.push(t('care.awaken', { n: x.awaken })); if (x.camp) w.push(t('care.camp')); return w; }
  function mainButton() {
    var B = $('btnMain'), c = cheapest(), can = d.gold >= c, todo = careTodo(), any = todo.gear || todo.awaken || todo.camp, st;
    if (can) { var tp = trainingPreview(); st = { label: t('main.grow'), sub: any ? careWords({ levels: tp.n, gear: todo.gear, awaken: todo.awaken, camp: todo.camp }).join(' · ') : t('train.preview', { n: fmt(tp.n), name: nm(H(tp.heroes[0].id)), p: fmt(tp.before), q: fmt(tp.after) }), ready: true, fill: 1 }; }
    else if (any) st = { label: t('main.grow'), sub: careWords(todo).join(' · '), ready: true, fill: 1 };
    else st = { label: t('main.wait'), sub: t('main.waitSub', { g: fmt(c - d.gold) }), ready: false, fill: c > 0 ? Math.min(1, d.gold / c) : 0 };
    B.setAttribute('data-act', 'trainAll'); B.classList.toggle('ready', st.ready);
    hudText('mainLabel', st.label); hudText('mainSub', st.sub);
    $('mainFill').style.width = Math.round(st.fill * 100) + '%';
  }
  // the party in one row beside the big button: a tap opens that friend, a dot says something is ready there
  var squadKey = null;
  function squadHud() {
    var el = $('squad'); if (!el || !el.querySelectorAll) return;
    var ids = IA.party(d), key = L.lang() + ids.map(function (id) { var h = d.heroes[id]; return id + h.lv + '.' + IA.starOf(d, id) + (IA.canAwakenFree(d, id) ? '!' : ''); }).join();
    if (key === squadKey) return; squadKey = key;
    el.innerHTML = ids.map(function (id) { var h = H(id); return '<button class="sq' + (h.mix ? ' sqMix' : '') + '" data-act="hero" data-id="' + id + '" style="--hc:' + h.c[1] + '"><canvas data-hero="' + id + '" width="108" height="108" aria-hidden="true"></canvas><span class="sqT"><b>' + esc(nm(h)) + '</b><span><i>Lv ' + fmt(d.heroes[id].lv) + '</i><i>★' + fmt(IA.starOf(d, id)) + '</i></span></span>' + (IA.canAwakenFree(d, id) ? '<i class="dot on"></i>' : '') + '</button>'; }).join('');
    drawPortraits(el);
  }
  function dots() {
    var better = d.inv.some(function (it) { return IA.party(d).some(function (id) { return IA.itemScore(it, H(id).role) > IA.itemScore(d.heroes[id].g[it.s], H(id).role); }); });
    $('dotBag').classList.toggle('on', better);
    $('dotCamp').classList.toggle('on', D.CAMP.some(function (c) { var k = IA.campCost(d, c.id); return k && d.embers >= k; }));
    var rec = d.daily[today()]; $('dotMap').classList.toggle('on', !(rec && rec.done));
    $('dotHome').classList.toggle('on', IA.canReturn(d) && !!G.stuck);
    // 2.5.1: when the company has been held at a wall for a minute and going home is open, the 귀환 button glows
    var hb2 = homeBub(); if (hb2) hb2.classList.toggle('call', callHome());
    $('dotParty').classList.toggle('on', d.order.some(function (id) { return d.heroes[id] && !inParty(id); }) && IA.party(d).length < IA.seats(d) || anyAwaken() || IA.mixReady(d).length > 0 || !!d.giftWait || !!d.skillWait);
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
  var mapDetails = Object.create(null), renderedSheet = null;
  function openSheet(name) { planPreview=null; sheet = name; homeArm = false; gearOffer = null; gearReceipt = null; if (name === 'map') mapDetails = Object.create(null); renderSheet(); show('ovSheet'); var sh = $('sheetBody').parentNode; if (sh) sh.scrollTop = 0; }
  function rememberMap(body) {
    var state = { summary: null, button: null, scroll: null };
    var old = body.querySelectorAll('[data-map-key]');
    if (!old.length || open !== 'ovSheet') return state;
    var active = doc.activeElement;
    state.scroll = body.parentNode.scrollTop;
    Array.prototype.forEach.call(old, function (el) {
      var key = el.getAttribute('data-map-key'), wasOpen = el.getAttribute('data-map-rendered') === '1';
      // Only store a user change, so untouched defaults can still follow the current stage.
      if (el.open !== wasOpen) mapDetails[key] = el.open;
      if (active === el.firstElementChild) state.summary = key;
    });
    if (active && active.getAttribute('data-act') === 'floor' && body.contains(active)) state.button = active.getAttribute('data-n');
    return state;
  }
  function restoreMap(body, state) {
    var focus = null;
    Array.prototype.forEach.call(body.querySelectorAll('[data-map-key]'), function (el) {
      var key = el.getAttribute('data-map-key');
      if (key in mapDetails) el.open = mapDetails[key];
      el.setAttribute('data-map-rendered', el.open ? '1' : '0');
      if (key === state.summary) focus = el.firstElementChild;
    });
    if (state.button) focus = body.querySelector('[data-act="floor"][data-n="' + state.button + '"]');
    if (focus && !focus.disabled) focus.focus({ preventScroll: true });
    if (state.scroll !== null) body.parentNode.scrollTop = state.scroll;
  }
  function renderSheet() {
    if (!sheet) return;
    var body = $('sheetBody'), sameSheet = renderedSheet === sheet && open === 'ovSheet';
    var scroller = body.parentNode, scroll = sameSheet && scroller ? scroller.scrollTop : null;
    if (renderedSheet === sheet) rememberFolds(body); else kept = {};
    var mapState = sheet === 'map' ? rememberMap(body) : null;
    var key = !mapState && renderedSheet === sheet && open === 'ovSheet' && body.contains && body.contains(doc.activeElement) ? openerKey(doc.activeElement) : null;
    var html = sheet === 'party' ? partyHTML() : sheet === 'bag' ? bagHTML() : sheet === 'map' ? mapHTML() : sheet === 'camp' ? campHTML() : sheet === 'home' ? homeHTML() : sheet === 'forge' ? forgeHTML() : codexHTML();
    $('sheetTitle').textContent = t('menu.' + sheet);
    body.innerHTML = html; if (mapState) restoreMap(body, mapState); drawPortraits(body); markCosts(); sheetDirty = false;
    renderedSheet = sheet;
    if (key) restoreKey(body,key);
    // Earnings and upgrades redraw a live sheet; keep the section the player is reading.
    if (!mapState && scroller && scroll !== null) scroller.scrollTop = scroll;
  }
  function lvButton(id) { var c = IA.levelCost(d, id); return '<button class="btn" data-act="lv" data-id="' + id + '" data-gold="' + c + '">' + esc(t('hero.grow')) + '<small>' + fmt(c) + '</small></button>'; }
  function drillEntry() { return d.started && d.heroes.morae ? '<button class="ghost wide" data-act="drillOpen">'+esc(t('drill.entry'))+'</button>' : ''; }
  function drillHud() {
    var p=$('drillPause');p.disabled=!drillRun||!!drillRun.result;
    hudText('drillPause',t(drillPaused?'drill.resume':'drill.pause'));
    if(!drillRun){hudText('drillStatus',t('drill.ready'));return;}
    var last=drillRun.last && !drillRun.result ? ' · '+t('drill.last.'+drillRun.last) : '';
    hudText('drillStatus',t('drill.'+(drillRun.result||(drillPaused?'paused':'running')))+' · '+t('drill.count',{a:drillRun.counts.shelter,b:drillRun.counts.tempo})+last);
    var buttons=$('ovDrill').querySelectorAll('[data-act="drillRun"]');
    Array.prototype.forEach.call(buttons,function(b){var pressed=b.getAttribute('data-id')===drillRun.key?'true':'false';if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);});
  }
  function drillOpen() {
    if(!d.started||!d.heroes.morae||open==='ovDrill')return;
    sheet=null;routes=[];heroOpen=null;gearOffer=null;gearReceipt=null;
    drillRun=null;drillPaused=false;show('ovDrill');
    Array.prototype.forEach.call($('ovDrill').querySelectorAll('[data-act="drillRun"]'),function(b){b.setAttribute('aria-pressed','false');});
    IAR.reset();IAR.init($('drillScene'));IAR.frame(root.IADrill.start('shield').field,0,0);drillHud();
  }
  function drillFrame(dt) {
    if(!drillRun||drillPaused||doc.hidden||drillRun.result)return;
    var speed=dt, ev=root.IADrill.advance(drillRun,speed);
    if(ev.length)IAR.onEvents(drillRun.field,ev);
    IAR.frame(drillRun.field,speed,speed);
    if(ev.some(function(e){return e.k==='combo';})||drillRun.result)drillHud();
  }
  var buyN = 1;
  function buyCost(id) { var n = 0, c = 0, lv = d.heroes[id].lv, lim = buyN === 'max' ? 1000 : buyN; while (n < lim) { var x = IA.levelCostAt(d, id, lv + n); if (buyN === 'max' && n && c + x > d.gold) break; c = IA.sat(c + x); n++; } return { n: n, c: c }; }
  function growButton(id) {
    if (buyN === 1) return lvButton(id);
    var b = buyCost(id); return '<button class="btn" data-act="lvN" data-id="' + id + '" data-gold="' + (buyN === 'max' ? IA.levelCost(d, id) : b.c) + '">+' + fmt(b.n) + '<small>' + fmt(b.c) + '</small></button>';
  }
  function partyHTML() {
    var ids = IA.party(d), syn = IA.synergies(ids), s = '', ready = IA.mixReady(d)[0];
    if (ready) s += '<button class="mixCall" data-act="open" data-sheet="forge">' + portraitHTML(H(ready).of[0]) + '<span><b>' + esc(t('mix.ready', { a: nm(H(H(ready).of[0])), b: nm(H(H(ready).of[1])) })) + '</b><span class="small">' + esc(t('mix.see')) + '</span></span>' + portraitHTML(H(ready).of[1]) + '</button>';
    s += '<div class="partyTop"><h3>' + esc(t('party.title', { n: ids.length, m: IA.seats(d) })) + '<span class="small">' + esc(t('party.front')) + '</span></h3><div class="seg" role="group" aria-label="' + esc(t('party.buy')) + '">' + [1, 10, 'max'].map(function (n) { return '<button data-act="buyN" data-n="' + n + '" aria-pressed="' + (buyN === n) + '">' + (n === 'max' ? esc(t('party.max')) : '×' + n) + '</button>'; }).join('') + '</div></div>';
    ids.forEach(function (id) {
      var st = IA.heroStats(d, id, ids), lv = d.heroes[id].lv;
      s += '<div class="card hero' + (H(id).mix ? ' mixed' : '') + '" style="--hc:' + H(id).c[1] + '">' + portraitHTML(id) + '<div class="info" role="button" tabindex="0" data-act="hero" data-id="' + id + '"><div class="nm">' + esc(nm(H(id))) + '<span>Lv ' + fmt(lv) + '</span></div>' +
        '<div class="small">' + sigLine(id) + ' ' + awakeTag(id) + ' ' + giftTag(IA.giftOf(d, id)) + '</div>' +
        '<div class="small soft">' + esc(t('stat.hp')) + ' ' + fmt(st.hp) + ' · ' + esc(t('stat.atk')) + ' ' + fmt(st.atk) + '</div><div class="gear">' + gearDots(id) + '<span class="small">' + esc(t('hero.nextIn', { n: IA.nextMilestone(lv) - lv })) + '</span></div></div>' + growButton(id) + '</div>';
    });
    s += '<div class="row"><button class="ghost" data-act="trainAll">' + esc(t('main.grow')) + '</button><button class="ghost" data-act="bestParty">' + esc(t('party.best')) + '</button></div>';
    s += '<button class="slot forgeEntry' + (anyAwaken() || ready ? ' glow' : '') + '" data-act="forgeOpen"><span class="gem dot" style="width:22px;height:22px;background:#ff6f98"></span><span><b>' + esc(t('forge.open')) + '</b> <span class="small">' + esc(t('forge.openN', { n: fmt(copiesTotal()) })) + '</span></span></button>';
    var bench = d.order.filter(function (id) { return d.heroes[id] && H(id) && ids.indexOf(id) < 0; });
    s += '<h3>' + esc(t('party.bench')) + '<span class="small">' + esc(t('party.met', { n: IA.ownedCount(d), m: D.HEROES.length })) + '</span></h3>';
    if (bench.length) {
      s += '<div class="bench">' + bench.map(function (id) {
        return '<div class="card hero' + (H(id).mix ? ' mixed' : '') + '" style="--hc:' + H(id).c[1] + '">' + portraitHTML(id) + '<div class="info" role="button" tabindex="0" data-act="hero" data-id="' + id + '"><div class="nm">' + esc(nm(H(id))) + '</div><div class="small">Lv ' + fmt(d.heroes[id].lv) + ' · ' + esc(nm(D.ROLES[H(id).role])) + '</div><div class="small">' + sigLine(id) + '</div></div><button class="btn soft" data-act="join" data-id="' + id + '">' + esc(t('party.join')) + '</button></div>';
      }).join('') + '</div>';
    } else s += '<p class="small">' + esc(nextMeetLine()) + '</p>';
    s += '<details class="card partyTools" data-keep="tools"' + (kept.tools ? ' open' : '') + '><summary>' + esc(t('party.more')) + '</summary>' + (d.tutor ? '<div class="row"><button class="ghost autoGlow' + (d.tutorOn ? ' on' : '') + '" data-act="tutor">' + esc(t(d.tutorOn ? 'party.tutorOn' : 'party.tutorOff')) + '</button></div>' : '') +
      '<button class="ghost wide" data-act="autoMergeOpen">' + (L.lang()==='en'?'Companion auto-merge · ':'동료 자동 합성 · ') + (root.IAAutoMerge.settings(d).enabled?(L.lang()==='en'?'ON':'켜짐'):(L.lang()==='en'?'OFF':'꺼짐')) + '</button>' + growthChoices() + planHTML() + drillEntry() + '</details>';
    s += '<details class="card partyMore" data-keep="more"' + (kept.more ? ' open' : '') + '><summary>' + esc(t('flow.partyMore')) + '</summary>' + collectHTML();
    s += '<div class="card starcap small">' + starHTML(IA.starCap(d)) + ' ' + esc(t('star.cap', { n: fmt(IA.starCap(d)), s: IA.stageCode(IA.nextStarAt(d)) })) + '<br><span class="soft">' + esc(t('star.why')) + '</span></div>';
    s += '<h3>' + esc(t('party.syn')) + '</h3><div class="card">' + (syn.length ? syn.map(function (x) { return '<span class="syn">' + esc(nm(x.syn)) + ' · ' + esc(L.synDesc(x.syn, x.lvl)) + '</span>'; }).join('') : '<span class="small">' + esc(t('party.synNone')) + '</span>') + '</div>';
    var activeTactics = IA.tactics(ids).map(function (x) { return x.id; });
    s += '<h3>' + esc(t('party.tactics')) + '</h3><p class="small soft">' + esc(t('party.tacticsHint')) + '</p><div class="card tacticalGuide">' + D.TACTICS.map(function (x) {
      var on = activeTactics.indexOf(x.id) >= 0;
      return '<section class="tacticalRule' + (on ? ' active' : '') + '"><b>' + esc(nm(x)) + ' · ' + esc(t(on ? 'party.tacticOn' : 'party.tacticOff')) + '</b><div class="small">' + x.roles.map(function (r) { return esc(nm(D.ROLES[r])); }).join(' + ') + '</div><p class="small">' + esc(L.lang() === 'en' ? x.descEn : x.desc) + '</p></section>';
    }).join('') + '</div>';
    return s + '</details>';
  }
  // folds the player opened stay open while the sheet redraws itself
  var kept = {};
  function rememberFolds(body) { if (!body || !body.querySelectorAll) return; Array.prototype.forEach.call(body.querySelectorAll('details[data-keep]'), function (x) { kept[x.getAttribute('data-keep')] = x.open; }); }
  function planTarget(){
    return G.b.mode==='farm' ? (G.stuck||G.retryN||Math.min(IA.maxFloor(d),Math.max(1,d.cur))) : 0;
  }
  function planHTML() {
    if(!planTarget())return '';
    var en=L.lang()==='en', title=en?'Try your formation against the next stage':'다음 전투, 진형 미리 비교';
    var out='<div class="card formationPlan"><h3>'+title+'</h3><details data-keep="planNote"'+(kept.planNote?' open':'')+'><summary>'+esc(t('flow.planNote'))+'</summary><p class="small soft">'+(en?'Same companions, different front line. One fixed-seed sample, up to 60 combat seconds; no rewards or save changes. A preview is not a victory guarantee.':'동료는 그대로, 앞줄만 바꿔 비교해요. 같은 조건의 고정 시드 표본으로 최대 60초만 계산하며 보상과 저장은 바뀌지 않아요. 실제 결과는 다를 수 있어요.')+'</p></details><button class="ghost wide" data-act="planCompare">'+(en?'Compare front-line choices':'앞줄 선택 비교하기')+'</button>';
    if(planPreview){out+='<p class="small">'+(en?'Stage ':'스테이지 ')+IA.stageCode(planPreview.n)+' · '+(en?'Permanent growth ':'영구 성장 ')+'×'+L.combatFmt(IA.globalMul(d))+'</p><div role="status">';planPreview.rows.forEach(function(row,i){
      var outcome=row.result==='clear'?(en?'Cleared':'돌파'):row.result==='wipe'?(en?'Defeated':'패배'):(en?'Still fighting at the limit':'시간 안에 결론 안 남');
      out+='<section class="planRow"><b>'+esc(row.party.map(function(id){return nm(H(id));}).join(' → '))+'</b><p class="small">'+outcome+' · '+row.seconds+'s · '+(en?'Team HP ':'팀 체력 ')+row.hp+'%</p>'+(i?'<button class="ghost" data-act="planApply" data-id="'+i+'">'+(en?'Use this order':'이 순서로 배치')+'</button>':'<span class="small">'+(en?'Current order':'현재 순서')+'</span>')+'</section>';
    });out+='</div>';}
    return out+'</div>';
  }
  function nextMeetLine() {
    var n = null; D.HEROES.forEach(function (h) { if (!n && !d.heroes[h.id]) n = h; });
    return n ? t('party.next', { how: L.meetText(n) }) : t('party.all');
  }

  function kitCompare(id,it){var v=root.IADecisions.gear(d,id,it);if(!v)return '';var fields=['hp','atk','def','spd','crit','heal','skillDmg'],lines=[];
    fields.forEach(function(k){var a=v.before[k],b=v.after[k];if(a===b)return;var pct=k==='crit'||k==='heal'||k==='skillDmg',format=function(x){return pct?Math.round(x*1000)/10+'%':k==='spd'?x.toFixed(2):fmt(x);};
      lines.push(t('decision.'+k)+': '+format(a)+' → '+format(b));});
    return '<span class="kitComparison">'+esc(lines.join(' · ')||t('decision.sameStats'))+'</span>';
  }
  function growthChoices(){var rows=root.IADecisions.nextLevels(d);return '<details class="card growthChoices" data-growth-choices data-keep="growthChoices"'+(kept.growthChoices?' open':'')+'><summary>'+esc(t('decision.title'))+'</summary><p class="small">'+esc(t('decision.note'))+'</p>'+rows.map(function(r){return '<button class="slot" data-act="hero" data-id="'+r.id+'"><span><b>'+esc(nm(H(r.id)))+' · Lv '+r.level+' → '+r.target+'</b><span class="small">'+esc(t('decision.cost',{n:fmt(r.cost)}))+' · '+esc(r.capped?t('decision.capped'):r.affordable?t('decision.ready'):t('decision.missing',{n:fmt(r.missing)}))+'</span><span class="small">'+esc(t('stat.hp'))+' '+fmt(r.before.hp)+' → '+fmt(r.after.hp)+' · '+esc(t('stat.atk'))+' '+fmt(r.before.atk)+' → '+fmt(r.after.atk)+'</span></span></button><button class="ghost wide" data-act="milestone" data-id="'+r.id+'" data-target="'+r.target+'" data-cost="'+r.cost+'"'+(r.affordable?'':' disabled')+'>'+esc(t('decision.grow',{n:r.target}))+'</button>';}).join('')+'<p class="small">'+esc(t('decision.notBattle'))+'</p></details>';}
  function bagOption(value, label, selected) {
    return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  function bagControls(ids, selected) {
    var filters = ['all', 'w', 'a', 'c'].map(function (slot) {
      return '<button class="ghost" data-act="bagFilter" data-slot="' + slot + '" aria-pressed="' + (slot === bagSlot) + '">' +
        esc(slot === 'all' ? t('bag.allSlots') : nm(D.SLOTS[slot])) + '</button>';
    }).join('');
    return '<div class="bagTools' + (d.inv.length > 6 || bagSlot !== 'all' || bagOrder !== 'effect' ? '' : ' few') + '"><div class="bagFilters" role="group" aria-label="' + esc(t('bag.filterBy')) + '">' + filters + '</div>' +
      '<div class="bagSorts"><label for="bagSort">' + esc(t('bag.sortBy')) + '<select id="bagSort">' +
      bagOption('effect', t('bag.byEffect'), bagOrder) + bagOption('rarity', t('bag.byRarity'), bagOrder) + '</select></label>' +
      '<label for="bagCompanion">' + esc(t('bag.companion')) + '<select id="bagCompanion"' +
      (bagOrder === 'rarity' || bagSlot === 'w' || !ids.length ? ' disabled' : '') + '>' +
      ids.map(function (id) { return bagOption(id, nm(H(id)), selected); }).join('') + '</select></label></div></div>';
  }
  function bagSortValue(it, role) { var v = it.s === 'w' ? +it.v : IA.itemScore(it, role); return isNaN(v) ? 0 : v; }
  // a small picture of a piece of gear: the shape says what it is, the metal what it is made of, the tile how rare it is
  var GEAR_METAL = [['#c98d52', '#7a4a26'], ['#f0a070', '#9a4c2c'], ['#b9e6d2', '#4f8f86'], ['#e4f2ff', '#7fa9d6'], ['#f4f6fa', '#8d99ab'], ['#bfe6ff', '#4d7fb8'], ['#fff2a8', '#c79a34'], ['#ffb9a8', '#d05c5c'], ['#ffd27a', '#d07a2c'], ['#d8ff9a', '#5fa24a'], ['#ffffff', '#a9b8e0'], ['#ffe9c4', '#ff9d6c']];
  var CHARM_STONE = { crit: '#ff7f6e', haste: '#7fd8ff', heal: '#ff9fc4', hpPct: '#9be08b', gold: '#ffd55c' };
  function gearPic(it) {
    var m = GEAR_METAL[Math.max(0, Math.min(GEAR_METAL.length - 1, Math.floor((it.l - 1) / 10)))], a = m[0], b = m[1], art;
    if (it.s === 'w') art = '<path d="M25.500 3.500l3 3-14 15.500-4-4z" fill="' + a + '" stroke="' + b + '" stroke-width="1.300" stroke-linejoin="round"/><path d="M27 5.500L12.700 20.200" stroke="#fff" stroke-opacity=".7" stroke-width="1.200"/><path d="M7.500 15.500l9 9" stroke="#e9c06a" stroke-width="3.200" stroke-linecap="round"/><path d="M11 21l-5.200 5.200" stroke="#6b4527" stroke-width="3.400" stroke-linecap="round"/><circle cx="5.600" cy="26.400" r="2.200" fill="#e9c06a"/>';
    else if (it.s === 'a') art = '<path d="M10.500 4.500c1.200 2.300 3 3.400 5.500 3.400s4.300-1.100 5.500-3.400l6.300 3.200-1.900 6.600-2.900-.8v13.500c-4.600 1.700-9.400 1.700-14 0V13.500l-2.900.8-1.900-6.600z" fill="' + a + '" stroke="' + b + '" stroke-width="1.400" stroke-linejoin="round"/><path d="M16 8.500v18.800M9.500 19.500c4.300 1.500 8.700 1.500 13 0" stroke="' + b + '" stroke-width="1.300" fill="none"/><path d="M12 11.500v5.500" stroke="#fff" stroke-opacity=".65" stroke-width="1.600" stroke-linecap="round"/>';
    else art = '<path d="M9 3.500c0 6.500 2.800 9.300 7 10.300 4.200-1 7-3.800 7-10.300" fill="none" stroke="' + b + '" stroke-width="2"/><path d="M16 11.500l8 7.200-8 10.300-8-10.300z" fill="' + (CHARM_STONE[it.k] || a) + '" stroke="' + b + '" stroke-width="1.500" stroke-linejoin="round"/><path d="M8 18.700h16M16 11.500l-3 7.200 3 10.300 3-10.300z" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><circle cx="16" cy="11.200" r="2.300" fill="' + a + '" stroke="' + b + '" stroke-width="1.100"/>';
    return '<span class="gem" style="--rare:' + D.RARITY[it.r].c + '" aria-hidden="true"><svg viewBox="0 0 32 32">' + art + '</svg></span>';
  }
  function bagHTML() {
    var s = '<h3>' + esc(t('bag.title', { n: d.inv.length, m: IA.invCap(d) })) + '</h3>';
    if (gearOffer) return s + gearFitHTML(gearOffer, true);
    if (gearReceipt) s += gearFitHTML(gearReceipt, false);
    if(gearLootNotes.length)s+='<div class="card small" role="status" data-loot-receipts>'+gearLootNotes.map(esc).join('<br>')+'</div>';
    var equipped = d.order.some(function(id) { var h = d.heroes[id]; return h && h.g && ['w','a','c'].some(function(slot) { return !!h.g[slot]; }); });
    if (!d.inv.length && !equipped) return s + '<div class="card bagEmpty" role="status"><b>' + esc(t('bag.empty')) + '</b><p class="small">' + esc(t('flow.firstGear')) + '</p><button class="ghost wide" data-act="open" data-sheet="map">' + esc(t('flow.seeRoute')) + '</button></div>';
    s += '<div class="row"><button class="ghost" data-act="autoEquip">' + esc(t('bag.auto')) + '</button><button class="ghost" data-act="sellSpare">' + esc(t('bag.sellSpare')) + '</button></div>';
    var ids = IA.party(d), selected = ids.indexOf(bagCompanion) >= 0 ? bagCompanion : ids[0], role = selected ? H(selected).role : 'tank';
    s += bagControls(ids, selected);
    if (!d.inv.length) return s + '<div class="card small">' + esc(t('flow.equippedOnly')) + '</div>';
    var groups = { w: [], a: [], c: [] };
    d.inv.forEach(function (it, i) { if (groups[it.s] && (bagSlot === 'all' || it.s === bagSlot)) groups[it.s].push({ it: it, i: i, value: bagSortValue(it, role) }); });
    var count = groups.w.length + groups.a.length + groups.c.length;
    if (!count) return s + '<div class="card small" role="status">' + esc(t('bag.filterEmpty')) + '</div>';
    var limit = bagSlot === 'all' ? 66 : 200;
    var pages = Math.ceil(Math.max(groups.w.length, groups.a.length, groups.c.length) / limit);
    bagPage = Math.max(0, Math.min(bagPage, pages - 1));
    if (pages > 1) s += '<nav class="bagPages" aria-label="' + esc(t('bag.pages')) + '"><button class="ghost" data-act="bagPage" data-step="-1"' +
      (bagPage === 0 ? ' disabled' : '') + '>' + esc(t('bag.prevPage')) + '</button><span aria-live="polite">' +
      (bagPage + 1) + ' / ' + pages + '</span><button class="ghost" data-act="bagPage" data-step="1"' +
      (bagPage + 1 >= pages ? ' disabled' : '') + '>' + esc(t('bag.nextPage')) + '</button></nav>';
    ['w', 'a', 'c'].forEach(function (slot) {
      var group = groups[slot]; if (group.length <= bagPage * limit) return;
      group.sort(function (a, b) {
        var rarer = b.it.r - a.it.r;
        if (bagOrder === 'rarity' && rarer) return rarer;
        if (a.value !== b.value) return a.value > b.value ? -1 : 1;
        return rarer || b.it.l - a.it.l || a.i - b.i;
      });
      var by = bagOrder === 'rarity' ? t('bag.rankRarity') : slot === 'w' ? t('bag.rankAttack') : t('bag.rankCompanion', { name: selected ? nm(H(selected)) : '' });
      s += '<section class="bagGroup" aria-label="' + esc(nm(D.SLOTS[slot])) + '" data-bag-group="' + slot + '"><h3>' + esc(nm(D.SLOTS[slot])) +
        '<span class="small">' + esc(by) + '</span></h3><div class="card">';
      var list = group.slice(bagPage * limit, (bagPage + 1) * limit);
      s += list.map(function (row) { return bagItemHTML(row.it, ids); }).join('') + '</div></section>';
    });
    return s + '<details class="card bagHelp" data-keep="bagHelp"' + (kept.bagHelp ? ' open' : '') + '><summary>' + esc(t('bag.help')) + '</summary><p class="small" data-gear-rule>' + esc(t('decision.gearRule')) + '</p><p class="small bagRarityHelp" data-bag-rarity-help>' + esc(t('bag.rarityHelp', { max: nm(D.RARITY[D.RARITY.length - 1]) })) + '</p><p class="small soft">' + esc(t('bag.note')) + '</p></details>';
  }
  function bagItemHTML(it, ids) {
    var who = null, gainBy = 0;
    ids.forEach(function (id) { var role = H(id).role, dlt = IA.itemScore(it, role) - IA.itemScore(d.heroes[id].g[it.s], role); if (dlt > gainBy) { gainBy = dlt; who = id; } });
    var v = IA.salvageValue(it);
    return '<div class="item" data-gear-row="' + esc(it.id) + '">' + gearPic(it) + '<div class="info"><div class="nm" style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</div>' +
      '<div class="small">' + esc(L.itemLine(it)) + ' · ' + esc(t('bag.fromStage', { s: IA.stageCode(it.l) })) + (who ? ' <span class="up" aria-label="' + esc(t('bag.better', { name: nm(H(who)) })) + '">▲</span>' : '') + '</div></div>' +
      (who ? '<button class="btn" data-act="equipBest" data-id="' + who + '" data-item="' + it.id + '">' + esc(t('bag.equip')) + '<small>' + esc(t('bag.wear', { name: nm(H(who)) })) + '</small></button>' : '') + '<button class="btn soft' + (who ? ' more' : '') + '" data-act="equipPick" data-item="' + it.id + '"' + (who ? ' aria-label="' + esc(t('bag.other')) + '" title="' + esc(t('bag.other')) + '">⋯' : '>' + esc(t('bag.equip'))) + '</button><button class="btn soft" data-act="sell" data-item="' + it.id + '">' + esc(t('bag.sell')) + '<small>' + fmt(v.gold) + (v.embers ? ' · ' + esc(t('word.ember')) + ' ' + v.embers : '') + '</small></button></div>';
  }

  function gearFitHTML(info, isOffer) {
    var head = t(isOffer ? 'bag.weaponsPreview' : 'bag.weaponsDone');
    var title = '<b>' + esc(head) + '</b><p>' + esc(t('bag.teamPower', { a: fmt(info.before), b: fmt(info.after) })) + '</p>';
    function name(it) { return it ? L.itemName(it) + ' · ' + L.itemLine(it) : t('pick.none'); }
    var lines = info.rows.map(function (row) {
      return '<li><b>' + esc(nm(H(row.hero))) + '</b>' + (row.down ? ' <span class="small">(' + esc(t('bag.weaker')) + ')</span>' : '') +
        '<br><span>' + esc(name(row.from) + ' → ' + name(row.to)) + '</span>' +
        '<br><span class="small">' + esc(row.owner ? t('bag.fromHero', { name: nm(H(row.owner)) }) : t('bag.fromBag')) + '</span></li>';
    }).join('');
    return '<div class="card gearFit" ' + (isOffer ? 'data-gear-preview tabindex="-1"' : 'data-gear-receipt role="status"') + '>' + title +
      '<ul>' + lines + '</ul><p class="small">' + esc(t('bag.noLoss')) + '</p>' + (isOffer ?
        (info.confirm ? '<p class="small">' + esc(t('bag.tradeoff')) + '</p>' : '') + '<div class="row"><button class="btn" data-act="autoEquipConfirm">' +
        esc(t('bag.confirmFit')) + '</button><button class="ghost" data-act="autoEquipCancel">' + esc(t('bag.cancelFit')) + '</button></div>' : '') + '</div>';
  }
  function focusGear(id) {
    var el = $('sheetBody').querySelector(id); if (el && el.focus) el.focus();
  }
  function sameWeaponFit(a, b) {
    return a && b && a.rows.length === b.rows.length && a.rows.every(function (x, i) {
      var y = b.rows[i]; return x.hero === y.hero && x.from === y.from && x.to === y.to && x.owner === y.owner && x.down === y.down;
    });
  }
  function canRegroup(){return G.b.mode==='farm'&&G.b.n>1&&G.b.phase==='fight'&&G.b.time>=30;}
  function regroupHTML(floor, away) {
    if (!floor || floor !== G.b.n || G.b.mode !== 'farm') return '';
    return '<div class="card"><p class="small">' + esc(t(away ? 'regroup.away' : 'regroup.live', { s: IA.stageCode(floor) })) +
      '</p><button class="ghost wide" data-act="regroup" data-n="' + floor + '" data-att="' + d.att + '">' +
      esc(t('regroup.back', { s: IA.stageCode(floor - 1) })) + '</button></div>';
  }
  function mapHTML() {
    var s = '', key = today(), plan = IA.dailyPlan(key, d), rec = d.daily[key];
    var next = Math.min(IA.maxFloor(d), (d.runBest | 0) + 1), lead = expeditionLead();
    s += '<div class="card routeNow"><b>' + esc(t(G.b.mode === 'daily' ? 'flow.routeResume' : 'flow.routeNow', { s: IA.stageCode(G.b.n), n: IA.stageCode(next) })) + '</b><p class="small">' + esc(lead.text) + '</p><p class="small soft">' + esc(t('flow.nextBoss', { n: IA.stageCode(Math.ceil(next / 10) * 10) })) + '</p></div>';
    if (canRegroup()) s += regroupHTML(G.b.n, false);
    s += '<div class="row"><button class="ghost autoGlow' + (d.auto ? ' on' : '') + '" data-act="auto">' + esc(t(d.auto ? 'map.autoOn' : 'map.autoOff')) + '</button></div>';
    s += '<details class="card routeEvents" data-map-key="events"' + (G.b.mode === 'daily' ? ' open' : '') + '><summary>' + esc(t('flow.events')) + '</summary>';
    s += '<h3>' + esc(t('map.daily')) + '<span class="small">' + esc(t('map.dailyNote')) + '</span></h3><div class="card"><div class="reg"><div><b>' + esc(nm(D.REGIONS[plan.ri])) + ' · ' + esc(nm(plan.rule)) + '</b><div class="small">' + esc(L.desc(plan.rule)) + ' · ' + esc(t('map.dailyLen')) + '</div>' +
      '<div class="small">' + esc(rec && rec.done ? t('map.dailyDone') : t('map.dailyPrize') + (rec ? ' · ' + t('map.dailyReached', { n: rec.best }) : '')) + '</div></div>' +
      '<button class="btn" data-act="daily">' + esc(t(G.b.mode === 'daily' ? 'map.dailyIn' : 'map.dailyGo')) + '</button></div></div>';
    s += weekCard() + seasonCard() + '</details>';
    s += '<h3>' + esc(t('map.regions')) + '<span class="small">' + esc(t('map.tapStage')) + '</span></h3><p class="small soft">' + esc(t(IA.canReturn(d) ? 'map.wall' : 'map.train')) + '</p>';
    var rb = d.runBest | 0, top = Math.min(D.ORDER.length - 1, Math.floor(rb / 10));
    for (var oi = 0; oi <= top; oi++) {
      var ri = IA.regionIndex(D.ORDER[oi]), reg = D.REGIONS[ri], start = oi * 10 + 1, cleared = Math.max(0, Math.min(10, rb - oi * 10));
      var se0 = seasonNow(), tags = (IA.isNight(d, IA.place(start)) ? ' <span class="tag night">' + esc(t('map.night')) + '</span>' : '') + (se0.oi === oi ? ' <span class="tag season">' + esc(nm(D.SEASONS[se0.kind])) + '</span>' : '');
      s += '<div class="card"><div class="reg"><b>' + (oi + 1) + '. ' + esc(nm(reg)) + tags + '</b><span class="small">' + cleared + '/10</span></div>' + floorsHTML(start, rb);
      s += bondsHTML(reg.id, ri) + '</div>';
    }
    s += expeditionHTML(rb);
    if (rb >= IA.STAGES) {
      var pi = IA.regionIndex(D.ENDLESS), ps = Math.max(IA.STAGES + 1, Math.floor((rb - IA.STAGES) / 10) * 10 + IA.STAGES + 1);
      s += '<div class="card"><div class="reg"><b>★ ' + esc(nm(D.REGIONS[pi])) + '</b><span class="small">' + esc(t('map.far', { n: fmt(Math.max(0, d.best - IA.STAGES)) })) + '</span></div>' + floorsHTML(ps, rb) + '</div>';
    } else if (rb < IA.BASE_STAGES) {
      var nx = top + 1 < D.ORDER.length ? nm(D.REGIONS[IA.regionIndex(D.ORDER[top + 1])]) : nm(D.EXPEDITIONS[0]);
      s += '<p class="small">' + esc(t('map.nextRegion', { name: nx })) + '</p>';
    }
    if (d.best > rb) s += '<p class="small soft">' + esc(t('map.allTime', { s: IA.stageCode(d.best) })) + '</p>';
    s += lootCodexHTML();
    return s;
  }
  function expeditionHTML(rb) {
    var s = '<details class="routeLong" data-map-key="long-route"' + (rb >= IA.BASE_STAGES ? ' open' : '') + '><summary>' + esc(t('route.title')) + '</summary><p class="small">' + esc(t('route.note')) + '</p>';
    s += '<div class="card"><b>' + esc(t(rb < IA.BASE_STAGES ? 'flow.routeLocked' : d.best >= IA.STAGES ? 'route.complete' : 'route.goal', { n: Math.min(IA.STAGES, Math.max(101, rb + 1)) })) + '</b><div class="small">' + esc(t('route.record', { n: fmt(Math.min(d.best, IA.STAGES)) })) + '</div></div>';
    D.EXPEDITIONS.forEach(function (r) {
      var open = rb + 1 >= r.start, cur = Math.max(r.start, Math.min(r.end, rb + 1));
      s += '<details class="card expedition" data-map-key="zone-' + r.id + '"' + (open && rb < r.end ? ' open' : '') + '><summary><b>' + esc(nm(r)) + '</b> ' + r.start + '–' + r.end + ' · ' + Math.max(0, Math.min(100, rb - r.start + 1)) + '/100' + (open ? '' : ' · ' + esc(t('route.locked'))) + '</summary><p class="small">' + esc(L.desc(r)) + '</p>';
      s += '<p class="small">' + esc(t('route.guardian', { name: nm(D.MOBS[r.end === IA.STAGES ? 'flamekeeper' : r.boss]), n: r.end })) + '</p>';
      if (open) {
        // Ten independently expandable sectors keep all replayable floors reachable without a giant mobile grid.
        for (var start = r.start; start <= r.end && start <= rb + 1; start += 10) {
          s += '<details data-map-key="sector-' + start + '"' + (cur >= start && cur < start + 10 ? ' open' : '') + '><summary>' + start + '–' + (start + 9) + '</summary>' + floorsHTML(start, rb) + '</details>';
        }
      }
      s += '</details>';
    });
    return s + '</details>';
  }
  function lootCodexHTML() {
    var n = G.b.n, rates = IA.rarityChances(n, d.camp.luck, 0), s = '<details class="card lootCodex" data-map-key="loot"><summary>' + esc(t('loot.title')) + '</summary><p class="small">' + esc(t('loot.note', { n: n })) + '</p>';
    D.RARITY.forEach(function (r, i) {
      var salvage = IA.salvageValue({ l: n, r: i });
      s += '<p class="small"><b style="color:' + r.c + '">' + esc(nm(r)) + '</b> · ' + (rates[i] * 100).toFixed(3) + '% · ×' + r.m + (r.at ? ' · ' + esc(t('loot.unlock', { n: r.at })) : '') + ' · ' + esc(t('loot.salvage', { n: salvage.embers })) + '</p>';
    });
    return s + '<p class="small soft">' + esc(t('loot.caps')) + '</p></details>';
  }
  function weekCard() {
    var w = weekNow().rule;
    return '<h3>' + esc(t('week.title')) + '<span class="small">' + esc(t('week.left', { n: weekLeft() })) + '</span></h3><div class="card week"><b>' + esc(nm(w)) + '</b><div class="small">' + esc(L.desc(w)) + '</div></div>';
  }
  function seasonCard() {
    var se = seasonNow(), lk = seasonLook(), st = IA.seasonStage(se), got = d.badges && d.badges[se.key];
    return '<h3>' + esc(t('season.title')) + '<span class="small">' + esc(lk.name) + '</span></h3><div class="card season s-' + lk.kind + '"><div class="reg"><div><b>' + esc(regName(se.ri)) + '</b>' +
      '<div class="small">' + esc(t('season.line', { region: regName(se.ri), mob: nm(D.MOBS[se.mob]), boss: nm(D.MOBS[se.boss]) })) + '</div>' +
      '<div class="small' + (got ? ' up' : '') + '">' + esc(got ? '✓ ' + t('season.got', { season: lk.name }) : t('season.goal', { s: IA.stageCode(st), season: lk.name })) + '</div></div>' +
      '<button class="btn" data-act="floor" data-n="' + st + '"' + (st > IA.maxFloor(d) ? ' disabled' : '') + '>' + esc(t('season.at', { s: IA.stageCode(st) })) + '</button></div></div>';
  }
  function floorsHTML(start, rb) {
    var s = '<div class="floors">';
    for (var n = start; n < start + 10; n++) {
      var p = IA.place(n), cls = (n <= rb ? 'done ' : '') + (n === G.b.n && G.b.mode === 'farm' ? 'cur ' : '') + (p.boss ? 'boss' : '');
      s += '<button class="' + cls + '" data-act="floor" data-n="' + n + '" aria-label="' + esc(L.floorName(n)) + '"' + (n > rb + 1 ? ' disabled' : '') + ' title="' + esc(L.floorName(n)) + '">' + (p.boss ? '♛' : (p.expedition ? n : p.f)) + '</button>';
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

  // CrazyGames: an optional double-gold boost for a short ad, on this sheet only (never on the battle screen)
  function cgBoostCard() {
    var left = boostLeft();
    if (left > 0) return '<div class="card reg cgBoost"><div><b>' + esc(t('cg.boostTitle')) + '</b><div class="small up" id="cgBoostCardT" role="timer">' + esc(t('cg.boostOn', { t: mmss(left) })) + '</div></div></div>';
    if (!boostsLeftToday()) return '<div class="card reg cgBoost"><div><b>' + esc(t('cg.boostTitle')) + '</b><div class="small">' + esc(t('cg.boostDone', { n: CG_BOOST_DAY })) + '</div></div></div>';
    if (!canAdOffer('boost')) return '';
    return '<div class="card reg cgBoost"><div><b>' + esc(t('cg.boostTitle')) + '</b><div class="small">' + esc(t('cg.boostLine', { m: CG_BOOST_MIN })) + ' · ' + esc(t('cg.boostLeft', { n: boostsLeftToday() })) + '</div></div>' +
      '<button class="btn cgAd" data-act="cgBoost">' + CGM.AD_ICON + esc(t('cg.boostBtn')) + '<small>' + esc(t('cg.adPlays')) + '</small></button></div>';
  }
  function campHTML() {
    var s = '<h3>' + esc(t('camp.title')) + '<span class="small">' + esc(t('word.ember')) + ' ' + fmt(d.embers) + '</span></h3>';
    s += drillEntry() + campPicture();
    s += '<p class="small">' + esc(t('camp.note')) + '</p>';
    if (CGM) s += cgBoostCard();
    D.CAMP.forEach(function (c) {
      var l = d.camp[c.id] | 0, cost = IA.campCost(d, c.id), five = !c.feature && (l + 1) % 5 === 0;
      s += '<div class="card reg"><div><b>' + esc(nm(c)) + '</b> <span class="small">' + (c.feature ? (l ? esc(t('camp.have')) : '') : 'Lv ' + fmt(l)) + '</span>' +
        '<div class="small">' + (cost && !c.feature ? L.campNow(c.id, l).map(esc).join(' → ') : esc(L.campDesc(c.id, l))) + '</div>' +
        (five ? '<div class="small up">' + esc(t('camp.five')) + '</div>' : '') + '</div>' +
        (cost ? '<button class="btn" data-act="camp" data-id="' + c.id + '" data-ember="' + cost + '">' + esc(t('camp.up')) + '<small>' + esc(t('word.ember')) + ' ' + fmt(cost) + '</small></button>' : '<span class="small">' + esc(t('camp.done')) + '</span>') + '</div>';
    });
    return s;
  }

  // 2.5: the camp picture grows with the days played, the camp upgrades and the friends met
  // with 3D the camp page shows the real camp of the title picture, grown as far as this company has grown it
  function camp3() { return !!(root.IA3 && root.IA3.on && IAR.title); }
  function campPicture() {
    var L = IA.campLook(d), nx = IA.campNext(d);
    return '<div class="card campPic">' + (camp3() ? '<div class="campView"><canvas id="campCv" class="campCv" role="img" aria-label="' + esc(t('camp.lv', { n: fmt(L.lv) })) + '"></canvas></div>' : campSVG(L)) + '<div class="campCap"><b>' + esc(t('camp.lv', { n: fmt(L.lv) })) + '</b> <span class="small">' + esc(t('camp.days', { n: fmt(L.days) })) + '</span></div>' +
      '<div class="small up">' + esc(t('camp.next.' + nx.k, { n: nx.n })) + '</div><div class="small soft">' + esc(t('camp.grow')) + '</div></div>';
  }
  function campSVG(L) {
    var o = '<svg class="campSvg" viewBox="0 0 320 150" role="img" aria-label="' + esc(t('camp.lv', { n: fmt(L.lv) })) + '">';
    o += '<defs><linearGradient id="cpSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22305a"/><stop offset="1" stop-color="#5a4a7a"/></linearGradient>' +
      '<radialGradient id="cpGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient></defs>';
    o += '<rect width="320" height="150" rx="12" fill="url(#cpSky)"/>';
    var ST = [[24, 14], [70, 26], [118, 10], [205, 20], [252, 12], [298, 30], [160, 30], [40, 44]];
    ST.forEach(function (p, i) { o += '<circle class="tw" style="animation-delay:' + (i * 0.4).toFixed(1) + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="1.3" fill="#fff6d0"/>'; });
    o += '<circle cx="268" cy="30" r="11" fill="#fff1c2"/><circle cx="273" cy="27" r="10" fill="url(#cpSky)"/>';
    o += '<path d="M0 96 Q60 78 120 92 T240 88 T320 94 V150 H0Z" fill="#2f4a3a"/><path d="M0 112 Q80 100 160 108 T320 106 V150 H0Z" fill="#3e6a48"/>';
    var TX = [26, 296, 52, 272, 8], th = 30 * L.treeH;
    for (var i = 0; i < L.trees; i++) { var x = TX[i], y = 104 - (i % 2) * 4; o += '<rect x="' + (x - 2) + '" y="' + (y - 8) + '" width="4" height="10" fill="#6a4a2a"/><path d="M' + x + ' ' + (y - 8 - th).toFixed(1) + ' L' + (x - 12) + ' ' + (y - 6) + ' L' + (x + 12) + ' ' + (y - 6) + 'Z" fill="#2e6b3e"/><path d="M' + x + ' ' + (y - 14 - th * 0.7).toFixed(1) + ' L' + (x - 9) + ' ' + (y - 16) + ' L' + (x + 9) + ' ' + (y - 16) + 'Z" fill="#3b8250"/>'; }
    var TN = [[112, 100, '#d9844a'], [208, 100, '#5a8fd0'], [82, 106, '#9a5fd0'], [238, 106, '#4fa35a'], [140, 92, '#e0b84a']];
    for (i = 0; i < L.tents; i++) { var tn = TN[i]; o += '<path d="M' + tn[0] + ' ' + (tn[1] - 26) + ' L' + (tn[0] - 20) + ' ' + tn[1] + ' L' + (tn[0] + 20) + ' ' + tn[1] + 'Z" fill="' + tn[2] + '"/><path d="M' + tn[0] + ' ' + (tn[1] - 26) + ' L' + (tn[0] - 5) + ' ' + tn[1] + ' L' + (tn[0] + 5) + ' ' + tn[1] + 'Z" fill="rgba(0,0,0,.28)"/>'; }
    if (L.lanterns) {
      o += '<path d="M60 60 Q160 ' + (78 + L.lanterns) + ' 260 60" stroke="#3a2c28" stroke-width="1.2" fill="none"/><rect x="58" y="58" width="3" height="50" fill="#6a4a2a"/><rect x="259" y="58" width="3" height="50" fill="#6a4a2a"/>';
      for (i = 0; i < L.lanterns; i++) { var lx = 60 + 200 * (i + 1) / (L.lanterns + 1), ly = 60 + (78 + L.lanterns - 60) * 2 * ((lx - 60) / 200) * (1 - (lx - 60) / 200) + 4; o += '<circle class="tw" style="animation-delay:' + (i * 0.3).toFixed(1) + 's" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="3.2" fill="' + ['#ffcf6a', '#ff8fb0', '#8fe3ff'][i % 3] + '"/>'; }
    }
    for (i = 0; i < L.flags; i++) o += (i === 0 ? '<rect x="176" y="58" width="2" height="40" fill="#5a3a22"/>' : '') + '<path d="M178 ' + (60 + i * 7) + ' l12 3 l-12 3z" fill="' + ['#e2553f', '#f2b134', '#4fa35a', '#3f7fd0', '#9a5fd0'][i] + '"/>';
    var fr = 8 + 2.5 * L.fire;
    o += '<circle cx="160" cy="118" r="' + (fr * 3).toFixed(1) + '" fill="url(#cpGlow)"/><rect x="146" y="120" width="28" height="5" rx="2" fill="#6a4220" transform="rotate(-12 160 122)"/><rect x="146" y="120" width="28" height="5" rx="2" fill="#7a4e28" transform="rotate(12 160 122)"/>';
    o += '<path class="flick" d="M160 ' + (120 - fr * 1.9).toFixed(1) + ' Q' + (160 + fr * 0.9).toFixed(1) + ' ' + (120 - fr * 0.6).toFixed(1) + ' 160 121 Q' + (160 - fr * 0.9).toFixed(1) + ' ' + (120 - fr * 0.6).toFixed(1) + ' 160 ' + (120 - fr * 1.9).toFixed(1) + 'Z" fill="#ff9a3a"/>';
    o += '<path class="flick" style="animation-delay:.2s" d="M160 ' + (120 - fr * 1.2).toFixed(1) + ' Q' + (160 + fr * 0.5).toFixed(1) + ' ' + (120 - fr * 0.3).toFixed(1) + ' 160 121 Q' + (160 - fr * 0.5).toFixed(1) + ' ' + (120 - fr * 0.3).toFixed(1) + ' 160 ' + (120 - fr * 1.2).toFixed(1) + 'Z" fill="#ffe08a"/>';
    if (L.cart) { o += '<rect x="250" y="112" width="40" height="16" rx="3" fill="#a9652f"/><circle cx="258" cy="130" r="6" fill="#4a3020"/><circle cx="282" cy="130" r="6" fill="#4a3020"/>'; for (i = 0; i < L.crates; i++) o += '<rect x="' + (254 + i * 9) + '" y="103" width="8" height="9" fill="#c98a4a" stroke="#7a4e28" stroke-width=".8"/>'; }
    for (i = 0; i < L.purse; i++) o += '<ellipse cx="' + (42 + i * 3) + '" cy="' + (130 - i * 3) + '" rx="9" ry="3" fill="#f2c13a" stroke="#b8862a" stroke-width=".6"/>';
    if (L.bench) o += '<rect x="196" y="126" width="26" height="4" rx="2" fill="#8a5a2a"/><rect x="199" y="130" width="3" height="6" fill="#6a4220"/><rect x="216" y="130" width="3" height="6" fill="#6a4220"/>';
    if (L.sign) o += '<rect x="96" y="124" width="2.5" height="14" fill="#6a4220"/><rect x="88" y="118" width="18" height="9" rx="1.5" fill="#c98a4a"/>';
    var FL = [[18, 136], [70, 140], [122, 138], [196, 142], [232, 136], [300, 140], [8, 124], [138, 146], [182, 136], [276, 146], [62, 126], [224, 124], [110, 146], [300, 126]];
    for (i = 0; i < L.flowers; i++) o += '<circle cx="' + FL[i][0] + '" cy="' + FL[i][1] + '" r="2.2" fill="' + ['#ff8fb0', '#ffe08a', '#bfe7ff', '#ffffff'][i % 4] + '"/><circle cx="' + FL[i][0] + '" cy="' + FL[i][1] + '" r=".9" fill="#f2b134"/>';
    return o + '</svg>';
  }

  function homeHTML() {
    var rb = d.runBest | 0, gain = IA.returnGain(d), now = IA.globalMul(d);
    var s = '<div class="homeArt">' + starSVG() + '</div>';
    s += '<p class="lead">' + esc(t('home.lead')) + '</p>';
    s += '<div class="card"><div class="stat"><div><span>' + esc(t('home.star')) + '</span> ' + fmt(d.star) + '</div><div><span>' + esc(t('home.bonus')) + '</span> ×' + fmtMul(now) + '</div>' +
      '<div><span>' + esc(t('home.returns')) + '</span> ' + fmt(d.returns) + '</div><div><span>' + esc(t('home.run')) + '</span> ' + esc(rb ? IA.stageCode(rb) : '-') + '</div></div></div>';
    if (now >= 1.01) s += '<p class="small permanentHelp">' + esc(t('hud.permanentHelp', { x: '×' + fmtMul(now) })) + '</p>';   // before the first growth it said the stats had risen ×1
    if (!gain) {
      s += '<div class="card"><b>' + esc(t('home.notYet', { s: IA.stageCode(IA.RETURN_AT) })) + '</b><div class="bar"><i style="width:' + Math.min(100, 100 * rb / IA.RETURN_AT) + '%"></i></div></div>';
      s += '<p class="small soft">' + esc(t('map.train')) + '</p>';
      return s;
    }
    var boost = IA.homeBoost(d), after = IA.globalMul(d, gain), road = Math.floor(Math.max(d.best | 0, rb) * 0.6), un = homeUnlocks();
    s += '<div class="card glow boostCard"><div class="boostX" data-home-projected>' + esc(tripMul(boost)) + '</div><b>' + esc(t('home.previewOnly')) + '</b><div class="small">' + esc(t('home.gain', { n: fmt(gain) })) + ' · ' + esc(t('home.bonusX', { a: fmtMul(now), b: fmtMul(after) })) + '</div>' +
      '<div class="small">' + esc(t('home.previewNote')) + '</div>' +
      (road >= 1 ? '<div class="small">' + esc(t('home.road', { s: IA.stageCode(road) })) + '</div>' : '') + (un ? '<div class="small up">' + esc(t('home.unlock', { what: un })) + '</div>' : '') + '</div>';
    if (IA.returnGain(d) < IA.returnPotential(d)) s += '<p class="small soft" data-home-balanced>' + esc(t('home.diminish')) + '</p>';
    s += '<ul class="tips"><li>' + esc(t('home.keep')) + '</li><li>' + esc(t('home.reset')) + '</li><li>' + esc(t('home.wall')) + '</li><li>' + esc(t('home.deeper')) + '</li></ul>';
    s += '<button class="big' + (homeArm ? ' warm' : '') + '" data-act="home">' + esc(t(homeArm ? 'home.sure' : 'home.go')) + '</button>';
    return s;
  }
  // what the next trip home opens: a region's night look (one per trip, ten in all) and the outfits
  function homeUnlocks() {
    var r = (d.returns | 0) + 1, out = [];
    if (r <= D.ORDER.length) out.push(t('home.night', { name: regName(IA.regionIndex(D.ORDER[r - 1])) }));
    D.OUTFITS.forEach(function (o) { if (o.need === r) out.push(t('home.fit', { name: nm(o) })); });
    return out.join(', ');
  }
  function starSVG() { return '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#4a3366"/><path d="M32 12l5.6 12.4 13.4 1.4-10 9 2.9 13.2L32 41.4 20.1 48l2.9-13.2-10-9 13.4-1.4z" fill="#ffd877"/></svg>'; }

  function codexHTML() {
    var s = '<h3>' + esc(t('codex.heroes')) + '<span class="small">' + IA.ownedCount(d) + '/' + D.HEROES.length + '</span></h3>' + collectHTML() + '<div class="grid4">';
    D.HEROES.forEach(function (h) {
      var own = !!d.heroes[h.id];
      s += '<button type="button" class="cx" data-act="' + (own ? 'hero' : 'meet') + '" data-id="' + h.id + '"><span class="pw"><canvas data-hero="' + h.id + '" width="108" height="108"' + (own ? '' : ' data-locked="1"') + '></canvas>' + (own ? starHTML(IA.starOf(d, h.id)) : '') + (own ? shinyMark(h.id) : '') + '</span>' + (own ? esc(nm(h)) : '?') + '</button>';
    });
    s += '</div><h3>' + esc(t('mix.title')) + '<span class="small">' + esc(t('mix.sub', { a: D.MIXES.filter(function (m) { return d.heroes[m.id]; }).length, b: D.MIXES.length })) + '</span></h3><div class="grid4">';
    D.MIXES.forEach(function (h) { var own = !!d.heroes[h.id]; s += '<button type="button" class="cx" data-act="' + (own ? 'hero' : 'meet') + '" data-id="' + h.id + '"><span class="pw"><canvas data-hero="' + h.id + '" width="108" height="108"' + (own ? '' : ' data-locked="1"') + '></canvas>' + (own ? starHTML(IA.starOf(d, h.id)) : '') + '</span>' + (own ? esc(nm(h)) : '?') + '</button>'; });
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
    var tops = (d.topLog || []).slice(-12).reverse();
    s += '<h3>' + esc(t('codex.tops')) + '</h3><div class="card">' + (tops.length ? tops.map(function (x) {
      return '<div class="ach done"><span>' + starHTML(x.st) + ' ' + esc(t('codex.topLine', { date: dateText(x.day), name: H(x.id) ? nm(H(x.id)) : '?', n: fmt(x.st) })) + '</span></div>';
    }).join('') : '<span class="small">' + esc(t('codex.topNone')) + '</span>') + '</div>';
    var bk = Object.keys(d.badges || {}).sort();
    s += '<h3>' + esc(t('season.badges')) + '<span class="small">' + bk.length + '</span></h3><div class="card badges">' + (bk.length ? bk.map(function (k) {
      var kind = k.split('-')[1], b = d.badges[k];
      return '<span class="badge s-' + kind + '"><b>' + esc(k.split('-')[0] + ' ' + nm(D.SEASONS[kind])) + '</b><span class="small">' + esc(regName(b.ri | 0)) + ' · ' + esc(dateText(b.day)) + '</span></span>';
    }).join('') : '<span class="small">' + esc(t('season.none')) + '</span>') + '</div>';
    s += '<p class="small">' + esc(t('codex.totals', { k: fmt(d.kills), b: fmt(d.bosses), a: L.dur(d.away || 0) })) + '</p>';
    return s;
  }

  // ---------------------------------------------------------------- overlays
  var OVS = ['ovSheet', 'ovAway', 'ovJoin', 'ovHero', 'ovPick', 'ovSettings', 'ovDone', 'ovDrill', 'ovTitle'];
  var overlayOrigin = null, closingOrigin = null, routes = [], announce = Object.create(null);
  function focusAt(el) { if (el && el.focus && !el.disabled) el.focus({preventScroll:true}); }
  function openerKey(el) {
    if (!el || !el.getAttribute || !el.getAttribute('data-act')) return null;
    return ['act','id','slot','item','sheet'].map(function (key) { return el.getAttribute('data-' + key); });
  }
  function rememberRoute(kind, el) {
    var dialog = open && $(open), scroller = dialog && dialog.querySelector && dialog.querySelector('.sheet');
    if (open === 'ovSheet' || open === 'ovHero' || open === 'ovJoin') routes.push({
      kind:kind, dialog:open, sheet:sheet, hero:heroOpen, join:joiningId, opener:openerKey(el), scroll:scroller ? scroller.scrollTop : 0
    });
  }
  function restoreKey(el, key) {
    if (!el || !key || !el.querySelectorAll) return;
    var nodes = el.querySelectorAll('[data-act]');
    for (var i = 0; i < nodes.length; i++) {
      var k = openerKey(nodes[i]);
      if (k && k.every(function (v,j) {
        return v === key[j] || (j === 0 && (v === 'forgeAdd' && key[j] === 'skillDrop' || v === 'skillDrop' && key[j] === 'forgeAdd'));
      })) { if (nodes[i].tabIndex >= 0 && !nodes[i].disabled) focusAt(nodes[i]); break; }
    }
  }
  function restoreOpener(route) {
    var el = $(route.dialog), scroller = el && el.querySelector && el.querySelector('.sheet');
    if (scroller) scroller.scrollTop = route.scroll;
    restoreKey(el,route.opener);
  }
  function routeBack(kind) {
    var route = routes[routes.length-1]; if (!route || route.kind !== kind) return false;
    routes.pop(); sheet = route.sheet; heroOpen = null;
    if (route.dialog === 'ovHero' && route.hero && d.heroes[route.hero]) showHero(route.hero);
    else if (route.dialog === 'ovJoin' && route.join === joiningId) show('ovJoin');
    else if (sheet) { renderSheet(); show('ovSheet'); }
    else { closeAll(); return true; }
    restoreOpener(route); return true;
  }
  function toastRegions() {
    ['playScene'].concat(OVS).forEach(function (id) {
      var parent = $(id); if (!parent || !parent.appendChild) return;
      var live = doc.createElement('span'); live.className = 'srAnnouncement'; live.setAttribute('role', 'status'); live.setAttribute('aria-atomic','true');
      parent.appendChild(live); announce[id] = live;
    });
  }
  function focusOverlay(id) {
    var el = $(id);
    if (!el || !el.querySelector) return;
    var main = {ovTitle:'#titleGo',ovAway:'button[data-act=openChest], [data-act=awayOk]',ovDone:'[data-act=doneOk]'};
    focusAt((main[id] && el.querySelector(main[id])) || el.querySelector('[data-act=close], [data-act=dismiss]'));
  }
  function show(id) {
    var before = open;
    if (id && id !== before) { clearTimeout(toastT); $('toast').classList.add('hidden'); }
    $('cheer').classList.toggle('dialogMuted', !!id);
    $('battleNotes').classList.toggle('dialogMuted',!!id);
    if (id && !before && !overlayOrigin) {
      overlayOrigin = closingOrigin || doc.activeElement; closingOrigin = null;
    }
    OVS.forEach(function (o) { var el = $(o); if (el) el.classList.toggle('on', o === id); }); open = id; if (ADS) ADS.setPlaying(!id);
    var underneath = doc.querySelectorAll ? doc.querySelectorAll('#app > :not(.overlay)') : [];
    for (var i = 0; i < underneath.length; i++) if ('inert' in underneath[i]) underneath[i].inert = !!id;
    var te = $('toast'), where = $(id || 'playScene');
    if (te) {
      if (where && where.appendChild && te.parentNode !== where) where.appendChild(te);
      te.classList.toggle('low', !!id && id !== 'ovTitle');
      placeLow(te);
      if (before !== id) {
        if (announce[before || 'playScene']) announce[before || 'playScene'].textContent = '';
        if (announce[id || 'playScene'] && !te.classList.contains('hidden')) announce[id || 'playScene'].textContent = te.textContent;
      }
    }
    if(before==='ovDrill'&&id!==before){drillRun=null;drillPaused=false;IAR.reset();IAR.init($('scene'));}
    if (before === 'ovTitle' && id !== 'ovTitle') IAR.reset();
    if (id && (id !== 'ovTitle' || d.started)) { if (id !== 'ovTitle') closeBtn(id); histOpen(); } else if (!id) histClose();
    if (id === 'ovTitle' || id === 'ovAway' || id === 'ovDone') resumeInfo();
    var dialog = id && $(id);
    if (dialog && dialog.querySelector && (id === 'ovJoin' || id === 'ovHero' || id === 'ovPick')) {
      var heading = dialog.querySelector('h2,h3');
      if (heading) {
        var headingId = heading.getAttribute('id') || id + 'Heading';
        heading.setAttribute('id', headingId); dialog.setAttribute('aria-labelledby', headingId);
      }
    }
    if (dialog && (before !== id || !doc.activeElement || (dialog.contains && !dialog.contains(doc.activeElement)))) focusOverlay(id);
    if (!id && before) {
      if (before==='ovJoin' && joiningId) { var joined=joiningId; joiningId=null; IAR.highlightHero(joined); $('trainReceipt').textContent=t('join.settled',{name:nm(H(joined)),n:IA.party(d).indexOf(joined)+1}); if(inParty(joined)) { $('trainReceipt').classList.remove('hidden'); clearTimeout(trainReceiptT); trainReceiptT=setTimeout(function(){$('trainReceipt').classList.add('hidden');},2600); } }
      var goBack = overlayOrigin; overlayOrigin = null;
      focusAt(goBack && goBack.isConnected && goBack !== doc.body ? goBack : $('btnMain'));
    }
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
    if (!open || (open === 'ovTitle' && !d.started)) return false;
    if (open === 'ovHero' || open === 'ovPick') back();
    else if ((open === 'ovSheet' && sheet === 'forge' && routeBack('forge')) ||
             (open === 'ovJoin' && routeBack('forgeReveal'))) return true;
    else if (open === 'ovAway') act('awayOk', null);
    else if (open === 'ovDone') { var ok = $('doneBody').querySelector ? $('doneBody').querySelector('[data-act="doneOk"]') : null; act('doneOk', ok); }
    else closeAll();
    return true;
  }
  // the back gesture closes the sheet instead of leaving the game
  function hasHistoryMark() { return root.history && root.history.state && root.history.state.ia === 1; }
  var hist = { on: !!hasHistoryMark(), settling: false };
  function histOpen() {
    if (hist.on || hist.settling || !root.history || !root.history.pushState) return;
    try {
      root.history.pushState({ ia: 1 }, ''); hist.on = !('state' in root.history) || !!hasHistoryMark();
    } catch (e) { }
  }
  function histClose() {
    if (!hist.on || hist.settling) return;
    root.setTimeout(function () {
      if (open || !hist.on || hist.settling) return;
      hist.on = false; hist.settling = true;
      try { root.history.back(); } catch (e) { hist.settling = false; hist.on = !!hasHistoryMark(); }
    }, 0);
  }
  function onPop() {
    var programmatic = hist.settling;
    hist.settling = false; hist.on = !!hasHistoryMark();
    // A fast reopen during Back waits for the active traversal instead of adding another entry underneath it.
    if (programmatic) {
      if (open && (open !== 'ovTitle' || d.started)) histOpen();
      return;
    }
    dismiss();
  }
  function closeAll() { if (open === 'ovSheet') { sheet = null; gearOffer = null; gearReceipt = null; } routes = []; heroOpen = null; show(null); nextOverlay(); if(!open&&pendingFieldNote){var note=pendingFieldNote;pendingFieldNote=null;toast(note.msg,note.ms);} }
  // closing the hero or pick sheet goes back to the menu sheet it came from
  function back() {
    if (open === 'ovPick') { pickCb = null; if (routeBack('pick')) return; }
    if (open === 'ovHero' && routeBack('hero')) return;
    if (sheet && (open === 'ovHero' || open === 'ovPick')) { heroOpen = null; renderSheet(); show('ovSheet'); }
    else closeAll();
  }
  function backToHero(id) { if (!routeBack('pick')) showHero(id); }
  function queueJoin(id) { if (joiningId !== id && joinQ.indexOf(id) < 0) joinQ.push(id); }
  function nextOverlay() { if (open) return; if (joinQ.length) showJoin(joinQ.shift()); else if (starQ.length) showStars(starQ.shift()); }

  // the chest that waits when the company comes back: tap to open, then everything pops out one by one
  var awayS = null;
  function showAway(s) {
    awayS = s; s.joined.forEach(function (id) { queueJoin(id); });
    var tops = (s.ups || []).filter(function (u) { return u.top; }); if (tops.length) starQ.push(tops);
    $('awayBody').innerHTML = '<h2 id="awayTitle">' + esc(t('away.title')) + '</h2><p class="small center">' + esc(t('away.time', { d: L.dur(s.secs) })) + '</p>' +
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
    rows.push({ html: '<span class="ico sword"></span>' + esc(t('away.kills')) + ' <b>' + fmt(s.kills) + '</b>' + (s.clears ? ' · ' + esc(t('away.clears', { n: fmt(s.clears) })) : '') });
    if (s.floors > 0) rows.push({ html: '<span class="ico flag"></span>' + esc(t('away.floors', { n: s.floors, s: IA.stageCode(Math.max(1, s.best)) })) });
    if (s.embers > 0) rows.push({ html: '<span class="ico emb"></span>' + esc(t('word.ember')) + ' <b>+' + fmt(s.embers) + '</b>' });
    var items = s.items.slice().sort(function (a, b) { return b.r - a.r || b.l - a.l; });
    items.slice(0, 5).forEach(function (it, i) {
      rows.push({ html: '' + gearPic(it) + '<span style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</span>', glow: i === 0 && it.r >= 2 });
    });
    if (items.length > 5) rows.push({ html: esc(t('away.moreItems', { n: items.length - 5 })) });
    if (s.sold.n) rows.push({ html: esc(t('away.sold', { n: fmt(s.sold.n), g: fmt(s.sold.gold) })) });
    if (s.slowSecs > 0) rows.push({ html: '<span class="small">' + esc(t('away.slow', { h: fmt(IA.capHours(d)), p: Math.round(s.rate * 100) })) + '</span>' });
    if (s.joined.length) rows.push({ html: esc(t('away.joined', { n: s.joined.length })) });
    var cpn = 0; (s.copies || []).forEach(function (x) { cpn += x.n; }); if (cpn) rows.push({ html: '<span class="gem dot" style="display:inline-block;width:14px;height:14px;background:#ff6f98"></span> ' + esc(t('away.copies', { n: fmt(cpn) })) });
    if (s.bonds && s.bonds.length) rows.push({ html: '♥ ' + esc(t('away.bonds', { n: s.bonds.length })) });
    if (s.badges && s.badges.length) rows.push({ html: esc(t('away.badges', { n: s.badges.length })), glow: true });
    if (s.ups && s.ups.length) rows.push({ html: starHTML(s.ups.reduce(function (m, u) { return Math.max(m, u.to); }, 1)) + ' ' + esc(t('away.stars', { n: s.ups.length })) });
    // 2.5: sparkle friends found while away, and the camp growing by a day
    IA.shinyNew(d).forEach(function (id) { if (joinQ.indexOf(id) >= 0) return; rows.push({ html: '<span class="shinyMark inl">✦</span> ' + esc(t('away.shiny', { name: nm(H(id)), x: fmtMul(IA.SHINY_X) })), glow: true }); IA.shinyTold(d, id); });
    if (s.newDay) rows.push({ html: '<span class="ico flag"></span>' + esc(t('away.day', { n: fmt(d.days | 0) })) });
    var can = IA.canDouble(d, s, Date.now());
    // CrazyGames: once today's free ×2 is used, the same ×2 can be had for a short ad (the free one stays first)
    var adX2 = !can && IA.canDoubleAd && IA.canDoubleAd(s) && canAdOffer('awayX2');
    if (adX2) { s.adOffer = true; ADS.offerShown('awayX2'); }
    // Away rewards were applied and saved before this panel. Only project the
    // existing wallet here; closing follows the existing reveal/party queue.
    var growth = IA.trainPreview(d, 100000);
    if (growth.n) rows.push({ html: esc(t('train.return', { n: fmt(growth.n), p: fmt(growth.before), q: fmt(growth.after) })) });
    var body = '<h2 id="awayTitle">' + esc(t('away.title')) + '</h2><div class="chestBox opened"><div class="rays" aria-hidden="true"></div>' + chestSVG() + '</div>' +
      '<div class="bigGold" id="awayBig"><span class="ico coin"></span><b id="awayGold" data-count="' + s.gold + '">0</b><span class="dblTag" id="dblTag">×2</span><div class="small">' + esc(t('away.big')) + '</div></div><ul class="loot">' +
      rows.map(function (r, i) { return '<li class="' + (r.glow ? 'glow ' : '') + '" style="animation-delay:' + (d.reduce ? 0 : i * 0.18) + 's">' + r.html + '</li>'; }).join('') + '</ul>' +
      '<p class="resumeAt" id="resumeAway"></p><div id="awayBtns">' + (adX2 ? '<div class="cgPair"><button class="big ready" data-act="awayOk">' + esc(t('away.plain')) + '<small>' + esc(t('cg.asIs')) + '</small></button><button class="big ready cgAd" data-act="cgAwayAd">' + CGM.AD_ICON + esc(t('cg.x2')) + '<small>' + esc(t('cg.adPlays')) + '</small></button></div>' : can ? '<button class="big ready" data-act="awayOk">' + esc(t('away.continuePlain')) + '</button><button class="ghost wide dbl" data-act="awayDbl">' + esc(t('away.dbl')) + '<small>' + esc(t('away.dblSub')) + '</small></button>' :
        '<button class="big ready" data-act="awayOk">' + esc(t('title.continue')) + '</button><p class="small soft center">' + esc(t(s.secs < IA.DOUBLE_MIN ? 'away.dblShort' : 'away.dblUsed')) + '</p>') + '</div>' + regroupHTML(s.regroupFloor, true) + '<div class="adslot hidden" id="adAway"></div>';
    $('awayBody').innerHTML = body; closeBtn('ovAway');
    var ab = $('awayBody'); countUp(ab.querySelector ? ab.querySelector('[data-count]') : null);
    resumeInfo(); focusAt(ab.querySelector && ab.querySelector('[data-act=awayOk]'));
    if (ADS) ADS.slot($('adAway'));
  }
  function countUp(el, from) {
    if (!el) return; var to = +el.getAttribute('data-count'), t0 = 0; from = +from || 0;
    if (d.reduce || !root.requestAnimationFrame) { el.textContent = '+' + fmt(to); return; }
    function stepF(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 900), e = 1 - Math.pow(1 - k, 3); el.textContent = '+' + fmt(from + (to - from) * e); if (k < 1) root.requestAnimationFrame(stepF); }
    root.requestAnimationFrame(stepF);
  }
  function showJoin(id) {
    var h = H(id), here = inParty(id); joiningId = id;
    var sn = IA.starOf(d, id), grand = sn >= 4 && sn >= (d.topStar | 0);
    $('joinBody').classList.toggle('grand', !!grand);
    $('joinBody').innerHTML = '<h2>' + esc(t('join.title', { name: nm(h) })) + '</h2>' + (grand ? '<div class="rays" aria-hidden="true"></div>' : '') + '<div class="arrivalPortrait">' + portraitHTML(id, 'portrait', true) + '</div>' +
      '<p class="center reveal">' + starHTML(sn, 'starBig') + (grand ? '<br><b>' + esc(t('join.grand')) + '</b>' : '') + '</p>' + (IA.shinyOf(d, id) ? '<p class="center shinyLine"><span class="shinyMark inl">✦</span> <b>' + esc(t('join.shiny', { x: fmtMul(IA.SHINY_X) })) + '</b></p>' : '') + '<p class="center joinRole"><b>' + esc(roleLine(id)) + '</b></p><p class="center">' + quirkLine(id) + '</p>' +
      '<div class="card sigcard" style="--hc:' + h.c[1] + '"><b>' + esc(L.sigName(h, rankOf(id))) + '</b><div class="small">' + esc(L.sigDesc(h, IA.sigInfo(h.sig.k, rankOf(id)))) + '</div></div>' +
      '<p class="small center">' + esc(L.pd(h)) + '</p>' +
      '<p class="small center joinSeat">' + esc(t(here ? 'join.seat' : 'join.bench', {n:IA.party(d).indexOf(id)+1})) + ' ' + esc(t('join.level', { n: fmt(d.heroes[id].lv) })) + '</p>' +
      '<div class="joinMore"><button class="ghost wide" data-act="hero" data-id="' + id + '">' + esc(t('flow.meetHero')) + '</button>' + (id==='morae'?drillEntry():'') + '</div><button class="big ready" data-act="close">' + esc(t('join.ok')) + '</button>';
    IA.shinyTold(d, id);
    drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
  }
  // a star going higher than any companion has had before gets the big reveal; smaller rises are a toast
  function showStars(ups) {
    var top = 0; ups.forEach(function (u) { if (u.to > top) top = u.to; });
    $('joinBody').classList.add('grand');
    $('joinBody').innerHTML = '<h2>' + esc(t('star.upTitle')) + '</h2><div class="rays" aria-hidden="true"></div><div class="bloom" aria-hidden="true"></div><p class="center reveal">' + starHTML(top, 'starBig') + '<br><b>' + esc(t('star.newTop', { n: fmt(top) })) + '</b></p>' +
      '<p class="center moment">' + esc(t('star.moment')) + '<br><span class="small soft">' + esc(t('star.firstDay', { date: dateText(today()) })) + '</span></p>' +
      '<div class="ups">' + ups.slice(0, 6).map(function (u) {
        var r0 = IA.sigRank(u.from), r1 = IA.sigRank(u.to);
        return '<div class="up">' + portraitHTML(u.id) + '<div class="small">' + esc(nm(H(u.id))) + '</div><div class="small soft">' + starText(u.from) + ' → </div>' + starHTML(u.to) +
          (r1 > r0 ? '<div class="small sig" style="--hc:' + H(u.id).c[1] + '">' + esc(t('star.sigUp', { name: L.sigName(H(u.id), r1) })) + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
      (ups.length > 6 ? '<p class="small center">' + esc(t('away.moreItems', { n: ups.length - 6 })) + '</p>' : '') +
      '<button class="big ready" data-act="close" id="momentOk">' + esc(t('word.nice')) + '</button>';
    drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
    // a breath before it can be closed, so the moment is seen (the game keeps running underneath)
    var ok = $('momentOk'); if (ok && !d.reduce) { ok.disabled = true; setTimeout(function () { ok.disabled = false; }, 1400); }
  }
  // ---------------------------------------------------------------- cheers: small cards over the top of the scene
  // They never stop the game, never take a tap, and wait while a window is open. Settings can turn them off.
  var cheerQ = [], cheerOn = null, cheerLast = {};
  function cheersOn() { return d.cheers !== false; }
  function cheer(o) {
    if (!cheersOn()) return false;
    if (o.gap && cheerLast[o.kind] != null && clock - cheerLast[o.kind] < o.gap) return false;
    cheerLast[o.kind] = clock;
    if (o.replace) {
      if (cheerOn && cheerOn.kind === o.kind) { showCheer(o); return true; }
      for (var i = 0; i < cheerQ.length; i++) if (cheerQ[i].kind === o.kind) { cheerQ[i] = o; return true; }
    }
    if (cheerQ.length >= 6) cheerQ.shift();
    cheerQ.push(o); if (!cheerOn) nextCheer(); return true;
  }
  function showCheer(o) {
    var el = $('cheer'); if (!el) return;
    el.innerHTML = '<div class="ch ' + (o.cls || '') + '">' + o.html + '</div>';
    drawPortraits(el); el.classList.add('on');
    cheerOn = { kind: o.kind, left: (o.ms || 2400) / 1000 };
    if (o.after) o.after(el);
  }
  function nextCheer() { var o = cheerQ.shift(); if (o) showCheer(o); }
  function cheerTick(dt) {
    if (!cheerOn || open) return;
    cheerOn.left -= dt;
    if (cheerOn.left <= 0) { cheerOn = null; var el = $('cheer'); if (el) { el.classList.remove('on'); el.innerHTML = ''; } nextCheer(); }
  }
  function cheerClear() { cheerQ = []; cheerOn = null; var el = $('cheer'); if (el) { el.classList.remove('on'); el.innerHTML = ''; } }
  // stars that light one at a time: the ones already had are dim, the new ones pop in order
  function litStars(a, b) {
    var lab = ' aria-label="' + esc(t('star.aria', { n: fmt(b) })) + '"', cls = 'stars b' + starBand(b) + ' starRow', dl = function (k) { return d.reduce ? 0 : (0.25 + k * 0.3).toFixed(2); };
    if (b <= 5) { var s = ''; for (var i = 1; i <= b; i++) s += '<i class="' + (i > a ? 'lit' : 'had') + '"' + (i > a ? ' style="animation-delay:' + dl(i - a - 1) + 's"' : '') + '>★</i>'; return '<b class="' + cls + '"' + lab + '>' + s + '</b>'; }
    return '<b class="' + cls + '"' + lab + '><i class="had">' + starText(a) + '</i> → <i class="lit" style="animation-delay:' + dl(0) + 's">' + starText(b) + '</i></b>';
  }
  function starCard(u) {
    var h = H(u.id), r0 = IA.sigRank(u.from), r1 = IA.sigRank(u.to);
    var line = r1 > r0 ? t('star.sigUp', { name: L.sigName(h, r1) }) : t('cheer.starPow', { a: fmtMul(IA.starMul(u.from)), b: fmtMul(IA.starMul(u.to)) });
    return '<canvas data-hero="' + u.id + '" width="108" height="108" class="chFace"></canvas><div class="chText"><div><b>' + esc(nm(h)) + '</b> ' + litStars(u.from, u.to) + '</div><div class="small' + (r1 > r0 ? ' sig" style="--hc:' + h.c[1] : '') + '">' + esc(line) + '</div></div>';
  }
  function plainCheer(kind, title, sub, cls, ms, gap) {
    return cheer({ kind: kind, html: '<div class="chText"><b>' + esc(title) + '</b>' + (sub ? '<div class="small">' + esc(sub) + '</div>' : '') + '</div>', cls: cls, ms: ms, gap: gap });
  }
  // Field note for a settled training action, including any newly awarded achievement bonus.
  var trainReceiptT;
  function trainReceipt(count, before, after, text) {
    var el = $('trainReceipt'); if (!el) return;
    el.textContent = text || t('train.result', { n: fmt(count), p: fmt(before), q: fmt(after) });
    el.classList.remove('hidden'); clearTimeout(trainReceiptT);
    trainReceiptT = setTimeout(function () { el.classList.add('hidden'); }, 2900);
  }
  // Never display a larger gain than the measured ratio; sub-1% growth is not shown as no change.
  function tripMul(ratio) {
    if (!isFinite(ratio) || ratio <= 0) return '×1';
    var display = Math.floor(ratio * 100) / 100;
    if (ratio > 1 && display <= 1) return t('home.smallGain');
    return '×' + display;
  }
  function homeRecap(before, after, multBefore, multAfter) {
    function metric(label, a, b) {
      return '<div><dt>' + esc(t(label)) + '</dt><dd>' + esc(a) + ' <span>→</span> ' + esc(b) + '</dd></div>';
    }
    var ratio = multBefore > 0 ? multAfter / multBefore : 1;
    return '<div class="homeGain"><strong data-home-actual>' + esc(tripMul(ratio)) + '</strong><b>' +
      esc(t('home.tripGain')) + '</b>' + (ratio === 1 ? '<span>' + esc(t('home.noGain')) + '</span>' : '') + '</div>' +
      '<dl class="homeRecap">' + metric('home.permanent', '×' + fmtMul(multBefore), '×' + fmtMul(multAfter)) +
      metric('home.combat', fmt(before), fmt(after)) + '</dl><p class="small homeRecapNote">' +
      esc(t('home.recapNote')) + '</p>';
  }
  function starNews(ups) {
    if (!ups || !ups.length) return;
    if (ups.some(function (u) { return u.top; })) { starQ.push(ups); return; }
    // each rise gets a small card with the friend's face, the new stars lighting in turn and what the star brings
    if (cheersOn()) {
      ups.slice(0, 3).forEach(function (u) { cheer({ kind: 'star', html: starCard(u), cls: 'chStar', ms: 3200 }); });
      if (ups.length > 3) plainCheer('starMore', t('cheer.starsMore', { n: ups.length - 3 }), '', 'chStar', 2200);
      return;
    }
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
    s += '<div class="card sigcard" style="--hc:' + h.c[1] + '"><div class="small soft">' + esc(t('hero.sig')) + '</div><b>' + esc(L.sigName(skillHero(id), rk)) + '</b><div class="small">' + esc(L.sigDesc(skillHero(id), IA.sigInfo(st.sig, rk))) + ' (' + esc(t('hero.every', { s: Math.round(st.cdMul * st.sigCd) })) + ')</div>' +
      '<div class="small soft">' + esc(t('skill.next', { n: fmt(nrs) })) + '</div></div>';
    s += '<p class="small"><b>' + esc(t('hero.gift')) + '</b> ' + esc(L.pd(h)) + (lv >= 50 ? ' ×' + (1 + 0.5 * Math.floor(lv / 50)) : '') +
      (du ? '<br><b>' + esc(t('hero.duo', { name: nm(H(mate)), syn: nm(du), d: L.synDesc(du, 0) })) + '</b> <span class="soft">(' + esc(t(inParty(id) && inParty(mate) ? 'hero.duoOn' : 'hero.duoOff')) + ')</span>' : '') + '</p>';
    if (h.mix) s += '<p class="center mixTag" style="--hc:' + h.c[1] + '"><b>' + esc(t('mix.tag')) + '</b> · ' + esc(t('mix.of', { a: nm(H(h.of[0])), b: nm(H(h.of[1])) })) + '</p>';
    else s += '<button class="ghost wide" data-act="autoMergeLock" data-id="'+id+'" aria-pressed="'+(!!root.IAAutoMerge.settings(d).protected[id])+'">'+(root.IAAutoMerge.settings(d).protected[id]?(L.lang()==='en'?'Protected from auto-merge · Unlock':'자동 합성 보호 중 · 해제'):(L.lang()==='en'?'Protect from auto-merge':'자동 합성에서 보호'))+'</button>';
    s += forgeCard(id) + bondHTML(id) + fitHTML(id);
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
  function bondHTML(id) {
    var bl = IA.bondLevel(d, id), c = +(d.bond && d.bond[id]) || 0, a = IA.bondNeed(bl), b = IA.bondNeed(bl + 1), lines = D.BONDS[id] || [];
    if (!d.bondSeen) d.bondSeen = {}; d.bondSeen[id] = bl;
    return '<div class="card bondcard"><div class="reg"><b>♥ ' + esc(t('hero.bond', { n: fmt(bl) })) + '</b><span class="small">' + esc(t('hero.bondPow', { p: fmt(bl * 2) })) + '</span></div>' +
      '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, 100 * (c - a) / Math.max(1, b - a))) + '%"></i></div><div class="small soft">' + esc(t('hero.bondNext', { a: fmt(c), b: fmt(b) })) + '</div>' +
      (lines.length ? '<div class="small soft">' + esc(t('hero.stories')) + '</div>' : '') + lines.map(function (x, i) {
        return bl > i ? '<p class="story">' + esc(L.lang() === 'en' ? x[1] : x[0]) + '</p>' : '<p class="story locked small">' + esc(t('hero.storyLocked', { n: i + 1 })) + '</p>';
      }).join('') + '</div>';
  }
  function fitDef(fid) { for (var i = 0; i < D.OUTFITS.length; i++) if (D.OUTFITS[i].id === fid) return D.OUTFITS[i]; return null; }
  function fitHTML(id) {
    var f = fitDef(d.fit && d.fit[id]), open0 = IA.outfitsOpen(d).length;
    return '<button class="slot" data-act="fit" data-id="' + id + '"' + (open0 ? '' : ' disabled') + '><span class="gem dot" style="width:22px;height:22px;' + (f ? 'background:' + f.c + ';box-shadow:0 0 0 2px ' + f.trim : '') + '"></span><span><b>' + esc(t('hero.fit')) + '</b> ' +
      (f ? esc(nm(f)) : '<span class="small">' + esc(open0 ? t('hero.fitNone') : t('hero.fitLocked', { n: D.OUTFITS[0].need })) + '</span>') + '</span></button>';
  }
  function showPick(title, note, opts, cb) {
    pickCb = cb;
    $('pickBody').innerHTML = '<h2>' + esc(title) + '</h2>' + (note ? '<p class="small center">' + note + '</p>' : '') +
      opts.map(function (o, i) { return '<button class="slot" data-act="pick" data-i="' + i + '"' + (o.disabled ? ' disabled' : '') + '><span><b>' + o.label + '</b><br><span class="small">' + o.sub + '</span></span></button>'; }).join('') +
      '<button class="big" data-act="back">' + esc(t('word.close')) + '</button>';
    show('ovPick');
  }
  function showDone(html, kind) {
    $('doneBody').innerHTML = html + '<p class="resumeAt" id="resumeReturn"></p><button class="big ready" data-act="doneOk" data-kind="' + kind + '">' + esc(t('title.continue')) + '</button><div class="adslot hidden" id="adDone"></div>';
    show('ovDone'); if (ADS) ADS.slot($('adDone'));
  }


  // ---------------------------------------------------------------- synthesis: memory copies, awakening, talents (2.3)
  var forge = { target: null, mats: [] };
  function ownedIds() { return d.order.filter(function (id) { return d.heroes[id] && H(id); }); }
  function tierDef(tt) { return D.TIERS[Math.min(tt, D.TIERS.length - 1)]; }
  function tierName(tt) { var n = nm(tierDef(tt)); return tt >= D.TIERS.length ? n + '+' + fmt(tt - D.TIERS.length + 1) : n; }
  function giftName(g) { return tierName(g.t) + ' ' + nm(D.TALENT[g.k]); }
  function pctText(v) { return v < 1000 ? String(Math.round(v * 10) / 10) : fmt(v); }
  function giftLine(g) { var T = D.TALENT[g.k]; return (L.lang() === 'en' ? T.descEn : T.desc).replace('{v}', pctText(IA.giftValue(g))); }
  function giftTag(g) { return g ? '<span class="gtag t' + Math.min(g.t, 6) + '" style="--gc:' + tierDef(g.t).c + '">' + esc(giftName(g)) + '</span>' : ''; }
  function awakeTag(id) { var a = IA.awakeOf(d, id); return a ? '<span class="awk">' + esc(t('forge.awk', { n: fmt(a) })) + '</span>' : ''; }
  function copiesTotal() { var n = 0; ownedIds().forEach(function (id) { n = IA.sat(n + IA.copiesOf(d, id)); }); return n; }
  function anyAwaken() { return ownedIds().some(function (id) { return IA.canAwakenFree(d, id); }); }
  function matLeft(id) { var used = 0; forge.mats.forEach(function (x) { if (x === id) used++; }); return IA.copiesOf(d, id) - used; }
  function qText(id) { return String(Math.round(IA.skillQuality(d, id) * 10) / 10); }
  function forgeClean() {
    var ids = ownedIds().filter(function (id) { return !H(id).mix; });
    if (d.skillWait) { forge.target = d.skillWait.target; forge.mats = d.skillWait.mats.slice(); return; }
    if (!forge.target || ids.indexOf(forge.target) < 0) forge.target = IA.party(d).filter(function (id) { return !H(id).mix; })[0] || ids[0];
    var keep = []; forge.mats.forEach(function (id) { var n = 0; keep.forEach(function (x) { if (x === id) n++; }); if (d.heroes[id] && IA.copiesOf(d, id) > n) keep.push(id); });
    forge.mats = keep.filter(function(id,i,a){return id!==forge.target && a.indexOf(id)===i && H(id).role===H(forge.target).role && IA.starOf(d,id)===IA.starOf(d,forge.target);}).slice(0,2);
  }
  function autoMergeHTML() {
    var A=root.IAAutoMerge,a=A.settings(d),en=L.lang()==='en',p=A.preview(d),ready=skillStorageReady();autoMergePreview=p;
    var out='<section class="card autoMerge"><h3>'+(en?'Companion auto-merge':'동료 자동 합성')+'</h3><p class="small">'+(en?'Uses exactly 2 spare memories. All companions remain owned. Recipient gains 1 star and keeps the selected skill.':'기억 2개만 사용하고 동료는 모두 남아요. 받을 동료의 별은 1개 늘고, 선택한 스킬을 유지해요.')+'</p>';
    out+='<button class="ghost wide" data-act="autoMergeToggle" aria-pressed="'+a.enabled+'"'+(ready&&a.v===1?'':' disabled')+'>'+(en?'Automatic: ':'자동 실행: ')+(a.enabled?(en?'ON':'켜짐'):(en?'OFF (default)':'꺼짐 (기본값)'))+'</button><p class="small soft">'+(en?'At a safe battle boundary, at most one merge after new memories or recruitment. No changes while a menu is open. Manual choice of all 4 skills remains below.':'새 기억이나 동료를 얻은 뒤 전투 사이에서 최대 1회 실행해요. 메뉴를 보는 중에는 실행하지 않아요. 스킬 4개 중 직접 고르는 수동 합성은 아래에 그대로 있어요.')+'</p>';
    out+='<p class="small">'+(en?'Materials exclude active party, equipped, sparkling, awakened, talented and protected companions. Protection also prevents the recipient changing.':'재료에서는 편성 중·장비 착용·반짝임·각성·재능·보호 동료를 제외해요. 보호하면 받을 동료로도 바뀌지 않아요.')+'</p>';
    if(p){var h=H(p.skill);out+='<div class="card" data-auto-merge-preview><b>'+esc(nm(H(p.target)))+' ★'+p.before+' → ★'+p.after+'</b><p class="small">'+(en?'Materials: ':'사용할 기억: ')+p.mats.map(function(id){return esc(nm(H(id)))+' '+fmt(IA.copiesOf(d,id))+' → '+fmt(IA.copiesOf(d,id)-1);}).join(' · ')+'</p><p class="small">'+(en?'Keep: ':'유지: ')+esc(L.sigName(h,p.rank))+'</p><button class="btn wide" data-act="autoMergeRun" data-plan="'+esc(JSON.stringify(p))+'"'+(ready?'':' disabled')+'>'+(en?'Apply this one merge':'미리 본 합성 1회 실행')+'</button></div>';}
    else out+='<p class="small" data-auto-merge-empty>'+(en?'No safe matching pair. Nothing will be spent.':'안전하게 사용할 같은 직군·별의 기억이 없어요. 아무것도 사용하지 않아요.')+'</p>';
    if(!ready)out+='<p class="small">'+esc(t('skill.storage'))+'</p>';
    out+='<details data-keep="autoMergeProtected"'+(kept.autoMergeProtected?' open':'')+'><summary>'+(en?'Protected companions':'동료 보호 설정')+'</summary>'+ownedIds().map(function(id){return '<button class="ghost wide" data-act="autoMergeLock" data-id="'+id+'" aria-pressed="'+!!a.protected[id]+'"'+(ready&&a.v===1?'':' disabled')+'>'+esc(nm(H(id)))+' · '+(a.protected[id]?(en?'Protected · Unlock':'보호 중 · 해제'):(en?'Protect':'보호하기'))+'</button>';}).join('')+'</details>';
    if(a.recent&&a.recent.length)out+='<details><summary>'+(en?'Recent memory merges':'최근 기억 합성 기록')+'</summary><ol>'+a.recent.slice().reverse().map(function(r){return '<li>'+esc(nm(H(r.target)))+' ★'+r.before+' → ★'+r.after+'<br><span class="small">'+r.mats.map(function(id){return esc(nm(H(id)))+' −1';}).join(' · ')+' · '+esc(nm(H(r.skill)))+'</span></li>';}).join('')+'</ol></details>';
    return out+'</section>';
  }
  function maybeAutoMerge() {
    var A=root.IAAutoMerge;
    if(!A.due(d)||!skillStorageReady()||open||!G||G.b.mode!=='farm'||['enter','between','chest'].indexOf(G.b.phase)<0)return;
    var p=A.preview(d);
    if(skillTransaction(function(latest){return p?A.apply(latest,p,true):A.handleEmpty(latest);})&&p){
      liveRefresh();toast(L.lang()==='en'?'Auto-merged spare memories; companions and selected skill kept.':'기억 자동 합성 완료 · 동료와 선택한 스킬은 남아요.',3800);
    }
  }
  function skillForgeHTML() {
    forgeClean();
    var ids = ownedIds().filter(function (id) { return !H(id).mix; }), s = '<p class="small">' + esc(t('skill.rules')) + '</p>';
    var w = d.giftWait;
    if (w) s += '<div class="card glow">' + esc(t('forge.wait', { name: nm(H(w.id)) })) + '<div class="row"><button class="btn" data-act="forgeShow">' + esc(t('forge.choose')) + '</button></div></div>';
    s += '<h3>' + esc(t('skill.target')) + '</h3><div class="pickrow">' + ids.map(function (id) {
      return '<button class="pk' + (id === forge.target ? ' on' : '') + '" data-act="forgeTarget" data-id="' + id + '"' + (d.skillWait ? ' disabled' : '') + '>' + portraitHTML(id) + '<span class="small">' + esc(nm(H(id))) + '</span><span class="small">' + esc(nm(D.ROLES[H(id).role])) + ' · ' + starHTML(IA.starOf(d,id)) + '</span>' + sigLine(id) + '</button>';
    }).join('') + '</div>';
    if (!skillStorageReady()) s += '<p class="card small" role="status">' + esc(t(managedSave&&!writable()?'save.otherTab':'skill.storage')) + '</p>';
    var target = forge.target, stars = IA.starOf(d, target), role = H(target).role;
    var eligible = ids.filter(function (id) { return id!==target && H(id).role === role && IA.starOf(d,id) === stars; });
    s += '<div class="skillMaterials">' + ids.filter(function(id){return id!==target;}).map(function (id) {
      var selected=forge.mats.indexOf(id)>=0, same=eligible.indexOf(id)>=0, skill=IA.equippedSkill(d,id);
      var reason=H(id).role!==role?'skill.wrongRole':IA.starOf(d,id)!==stars?'skill.wrongStars':IA.copiesOf(d,id)<1?'skill.noMemory':null;
      return '<div class="skillMaterial"><button class="pk'+(selected?' on':'')+'" aria-pressed="'+selected+'" data-act="'+(selected?'skillDrop':'forgeAdd')+'" data-id="'+id+'"'+(reason||(!selected&&forge.mats.length>=2)||d.skillWait?' disabled':'')+'>'+portraitHTML(id)+'<b>'+esc(nm(H(id)))+'</b><span class="small">'+esc(nm(D.ROLES[H(id).role]))+' · '+starHTML(IA.starOf(d,id))+' · '+esc(t('skill.copies',{n:fmt(IA.copiesOf(d,id))}))+'</span><span class="small">'+esc(L.sigName(skill.hero,skill.rank))+'</span>'+(reason?'<span class="small">'+esc(t(reason))+'</span>':'')+'</button><details class="skillDetail"><summary>'+esc(t('skill.details'))+'</summary><p>'+esc(L.sigDesc(skill.hero,IA.sigInfo(skill.hero.sig.k,skill.rank)))+'</p><p>'+esc(t('hero.every',{s:skill.hero.sig.cd}))+'</p></details></div>';
    }).join('')+'</div><p class="small" role="status">'+esc(t('skill.selected',{n:forge.mats.length}))+'</p>';
    if (eligible.filter(function(id){return IA.copiesOf(d,id)>0;}).length<2) s += '<p class="small">'+esc(t('skill.notEnough'))+'</p>';
    if (!d.skillWait) s += '<button class="big ready" data-act="skillPrepare"' + (skillStorageReady() && IA.canSkillSynth(d,target,forge.mats) ? '':' disabled') + '>' + esc(t('skill.preview')) + '</button>';
    var pending = d.skillWait;
    if (pending) {
      s += '<section class="card skillChoices"><h3>' + esc(t('skill.choose',{name:nm(H(pending.target)),a:pending.stars,b:pending.stars+1})) + '</h3><p class="small">' + esc(t('skill.cost')) + '</p>';
      s += pending.choices.map(function(c,i){var h=H(c.source),r=Math.max(c.rank,IA.sigRank(pending.stars+1));return '<button class="skillChoice pk" data-act="skillTake" data-i="'+i+'" data-serial="'+pending.serial+'"'+(skillStorageReady()?'':' disabled')+'><span class="small soft">'+esc(t(c.bonus?'skill.bonus':'skill.inherit',{name:c.from?nm(H(c.from)):''}))+'</span><b>'+esc(L.sigName(h,r))+'</b><span class="small">'+esc(L.sigDesc(h,IA.sigInfo(h.sig.k,r)))+'</span><span class="small">'+esc(t('hero.every',{s:h.sig.cd}))+'</span></button>';}).join('');
      s += '<p class="small">' + esc(t('skill.fourth')) + '</p><button class="ghost" data-act="skillCancel"' + (skillStorageReady()?'':' disabled') + '>' + esc(t('skill.cancel')) + '</button></section>';
    }
    return s;
  }
  function mixLock(m, st) {
    if (!st.both) { var miss = m.of.filter(function (x) { return !d.heroes[x]; })[0]; return esc(t('mix.meet', { name: nm(H(miss)) })); }
    var low = Math.min(st.bonds[0], st.bonds[1]);
    return '<span class="' + (low >= st.need ? 'ok' : '') + '">' + esc(t('mix.bond', { a: fmt(Math.min(low, st.need)), b: fmt(st.need) })) + '</span>' + (st.cost ? '<span class="' + (st.pieces >= st.cost ? 'ok' : '') + '">' + esc(t('mix.pieces', { a: fmt(Math.min(st.pieces, st.cost)), b: fmt(st.cost) })) + '</span>' : '');
  }
  function mixHTML() {
    var list = D.MIXES.map(function (m) { return { m: m, st: IA.mixState(d, m.id) }; }), have = list.filter(function (x) { return x.st.own; }).length;
    list.sort(function (a, b) { var k = function (x) { return x.st.ready ? 0 : x.st.own ? 3 : x.st.both ? 1 : 2; }; return k(a) - k(b) || a.m.need - b.m.need; });
    return '<h3>' + esc(t('mix.title')) + '<span class="small">' + esc(t('mix.sub', { a: have, b: list.length })) + '</span></h3><p class="small">' + esc(t('mix.note')) + '</p><div class="mixGrid">' + list.map(function (x) {
      var m = x.m, st = x.st, a = H(m.of[0]), b = H(m.of[1]), low = Math.min(st.bonds[0], st.bonds[1]), prog = st.both ? Math.min(1, low / st.need) * (st.cost ? .6 : 1) + (st.cost ? Math.min(1, st.pieces / st.cost) * .4 : 0) : 0;
      var face = function (id) { return '<span class="pw"><canvas data-hero="' + id + '" width="108" height="108"' + (d.heroes[id] ? '' : ' data-locked="1"') + '></canvas></span>'; };
      return '<section class="card mix' + (st.ready ? ' ready' : st.own ? ' own' : '') + '" style="--hc:' + m.c[1] + ';--h0:' + m.c[0] + '" data-mix="' + m.id + '"><div class="mixRow">' + face(a.id) + '<i>+</i>' + face(b.id) + '<i>=</i><span class="pw pwMix"><canvas data-hero="' + m.id + '" width="162" height="162"' + (st.own ? '' : ' data-locked="1"') + '></canvas></span></div>' +
        '<div class="mixT"><b>' + (st.own || st.ready ? esc(nm(m)) : esc(nm(a) + ' + ' + nm(b))) + '</b>' + (st.own || st.ready ? '<span class="small"><span class="sig" style="--hc:' + m.c[1] + '">' + esc(nm(m.sig)) + '</span> ' + esc(L.sigDesc(m, IA.sigInfo(m.sig.k, st.own ? rankOf(m.id) : 2))) + '</span>' : '<span class="small need2">' + mixLock(m, st) + '</span><span class="bar"><i style="width:' + Math.round(prog * 100) + '%"></i></span>') + '</div>' +
        (st.ready ? '<button class="big ready" data-act="mixGo" data-id="' + m.id + '">' + esc(t('mix.go')) + '</button>' : st.own ? '<button class="ghost wide" data-act="hero" data-id="' + m.id + '">' + esc(t('mix.see')) + '</button>' : st.both && low < st.need ? (inParty(a.id) && inParty(b.id) ? '<p class="small soft center">' + esc(t('mix.pairOn')) + '</p>' : '<button class="ghost wide" data-act="mixPair" data-id="' + m.id + '">' + esc(t('mix.pair')) + '</button>') : '') + '</section>';
    }).join('') + '</div>';
  }
  function forgeHTML() {
    var learn = skillForgeHTML(), ids = ownedIds(), n = ids.filter(function (id) { return IA.canAwakenFree(d, id); }).length, s = mixHTML();
    s += '<h3>' + esc(t('forge.awkTitle')) + '<span class="small">' + esc(t('awk.short')) + '</span></h3><button class="big' + (n ? ' ready' : '') + '" data-act="awakenAll"' + (n ? '' : ' disabled') + '>' + esc(n ? t('awk.all', { n: n }) : t('awk.allNone')) + '</button>';
    var aw = ids.slice().sort(function (a, b) { return (IA.canAwaken(d, b) ? 1 : 0) - (IA.canAwaken(d, a) ? 1 : 0) || (inParty(b) ? 1 : 0) - (inParty(a) ? 1 : 0) || IA.copiesOf(d, b) - IA.copiesOf(d, a); });
    s += '<div class="awkGrid">' + aw.map(function (id) {
      var a = IA.awakeOf(d, id), c = IA.awakeCost(a), hv = IA.copiesOf(d, id), hold = hv >= c && !IA.canAwakenFree(d, id);
      return '<div class="card hero awkrow">' + portraitHTML(id) + '<div class="info"><div class="nm">' + esc(nm(H(id))) + ' ' + awakeTag(id) + '</div><div class="bar"><i style="width:' + Math.min(100, 100 * hv / c) + '%"></i></div><div class="small soft">' +
        esc(hold ? t('mix.wait') : t('forge.awkNext', { a: fmt(hv), b: fmt(c), p: fmtMul(IA.awakeMul(a + 1)) })) + '</div></div>' + (hv >= c ? '<button class="btn ready" data-act="awaken" data-id="' + id + '">' + esc(t('forge.awkGo')) + '</button>' : '') + '</div>';
    }).join('') + '</div>';
    return s + '<details class="card learnFold" data-keep="learn"' + (kept.learn || d.skillWait || d.giftWait ? ' open' : '') + '><summary>' + esc(t('forge.learn')) + '<span class="small">' + esc(t('forge.learnNote')) + '</span></summary>' + autoMergeHTML() + learn + '</details>';
  }
  // the hero sheet: copies, awakening and talent in one card
  function forgeCard(id) {
    var a = IA.awakeOf(d, id), g = IA.giftOf(d, id);
    return '<div class="card forgecard"><div class="small"><b>' + esc(t('forge.hero', { n: fmt(IA.copiesOf(d, id)), a: fmt(a), p: fmtMul(IA.awakeMul(a)) })) + '</b></div><div class="small">' +
      (g ? giftTag(g) + ' ' + esc(giftLine(g)) : esc(t('forge.heroNoGift'))) + '</div><div class="row"><button class="btn' + (IA.canAwaken(d, id) ? ' ready' : '') + '" data-act="awaken" data-id="' + id + '"' + (IA.canAwaken(d, id) ? '' : ' disabled') + '>' + esc(t('forge.awkGo')) +
      '<small>' + fmt(IA.copiesOf(d, id)) + '/' + fmt(IA.awakeCost(a)) + '</small></button><button class="ghost" data-act="forgeOpen" data-id="' + id + '">' + esc(t('forge.open')) + '</button></div></div>';
  }
  // a reveal for one melt: the tier glows, and with a talent already there both stand side by side
  function showForge(r) {
    var g = { k: r.k, t: r.t }, big = r.t >= 3, nmT = nm(H(r.id));
    var s = '<h2>' + esc(t('forge.result')) + '</h2>' + (big ? '<div class="rays" aria-hidden="true"></div>' : '') + portraitHTML(r.id, 'portrait') +
      '<p class="center reveal forgeGot" style="--gc:' + tierDef(r.t).c + '"><b>' + esc(t('forge.got', { name: nmT, gift: giftName(g) })) + '</b><br><span class="small">' + esc(giftLine(g)) + '</span></p>';
    if (r.old && !r.kept) {
      s += '<p class="center small">' + esc(t('forge.choose')) + '</p><div class="cmp"><div class="card"><div class="small soft">' + esc(t('forge.old')) + '</div>' + giftTag(r.old) + '<div class="small">' + esc(giftLine(r.old)) + '</div></div>' +
        '<div class="card glow"><div class="small soft">' + esc(t('forge.new')) + '</div>' + giftTag(g) + '<div class="small">' + esc(giftLine(g)) + '</div></div></div>' +
        '<div class="row"><button class="big ready" data-act="forgeKeep" data-new="1">' + esc(t('forge.keepNew')) + '</button><button class="big" data-act="forgeKeep" data-new="0">' + esc(t('forge.keepOld')) + '</button></div>';
    } else s += '<button class="big ready" data-act="forgeBack">' + esc(t('word.nice')) + '</button>';
    $('joinBody').classList.toggle('grand', big);
    $('joinBody').innerHTML = s; drawPortraits($('joinBody')); IAA.join(); show('ovJoin');
  }

  // ---------------------------------------------------------------- fusion: two friends step into one light (mix-fx.js paints it)
  var fusionRaf = 0;
  function showFusion(r) {
    var m = H(r.id), a = nm(H(r.of[0])), b = nm(H(r.of[1])), rk = rankOf(r.id); joiningId = r.id;
    $('joinBody').classList.add('grand');
    $('joinBody').innerHTML = '<canvas id="fusionScene" class="fusionScene" width="960" height="690" aria-hidden="true"></canvas><div class="fusionText' + (d.reduce ? ' on' : '') + '" id="fusionText" style="--hc:' + m.c[1] + '"><p class="center small soft">' + esc(t('mix.of', { a: a, b: b })) + '</p><h2>' + esc(t('mix.born', { name: nm(m) })) + '</h2>' +
      '<div class="card sigcard" style="--hc:' + m.c[1] + '"><b>' + esc(L.sigName(m, rk)) + '</b><div class="small">' + esc(L.sigDesc(m, IA.sigInfo(m.sig.k, rk))) + '</div></div><p class="small center">' + esc(t('mix.power', { x: fmtMul(IA.MIX_X) })) + '<br>' + esc(r.out ? t('mix.seat', { out: nm(H(r.out)) }) : t(r.joined ? 'mix.seatNew' : 'mix.bench')) + ' ' + esc(t('mix.stay', { a: a, b: b })) + '</p>' +
      '<button class="big ready" data-act="close">' + esc(t('mix.ok')) + '</button></div>';
    show('ovJoin');
    var cv = $('fusionScene'), g = cv && cv.getContext && cv.getContext('2d'), t0 = 0, told = false;
    if (!d.reduce) IAA.rise();
    function step(ts) {
      if (!g || !cv.isConnected || open !== 'ovJoin') { fusionRaf = 0; return; }
      if (!t0) t0 = ts; var sec = (ts - t0) / 1000;
      g.setTransform(3, 0, 0, 3, 0, 0); g.clearRect(0, 0, 320, 230);
      var shown = root.IAMX.ceremony(g, sec, m, IAR.drawHero, d.reduce);
      if (shown && !told) { told = true; IAA.mix(m.tune, true); var ft = $('fusionText'); if (ft) ft.classList.add('on'); }
      if (!d.reduce || !told) fusionRaf = root.requestAnimationFrame(step);
    }
    if (g && root.requestAnimationFrame) root.requestAnimationFrame(step); else { var ft0 = $('fusionText'); if (ft0) ft0.classList.add('on'); IAA.mix(m.tune, true); }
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
  var READ_ACTION = {autoMergeOpen:1,buyN:1,planCompare:1,drillOpen:1,drillRun:1,drillPause:1,close:1,dismiss:1,back:1,lang:1,lobby:1,resume:1,open:1,wait:1,hero:1,forgeOpen:1,forgeTarget:1,forgeAdd:1,skillDrop:1,forgeDrop:1,forgeClear:1,forgeShow:1,forgeBack:1,meet:1,awayOk:1,doneOk:1,bagFilter:1,bagPage:1,autoEquipCancel:1};
  function act(a, el) {
    var id = el && el.getAttribute ? el.getAttribute('data-id') : null;
    var attr = function (k) { return el && el.getAttribute ? el.getAttribute('data-' + k) : null; };
    IAA.unlock();
    if (!Object.prototype.hasOwnProperty.call(READ_ACTION,a) && !guardWrite()) return;
    var actionState = d;
    if(a==='planCompare'&&sheet==='party'){
      var target=planTarget();
      planPreview=root.IAPlan.preview(d,target,IA.nowMs());renderSheet();return;
    }
    if(a==='planApply'&&sheet==='party'){
      var n=+id,chosen=planPreview&&planPreview.rows[n];
      if(!chosen||n<1||planTarget()!==planPreview.n||root.IAPlan.signature(d,planPreview.n,IA.nowMs())!==planPreview.signature){planPreview=null;renderSheet();toast(L.lang()==='en'?'The company changed. Compare again.':'원정대가 바뀌었어요. 다시 비교해 주세요.');return;}
      d.party=chosen.party.slice();planPreview=null;liveRefresh();if(!afterChange(actionState))return;renderSheet();toast(t('toast.moved'));return;
    }
    if(a==='drillOpen'){drillOpen();return;}
    if(a==='drillRun'&&open==='ovDrill'){var drill=root.IADrill.start(id);if(drill){drillRun=drill;drillPaused=false;IAR.reset();drillHud();}return;}
    if(a==='drillPause'&&open==='ovDrill'){if(drillRun&&!drillRun.result){drillPaused=!drillPaused;drillHud();}return;}
    if (a === 'close') { if (!(open === 'ovSheet' && sheet === 'forge' && routeBack('forge'))) closeAll(); return; }
    if (a === 'dismiss') { dismiss(); return; }
    if (a === 'back') { back(); return; }
    if (a === 'start') { if (d.started) closeAll(); else { d.started = true; d.tut = true; save(); if (d === actionState) { show(null); askPersist(); } } return; }
    if (a === 'lobby') { if (d.started) show('ovTitle'); return; }
    if (a === 'resume') { if (d.started && open === 'ovTitle') closeAll(); return; }
    if (a === 'lang') { setLang(attr('lang')); return; }
    if (a === 'open') { if (!open && el && el.focus) closingOrigin = el; openSheet(attr('sheet')); return; }
    if (a === 'trainAll') {
      var done = IA.care(d, careOpt()), nA = done.awaken.length, any = done.levels || done.gear || nA || done.camp.length;
      if (any) { trainCacheKey = null; todoKey = null; liveRefresh(); }
      if (!afterChange(actionState)) return;
      if (!any) { toast(t('toast.noGold')); return; }
      var grown = IA.power(d), extra = careWords({ levels: done.levels, gear: done.gear, awaken: nA });
      IAA.soft(); if (nA) IAA.cheer();
      if (IAR.grow) IAR.grow(nA > 0);   // the friends in the picture light up: this press is what the whole game turns on
      if (done.camp.length) { var cs = {}; done.camp.forEach(function (c) { cs[c] = 1; }); extra.push(Object.keys(cs).slice(0, 2).map(function (c) { return nm(campDef(c)) + ' Lv ' + d.camp[c]; }).join(', ') + (Object.keys(cs).length > 2 ? ' +' + (Object.keys(cs).length - 2) : '')); }
      trainReceipt(done.levels, done.before, grown, done.gear || nA || done.camp.length ? t('care.did', { what: extra.join(' · '), p: L.combatFmt(done.before), q: L.combatFmt(grown) }) : null);
      recordGrowth('grow', done.before, grown);
      return;
    }
    if (a === 'awakenAll') {
      var aBefore = IA.power(d), aw = IA.ownedAwaken(d).filter(function (x) { var k = 0; while (IA.canAwakenFree(d, x) && k++ < 200) IA.awaken(d, x); return k > 0; });
      if (!aw.length) return;
      liveRefresh(); if (!afterChange(actionState)) return;
      IAA.join(); toast(t('awk.allDone', { n: aw.length }), 2600); recordGrowth('grow', aBefore, IA.power(d)); return;
    }
    if (a === 'buyN') { buyN = attr('n') === 'max' ? 'max' : +attr('n') || 1; renderSheet(); return; }
    if (a === 'lvN') {
      var lb = IA.power(d), ln = 0, lim = buyN === 'max' ? 1000 : buyN; while (ln < lim && IA.levelUp(d, id)) ln++;
      if (!ln) { toast(t('toast.noGold')); return; }
      liveRefresh(); if (!afterChange(actionState)) return; IAA.soft(); if (inParty(id)) recordGrowth('grow', lb, IA.power(d)); return;
    }
    if (a === 'bestParty') {
      var bp = IA.bestParty(d), b0 = IA.power(d);
      if (bp.slice().sort().join() === IA.party(d).slice().sort().join()) { toast(t('party.bestOn')); return; }
      d.party = bp; IA.autoEquip(d); liveRefresh(); if (!afterChange(actionState)) return;
      IAA.cheer(); toast(t('party.bestDone', { p: fmt(b0), q: fmt(IA.power(d)) }), 3000); return;
    }
    if (a === 'mixGo') {
      var born = IA.fuse(d, id); if (!born) return;
      lastLv[id] = d.heroes[id].lv; liveRefresh(); if (!afterChange(actionState)) return;
      showFusion(born); return;
    }
    if (a === 'mixPair') {
      var of = H(id).of, keep = IA.party(d).filter(function (x) { return of.indexOf(x) < 0; });
      // the two step in, and the friends who were strongest without them keep their places
      keep.sort(function (x, y) { return IA.power(d, [y]) - IA.power(d, [x]); }); keep = keep.slice(0, Math.max(0, IA.seats(d) - 2));
      var rank = { tank: 0, warrior: 1, bard: 2, ranger: 3, mage: 4, healer: 5 }; d.party = keep.concat(of).sort(function (x, y) { return rank[H(x).role] - rank[H(y).role]; });
      IA.autoEquip(d); liveRefresh(); if (!afterChange(actionState)) return;
      toast(t('mix.paired', { a: nm(H(of[0])), b: nm(H(of[1])) }), 2800); return;
    }
    if (a === 'equipBest') {
      var bi = +attr('item'), bw = attr('id'), bb = IA.power(d);
      if (!IA.equip(d, bw, bi)) return;
      gearReceipt = null; liveRefresh(); if (!afterChange(actionState)) return;
      if (inParty(bw)) recordGrowth('gear', bb, IA.power(d)); toast(t('toast.equipped', { name: nm(H(bw)) })); return;
    }
    if (a === 'wait') { toast(t('toast.wait'), 2600); return; }
    if (a === 'retry') { var target=+(el&&el.getAttribute('data-target')) || G.retryN || G.stuck; if (target && (target===G.retryN||target===G.stuck) && G.b.mode==='farm' && G.b.n!==target) { IA.setFloor(G,target); IAR.reset(); afterChange(actionState); } return; }
    if(a==='milestone'){
      var goal=root.IADecisions.nextLevels(d).filter(function(r){return r.id===id;})[0];
      if(!goal||goal.target!==+attr('target')||goal.cost!==+attr('cost')){toast(t('bag.fitChanged'));if(sheet)renderSheet();return;}
      if(!goal.affordable){toast(t('toast.noGold'));return;}
      var beforeMilestone=IA.power(d),levels=0;while(d.heroes[id].lv<goal.target&&levels<5&&IA.levelUp(d,id))levels++;
      if(levels){liveRefresh();if(afterChange(actionState)){IAA.soft();recordGrowth('grow',beforeMilestone,IA.power(d));}}return;
    }
    if (a === 'lv' || a === 'lv10') {
      var lvBefore = IA.power(d), n = 0, times = a === 'lv10' ? 10 : 1; while (n < times && IA.levelUp(d, id)) n++;
      if (!n) { toast(t('toast.noGold')); return; }
      liveRefresh(); if (!afterChange(actionState)) return;
      IAA.soft(); if (inParty(id)) recordGrowth('grow', lvBefore, IA.power(d)); if (heroOpen === id) showHero(id); return;
    }
    if (a === 'tutor') { d.tutorOn = !d.tutorOn; toast(t(d.tutorOn ? 'toast.tutorOn' : 'toast.tutorOff')); afterChange(); return; }
    if (a === 'auto') { d.auto = !d.auto; if (!d.auto) { G.retry=0; G.retryN=0; } if (d.auto && !G.retryN && G.b.mode === 'farm' && G.b.n <= d.runBest && G.b.phase !== 'fight') IA.setFloor(G, Math.min(d.runBest + 1, G.b.n + 1)); toast(t(d.auto ? 'toast.autoOn' : 'toast.autoOff')); afterChange(); return; }
    if (a === 'hero') { rememberRoute('hero',el); showHero(id); return; }
    if(a==='autoMergeOpen'){rememberRoute('forge',el);heroOpen=null;renderedSheet='forge';$('sheetBody').innerHTML='';kept={learn:true};openSheet('forge');var lf=$('sheetBody').querySelector&&$('sheetBody').querySelector('.learnFold');if(lf&&lf.scrollIntoView)lf.scrollIntoView({block:'start'});return;}
    if(a==='autoMergeToggle'){
      skillTransaction(function(latest){var a=root.IAAutoMerge.settings(latest);if(a.v!==1)return false;a.enabled=!a.enabled;a.handled='';latest.autoMerge=a;return true;});return;
    }
    if(a==='autoMergeLock'){
      if(!H(id)||!d.heroes[id])return;
      skillTransaction(function(latest){var a=root.IAAutoMerge.settings(latest);if(a.v!==1||!latest.heroes[id])return false;if(a.protected[id])delete a.protected[id];else a.protected[id]=true;a.handled='';latest.autoMerge=a;return true;});
      if(open==='ovHero')showHero(id);return;
    }
    if(a==='autoMergeRun'){
      var planned=null;try{planned=JSON.parse(el.getAttribute('data-plan'));}catch(e){}
      if(skillTransaction(function(latest){return root.IAAutoMerge.apply(latest,planned,false);})){
        liveRefresh();toast(L.lang()==='en'?'Merged two spare memories. Companions and selected skill kept.':'기억 2개로 합성했어요. 동료와 선택한 스킬은 남아요.',3800);
      }return;
    }
    if (a === 'forgeOpen') { rememberRoute('forge',el); if (id) forge.target = id; heroOpen = null; openSheet('forge'); return; }
    if (a === 'forgeTarget') { if(d.skillWait)return; forge.target = id; forge.mats=[]; renderSheet(); return; }
    if (a === 'forgeAdd') { if (!d.skillWait && H(id) && forge.mats.indexOf(id)<0 && H(id).role===H(forge.target).role && IA.starOf(d,id)===IA.starOf(d,forge.target) && id!==forge.target && forge.mats.length < 2 && matLeft(id) > 0) forge.mats.push(id); IAA.soft(); renderSheet(); return; }
    if (a === 'skillDrop') { forge.mats=forge.mats.filter(function(x){return x!==id;});renderSheet();return; }
    if (a === 'skillPrepare') { skillTransaction(function(latest){return !!IA.prepareSkillSynth(latest,forge.target,forge.mats);});return; }
    if (a === 'skillTake') { var serial=+attr('serial'), choice=+attr('i'); skillTransaction(function(latest){return IA.chooseSkill(latest,serial,choice);});return; }
    if (a === 'skillCancel') { skillTransaction(function(latest){return IA.cancelSkillSynth(latest);});return; }
    if (a === 'forgeDrop') { forge.mats.splice(+attr('i'), 1); renderSheet(); return; }
    if (a === 'forgeClear') { forge.mats = []; renderSheet(); return; }
    if (a === 'forgeShow') { var gw = d.giftWait; if (gw) { rememberRoute('forgeReveal',el); showForge({ id: gw.id, k: gw.k, t: gw.t, old: IA.giftOf(d, gw.id), kept: false }); } return; }
    if (a === 'forgeKeep') { var wid = d.giftWait && d.giftWait.id; if (IA.keepGift(d, attr('new') === '1')) { liveRefresh(); toast(t('toast.giftKept', { name: nm(H(wid)) })); } if (afterChange(actionState) && !routeBack('forgeReveal')) openSheet('forge'); return; }
    if (a === 'forgeBack') { if (!routeBack('forgeReveal')) openSheet('forge'); return; }
    if (a === 'awaken') {
      var an = IA.awaken(d, id); if (!an) return;
      toast(t('toast.awaken', { name: nm(H(id)), n: fmt(an) }), 2800); IAA.join(); liveRefresh(); afterChange();
      if (heroOpen === id && open === 'ovHero') showHero(id); return;
    }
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
      rememberRoute('pick',el);
      showPick(t('pick.swap', { name: nm(H(id)) }), esc(t('pick.swapNote')), ids.map(function (x) { return { label: esc(nm(H(x))) + ' ' + starHTML(IA.starOf(d, x)) + ' · Lv ' + fmt(d.heroes[x].lv), sub: esc(nm(D.ROLES[H(x).role])) }; }), function (k) {
        var pp = IA.party(d); pp[k] = id; d.party = pp; liveRefresh(); afterChange(); back(); toast(t('toast.swapped'));
      });
      return;
    }
    if (a === 'slot') {
      var sl = attr('slot'), role = H(id).role, cur = d.heroes[id].g[sl];
      var cand = d.inv.filter(function (it) { return it.s === sl; }).sort(function (x, y) { return IA.itemScore(y, role) - IA.itemScore(x, role); }).slice(0, 60);
      var opts = cand.map(function (it) { var up = IA.itemScore(it, role) > IA.itemScore(cur, role); return { label: '<span style="color:' + D.RARITY[it.r].c + '">' + esc(L.itemName(it)) + '</span>' + (up ? ' <span class="up">▲</span>' : ''), sub: esc(L.itemLine(it)) + kitCompare(id,it) }; });
      if (cur) opts.push({ label: esc(t('pick.unequip')), sub: esc(t('pick.unequipNote')) });
      if (!opts.length) { toast(t('toast.noSlot', { slot: nm(D.SLOTS[sl]) })); return; }
      rememberRoute('pick',el);
      showPick(t('pick.slot', { name: nm(H(id)), slot: nm(D.SLOTS[sl]) }), cur ? esc(t('pick.now')) + ' ' + esc(L.itemName(cur)) + ' · ' + esc(L.itemLine(cur)) : '', opts, function (k) {
        var slotState = d, slotBefore = IA.power(d);
        if (k < cand.length) { if (!IA.equip(d, id, cand[k].id)) return; } else if (!IA.unequip(d, id, sl)) { toast(t('toast.bagFull')); return; }
        liveRefresh(); if (!afterChange(slotState)) return;
        if (inParty(id)) recordGrowth('gear', slotBefore, IA.power(d)); backToHero(id);
      });
      return;
    }
    if (a === 'equipPick') {
      var itemId = +attr('item'), it = null; d.inv.forEach(function (x) { if (x.id === itemId) it = x; });
      if (!it) return;
      var who = IA.party(d).concat(d.order.filter(function (x) { return d.heroes[x] && H(x) && !inParty(x); }));
      rememberRoute('pick',el);
      showPick(L.itemName(it), esc(L.itemLine(it)), who.map(function (x) {
        var cur2 = d.heroes[x].g[it.s], up = IA.itemScore(it, H(x).role) > IA.itemScore(cur2, H(x).role);
        return { label: esc(nm(H(x))) + (inParty(x) ? '' : ' (' + esc(t('pick.resting')) + ')') + (up ? ' <span class="up">▲ ' + esc(t('pick.better')) + '</span>' : ''), sub: esc(t('pick.now')) + ' ' + (cur2 ? esc(L.itemName(cur2)) + ' · ' + esc(L.itemLine(cur2)) : esc(t('pick.none'))) + kitCompare(x,it) };
      }), function (k) {
        var wearState = d, wearBefore = IA.power(d);
        if (!IA.equip(d, who[k], itemId)) return;
        gearReceipt = null; liveRefresh(); if (!afterChange(wearState)) return;
        if (inParty(who[k])) recordGrowth('gear', wearBefore, IA.power(d));
        back(); toast(t('toast.equipped', { name: nm(H(who[k])) }));
      });
      return;
    }
    if (a === 'fit') {
      var fo = [{ label: esc(t('hero.fitNone')), sub: '', fid: null }].concat(D.OUTFITS.map(function (o) {
        var ok2 = (d.returns | 0) >= o.need;
        return { label: '<span class="gem dot" style="display:inline-block;width:14px;height:14px;background:' + o.c + ';box-shadow:0 0 0 2px ' + o.trim + '"></span> ' + esc(nm(o)), sub: ok2 ? '' : esc(t('hero.fitLocked', { n: o.need })), disabled: !ok2, fid: o.id };
      }));
      rememberRoute('pick',el);
      showPick(t('hero.fitPick', { name: nm(H(id)) }), '', fo, function (k) {
        if (IA.setFit(d, id, fo[k].fid)) { liveRefresh(); afterChange(); toast(t('toast.fit', { name: nm(H(id)), fit: fo[k].fid ? nm(fitDef(fo[k].fid)) : t('hero.fitNone') })); }
        backToHero(id);
      });
      return;
    }
    if (a === 'pick') { var cb = pickCb; pickCb = null; if (cb) cb(+attr('i')); return; }
    if (a === 'sell') { gearReceipt = null; var v = IA.salvage(d, +attr('item')); if (v) { toast(t('toast.sold', { g: fmt(v.gold) }) + (v.embers ? ' · ' + t('word.ember') + ' +' + v.embers : '')); IAA.coin(); } afterChange(); return; }
    if (a === 'bagFilter' && sheet === 'bag' && !gearOffer) {
      var slotFilter = attr('slot'); if (['all', 'w', 'a', 'c'].indexOf(slotFilter) < 0) return;
      bagSlot = slotFilter; bagPage = 0; renderSheet(); focusGear('[data-act="bagFilter"][data-slot="' + bagSlot + '"]'); return;
    }
    if (a === 'bagPage' && sheet === 'bag' && !gearOffer) {
      var step = attr('step'); if (step !== '-1' && step !== '1') return;
      bagPage += +step; renderSheet();
      var same = '[data-act="bagPage"][data-step="' + step + '"]:not(:disabled)';
      focusGear($('sheetBody').querySelector(same) ? same : '[data-act="bagPage"]:not(:disabled)'); return;
    }
    if (a === 'autoEquipCancel' && sheet === 'bag') { gearOffer = null; renderSheet(); focusGear('[data-act="autoEquip"]'); return; }
    if ((a === 'autoEquip' || a === 'autoEquipConfirm') && sheet === 'bag') {
      var nextFit = IA.weaponFit(d), confirmFit = a === 'autoEquipConfirm';
      if (confirmFit && !gearOffer) return;
      if ((nextFit.confirm && !confirmFit) || (confirmFit && !sameWeaponFit(gearOffer, nextFit))) {
        gearOffer = nextFit.rows.length ? nextFit : null;
        if (confirmFit) toast(t('bag.fitChanged'));
        renderSheet(); focusGear(gearOffer ? '[data-gear-preview]' : '[data-act="autoEquip"]'); return;
      }
      var beforeGear = IA.power(d), gearResult = {}, m = IA.autoEquip(d, confirmFit, gearResult);
      gearOffer = null; gearReceipt = gearResult.weapon || null;
      if (m) liveRefresh();
      if (!afterChange(actionState)) return;
      toast(m ? t('toast.autoEquip', { n: m }) : t('toast.bestOn'));
      if (m) recordGrowth('gear', beforeGear, IA.power(d)); focusGear('[data-act="autoEquip"]'); return;
    }
    if (a === 'sellSpare') { gearReceipt = null; var r = IA.sellSpare(d); toast(r.n ? t('toast.soldSpare', { n: fmt(r.n), g: fmt(r.gold) }) : t('toast.nothingToSell')); afterChange(); return; }
    if (a === 'daily') { if (G.b.mode === 'daily') return; IA.startDaily(G); IAR.reset(); closeAll(); toast(t('toast.dailyIn')); afterChange(); return; }
    if (a === 'leaveDaily') { IA.leaveDaily(G); IAR.reset(); afterChange(); return; }
    if (a === 'regroup') {
      var from = +attr('n'), b = G.b;
      var offered = open === 'ovAway' && awayS && awayS.regroupFloor === from;
      var live = open === 'ovSheet' && sheet === 'map' && canRegroup();
      // The simulation continues under both panels. A stale choice must not skip a different fight.
      if ((!offered && !live) || b.mode !== 'farm' || b.n !== from || from <= 1 || d.att !== +attr('att') || b.phase === 'chest' || b.phase === 'wipe') {
        if (el) el.disabled = true;
        toast(t('regroup.changed')); return;
      }
      if (offered) awayS = null;
      d.auto = false;
      IA.setFloor(G, from - 1); IAR.reset(); closeAll();
      if (afterChange(actionState)) toast(t('toast.stay', { s: IA.stageCode(from - 1) }));
      return;
    }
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
      var un0 = homeUnlocks(), oldCombat = IA.power(d), oldPermanent = IA.globalMul(d), hu = [], hc = [], gn = IA.goHome(d, hu, hc); if (!gn) return;
      var hcn = 0; hc.forEach(function (x) { hcn += x.n; });
      G = IA.session(d); IAR.reset(); cheerClear(); lastLv = {};
      if (!afterChange(actionState)) return;
      sheet = null;
      recordGrowth('home', oldCombat, IA.power(d));
      showDone('<div class="homeArt">' + starSVG() + '</div><h2 id="returnTitle">' + esc(t('home.doneTitle')) + '</h2><p class="center">' + esc(t('home.doneLine', { n: fmt(gn) })) + '</p>' +
        homeRecap(oldCombat, IA.power(d), oldPermanent, IA.globalMul(d)) +
        (hu.length ? '<p class="center small">' + starHTML(IA.starCap(d) - 2) + ' ' + esc(t('home.stars', { n: hu.length })) + '</p>' : '') +
        (hcn ? '<p class="center small">' + esc(t('home.copies', { n: fmt(hcn) })) + '</p>' : '') +
        (un0 ? '<p class="center small up">' + esc(un0) + '</p>' : ''), 'home');
      IAA.join(); return;
    }
    if (a === 'openChest') { openChest(); return; }
    if (a === 'awayDbl') {
      var dr = awayS ? IA.doubleAway(d, awayS, Date.now()) : null; if (!dr) return;
      awayDoubled();
      return;
    }
    if (a === 'cgAwayAd') {
      var sA = awayS; if (!sA || sA.adDbl || !ADS || !ADS.rewarded) return;
      ADS.rewarded('awayX2', function (granted) {
        if (awayS !== sA || open !== 'ovAway') return;
        if (!granted) {
          toast(t('cg.noAd'), 2600);
          $('awayBtns').innerHTML = '<button class="big ready" data-act="awayOk">' + esc(t('title.continue')) + '</button>';
          focusAt($('awayBtns').querySelector && $('awayBtns').querySelector('[data-act=awayOk]'));
          return;
        }
        if (!guardWrite() || !IA.doubleAwayAd(d, sA)) return;
        awayDoubled();
      });
      return;
    }
    if (a === 'cgBoost') {
      if (!canAdOffer('boost') || boostLeft() > 0 || !boostsLeftToday()) return;
      ADS.rewarded('boost', function (granted) {
        if (!granted) toast(t('cg.noAd'), 2600);
        else {
          cgBoostEnd = Date.now() + CG_BOOST_MIN * 60000;
          try { if (LS) { LS.setItem(CG_BOOST_KEY, String(cgBoostEnd)); LS.setItem(CG_BOOST_DAY_KEY, IA.dayKey() + ':' + (boostsToday() + 1)); } } catch (e) { }
          G.boostT = Math.max(G.boostT, boostLeft()); IAA.ember(); toast(t('cg.boostGot', { m: CG_BOOST_MIN }), 3000);
        }
        hud(); if (sheet === 'camp' && open === 'ovSheet') renderSheet();
      });
      return;
    }
    // A rewarded offer at this chest replaces the midgame break here (never both at one break).
    // CrazyGames: the break is asked while the result panel is still up (play is not on screen yet), then the panel closes
    // under the ad screen and the fight waits for the ad. github.io keeps its order (close, then ask).
    if (a === 'awayOk') { var offered = !!(awayS && awayS.adOffer), brA = !!ADS && !offered && breakOk(); awayS = null; if (brA && CGM) ADS.breakAt('result', 'chest'); show(null); if (brA && !CGM) ADS.breakAt('result', 'chest'); nextOverlay(); return; }
    if (a === 'doneOk') { var brD = !!ADS && breakOk(), kindD = attr('kind') || 'result'; if (brD && CGM) ADS.breakAt('result', kindD); show(null); if (brD && !CGM) ADS.breakAt('result', kindD); nextOverlay(); return; }
  }
  // the chest's gold and memory copies were just counted twice (free daily ×2, or the CrazyGames ad ×2)
  function awayDoubled() {
    save(); hud(); dots(); IAA.cheer();
    var gEl = $('awayGold'); if (gEl) { gEl.setAttribute('data-count', awayS.gold * 2); countUp(gEl, awayS.gold); }
    var bg = $('awayBig'); if (bg && bg.classList) bg.classList.add('doubled');
    $('awayBtns').innerHTML = '<p class="center up"><b>' + esc(t('away.dblDone')) + '</b></p><button class="big ready" data-act="awayOk">' + esc(t('title.continue')) + '</button>';
    focusAt($('awayBtns').querySelector && $('awayBtns').querySelector('[data-act=awayOk]'));
  }
  function campDef(id) { for (var i = 0; i < D.CAMP.length; i++) if (D.CAMP[i].id === id) return D.CAMP[i]; return null; }
  function afterChange(actionState) {
    var records = IA.checkAch(d);
    // A late save conflict can adopt another tab's entire snapshot. Never render or announce the abandoned action.
    // A quota error keeps the same in-memory snapshot, so ordinary play and its unsaved warning still work.
    if (actionState) {
      save();
      if (d !== actionState) { toast(t('skill.stale')); return false; }
    }
    records.forEach(function (a) { toast(t('toast.record', { name: nm(a), e: a.e })); });
    checkMilestones(); if (sheet && open === 'ovSheet') renderSheet(); hud(); dots();
    if (!actionState) save();
    return true;
  }

  // ---------------------------------------------------------------- events from the game
  function lootReceipt(it,kept){if(!kept||typeof kept==='string')return;var msg=kept.salvaged?t('bag.protected',{a:L.itemName(it),b:L.itemName(kept.salvaged)}):it.r>=2?t('bag.soldIncoming',{a:L.itemName(it),g:fmt(kept.gold)}):null;if(msg){gearLootNotes.unshift(msg);gearLootNotes.length=Math.min(3,gearLootNotes.length);toast(msg,5000);}}
  function drain() {
    var ev = G.ev; if (!ev.length) return; G.ev = []; G.log.length = 0; drainingEvents=true;
    if (open !== 'ovTitle' && open !== 'ovDrill') IAR.onEvents(G, ev);
    var dirty = false;
    ev.forEach(function (e) {
      if (e.k === 'wave' && e.golden) plainCheer('golden', t('cheer.golden'), t('cheer.goldenSub', { x: IA.GOLDEN_X }), 'chGold', 2400, 20);
      if (e.k === 'kill' && e.golden) IAA.cheer();
      if (e.k === 'hit' && e.side === 'f') IAA.hit(e.crit);
      else if (e.k === 'kill') IAA.coin();
      else if (e.k === 'heal') IAA.heal();
      else if (e.k === 'skill') { if (H(e.id) && H(e.id).mix) IAA.mix(H(e.id).tune); else IAA.skill(); }
      else if (e.k === 'floorClear' && e.loot && e.loot.length) IAA.chest();
      else if (e.k === 'wave' && e.boss) IAA.boss();
      else if (e.k === 'clear') {
        dirty = true;
        // once per trip: passing the deepest stage ever reached says so right away, not only at the end
        if (e.first && (d.returns | 0) > 0 && (d.recRun | 0) !== (d.returns | 0)) {
          d.recRun = d.returns | 0;
          if (plainCheer('record', t('cheer.record'), t('cheer.recordSub', { s: IA.stageCode(e.n - 1) }), 'chRecord', 2800)) IAA.cheer();
          if (ADS && ADS.happy) ADS.happy();
        }
        if (e.first && e.boss) {
          toast(t('toast.bossFirst', { e: e.embers }), 3000);
          // a first boss win is a natural pause: an ad break may show here (never mid-fight, rarely, and only when ads are on)
          // (CrazyGames: the fight below stays still while that ad is asked for or plays, see adWaiting in the loop)
          var asked = false;
          if (ADS && !open && breakOk()) { ADS.setPlaying(false); asked = ADS.breakAt('next', 'boss'); ADS.setPlaying(true); }
          if (!asked && ADS && ADS.happy) ADS.happy();
        }
        // the first time going home opens (first clear of RETURN_AT on the first trip): say so before the next wall, not only once stuck
        if (e.first && e.n === IA.RETURN_AT && !(d.returns | 0)) plainCheer('homeOpen', t('cheer.homeOpen'), t('cheer.homeOpenSub'), 'chReady', 4200);
        e.loot.forEach(function(x){lootReceipt(x.it,x.kept);});
        e.loot.forEach(function (x) { if (x.it.r >= 2 && (x.kept === 'bag'||x.kept.kept==='bag')) toast(t('toast.found', { name: L.itemName(x.it) }), 3000); });
      } else if (e.k === 'join') { queueJoin(e.id); dirty = true; }
      else if (e.k === 'starUp') { starNews(e.ups); dirty = true; IAA.chest(); }
      else if (e.k === 'retreat') { lastChallengePower=IA.power(d); toast(t('toast.retreat', { s: IA.stageCode(e.n) }), 3200); dirty = true; }
      else if (e.k === 'ach') { var a = null; D.ACH.forEach(function (x) { if (x.id === e.id) a = x; }); if (a) toast(t('toast.record', { name: nm(a), e: a.e }), 3000); dirty = true; }
      else if (e.k === 'dailyDone') { if(e.reward&&e.reward.item)lootReceipt(e.reward.item,e.reward.kept); toast(e.first ? t('toast.dailyFirst', { name: L.itemName(e.reward.item) }) : t('toast.dailyAgain'), 3600); dirty = true; IAR.reset(); }
      else if (e.k === 'dailyEnd') { toast(t('toast.dailyEnd', { n: e.reached + 1 }), 3200); dirty = true; IAR.reset(); }
      else if (e.k === 'trained') { dirty = true; }
      else if (e.k === 'bond') { if (e.story) toast(t('toast.bondStory', { name: nm(H(e.id)), n: fmt(e.lv) }), 3200); else if (e.lv % 5 === 0) toast(t('toast.bond', { name: nm(H(e.id)), n: fmt(e.lv) }), 2400); dirty = true; }
      else if (e.k === 'copies') { if (e.got && e.got.length) toast(t('toast.copies', { names: e.got.map(function (x) { return nm(H(x.id)) + ' +' + x.n; }).join(', ') }), 2600); dirty = true; }
      else if (e.k === 'badge') { toast(t('toast.badge', { season: seasonLook().name }), 3600); IAA.chest(); dirty = true; }
    });
    // 2.5: a friend that just started to sparkle (a friend joining sparkling is told on its own card)
    if (!open) IA.shinyNew(d).forEach(function (id) {
      if (joinQ.indexOf(id) >= 0) return;
      IA.shinyTold(d, id); dirty = true; IAA.cheer();
      if (!cheer({ kind: 'shiny', html: '<canvas data-hero="' + id + '" width="108" height="108" class="chFace"></canvas><div class="chText"><b>' + esc(t('cheer.shiny')) + '</b><div class="small">' + esc(t('cheer.shinySub', { name: nm(H(id)), x: fmtMul(IA.SHINY_X) })) + '</div></div>', cls: 'chShiny', ms: 3200 }))
        toast(t('cheer.shinySub', { name: nm(H(id)), x: fmtMul(IA.SHINY_X) }), 3200);
    });
    if (dirty) { sheetDirty = true; hud(); dots(); checkMilestones(); }
    if ((joinQ.length || starQ.length) && !open) nextOverlay();
    drainingEvents=false;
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
    if (!ember.on || !guardWrite()) return;
    ember.on = false; $('ember').classList.add('hidden'); ember.next = 180 + Math.random() * 180;
    IA.boost(G, 30); IAA.ember(); toast(t('toast.ember'), 2600); hud();
  }

  // Standard pad navigation is a deliberately non-destructive path: only explicit safe actions are exposed.
  var pad = root.IAPad(), padShown = false, padUsed = false;
  var PAD_SAFE = {start:1,resume:1,lang:1,open:1,close:1,dismiss:1,back:1,hero:1,slot:1,forgeOpen:1,forgeBack:1,meet:1,lobby:1,awayOk:1,doneOk:1};
  function padSafe(el) {
    if (el.id === 'btnSettings' || el.tagName === 'SUMMARY') return true;
    return Object.prototype.hasOwnProperty.call(PAD_SAFE, el.getAttribute('data-act'));
  }
  function padHint(on) {
    if (on === padShown) return;
    padShown = on;
    if (doc.body && doc.body.classList) doc.body.classList.toggle('padConnected',on);
    if (!on) { padUsed=false; doc.body.classList.toggle('padUsed',false); }
  }
  function padAction(command) {
    if (!command) return;
    padUsed=true;doc.body.classList.toggle('padUsed',padUsed);
    if (command === 'pause' || command === 'back') {
      if (!open) { if (command === 'pause' && d.started) { closingOrigin=$('btnSettings'); openSettings(); } }
      else if (open !== 'ovAway' && open !== 'ovDone' && open !== 'ovTitle') dismiss();
      else if (open === 'ovTitle' && d.started) dismiss();
      return;
    }
    var host = open ? $(open) : $('app');
    if (!host || !host.querySelectorAll) return;
    var controls = Array.prototype.filter.call(host.querySelectorAll('button:not(:disabled), [role="button"][tabindex="0"], summary'), function (el) {
      return el.tabIndex >= 0 && el.getClientRects().length && el.closest && !el.closest('[inert], [hidden]') && padSafe(el);
    });
    if (!controls.length) return;
    var i = controls.indexOf(doc.activeElement);
    if (command === 'activate') {
      if (i < 0) { focusAt(controls[0]); return; }
      if (controls[i].tagName === 'SUMMARY' || controls[i].id === 'btnSettings' || controls[i].tagName === 'BUTTON') controls[i].click();
      else act(controls[i].getAttribute('data-act'), controls[i]);
      return;
    }
    var next = controls[i < 0 ? (command === 'prev' ? controls.length-1 : 0) : (i+controls.length+(command === 'prev' ? -1 : 1))%controls.length];
    focusAt(next);
    if (open && next.scrollIntoView) next.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function pollPad() {
    if (doc.hidden || adPause || adWaiting() || (doc.hasFocus && !doc.hasFocus())) { pad.reset(); padHint(false); return; }
    var nav=root.navigator, pads;
    try { if (nav && nav.getGamepads) pads=nav.getGamepads(); } catch (e) { /* Optional on some browsers. */ }
    var state=pad.poll(pads);padHint(state.present);padAction(state.command);
  }

  // ---------------------------------------------------------------- loop
  function loop(ts) {
    var dt = lastFrame ? Math.min(0.25, (ts - lastFrame) / 1000) : 0; lastFrame = ts; clock += dt;
    var mul = d.speed === 2 ? 2 : 1;
    pollPad();
    var adWait = adWaiting(), active = writable() && !doc.hidden, paused = adPause || adWait || open === 'ovSettings';
    if (cgBoostEnd) { var bl = boostLeft(); if (bl > 0) G.boostT = Math.max(G.boostT, bl); else cgBoostEnd = 0; }
    if (active && d.started && !paused) IA.step(G, dt * mul);
    if(active)drain(); if(active&&!adWait&&!adPause)maybeAutoMerge(); cheerTick(dt);
    if(open==='ovDrill')drillFrame(dt);
    else if (open === 'ovTitle') IAR.title($('titleScene'), dt, titleParty());
    else if (open === 'ovSheet' && sheet === 'camp' && camp3() && $('campCv') && $('campCv').getContext && root.IA3.near && root.IA3.near($('scene'))) { IAR.frame(G, 0, 0); root.IA3.hold($('scene')); IAR.title($('campCv'), dt, titleParty(), IA.campLook(d), function (id) { return (H(id) || { lv: 1 }).lv; }); }
    else if (open === 'ovSheet' && sheet === 'camp' && camp3() && $('campCv') && $('campCv').getContext) IAR.title($('campCv'), dt, titleParty(), IA.campLook(d), function (id) { return (H(id) || { lv: 1 }).lv; });
    else IAR.frame(G, paused ? 0 : dt * mul, paused ? 0 : dt);
    if (moodN++ % 20 === 0) tuneMood();
    if(active){if(!adWait)emberTick(dt);saveAcc += dt;if(saveAcc>5){saveAcc=0;save();}}
    uiAcc += dt; if (uiAcc > 0.4) { uiAcc = 0; hud(); if (open === 'ovSheet') { markCosts(); if (sheet === 'map' && !!$('sheetBody').querySelector('[data-act=regroup]') !== canRegroup()) sheetDirty = true; if (sheetDirty && sheet !== 'bag') renderSheet(); } }
    dotAcc += dt; if (dotAcc > 2) { dotAcc = 0; dots(); }
    if (root.requestAnimationFrame) root.requestAnimationFrame(loop);
  }
  function titleParty() { return d.order.filter(function (id) { return H(id); }).slice(0, 5); }
  function comeBack() {
    if(!writable())return;
    var now = Date.now(), gap = (now - (d.lastSeen || now)) / 1000;
    if (!d.started) { lastFrame = 0; return; }
    if (gap >= 60) {
      var nd = IA.markDay(d, now), s = IA.away(d, now); G = IA.session(d); IAR.reset(); hud(); dots(); save();
      if (s) { s.newDay = nd; showAway(s); }
    } else if (gap > 1) { G.quiet = true; IA.step(G, gap * (d.speed === 2 ? 2 : 1)); G.quiet = false; G.ev = []; G.log.length = 0; }
    lastFrame = 0;
  }

  // ---------------------------------------------------------------- settings and backup
  function openSettings() {
    $('optSound').checked = d.sound; if ($('optMusic')) { $('optMusic').checked = !!MUSIC && MUSIC.on(); $('rowMusic').classList.toggle('hidden', !MUSIC); } $('optFast').checked = d.speed === 2; $('optMotion').checked = d.reduce; $('optSell').checked = d.autoSell; if ($('optCheer')) $('optCheer').checked = d.cheers !== false; $('ioMsg').textContent = '';
    ['Gear', 'Awaken', 'Camp'].forEach(function (k) { if ($('optCare' + k)) $('optCare' + k).checked = careOpt()[k.toLowerCase()]; });
    if ($('optNight')) { $('optNight').checked = d.nightOn !== false; $('rowNight').classList.toggle('hidden', !IA.nightsOpen(d)); }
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
    if(!guardWrite()){$('ioMsg').textContent=t('io.cannot');return;}
    var r = new root.FileReader(), original = savedRaw;
    r.onload = function () {
      try {
        var s = IAS.readBackup(String(r.result));
        if(original!==savedRaw||!guardWrite()||!publish(s)){$('ioMsg').textContent=t('io.cannot');return;}
        // Adopt the imported save before anything (including pagehide) can write again.
        adoptSave(IAS.migrate(s),true);$('ioMsg').textContent=t('io.loaded');root.location.reload();
      }
      catch (e) { $('ioMsg').textContent = t('io.' + (e.code || 'unreadable')); }
    };
    r.readAsText(file);
  }

  // ---------------------------------------------------------------- wiring
  function wire() {
    toastRegions();
    // System accessibility changes apply immediately without changing the saved preference.
    try {
      if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', setMotionClass);
      else if (motionQuery && motionQuery.addListener) motionQuery.addListener(setMotionClass);
    } catch (e) { /* Browsers without media-query events still apply it on the next settings change. */ }
    doc.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null; if (!el || el.disabled) return;
      act(el.getAttribute('data-act'), el);
    });
    OVS.forEach(function (o) { var ov = $(o); if (ov && o !== 'ovTitle') ov.addEventListener('click', function (e) { if (e.target === ov) dismiss(); }); });
    doc.addEventListener('keydown', function (e) {
      // Do not treat browser shortcuts, an active IME composition, or an already handled key as game input.
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.key === 'Escape' || e.key === 'Esc') && !e.repeat) {
        if (dismiss()) { if (e.preventDefault) e.preventDefault(); }
        else if (!open && d.started) { if (e.preventDefault) e.preventDefault(); closingOrigin=$('btnSettings'); openSettings(); }
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute &&
          e.target.getAttribute('role') === 'button' && e.target.getAttribute('data-act') === 'hero' && e.preventDefault) {
        e.preventDefault(); if (!e.repeat) act('hero',e.target);
      }
      if (e.key !== 'Tab' || !open || !e.preventDefault) return;
      var dialog = $(open); if (!dialog || !dialog.contains || !dialog.querySelectorAll) return;
      var stops = Array.prototype.filter.call(dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"], summary'), function (el) {
        return el.tabIndex >= 0 && el.getClientRects && el.getClientRects().length;
      });
      if (!stops.length) return;
      var first = stops[0], last = stops[stops.length - 1], at = doc.activeElement;
      if (!dialog.contains(at) || (e.shiftKey ? at === first : at === last)) { e.preventDefault(); focusAt(e.shiftKey ? last : first); }
    });
    if (root.addEventListener) {
      root.addEventListener('popstate', onPop);
      root.addEventListener('storage',function(e){if(e.key===IAS.KEY||e.key===null)adoptRaw(readRaw());});
    }
    $('btnSettings').addEventListener('click', function () { if (!open) closingOrigin = $('btnSettings'); openSettings(); });
    $('ember').addEventListener('click', catchEmber);
    $('sheetBody').addEventListener('change', function (e) {
      var el = e.target;
      if (!el || sheet !== 'bag' || gearOffer) return;
      if (el.id === 'bagSort' && (el.value === 'effect' || el.value === 'rarity')) bagOrder = el.value;
      else if (el.id === 'bagCompanion' && IA.party(d).indexOf(el.value) >= 0) bagCompanion = el.value;
      else return;
      bagPage = 0; renderSheet(); focusGear('#' + el.id);
    });
    $('optSound').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} setSound($('optSound').checked); });
    // turning the music on while all sound is off turns the sound on too, so the switch always does something you can hear
    if ($('optMusic')) $('optMusic').addEventListener('change', function () { if (!MUSIC) return; if (MUSIC.set($('optMusic').checked) && !d.sound && guardWrite()) { setSound(true); $('optSound').checked = true; } });
    if (MUSIC) { MUSIC.sound(d.sound); MUSIC.start('company'); tuneMood(); }
    $('optFast').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} d.speed = $('optFast').checked ? 2 : 1; save(); });
    $('optMotion').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} d.reduce = $('optMotion').checked; IAR.setReduce(d.reduce); setMotionClass(); save(); });
    $('optSell').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} d.autoSell = $('optSell').checked; save(); });
    if ($('optCheer')) $('optCheer').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} d.cheers = $('optCheer').checked; if (!d.cheers) cheerClear(); save(); });
    ['Gear', 'Awaken', 'Camp'].forEach(function (k) { var o = $('optCare' + k); if (o) o.addEventListener('change', function () { if (!guardWrite()) { openSettings(); return; } if (!d.care) d.care = {}; d.care[k.toLowerCase()] = o.checked; todoKey = null; save(); }); });
    if ($('optNight')) $('optNight').addEventListener('change', function () { if(!guardWrite()){openSettings();return;} d.nightOn = $('optNight').checked; save(); });
    $('btnExport').addEventListener('click', exportBackup);
    $('btnImport').addEventListener('click', function () { if(guardWrite())$('fileImport').click(); });
    $('fileImport').addEventListener('change', function () { var f = $('fileImport').files && $('fileImport').files[0]; if (f) importBackup(f); });
    doc.addEventListener('visibilitychange',function(){
      pad.reset(); if(doc.hidden){leaveWriter();return;}
      if(managedSave)requestWriter();else comeBack();
    });
    if(root.addEventListener){
      root.addEventListener('blur',pad.reset);
      root.addEventListener('gamepaddisconnected',pad.reset);
      root.addEventListener('pagehide',function(){suspended=true;leaveWriter();});
      root.addEventListener('pageshow',function(){suspended=false;requestWriter();});
      root.addEventListener('focus',requestWriter);
      root.addEventListener('resize',function(){IAR.resize();});
    }
    if (ADS && ADS.onPause) { ADS.onPause(function () { adPause = true; IAA.pause(); }); ADS.onResume(function () { adPause = false; lastFrame = 0; IAA.resume(); }); }
    else if (ADS && ADS.hooks) ADS.hooks({ pause: function () { adPause = true; IAA.pause(); }, resume: function () { adPause = false; lastFrame = 0; IAA.resume(); } }); // CrazyGames GameAds
  }
  // the system "reduce motion" setting counts too
  function setMotionClass() {
    var calm = d.reduce || !!(motionQuery && motionQuery.matches);
    if (doc.body && doc.body.classList) doc.body.classList.toggle('calm', calm);
    IAR.setReduce(calm);
  }

  // ask the browser once to keep this game's save when space runs low (no prompt in most browsers; the answer does not matter)
  function askPersist() {
    if (d.persist) return; d.persist = true; save();
    try { var st = root.navigator && root.navigator.storage; if (st && st.persist) { var p = st.persist(); if (p && p.catch) p.catch(function () { }); } } catch (e) { }
  }
  function activateGame() {
    if(activated){comeBack();save();return;}
    activated=true;
    // Only an uninitialized canonical save reads v1; do it again after acquiring the write lease.
    if(savedRaw===null){var legacy=readRaw(IAS.LEGACY_KEY);if(legacy!=null)adoptSave(IAS.migrate(legacy),true);}
    var now=Date.now();
    // a brand new camp has enough gold for its first two trainings: the big button does something from the first second
    if(!d.created){d.created=now;if(savedRaw===null&&!d.started&&!d.gold&&!d.kills)d.gold=2*cheapest()+2;}
    var nd=IA.markDay(d,now), s=d.lastSeen&&d.started?IA.away(d,now):null;
    if(s)s.newDay=nd;
    d.lastSeen=now;G=IA.session(d);
    Object.keys(d.heroes).forEach(function(id){lastLv[id]=d.heroes[id].lv;});
    hud();dots();save();
    if(!d.started)show('ovTitle');
    else {askPersist();if(s)showAway(s);else if(open==='ovTitle')show(null);}
  }
  function boot() {
    G=IA.session(d);IAR.init($('scene'));IAA.set(d.sound);setMotionClass();
    wire();applyLang();hud();dots();
    if(IAR.setSeasonLook)IAR.setSeasonLook(seasonLook().kind);
    show(d.started?null:'ovTitle');
    if(managedSave)requestWriter();else activateGame();
    if(root.requestAnimationFrame)root.requestAnimationFrame(loop);
  }
  boot();

  // for tests
  root.IAUI = { G: function () { return G; }, d: function () { return d; }, act: act, loop: loop, comeBack: comeBack, showHero: showHero, openSheet: openSheet, setLang: setLang, open: function () { return open; }, catchEmber: catchEmber, ember: ember, _showJoin: showJoin, _starNews: starNews, _cheerTick: cheerTick, _hud: hud, _lead: expeditionLead, _plan: function(){return planPreview;}, _drill: function(){return drillRun;}, _dots: dots, _toast: toast, _drain: drain, _cheer: function () { return cheerOn ? cheerOn.kind : null; }, _cheerQ: function () { return cheerQ.length; }, _cheerReset: function () { cheerLast = {}; cheerClear(); } };
})(this);
