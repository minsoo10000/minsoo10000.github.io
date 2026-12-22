/* 모닥불 원정대: how the ten fused companions look when they use what only they can do (2.7).
 * Painting only. It reads the fight and never changes it. "Less motion" keeps every shape on screen and stops the movement. */
(function (root) {
  'use strict';
  var fx = [], sunA = 0, guardA = 0, freezeA = 0, clock = 0, lastB = null, wallA = {}, giant = {}, PI2 = Math.PI * 2;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(k) { return 1 - Math.pow(1 - k, 3); }
  function add(o) { o.t = o.t || 0; fx.push(o); if (fx.length > 90) fx.shift(); }
  function ell(g, x, y, rx, ry, c, rot) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, PI2); g.fill(); }
  function poly(g, p, c) { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); }
  function glow(g, x, y, r, c, a) { var v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, 'rgba(' + c + ',' + a + ')'); v.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function spark(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 1.7); g.quadraticCurveTo(x, y, x + r * 1.7, y); g.quadraticCurveTo(x, y, x, y + r * 1.7); g.quadraticCurveTo(x, y, x - r * 1.7, y); g.quadraticCurveTo(x, y, x, y - r * 1.7); g.fill(); }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255); }

  // ---- what happens at the moment a skill fires
  function on(b, e, api) {
    var GY = api.GY, p, i;
    if (e.k === 'spill') { p = b.F[e.i] ? api.foeXY(b, b.F[e.i]) : { x: 260, y: GY }; for (i = 0; i < 7; i++) add({ k: 'coinUp', x: p.x, y: p.y - 18, vx: (i - 3) * 11, vy: 74 + (i * 37 % 40), dur: .95, d: .38 }); return; }
    if (e.k === 'smash') { p = api.heroPos(e.i); add({ k: 'smash', x: 262, y: GY + 6, dur: .42, d: .1 }); return; }
    if (e.k === 'oakburst') { p = api.heroPos(e.i); add({ k: 'splinter', x: p.x + 22, y: p.y - 22, dur: .75 }); add({ k: 'shock', x: p.x + 24, y: GY + 2, dur: .7, c: '190,230,130' }); return; }
    if (e.k === 'clone') { var q = b.F[e.to] ? api.foeXY(b, b.F[e.to]) : { x: 230, y: GY }; add({ k: 'cut', x: q.x, y: q.y - 20, dur: .26, d: .08 + e.n * .09, a: e.n ? 2.3 : .8 }); return; }
    if (e.k === 'sunset') { add({ k: 'nova', x: 262, y: GY - 78, dur: .85 }); return; }
    if (e.k !== 'skill') return;
    p = api.heroPos(e.i);
    switch (e.sig) {
      case 'treasure': add({ k: 'ship', dur: 1.25 }); break;
      case 'daybreak': add({ k: 'rays', x: p.x, y: p.y - 40, dur: .9 }); break;
      case 'encore': for (i = 0; i < b.H.length; i++) if (b.H[i].alive) add({ k: 'spot', x: api.heroPos(i).x, y: api.heroPos(i).y, dur: 1.1, d: i * .07 }); break;
      case 'galaxy': for (i = 0; i < 12; i++) add({ k: 'starfall', x: 196 + (i * 53 % 150), y: GY - 8 + (i % 3) * 6, dur: .5, d: .12 + i * .08, c: i % 2 ? '#bff3ff' : '#ffe9a0' }); break;
      case 'avalanche': for (i = 0; i < 9; i++) add({ k: 'rock', x: 190 + (i * 41 % 150), y: GY + (i % 3) * 6, r: 6 + i * 5 % 7, dur: .62, d: i * .055 }); add({ k: 'shock', x: 265, y: GY + 6, dur: .8, d: .5, c: '214,190,150' }); break;
      case 'rainbow': for (i = 0; i < 16; i++) add({ k: 'drop', x: 14 + i * 11, y: GY + 4, dur: .7, d: (i * 7 % 16) * .03 }); break;
      case 'mirrorblade': add({ k: 'shards', x: p.x, y: p.y - 26, dur: .7 }); break;
      case 'golem': add({ k: 'shock', x: p.x, y: p.y + 2, dur: .8, c: '170,210,130' }); break;
      case 'oakwall': add({ k: 'shock', x: p.x + 20, y: p.y + 2, dur: .6, c: '200,170,110' }); break;
    }
  }
  function tint(b, dt) { clock += dt; if (b !== lastB) { lastB = b; fx = []; wallA = {}; giant = {}; sunA = guardA = freezeA = 0; }
    sunA += ((b.sunT > 0 ? 1 : 0) - sunA) * Math.min(1, dt * 5); guardA += ((b.guardT > 0 ? 1 : 0) - guardA) * Math.min(1, dt * 5); freezeA += ((b.freezeT > 0 ? 1 : 0) - freezeA) * Math.min(1, dt * 7); }

  // ---- behind the two teams: the sun, the stopped sky, the rainbow
  function back(g, b, api, dt) {
    tint(b, dt); var GY = api.GY, top = -api.TOP, calm = api.reduce, i;
    if (freezeA > .02) {
      g.globalAlpha = freezeA * .62; var v = g.createLinearGradient(0, top, 0, GY + 10); v.addColorStop(0, '#0d1238'); v.addColorStop(1, '#2a3d7a'); g.fillStyle = v; g.fillRect(0, top, 360, GY + 10 - top);
      for (i = 0; i < 40; i++) { g.globalAlpha = freezeA * (.45 + .5 * Math.abs(Math.sin(i * 2.1 + (calm ? 0 : clock * 1.3)))); spark(g, (i * 97) % 360, top + 8 + (i * 61) % Math.max(40, GY - top - 40), .8 + (i % 4) * .5, i % 3 ? '#dff3ff' : '#ffe9a0'); }
      g.globalAlpha = freezeA * .8; g.strokeStyle = '#bfe6ff'; g.lineWidth = 1.6; var cx0 = 264, cy0 = GY - 62; g.beginPath(); g.arc(cx0, cy0, 40, 0, PI2); g.stroke();
      for (i = 0; i < 12; i++) { var an = i * Math.PI / 6; g.beginPath(); g.moveTo(cx0 + Math.cos(an) * 35, cy0 + Math.sin(an) * 35); g.lineTo(cx0 + Math.cos(an) * 39, cy0 + Math.sin(an) * 39); g.stroke(); }
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0, cy0 - 26); g.moveTo(cx0, cy0); g.lineTo(cx0 + 17, cy0 + 8); g.stroke(); g.globalAlpha = 1;
    }
    if (guardA > .02) {
      var cols = ['255,140,155', '255,196,120', '255,238,140', '150,226,150', '130,200,245', '190,165,240'];
      for (i = 0; i < 6; i++) { g.strokeStyle = 'rgba(' + cols[i] + ',' + guardA * .8 + ')'; g.lineWidth = 6.4; g.beginPath(); g.ellipse(92, GY + 12, (104 - i * 6) * (.6 + .4 * guardA), (124 - i * 6) * (.6 + .4 * guardA), 0, Math.PI, PI2); g.stroke(); }
      glow(g, 92, GY - 30, 100, '255,255,255', .16 * guardA);
    }
    if (sunA > .02) {
      var sy = GY - 78 - 10 * sunA, pulse = calm ? 1 : 1 + Math.sin(clock * 7) * .05; glow(g, 262, sy, 130, '255,176,80', .55 * sunA);
      g.save(); g.translate(262, sy); g.scale(sunA * pulse, sunA * pulse); if (!calm) g.rotate(clock * .7);
      for (i = 0; i < 12; i++) { g.rotate(PI2 / 12); poly(g, [-5, -23, 5, -23, 0, i % 2 ? -34 : -42], i % 2 ? '#ff9a3d' : '#ffd05a'); }
      ell(g, 0, 0, 22, 22, '#ffbd45'); ell(g, -3, -4, 16, 16, '#ffe08a'); ell(g, -6, -7, 7, 7, '#fff7d6'); g.restore();
    }
  }
  // ---- between the teams and over them
  function front(g, b, api, dt) {
    var GY = api.GY, calm = api.reduce, j;
    b.H.forEach(function (h, i) {
      var want = h.alive && h.oakT > 0 ? 1 : 0; wallA[i] = (wallA[i] || 0) + (want - (wallA[i] || 0)) * Math.min(1, dt * 8);
      var k = wallA[i]; if (k < .03) return;
      var p = api.heroPos(i), x0 = p.x + 19, y0 = p.y + 7, heat = clamp((h.oakStore || 0) / (h.max * .8));
      g.save(); g.globalAlpha = clamp(k * 1.4); if (heat > .05) glow(g, x0 + 8, y0 - 34, 46, '190,240,120', heat * .55);
      for (var n = 0; n < 4; n++) { var px = x0 + n * 6.4, hh = (60 - Math.abs(n - 1.5) * 5) * ease(clamp(k)); poly(g, [px, y0, px, y0 - hh, px + 3.1, y0 - hh - 7, px + 6.2, y0 - hh, px + 6.2, y0], n % 2 ? '#8a5f38' : '#76502f'); poly(g, [px + .8, y0, px + .8, y0 - hh, px + 2, y0 - hh - 2, px + 2, y0], '#b58453'); }
      g.fillStyle = '#5a7f3c'; g.fillRect(x0 - 1, y0 - 42 * k, 27, 4); g.fillRect(x0 - 1, y0 - 17 * k, 27, 4); ell(g, x0 + 3, y0 - 44 * k, 4, 2.6, '#8cc265', .4); ell(g, x0 + 21, y0 - 19 * k, 4, 2.6, '#8cc265', -.5);
      if (heat > .05) { g.fillStyle = 'rgba(200,250,130,' + (.35 + heat * .6) + ')'; for (n = 0; n < 3; n++) g.fillRect(x0 + 4 + n * 8, y0 - 34 * k, 2.2, 20 * heat); }
      g.restore();
    });
    if (freezeA > .02) b.F.forEach(function (f) { if (!f.alive) return; var q = api.foeXY(b, f), s = f.boss ? 1.9 : 1; g.save(); g.globalAlpha = freezeA * .5; poly(g, [q.x - 17 * s, q.y + 4, q.x - 20 * s, q.y - 24 * s, q.x - 6 * s, q.y - 44 * s, q.x + 13 * s, q.y - 40 * s, q.x + 20 * s, q.y - 17 * s, q.x + 15 * s, q.y + 4], '#a8e2ff'); g.globalAlpha = freezeA * .8; g.strokeStyle = '#eefaff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(q.x - 6 * s, q.y - 44 * s); g.lineTo(q.x - 2 * s, q.y - 20 * s); g.lineTo(q.x + 15 * s, q.y + 4); g.stroke(); g.restore(); });
    if (sunA > .3 && !calm) b.F.forEach(function (f, i) { if (!f.alive) return; var q = api.foeXY(b, f); for (var n = 0; n < 3; n++) { var a = (clock * 1.5 + n * .33 + i * .2) % 1; g.globalAlpha = (1 - a) * sunA; ell(g, q.x - 8 + n * 8 + Math.sin(a * 6 + n) * 3, q.y - 8 - a * 26, 3.4 * (1 - a) + .8, 5 * (1 - a) + 1, n % 2 ? '#ff8a3a' : '#ffc84f'); } g.globalAlpha = 1; });
    if (guardA > .05) b.H.forEach(function (h, i) { if (!h.alive) return; var q = api.heroPos(i); g.strokeStyle = 'rgba(255,255,255,' + guardA * .55 + ')'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(q.x, q.y - 22, 17, 29, 0, 0, PI2); g.stroke(); });
    for (j = fx.length - 1; j >= 0; j--) {
      var e = fx[j]; if (e.d > 0) { e.d -= dt; continue; } e.t += dt; var q0 = e.t / e.dur; if (q0 >= 1) { fx.splice(j, 1); continue; }
      if (calm) q0 = .45; paint(g, e, q0, GY);
    }
    g.globalAlpha = 1;
  }
  function paint(g, e, q, GY) {
    var i, a = 1 - q;
    g.globalAlpha = 1;
    if (e.k === 'coinUp') { var x = e.x + e.vx * q * 1.6, y = e.y - e.vy * q * 1.5 + 118 * q * q; g.globalAlpha = Math.min(1, a * 3); ell(g, x, y, 4 * Math.abs(Math.cos(q * 9 + e.vx)) + .8, 4, '#ffd54a'); ell(g, x - .8, y - .9, 1.5, 1.7, '#fff4c0'); }
    else if (e.k === 'smash') { g.globalAlpha = a; g.strokeStyle = '#dff0b8'; g.lineWidth = 5 * a + 1; g.beginPath(); g.ellipse(e.x, e.y, 30 + q * 74, 7 + q * 12, 0, 0, PI2); g.stroke(); for (i = 0; i < 8; i++) ell(g, e.x - 70 + i * 20, e.y - Math.sin(q * Math.PI) * (12 + i * 7 % 16), 3.4 * a + 1, 2.8 * a + 1, i % 2 ? '#8b9186' : '#7fae5a'); }
    else if (e.k === 'shock') { g.globalAlpha = a; g.strokeStyle = 'rgba(' + e.c + ',.95)'; g.lineWidth = 6 * a + 1; g.beginPath(); g.ellipse(e.x, e.y, 14 + q * 96, 4 + q * 17, 0, 0, PI2); g.stroke(); }
    else if (e.k === 'splinter') { for (i = 0; i < 14; i++) { var r = ease(q) * (70 + i * 13 % 90), an = -.75 + i * .1; g.save(); g.globalAlpha = a; g.translate(e.x + Math.cos(an) * r, e.y + Math.sin(an) * r + q * q * 26); g.rotate(i + q * 9); poly(g, [-9, -1.6, 7, -2.4, 11, 0, 7, 2, -9, 1.6], i % 3 ? '#a87848' : '#8cc265'); g.restore(); } }
    else if (e.k === 'cut') { g.globalAlpha = a; g.save(); g.translate(e.x, e.y); g.rotate(e.a); poly(g, [-30 * (.4 + q), 0, 0, -3.4 * a, 30 * (.4 + q), 0, 0, 3.4 * a], '#e6f7ff'); g.restore(); }
    else if (e.k === 'nova') { glow(g, e.x, e.y, 60 + q * 160, '255,214,120', a * .9); g.globalAlpha = a; for (i = 0; i < 14; i++) { var b0 = i * PI2 / 14, r0 = 24 + ease(q) * 130; poly(g, [e.x + Math.cos(b0 - .06) * r0 * .5, e.y + Math.sin(b0 - .06) * r0 * .5, e.x + Math.cos(b0) * r0, e.y + Math.sin(b0) * r0, e.x + Math.cos(b0 + .06) * r0 * .5, e.y + Math.sin(b0 + .06) * r0 * .5], i % 2 ? '#ffd76a' : '#ff9a3d'); } }
    else if (e.k === 'ship') {
      var sx = -70 + ease(Math.min(1, q / .42)) * 270 + Math.max(0, q - .42) * 120, sy = GY + 12, al = Math.min(1, q * 8, a * 3.4); g.save(); g.globalAlpha = al; g.translate(sx, sy); g.rotate(q < .42 ? -.05 : Math.sin((q - .42) * 14) * .07 * a);
      poly(g, [-62, -26, 60, -26, 48, -6, 30, 2, -44, 2, -58, -8], '#7a4a2c'); poly(g, [-62, -26, 60, -26, 57, -20, -61, -20], '#c78f4e'); poly(g, [-60, -14, 53, -14, 51, -11, -59, -11], '#ffd76a'); poly(g, [60, -26, 88, -36, 60, -20], '#c78f4e');
      g.fillStyle = '#5b3821'; g.fillRect(-3, -96, 4, 72); g.fillRect(-38, -78, 3, 54); poly(g, [2, -92, 44, -62, 4, -36], '#f6efdc'); poly(g, [2, -92, 44, -62, 22, -64], '#ffffff'); poly(g, [-36, -76, -8, -56, -36, -36], '#e8dcc0'); poly(g, [-1, -96, 20, -104, -1, -110], '#e2553f'); for (i = 0; i < 4; i++) ell(g, -40 + i * 23, -17, 3, 3, '#2c1c12'); ell(g, 20, -30, 14, 5, '#ffd54a'); ell(g, 15, -33, 6, 4, '#fff0a8'); g.restore();
      g.globalAlpha = al * .9; g.strokeStyle = '#bfe8f4'; g.lineWidth = 3; for (var w = 0; w < 2; w++) { g.beginPath(); for (i = -90; i <= 90; i += 6) { var wy = GY + 13 + w * 6 + Math.sin(i * .16 + q * 20 + w) * 3; if (i === -90) g.moveTo(sx + i, wy); else g.lineTo(sx + i, wy); } g.stroke(); } }
    else if (e.k === 'rays') { g.save(); g.globalAlpha = Math.min(1, q * 6) * a; g.translate(e.x, e.y); for (i = 0; i < 7; i++) { var an2 = -.55 + i * .17, len = 330 * ease(Math.min(1, q * 2.2)); g.save(); g.rotate(an2); poly(g, [0, -1.5, len, -9, len, 9, 0, 1.5], i % 2 ? 'rgba(255,226,140,.34)' : 'rgba(255,190,110,.26)'); g.restore(); } g.restore(); glow(g, e.x, e.y, 44, '255,232,160', a); }
    else if (e.k === 'spot') { g.globalAlpha = Math.min(1, q * 5) * a; poly(g, [e.x - 6, -120, e.x + 6, -120, e.x + 20, e.y + 3, e.x - 20, e.y + 3], 'rgba(255,232,160,.42)'); ell(g, e.x, e.y + 3, 20, 5, 'rgba(255,232,160,.6)'); g.fillStyle = '#fff3c0'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText(['♪', '♫', '♬'][Math.round(e.x) % 3], e.x + Math.sin(q * 8) * 5, e.y - 62 - q * 24); }
    else if (e.k === 'starfall') { var fy = e.y - (1 - q) * 170, fx0 = e.x + (1 - q) * 70; g.globalAlpha = Math.min(1, a * 4); g.strokeStyle = e.c; g.lineWidth = 2.6; g.beginPath(); g.moveTo(fx0 + 20, fy - 48); g.lineTo(fx0, fy); g.stroke(); spark(g, fx0, fy, 5.4, '#ffffff'); if (q > .8) glow(g, e.x, e.y, 26, '200,235,255', (q - .8) * 4); }
    else if (e.k === 'rock') { var ry = e.y - (1 - Math.min(1, q / .6)) * 190 - (q > .6 ? Math.sin((q - .6) / .4 * Math.PI) * 12 : 0); g.globalAlpha = Math.min(1, a * 4); g.save(); g.translate(e.x - 24 * (1 - q), ry - e.r); g.rotate(q * 6 + e.r); poly(g, [-e.r, -e.r * .3, -e.r * .4, -e.r, e.r * .7, -e.r * .8, e.r, e.r * .1, e.r * .5, e.r * .9, -e.r * .7, e.r * .8], '#8d8577'); poly(g, [-e.r, -e.r * .3, -e.r * .4, -e.r, e.r * .7, -e.r * .8, 0, -e.r * .1], '#bdb39c'); g.restore(); if (q > .6) for (i = 0; i < 3; i++) ell(g, e.x - 10 + i * 10, e.y - (q - .6) * 26, 5 * a + 2, 4 * a + 1, 'rgba(222,208,180,.7)'); }
    else if (e.k === 'drop') { g.globalAlpha = Math.min(1, a * 3); g.strokeStyle = '#cfeaff'; g.lineWidth = 1.8; var dy = e.y - (1 - q) * 120; g.beginPath(); g.moveTo(e.x + 3, dy - 9); g.lineTo(e.x, dy); g.stroke(); }
    else if (e.k === 'shards') { for (i = 0; i < 9; i++) { var a1 = i * PI2 / 9 + q, r1 = 10 + ease(q) * 30; g.save(); g.globalAlpha = a; g.translate(e.x + Math.cos(a1) * r1, e.y + Math.sin(a1) * r1); g.rotate(a1 * 2); poly(g, [-3, -7, 4, -4, 3, 7, -4, 4], i % 2 ? '#dff4ff' : '#9fd0ee'); g.restore(); } }
  }
  // how big a companion stands (the moss giant), eased so it swells rather than pops
  function scaleOf(h, i, dt, calm) { var want = h.giantT > 0 ? 1.62 : 1; giant[i] = calm ? want : (giant[i] || 1) + (want - (giant[i] || 1)) * Math.min(1, dt * 6); return giant[i]; }

  // ---------------------------------------------------------------- the fusion itself: two friends step into one light and someone new steps out
  // t in seconds from the start; about 2.6 s to the reveal. Drawn in a 320 x 230 picture.
  var SHOW_AT = 1.75;
  function ceremony(g, t, mix, drawHero, calm) {
    var D = root.IAD, a = root.IA.HERO[mix.of[0]], b = root.IA.HERO[mix.of[1]], cx = 160, gy = 196, i; if (calm) t = 9;
    var c0 = rgb(mix.c[0]), c1 = rgb(mix.c[1]), v = g.createLinearGradient(0, 0, 0, 230); v.addColorStop(0, '#141a2c'); v.addColorStop(1, '#3a2c33'); g.fillStyle = v; g.fillRect(0, 0, 320, 230);
    for (i = 0; i < 26; i++) { g.globalAlpha = .25 + .45 * Math.abs(Math.sin(i * 1.7 + t)); spark(g, (i * 71) % 320, (i * 37) % 120, .7 + i % 3 * .4, '#fff0c8'); } g.globalAlpha = 1;
    ell(g, cx, gy + 6, 118, 20, 'rgba(0,0,0,.28)'); ell(g, cx, gy + 4, 92, 14, 'rgba(255,200,120,.12)');
    var meet = ease(clamp(t / 1.1)), show = clamp((t - SHOW_AT) / .45), flash = t > 1.25 ? clamp(1 - Math.abs(t - SHOW_AT) / .5) : 0;
    if (t >= SHOW_AT) {
      g.save(); g.translate(cx, gy - 62); if (!calm) g.rotate((t - SHOW_AT) * .22); for (i = 0; i < 16; i++) { g.rotate(PI2 / 16); g.globalAlpha = .5 * show; poly(g, [-9, -24, 9, -24, 22, -190, -22, -190], 'rgba(' + (i % 2 ? c1 : '255,222,140') + ',.34)'); } g.restore(); g.globalAlpha = 1; glow(g, cx, gy - 56, 120, c1, .5 * show);
    }
    var orbR = 58 * (1 - meet) + 3;
    if (t < SHOW_AT) {
      var up = clamp((t - .75) / .6), fade = 1 - clamp((t - 1.15) / .45);
      glow(g, cx, gy - 50, 40 + 60 * up, '255,232,170', .25 + .6 * up);
      if (fade > 0) { drawHero(g, { id: a.id, role: a.role, lv: 30 }, cx - 26 - orbR * 1.25, gy - up * 10, fade, 1.75, { walk: calm ? null : t * 9 }); g.save(); g.translate((cx + 26 + orbR * 1.25) * 2, 0); g.scale(-1, 1); drawHero(g, { id: b.id, role: b.role, lv: 30 }, cx + 26 + orbR * 1.25, gy - up * 10, fade, 1.75, { walk: calm ? null : t * 9 }); g.restore(); }
      for (i = 0; i < 22; i++) { var th = i * .9 + t * (3 + up * 7), rr = (70 - i * 1.5) * (1 - up * .85) + 6; g.globalAlpha = .3 + up * .6; ell(g, cx + Math.cos(th) * rr, gy - 50 + Math.sin(th) * rr * .62, 2.3, 2.3, i % 2 ? 'rgb(' + c0 + ')' : 'rgb(' + c1 + ')'); } g.globalAlpha = 1;
    } else {
      var pop = calm ? 1 : 1 + Math.sin(clamp((t - SHOW_AT) / .5) * Math.PI) * .16; drawHero(g, { id: mix.id, role: mix.role, lv: 30, st: 5 }, cx, gy, 1, 2.45 * pop / (mix.size || 1), null);
      if (!calm) for (i = 0; i < 26; i++) { var p = clamp((t - SHOW_AT) / 1.5), r2 = ease(p) * (60 + i * 17 % 90), aa = i * 2.4; g.globalAlpha = 1 - p; spark(g, cx + Math.cos(aa) * r2, gy - 60 + Math.sin(aa) * r2 * .8 + p * p * 24, 3.4 * (1 - p) + 1, i % 3 ? '#ffe9a0' : 'rgb(' + c1 + ')'); } g.globalAlpha = 1;
    }
    if (flash > 0 && !calm) { g.globalAlpha = flash; g.fillStyle = '#fff8e6'; g.fillRect(0, 0, 320, 230); g.globalAlpha = 1; }
    return t >= SHOW_AT;
  }
  root.IAMX = { on: on, back: back, front: front, scaleOf: scaleOf, ceremony: ceremony, SHOW_AT: SHOW_AT, reset: function () { fx = []; lastB = null; }, peek: function () { return { n: fx.length, kinds: fx.map(function (e) { return e.k; }), sun: sunA, guard: guardA, freeze: freezeA }; } };
})(typeof window !== 'undefined' ? window : globalThis);
