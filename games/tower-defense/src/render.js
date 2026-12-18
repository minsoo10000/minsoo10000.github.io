/* 등불 정원 — canvas renderer. All art is drawn in code. */
(function (root) {
  'use strict';
  var LG = root.LG;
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
    opts = opts || {};
    var geo = LG.mapGeo(mapIdx);
    var W = LG.COLS * T, H = LG.ROWS * T;
    // generated maps ('gYYYYMMDD') get a number from their id and the tint of their theme
    var mn = typeof mapIdx === 'number' ? mapIdx : LG.hashSeed(String(mapIdx)) % 9973;
    var R = srand(9000 + mn * 77);
    var tint = (LG.getMap(mapIdx) || {}).tint || ['#173225', '#1a2d2a', '#14302e', '#132a26', '#1c1f2c'][mapIdx] || '#173225';
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, tint); gr.addColorStop(1, '#0c1a14');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // grass mottling
    for (var i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(120,180,120,' + (0.025 + R() * 0.04) + ')';
      circ(g, R() * W, R() * H, T * (0.3 + R() * 0.9)); g.fill();
    }
    g.strokeStyle = 'rgba(150,210,150,0.13)'; g.lineWidth = Math.max(1, T * 0.03);
    for (i = 0; i < 260; i++) {
      var bx = R() * W, by = R() * H, bl = T * (0.08 + R() * 0.1);
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (R() - 0.5) * bl * 0.6, by - bl); g.stroke();
    }
    // buildable tile hints
    if (!opts.thumb) {
      g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 1;
      for (var y = 0; y < LG.ROWS; y++) for (var x = 0; x < LG.COLS; x++) if (LG.isBuildable(mapIdx, x, y)) {
        rrect(g, x * T + T * 0.08, y * T + T * 0.08, T * 0.84, T * 0.84, T * 0.18); g.stroke();
      }
    }
    // water
    for (y = 0; y < LG.ROWS; y++) for (x = 0; x < LG.COLS; x++) if (geo.grid[y][x] === 'W') {
      g.fillStyle = '#0f3346'; rrect(g, x * T - T * 0.04, y * T - T * 0.04, T * 1.08, T * 1.08, T * 0.3); g.fill();
    }
    for (y = 0; y < LG.ROWS; y++) for (x = 0; x < LG.COLS; x++) if (geo.grid[y][x] === 'W') {
      g.fillStyle = '#14465c'; rrect(g, x * T + T * 0.06, y * T + T * 0.06, T * 0.88, T * 0.88, T * 0.28); g.fill();
      g.strokeStyle = 'rgba(160,220,255,0.25)'; g.lineWidth = Math.max(1, T * 0.03);
      for (var k = 0; k < 2; k++) {
        var wy = y * T + T * (0.3 + k * 0.35 + R() * 0.1), wx = x * T + T * (0.15 + R() * 0.3);
        g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + T * 0.15, wy - T * 0.06, wx + T * 0.3, wy); g.stroke();
      }
    }
    // path
    geo.paths.forEach(function (p) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); p.pts.forEach(function (pt, j) { if (j) g.lineTo(pt.x * T, pt.y * T); else g.moveTo(pt.x * T, pt.y * T); });
      g.strokeStyle = '#2a2219'; g.lineWidth = T * 0.92; g.stroke();
      g.strokeStyle = '#4f4130'; g.lineWidth = T * 0.78; g.stroke();
      g.strokeStyle = '#5e4d38'; g.lineWidth = T * 0.5; g.stroke();
    });
    geo.paths.forEach(function (p) {
      for (var d = 0; d < p.total; d += 0.22) {
        var pp = LG.pathPos(p, d);
        var ox = (R() - 0.5) * 0.6, oy = (R() - 0.5) * 0.6;
        g.fillStyle = R() < 0.5 ? 'rgba(130,112,86,0.55)' : 'rgba(40,32,22,0.45)';
        ell(g, (pp.x + ox) * T, (pp.y + oy) * T, T * (0.04 + R() * 0.05), T * (0.03 + R() * 0.03), R() * 3); g.fill();
      }
    });
    // deco
    var decos = [];
    for (y = 0; y < LG.ROWS; y++) for (x = 0; x < LG.COLS; x++) { var c = geo.grid[y][x]; if ('TRMF'.indexOf(c) >= 0) decos.push([c, x, y]); }
    decos.sort(function (a, b) { return a[2] - b[2]; });
    decos.forEach(function (d) {
      var cx = (d[1] + 0.5) * T, cy = (d[2] + 0.5) * T;
      if (d[0] === 'T') {
        g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, cx + T * 0.05, cy + T * 0.3, T * 0.42, T * 0.16); g.fill();
        g.fillStyle = '#3a2a1c'; g.fillRect(cx - T * 0.05, cy, T * 0.1, T * 0.3);
        var blobs = [[0, -0.05, 0.36], [-0.2, 0.08, 0.26], [0.2, 0.08, 0.26], [0, -0.25, 0.25]];
        blobs.forEach(function (b) { g.fillStyle = '#163d26'; circ(g, cx + b[0] * T, cy + b[1] * T, b[2] * T); g.fill(); });
        blobs.forEach(function (b) { g.fillStyle = '#24563a'; circ(g, cx + b[0] * T - T * 0.05, cy + b[1] * T - T * 0.06, b[2] * T * 0.62); g.fill(); });
        g.fillStyle = 'rgba(160,230,170,0.12)'; circ(g, cx - T * 0.1, cy - T * 0.25, T * 0.1); g.fill();
      } else if (d[0] === 'R') {
        g.fillStyle = 'rgba(0,0,0,0.3)'; ell(g, cx, cy + T * 0.25, T * 0.38, T * 0.13); g.fill();
        g.fillStyle = '#3c4650'; g.beginPath();
        g.moveTo(cx - T * 0.36, cy + T * 0.22); g.lineTo(cx - T * 0.28, cy - T * 0.12); g.lineTo(cx - T * 0.02, cy - T * 0.3);
        g.lineTo(cx + T * 0.3, cy - T * 0.14); g.lineTo(cx + T * 0.38, cy + T * 0.22); g.closePath(); g.fill();
        g.fillStyle = '#56636e'; g.beginPath();
        g.moveTo(cx - T * 0.26, cy - T * 0.1); g.lineTo(cx - T * 0.02, cy - T * 0.27); g.lineTo(cx + T * 0.12, cy - T * 0.05); g.lineTo(cx - T * 0.12, cy + T * 0.05); g.closePath(); g.fill();
      } else if (d[0] === 'M') {
        var R2 = srand(d[1] * 31 + d[2] * 7 + mn);
        for (var m = 0; m < 3; m++) {
          var mx = cx + (R2() - 0.5) * T * 0.6, my = cy + (R2() - 0.3) * T * 0.5, ms = T * (0.1 + R2() * 0.1);
          var col = R2() < 0.5 ? '#5ef0d0' : '#ff9ad5';
          g.globalCompositeOperation = 'lighter'; drawGlow(g, col, mx, my - ms * 0.4, ms * 3.2, 0.35); g.globalCompositeOperation = 'source-over';
          g.fillStyle = '#d8d0c0'; g.fillRect(mx - ms * 0.18, my - ms * 0.3, ms * 0.36, ms * 0.9);
          g.fillStyle = col; ell(g, mx, my - ms * 0.35, ms, ms * 0.6); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.6)'; circ(g, mx - ms * 0.35, my - ms * 0.5, ms * 0.14); g.fill();
        }
      } else if (d[0] === 'F') {
        var R3 = srand(d[1] * 13 + d[2] * 17 + mn);
        for (var f = 0; f < 5; f++) {
          g.fillStyle = ['#ffd6e8', '#fff4a8', '#c8e6ff', '#ffffff'][Math.floor(R3() * 4)];
          circ(g, cx + (R3() - 0.5) * T * 0.8, cy + (R3() - 0.5) * T * 0.8, T * 0.035); g.fill();
        }
      }
    });
    if (!opts.thumb) {
      var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,4,8,0.5)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }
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
    var def = LG.TOWERS[type], tint = null, origType = type;
    if (def && def.look) { tint = def.tint; type = def.look; }
    var s = T, grade = opt.g || lvl + 1, kup = opt.kup || 0;
    if (!opt.noBase) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, x, y + s * 0.28, s * 0.38, s * 0.13); g.fill();
      g.fillStyle = kup >= 30 ? '#5a4a2a' : '#34413d'; ell(g, x, y + s * 0.2, s * 0.34, s * 0.15); g.fill();
      g.fillStyle = kup >= 30 ? '#8a7440' : kup >= 10 ? '#5d7a6e' : '#4f625c'; ell(g, x, y + s * 0.16, s * 0.3, s * 0.12); g.fill();
      if (tint) { g.strokeStyle = hexA(tint, 0.9); g.lineWidth = Math.max(1, s * 0.035); ell(g, x, y + s * 0.16, s * 0.3, s * 0.12); g.stroke(); }
      if (grade <= 3) {
        for (var p = 0; p < grade; p++) { g.fillStyle = '#ffcf5a'; circ(g, x + (p - (grade - 1) / 2) * s * 0.13, y + s * 0.33, s * 0.035); g.fill(); }
      }
    }
    // a lantern grows a little with every ten kind levels, up to a third bigger
    var grow = 1 + Math.min(0.33, Math.floor(kup / 10) * 0.05);
    if (grow > 1) { g.save(); g.translate(x, y + s * 0.15); g.scale(grow, grow); g.translate(-x, -(y + s * 0.15)); }
    var L = Math.min(lvl, 2);
    if (type === 'spark') {
      g.strokeStyle = '#4fa35a'; g.lineWidth = s * 0.06; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y + s * 0.15); g.quadraticCurveTo(x - s * 0.06, y - s * 0.02, x, y - s * 0.16); g.stroke();
      var leaves = 2 + L;
      for (var i = 0; i < leaves; i++) {
        var side = i % 2 ? 1 : -1, ly = y + s * (0.08 - i * 0.07);
        g.fillStyle = i % 2 ? '#5fbf6a' : '#4aa357';
        ell(g, x + side * s * 0.12, ly, s * 0.11, s * 0.05, side * 0.5); g.fill();
      }
      var fl = 1 + Math.sin(time * 9 + x) * 0.08;
      var br = s * (0.14 + L * 0.025) * fl;
      var gr = g.createRadialGradient(x, y - s * 0.24, 0, x, y - s * 0.24, br);
      gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.45, '#ffd060'); gr.addColorStop(1, '#ff7a2a');
      g.fillStyle = gr; g.beginPath();
      g.moveTo(x, y - s * 0.24 - br * 1.6);
      g.quadraticCurveTo(x + br * 1.1, y - s * 0.24 - br * 0.2, x, y - s * 0.24 + br);
      g.quadraticCurveTo(x - br * 1.1, y - s * 0.24 - br * 0.2, x, y - s * 0.24 - br * 1.6); g.fill();
      if (L >= 2) { for (i = 0; i < 3; i++) { var a = time * 2 + i * 2.1; g.fillStyle = '#ffcf5a'; circ(g, x + Math.cos(a) * s * 0.26, y - s * 0.2 + Math.sin(a) * s * 0.1, s * 0.03); g.fill(); } }
    } else if (type === 'mortar') {
      g.fillStyle = '#6b4526'; rrect(g, x - s * 0.24, y - s * 0.08, s * 0.48, s * 0.26, s * 0.08); g.fill();
      g.fillStyle = '#87582f'; rrect(g, x - s * 0.22, y - s * 0.08, s * 0.44, s * 0.08, s * 0.04); g.fill();
      if (L >= 1) { g.fillStyle = '#9aa4a8'; g.fillRect(x - s * 0.24, y + s * 0.02, s * 0.48, s * 0.035); }
      if (L >= 2) { g.fillStyle = '#c8b070'; g.fillRect(x - s * 0.24, y + s * 0.1, s * 0.48, s * 0.035); }
      g.save(); g.translate(x, y - s * 0.06);
      var dir = Math.cos(aim) >= 0 ? 1 : -1;
      g.scale(dir, 1); g.rotate(-0.75);
      g.fillStyle = '#3e2a18'; rrect(g, -s * 0.07, -s * 0.09, s * (0.36 + L * 0.03), s * 0.18, s * 0.06); g.fill();
      g.fillStyle = '#56391f'; rrect(g, -s * 0.07, -s * 0.09, s * (0.36 + L * 0.03), s * 0.06, s * 0.03); g.fill();
      g.fillStyle = '#c98b4f'; circ(g, s * (0.3 + L * 0.03), 0, s * 0.08); g.fill();
      g.fillStyle = '#7a4f26'; ell(g, s * (0.26 + L * 0.03), 0, s * 0.05, s * 0.1); g.fill();
      g.restore();
    } else if (type === 'frost') {
      g.strokeStyle = '#4c8f78'; g.lineWidth = s * 0.05;
      g.beginPath(); g.moveTo(x, y + s * 0.15); g.lineTo(x, y - s * 0.08); g.stroke();
      var n = 6 + L * 2, rot = time * 0.6;
      for (var k = 0; k < n; k++) {
        var aa = rot + k / n * TAU;
        g.fillStyle = k % 2 ? '#bfeaff' : '#8fd8ff';
        ell(g, x + Math.cos(aa) * s * 0.15, y - s * 0.12 + Math.sin(aa) * s * 0.1, s * (0.11 + L * 0.015), s * 0.05, aa); g.fill();
      }
      g.fillStyle = '#ffffff'; circ(g, x, y - s * 0.12, s * 0.07); g.fill();
      if (L >= 2) { g.strokeStyle = 'rgba(200,240,255,0.7)'; g.lineWidth = s * 0.02; circ(g, x, y - s * 0.12, s * 0.3); g.stroke(); }
    } else if (type === 'needle') {
      g.strokeStyle = '#5f9a55'; g.lineWidth = s * 0.05;
      g.beginPath(); g.moveTo(x, y + s * 0.15); g.quadraticCurveTo(x + s * 0.06, y, x, y - s * 0.16); g.stroke();
      g.fillStyle = '#4aa357'; ell(g, x - s * 0.1, y + s * 0.06, s * 0.12, s * 0.04, -0.4); g.fill();
      var hr = s * (0.2 + L * 0.03), hx = x, hy = y - s * 0.26;
      var spokes = 14 + L * 4;
      g.strokeStyle = 'rgba(255,255,240,0.85)'; g.lineWidth = Math.max(1, s * 0.018);
      for (k = 0; k < spokes; k++) {
        var a2 = k / spokes * TAU + time * 0.2;
        g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(a2) * hr, hy + Math.sin(a2) * hr); g.stroke();
        g.fillStyle = L >= 2 ? '#ffe680' : '#ffffff';
        circ(g, hx + Math.cos(a2) * hr, hy + Math.sin(a2) * hr, s * 0.025); g.fill();
      }
      g.fillStyle = '#d9cf8a'; circ(g, hx, hy, s * 0.05); g.fill();
      // aim tick
      g.strokeStyle = 'rgba(255,240,180,0.6)'; g.lineWidth = s * 0.03;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(aim) * hr * 1.25, hy + Math.sin(aim) * hr * 1.25); g.stroke();
    } else if (type === 'lens') {
      g.strokeStyle = '#8a6a32'; g.lineWidth = s * 0.05;
      g.beginPath(); g.moveTo(x - s * 0.15, y + s * 0.16); g.lineTo(x, y - s * 0.12); g.lineTo(x + s * 0.15, y + s * 0.16);
      g.moveTo(x, y + s * 0.16); g.lineTo(x, y - s * 0.12); g.stroke();
      var lx = x + Math.cos(aim) * s * 0.06, ly = y - s * 0.2 + Math.sin(aim) * s * 0.04;
      var lr = s * (0.17 + L * 0.02);
      var squash = 0.55 + Math.abs(Math.sin(aim)) * 0.45;
      g.fillStyle = '#c9a24a'; ell(g, lx, ly, lr * 1.12, lr * 1.12 * squash, aim + Math.PI / 2); g.fill();
      var lg = g.createRadialGradient(lx - lr * 0.3, ly - lr * 0.3, 0, lx, ly, lr);
      lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.5, '#cdeeff'); lg.addColorStop(1, '#6fb6d6');
      g.fillStyle = lg; ell(g, lx, ly, lr * 0.92, lr * 0.92 * squash, aim + Math.PI / 2); g.fill();
      if (L >= 1) { g.strokeStyle = '#e6c46a'; g.lineWidth = s * 0.02; ell(g, lx, ly, lr * 1.25, lr * 1.25 * squash, aim + Math.PI / 2); g.stroke(); }
    } else if (type === 'hive') {
      var hs = s * (0.26 + L * 0.03);
      for (k = 0; k < 4; k++) {
        g.fillStyle = k % 2 ? '#e0a92e' : '#f2c14a';
        ell(g, x, y + s * 0.08 - k * hs * 0.32, hs * (1 - k * 0.18), hs * 0.22); g.fill();
      }
      g.fillStyle = '#3a2610'; ell(g, x, y + s * 0.02, hs * 0.18, hs * 0.13); g.fill();
      if (L >= 2) { g.fillStyle = '#ffb21c'; ell(g, x + hs * 0.6, y + s * 0.1, s * 0.03, s * 0.06); g.fill(); }
      var bees = 2 + L;
      for (k = 0; k < bees; k++) {
        var ba = time * (2 + k * 0.3) + k * 2;
        var bx2 = x + Math.cos(ba) * s * 0.32, by2 = y - s * 0.2 + Math.sin(ba * 1.3) * s * 0.12;
        g.fillStyle = '#ffd84a'; circ(g, bx2, by2, s * 0.035); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)'; circ(g, bx2, by2 - s * 0.03, s * 0.025); g.fill();
      }
    }
    if (grow > 1) g.restore();
    if (tint) {
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, tint, x, y - s * 0.18, s * 0.42, 0.55 + 0.15 * Math.sin(time * 3));
      g.globalCompositeOperation = 'source-over';
    }
    if (def && def.legend) drawLegendMark(g, def, x, y, s, time);
    else if (def && def.special) drawSpecialMark(g, origType, x, y, s, time);
    if (kup >= 20) {
      // a slow halo of motes for bright lanterns
      var nm = Math.min(6, 2 + Math.floor(kup / 20));
      for (var m = 0; m < nm; m++) { var ma = time * 0.9 + m / nm * TAU; g.fillStyle = kup >= 50 ? '#fff3b0' : '#ffe08a'; circ(g, x + Math.cos(ma) * s * 0.36, y - s * 0.12 + Math.sin(ma) * s * 0.14, s * 0.022); g.fill(); }
    }
    if (!opt.noBase && grade > 3) {
      var lab = '★' + (grade >= 1e6 ? (root.LGI ? root.LGI.num(grade) : grade) : grade);
      g.font = '800 ' + Math.round(s * 0.22) + 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = Math.max(2, s * 0.06); g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(lab, x, y + s * 0.36);
      g.fillStyle = grade >= 6 ? '#ffd27a' : '#fff3c4'; g.fillText(lab, x, y + s * 0.36);
    }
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
    var fl = 0.85 + Math.sin(time * 7) * 0.05 + Math.sin(time * 13) * 0.04;
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, '#ffcf5a', x, y - T * 0.25, T * (0.9 + frac * 1.6) * fl, 0.55 + frac * 0.3);
    if (hurt > 0) drawGlow(g, '#ff4040', x, y - T * 0.25, T * 1.8, hurt);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,0.35)'; ell(g, x, y + T * 0.34, T * 0.34, T * 0.12); g.fill();
    g.fillStyle = '#3b3328'; g.fillRect(x - T * 0.05, y - T * 0.05, T * 0.1, T * 0.38);
    g.fillStyle = '#5a4a36'; rrect(g, x - T * 0.24, y + T * 0.26, T * 0.48, T * 0.1, T * 0.04); g.fill();
    g.fillStyle = '#2d2a26'; rrect(g, x - T * 0.22, y - T * 0.62, T * 0.44, T * 0.08, T * 0.03); g.fill();
    g.fillStyle = '#2d2a26'; rrect(g, x - T * 0.2, y - T * 0.08, T * 0.4, T * 0.07, T * 0.03); g.fill();
    var gl = g.createLinearGradient(x, y - T * 0.55, x, y - T * 0.08);
    gl.addColorStop(0, 'rgba(255,240,190,' + (0.5 + frac * 0.5) + ')'); gl.addColorStop(1, 'rgba(255,170,60,' + (0.4 + frac * 0.5) + ')');
    g.fillStyle = gl; rrect(g, x - T * 0.17, y - T * 0.55, T * 0.34, T * 0.48, T * 0.08); g.fill();
    g.fillStyle = '#fffbe8'; ell(g, x, y - T * 0.3, T * 0.06 * fl * (0.4 + frac), T * 0.11 * fl * (0.4 + frac)); g.fill();
    g.strokeStyle = '#2d2a26'; g.lineWidth = T * 0.03;
    g.beginPath(); g.moveTo(x, y - T * 0.55); g.lineTo(x, y - T * 0.08); g.stroke();
    if (frac < 0.6) { // cracks
      g.strokeStyle = 'rgba(60,30,10,0.7)'; g.lineWidth = T * 0.015; g.beginPath();
      g.moveTo(x - T * 0.15, y - T * 0.5); g.lineTo(x - T * 0.07, y - T * 0.38); g.lineTo(x - T * 0.12, y - T * 0.28);
      if (frac < 0.3) { g.moveTo(x + T * 0.14, y - T * 0.2); g.lineTo(x + T * 0.06, y - T * 0.3); g.lineTo(x + T * 0.12, y - T * 0.42); }
      g.stroke();
    }
  }

  // ------------------------------------------------------------ renderer
  function create(canvas) {
    var ctx = canvas.getContext('2d');
    var self = { canvas: canvas, ctx: ctx, T: 40, dpr: 1, bg: null, bgKey: '', fx: [], rings: [], texts: [], bolts: [], flakes: [], tint: null, shake: 0, flash: 0, lampHurt: 0, time: 0, flies: [], showDamage: true, shakeMul: 1, hold: 0, streak: 0, lastKill: -9, white: 0 };
    var R = srand(4242);
    for (var i = 0; i < 16; i++) self.flies.push({ x: R() * LG.COLS, y: R() * LG.ROWS, p: R() * 10, s: 0.2 + R() * 0.3 });

    self.resize = function (T, dpr) {
      self.T = T; self.dpr = dpr;
      canvas.width = Math.round(LG.COLS * T * dpr); canvas.height = Math.round(LG.ROWS * T * dpr);
      canvas.style.width = LG.COLS * T + 'px'; canvas.style.height = LG.ROWS * T + 'px';
      self.bgKey = '';
    };
    function ensureBg(mapIdx) {
      var key = mapIdx + ':' + self.T + ':' + self.dpr;
      if (self.bgKey === key) return;
      var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
      var g = c.getContext('2d'); g.scale(self.dpr, self.dpr);
      drawBackground(g, mapIdx, self.T);
      self.bg = c; self.bgKey = key;
    }

    self.reset = function () { self.spot = 0; self.bolts = []; self.flakes = []; self.tint = null; self.fx = []; self.rings = []; self.texts = []; self.shake = 0; self.flash = 0; self.lampHurt = 0; self.hold = 0; self.streak = 0; self.white = 0; };
    function shake(n) { self.shake = Math.max(self.shake, n * self.shakeMul); }

    // the best spot of the last wave: a small gold tag above that lantern
    function drawSpot(g, x, y, T, time) {
      var s = root.LGI ? root.LGI.t('praise.spotTag') : 'Best spot', fs = Math.round(T * 0.24);
      g.save();
      g.font = '800 ' + fs + 'px system-ui, sans-serif';
      var w = g.measureText(s).width + fs * 1.4, h = fs * 1.45, bob = Math.sin(time * 2.4) * T * 0.03;
      g.fillStyle = 'rgba(40,24,8,0.82)'; g.strokeStyle = '#ffd84a'; g.lineWidth = Math.max(1, T * 0.03);
      g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - h / 2 + bob, w, h, h / 2); else g.rect(x - w / 2, y - h / 2 + bob, w, h);
      g.fill(); g.stroke();
      g.fillStyle = '#ffd84a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('★ ' + s, x, y + bob + fs * 0.04);
      g.restore();
    }
    self.setSpot = function (id, x, y) {
      self.spot = id || 0;
      if (id) { text(x, y - 0.9, root.LGI ? root.LGI.t('praise.spot') : 'Best spot!', '#ffd84a', 0.42, -0.5); ring(x, y, 1.1, 'rgba(255,216,74,0.85)', 0.5, 0.07); }
    };
    function text(x, y, s, color, size, vy) {
      if (self.texts.length > 70) self.texts.shift();
      self.texts.push({ x: x, y: y, s: s, c: color, size: size || 0.32, life: 0.9, max: 0.9, vy: vy == null ? -0.9 : vy });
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
      if (self.texts.length > 70) self.texts.shift();
      var big = e.dmg >= 60;
      self.texts.push({ x: e.x + (Math.random() - 0.5) * 0.3, y: e.y - 0.3 - Math.min(3, near) * 0.3, s: String(Math.round(e.dmg)), c: big ? '#ffd27a' : '#ffffff', size: big ? 0.38 : 0.28, life: 0.9, max: 0.9, vy: -0.9, dm: e.dmg, id: e.id });
    }
    function burst(x, y, n, color, spd, size, life) {
      for (var i = 0; i < n; i++) {
        if (self.fx.length > 420) self.fx.shift();
        var a = Math.random() * TAU, v = spd * (0.4 + Math.random() * 0.8);
        self.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, life: life || 0.5, max: life || 0.5, c: color, s: size || 0.06, g: 1.5 });
      }
    }
    function ring(x, y, r, color, life, w) { self.rings.push({ x: x, y: y, r: r, c: color, life: life || 0.4, max: life || 0.4, w: w || 0.06 }); }

    self.events = function (evs, sound) {
      for (var i = 0; i < evs.length; i++) {
        var e = evs[i];
        switch (e.k) {
          case 'hit':
            var col = e.kind === 'spark' ? '#ffb347' : e.kind === 'needle' ? '#fff7c0' : e.kind === 'beam' ? '#ffe066' : e.kind === 'hive' ? '#ffd84a' : e.kind === 'boom' ? '#ffcf8a' : '#ffffff';
            if (e.kind !== 'boom') burst(e.x, e.y, 3, col, 1.6, 0.045, 0.3);
            if (e.dmg >= 60 && e.kind !== 'beam') { ring(e.x, e.y, 0.55, '#ffffff', 0.18, 0.09); shake(1.5); sound && sound('crit'); }
            if (self.showDamage && e.dmg >= 1) dmgText(e);
            break;
          case 'kill':
            burst(e.x, e.y, e.boss ? 40 : 10, '#3a2050', e.boss ? 3.5 : 2.2, e.boss ? 0.12 : 0.07, 0.6);
            burst(e.x, e.y, e.boss ? 16 : 5, EYE[e.type], 2.5, 0.04, 0.5);
            text(e.x, e.y - 0.2, '+' + e.gold, '#ffcf5a', 0.3, -0.7);
            ring(e.x, e.y, (e.r || 0.25) * 1.6, 'rgba(255,255,255,0.8)', 0.22, 0.05);
            self.streak = self.time - self.lastKill < 0.6 ? self.streak + 1 : 0; self.lastKill = self.time;
            if (self.streak >= 4 && self.streak % 4 === 0) text(e.x, e.y - 0.6, root.LGI ? root.LGI.t('streak', { n: self.streak }) : self.streak + '연속!', '#ffe7a0', 0.36, -0.9);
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
            ring(e.x, e.y, 1.1, mc, 0.5, 0.1); ring(e.x, e.y, 0.6, '#ffffff', 0.3, 0.06);
            burst(e.x, e.y - 0.2, 18 + Math.min(20, e.g * 2), mc, 2.6, 0.055, 0.6);
            text(e.x, e.y - 0.6, '★' + (root.LGI ? root.LGI.num(e.g) : e.g), '#fff3c4', 0.4, -0.8);
            self.hold = Math.max(self.hold, 0.05); shake(2);
            break;
          case 'recipe':
            if (e.hand) { self.white = 0.12; break; }
            var rr = LG.RECIPE_BY_ID[e.id], rc = rr ? lanternColor(rr.out) : '#ffffff';
            ring(e.x, e.y, 2.2, rc, 1, 0.14); ring(e.x, e.y, 1.2, '#ffffff', 0.6, 0.08);
            burst(e.x, e.y, 40, rc, 3.4, 0.07, 0.9);
            if (rr) text(e.x, e.y - 0.9, root.LGI ? root.LGI.tower(rr.out).name : rr.out, rc, 0.42, -0.6);
            self.hold = Math.max(self.hold, 0.12); self.white = 0.15; shake(4);
            break;
          case 'kupfx': ring(e.x, e.y, 0.95, lanternColor(e.type), 0.5, 0.08); burst(e.x, e.y - 0.3, 10, '#ffe7a0', 2.2, 0.045, 0.55); break;
          case 'move': ring(e.x, e.y, 0.6, '#ffe7a0', 0.3, 0.05); break;
          case 'crit': ring(e.x, e.y, 0.5, '#ffffff', 0.2, 0.08); break;
          case 'leak':
            shake(e.boss ? 14 : 6); self.flash = 0.35; self.lampHurt = 0.8; if (e.boss) self.hold = Math.max(self.hold, 0.1);
            burst(e.x, e.y - 0.3, 14, '#ff6b6b', 2.5, 0.06, 0.5);
            text(e.x, e.y - 0.8, '-' + e.n, '#ff6b6b', 0.4, -0.6);
            sound && sound('leak');
            break;
          case 'build': ring(e.x, e.y, 0.7, '#ffcf5a', 0.4, 0.06); burst(e.x, e.y, 10, '#ffe7a0', 2, 0.05, 0.5); sound && sound('build'); break;
          case 'upgrade': ring(e.x, e.y, 0.9, '#ffffff', 0.5, 0.08); burst(e.x, e.y - 0.2, 16, '#ffcf5a', 2.4, 0.05, 0.6); text(e.x, e.y - 0.5, 'Lv' + (e.lvl + 1), '#ffffff', 0.34, -0.8); sound && sound('upgrade'); break;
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
          case 'fire': var fd = LG.TOWERS[e.type]; sound && sound('fire_' + (fd && fd.look ? fd.look : e.type)); break;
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

    self.draw = function (st, ui, dt) {
      var T = self.T, dpr = self.dpr;
      self.time += dt;
      var time = self.time;
      ensureBg(st.map);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var sx = 0, sy = 0;
      if (self.shake > 0.2) { sx = (Math.random() - 0.5) * self.shake * dpr; sy = (Math.random() - 0.5) * self.shake * dpr; self.shake *= Math.pow(0.02, dt); } else self.shake = 0;
      ctx.drawImage(self.bg, sx, sy);
      ctx.setTransform(dpr, 0, 0, dpr, sx, sy);
      var geo = LG.mapGeo(st.map);

      // spawn swirls
      geo.paths.forEach(function (p, pi) {
        var a = p.pts[0], b = p.pts[1];
        var ex = Math.max(0.3, Math.min(LG.COLS - 0.3, a.x + (b.x - a.x) * 0.0)), ey = Math.max(0.3, Math.min(LG.ROWS - 0.3, a.y));
        if (a.x < 0) ex = 0.35; if (a.x > LG.COLS) ex = LG.COLS - 0.35; if (a.y < 0) ey = 0.35;
        for (var k = 0; k < 3; k++) {
          ctx.strokeStyle = 'rgba(150,90,220,' + (0.25 - k * 0.06) + ')'; ctx.lineWidth = T * 0.06;
          ctx.beginPath(); ctx.arc(ex * T, ey * T, T * (0.22 + k * 0.12), time * (1.5 + k) + pi, time * (1.5 + k) + pi + 3.5); ctx.stroke();
        }
      });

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
        var hp = 0.5 + Math.sin(time * 5) * 0.5;
        ctx.strokeStyle = 'rgba(255,231,160,' + (0.4 + hp * 0.6) + ')'; ctx.lineWidth = Math.max(2, T * 0.06);
        rrect(ctx, ui.hint.x * T + T * 0.04, ui.hint.y * T + T * 0.04, T * 0.92, T * 0.92, T * 0.2); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; drawGlow(ctx, '#ffcf5a', (ui.hint.x + 0.5) * T, (ui.hint.y + 0.5) * T, T * 0.9, 0.3 + hp * 0.3); ctx.globalCompositeOperation = 'source-over';
      }

      // tower glows
      ctx.globalCompositeOperation = 'lighter';
      st.towers.forEach(function (t) {
        var kl = st.rules >= 4 ? LG.kupLv(st, t.type) : 0;
        drawGlow(ctx, lanternColor(t.type), t.cx * T, (t.cy - 0.15) * T, T * (0.75 + Math.min(2, t.lvl) * 0.15 + Math.min(0.5, kl / 100)), 0.32 + Math.min(0.2, kl / 200) + 0.06 * Math.sin(time * 3 + t.id));
      });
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
          ctx.beginPath(); ctx.arc(t.cx * T, (t.cy - 0.05) * T, T * 0.47, 0, Math.PI * 2); ctx.stroke();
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
      self.flies.forEach(function (f) {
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

      // sorted entities: towers + ground enemies + lamp
      var items = [];
      st.towers.forEach(function (t) { items.push({ y: t.cy, t: t }); });
      st.enemies.forEach(function (e) { if (!e.flying) items.push({ y: e.y, e: e }); });
      items.push({ y: geo.goal.y, lamp: true });
      if (ui && ui.ghost) items.push({ y: ui.ghost.y + 0.5, ghost: ui.ghost });
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (it) {
        if (it.t) drawTower(ctx, it.t.type, it.t.lvl, it.t.cx * T, it.t.cy * T, T, it.t.aim, time + it.t.id, st.rules >= 4 ? { g: it.t.g, kup: LG.kupLv(st, it.t.type) } : null);
        if (it.t && it.t.sh) drawShine(ctx, it.t.cx * T, (it.t.cy - 0.2) * T, T, time + it.t.id);
        if (it.t && self.spot && it.t.id === self.spot) drawSpot(ctx, it.t.cx * T, (it.t.cy - 0.62) * T, T, time);
        else if (it.e) drawE(it.e);
        else if (it.lamp) drawLamp(ctx, geo.goal.x * T, geo.goal.y * T, T, time, st.lives / st.maxLives, self.lampHurt);
        else if (it.ghost) { ctx.globalAlpha = 0.6; drawTower(ctx, it.ghost.type, 0, (it.ghost.x + 0.5) * T, (it.ghost.y + 0.5) * T, T, -1.2, time); ctx.globalAlpha = 1; }
      });
      function drawE(e) {
        drawEnemy(ctx, e.type, e.x * T, e.y * T, T, time, { wob: e.wob, dx: e.dx, dy: e.dy, slow: e.slow > 0, flash: e.flash, hpFrac: e.hp / e.maxHp, shFrac: e.shMax ? e.sh / e.shMax : 0 });
      }
      st.enemies.forEach(function (e) { if (e.flying) drawE(e); });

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
        if (s.k === 'spark' && from === 'ember') {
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

      // particles
      var keep = [];
      self.fx.forEach(function (p) {
        p.life -= dt; if (p.life <= 0) return;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.96;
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
        t.y += t.vy * dt; t.vy *= 0.95;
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
        ctx.fillStyle = 'rgba(255,40,40,' + self.flash * 0.5 + ')'; ctx.fillRect(-10, -10, LG.COLS * T + 20, LG.ROWS * T + 20);
        self.flash = Math.max(0, self.flash - dt);
      }
      if (self.white > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + self.white * 0.6 + ')'; ctx.fillRect(-10, -10, LG.COLS * T + 20, LG.ROWS * T + 20);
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
    cv.width = w * dpr; cv.height = w * dpr;
    var g = cv.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    if (kind === 'tower') {
      g.globalCompositeOperation = 'lighter'; drawGlow(g, lanternColor(type), w / 2, w * 0.45, w * 0.5, 0.35); g.globalCompositeOperation = 'source-over';
      drawTower(g, type, Math.min(2, lvl || 0), w / 2, w * 0.58, w * 0.95, -1.0, 1.3, { noBase: !!grade, g: grade });
    } else {
      var def = LG.ENEMIES[type];
      var T = w / (def.r * 2.9 + (def.flying ? 0.5 : 0.25));
      drawEnemy(g, type, w / 2, w * (def.flying ? 0.6 : 0.5), T, 0.5, { dx: 0, dy: 1, icon: true });
    }
  }
  function mapThumb(cv, mapIdx) {
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    var w = cv.clientWidth || 76;
    var T = w / LG.COLS;
    cv.width = Math.round(w * dpr); cv.height = Math.round(T * LG.ROWS * dpr);
    var g = cv.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    drawBackground(g, mapIdx, T, { thumb: true });
    var geo = LG.mapGeo(mapIdx);
    drawLamp(g, geo.goal.x * T, geo.goal.y * T, T * 1.3, 0, 1, 0);
  }

  root.LGR = { drawShine: drawShine, drawDeco: drawDeco, drawGardenDeco: drawGardenDeco, DECO_N: DECO_SPOTS.length, tierColor: tierColor, lanternColor: lanternColor, create: create, drawTower: drawTower, drawEnemy: drawEnemy, drawLamp: drawLamp, drawBackground: drawBackground, iconCanvas: iconCanvas, mapThumb: mapThumb, drawGlow: drawGlow };
})(typeof window !== 'undefined' ? window : this);
