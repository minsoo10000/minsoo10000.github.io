/* 모닥불 원정대 — the battle scene. One still side view: the camera never moves, zooms or shakes.
 * 2.3: the party walks in, fighters run up and strike, arrows and spells fly, foes reel back and burst into coins,
 * bosses land with a name plate and a big health bar, and signature skills slide a small banner across the top.
 * Original XYZ miniatures projected onto the scenic canvas. Reduced motion keeps every fact on screen and drops the movement. */
(function (root) {
  'use strict';
  var D = root.IAD, L = root.IAL;
  // the scene is 360 wide; the picture itself is 210 tall (BH). On tall phones the canvas grows upward (H up to 500)
  // and the extra band above is sky, so the ground, the party and the foes never move or shrink.
  var W = 360, BH = 210, H = 210, TOP = 0, GY = 158, cssW = 0, cssH = 0, sizeAcc = 0;
  var FIT = {}; (D.OUTFITS || []).forEach(function (o) { FIT[o.id] = o; });
  var cv = null, cx = null, bg = {}, fx = [], anim = { h: {}, f: {} }, lastB = null, lastWave = -1, clock = 0, chest = null, banner = null, reduce = false;
  var later = [], intro = null, cutin = null, enterT = 0, coinFly = [], arrival = null;

  function init(canvas) {
    cv = canvas; if (!cv || !cv.getContext) return;
    cx = cv.getContext('2d'); if (!cx) return;
    resize();
  }
  // When desktop CSS enlarges the scenic stage, rasterise vectors at their displayed size.
  // Mobile density is unchanged; all backing layers remain capped at 3x local resolution.
  function sceneDensity() { return Math.min(3, (root.devicePixelRatio || 1) * (cssW >= 600 ? cssW / W : 1)); }
  function resize() {
    if (!cv || !cx) return;
    var w = +cv.clientWidth || 0, h = +cv.clientHeight || 0;
    cssW = w; cssH = h; var dpr = sceneDensity();
    var nh = w > 0 && h > 0 ? Math.round(W * h / w) : BH; nh = Math.max(BH, Math.min(500, nh));
    if (nh !== H) { H = nh; TOP = H - BH; bg = {}; }
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  }
  function setReduce(v) { reduce = !!v; }

  // ---------------------------------------------------------------- positions
  // the line of friends fits inside the picture however many seats there are (five stand a little closer and further in, so the last one's hat and staff are inside too)
  function heroPos(i) { var n = lastB && lastB.H ? lastB.H.length : 5, wide = n >= 5, sp = n > 1 ? Math.min(32, (wide ? 112 : 128) / (n - 1)) : 32; return { x: (wide ? 158 : 152) - i * sp, y: GY + (i % 2 ? 16 : 0) }; }
  function foeXY(b, f) {
    var n = b.F.length, bossWave = b.F[0] && b.F[0].boss, p;
    if (f.boss) p = { x: 266, y: GY + 2 };
    else if (bossWave) p = { x: 326, y: GY + 8 };
    else p = { x: (n >= 4 ? 212 : 216) + f.slot * (n >= 4 ? 34 : 40), y: GY + (f.slot % 2 ? 9 : 0) };
    if (b.phase === 'enter') { var k = Math.min(1, b.pt / 0.9); p = { x: p.x + (1 - ease(k)) * 70, y: p.y, a: k }; }
    return p;
  }
  function ease(k) { return 1 - Math.pow(1 - k, 3); }
  // Animation is presentation-only: anticipation, a quick contact, then a soft settle.
  // The contact fraction follows the existing hitWait; it never delays the simulation.
  function strikePose(t, duration, contact, direction) {
    var q = Math.max(0, Math.min(1, t / duration)), c = contact / duration;
    var x = 0, lean = 0, squash = 0, swing = 0;
    if (q < c * .65) { var k = q / (c * .65); x = -2 * k; lean = -.07 * k; squash = .035 * k; swing = -.65 * k; }
    else if (q < c) { var k = (q - c * .65) / (c * .35); x = -2 + 11 * ease(k); lean = -.07 + .19 * k; squash = .035 - .09 * k; swing = -.65 + 1.55 * k; }
    else { var k = (q - c) / (1 - c), tail = Math.pow(1 - k, 2); x = 9 * tail; lean = .12 * tail; squash = -.055 * tail; swing = .9 * tail; }
    return { x: x * direction, lean: lean * direction, squash: squash, swing: swing * direction };
  }

  // Cached static art. The top band and battle strip share an exact seam colour.
  function scenery(reg, night) {
    var key = reg.id + (night ? ":n" : ":d"), dpr = sceneDensity();
    var pixelW = Math.round(W * dpr), pixelH = Math.round(H * dpr);
    if (bg[key] && bg[key].width === pixelW && bg[key].height === pixelH) return bg[key];
    var c = root.document.createElement("canvas"), g = c.getContext("2d"); if (!g) return null;
    c.width = pixelW; c.height = pixelH; g.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);
    root.IALandscape.paint(g, reg, night, 0, TOP, true); bg[key] = c;
    // At the maximum 1080x1500 backing size, four scenes cap raw backdrop
    // pixels at about 25 MiB; revisiting an evicted region repaints once.
    var keys = Object.keys(bg); if (keys.length > 4) delete bg[keys[0]];
    return c;
  }
  function mulberry(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function circle(g, x, y, r, c) { if (c) g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = n >> 8 & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); }
    return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
  }

  // ---------------------------------------------------------------- characters
  var SCARF = ['#e2553f', '#f2b134', '#4fa35a', '#3f7fd0', '#9a5fd0'], CAPES = ['#8a2f3a', '#2f4f8a', '#2f7a4f', '#6a3f8a'];
  var TIERC = ['#9aa0a6', '#5fae5a', '#4b8bd6', '#a35fd0', '#e09a2b', '#ff6f98', '#7fe3ff'];
  // Phone and PC use the same meshes; a compact projection is needed only
  // while a high-detail cache entry warms, or when raster caching is unavailable.
  var htmlRaster = null;
  function detailMesh() {
    if (typeof root.OffscreenCanvas === 'function') return true;
    if (htmlRaster === null) {
      htmlRaster = false;
      try { var c = root.document && root.document.createElement('canvas'); htmlRaster = !!(c && c.getContext && c.getContext('2d')); } catch (ignored) {}
    }
    return htmlRaster;
  }
  // 3D: while `live3` is on, figures drawn on the scene stand in the WebGL world under this canvas (camp3d.js)
  var live3 = false;
  function can3() { return !!(root.IA3 && root.IA3.on); }
  // Keep the completed world and its existing HUD on one presented canvas.
  // The HUD is already painted while actors are queued, so place the world behind it.
  function present3(g, canvas) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over';
    g.drawImage(root.IA3.stage.canvas, 0, 0, canvas.width, canvas.height);
    g.restore();
  }
  // the fighters on the road stand a size larger than the art's own scale, so faces and weapons read on a small screen
  var HERO_K = 1.22, FOE_K = 1.25;
  // a small party has the road to itself, so it stands bigger still; five abreast keep the size that fits between them
  function heroK(n) { return HERO_K * (n <= 3 ? 1.24 : n === 4 ? 1.16 : 1.1); }
  function foeK(n) { return FOE_K * (n <= 2 ? 1.24 : n === 3 ? 1.16 : 1.1); }
  function drawHero(g, h, x, y, a, s, pose, govern) {
    var H0 = root.IA.HERO[h.id], hair = H0.c[0], cloth = H0.c[1], sz = s * (H0.size || 1) * 1.12, fit = h.fit ? FIT[h.fit] : null, walk = pose && pose.walk != null && !reduce ? pose.walk : null;
    if (fit) cloth = fit.c;
    var in3 = live3 && g === (live3 === 2 ? tcx : cx);
    if (in3) {
      var lv3 = h.lv || 1, look3 = root.IA.lookAt(lv3), up = pose && pose.lift || 0;
      root.IA3.hero(H0, { cloth: cloth, trim: fit && fit.trim, look: look3, scarf: SCARF[Math.floor(lv3 / 5) % SCARF.length], cape: CAPES[Math.floor(lv3 / 25) % CAPES.length] }, x, y + up, sz, { time: clock + x * .01, calm: reduce, pose: pose || {}, alpha: a, lift: up, aw: h.aw | 0, rings: Math.max(0, Math.min(4, look3 - 4)), shiny: h.shiny, flash: pose && pose.flash || 0 });
    }
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(sz, sz);
    if (pose && pose.lean) g.rotate(pose.lean);
    if (pose && pose.squash) g.scale(1 + pose.squash, 1 - pose.squash);
    // awakening: a warm ring under the feet, brighter with each step; a strong talent adds motes in its tier colour
    var aw = h.aw | 0;
    if (aw > 0 && !in3) { var ap = reduce ? 0.5 : 0.5 + 0.3 * Math.sin(clock * 3 + x * 0.05); g.fillStyle = 'rgba(255,214,110,' + Math.min(0.5, 0.12 + aw * 0.04) * ap * 2 + ')'; g.beginPath(); g.ellipse(0, 1, 15 + Math.min(8, aw), 4.5, 0, 0, Math.PI * 2); g.fill(); }
    if (h.gift && h.gift.t >= 3 && !reduce) { var tc = TIERC[Math.min(6, h.gift.t)]; for (var mi = 0; mi < 3; mi++) { var ma = clock * 1.6 + mi * 2.1; g.globalAlpha = a * (0.5 + 0.4 * Math.sin(ma * 2)); star(g, Math.cos(ma) * 13, -20 + Math.sin(ma) * 9, 1.6, tc); } g.globalAlpha = a; }
    // Newly modeled XYZ miniatures share the expedition's warm key light. Their
    // geometry is depth sorted and projected; the existing strike poses animate
    // actual limb joints, without advancing the game clock or touching a save.
    if (!in3) {
    g.fillStyle = 'rgba(7,10,22,.17)'; g.beginPath(); g.ellipse(4, 2.5, 14, 3.5, .12, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(5,8,15,.38)'; g.beginPath(); g.ellipse(0, 1, 8, 2, 0, 0, Math.PI * 2); g.fill();
    if (H0.mix) {
      var mt = reduce ? 0 : clock; g.lineWidth = 1.7;
      g.strokeStyle = rgbaOf(H0.c[1]) + '.85)'; g.beginPath(); g.ellipse(0, 1, 17.5, 5.2, 0, mt * 1.4, mt * 1.4 + 2.3); g.stroke();
      g.strokeStyle = 'rgba(255,226,150,.85)'; g.beginPath(); g.ellipse(0, 1, 17.5, 5.2, 0, mt * 1.4 + Math.PI, mt * 1.4 + Math.PI + 2.3); g.stroke();
    }
    var lv = h.lv || 1, look = root.IA.lookAt(lv), high = detailMesh() && !(pose && pose.compact);
    root.IAFigures.hero(g, H0, {high:high,cloth:cloth,trim:fit&&fit.trim,look:look,scarf:SCARF[Math.floor(lv / 5)%SCARF.length],cape:CAPES[Math.floor(lv / 25)%CAPES.length]}, {time:clock,calm:reduce,pose:pose||{},govern:!!govern});
    }
    if (look >= 5 && !in3) { var rings = Math.min(4, look - 4), pulse = reduce ? 0 : Math.sin(clock * 2) * 1.5; g.lineWidth = 1.4; for (var ri = 0; ri < rings; ri++) { g.strokeStyle = 'rgba(255,225,140,' + (0.55 - ri * 0.1) + ')'; g.beginPath(); g.ellipse(0, -2, 14 + ri * 4 + pulse, 4 + ri, 0, 0, Math.PI * 2); g.stroke(); } }
    // sparkle companion (2.5): a pale shimmer over the body and four-point glints that twinkle around it
    if (h.shiny) {
      var sh = reduce ? 0.6 : 0.45 + 0.35 * Math.sin(clock * 2.4 + x * 0.07);
      g.globalAlpha = a * 0.22 * sh; if (!in3) roundRect(g, -10, -45, 20, 45, 8, '#fff6c8'); g.globalAlpha = a;
      var SP = [[-15, -40], [14, -30], [-12, -12], [13, -48]];
      for (var si = 0; si < SP.length; si++) {
        var tw = reduce ? 0.8 : Math.max(0, Math.sin(clock * 3.1 + si * 1.7)), r0 = 1.2 + 2.4 * tw;
        g.globalAlpha = a * (0.35 + 0.65 * tw); glint(g, SP[si][0], SP[si][1], r0, si % 2 ? '#bff4ff' : '#fff2a8');
      }
      g.globalAlpha = a;
    }
    g.restore();
  }
  function glint(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 1.6); g.quadraticCurveTo(x, y, x + r * 1.6, y); g.quadraticCurveTo(x, y, x, y + r * 1.6); g.quadraticCurveTo(x, y, x - r * 1.6, y); g.quadraticCurveTo(x, y, x, y - r * 1.6); g.fill(); }
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  function roundRect(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
  function eyes(g, x, y, sp, big) { var r = big ? 2.6 : 2; circle(g, x - sp, y, r + 1, '#fff'); circle(g, x + sp, y, r + 1, '#fff'); circle(g, x - sp - 0.8, y, r * 0.7, '#222'); circle(g, x + sp - 0.8, y, r * 0.7, '#222'); }
  function drawFoe(g, f, x, y, a, flash, sq, compact, govern) {
    var M = D.MOBS[f.mob], mc = f.golden ? '#f2c13a' : M.c, c = flash ? '#ffffff' : mc, s = f.boss ? 1.9 : 1, t = reduce ? 0 : clock;
    if (govern && !compact) s *= f.boss || !lastB ? FOE_K : foeK(lastB.F.length); else if (govern) s *= f.boss ? 1.08 : FOE_K;
    var in3 = live3 && g === cx;
    if (in3) root.IA3.foe(M.shape, mc, x, y + (f.up3 || 0), s, { mob: f.mob, time: t + f.slot * .3, calm: reduce, alpha: a, lift: (f.up3 || 0) + (M.shape === 'flyer' || M.shape === 'eye' ? 2 + (reduce ? 0 : Math.sin(t * 3 + f.slot) * 2) : 0), sq: (sq || 0) * .1, flash: f.flash3 || 0, golden: f.golden });
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s * (1 + (sq || 0) * 0.12), s * (1 - (sq || 0) * 0.12));
    // a golden foe: same strength, ten times the gold, a warm glow and a few slow sparkles
    if (f.golden && !in3) { g.fillStyle = 'rgba(255,214,90,' + (0.22 + (reduce ? 0 : Math.sin(t * 3) * 0.06)) + ')'; g.beginPath(); g.ellipse(0, -14, 22, 20, 0, 0, Math.PI * 2); g.fill(); }
    if (!in3) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(0, 1, 13, 3.5, 0, 0, Math.PI * 2); g.fill(); }
    var sh = M.shape;
    if (!in3) root.IAFigures.foe(g,sh,c,{time:t+f.slot*.3,calm:reduce,yaw:-.42,high:detailMesh()&&!flash&&!compact,govern:!!govern});
    if (f.boss) { star(g, 0, sh === 'flyer' || sh === 'eye' ? -48 : sh === 'biped' ? -47 : -24, 5, '#ffd54a'); }
    if (f.golden) { for (var gi = 0; gi < 3; gi++) { var ga = (reduce ? 0 : t * 1.6) + gi * 2.1; star(g, Math.cos(ga) * 17, -18 + Math.sin(ga) * 12, 2.2, '#fff4c0'); } }
    g.restore();
  }

  // ---------------------------------------------------------------- bars, effects
  // a tiny star count over each companion in the scene (★3, ★12 ...), colored like the cards
  var STAR_COL = ['#ffd36b', '#ff9fc8', '#8fe3ff', '#c9a6ff', '#ffffff'];
  function starTag(g, x, y, st) {
    var band = st <= 5 ? 0 : st < 10 ? 1 : st < 20 ? 2 : st < 50 ? 3 : 4, txt = '★' + (st >= 1e6 ? L.fmt(st) : st);
    g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(30,18,12,0.75)';
    g.strokeText(txt, x, y); g.fillStyle = STAR_COL[band]; g.fillText(txt, x, y);
  }
  function hpBar(g, x, y, w, v, max, col) {
    g.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(g, x - w / 2, y, w, 4, 2, 'rgba(0,0,0,0.28)');
    if (v > 0) roundRect(g, x - w / 2, y, Math.max(2, w * v / max), 4, 2, col);
  }
  // each signature skill gets its own look, tinted with its owner's colour and bigger with rank
  // a band of a pale colour swallowed the pale words on it
  function pale(hex) { var n = parseInt(hex.slice(1), 16); return (n >> 16 & 255) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 185; }
  function rgbaOf(hex) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ','; }
  function sigFx(b, e, p, HH) {
    var col = rgbaOf(HH.c[1]), big = 1 + Math.min(0.8, ((e.r || 1) - 1) * 0.12), k = e.sig;
    var onFoes = function (kind, extra) { b.F.forEach(function (f) { if (f.alive) { var q = foeXY(b, f); addFx(Object.assign({ k: kind, x: q.x, y: q.y - 16, t: 0, dur: 0.6, c: col, s: big }, extra || {})); } }); };
    var onHeroes = function (kind, extra) { b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx(Object.assign({ k: kind, x: q.x, y: q.y - 18, t: 0, dur: 0.7, c: col, s: big }, extra || {})); } }); };
    var front = function () { for (var j = 0; j < b.F.length; j++) if (b.F[j].alive) return foeXY(b, b.F[j]); return null; }, q;
    switch (k) {
      case 'bulwark': case 'mirror': onHeroes('ring'); addFx({ k: 'dome', x: p.x, y: p.y - 20, t: 0, dur: 0.9, c: col, s: big }); break;
      case 'picnic': case 'rain': onHeroes('rise', { text: k === 'rain' ? '✦' : '♥' }); break;
      case 'song': case 'lift': case 'still': case 'firefly': case 'grow': onHeroes('rise', { text: k === 'song' ? '♪' : k === 'lift' ? '≋' : k === 'still' ? '◌' : k === 'grow' ? '❀' : '✧' }); break;
      case 'anchor': addFx({ k: 'dome', x: p.x, y: p.y - 20, t: 0, dur: 1, c: col, s: big * 1.3 }); break;
      case 'rush': case 'sunburst': case 'edge': q = front(); if (q) addFx({ k: 'burst', x: q.x, y: q.y - 18, t: 0, dur: 0.6, c: col, s: big * (k === 'sunburst' ? 1.5 : 1) }); break;
      case 'volley': case 'meteor': b.F.forEach(function (f) { if (f.alive) { var r = foeXY(b, f); addFx({ k: 'fall', x: r.x, y: r.y - 16, t: 0, dur: 0.55, c: col, s: big, star: k === 'meteor' }); } }); break;
      case 'pin': q = front(); if (q) addFx({ k: 'arrow', x: p.x + 10, y: p.y - 20, x2: q.x, y2: q.y - 18, t: 0, dur: 0.25 }); break;
      case 'quake': onFoes('ring', { flat: 1, y0: 0 }); break;
      case 'tide': case 'riptide': onFoes('wave'); break;
      default: onFoes('ring');
    }
  }
  function addFx(o) { fx.push(o); if (fx.length > 120) fx.shift(); if (!reduce && can3() && lastB) spark3(o); }
  // the same moments also throw light and sparks into the 3D world
  function spark3(o) {
    var E = root.IA3, foot = GY + 6, h = Math.max(4, foot - o.y);
    if (o.k === 'impact') { var c = NUM_COLORS[o.kind] || '#fff3e7'; E.burst(o.x, foot, h, o.kind === 'crit' ? 14 : 7, c, o.kind === 'crit' ? 4.5 : 3, .1); }
    else if (o.k === 'puff') E.burst(o.x, foot, 12, 2, '#fff0dc', 1.6, .28 * (o.r || 1), { kind: 11, g: -1, add: 0 });
    else if (o.k === 'coinFly') E.burst(o.x, foot, 22, 2, '#ffd54a', 3, .1);
    else if (o.k === 'ring' && o.flat) { E.ring(o.x, foot, 46 * (o.s || 1), '#ffd2a0'); }
  }
  // everyone just grew: a ring runs out under each friend and light climbs past them, one after the other
  function grow(big) {
    var b = lastB; if (!b || !b.H) return;
    b.H.forEach(function (h, i) { if (!h.alive) return; defer(i * .07, function () {
      if (lastB !== b) return; var p = heroPos(i), an = anim.h[i] || (anim.h[i] = {}); if (!reduce) { an.hop = .5;
      if (an.px != null) p.x = an.px; }
      addFx({ k: 'rise', text: '▲', x: p.x, y: p.y - 34, t: 0, dur: .8, c: 'rgba(255,226,128,', s: big ? 1.7 : 1.3 });
      if (reduce || !can3()) { addFx({ k: 'ring', flat: 1, x: p.x, y: p.y - 14, t: 0, dur: .6, c: 'rgba(255,226,128,', s: 1 }); return; }
      var E = root.IA3; E.grow(function () { return lastB === b ? { x: an.px != null ? an.px : p.x, y: p.y } : null; }, big); E.ring(p.x, p.y, big ? 44 : 30, '#ffe08a');
      [-15, -6, 6, 15].forEach(function (dx, k) { E.burst(p.x + dx, p.y + 5, 6, big ? 5 : 3, k % 2 ? '#ffd35c' : '#fff4c4', .7, .11, { up: 5.2, g: 4, kind: k % 2 ? 6 : 0 }); });
    }); });
  }
  var NUM_MAX = 8, NUM_COLORS = { hit: '#fff3e7', crit: '#ffd569', magic: '#d9c3ff', incoming: '#ffad9c', heal: '#a4f2b0', ward: '#b7e9ff' };
  var visibleNumbers = [], labelAreas = [], actorAreas = [];
  function hitAmount(b, kind, target, value, x, y) {
    if (!(value > 0) || !isFinite(value)) return false;
    var count = 0, oldest = -1;
    for (var i = fx.length - 1; i >= 0; i--) {
      var old = fx[i]; if (old.k !== 'num') continue;
      count++; oldest = i;
      if (old.b === b && old.wave === b.wave && old.target === target && old.kind === kind && old.t <= .18 && isFinite(old.value + value)) {
        old.value += value; old.hits++; old.text = hitText(old); return false;
      }
    }
    if (count >= NUM_MAX) fx.splice(oldest, 1);
    var e = { k: 'num', kind: kind, b: b, wave: b.wave, target: target, x: x, y: y, t: 0, dur: .64, value: value, hits: 1 };
    e.text = hitText(e); addFx(e); return true;
  }
  function hitText(e) {
    var marker = e.kind === 'heal' ? '+' : e.kind === 'incoming' ? '−' : e.kind === 'magic' ? '◇' : '';
    return marker + L.combatFmt(e.value) + (e.kind === 'crit' ? '!' : '');
  }
  function impact(kind, x, y) { if (!reduce) addFx({ k: 'impact', kind: kind, x: x, y: y, t: 0, dur: kind === 'crit' ? .28 : .22 }); }
  function drawImpact(g, e, q) {
    if (root.IACFX && root.IACFX.paint(g,e,q,reduce)) return;
    var x = e.x, y = e.y, kind = e.kind, spread = 6 + 11 * q, j;
    g.globalAlpha = (1 - q) * .88; g.strokeStyle = NUM_COLORS[kind]; g.lineWidth = 2;
    g.beginPath();
    if (kind === 'crit') {
      for (j = 0; j < 6; j++) {
        var a = j * Math.PI / 3, cx0 = Math.cos(a), sy0 = Math.sin(a);
        g.moveTo(x + cx0 * spread * .55, y + sy0 * spread * .55); g.lineTo(x + cx0 * spread, y + sy0 * spread);
      }
    } else if (kind === 'magic') {
      g.ellipse(x, y, spread * 1.2, spread * .64, -.4, 0, Math.PI * 2);
      g.moveTo(x, y - spread); g.lineTo(x + spread * .45, y); g.lineTo(x, y + spread); g.lineTo(x - spread * .45, y); g.closePath();
    } else if (kind === 'heal') {
      g.moveTo(x - spread * .55, y); g.lineTo(x + spread * .55, y); g.moveTo(x, y - spread * .55); g.lineTo(x, y + spread * .55);
    } else if (kind === 'ward') {
      g.moveTo(x - spread, y - spread * .55); g.lineTo(x + spread, y - spread * .55); g.lineTo(x + spread * .55, y + spread * .45);
      g.lineTo(x, y + spread); g.lineTo(x - spread * .55, y + spread * .45); g.closePath();
    } else {
      g.moveTo(x - spread * .65, y + spread * .28); g.lineTo(x - spread * .12, y); g.moveTo(x + spread * .32, y - 2); g.lineTo(x + spread * .85, y - spread * .42);
    }
    g.stroke(); g.globalAlpha = 1;
  }
  function drawFloatLabel(g, e, q) {
    g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var w = Math.min(W - 12, Math.ceil(g.measureText(e.text).width) + 6), x = Math.max(6 + w / 2, Math.min(W - 6 - w / 2, e.x));
    var y = GY + 45, area = null;
    for(var li=0;li<4&&!area;li++){var ly=[GY+45,62,82,102][li], trial={x:x-w/2,y:ly-14,w:w,h:17};
      if(!(cutin&&intersects(trial,{x:0,y:bannerY(lastB&&lastB.bossFloor),w:174,h:28}))&&!(intro&&intersects(trial,{x:94,y:56,w:172,h:38}))&&!actorAreas.some(function(a){return intersects(trial,a);})&&!labelAreas.some(function(a){return intersects(trial,a);})) {area=trial;y=ly;}
    }
    if(!area)return;
    g.globalAlpha = reduce ? 1 : Math.min(1, (1 - q) * 3); g.lineWidth = 3; g.strokeStyle = e.c ? shade(e.c, -0.55) : 'rgba(0,0,0,0.45)';
    g.strokeText(e.text, x, y, w - 4); g.fillStyle = '#ffe9a8'; g.fillText(e.text, x, y, w - 4); g.globalAlpha = 1;
    labelAreas.push(area);
  }
  function intersects(a, b) { return a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x && a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y; }
  // Prioritize fresh numbers and fit each clear of occupied labels, scene banners and edges.
  function damageNumbers(g, b) {
    var placed = visibleNumbers; placed.length = 0;
    var minY = 50 - Math.max(0, Math.min(40, TOP - 12)), maxY = BH - 5;   // a taller picture has more sky to put them in
    // a skill's name and a boss's name take their own place, not the whole sky: the numbers beside them stay up there
    var taken = []; if (cutin) taken.push({ x: 0, y: bannerY(b.bossFloor), w: 174, h: 28 }); if (intro) taken.push({ x: 94, y: 56, w: 172, h: 44 });
    var offsets = [0, -13, -26, -39, -52, -65, -78, -91, -104, -117, 13, 26];
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var i = fx.length - 1; i >= 0; i--) {
      var e = fx[i]; if (e.k !== 'num' || e.b !== b || e.wave !== b.wave) continue;
      var size = e.kind === 'crit' ? 16 : 14, w, h = size + 4;
      g.font = 'bold ' + size + 'px sans-serif'; w = Math.ceil(g.measureText(e.text).width) + 10;
      var x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, e.x));
      var q = e.t / e.dur, rise = reduce ? 0 : 7 * ease(Math.min(1, q)), box = null;
      var xs=[x, Math.max(w/2+8,x-62), Math.min(W-w/2-8,x+62),W/2];
      // A number starts just over the one it belongs to and drifts up a little. When that place is taken it looks higher,
      // then to the sides, and last to the ground line under everyone. The place it found first is kept, so it never hops.
      var spots = xs.length * offsets.length + xs.length * 3, n0 = e.spot || 0;
      for (var si = 0; si < spots && !box; si++) {
        var sp = (n0 + si) % spots, low = sp - xs.length * offsets.length, xi = low < 0 ? Math.floor(sp / offsets.length) : low % xs.length;
        x=xs[xi];
        var y = low < 0 ? e.y - rise + offsets[sp % offsets.length] : GY + 33 + [0, 19, -19][Math.floor(low / xs.length)];
        y = Math.max(minY + h / 2, Math.min(maxY - h / 2, y));
        var rect = { x: x - w / 2, y: y - h / 2, w: w, h: h, text: e.text, value: e.value, hits: e.hits, kind: e.kind };
        if (!taken.some(function (p) { return intersects(rect, p); }) && !placed.some(function (p) { return intersects(rect, p); }) && !labelAreas.some(function (p) { return intersects(rect, p); }) && !actorAreas.some(function(p){return intersects(rect,p);})) { box = rect; e.spot = sp; }
      }
      if (!box) continue;
      placed.push(box); g.globalAlpha = reduce || q < .74 ? 1 : (1 - q) / .26;
      if(root.IACFX) root.IACFX.number(g,box,e,x);
      else { roundRect(g, box.x, box.y, w, h, Math.round(h / 2), 'rgba(24,19,28,.91)');
        g.fillStyle = NUM_COLORS[e.kind]; g.fillText(e.text, x, box.y + h / 2 + .5); }
    }
    g.restore();
  }
  // a hit lands when the blade, arrow or spell arrives, not when the swing starts
  function defer(sec, fn) { if (reduce || !(sec > 0) || later.length >= 96) fn(); else later.push({ t: sec, fn: fn }); }
  function foeHit(b, e) {
    var f = b.F[e.i]; if (!f) return;
    var p = foeXY(b, f), fa = anim.f[e.i] = anim.f[e.i] || {};
    fa.flash = reduce ? 0 : .07; fa.kb = reduce ? 0 : (e.crit ? .2 : .13);
    var src = b.H[e.from], kind = e.crit ? 'crit' : (src && src.role === 'mage' ? 'magic' : 'hit');
    if (!hitAmount(b, kind, e.i, e.v, p.x, p.y - (f.boss ? 63 : 42))) return;
    var y = p.y - (f.boss ? 31 : 18);
    if (src && !src.ranged) addFx({ k: 'slash', x: p.x - 4, y: y, t: 0, dur: .18, s: (f.boss ? 1.5 : 1) * (e.crit ? 1.25 : 1), c: NUM_COLORS[kind] });
    impact(kind, p.x, y);
  }
  function onEvents(G, evs) {
    var b = G.b; if (!b) return;
    evs.forEach(function (e) {
      var p;
      if (e.b && e.b !== b) return;
      if (root.IAMX) root.IAMX.on(b, e, mxApi());
      if (e.k === 'hit') {
        if (e.side === 'f') {
          var fa = e.from != null && anim.h[e.from], wait = fa && fa.hitWait > 0 ? fa.hitWait : 0;
          defer(wait, function () { foeHit(b, e); });
        } else {
          var fa2 = anim.f[e.from], wait2 = fa2 && fa2.hitWait > 0 ? fa2.hitWait : 0;
          defer(wait2, function () {
            p = heroPos(e.i); var ha = anim.h[e.i] = anim.h[e.i] || {}; ha.flash = reduce ? 0 : .07; ha.kb = reduce ? 0 : .14;
            if (hitAmount(b, 'incoming', e.i, e.v, p.x, p.y - 44) && !reduce) addFx({ k: 'claw', x: p.x + 4, y: p.y - 22, t: 0, dur: .2 });
          });
        }
      } else if (e.k === 'heal') { p = heroPos(e.i); if (hitAmount(b, 'heal', e.i, e.v, p.x, p.y - 49)) impact('heal', p.x, p.y - 24); }
      else if (e.k === 'act') {
        if (e.side === 'h') {
          var a = anim.h[e.i] = anim.h[e.i] || {};
          var hp = heroPos(e.i), H1 = b.H[e.i];
          if (e.kind === 'melee' && b.F[e.to]) {
            var tp0 = foeXY(b, b.F[e.to]), role = H1 && H1.role;
            if (role === 'warrior' && !reduce) { var dist = Math.max(0, tp0.x - 24 - hp.x), go = 0.12 + dist / 1400; a.dash = { t: 0, dur: go * 2 + 0.12, go: go, dist: dist }; a.hitWait = go; }
            else { a.lunge = 0.22; a.hitWait = 0.08; }
            a.swingT = a.dash ? 0 : .3; a.strike = a.dash ? null : { t: 0, duration: .30, contact: .08 };
          } else if (e.kind === 'melee') a.lunge = 0.22;
          else if (e.kind === 'shot' && b.F[e.to]) { var tp = foeXY(b, b.F[e.to]); addFx({ k: 'arrow', x: hp.x + 10, y: hp.y - 20, x2: tp.x, y2: tp.y - 18, t: 0, dur: 0.22 }); a.lunge = 0.12; a.hitWait = 0.2; a.pull = 0.18; }
          else if (e.kind === 'magic') { b.F.forEach(function (f) { if (f.alive) { var q = foeXY(b, f); addFx({ k: 'orb', x: hp.x + 10, y: hp.y - 40, x2: q.x, y2: q.y - 18, t: 0, dur: 0.26, c: H1 ? H1.id : null }); } }); a.lunge = 0.1; a.hitWait = 0.24; a.cast = 0.3; }
          else if (e.kind === 'heal' && b.H[e.to]) { var hq = heroPos(e.to); addFx({ k: 'orb', x: hp.x + 10, y: hp.y - 40, x2: hq.x, y2: hq.y - 24, t: 0, dur: 0.3, heal: 1 }); a.cast = 0.3; }
        } else { var fa3 = anim.f[e.i] = anim.f[e.i] || {}; fa3.lunge = 0.26; fa3.hitWait = 0.1; fa3.strike = { t: 0, duration: .26, contact: .1 }; }
      } else if (e.k === 'skill') {
        p = heroPos(e.i); var HH = e.id && root.IA.HERO[e.id];
        var sigText = HH && HH.sig ? L.sigName(HH, e.r) : L.skillName(e.role);
        if (HH && HH.mix) cutin = { t: 0, dur: 1.15, id: e.id, text: sigText, c: HH.c[1], c2: HH.c[0], h: b.H[e.i], grand: true };
        else if (HH && HH.sig && !cutin) cutin = { t: 0, dur: .68, id: e.id, text: sigText, c: HH.c[1], h: b.H[e.i] };
        else addFx({ k: 'label', x: p.x, y: p.y - 66, t: 0, dur: .72, text: sigText, c: HH ? HH.c[1] : null });
        (anim.h[e.i] = anim.h[e.i] || {}).cast = 0.45;
        if (e.sig === 'bulwark' || e.sig === 'mirror' || e.sig === 'anchor') impact('ward', p.x, p.y - 24);
        if (HH && HH.mix) { /* mix-fx.js paints these */ } else if (HH && HH.sig) sigFx(b, e, p, HH); else if (e.role === 'healer') b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y - 16, t: 0, dur: 0.6, c: 'rgba(160,255,180,' }); } });
      } else if (e.k === 'slam') { b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y, t: 0, dur: 0.6, c: 'rgba(255,120,100,', flat: 1 }); } }); }
      else if (e.k === 'kill') {
        var ff = b.F[e.i], ka = anim.h[e.from] ? anim.h[e.from].hitWait || 0 : 0;
        defer(ka, function () {
          if (ff) { p = foeXY(b, ff); for (var pi = 0; pi < 7; pi++) addFx({ k: 'puff', x: p.x, y: p.y - (ff.boss ? 26 : 14), a: pi / 7 * Math.PI * 2, r: ff.boss ? 2 : 1, t: 0, dur: 0.5 });
            if (ff.golden) { addFx({ k: 'label', x: p.x, y: p.y - 60, t: 0, dur: 1.3, text: L.t('r.golden') }); addFx({ k: 'ring', x: p.x, y: p.y - 16, t: 0, dur: 0.7, c: 'rgba(255,214,90,' }); }
            var nC = ff.boss ? 6 : ff.golden ? 12 : 2; for (var ci = 0; ci < nC; ci++) addFx({ k: 'coinFly', x: p.x + (ci - nC / 2) * 6, y: p.y - 20, t: -ci * 0.05, dur: 0.75 }); }
          (anim.f[e.i] = anim.f[e.i] || {}).die = 0;
        });
      }
      else if (e.k === 'drillCue' && !reduce) { p = heroPos(e.i); impact('ward', p.x, p.y - 24); addFx({ k:'ring',x:p.x,y:p.y-18,t:0,dur:.35,c:'rgba(255,202,106,' }); }
      else if (e.k === 'revive') { p = heroPos(e.i); addFx({ k: 'label', x: p.x, y: p.y - 64, t: 0, dur: 1.2, text: L.t('r.revive') }); addFx({ k: 'ring', x: p.x, y: p.y - 18, t: 0, dur: 0.8, c: 'rgba(200,230,255,' }); }
      else if (e.k === 'floorClear') { if (e.loot && e.loot.length) chest = { t: 0, loot: e.loot }; if (b.bossFloor) banner = { t: 0, dur: 1.6, text: L.t('r.bossDown') }; b.H.forEach(function (h, i) { if (h.alive) (anim.h[i] = anim.h[i] || {}).hop = 0.5 + i * 0.06; }); }
      else if (e.k === 'wave' && e.boss) { var bf = null; b.F.forEach(function (x) { if (x.boss) bf = x; }); intro = { t: 0, dur: 2.2, name: bf ? L.nm(D.MOBS[bf.mob]) : '' }; }
      else if (e.k === 'waveClear') { b.H.forEach(function (h, i) { if (h.alive) (anim.h[i] = anim.h[i] || {}).hop = 0.45 + i * 0.05; }); }
      else if (e.k === 'wipe') { banner = { t: 0, dur: 1.8, text: L.t('r.wipe') }; }
    });
  }

  // ---------------------------------------------------------------- frame
  function frame(G, dt, realDt) {
    if (!cx || !G || !G.b) return;
    var b = G.b, g = cx, effectsDt = realDt == null ? dt : realDt; clock += dt;
    if (b !== lastB || b.wave !== lastWave) { if (b !== lastB) { anim.h = {}; chest = null; later = []; enterT = b.wave === 0 ? 0.85 : 0; intro = null; } anim.f = {}; lastB = b; lastWave = b.wave; }
    for (var li = later.length - 1; li >= 0; li--) { later[li].t -= dt; if (later[li].t <= 0) { var fnL = later[li].fn; later.splice(li, 1); fnL(); } }
    if (enterT > 0) enterT = Math.max(0, enterT - dt);
    var night = !!(G.d && root.IA.isNight && b.mode === 'farm' && root.IA.isNight(G.d, b.place));
    sizeAcc += dt; if (sizeAcc > 0.5) { sizeAcc = 0; if (cv && (+cv.clientWidth !== cssW || +cv.clientHeight !== cssH)) resize(); }
    live3 = can3() ? 1 : false; if (live3) root.IA3.begin(cv, b.place.region.id, night, W, BH, TOP, H, dt); else if (cv.style.position) { cv.style.position = cv.style.background = ''; }
    var img = live3 ? null : scenery(b.place.region, night, false);
    g.save();
    var travel = !reduce && b.phase==='enter' ? 1-ease(Math.min(1,b.pt/.9)) : 0;
    if (live3) g.clearRect(0, 0, W, H); else if (img) g.drawImage(img, -travel*2, 0, W+2, H); else { g.fillStyle = b.place.region.sky[1]; g.fillRect(0, 0, W, H); }
    if (TOP > 0) g.translate(0, TOP);
    if (b.season && !live3) seasonLayer(g, b.season, dt);
    // Warm practical light lives behind the party and underneath combat indicators.
    if (!reduce) for (var aj=0;aj<4;aj++){var age=(clock*.19+aj*.24)%1;circle(g,17+Math.sin(age*4+aj)*5,GY-12-age*19,.65,'rgba(253,212,130,'+(0.54*(1-age))+')');}
    if (!live3) { g.save();g.translate(17,GY+1);
    g.fillStyle='rgba(28,22,22,.28)';g.beginPath();g.ellipse(1,1,8,2.5,0,0,Math.PI*2);g.fill();
    root.IAFigures.prop(g,'lantern',{yaw:.49,high:detailMesh(),govern:true});g.restore(); }
    if(travel>0&&!live3){g.fillStyle='rgba(35,41,38,.72)';for(var pi=0;pi<4;pi++){var px=pi*117-24-travel*12;g.beginPath();g.ellipse(px,GY+28+(pi%2)*4,14,4,0,0,Math.PI*2);g.fill();}}
    if(arrival) arrival.left=Math.max(0,arrival.left-effectsDt);
    actorAreas.length=0;
    if (root.IAMX) root.IAMX.back(g, b, mxApi(), dt);
    // Heroes and their HUD share a painted anchor; depth is only presentation.
    var heroMarkers = [];
    b.H.forEach(function (h, i) {
      var a = anim.h[i] || (anim.h[i] = {}), p = heroPos(i), bob = reduce ? 0 : Math.sin(clock * 2.4 + i) * 1.2, dx = 0, dy = 0, pose = {};
      if (a.lunge > 0) { if (!reduce) dx = Math.sin((1 - a.lunge / 0.22) * Math.PI) * 9; a.lunge -= dt; }
      if (a.hitWait > 0) a.hitWait -= dt;
      // the run-up: out to the foe, a strike, and back to the line
      if (a.dash) {
        var ds = a.dash; ds.t += dt; var gT = ds.go, sT = 0.12;
        if (ds.t < gT) { var approach = ds.t / gT; dx = ease(approach) * ds.dist; pose.walk = ds.t * 30;
          pose.lean = .12; pose.swing = -.65 * approach; pose.squash = .025 * Math.sin(approach * Math.PI); }
        else if (ds.t < gT + sT) { var contactQ = (ds.t - gT) / sT; dx = ds.dist + Math.sin(contactQ * Math.PI) * 2;
          pose.swing = .9 * Math.pow(1 - contactQ, 2); pose.lean = .10 * (1 - contactQ); pose.squash = -.045 * (1 - contactQ); }
        else if (ds.t < ds.dur) { var bk = (ds.t - gT - sT) / Math.max(0.01, ds.dur - gT - sT); dx = (1 - ease(bk)) * ds.dist; pose.walk = ds.t * 30; dy = -Math.sin(bk * Math.PI) * 4; }
        else a.dash = null;
      } else if (a.swingT > 0) { if (!reduce) pose.swing = -1.2 + 2 * (1 - a.swingT / 0.3); a.swingT -= dt; }
      if (a.strike) { var st = a.strike; st.t += dt;
        if (!a.dash && !reduce) { var sp = strikePose(st.t, st.duration, st.contact, 1); dx = sp.x; pose.lean = sp.lean; pose.swing = sp.swing; pose.squash = sp.squash; }
        if (st.t >= st.duration) a.strike = null;
      }
      if (a.pull > 0) { if (!reduce) { var bowQ = a.pull / .18; pose.lean = -.09 * bowQ; pose.squash = .035 * bowQ; pose.swing = -.28 * bowQ; } a.pull -= dt; }
      if (a.cast > 0) { if (!reduce) { var castQ = Math.sin(Math.min(1, a.cast / .45) * Math.PI); dy -= castQ * 3; pose.lean = -.045 * castQ; pose.squash = -.035 * castQ; } a.cast -= dt; }
      if (a.kb > 0) { if (!reduce) { var recoil = Math.max(0, a.kb / .14); dx -= 5 * recoil * recoil; pose.lean = -.08 * recoil; pose.squash = .045 * recoil; } a.kb -= dt; }
      if (a.hop > 0 && !reduce) { dy -= Math.abs(Math.sin(a.hop / 0.5 * Math.PI * 2)) * 7; a.hop -= dt; }
      // walking in at the start of a stage: from just inside the left edge, fading in, so nobody stands half outside the picture
      var inA = 1; if (enterT > 0) { var ek = enterT / 0.85; dx -= ease(ek) * Math.min(110 + i * 18, Math.max(0, p.x - 18)) * (reduce ? 0 : 1); inA = reduce ? 1 : Math.min(1, 1.25 - ek); pose.walk = clock * 14 + i; }
      if (p.x + dx < 18) dx = 18 - p.x;
      if (!h.alive) pose = {};
      var alpha = (h.alive ? 1 : 0.28) * inA;
      if (h.tauntT > 0 && h.alive) { g.strokeStyle = 'rgba(255,170,90,' + (0.45 + (reduce ? 0 : Math.sin(clock * 5) * 0.2)) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x + dx, p.y, 20, 6, 0, 0, Math.PI * 2); g.stroke(); }
      if (h.shieldT > 0) { g.strokeStyle = 'rgba(160,200,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x + dx, p.y - 22, 22, 0, Math.PI * 2); g.stroke(); }
      if (dx > 4 && pose.walk != null && !reduce && Math.random() < dt * 20) addFx({ k: 'dust', x: p.x + dx - 6, y: p.y, t: 0, dur: 0.4 });
      var vx = p.x + dx, vy = p.y + (h.alive ? bob + dy : 6); a.px = vx;
      if (h.alive && !reduce && dx > 0) {
        // A modest lane offset opens the silhouettes only where an actual painted ally is close.
        var depth = 0;
        heroMarkers.forEach(function (m) {
          var overlap = Math.max(0, 1 - Math.abs(vx - m.x) / 24) * Math.max(0, 1 - Math.abs(vy - m.y) / 39);
          var side = i % 2 ? 1 : -1;
          var step = side * 22 * overlap * Math.min(1, dx / 22);
          if (Math.abs(step) > Math.abs(depth)) depth = step;
        });
        vy += depth;
      }
      // the mirror blade's two other selves, stepping a little out of time with the real one
      if (h.cloneT > 0 && h.alive) for (var mc = 0; mc < 2; mc++) { var mo = mc ? -1 : 1; g.save(); drawHero(g, h, vx - 11 * mo + (reduce ? 0 : Math.sin(clock * 3 + mc * 2) * 2), vy - 5 + mc * 9, .46, heroK(b.H.length), pose, true); g.restore(); }
      if (live3) { pose.lift = h.alive ? Math.max(0, -dy) : 0; vy += h.alive ? Math.min(0, dy) - bob - dy : 0; pose.flash = a.flash > 0 ? .3 : 0; }
      var big = root.IAMX ? root.IAMX.scaleOf(h, i, dt, reduce) : 1;
      drawHero(g, h, vx, vy, alpha, big * heroK(b.H.length), pose, true);
      if (h.alive) {
        heroMarkers.push({ h:h, i:i, x:vx, y:vy, a:inA });
        actorAreas.push({ x:vx-32, y:vy-101*heroK(b.H.length)/HERO_K, w:64, h:107*heroK(b.H.length)/HERO_K });
      }
      if (a.flash > 0) { g.fillStyle = 'rgba(255,120,110,' + (a.flash / 0.12 * 0.45) + ')'; circle(g, vx, vy - 24, 14, null); a.flash -= dt; }
    });
    if (!reduce && (b.sureT > 0 || b.liftT > 0 || b.tideT > 0 || b.growT > 0)) b.H.forEach(function (h, i) {
      if (!h.alive) return; var q = heroPos(i), w = clock * 3 + i * 1.7;
      if (b.sureT > 0) { g.globalAlpha = 0.5 + Math.sin(w * 2) * 0.4; circle(g, q.x - 12 + Math.sin(w) * 4, q.y - 30 + Math.cos(w) * 6, 1.6, '#fff6a0'); g.globalAlpha = 1; }
      if (b.liftT > 0) { g.strokeStyle = 'rgba(220,240,255,0.5)'; g.lineWidth = 1; var lx = q.x - 18 + ((clock * 40 + i * 13) % 30); g.beginPath(); g.moveTo(lx, q.y - 10); g.lineTo(lx + 8, q.y - 10); g.stroke(); }
      if (b.growT > 0) { g.fillStyle = 'rgba(120,200,110,0.7)'; g.beginPath(); g.ellipse(q.x + Math.sin(w) * 8, q.y - 4 - ((clock * 10 + i * 5) % 14), 2, 3.5, w, 0, Math.PI * 2); g.fill(); }
      if (b.tideT > 0 && i === 0) { g.globalAlpha = 0.6; circle(g, 240 + Math.sin(w) * 30, GY - 40 - ((clock * 15) % 30), 2.2, '#ffd54a'); g.globalAlpha = 1; }
    });
    if (b.songT > 0 && !reduce) { for (var n = 0; n < 3; n++) { var nx = 40 + ((clock * 30 + n * 40) % 120), ny = GY - 70 - Math.sin(clock * 3 + n) * 6; g.fillStyle = 'rgba(255,220,120,0.8)'; g.font = '12px sans-serif'; g.fillText('♪', nx, ny); } }
    // foes
    b.F.forEach(function (f, i) {
      var a = anim.f[i] || (anim.f[i] = {}), p = foeXY(b, f), dx = 0, al = p.a == null ? 1 : p.a;
      if (!f.alive) { a.die = (a.die || 0) + dt; al = Math.max(0, 1 - a.die / 0.5); if (al <= 0) return; }
      if (a.lunge > 0) a.lunge -= dt;
      if (a.strike) { var fs = a.strike; fs.t += dt; if (!reduce) dx = strikePose(fs.t, fs.duration, fs.contact, -1).x;
        if (fs.t >= fs.duration) a.strike = null; }
      if (a.hitWait > 0) a.hitWait -= dt;
      var sq = 0, dyF = 0;
      if (a.kb > 0) { var kq = a.kb / 0.28; dx += Math.sin(kq * Math.PI) * 7; sq = reduce ? 0 : kq; a.kb -= dt; }
      if (f.boss && intro && intro.t < 0.7 && !reduce) { var iq = intro.t / 0.7; dyF = -(1 - iq * iq) * 140; al = Math.min(al, 0.3 + iq); }
      if (f.boss && intro && !intro.landed && intro.t >= 0.7) { intro.landed = true; addFx({ k: 'ring', x: p.x, y: p.y - 6, t: 0, dur: 0.7, c: 'rgba(230,210,180,', flat: 1, s: 2.2 }); for (var dj = 0; dj < 8; dj++) addFx({ k: 'puff', x: p.x, y: p.y - 4, a: Math.PI + dj / 7 * Math.PI, r: 1.6, t: 0, dur: 0.6 }); }
      if(f.alive&&!live3){g.fillStyle=f.slot%2?'rgba(255,200,114,.20)':'rgba(7,14,29,.45)';g.beginPath();g.ellipse(p.x,p.y+3,f.boss?35:18,4.5,0,0,Math.PI*2);g.fill();}
      var vx = p.x + dx, vy = p.y + dyF + (f.alive ? 0 : a.die * 10);
      if (live3) { f.up3 = -dyF; f.flash3 = a.flash > 0 ? .34 : 0; }
      drawFoe(g, f, vx, vy, al, false, sq, false, true); if (live3) { delete f.up3; delete f.flash3; }
      if(f.alive) actorAreas.push({x:p.x+dx-(f.boss?43:30),y:p.y+(dyF||0)-(f.boss?105:76),w:f.boss?86:60,h:f.boss?116:88});
      if (a.flash > 0) { if(!reduce){g.strokeStyle='rgba(255,238,186,'+Math.min(.8,a.flash/.12)+')';g.lineWidth=1.8;g.beginPath();g.arc(p.x+dx-8,p.y-22,7,-.9,.9);g.stroke();} a.flash-=dt; }
      if (f.alive && f.exposeT > 0) { g.strokeStyle = '#b9e8ff'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y - 18 * (f.boss ? 1.9 : 1), f.boss ? 34 : 21, 0, Math.PI * 2); g.stroke(); }
      if (f.alive && f.markT > 0) { g.fillStyle = 'rgba(255,140,200,' + (0.18 + (reduce ? 0 : Math.sin(clock * 4) * 0.08)) + ')'; circle(g, p.x, p.y - 18 * (f.boss ? 1.9 : 1), f.boss ? 30 : 17, null); }
      if (f.alive && f.stunT > 0) { g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8f0ff'; g.fillText('z z', p.x + (reduce ? 0 : Math.sin(clock * 3) * 3), p.y - (f.boss ? 92 : 58)); }
      if (f.alive && al > 0.6 && !f.boss) hpBar(g, vx, vy - 58 * foeK(b.F.length) / FOE_K, 36, f.hp, f.max, '#e88a6a');
    });
    if (root.IAMX) root.IAMX.front(g, b, mxApi(), dt);
    // Markers are painted above both teams, never behind a crossing sprite.
    heroMarkers.forEach(function (m) {
      var h = m.h, vx = m.x, vy = m.y, up = 83 - 83 * heroK(b.H.length) / HERO_K;
      g.save(); g.globalAlpha = .95 * m.a;
      hpBar(g, vx, vy - 83 + up, 34, h.hp, h.max, h.hp / h.max > .35 ? '#6fd17a' : '#f0a24a');
      if (h.st) starTag(g, vx, vy - 90 + up, h.st);
      var cdk = 1 - Math.max(0, h.cd) / h.cdMax;
      g.fillStyle = 'rgba(255,220,120,.9)'; g.fillRect(vx - 17, vy - 77 + up, 34 * cdk, 1.8);
      if (arrival && arrival.left > 0 && arrival.id === h.id) { g.strokeStyle='#ffe3a5';g.lineWidth=2;g.beginPath();g.ellipse(vx,vy+2,22,5,0,0,Math.PI*2);g.stroke();g.font='bold 9px sans-serif';g.textAlign='center';g.fillStyle='#fff0c1';g.fillText(String(m.i+1),vx,vy+14); }
      g.restore();
    });
    // chest
    if (chest && (b.phase === 'chest' || chest.t < 1.4)) {
      chest.t += dt; var k = Math.min(1, chest.t / 0.4), cxp = 235, cyp = GY - 4;
      var step3 = reduce ? 7 : Math.round(Math.max(0, Math.min(1, (chest.t - .28) / .47)) * 8);
      if (live3) { root.IA3.prop('chest', cxp, cyp + 4, 1.15, { step: step3, yaw: -.47, alpha: reduce ? 1 : Math.min(1, k * 1.5) }); if (step3 > 4) root.IA3.glow(cxp, cyp + 4, 16, 34, '#ffd86b', .7); }
      else { g.save();g.globalAlpha=reduce?1:Math.min(1,k*1.5);g.translate(cxp,cyp);
      g.fillStyle='rgba(25,19,23,.28)';g.beginPath();g.ellipse(2,1,15,3.4,0,0,Math.PI*2);g.fill();
      root.IAFigures.prop(g,'chest',{step:reduce?7:Math.round(Math.max(0,Math.min(1,(chest.t-.28)/.47))*8),yaw:-.47,high:detailMesh(),govern:true});g.restore(); }
      if (chest.loot && chest.loot.length && chest.t > 0.4) chest.loot.forEach(function (it, j) { g.globalAlpha = Math.min(1, (chest.t - 0.4) * 3); star(g, cxp - 10 + j * 20, cyp - 34 - Math.min(10, (chest.t - 0.4) * 30), 6, D.RARITY[it.r].c); g.globalAlpha = 1; });
    } else if (chest && b.phase !== 'chest') chest = null;
    // effects
    labelAreas.length = 0;
    if (root.IACFX) root.IACFX.begin();
    for (var j = fx.length - 1; j >= 0; j--) {
      var e = fx[j]; e.t += e.k === 'num' || e.k === 'impact' ? effectsDt : dt; var q = e.t / e.dur; if (q >= 1) { fx.splice(j, 1); continue; }
      if (e.k === 'num') continue;
      // Existing events/timing/amounts remain authoritative; this only replaces
      // their brushwork. Orb's existing terminal sparkle still runs below.
      if (e.k !== 'impact' && e.k !== 'orb' && root.IACFX && root.IACFX.paint(g,e,q,reduce)) continue;
      if (e.k === 'impact') { if (!reduce) drawImpact(g, e, q); }
      else if (e.k === 'arrow') { var ax = e.x + (e.x2 - e.x) * q, ay = e.y + (e.y2 - e.y) * q - Math.sin(q * Math.PI) * 8; g.strokeStyle = '#f7ecd4'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax - 7, ay); g.lineTo(ax + 2, ay); g.stroke(); }
      else if (e.k === 'spark') { g.globalAlpha = 1 - q; star(g, e.x, e.y, 5 + q * 6, '#ffcf7a'); g.globalAlpha = 1; }
      else if (e.k === 'ring') { var rs = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2.5; g.beginPath(); if (e.flat) g.ellipse(e.x, e.y + 14, (10 + q * 16) * rs, (3 + q * 5) * rs, 0, 0, Math.PI * 2); else g.arc(e.x, e.y, (8 + q * 16) * rs, 0, Math.PI * 2); g.stroke(); }
      else if (e.k === 'dome') { var ds = e.s || 1; g.fillStyle = e.c + (1 - q) * 0.22 + ')'; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, (18 + q * 10) * ds, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else if (e.k === 'rise') { g.globalAlpha = 1 - q; g.font = 'bold ' + Math.round(12 * (e.s || 1)) + 'px sans-serif'; g.textAlign = 'center'; g.fillStyle = e.c + '1)'; g.fillText(e.text, e.x + Math.sin(q * 6) * 3, e.y - 10 - q * 20); g.globalAlpha = 1; }
      else if (e.k === 'burst') { var bs = (e.s || 1) * (10 + q * 18); g.strokeStyle = e.c + (1 - q) + ')'; g.lineWidth = 2.5; g.beginPath(); for (var bi = 0; bi < 8; bi++) { var ba = bi * Math.PI / 4; g.moveTo(e.x + Math.cos(ba) * bs * 0.4, e.y + Math.sin(ba) * bs * 0.4); g.lineTo(e.x + Math.cos(ba) * bs, e.y + Math.sin(ba) * bs); } g.stroke(); }
      else if (e.k === 'fall') { var fy = e.y - (1 - q) * 46; g.globalAlpha = Math.min(1, (1 - q) * 3); if (e.star) star(g, e.x + (1 - q) * 14, fy, 5 * (e.s || 1), '#ffe08a'); else { g.strokeStyle = e.c + '1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x + (1 - q) * 10, fy - 8); g.lineTo(e.x + (1 - q) * 10 - 3, fy); g.stroke(); } g.globalAlpha = 1; }
      else if (e.k === 'wave') { var ws = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.9 + ')'; g.lineWidth = 2.5; g.beginPath(); for (var wi = -14; wi <= 14; wi += 2) { var wx = e.x + wi * ws, wy = e.y + 10 - q * 8 + Math.sin(wi * 0.5 + q * 6) * 3; if (wi === -14) g.moveTo(wx, wy); else g.lineTo(wx, wy); } g.stroke(); }
      else if (e.k === 'glow') { g.fillStyle = e.c + (1 - q) * 0.35 + ')'; circle(g, e.x, e.y, 16, null); }
      else if (e.k === 'slash') { if (q < 0) continue; var sr = 16 * (e.s || 1); g.strokeStyle = e.c; g.globalAlpha = 1 - q; g.lineWidth = 3.5 * (1 - q) + 1; g.beginPath(); g.arc(e.x - 6, e.y + 4, sr, -1.6 + q * 1.2, -0.2 + q * 1.2); g.stroke(); g.globalAlpha = 1; }
      else if (e.k === 'claw') { g.strokeStyle = 'rgba(255,120,110,' + (1 - q) + ')'; g.lineWidth = 2; for (var cl = -1; cl <= 1; cl++) { g.beginPath(); g.moveTo(e.x + 6 + cl * 4, e.y - 8); g.lineTo(e.x - 4 + cl * 4, e.y + 6); g.stroke(); } }
      else if (e.k === 'orb') { if (root.IACFX) { root.IACFX.paint(g,e,q,reduce); } else { var ox = e.x + (e.x2 - e.x) * q, oy = e.y + (e.y2 - e.y) * q - Math.sin(q * Math.PI) * 12; var oc = e.heal ? '#9cf0a8' : '#ffcf7a'; g.globalAlpha = 0.35; circle(g, ox - (e.x2 - e.x) * 0.06, oy - (e.y2 - e.y) * 0.06, 3, oc); g.globalAlpha = 1; circle(g, ox, oy, 4, oc); circle(g, ox, oy, 1.8, '#ffffff'); } if (q > 0.9 && !e.done) { e.done = 1; addFx({ k: e.heal ? 'glow' : 'spark', x: e.x2, y: e.y2, t: 0, dur: 0.35, c: 'rgba(160,255,180,' }); } }
      else if (e.k === 'puff') { var pr = (6 + q * 16) * (e.r || 1); g.globalAlpha = (1 - q) * 0.7; circle(g, e.x + Math.cos(e.a) * pr, e.y + Math.sin(e.a) * pr * 0.6, (3.5 - q * 2) * (e.r || 1), '#f4ece0'); g.globalAlpha = 1; }
      else if (e.k === 'dust') { g.globalAlpha = (1 - q) * 0.5; circle(g, e.x - q * 6, e.y - 2 - q * 4, 2 + q * 2, '#e8dcc8'); g.globalAlpha = 1; }
      else if (e.k === 'coinFly') { if (q < 0) continue; var cq = ease(q), fx0 = e.x + (24 - e.x) * cq, fy0 = e.y + (14 - e.y) * cq - Math.sin(q * Math.PI) * 30; g.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1; circle(g, fx0, fy0, 3.6, '#ffd54a'); circle(g, fx0 - 1, fy0 - 1, 1.4, '#fff4c0'); g.globalAlpha = 1; }
      else if (e.k === 'coin') { g.globalAlpha = 1 - q; circle(g, e.x, e.y - q * 22, 4, '#ffd54a'); circle(g, e.x - 1, e.y - q * 22 - 1, 1.6, '#fff4c0'); g.globalAlpha = 1; }
      else if (e.k === 'label') drawFloatLabel(g, e, q);
    }
    damageNumbers(g, b);
    if (live3) { root.IA3.end(dt, b.season ? (D.SEASONS[lookKind || b.season.kind] || {}).fx : '', reduce); present3(g, cv); live3 = false; }
    overlays(g, b, dt);
    if (banner) {
      banner.t += dt; var bq = banner.t / banner.dur;
      if (bq >= 1) banner = null;
      else { g.globalAlpha = Math.min(1, (1 - bq) * 3, bq * 6); g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; var bw = Math.max(200, Math.min(W - 24, ((g.measureText(banner.text) || {}).width || 0) + 30)); roundRect(g, 180 - bw / 2, 18, bw, 28, 14, 'rgba(30,26,40,0.6)'); g.fillStyle = '#fff4d8'; g.fillText(banner.text, 180, 37, W - 44); g.globalAlpha = 1; }
    }
    g.restore();
  }
  // a skill's name slides in under the auto-advance button (44 px high at the top left of the picture), not behind it
  function bannerY(boss) { return Math.max(boss ? 44 : 22, cssW ? Math.ceil(56 * W / cssW) - TOP : 0); }
  // over the scene: wave pips in the corner of the picture (a tall picture has TOP units of sky over the scene), the boss's own health bar, the boss's arrival, and a skill banner
  function overlays(g, b, dt) {
    if (b.waves > 1) for (var w = 0; w < b.waves; w++) { var px = W - 14 - (b.waves - 1 - w) * 11; g.fillStyle = w < b.wave ? 'rgba(255,220,140,0.95)' : w === b.wave ? '#ffffff' : 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(px, 12 - TOP, w === b.wave ? 3.6 : 3, 0, Math.PI * 2); g.fill(); }
    var boss = null; b.F.forEach(function (f) { if (f.boss && f.alive) boss = f; });
    if (intro) {
      intro.t += dt; var iq = intro.t / intro.dur;
      if (iq >= 1) intro = null;
      else {
        var dim = Math.min(1, intro.t / 0.25, (1 - iq) * 3) * 0.32; g.fillStyle = 'rgba(16,10,24,' + dim + ')'; g.fillRect(0, -TOP, W, H);
        var sl = reduce ? 0 : Math.max(0, 1 - intro.t / 0.35) * 160, al = Math.min(1, (1 - iq) * 4);
        g.globalAlpha = al; roundRect(g, 96 + sl, 58, 168, 34, 10, 'rgba(120,34,40,0.88)'); roundRect(g, 96 + sl, 58, 168, 4, 2, '#ffd54a');
        g.textAlign = 'center'; g.fillStyle = '#ffd9a0'; g.font = 'bold 10px sans-serif'; g.fillText(L.t('r.boss'), 180 + sl, 72); g.fillStyle = '#fff4e0'; g.font = 'bold 14px sans-serif'; g.fillText(intro.name, 180 + sl, 87); g.globalAlpha = 1;
      }
    }
    if (boss) {
      var bw = 200, bx = (W - bw) / 2, by = 18, k = Math.max(0, boss.hp / boss.max);
      roundRect(g, bx - 2, by - 2, bw + 4, 11, 5, 'rgba(30,18,24,0.7)'); if (k > 0) roundRect(g, bx, by, Math.max(3, bw * k), 7, 4, '#e0645a'); roundRect(g, bx, by, Math.max(3, bw * k), 2.5, 2, 'rgba(255,255,255,0.35)');
      g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(30,18,12,0.8)'; var bn = L.nm(D.MOBS[boss.mob]); g.strokeText(bn, W / 2, by + 19); g.fillStyle = '#ffe9c8'; g.fillText(bn, W / 2, by + 19);
    }
    if (cutin) {
      cutin.t += dt; var cq = cutin.t / cutin.dur;
      if (cq >= 1) cutin = null;
      else if (cutin.grand) {
        // a fused companion's skill: a band across the whole picture, both friends' colours, the figure large on the left
        var gy0 = boss ? 40 : 18, gs = reduce ? 1 : cq < .16 ? ease(cq / .16) : cq > .84 ? 1 - ease((cq - .84) / .16) : 1, gh = 52 * gs, gm = gy0 + 26;
        g.save(); g.globalAlpha = .3 * gs; g.fillStyle = '#0c0a16'; g.fillRect(0, -TOP, W, H); g.globalAlpha = 1;
        var gb = g.createLinearGradient(0, 0, W, 0); gb.addColorStop(0, rgbaOf(cutin.c2) + '.96)'); gb.addColorStop(.55, rgbaOf(cutin.c) + '.92)'); gb.addColorStop(1, rgbaOf(cutin.c) + '0)');
        g.fillStyle = gb; g.fillRect(0, gm - gh / 2, W, gh); g.fillStyle = 'rgba(255,240,200,.85)'; g.fillRect(0, gm - gh / 2, W * gs, 2); g.fillRect(0, gm + gh / 2 - 2, W * gs, 2);
        g.beginPath(); g.rect(0, gm - gh / 2 - 14, W, gh + 14); g.clip(); drawHero(g, cutin.h || { id: cutin.id, role: root.IA.HERO[cutin.id].role, lv: 30 }, 96 + (reduce ? 0 : cq * 8), gm + 72, 1, 1.75, null, true);
        g.textAlign = 'left'; g.globalAlpha = gs; g.font = 'bold 11px sans-serif'; g.fillStyle = 'rgba(255,246,220,.9)'; g.fillText(L.nm(root.IA.HERO[cutin.id]), 146 - (reduce ? 0 : cq * 5), gm - 7);
        g.font = 'bold 19px sans-serif'; g.lineWidth = 4; g.strokeStyle = shade(cutin.c2, -.6); g.strokeText(cutin.text, 146 - (reduce ? 0 : cq * 5), gm + 13, 206); g.fillStyle = '#fffdf0'; g.fillText(cutin.text, 146 - (reduce ? 0 : cq * 5), gm + 13, 206);
        g.restore();
      }
      else {
        var cy0 = bannerY(boss), sx = reduce ? 0 : cq < 0.18 ? (1 - cq / 0.18) * -220 : cq > 0.82 ? (cq - 0.82) / 0.18 * 220 : 0;
        g.save(); g.globalAlpha = reduce ? Math.min(1, (1 - cq) * 4) : 1; g.translate(sx, 0);
        g.fillStyle = pale(cutin.c) ? '#4b4230' : rgbaOf(cutin.c) + '0.85)'; g.beginPath(); g.moveTo(0, cy0); g.lineTo(170, cy0); g.lineTo(156, cy0 + 26); g.lineTo(0, cy0 + 26); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, cy0, 170, 2);
        g.save(); g.beginPath(); g.rect(0, cy0, 44, 26); g.clip(); drawHero(g, cutin.h || { id: cutin.id, role: root.IA.HERO[cutin.id].role, lv: 1 }, 24, cy0 + 56, 1, 1.1, null, true); g.restore();
        g.font = 'bold 13px sans-serif'; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = pale(cutin.c) ? '#1d1811' : shade(cutin.c, -0.55); g.strokeText(cutin.text, 48, cy0 + 18); g.fillStyle = '#fff6dc'; g.fillText(cutin.text, 48, cy0 + 18);
        g.restore();
      }
    }
  }
  // the season's region: a soft tint and slow drifting petals, sun motes, leaves or snow (none when motion is reduced)
  var sfx = [], lookKind = null;
  function setSeasonLook(kind) { lookKind = D.SEASONS && D.SEASONS[kind] ? kind : null; }
  function seasonLayer(g, se, dt) {
    var kind = lookKind || se.kind, def = D.SEASONS[kind]; if (!def) return;
    g.fillStyle = def.tint; g.fillRect(0, -TOP, W, GY + TOP);
    if (reduce) return;
    if (sfx.length < 18 && Math.random() < dt * 5) sfx.push({ x: Math.random() * W, y: -6 - TOP, t: 0, v: 14 + Math.random() * 14, w: Math.random() * 6 });
    for (var i = sfx.length - 1; i >= 0; i--) {
      var p = sfx[i]; p.t += dt; p.y += p.v * dt; var px = p.x + Math.sin(p.t * 1.6 + p.w) * 10;
      if (p.y > GY + 6) { sfx.splice(i, 1); continue; }
      if (def.fx === 'snow') circle(g, px, p.y, 1.8, 'rgba(255,255,255,0.85)');
      else if (def.fx === 'petal') { g.fillStyle = 'rgba(255,180,205,0.85)'; g.beginPath(); g.ellipse(px, p.y, 2.6, 1.4, p.t * 2, 0, Math.PI * 2); g.fill(); }
      else if (def.fx === 'leaf') { g.fillStyle = 'rgba(226,120,50,0.85)'; g.beginPath(); g.ellipse(px, p.y, 3, 1.6, p.t * 3, 0, Math.PI * 2); g.fill(); }
      else { g.globalAlpha = 0.5 + 0.4 * Math.sin(p.t * 4); circle(g, px, p.y * 0.6, 1.4, '#fff3b0'); g.globalAlpha = 1; }
    }
  }
  // the title screen: the party sits around a big campfire under the night sky, sparks drifting up
  var tcv = null, tcx = null, tstill = null, tspark = [], tclock = 0;
  function shape(g, ink, pts) {
    g.fillStyle = ink; g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fill();
  }
  function pine(g, x, y, h, ink) {
    g.fillStyle = ink; g.fillRect(x - h * .035, y - h * .64, h * .07, h * .64);
    for (var i = 0; i < 3; i++) {
      var a = y - h + h * .19 * i, w = h * (.145 + .059 * i);
      shape(g, ink, [x, a, x - w, a + h * .43, x - w * .4, a + h * .38,
        x, a + h * .45, x + w * .42, a + h * .39, x + w, a + h * .44]);
    }
  }
  function titleStage(g) {
    var r = mulberry(71), sky = g.createLinearGradient(0, 0, 0, 161);
    sky.addColorStop(0, '#111b30'); sky.addColorStop(.62, '#335562'); sky.addColorStop(1, '#af8675');
    g.fillStyle = sky; g.fillRect(0, 0, 320, 200);
    var moon = g.createRadialGradient(221, 49, 4, 221, 49, 69);
    moon.addColorStop(0, 'rgba(255,235,186,.32)'); moon.addColorStop(1, 'rgba(255,235,186,0)');
    g.fillStyle = moon; g.fillRect(148, 0, 145, 124);
    for (var i = 0; i < 48; i++) {
      var x = 14 + r() * 292, y = 6 + r() * 88, a = .18 + r() * .49, size = .38 + r() * .60;
      circle(g, x, y, size, 'rgba(252,240,205,' + a + ')');
    }
    circle(g, 221, 49, 19, '#fae6ab'); circle(g, 229, 43, 18, '#324b5c');
    shape(g, '#637680', [0,105,39,70,55,83,100,54,135,86,154,94,182,77,194,85,226,82,259,70,284,80,320,52,320,151,0,151]);
    shape(g, '#526b77', [0,105,39,70,47,91,55,83,100,54,98,78,135,86,154,94,189,92,226,82,215,112,275,89,320,52,320,146,0,146]);
    var haze = g.createLinearGradient(0, 92, 0, 142);
    haze.addColorStop(0,'rgba(232,192,153,0)'); haze.addColorStop(.65,'rgba(232,192,153,.30)'); haze.addColorStop(1,'rgba(232,192,153,0)');
    g.fillStyle = haze; g.fillRect(0, 91, 320, 54);
    for (i = 0; i < 29; i++) pine(g, i * 11 + r() * 6, 143 + r() * 7, 17 + r() * 30,'#3a555d');
    shape(g, '#263c46', [0,132,34,126,68,134,95,131,132,141,161,134,193,138,217,130,254,135,287,119,320,124,320,200,0,200]);
    for (i = 0; i < 25; i++) pine(g, i * 14, 153 + 5 * Math.sin(i * .4), 17 + r() * (i < 6 || i > 18 ? 42 : 19),'#213744');
    var earth = g.createLinearGradient(0, 137, 0, 200);
    earth.addColorStop(0,'#3b4a49'); earth.addColorStop(1,'#161f2b');
    g.fillStyle=earth; g.beginPath();g.moveTo(0,152);g.bezierCurveTo(69,141,126,143,160,147);g.bezierCurveTo(218,139,268,143,320,151);g.lineTo(320,200);g.lineTo(0,200);g.closePath();g.fill();
    shape(g, '#58504a', [137,153,182,153,204,164,257,200,63,200,99,178]);
    shape(g, '#68594f', [144,156,181,157,211,177,194,191,112,199,121,178]);
    for (i = 0; i < 110; i++) {
      x = r() * 320; y = 150 + r() * 50;
      g.fillStyle = i % 3 ? 'rgba(238,202,152,.13)' : 'rgba(16,26,28,.30)';
      g.fillRect(x, y, 1 + r() * 6, .65 + r() * .73);
    }
    // Lit canvas tent, tied ridge and rails. One warm pocket on each side frames the gathering.
    shape(g,'#242c34',[24,151,57,105,83,112,105,151]); shape(g,'#ad865f',[31,151,63,108,83,112,69,151]);
    shape(g,'#d1a674',[63,108,91,148,69,151]); shape(g,'#614d47',[57,117,67,149,42,151]);
    shape(g,'#f0bb78',[55,124,62,148,46,148]); shape(g,'#807168',[247,150,272,118,286,122,304,148]);
    shape(g,'#3f4b52',[265,150,272,118,286,122,304,148]); shape(g,'#a3785c',[272,124,282,148,267,149]);
    g.strokeStyle='#151f2b';g.lineWidth=.8;g.beginPath();g.moveTo(62,110);g.lineTo(15,157);g.moveTo(82,112);g.lineTo(110,155);g.moveTo(271,121);g.lineTo(238,154);g.stroke();
    var glow = g.createRadialGradient(159, 156, 4, 159, 156, 104);
    glow.addColorStop(0,'rgba(255,173,93,.62)');glow.addColorStop(.42,'rgba(246,162,87,.25)');glow.addColorStop(1,'rgba(232,153,78,0)');
    g.fillStyle=glow;g.fillRect(55,52,209,148);
    // A still foreground silhouette gives depth without camera movement or motion cost.
    pine(g, -6,181,121,'#152531');pine(g, 322,176,111,'#142432');
    shape(g,'#101d29',[0,178,12,174,20,182,33,179,47,189,73,200,0,200]);
    shape(g,'#101d29',[320,173,303,179,297,175,284,186,266,188,256,200,320,200]);

  }
  function title(canvas, dt, ids, look, lvOf) {   // look and lvOf: the camp page shows the camp as it has grown, with everybody as they are now
    if (!canvas || !canvas.getContext) return;
    if (canvas !== tcv) {
      tcv = canvas; tcx = canvas.getContext('2d'); var dpr = Math.min(3, root.devicePixelRatio || 1);
      canvas.width = 320 * dpr; canvas.height = 200 * dpr; if (tcx) tcx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var layer = can3() ? {} : root.document.createElement('canvas'); layer.width = canvas.width; layer.height = canvas.height;
      var lg = layer.getContext && layer.getContext('2d'); tstill = null;
      if (lg) { lg.setTransform(dpr, 0, 0, dpr, 0, 0); titleStage(lg); tstill = layer; }
    }
    var g = tcx; if (!g) return; tclock += dt; clock += dt;
    if (can3()) {
      // the picture is as sharp as the screen, and on a wide title it fills the whole window with the fire on the left
      var px = Math.min(2, root.devicePixelRatio || 1), W = canvas.clientWidth || 320, Hh = canvas.clientHeight || 200, bw = Math.round(W * px), bh = Math.round(Hh * px), u = 200 * W / Hh, full = W / Hh > 1.2 && W >= (root.innerWidth || 1e9) - 2, off = full ? u * .2 : 0, sh = (u - 320) / 2 - off;
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; tcv = canvas; } g.setTransform(bh / 200, 0, 0, bh / 200, 0, 0);
      g.clearRect(0, 0, u, 200); live3 = 2;
      root.IA3.title(canvas, dt, ids, function () { [[106, 174], [214, 174], [78, 167], [243, 166], [131, 189]].forEach(function (s, k) { var H0 = ids && root.IA.HERO[ids[k]]; if (H0) drawHero(g, { id: ids[k], role: H0.role, lv: lvOf ? lvOf(ids[k]) : 1 }, s[0] + sh + [-14, 14, -12, 12, 0][k], s[1] + 2, 1, 1.42, null, true); }); }, reduce, look, u, off); present3(g, canvas); live3 = false; return;
    }
    if (canvas.style.position) canvas.style.position = canvas.style.background = '';
    // a wide title without 3D: the camp stands further left too, or the words and the button cover one of the friends
    var vw = canvas.clientWidth || 320, vh = canvas.clientHeight || 200, aside = vw / vh > 1.2 && vw >= (root.innerWidth || 1e9) - 2 ? 40 : 0;
    if (tstill) g.drawImage(tstill, -aside, 0, 320 + aside, 200);
    else { g.fillStyle = '#213744'; g.fillRect(0, 0, 320, 200); }
    g.save(); g.translate(-aside, 0);
    g.save();g.translate(160,173);
    g.fillStyle='rgba(23,23,29,.35)';g.beginPath();g.ellipse(1,2,20,5.5,0,0,Math.PI*2);g.fill();
    root.IAFigures.prop(g,'campfire',{step:reduce?0:Math.floor(tclock*7)%4,yaw:.40,high:detailMesh(),govern:true});g.restore();
    if (reduce) tspark.length = 0;
    if (!reduce && tspark.length < 18 && Math.random() < dt * 6) tspark.push({ x: 160 + (Math.random() - 0.5) * 16, y: 140, t: 0, vx: (Math.random() - 0.5) * 10 });
    for (var j = tspark.length - 1; j >= 0; j--) { var sp = tspark[j]; sp.t += dt; if (sp.t > 1.6) { tspark.splice(j, 1); continue; } circle(g, sp.x + sp.vx * sp.t, sp.y - sp.t * 40, 1.4, 'rgba(255,210,120,' + (1 - sp.t / 1.6) + ')'); }
    var seats = [[115, 174], [203, 176], [90, 167], [229, 164], [135, 185]];
    (ids || []).slice(0, 5).forEach(function (id, k) {
      var H0 = root.IA.HERO[id]; if (!H0) return;
      var s = seats[k], bob = reduce ? 0 : Math.sin(tclock * 2.2 + k * 1.3) * 1.4;
      g.beginPath(); g.ellipse(s[0], s[1] + 1, 13, 3, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(20,23,25,.43)'; g.fill();
      g.save(); if (s[0] > 160) { g.translate(s[0] * 2, 0); g.scale(-1, 1); }
      drawHero(g, { id: id, role: H0.role, lv: 1 }, s[0], s[1] + bob, 1, 1.1, null, true);
      g.restore();
    });
    g.restore();
  }
  function mxApi() { return { GY: GY, TOP: TOP, reduce: reduce, heroPos: heroPos, foeXY: foeXY }; }
  function reset() { if (root.IAMX) root.IAMX.reset(); arrival = null; actorAreas = []; fx = []; visibleNumbers = []; labelAreas = []; sfx = []; anim = { h: {}, f: {} }; lastB = null; chest = null; banner = null; later = []; intro = null; cutin = null; enterT = 0; }

  root.IAR = { peek: function () { return { H: H, TOP: TOP, heroX: lastB && lastB.H ? lastB.H.map(function (h, i) { return heroPos(i).x; }) : [], arrival:arrival&&arrival.left>0?arrival.id:null, intro: !!intro, cutin: !!cutin, numbers: visibleNumbers.slice(), actors:actorAreas.slice(), labels: labelAreas.slice(), impacts: fx.filter(function (e) { return e.k === 'impact'; }).map(function (e) { return e.kind; }), kinds: fx.map(function (e) { return e.k; }), dash: Object.keys(anim.h).some(function (k) { return !!anim.h[k].dash; }) }; }, grow: grow, highlightHero:function(id){arrival={id:id,left:3};}, title: title, init: init, resize: resize, frame: frame, onEvents: onEvents, reset: reset, setReduce: setReduce, setSeasonLook: setSeasonLook, drawHero: drawHero, drawFoe: drawFoe, W: W, H: H };
})(this);
