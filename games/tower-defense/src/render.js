/* 등불 정원 — canvas renderer. All art is drawn in code. */
(function (root) {
  'use strict';
  var LG = root.LGView || root.LG, ART = root.LGArt, D3 = root.LG3 || { on: false };   // LGView: the same rules data, turned for wide screens
  var TAU = Math.PI * 2;

  var EYE = { blot: '#ffe066', dart: '#ff9d5c', shell: '#d8e0e8', moth: '#e0b0ff', split: '#7cf0c0', mite: '#7cf0c0', mender: '#8be08b', brute: '#ff6b6b', lord: '#ff3b6b', wisp: '#9ff3ff', guard: '#8fc8ff' };
  var GLOWC = { spark: '#ffb347', mortar: '#ffcf8a', frost: '#8fd8ff', needle: '#fff7c0', lens: '#ffe066', hive: '#ffcf3f' };

  function srand(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var glowCache = {};
  function glow(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, hexA(color, 0.45)); gr.addColorStop(1, hexA(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowCache[color] = c;
    return c;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function drawGlow(ctx, color, x, y, r, a) {
    if (!(r > 0)) return;
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ------------------------------------------------------------ background
  function drawBackground(g, mapIdx, T, opts) {
    ART.map(g, mapIdx, T, opts);
  }

  // ------------------------------------------------------------ legends
  var TIER_COL = ['#ffffff', '#ffd23c', '#ff6fd1', '#ffffff'];
  function tierColor(tier) { return TIER_COL[Math.min(3, tier || 1)]; }
  // turning rays behind, a little crown above (one point more for every tier), motes in the tier's colour
  function drawLegendMark(g, def, x, y, s, time) {
    var col = def.tier >= 3 ? 'hsl(' + Math.round(time * 90 % 360) + ',100%,80%)' : tierColor(def.tier), cy = y - s * 0.18;
    g.save();
    g.globalCompositeOperation = 'lighter';
    var n = 6 + 2 * def.tier, R = s * (0.62 + 0.04 * Math.sin(time * 2));
    g.globalAlpha = 0.22;
    g.fillStyle = col;
    for (var i = 0; i < n; i++) {
      var a = time * 0.6 + i / n * TAU;
      g.beginPath(); g.moveTo(x + Math.cos(a - 0.08) * s * 0.18, cy + Math.sin(a - 0.08) * s * 0.18);
      g.lineTo(x + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(x + Math.cos(a + 0.08) * s * 0.18, cy + Math.sin(a + 0.08) * s * 0.18); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    for (i = 0; i < 2 + def.tier; i++) { var ma = -time * 1.3 + i / (2 + def.tier) * TAU; circ(g, x + Math.cos(ma) * s * 0.42, cy + Math.sin(ma) * s * 0.2, s * 0.03); g.fill(); }
    g.restore();
    var pts = 2 + def.tier, w = s * 0.11 * pts, top = y - s * 0.66, base = y - s * 0.55;
    g.fillStyle = col; g.strokeStyle = 'rgba(60,30,0,0.7)'; g.lineWidth = Math.max(1, s * 0.02);
    g.beginPath(); g.moveTo(x - w / 2, base);
    for (i = 0; i < pts; i++) { var px = x - w / 2 + (i + 0.5) * w / pts; g.lineTo(px - w / pts * 0.3, base - s * 0.02); g.lineTo(px, top); g.lineTo(px + w / pts * 0.3, base - s * 0.02); }
    g.lineTo(x + w / 2, base); g.closePath(); g.fill(); g.stroke();
  }

  // ------------------------------------------------------------ special lanterns: each has its own sign above it
  function star5(g, x, y, r, rot) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function flake(g, x, y, r, rot, w) {
    g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = rot + i / 6 * TAU, ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
      g.moveTo(x, y); g.lineTo(ex, ey);
      var bx = x + Math.cos(a) * r * 0.6, by = y + Math.sin(a) * r * 0.6;
      g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + 0.7) * r * 0.3, by + Math.sin(a + 0.7) * r * 0.3);
      g.moveTo(bx, by); g.lineTo(bx + Math.cos(a - 0.7) * r * 0.3, by + Math.sin(a - 0.7) * r * 0.3);
    }
    g.stroke();
  }
  var RAINBOW = ['#ff6b6b', '#ffb347', '#ffe066', '#7be38a', '#6cc8ff', '#8f8bff', '#d58bff'];
  function drawSpecialMark(g, type, x, y, s, time) {
    var cy = y - s * 0.6, i, a;
    g.save();
    // the sign floats above the lantern, half again as big so it reads at a glance
    if (type !== 'ember') { g.translate(x, y - s * 0.5); g.scale(1.5, 1.5); g.translate(-x, -(y - s * 0.5) - s * 0.03); }
    if (type === 'ember') {             // frost ember: ice shards circling a blue flame
      for (i = 0; i < 3; i++) {
        a = time * 1.6 + i / 3 * TAU;
        var ix = x + Math.cos(a) * s * 0.3, iy = y - s * 0.22 + Math.sin(a) * s * 0.12;
        g.fillStyle = i % 2 ? '#e6f8ff' : '#9fe3ff'; g.strokeStyle = 'rgba(40,90,130,0.7)'; g.lineWidth = Math.max(1, s * 0.015);
        g.beginPath(); g.moveTo(ix, iy - s * 0.07); g.lineTo(ix + s * 0.035, iy); g.lineTo(ix, iy + s * 0.07); g.lineTo(ix - s * 0.035, iy); g.closePath(); g.fill(); g.stroke();
      }
    } else if (type === 'meteor') {     // shooting-star cannon: a star with a tail turns above it
      a = time * 1.2;
      var sx = x + Math.cos(a) * s * 0.16, sy = cy + s * 0.08 + Math.sin(a) * s * 0.05;
      g.globalCompositeOperation = 'lighter';
      for (i = 1; i <= 4; i++) { g.fillStyle = 'rgba(255,190,110,' + (0.35 - i * 0.07) + ')'; circ(g, x + Math.cos(a - i * 0.25) * s * 0.16, cy + s * 0.08 + Math.sin(a - i * 0.25) * s * 0.05, s * (0.05 - i * 0.008)); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#fff1b0'; g.strokeStyle = '#c0661f'; g.lineWidth = Math.max(1, s * 0.02);
      star5(g, sx, sy, s * 0.1, time * 2); g.fill(); g.stroke();
    } else if (type === 'prism') {      // rainbow lens: a small rainbow over it
      g.lineWidth = s * 0.028;
      for (i = 0; i < RAINBOW.length; i++) { g.strokeStyle = RAINBOW[i]; g.beginPath(); g.arc(x, cy + s * 0.16, s * (0.3 - i * 0.028), Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffffff', x + Math.cos(time * 2) * s * 0.2, cy, s * 0.08, 0.7);
    } else if (type === 'blizzard') {   // snowstorm flower: a turning snowflake
      g.strokeStyle = '#eaf8ff'; flake(g, x, cy + s * 0.04, s * 0.13, time * 0.8, Math.max(1, s * 0.028));
      g.strokeStyle = 'rgba(120,190,255,0.8)'; flake(g, x, cy + s * 0.04, s * 0.07, -time * 0.8, Math.max(1, s * 0.018));
    } else if (type === 'swarm') {      // bee lantern: a honeycomb badge with a crown of bees
      g.fillStyle = '#ffcf3a'; g.strokeStyle = '#7a4a08'; g.lineWidth = Math.max(1, s * 0.02);
      g.beginPath(); for (i = 0; i < 6; i++) { a = i / 6 * TAU + Math.PI / 6; g.lineTo(x + Math.cos(a) * s * 0.09, cy + s * 0.06 + Math.sin(a) * s * 0.09); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7a4a08'; g.fillRect(x - s * 0.06, cy + s * 0.04, s * 0.12, s * 0.02); g.fillRect(x - s * 0.05, cy + s * 0.08, s * 0.1, s * 0.02);
      for (i = 0; i < 4; i++) {
        a = time * 3 + i / 4 * TAU;
        var bx = x + Math.cos(a) * s * 0.2, by = cy + s * 0.06 + Math.sin(a) * s * 0.08;
        g.fillStyle = '#ffd84a'; circ(g, bx, by, s * 0.03); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)'; circ(g, bx, by - s * 0.025, s * 0.02); g.fill();
      }
    } else if (type === 'honeypot') {   // sunny honey pot: a round jar with honey running down
      var jy = cy + s * 0.06;
      g.fillStyle = '#e8a23c'; g.strokeStyle = '#6b3a08'; g.lineWidth = Math.max(1, s * 0.02);
      ell(g, x, jy, s * 0.11, s * 0.09); g.fill(); g.stroke();
      g.fillStyle = '#8a5a2a'; g.fillRect(x - s * 0.08, jy - s * 0.12, s * 0.16, s * 0.04);
      g.fillStyle = '#ffd23c'; ell(g, x, jy - s * 0.075, s * 0.085, s * 0.025); g.fill();
      var drip = (time * 0.6) % 1;
      g.fillStyle = '#ffc21a'; ell(g, x + s * 0.06, jy - s * 0.04 + drip * s * 0.1, s * 0.018, s * 0.03); g.fill();
    } else if (type === 'sun') {        // little sun: a sun disc with turning rays
      g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffb347', x, cy + s * 0.04, s * 0.3, 0.6); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#ffcf3a';
      for (i = 0; i < 10; i++) {
        a = time * 0.7 + i / 10 * TAU;
        g.beginPath(); g.moveTo(x + Math.cos(a - 0.15) * s * 0.1, cy + s * 0.04 + Math.sin(a - 0.15) * s * 0.1);
        g.lineTo(x + Math.cos(a) * s * (0.19 + 0.02 * Math.sin(time * 4 + i)), cy + s * 0.04 + Math.sin(a) * s * (0.19 + 0.02 * Math.sin(time * 4 + i)));
        g.lineTo(x + Math.cos(a + 0.15) * s * 0.1, cy + s * 0.04 + Math.sin(a + 0.15) * s * 0.1); g.closePath(); g.fill();
      }
      g.fillStyle = '#fff3b0'; g.strokeStyle = '#e07a1a'; g.lineWidth = Math.max(1, s * 0.02); circ(g, x, cy + s * 0.04, s * 0.09); g.fill(); g.stroke();
    } else if (type === 'aurora') {     // aurora: three ribbons of light swaying
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      var cols = ['rgba(120,255,200,0.75)', 'rgba(110,200,255,0.65)', 'rgba(200,140,255,0.6)'];
      for (i = 0; i < 3; i++) {
        g.strokeStyle = cols[i]; g.lineWidth = s * 0.05;
        g.beginPath();
        for (var k = 0; k <= 8; k++) { var px = x - s * 0.26 + k * s * 0.065, py = cy + s * (0.02 + i * 0.06) + Math.sin(time * 2.2 + k * 0.8 + i) * s * 0.035; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
      }
    }
    g.restore();
  }

  // ------------------------------------------------------------ towers
  // the colour a lantern glows in, special lanterns included
  function lanternColor(type) { var d = LG.TOWERS[type]; return GLOWC[type] || (d && d.color) || '#ffe066'; }
  // opt.g: stars from merging (shown as dots up to 3, as a number above that); opt.kup: the kind's upgrade level (it grows and shines)
  function drawTower(g, type, lvl, x, y, T, aim, time, opt) {
    opt = opt || {};
    var def = LG.TOWERS[type], paint = def && def.look || type;
    var grade = opt.g || lvl + 1, kind = opt.kup || 0, light = lanternColor(type);
    var s = T * (1 + Math.min(0.25, Math.floor(kind / 10) * 0.04));
    // The enamel silhouette is cached independently of map scale, animation, grade and unbounded kind levels.
    g.save();
    if (!opt.noBase) {
      g.fillStyle = '#080e16b0'; ell(g, x, y + T * 0.23, T * 0.36, T * 0.14); g.fill();
    }
    // Animate the enamel body, never its tile anchor, rank pips or selection hit box.
    var pose = opt.pose;
    g.save();
    if (pose) {
      g.translate(x, y + T * .18);
      g.rotate(pose.turn);
      g.scale(pose.sx, pose.sy);
      g.translate(-x + pose.dx * T, -y - T * .18 + pose.dy * T);
    }
    // a wonder has a body of its own, taller than a tile, and it keeps growing a little with its stars
    if (def && def.uniq && !opt.noBase && y < T * .8) ART.wonder(g, type, x, y + T * .1, s * .88, time);   // the top row of the garden has no room above it
    else if (def && def.uniq) ART.wonder(g, type, x, y + T * .02, s * (opt.noBase ? 1 : 1.16 + Math.min(.24, Math.max(0, grade - 2) * .03)), time);
    else ART.body(g, paint, lvl, aim, x, y, s, !opt.noBase);
    g.restore();
    if (def && def.legend) drawLegendMark(g, def, x, y, s, time);
    else if (def && def.special && !def.uniq) drawSpecialMark(g, type, x, y, s, time);
    if (kind >= 20) {
      for (var i = 0, n = Math.min(5, 2 + Math.floor(kind / 25)); i < n; i++) {
        var a = time * .86 + i / n * TAU;
        g.fillStyle = kind >= 50 ? '#fff4c7' : light;
        circ(g, x + Math.cos(a) * T * .37, y - T * .20 + Math.sin(a) * T * .13, T * .022); g.fill();
      }
    }
    if (!opt.noBase && grade <= 3) {
      for (var p = 0; p < grade; p++) {
        var px = x + (p - (grade - 1) / 2) * T * .14, py = y + T * .32, r = T * .057;
        g.fillStyle = '#261d1a'; circ(g, px, py, r * 1.4); g.fill();
        g.fillStyle = '#f3d797'; g.beginPath(); g.moveTo(px, py-r); g.lineTo(px+r, py); g.lineTo(px, py+r); g.lineTo(px-r, py); g.closePath(); g.fill();
      }
    } else if (!opt.noBase) {
      var lab = '×' + (grade >= 1e6 ? (root.LGI ? root.LGI.num(grade) : grade) : grade);
      g.font = '800 ' + Math.round(T * .23) + 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = Math.max(2, T * .075); g.strokeStyle = '#0c171e'; g.strokeText(lab, x, y + T * .36);
      g.fillStyle = grade >= 6 ? '#ffd27a' : '#fff3c4'; g.fillText(lab, x, y + T * .36);
    }
    g.restore();
  }

  // ------------------------------------------------------------ enemies
  function drawEnemy(g, type, x, y, T, time, o) {
    o = o || {};
    var def = LG.ENEMIES[type];
    var r = def.r * T;
    var wob = o.wob || 0;
    var dx = o.dx == null ? 0 : o.dx, dy = o.dy == null ? 1 : o.dy;
    if (def.flying) {
      g.fillStyle = 'rgba(0,0,0,0.25)'; ell(g, x + T * 0.1, y + T * 0.38, r * 0.9, r * 0.35); g.fill();
      y -= T * 0.12 + Math.sin(wob * 2) * T * 0.03;
      var flap = Math.abs(Math.sin(wob * 5));
      g.fillStyle = 'rgba(70,40,100,0.85)';
      ell(g, x - r * 0.9, y - r * 0.1, r * 0.95, r * (0.35 + flap * 0.45), -0.5); g.fill();
      ell(g, x + r * 0.9, y - r * 0.1, r * 0.95, r * (0.35 + flap * 0.45), 0.5); g.fill();
      g.fillStyle = 'rgba(200,150,255,0.35)';
      circ(g, x - r * 1.2, y - r * 0.25, r * 0.18); g.fill(); circ(g, x + r * 1.2, y - r * 0.25, r * 0.18); g.fill();
    } else {
      g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, x, y + r * 0.8, r * 0.95, r * 0.3); g.fill();
    }
    if (type === 'dart' && !o.icon) {
      for (var t2 = 1; t2 <= 2; t2++) { g.fillStyle = 'rgba(40,20,60,' + (0.3 / t2) + ')'; circ(g, x - dx * r * t2 * 0.9, y - dy * r * t2 * 0.9, r * (1 - t2 * 0.2)); g.fill(); }
    }
    if (type === 'lord') {
      g.globalCompositeOperation = 'lighter'; drawGlow(g, '#8a3cff', x, y, r * 2.4, 0.5 + Math.sin(time * 3) * 0.15); g.globalCompositeOperation = 'source-over';
    }
    if (type === 'wisp') {
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, '#5fe0ff', x, y, r * 2.2, 0.55 + Math.sin(time * 9 + wob) * 0.15);
      if (!o.icon) for (var tw = 1; tw <= 3; tw++) { drawGlow(g, '#3fb8ff', x - dx * r * tw * 0.8, y - dy * r * tw * 0.8, r * (1.2 - tw * 0.25), 0.3 / tw); }
      g.globalCompositeOperation = 'source-over';
    }
    // body blob
    var pts = 12;
    g.beginPath();
    for (var i = 0; i <= pts; i++) {
      var a = i / pts * TAU;
      var rr = r * (1 + 0.07 * Math.sin(a * 3 + wob * 2) + 0.04 * Math.sin(a * 5 - wob * 3));
      var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.92;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    var bg = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    var rim = { blot: '#4a2a6a', dart: '#6a2a3a', shell: '#3a4048', moth: '#4a2a6a', split: '#1f5a4a', mite: '#1f5a4a', mender: '#2a5a3a', brute: '#6a1f2a', lord: '#4a1f6a', wisp: '#1f6a7a', guard: '#24406a' }[type];
    bg.addColorStop(0, rim); bg.addColorStop(0.6, '#170e22'); bg.addColorStop(1, '#0a0610');
    g.fillStyle = bg; g.fill();
    if (type === 'shell') {
      g.strokeStyle = '#8a96a2'; g.lineWidth = r * 0.22;
      for (var k = 0; k < 5; k++) { g.beginPath(); g.arc(x, y, r * 0.95, k * TAU / 5 + 0.15, (k + 1) * TAU / 5 - 0.15); g.stroke(); }
      g.fillStyle = '#5c6670'; ell(g, x, y - r * 0.55, r * 0.5, r * 0.22); g.fill();
    }
    if (type === 'split' || type === 'mite') {
      g.strokeStyle = 'rgba(124,240,192,0.55)'; g.lineWidth = Math.max(1, r * 0.1);
      g.beginPath(); g.moveTo(x, y + r * 0.1); g.lineTo(x, y + r * 0.85); g.moveTo(x, y + r * 0.1); g.lineTo(x - r * 0.7, y - r * 0.4); g.moveTo(x, y + r * 0.1); g.lineTo(x + r * 0.7, y - r * 0.4); g.stroke();
    }
    if (type === 'mender') {
      g.fillStyle = '#8be08b'; g.fillRect(x - r * 0.08, y - r * 1.25, r * 0.16, r * 0.5); g.fillRect(x - r * 0.25, y - r * 1.08, r * 0.5, r * 0.16);
    }
    if (type === 'brute' || type === 'lord') {
      g.fillStyle = type === 'lord' ? '#c9a2ff' : '#b0a090';
      var hn = type === 'lord' ? 5 : 2;
      for (k = 0; k < hn; k++) {
        var ha = -Math.PI / 2 + (k - (hn - 1) / 2) * (type === 'lord' ? 0.38 : 1.1);
        var hx = x + Math.cos(ha) * r * 0.85, hy = y + Math.sin(ha) * r * 0.8;
        g.beginPath(); g.moveTo(hx - Math.sin(ha) * r * 0.16, hy + Math.cos(ha) * r * 0.16);
        g.lineTo(hx + Math.cos(ha) * r * 0.5, hy + Math.sin(ha) * r * 0.5);
        g.lineTo(hx + Math.sin(ha) * r * 0.16, hy - Math.cos(ha) * r * 0.16); g.fill();
      }
    }
    // eyes
    var ex = dx * r * 0.25, ey = dy * r * 0.2 - r * 0.12;
    var ec = EYE[type];
    var es = r * (type === 'mite' ? 0.32 : 0.22);
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, ec, x + ex, y + ey, r * 0.9, 0.45);
    g.globalCompositeOperation = 'source-over';
    var blink = (Math.sin(wob * 0.7 + 1) > 0.97) ? 0.2 : 1;
    g.fillStyle = ec;
    ell(g, x + ex - r * 0.3, y + ey, es, es * 1.15 * blink); g.fill();
    ell(g, x + ex + r * 0.3, y + ey, es, es * 1.15 * blink); g.fill();
    if (type === 'brute' || type === 'lord') {
      g.strokeStyle = '#0a0610'; g.lineWidth = r * 0.1;
      g.beginPath(); g.moveTo(x + ex - r * 0.5, y + ey - es * 1.3); g.lineTo(x + ex - r * 0.12, y + ey - es * 0.6);
      g.moveTo(x + ex + r * 0.5, y + ey - es * 1.3); g.lineTo(x + ex + r * 0.12, y + ey - es * 0.6); g.stroke();
    }
    if (o.slow) {
      g.fillStyle = 'rgba(143,216,255,0.28)'; circ(g, x, y, r * 1.05); g.fill();
      g.fillStyle = '#e6f8ff';
      for (k = 0; k < 3; k++) { var sa = time * 2 + k * 2.1; circ(g, x + Math.cos(sa) * r, y + Math.sin(sa) * r * 0.8, Math.max(1, r * 0.1)); g.fill(); }
    }
    if (type === 'guard') {
      var sf = o.icon ? 1 : o.shFrac || 0;
      if (sf > 0) {
        g.strokeStyle = 'rgba(143,200,255,' + (0.35 + sf * 0.5) + ')'; g.lineWidth = Math.max(1.5, r * 0.22);
        g.beginPath(); g.arc(x, y, r * 1.28, -Math.PI / 2 - Math.PI * sf, -Math.PI / 2 + Math.PI * sf); g.stroke();
        g.fillStyle = 'rgba(143,200,255,' + (0.08 + sf * 0.12) + ')'; circ(g, x, y, r * 1.28); g.fill();
      }
    }
    if (o.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, o.flash * 6) + ')'; circ(g, x, y, r * 1.02); g.fill(); }
    if (o.hpFrac != null && o.hpFrac < 1) {
      var bw = Math.max(T * 0.42, r * 2.1), bh = Math.max(3, T * 0.07), by = y - r * 1.25 - (def.boss ? T * 0.1 : 0);
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - bw / 2 - 1, by - 1, bw + 2, bh + 2);
      g.fillStyle = o.hpFrac > 0.5 ? '#8be08b' : o.hpFrac > 0.25 ? '#ffcf5a' : '#ff6b6b';
      g.fillRect(x - bw / 2, by, bw * Math.max(0, o.hpFrac), bh);
    }
  }

  function drawLamp(g, x, y, T, time, frac, hurt) {
    var fl = .88 + Math.sin(time * 5) * .06, color = frac <= .35 ? '#f6827e' : '#ffc789';
    g.save();
    ART.glaze(g, color, x, y - T * .29, T * (1.3 + frac * 1.1), .65 + fl * .2);
    if (hurt > 0) ART.glaze(g, '#f26c79', x, y - T * .25, T * 1.9, hurt);
    ART.body(g, 'spark', 2, 0, x, y, T * 1.23, true);
    g.strokeStyle = '#f0c988'; g.lineWidth = T * .032; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - T * .33, y - T * .11); g.lineTo(x - T * .41, y - T * .33); g.lineTo(x - T * .28, y - T * .49);
    g.moveTo(x + T * .33, y - T * .11); g.lineTo(x + T * .41, y - T * .33); g.lineTo(x + T * .28, y - T * .49); g.stroke();
    g.fillStyle = frac <= .35 ? '#fa8b89' : '#ffedb1';
    ell(g, x, y - T * .31, T * .061 * fl, T * .15 * fl * (.45 + frac * .55)); g.fill();
    if (frac < .6) {
      g.strokeStyle = '#3d2327'; g.lineWidth = T * .025; g.beginPath();
      g.moveTo(x - T * .12, y - T * .47); g.lineTo(x - T * .034, y - T * .34); g.lineTo(x - T * .072, y - T * .22);
      if (frac < .3) { g.moveTo(x + T * .12, y - T * .38); g.lineTo(x + T * .047, y - T * .29); g.lineTo(x + T * .1, y - T * .18); }
      g.stroke();
    }
    g.restore();
  }

  // ------------------------------------------------------------ renderer
  function create(canvas) {
    var ctx = canvas.getContext('2d');
    var motion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
    var self = { canvas: canvas, ctx: ctx, T: 40, dpr: 1, bg: null, bgKey: '', seals: [], fx: [], rings: [], texts: [], bolts: [], flakes: [], tint: null, shake: 0, flash: 0, lampHurt: 0, time: 0, flies: [], showDamage: true, shakeMul: 1, hold: 0, streak: 0, lastKill: -9, white: 0 };
    // Presentation-only timelines keyed by tile. A newer action replaces the older
    // one, so neither volleys nor long sessions grow an unbounded animation list.
    var poses = Object.create(null), contacts = [];
    function poseKey(x, y) { return x + ':' + y; }
    function actionPose(e, kind) {
      if (motion && motion.matches) return;
      poses[poseKey(e.x, e.y)] = { kind: kind, at: self.time, life: kind === 'fire' ? .23 : .44 };
    }
    function poseAt(x, y, aim) {
      var p = poses[poseKey(x, y)];
      if (!p || (motion && motion.matches)) return null;
      var u = Math.max(0, Math.min(1, (self.time - p.at) / p.life));
      if (p.kind === 'fire') {
        var kick = Math.sin(Math.PI * u) * Math.pow(1-u, 2);
        return { sx: 1 + kick*.11, sy: 1-kick*.10, dx: -Math.cos(aim||0)*kick*.065,
          dy: -Math.sin(aim||0)*kick*.045, turn: Math.cos(aim||0)*kick*.075, fire: 1-u, kick: kick*2 };
      }
      // Settles from a lifted, compressed arrival into a short ceramic spring.
      var spring = Math.sin(u * Math.PI * 2) * (1-u);
      return { sx: 1 + spring*.13, sy: 1-spring*.15, dx: 0,
        dy: -(1-u)*(1-u)*.16, turn: spring*.045 };
    }
    var R = srand(4242);
    for (var i = 0; i < 16; i++) self.flies.push({ x: R() * LG.COLS, y: R() * LG.ROWS, p: R() * 10, s: 0.2 + R() * 0.3 });

    self.resize = function (T, dpr) {
      self.T = T; self.dpr = dpr;
      canvas.width = Math.round(LG.COLS * T * dpr); canvas.height = Math.round(LG.ROWS * T * dpr);
      canvas.style.width = LG.COLS * T + 'px'; canvas.style.height = LG.ROWS * T + 'px';
      self.bgKey = '';
    };
    function ensureBg(mapIdx, rules) {
      var key = mapIdx + ':' + rules + ':' + self.T + ':' + self.dpr;
      if (self.bgKey === key) return;
      var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
      var g = c.getContext('2d'); g.scale(self.dpr, self.dpr);
      drawBackground(g, mapIdx, self.T, {rules:rules});
      self.bg = c; self.bgKey = key;
    }

    self.reset = function () { poses = Object.create(null); contacts = []; self.spot = 0; self.seals = []; self.bolts = []; self.flakes = []; self.tint = null; self.fx = []; self.arcs = []; self.rings = []; self.texts = []; self.shake = 0; self.flash = 0; self.lampHurt = 0; self.hold = 0; self.streak = 0; self.white = 0; };
    function shake(n) { if (D3.on) D3.shake(n * self.shakeMul); if (!motion || !motion.matches) self.shake = Math.max(self.shake, n * self.shakeMul); }

    // the best spot of the last wave: a small gold tag above that lantern
    function drawSpot(g, x, y, T, time) {
      var s = root.LGI ? root.LGI.t('praise.spotTag') : 'Best spot', fs = Math.round(T * 0.24);
      g.save();
      g.font = '800 ' + fs + 'px system-ui, sans-serif';
      var w = g.measureText('★ ' + s).width + fs * 1.1, h = fs * 1.45, bob = Math.sin(time * 2.4) * T * 0.03;
      g.fillStyle = 'rgba(40,24,8,0.82)'; g.strokeStyle = '#ffd84a'; g.lineWidth = Math.max(1, T * 0.03);
      g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - h / 2 + bob, w, h, h / 2); else g.rect(x - w / 2, y - h / 2 + bob, w, h);
      g.fill(); g.stroke();
      g.fillStyle = '#ffd84a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('★ ' + s, x, y + bob + fs * 0.04);
      g.restore();
    }
    self.setSpot = function (id, x, y) {
      if (LG.tile) { var sp = LG.tile(x, y); x = sp.x; y = sp.y; }
      self.spot = id || 0; self.spotAt = self.time + 1.3;   // the tag comes once the big words have flown off
      if (id) { text(x, y - 0.9, root.LGI ? root.LGI.t('praise.spot') : 'Best spot!', '#ffd84a', 0.42, -0.5); ring(x, y, 1.1, 'rgba(255,216,74,0.85)', 0.5, 0.07); }
    };
    function text(x, y, s, color, size, vy) {
      if (self.texts.length > 70) self.texts.shift();
      // a word of praise steps up over the numbers and words already there, so neither is written across the other
      var sz = size || 0.32; for (var up = 0; up < 9 && self.texts.some(function (q) { return q.life > 0.12 && Math.abs(q.y - y) < Math.max(0.38, (q.size + sz) * 0.7) && Math.abs(q.x - x) < 0.5 + 0.11 * (String(s).length + String(q.s).length); }); up++) y -= 0.2;
      self.texts.push({ x: x, y: y, s: s, c: color, size: size || 0.32, life: 0.9, max: 0.9, vy: vy == null ? -0.9 : vy });
    }
    // one streak on the screen at a time: while its word is still up it counts on in place, instead of a new word for every four
    function streakText(e) {
      var s = root.LGI ? root.LGI.t('streak', { n: self.streak }) : self.streak + '연속!';
      for (var k = self.texts.length - 1; k >= 0; k--) { var t = self.texts[k]; if (t.st && t.life > 0.1) { t.s = s; t.life = t.max; return; } }
      text(e.x, Math.max(0.7, e.y - 0.6), s, '#ffe7a0', 0.36, -0.5); self.texts[self.texts.length - 1].st = true;
    }
    // damage numbers: hits on the same shadow close together add up into one number that keeps rising,
    // and a new number never starts on top of another one, so a crowd at the entrance stays readable
    function dmgText(e) {
      var k, t, near = 0;
      for (k = self.texts.length - 1; k >= 0; k--) {
        t = self.texts[k];
        if (t.dm == null || t.max - t.life > 0.35) continue;
        if (e.id != null && t.id === e.id) {
          t.dm += e.dmg; t.s = String(Math.round(t.dm)); t.life = Math.min(t.max, t.life + 0.15);
          if (t.dm >= 60) { t.c = '#ffd27a'; t.size = 0.38; }
          return;
        }
        if (Math.abs(t.x - e.x) < 0.6 && Math.abs(t.y - (e.y - 0.3)) < 0.35 + near * 0.3) near++;
      }
      // a crowd already has its numbers: past two close together (or ten on screen), add to the nearest one instead
      var best = null, bd = 9, shown = 0;
      for (k = self.texts.length - 1; k >= 0; k--) {
        t = self.texts[k]; if (t.dm == null) continue;
        shown++; var d2 = Math.abs(t.x - e.x) + Math.abs(t.y - (e.y - 0.3));
        if (d2 < bd) { bd = d2; best = t; }
      }
      if (best && (near >= 2 || (shown >= 10))) {
        best.dm += e.dmg; best.s = String(Math.round(best.dm)); best.life = Math.min(best.max, best.life + 0.1);
        if (best.dm >= 60) { best.c = '#ffd27a'; best.size = 0.38; }
        return;
      }
      if (self.texts.length > 70) self.texts.shift();
      var big = e.dmg >= 60;
      self.texts.push({ x: e.x + (Math.random() - 0.5) * 0.3, y: e.y - 0.3 - Math.min(3, near) * 0.3, s: String(Math.round(e.dmg)), c: big ? '#ffd27a' : '#ffffff', size: big ? 0.38 : 0.28, life: 0.9, max: 0.9, vy: -0.9, dm: e.dmg, id: e.id });
    }
    // kills close together pay into one "+gold" instead of a heap of them
    function goldText(e) {
      for (var k = self.texts.length - 1; k >= 0; k--) {
        var t = self.texts[k];
        if (t.gm == null || t.max - t.life > 0.3 || Math.abs(t.x - e.x) > 1.2 || Math.abs(t.y - e.y) > 1) continue;
        t.gm += e.gold; t.s = '+' + Math.round(t.gm); t.life = t.max; t.size = 0.36; return;
      }
      text(e.x, e.y - 0.2, '+' + e.gold, '#ffcf5a', 0.3, -0.7); self.texts[self.texts.length - 1].gm = e.gold;
    }
    function burst(x, y, n, color, spd, size, life) {
      if (D3.on) { D3.burst(x, y, n, color, spd, size, life); return; }
      for (var i = 0; i < n; i++) {
        if (self.fx.length > 420) self.fx.shift();
        var a = Math.random() * TAU, v = spd * (0.4 + Math.random() * 0.8);
        self.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, life: life || 0.5, max: life || 0.5, c: color, s: size || 0.06, g: 1.5 });
      }
    }
    function ring(x, y, r, color, life, w) { if (D3.on) { D3.ring(x, y, r, color, life, w); return; } self.rings.push({ x: x, y: y, r: r, c: color, life: life || 0.4, max: life || 0.4, w: w || 0.06 }); }

    function seal(e, shape, color) {
      // A short local confirmation stays legible without particles in reduced motion.
      if (self.seals.length >= 16) self.seals.shift();
      self.seals.push({x:e.x,y:e.y,shape:shape,color:color,age:0});
    }

    self.events = function (evs, sound) {
      for (var i = 0; i < evs.length; i++) {
        var e = LG.event ? LG.event(evs[i]) : evs[i];
        switch (e.k) {
          case 'hit':
            if (contacts.length >= 24) contacts.shift();
            if (D3.on) D3.hit(e); else contacts.push({x:e.x, y:e.y, at:self.time, kind:e.kind, a:((e.id||0)%7)*.37});
            var col = e.kind === 'spark' ? '#ffb347' : e.kind === 'needle' ? '#fff7c0' : e.kind === 'beam' ? '#ffe066' : e.kind === 'hive' ? '#ffd84a' : e.kind === 'boom' ? '#ffcf8a' : '#ffffff';
            if (e.kind !== 'boom') burst(e.x, e.y, 3, col, 1.6, 0.045, 0.3);
            if (e.dmg >= 60 && e.kind !== 'beam') { ring(e.x, e.y, 0.55, '#ffffff', 0.18, 0.09); shake(1.5); sound && sound('crit'); }
            if (self.showDamage && e.dmg >= 1) dmgText(e);
            break;
          case 'kill':
            burst(e.x, e.y, e.boss ? 40 : 10, '#3a2050', e.boss ? 3.5 : 2.2, e.boss ? 0.12 : 0.07, 0.6);
            burst(e.x, e.y, e.boss ? 16 : 5, EYE[e.type], 2.5, 0.04, 0.5);
            goldText(e);
            ring(e.x, e.y, (e.r || 0.25) * 1.6, 'rgba(255,255,255,0.8)', 0.22, 0.05);
            self.streak = self.time - self.lastKill < 0.6 ? self.streak + 1 : 0; self.lastKill = self.time;
            if (self.streak >= 4 && self.streak % 4 === 0) streakText(e);
            if (e.boss) { shake(10); ring(e.x, e.y, 2.5, '#c9a2ff', 0.8, 0.12); self.hold = Math.max(self.hold, 0.12); self.white = 0.25; }
            if (e.boss) { sound && sound('bossdie'); } else { sound && sound('kill', self.streak); }
            // a foe stopped in the last tenth of the path: a close call, praised at most every 2.5 s
            if (e.near && self.time - (self.lastNear || -9) > 2.5) {
              self.lastNear = self.time;
              text(e.x, e.y - 0.75, root.LGI ? root.LGI.t('praise.near') : 'Close!', '#ffd84a', 0.46, -0.6);
              ring(e.x, e.y, 0.9, 'rgba(255,216,74,0.9)', 0.35, 0.07);
              sound && sound('praise');
            }
            break;
          case 'boom':
            ring(e.x, e.y, e.r, '#ffb35a', 0.35, 0.1);
            burst(e.x, e.y, 12, '#c98b4f', 2.5, 0.06, 0.45);
            burst(e.x, e.y, 6, '#ffe2a0', 3, 0.04, 0.3);
            shake(e.n >= 3 ? 4 : 2.5);
            sound && sound('boom');
            break;
          case 'pulse':
            if (e.tw === 'blizzard') {
              ring(e.x, e.y, e.r, '#eaf8ff', 0.55, 0.06); ring(e.x, e.y, e.r * 0.6, '#9fd8ff', 0.4, 0.04);
              self.flakes.push({ x: e.x, y: e.y, r: e.r, life: 0.6, max: 0.6, rot: self.time });
              burst(e.x, e.y, 8, '#ffffff', 1.6, 0.03, 0.6);
            } else if (e.tw === 'aurora') {
              ring(e.x, e.y, e.r, '#78ffc8', 0.6, 0.05); ring(e.x, e.y, e.r * 0.85, '#6ec8ff', 0.6, 0.04); ring(e.x, e.y, e.r * 0.7, '#c88cff', 0.6, 0.04);
              burst(e.x, e.y, 6, '#b8ffe6', 1.2, 0.035, 0.6);
            } else { ring(e.x, e.y, e.r, e.tint || '#8fd8ff', 0.5, 0.05); burst(e.x, e.y, 5, '#e6f8ff', 1.2, 0.035, 0.5); }
            break;
          case 'merge':
            if (e.hand) break;
            var mc = lanternColor(e.type);
            seal(e, 'merge', mc); actionPose(e, 'merge');
            ring(e.x, e.y, 1.1, mc, 0.5, 0.1); ring(e.x, e.y, 0.6, '#ffffff', 0.3, 0.06);
            if (D3.on) D3.pop(e.x, e.y, mc, 1); else burst(e.x, e.y - 0.2, 18 + Math.min(20, e.g * 2), mc, 2.6, 0.055, 0.6);
            text(e.x, e.y - 1, '★' + (root.LGI ? root.LGI.num(e.g) : e.g), '#ffe9a0', 0.5, -0.8);
            self.hold = Math.max(self.hold, 0.05); shake(2);
            break;
          case 'recipe':
            if (e.hand) { self.white = 0.12; break; }
            var rr = LG.RECIPE_BY_ID[e.id], rc = rr ? lanternColor(rr.out) : '#ffffff';
            ring(e.x, e.y, 2.2, rc, 1, 0.14); ring(e.x, e.y, 1.2, '#ffffff', 0.6, 0.08);
            if (D3.on) D3.pop(e.x, e.y, rc, 2);
            burst(e.x, e.y, 40, rc, 3.4, 0.07, 0.9);
            if (rr) text(e.x, e.y - 0.9, root.LGI ? root.LGI.tower(rr.out).name : rr.out, rc, 0.42, -0.6);
            self.hold = Math.max(self.hold, 0.12); self.white = 0.15; shake(4);
            break;
          case 'unique': {
            // the garden holds its breath: a pillar of light, then the wonder drops in
            var ucol = lanternColor(e.type);
            if (e.x != null) {
              actionPose(e, 'merge'); seal(e, 'merge', ucol);
              ring(e.x, e.y, 3.2, ucol, 1.1, .2); ring(e.x, e.y, 1.9, '#ffffff', .7, .12); ring(e.x, e.y, 1, '#fff2bd', .5, .1);
              if (D3.on) D3.pop(e.x, e.y, ucol, 2);
              burst(e.x, e.y - .3, 46, ucol, 4, .08, 1.1); burst(e.x, e.y - .3, 22, '#ffffff', 3, .05, .8);
            }
            self.white = Math.max(self.white || 0, .3); self.hold = Math.max(self.hold, .16); shake(6);
            sound && sound('unique', e.type);
            break;
          }
          case 'wonder': {
            var wc = lanternColor(e.type); actionPose(e, 'merge');
            sound && sound('w_' + e.type);
            if (e.type === 'icejail') { ring(e.x, e.y, e.r, '#eafbff', .6, .16); ring(e.x, e.y, e.r * .7, wc, .5, .1); self.flakes.push({ x: e.x, y: e.y, r: e.r, life: .8, max: .8, rot: self.time }); burst(e.x, e.y, 22, '#ffffff', 3, .05, .7); }
            else if (e.type === 'starfall') { ring(e.x, e.y - .4, 1.3, wc, .5, .1); burst(e.x, e.y - .7, 16, '#fff3b8', 3.4, .05, .6); self.tint = { c: '60,20,90', life: .9, max: .9 }; }
            else if (e.type === 'goblin') { ring(e.tx, e.ty, 1.5, wc, .5, .14); burst(e.tx, e.ty, 26, wc, 3, .08, .7); self.arcs = self.arcs || []; self.arcs.push({ k: 'fly', x: e.x, y: e.y - .3, x2: e.tx, y2: e.ty, c: wc, life: .3, max: .3 }); }
            else if (e.type === 'whirl') { self.arcs = self.arcs || []; self.arcs.push({ k: 'whirl', x: e.x, y: e.y, r: e.r, life: .75, max: .75 }); for (var wi = 0; wi < (e.pts || []).length; wi += 2) burst(e.pts[wi], e.pts[wi + 1], 4, '#dff2ff', 1.5, .04, .4); }
            else if (e.type === 'bell') { ring(e.x, e.y - .3, 1.9, '#fff0c0', .7, .1); ring(e.x, e.y - .3, 1.3, wc, .55, .1); for (var bi = 0; bi < (e.pts || []).length; bi += 2) { ring(e.pts[bi], e.pts[bi + 1], .6, '#fff2bd', .4, .08); burst(e.pts[bi], e.pts[bi + 1] - .3, 5, wc, 1.6, .04, .5); } }
            break;
          }
          case 'shatter': ring(e.x, e.y, 1.15, '#eafbff', .3, .12); burst(e.x, e.y, 20, '#c9f0ff', 4, .07, .5); burst(e.x, e.y, 8, '#ffffff', 5, .045, .4); sound && sound('w_shatter'); shake(2.5); break;
          case 'bow': self.arcs = self.arcs || []; if (self.arcs.length < 40) self.arcs.push({ k: 'bow', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: .32, max: .32 }); sound && sound('w_bow', e.n); break;
          case 'bee': burst(e.x, e.y, 5, '#ffd23c', 1.8, .045, .45); break;
          case 'reap': self.arcs = self.arcs || []; if (self.arcs.length < 40) self.arcs.push({ k: 'reap', x: e.x, y: e.y, life: .28, max: .28 }, { k: 'fly', x: e.x, y: e.y, x2: e.fx, y2: e.fy - .4, c: '#c9a2ff', life: .55, max: .55 }); sound && sound('w_reap'); break;
          case 'soul': ring(e.x, e.y - .3, 1.2, '#c9a2ff', .6, .1); burst(e.x, e.y - .4, 14, '#e6d4ff', 2.2, .05, .7); text(e.x, e.y - 1.0, (root.LGI ? root.LGI.t('wonder.soul', { n: root.LGI.num(e.n) }) : '+'), '#e6d4ff', .36, -.5); sound && sound('w_soul'); break;
          case 'plant': burst(e.x, e.y, 4, '#9be36a', 1, .04, .4); break;
          case 'thorn': ring(e.x, e.y, .75, '#b8f08a', .25, .1); burst(e.x, e.y, 12, '#7ec850', 3, .055, .45); burst(e.x, e.y, 4, '#ff8fae', 2.4, .05, .5); sound && sound('w_thorn'); break;
          case 'jackpot': ring(e.x, e.y, e.r, '#ffd23c', .6, .16); ring(e.x, e.y, e.r * .6, '#ffffff', .4, .1); burst(e.x, e.y - .5, 40, '#ffd84a', 4.6, .075, 1); burst(e.x, e.y - .5, 14, '#fff3b0', 5, .05, .8); text(e.x, e.y - 1.0, (root.LGI ? root.LGI.t('wonder.jackpot') + ' ' : '') + '+' + e.gold, '#ffd84a', .58, -.45); shake(3); sound && sound('w_jackpot'); break;
          case 'gift': self.arcs = self.arcs || []; self.arcs.push({ k: 'fly', x: e.x, y: e.y - .3, x2: e.x, y2: e.y - 2.2, c: '#ff9f5c', life: .8, max: .8 }); burst(e.x, e.y - .4, 14, '#ffcf9a', 2, .05, .7); text(e.x, e.y - .9, root.LGI ? root.LGI.t('wonder.gift') : '!', '#ffd0a0', .36, -.5); sound && sound('w_gift'); break;
          case 'paw': ring(e.x, e.y, .9, '#ffb070', .35, .14); burst(e.x, e.y, 16, '#ff9f5c', 3.6, .06, .5); text(e.x, e.y - .55, '×10', '#ffb070', .46, -.8); shake(2); break;
          case 'kupfx': ring(e.x, e.y, 0.95, lanternColor(e.type), 0.5, 0.08); if (D3.on) D3.pop(e.x, e.y, lanternColor(e.type), 0); else burst(e.x, e.y - 0.3, 10, '#ffe7a0', 2.2, 0.045, 0.55); break;
          case 'move': actionPose(e, 'move'); seal(e, 'move', '#a9e8d2'); ring(e.x, e.y, 0.6, '#a9e8d2', 0.3, 0.05); sound && sound('tap'); break;
          case 'crit': ring(e.x, e.y, 0.5, '#ffffff', 0.2, 0.08); break;
          case 'leak':
            shake(e.boss ? 14 : 6); self.flash = 0.35; self.lampHurt = 0.8; if (e.boss) self.hold = Math.max(self.hold, 0.1);
            burst(e.x, e.y - 0.3, 14, '#ff6b6b', 2.5, 0.06, 0.5);
            text(e.x, e.y - 0.8, '-' + e.n, '#ff6b6b', 0.4, -0.6);
            sound && sound('leak');
            break;
          case 'build': actionPose(e, 'build'); seal(e, 'build', '#f7dba0'); ring(e.x, e.y, 0.7, '#ffcf5a', 0.4, 0.06); if (D3.on) D3.pop(e.x, e.y, '#ffd97a', 0); else burst(e.x, e.y, 10, '#ffe7a0', 2, 0.05, 0.5); sound && sound('build'); break;
          case 'upgrade': ring(e.x, e.y, 0.9, '#ffffff', 0.5, 0.08); if (D3.on) D3.pop(e.x, e.y, '#ffcf5a', 0); else burst(e.x, e.y - 0.2, 16, '#ffcf5a', 2.4, 0.05, 0.6); text(e.x, e.y - 0.5, 'Lv' + (e.lvl + 1), '#ffffff', 0.34, -0.8); sound && sound('upgrade'); break;
          case 'sell': burst(e.x, e.y, 10, '#ffcf5a', 2, 0.05, 0.5); text(e.x, e.y - 0.3, '+' + e.gold, '#ffcf5a', 0.34); sound && sound('coin'); break;
          case 'coin': text(e.x, e.y - 0.4, '+' + e.gold, '#ffcf5a', 0.34, -0.7); burst(e.x, e.y - 0.2, 6, '#ffd84a', 1.5, 0.04, 0.5); break;
          case 'heal': ring(e.x, e.y, e.r, '#8be08b', 0.5, 0.04); break;
          case 'summon': ring(e.x, e.y, 1.0, '#c9a2ff', 0.5, 0.08); burst(e.x, e.y, 10, '#8a3cff', 2, 0.06, 0.5); break;
          case 'bossIn':
            ring(e.x, e.y, e.tier === 'boss' ? 3.2 : 2.2, e.tier === 'boss' ? '#c9a2ff' : '#ff8a8a', 0.9, 0.16);
            ring(e.x, e.y, 1.2, '#ffffff', 0.5, 0.1);
            burst(e.x, e.y, e.tier === 'boss' ? 36 : 20, e.tier === 'boss' ? '#8a3cff' : '#ff6b6b', 3, 0.1, 0.8);
            shake(e.tier === 'boss' ? 14 : 8); self.white = Math.max(self.white || 0, e.tier === 'boss' ? 0.3 : 0.15); self.hold = Math.max(self.hold, 0.1);
            sound && sound('boss');
            break;
          case 'legend':
            var lcol = tierColor(e.tier);
            if (e.x != null) {
              ring(e.x, e.y, 3.5, lcol, 1.2, 0.18); ring(e.x, e.y, 2, '#ffffff', 0.8, 0.12); ring(e.x, e.y, 1, lanternColor(e.type), 0.6, 0.1);
              if (D3.on) D3.pop(e.x, e.y, lcol, 2);
              burst(e.x, e.y - 0.3, 60, lcol, 4, 0.08, 1.2); burst(e.x, e.y - 0.3, 30, '#ffffff', 3, 0.05, 0.9);
            }
            self.white = Math.max(self.white || 0, 0.4); self.hold = Math.max(self.hold, 0.2); shake(8);
            sound && sound('legend', e.tier);
            break;
          case 'lskill':
            var kc = lanternColor(e.type), tc = tierColor(e.tier);
            e.skill.forEach(function (sk) {
              if (sk === 'chain') {
                var bp = [e.x, e.y - 0.3].concat(e.pts || []);
                self.bolts.push({ p: bp, c: kc, life: 0.55, max: 0.55 });
                for (var q = 2; q < bp.length; q += 2) { ring(bp[q], bp[q + 1], 0.6, '#ffffff', 0.3, 0.08); burst(bp[q], bp[q + 1], 6, kc, 2.4, 0.04, 0.4); }
              } else if (sk === 'burst') {
                ring(e.x, e.y, 8, tc, 0.9, 0.3); ring(e.x, e.y, 5, '#ffffff', 0.7, 0.2); ring(e.x, e.y, 2.5, kc, 0.5, 0.14);
                burst(e.x, e.y - 0.2, 50, tc, 5, 0.07, 1); self.white = Math.max(self.white || 0, 0.45);
              } else if (sk === 'time') {
                self.tint = { c: '120,90,255', life: 1.6, max: 1.6 };
                ring(e.x, e.y, 7, '#b49cff', 1.6, 0.12); ring(e.x, e.y, 3.5, '#e6dcff', 1.2, 0.08);
                burst(e.x, e.y - 0.2, 30, '#d6c8ff', 2.5, 0.05, 1.2);
              } else if (sk === 'stomp') {
                ring(e.x, e.y + 0.2, 6, '#6fcf7f', 0.8, 0.35); ring(e.x, e.y + 0.2, 3, '#c9a27a', 0.6, 0.25);
                burst(e.x, e.y + 0.2, 40, '#8a6a3c', 4, 0.08, 0.9); shake(16);
              }
              sound && sound('sk_' + sk);
            });
            if (e.dmg > 0) text(e.x, e.y - 1.0, (root.LGI ? root.LGI.num(e.dmg) : String(e.dmg)), tc, 0.62, -0.5);
            self.hold = Math.max(self.hold, 0.1); shake(6);
            break;
          case 'shieldBreak': ring(e.x, e.y, 0.8, '#8fc8ff', 0.35, 0.08); burst(e.x, e.y, 8, '#8fc8ff', 2, 0.05, 0.4); break;
          case 'fire': actionPose(e, 'fire'); var fd = LG.TOWERS[e.type]; sound && sound('fire_' + (fd && fd.look ? fd.look : e.type)); break;
          case 'combo':
            var cc = LG.COMBO_BY_ID[e.id], ccol = cc ? cc.color : '#ffffff';
            ring(e.x, e.y, 1.6, ccol, 0.9, 0.1); ring(e.x, e.y, 0.9, '#ffffff', 0.5, 0.06);
            burst(e.x, e.y, 26, ccol, 3, 0.06, 0.8);
            text(e.x, e.y - 0.7, cc && root.LGI ? root.LGI.combo(cc).name : cc ? cc.name : '!', ccol, 0.42, -0.6);
            self.hold = Math.max(self.hold, 0.08); shake(3);
            sound && sound('combo');
            break;
        }
      }
    };

    // Keep the 3D scene and HUD on one presented canvas. Separate WebGL layers beneath a
    // transparent 2D canvas can disappear in WebKit even when the GL frame is valid.
    var HELP = { pose: poseAt, lanternColor: lanternColor, tierColor: tierColor };
    function draw3(st, ui, dt) {
      var T = self.T, dpr = self.dpr, steady = motion && motion.matches;
      Object.keys(poses).forEach(function (key) { if (steady || self.time - poses[key].at >= poses[key].life) delete poses[key]; });
      function age(list) { return (list || []).filter(function (b) { b.life -= dt; return b.life > 0; }); }
      self.arcs = age(self.arcs); self.bolts = age(self.bolts); self.flakes = age(self.flakes); self.fx = []; self.rings = []; contacts = [];
      self.seals = self.seals.filter(function (e) { e.age += dt; return e.age <= .5; });
      if (self.lampHurt > 0) self.lampHurt = Math.max(0, self.lampHurt - dt);
      self.shake = 0; D3.draw(self, st, ui, dt, HELP);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(D3.stage.canvas, 0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var FONT = 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      st.towers.forEach(function (t) {
        var g = st.rules >= 4 ? t.g : t.lvl + 1, p;
        if (g <= 3) {
          p = D3.point(t.cx, t.cy + .42, .06); var gr = Math.max(3.6, T * .085);
          for (var gi = 0; gi < g; gi++) {
            var gx = p.x + (gi - (g - 1) / 2) * gr * 2.3;
            ctx.fillStyle = '#261d1a'; ctx.beginPath(); ctx.moveTo(gx, p.y - gr * 1.5); ctx.lineTo(gx + gr * 1.2, p.y); ctx.lineTo(gx, p.y + gr * 1.5); ctx.lineTo(gx - gr * 1.2, p.y); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ffdf8e'; ctx.beginPath(); ctx.moveTo(gx, p.y - gr); ctx.lineTo(gx + gr * .8, p.y); ctx.lineTo(gx, p.y + gr); ctx.lineTo(gx - gr * .8, p.y); ctx.closePath(); ctx.fill();
          }
        } else {
          p = D3.point(t.cx, t.cy + .42, .06); var lab = '×' + (g >= 1e6 && root.LGI ? root.LGI.num(g) : g);
          ctx.font = '800 ' + Math.round(T * .27) + FONT; ctx.lineWidth = Math.max(2.5, T * .085); ctx.strokeStyle = '#0c171e'; ctx.strokeText(lab, p.x, p.y); ctx.fillStyle = g >= 6 ? '#ffd27a' : '#fff3c4'; ctx.fillText(lab, p.x, p.y);
        }
        if (self.spot && t.id === self.spot && self.time >= (self.spotAt || 0)) { p = D3.point(t.cx, t.cy, 1.25); drawSpot(ctx, p.x, p.y, T, self.time); }
      });
      // letters pair up twins; with more than six pairs at once they only clutter the garden, and the merge-all button does the work
      if (ui && ui.ready && ui.ready.length <= 6) ui.ready.forEach(function (p, pi) {
        [p.a, p.b].forEach(function (id) {
          var t = id != null && LG.towerById(st, id); if (!t) return; var q = D3.point(t.cx + .36, t.cy + .3, .05), tag = p.badge || String(pi + 1), r = Math.max(6.5, T * .15);
          // a tag as wide as its letters: "A2" used to lie across the rim of a round badge
          ctx.font = 'bold ' + Math.max(9, T * .19) + 'px sans-serif'; var half = Math.max(r, ctx.measureText(tag).width / 2 + r * .42);
          ctx.fillStyle = '#162b32'; ctx.strokeStyle = '#fff2bd'; ctx.lineWidth = Math.max(1, T * .03); ctx.beginPath(); ctx.arc(q.x - half + r, q.y, r, Math.PI / 2, Math.PI * 1.5); ctx.arc(q.x + half - r, q.y, r, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff2bd'; ctx.fillText(tag, q.x, q.y + r * .06);
        });
      });
      // words are placed on the finished picture, so two of them never print across each other: the later one steps up (and stays there while it lives)
      var put = [], wide = canvas.width / ctx.getTransform().a;
      self.texts = self.texts.filter(function (t) {
        t.life -= dt; if (t.life <= 0) return false;
        t.y += t.vy * dt; t.vy *= Math.pow(0.95, dt * 60);
        var f = t.life / t.max, sc = f > 0.8 ? 1 + (f - 0.8) * 2 : 1, p = D3.point(t.x, t.y, .3), hh = t.size * T * 1.12, y = p.y - (t.up || 0), step;
        ctx.font = '800 ' + Math.round(hh) + FONT; var hw = ctx.measureText(t.s).width / 2 + hh * .12;
        p.x = Math.max(hw * sc, Math.min(wide - hw * sc, p.x));   // whole words, also beside the edge and while they are still big
        function hit(at) { return put.filter(function (q) { return Math.abs(q.x - p.x) < q.w + hw && Math.abs(q.y - at) < (q.h + hh) * .46; })[0]; }
        for (step = 0; step < 6; step++) { var on = hit(y); if (!on) break; y = on.y - (on.h + hh) * .47; }
        y = Math.max(y, hh * .6);
        if (hit(y)) return true;   // no room left under the top edge: the word already there is read, this one waits
        t.up = p.y - y; p.y = y; put.push({ x: p.x, y: y, w: hw, h: hh });
        ctx.globalAlpha = Math.min(1, f * 2); ctx.font = '800 ' + Math.round(hh * sc) + FONT;
        ctx.lineWidth = Math.max(2.5, T * 0.09); ctx.strokeStyle = 'rgba(6,10,20,0.82)';
        ctx.strokeText(t.s, p.x, p.y); ctx.fillStyle = t.c; ctx.fillText(t.s, p.x, p.y); return true;
      });
      ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!steady && self.flash > 0) { var v = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.height * .25, canvas.width / 2, canvas.height / 2, canvas.height * .7); v.addColorStop(0, 'rgba(255,40,60,0)'); v.addColorStop(1, 'rgba(255,40,60,' + self.flash + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      if (!steady && self.white > 0) { ctx.fillStyle = 'rgba(255,250,235,' + self.white * .45 + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      if (self.tint) { self.tint.life -= dt; if (self.tint.life <= 0) self.tint = null; else if (!steady) { ctx.fillStyle = 'rgba(' + self.tint.c + ',' + .22 * self.tint.life / self.tint.max + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); } }
      self.flash = Math.max(0, self.flash - dt); self.white = Math.max(0, self.white - dt * 1.5);
    }

    self.draw = function (st, ui, dt) {
      if (LG.state) { st = LG.state(st); ui = LG.ui(ui); }
      self.time += dt;
      if (D3.on && D3.fit(self, canvas, canvas.parentNode.clientWidth, canvas.parentNode.clientHeight, self.dpr)) return draw3(st, ui, dt);
      if (canvas.classList && canvas.classList.contains('is3d')) D3.leave(canvas);
      var T = self.T, dpr = self.dpr;
      var steady = motion && motion.matches, time = steady ? 2 : self.time;
      Object.keys(poses).forEach(function (key) {
        if (steady || self.time - poses[key].at >= poses[key].life) delete poses[key];
      });
      ensureBg(st.map, LG.gardenRules(st));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var sx = 0, sy = 0;
      if (!steady && self.shake > 0.2) { sx = (Math.random() - 0.5) * self.shake * dpr; sy = (Math.random() - 0.5) * self.shake * dpr; self.shake *= Math.pow(0.02, dt); } else self.shake = 0;
      ctx.drawImage(self.bg, sx, sy);
      ctx.setTransform(dpr, 0, 0, dpr, sx, sy);
      var geo = LG.mapGeo(st.map, LG.gardenRules(st));

      // Entry gates read on the map before the first wave. Pink marks a gate with a pending arrival.
      geo.paths.forEach(function (p, pi) {
        var a = p.pts[0], b = p.pts[1];
        var x = Math.max(.38, Math.min(LG.COLS-.38, a.x)), y = Math.max(.38, Math.min(LG.ROWS-.38, a.y));
        ART.portal(ctx, x*T, y*T, Math.atan2(b.y-a.y,b.x-a.x), T, !!st.queue.length && st.queue[0].path === pi, time);
      });

      if(ui && ui.cursor) {
        var q=ui.cursor;ctx.save();ctx.strokeStyle=q.carry?'#ffdc7a':'#d6efff';ctx.lineWidth=Math.max(2,T*.06);ctx.setLineDash(q.carry?[T*.12,T*.08]:[]);
        rrect(ctx,q.x*T+T*.05,q.y*T+T*.05,T*.9,T*.9,T*.12);ctx.stroke();ctx.restore();
      }
      // selection / range under towers
      if (ui && ui.sel) {
        var s = ui.sel;
        var px = (s.x + 0.5) * T, py = (s.y + 0.5) * T;
        if (s.range) {
          ctx.fillStyle = s.bad ? 'rgba(255,100,100,0.08)' : 'rgba(255,230,160,0.08)';
          circ(ctx, px, py, s.range * T); ctx.fill();
          ctx.setLineDash([T * 0.12, T * 0.1]); ctx.lineDashOffset = -time * T * 0.4;
          ctx.strokeStyle = s.bad ? 'rgba(255,120,120,0.6)' : 'rgba(255,230,160,0.55)'; ctx.lineWidth = Math.max(1.5, T * 0.035);
          ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.strokeStyle = s.bad ? '#ff6b6b' : '#ffe7a0'; ctx.lineWidth = Math.max(2, T * 0.05);
        rrect(ctx, s.x * T + T * 0.05, s.y * T + T * 0.05, T * 0.9, T * 0.9, T * 0.2); ctx.stroke();
      }
      if (ui && ui.targets && ui.targets.length) {
        var tp = 0.5 + 0.5 * Math.sin(time * 6);
        ui.targets.forEach(function (id) {
          var t = LG.towerById(st, id); if (!t) return;
          ctx.strokeStyle = 'rgba(160,255,190,' + (0.5 + tp * 0.5) + ')'; ctx.lineWidth = Math.max(2, T * 0.06);
          rrect(ctx, t.x * T + T * 0.05, t.y * T + T * 0.05, T * 0.9, T * 0.9, T * 0.25); ctx.stroke();
        });
      }
      if (ui && ui.hint) {
        var p = ui.hint, hp = .65 + Math.sin(time * 4) * .30;
        var hx = (p.x+.5)*T, hy = (p.y+.5)*T;
        ART.glaze(ctx, '#f6d791', hx, hy, T*.92, hp);
        ART.corners(ctx, hx, hy, T, '#f6d791');
      }
      if (ui && ui.drag && ui.drag.inside && ui.drag.kind !== 'same') {
        var d = ui.drag, dx = (d.x+.5)*T, dy = (d.y+.5)*T, sx0 = (d.ox+.5)*T, sy0 = (d.oy+.5)*T;
        var palette = { move:'#9ce4cd', swap:'#efd19a', blocked:'#ff8f9a' }, color = palette[d.kind];
        ctx.save();
        if (d.kind !== 'blocked') {
          ctx.setLineDash([T*.11,T*.09]); ctx.lineWidth = Math.max(1.2,T*.038); ctx.strokeStyle = color;
          ctx.beginPath(); ctx.moveTo(sx0,sy0); ctx.lineTo(dx,dy); ctx.stroke();ctx.setLineDash([]);
          ART.corners(ctx,sx0,sy0,T,'#cedbd0');
          ART.glaze(ctx,color,dx,dy,T*.88,.63);
        } else {
          ctx.strokeStyle=color;ctx.lineWidth=T*.05;ctx.beginPath();ctx.moveTo(dx-T*.14,dy-T*.14);ctx.lineTo(dx+T*.14,dy+T*.14);
          ctx.moveTo(dx+T*.14,dy-T*.14);ctx.lineTo(dx-T*.14,dy+T*.14);ctx.stroke();
        }
        ART.corners(ctx,dx,dy,T,color);ctx.restore();
      }
      self.seals=self.seals.filter(function(e){
        e.age+=dt;if(e.age>.50)return false;
        var u=e.age/.50, x=e.x*T, y=e.y*T;
        ctx.save();ctx.globalAlpha=1-u;ART.corners(ctx,x,y,T*(steady?.98:.79+u*.53),e.color);
        if(e.shape==='merge')ART.corners(ctx,x,y,T*(steady?1.17:1.06+u*.62),'#fff2d0');
        ctx.restore();return true;
      });

      // Surface light pools are small; the actual silhouette and foe outlines remain readable on a dense board.
      st.towers.forEach(function (t) {
        var kl = st.rules >= 4 ? LG.kupLv(st, t.type) : 0;
        ART.glaze(ctx, lanternColor(t.type), t.cx*T, (t.cy-.13)*T, T*(.94+Math.min(.27,kl/100)),
          .51 + .07*Math.sin(time*3+t.id));
      });
      ctx.globalCompositeOperation = 'lighter';
      // lanterns that can merge right now twinkle; the ones a held lantern can join glow
      if (ui && ui.spark) ui.spark.forEach(function (id) {
        var t = LG.towerById(st, id); if (!t) return;
        for (var q = 0; q < 2; q++) { var sa = time * 2.4 + id * 1.7 + q * Math.PI; drawGlow(ctx, '#fff7d0', (t.cx + Math.cos(sa) * 0.33) * T, (t.cy - 0.25 + Math.sin(sa * 1.3) * 0.2) * T, T * 0.12, 0.5 + 0.5 * Math.sin(time * 6 + q + id)); }
      });
      // combinations ready right now: each pair wears its result's colour, with a bouncing arrow and a line between
      if (ui && ui.ready) ui.ready.forEach(function (p, pi) {
        var a = LG.towerById(st, p.a), b = p.b != null ? LG.towerById(st, p.b) : null;
        ctx.globalCompositeOperation = 'source-over';
        [a, b].forEach(function (t) {
          if (!t) return;
          var pulse = 0.55 + 0.35 * Math.sin(time * 5 + pi);
          ctx.strokeStyle = hexA(p.col, pulse); ctx.lineWidth = Math.max(2, T * 0.07);
          ctx.save(); ctx.setLineDash([T*.10,T*.06]); ctx.strokeRect((t.cx-.40)*T,(t.cy-.37)*T,T*.80,T*.82); ctx.restore();
          var mx=(t.cx+.30)*T,my=(t.cy+.30)*T;
          ctx.fillStyle='#162b32'; ctx.fillRect(mx-T*.13,my-T*.13,T*.26,T*.26);
          ctx.strokeStyle='#fff2bd';ctx.lineWidth=T*.025;ctx.strokeRect(mx-T*.13,my-T*.13,T*.26,T*.26);
          ctx.font='bold '+Math.max(8,T*.18)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff2bd';ctx.fillText(p.badge || String(pi+1),mx,my);
          var by = (t.cy - 0.78 - 0.08 * Math.abs(Math.sin(time * 4 + pi))) * T;
          ctx.fillStyle = hexA(p.col, 0.95);
          ctx.beginPath(); ctx.moveTo(t.cx * T - T * 0.13, by - T * 0.1); ctx.lineTo(t.cx * T + T * 0.13, by - T * 0.1); ctx.lineTo(t.cx * T, by + T * 0.06); ctx.closePath(); ctx.fill();
        });
        if (a && b) {
          ctx.strokeStyle = hexA(p.col, 0.5); ctx.lineWidth = T * 0.06; ctx.setLineDash([T * 0.1, T * 0.1]); ctx.lineDashOffset = -time * T * 0.6;
          ctx.beginPath(); ctx.moveTo(a.cx * T, a.cy * T); ctx.lineTo(b.cx * T, b.cy * T); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.globalCompositeOperation = 'lighter';
      });
      if (!steady && st.towers.length + st.enemies.length < 78) self.flies.forEach(function (f) {
        var fx = (f.x + Math.sin(time * f.s + f.p) * 0.6) * T, fy = (f.y + Math.cos(time * f.s * 0.8 + f.p) * 0.5) * T;
        var on = 0.5 + 0.5 * Math.sin(time * 2 + f.p * 3);
        drawGlow(ctx, '#d4ff7a', fx, fy, T * 0.18, on * 0.8);
      });
      // combo links between neighbouring towers
      if (st.links && st.links.length) {
        st.links.forEach(function (l, li) {
          var a = LG.towerById(st, l[0]), b = LG.towerById(st, l[1]), c = LG.COMBO_BY_ID[l[2]];
          if (!a || !b || !c) return;
          var pulse = 0.35 + 0.25 * Math.sin(time * 4 + li);
          ctx.strokeStyle = hexA(c.color, pulse); ctx.lineWidth = T * 0.07; ctx.lineCap = 'round';
          ctx.setLineDash([T * 0.08, T * 0.12]); ctx.lineDashOffset = -time * T * 0.5;
          ctx.beginPath(); ctx.moveTo(a.cx * T, (a.cy + 0.25) * T); ctx.lineTo(b.cx * T, (b.cy + 0.25) * T); ctx.stroke();
          ctx.setLineDash([]);
        });
      }
      ctx.globalCompositeOperation = 'source-over';

      (st.traps || []).forEach(function (p) {
        var g = Math.min(1, (st.time - p.at) / .3 + (steady ? 1 : 0)), px = p.x * T, py = p.y * T, r = T * .17 * Math.max(.2, g);
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ell(ctx, px, py + r * .5, r * 1.1, r * .45); ctx.fill();
        ctx.fillStyle = '#5a9a3c'; ctx.strokeStyle = '#1f3a16'; ctx.lineWidth = Math.max(1, T * .022);
        for (var q = 0; q < 5; q++) { var a = -Math.PI / 2 + (q - 2) * .55; ctx.beginPath(); ctx.moveTo(px + Math.cos(a - .5) * r * .5, py + r * .4 + Math.sin(a - .5) * r * .3); ctx.lineTo(px + Math.cos(a) * r * 1.35, py + r * .3 + Math.sin(a) * r * 1.35); ctx.lineTo(px + Math.cos(a + .5) * r * .5, py + r * .4 + Math.sin(a + .5) * r * .3); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = '#ff8fae'; circ(ctx, px, py + r * .15, r * .32); ctx.fill();
      });
      // the echo bell's reach: the eight tiles around it breathe softly
      st.towers.forEach(function (t) {
        if (t.type !== 'bell') return;
        ctx.save(); ctx.globalAlpha = .13 + .05 * Math.sin(time * 2.6); ctx.fillStyle = '#ffcf8a'; rrect(ctx, (t.cx - 1.5) * T, (t.cy - 1.5) * T, T * 3, T * 3, T * .4); ctx.fill();
        ctx.globalAlpha = .4; ctx.strokeStyle = '#ffe7b8'; ctx.lineWidth = Math.max(1, T * .025); ctx.setLineDash([T * .1, T * .12]); ctx.stroke(); ctx.restore();
      });
      // sorted entities: towers + ground enemies + lamp
      var items = [];
      st.towers.forEach(function (t) { items.push({ y: t.cy, t: t }); });
      st.enemies.forEach(function (e) { if (!e.flying) items.push({ y: e.y, e: e }); });
      items.push({ y: geo.goal.y, lamp: true });
      if (ui && ui.drag && ui.drag.kind === 'move') items.push({ y: ui.drag.y + .5, ghost: ui.drag });
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (it) {
        if (it.t) {
          // lanterns stand a little taller than their tile, planted on its lower edge, so they read at a glance
          var ax = it.t.cx * T, ay = (it.t.cy + 0.42) * T;
          ctx.save(); ctx.translate(ax, ay); ctx.scale(1.16, 1.16); ctx.translate(-ax, -ay);
          drawTower(ctx, it.t.type, it.t.lvl, it.t.cx * T, it.t.cy * T, T, it.t.aim, time + it.t.id,
            { g: st.rules >= 4 ? it.t.g : null, kup: st.rules >= 4 ? LG.kupLv(st, it.t.type) : 0,
              pose: poseAt(it.t.cx, it.t.cy, it.t.aim) });
          ctx.restore();
        }
        if (it.t && it.t.sh) drawShine(ctx, it.t.cx * T, (it.t.cy - 0.2) * T, T, time + it.t.id);
        if (it.t && self.spot && it.t.id === self.spot && time >= (self.spotAt || 0)) drawSpot(ctx, it.t.cx * T, (it.t.cy - 0.62) * T, T, time);
        else if (it.e) drawE(it.e);
        else if (it.lamp) drawLamp(ctx, geo.goal.x * T, geo.goal.y * T, T, time, st.lives / st.maxLives, self.lampHurt);
        else if (it.ghost) { ctx.save(); ctx.globalAlpha = .58; drawTower(ctx, it.ghost.type, it.ghost.level, (it.ghost.x+.5)*T, (it.ghost.y+.5)*T, T, -1.2, time, {g:it.ghost.grade}); ctx.restore(); }
      });
      function drawE(e) {
        if (e.frz > 0) {
          // shut in a block of ice
          var ir = Math.max(.24, LG.ENEMIES[e.type].r * 1.25) * T, ex = e.x * T, ey = e.y * T;
          drawEnemy(ctx, e.type, ex, ey, T, 2, { wob: 1, dx: e.dx, dy: e.dy, hpFrac: e.hp / e.maxHp });
          ctx.save(); ctx.lineJoin = 'round'; ctx.globalAlpha = .62; ctx.fillStyle = '#a9e6ff'; ctx.strokeStyle = '#effbff'; ctx.lineWidth = Math.max(1.2, T * .035);
          ctx.beginPath(); ctx.moveTo(ex - ir * .7, ey + ir); ctx.lineTo(ex - ir * 1.05, ey - ir * .2); ctx.lineTo(ex - ir * .5, ey - ir * 1.15); ctx.lineTo(ex + ir * .45, ey - ir * 1.2); ctx.lineTo(ex + ir * 1.05, ey - ir * .1); ctx.lineTo(ex + ir * .75, ey + ir); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .95; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ex - ir * .55, ey - ir * .75); ctx.lineTo(ex - ir * .75, ey + ir * .1); ctx.moveTo(ex - ir * .2, ey - ir * .8); ctx.lineTo(ex - ir * .3, ey - ir * .4); ctx.stroke(); ctx.restore();
          return;
        }
        drawEnemy(ctx, e.type, e.x * T, e.y * T, T, time, { wob: e.wob, dx: e.dx, dy: e.dy, slow: e.slow > 0, flash: e.flash, hpFrac: e.hp / e.maxHp, shFrac: e.shMax ? e.sh / e.shMax : 0 });
      }
      st.enemies.forEach(function (e) { if (e.flying) drawE(e); });
      // goblin fire running up the path
      (st.walk || []).forEach(function (w) {
        var wx = w.x * T, wy = w.y * T;
        if (!steady) { burst(w.x, w.y + .1, 1, '#7dffb0', .9, .07, .45); burst(w.x, w.y, 1, '#eafff2', .5, .035, .3); }
        ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, '#4fffa0', wx, wy, T * .95, .55); ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(wx, wy); if (!steady) ctx.rotate(Math.sin(time * 14) * .16); ctx.translate(-wx, -wy);
        ART.wonder(ctx, 'goblin', wx, wy + T * .16, T * .92, time); ctx.restore();
      });

      // beams
      st.towers.forEach(function (t) {
        var bd = LG.TOWERS[t.type];
        if (!t.beam || !bd || bd.kind !== 'beam') return;
        var tg = null;
        for (var i = 0; i < st.enemies.length; i++) if (st.enemies[i].id === t.beam) { tg = st.enemies[i]; break; }
        if (!tg) return;
        var lv = LG.effLv(st, t);
        var f = Math.min(1, t.beamT / (lv.ramp || 1));
        var bc = lanternColor(t.type), bn = parseInt(bc.slice(1), 16), brgb = (bn >> 16 & 255) + ',' + (bn >> 8 & 255) + ',' + (bn & 255);
        var x1 = t.cx * T + Math.cos(t.aim) * T * 0.06, y1 = (t.cy - 0.2) * T, x2 = tg.x * T, y2 = (tg.y - (tg.flying ? 0.12 : 0)) * T;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        if (t.type === 'prism') {
          // rainbow lens: the beam is split into bands that slide along it
          var segs = 7, sh = (self.time * 3) % 1;
          ctx.lineWidth = T * (0.08 + f * 0.12);
          for (var si = 0; si < segs; si++) {
            var u0 = Math.max(0, (si - 1 + sh) / segs), u1 = Math.min(1, (si + sh) / segs);
            ctx.strokeStyle = hexA(RAINBOW[si % RAINBOW.length], 0.35 + f * 0.4);
            ctx.beginPath(); ctx.moveTo(x1 + (x2 - x1) * u0, y1 + (y2 - y1) * u0); ctx.lineTo(x1 + (x2 - x1) * u1, y1 + (y2 - y1) * u1); ctx.stroke();
          }
        } else if (t.type === 'sun') {
          // little sun: a wide golden beam with sparks running down it
          ctx.strokeStyle = 'rgba(255,170,60,' + (0.2 + f * 0.3) + ')'; ctx.lineWidth = T * (0.16 + f * 0.22);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          for (var sk = 0; sk < 3; sk++) { var u = (self.time * 1.8 + sk / 3) % 1; ctx.fillStyle = 'rgba(255,245,200,0.9)'; circ(ctx, x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, T * 0.05); ctx.fill(); }
        } else if (t.type === 'honeypot') {
          // sunny honey pot: thick amber beam that wobbles like honey
          ctx.strokeStyle = 'rgba(255,190,40,' + (0.3 + f * 0.35) + ')'; ctx.lineWidth = T * (0.1 + f * 0.14 + 0.03 * Math.sin(self.time * 6));
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + T * 0.12 * Math.sin(self.time * 3), x2, y2); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(' + brgb + ',' + (0.25 + f * 0.35) + ')'; ctx.lineWidth = T * (0.08 + f * 0.14);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.strokeStyle = 'rgba(255,255,230,' + (0.6 + f * 0.4) + ')'; ctx.lineWidth = T * (0.025 + f * 0.04);
        ctx.stroke();
        drawGlow(ctx, bc, x2, y2, T * (0.3 + f * 0.35), 0.8);
        ctx.globalCompositeOperation = 'source-over';
      });

      // shots (special lanterns shoot their own kind of shot)
      var ttype = {};
      st.towers.forEach(function (t) { ttype[t.id] = t.type; });
      st.shots.forEach(function (s) {
        var from = ttype[s.tower];
        if (s.k === 'arc') {
          var p = Math.min(1, s.t / s.dur);
          if (s.star) {
            // a star out of the sky, straight down onto the crowd
            var ux = s.tx * T, uy = s.ty * T, q0 = p * p, gx = ux + (1 - q0) * T * 2.6, gy = uy - (1 - q0) * T * 6;
            ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgba(255,170,230,.55)'; ctx.lineWidth = T * .16; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + T * .55, gy - T * 1.27); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,250,220,.9)'; ctx.lineWidth = T * .06; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + T * .3, gy - T * .7); ctx.stroke();
            drawGlow(ctx, '#ffb8f0', gx, gy, T * .45, .9); ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = '#fff3b8'; ctx.strokeStyle = '#c0508f'; ctx.lineWidth = 1.5; star5(ctx, gx, gy, T * .2, p * 7); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,184,240,' + (.25 + p * .5) + ')'; ctx.lineWidth = 1.5; circ(ctx, ux, uy, s.splash * T * (1.25 - p * .45)); ctx.stroke();
            return;
          }
          var x = (s.sx + (s.tx - s.sx) * p) * T, yb = (s.sy + (s.ty - s.sy) * p) * T;
          var h = T * 1.3 * 4 * p * (1 - p);
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ell(ctx, x, yb, T * 0.08, T * 0.04); ctx.fill();
          if (from === 'meteor') {
            // shooting-star cannon: a falling star with a tail
            ctx.globalCompositeOperation = 'lighter';
            for (var ti = 1; ti <= 5; ti++) {
              var pq = Math.max(0, p - ti * 0.04), tx2 = (s.sx + (s.tx - s.sx) * pq) * T, ty2 = (s.sy + (s.ty - s.sy) * pq) * T - T * 1.3 * 4 * pq * (1 - pq);
              ctx.fillStyle = 'rgba(255,190,110,' + (0.5 - ti * 0.09) + ')'; circ(ctx, tx2, ty2, T * (0.08 - ti * 0.012)); ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = '#fff1b0'; ctx.strokeStyle = '#c0661f'; ctx.lineWidth = 1.5;
            star5(ctx, x, yb - h, T * 0.11, p * 6); ctx.fill(); ctx.stroke();
          } else {
            ctx.save(); ctx.translate(x, yb - h); ctx.rotate(p * 8);
            ctx.fillStyle = '#c98b4f'; ell(ctx, 0, T * 0.02, T * 0.08, T * 0.1); ctx.fill();
            ctx.fillStyle = '#6b4526'; ell(ctx, 0, -T * 0.06, T * 0.09, T * 0.05); ctx.fill();
            ctx.restore();
          }
          if (p > 0.6) { ctx.strokeStyle = 'rgba(255,180,90,' + (p - 0.6) + ')'; ctx.lineWidth = 1.5; circ(ctx, s.tx * T, s.ty * T, s.splash * T * (1.3 - p * 0.3)); ctx.stroke(); }
          return;
        }
        var ang = Math.atan2(s.ly - s.y, s.lx - s.x);
        var x0 = s.x * T, y0 = (s.y - 0.15) * T;
        ctx.globalCompositeOperation = 'lighter';
        if (s.bee) {
          var bw = Math.sin(self.time * 12 + s.id) * T * .04, up = Math.abs(Math.sin(self.time * 38 + s.id));
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(ctx, x0, y0 + T * .22, T * .07, T * .03); ctx.fill();
          ctx.fillStyle = 'rgba(240,252,255,.9)'; ell(ctx, x0 - T * .05, y0 + bw - T * .09, T * .06, T * (.03 + up * .03), -.5); ctx.fill(); ell(ctx, x0 + T * .05, y0 + bw - T * .09, T * .06, T * (.03 + up * .03), .5); ctx.fill();
          ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#4a2a08'; ctx.lineWidth = Math.max(1, T * .022); ell(ctx, x0, y0 + bw, T * .105, T * .078); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#4a2a08'; ctx.fillRect(x0 - T * .035, y0 + bw - T * .068, T * .028, T * .136); ctx.fillRect(x0 + T * .02, y0 + bw - T * .068, T * .028, T * .136);
        } else if (s.bow != null && from === 'rainbow') {
          ctx.lineCap = 'round';
          for (var rb = 0; rb < 6; rb++) { var off = (rb - 2.5) * T * .028; ctx.strokeStyle = RAINBOW[rb]; ctx.lineWidth = T * .032; ctx.beginPath(); ctx.moveTo(x0 - Math.sin(ang) * off, y0 + Math.cos(ang) * off); ctx.lineTo(x0 - Math.cos(ang) * T * .6 - Math.sin(ang) * off, y0 - Math.sin(ang) * T * .6 + Math.cos(ang) * off); ctx.stroke(); }
          drawGlow(ctx, '#ffffff', x0, y0, T * .26, 1);
        } else if (s.u && s.k === 'spark') {
          var uc = lanternColor(s.u); drawGlow(ctx, uc, x0, y0, T * .3, .9); ctx.strokeStyle = hexA(uc, .7); ctx.lineWidth = T * .07; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - Math.cos(ang) * T * .34, y0 - Math.sin(ang) * T * .34); ctx.stroke(); ctx.fillStyle = '#ffffff'; circ(ctx, x0, y0, T * .055); ctx.fill();
        } else if (s.k === 'spark' && from === 'ember') {
          // frost ember: a spinning ice shard with a cold trail
          ctx.strokeStyle = 'rgba(150,220,255,0.55)'; ctx.lineWidth = T * 0.06; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - Math.cos(ang) * T * 0.35, y0 - Math.sin(ang) * T * 0.35); ctx.stroke();
          drawGlow(ctx, '#9fe3ff', x0, y0, T * 0.22, 0.8);
          ctx.globalCompositeOperation = 'source-over';
          ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
          ctx.fillStyle = '#eaf8ff'; ctx.strokeStyle = '#5aa8d8'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(T * 0.09, 0); ctx.lineTo(0, T * 0.035); ctx.lineTo(-T * 0.06, 0); ctx.lineTo(0, -T * 0.035); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        } else if (s.k === 'spark') {
          drawGlow(ctx, '#ffb347', x0, y0, T * 0.28, 0.9);
          ctx.strokeStyle = 'rgba(255,190,90,0.6)'; ctx.lineWidth = T * 0.06; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - Math.cos(ang) * T * 0.3, y0 - Math.sin(ang) * T * 0.3); ctx.stroke();
          ctx.fillStyle = '#fffbe0'; circ(ctx, x0, y0, T * 0.05); ctx.fill();
        } else if (s.k === 'needle') {
          ctx.strokeStyle = 'rgba(255,255,235,0.95)'; ctx.lineWidth = T * 0.04; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - Math.cos(ang) * T * 0.45, y0 - Math.sin(ang) * T * 0.45); ctx.stroke();
          drawGlow(ctx, '#fff7c0', x0, y0, T * 0.2, 0.8);
        } else if (s.k === 'hive' && from === 'swarm') {
          // bee lantern: a little bee with wings that buzz
          var wz = Math.sin(time * 30 + s.tower) * T * 0.05;
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = 'rgba(255,255,255,0.75)'; ell(ctx, x0 + wz - T * 0.02, y0 - T * 0.045, T * 0.035, T * 0.02 + Math.abs(Math.sin(time * 40)) * T * 0.015); ctx.fill();
          ctx.fillStyle = '#ffd84a'; ell(ctx, x0 + wz, y0, T * 0.06, T * 0.04, ang); ctx.fill();
          ctx.strokeStyle = '#2b1a06'; ctx.lineWidth = Math.max(1, T * 0.018);
          ctx.beginPath(); ctx.moveTo(x0 + wz - T * 0.01, y0 - T * 0.035); ctx.lineTo(x0 + wz - T * 0.01, y0 + T * 0.035); ctx.moveTo(x0 + wz + T * 0.02, y0 - T * 0.03); ctx.lineTo(x0 + wz + T * 0.02, y0 + T * 0.03); ctx.stroke();
        } else if (s.k === 'hive') {
          var wx = Math.sin(time * 30 + s.tower) * T * 0.05;
          drawGlow(ctx, '#ffd84a', x0 + wx, y0, T * 0.14, 0.6);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#ffd84a'; circ(ctx, x0 + wx, y0, T * 0.045); ctx.fill();
          ctx.fillStyle = '#2b1a06'; ctx.fillRect(x0 + wx - T * 0.01, y0 - T * 0.04, T * 0.02, T * 0.08);
        }
        ctx.globalCompositeOperation = 'source-over';
      });

      // Crisp, local three-pronged contact marks are drawn after projectiles,
      // not another full-screen wash of light. Their warm/cold tint identifies the hit.
      contacts = contacts.filter(function (hit) {
        var u = (self.time-hit.at)/.16;
        if (u >= 1) return false;
        var f = steady ? .65 : Math.sin(Math.PI*Math.max(.08,u)), x=hit.x*T, y=hit.y*T;
        var frost = hit.kind === 'slow', hot = hit.kind === 'spark' || hit.kind === 'boom';
        ctx.save(); ctx.translate(x,y); ctx.rotate(hit.a);
        ctx.globalAlpha = (1-u)*.9; ctx.lineCap='round';
        ctx.strokeStyle = frost ? '#c9eeff' : hot ? '#ffdaa0' : '#fff7d4';
        ctx.lineWidth = Math.max(1,T*.032);
        var reach = T*(.13+f*.16);
        for (var ray=0;ray<3;ray++) {
          var angle = ray*TAU/3;
          ctx.beginPath();ctx.moveTo(Math.cos(angle)*T*.09,Math.sin(angle)*T*.09);
          ctx.lineTo(Math.cos(angle)*reach,Math.sin(angle)*reach);ctx.stroke();
        }
        ctx.restore(); return true;
      });

      // particles
      var keep = [];
      self.fx.forEach(function (p) {
        p.life -= dt; if (p.life <= 0) return;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= Math.pow(0.96, dt * 60);   // drag per 1/60 s, the same at any refresh rate
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.c; circ(ctx, p.x * T, p.y * T, p.s * T * (0.5 + p.life / p.max * 0.5)); ctx.fill();
        keep.push(p);
      });
      self.fx = keep; ctx.globalAlpha = 1;
      keep = [];
      // snowflakes from the snowstorm flower's pulse
      self.flakes = self.flakes.filter(function (fl) {
        fl.life -= dt; if (fl.life <= 0) return false;
        var q = 1 - fl.life / fl.max;
        ctx.globalAlpha = Math.max(0, fl.life / fl.max);
        ctx.strokeStyle = '#eaf8ff';
        for (var fi = 0; fi < 6; fi++) { var fa = fi / 6 * TAU + fl.rot; flake(ctx, (fl.x + Math.cos(fa) * fl.r * (0.3 + 0.7 * q)) * T, (fl.y + Math.sin(fa) * fl.r * (0.3 + 0.7 * q)) * T, T * 0.12, fl.rot + q * 3, Math.max(1, T * 0.025)); }
        ctx.globalAlpha = 1;
        return true;
      });
      // rainbow leaps, vortex spirals, reaped wisps: short shapes that belong to one wonder each
      self.arcs = (self.arcs || []).filter(function (b) {
        b.life -= dt; if (b.life <= 0) return false;
        var f = b.life / b.max, u = 1 - f; ctx.save(); ctx.lineCap = 'round';
        if (b.k === 'bow') {
          var mx = (b.x + b.x2) / 2 * T, my = (Math.min(b.y, b.y2) - .55) * T;
          ctx.globalAlpha = f;
          for (var r = 0; r < 6; r++) { ctx.strokeStyle = RAINBOW[r]; ctx.lineWidth = T * .045; ctx.beginPath(); ctx.moveTo(b.x * T, b.y * T - r * T * .035); ctx.quadraticCurveTo(mx, my - r * T * .06, b.x2 * T, b.y2 * T - r * T * .035); ctx.stroke(); }
        } else if (b.k === 'whirl') {
          ctx.globalAlpha = Math.min(1, f * 1.6); ctx.translate(b.x * T, b.y * T); ctx.rotate(u * 9);
          for (var a = 0; a < 3; a++) { ctx.rotate(TAU / 3); ctx.strokeStyle = a % 2 ? '#dff2ff' : '#6fb8ff'; ctx.lineWidth = T * .11 * f; ctx.beginPath(); for (var q = 0; q <= 14; q++) { var rr = b.r * T * (1 - u * .75) * q / 14, an = q * .24; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } ctx.stroke(); }
        } else if (b.k === 'reap') {
          ctx.globalAlpha = f; ctx.translate(b.x * T, b.y * T); ctx.rotate(-1.1 + u * 2.6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = T * .13 * f; ctx.beginPath(); ctx.arc(0, 0, T * .55, -.9, .9); ctx.stroke(); ctx.strokeStyle = '#c9a2ff'; ctx.lineWidth = T * .06 * f; ctx.beginPath(); ctx.arc(0, 0, T * .66, -.8, .8); ctx.stroke();
        } else if (b.k === 'fly') {
          // something small flies from here to there (a soul, a gift, a coin)
          var e = u * u * (3 - 2 * u), fx = b.x + (b.x2 - b.x) * e, fy = b.y + (b.y2 - b.y) * e - Math.sin(u * Math.PI) * .7;
          ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, b.c, fx * T, fy * T, T * .3, .9); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffffff'; circ(ctx, fx * T, fy * T, T * .06); ctx.fill();
        }
        ctx.restore(); return true;
      });
      // legend lightning: a jagged line through every shadow it hit, redrawn with new jags each frame
      self.bolts = self.bolts.filter(function (b) {
        b.life -= dt; if (b.life <= 0) return false;
        var f = b.life / b.max;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        [[b.c, 0.22, 0.9], ['#ffffff', 0.07, 1]].forEach(function (L) {
          ctx.strokeStyle = L[0]; ctx.lineWidth = L[1] * T * f; ctx.globalAlpha = L[2] * f; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(b.p[0] * T, b.p[1] * T);
          for (var q = 2; q < b.p.length; q += 2) {
            var ax = b.p[q - 2], ay = b.p[q - 1], bx = b.p[q], by = b.p[q + 1];
            for (var j = 1; j <= 3; j++) { var u = j / 4; ctx.lineTo((ax + (bx - ax) * u + (Math.random() - 0.5) * 0.35) * T, (ay + (by - ay) * u + (Math.random() - 0.5) * 0.35) * T); }
            ctx.lineTo(bx * T, by * T);
          }
          ctx.stroke();
        });
        ctx.restore();
        return true;
      });
      if (self.tint) {
        self.tint.life -= dt;
        if (self.tint.life <= 0) self.tint = null;
        else { ctx.fillStyle = 'rgba(' + self.tint.c + ',' + (0.22 * Math.min(1, self.tint.life / self.tint.max * 2)) + ')'; ctx.fillRect(-10, -10, LG.COLS * T + 20, LG.ROWS * T + 20); }
      }
      self.rings.forEach(function (r) {
        r.life -= dt; if (r.life <= 0) return;
        var f = 1 - r.life / r.max;
        ctx.strokeStyle = r.c; ctx.globalAlpha = (1 - f) * 0.9; ctx.lineWidth = r.w * T * (1 - f * 0.5);
        circ(ctx, r.x * T, r.y * T, r.r * T * (0.3 + f * 0.7)); ctx.stroke();
        keep.push(r);
      });
      self.rings = keep; ctx.globalAlpha = 1;
      keep = [];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      self.texts.forEach(function (t) {
        t.life -= dt; if (t.life <= 0) return;
        t.y += t.vy * dt; t.vy *= Math.pow(0.95, dt * 60);
        var f = t.life / t.max;
        var sc = f > 0.8 ? 1 + (f - 0.8) * 2 : 1;
        ctx.globalAlpha = Math.min(1, f * 2);
        ctx.font = '800 ' + Math.round(t.size * T * sc) + 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        ctx.lineWidth = Math.max(2, T * 0.07); ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(t.s, t.x * T, t.y * T); ctx.fillStyle = t.c; ctx.fillText(t.s, t.x * T, t.y * T);
        keep.push(t);
      });
      self.texts = keep; ctx.globalAlpha = 1;
      if (self.lampHurt > 0) self.lampHurt = Math.max(0, self.lampHurt - dt);
      if (self.flash > 0) {
        if (!steady) { ctx.fillStyle = 'rgba(255,40,40,' + self.flash * 0.5 + ')'; ctx.fillRect(-10, -10, LG.COLS * T + 20, LG.ROWS * T + 20); }
        self.flash = Math.max(0, self.flash - dt);
      }
      if (self.white > 0) {
        if (!steady) { ctx.fillStyle = 'rgba(255,255,255,' + self.white * 0.6 + ')'; ctx.fillRect(-10, -10, LG.COLS * T + 20, LG.ROWS * T + 20); }
        self.white = Math.max(0, self.white - dt * 1.5);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
    return self;
  }

  // a sparkle lantern: a slow rainbow ring and four tiny stars turning around it
  var RAINBOW = ['#ff8a8a', '#ffcf6a', '#fff27a', '#8cf59a', '#8fd8ff', '#c9a6ff'];
  function drawShine(g, x, y, T, time) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 6; i++) {
      var a0 = time * 0.9 + i * TAU / 6;
      g.strokeStyle = hexA(RAINBOW[i], 0.55); g.lineWidth = Math.max(1.5, T * 0.05);
      g.beginPath(); g.arc(x, y, T * 0.5, a0, a0 + TAU / 6 - 0.08); g.stroke();
    }
    for (var k = 0; k < 4; k++) {
      var a = -time * 1.4 + k * TAU / 4, r = T * (0.5 + 0.06 * Math.sin(time * 3 + k)), sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r * 0.8;
      var tw = 0.5 + 0.5 * Math.sin(time * 5 + k * 1.3), sz = T * (0.05 + 0.04 * tw);
      g.fillStyle = hexA(RAINBOW[(k * 2 + Math.floor(time)) % 6], 0.6 + 0.4 * tw);
      g.beginPath(); g.moveTo(sx, sy - sz * 2); g.lineTo(sx + sz * 0.6, sy - sz * 0.6); g.lineTo(sx + sz * 2, sy); g.lineTo(sx + sz * 0.6, sy + sz * 0.6);
      g.lineTo(sx, sy + sz * 2); g.lineTo(sx - sz * 0.6, sy + sz * 0.6); g.lineTo(sx - sz * 2, sy); g.lineTo(sx - sz * 0.6, sy - sz * 0.6); g.closePath(); g.fill();
    }
    g.restore();
  }

  // ---------------------------------------------------------------- garden decorations (title screen)
  // k: which of the twelve, (x, y): where it stands on the ground, s: about its height, gold: the second round shines golden
  function drawDeco(g, k, x, y, s, time, gold) {
    g.save();
    var G1 = gold ? '#f5c851' : null;
    function c(col) { return G1 && col !== '#000' ? mixGold(col) : col; }
    g.fillStyle = 'rgba(0,0,0,0.25)'; ell(g, x, y + s * 0.04, s * 0.45, s * 0.1); g.fill();
    var sway = Math.sin(time * 1.4 + k) * s * 0.03;
    if (k === 0) { // flower bed
      [[-0.32, 0, '#ff8fb1'], [-0.1, -0.06, '#ffd36a'], [0.12, 0.02, '#b9a2ff'], [0.32, -0.04, '#ff9f6a'], [0.0, 0.08, '#8fd8ff']].forEach(function (f, i) {
        var fx = x + f[0] * s + (i % 2 ? sway : -sway), fy = y + f[1] * s;
        g.strokeStyle = c('#4f8a45'); g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.moveTo(x + f[0] * s, y + s * 0.02); g.lineTo(fx, fy - s * 0.25); g.stroke();
        for (var p = 0; p < 5; p++) { var a = p * TAU / 5; g.fillStyle = c(f[2]); circ(g, fx + Math.cos(a) * s * 0.07, fy - s * 0.25 + Math.sin(a) * s * 0.07, s * 0.06); g.fill(); }
        g.fillStyle = c('#fff3b0'); circ(g, fx, fy - s * 0.25, s * 0.04); g.fill();
      });
    } else if (k === 1) { // mushroom family
      [[-0.22, 0.55, '#ff7a6a'], [0.12, 0.8, '#ffb36a'], [0.34, 0.42, '#ff8fb1']].forEach(function (m) {
        var mx = x + m[0] * s, h = m[1] * s;
        g.fillStyle = c('#f4ead2'); rrect(g, mx - s * 0.06, y - h * 0.55, s * 0.12, h * 0.55, s * 0.04); g.fill();
        g.fillStyle = c(m[2]); g.beginPath(); g.ellipse(mx, y - h * 0.55, h * 0.3, h * 0.24, 0, Math.PI, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)'; circ(g, mx - h * 0.1, y - h * 0.65, h * 0.04); g.fill(); circ(g, mx + h * 0.1, y - h * 0.62, h * 0.035); g.fill();
      });
    } else if (k === 2) { // stepping stones
      [[-0.32, 0.02], [0, -0.04], [0.32, 0.03]].forEach(function (p) { g.fillStyle = c('#9aa4a0'); ell(g, x + p[0] * s, y + p[1] * s - s * 0.05, s * 0.14, s * 0.07); g.fill(); g.fillStyle = c('#c3ccc8'); ell(g, x + p[0] * s, y + p[1] * s - s * 0.07, s * 0.1, s * 0.045); g.fill(); });
    } else if (k === 3) { // stone lantern
      g.fillStyle = c('#8d958f'); rrect(g, x - s * 0.08, y - s * 0.5, s * 0.16, s * 0.5, s * 0.03); g.fill();
      g.fillStyle = c('#a7afa9'); rrect(g, x - s * 0.2, y - s * 0.08, s * 0.4, s * 0.08, s * 0.02); g.fill();
      g.fillStyle = c('#a7afa9'); rrect(g, x - s * 0.17, y - s * 0.78, s * 0.34, s * 0.3, s * 0.04); g.fill();
      g.fillStyle = '#ffd36a'; rrect(g, x - s * 0.08, y - s * 0.72, s * 0.16, s * 0.16, s * 0.02); g.fill();
      g.fillStyle = c('#7d857f'); g.beginPath(); g.moveTo(x - s * 0.28, y - s * 0.78); g.lineTo(x, y - s * 0.98); g.lineTo(x + s * 0.28, y - s * 0.78); g.closePath(); g.fill();
      g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffcf6a', x, y - s * 0.64, s * 0.45, 0.35 + 0.1 * Math.sin(time * 2)); g.globalCompositeOperation = 'source-over';
    } else if (k === 4) { // little pond
      g.fillStyle = c('#5d7a6e'); ell(g, x, y - s * 0.06, s * 0.5, s * 0.17); g.fill();
      g.fillStyle = c('#4aa3c8'); ell(g, x, y - s * 0.07, s * 0.44, s * 0.13); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1; var rp = (time * 0.5) % 1;
      ell(g, x - s * 0.1, y - s * 0.07, s * 0.08 + rp * s * 0.14, s * 0.03 + rp * s * 0.04); g.globalAlpha = 1 - rp; g.stroke(); g.globalAlpha = 1;
      g.fillStyle = c('#6fbf6a'); ell(g, x + s * 0.2, y - s * 0.08, s * 0.08, s * 0.035); g.fill();
    } else if (k === 5) { // wind chime on a little post
      g.strokeStyle = c('#7a6142'); g.lineWidth = Math.max(1.5, s * 0.05);
      g.beginPath(); g.moveTo(x - s * 0.18, y); g.lineTo(x - s * 0.18, y - s * 0.85); g.lineTo(x + s * 0.18, y - s * 0.85); g.stroke();
      for (var w = 0; w < 3; w++) {
        var wx = x + s * (0.04 + w * 0.07), sw2 = Math.sin(time * 2.2 + w) * s * 0.04;
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(wx, y - s * 0.85); g.lineTo(wx + sw2, y - s * (0.55 - w * 0.05)); g.stroke();
        g.fillStyle = c(['#8fd8ff', '#ffd36a', '#b9a2ff'][w]); rrect(g, wx + sw2 - s * 0.025, y - s * (0.55 - w * 0.05), s * 0.05, s * 0.16, s * 0.02); g.fill();
      }
    } else if (k === 6) { // tree with a swing
      g.fillStyle = c('#7a6142'); rrect(g, x - s * 0.42, y - s * 0.75, s * 0.1, s * 0.75, s * 0.03); g.fill();
      g.fillStyle = c('#3f7a4a'); circ(g, x - s * 0.35, y - s * 0.85, s * 0.3); g.fill(); circ(g, x - s * 0.1, y - s * 0.9, s * 0.25); g.fill();
      var sx = x + s * 0.02 + Math.sin(time * 1.6) * s * 0.06;
      g.strokeStyle = c('#d8c79a'); g.lineWidth = 1; g.beginPath(); g.moveTo(x - s * 0.06, y - s * 0.86); g.lineTo(sx - s * 0.08, y - s * 0.25); g.moveTo(x + s * 0.1, y - s * 0.86); g.lineTo(sx + s * 0.08, y - s * 0.25); g.stroke();
      g.fillStyle = c('#a5794a'); rrect(g, sx - s * 0.12, y - s * 0.27, s * 0.24, s * 0.05, s * 0.02); g.fill();
    } else if (k === 7) { // firefly jar
      g.fillStyle = 'rgba(190,230,220,0.35)'; rrect(g, x - s * 0.16, y - s * 0.5, s * 0.32, s * 0.5, s * 0.08); g.fill();
      g.strokeStyle = c('#cfe8e0'); g.lineWidth = 1; rrect(g, x - s * 0.16, y - s * 0.5, s * 0.32, s * 0.5, s * 0.08); g.stroke();
      g.fillStyle = c('#a5794a'); rrect(g, x - s * 0.13, y - s * 0.58, s * 0.26, s * 0.08, s * 0.02); g.fill();
      g.globalCompositeOperation = 'lighter';
      for (var ff = 0; ff < 4; ff++) drawGlow(g, '#e8ff9a', x + Math.sin(time * 1.3 + ff * 2) * s * 0.08, y - s * (0.15 + 0.08 * ff) + Math.cos(time + ff) * s * 0.04, s * 0.09, 0.5 + 0.4 * Math.sin(time * 3 + ff));
      g.globalCompositeOperation = 'source-over';
    } else if (k === 8) { // wooden bench
      g.fillStyle = c('#a5794a'); rrect(g, x - s * 0.4, y - s * 0.3, s * 0.8, s * 0.07, s * 0.02); g.fill();
      rrect(g, x - s * 0.4, y - s * 0.52, s * 0.8, s * 0.07, s * 0.02); g.fill();
      g.fillStyle = c('#7a5a36'); [-0.34, 0.3].forEach(function (lx) { rrect(g, x + lx * s, y - s * 0.52, s * 0.05, s * 0.52, s * 0.01); g.fill(); });
    } else if (k === 9) { // flower arch
      g.strokeStyle = c('#7a6142'); g.lineWidth = Math.max(2, s * 0.07);
      g.beginPath(); g.moveTo(x - s * 0.35, y); g.lineTo(x - s * 0.35, y - s * 0.55); g.arc(x, y - s * 0.55, s * 0.35, Math.PI, TAU); g.lineTo(x + s * 0.35, y); g.stroke();
      for (var fl = 0; fl < 9; fl++) { var fa = Math.PI + fl * Math.PI / 8; g.fillStyle = c(['#ff8fb1', '#fff3b0', '#ffb36a'][fl % 3]); circ(g, x + Math.cos(fa) * s * 0.35, y - s * 0.55 + Math.sin(fa) * s * 0.35, s * 0.06); g.fill(); }
    } else if (k === 10) { // butterflies
      for (var b = 0; b < 3; b++) {
        var bx = x + Math.sin(time * 0.8 + b * 2.1) * s * 0.35, by = y - s * (0.4 + 0.15 * b) + Math.cos(time * 1.1 + b) * s * 0.1, fl2 = Math.abs(Math.sin(time * 9 + b)) * 0.8 + 0.2;
        g.fillStyle = c(['#ffb36a', '#8fd8ff', '#ff8fb1'][b]);
        ell(g, bx - s * 0.06 * fl2, by, s * 0.06 * fl2, s * 0.045); g.fill(); ell(g, bx + s * 0.06 * fl2, by, s * 0.06 * fl2, s * 0.045); g.fill();
        g.fillStyle = '#3a3a3a'; ell(g, bx, by, s * 0.012, s * 0.04); g.fill();
      }
    } else { // starlight fountain
      g.fillStyle = c('#a7afa9'); ell(g, x, y - s * 0.08, s * 0.42, s * 0.12); g.fill();
      g.fillStyle = c('#4aa3c8'); ell(g, x, y - s * 0.1, s * 0.36, s * 0.08); g.fill();
      g.fillStyle = c('#a7afa9'); rrect(g, x - s * 0.05, y - s * 0.5, s * 0.1, s * 0.42, s * 0.03); g.fill();
      g.globalCompositeOperation = 'lighter';
      for (var d = 0; d < 6; d++) { var dp = (time * 0.7 + d / 6) % 1, da = d * TAU / 6; drawGlow(g, '#bfe8ff', x + Math.cos(da) * s * 0.3 * dp, y - s * 0.52 + s * 0.45 * dp * dp - s * 0.2 * dp, s * 0.06, 0.8 * (1 - dp)); }
      drawGlow(g, '#fff7c0', x, y - s * 0.55, s * 0.18, 0.5 + 0.3 * Math.sin(time * 3)); g.globalCompositeOperation = 'source-over';
    }
    if (gold) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffd36a', x, y - s * 0.35, s * 0.55, 0.18 + 0.08 * Math.sin(time * 2 + k)); g.globalCompositeOperation = 'source-over'; }
    g.restore();
  }
  function mixGold(hex) {
    if (hex.charAt(0) !== '#' || hex.length !== 7) return hex;
    var r = parseInt(hex.slice(1, 3), 16), gg = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    r = Math.round(r * 0.45 + 245 * 0.55); gg = Math.round(gg * 0.45 + 200 * 0.55); b = Math.round(b * 0.45 + 81 * 0.55);
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }
  // the title garden: where each of the twelve stands on the 340 x 240 picture, kept clear of the lanterns and the path
  var DECO_SPOTS = [[30, 118, 36], [308, 112, 36], [116, 164, 30], [22, 76, 40], [222, 176, 34], [320, 66, 38], [70, 42, 40], [256, 120, 30], [318, 182, 32], [170, 40, 36], [124, 112, 34], [272, 38, 30]];
  function drawGardenDeco(g, n, w, h, time) {
    if (!(n > 0)) return;
    var order = [];
    for (var i = 0; i < Math.min(n, DECO_SPOTS.length); i++) order.push(i);
    order.sort(function (a, b) { return DECO_SPOTS[a][1] - DECO_SPOTS[b][1]; });
    order.forEach(function (k) { var p = DECO_SPOTS[k]; drawDeco(g, k, p[0] * w / 340, p[1] * h / 240, p[2], time, n > k + DECO_SPOTS.length); });
  }

  // small icon canvases (UI)
  function iconCanvas(cv, kind, type, lvl, grade) {
    var dpr = Math.min(3, root.devicePixelRatio || 1);
    var w = cv.clientWidth || parseInt(cv.style.width, 10) || 40;
    if (D3.on && D3.icon(cv, kind, type, lvl, w, dpr)) return;
    cv.width = w * dpr; cv.height = w * dpr;
    var g = cv.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    if (kind === 'tower') {
      g.globalCompositeOperation = 'lighter'; drawGlow(g, lanternColor(type), w / 2, w * 0.45, w * 0.5, 0.35); g.globalCompositeOperation = 'source-over';
      if (LG.TOWERS[type] && LG.TOWERS[type].uniq) ART.wonder(g, type, w / 2, w * 0.76, w * 0.72, 0.9);   // a wonder is taller than a tile
      else drawTower(g, type, Math.min(2, lvl || 0), w / 2, w * 0.58, w * 0.95, -1.0, 1.3, { noBase: !!grade, g: grade });
    } else {
      var def = LG.ENEMIES[type];
      var T = w / (def.r * 2.9 + (def.flying ? 0.5 : 0.25));
      drawEnemy(g, type, w / 2, w * (def.flying ? 0.6 : 0.5), T, 0.5, { dx: 0, dy: 1, icon: true });
    }
  }
  function mapThumb(cv, mapIdx, rules) {
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    var w = cv.clientWidth || 76;
    var T = w / LG.COLS;
    cv.width = Math.round(w * dpr); cv.height = Math.round(T * LG.ROWS * dpr);
    var g = cv.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    drawBackground(g, mapIdx, T, { thumb: true, rules:rules });
    var geo = LG.mapGeo(mapIdx, rules);
    drawLamp(g, geo.goal.x * T, geo.goal.y * T, T * 1.3, 0, 1, 0);
  }

  root.LGR = { drawShine: drawShine, drawDeco: drawDeco, drawGardenDeco: drawGardenDeco, DECO_N: DECO_SPOTS.length, tierColor: tierColor, lanternColor: lanternColor, create: create, drawTower: drawTower, drawEnemy: drawEnemy, drawLamp: drawLamp, drawBackground: drawBackground, iconCanvas: iconCanvas, mapThumb: mapThumb, drawGlow: drawGlow };
})(typeof window !== 'undefined' ? window : this);
