/* 모닥불 원정대 — the battle scene. One still side view: the camera never moves, zooms or shakes.
 * Characters bob gently, step forward to strike, flash when hit, and numbers float up. Drawn with plain canvas shapes. */
(function (root) {
  'use strict';
  var D = root.IAD, L = root.IAL;
  var W = 360, H = 210, GY = 158;
  var cv = null, cx = null, bg = {}, fx = [], anim = { h: {}, f: {} }, lastB = null, lastWave = -1, clock = 0, chest = null, banner = null, reduce = false;

  function init(canvas) {
    cv = canvas; if (!cv || !cv.getContext) return;
    cx = cv.getContext('2d'); if (!cx) return;
    resize();
  }
  function resize() {
    if (!cv || !cx) return;
    var dpr = Math.min(3, root.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function setReduce(v) { reduce = !!v; }

  // ---------------------------------------------------------------- positions
  function heroPos(i) { return { x: 152 - i * 29, y: GY + (i % 2 ? 9 : 0) }; }
  function foeXY(b, f) {
    var n = b.F.length, bossWave = b.F[0] && b.F[0].boss, p;
    if (f.boss) p = { x: 266, y: GY + 2 };
    else if (bossWave) p = { x: 326, y: GY + 8 };
    else p = { x: (n >= 4 ? 212 : 216) + f.slot * (n >= 4 ? 34 : 40), y: GY + (f.slot % 2 ? 9 : 0) };
    if (b.phase === 'enter') { var k = Math.min(1, b.pt / 0.9); p = { x: p.x + (1 - ease(k)) * 70, y: p.y, a: k }; }
    return p;
  }
  function ease(k) { return 1 - Math.pow(1 - k, 3); }

  // ---------------------------------------------------------------- background, drawn once per region
  function background(reg) {
    if (bg[reg.id]) return bg[reg.id];
    var c = root.document.createElement('canvas'); if (!c.getContext) return null;
    var dpr = Math.min(3, root.devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr;
    var g = c.getContext('2d'); if (!g) return null; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var sky = g.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, reg.sky[0]); sky.addColorStop(1, reg.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    var r = mulberry(reg.id.length * 977 + reg.id.charCodeAt(0));
    var dark = reg.deco === 'cave' || reg.deco === 'stars' || reg.deco === 'castle' || reg.deco === 'mire';
    if (reg.deco === 'stars') { for (var i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,240,' + (0.3 + r() * 0.6) + ')'; g.fillRect(r() * W, r() * (GY - 20), 1.4, 1.4); } circle(g, 300, 40, 16, '#f4eccb'); circle(g, 306, 36, 14, reg.sky[0]); }
    if (reg.deco === 'trees') { for (i = 0; i < 9; i++) { var x = i * 44 + r() * 20, h = 50 + r() * 30; g.fillStyle = 'rgba(70,110,70,0.35)'; g.fillRect(x - 3, GY - h, 6, h); circle(g, x, GY - h, 18 + r() * 8, 'rgba(80,140,80,0.45)'); } }
    if (reg.deco === 'hills') { for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(140,170,90,' + (0.25 + i * 0.1) + ')'; g.beginPath(); g.ellipse(i * 120 - 20, GY + 10, 120, 50 - i * 6, 0, Math.PI, 2 * Math.PI); g.fill(); } g.fillStyle = 'rgba(255,255,255,0.7)'; cloud(g, 70, 40); cloud(g, 250, 28); }
    if (reg.deco === 'cave') { g.fillStyle = 'rgba(30,36,46,0.55)'; for (i = 0; i < 14; i++) { var sx = i * 27 + r() * 10; g.beginPath(); g.moveTo(sx - 10, 0); g.lineTo(sx + 10, 0); g.lineTo(sx, 20 + r() * 40); g.fill(); } for (i = 0; i < 8; i++) { g.fillStyle = 'rgba(160,230,230,' + (0.3 + r() * 0.4) + ')'; g.beginPath(); var cx2 = r() * W, cy2 = 60 + r() * 70; g.moveTo(cx2, cy2 - 7); g.lineTo(cx2 + 4, cy2); g.lineTo(cx2, cy2 + 7); g.lineTo(cx2 - 4, cy2); g.fill(); } }
    if (reg.deco === 'castle') { g.fillStyle = 'rgba(40,34,52,0.45)'; for (i = 0; i < 5; i++) { var tx = 20 + i * 80, th = 60 + r() * 40; g.fillRect(tx, GY - th, 34, th); for (var b = 0; b < 3; b++) g.fillRect(tx + b * 13, GY - th - 8, 8, 8); g.fillStyle = 'rgba(255,214,120,0.5)'; g.fillRect(tx + 13, GY - th + 18, 7, 10); g.fillStyle = 'rgba(40,34,52,0.45)'; } }
    if (reg.deco === 'peaks') { for (i = 0; i < 5; i++) { var px = i * 90 - 10, ph = 70 + r() * 40; g.fillStyle = 'rgba(150,175,200,0.55)'; g.beginPath(); g.moveTo(px - 60, GY); g.lineTo(px, GY - ph); g.lineTo(px + 60, GY); g.fill(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(px - 16, GY - ph + 26); g.lineTo(px, GY - ph); g.lineTo(px + 16, GY - ph + 26); g.fill(); } }
    if (reg.deco === 'sea') { g.fillStyle = 'rgba(70,170,190,0.55)'; g.fillRect(0, GY - 46, W, 40); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5; for (i = 0; i < 12; i++) { var wx = r() * W, wy = GY - 40 + r() * 30; g.beginPath(); g.arc(wx, wy, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } for (i = 0; i < 5; i++) { var cxs = 20 + i * 80 + r() * 20; g.fillStyle = ['#e2706a', '#f2a65a', '#c97ac9'][i % 3]; for (var br = 0; br < 3; br++) g.fillRect(cxs + br * 5 - 5, GY - 18 - br * 4, 3, 14 + br * 4); } }
    if (reg.deco === 'dunes') { circle(g, 290, 52, 22, 'rgba(255,230,170,0.85)'); for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(214,150,90,' + (0.3 + i * 0.12) + ')'; g.beginPath(); g.ellipse(i * 110 + r() * 30, GY + 4, 110, 34 - i * 4, 0, Math.PI, 2 * Math.PI); g.fill(); } for (i = 0; i < 3; i++) { var kx = 40 + i * 130 + r() * 30; g.fillStyle = 'rgba(80,130,70,0.6)'; roundRect(g, kx, GY - 34, 7, 30, 3, 'rgba(80,130,70,0.6)'); roundRect(g, kx - 7, GY - 26, 6, 12, 3, 'rgba(80,130,70,0.6)'); } }
    if (reg.deco === 'mire') { for (i = 0; i < 8; i++) { var rx = i * 48 + r() * 20; g.fillStyle = 'rgba(40,60,40,0.55)'; g.fillRect(rx, GY - 60 - r() * 30, 3, 70); circle(g, rx + 1, GY - 64 - r() * 20, 4, 'rgba(110,80,50,0.7)'); } for (i = 0; i < 25; i++) circle(g, r() * W, r() * (GY - 30), 1.6, 'rgba(220,240,120,' + (0.3 + r() * 0.5) + ')'); g.fillStyle = 'rgba(90,120,90,0.4)'; g.beginPath(); g.ellipse(180, GY + 2, 120, 8, 0, 0, Math.PI * 2); g.fill(); }
    if (reg.deco === 'clouds') { for (i = 0; i < 7; i++) { g.fillStyle = 'rgba(255,255,255,0.8)'; cloud(g, r() * W, 20 + r() * 80); } g.fillStyle = 'rgba(200,210,240,0.6)'; for (i = 0; i < 3; i++) { var ck = 60 + i * 120; g.fillRect(ck, GY - 80, 26, 80); g.beginPath(); g.moveTo(ck - 4, GY - 80); g.lineTo(ck + 13, GY - 100); g.lineTo(ck + 30, GY - 80); g.fill(); } }
    var gr = g.createLinearGradient(0, GY - 6, 0, H); gr.addColorStop(0, reg.ground); gr.addColorStop(1, shade(reg.ground, -0.25));
    g.fillStyle = gr; g.fillRect(0, GY - 6, W, H);
    g.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    for (i = 0; i < 30; i++) g.fillRect(r() * W, GY + r() * 50, 6 + r() * 10, 2);
    bg[reg.id] = c; return c;
  }
  function cloud(g, x, y) { circle(g, x, y, 10, null); circle(g, x + 12, y - 4, 12, null); circle(g, x + 25, y, 9, null); }
  function mulberry(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function circle(g, x, y, r, c) { if (c) g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = n >> 8 & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); }
    return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
  }

  // ---------------------------------------------------------------- characters
  function drawHero(g, h, x, y, a, s) {
    var H0 = root.IA.HERO[h.id], hair = H0.c[0], cloth = H0.c[1], sz = s * (H0.size || 1);
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(sz, sz);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(0, 1, 12, 3.5, 0, 0, Math.PI * 2); g.fill();
    // legs, body
    g.fillStyle = shade(cloth, -0.35); g.fillRect(-6, -9, 4, 9); g.fillRect(2, -9, 4, 9);
    var lv = h.lv || 1, look = root.IA.lookAt(lv);
    if (look >= 3) { g.fillStyle = CAPES[Math.floor(lv / 25) % CAPES.length]; g.beginPath(); g.moveTo(-8, -25); g.lineTo(8, -25); g.lineTo(11, -5 + Math.sin(clock * 3) * (reduce ? 0 : 1)); g.lineTo(-13, -4); g.fill(); }
    roundRect(g, -9, -26, 18, 19, 6, cloth);
    if (look >= 1) { roundRect(g, -9, -27, 18, 5, 2.5, SCARF[Math.floor(lv / 5) % SCARF.length]); g.fillRect(-9, -24, 4, 8); }
    if (look >= 2) star(g, 4, -18, 3, '#ffe08a');
    // weapon behind/in front by role
    weapon(g, h.role, cloth);
    // head
    circle(g, 0, -33, 10, '#f6dcc0');
    g.fillStyle = hair; g.beginPath(); g.arc(0, -35, 10.5, Math.PI * 1.02, Math.PI * 1.98); g.fill();
    g.fillRect(-10, -37, 4, 8);
    g.fillStyle = '#3a2c28'; g.fillRect(3, -34, 2, 3); g.fillRect(-2, -34, 2, 3);
    g.fillStyle = 'rgba(230,120,110,0.5)'; g.fillRect(4, -30, 3, 1.5);
    if (H0.hat) hat(g, H0.hat, hair, cloth);
    if (look >= 4) { g.save(); g.translate(0, H0.hat ? -7 : 0); g.fillStyle = '#ffd54a'; g.beginPath(); g.moveTo(-6, -44); g.lineTo(-6, -50); g.lineTo(-3, -47); g.lineTo(0, -52); g.lineTo(3, -47); g.lineTo(6, -50); g.lineTo(6, -44); g.fill(); g.restore(); }
    if (look >= 5) { var rings = Math.min(4, look - 4), pulse = reduce ? 0 : Math.sin(clock * 2) * 1.5; g.lineWidth = 1.4; for (var ri = 0; ri < rings; ri++) { g.strokeStyle = 'rgba(255,225,140,' + (0.55 - ri * 0.1) + ')'; g.beginPath(); g.ellipse(0, -2, 14 + ri * 4 + pulse, 4 + ri, 0, 0, Math.PI * 2); g.stroke(); } }
    g.restore();
  }
  // every companion wears their own little hat, so the party reads at a glance
  function hat(g, k, hair, cloth) {
    var t = reduce ? 0 : clock;
    switch (k) {
      case 'helm': g.fillStyle = '#a9b3bf'; g.beginPath(); g.arc(0, -35, 11.5, Math.PI, 2 * Math.PI); g.fill(); g.fillRect(-12, -36, 24, 3); g.fillStyle = '#8a94a0'; g.fillRect(-1.2, -46, 2.4, 10); break;
      case 'acorn': g.fillStyle = '#8a5a2a'; g.beginPath(); g.ellipse(0, -41, 11, 6, 0, Math.PI, 2 * Math.PI); g.fill(); g.fillRect(-11, -42, 22, 3); g.fillStyle = '#6a4220'; g.fillRect(-1, -51, 2.2, 5); break;
      case 'feather': g.fillStyle = cloth; g.fillRect(-10, -42, 20, 3); g.fillStyle = '#fff6e8'; g.beginPath(); g.moveTo(5, -42); g.quadraticCurveTo(14, -52 + Math.sin(t * 2) * 0.8, 9, -58); g.quadraticCurveTo(8, -50, 5, -42); g.fill(); break;
      case 'sunhat': g.fillStyle = '#e8c878'; g.beginPath(); g.ellipse(0, -41, 17, 4, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(0, -41, 8, Math.PI, 2 * Math.PI); g.fill(); g.fillStyle = '#e2553f'; g.fillRect(-8, -43, 16, 2); break;
      case 'leaf': g.fillStyle = '#5fb05a'; g.save(); g.translate(1, -45); g.rotate(-0.5 + Math.sin(t * 1.5) * 0.08); g.beginPath(); g.ellipse(0, -6, 3.5, 7, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#3f7f3a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -11); g.stroke(); g.restore(); break;
      case 'ribbon': g.fillStyle = '#ff8fb0'; g.beginPath(); g.moveTo(6, -42); g.lineTo(1, -47); g.lineTo(1, -37); g.fill(); g.beginPath(); g.moveTo(6, -42); g.lineTo(11, -47); g.lineTo(11, -37); g.fill(); circle(g, 6, -42, 2, '#ff6f98'); break;
      case 'bandana': g.fillStyle = '#e2553f'; g.beginPath(); g.arc(0, -36, 10.8, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.fillRect(-11, -38, 22, 3); g.beginPath(); g.moveTo(-10, -37); g.lineTo(-17, -33 + Math.sin(t * 4) * 1); g.lineTo(-15, -38); g.fill(); break;
      case 'beanie': g.fillStyle = cloth; g.beginPath(); g.arc(0, -37, 11, Math.PI, 2 * Math.PI); g.fill(); g.fillStyle = shade(cloth, 0.3); g.fillRect(-11, -38, 22, 3.5); circle(g, 0, -49, 3, '#fff6e8'); break;
      case 'drop': g.fillStyle = '#7cc6f0'; g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(6, -48, 0, -45); g.quadraticCurveTo(-6, -48, 0, -56); g.fill(); circle(g, -1.5, -49, 1.2, '#e8f8ff'); break;
      case 'horns': g.fillStyle = '#f0e6d0'; for (var hs = -1; hs <= 1; hs += 2) { g.beginPath(); g.moveTo(hs * 6, -42); g.quadraticCurveTo(hs * 14, -46, hs * 12, -53); g.quadraticCurveTo(hs * 10, -46, hs * 3, -43); g.fill(); } break;
      case 'comet': g.fillStyle = 'rgba(255,224,138,0.45)'; g.beginPath(); g.moveTo(-12, -44); g.lineTo(3, -51); g.lineTo(3, -46); g.fill(); star(g, 4, -49, 5 + Math.sin(t * 3) * 0.6, '#ffe08a'); break;
      case 'band': g.fillStyle = shade(cloth, -0.1); g.fillRect(-10.5, -40, 21, 3); circle(g, 0, -38.5, 2.2, '#8fe3ff'); break;
      case 'antenna': g.strokeStyle = '#3a2c28'; g.lineWidth = 1; for (var as = -1; as <= 1; as += 2) { g.beginPath(); g.moveTo(as * 3, -44); g.lineTo(as * 6, -52); g.stroke(); circle(g, as * 6, -53 + Math.sin(t * 4 + as) * 0.8, 2, '#ffe08a'); } break;
      case 'shell': g.fillStyle = '#f2c6b0'; g.beginPath(); g.moveTo(-6, -43); g.lineTo(0, -52); g.lineTo(6, -43); g.fill(); g.strokeStyle = '#d99a80'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3, -44); g.lineTo(0, -51); g.moveTo(3, -44); g.lineTo(0, -51); g.stroke(); break;
      case 'moss': circle(g, -5, -44, 3.5, '#6f9f4a'); circle(g, 0, -46, 4, '#7fb05a'); circle(g, 5, -44, 3.5, '#6f9f4a'); circle(g, 2, -48, 1.4, '#ffe08a'); break;
      case 'crest': g.fillStyle = '#ff9a3a'; g.beginPath(); g.moveTo(-5, -43); g.quadraticCurveTo(-3, -52, 0, -56 + Math.sin(t * 6) * 1); g.quadraticCurveTo(3, -52, 5, -43); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(-2, -43); g.quadraticCurveTo(0, -48, 0, -50); g.quadraticCurveTo(1, -47, 2, -43); g.fill(); break;
      case 'pearl': for (var pi = 0; pi < 5; pi++) circle(g, -8 + pi * 4, -42 - Math.sin(pi / 4 * Math.PI) * 2, 1.8, '#f4f0ff'); break;
      case 'cloud': circle(g, -5, -46, 4, '#ffffff'); circle(g, 1, -48, 5, '#ffffff'); circle(g, 6, -45.5, 3.5, '#ffffff'); break;
      case 'rock': g.fillStyle = '#9a948a'; g.beginPath(); g.moveTo(-7, -42); g.lineTo(-4, -50); g.lineTo(3, -51); g.lineTo(7, -43); g.fill(); g.fillStyle = '#b8b2a8'; g.fillRect(-2, -49, 3, 2); break;
      case 'tail': g.fillStyle = hair; g.beginPath(); g.ellipse(-12, -36 + Math.sin(t * 2) * 0.6, 4, 7, 0.5, 0, Math.PI * 2); g.fill(); star(g, -9, -42, 3, '#ffe08a'); break;
    }
  }
  var SCARF = ['#e2553f', '#f2b134', '#4fa35a', '#3f7fd0', '#9a5fd0'], CAPES = ['#8a2f3a', '#2f4f8a', '#2f7a4f', '#6a3f8a'];
  function weapon(g, role, cloth) {
    if (role === 'tank') { roundRect(g, 4, -27, 12, 17, 4, '#9aa6b4'); circle(g, 10, -18.5, 3, '#f2d36b'); }
    else if (role === 'warrior') { g.fillStyle = '#d9dee6'; g.save(); g.translate(10, -18); g.rotate(-0.7); g.fillRect(-1.5, -18, 3, 18); g.fillStyle = '#8a5a2a'; g.fillRect(-4, 0, 8, 3); g.restore(); }
    else if (role === 'ranger') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 2; g.beginPath(); g.arc(9, -18, 11, -1.2, 1.2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(9 + 11 * Math.cos(-1.2), -18 + 11 * Math.sin(-1.2)); g.lineTo(9 + 11 * Math.cos(1.2), -18 + 11 * Math.sin(1.2)); g.stroke(); }
    else if (role === 'mage') { g.fillStyle = '#7a5530'; g.fillRect(9, -40, 2.5, 34); star(g, 10, -42, 5, '#ffe08a'); g.fillStyle = shade(cloth, -0.2); g.beginPath(); g.moveTo(-11, -40); g.lineTo(0, -58); g.lineTo(11, -40); g.fill(); }
    else if (role === 'healer') { g.fillStyle = '#c9a26a'; g.fillRect(9, -38, 2.5, 32); circle(g, 10, -40, 4.5, '#bff0c4'); circle(g, 10, -40, 2, '#ffffff'); }
    else if (role === 'bard') { g.save(); g.translate(7, -16); g.rotate(-0.5); g.fillStyle = '#b07a3a'; g.beginPath(); g.ellipse(0, 0, 6, 7.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(-1, -17, 2.5, 12); circle(g, 0, 0, 2, '#3a2412'); g.restore(); }
  }
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  function roundRect(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
  function eyes(g, x, y, sp, big) { var r = big ? 2.6 : 2; circle(g, x - sp, y, r + 1, '#fff'); circle(g, x + sp, y, r + 1, '#fff'); circle(g, x - sp - 0.8, y, r * 0.7, '#222'); circle(g, x + sp - 0.8, y, r * 0.7, '#222'); }
  function drawFoe(g, f, x, y, a, flash) {
    var M = D.MOBS[f.mob], c = flash ? '#ffffff' : M.c, s = f.boss ? 1.9 : 1, t = clock;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(0, 1, 13, 3.5, 0, 0, Math.PI * 2); g.fill();
    var sh = M.shape;
    if (sh === 'blob') { var sq = 1 + Math.sin(t * 3 + f.slot) * 0.04; g.fillStyle = c; g.beginPath(); g.ellipse(0, -10 * sq, 13 / sq, 10 * sq, 0, 0, Math.PI * 2); g.fill(); circle(g, -4, -15, 3, 'rgba(255,255,255,0.5)'); eyes(g, -3, -11, 4); }
    else if (sh === 'shroom') { g.fillStyle = '#f3e6cf'; g.fillRect(-5, -14, 10, 14); g.fillStyle = c; g.beginPath(); g.ellipse(0, -16, 14, 9, 0, Math.PI, 2 * Math.PI); g.fill(); circle(g, -5, -20, 2.4, '#fff'); circle(g, 5, -19, 2, '#fff'); eyes(g, -2, -8, 3); }
    else if (sh === 'flyer') { var fl = Math.sin(t * 9 + f.slot) * 5, yy = -30 + Math.sin(t * 2 + f.slot) * 3; g.fillStyle = shade(M.c, -0.15); if (flash) g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-10, yy - 2, 10, 5 + fl * 0.3, -0.4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(10, yy - 2, 10, 5 - fl * 0.3, 0.4, 0, Math.PI * 2); g.fill(); circle(g, 0, yy, 7, c); eyes(g, -2, yy - 1, 2.6); }
    else if (sh === 'biped') { g.fillStyle = shade(M.c, -0.3); if (flash) g.fillStyle = '#fff'; g.fillRect(-6, -9, 4, 9); g.fillRect(2, -9, 4, 9); roundRect(g, -9, -26, 18, 19, 5, c); circle(g, 0, -33, 9.5, flash ? '#fff' : shade(M.c, 0.25)); eyes(g, -3, -34, 3.2); g.fillStyle = '#8a7a6a'; g.save(); g.translate(-11, -18); g.rotate(0.6); g.fillRect(-1.5, -16, 3, 16); g.restore(); }
    else if (sh === 'beast') { g.fillStyle = c; g.beginPath(); g.ellipse(0, -11, 15, 9, 0, 0, Math.PI * 2); g.fill(); circle(g, -13, -16, 7.5, c); g.fillStyle = shade(M.c, -0.25); if (flash) g.fillStyle = '#fff'; g.fillRect(-10, -4, 4, 5); g.fillRect(6, -4, 4, 5); g.beginPath(); g.moveTo(-17, -21); g.lineTo(-14, -29); g.lineTo(-11, -21); g.fill(); eyes(g, -15, -17, 2.4); }
    else if (sh === 'crab') { g.fillStyle = c; g.beginPath(); g.ellipse(0, -10, 14, 8, 0, 0, Math.PI * 2); g.fill(); circle(g, -15, -18, 5, c); circle(g, 15, -18, 5, c); g.fillStyle = shade(M.c, -0.3); for (var l = -1; l <= 1; l += 2) { g.fillRect(l * 8 - 1, -4, 2, 5); g.fillRect(l * 12 - 1, -4, 2, 5); } eyes(g, 0, -17, 4); }
    else if (sh === 'eye') { var ey = -28 + Math.sin(t * 2.2 + f.slot) * 3; circle(g, 0, ey, 11, c); circle(g, 0, ey, 6, '#fff'); circle(g, -1.5, ey, 3.2, '#222'); g.fillStyle = c; g.beginPath(); g.moveTo(-8, ey + 7); g.lineTo(0, ey + 16); g.lineTo(8, ey + 7); g.fill(); }
    if (f.boss) { star(g, 0, sh === 'flyer' || sh === 'eye' ? -48 : sh === 'biped' ? -47 : -24, 5, '#ffd54a'); }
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
  function addFx(o) { fx.push(o); if (fx.length > 80) fx.shift(); }
  function onEvents(G, evs) {
    var b = G.b; if (!b) return;
    evs.forEach(function (e) {
      var p;
      if (e.b && e.b !== b) return;
      if (e.k === 'hit') {
        if (e.side === 'f') { var f = b.F[e.i]; if (!f) return; p = foeXY(b, f); (anim.f[e.i] = anim.f[e.i] || {}).flash = 0.12; addFx({ k: 'num', x: p.x + (Math.random() * 10 - 5), y: p.y - (f.boss ? 70 : 44), t: 0, dur: 0.9, text: String(e.v), c: e.crit ? '#ffd54a' : '#ffffff', big: e.crit }); }
        else { p = heroPos(e.i); (anim.h[e.i] = anim.h[e.i] || {}).flash = 0.12; addFx({ k: 'num', x: p.x + (Math.random() * 8 - 4), y: p.y - 48, t: 0, dur: 0.9, text: String(e.v), c: '#ff9a8a' }); }
      } else if (e.k === 'heal') { p = heroPos(e.i); addFx({ k: 'num', x: p.x, y: p.y - 50, t: 0, dur: 1, text: '+' + e.v, c: '#9cf0a8' }); addFx({ k: 'glow', x: p.x, y: p.y - 20, t: 0, dur: 0.5, c: 'rgba(160,255,180,' }); }
      else if (e.k === 'act') {
        if (e.side === 'h') {
          var a = anim.h[e.i] = anim.h[e.i] || {};
          if (e.kind === 'melee') a.lunge = 0.22;
          else if (e.kind === 'shot' && b.F[e.to]) { var hp = heroPos(e.i), tp = foeXY(b, b.F[e.to]); addFx({ k: 'arrow', x: hp.x + 10, y: hp.y - 20, x2: tp.x, y2: tp.y - 18, t: 0, dur: 0.22 }); a.lunge = 0.12; }
          else if (e.kind === 'magic') { b.F.forEach(function (f) { if (f.alive) { var q = foeXY(b, f); addFx({ k: 'spark', x: q.x, y: q.y - 18, t: 0, dur: 0.4 }); } }); a.lunge = 0.1; }
        } else { (anim.f[e.i] = anim.f[e.i] || {}).lunge = 0.22; }
      } else if (e.k === 'skill') {
        p = heroPos(e.i); var HH = e.id && root.IA.HERO[e.id];
        addFx({ k: 'label', x: p.x, y: p.y - 66, t: 0, dur: 1.2, text: HH && HH.sig ? L.sigName(HH, e.r) : L.skillName(e.role), c: HH ? HH.c[1] : null });
        if (HH && HH.sig) sigFx(b, e, p, HH); else if (e.role === 'healer') b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y - 16, t: 0, dur: 0.6, c: 'rgba(160,255,180,' }); } });
      } else if (e.k === 'slam') { b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y, t: 0, dur: 0.6, c: 'rgba(255,120,100,', flat: 1 }); } }); }
      else if (e.k === 'kill') { var ff = b.F[e.i]; if (ff) { p = foeXY(b, ff); addFx({ k: 'coin', x: p.x, y: p.y - 20, t: 0, dur: 0.9 }); } (anim.f[e.i] = anim.f[e.i] || {}).die = 0; }
      else if (e.k === 'revive') { p = heroPos(e.i); addFx({ k: 'label', x: p.x, y: p.y - 64, t: 0, dur: 1.2, text: L.t('r.revive') }); addFx({ k: 'ring', x: p.x, y: p.y - 18, t: 0, dur: 0.8, c: 'rgba(200,230,255,' }); }
      else if (e.k === 'floorClear') { if (e.loot && e.loot.length) chest = { t: 0, loot: e.loot }; if (b.bossFloor) banner = { t: 0, dur: 1.6, text: L.t('r.bossDown') }; }
      else if (e.k === 'wave' && e.boss) { banner = { t: 0, dur: 1.6, text: L.t('r.bossUp') }; }
      else if (e.k === 'wipe') { banner = { t: 0, dur: 1.8, text: L.t('r.wipe') }; }
    });
  }

  // ---------------------------------------------------------------- frame
  function frame(G, dt) {
    if (!cx || !G || !G.b) return;
    var b = G.b, g = cx; clock += dt;
    if (b !== lastB || b.wave !== lastWave) { if (b !== lastB) { anim.h = {}; chest = null; } anim.f = {}; lastB = b; lastWave = b.wave; }
    var img = background(b.place.region);
    if (img) g.drawImage(img, 0, 0, W, H); else { g.fillStyle = b.place.region.sky[1]; g.fillRect(0, 0, W, H); }
    // campfire behind the party
    var fl = reduce ? 0 : Math.sin(clock * 9) * 1.5;
    g.fillStyle = '#6b4a2a'; g.fillRect(8, GY - 2, 18, 4); circle(g, 17, GY - 9 - fl * 0.3, 6 + fl * 0.3, 'rgba(255,170,60,0.9)'); circle(g, 17, GY - 11 - fl * 0.5, 3.4, 'rgba(255,236,150,0.95)');
    // heroes
    b.H.forEach(function (h, i) {
      var a = anim.h[i] || (anim.h[i] = {}), p = heroPos(i), bob = reduce ? 0 : Math.sin(clock * 2.4 + i) * 1.2, dx = 0;
      if (a.lunge > 0) { dx = Math.sin((1 - a.lunge / 0.22) * Math.PI) * 9; a.lunge -= dt; }
      var alpha = h.alive ? 1 : 0.28;
      if (h.tauntT > 0 && h.alive) { g.strokeStyle = 'rgba(255,170,90,' + (0.45 + (reduce ? 0 : Math.sin(clock * 5) * 0.2)) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x + dx, p.y, 20, 6, 0, 0, Math.PI * 2); g.stroke(); }
      if (h.shieldT > 0) { g.strokeStyle = 'rgba(160,200,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x + dx, p.y - 22, 22, 0, Math.PI * 2); g.stroke(); }
      drawHero(g, h, p.x + dx, p.y + (h.alive ? bob : 6), alpha, 1);
      if (a.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + (a.flash / 0.12 * 0.55) + ')'; circle(g, p.x + dx, p.y - 24, 14, null); a.flash -= dt; }
      if (h.alive) hpBar(g, p.x, p.y - 52, 26, h.hp, h.max, h.hp / h.max > 0.35 ? '#6fd17a' : '#f0a24a');
      if (h.alive && h.st) starTag(g, p.x, p.y - 57, h.st);
      if (h.alive) { var cdk = 1 - Math.max(0, h.cd) / h.cdMax; g.fillStyle = 'rgba(255,220,120,0.9)'; g.fillRect(p.x - 13, p.y - 47, 26 * cdk, 1.6); }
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
      if (a.lunge > 0) { dx = -Math.sin((1 - a.lunge / 0.22) * Math.PI) * 9; a.lunge -= dt; }
      drawFoe(g, f, p.x + dx, p.y + (f.alive ? 0 : a.die * 10), al, a.flash > 0);
      if (a.flash > 0) a.flash -= dt;
      if (f.alive && f.markT > 0) { g.fillStyle = 'rgba(255,140,200,' + (0.18 + (reduce ? 0 : Math.sin(clock * 4) * 0.08)) + ')'; circle(g, p.x, p.y - 18 * (f.boss ? 1.9 : 1), f.boss ? 30 : 17, null); }
      if (f.alive && f.stunT > 0) { g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8f0ff'; g.fillText('z z', p.x + (reduce ? 0 : Math.sin(clock * 3) * 3), p.y - (f.boss ? 92 : 58)); }
      if (f.alive && al > 0.6) hpBar(g, p.x, p.y - (f.boss ? 84 : 52), f.boss ? 60 : 26, f.hp, f.max, f.boss ? '#e0645a' : '#e88a6a');
    });
    // chest
    if (chest && (b.phase === 'chest' || chest.t < 1.4)) {
      chest.t += dt; var k = Math.min(1, chest.t / 0.4), cxp = 235, cyp = GY - 4;
      g.save(); g.globalAlpha = Math.min(1, k * 1.5); roundRect(g, cxp - 13, cyp - 16 * k, 26, 16 * k, 3, '#b0743a'); roundRect(g, cxp - 14, cyp - 16 * k - 7, 28, 8, 3, '#c98a3a'); g.fillStyle = '#ffd54a'; g.fillRect(cxp - 2, cyp - 16 * k - 2, 4, 5); g.restore();
      if (chest.loot && chest.loot.length && chest.t > 0.4) chest.loot.forEach(function (it, j) { g.globalAlpha = Math.min(1, (chest.t - 0.4) * 3); star(g, cxp - 10 + j * 20, cyp - 34 - Math.min(10, (chest.t - 0.4) * 30), 6, D.RARITY[it.r].c); g.globalAlpha = 1; });
    } else if (chest && b.phase !== 'chest') chest = null;
    // effects
    for (var j = fx.length - 1; j >= 0; j--) {
      var e = fx[j]; e.t += dt; var q = e.t / e.dur; if (q >= 1) { fx.splice(j, 1); continue; }
      if (e.k === 'num') { g.globalAlpha = 1 - q * q; g.font = (e.big ? 'bold 15px ' : 'bold 12px ') + 'sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.strokeText(e.text, e.x, e.y - q * 18); g.fillStyle = e.c; g.fillText(e.text, e.x, e.y - q * 18); g.globalAlpha = 1; }
      else if (e.k === 'arrow') { var ax = e.x + (e.x2 - e.x) * q, ay = e.y + (e.y2 - e.y) * q - Math.sin(q * Math.PI) * 8; g.strokeStyle = '#f7ecd4'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax - 7, ay); g.lineTo(ax + 2, ay); g.stroke(); }
      else if (e.k === 'spark') { g.globalAlpha = 1 - q; star(g, e.x, e.y, 5 + q * 6, '#ffcf7a'); g.globalAlpha = 1; }
      else if (e.k === 'ring') { var rs = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2.5; g.beginPath(); if (e.flat) g.ellipse(e.x, e.y + 14, (10 + q * 16) * rs, (3 + q * 5) * rs, 0, 0, Math.PI * 2); else g.arc(e.x, e.y, (8 + q * 16) * rs, 0, Math.PI * 2); g.stroke(); }
      else if (e.k === 'dome') { var ds = e.s || 1; g.fillStyle = e.c + (1 - q) * 0.22 + ')'; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, (18 + q * 10) * ds, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else if (e.k === 'rise') { g.globalAlpha = 1 - q; g.font = 'bold ' + Math.round(12 * (e.s || 1)) + 'px sans-serif'; g.textAlign = 'center'; g.fillStyle = e.c + '1)'; g.fillText(e.text, e.x + Math.sin(q * 6) * 3, e.y - 10 - q * 20); g.globalAlpha = 1; }
      else if (e.k === 'burst') { var bs = (e.s || 1) * (10 + q * 18); g.strokeStyle = e.c + (1 - q) + ')'; g.lineWidth = 2.5; g.beginPath(); for (var bi = 0; bi < 8; bi++) { var ba = bi * Math.PI / 4; g.moveTo(e.x + Math.cos(ba) * bs * 0.4, e.y + Math.sin(ba) * bs * 0.4); g.lineTo(e.x + Math.cos(ba) * bs, e.y + Math.sin(ba) * bs); } g.stroke(); }
      else if (e.k === 'fall') { var fy = e.y - (1 - q) * 46; g.globalAlpha = Math.min(1, (1 - q) * 3); if (e.star) star(g, e.x + (1 - q) * 14, fy, 5 * (e.s || 1), '#ffe08a'); else { g.strokeStyle = e.c + '1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x + (1 - q) * 10, fy - 8); g.lineTo(e.x + (1 - q) * 10 - 3, fy); g.stroke(); } g.globalAlpha = 1; }
      else if (e.k === 'wave') { var ws = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.9 + ')'; g.lineWidth = 2.5; g.beginPath(); for (var wi = -14; wi <= 14; wi += 2) { var wx = e.x + wi * ws, wy = e.y + 10 - q * 8 + Math.sin(wi * 0.5 + q * 6) * 3; if (wi === -14) g.moveTo(wx, wy); else g.lineTo(wx, wy); } g.stroke(); }
      else if (e.k === 'glow') { g.fillStyle = e.c + (1 - q) * 0.35 + ')'; circle(g, e.x, e.y, 16, null); }
      else if (e.k === 'coin') { g.globalAlpha = 1 - q; circle(g, e.x, e.y - q * 22, 4, '#ffd54a'); circle(g, e.x - 1, e.y - q * 22 - 1, 1.6, '#fff4c0'); g.globalAlpha = 1; }
      else if (e.k === 'label') { g.globalAlpha = Math.min(1, (1 - q) * 3); g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = e.c ? shade(e.c, -0.55) : 'rgba(0,0,0,0.45)'; g.strokeText(e.text, e.x, e.y - q * 6); g.fillStyle = '#ffe9a8'; g.fillText(e.text, e.x, e.y - q * 6); g.globalAlpha = 1; }
    }
    if (banner) {
      banner.t += dt; var bq = banner.t / banner.dur;
      if (bq >= 1) banner = null;
      else { g.globalAlpha = Math.min(1, (1 - bq) * 3, bq * 6); roundRect(g, 80, 18, 200, 28, 14, 'rgba(30,26,40,0.6)'); g.fillStyle = '#fff4d8'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(banner.text, 180, 37); g.globalAlpha = 1; }
    }
  }
  // the title screen: the party sits around a big campfire under the night sky, sparks drifting up
  var tcv = null, tcx = null, tspark = [], tclock = 0;
  function title(canvas, dt, ids) {
    if (!canvas || !canvas.getContext) return;
    if (canvas !== tcv) { tcv = canvas; tcx = canvas.getContext('2d'); var dpr = Math.min(3, root.devicePixelRatio || 1); canvas.width = 320 * dpr; canvas.height = 200 * dpr; if (tcx) tcx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    var g = tcx; if (!g) return; tclock += dt; clock += dt;
    var sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#2a2147'); sky.addColorStop(1, '#6a4a5a'); g.fillStyle = sky; g.fillRect(0, 0, 320, 200);
    var rr = mulberry(7);
    for (var i = 0; i < 40; i++) { var tw = reduce ? 0.6 : 0.4 + 0.4 * Math.sin(tclock * 2 + i); g.fillStyle = 'rgba(255,250,220,' + tw + ')'; g.fillRect(rr() * 320, rr() * 110, 1.5, 1.5); }
    circle(g, 262, 38, 14, '#f7efcf'); circle(g, 268, 34, 12, '#3a2d57');
    g.fillStyle = '#3d2f3a'; g.beginPath(); g.ellipse(160, 196, 220, 52, 0, Math.PI, 2 * Math.PI); g.fill();
    var glow = g.createRadialGradient(160, 160, 4, 160, 160, 90); glow.addColorStop(0, 'rgba(255,170,80,0.5)'); glow.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = glow; g.fillRect(60, 80, 200, 120);
    var fl = reduce ? 0 : Math.sin(tclock * 8) * 2;
    g.fillStyle = '#6b4a2a'; g.save(); g.translate(160, 172); g.rotate(0.3); g.fillRect(-16, -3, 32, 6); g.rotate(-0.6); g.fillRect(-16, -3, 32, 6); g.restore();
    g.fillStyle = 'rgba(255,140,50,0.95)'; g.beginPath(); g.moveTo(146, 170); g.quadraticCurveTo(150, 140 - fl, 160, 128 - fl); g.quadraticCurveTo(170, 140 + fl, 174, 170); g.fill();
    g.fillStyle = 'rgba(255,230,140,0.95)'; g.beginPath(); g.moveTo(153, 170); g.quadraticCurveTo(156, 152, 160, 146 - fl * 0.5); g.quadraticCurveTo(165, 152, 167, 170); g.fill();
    if (!reduce && Math.random() < dt * 6) tspark.push({ x: 160 + (Math.random() - 0.5) * 16, y: 140, t: 0, vx: (Math.random() - 0.5) * 10 });
    for (var j = tspark.length - 1; j >= 0; j--) { var sp = tspark[j]; sp.t += dt; if (sp.t > 1.6) { tspark.splice(j, 1); continue; } circle(g, sp.x + sp.vx * sp.t, sp.y - sp.t * 40, 1.4, 'rgba(255,210,120,' + (1 - sp.t / 1.6) + ')'); }
    var seats = [[92, 176], [118, 186], [202, 186], [228, 176], [70, 168]];
    (ids || []).slice(0, 5).forEach(function (id, k) {
      var H0 = root.IA.HERO[id]; if (!H0) return;
      var s = seats[k], bob = reduce ? 0 : Math.sin(tclock * 2.2 + k * 1.3) * 1.4;
      g.save(); if (s[0] > 160) { g.translate(s[0] * 2, 0); g.scale(-1, 1); }
      drawHero(g, { id: id, role: H0.role, lv: 1 }, s[0], s[1] + bob, 1, 1.1);
      g.restore();
    });
  }
  function reset() { fx = []; anim = { h: {}, f: {} }; lastB = null; chest = null; banner = null; }

  root.IAR = { title: title, init: init, resize: resize, frame: frame, onEvents: onEvents, reset: reset, setReduce: setReduce, drawHero: drawHero, drawFoe: drawFoe, W: W, H: H };
})(this);
