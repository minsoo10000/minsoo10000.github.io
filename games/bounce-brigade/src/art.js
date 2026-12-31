/* 통통 원정대 — all pictures are drawn in code on a canvas: no image files.
 * Monsters breathe gently in place; nothing slides, zooms or shakes the screen. */
(function (root) {
  'use strict';
  var BALL_COL = { n: '#ffffff', fire: '#ff8a3d', ice: '#7fd3ff', thunder: '#ffe14d', split: '#b48cff', pierce: '#5ee0a0', heavy: '#9aa3ad' };
  var FOE_COL = { slime: '#7ccf6b', bat: '#9b7be0', beetle: '#3fb3a8', bomb: '#d9584a', golem: '#9a9a92', imp: '#f29a3a', crate: '#c99050' };
  var BOSS_COL = { meadow: '#5fbf55', cave: '#6a4fa0', snow: '#cfe6f5', castle: '#8f9bb0', desert: '#d9a54a', sea: '#e0789c', volcano: '#e0603c', stars: '#9a7be0' };
  var BOSS_SHAPE = { desert: 'cave', sea: 'cave', volcano: 'snow', stars: 'meadow' };

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); }
  function eyes(g, cx, cy, s, blink) {
    // inside the face: set wider they stood on the edge of the body like goggles
    g.fillStyle = '#fff'; circ(g, cx - s * 0.17, cy, s * 0.135); g.fill(); circ(g, cx + s * 0.17, cy, s * 0.135); g.fill();
    g.fillStyle = '#2a2a33';
    if (blink) { g.fillRect(cx - s * 0.27, cy - 1, s * 0.2, 2); g.fillRect(cx + s * 0.07, cy - 1, s * 0.2, 2); }
    else { circ(g, cx - s * 0.15, cy + s * 0.02, s * 0.075); g.fill(); circ(g, cx + s * 0.19, cy + s * 0.02, s * 0.075); g.fill(); }
  }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); }
    return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
  }

  // one monster or thing in a box (x, y, w, h). t = seconds, for breathing; fx = { flash, frozen }
  function foe(g, type, x, y, w, h, t, fx, world) {
    fx = fx || {};
    var cx = x + w / 2, cy = y + h / 2, s = Math.min(w, h), breathe = 1 + Math.sin((t || 0) * 2.2 + x * 0.05) * 0.025;
    var blink = !!t && (t * 0.7 + x * 0.013) % 4 < 0.08;   // a still picture has its eyes open
    g.save();
    if (type === 'boss') { bossArt(g, world, x, y, w, h, t, breathe, blink); }
    else if (type === 'slime' || type === 'imp') {
      var col = FOE_COL[type];
      var enamel=g.createLinearGradient(cx-s*.22,y+h*.18,cx+s*.3,y+h*.9);
      enamel.addColorStop(0,shade(col,.26));enamel.addColorStop(.47,col);enamel.addColorStop(1,shade(col,-.28));
      g.fillStyle = enamel;
      g.beginPath(); g.moveTo(x + s * 0.12, y + h * 0.86);
      g.quadraticCurveTo(x + s * 0.1, y + h * (0.22 + (1 - breathe) * 2), cx, y + h * 0.18 / breathe);
      g.quadraticCurveTo(x + w - s * 0.1, y + h * 0.22, x + w - s * 0.12, y + h * 0.86); g.closePath(); g.fill();
      g.fillStyle = shade(col, 0.35); circ(g, cx - s * 0.18, y + h * 0.36, s * 0.08); g.fill();
      if (type === 'imp') {
        g.fillStyle = '#7a3b12';
        g.beginPath(); g.moveTo(cx - s * 0.26, y + h * 0.3); g.lineTo(cx - s * 0.18, y + h * 0.08); g.lineTo(cx - s * 0.1, y + h * 0.26); g.fill();
        g.beginPath(); g.moveTo(cx + s * 0.26, y + h * 0.3); g.lineTo(cx + s * 0.18, y + h * 0.08); g.lineTo(cx + s * 0.1, y + h * 0.26); g.fill();
      }
      g.strokeStyle=shade(col,-.3);g.lineWidth=Math.max(.7,s*.025);g.stroke();
      g.fillStyle=shade(col,-.14);g.beginPath();g.ellipse(cx,y+h*.8,s*.25,s*.045,0,0,Math.PI*2);g.fill();
      eyes(g, cx, y + h * 0.55, s, blink);
    } else if (type === 'bat') {
      var flap = Math.sin((t || 0) * 6 + x) * s * 0.06;
      g.fillStyle = shade(FOE_COL.bat, -0.2);
      g.beginPath(); g.moveTo(cx - s * 0.12, cy); g.lineTo(x + s * 0.04, cy - s * 0.18 + flap); g.lineTo(x + s * 0.14, cy + s * 0.12); g.lineTo(x + s * 0.24, cy + s * 0.04); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + s * 0.12, cy); g.lineTo(x + w - s * 0.04, cy - s * 0.18 + flap); g.lineTo(x + w - s * 0.14, cy + s * 0.12); g.lineTo(x + w - s * 0.24, cy + s * 0.04); g.closePath(); g.fill();
      g.fillStyle = FOE_COL.bat; circ(g, cx, cy, s * 0.26 * breathe); g.fill();
      eyes(g, cx, cy - s * 0.02, s * 0.8, blink);
    } else if (type === 'beetle') {
      g.fillStyle = FOE_COL.beetle; g.beginPath(); g.ellipse(cx, cy + s * 0.06, s * 0.34 * breathe, s * 0.3, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = shade(FOE_COL.beetle, -0.35); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy - s * 0.2); g.lineTo(cx, cy + s * 0.34); g.stroke();
      eyes(g, cx, cy - s * 0.08, s * 0.8, blink);
    } else if (type === 'bomb') {
      g.fillStyle = FOE_COL.bomb; circ(g, cx, cy + s * 0.05, s * 0.3 * breathe); g.fill();
      g.strokeStyle = '#5a3a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + s * 0.12, cy - s * 0.2); g.quadraticCurveTo(cx + s * 0.25, cy - s * 0.38, cx + s * 0.3, cy - s * 0.3); g.stroke();
      g.fillStyle = ((t || 0) * 3 + x) % 1 < 0.5 ? '#ffd34d' : '#ff9a3d'; circ(g, cx + s * 0.31, cy - s * 0.31, s * 0.06); g.fill();
      eyes(g, cx, cy + s * 0.04, s * 0.8, blink);
    } else if (type === 'golem') {
      g.fillStyle = FOE_COL.golem; rr(g, x + s * 0.12, y + s * 0.14, w - s * 0.24, h - s * 0.22, s * 0.14); g.fill();
      g.strokeStyle = shade(FOE_COL.golem, -0.3); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x + s * 0.3, y + s * 0.2); g.lineTo(x + s * 0.38, y + s * 0.34); g.lineTo(x + s * 0.32, y + s * 0.42); g.stroke();
      eyes(g, cx, cy + s * 0.04, s * 0.8, blink);
    } else if (type === 'crate') {
      g.fillStyle = FOE_COL.crate; rr(g, x + s * 0.14, y + s * 0.2, w - s * 0.28, h - s * 0.32, 4); g.fill();
      g.strokeStyle='#754926';g.lineWidth=Math.max(.7,s*.028);g.beginPath();
      g.moveTo(x+s*.23,y+h*.27);g.lineTo(x+w-s*.23,y+h*.69);g.moveTo(x+w-s*.23,y+h*.27);g.lineTo(x+s*.23,y+h*.69);g.stroke();
      g.fillStyle = '#f2c94c'; g.fillRect(x + s * 0.14, cy - s * 0.04, w - s * 0.28, s * 0.1);
      g.fillStyle = '#8a5a2b'; g.fillRect(cx - s * 0.05, cy - s * 0.08, s * 0.1, s * 0.16);
    } else if (type === 'ball') {
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; circ(g, cx, cy, s * 0.24 * breathe); g.stroke();
      g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(s * 0.28) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+1', cx, cy + 1);
    } else if (type === 'heart') {
      g.fillStyle = '#ff7aa2'; heart(g, cx, cy, s * 0.28 * breathe);
    }
    if (fx.frozen) { g.fillStyle = 'rgba(160, 220, 255, 0.45)'; rr(g, x + 2, y + 2, w - 4, h - 4, 8); g.fill(); }
    if (fx.flash > 0) { g.globalAlpha = Math.min(0.8, fx.flash); g.fillStyle = '#fff'; rr(g, x + 3, y + 3, w - 6, h - 6, 8); g.fill(); }
    g.restore();
  }
  function heart(g, cx, cy, s) {
    g.beginPath(); g.moveTo(cx, cy + s * 0.9);
    g.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
    g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9); g.fill();
  }
  function bossArt(g, world, x, y, w, h, t, breathe, blink) {
    var col = BOSS_COL[world] || BOSS_COL.meadow, cx = x + w / 2, cy = y + h / 2, s = h;
    world = BOSS_SHAPE[world] || world;
    if (world === 'cave') {
      g.strokeStyle = shade(col, -0.3); g.lineWidth = 4;
      for (var i = 0; i < 4; i++) {
        var yy = cy - s * 0.1 + i * s * 0.12, sw = Math.sin((t || 0) * 2 + i) * 4;
        g.beginPath(); g.moveTo(cx - s * 0.3, yy); g.lineTo(x + 6, yy + s * 0.2 + sw); g.stroke();
        g.beginPath(); g.moveTo(cx + s * 0.3, yy); g.lineTo(x + w - 6, yy + s * 0.2 - sw); g.stroke();
      }
      g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, s * 0.42 * breathe, s * 0.38, 0, 0, Math.PI * 2); g.fill();
      eyes(g, cx, cy - s * 0.05, s * 0.7, blink); eyes(g, cx, cy + s * 0.14, s * 0.4, blink);
    } else if (world === 'snow') {
      g.fillStyle = col; rr(g, x + w * 0.16, y + h * 0.1, w * 0.68, h * 0.84, h * 0.3); g.fill();
      g.fillStyle = shade(col, -0.12); circ(g, x + w * 0.16, cy + h * 0.1, h * 0.18); g.fill(); circ(g, x + w * 0.84, cy + h * 0.1, h * 0.18); g.fill();
      g.fillStyle = '#5a7a96'; rr(g, cx - w * 0.2, y + h * 0.28, w * 0.4, h * 0.3, 10); g.fill();
      eyes(g, cx, y + h * 0.42, s * 0.6, blink);
    } else if (world === 'castle') {
      g.fillStyle = '#e05a5a'; g.beginPath(); g.moveTo(cx, y + h * 0.06); g.quadraticCurveTo(cx + w * 0.3, y - h * 0.05 + Math.sin((t || 0) * 2) * 3, cx + w * 0.34, y + h * 0.3); g.lineTo(cx, y + h * 0.2); g.fill();
      g.fillStyle = col; rr(g, x + w * 0.2, y + h * 0.14, w * 0.6, h * 0.8, h * 0.2); g.fill();
      g.fillStyle = '#2a2f3a'; rr(g, x + w * 0.28, y + h * 0.36, w * 0.44, h * 0.16, 6); g.fill();
      g.fillStyle = '#ffe28a'; circ(g, cx - w * 0.1, y + h * 0.44, 3); g.fill(); circ(g, cx + w * 0.1, y + h * 0.44, 3); g.fill();
      g.fillStyle = shade(col, -0.2); rr(g, x + w * 0.3, y + h * 0.6, w * 0.4, h * 0.26, 8); g.fill();
    } else {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(x + w * 0.08, y + h * 0.94);
      g.quadraticCurveTo(x + w * 0.04, y + h * 0.2, cx, y + h * 0.2 / breathe);
      g.quadraticCurveTo(x + w * 0.96, y + h * 0.2, x + w * 0.92, y + h * 0.94); g.closePath(); g.fill();
      g.fillStyle = '#ffd34d'; g.beginPath(); g.moveTo(cx - 22, y + h * 0.22); g.lineTo(cx - 22, y + 2); g.lineTo(cx - 10, y + 12); g.lineTo(cx, y); g.lineTo(cx + 10, y + 12); g.lineTo(cx + 22, y + 2); g.lineTo(cx + 22, y + h * 0.22); g.closePath(); g.fill();
      eyes(g, cx, y + h * 0.55, s * 0.7, blink);
    }
  }
  // tier = every 5 ball levels the ball grows rings and a glow; w > 1 = a glowing ball that counts for several
  var TIER_COL = ['#ffffff', '#ffe08a', '#7cf0ff', '#ff9bf0', '#b8ff6b', '#ffd34d'];
  function ball(g, type, x, y, r, tier, w) {
    tier = tier || 0;
    if (tier > 0 || w > 1) {
      var gr = r + 2 + Math.min(6, tier) + (w > 1 ? 1.5 : 0);
      g.globalAlpha = (g.globalAlpha || 1) * 0.35; g.fillStyle = w > 1 ? '#fff6c2' : BALL_COL[type] || '#fff'; circ(g, x, y, gr); g.fill(); g.globalAlpha = Math.min(1, (g.globalAlpha || 0.35) / 0.35);
    }
    g.fillStyle = BALL_COL[type] || '#fff'; circ(g, x, y, r + Math.min(2, tier * 0.5)); g.fill();
    if (type !== 'n') { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.stroke(); }
    for (var i = 1; i <= Math.min(5, tier); i++) { g.strokeStyle = TIER_COL[i]; g.lineWidth = 1; circ(g, x, y, r + 1 + i * 1.3); g.stroke(); }
    if (tier >= 5) {                       // awakened (level 25): a thick gold crown ring, and a second white one at level 50
      g.strokeStyle = '#ffd34d'; g.lineWidth = 1.6; circ(g, x, y, r + 8.5); g.stroke();
      if (tier >= 10) { g.strokeStyle = '#ffffff'; g.lineWidth = 1; circ(g, x, y, r + 10.5); g.stroke(); }
    }
  }
  // small picture for a card: an upgrade, a ball type or a monster
  function icon(g, id, size, world) {
    g.clearRect(0, 0, size, size);
    if (root.BB3 && root.BB3.icon(g, id, size, world)) return;
    if (BALL_COL[id] && id !== 'n') { ball(g, id, size / 2, size / 2, size * 0.3); return; }
    if (id === 'more') { ball(g, 'n', size * 0.35, size * 0.5, size * 0.16); ball(g, 'n', size * 0.65, size * 0.5, size * 0.16); return; }
    if (id === 'power') { g.fillStyle = '#ff6b6b'; g.beginPath(); g.moveTo(size * 0.55, size * 0.1); g.lineTo(size * 0.25, size * 0.55); g.lineTo(size * 0.48, size * 0.55); g.lineTo(size * 0.4, size * 0.9); g.lineTo(size * 0.75, size * 0.42); g.lineTo(size * 0.52, size * 0.42); g.closePath(); g.fill(); return; }
    if (id === 'heart') { g.fillStyle = '#ff7aa2'; heart(g, size / 2, size / 2, size * 0.28); return; }
    if (id === 'lucky') { g.fillStyle = '#5fbf55'; for (var i = 0; i < 4; i++) { circ(g, size / 2 + (i % 2 ? 1 : -1) * size * 0.13, size / 2 + (i < 2 ? -1 : 1) * size * 0.13, size * 0.15); g.fill(); } return; }
    if (id === 'first') { g.strokeStyle = '#ffb84d'; g.lineWidth = 3; circ(g, size / 2, size / 2, size * 0.3); g.stroke(); circ(g, size / 2, size / 2, size * 0.12); g.fillStyle = '#ffb84d'; g.fill(); return; }
    if (id === 'guide') { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.setLineDash && g.setLineDash([3, 3]); g.beginPath(); g.moveTo(size * 0.2, size * 0.85); g.lineTo(size * 0.6, size * 0.2); g.lineTo(size * 0.85, size * 0.5); g.stroke(); g.setLineDash && g.setLineDash([]); return; }
    foe(g, id, 0, 0, size, size, 0, {}, world);
  }

  // ---------------------------------------------------------------- the land behind the board: painted once per land, never moves
  var SCENES = {
    meadow: { sky: ['#2f6f94', '#4f9d86'], far: '#2f7452', near: '#23593f', glow: 'rgba(255,240,170,0.55)', deco: 'tree', dot: ['#ffd34d', '#ff9bd2', '#ffffff'] },
    cave: { sky: ['#2b1e4d', '#1b1436'], far: '#342657', near: '#251a40', glow: 'rgba(150,120,255,0.35)', deco: 'crystal', dot: ['#7fe8ff', '#d59bff'] },
    snow: { sky: ['#35618f', '#7da3c4'], far: '#8fb0cc', near: '#c4dbec', glow: 'rgba(255,255,255,0.45)', deco: 'pine', dot: ['#ffffff'] },
    castle: { sky: ['#3f3466', '#b4697a'], far: '#54406b', near: '#2f2748', glow: 'rgba(255,190,130,0.5)', deco: 'tower', dot: ['#ffe08a'] },
    desert: { sky: ['#7a4766', '#e09a58'], far: '#b4713f', near: '#84512f', glow: 'rgba(255,220,140,0.65)', deco: 'cactus', dot: ['#ffd9a0'] },
    sea: { sky: ['#1b7a9c', '#0b2f55'], far: '#0f4668', near: '#0b304e', glow: 'rgba(160,240,255,0.45)', deco: 'coral', dot: ['#bff4ff', '#ff8fa8'] },
    volcano: { sky: ['#3a1526', '#97382a'], far: '#4c1f24', near: '#2e1418', glow: 'rgba(255,130,60,0.6)', deco: 'lava', dot: ['#ffb04d', '#ff6a3d'] },
    stars: { sky: ['#10123a', '#32205f'], far: '#2a2160', near: '#191540', glow: 'rgba(190,160,255,0.45)', deco: 'moon', dot: ['#ffffff', '#ffe9a8', '#bcd0ff'] }
  };
  function tone(c, k) { var n = parseInt(c.slice(1), 16), f = function (s) { var v = n >> s & 255; return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); }; return 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; }
  // a soft round cloud
  function puff(g, x, y, r, c) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; circ(g, x, y, r); g.fill(); }
  function scene(g, world, w, h) {
    var c = SCENES[world] || SCENES.meadow, u = Math.min(w, h) / 100, seed = 7, i, x, y;
    for (i = 0; i < world.length; i++) seed = (seed * 31 + world.charCodeAt(i)) >>> 0;
    function R() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    var sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, tone(c.sky[0], -.42)); sky.addColorStop(.45, c.sky[0]); sky.addColorStop(.85, c.sky[1]); sky.addColorStop(1, tone(c.sky[1], .12)); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // beside the board of a wide window the moon stands in the free sky under the score, not half behind the panel at the right
    var wide = w > h * 1.1, gx = w * (wide ? 0.165 : 0.76), gy = h * (world === 'desert' ? 0.55 : wide ? (h < 620 ? 0.46 : 0.37) : 0.12), gl = g.createRadialGradient(gx, gy, 0, gx, gy, u * 90);
    gl.addColorStop(0, c.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
    var n = world === 'stars' ? 150 : world === 'snow' ? 90 : world === 'sea' ? 40 : 46;
    for (i = 0; i < n; i++) {                                     // specks: flowers, stars, snow, bubbles, embers
      x = R() * w; y = world === 'meadow' ? h * (0.84 + R() * 0.15) : R() * h * (world === 'stars' || world === 'snow' || world === 'sea' ? 1 : 0.7);
      var r = u * (0.25 + R() * (world === 'sea' ? 1.6 : 0.55)); g.globalAlpha = 0.25 + R() * 0.5;
      if (world === 'sea') { g.strokeStyle = c.dot[0]; g.lineWidth = u * 0.25; circ(g, x, y, r); g.stroke(); }
      else { g.fillStyle = c.dot[(R() * c.dot.length) | 0]; circ(g, x, y, r); g.fill(); }
    }
    g.globalAlpha = 1;
    if (world === 'sea') { g.fillStyle = 'rgba(190,245,255,0.07)'; for (i = 0; i < 4; i++) { x = w * (0.1 + i * 0.27 + R() * 0.08); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + u * 9, 0); g.lineTo(x - u * 14, h); g.lineTo(x - u * 34, h); g.closePath(); g.fill(); } }
    if (world === 'stars') { var mr = u * 6.5, my = gy; g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(gx, my, mr, Math.PI / 2, -Math.PI / 2, false); g.quadraticCurveTo(gx - mr * 1.15, my, gx, my + mr); g.fill(); }
    if (world === 'desert' || world === 'meadow' || world === 'castle') { g.fillStyle = world === 'meadow' ? '#fff2b0' : '#ffd58a'; g.globalAlpha = 0.9; circ(g, gx, gy, u * 6); g.fill(); g.globalAlpha = 1; }
    if (world === 'meadow' || world === 'snow' || world === 'castle') {   // a few soft clouds
      g.fillStyle = 'rgba(255,255,255,0.13)';
      for (i = 0; i < 3; i++) { x = R() * w; y = h * (0.07 + i * 0.09 + R() * 0.04); for (var j = 0; j < 9; j++) { var cx = (j - 4) * u * 2.6, cr = u * (6.5 - Math.abs(j - 4) * .9 + R() * 1.6); puff(g, x + cx, y + R() * u * 1.5, cr, 'rgba(40,50,90,0.12)'); puff(g, x + cx + u, y - u * 1.6, cr * .85, 'rgba(255,250,235,0.17)'); } }
    }
    function ridge(base, amp, col, peaks) {
      var step = w / (peaks || 5), px = -step / 2, rg = g.createLinearGradient(0, base - amp * 1.3, 0, Math.min(h, base + amp * 1.2)); rg.addColorStop(0, tone(col, .16)); rg.addColorStop(.35, col); rg.addColorStop(1, tone(col, -.34)); g.fillStyle = rg; g.beginPath(); g.moveTo(-step, h); g.lineTo(-step, base);
      while (px < w + step) { var top = base - amp * (0.4 + R() * 0.8);
        if (world === 'snow' || world === 'volcano' || world === 'cave') { g.lineTo(px, top); g.lineTo(px + step / 2, base + amp * 0.1 * R()); }
        else g.quadraticCurveTo(px, top, px + step / 2, base - amp * 0.1 * R());
        px += step; }
      g.lineTo(w + step, h); g.closePath(); g.fill();
    }
    // hills far away melt into the sky, and mist lies between one row and the next
    var mist = function (y0, a) { var q = g.createLinearGradient(0, y0 - h * .1, 0, y0 + h * .06); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, c.glow.replace(/[\d.]+\)$/, a + ')')); g.fillStyle = q; g.fillRect(0, y0 - h * .1, w, h * .16); };
    g.globalAlpha = .38; ridge(h * .72, h * .16, c.far, w > h ? 5 : 3); g.globalAlpha = .62; ridge(h * .78, h * .12, c.far, w > h ? 7 : 4); g.globalAlpha = 1; mist(h * .8, .16);
    ridge(h * 0.83, h * 0.13, c.far, w > h ? 8 : 4); mist(h * .88, .12);
    if (world === 'meadow' || world === 'snow') for (i = 0; i < (w > h ? 70 : 30); i++) { x = R() * w; y = h * (.83 + R() * .05); var fs = u * (3 + R() * 3.5); g.fillStyle = tone(world === 'snow' ? '#5c86a0' : c.far, -.12 - R() * .2); for (var fk = 0; fk < 4; fk++) { g.beginPath(); g.moveTo(x, y - fs * (2 - fk * .42)); g.lineTo(x + fs * (.2 + fk * .13), y - fs * (1.25 - fk * .42)); g.lineTo(x - fs * (.2 + fk * .13), y - fs * (1.25 - fk * .42)); g.closePath(); g.fill(); } }
    if (world === 'volcano') {
      g.fillStyle = '#35161c'; g.beginPath(); g.moveTo(w * 0.04, h * 0.9); g.lineTo(w * 0.19, h * 0.62); g.lineTo(w * 0.29, h * 0.62); g.lineTo(w * 0.46, h * 0.9); g.closePath(); g.fill();
      g.fillStyle = '#ff7a2e'; g.beginPath(); g.moveTo(w * 0.19, h * 0.62); g.lineTo(w * 0.29, h * 0.62); g.lineTo(w * 0.26, h * 0.68); g.lineTo(w * 0.245, h * 0.645); g.lineTo(w * 0.225, h * 0.71); g.lineTo(w * 0.21, h * 0.65); g.closePath(); g.fill();
    }
    ridge(h * 0.92, h * 0.07, c.near, w > h ? 10 : 5);
    var count = w > h ? 12 : 6;
    for (i = 0; i < count; i++) {                                 // the things that live here, along the ground
      x = (i + 0.2 + R() * 0.6) * w / count; y = h * (0.9 + R() * 0.07); var s = u * (5 + R() * 5);
      if (c.deco === 'tree') { var tk = g.createLinearGradient(x - s * .1, 0, x + s * .1, 0); tk.addColorStop(0, '#2c1c18'); tk.addColorStop(1, '#7a5234'); g.fillStyle = tk; g.fillRect(x - s * 0.08, y - s * 0.7, s * 0.16, s * 0.8); var lc = i % 2 ? '#2f7d4c' : '#266c45', d;
        for (d = 0; d < 150; d++) { var up = d / 150, ta = R() * 6.283, tr = Math.sqrt(R()), lx = Math.cos(ta) * tr * .72 * (1.05 - up * .45), ly = .35 + up * .95 + Math.sin(ta) * tr * .22, li = up * .6 + lx * .35 + (R() - .5) * .3; g.fillStyle = tone(lc, Math.max(-.6, Math.min(.5, li * 1.1 - .45))); g.beginPath(); g.ellipse(x + lx * s, y - ly * s, s * (.1 + R() * .06), s * .06, R() * 3, 0, 6.283); g.fill(); } }
      else if (c.deco === 'pine') { g.fillStyle = i % 2 ? '#2f6a68' : '#3d7d78'; for (var k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x, y - s * (1.6 - k * 0.36)); g.lineTo(x + s * (0.34 + k * 0.14), y - s * (0.75 - k * 0.36)); g.lineTo(x - s * (0.34 + k * 0.14), y - s * (0.75 - k * 0.36)); g.closePath(); g.fill(); } }
      else if (c.deco === 'crystal') { var cc = i % 2 ? '#62d8f0' : '#b97cf0'; g.fillStyle = cc; g.globalAlpha = 0.18; circ(g, x, y - s * 0.6, s); g.fill(); g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x, y - s * 1.4); g.lineTo(x + s * 0.28, y - s * 0.4); g.lineTo(x, y); g.lineTo(x - s * 0.28, y - s * 0.4); g.closePath(); g.fill(); g.globalAlpha = 1; }
      else if (c.deco === 'tower') { g.fillStyle = '#231d3a'; var th = s * (1.6 + R()); g.fillRect(x - s * 0.34, y - th, s * 0.68, th + h); for (var q = -1; q <= 1; q++) g.fillRect(x + q * s * 0.26 - s * 0.08, y - th - s * 0.2, s * 0.16, s * 0.22); g.fillStyle = '#ffd86b'; g.fillRect(x - s * 0.08, y - th * 0.72, s * 0.16, s * 0.24); }
      else if (c.deco === 'cactus') { g.fillStyle = '#4c7b4a'; rr(g, x - s * 0.14, y - s * 1.3, s * 0.28, s * 1.4, s * 0.14); g.fill(); rr(g, x - s * 0.52, y - s * 0.95, s * 0.2, s * 0.5, s * 0.1); g.fill(); g.fillRect(x - s * 0.42, y - s * 0.6, s * 0.34, s * 0.16); rr(g, x + s * 0.32, y - s * 1.1, s * 0.2, s * 0.55, s * 0.1); g.fill(); g.fillRect(x + s * 0.08, y - s * 0.7, s * 0.32, s * 0.16); }
      else if (c.deco === 'coral') { g.strokeStyle = i % 3 === 0 ? '#ff7f9e' : i % 3 === 1 ? '#ffb35c' : '#3fb08a'; g.lineWidth = s * 0.16; g.lineCap = 'round'; for (var b = -1; b <= 1; b++) { g.beginPath(); g.moveTo(x, y + s * 0.2); g.quadraticCurveTo(x + b * s * 0.5, y - s * 0.3, x + b * s * 0.42 + (R() - 0.5) * s * 0.3, y - s * (0.7 + R() * 0.6)); g.stroke(); } }
      else if (c.deco === 'lava') { g.fillStyle = 'rgba(255,120,40,0.75)'; g.beginPath(); g.ellipse(x, y + s * 0.2, s * 0.8, s * 0.14, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1f0d11'; circ(g, x + s * 0.5, y, s * 0.3); g.fill(); }
      else { g.fillStyle = '#100e2c'; circ(g, x, y + s * 0.2, s * 0.55); g.fill(); g.fillStyle = 'rgba(180,160,255,0.5)'; circ(g, x - s * 0.18, y + s * 0.05, s * 0.1); g.fill(); }
    }
    // everything grows darker towards the edges, so the board stays the brightest place
    var vg = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .35, w / 2, h * .5, Math.hypot(w, h) * .6); vg.addColorStop(0, 'rgba(8,10,28,0)'); vg.addColorStop(1, 'rgba(8,10,28,0.5)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    if (world === 'cave') { g.fillStyle = '#140f28'; for (i = 0; i < (w > h ? 16 : 8); i++) { x = R() * w; var dh = u * (6 + R() * 14); g.beginPath(); g.moveTo(x - u * 4, 0); g.lineTo(x + u * 4, 0); g.lineTo(x, dh); g.closePath(); g.fill(); } }
  }
  root.BBArt = { scene: scene, foe: foe, ball: ball, icon: icon, heart: heart, rr: rr, circ: circ, BALL_COL: BALL_COL };
})(typeof window !== 'undefined' ? window : this);
