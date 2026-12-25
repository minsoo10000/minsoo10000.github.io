/* 통통 원정대 — the look of the picture walls (key prefix 3): face bricks, fused balls, their effects and the melting scene.
 * Paint only. Every rule lives in engine.js, and nothing here moves the screen itself. */
(function (root) {
  'use strict';
  var A = root.BBArt, F = root.BBFinish, B = root.BB, COL = A.BALL_COL;
  var FACE = { slime: '#6fcf63', bat: '#a07bea', beetle: '#35b8ab', bomb: '#ea5b49', golem: '#a3a59c', imp: '#f7a03c', crate: '#c98d4c' };
  function mix(a, b, k) {
    var p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), o = 0;
    for (var s = 16; s >= 0; s -= 8) { var u = (p >> s) & 255, v = (q >> s) & 255; o = o * 256 + Math.round(u + (v - u) * k); }
    return '#' + ('000000' + o.toString(16)).slice(-6);
  }
  B.FUSED_IDS.forEach(function (id) { var f = B.FUSED[id].of; COL[id] = mix(COL[f[0]], COL[f[1]], 0.5); });

  // ---------------------------------------------------------------- bricks with a face, kept as small pictures so a full wall stays cheap
  var cache = {}, SS = 3;
  function sprite(type, w, h, state) {
    var key = type + w + 'x' + h + state; if (cache[key]) return cache[key];
    if (!root.document || !root.document.createElement) return null;
    var c = root.document.createElement('canvas'); c.width = w * SS; c.height = h * SS;
    var g = c.getContext && c.getContext('2d'); if (!g) return null;
    g.scale(SS, SS); paint(g, type, w, h, state); return (cache[key] = c);
  }
  function paint(g, type, w, h, state) {
    var col = FACE[type] || '#888888', dark = mix(col, '#10142a', 0.42), lite = mix(col, '#ffffff', 0.42), cx = w / 2, cy = h * 0.46;
    if (state === 'hit') { col = mix(col, '#ffffff', 0.7); dark = mix(dark, '#ffffff', 0.5); lite = '#ffffff'; }
    if (state === 'ice') { col = mix(col, '#aee6ff', 0.62); dark = mix(dark, '#7fbfe8', 0.5); lite = '#ffffff'; }
    g.fillStyle = dark; A.rr(g, 0.5, 1.5, w - 1, h - 2, 5); g.fill();
    g.fillStyle = col; A.rr(g, 0.5, 0.5, w - 1, h - 3.5, 5); g.fill();
    g.fillStyle = lite; g.globalAlpha = 0.55; A.rr(g, 3, 1.8, w - 6, 2.4, 1.2); g.fill(); g.globalAlpha = 1;
    if (type === 'crate') {
      g.strokeStyle = '#7a4a22'; g.lineWidth = 1.6; g.strokeRect(3.5, 3.8, w - 7, h - 10);
      g.fillStyle = '#ffd95c'; g.fillRect(3, h * 0.38, w - 6, 3); g.fillStyle = '#7a4a22'; g.fillRect(cx - 1.6, h * 0.34, 3.2, 5); return;
    }
    if (type === 'bomb') {
      g.fillStyle = '#3a2230'; A.circ(g, cx, cy + 1, h * 0.3); g.fill();
      g.strokeStyle = '#ffe28a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + h * 0.18, cy - h * 0.2); g.quadraticCurveTo(cx + h * 0.32, cy - h * 0.4, cx + h * 0.42, cy - h * 0.24); g.stroke();
      g.fillStyle = '#ffd34d'; A.circ(g, cx + h * 0.43, cy - h * 0.22, 1.9); g.fill();
    } else if (type === 'bat') {
      g.fillStyle = dark; g.beginPath(); g.moveTo(3, 1); g.lineTo(6.5, 6); g.lineTo(2, 7); g.moveTo(w - 3, 1); g.lineTo(w - 6.5, 6); g.lineTo(w - 2, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 3.4, cy + 4); g.lineTo(cx - 1.4, cy + 4); g.lineTo(cx - 2.4, cy + 7); g.moveTo(cx + 3.4, cy + 4); g.lineTo(cx + 1.4, cy + 4); g.lineTo(cx + 2.4, cy + 7); g.fill();
    } else if (type === 'beetle') {
      g.strokeStyle = dark; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, 1.5); g.lineTo(cx, h - 4); g.moveTo(3, h * 0.72); g.quadraticCurveTo(cx, h * 0.5, w - 3, h * 0.72); g.stroke();
    } else if (type === 'golem') {
      g.strokeStyle = dark; g.lineWidth = 1.2; g.beginPath(); g.moveTo(4, 3); g.lineTo(7, 7); g.lineTo(5, 10); g.moveTo(w - 4, h - 6); g.lineTo(w - 8, h - 9); g.stroke();
    } else if (type === 'imp') {
      g.fillStyle = '#8a4210'; g.beginPath(); g.moveTo(4, 6); g.lineTo(6, 0.5); g.lineTo(9, 5); g.moveTo(w - 4, 6); g.lineTo(w - 6, 0.5); g.lineTo(w - 9, 5); g.fill();
    }
    var ex = type === 'bomb' ? 2.6 : 4.3, er = type === 'bomb' ? 1.7 : 2.7;
    if (state === 'shut') { g.strokeStyle = '#1b1530'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - ex - 2, cy); g.lineTo(cx - ex + 2, cy); g.moveTo(cx + ex - 2, cy); g.lineTo(cx + ex + 2, cy); g.stroke(); return; }
    g.fillStyle = '#ffffff'; A.circ(g, cx - ex, cy, er); g.fill(); A.circ(g, cx + ex, cy, er); g.fill();
    g.fillStyle = '#1b1530'; A.circ(g, cx - ex + 0.4, cy + 0.5, er * 0.52); g.fill(); A.circ(g, cx + ex + 0.4, cy + 0.5, er * 0.52); g.fill();
    if (type === 'slime') { g.strokeStyle = '#1b1530'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy + 3, 2, 0.2, Math.PI - 0.2); g.stroke(); }
  }
  function brick(g, e, rc, t, o) {
    var type = e.t, st = o.flash > 0.45 ? 'hit' : e.frozen ? 'ice' : ((t * 0.7 + e.id * 0.37) % 5) < 0.12 ? 'shut' : '';
    var s = sprite(type, Math.round(rc.w), Math.round(rc.h), st);
    var bob = o.calm ? 0 : Math.sin(t * 2.4 + e.col * 0.5 + e.row * 0.3) * 0.5;
    if (o.bare) { /* 3D draws the block; only its bars go here */ }
    else if (s) g.drawImage(s, rc.x, rc.y + bob, rc.w, rc.h);
    else { g.save(); g.translate(rc.x, rc.y); paint(g, type, rc.w, rc.h, st); g.restore(); }
    if (e.max > 1 && e.hp < e.max) {           // a hurt monster shows how much is left of it
      var k = Math.max(0.06, e.hp / e.max);
      g.fillStyle = 'rgba(10,14,30,0.6)'; g.fillRect(rc.x + 3, rc.y + rc.h - 5.5, rc.w - 6, 2.6); g.fillStyle = k > 0.5 ? '#d8ffd0' : '#ffd0a0'; g.fillRect(rc.x + 3, rc.y + rc.h - 5.5, (rc.w - 6) * k, 2.6);
    }
    if (e.shield > 0) { g.strokeStyle = 'rgba(150, 220, 255, 0.95)'; g.lineWidth = 1.8; A.rr(g, rc.x + 0.9, rc.y + 0.9, rc.w - 1.8, rc.h - 1.8, 5); g.stroke(); }
    if (e.star && !e.starUsed) star(g, rc.x + rc.w / 2, rc.y + rc.h * 0.46, rc.h * 0.44, '#ffe14d', t);
  }
  function spark(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); }
  function star(g, x, y, r, col, a) {
    g.fillStyle = col; g.strokeStyle = '#7a5200'; g.lineWidth = 1; g.beginPath();
    for (var i = 0; i < 10; i++) { var q = i % 2 ? r * 0.46 : r, an = i * Math.PI / 5 - Math.PI / 2 + Math.sin((a || 0) * 2) * 0.12; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(an) * q, y + Math.sin(an) * q); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---------------------------------------------------------------- fused balls: both colours swirl round each other, and each kind wears its own shape
  var DECO = { steam: 'puff', plasma: 'bolt', firework: 'spark', lava: 'drip', meteor: 'flame', blizzard: 'flake', shard: 'spike', lance: 'spear', iceberg: 'hex', twin: 'pair', cross: 'plus', quake: 'ring', pinwheel: 'blade', cascade: 'bead', comet: 'flame' };
  function fusedBall(g, id, x, y, r, t) {
    var f = B.FUSED[id].of, a = COL[f[0]], b = COL[f[1]], i, q, spin = t * 7, d = DECO[id];
    g.save();
    g.globalAlpha *= 0.32; g.fillStyle = COL[id]; A.circ(g, x, y, r * (1.75 + Math.sin(t * 9) * 0.12)); g.fill(); g.globalAlpha /= 0.32;
    g.translate(x, y);
    if (d === 'blade') { g.fillStyle = b; for (i = 0; i < 4; i++) { g.save(); g.rotate(spin * 1.6 + i * Math.PI / 2); g.beginPath(); g.moveTo(0, -r * 0.4); g.quadraticCurveTo(r * 1.5, -r * 1.1, r * 1.9, 0); g.lineTo(0, r * 0.3); g.fill(); g.restore(); } }
    else if (d === 'spike' || d === 'hex') { g.fillStyle = '#dff6ff'; q = d === 'hex' ? 6 : 5; g.rotate(d === 'hex' ? 0 : spin * 0.5); g.beginPath(); for (i = 0; i < q * 2; i++) { var rr = i % 2 ? r * 1.02 : r * (d === 'hex' ? 1.35 : 1.75), an = i * Math.PI / q; g[i ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); } g.closePath(); g.fill(); if (d !== 'hex') g.rotate(-spin * 0.5); }
    else if (d === 'plus' || d === 'spark' || d === 'flake') { g.strokeStyle = d === 'flake' ? '#ffffff' : a; g.lineWidth = Math.max(1, r * 0.32); q = d === 'plus' ? 4 : 6; g.beginPath(); for (i = 0; i < q; i++) { var a2 = i * Math.PI * 2 / q + (d === 'plus' ? 0 : spin * 0.6); g.moveTo(Math.cos(a2) * r, Math.sin(a2) * r); g.lineTo(Math.cos(a2) * r * 1.8, Math.sin(a2) * r * 1.8); } g.stroke(); }
    else if (d === 'ring') { g.strokeStyle = b; g.lineWidth = Math.max(1, r * 0.25); q = (t * 2.2) % 1; g.globalAlpha *= 1 - q; A.circ(g, 0, 0, r * (1 + q * 1.4)); g.stroke(); g.globalAlpha = 1; }
    else if (d === 'pair' || d === 'bead' || d === 'puff' || d === 'drip') { q = d === 'pair' ? 2 : 3; for (i = 0; i < q; i++) { var a3 = spin + i * Math.PI * 2 / q; g.fillStyle = d === 'puff' ? 'rgba(255,255,255,0.75)' : i % 2 ? b : a; A.circ(g, Math.cos(a3) * r * 1.45, Math.sin(a3) * r * 1.45, r * 0.42); g.fill(); } }
    else if (d === 'bolt') { g.strokeStyle = '#fff6b0'; g.lineWidth = Math.max(1, r * 0.22); g.beginPath(); for (i = 0; i < 3; i++) { var a4 = spin * 1.4 + i * 2.1; g.moveTo(Math.cos(a4) * r, Math.sin(a4) * r); g.lineTo(Math.cos(a4 + 0.4) * r * 1.4, Math.sin(a4 + 0.4) * r * 1.4); g.lineTo(Math.cos(a4 + 0.1) * r * 1.9, Math.sin(a4 + 0.1) * r * 1.9); } g.stroke(); }
    else if (d === 'spear') { g.fillStyle = '#eafaff'; g.rotate(-0.4); g.beginPath(); g.moveTo(0, -r * 2.1); g.lineTo(r * 0.7, 0); g.lineTo(0, r * 2.1); g.lineTo(-r * 0.7, 0); g.closePath(); g.fill(); g.rotate(0.4); }
    // the body: two halves chasing each other
    g.rotate(spin); g.fillStyle = a; A.circ(g, 0, 0, r); g.fill();
    g.fillStyle = b; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.arc(-r / 2, 0, r / 2, Math.PI, 0, false); g.arc(r / 2, 0, r / 2, Math.PI, 0, true); g.fill();
    g.rotate(-spin); g.strokeStyle = 'rgba(16,20,42,0.55)'; g.lineWidth = 1; A.circ(g, 0, 0, r); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)'; A.circ(g, -r * 0.3, -r * 0.34, Math.max(0.8, r * 0.22)); g.fill();
    g.restore();
  }
  function streak(g, x, y, vx, vy, len, w, c, alpha) {
    var s = Math.sqrt(vx * vx + vy * vy); if (!s) return;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = c; g.lineCap = 'round';
    for (var i = 3; i >= 1; i--) { g.lineWidth = w * (1.2 - i * 0.28); g.beginPath(); g.moveTo(x, y); g.lineTo(x - vx / s * len * i / 3, y - vy / s * len * i / 3); g.stroke(); }
    g.restore();
  }
  // one flying ball or a spark, blade or pebble it threw off
  function flying(g, b, r, t, calm) {
    var id = b.type, f = B.FUSED[id]; if (!f) return false;
    if (b.kid) {
      var c = b.kid === 'ice' ? '#dff6ff' : b.kid === 'spark' ? COL[f.of[b.life % 2]] : b.kid === 'pebble' ? COL.heavy : COL[f.of[1]];
      if (!calm) streak(g, b.x, b.y, b.vx, b.vy, b.kid === 'spark' ? 20 : 13, r * 0.8, c, 0.45);
      g.fillStyle = c;
      if (b.kid === 'blade' || b.kid === 'ice') { g.save(); g.translate(b.x, b.y); g.rotate(t * 12 + b.x * 0.02); g.beginPath(); g.moveTo(0, -r * 1.1); g.lineTo(r * 0.6, 0); g.lineTo(0, r * 1.1); g.lineTo(-r * 0.6, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(16,20,42,.5)'; g.lineWidth = 0.8; g.stroke(); g.restore(); }
      else { A.circ(g, b.x, b.y, r * (b.kid === 'pebble' ? 0.85 : 0.6)); g.fill(); }
      return true;
    }
    if (!calm) { var tail = id === 'meteor' || id === 'comet' ? 40 : id === 'lance' || id === 'lava' ? 30 : 20; streak(g, b.x, b.y, b.vx, b.vy, tail, r * 1.7, COL[f.of[0]], 0.3); streak(g, b.x, b.y, b.vx, b.vy, tail * 0.7, r * 0.9, COL[f.of[1]], 0.55); }
    fusedBall(g, id, b.x, b.y, r * 1.15, t); return true;
  }

  // ---------------------------------------------------------------- what a fused ball does, drawn for a moment
  function effect(g, m, W, H, CELL, CH) {
    var k = 1 - m.life, a = COL[m.c1], b = COL[m.c2], i, an, r;
    g.save(); g.globalAlpha = Math.max(0, m.life);
    if (m.a === 'puff') { g.fillStyle = 'rgba(255,240,228,0.75)'; for (i = 0; i < 8; i++) { an = i * Math.PI / 4 + 0.3; r = 8 + k * 26; A.circ(g, m.x + Math.cos(an) * r, m.y + Math.sin(an) * r, 7 + k * 6); g.fill(); } }
    else if (m.a === 'arc') { m.to.forEach(function (p) { bolt(g, m.x, m.y, p[0], p[1], b, m.life); }); }
    else if (m.a === 'spark') { g.strokeStyle = a; g.lineWidth = 2; g.beginPath(); for (i = 0; i < 12; i++) { an = i * Math.PI / 6; g.moveTo(m.x + Math.cos(an) * (6 + k * 20), m.y + Math.sin(an) * (6 + k * 20)); g.lineTo(m.x + Math.cos(an) * (12 + k * 34), m.y + Math.sin(an) * (12 + k * 34)); } g.stroke(); }
    else if (m.a === 'blast') { r = 14 + k * CELL * 2.4; g.fillStyle = 'rgba(255,150,60,0.4)'; A.circ(g, m.x, m.y, r); g.fill(); g.strokeStyle = '#ffe28a'; g.lineWidth = 5 * m.life + 1; A.circ(g, m.x, m.y, r); g.stroke(); }
    else if (m.a === 'row' || m.a === 'snow' || m.a === 'cross' || m.a === 'col') {
      if (m.a !== 'col') { var y = (m.row + 0.5) * CH; if (m.a === 'snow') { g.fillStyle = 'rgba(190,235,255,0.55)'; g.fillRect(0, y - CH * 0.5, W, CH); g.fillStyle = '#ffffff'; for (i = 0; i < 15; i++) { A.circ(g, (i + 0.5) * CELL, y + Math.sin(i * 2 + k * 9) * 7, 2.2); g.fill(); } } else { bolt(g, 0, y, W, y, b, m.life); bolt(g, 0, y, W, y, '#ffffff', m.life); } }
      if (m.a === 'col' || m.a === 'cross') { var x = (m.col + 0.5) * CELL; if (m.a === 'col') { g.fillStyle = 'rgba(190,240,255,0.6)'; g.fillRect(x - CELL * 0.35 * m.life, 0, CELL * 0.7 * m.life, H); } else { bolt(g, x, 0, x, H, b, m.life); bolt(g, x, 0, x, H, '#ffffff', m.life); } }
    } else if (m.a === 'quake') { g.strokeStyle = '#ffe9a8'; for (i = 0; i < 3; i++) { r = k * 260 - i * 34; if (r > 4) { g.lineWidth = 4 - i; A.circ(g, m.x, m.y, r); g.stroke(); } } }
    else if (m.a === 'frost') { g.strokeStyle = '#dff6ff'; g.lineWidth = 3 * m.life + 1; g.beginPath(); for (i = 0; i <= 6; i++) { an = i * Math.PI / 3; r = 12 + k * 26; g[i ? 'lineTo' : 'moveTo'](m.x + Math.cos(an) * r, m.y + Math.sin(an) * r); } g.stroke(); }
    else { g.strokeStyle = m.a === 'ember' ? '#ffb05c' : m.a === 'crack' ? '#dff6ff' : '#ffffff'; g.lineWidth = 2; g.beginPath(); for (i = 0; i < 6; i++) { an = i * Math.PI / 3 + 0.4; g.moveTo(m.x + Math.cos(an) * (3 + k * 8), m.y + Math.sin(an) * (3 + k * 8)); g.lineTo(m.x + Math.cos(an) * (8 + k * 16), m.y + Math.sin(an) * (8 + k * 16)); } g.stroke(); }
    g.restore();
  }
  function bolt(g, x0, y0, x1, y1, col, life) {
    var n = 7, dx = (x1 - x0) / n, dy = (y1 - y0) / n, l = Math.sqrt(dx * dx + dy * dy) || 1;
    g.strokeStyle = col; g.lineWidth = 1 + 2.4 * life; g.beginPath(); g.moveTo(x0, y0);
    for (var i = 1; i < n; i++) { var j = (Math.random() - 0.5) * 13; g.lineTo(x0 + dx * i - dy / l * j, y0 + dy * i + dx / l * j); }
    g.lineTo(x1, y1); g.stroke();
  }

  // ---------------------------------------------------------------- two balls melt into one (k runs 0..1, then the new ball stays and glows)
  function melt(g, W, H, ev, ms, calm) {
    var k = calm ? 1 : Math.min(1, ms / 850), t = ms / 1000, cx = W / 2, cy = H / 2, a = COL[ev.a], b = COL[ev.b], i, an, B3 = root.BB3 && root.BB3.on ? root.BB3 : null, B0 = root.BB && root.BB.FUSED[ev.id];
    g.clearRect(0, 0, W, H);
    var glow = function (r, c, al) { var q = g.createRadialGradient && g.createRadialGradient(cx, cy, 0, cx, cy, r); if (!q || !q.addColorStop) return; q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = al; g.fillStyle = q; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.globalAlpha = 1; };
    if (k < 1) {
      var rad = (1 - k) * (1 - k) * W * 0.36 + 5, sp = k * k * 15; glow(W * .5, '#ffe9b0', k * k * .55);
      [[a, 0, ev.a], [b, Math.PI, ev.b]].forEach(function (p) {
        for (i = 6; i >= 1; i--) { an = p[1] + sp - i * 0.16; g.globalAlpha = 0.3 - i * 0.04; g.fillStyle = p[0]; A.circ(g, cx + Math.cos(an) * rad, cy + Math.sin(an) * rad * 0.8, 26 - i * 1.8); g.fill(); }
        an = p[1] + sp; var x = cx + Math.cos(an) * rad, y = cy + Math.sin(an) * rad * 0.8; g.globalAlpha = 1; g.save(); g.translate(x - 42, y - 42);
        if (!(B3 && B3.icon(g, p[2], 84))) { g.fillStyle = p[0]; A.circ(g, 42, 42, 26); g.fill(); } g.restore();
      });
      g.globalAlpha = 1; return;
    }
    var u = Math.min(1, (ms - 850) / 420), i2; if (calm) u = 1;
    // rays that end softly inside the picture, never at its edge
    g.save(); g.translate(cx, cy); g.rotate(calm ? 0.2 : t * 0.3);
    [a, b].forEach(function (c, w) {
      var q = g.createRadialGradient && g.createRadialGradient(0, 0, W * .1, 0, 0, W * .49 * u + 1); if (q && q.addColorStop) { q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); }
      g.fillStyle = q && q.addColorStop ? q : c; g.globalAlpha = .5; g.beginPath(); for (i2 = 0; i2 < 7; i2++) { an = (i2 * 2 + w) * Math.PI / 7; g.moveTo(0, 0); g.lineTo(Math.cos(an - .085) * W * .5, Math.sin(an - .085) * W * .5); g.lineTo(Math.cos(an + .085) * W * .5, Math.sin(an + .085) * W * .5); g.closePath(); } g.fill();
    });
    g.restore(); g.globalAlpha = 1; glow(W * .42, '#fff0c4', .5);
    var pop = calm ? 1 : (0.5 + 0.5 * u) * (1 + (1 - u) * 0.35) * (1 + Math.sin(t * 3) * .012), im = B3 && B0 && B3.meltBall ? B3.meltBall(ev.id, B0.of, Math.round(W * 1.5), calm ? .6 : t) : null, sz = W * .84 * pop;
    if (im) g.drawImage(im, cx - sz / 2, cy - sz / 2, sz, sz); else fusedBall(g, ev.id, cx, cy, 25 * pop, calm ? 0 : t);
    if (!calm) for (i = 0; i < 12; i++) { var v = (t * .5 + i * .381) % 1; an = i * 2.4; g.globalAlpha = (1 - v) * u; g.fillStyle = i % 2 ? '#fff4cf' : i % 4 ? a : b; spark(g, cx + Math.cos(an) * W * (.24 + v * .22), cy + Math.sin(an) * W * (.24 + v * .22), 9 * (1 - v * .6)); }
    g.globalAlpha = 1;
    if (u < 1) { g.globalAlpha = (1 - u) * 0.9; g.fillStyle = '#ffffff'; A.circ(g, cx, cy, 24 + u * W * 0.4); g.fill(); g.globalAlpha = 1; }
  }
  var icon = A.icon;
  A.icon = function (g, id, size, world) {
    if (!B.FUSED[id]) return icon(g, id, size, world);
    g.clearRect(0, 0, size, size); fusedBall(g, id, size / 2, size / 2, size * 0.24, 0.12);
  };
  var ball = A.ball;
  A.ball = function (g, type, x, y, r, tier, count) { if (B.FUSED[type]) return fusedBall(g, type, x, y, r * 1.05, 0.12); ball(g, type, x, y, r, tier, count); };
  root.BBParty = { brick: brick, flying: flying, effect: effect, melt: melt, fusedBall: fusedBall, star: star, FACE: FACE };
})(typeof window !== 'undefined' ? window : this);
