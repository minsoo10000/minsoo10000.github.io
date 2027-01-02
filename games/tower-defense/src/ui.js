/* 등불 정원 — UI, input, game loop, save. Random lanterns (rules 4): summon, place, merge, upgrade by kind. */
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

  function gameboxCheckpoint() { if (!G.st || G.st.result) return true; return saveRun(); }
  var LG = root.LG, VIEW = root.LGView, Plan = root.LGPlan, LGR = root.LGR, SND = root.LGA, LGS = root.LGS, I = root.LGI, ADS = root.GameAds, MUSIC = root.GameMusic || null;   // ../music.js, optional
  // CrazyGames build only (src/cg.js): rewarded offers and midgame breaks on result screens. Absent on github.io.
  var CGX = root.CG && root.LGCG || null;
  var doc = root.document;
  var $ = function (id) { return doc.getElementById(id); };
  var t = I.t, N = function (n) { return I.num(n); };
  var motionQuery = null;
  try { if (root.matchMedia) motionQuery = root.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { }
  var KEY = LGS.KEY, RUN_KEY = LGS.RUN_KEY;
  var RULES = 9;                 // challenge behavior remains the same (LG8 share codes)
  var ADVENTURE_RULES = LG.ADVENTURE_RULES, LEGACY_ADVENTURE_RULES = 9;

  // ------------------------------------------------------------ storage
  // CrazyGames build: window.GAMEBOX_STORE is the SDK's data module (same calls), set before this file runs
  function store() { return root.GAMEBOX_STORE || root.localStorage; }
  function lsGet(k) { try { return store().getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { store().setItem(k, v); } catch (e) { /* private mode */ } }
  function lsDel(k) { try { store().removeItem(k); } catch (e) { /* */ } }
  var runStore = { get: lsGet, set: lsSet, del: lsDel };
  var prog = loadProg();
  function loadProg() {
    var raw = lsGet(KEY), d = LGS.migrate(raw);
    // older saves: the furthest stage reached comes from the cleared stages
    for (var id in d.cleared) { var ix = LG.stageIndex(/^\d+$/.test(id) ? +id : id); if (ix > d.bestStage) d.bestStage = ix; }
    if (d.run && (d.run.at == null || !LG.getMap(d.run.at))) d.run = null;
    if (!/"shake"/.test(raw || '') && reduced()) d.shake = false;
    return d;
  }
  var persistAsked = false;
  function saveProg() {
    lsSet(KEY, JSON.stringify(LGS.trimDaily(prog)));
    if (!persistAsked) { persistAsked = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* */ } }
  }
  function reduced() { return !!(motionQuery && motionQuery.matches); }
  function opened() { return prog.bestStage >= 0 || !!prog.cleared[0]; }
  function stageText(id) { return I.stage(id); }

  // ------------------------------------------------------------ helpers
  var toastT = 0;
  function toast(msg, duration) {
    var e = $('toast'); e.textContent = msg; e.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, duration || 1900);
  }
  var toastLaterT = 0;
  function toastLater(m) { clearTimeout(toastLaterT); toastLaterT = setTimeout(function () { if (['pickOv', 'pageOv', 'newOv'].some(function (o) { return $(o).classList.contains('on'); })) toastLater(m); else toast(m); }, 350); }   // a note waits while a choice is open, or it would lie over the cards and be gone before the garden shows
  var SCREENS = ['title', 'maps', 'guide', 'shop', 'game'];
  function show(id) {
    endHold();   // leaving a screen must never leave its purchases running
    dismissDatedReplacement(false);
    var fresh = id !== 'game' && !$(id).classList.contains('on');
    SCREENS.forEach(function (s) { $(s).classList.toggle('on', s === id); });
    if (fresh) $(id).scrollTop = 0;   // a page opened again starts at its first line
    if (ADS) ADS.setPlaying(id === 'game' && G.st && !G.st.result && !G.paused);
    if (id === 'title') drawTitle();
    tuneMood();
  }
  function onScreen(id) { return $(id).classList.contains('on'); }
  function bump(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
  function sfx(n, a) { SND.play(n, a); }
  function setSoundIcons() {
    $('bSound').innerHTML = '<svg><use href="#i-snd-' + (prog.sound ? 'on' : 'off') + '"/></svg>';
    $('pSound').classList.toggle('on', prog.sound); $('sSound').classList.toggle('on', prog.sound);
    var tune = !!MUSIC && MUSIC.on(); $('pMusic').classList.toggle('on', tune); $('sMusic').classList.toggle('on', tune);
    ['pSound','sSound','pMusic','sMusic','pDmg','sDmg','pShake','sShake','pAuto','sAuto'].forEach(function (id) { $(id).setAttribute('aria-pressed', String($(id).classList.contains('on'))); });
    $('pDmg').classList.toggle('on', prog.dmg); $('sDmg').classList.toggle('on', prog.dmg);
    $('pShake').classList.toggle('on', prog.shake); $('sShake').classList.toggle('on', prog.shake);
    $('pAuto').classList.toggle('on', autoOn()); $('sAuto').classList.toggle('on', autoOn());
    $('pAuto').classList.toggle('autoglow', autoOn()); $('sAuto').classList.toggle('autoglow', autoOn());
    Array.prototype.forEach.call($('sLang').children, function (b) { b.classList.toggle('on', b.dataset.l === I.lang); });
  }
  ['pMusic','sMusic','pSound','pDmg','pShake','pAuto','sSound','sDmg','sShake','sAuto'].forEach(function(id) {
    var b=$(id); if (!b) return; b.parentElement.addEventListener('click',function(e) { if(!b.contains(e.target)) b.click(); });
  });
  function toggleShake() { prog.shake = !prog.shake; saveProg(); setSoundIcons(); if (G.r) G.r.shakeMul = prog.shake ? 1 : 0; }
  function toggleSound() { prog.sound = SND.set(!prog.sound); saveProg(); setSoundIcons(); sfx('tap'); if (MUSIC) MUSIC.sound(prog.sound); }
  // turning the music on while all sound is off turns the sound on too, so the switch always does something you can hear
  function toggleMusic() { if (!MUSIC) return; var on = MUSIC.set(!MUSIC.on()); if (on && !prog.sound) toggleSound(); setSoundIcons(); sfx('tap'); }
  // the tune follows the garden: quiet on the title and while preparing, a beat during a wave, drums for a big shadow
  function tuneMood() {
    if (!MUSIC) return;
    var st = G.st;
    if (!onScreen('game') || !st) return MUSIC.mood('menu');
    if (G.paused || st.result) return MUSIC.mood('menu');
    var boss = st.enemies.some(function (e) { return LG.ENEMIES[e.type].boss; });
    MUSIC.mood(boss ? 'tense' : st.enemies.length || st.queue.length ? 'play' : 'calm');
  }
  function toggleAuto() { prog.autoWave = !autoOn(); saveProg(); setSoundIcons(); G.autoAt = null; G.dirty = true; if (G.st) syncWaveFlow(G.st); }
  function toggleDmg() { prog.dmg = !prog.dmg; saveProg(); setSoundIcons(); if (G.r) G.r.showDamage = prog.dmg; }
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function icon(kind, type, size, lvl, g) {
    var c = doc.createElement('canvas'); c.style.width = c.style.height = size + 'px';
    requestAnimationFrame(function () { LGR.iconCanvas(c, kind, type, lvl, g); });
    return c;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tname(type) { return I.tower(type).name; }

  // ------------------------------------------------------------ language
  function setLang(l) {
    I.set(l); I.apply(doc); syncGameboxNav(I.lang === 'ko'); setSoundIcons();
    if (onScreen('title')) drawTitle();
    if (onScreen('maps')) renderMaps(MV.chap);
    if (onScreen('guide')) renderGuide();
    if (onScreen('shop')) renderShop();
    if (onScreen('game') && G.st) { lastPreviewKey = ''; G.handKey = ''; G.kupKey = ''; G.dirty = true; syncRunSeason(G.st); hud(); syncTerrainNote(G.st); }
    toast(t('lang.switched'));
  }

  // ------------------------------------------------------------ title
  var TA = { raf: 0, time: 0, last: 0, scene: null, dpr: 0 };
  function drawTitleArt(time) {
    var cv = $('titleArt'), w = 340, h = 214, art = root.LGArt;
    // as many dots as the picture is shown with: on a wide screen it fills the window, four times its drawing size
    var dpr = Math.min(4.5, Math.max(1, (cv.clientWidth || w) / w, (cv.clientHeight || h) / h) * Math.min(2.5, root.devicePixelRatio || 1));
    if (root.LG3 && root.LG3.on && root.LG3.title(cv, time)) return;
    cv.style.opacity = '';
    if (TA.dpr !== dpr) {
      cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr);
      var c = doc.createElement('canvas'); c.width = cv.width; c.height = cv.height;
      var bg = c.getContext('2d'); bg.scale(dpr,dpr); art.title(bg,w,h);
      TA.scene = c; TA.dpr = dpr;
    }
    var g = cv.getContext('2d'); if (!g) return;
    g.setTransform(1,0,0,1,0,0); g.drawImage(TA.scene,0,0); g.setTransform(dpr,0,0,dpr,0,0);
    LGR.drawGardenDeco(g, decoCount(), w, h, time);
    art.glaze(g, '#ffd69c', 181, 120, 75, .86);
    LGR.drawLamp(g, 183, 135, 68, time, 1, 0);
    LGR.drawTower(g, 'spark', 1, 111, 158, 37, 0, time);
    LGR.drawTower(g, 'frost', 1, 245, 157, 36, -1, time);
    LGR.drawTower(g, 'needle', 1, 141, 119, 25, -1, time);
    LGR.drawTower(g, 'hive', 0, 221, 123, 26, -1, time);
    for (var i = 0; i < 9; i++) {
      var x = w*(.18 + .66*((i*.37)%1)) + Math.sin(time*(.5+i*.1)+i)*8;
      var y = h*(.15 + .66*((i*.61)%1)) + Math.cos(time*(.4+i*.07)+i*2)*7;
      art.glaze(g, '#c9ebad', x, y, 6, .49+.25*Math.sin(time*1.8+i));
    }
  }
  function titleLoop(ts) {
    if (!onScreen('title')) { TA.raf = 0; return; }
    if (reduced()) { TA.raf = 0; TA.last = 0; drawTitleArt(0.5); return; }
    var dt = TA.last ? Math.min(0.05, (ts - TA.last) / 1000) : 0; TA.last = ts; TA.time += dt;
    drawTitleArt(TA.time);
    TA.raf = requestAnimationFrame(titleLoop);
  }
  function drawTitle() {
    I.apply(doc);
    if (reduced()) { if (TA.raf) cancelAnimationFrame(TA.raf); TA.raf = 0; TA.last = 0; drawTitleArt(0.5); }
    else if (!TA.raf) { TA.last = 0; TA.raf = requestAnimationFrame(titleLoop); }
    var adv = savedRun('adventure');
    var at = adv ? adv.map : prog.run ? prog.run.at : null;
    $('btnPlay').classList.toggle('returning', at != null);
    $('playLabel').textContent = at != null ? t('title.continue') : t('title.start');
    $('playSub').textContent = at != null ? t('title.runAt', { s: stageText(at) }) + (adv && adv.wave ? ' · ' + t('hud.wave') + ' ' + adv.wave : '') : opened() ? '' : t('title.firstTime');
    $('runPreview').hidden = !adv;
    if (adv) {
      $('runPlace').textContent = stageText(adv.map) + ' · ' + t('native.wave', { n: N(adv.wave), total: N(LG.totalWaves(adv)) });
      $('runParty').textContent = t('native.party', { n: N(adv.towers.length), l: N(adv.lives), g: N(adv.gold) });
    }
    $('titleReturnHint').textContent = adv ? t(adv.enemies.length+adv.queue.length ? 'audit.saved' : 'audit.savedIdle', {n:N(adv.enemies.length+adv.queue.length),g:N(adv.gold)}) : prog.run ? t('audit.carryResume') : prog.bestStage >= 0 ? t('audit.fresh') : t('cg.firstGoal');
    $('trophyText').textContent = prog.bestStage >= 0 ? t('title.best', { s: stageText(LG.stageAt(prog.bestStage)) }) : at != null ? t('title.runAt', { s: stageText(at) }) : t('title.bestNone');
    $('trophy').classList.toggle('none', prog.bestStage < 0);
    $('trophy').hidden = prog.bestStage < 0 && at != null;   // before the first clear it would only repeat the Continue button
    $('shardText').textContent = t('title.shards', { n: N(prog.shards) });
    $('shopInfo').textContent = N(prog.shards);
    drawGift();
    var bk = bookCount();
    $('guideInfo').textContent = bk.a + '/' + bk.b;
    var dn = decoCount();
    $('decoText').textContent = dn ? t('title.deco', { n: N(dn) }) : t('title.decoNone');
    drawDaily(); drawWeekly(); drawSeason();
  }
  // the daily present: light shards for coming back
  var GIFT_SHARDS = [5, 8, 10, 14, 18, 22, 40];
  function drawGift() {
    if (!root.GameGift) return;
    root.GameGift.card($('title'), {
      key: 'lantern', before: $('runPreview'), lang: function () { return I.lang; },
      show: function () { return prog.bestStage >= 0 || (prog.runs || 0) > 0; },
      label: function (day) { return t('gift.shards', { n: N(GIFT_SHARDS[day - 1]) }); },
      onClaim: function (day) { prog.shards += GIFT_SHARDS[day - 1]; saveProg(); sfx('coin'); drawTitle(); }
    });
  }
  function savedRun(mode) {
    LGS.migrateRun(runStore);
    return LGS.readRun(runStore, mode);
  }

  // ------------------------------------------------------------ today's map and the weekly rule
  function datedMode(weekly) {
    var key = weekly ? LG.weekKey() : LG.dayKey(), mode = weekly ? 'weekly' : 'daily';
    return { key:key, mode:mode, field:weekly ? 'week' : 'daily', label:weekly ? I.week : function (day) { return Math.floor(day / 10000) + " · " + I.day(day); },
      rule:weekly ? LG.weeklyRule(key) : LG.dailyRule(key, RULES), record:prog[mode][key],
      launch:function () { return weekly ? LG.weeklyGame(key, RULES) : LG.dailyGame(key, RULES); } };
  }
  // where the window leaves one line, whole parts of a challenge's line step back from the end instead of a word cut by dots
  function fitDated(info) {
    var parts = info.textContent.split(' · '), n = parts.length;
    info.textContent = parts.join(' · ');
    while (n > 1 && info.scrollHeight > info.clientHeight + 6) {   // half a line: some fonts stand a little taller than theirs
      n--; info.textContent = parts.slice(0, n).join(' · ');
      var rest = el('span', '', ''); rest.hidden = true; rest.textContent = ' · ' + parts.slice(n).join(' · '); info.appendChild(rest);
    }
    // not even the name of the map fits: rather no line than half a word (screen readers still find it)
    if (!info.closest('button:disabled') && info.scrollHeight > info.clientHeight + 6) { var all = el('span', '', ''); all.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'; all.textContent = parts.join(' · '); info.textContent = ''; info.appendChild(all); }
  }
  window.addEventListener('resize', function () { ['dailyInfo', 'weeklyInfo'].forEach(function (id) { if ($(id)) fitDated($(id)); }); });
  function drawDated(weekly) {
    var cfg = datedMode(weekly), tag = weekly ? 'Weekly' : 'Daily';
    var btn = $('btn' + tag), info = $(cfg.mode + 'Info'), next = $('new' + tag), run = opened() ? savedRun(cfg.mode) : null;
    btn.disabled = !opened();
    var prior = run && (run[cfg.field] !== cfg.key || run.rival);
    next.hidden = !prior;
    btn.querySelector('b').textContent = prior ?
      t('cg.datedResume', { mode:t('title.' + cfg.mode), date:cfg.label(run[cfg.field]) }) : t('title.' + cfg.mode);
    var map = run ? run.map : cfg.rule.map;
    if (!weekly) {
      var cv = $('dailyMap');
      cv.style.display = opened() ? '' : 'none'; btn.querySelector('.mi').classList.toggle('sealed', !opened());
      if (opened() && cv.getAttribute('data-map') !== String(map)) {
        cv.setAttribute('data-map', String(map)); requestAnimationFrame(function () { LGR.mapThumb(cv, map); });
      }
    }
    if (!opened()) { info.textContent = t('title.locked'); return; }
    var rule = !run ? cfg.rule : weekly ? LG.weeklyRule(run.week) : LG.dailyRule(run.daily, run.rules);
    var full = info.textContent = challengeDetail(I.map(map).name, weekly ? I.wmod(rule.mod) : I.dmod(rule.mod), cfg.record, run);
    btn.setAttribute('aria-label', btn.querySelector('b').textContent + ' · ' + full);
    requestAnimationFrame(function () { fitDated(info); });
    next.textContent = t('cg.datedNew', { mode:t('title.' + cfg.mode) });
  }
  function drawDaily() {
    $('title').classList.toggle('challenges-open', opened());
    drawDated(false);
  }
  function drawWeekly() { drawDated(true); }
  function startDated(weekly, replace) {
    var cfg = datedMode(weekly);
    LGS.migrateRun(runStore);
    var expected = LGS.runSnapshot(runStore, cfg.mode), run = LGS.readRun(runStore, cfg.mode);
    if (replace) {
      if (!run || (run[cfg.field] === cfg.key && !run.rival)) { drawDated(weekly); return false; }
      pendingDated = { cfg:cfg, expected:expected, weekly:weekly };
      var trigger = $('new' + (weekly ? 'Weekly' : 'Daily')), panel = $('datedConfirm');
      trigger.after(panel);
      $('datedConfirmText').textContent = t('cg.datedReplace', { mode:t('title.' + cfg.mode), date:cfg.label(run[cfg.field]) });
      panel.hidden = false;
      $('datedKeep').focus();
      return false;
    }
    return startGame(run || cfg.launch(), expected, false);
  }
  var pendingDated = null;
  function dismissDatedReplacement(focus) {
    if (!pendingDated) return;
    var last = pendingDated; pendingDated = null;
    $('datedConfirm').hidden = true;
    if (focus) $('new' + (last.weekly ? 'Weekly' : 'Daily')).focus();
  }
  function acceptDatedReplacement() {
    var pending = pendingDated;
    if (!pending) return;
    dismissDatedReplacement(true);
    if (datedMode(pending.weekly).key !== pending.cfg.key) {
      drawDated(pending.weekly); toast(t('cg.datedConflict')); return;
    }
    startGame(pending.cfg.launch(), pending.expected, true);
  }
  function startDaily() { return startDated(false, false); }
  function startWeekly() { return startDated(true, false); }
  function challengeDetail(map, mod, record, run) {
    var progress = run ? t('cg.challengeResume', { n:N(run.wave) }) : record ? t('daily.rec', { n:N(record.s) }) : t('cg.challengeGoal');
    return map + ' · ' + mod.name + ' · ' + I.coin(mod.desc) + ' · ' + progress;
  }
  function recordRun(st) {
    var sc = LG.runScore(st), book = st.week ? prog.weekly : prog.daily, key = st.week || st.daily, rec = book[key], code = LG.shareCode(st);
    var isNew = !rec || sc > rec.s;
    if (isNew) { book[key] = { s: sc, c: code }; saveProg(); }
    return { score: sc, best: isNew ? sc : rec.s, isNew: isNew, code: code };
  }
  function runTitle(st) {
    if (st.week) { var w = LG.weeklyRule(st.week); return t('wave.weekly') + ' ' + I.week(st.week) + ' · ' + I.wmod(w.mod).name; }
    var r = LG.dailyRule(st.daily, st.rules); return t('wave.daily') + ' ' + I.day(st.daily) + ' · ' + I.dmod(r.mod).name;
  }
  function shareText(st, sc, code) {
    // inside CrazyGames the page address is not ours to hand out: share the code alone (friends paste it in Settings)
    var url = root.CG ? code : root.location.href.split('#')[0] + '#v=' + code;
    return t('share.text', { title: runTitle(st), n: sc, url: url });
  }
  function copyText(text, okMsg) {
    function fallback() { var ta = $('bText'); ta.value = text; ta.select(); try { doc.execCommand('copy'); toast(okMsg); } catch (e) { toast(t('copy.fail')); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback); else fallback();
  }
  function shareResult(text) {
    if (navigator.share && !root.CG) { navigator.share({ text: text }).catch(function () { /* closed */ }); return; }
    copyText(text, t('copy.shared'));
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
      toast(t('bk.saved'));
    } catch (e) { toast(t('bk.saveFail')); }
  }
  function importBackup(text) {
    var r = LGS.readBackup(text);
    if (!r.ok) { toast(r.err === 'empty' ? t('bk.empty') : t('bk.bad')); return false; }
    // A legacy-only backup restores the run to its real destination even
    // when a newer save of that same mode already exists on this device.
    var legacy = r.entries[RUN_KEY], legacyMode = null;
    if (legacy != null) {
      legacyMode = LGS.runMode(JSON.parse(legacy));
      var destination = LGS.RUN_SLOTS[legacyMode];
      if (destination && r.entries[destination] == null) r.entries[destination] = legacy;
    }
    var keys=Object.keys(r.entries), before={}, changed=[], ls=store();
    try {
      keys.forEach(function(k){before[k]=ls.getItem(k);});
      keys.forEach(function(k){
        if(before[k]===r.entries[k])return;
        changed.push(k);ls.setItem(k,r.entries[k]);
        if(ls.getItem(k)!==r.entries[k])throw new Error('backup readback');
      });
    } catch(writeError) {
      var restored=true;
      changed.reverse().forEach(function(k){try{
        if(ls.getItem(k)===before[k])return;
        if(before[k]===null)ls.removeItem(k);else ls.setItem(k,before[k]);
        if(ls.getItem(k)!==before[k])restored=false;
      }catch(rollbackError){restored=false;}});
      $('bText').value=String(text||'');
      toast(t(restored?'bk.writeFail':'bk.rollbackFail'));return false;
    }
    prog = loadProg(); SND.set(prog.sound); setSoundIcons(); drawTitle();
    toast(t('bk.loaded'));
    return true;
  }

  // ------------------------------------------------------------ a friend's code
  function verifyCode(text) {
    var m = /LG[1-8]-[0-9a-z._-]+/.exec(String(text || '').replace(/\s+/g, ''));
    var out = $('vOut'), go = $('vPlay');
    go.style.display = 'none'; G.challenge = null;
    if (!m) { out.textContent = t('vf.none'); return; }
    out.textContent = t('vf.running');
    setTimeout(function () {
      var v = LG.verifyShare(m[0]);
      if (v.err) { out.textContent = t('vf.broken'); return; }
      var mapName = I.map(v.rule.map).name;
      var head = (v.kind === 'w' ? t('vf.weekHead', { w: I.week(v.week), mod: I.wmod(v.rule.mod).name }) : t('vf.dayHead', { d: I.day(v.day), mod: I.dmod(v.rule.mod).name })) + ' · ' + esc(mapName);
      var mine = v.kind === 'w' ? prog.weekly[v.week] : prog.daily[v.day];
      out.innerHTML = head + '<br>' + (v.ok ? '✅ ' + t('vf.ok', { n: '<b>' + v.claimed + '</b>' }) : '❌ ' + t('vf.bad', { a: v.score, b: v.claimed })) + (mine ? '<br>' + t('vf.mine', { n: mine.s }) : '');
      if (v.rules >= 4) {
        G.challenge = { kind: v.kind, rules: v.rules, day: v.day, week: v.week, score: v.ok ? v.claimed : v.score };
        go.textContent = t('vf.play', { n: G.challenge.score + 1 });
        go.style.display = '';
      }
    }, 30);
  }
  function startChallenge(c) {
    var st = c.kind === 'w' ? LG.weeklyGame(c.week, c.rules) : LG.dailyGame(c.day, c.rules);
    st.rival = { s: c.score };
    if (startGame(st)) $('verifyOv').classList.remove('on');
  }

  // ------------------------------------------------------------ the adventure
  function startAdventure() {
    // The title may have been left open in another tab while a stage was cleared.
    prog = loadProg();
    var run = savedRun('adventure');
    if (run) { startGame(run); return; }
    // the page was closed before a chapter's present was chosen: it is still waiting, so ask again before the next stage
    if (prog.run && prog.run.gift > 0 && prog.run.chain && Array.isArray(prog.run.chain.bag) && LG.getMap(prog.run.at)) { askTreasure(); return; }
    if (prog.run && prog.run.at != null && LG.getMap(prog.run.at)) { startStage(prog.run.at, prog.run.chain, continuationRules(prog.run)); return; }
    newAdventure();
  }
  // A new adventure begins at 1-1. Whoever has cleared enough of it may pass the first few stages; the records of such
  // an adventure (furthest stage, stars, season, garden decorations) stay apart, so 1-1 keeps its meaning.
  function newAdventure() {
    var n = LG.headStart(prog.bestStage + 1);
    if (!n) { startStage(LG.stageAt(0), null); return; }
    var at = LG.stageAt(n), opts = { meta: prog.meta, season: seasonGift() }, skip = $('headSkip'), full = $('headFull');
    var best = function (i) { return i >= 0 ? '<span>' + esc(t('title.best', { s: stageText(LG.stageAt(i)) })) + '</span>' : ''; };
    skip.innerHTML = '<b>' + esc(t('head.from', { s: stageText(at) })) + '</b><span>' + esc(t('head.gift', { g: N(LG.headGold(n, opts)), n: N(n) })) + '</span>' + best(prog.headBest);
    full.innerHTML = '<b>' + esc(t('head.from', { s: stageText(LG.stageAt(0)) })) + '</b><span>' + esc(t('head.full')) + '</span>' + best(prog.bestStage);
    var go = function (chain) { return function () { sfx('tap'); $('headOv').classList.remove('on'); startStage(chain ? at : LG.stageAt(0), chain); }; };
    skip.onclick = go(LG.headChain(n, opts)); full.onclick = go(null);
    $('headBack').onclick = function () { sfx('tap'); $('headOv').classList.remove('on'); show('title'); };
    $('headOv').classList.add('on'); skip.focus({ preventScroll: true });
  }
  function seasonGift() { var s = seasonNow(); return s ? { id: s.id, key: s.seasonKey, stat: s.modifier.stat, mult: s.modifier.mult } : undefined; }
  function continuationRules(run) {
    var version = run.rules;
    return Number.isInteger(version) && version >= 4 && version <= ADVENTURE_RULES ? version : LEGACY_ADVENTURE_RULES;
  }
  function startStage(id, chain, rules) {
    var st = LG.createGame(id, { seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, rules: rules == null ? ADVENTURE_RULES : rules, meta: prog.meta, chain: chain || undefined,
      first: ADVENTURE_RULES >= 13 && !chain && !prog.runs && !(prog.bestStage >= 0) ? 1 : 0, season: seasonGift() });
    st.adv = 1;
    startGame(st);
    // The season benefit belongs in the resource rail, never over a path.
  }
  // ------------------------------------------------------------ seasons from the game box calendar (optional file)
  function seasonNow() {
    try {
      var s = root.GameSeason && root.GameSeason.current && root.GameSeason.current();
      return s && s.modifier && s.seasonKey ? s : null;
    } catch (e) { return null; }
  }
  function seaName(s) { return I.lang === 'en' ? s.nameEn : s.nameKo; }
  function seaGift(s) { return (I.lang === 'en' ? s.modifier.en : s.modifier.ko) || ''; }
  // The title advertises today's event. The run rail names only the modifier this save actually applies.
  // Read historical names from definitions, never infer a festival from the shared base-season key.
  function savedSeasonName(id) {
    var calendar = root.GameSeason;
    var defs = calendar && [calendar.SEASONS, calendar.FESTIVALS];
    for (var i = 0; defs && i < defs.length; i++) {
      var list = defs[i];
      if (!Array.isArray(list)) continue;
      for (var j = 0; j < list.length; j++) if (list[j] && list[j].id === id) {
        return seaName(list[j]) || t('sea.runName');
      }
    }
    return t('sea.runName');
  }
  var RUN_SEASON_LABELS = { gold:'sea.runGold', hp:'sea.runHearts', speed:'sea.runSpeed', luck:'sea.runLuck', xp:'sea.runShards', drops:'sea.runShards' };
  function syncRunSeason(st) {
    var rail = $('seasonResource'), sea = LG.cleanSeason(st.sea), gift = '';
    var key = sea && Object.prototype.hasOwnProperty.call(RUN_SEASON_LABELS, sea.stat) && RUN_SEASON_LABELS[sea.stat];
    if (key && sea.mult > 1) {
      var bonus = sea.stat === 'luck' ? Math.round((sea.mult - 1) * 10) : Math.round((sea.mult - 1) * 100);
      if (bonus > 0) gift = t(key, { n: N(bonus) });
    }
    rail.textContent = gift ? t('sea.start', { name:savedSeasonName(sea.id), gift:gift }) : '';
    rail.hidden = st.wave !== 0 || !gift;
  }
  function noteSeason(st) {
    if (!st.sea || !st.sea.key || st.daily || st.week || st.head) return;
    var i = LG.stageIndex(st.map); if (!(i >= 0)) return;
    prog.sea = prog.sea || {};
    var keys = Object.keys(prog.sea);
    if (keys.length > 40) keys.sort().slice(0, keys.length - 40).forEach(function (k) { delete prog.sea[k]; });
    if (!(prog.sea[st.sea.key] >= i)) prog.sea[st.sea.key] = i;
  }
  function drawSeason() {
    var s = seasonNow(), chip = $('seaChip');
    if (!chip) return;
    if (!s) { chip.hidden = true; return; }
    chip.hidden = false;
    chip.style.setProperty('--sa', s.palette && s.palette.accent || '#e8a23c');
    $('seaName').textContent = seaName(s);
    $('seaGift').textContent = seaGift(s);
    var more = s.daysLeft > 0 ? t('sea.left', { n: N(s.daysLeft) }) : t('sea.lastDay');
    var best = prog.sea && prog.sea[s.seasonKey];
    if (best >= 0) more += ' · ' + t('sea.best', { s: stageText(LG.stageAt(best)) });
    $('seaMore').textContent = more;
  }
  function giveUp() {
    var st = G.st; if (!st || st.result) return;
    st.result = 'lose'; st.quit = 1;
    $('pauseOv').classList.remove('on'); $('game').removeAttribute('inert'); G.paused = false;
    endGame();
  }

  // ------------------------------------------------------------ map of the adventure (to look at; every adventure starts at 1-1)
  var NODE_POS = [[18, 11], [50, 11], [82, 11], [82, 36], [50, 36], [18, 36], [18, 61], [50, 61], [82, 61], [50, 87]];
  var MV = { chap: 1, sel: null };
  function maxChap() { return Math.max(LG.CHAPTERS.length, Math.floor(Math.max(0, prog.bestStage + 1) / LG.STAGE_N) + 1); }
  function renderMaps(chap, sel) {
    var previewRules = prog.run ? continuationRules(prog.run) : ADVENTURE_RULES;
    var here = prog.run ? prog.run.at : null, hereI = here != null ? LG.stageIndex(here) : -1;
    if (!chap) chap = hereI >= 0 ? Math.floor(hereI / LG.STAGE_N) + 1 : Math.max(1, Math.floor(Math.max(0, prog.bestStage) / LG.STAGE_N) + 1);
    chap = Math.max(1, Math.min(maxChap(), chap));
    MV.chap = chap;
    var ids = []; for (var k = 0; k < LG.STAGE_N; k++) ids.push(LG.stageAt((chap - 1) * LG.STAGE_N + k));
    if (!sel || ids.indexOf(sel) < 0) sel = here != null && ids.indexOf(here) >= 0 ? here : ids[0];
    MV.sel = sel;
    var total = 0; for (var s in prog.stars) total += prog.stars[s] || 0;
    $('starTotal').textContent = '★ ' + N(total);
    var cd = I.chapter(chap), cs = 0, done = 0;
    ids.forEach(function (id) { cs += prog.stars[id] || 0; if (LG.stageIndex(id) <= prog.bestStage) done++; });
    $('chapName').textContent = t('maps.chapter', { c: N(chap) }) + ' · ' + cd.name;
    $('chapInfo').textContent = done + ' / ' + ids.length + ' · ★ ' + cs;
    $('chapPrev').disabled = chap <= 1; $('chapNext').disabled = chap >= maxChap();
    var path = $('stagePath'); path.innerHTML = '';
    var svg = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">';
    for (k = 1; k < ids.length; k++) {
      var a = NODE_POS[k - 1], b = NODE_POS[k];
      svg += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" class="' + (LG.stageIndex(ids[k - 1]) <= prog.bestStage ? 'lit' : '') + '"/>';
    }
    path.insertAdjacentHTML('beforeend', svg + '</svg>');
    ids.forEach(function (id, k) {
      var idx = LG.stageIndex(id), st = prog.stars[id] || 0, boss = k === LG.STAGE_N - 1, seen = idx <= prog.bestStage + 1;
      var n = el('button', 'snode' + (idx <= prog.bestStage ? ' done' : '') + (seen ? '' : ' locked') + (boss ? ' boss' : '') + (id === sel ? ' sel' : '') + (id === here ? ' next' : ''),
        '<b>' + (boss ? t('maps.boss') : chap + '-' + (k + 1)) + '</b><i>' + [0, 1, 2].map(function (q) { return q < st ? '★' : '☆'; }).join('') + '</i>');
      n.style.left = NODE_POS[k][0] + '%'; n.style.top = NODE_POS[k][1] + '%';
      n.dataset.stage = String(id);
      n.setAttribute('aria-label', stageText(id) + ' ' + I.map(id, previewRules).name);
      n.onclick = function () { sfx('tap'); renderMaps(chap, id); };
      path.appendChild(n);
    });
    var list = $('mapList'); list.innerHTML = '';
    var m = LG.getMap(sel, previewRules), mi = I.map(sel, previewRules), idx = LG.stageIndex(sel);
    var card = el('div', 'mapcard' + (idx <= prog.bestStage + 1 ? '' : ' locked'));
    var cv = doc.createElement('canvas'); card.appendChild(cv);
    var info = el('div', 'info');
    info.appendChild(el('h3', null, esc(stageText(sel) + '. ' + mi.name)));
    info.appendChild(el('div', 'sub', esc(mi.sub) + ' · ' + t('maps.waves', { n: m.waves.length })));
    info.appendChild(el('div', 'stars', [0, 1, 2].map(function (q) { return '<span class="' + (q < (prog.stars[sel] || 0) ? '' : 'off') + '">★</span>'; }).join('')));
    info.appendChild(el('div', 'sub', sel === here ? t('maps.here') : idx <= prog.bestStage ? t('maps.reached') : t('maps.notYet')));
    if (m.tactic) info.appendChild(el('p', 'terrain-note', I.lang === 'en' ? m.tactic.enHint : m.tactic.hint));
    card.appendChild(info); list.appendChild(card);
    requestAnimationFrame(function () { LGR.mapThumb(cv, sel, previewRules); });
    $('mapsPlay').textContent = here != null || savedRun('adventure') ? t('maps.go') : t('maps.start');
  }

  // ------------------------------------------------------------ permanent upgrades
  // the two numbers of "now → next" with as many digits as it takes to see them differ (Lucky Star read "55% → 55%" from level 30)
  function metaPair(k, L) { for (var d = 0, a, b; d < 4; d++) { a = metaEffect(k, L, d); b = metaEffect(k, L + 1, d); if (a !== b) break; } return { a: a, b: b }; }
  function metaEffect(k, L, d) {
    if (k === 'pow') return '+' + N(10 * L) + '%';
    if (k === 'gold') return '+' + N(20 * L);
    if (k === 'life') return '+' + N(2 * L);
    if (k === 'luck') return (L / (L + 25) * 100).toFixed(d || 0) + '%';
    if (k === 'lucky') { var lp = (1 + L * 0.5) / (100 + L) * 100; return lp.toFixed(Math.max(d || 0, lp < 10 ? 1 : 0)) + '%'; }
    return '+' + N(4 * L) + '%';
  }
  function renderShop() {
    $('shopShards').textContent = N(prog.shards);
    var list = $('shopList'); list.innerHTML = '';
    LG.META_KEYS.forEach(function (k) {
      var L = prog.meta[k] || 0, c = LG.metaCost(L);
      var it = el('div', 'gitem shopitem');
      it.appendChild(el('span', 'mbadge m-' + k, '<svg><use href="#i-' + ({ pow: 'blaze', gold: 'pouch', life: 'heart', luck: 'twostar', bounty: 'hunt', lucky: 'clover' })[k] + '"/></svg>'));
      it.appendChild(el('div', null, '<b>' + t('meta.' + k + '.name') + '</b> <span class="lv">' + t('shop.lv', { n: N(L) }) + '</span><br>' + t('meta.' + k + '.desc') + '<br><span class="up">' + t('meta.now', metaPair(k, L)) + '</span>'));
      var b = el('button', 'buy', prog.shards >= c ? t('shop.buy', { n: N(c) }) : t('shop.poor', { n: N(c) }));
      b.disabled = prog.shards < c;
      holdable(b, function () {
        var lv = prog.meta[k] || 0, cost = LG.metaCost(lv);
        if (prog.shards < cost) return false;
        prog.shards -= cost; prog.meta[k] = lv + 1; sfx('kup', lv + 1);
        $('shopShards').textContent = N(prog.shards); it.querySelector('.lv').textContent = t('shop.lv', { n: N(lv + 1) });
        it.querySelector('.up').textContent = t('meta.now', metaPair(k, lv + 1)); b.textContent = t('shop.buy', { n: N(LG.metaCost(lv + 1)) });
        toast(t('shop.bought', { name: t('meta.' + k + '.name'), n: N(lv + 1) }));
        return true;
      }, function () { saveProg(); renderShop(); });
      it.appendChild(b);
      list.appendChild(it);
    });
  }

  // ------------------------------------------------------------ codex
  // sparkle lanterns: every kind that can be met with a shine (base kinds, recipe lanterns, legends)
  function shinyKinds() {
    var out = LG.TOWER_ORDER.slice();
    LG.RECIPES.forEach(function (r) { if (out.indexOf(r.out) < 0) out.push(r.out); });
    if (LG.LEGEND_ORDER) LG.LEGEND_ORDER.forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function shinyCount() { var ks = shinyKinds(); return { a: ks.filter(function (k) { return prog.shiny && prog.shiny[k]; }).length, b: ks.length }; }
  // returns true the first time this kind shows up shining
  function noteShiny(type) {
    if (!prog.shiny) prog.shiny = {};
    if (prog.shiny[type] || shinyKinds().indexOf(type) < 0) return false;
    prog.shiny[type] = LG.dayKey(); saveProg(); return true;
  }
  // the whole book: recipes, legends and sparkle lanterns found so far
  function bookCount() {
    var r = LG.RECIPES.filter(function (x) { return prog.recipes[x.id]; }).length + LG.UNIQUE_ORDER.filter(function (k) { return prog.uniq && prog.uniq[k]; }).length, RB = LG.RECIPES.length + LG.UNIQUE_ORDER.length, l = RULES >= 6 ? LG.LEGEND_ORDER.filter(function (k) { return prog.legends && prog.legends[k]; }).length : 0, sh = shinyCount();
    return { r: r, rb: RB, l: l, lb: RULES >= 6 ? LG.LEGEND_ORDER.length : 0, s: sh.a, sb: sh.b, a: r + l + sh.a, b: RB + (RULES >= 6 ? LG.LEGEND_ORDER.length : 0) + sh.b };
  }
  // garden decorations: one more for every chapter boss ever beaten (twelve kinds, then they turn golden)
  var DECO_N = 12;
  function decoCount() {
    var n = 0;
    for (var c = 1; c <= 9999; c++) { if (prog.cleared[LG.stageAt((c - 1) * LG.STAGE_N + LG.STAGE_N - 1)]) n = c; else break; }
    return n;
  }
  function fmtDay(k) {
    k = +k; var y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, d = k % 100;
    return t('fmt.day', { y: y, d: d, m: I.lang === 'en' ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] : m });
  }
  function renderGuide() {
    var list = $('guideList'); list.innerHTML = '';
    // the book's progress at the top: one bar for everything, then each part
    var bk = bookCount(), pc = el('div', 'gitem bookbar');
    pc.appendChild(el('div', null, '<b>' + esc(t('guide.book', { a: bk.a, b: bk.b })) + '</b><div class="bar"><i style="width:' + Math.round(100 * bk.a / Math.max(1, bk.b)) + '%"></i></div>' +
      '<span class="small">' + esc(t('guide.bookParts', { r: bk.r, rb: bk.rb, l: bk.l, lb: bk.lb, s: bk.s, sb: bk.sb })) + '</span>'));
    list.appendChild(pc);
    list.appendChild(el('div', 'gsec', t('guide.lanterns')));
    LG.TOWER_ORDER.forEach(function (type) {
      var d = I.tower(type), it = el('div', 'gitem');
      it.appendChild(icon('tower', type, 46, 2));
      var ab = LG.KUP_ABIL[type].map(function (a, i) { return 'Lv' + (i + 1) * 5 + ' ' + esc(I.ability(type, i).name); }).join(' · ');
      it.appendChild(el('div', null, '<b>' + esc(d.name) + '</b> · ' + esc(d.role) + '<br>' + esc(d.desc) + '<br><span class="small">' + t('guide.abilities') + ': ' + ab + '</span>'));
      list.appendChild(it);
    });
    var uq = prog.uniq || {}, ua = LG.UNIQUE_ORDER.filter(function (k) { return uq[k]; }).length;
    list.appendChild(el('div', 'gsec', esc(t('wonder.guide', { a: ua, b: LG.UNIQUE_ORDER.length }))));
    list.appendChild(el('div', 'gitem', '<div class="small">' + esc(t('wonder.guideHow')) + '</div>'));
    LG.UNIQUE_ORDER.forEach(function (k) {
      var o = I.tower(k), it = el('div', 'gitem wonder' + (uq[k] ? '' : ' lock')); it.style.setProperty('--lc', LGR.lanternColor(k));
      it.appendChild(uq[k] ? icon('tower', k, 62, 2, 2) : silIcon(k));
      it.appendChild(el('div', null, '<b>' + esc(uq[k] ? o.name : t('guide.unknown')) + '</b><br>' + esc(o.role) + (uq[k] ? '<br><span class="small">' + esc(o.desc) + '</span>' + (+uq[k] > 19000000 ? '<br><span class="small got">' + esc(t('guide.firstGot', { d: fmtDay(uq[k]) })) + '</span>' : '') : '')));
      list.appendChild(it);
    });
    var found = LG.RECIPES.filter(function (r) { return prog.recipes[r.id]; }).length;
    list.appendChild(el('div', 'gsec', esc(t('wonder.oldRecipes', { a: found, b: LG.RECIPES.length }))));
    list.appendChild(el('div', 'gitem', '<div class="small">' + t('guide.recipeHow') + '</div>'));
    LG.RECIPES.forEach(function (r) {
      var got = !!prog.recipes[r.id], it = el('div', 'gitem' + (got ? '' : ' lock'));
      it.appendChild(icon('tower', r.a, 34, 1)); it.appendChild(el('span', 'plus', '+'));
      it.appendChild(icon('tower', r.b, 34, 1)); it.appendChild(el('span', 'plus', '='));
      it.appendChild(got ? icon('tower', r.out, 40, 1) : el('span', 'qq', '?'));
      var o = I.tower(r.out);
      it.appendChild(el('div', null, (got ? '<b>' + esc(o.name) + '</b> · ' + esc(o.role) : '<b>' + t('guide.unknown') + '</b>') + '<br>' + esc(tname(r.a)) + ' + ' + esc(tname(r.b)) + (r.gate ? '<br><span class="small">' + t('guide.gate', { n: r.gate }) + '</span>' : '')));
      list.appendChild(it);
    });
    if (RULES >= 6) {
      var lf = LG.LEGEND_ORDER.filter(function (k) { return prog.legends && prog.legends[k]; }).length;
      list.appendChild(el('div', 'gsec', t('guide.legends', { a: lf, b: LG.LEGEND_ORDER.length })));
      list.appendChild(el('div', 'gitem', '<div class="small">' + t('guide.legendHow') + '</div>'));
      LG.LRECIPES.forEach(function (r) {
        var got = !!(prog.legends && prog.legends[r.out]), d = LG.LEGENDS[r.out], it = el('div', 'gitem legend' + (got ? '' : ' lock'));
        it.appendChild(icon('tower', r.a, 34, 2, r.min)); it.appendChild(el('span', 'plus', '+'));
        it.appendChild(icon('tower', r.b, 34, 2, r.min)); it.appendChild(el('span', 'plus', '='));
        it.appendChild(got ? icon('tower', r.out, 44, 2, r.min) : silIcon(r.out));
        var o = I.tower(r.out);
        it.appendChild(el('div', null, '<span class="tier t' + d.tier + '">' + esc(t('leg.tier.' + d.tier)) + '</span> ' + (got ? '<b>' + esc(o.name) + '</b><br>' + esc(o.desc) + '<br><span class="small">' + skillText(r.out, 0) + (LG.LEGENDS[r.out].skill.indexOf('stomp') >= 0 ? '<br>' + esc(t('leg.stompFade')) : '') + '</span>' : '<b>' + t('guide.unknown') + '</b>') +
          '<br><span class="small">' + esc(tname(r.a) + ' ★' + r.min + ' + ' + tname(r.b) + ' ★' + r.min) + '</span>' +
          (got && +prog.legends[r.out] > 19000000 ? '<br><span class="small got">' + esc(t('guide.firstGot', { d: fmtDay(prog.legends[r.out]) })) + '</span>' : '')));
        list.appendChild(it);
      });
    }
    var sc = shinyCount();
    list.appendChild(el('div', 'gsec', t('guide.shiny', { a: sc.a, b: sc.b })));
    list.appendChild(el('div', 'gitem', '<div class="small">' + t('guide.shinyHow') + '</div>'));
    var sg = el('div', 'shinygrid');
    shinyKinds().forEach(function (k) {
      var got = !!(prog.shiny && prog.shiny[k]), cell = el('div', 'scell' + (got ? ' got' : ''));
      cell.appendChild(got ? icon('tower', k, 34, 1) : silIcon(k));
      cell.appendChild(el('span', 'small', got ? esc(tname(k)) : '?'));
      sg.appendChild(cell);
    });
    list.appendChild(sg);
    list.appendChild(el('div', 'gsec', t('guide.foes')));
    Object.keys(LG.ENEMIES).forEach(function (type) {
      var d = LG.ENEMIES[type], e = I.enemy(type), it = el('div', 'gitem');
      it.appendChild(icon('enemy', type, 46));
      it.appendChild(el('div', null, '<b>' + esc(e.name) + '</b> · ' + t('guide.hp', { n: d.hp }) + (d.armor ? ' · ' + t('guide.armor', { n: d.armor }) : '') + '<br>' + esc(e.desc) + (d.heal ? '<br>' + esc(t('guide.healFade', { n: LG.TUNE.healHalf })) : '')));
      list.appendChild(it);
    });
    list.appendChild(el('div', 'gsec', t('guide.help')));
    list.appendChild(el('div', 'gitem', '<div>' + t('guide.helpText') + '</div>'));
  }

  // ------------------------------------------------------------ game
  var G = { st: null, r: null, speed: 1, paused: false, mode: 'main', hand: -1, legendQ: [], tId: 0, acc: 0, last: 0, tut: -1, lastGold: -1, lastLives: -1, lastWave: -1, dirty: true, raf: 0, ended: false, handKey: '', kupKey: '', eggs: {}, picks: [] };

  function syncTerrainNote(st) {
    var tactic = LG.getMap(st.map, LG.gardenRules(st)).tactic;
    $('terrainNote').textContent = tactic ? (I.lang === 'en' ? tactic.enHint : tactic.hint) : '';
    $('terrainNote').hidden = !tactic;
  }
  function startGame(st, expected, replace) {
    var mode = LGS.runMode(st), receipt = null;
    if (mode === 'daily' || mode === 'weekly') {
      receipt = LGS.beginDatedRun(runStore, st, expected, replace);
      if (!receipt) { drawDaily(); drawWeekly(); toast(t('cg.datedConflict')); return false; }
    }
    if ($('boardCursor')) $('boardCursor').hidden=true;
    G.cursor = null; G.autoAt = null; G.autoLen = 0; lastGoalKey = ''; G.drag = null;
    $('dragPreview').hidden = true; $('board').classList.remove('dragging');
    if (!receipt) LGS.migrateRun(runStore); G.runReceipt = receipt;
    var laid = layOut(st);
    G.st = st; G.speed = [1, 2, 3].indexOf(prog.speed) >= 0 ? prog.speed : 1; G.paused = false; G.acc = 0; G.ended = false; clearTimeout(G.endTimer); G.endTimer = 0;
    G.dirty = true; G.lastGold = G.lastLives = G.lastWave = -1; G.hand = -1; G.tId = 0; G.handKey = ''; G.kupKey = ''; G.eggs = {}; G.wk = {}; G.multi = 0; G.merging = 0; G.wantUp = false; clearTimeout(G.mergeT);
    // a Lv10 bonus not chosen yet (the page was closed, or the stage ended first) is asked for again
    G.picks = st.result ? [] : LG.TOWER_ORDER.filter(function (k) { return LG.kupPicks(st, k) > 0; }); G.pickAt = Date.now() + 700; G.combo = null; G.readyKey = ''; lastPreviewKey = '';
    if (!G.r) G.r = LGR.create($('board'));
    $('game').inert = false;
    G.r.reset(); G.r.showDamage = prog.dmg; G.r.shakeMul = prog.shake ? 1 : 0;
    $('bSpeed').textContent = G.speed + '×';
    $('game').removeAttribute('inert');
    ['pauseOv', 'endOv', 'pickOv', 'pageOv', 'wbookOv', 'newOv'].forEach(function (o) { $(o).classList.remove('on'); });
    setMode('main');
    syncWaveFlow(st); // Saved preference must be truthful before the first animation frame.
    show('game');
    resize();
    var first = st.adv && LG.stageIndex(st.map) === 0 && !st.chain && st.wave === 0 && st.towers.length === 0 && !prog.tutorial;
    G.tut = first ? 0 : -1; G.tm = 0;
    showTip();
    $('hStage').textContent = st.adv ? stageText(st.map) : st.week ? t('title.weekly') : t('title.daily');
    syncTerrainNote(st);
    syncRunSeason(st);
    $('wpStage').textContent = $('hStage').textContent; // narrow phones show the stage here instead of the top bar
    if (st.wave > 0) toast(t('resume', { n: st.wave }));
    else if (laid && !st.pages) toast(t('game.laidOut'), 3200);
    if (!receipt) saveRun();
    G.last = 0;
    if (ADS && !st.pages) ADS.setPlaying(true);
    if (st.pages) openPages();
    if (st.adv && st.rules < 13 && !prog.seen13) showNew();
    if (!G.raf) G.raf = requestAnimationFrame(frame);
    return true;
  }

  // A new stage has its own garden, so the lanterns carried over used to wait in the hand to be placed one by one.
  // They now stand in the garden from the first moment, strongest first, each on the free tile a summon would pick
  // (ordinary placements, nothing new for the rules). What does not fit stays in the hand; dragging still rearranges.
  function layOut(st) {
    if (!st.adv || !st.chain || st.wave !== 0 || st.result || st.towers.length || !st.hand.length) return 0;
    var n = 0, at;
    while (st.hand.length && (at = LG.autoTile(st, st.hand[0].t, st.hand[0].g)) && LG.place(st, 0, at.x, at.y).ok) n++;
    st.events = st.events.filter(function (e) { return e.k !== 'build'; }); // not forty building sounds at once
    return n;
  }

  function saveRun() {
    var st = G.st; if (!st) return false;
    if (st.result) return LGS.clearRun(runStore, G.runReceipt);
    var saved = LGS.saveRun(runStore, st, G.runReceipt);
    if (saved) G.runReceipt = saved;
    return !!saved;
  }

  function leaveSave() { if (G.st && G.st.result && !G.ended) endGame(true); else saveRun(); }

  // An upright phone has no room for a row of its own above the garden: the auto switch sits in the top bar (the sound
  // switch stays in the pause window) and 안내 next to the coming wave. The garden gets the height.
  var seated = null;
  function seatFlow() {
    var phone = root.innerWidth >= 375 && root.innerWidth <= 534 && root.innerHeight > root.innerWidth; if (seated === phone) return; seated = phone;
    $('game').classList.toggle('flowSeated', phone);
    if (phone) { $('hud').insertBefore($('waveAuto'), $('bSpeed')); $('wpList').parentNode.appendChild($('waveNotes')); }
    else { $('waveFlow').insertBefore($('waveAuto'), $('waveFlowNote')); $('waveFlow').appendChild($('waveNotes')); }
    if (G.st) syncWaveFlow(G.st);
  }
  function resize() {
    if (!G.r || !onScreen('game')) return;
    seatFlow(); placeTowerDetails();
    var wrap = $('boardWrap');
    var w = wrap.clientWidth - 12, h = wrap.clientHeight - 8;
    // the garden lies on its side when that makes the tiles clearly bigger (wide screens); the rules never change
    var tall = Math.min(w / LG.COLS, h / LG.ROWS), flat = Math.min(w / LG.ROWS, h / LG.COLS), was = VIEW.isWide();
    // a tall screen keeps the upright garden unless lying down is a great help (very short phones); no flipping back and forth.
    // Turning a tablet upright stands the garden up again: it stayed lying there, small, with empty ground above and below
    var turn = flat > tall * (root.innerWidth > root.innerHeight ? (was ? 0.9 : 1.12) : was ? 1.15 : 1.4);
    var D3 = root.LG3 && root.LG3.on;
    // Once lanterns stand, the garden turns only when the window itself changes: a tip closing or a panel opening
    // used to lay it down or stand it up in the middle of a wave, and every lantern jumped to another place
    var win = root.innerWidth + 'x' + root.innerHeight;
    if (G.drag || (G.st && G.turnRun === G.st && G.turnWin === win && (G.st.wave > 0 || G.st.towers.length))) turn = was;
    G.turnRun = G.st; G.turnWin = win;   // never turn the garden under a finger that is moving a lantern
    if (turn !== was) { VIEW.setWide(turn); G.dirty = true; G.r.reset(); G.r.T = 0; }
    var T = Math.max(12, Math.floor(turn ? flat : tall));
    var dpr = Math.min(2.5, root.devicePixelRatio || 1);
    if (D3) G.r.dpr = dpr;   // the 3D garden fills the whole area and fits itself (LG3.fit)
    else if (G.r.T !== T || G.r.dpr !== dpr || !$('board').style.width || $('board').classList.contains('is3d')) { if (root.LG3) root.LG3.leave($('board')); G.r.resize(T, dpr); }
    placeTip();
  }

  // Automatic waves are an explicit preference. Adventure starts/retries always give preparation
  // back to the player; the first wave is manual. Dated/share challenges keep their existing timing.
  // An empty Adventure garden never silently calls more enemies. Turning auto off cancels its countdown.
  var AUTO = { first: 10, gap: 12, clear: 4 };
  function autoOn() { return prog.autoWave === true; }
  function preparingAdventure(st) { return st.adv && (st.wave === 0 || !st.towers.length); }
  function syncWaveFlow(st) {
    var b = $('waveAuto'), on = autoOn(), left = autoLeft(st);
    var label = t(on ? 'flow.on' : 'flow.off');
    b.setAttribute('aria-label', label); if (seated) label = t('flow.short');
    if (b.textContent !== label) b.textContent = label;
    b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on);
    b.disabled = !!st.result;
    var note = !st.endless && st.wave >= LG.totalWaves(st) ? t('game.lastWave') : st.adv && st.wave === 0 ? t('flow.ready') : st.adv && !st.towers.length && on ? t('flow.empty') : !on ? t('flow.manual') : left >= 0 ? t('flow.count', { n: Math.ceil(left) }) : t('flow.wait');
    var early = LG.canCallWave(st) && LG.earlyBonus(st);
    if (early) note = t('plan.earlyRisk',{n:N(early),k:N(st.enemies.filter(function(e){return e.hp>0;}).length)}) + (on && left >= 0 ? ' · ' + t('game.auto',{n:Math.ceil(left)}) : '');
    if ($('waveFlowNote').textContent !== note) { $('waveFlowNote').textContent = note; G.dirty = true; }
  }
  function syncWaveNotes() {
    [['nextGoal','waveGoalCopy'],['seasonResource','waveSeasonCopy'],['terrainNote','waveTerrainCopy']].forEach(function(ids){
      var source=$(ids[0]), target=$(ids[1]), text=source.textContent;
      if(target.textContent!==text)target.textContent=text;
      target.hidden=source.hidden||!text;
    });
  }
  function autoLeft(st) { return G.autoAt == null ? -1 : Math.max(0, G.autoAt - st.time); }
  function autoTick(st) {
    if (!autoOn() || preparingAdventure(st) || (G.tut >= 0 && G.tut < 3) || st.result || !LG.canCallWave(st)) { G.autoAt = null; return; }
    if (G.autoAt == null) { G.autoLen = st.wave === 0 ? AUTO.first : st.enemies.length ? AUTO.gap : AUTO.clear; G.autoAt = st.time + G.autoLen; }
    else if (st.wave > 0 && !st.enemies.length && G.autoAt - st.time > AUTO.clear) { G.autoLen = AUTO.clear; G.autoAt = st.time + AUTO.clear; }
    if (st.time >= G.autoAt) {
      G.autoAt = null;
      var r = LG.callWave(st);
      if (r.ok) { G.dirty = true; saveRun(); }
    }
  }
  function frame(ts) {
    G.raf = requestAnimationFrame(frame);
    if (!onScreen('game') || !G.st) { G.last = ts; return; }
    var dt = G.last ? Math.min(0.1, (ts - G.last) / 1000) : 0.016; G.last = ts;
    var st = G.st;
    if (G.r.hold > 0 && !G.paused) { G.r.hold -= dt; G.acc = 0; }
    else if (!G.paused && !st.result) {
      G.acc += dt * G.speed;
      var n = 0;
      while (G.acc >= LG.DT && n < 4 * G.speed + 2) { LG.step(st, LG.DT); G.acc -= LG.DT; n++; }
      if (n >= 4 * G.speed + 2) G.acc = 0;
      autoTick(st);
    }
    handleEvents(st.events);
    st.events.length = 0;
    if (st.result && !G.endTimer) { if (CGX && ADS) ADS.setPlaying(false); var me = st; G.endTimer = setTimeout(function () { if (G.st === me) endGame(); }, 700); }
    G.r.draw(st, uiState(), G.paused ? 0 : dt * Math.min(G.speed, 2));
    hud();
    if (G.picks.length && !G.paused && !G.drag && Date.now() >= G.pickAt) openPick();   // waits for any other panel to close
  }

  // pairs that can merge right now: lanterns with a twin (same kind and stars) or an open recipe partner
  function partners(st, item, skipId) {
    return st.towers.filter(function (x) { return x.id !== skipId && LG.mergeResult({ t: x.type, g: x.g }, item, st); });
  }
  function uiState() {
    var st = G.st, s = null, targets = [], spark = [];
    if (G.hand >= 0 && st.hand[G.hand]) targets = partners(st, st.hand[G.hand]).map(function (x) { return x.id; });
    else if (G.mode === 'tower') {
      var tw = LG.towerById(st, G.tId);
      if (tw) { s = { x: tw.x, y: tw.y, range: LG.effLv(st, tw).range }; targets = partners(st, { t: tw.type, g: tw.g }, tw.id).map(function (x) { return x.id; }); }
    }
    // twins sparkle so merges are easy to spot
    var seen = {};
    st.towers.forEach(function (x) { var k = x.type + ':' + x.g; seen[k] = (seen[k] || 0) + 1; });
    st.hand.forEach(function (h) { var k = h.t + ':' + h.g; seen[k] = (seen[k] || 0) + 1; });
    st.towers.forEach(function (x) { if (seen[x.type + ':' + x.g] >= 2) spark.push(x.id); });
    var hint = null;
    if (G.tut === 1 && G.hand >= 0) hint = { x: 4, y: 5 };
    if (G.tm === 2 && G.hand >= 0 && st.towers[0]) hint = { x: st.towers[0].x, y: st.towers[0].y };
    var ready = [];
    readyCombos(st).forEach(function (c) {
      if(c.a.t !== c.b.t || c.a.g !== c.b.g) return;
      var fa = c.a.f != null ? c.a.f : c.b.f != null ? c.b.f : null, fb = c.a.f != null && c.b.f != null ? c.b.f : null;
      if (fa != null) ready.push({ a: fa, b: fb, col: LGR.lanternColor(c.res.t), badge: String.fromCharCode(65 + ready.length % 26) });   // the pair's letter: A, then B
    });
    return { cursor: G.cursor, sel: s, targets: targets, spark: spark, hint: G.drag ? null : hint, drag: G.drag, free: G.hand >= 0, ready: ready };
  }

  function handleEvents(evs) {
    if (!evs.length) return;
    var st = G.st;
    G.r.events(evs, function (n, a) { sfx(n, a); });
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (e.k === 'kill') {
        if (e.tw) G.wk[e.tw] = (G.wk[e.tw] || 0) + 1;
      } else if (e.k === 'wave') {
        if (G.tut === 3 && st.rewarded >= 2) endTut();   // read or not, the last tip has had two waves
        G.wk = {};
        var tw5 = e.mod ? I.twist(e.mod) : null;
        banner(t('wave.n', { n: e.n }), e.tier === 'boss' ? t('wave.bigBoss') : e.tier === 'mini' ? t('wave.mini') : tw5 ? tw5.name + ' · ' + tw5.desc : e.boss ? t('wave.boss') : st.rival && st.wave === st.rival.s + 1 ? t('wave.friend') : st.daily ? t('wave.daily') : st.week ? t('wave.weekly') : stageText(st.map) + ' · ' + I.map(st.map, st.rules).name);
        sfx(e.boss ? 'boss' : 'wave'); G.dirty = true;
      } else if (e.k === 'bossIn') {
        banner(t('wave.bossIn', { name: I.enemy(e.type).name }), t(e.tier === 'boss' ? 'wave.tagBoss' : 'wave.tagMini'));
        if (navigator.vibrate) try { navigator.vibrate([60, 40, 60]); } catch (x) { /* */ }
        G.dirty = true;
      } else if (e.k === 'clear') {
        // waves called on top of each other can end in the same moment: one banner with all their gold
        var later = evs.slice(i + 1).filter(function (x) { return x.k === 'clear'; })[0];
        if (later) { later.sum = (e.sum || 0) + e.gold; continue; }
        if (!st.result) banner(t('wave.clear', { n: e.n }), t('wave.gold', { n: N(e.gold + (e.sum || 0)) }));
        // the lantern that stopped the most foes this wave is the best spot (it needs 3 or more)
        var spId = 0, spN = 2;
        for (var wk in G.wk) if (G.wk[wk] > spN) { spN = G.wk[wk]; spId = +wk; }
        var spT = spId ? LG.towerById(st, spId) : null;
        if (spT) { G.r.setSpot(spT.id, spT.cx, spT.cy); sfx('praise'); } else G.r.setSpot(0);
        G.wk = {};
        sfx('clear'); G.dirty = true; saveRun();
        if (G.tut === 3) showTip();
      } else if (e.k === 'leak') {
        bump($('hLives'), 'hurt');
        if (navigator.vibrate) try { navigator.vibrate(40); } catch (x) { /* */ }
      } else if (e.k === 'draw') {
        G.eggs[st.hand.length - 1] = { g: e.g, at: Date.now(), gold: !!e.legend || !!e.lucky || G.lnear };
        sfx('summon', G.multi ? { g: e.g, step: G.multi - 1 } : e.g); G.dirty = true;
        if (e.pity) toast(t('game.pityNow'));
        if (e.shiny) {
          var fresh = noteShiny(e.type), sc = shinyCount();
          banner(t('game.shiny'), tname(e.type) + (fresh ? ' · ' + t('game.shinyNew', { a: sc.a, b: sc.b }) : ''));
          sfx('great');
          if (navigator.vibrate) try { navigator.vibrate([15, 25, 15, 25, 40]); } catch (x) { /* */ }
        }
        if (e.lucky) {
          banner(t('game.lucky'), t('game.luckySub', { name: tname(e.type), n: N(e.g) }));
          sfx('merge', e.g);
          if (navigator.vibrate) try { navigator.vibrate([20, 30, 60]); } catch (x) { /* */ }
        }
      } else if (e.k === 'merge') {
        sfx('merge', e.g); G.dirty = true;
        if (e.shiny) noteShiny(e.type);
        if (G.tm) {
          G.tm = 0;
          setMode('main');
          var call = $('callBtn');
          if (call.focus && !call.disabled) call.focus({ preventScroll: true });
          banner(t('tip.mergeYay'), tname(e.type) + ' ★' + N(e.g)); if (navigator.vibrate) try { navigator.vibrate([20, 30, 50]); } catch (x) { /* */ } showTip(); }
      } else if (e.k === 'legend') {
        if (!prog.legends) prog.legends = {};
        var lrid = LG.LEGENDS[e.type].recipe;
        if (!prog.legends[e.type]) prog.legends[e.type] = LG.dayKey();
        if (e.how !== 'summon' && lrid && !prog.recipes[lrid]) prog.recipes[lrid] = LG.dayKey();
        saveProg();
        G.legendQ.push(e); setTimeout(showLegend, e.how === 'field' ? 450 : 150);
        if (navigator.vibrate) try { navigator.vibrate([30, 40, 30, 40, 120]); } catch (x) { /* */ }
        G.dirty = true; G.kupKey = '';
      } else if (e.k === 'unique') {
        if (!prog.uniq) prog.uniq = {};
        var firstEver = !prog.uniq[e.type];
        if (firstEver) { prog.uniq[e.type] = LG.dayKey(); saveProg(); }
        if (G.tut === 3) endTut();   // the tip that explains special lanterns has nothing left to say once one is born
        if (e.fresh) { G.legendQ.push({ type: e.type, g: e.g, wonder: true, first: firstEver }); setTimeout(showLegend, e.how === 'field' ? 420 : 120); }
        else banner(tname(e.type) + ' ★' + N(e.g), I.tower(e.type).role);
        if (e.how === 'hand') sfx('unique', e.type);
        if (navigator.vibrate) try { navigator.vibrate([20, 30, 20, 30, 90]); } catch (x) { /* */ }
        G.dirty = true; G.kupKey = ''; G.readyKey = '';
      } else if (e.k === 'gift') {
        G.eggs[e.i] = { g: e.g, at: Date.now(), gold: true }; G.dirty = true;   // several can come at once
      } else if (e.k === 'lskill') {
        var sn = e.skill.map(function (k) { return t('leg.sk.' + k); }).join(' + ');
        banner(sn, tname(e.type) + (e.dmg > 0 ? ' · ' + t('leg.dmg', { n: N(e.dmg) }) : ''));
        if (navigator.vibrate) try { navigator.vibrate(25); } catch (x) { /* */ }
      } else if (e.k === 'lup') {
        sfx('kup', e.lvl);
        var ln = tname(e.type), lsub = t('kup.dmg', { a: N(e.before), b: N(e.after) });
        if (e.ms) { banner(t('leg.upMs', { skill: LG.LEGENDS[e.type].skill.map(function (k) { return t('leg.sk.' + k); }).join(' + ') }), t('leg.upDone', { name: ln, n: N(e.lvl) }) + ' · ' + lsub); sfx('great'); }
        else toast(t('leg.upDone', { name: ln, n: N(e.lvl) }) + ' · ' + lsub);
        G.dirty = true;
      } else if (e.k === 'recipe') {
        var nf = 0; if (!prog.recipes[e.id]) { prog.recipes[e.id] = LG.dayKey(); saveProg(); }
        LG.RECIPES.forEach(function (r) { if (prog.recipes[r.id]) nf++; });
        var r = LG.RECIPE_BY_ID[e.id];
        banner(t('game.recipeNew'), (r ? tname(r.out) + ' · ' : '') + t('game.recipeFound', { a: nf, b: LG.RECIPES.length }));
        sfx('combo');
      } else if (e.k === 'kup') {
        var nm = tname(e.type);
        sfx('kup', e.lvl);
        if (e.great) sfx('great');
        var sub = t('kup.dmg', { a: N(e.before), b: N(e.after) });
        if (e.ms && e.ab) banner(t('kup.milestone', { ab: I.abilityByName(e.type, e.ab).name }), t('kup.done', { name: nm, n: N(e.lvl) }) + ' · ' + sub);
        else if (e.star) banner(t('kup.star'), I.title(e.lvl) + nm + ' · ' + sub);
        else if (e.great) banner(t('kup.great'), t('kup.done', { name: nm, n: N(e.lvl) }) + ' · ' + sub);
        else toast(t('kup.done', { name: nm, n: N(e.lvl) }) + ' · ' + sub);
        if (e.pick) { G.picks.push(e.type); G.pickAt = Date.now() + 650; }
        G.dirty = true;
      } else if (e.k === 'combo') {
        var c = LG.COMBO_BY_ID[e.id];
        if (c && !prog.codex[c.id]) { prog.codex[c.id] = LG.dayKey(); saveProg(); banner(t('combo.found'), I.combo(c).name); }
        G.dirty = true;
      } else if (e.k === 'early') {
        toast(t('early', { n: N(e.gold) }));
      }
    }
  }

  // ------------------------------------------------------------ a legend arrives: the screen dims, it rises in light
  function skillText(type, L) {
    var d = LG.LEGENDS[type], sk = LG.lskillAt(type, L || 0);
    return d.skill.map(function (k) {
      return '<b>' + esc(t('leg.sk.' + k)) + '</b> · ' + esc(t('leg.skd.' + k, { n: k === 'chain' ? sk.chain : N(Math.round(sk.push * 10) / 10), s: N(Math.round(sk.slowT * 10) / 10) }));
    }).join('<br>') + '<br><span class="small">' + esc(t('leg.every', { s: N(Math.round(sk.cd * 10) / 10) })) + '</span>';
  }
  var legendKeysHeld = new Set();
  function focusLegend() {
    G.legendAt = Date.now(); G.legendKey = null; G.legendHeld = legendKeysHeld; G.legendClosePending = false;
    G.legendFocus = doc.activeElement;
    $('lgContinue').closest('.lgbox').scrollTop = 0;
    $('lgContinue').focus({ preventScroll: true });
  }
  function showLegend() {
    var ov = $('legendOv');
    if (!G.st || ov.classList.contains('on') || !G.legendQ.length) return;
    if (G.legendQ[0].wonder) { showWonder(G.legendQ.shift()); return; }
    var e = G.legendQ.shift(), d = LG.LEGENDS[e.type], tier = t('leg.tier.' + Math.min(3, d.tier));
    G.paused = true; if (ADS) ADS.setPlaying(false);
    ov.className = 'overlay legend on t' + Math.min(3, d.tier);
    ov.style.setProperty('--lc', LGR.lanternColor(e.type)); ov.style.setProperty('--tc', LGR.tierColor(d.tier));
    $('lgTier').textContent = e.how === 'summon' ? t('leg.summoned', { tier: tier }) : t('leg.born', { tier: tier });
    var box = $('lgIcon'); box.innerHTML = ''; box.appendChild(heroCanvas(e.type) || icon('tower', e.type, 132, 2, e.g));
    $('lgName').textContent = tname(e.type) + ' ★' + N(e.g);
    $('lgDesc').textContent = I.tower(e.type).desc;
    $('lgSkill').innerHTML = skillText(e.type, LG.lupLv(G.st, e.type));
    focusLegend();
  }
  // a wonder made for the first time this adventure: big, with one line on how it fights. A first meeting waits for a tap; the rest move on by themselves
  function showWonder(e) {
    var ov = $('legendOv'), d = I.tower(e.type);
    G.paused = true; if (ADS) ADS.setPlaying(false);
    ov.className = 'overlay legend wonder on';
    ov.style.setProperty('--lc', LGR.lanternColor(e.type)); ov.style.setProperty('--tc', LGR.lanternColor(e.type));
    $('lgTier').textContent = t(e.first ? 'wonder.born' : 'wonder.again');
    var box = $('lgIcon'); box.innerHTML = ''; box.appendChild(heroCanvas(e.type) || liveWonder(e.type));
    $('lgName').textContent = d.name + ' ★' + N(e.g);
    $('lgDesc').textContent = d.role;
    $('lgSkill').textContent = d.desc;
    focusLegend();
    clearTimeout(G.wonderT); if (!e.first) G.wonderT = setTimeout(function () { if (ov.classList.contains('wonder') && ov.classList.contains('on')) closeLegend(); }, 2200);
  }
  // in 3D: the very model that now stands in the garden, large and turning
  function heroCanvas(type) {
    var c = doc.createElement('canvas'); c.width = c.height = 440;
    if (!root.LG3 || !root.LG3.hero || !root.LG3.hero(c, type, 2, function () { return $('legendOv').classList.contains('on'); })) return null;
    c.className = 'hero3d'; return c;
  }
  // the wonder itself, moving, on its own canvas while the moment is open
  function liveWonder(type) {
    var c = doc.createElement('canvas'), g = c.getContext('2d'), t0 = performance.now(); c.width = c.height = 440;
    (function draw(now) {
      if (!$('legendOv').classList.contains('on')) return;
      g.clearRect(0, 0, 440, 440); LGArt.wonder(g, type, 220, 318, 272, (now - t0) / 1000);
      requestAnimationFrame(draw);
    })(t0);
    return c;
  }
  // ------------------------------------------------------------ recipes of this adventure (rules 13)
  function wonderState(st, r) {
    var hi = {}, own = false;
    st.towers.forEach(function (x) { hi[x.type] = Math.max(hi[x.type] || 0, x.g); if (x.type === r.out) own = true; });
    st.hand.forEach(function (h) { hi[h.t] = Math.max(hi[h.t] || 0, h.g); if (h.t === r.out) own = true; });
    var a = hi[r.a] || 0, b = hi[r.b] || 0, m = LG.UNIQUE_MIN;
    return { a: a, b: b, own: own, n: (a >= m ? 2 : a ? 1 : 0) + (b >= m ? 2 : b ? 1 : 0), ready: a >= m && b >= m };
  }
  function partIcon(type, g, size) {
    var s = el('span', 'wpart' + (g >= LG.UNIQUE_MIN ? ' ok' : g ? ' half' : ''));
    s.appendChild(icon('tower', type, size, 1, 2)); return s;
  }
  function openPages() {
    var st = G.st; if (!st || !st.pages) return;
    G.paused = true; if (ADS) ADS.setPlaying(false);
    $('pageTitle').textContent = t('wonder.pageTitle') + (st.morePages ? ' ' + t('wonder.pageMore', { n: N(st.morePages) }) : '');
    var list = $('pageList'), shown = Date.now(); list.innerHTML = '';
    st.pages.forEach(function (p, i) {
      var d = I.tower(p.t), r = LG.recipe13(st, p.t), known = !!(prog.uniq && prog.uniq[p.t]);
      var b = el('button', 'wpage' + (p.up ? ' up' : '')); b.style.setProperty('--lc', LGR.lanternColor(p.t));
      b.appendChild(icon('tower', p.t, 92, 2, 2));
      var tx = el('span', 'wtext', '<b>' + esc(d.name) + '</b><i>' + esc(p.up ? t('wonder.pageUp', { name: d.name }) : d.role) + '</i><span class="small">' + esc(d.desc) + '</span>');
      b.appendChild(tx);
      var pr = el('span', 'wpair'); pr.appendChild(partIcon(r.a, 2, 34)); pr.appendChild(el('em', '', '+')); pr.appendChild(partIcon(r.b, 2, 34));
      pr.appendChild(el('span', 'small', esc(tname(r.a) + ' + ' + tname(r.b)))); b.appendChild(pr);
      if (!known || p.up) b.appendChild(el('span', 'wtag', esc(t(p.up ? 'wonder.pageUpTag' : 'wonder.pageNew'))));
      b.setAttribute('aria-label', d.name + '. ' + d.role + '. ' + tname(r.a) + ' + ' + tname(r.b));
      b.onclick = function () {
        if (st.head && Date.now() - shown < 300) return;   // the second half of a double tap is not a choice of the next page
        var res = LG.takePage(st, i); if (!res.ok) return;
        $('pageOv').classList.remove('on'); G.paused = false; if (ADS) ADS.setPlaying(true);
        sfx('unique', p.t); G.handKey = ''; G.readyKey = ''; G.kupKey = ''; G.dirty = true; G.combo = null;
        // the part it brings goes straight into the garden too, like a summon; a full garden keeps it in the hand
        if (res.gift) {
          var spot = LG.autoTile(st, res.gift, res.g);
          if (!spot || !LG.place(st, st.hand.length - 1, spot.x, spot.y).ok) G.eggs[st.hand.length - 1] = { g: res.g, at: Date.now(), gold: true };
        }
        banner(t(res.up ? 'wonder.pageUpGot' : 'wonder.pageGot', { name: d.name }), res.gift ? t('wonder.pageGift', { name: tname(res.gift), g: N(res.g) }) : '');
        if (st.pages) { saveRun(); openPages(); return; }   // a head start picks the pages of the stages it passed as well
        if (st.head && st.chain === st.head && st.wave === 0) toast(t('head.start'), 4200);
        else if (st.wave === 0 && st.towers.length) toast(t('game.laidOut'), 3200);
        saveRun();
      };
      list.appendChild(b);
    });
    $('pageOv').classList.add('on');
    if (root.matchMedia && root.matchMedia('(pointer:fine)').matches && list.firstChild) list.firstChild.focus({ preventScroll: true });
  }
  // an adventure begun before the wonders: said once, with the choice left to the player
  function showNew() {
    prog.seen13 = 1; saveProg(); G.paused = true;
    var a = $('newArt'); a.innerHTML = ''; ['beequeen', 'icejail', 'goblin', 'fox', 'starfall'].forEach(function (k) { a.appendChild(icon('tower', k, 62, 2, 2)); });
    $('newOv').classList.add('on');
  }
  function openWbook() {
    var st = G.st; if (!st || !st.rb) return;
    G.paused = true; var list = $('wbookList'); list.innerHTML = '';
    LG.knownRecipes(st).map(function (r) { return { r: r, s: wonderState(st, r) }; }).sort(function (a, b) { return b.s.n - a.s.n; }).forEach(function (x) {
      var r = x.r, s = x.s, d = I.tower(r.out), row = el('div', 'wrow' + (s.ready ? ' ready' : '') + (s.own ? ' own' : '')); row.style.setProperty('--lc', LGR.lanternColor(r.out));
      row.appendChild(icon('tower', r.out, 58, 2, 2));
      var boost = st.ub && st.ub[r.out] ? ' <em>' + esc(t('wonder.boost', { n: N(40 * st.ub[r.out]) })) + '</em>' : '';
      row.appendChild(el('div', 'wtext', '<b>' + esc(d.name) + '</b>' + boost + '<i>' + esc(d.role) + '</i><span class="small">' + esc(d.desc) + '</span>'));
      var pr = el('div', 'wpair'); pr.appendChild(partIcon(r.a, s.a, 32)); pr.appendChild(el('em', '', '+')); pr.appendChild(partIcon(r.b, s.b, 32));
      var m = LG.UNIQUE_MIN, need = s.ready ? t('wonder.ready') : s.a < m && s.b < m ? t('wonder.lackBoth', { a: tname(r.a), b: tname(r.b) }) : t('wonder.lack', { a: tname(s.a < m ? r.a : r.b) });
      pr.appendChild(el('span', 'small', esc((s.own ? t('wonder.have') + ' · ' : '') + need))); row.appendChild(pr);
      list.appendChild(row);
    });
    list.appendChild(el('p', 'small', esc(t('wonder.bookGrow')) + '<br>' + esc(t('wonder.bookLegend'))));
    $('wbookOv').classList.add('on');
  }
  function closeWbook() { $('wbookOv').classList.remove('on'); G.paused = false; }

  function closeLegend() {
    if (Date.now() - (G.legendAt || 0) < 700) return;   // a stray tap can't skip the moment
    if (G.legendHeld && G.legendHeld.size) { G.legendClosePending = true; return; }
    clearTimeout(G.wonderT);
    $('legendOv').classList.remove('on'); G.legendKey = null; G.legendClosePending = false;
    G.paused = false; if (ADS) ADS.setPlaying(true);
    var target = G.legendFocus; G.legendFocus = null;
    if (!target || target === doc.body || !target.isConnected || target.disabled || !target.getClientRects().length || $('legendOv').contains(target)) target = $('board');
    target.focus({ preventScroll: true });
    if (G.legendQ.length) setTimeout(showLegend, 250);
  }

  function banner(a, b) {
    var bn = $('banner'); bn.innerHTML = esc(a) + (b ? '<small>' + esc(b) + '</small>' : '');
    bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show');
  }

  var lastGoalKey = '';
  function hud() {
    if (MUSIC && (G.moodAt = (G.moodAt || 0) + 1) % 20 === 0) tuneMood();
    var st = G.st;
    syncWaveFlow(st);
    var fighting = !!(st.enemies.length || st.queue.length);
    $('game').classList.toggle('fighting', fighting);
    $('game').classList.toggle('placement-study',!!(G.drag || G.hand >= 0));
    $('terrainNote').hidden = !LG.getMap(st.map,LG.gardenRules(st)).tactic || (fighting && !G.drag);
    // the foe worth a word: a boss first, then any with a trait of its own. A plain blot says nothing to prepare for,
    // so after the first wave the line stays away and the tray keeps its room.
    var foes = fighting ? st.enemies.concat(st.queue) : [], kind = function (f) { return f.type || f.t; };
    var previewFoe = foes.filter(function (f) { var d = LG.ENEMIES[kind(f)]; return d && d.boss; })[0]
      || foes.filter(function (f) { return kind(f) !== 'blot' && kind(f) !== 'mite'; })[0] || (st.wave <= 1 ? foes[0] : null);
    var foeType = previewFoe && kind(previewFoe);
    $('combatIntel').hidden = !(foeType && LG.ENEMIES[foeType]);
    if (foeType && LG.ENEMIES[foeType]) {
      var ed = LG.ENEMIES[foeType], weak = I.enemy(foeType);
      $('combatIntel').textContent = weak.name + ' · ' + weak.desc + ((previewFoe.armor || ed.armor) && weak.desc.indexOf(t('guide.armor', {n:ed.armor})) < 0 ? ' · ' + t('guide.armor', {n:previewFoe.armor || ed.armor}) : '');
    }
    if (st.wave > 0) $('seasonResource').hidden = true;
    var tw = LG.totalWaves(st), next = st.wave + 1;
    var want = wantsUpgrade(st);
    if (want !== !!G.wantUp) { G.wantUp = want; $('bKup').classList.toggle('pulse', G.tut === 3 || want); }
    var goalKey = G.wantUp ? 'goal.upgrade' : G.tut === 1 ? 'goal.place' : G.tut === 2 && G.tm === 1 ? 'goal.twin' : G.tut === 2 && G.tm === 2 ? 'goal.merge' : !st.towers.length ? 'goal.summon' : st.wave === 0 ? 'goal.wave' : st.rewarded >= st.wave ? 'goal.clear' : 'goal.defend';
    var goalCache = [st.map, st.salt, st.wave, goalKey, I.lang].join(':');
    if (goalCache !== lastGoalKey) {
    lastGoalKey = goalCache;
    var preview = (goalKey === 'goal.wave' || goalKey === 'goal.clear') && (st.endless || next <= tw) ? LG.wavePreview(st, next) : null;
    var goalText = t(goalKey, { n: N(st.wave) }) + (preview && preview.length ? ' · ' + t('goal.next', { enemy: I.enemy(preview[0].type).name }) : '');
    if ($('nextGoal').textContent !== goalText) { $('nextGoal').textContent = goalText; resize(); }
    }
    syncWaveNotes();
    if (st.gold !== G.lastGold) {
      if (G.lastGold >= 0 && st.gold > G.lastGold) bump($('hGold'), 'bump');
      G.lastGold = st.gold; $('hGold').lastChild.textContent = N(st.gold); G.dirty = true; $('hud').classList.toggle('longSum', N(st.gold).length > 4);
    }
    if (st.lives !== G.lastLives) {
      G.lastLives = st.lives;
      var hearts = $('hLives'); hearts.lastChild.textContent = N(st.lives);
      hearts.classList.toggle('critical', st.lives <= Math.max(2, Math.floor(st.maxLives * .28)));
    }
    var tw = LG.totalWaves(st);
    var wtxt = st.endless ? N(st.wave) : st.wave + '/' + tw;
    // a boss's health shows in the wave chip above the garden, so it never covers a row of lanterns
    var boss = null;
    st.enemies.forEach(function (e) { if (LG.ENEMIES[e.type].boss && (!boss || e.maxHp > boss.maxHp)) boss = e; });
    var hw = $('hWave');
    if (boss) {
      var bp = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
      var bname = I.enemy(boss.type).name + ' ';
      wtxt = bname + Math.ceil(bp * 100) + '%';
      hw.style.setProperty('--bp', (bp * 100).toFixed(1) + '%');
    }
    if (hw.classList.contains('boss') !== !!boss) { hw.classList.toggle('boss', !!boss); hw.querySelector('use').setAttribute('href', boss ? '#i-boss' : '#i-wave'); }
    // the name is its own element: phones hide it (the panel below names the boss), so the top bar stays one line
    if (hw.lastChild.textContent !== wtxt) hw.lastChild.innerHTML = boss ? '<i class="bname">' + esc(bname) + '</i>' + esc(wtxt.slice(bname.length)) : esc(wtxt);
    var q = st.queue.length > 0 ? 1 : 0;
    if (q !== G.lastWave) { G.lastWave = q; hw.classList.toggle('incoming', !!q); G.dirty = true; }
    for (var k in G.eggs) if (Date.now() - G.eggs[k].at > 800) { delete G.eggs[k]; G.dirty = true; G.handKey = ''; }
    if (G.dirty && !pressing()) { G.dirty = false; refreshPanels(); }
  }

  // ------------------------------------------------------------ panels
  function setMode(m) {
    endHold();
    G.mode = m;
    $('mainPanel').classList.toggle('on', m === 'main');
    $('kupPanel').classList.toggle('on', m === 'kup');
    $('towerPanel').classList.toggle('on', m === 'tower');
    if (m !== 'tower') { G.tId = 0; $('tpStats').dataset.tower = ''; }
    G.kupKey = ''; $('tpSell').dataset.arm = '';
    refreshPanels();
  }
  // Gold comes in all through a wave, and every change redraws the buttons below the garden. A button replaced between
  // press and release loses its click, so nothing there is redrawn while a finger is down (at most 1.5 s, in case the
  // release is never heard; holding an upgrade keeps its own numbers fresh).
  function pressing() { return !!G.press && (!!holding || Date.now() - G.press < 1500); }
  // Press and hold a buy button: the first purchase comes with the ordinary click, a hold repeats it faster and faster.
  // `buy` returns false when it cannot go on; `after` redraws once the finger lifts.
  var holding = null, holdT = 0, holdPointer = null, holdReleaseT = 0, holdVersion = 0, holdAfters = [];
  function queueHoldAfter(f) { if (f && holdAfters.indexOf(f) < 0) holdAfters.push(f); }
  function holdAvailable(b) {
    return !doc.hidden && b.isConnected !== false && !b.disabled &&
      !(b.closest && b.closest('[inert]')) && !(doc.querySelector && doc.querySelector('.overlay.on')) &&
      !(b.getClientRects && !b.getClientRects().length);
  }
  function holdable(b, buy, after) {
    var held = false;
    b.addEventListener('pointerdown', function (e) {
      if (holdPointer !== null || e.isPrimary === false || !holdAvailable(b) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      // A new press owns the timer, even in the shop (outside #bottom). Defer an old redraw until this gesture ends.
      clearTimeout(holdT); clearTimeout(holdReleaseT); queueHoldAfter(holding); holding = null;
      held = false; holdPointer = e.pointerId;
      var version = ++holdVersion, wait = 150;
      holdT = setTimeout(function again() {
        if (version !== holdVersion || holdPointer === null) return;
        if (!holdAvailable(b)) { endHold(); return; }
        held = true; holding = after;
        if (!buy()) { endHold(); return; }
        wait = Math.max(45, wait * 0.93); holdT = setTimeout(again, wait);
      }, 420);
    });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.onclick = function (e) {
      if (!holdAvailable(b)) { held = false; endHold(); return; }
      // Keyboard activation is independent of a previous pointer's suppressed release click.
      if (e && e.detail === 0) { held = false; clearTimeout(holdT); clearTimeout(holdReleaseT); holdPointer = null; holdVersion++; }
      else if (holdPointer !== null && e && e.pointerId != null && e.pointerId !== holdPointer) return;
      if (held) { held = false; return; }
      if (buy()) queueHoldAfter(after);
      endHold();
    };
  }
  function endHold() {
    clearTimeout(holdT); clearTimeout(holdReleaseT); holdPointer = null; holdVersion++;
    queueHoldAfter(holding); holding = null;
    var callbacks = holdAfters; holdAfters = [];
    callbacks.forEach(function (f) { f(); });
  }
  function releaseHold(e) {
    if (holdPointer === null || e.pointerId !== holdPointer) return;
    clearTimeout(holdT); holdPointer = null;
    var version = holdVersion;
    clearTimeout(holdReleaseT);
    holdReleaseT = setTimeout(function () { if (version === holdVersion) endHold(); }, 80);
  }
  function refreshPanels() {
    if (!G.st) return;
    if (G.mode === 'main') refreshMain();
    else if (G.mode === 'kup') refreshKup();
    else if (G.mode === 'tower') refreshTower();
  }

  var lastPreviewKey = '';
  function refreshMain() {
    var st = G.st, tw = LG.totalWaves(st), n = st.wave + 1;
    var key = st.map + ':' + n + ':' + st.endless + ':' + I.lang;
    if (key !== lastPreviewKey) {
      lastPreviewKey = key;
      var list = $('wpList'); list.innerHTML = '';
      var pv = LG.wavePreview(st, n), news = LG.newTypesIn(st, n);
      if (pv) {
        // shadows only the newer rules bring are new the first time this player meets them
        pv.forEach(function (g) { if ((g.type === 'wisp' || g.type === 'guard') && !(prog.foes && prog.foes[g.type]) && news.indexOf(g.type) < 0) news.push(g.type); });
        var twi = LG.waveMod(st, n), tier = LG.waveTier(st, n);
        if (tier) { var tc = el('button', 'foe twist boss', esc(t(tier === 'boss' ? 'wave.tagBoss' : 'wave.tagMini'))); tc.onclick = function () { toast(t(tier === 'boss' ? 'wave.bigBoss' : 'wave.mini')); }; list.appendChild(tc); }
        else if (twi) { var tx = I.twist(twi.id), mc = el('button', 'foe twist', esc(tx.name)); mc.dataset.twist = twi.id; mc.onclick = function () { toast(tx.name + ' · ' + tx.desc); }; list.appendChild(mc); }
        pv.forEach(function (g) {
          var chip = el('button', 'foe' + (news.indexOf(g.type) >= 0 && g.type !== 'blot' ? ' new' : ''));
          chip.appendChild(icon('enemy', g.type, 24));
          chip.appendChild(el('span', null, '×' + g.count + (g.flying ? ' <span class="air">' + t('game.air') + '</span>' : '')));
          chip.setAttribute('aria-label', I.enemy(g.type).name+' ×'+g.count+' · '+enemyAdvice(st,g.type));
          chip.title=enemyAdvice(st,g.type);
          chip.onclick = function () { var d = I.enemy(g.type); toast(d.name + ' · ' + t('guide.hp', { n: N(g.hp) }) + (g.armor ? ' · ' + t('guide.armor', { n: g.armor }) : '') + ' · ' + d.desc + ' · ' + enemyAdvice(st,g.type),5500); };
          list.appendChild(chip);
        });
        // phones: a shorter label ("다음 7/10"), and chips that would run off the screen fold into one "+N" chip
        var narrow = root.matchMedia && root.matchMedia('(max-width: 470px)').matches || list.parentNode.clientWidth > 0 && list.parentNode.clientWidth < 330;
        $('wpLabel').textContent = narrow ? t('wave.nextShort', { n: N(n) }) + (st.endless ? '' : '/' + tw) : t('wave.next', { n: N(n) }) + (st.endless ? '' : t('wave.of', { n: tw }));
        fitPreview(list, pv);
        news = news.filter(function (x) { return x !== 'blot'; });
        if (news.length) {
          toastLater(t('wave.newFoe', { list: news.map(function (x) { return I.enemy(x).name; }).join(', ') }));
          if (!prog.foes) prog.foes = {};
          news.forEach(function (x) { if (x === 'wisp' || x === 'guard') prog.foes[x] = LG.dayKey(); }); saveProg();
        }
      } else { $('wpLabel').textContent = t('wave.last'); }
    }
    // call button
    var btn = $('callBtn'), can = LG.canCallWave(st), bonus = LG.earlyBonus(st);
    btn.disabled = !can;
    var left = can ? autoLeft(st) : -1;
    var label = !can ? (st.wave >= tw ? t('game.lastWave') : t('game.coming')) : (st.wave === 0 ? t('game.call') : t('game.next')) + (bonus ? ' <span class="bonus">' + '+' + N(bonus) + '</span>' : '') +
      (left >= 0 ? ' <span class="auto">' + t('game.auto', { n: Math.ceil(left) }) + '</span>' : '');
    if (btn.innerHTML !== label) btn.innerHTML = label;
    btn.title = bonus ? t('plan.earlyRisk',{n:N(bonus),k:N(st.enemies.filter(function(e){return e.hp>0;}).length)}) : '';
    btn.classList.toggle('counting', left >= 0);
    btn.classList.toggle('autoglow', autoOn() && !st.result);
    btn.style.setProperty('--p', left >= 0 && G.autoLen ? (1 - left / G.autoLen).toFixed(3) : '0');
    btn.classList.toggle('pulse', G.tut === 2 && !G.tm);
    // summon button
    var sc = LG.summonCost(st), sb = $('bSummon');
    sb.disabled = st.gold < sc || !!st.result;
    $('summonCost').innerHTML = '<svg><use href="#i-coin"/></svg>' + N(sc);
    var pl = LG.pityLeft(st);
    // legend gauge: fills with every summon once legends can come; near the top new eggs shine gold
    var lgg = LG.legendGauge ? LG.legendGauge(st) : { open: false }, lgb = $('lgGauge');
    lgb.hidden = !lgg.open;
    if (lgg.open) {
      lgb.style.setProperty('--f', lgg.fill.toFixed(3));
    }
    // once legends can come, the button's small line is the legend chance (the ★2 promise still shows when it is this one)
    var ptx = lgg.open ? (pl === 1 ? '★2 · ' : '') + t('leg.chance', { p: N(Math.round(lgg.chance * 1000) / 10) }) : pl === 1 ? t('game.pityNow') : t('game.pity', { n: pl });
    if ($('pityText').textContent !== ptx) $('pityText').textContent = ptx;
    G.lnear = lgg.open && lgg.fill >= 0.9;
    lgb.classList.toggle('near', G.lnear);
    // ten summons in a row: as many as the gold allows, up to ten
    var mn = multiCount(st), mb = $('bSummon10');
    mb.disabled = mn < 2 || !!st.result || !!G.multi;
    var mt = t('game.multi', { n: Math.max(2, mn) });
    if ($('s10n').textContent !== mt) $('s10n').textContent = mt;
    $('s10Cost').innerHTML = '<svg><use href="#i-coin"/></svg>' + N(multiCost(st, Math.max(2, mn)));
    sb.classList.toggle('pulse', G.tut === 0 || G.tm === 1);
    // upgrade dot: something affordable
    var cheap = st.allowed.some(function (k) { return !LG.TOWERS[k].special && st.gold >= LG.kupCost(st, k); });
    $('kupDot').classList.toggle('on', cheap);
    $('bKup').classList.toggle('pulse', G.tut === 3 || G.wantUp);
    refreshFormations();
    refreshHand();
    refreshReady();
  }
  function formationSlot(st, i) { return st.formations && Array.isArray(st.formations) ? st.formations[i] : null; }
  function refreshFormations() {
    var st = G.st, ready = LG.formationReady(st);
    $('formationPanel').hidden = G.tut >= 0 && G.tut < 4;
    $('formationHint').textContent = t(ready ? 'formation.hint' : 'formation.busy');
    ['A', 'B'].forEach(function (label, i) {
      $('saveFormation' + label).disabled = !ready || !st.towers.length;
      var layout = formationSlot(st, i), err = layout ? LG.checkFormation(st, layout) : 'empty';
      var b = $('useFormation' + label); b.disabled = !!err;
      b.textContent = t(layout && err === 'changed' ? 'formation.changed' : 'formation.use' + label);
    });
  }
  function saveFormation(i) {
    var st = G.st, layout = st && LG.captureFormation(st); if (!layout) return;
    if (!Array.isArray(st.formations)) st.formations = [];
    st.formations[i] = layout; saveRun(); G.dirty = true; refreshFormations(); toast(t('formation.saved', { slot: i ? 'B' : 'A' }));
  }
  function useFormation(i) {
    var st = G.st; if (!st) return;
    var r = LG.restoreFormation(st, formationSlot(st, i));
    if (!r.ok) { toast(t('formation.invalid')); return; }
    G.dirty = true; G.handKey = ''; G.readyKey = ''; saveRun(); refreshPanels(); sfx('tap'); toast(t('formation.restored', { slot: i ? 'B' : 'A' }));
  }
  ['A', 'B'].forEach(function (label, i) {
    $('saveFormation' + label).onclick = function () { saveFormation(i); };
    $('useFormation' + label).onclick = function () { useFormation(i); };
  });
  $('formationPanel').addEventListener('toggle', resize);
  function recipeHint(st) {
    if (st.rules >= 13) return null;
    var have = {};
    st.hand.forEach(function (h) { have[h.t] = 1; });
    st.towers.forEach(function (x) { have[x.type] = 1; });
    for (var i = 0; i < LG.RECIPES.length; i++) {
      var r = LG.RECIPES[i];
      if (prog.recipes[r.id] || !LG.recipeOpen(st, r)) continue;
      var n = (have[r.a] ? 1 : 0) + (have[r.b] ? 1 : 0);
      if (n >= 1) return { r: r, n: n };
    }
    // legends: a part counts once it has the stars the recipe needs
    if (st.rules >= 6) {
      var hg = {};
      st.hand.forEach(function (h) { hg[h.t] = Math.max(hg[h.t] || 0, h.g); });
      st.towers.forEach(function (x) { hg[x.type] = Math.max(hg[x.type] || 0, x.g); });
      for (i = 0; i < LG.LRECIPES.length; i++) {
        var q = LG.LRECIPES[i], m = (hg[q.a] >= q.min ? 1 : 0) + (hg[q.b] >= q.min ? 1 : 0);
        if (m === 1 && (hg[q.a] || 0) + (hg[q.b] || 0) > 0) return { r: q, n: m };
      }
    }
    return null;
  }
  // ------------------------------------------------------------ combinations ready right now (hand and field)
  function comboKey(st) {
    return st.hand.map(function (h) { return h.t + h.g; }).join(',') + '|' + st.towers.map(function (x) { return x.id + x.type + x.g; }).join(',') + '|' + JSON.stringify(st.kup || {}) + '|' + I.lang + '|' + Object.keys(prog.recipes).length;
  }
  function readyCombos(st) {
    var k = comboKey(st);
    if (G.combo && G.combo.key === k) return G.combo.list;
    var items = [];
    st.hand.forEach(function (h, i) { items.push({ id: 'h' + i, h: i, t: h.t, g: h.g }); });
    st.towers.forEach(function (x) { items.push({ id: 'f' + x.id, f: x.id, t: x.type, g: x.g, x: x.x, y: x.y }); });
    var all = [];
    for (var i = 0; i < items.length; i++) for (var j = i + 1; j < items.length; j++) {
      var res = LG.mergeResult(items[i], items[j], st);
      if (res) all.push({ a: items[i], b: items[j], res: res });
    }
    // recipes first, then the strongest; each lantern shows up in one suggestion only
    all.sort(function (p, q) { return (q.res.legend ? 2 : q.res.recipe ? 1 : 0) - (p.res.legend ? 2 : p.res.recipe ? 1 : 0) || q.res.g - p.res.g; });
    var used = {}, list = [];
    all.forEach(function (c) { if (used[c.a.id] || used[c.b.id]) return; used[c.a.id] = used[c.b.id] = 1; list.push(c); });
    G.combo = { key: k, list: list, total: all.length };
    return list;
  }
  function doCombo(c) {
    var st = G.st, a = c.a, b = c.b, r;
    if (a.h != null && b.h != null) r = LG.mergeHand(st, a.h, b.h);
    else if (a.h != null || b.h != null) { var hh = a.h != null ? a : b, ff = a.h != null ? b : a; r = LG.place(st, hh.h, ff.x, ff.y); }
    else r = LG.move(st, a.f, b.x, b.y);
    if (r && r.ok) { G.hand = -1; G.eggs = {}; G.handKey = ''; G.readyKey = ''; if (G.mode === 'tower') setMode('main'); G.dirty = true; saveRun(); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* */ } }
    return r;
  }
  // Every ordinary pair of twins, over and over until none is left. Pairs a wonder could still eat are left alone, and so
  // are wonders and legends: those stay the player's own choice. Each step is the same move as a tap on one suggestion.
  function keptKinds(st) {
    var all = st.towers.map(function (x) { return { t: x.type, g: x.g }; }).concat(st.hand), keep = {};
    if (st.rules >= 13) all.forEach(function (x) {
      var q = LG.UNIQUES[x.t] && LG.recipe13(st, x.t); if (q) keep[q.a + ':' + x.g] = keep[q.b + ':' + x.g] = 1;
    });
    // older rules (today's and this week's challenge): a recipe needs equal stars, so both of its parts wait
    else all.forEach(function (x) { if (all.some(function (y) { var m = y.t !== x.t && LG.mergeResult(x, y, st); return m && m.recipe; })) keep[x.t + ':' + x.g] = 1; });
    return keep;
  }
  function twinPair(st) {
    var feed = keptKinds(st), by = {}, best = null;
    function add(o) { var k = o.t + ':' + o.g; if (!LG.TOWERS[o.t].special && !feed[k]) (by[k] = by[k] || []).push(o); }
    st.towers.forEach(function (x) { add({ f: x.id, t: x.type, g: x.g, x: x.x, y: x.y, tw: x }); });
    st.hand.forEach(function (h, i) { add({ h: i, t: h.t, g: h.g }); });
    for (var k in by) if (by[k].length > 1 && (!best || by[k][0].g < best[0].g)) best = by[k];
    if (!best) return null;
    // the one standing on the better stretch of path keeps its tile
    best.forEach(function (o) { var p = o.tw && LG.placementFootprint(st, o.tw, o.x, o.y); o.v = p ? p.ground.concat(p.air).reduce(function (n, q) { return n + q.covered; }, 0) : -1; });
    best.sort(function (p, q) { return q.v - p.v; });
    return { a: best[best.length - 1], b: best[0] };
  }
  // how many merges one press would make (each pair of twins makes a star higher, which may find its own twin)
  function twinMerges(st) {
    var n = 0, by = {}, feed = keptKinds(st);
    st.towers.forEach(function (x) { if (!LG.TOWERS[x.type].special) { by[x.type] = by[x.type] || []; by[x.type][x.g] = (by[x.type][x.g] || 0) + 1; } });
    st.hand.forEach(function (h) { if (!LG.TOWERS[h.t].special) { by[h.t] = by[h.t] || []; by[h.t][h.g] = (by[h.t][h.g] || 0) + 1; } });
    for (var k in by) for (var g = 1; g < by[k].length; g++) { var c = by[k][g] || 0; if (c < 2 || feed[k + ':' + g]) continue; n += c >> 1; by[k][g + 1] = (by[k][g + 1] || 0) + (c >> 1); }
    return n;
  }
  function mergeAll() {
    var st = G.st; if (!st || st.result || G.merging) return;
    var left = 200, c;
    G.merging = 1; G.hand = -1; if (G.mode === 'tower') setMode('main');
    (function next() {
      if (G.st !== st || st.result || !left-- || !(c = twinPair(st)) || !doCombo(c).ok) { G.merging = 0; G.readyKey = ''; G.dirty = true; return; }
      G.mergeT = setTimeout(next, 110);
    })();
  }
  function silIcon(type) { var c = icon('tower', type, 24, 0, 1); c.className = 'sil'; return c; }
  function refreshReady() {
    var st = G.st, box = $('ready'), list = st.result ? [] : readyCombos(st);
    var W = st.rules >= 13 && !st.result;
    var near = !W && !list.length && !st.result && !st.enemies.length && !st.queue.length ? recipeHint(st) : null;
    // rules 13: the recipes of this adventure stay in view, closest to done first, with the part still missing dimmed
    var goals = W ? LG.knownRecipes(st).map(function (r) { return { r: r, s: wonderState(st, r) }; }).filter(function (x) { return !x.s.ready; }).sort(function (a, b) { return (a.s.own ? 1 : 0) - (b.s.own ? 1 : 0) || b.s.n - a.s.n; }).slice(0, Math.max(1, 3 - list.length)) : [];
    var many = st.result || G.tut >= 0 && G.tut < 3 ? 0 : twinMerges(st); if (many < 2) many = 0;
    var key = many + '|' + list.map(function (c) { return c.a.id + c.b.id + c.res.t + c.res.g; }).join(',') + '|' + (near ? near.r.id + near.n : '') + '|' + goals.map(function (x) { return x.r.out + x.s.a + x.s.b + x.s.own; }).join(',') + '|' + I.lang;
    if (key === G.readyKey) return;
    G.readyKey = key;
    if(G.readyObserver)G.readyObserver.disconnect();
    box.innerHTML = '';
    box.classList.toggle('on', !!(list.length || near || goals.length));
    document.body.classList.toggle('readyOn', box.classList.contains('on'));
    var rail=box, items=el('div'); items.id='readyItems'; items.tabIndex=0; items.setAttribute('aria-label',t('wonder.rail')); rail.appendChild(items); box=items;
    var next=el('button','',t('wonder.next')); next.id='readyNext'; next.type='button'; next.setAttribute('aria-label',t('wonder.nextAria')); rail.appendChild(next);
    function advance(){var cards=Array.from(items.querySelectorAll('.rchip')), target=cards.find(function(c){return c.getBoundingClientRect().right>items.getBoundingClientRect().right+1;});items.scrollLeft=target?items.scrollLeft+target.getBoundingClientRect().left-items.getBoundingClientRect().left:0;}
    next.onclick=advance; items.onkeydown=function(e){if(e.target!==items||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();items.scrollLeft=e.key==='Home'?0:e.key==='End'?items.scrollWidth:items.scrollLeft+(e.key==='ArrowLeft'?-1:1)*Math.max(80,items.clientWidth*.8);};
    items.addEventListener('focusin',function(e){if(e.target!==items)e.target.scrollIntoView({block:'nearest',inline:'nearest'});});
    function railSize(){next.hidden=items.scrollWidth<=rail.clientWidth+1;}
    requestAnimationFrame(railSize); if(typeof ResizeObserver==='function'){G.readyObserver=new ResizeObserver(railSize);G.readyObserver.observe(rail);}
    if (list.length) {
      if (many) {
        var ab = el('button', 'rchip mergeall', '<b>' + esc(t('game.mergeAll')) + '</b><span class="rg">×' + N(many) + '</span>');
        ab.setAttribute('aria-label', t('game.mergeAllAria', { n: N(many) }));
        ab.onclick = function () { sfx('tap'); mergeAll(); };
        box.appendChild(ab);
      } else box.appendChild(el('span', 'rlabel', t('game.ready')));
      list.slice(0, 3).forEach(function (c) {
        var b = el('button', 'rchip' + (c.res.recipe ? ' recipe' : '') + (c.res.uniq ? ' wonder' : '') + (c.res.legend ? ' legend' : ''));
        b.style.setProperty('--rc', LGR.lanternColor(c.res.t));
        b.appendChild(icon('tower', c.a.t, 24, Math.min(c.a.g, 3) - 1, c.a.g));
        b.appendChild(el('i', '', '+'));
        b.appendChild(icon('tower', c.b.t, 24, Math.min(c.b.g, 3) - 1, c.b.g));
        b.appendChild(el('i', '', '→'));
        var known = !c.res.recipe || c.res.uniq || prog.recipes[c.res.recipe] || (st.rules >= 13 && prog.legends && prog.legends[c.res.t]);
        if (known) b.appendChild(icon('tower', c.res.t, 26, Math.min(c.res.g, 3) - 1, c.res.g)); else b.appendChild(el('b', 'qm', '?'));
        b.appendChild(el('span', 'rg', '★' + N(c.res.g)));
        var rname = known ? tname(c.res.t) : t('guide.unknown');
        b.setAttribute('aria-label', t('game.comboAria', { a: tname(c.a.t) + ' ★' + c.a.g, b: tname(c.b.t) + ' ★' + c.b.g, c: rname + ' ★' + c.res.g }));
        b.onclick = function () { sfx('tap'); doCombo(c); };
        box.appendChild(b);
      });
      if (list.length > 3) box.appendChild(el('span', 'rlabel', t('game.readyMore', { n: list.length - 3 })));
    }
    if (goals.length) {
      if (!list.length) box.appendChild(el('span', 'rlabel', esc(t('wonder.strip'))));
      goals.forEach(function (x) {
        var r = x.r, gb = el('button', 'rchip goal' + (x.s.own ? ' own' : '')); gb.style.setProperty('--rc', LGR.lanternColor(r.out));
        gb.appendChild(partIcon(r.a, x.s.a, 24)); gb.appendChild(partIcon(r.b, x.s.b, 24)); gb.appendChild(el('i', '', '→')); gb.appendChild(icon('tower', r.out, 32, 2, 2));
        gb.setAttribute('aria-label', tname(r.a) + ' + ' + tname(r.b) + ' → ' + tname(r.out)); gb.title = tname(r.a) + ' + ' + tname(r.b) + ' → ' + tname(r.out);
        gb.onclick = function () { sfx('tap'); openWbook(); };
        box.appendChild(gb);
      });
    } else if (near) {
      var have = {}, mn = near.r.min || 1; st.hand.forEach(function (h) { if (h.g >= mn) have[h.t] = 1; }); st.towers.forEach(function (x) { if (x.g >= mn) have[x.type] = 1; });
      var got = have[near.r.a] ? near.r.a : near.r.b, miss = got === near.r.a ? near.r.b : near.r.a;
      var nb = el('button', 'rchip dim' + (near.r.min ? ' legend' : ''));
      nb.appendChild(icon('tower', got, 24, 0, mn)); nb.appendChild(el('i', '', '+')); nb.appendChild(silIcon(miss)); nb.appendChild(el('i', '', '→'));
      if (near.r.min && prog.legends && prog.legends[near.r.out]) nb.appendChild(icon('tower', near.r.out, 26, 2, mn)); else nb.appendChild(el('b', 'qm', '?'));
      if (near.r.min) nb.appendChild(el('span', 'rg', '★' + N(mn)));
      nb.appendChild(el('span', 'rg', near.n + '/2'));
      nb.setAttribute('aria-label', t('game.needPiece', { a: tname(got) }));
      nb.onclick = function () { toast(t('game.needPiece', { a: tname(got) })); };
      box.appendChild(nb);
    }
  }
  function refreshHand() {
    var st = G.st, wrap = $('hand');
    var key = I.lang + '|' + G.hand + '|' + G.mode + G.tId + '|' + st.hand.map(function (h) { return h.t + h.g + (h.sh ? '*' : ''); }).join(',') + '|' + Object.keys(G.eggs).join(',') + '|' + comboKey(st);
    if (key === G.handKey) return;
    G.handKey = key;
    wrap.innerHTML = '';
    if (!st.hand.length) {
      var rh = recipeHint(st);
      wrap.appendChild(el('span', 'small handnote', rh ? t('game.recipeNear', { name: t('guide.unknown'), a: rh.n, b: 2 }) : t('game.handEmpty')));
      return;
    }
    var count = {};
    st.hand.forEach(function (h) { var k = h.t + ':' + h.g; count[k] = (count[k] || 0) + 1; });
    st.towers.forEach(function (x) { var k = x.type + ':' + x.g; count[k] = (count[k] || 0) + 1; });
    // hand lanterns in a ready combination wear its colour; with one picked up, the ones it can join glow
    var rcol = {};
    readyCombos(st).forEach(function (c) { [c.a, c.b].forEach(function (x) { if (x.h != null) rcol[x.h] = LGR.lanternColor(c.res.t); }); });
    var held = G.hand >= 0 ? st.hand[G.hand] : null, selTw = G.mode === 'tower' ? LG.towerById(st, G.tId) : null;
    st.hand.forEach(function (h, i) {
      var egg = G.eggs[i];
      var mate = (held && i !== G.hand && LG.mergeResult(held, h, st)) || (selTw && LG.mergeResult({ t: selTw.type, g: selTw.g }, h, st));
      var c = el('button', 'hcard g' + Math.min(h.g, 6) + (i === G.hand ? ' sel' : '') + (count[h.t + ':' + h.g] >= 2 ? ' twin' : '') + (egg ? ' egg' + (egg.gold ? ' goldegg' : '') : '') + (rcol[i] ? ' ready' : '') + (mate ? ' mate' : '') + (h.sh ? ' shiny' : ''));
      if (rcol[i]) c.style.setProperty('--rc', rcol[i]);
      c.dataset.i = String(i);
      c.appendChild(icon('tower', h.t, 38, Math.min(h.g, 3) - 1, h.g));
      c.appendChild(el('span', 'gr', '★' + N(h.g)));
      if (egg) c.appendChild(el('span', 'shell'));
      c.setAttribute('aria-label', (h.sh ? t('game.shinyTag') + ' ' : '') + tname(h.t) + ' ★' + h.g);
      c.onclick = function (ev) {
        if (ev.target && ev.target.classList && ev.target.classList.contains('hsell')) return;
        sfx('tap');
        // a lantern already picked up from the hand, or one picked on the field, joins this one if they combine
        if (G.hand >= 0 && G.hand !== i && LG.canMergeHand(st, G.hand, i) === null) { doCombo({ a: { h: G.hand }, b: { h: i } }); return; }
        var tw = G.mode === 'tower' ? LG.towerById(st, G.tId) : null;
        if (tw && G.hand < 0 && LG.mergeResult({ t: tw.type, g: tw.g }, h, st)) { doCombo({ a: { h: i }, b: { f: tw.id, x: tw.x, y: tw.y } }); return; }
        if (G.hand === i && Date.now() - (G.pickAt || 0) < 450 && quickMergeHand(i)) return;
        G.hand = G.hand === i ? -1 : i; G.pickAt = Date.now();
        if (G.mode !== 'main') setMode('main');
        if (G.tut === 0 || G.tut === 1) { G.tut = 1; showTip(); }
        G.handKey = ''; refreshHand();
      };
      if (i === G.hand) {
        var sell = el('span', 'hsell', t('game.sellHand', { n: N(Math.floor(h.s * 0.7)) }));
        sell.setAttribute('role', 'button');
        sell.onclick = function (ev) { ev.stopPropagation(); var r = LG.sellHand(st, i); if (r.ok) { toast(t('game.sold', { n: N(r.gold) })); G.hand = -1; G.handKey = ''; saveRun(); G.dirty = true; } };
        c.appendChild(sell);
      }
      wrap.appendChild(c);
    });
  }
  // how many summons in a row the gold covers (up to 10), and what they cost together
  function multiCount(st) {
    var g = st.gold, n = 0, s = st.summons || 0;
    while (n < 10) { var c = LG.summonCost({ summons: s + n }); if (g < c) break; g -= c; n++; }
    return n;
  }
  function multiCost(st, n) { var c = 0, s = st.summons || 0; for (var i = 0; i < n; i++) c += LG.summonCost({ summons: s + i }); return c; }
  // the eggs crack one by one, 0.15 s apart, each a little higher
  function doSummon10() {
    var st = G.st, n = multiCount(st);
    if (n < 2 || G.multi || st.result) return;
    if (G.tut === 0 || G.tm === 1) { doSummon(); return; }
    var i = 0;
    (function next() {
      if (G.st !== st || st.result || i >= n || LG.canSummon(st)) { G.multi = 0; G.dirty = true; return; }
      G.multi = i + 1; doSummon(); i++;
      G.multiT = setTimeout(next, 150);
    })();
  }
  function doSummon() {
    var st = G.st, r = LG.summon(st);
    if (!r.ok) { if (r.err === 'gold') toast(t('game.gold')); return; }
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (x) { /* */ }
    // Use ordinary placement actions so existing deterministic replay rules stay unchanged.
    // it lands on the free tile that reaches the most path (not simply the top-left one), so it defends at once
    var placed = null, hi = st.hand.length - 1, at = LG.autoTile(st, st.hand[hi].t, st.hand[hi].g);
    if (at) placed = LG.place(st, hi, at.x, at.y);
    if (placed && placed.ok) {
      G.hand = -1;
      if (G.tut === 0) { G.tut = 2; G.tm = twinNext(st) ? 1 : 0; showTip(); }
      else if (G.tm === 1) { G.tm = 2; G.tId = placed.tower.id; setMode('tower'); showTip(); }
      placeTip();
    } else {
      G.hand = hi; // A full garden never destroys the summon: keep it in the existing hand.
      toast(t('tactics.full'));
      if (G.tut === 0) { G.tut = 1; showTip(); }
      else if (G.tm === 1) { G.tm = 2; showTip(); }
    }
    G.handKey = ''; G.dirty = true; saveRun();
  }

  // ------------------------------------------------------------ read-only purchase/merge planning
  function detailNum(n) { return Math.abs(n) < 10000 && isFinite(n) ? String(Math.abs(n) < 2 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10) : N(n); }
  function attackSample(v) { return v.hit != null ? t('plan.hit', {n:detailNum(v.hit)}) : t('plan.beam', {a:detailNum(v.beamMin), b:detailNum(v.beamMax)}); }
  function upgradeLine(a,b) {
    var line = attackSample(a) + ' → ' + (b.hit != null && a.hit != null ? detailNum(b.hit) : attackSample(b));
    if (a.rate !== b.rate) line += ' · ' + t('plan.rate', {a:detailNum(a.rate),b:detailNum(b.rate)});
    if (a.crit !== b.crit) line += ' · ' + t('plan.crit', {a:Math.round(a.crit*100),b:Math.round(b.crit*100)});
    if (a.range !== b.range) line += ' · ' + t('plan.range', {a:detailNum(a.range),b:detailNum(b.range)});
    return line;
  }
  function upgradePreview(st,k) {
    var p = Plan.kindUpgrade(st,k); if (!p) return '';
    return '<span class="kup-preview"><span>'+esc(upgradeLine(p.before,p.normal))+'</span><span class="lucky">'+esc(t('plan.great',{p:Math.round(p.greatChance*100)}))+' '+esc(p.great.hit != null ? t('plan.hit',{n:detailNum(p.great.hit)}) : attackSample(p.great))+(p.field ? '' : ' · '+esc(t('plan.sampleEmpty')))+'</span></span>';
  }
  function enemyAdvice(st,type) {
    var d=LG.ENEMIES[type]; if (!d) return '';
    if (d.flying) {
      var air=st.towers.some(function(l){return !!LG.TOWERS[l.type].air;});
      return t(air?'plan.airReady':'plan.airLow');
    }
    if (d.armor>0) return t('plan.armor');
    if (d.shield) return t('plan.shield');
    if (d.heal && LG.roundsEnd(st)) return t('plan.heal');
    if (d.speed>=1.8) return t('plan.fast');
    return t('plan.ground');
  }
  function upgradesBought(st) { var n = 0; for (var k in st.kup || {}) n += st.kup[k] || 0; return n; }
  // Somebody who only summons and merges carries the price of several upgrades around and falls at 1-8. The lessons never say what
  // the upgrade button is for, so while hardly any were bought the goal line says it and the button glows. It is quiet again after
  // two upgrades a garden, and for good after twelve or for a player who has been past the second chapter.
  function wantsUpgrade(st) {
    if (!st.kup || st.result || st.wave < 2 || G.tut >= 0 || prog.bestStage >= 20) return false;
    if (upgradesBought(st) >= Math.min(12, 2 * ((st.chain || 0) + 1))) return false;
    if (G.wantUp && G.wantAt === st.wave) return true;   // no flicker while the gold goes up and down within one wave
    var can = st.towers.some(function (x) { return !LG.TOWERS[x.type].special && st.gold >= LG.kupCost(st, x.type); });
    if (can) G.wantAt = st.wave;
    return can;
  }
  // What the lost garden itself shows was left undone: twins nobody merged, or hardly any upgrades for how far it got.
  // Either one costs more than any enemy, so it goes before the advice about the enemy that got through.
  function habitAdvice(st) {
    if (!st.kup) return '';
    if (!st.towers.length && !(st.hand && st.hand.length)) return t('plan.summonFirst');
    var pairs = twinMerges(st), ups = upgradesBought(st);
    if (pairs >= 3) return t('plan.mergeMore', { n: N(pairs) });
    if (ups < 2 * ((st.chain || 0) + 1)) return ups ? t('plan.upMore', { n: N(ups) }) : t('plan.upFirst');
    return '';
  }
  function mergePreview(st,tw,mp) {
    if (!mp) return '';
    var key=[st.pv,tw.id,tw.type,tw.g,tw.x,tw.y,JSON.stringify(st.hand),I.lang,VIEW.isWide()].join(':');
    if (G.mergePlanState===st && G.mergePlanKey===key) return G.mergePlanHtml;
    var p=Plan.merge(st,tw,mp); if (!p) return '';
    G.mergePlanState=st; G.mergePlanKey=key;
    var materialTile=mp.tower ? VIEW.tile(mp.tower.x,mp.tower.y) : null;
    var source=mp.tower ? t('plan.materialField',{name:tname(mp.item.t),g:N(mp.item.g),row:N(materialTile.y+1),col:N(materialTile.x+1)}) : t('plan.materialHand',{name:tname(mp.item.t),g:N(mp.item.g)});
    var reach=t('plan.afterReach',{ground:footprintPercent(p.after.ground),air:footprintPercent(p.after.air)})+(p.after.airPower<1?' · '+t(p.after.airPower?'placement.lowAir':'placement.noAir'):'');
    // the hit now beside the hit after: on a phone the full numbers start below the fold
    var hit=attackSample(p.now)+' → '+(p.now.hit!=null&&p.stats.hit!=null ? detailNum(p.stats.hit) : attackSample(p.stats));
    G.mergePlanHtml='<p class="merge-planning"><b>'+esc(t('plan.mergeGrade',{n:N(p.g)}))+' · '+esc(hit)+'</b><br><span class="merge-material">'+esc(source)+'</span><br>'+esc(t('plan.fieldCount',{a:N(p.from),b:N(p.to)}))+'<span class="merge-why"> · '+esc(t(p.fieldMaterial?'plan.mergeField':'plan.mergeHand'))+'</span><br><span class="merge-reach">'+esc(reach)+'</span></p>';
    return G.mergePlanHtml;
  }

  // ------------------------------------------------------------ upgrades by kind
  function refreshKup() {
    var st = G.st;
    $('kupGold').lastChild.textContent = N(st.gold);
    var key = I.lang + '|' + st.gold + '|' + JSON.stringify(st.kup) + '|' + JSON.stringify(st.lup || {}) + '|' + st.towers.map(function (x) { return x.type + x.g; }).join(',') + '|' + st.hand.map(function (h) { return h.t + h.g; }).join(',');
    if (key === G.kupKey) return;
    G.kupKey = key;
    var list = $('kupList'); list.innerHTML = '';
    st.allowed.filter(function (k) { return !LG.TOWERS[k].special; }).forEach(function (k) {
      var L = st.kup[k] || 0, c = LG.kupCost(st, k), nx = LG.nextMilestone(L);
      var mine = st.towers.filter(function (x) { return x.type === k || (LG.TOWERS[x.type].from && LG.TOWERS[x.type].from.indexOf(k) >= 0); }).length;
      var abI = nx <= 30 ? nx / 5 - 1 : -1;
      var row = el('div', 'kuprow kind-planning' + (st.gold >= c ? '' : ' poor') + (mine ? '' : ' unused') + (G.kupOpen === k ? ' open' : ''));
      row.dataset.k = k;
      row.appendChild(icon('tower', k, 36, Math.min(2, Math.floor(L / 10)), 1 + Math.floor(L / 10)));
      row.appendChild(el('div', 'kt', '<b>' + esc(I.title(L) + tname(k)) + '</b> <span class="lv">' + t('kup.lv', { n: N(L) }) + '</span>'));
      var more = el('div', 'kt kx', '<span class="small">' +
        t('kup.next', { n: N(nx), k: N(nx - L) }) + (abI >= 0 ? ' · ' + esc(I.ability(k, abI).name) : '') + ' · ' + (mine ? t('kup.owned', { n: mine }) : t('kup.none')) + '</span>' + upgradePreview(st,k));
      var buy=el('button','kc','<b>'+esc(t('game.upgrade'))+'</b><span><svg><use href="#i-coin"/></svg><em>'+N(c)+'</em></span>');
      buy.setAttribute('aria-label',t('plan.buyAria',{name:tname(k),n:N(c)})); buy.disabled=st.gold<c;
      row.appendChild(buy); row.appendChild(more);
      if(st.gold<c) more.appendChild(el('span','planning-note',esc(t('plan.shortGold',{n:N(c-st.gold)}))));
      // phones show small tiles; a tap on one (not on its price) opens its details, it never buys
      row.onclick = function (e) {
        if (buy.contains(e.target)) return;
        G.kupOpen = G.kupOpen === k ? '' : k;
        Array.prototype.forEach.call(list.querySelectorAll('.kind-planning'), function (x) { x.classList.toggle('open', x.dataset.k === G.kupOpen); });
        if (G.kupOpen && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
      };
      holdable(buy, function () {
        var r = LG.kindUpgrade(st, k);
        if (!r.ok) { if (!holding) toast(t('game.gold')); return false; }
        if (G.tut === 3) endTut();
        var lv = st.kup[k] || 0, nc = LG.kupCost(st, k);
        row.querySelector('.lv').textContent = t('kup.lv', { n: N(lv) }); buy.querySelector('em').textContent = N(nc);
        $('kupGold').lastChild.textContent = N(st.gold);
        return !G.paused && !st.result && G.st === st && !(LG.kupPicks(st, k) > 0);
      }, function () { G.kupKey = ''; G.dirty = true; saveRun(); refreshKup(); });
      list.appendChild(row);
    });
    if (st.rules >= 13) wonderRows(st, list);
    if (st.rules >= 6) legendRows(st, list);
  }
  function wonderRows(st, list) {
    var b = el('button', 'kuprow wbookbtn', '<div class="kt"><b>' + esc(t('wonder.bookTitle')) + '</b><br><span class="small">' + LG.knownRecipes(st).map(function (r) { return esc(tname(r.out)); }).join(' · ') + '</span></div>');
    b.onclick = function () { sfx('tap'); openWbook(); };
    list.appendChild(b);
  }
  // legends: the ones you own can grow their skill; the rest show how far their parts are
  function legendRows(st, list) {
    var hg = {};
    st.hand.forEach(function (h) { hg[h.t] = Math.max(hg[h.t] || 0, h.g); });
    st.towers.forEach(function (x) { hg[x.type] = Math.max(hg[x.type] || 0, x.g); });
    list.appendChild(el('div', 'ksec legend', esc(t('leg.title'))));
    var locked=el('details','locked-recipes'), lockedBody=el('div'), lockedCount=0;
    locked.open=!!G.lockedRecipesOpen; locked.ontoggle=function(){G.lockedRecipesOpen=locked.open;};
    var LR = st.rules >= 13 ? LG.LRECIPES.filter(function (r) { return LG.ownsLegend(st, r.out); }) : LG.LRECIPES.slice();
    if (!LR.length) { list.appendChild(el('p', 'small', esc(t('wonder.bookLegend')))); return; }
    LR.sort(function (a, b) { return (LG.ownsLegend(st, b.out) ? 1 : 0) - (LG.ownsLegend(st, a.out) ? 1 : 0); }).forEach(function (r) {
      var type = r.out, d = LG.LEGENDS[type], known = prog.legends && prog.legends[type];
      if (LG.ownsLegend(st, type)) {
        var L = LG.lupLv(st, type), c = LG.lupCost(st, type), nx = (Math.floor(L / 5) + 1) * 5, a0 = LG.lskillAt(type, L), a1 = LG.lskillAt(type, nx), f = [];
        if (a1.cd < a0.cd - 0.05) f.push(t('leg.f.cd', { a: N(Math.round(a0.cd * 10) / 10), b: N(Math.round(a1.cd * 10) / 10) }));
        d.skill.forEach(function (k) {
          if (k === 'chain') f.push(t('leg.f.chain', { a: a0.chain, b: a1.chain }));
          if (k === 'burst' && a1.echo > a0.echo) f.push(t('leg.f.echo', { a: a0.echo, b: a1.echo }));
          if (k === 'time') f.push(t('leg.f.slowT', { a: N(a0.slowT), b: N(a1.slowT) }));
          if (k === 'stomp') f.push(t('leg.f.push', { a: N(Math.round(a0.push * 10) / 10), b: N(Math.round(a1.push * 10) / 10) }));
        });
        var row = el('button', 'kuprow legend t' + d.tier + (st.gold >= c ? '' : ' poor'));
        row.dataset.l = type;
        row.appendChild(icon('tower', type, 40, 2, hg[type] || r.min));
        row.appendChild(el('div', 'kt', '<b>' + esc(tname(type)) + '</b> <span class="lv">' + t('leg.up', { n: N(L) }) + '</span><br><span class="small">' +
          esc(t('leg.upNext', { n: N(nx), what: f.join(', ') })) + '</span>'));
        row.appendChild(el('span', 'kc', '<svg><use href="#i-coin"/></svg>' + N(c)));
        row.onclick = function () {
          var res = LG.legendUpgrade(st, type);
          if (!res.ok) { toast(t('game.gold')); return; }
          G.kupKey = ''; G.dirty = true; saveRun();
        };
        list.appendChild(row);
        return;
      }
      var n = (hg[r.a] >= r.min ? 1 : 0) + (hg[r.b] >= r.min ? 1 : 0);
      var it = el('button', 'kuprow lrec' + (n ? ' near' : ''));
      it.appendChild(known ? icon('tower', type, 34, 2, r.min) : silIcon(type));
      var pa = el('span', 'lparts');
      [r.a, r.b].forEach(function (x, i) {
        if (i) pa.appendChild(el('i', '', '+'));
        pa.appendChild(hg[x] >= r.min ? icon('tower', x, 24, 2, hg[x]) : silIcon(x));
      });
      it.appendChild(pa);
      it.appendChild(el('div', 'kt', '<b>' + esc(known ? tname(type) : t('guide.unknown')) + '</b> <span class="lv">' + esc(t('leg.tier.' + d.tier)) + '</span><br><span class="small">' +
        esc(tname(r.a) + ' + ' + tname(r.b) + ' · ' + t('leg.need', { g: r.min }) + ' · ' + t('leg.have', { a: n })) + '</span>'));
      it.onclick = function () { toast(known ? tname(type) + ' · ' + d.skill.map(function (k) { return t('leg.sk.' + k); }).join(' + ') : t('leg.note')); };
      if (n) list.appendChild(it); else { lockedBody.appendChild(it); lockedCount++; }
    });
    if(lockedCount){locked.appendChild(el('summary','',esc(t('plan.locked',{n:lockedCount}))));locked.appendChild(lockedBody);list.appendChild(locked);}
  }
  function openPick() {
    var st = G.st; if (!st || st.result || doc.querySelector('.overlay.on')) return;
    var type = null;
    while (G.picks.length && !type) { var k = G.picks.shift(); if (LG.kupPicks(st, k) > 0) type = k; }
    if (!type) return;
    G.paused = true; if (ADS) ADS.setPlaying(false);
    $('pickTitle').textContent = t('kup.pickTitle', { name: tname(type), n: N(st.kup[type]) });
    var list = $('pickList'); list.innerHTML = '';
    LG.KUP_BRANCH.forEach(function (b, i) {
      var beam = LG.KIND[type] === 'beam';
      if (beam && b[2].rate && !LG.beamPick(st)) return;
      var br = I.branch(i, beam), btn = el('button', 'ghost pick', '<b>' + esc(br.name) + '</b><br><span class="small">' + esc(br.desc) + '</span>');
      btn.onclick = function () {
        LG.pickBranch(st, type, i); sfx('upgrade');
        $('pickOv').classList.remove('on'); G.paused = false; if (ADS) ADS.setPlaying(true);
        G.kupKey = ''; G.dirty = true; saveRun();
        if (LG.kupPicks(st, type) > 0) G.picks.unshift(type);
        G.pickAt = Date.now() + 200;
      };
      list.appendChild(btn);
    });
    $('toast').classList.remove('on');   // the last level's note would lie over the choices
    $('pickOv').classList.add('on');
  }

  // ------------------------------------------------------------ a placed lantern
  function joinStats(p) { return p.map(function (x) { return x.indexOf('<br>') === 0 ? x : '<span class="sv">' + x + '</span>'; }).join(' · '); }
  function statText(st, tw) {
    var lv = LG.effLv(st, tw), p = [];
    if (lv.dpsMax != null) p.push(t('game.stats.dps') + ' <b>' + N(lv.dpsMin) + '~' + N(lv.dpsMax) + '</b>');
    else if (lv.dmg != null) p.push(t('game.stats.dmg') + ' <b>' + N(lv.dmg) + '</b>');
    if (lv.slow) p.push(t('game.stats.slow') + ' <b>' + Math.round(lv.slow * 100) + '%</b>');
    if (lv.splash) p.push(t('game.stats.splash') + ' <b>' + (Math.round(lv.splash * 10) / 10) + '</b>');
    if (lv.income) p.push(t('game.stats.income') + ' <b>' + N(lv.income) + '</b>');
    if (lv.rate) p.push(t('game.stats.rate') + ' <b>' + (1 / lv.rate).toFixed(1) + '/s</b>');
    p.push(t('game.stats.range') + ' <b>' + (Math.round(lv.range * 10) / 10) + '</b>');
    p.push(t('game.stats.kills') + ' <b>' + N(tw.kills) + '</b>');
    var ud = LG.UNIQUES[tw.type];
    if (ud) {
      if (lv.range > 20) p.splice(p.length - 2, 1);
      var ux = [];
      if (ud.cd) ux.push(t('wonder.cd', { s: N(ud.cd) }));
      if (tw.type === 'reaper') ux.push(t('wonder.souls', { n: N(tw.sl || 0), p: N(6 * Math.floor((tw.sl || 0) / 10)) }));
      if (tw.type === 'honey') ux.push(t('wonder.jar', { a: N(tw.jar || 0) }));
      if (st.ub && st.ub[tw.type]) ux.push(t('wonder.boost', { n: N(40 * st.ub[tw.type]) }));
      return '<b class="wdesc">' + esc(I.tower(tw.type).desc) + '</b><br>' + (ux.length ? esc(ux.join(' · ')) + '<br>' : '') + joinStats(p);
    }
    var ld = LG.LEGENDS && LG.LEGENDS[tw.type];
    if (ld) {
      var sk = LG.lskillAt(tw.type, LG.lupLv(st, tw.type));
      p.push('<br><span class="tier t' + ld.tier + '">' + esc(t('leg.tier.' + ld.tier)) + '</span> ' + esc(t('leg.skillLine', { name: ld.skill.map(function (k) { return t('leg.sk.' + k); }).join(' + '), s: N(Math.round(sk.cd * 10) / 10) })) + ' · <b>' + N(lv.sk * LG.TUNE.lsk) + '</b>');
    }
    return joinStats(p);
  }
  function footprintPercent(lanes) { return lanes.map(function(p){return N(p.percent);}).join('/'); }
  function footprintText(st,tw) {
    var p=LG.placementFootprint(st,tw,tw.x,tw.y); if(!p)return '';
    return t('placement.ground',{n:footprintPercent(p.ground)})+' · '+t('placement.air',{n:footprintPercent(p.air)})+(p.airPower<1?' · '+t(p.airPower?'placement.lowAir':'placement.noAir'):'');
  }
  // Keep the same live targeting buttons, including their focus, on rotation.
  function placeTowerDetails() {
    var seg = $('tpSeg'), detail = $('tpDetails'), close = $('tpClose');
    var compact = root.matchMedia && root.matchMedia('(max-width:534px) and (orientation:landscape)').matches;
    var parent = compact ? detail : close.parentNode;
    if (seg.parentNode === parent) return;
    var active = doc.activeElement;
    parent.insertBefore(seg, compact ? detail.firstChild : close);
    if (seg.contains(active)) active.focus({ preventScroll: true });
  }
  function refreshTower() {
    var st = G.st, tw = LG.towerById(st, G.tId);
    if (!tw) { setMode('main'); return; }
    $('tpName').textContent = I.title(LG.kupLv(st, tw.type)) + tname(tw.type);
    $('tpPips').textContent = '★' + N(tw.g);
    var terrain = LG.terrainAt(st,tw.x,tw.y);
    var stats = $('tpStats'), statsKey = st.map + ':' + tw.id;
    placeTowerDetails();
    if (stats.dataset.tower !== statsKey) { stats.dataset.tower = statsKey; stats.scrollTop = 0; $('tpDetails').scrollTop = 0; }
    var mp = mergePlan(st,tw);
    var links=LG.towerCombos(st,tw).map(function(id){var c=I.combo(LG.COMBO_BY_ID[id]);return c.name+' · '+c.desc;});
    var body = mergePreview(st,tw,mp) + statText(st, tw) + (terrain ? '<br><b>'+terrainLabel(terrain)+'</b>' : '') + '<br><span class="placement-stats">'+esc(footprintText(st,tw))+'</span>' + (links.length?'<br><b>'+esc(t('plan.neighbours'))+'</b><br>'+links.map(esc).join('<br>'):'') + '<br><span class="small">' + t('game.dragHint') + '<span class="kbd-only"> · ' + t('game.keyHint') + '</span></span>';
    // written only when it changes: rewriting it on every change of the game could blank its words while someone was reading
    if (stats._body !== body) { stats._body = body; stats.innerHTML = body; }
    var seg = $('tpSeg'), modes = LG.KIND[tw.type] === 'pulse' ? [] : [['first', I.lang === 'en' ? 'First' : '앞'], ['strong', I.lang === 'en' ? 'Strong' : '강한'], ['close', I.lang === 'en' ? 'Near' : '가까운']];   // 'Close' beside the ✕ read as closing the panel
    if (modes.length && LG.TOWERS[tw.type].target === 'last') modes.push(['last', I.lang === 'en' ? 'Last' : '맨 뒤']);   // its own default, so it can be chosen again
    var key = tw.id + ':' + tw.target + ':' + I.lang;
    if (seg.dataset.k !== key) {
      seg.dataset.k = key; seg.innerHTML = ''; seg.style.display = modes.length ? '' : 'none';
      modes.forEach(function (m) {
        var b = el('button', tw.target === m[0] ? 'on' : '', m[1]);
        b.onclick = function () { LG.setTargeting(st, tw.id, m[0]); sfx('tap'); refreshTower(); saveRun(); };
        seg.appendChild(b);
      });
    }
    var sb = $('tpSell');
    sb.textContent = sb.dataset.arm === String(tw.id) ? t('game.sellSure') : t('game.sell', { n: N(LG.sellValue(tw)) });
    var mres = mp ? LG.mergeResult({ t: tw.type, g: tw.g }, mp.item, st) : null;
    // the merge lesson opens this panel by itself, with Sell where Summon was a moment ago: two more taps there sold a lantern
    sb.disabled = G.tut === 2 && G.tm === 2;
    $('tpMerge').disabled = !mp;
    var mlabel = mres ? t('game.mergeTo', { c: (!mres.recipe || mres.uniq || prog.recipes[mres.recipe] || (prog.legends && prog.legends[mres.t]) ? tname(mres.t) : t('guide.unknown')).replace(/^(?=.{1,6}$)(\S+) /, '$1\u00a0') + '\u00a0★' + N(mres.g) }) : t('game.merge');
    if ($('tpMerge').textContent !== mlabel) $('tpMerge').textContent = mlabel;
    cueMore();
  }
  // more to read under the fold of the lantern's panel: the last line fades, so it does not look cut off or like the end
  function cueMore() { var e = $('tpStats'); e.classList.toggle('more', e.scrollHeight - e.clientHeight - e.scrollTop > 3); }
  // one tap merge: the nearest partner flies onto this lantern
  // what one tap on Merge would pull onto this lantern: the nearest field partner (twins first), else one from the hand
  function mergePlan(st, tw) {
    var me = { t: tw.type, g: tw.g };
    var ps = partners(st, me, tw.id);
    if (ps.length) {
      ps.sort(function (a, b) { return (a.type === tw.type ? 0 : 1) - (b.type === tw.type ? 0 : 1) || Math.hypot(a.x - tw.x, a.y - tw.y) - Math.hypot(b.x - tw.x, b.y - tw.y); });
      return { tower: ps[0], item: { t: ps[0].type, g: ps[0].g } };
    }
    for (var i = 0; i < st.hand.length; i++) if (LG.mergeResult(me, st.hand[i], st)) return { hand: i, item: st.hand[i] };
    return null;
  }
  function quickMerge() {
    var st = G.st, tw = LG.towerById(st, G.tId); if (!tw) return;
    var mp = mergePlan(st, tw);
    if (!mp) { toast(t('game.noMerge')); return; }
    var r = mp.tower ? LG.move(st, mp.tower.id, tw.x, tw.y) : LG.place(st, mp.hand, tw.x, tw.y);
    if (r.ok) { G.tId = r.tower.id; G.hand = -1; G.eggs = {}; G.handKey = ''; $('tpSeg').dataset.k = ''; G.dirty = true; saveRun(); }
  }

  // a quick second tap on a lantern in the hand: it joins its twin on the field (nearest first), else one in the hand
  function quickMergeHand(i) {
    var st = G.st, h = st.hand[i]; if (!h) return false;
    var ps = partners(st, h);
    if (ps.length) {
      ps.sort(function (a, b) { return (a.type === h.t ? 0 : 1) - (b.type === h.t ? 0 : 1) || a.y - b.y || a.x - b.x; });
      var r = LG.place(st, i, ps[0].x, ps[0].y);
      if (!r.ok) return false;
    } else {
      var j = -1;
      for (var k = 0; k < st.hand.length; k++) if (k !== i && LG.canMergeHand(st, i, k) === null) { j = k; break; }
      if (j < 0) return false;
      doCombo({ a: { h: i }, b: { h: j } });
      return true;
    }
    G.hand = -1; G.handKey = ''; G.eggs = {}; G.dirty = true; sfx('tap');
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e2) { /* */ }
    placeTip(); saveRun();
    return true;
  }

  // ------------------------------------------------------------ input
  function gateMsg(st, a, b) {
    for (var i = 0; i < LG.RECIPES.length; i++) {
      var r = LG.RECIPES[i];
      if (((r.a === a && r.b === b) || (r.a === b && r.b === a)) && !LG.recipeOpen(st, r)) return t('game.gate', { n: r.gate });
    }
    return t('game.noMerge');
  }
  function terrainLabel(a) { return a.id === 'lookout' ? t('terrain.lookout') : t('terrain.sunbed'); }
  // Lanterns are taller than their tile: the top half is drawn over the tile behind it, and a phone's tile is smaller
  // than a fingertip. So a drag (and a tap on a free tile) goes by the lantern one sees under the finger, not by the bare tile.
  // Returns the lantern whose middle is nearest, within `reach` tiles.
  function lampAt(cx, cy, reach, skip) {
    var r = $('board').getBoundingClientRect(), D3 = root.LG3 && root.LG3.live(), px = cx - r.left, py = cy - r.top, best = null, bd = reach;
    function spot(x, y) { return D3 ? root.LG3.point(x, y) : { x: x * r.width / VIEW.COLS, y: y * r.height / VIEW.ROWS }; }
    G.st.towers.forEach(function (tw) {
      if (tw.id === skip) return;
      var v = VIEW.tile(tw.x, tw.y), c = spot(v.x + .5, v.y + .5), w = Math.abs(spot(v.x + 1, v.y + .5).x - spot(v.x, v.y + .5).x), h = Math.abs(spot(v.x + .5, v.y + 1).y - spot(v.x + .5, v.y).y);
      var d = Math.hypot((px - c.x) / w, (py - c.y) / h + .15);
      if (d < bd) { bd = d; best = tw; }
    });
    return best;
  }
  function boardTap(cx, cy) {
    var st = G.st; if (!st || st.result) return;
    var rect = $('board').getBoundingClientRect(), T = G.r.T, hit = root.LG3 && root.LG3.live() ? root.LG3.pick(cx - rect.left, cy - rect.top) : null;
    var on = hit ? VIEW.tile(hit.x, hit.y) : VIEW.tile(Math.floor((cx - rect.left) / T), Math.floor((cy - rect.top) / T)), x = on.x, y = on.y;
    if (x < 0 || y < 0 || x >= LG.COLS || y >= LG.ROWS) return;
    var at = LG.towerAt(st, x, y);
    // nothing in hand, nothing selected: a tap on a lantern's head, drawn over the free tile behind it, means that lantern
    if (!at && G.hand < 0 && G.mode !== 'tower') { var seen = lampAt(cx, cy, .7); if (seen && VIEW.tile(seen.x, seen.y).x === VIEW.tile(x, y).x) at = seen; }
    if (G.hand >= 0 && st.hand[G.hand]) {
      var it = st.hand[G.hand], err = LG.canPlace(st, G.hand, x, y);
      if (err) { if (err === 'nomerge' && at) toast(at.g !== it.g ? t('game.noMerge') : gateMsg(st, at.type, it.t)); else if (!at) toast(t('game.noTile')); if (at && err === 'nomerge') { /* keep the hand */ } return; }
      var r = LG.place(st, G.hand, x, y);
      if (r.ok) {
        G.hand = -1; G.handKey = ''; G.dirty = true;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (e2) { /* */ }
        if (G.tut === 1) { G.tut = 2; G.tm = twinNext(st) ? 1 : 0; showTip(); } else placeTip();
        saveRun();
      }
      return;
    }
    if (G.mode === 'tower' && G.tId) {
      var me = LG.towerById(st, G.tId);
      if (at && at.id === G.tId) { if (Date.now() - (G.selAt || 0) < 450 && mergePlan(st, at)) { quickMerge(); return; } setMode('main'); return; }
      if (me && (!at || LG.canMove(st, G.tId, x, y) === null)) {
        var e = LG.canMove(st, G.tId, x, y);
        if (e === null) { var m = LG.move(st, G.tId, x, y); if (m.ok) { G.tId = 0; $('tpSeg').dataset.k = ''; setMode('main'); G.dirty = true; saveRun(); sfx('tap'); } return; }
        if (!at) { setMode('main'); return; }
      }
      if (me && at && at.g === me.g && at.type !== me.type) toast(gateMsg(st, at.type, me.type));
    }
    if (at) { G.tId = at.id; G.selAt = Date.now(); sfx('tap'); $('tpSeg').dataset.k = ''; setMode('tower'); G.tId = at.id; refreshTower(); return; }
    if (G.mode !== 'main') setMode('main');
    var ground = LG.terrainAt(st,x,y); if (ground) toast(terrainLabel(ground));
  }

  // ------------------------------------------------------------ tutorial
  function showTip() {
    var tip = $('tip');
    if (G.tut < 0 || G.tut > 3) { tip.classList.remove('on'); return; }
    // the card stays from the first word to the last, always one size: the garden must not jump up and down in the middle of the first wave
    var watch = G.tut === 3 && G.st.rewarded < 1, extra = G.tut === 3 && !watch;
    var lesson = G.tut === 0 || G.tut === 1 ? 1 : G.tut === 2 && G.tm === 1 ? 2 : G.tut === 2 && G.tm === 2 ? 3 : 4;
    $('lessonProgress').textContent = extra ? t('tip.extra') : t('cg.lesson', { n:N(lesson) });
    $('tipText').innerHTML = t(watch ? 'tip.watch' : G.tut === 2 && G.tm ? 'tip.m' + G.tm : G.tut === 3 && G.st.rules >= 13 ? 'wonder.tip' : 'tip.' + G.tut);
    $('tipSkip').textContent = t(extra ? 'tip.ok' : 'tip.skip'); $('tipSkip').classList.toggle('ok', extra);
    tip.scrollTop = 0;
    tip.classList.add('on');
    placeTip();
    G.dirty = true;
  }
  // The lesson card never covers the garden: it takes the goal line's place above the board, or, when the controls
  // have their own column, the top of that column.
  var SIDE = '(min-width:840px) and (orientation:landscape), (min-width:535px) and (max-height:500px), (min-width:535px) and (min-aspect-ratio:5/4), (max-width:534px) and (orientation:landscape)';
  function placeTip() {
    var tip = $('tip'), wrap = $('boardWrap');
    if (!tip || !tip.classList.contains('on')) return;
    var side = root.matchMedia && root.matchMedia(SIDE).matches;
    var parent = side ? $('bottom') : $('game'), before = side ? parent.firstChild : wrap;
    if (parent.insertBefore && (tip.parentNode !== parent || tip.nextSibling !== before && parent.firstChild !== tip)) parent.insertBefore(tip, before);
  }
  function endTut() { G.tut = -1; G.tm = 0; G.dirty = true; prog.tutorial = true; saveProg(); showTip(); }
  // rules 8: the run's next summon will be the first one's twin (the lesson then shows the merge)
  function twinNext(st) { return st.rules >= 8 && st.summons === 1 && !!st.ft; }

  // ------------------------------------------------------------ the end of a stage or run
  function lossHtml(st) {
    var r = LG.runReport(st), out = [];
    if (r.worstWaveN) out.push(t('end.lostAt', { n: r.worstWave, k: r.worstWaveN }));
    if (r.boss && r.boss.frac < 0.35) out.push(t('end.bossLeft', { name: I.enemy(r.boss.type).name, p: Math.max(1, Math.round(r.boss.frac * 100)) }));
    else if (!st.endless && r.left > 0 && r.left <= 3) out.push(t('end.leftWaves', { n: r.left }));
    if (r.topLeak) out.push('<b>'+esc(t('plan.leak',{name:I.enemy(r.topLeak).name,n:N(r.topLeakN)}))+'</b><br><span class="small">'+esc(t('plan.retryAction',{action:habitAdvice(st)||enemyAdvice(st,r.topLeak)}))+'</span>');
    return out.join('<br>');
  }
  function fitPreview(list, pv) {
    if (!list.clientWidth || list.scrollWidth <= list.clientWidth + 1) return;
    var chips = [].slice.call(list.querySelectorAll('.foe:not(.twist)')), hidden = [];
    var more = el('button', 'foe more', '');
    list.appendChild(more);
    while (chips.length > (list.querySelector('.twist') ? 0 : 1) && list.scrollWidth > list.clientWidth + 1) {
      var c = chips.pop(); hidden.unshift(pv[chips.length]); c.remove();
      more.textContent = '+' + hidden.length;
    }
    if (!hidden.length) { more.remove(); return; }
    more.setAttribute('aria-label', t('wave.moreFoes', { n: hidden.length }));
    more.onclick = function () { toast(hidden.map(function (g) { return I.enemy(g.type).name + ' ×' + g.count; }).join(' · ')); };
  }
  function endButtons(list) {
    // list: [[id, label, big]]
    ['eNext', 'eRetry', 'eMaps'].forEach(function (id) { $(id).style.display = 'none'; });
    var dlg = $('eMaps').parentNode;
    list.forEach(function (b) { var e = $(b[0]); e.style.display = ''; e.textContent = b[1]; e.className = b[2] ? 'big' : 'ghost'; dlg.appendChild(e); });
  }
  // away: the page is being closed or hidden in the moment between the last foe and this panel, so the result is kept now, without an ad
  function endGame(away) {
    var st = G.st; if (G.ended) return; G.ended = true; clearTimeout(G.endTimer);
    LGS.clearRun(runStore, G.runReceipt);
    if (ADS) ADS.setPlaying(false);
    $('carryParty').hidden = true; $('carryParty').innerHTML = '';
    $('eNext').disabled = $('eMaps').disabled = false;   // a chapter's present may have locked them last time
    $('eShare').style.display = 'none'; $('treasure').style.display = 'none'; $('eStars').innerHTML = ''; $('eUnlock').innerHTML = '';
    var win = st.result === 'win';
    var trial = !!(st.daily || st.week), result = trial ? 'trial' : win ? 'clear' : 'retreat';
    var eOv = $('endOv'), route = $('eRoute'); route.hidden = true;
    if (st.daily || st.week) {
      var dr = recordRun(st);
      $('eTitle').textContent = st.rival ? (dr.score > st.rival.s ? t('end.beatFriend') : t('end.missFriend')) : st.week ? t('end.weeklyOver') : t('end.dailyOver');
      $('eText').innerHTML = t('end.waves', { n: '<b>' + N(dr.score) + '</b>' }) + '<br>' + (dr.isNew ? (st.week ? t('end.weekBest') : t('end.dayBest')) : t('end.bestWas', { n: N(dr.best) })) + (st.result === 'lose' ? '<br>' + lossHtml(st) : '');
      if (dr.code) { $('eShare').style.display = ''; G.share = shareText(st, dr.score, dr.code); }
      endButtons([['eRetry', t('end.retry'), true], ['eMaps', t('end.toTitle')]]);
      G.after = 'result';
      sfx(st.result === 'lose' ? 'lose' : 'win');
    } else if (win) {
      var id = st.map, so = LG.stageOf(id), idx = LG.stageIndex(id), s = LG.stars(st);
      var deco0 = decoCount();
      if (!st.head) { prog.cleared[id] = true; prog.stars[id] = Math.max(prog.stars[id] || 0, s); }
      var deco1 = decoCount();
      var bestKey = st.head ? 'headBest' : 'bestStage', newBest = !(prog[bestKey] >= idx); if (newBest) prog[bestKey] = idx;
      noteSeason(st);
      var chain = LG.chainCarry(st), next = LG.nextStage(id);
      drawCarry(st, chain);
      prog.run = { at: next, chain: chain, rules: st.rules };
      if (so && so.n === LG.STAGE_N) prog.run.gift = so.chapter;   // kept until it is chosen, even if the page closes now
      saveProg();
      $('eTitle').textContent = t('end.stageWin', { s: stageText(id) });
      $('eStars').innerHTML = [0, 1, 2].map(function (k) { return '<span class="' + (k < s ? '' : 'off') + '" style="animation-delay:' + (0.15 + k * 0.2) + 's">★</span>'; }).join('');
      // the hearts the next stage starts with (rules 9 tops them up to half), so a low count is never a surprise
      var nextLives = Math.min(st.maxLives, st.rules >= 9 ? Math.max(chain.lives, Math.ceil(st.maxLives / 2)) : chain.lives);
      $('eText').innerHTML = t('end.carry') + (next ? '<br><span id="eNextLives">' + t('end.nextLives', { n: '<b>' + N(nextLives) + '</b>' }) + '</span>' : '') + (newBest ? '<br><b>' + t(st.head ? 'head.newBest' : 'end.newBest') + '</b>' : '') + (st.head ? '<br><span class="small">' + esc(t('head.apart')) + '</span>' : '');
      if (so && so.n === LG.STAGE_N) {
        $('eUnlock').innerHTML = '<p class="tag" style="margin:4px 0 0">' + t('end.chapter', { c: N(so.chapter) }) + '</p>';
        if (deco1 > deco0) {
          var dk = (deco1 - 1) % DECO_N, gold = deco1 > DECO_N, dl = el('div', 'decoNew');
          var dc = el('canvas'); dc.width = 112; dc.height = 84; dc.style.width = '56px'; dc.style.height = '42px';
          var dg = dc.getContext('2d'); if (dg) { dg.scale(2, 2); LGR.drawDeco(dg, dk, 28, 30, 30, 1, gold); }
          dl.appendChild(dc);
          dl.appendChild(el('span', null, '<b>' + esc(t('deco.new')) + '</b><br>' + esc((gold ? t('deco.gold') + ' ' : '') + t('deco.' + dk))));
          $('eUnlock').appendChild(dl);
        }
        showTreasure(so.chapter);
      }
      if (so && so.n === LG.STAGE_N) result = 'chapter';
      var stage = LG.stageOf(next);
      if (stage) {
        $('eRouteName').textContent = I.map(next, st.rules).name;
        $('eRouteNote').textContent = t('end.onwardNote', {c:N(stage.chapter),s:N(stage.n)});
        route.hidden = false;
      }
      endButtons([['eNext', t('end.next', { s: stageText(next) }), true], ['eMaps', t('end.toTitle')]]);
      G.after = 'next';
      sfx('win');
    } else {
      // the adventure ends: light shards for how far it got, then back to 1-1 next time
      // plus one shard for every wave reached on the stage it ended on, so even a first loss at 1-1 leaves something to spend
      var cleared = st.chain || 0, waveSh = Math.max(0, st.wave | 0), sh = LG.runShards(cleared) - LG.runShards(st.head || 0) + waveSh;   // a head start pays only for the stages played
      if (st.sea && (st.sea.stat === 'xp' || st.sea.stat === 'drops')) sh = Math.round(sh * st.sea.mult);
      noteSeason(st);
      prog.shards += sh; prog.run = null; prog.runs = (prog.runs || 0) + 1;
      saveProg();
      $('eTitle').textContent = t('end.runOver');
      $('eText').innerHTML = t('end.reached', { s: '<b>' + stageText(st.map) + '</b>' }) + '<br><span class="shardline"><svg><use href="#i-shard"/></svg>' + t('end.shards', { n: N(sh) }) + (waveSh ? ' <span class="small">' + esc(t('end.shardWaves', { n: N(waveSh) })) + '</span>' : '') + '</span>' + (st.quit ? '' : '<br>' + lossHtml(st));
      $('eText').innerHTML += '<br><span id="waveOutcome">' + esc(t('audit.outcome',{n:N(st.wave),d:N(Math.min(st.wave,st.rewarded||0))})) + '</span>';
      var canBuy = LG.META_KEYS.some(function (k) { return prog.shards >= LG.metaCost(prog.meta[k] || 0); });
      endButtons(canBuy ? [['eRetry', t('end.toShop'), true], ['eNext', t('end.again')], ['eMaps', t('end.toTitle')]] : [['eNext', t('end.again'), true], ['eMaps', t('end.toTitle')]]);
      G.after = canBuy ? 'death-shop' : 'death';
      sfx('lose');
    }
    if (ADS) ADS.slot($('adSlot'));
    eOv.dataset.result = result;
    eOv.classList.add('on'); eOv.querySelector('.dialog').scrollTop = 0;
    $('game').inert = true;
    var gift = $('treasure').style.display !== 'none' && $('treasure').querySelector('button');
    var nextAction = gift || ['eNext','eRetry','eMaps'].map($).find(function(b){ return b.style.display !== 'none' && b.classList.contains('big'); });
    (nextAction || $('eMaps')).focus({ preventScroll:true });
    if (!route.hidden) LGR.mapThumb($('eRouteMap'), prog.run.at);
    if (away === true) return;
    var breakKind = win && !st.daily && !st.week ? 'next' : (st.daily || st.week) ? 'result' : 'death';
    if (CGX) {
      var nextOf = win && !trial && next ? LG.stageOf(next) : null;
      CGX.atEnd({ trial: trial, win: win, kind: breakKind, quit: !!st.quit, shards: !win && !trial ? sh : 0,
        nextN: nextOf ? nextOf.n : 0, nextChapter: nextOf ? nextOf.chapter : 0,
        chapterClear: !!(win && !trial && so && so.n === LG.STAGE_N), bestStage: prog.bestStage,
        anchor: $('adSlot'), sfx: sfx,
        grantShards: function (n) { prog.shards += n; saveProg(); },
        grantGold: function (n) { if (prog.run && prog.run.chain) { prog.run.chain.gold += n; saveProg(); drawCarry(st, prog.run.chain); } } });
    } else if (ADS) ADS.breakAt(breakKind, 'lantern-garden');
  }
  function drawCarry(st, chain) {
    var box = $('carryParty'); box.innerHTML = ''; box.hidden = false;
    box.appendChild(el('b', '', t('audit.carryTitle')));
    var row = el('div', 'carry-lanterns');
    var kinds = [];
    chain.bag.forEach(function(item) {
      var same = kinds.filter(function (k) { return k.t === item.t && k.g === item.g; })[0];
      if (same) same.n++; else kinds.push({ t: item.t, g: item.g, n: 1 });
    });
    kinds.sort(function (a, b) { return (b.g || 1) - (a.g || 1); });
    if (kinds.length > 5) row.classList.add('many');
    kinds.slice(0, 12).forEach(function(item) {
      var card = el('span','carry-unit'); card.appendChild(icon('tower',item.t,36,Math.min(2,(item.g||1)-1),item.g));
      card.appendChild(el('small','',esc(tname(item.t))+' <span class="cstar">★'+N(item.g)+(item.n > 1 ? ' <b>×'+N(item.n)+'</b>' : '')+'</span>'));row.appendChild(card);
    });
    if (kinds.length > 12) row.appendChild(el('span','carry-unit',esc(t('audit.carryMore',{n:N(kinds.length-12)}))));
    box.appendChild(row);
    box.appendChild(el('p','small', t('audit.carrySummary',{g:N(chain.gold),l:N(Math.min(st.maxLives, st.rules >= 9 ? Math.max(chain.lives,Math.ceil(st.maxLives/2)) : chain.lives))})));
  }
  // the three presents of a chapter; taking one changes only what the next stage starts with
  function treasures(chap) { return [['gold', t('tr.gold', { n: N(150 * chap) })], ['heal', t('tr.heal')], ['lantern', t('tr.lantern')]]; }
  function takeTreasure(kind, chap) {
    var ch = prog.run.chain;
    if (kind === 'gold') ch.gold += 150 * chap;
    else if (kind === 'heal') ch.lives = 1e9;
    else { var pool = LG.TOWER_ORDER.filter(function (k) { return !LG.TOWERS[k].special; }); for (var i = 0; i < 2; i++) ch.bag.push({ t: pool[Math.floor(Math.random() * pool.length)], g: 2, s: 80 }); }
    delete prog.run.gift; saveProg(); sfx('upgrade');
  }
  function showTreasure(chap) {
    var box = $('treasure'); box.innerHTML = ''; box.style.display = 'flex';
    box.appendChild(el('p', 'small', t('end.treasure')));
    var eNext = $('eNext'), eMaps = $('eMaps');
    eNext.disabled = eMaps.disabled = true;   // choose first; a page closed here asks again on the next start
    treasures(chap).forEach(function (o) {
      var b = el('button', 'ghost', esc(o[1]));
      b.onclick = function () {
        takeTreasure(o[0], chap);
        if (o[0] === 'heal') { var nl = $('eNextLives'); if (nl && G.st) nl.innerHTML = t('end.nextLives', { n: '<b>' + N(G.st.maxLives) + '</b>' }); }
        box.innerHTML = '<p class="tag" style="margin:0">✓ ' + esc(o[1]) + '</p>';
        eNext.disabled = eMaps.disabled = false; drawCarry(G.st, prog.run.chain); eNext.focus({ preventScroll: true });
      };
      box.appendChild(b);
    });
  }
  // the same choice on the way back in, before the next stage starts with it
  function askTreasure() {
    var chap = prog.run.gift, list = $('pickList'); list.innerHTML = '';
    $('pickTitle').textContent = t('end.chapter', { c: N(chap) });
    treasures(chap).forEach(function (o) {
      var b = el('button', 'ghost pick', '<b>' + esc(o[1]) + '</b>');
      b.onclick = function () { $('pickOv').classList.remove('on'); takeTreasure(o[0], chap); startStage(prog.run.at, prog.run.chain, continuationRules(prog.run)); };
      list.appendChild(b);
    });
    $('pickOv').classList.add('on'); list.firstChild.focus({ preventScroll: true });
  }
  function afterEnd(action) {
    $('endOv').classList.remove('on'); $('game').inert = false;
    var st = G.st;
    if (action === 'next') {
      if (st.daily || st.week) { startGame(st.week ? LG.weeklyGame(st.week, RULES) : LG.dailyGame(st.daily, RULES)); if (st.rival) G.st.rival = st.rival; return; }
      if (st.result === 'win' && prog.run) startStage(prog.run.at, prog.run.chain, continuationRules(prog.run)); else newAdventure();
    } else if (action === 'retry') {
      if (st.daily || st.week) { var n2 = st.week ? LG.weeklyGame(st.week, RULES) : LG.dailyGame(st.daily, RULES); if (st.rival) n2.rival = st.rival; startGame(n2); return; }
      renderShop(); show('shop');
    } else { show('title'); }
  }

  // ------------------------------------------------------------ pause
  function pause(on) {
    if (!G.st || G.st.result) return;
    if (on) endHold();
    G.paused = on;
    if (ADS) ADS.setPlaying(!on);
    $('pauseOv').classList.toggle('on', on);
    $('game').toggleAttribute('inert', on);
    $('pRestart').dataset.arm = ''; $('pRestart').textContent = t('pause.giveUp');
    setSoundIcons(); tuneMood();
    $('pFullscreen').textContent = t(doc.fullscreenElement ? 'native.window' : 'native.fullscreen');
    if (on) {
      $('pausePlace').textContent = stageText(G.st.map) + ' · ' + t('native.wave', { n: N(G.st.wave), total: N(LG.totalWaves(G.st)) });
      $('pauseSnapshot').textContent = t('native.party', { n: N(G.st.towers.length), l: N(G.st.lives), g: N(G.st.gold) });
      saveRun(); SND.suspend();
      // Restore the snapshot when reopening after scrolling to a lower setting.
      $('pauseOv').querySelector('.dialog').scrollTop = 0;
      $('pResume').focus({ preventScroll: true });
    } else { SND.resume(); $('bPause').focus({ preventScroll: true }); }
  }

  // ------------------------------------------------------------ wire up
  function wire() {
    // Stop the title canvas too when the live system preference changes.
    try {
      var motionChanged = function () { if (onScreen('title')) drawTitle(); };
      if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', motionChanged);
      else if (motionQuery && motionQuery.addListener) motionQuery.addListener(motionChanged);
    } catch (e) { /* titleLoop also checks the live preference before drawing. */ }
    I.apply(doc); syncGameboxNav(I.lang === 'ko');
    if (ADS) ADS.hooks({ pause: function () { SND.suspend(); }, resume: function () { SND.resume(); } });
    $('btnPlay').onclick = function () { sfx('tap'); startAdventure(); };
    $('mapsPlay').onclick = function () { sfx('tap'); startAdventure(); };
    $('btnMap').onclick = function () { sfx('tap'); renderMaps(); show('maps'); };
    $('btnShop').onclick = function () { sfx('tap'); renderShop(); show('shop'); };
    $('btnGuide').onclick = function () { sfx('tap'); renderGuide(); show('guide'); };
    $('btnLang').onclick = function () { setLang(I.lang === 'ko' ? 'en' : 'ko'); };
    Array.prototype.forEach.call($('sLang').children, function (b) { b.onclick = function () { setLang(b.dataset.l); }; });
    $('btnSettings').onclick = function () { setSoundIcons(); $('sReset').dataset.arm = ''; $('sReset').textContent = t('set.reset'); $('setOv').classList.add('on'); };
    $('btnDaily').onclick = function () { sfx('tap'); startDaily(); };
    $('btnWeekly').onclick = function () { sfx('tap'); startWeekly(); };
    $('newDaily').onclick = function () { sfx('tap'); startDated(false, true); };
    $('newWeekly').onclick = function () { sfx('tap'); startDated(true, true); };
    $('datedKeep').onclick = function () { dismissDatedReplacement(true); };
    $('datedReplace').onclick = acceptDatedReplacement;
    $('datedConfirm').onkeydown = function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); dismissDatedReplacement(true); }
    };
    $('vPlay').onclick = function () { if (G.challenge) startChallenge(G.challenge); };
    $('sShake').onclick = toggleShake; $('pShake').onclick = toggleShake;
    $('eShare').onclick = function () { if (G.share) shareResult(G.share); };
    $('sBackup').onclick = function () { $('setOv').classList.remove('on'); $('bText').value = ''; $('backupOv').classList.add('on'); };
    $('bExport').onclick = exportBackup;
    $('bCopy').onclick = function () { var x = LGS.makeBackup(lsGet); $('bText').value = x; copyText(x, t('bk.copied')); };
    $('bImport').onclick = function () { if ($('bText').value.trim()) importBackup($('bText').value); else toast(t('bk.pasteFirst')); };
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
    $('shopBack').onclick = function () { show('title'); };
    $('sClose').onclick = function () { $('setOv').classList.remove('on'); drawTitle(); };
    $('sAuto').onclick = toggleAuto; $('pAuto').onclick = toggleAuto;
    $('sMusic').onclick = toggleMusic; $('pMusic').onclick = toggleMusic;
    $('sSound').onclick = toggleSound; $('pSound').onclick = toggleSound; $('bSound').onclick = toggleSound;
    $('sDmg').onclick = toggleDmg; $('pDmg').onclick = toggleDmg;
    $('sReset').onclick = function () {
      var b = $('sReset');
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = t('set.resetSure'); return; }
      b.dataset.arm = ''; var snd = prog.sound;
      lsDel(KEY); LGS.RUN_KEYS.forEach(lsDel); prog = loadProg(); prog.sound = snd; saveProg();
      b.textContent = t('set.resetDone'); toast(t('set.resetDone'));
    };
    $('bSpeed').onclick = function () { G.speed = prog.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1; saveProg(); $('bSpeed').textContent = G.speed + '×'; sfx('tap'); };
    var full = $('pFullscreen');
    function syncFullscreen() {
      // Do not ask an embedded host for permission or emit a policy error in older WebKit.
      // CrazyGames gives its own full screen button and does not allow one in the game
      full.hidden = !!root.CG || root.top !== root || !doc.fullscreenEnabled || !$('app').requestFullscreen;
      full.textContent = t(doc.fullscreenElement ? 'native.window' : 'native.fullscreen');
    }
    full.onclick = function () {
      var task;
      try { task = doc.fullscreenElement ? doc.exitFullscreen() : $('app').requestFullscreen(); }
      catch (e) { toast(t('native.fullscreenFail')); return; }
      if (task && task.catch) task.catch(function () { toast(t('native.fullscreenFail')); });
    };
    doc.addEventListener('fullscreenchange', function () { syncFullscreen(); resize(); });
    syncFullscreen();
    $('bPause').onclick = function () { pause(true); };
    $('pResume').onclick = function () { pause(false); };
    $('pRestart').onclick = function () {
      var b = $('pRestart');
      if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = t('pause.giveUpSure'); return; }
      giveUp();
    };
    $('pQuit').onclick = function () { saveRun(); G.paused = false; $('pauseOv').classList.remove('on'); $('game').removeAttribute('inert'); show('title'); };
    $('eNext').onclick = function () { sfx('tap'); afterEnd('next'); };
    $('eRetry').onclick = function () { sfx('tap'); afterEnd('retry'); };
    $('eMaps').onclick = function () { afterEnd('title'); };
    $('chapPrev').onclick = function () { if (MV.chap > 1) { sfx('tap'); renderMaps(MV.chap - 1); } };
    $('chapNext').onclick = function () { if (MV.chap < maxChap()) { sfx('tap'); renderMaps(MV.chap + 1); } };
    $('waveAuto').onclick = toggleAuto;
    $('callBtn').onclick = function () {
      var r = LG.callWave(G.st);
      if (r.ok) { G.autoAt = null; G.dirty = true; if (G.tut === 2) { G.tut = 3; showTip(); } saveRun(); }
    };
    $('bSummon').onclick = doSummon;
    $('bSummon10').onclick = doSummon10;
    $('legendOv').onclick = function () { closeLegend(); };
    // Track physical activation keys before a reveal can move focus from their origin.
    doc.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') legendKeysHeld.add(e.code || e.key); }, true);
    $('lgContinue').onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!e.repeat) G.legendKey = !e.ctrlKey && !e.altKey && !e.metaKey && Date.now() - G.legendAt >= 700 ? (e.code || e.key) : null;
    };
    // Keep focus until release so held Enter cannot repeat into the restored control.
    doc.addEventListener('keyup', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var key = e.code || e.key, held = legendKeysHeld.has(key); legendKeysHeld.delete(key);
      if (!held || !$('legendOv').classList.contains('on')) return;
      e.preventDefault();
      var accept = G.legendKey === key && !e.ctrlKey && !e.altKey && !e.metaKey;
      var pending = G.legendClosePending; G.legendKey = null; G.legendClosePending = false;
      if (accept || pending) closeLegend();
    }, true);
    $('lgContinue').onkeyup = function (e) { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); };
    function resetLegendKey() { G.legendKey = null; legendKeysHeld = new Set(); G.legendHeld = legendKeysHeld; G.legendClosePending = false; }
    $('lgContinue').onblur = function () { G.legendKey = null; };
    root.addEventListener('blur', resetLegendKey);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) resetLegendKey(); });
    $('newKeep').onclick = function () { sfx('tap'); $('newOv').classList.remove('on'); G.paused = false; };
    $('newStart').onclick = function () { sfx('tap'); $('newOv').classList.remove('on'); giveUp(); };
    $('wbookClose').onclick = function () { sfx('tap'); closeWbook(); };
    $('wbookOv').onclick = function (e) { if (e.target === this) closeWbook(); };
    $('bKup').onclick = function () { sfx('tap'); G.hand = -1; G.handKey = ''; setMode('kup'); };
    $('kupClose').onclick = function () { setMode('main'); };
    $('tpClose').onclick = function () { setMode('main'); };
    $('tpStats').addEventListener('scroll', cueMore, { passive: true });
    root.addEventListener('resize', function () { if (G.mode === 'tower') cueMore(); });
    $('tpMerge').onclick = quickMerge;
    $('tpSell').onclick = function () {
      var b = $('tpSell');
      if (b.dataset.arm !== String(G.tId)) { b.dataset.arm = String(G.tId); refreshTower(); return; }
      b.dataset.arm = '';
      LG.sell(G.st, G.tId); setMode('main'); saveRun();
    };
    $('tipSkip').onclick = endTut;

    // A button pressed with the mouse keeps focus, so the next Space summoned again (and spent gold) instead of starting
    // the wave the hint promises. Hand the keyboard back to the garden; keyboard and touch presses keep their focus.
    doc.addEventListener('click', function (e) {
      if (e.pointerType === undefined ? !(e.detail > 0) : e.pointerType !== 'mouse') return;
      var at = doc.activeElement;
      if (at && at.tagName === 'BUTTON' && onScreen('game') && $('game').contains(at) && !doc.querySelector('.overlay.on')) at.blur();
    });

    // press tracking for the panels below the garden (see pressing). Auxiliary fingers cannot release the owner.
    var letGo = 0, bottomPointer = null, pressVersion = 0;
    $('bottom').addEventListener('pointerdown', function (e) {
      if (bottomPointer !== null || e.isPrimary === false) return;
      clearTimeout(letGo); bottomPointer = e.pointerId; pressVersion++; G.press = Date.now();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) {
      root.addEventListener(n, function (e) {
        releaseHold(e);
        if (bottomPointer === null || e.pointerId !== bottomPointer) return;
        bottomPointer = null; var version = pressVersion;
        clearTimeout(letGo); letGo = setTimeout(function () { if (version === pressVersion) G.press = 0; }, 80);
      }, true);
    });
    // The window's own blur (not focus moving between controls) and a hidden tab both end all active presses.
    function resetPresses() { clearTimeout(letGo); bottomPointer = null; pressVersion++; G.press = 0; endHold(); }
    root.addEventListener('blur', resetPresses);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) resetPresses(); });
    var board = $('board'), down = null;
    var padState = { id:'', ready:false, previous:[], dir:'', at:0, controls:false };
    function activeOverlay() { return doc.querySelector('.overlay.on'); }
    function cursorSay() {
      var q=G.cursor, st=G.st; if (!q || !st) return;
      var tw=LG.towerAt(st,q.x,q.y), terrain=LG.terrainAt(st,q.x,q.y);
      var desc=tw ? tname(tw.type)+' '+t('input.stars',{n:N(tw.g)}) : terrain ? terrainLabel(terrain) : t(LG.isBuildable(st.map,q.x,q.y,LG.gardenRules(st))?'input.land':'input.path');
      $('boardCursor').hidden=false;
      $('boardCursor').textContent=t('input.cell',{x:N(VIEW.tile(q.x,q.y).x+1),y:N(VIEW.tile(q.x,q.y).y+1)})+' · '+desc+(q.carry?' · '+t('input.carry'):'');
    }
    function cursorGet() {
      if (!G.cursor) { var tw=LG.towerById(G.st,G.tId)||G.st.towers[0];G.cursor={x:tw?tw.x:4,y:tw?tw.y:5,carry:0}; }
      return G.cursor;
    }
    function cursorMove(dx,dy) {
      if (!onScreen('game') || !G.st || G.st.result || G.paused || activeOverlay()) return;
      var step=VIEW.tile(dx,dy);dx=step.x;dy=step.y;
      var q=cursorGet();q.x=Math.max(0,Math.min(LG.COLS-1,q.x+dx));q.y=Math.max(0,Math.min(LG.ROWS-1,q.y+dy));cursorSay();board.focus({preventScroll:true});
    }
    function cursorConfirm() {
      if (!onScreen('game') || !G.st || G.st.result || G.paused || activeOverlay()) return;
      var st=G.st,q=cursorGet(),at=LG.towerAt(st,q.x,q.y),r;
      if (G.hand>=0 && st.hand[G.hand]) {
        if(at){toast(t('input.explicitMerge'));cursorSay();return;}
        r=LG.place(st,G.hand,q.x,q.y);if (r.ok) {G.hand=-1;G.dirty=true;saveRun();}else toast(t('game.noTile'));
      } else if (q.carry) {
        if (at && at.id===q.carry) {q.carry=0;setMode('main');}
        else {r=LG.rearrange(st,q.carry,q.x,q.y);if(r.ok){q.carry=0;G.tId=r.tower.id;setMode('tower');G.dirty=true;placeTip();saveRun();}else toast(t('game.noTile'));}
      } else if (at) {G.tId=at.id;q.carry=at.id;setMode('tower');refreshTower();}
      cursorSay();board.focus({preventScroll:true});
    }
    function cursorCancel() {if(G.cursor)G.cursor.carry=0;G.hand=-1;setMode('main');cursorSay();board.focus({preventScroll:true});}
    function padButtons() {
      var scope=activeOverlay() || doc.querySelector('.screen.on'); if(!scope)return [];
      return Array.prototype.filter.call(scope.querySelectorAll('button, a[href]'),function(b){return !b.disabled&&!b.hidden&&b.getClientRects().length&&root.getComputedStyle(b).visibility!=='hidden';});
    }
    function padFocus(step) {
      var list=padButtons();if(!list.length)return;var i=list.indexOf(doc.activeElement);
      var next=i<0 ? (list.indexOf($('btnPlay'))>=0 ? list.indexOf($('btnPlay')) : 0) : (i+step+list.length)%list.length;
      list[next].focus();padState.controls=true;
    }
    function padActivate() {
      var list=padButtons(),button=list.indexOf(doc.activeElement)>=0?doc.activeElement:null;
      if(!button){padFocus(0);button=doc.activeElement;}
      if(list.indexOf(button)>=0)button.click();
    }
    function lostPad() {
      if(padState.owned&&onScreen('game')&&G.st&&!G.st.result&&!G.paused&&!activeOverlay())pause(true);
      padState.owned=false;G.cursor=null;$('boardCursor').hidden=true;padState.id='';padState.ready=false;
    }
    doc.addEventListener('pointerdown',function(){padState.owned=false;});
    doc.addEventListener('keydown',function(){padState.owned=false;});
    function pollPad(ts) {
      // An optional standard-mapped pad: neutral-to-arm prevents connect/held-button actions.
      if (doc.hidden || (doc.hasFocus && !doc.hasFocus())) {padState.id='';padState.ready=false;return;}
      var pads;try{pads=navigator.getGamepads&&navigator.getGamepads();}catch(e){lostPad();return;}
      var p=null;for(var i=0;pads&&i<pads.length;i++)if(pads[i]&&pads[i].connected!==false&&pads[i].mapping==='standard'){p=pads[i];break;}
      if(!p){lostPad();return;}
      var id=p.index+':'+p.id, b=[];for(i=0;i<16;i++)b[i]=!!(p.buttons[i]&&(p.buttons[i].pressed||p.buttons[i].value>.5));
      var ax=p.axes&&p.axes[0]||0,ay=p.axes&&p.axes[1]||0,dx=b[14]?-1:b[15]?1:ax<-.55?-1:ax>.55?1:0,dy=b[12]?-1:b[13]?1:ay<-.55?-1:ay>.55?1:0;
      if(padState.id!==id){if(padState.id)lostPad();padState.id=id;padState.ready=false;padState.previous=b;padState.dir='';}
      if(!padState.ready){if(!b.some(Boolean)&&!dx&&!dy){padState.ready=true;padState.previous=b;}return;}
      var game=onScreen('game');if(padState.game!==game){padState.game=game;padState.controls=!game;}
      var fresh=function(i){return b[i]&&!padState.previous[i];};
      if(b.some(Boolean)||dx||dy)$('inputHelp').classList.add('pad-help');
      var editing=doc.activeElement&&(/^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement.tagName)||doc.activeElement.isContentEditable);
      if(editing){padState.previous=b;padState.ready=false;return;}
      if(game&&!G.paused&&!activeOverlay()&&(dx||dy||[0,1,4,5,9].some(fresh)))padState.owned=true;
      if(fresh(9)&&onScreen('game')&&G.st){if($('pauseOv').classList.contains('on'))pause(false);else if(!activeOverlay())pause(true);}
      else if(fresh(1)&&onScreen('game')&&G.st){if($('pauseOv').classList.contains('on'))pause(false);else if(!activeOverlay()){padState.controls=false;cursorCancel();}}
      else if(fresh(4)||fresh(5))padFocus(fresh(4)?-1:1);
      else if(fresh(0)){if(onScreen('game')&&!activeOverlay()&&!G.paused&&!padState.controls)cursorConfirm();else padActivate();}
      var dir=dx+','+dy;
      if((dx||dy)&&(dir!==padState.dir||ts-padState.at>180)){
        if(onScreen('game')&&!activeOverlay()&&!G.paused&&!padState.controls)cursorMove(dx,dy);
        else padFocus(dx||dy);
        padState.at=ts;
      }
      padState.dir=(dx||dy)?dir:'';padState.previous=b;
    }
    var padRAF=0;
    function padLoop(ts) {padRAF=0;pollPad(ts);if(padState.id&&!doc.hidden)padRAF=requestAnimationFrame(padLoop);}
    function wakePad() {
      if(padRAF||doc.hidden)return;
      var pads;try{pads=navigator.getGamepads&&navigator.getGamepads();}catch(e){return;}
      for(var i=0;pads&&i<pads.length;i++)if(pads[i]&&pads[i].mapping==='standard'&&pads[i].connected!==false){padRAF=requestAnimationFrame(padLoop);break;}
    }
    function suspendPad() {lostPad();if(padRAF)cancelAnimationFrame(padRAF);padRAF=0;padState.id='';padState.ready=false;padState.previous=[];if(G.cursor)G.cursor.carry=0;}
    // A same-device reconnect can occur between polls; require neutral again on its disconnect event.
    root.addEventListener('gamepaddisconnected',function(e){var p=e.gamepad;if(p&&padState.id===p.index+':'+p.id)suspendPad();});
    root.addEventListener('gamepadconnected',wakePad);root.addEventListener('focus',wakePad);root.addEventListener('blur',suspendPad);
    doc.addEventListener('visibilitychange',function(){if(doc.hidden)suspendPad();else wakePad();});wakePad();

    function tileAt(cx, cy) {
      var r = board.getBoundingClientRect();
      if (root.LG3 && root.LG3.live()) { var hit = root.LG3.pick(cx - r.left, cy - r.top); return VIEW.tile(hit.x, hit.y); }
      return VIEW.tile(Math.floor((cx - r.left) * VIEW.COLS / r.width), Math.floor((cy - r.top) * VIEW.ROWS / r.height));
    }
    // where a dragged lantern would land: the lantern under the finger, else the free tile, else a lantern close by
    function dropAt(cx, cy, id) {
      var p = tileAt(cx, cy), st = G.st, seen = lampAt(cx, cy, .5, id), own = LG.towerById(st, id);
      if (!seen && !(own && own.x === p.x && own.y === p.y) && !LG.isBuildable(st.map, p.x, p.y, LG.gardenRules(st))) seen = lampAt(cx, cy, .85, id);
      return seen ? { x: seen.x, y: seen.y } : p;
    }
    function clearDrag() { down = null; G.drag = null; $('dragPreview').hidden = true; board.classList.remove('dragging'); }
    board.addEventListener('pointerdown', function (e) {
      // Primary is per pointer type: a mouse/pen must not take over a held touch (or vice versa).
      if (down || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || !onScreen('game') || !G.st || G.st.result || G.paused || doc.querySelector('.overlay.on')) return;
      G.cursor=null;$('boardCursor').hidden=true;
      var tw = lampAt(e.clientX, e.clientY, .85);
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, st: G.st, tower: tw && tw.id, moved: false };
      try { board.setPointerCapture(e.pointerId); } catch (ignored) { clearDrag(); }
    });
    board.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== down.id) return;
      if (down.st !== G.st || G.st.result || G.paused || !onScreen('game') || doc.querySelector('.overlay.on')) { clearDrag(); return; }
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 10) down.moved = true;
      if (down.moved && down.tower) {
        var p = dropAt(e.clientX, e.clientY, down.tower);
        if (G.drag && G.drag.x === p.x && G.drag.y === p.y) return;
        var st = G.st, moving = LG.towerById(st, down.tower);
        var label = $('dragPreview'); label.hidden = true;
        if (!moving) { clearDrag(); return; }
        var inside = p.x >= 0 && p.x < LG.COLS && p.y >= 0 && p.y < LG.ROWS;
        var same = moving.x === p.x && moving.y === p.y;
        var valid = inside && !same && LG.isBuildable(st.map, p.x, p.y, LG.gardenRules(st));
        var other = valid && LG.towerAt(st, p.x, p.y);
        var kind = same ? 'same' : !valid ? 'blocked' : other ? 'swap' : 'move';
        G.drag = {x:p.x,y:p.y,ox:moving.x,oy:moving.y,inside:inside,kind:kind,type:moving.type,level:moving.lvl,grade:moving.g};
        board.classList.add('dragging'); label.dataset.kind = kind;
        if (!inside || same) return;
        var title = $('dragTitle'), detail = $('dragDetail');
        detail.textContent = '';
        if (!valid) title.textContent = t('drag.blocked');
        else {
          title.textContent = t(other ? 'drag.swapPreview' : 'drag.movePreview', { name: other ? tname(other.type) : '' });
          var coverage = function(lamp, x, y) {
            var a=LG.placementFootprint(st,lamp,lamp.x,lamp.y),b=LG.placementFootprint(st,lamp,x,y); return a&&b?(a.damage!=null&&b.damage!=null&&a.damage!==b.damage?t('plan.moveHit',{a:detailNum(a.damage),b:detailNum(b.damage)})+' · ':'')+t('placement.delta',{name:tname(lamp.type),a:footprintPercent(a.ground),b:footprintPercent(b.ground),c:footprintPercent(a.air),d:footprintPercent(b.air)}):'';
          };
          detail.textContent = coverage(moving,p.x,p.y) + (other ? ' · ' + coverage(other,moving.x,moving.y) : '');
        }
        label.hidden = false;
      }
    });
    board.addEventListener('pointerup', function (e) {
      if (!down || e.pointerId !== down.id) return;
      var d = down, p = d.tower && G.st === d.st ? dropAt(e.clientX, e.clientY, d.tower) : tileAt(e.clientX, e.clientY); clearDrag();
      if (d.st !== G.st || G.st.result || G.paused || !onScreen('game') || doc.querySelector('.overlay.on')) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) boardTap(e.clientX, e.clientY);
      else if (d.tower && p.x >= 0 && p.x < LG.COLS && p.y >= 0 && p.y < LG.ROWS) {
        var r = LG.rearrange(G.st, d.tower, p.x, p.y);
        if (r.ok) { G.hand = -1; G.tId = r.tower.id; G.selAt = 0; setMode('tower'); G.dirty = true; placeTip(); saveRun(); }
      }
    });
    // A second finger can have implicit capture on the board, even if its down was ignored.
    function cancelPointer(e) { if (down && e.pointerId === down.id) clearDrag(); }
    board.addEventListener('pointercancel', cancelPointer);
    board.addEventListener('lostpointercapture', cancelPointer);
    root.addEventListener('blur', clearDrag);
    board.tabIndex = 0;board.setAttribute('aria-describedby','boardCursor inputHelp');
    board.addEventListener('keydown', function (e) {
      // System/browser modifier chords are not the explicit Shift-only rearrange shortcut.
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
      var dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if(!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&G.st&&!G.st.result&&!G.paused&&!activeOverlay()) {
        if(dirs[e.key]) {e.preventDefault();e.stopPropagation();cursorMove(dirs[e.key][0],dirs[e.key][1]);return;}
        if(e.key==='Enter') {e.preventDefault();e.stopPropagation();if(!e.repeat)cursorConfirm();return;}
        if(e.key==='Escape'&&G.cursor&&G.cursor.carry) {e.preventDefault();e.stopPropagation();cursorCancel();return;}
      }
      if (!e.shiftKey || !dirs[e.key] || !G.st || G.st.result || G.paused || doc.querySelector('.overlay.on')) return;
      var tw = LG.towerById(G.st, G.tId) || G.st.towers[0];
      if (!tw) return;
      e.preventDefault(); e.stopPropagation();
      var d = VIEW.tile(dirs[e.key][0], dirs[e.key][1]), r = LG.rearrange(G.st, tw.id, tw.x + d.x, tw.y + d.y);
      if (r.ok) { G.hand = -1; G.tId = tw.id; setMode('tower'); G.dirty = true; placeTip(); saveRun(); }
    });
    // A viewport change invalidates the held pointer's old board coordinates.
    root.addEventListener('resize', function () { clearDrag(); resize(); placeTip(); });
    // the board follows its own space: the lesson card leaving, a hint line appearing, the window turning
    if (root.ResizeObserver) new root.ResizeObserver(function () { resize(); }).observe($('boardWrap'));
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && onScreen('game')) { if (G.st && !G.st.result && !G.paused) pause(true); else leaveSave(); } });
    root.addEventListener('pagehide', leaveSave);
    // A letter shortcut follows the physical key when the key itself is not a Latin letter (Korean input mode), and ignores Caps Lock.
    function keyOf(e) {
      var k = e.key || '', m = /^Key([A-Z])$/.exec(e.code || '');
      if (/^[a-z]$/i.test(k)) return k.toLowerCase();
      return m && (k.length <= 1 || k === 'Process' || k === 'Unidentified') ? m[1].toLowerCase() : k;
    }
    doc.addEventListener('keydown', function (e) {
      // Every visible menu owns native Tab, including title menus and editable backup text.
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented) {
        var panel = activeOverlay();
        if (panel) {
          var focusable = Array.prototype.filter.call(panel.querySelectorAll('button, a[href], input, textarea, select, summary'), function (b) { var style = root.getComputedStyle(b); return b.tabIndex >= 0 && !b.hidden && !b.disabled && !b.closest('[inert]') && style.visibility === 'visible' && b.getClientRects().length; });
          if (focusable.length) {
            var current = focusable.indexOf(doc.activeElement), next = current < 0 ? (e.shiftKey ? focusable.length - 1 : 0) : (current + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
            e.preventDefault(); focusable[next].focus();
          }
          return;
        }
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (e.key === 'Enter' && onScreen('title') && e.target === doc.body && !doc.querySelector('.overlay.on')) {
        e.preventDefault(); $('btnPlay').click(); return;
      }
      // Escape leaves whatever page or window lies open, as in any computer game
      if (e.key === 'Escape') {
        var shut = [['verifyOv', 'vClose'], ['backupOv', 'bClose'], ['setOv', 'sClose']].filter(function (p) { return $(p[0]).classList.contains('on'); })[0] || (doc.querySelector('.overlay.on') ? null : [['shop', 'shopBack'], ['guide', 'guideBack'], ['maps', 'mapsBack']].filter(function (p) { return onScreen(p[0]); })[0]);
        if (shut) { e.preventDefault(); $(shut[1]).click(); return; }
      }
      if (!onScreen('game') || !G.st) return;
      var k = keyOf(e);
      if (doc.querySelector('.overlay.on')) {
        if ((e.key === 'Escape' || k === 'p') && $('pauseOv').classList.contains('on')) { e.preventDefault(); pause(false); }
        return;
      }
      if (e.defaultPrevented) return;
      var target = e.target, tag = target && target.tagName;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tag))) return;
      if (G.paused || G.st.result) return;
      if (k === 'p' || e.key === 'Escape') {
        e.preventDefault();
        if (G.mode !== 'main' && e.key === 'Escape') setMode('main'); else pause(true);
        return;
      }
      if (/^(BUTTON|A)$/.test(tag) && e.key === ' ') return;
      if (e.key === ' ') { e.preventDefault(); $('callBtn').click(); }
      else if (k === 's') doSummon();
      else if (k === 'u') $('bKup').click();
      else if (k === 'm') mergeAll();
      else if (k === 'f') $('bSpeed').click();
    });
    SND.set(prog.sound);
    if (MUSIC) { MUSIC.sound(prog.sound); MUSIC.start('lantern'); }
    setSoundIcons();
    drawTitle();
    if (root.LG3) root.LG3.changed = function () { G.handKey = ''; G.kupKey = ''; lastPreviewKey = ''; G.dirty = true; if (G.r) { G.r.T = 0; G.r.fitKey = ''; resize(); } if (onScreen('title')) { TA.dpr = 0; drawTitle(); } };
    function route() {
      var h = root.location.hash || '';
      if (/^#v=/.test(h)) { $('vText').value = decodeURIComponent(h.slice(3)); $('verifyOv').classList.add('on'); verifyCode($('vText').value); }
      else if (h === '#daily' && opened() && !onScreen('game')) startDaily();
      else if (h === '#weekly' && opened() && !onScreen('game')) startWeekly();
    }
    route();
    root.addEventListener('hashchange', route);
    /*<cg-strip>*/ // the Game Box offline cache and install links (left out of the CrazyGames build)
    if (!root.CG && 'serviceWorker' in navigator && /^https?:$/.test(root.location.protocol) && /\/tower-defense\/?/.test(root.location.pathname)) {
      try { navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(function () {}); } catch (e) { /* */ }
      [['manifest', '../manifest.webmanifest'], ['apple-touch-icon', '../icons/apple-touch-icon.png']].forEach(function (l) {
        var ln = doc.createElement('link'); ln.rel = l[0]; ln.href = l[1]; doc.head.appendChild(ln);
      });
    }
    /*</cg-strip>*/
  }

  root.LGUI = { G: G, startGame: startGame, startAdventure: startAdventure, startStage: startStage, startDaily: startDaily, startWeekly: startWeekly, startChallenge: startChallenge, endGame: endGame, prog: function () { return prog; }, boardTap: boardTap, importBackup: importBackup, verifyCode: verifyCode, setLang: setLang, doSummon: doSummon, doSummon10: doSummon10, multiCount: function () { return multiCount(G.st); }, quickMerge: quickMerge, readyCombos: function () { return readyCombos(G.st); }, doCombo: doCombo };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
