/* 모닥불 지킴이 — drawing. Canvas 2D, all art drawn in code (no image files).
 * Calm by design: the field never moves, zooms or shakes. It fills the whole screen (scaled to fit, centred; any spare
 * room is painted as more forest floor). Every big attack is drawn on the ground first, with a gold shield spot
 * where the keeper can stand to block it.
 */
(function (root) {
  'use strict';
  var EK = root.EK;
  var W = EK.W, H = EK.H, FX = EK.FIREX, FY = EK.FIREY, TAU = Math.PI * 2;
  var cv, ctx, bg, scale = 1, dpr = 1, offX = 0, offY = 0, cw = W, ch = H, ext = { x0: 0, y0: 0, x1: W, y1: H }, stageN = 0, fx = [], nums = [], parts = [], hurtT = 0, reviveT = 0, chillT = 0, lastNow = 0, hx = EK.HX, hy = EK.HY, walkT = 0, pings = [];

  var PAL = {
    1: { g1: '#22402f', g2: '#16291f', dot: '#2f5a3e', tree: '#0f2219', tree2: '#1a3a28', rock: '#3c4a42', acc: '#7cc46a' },
    2: { g1: '#1f3a39', g2: '#132524', dot: '#2c5552', tree: '#0d201f', tree2: '#18403a', rock: '#3a4f4c', acc: '#6fd0b8' },
    3: { g1: '#2a2c40', g2: '#191a29', dot: '#3a3d58', tree: '#121322', tree2: '#272a44', rock: '#55597a', acc: '#b9b6ff' },
    4: { g1: '#2b3c50', g2: '#1a2534', dot: '#46607c', tree: '#142030', tree2: '#2b4560', rock: '#7d93ad', acc: '#cfe8ff' },
    5: { g1: '#3a2826', g2: '#231716', dot: '#55372f', tree: '#1a100f', tree2: '#3a2320', rock: '#5c4640', acc: '#ffa76b' }
  };
  var HERO_COL = { k: ['#d9dee8', '#5b7bd5'], m: ['#5f9e5a', '#e9d27c'], l: ['#c98b4a', '#ffd27a'], s: ['#7a6ad6', '#bfe3ff'], t: ['#6f8f3a', '#d97a6a'] };

  function rnd(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); resize(); }
  // the canvas covers the whole play screen; the W x H field is scaled to fit inside it and centred
  function resize() {
    if (!cv) return;
    cw = cv.clientWidth || W; ch = cv.clientHeight || H; dpr = Math.min(3, root.devicePixelRatio || 1);
    scale = Math.min(cw / W, ch / H); offX = (cw - W * scale) / 2; offY = (ch - H * scale) / 2;
    ext = { x0: -offX / scale, y0: -offY / scale, x1: W + offX / scale, y1: H + offY / scale };
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    bg = null;
  }
  // screen point (client px) -> field point
  function toField(clientX, clientY) {
    var r = cv.getBoundingClientRect();
    return { x: (clientX - r.left - offX) / scale, y: (clientY - r.top - offY) / scale };
  }
  function layout() { return { scale: scale, offX: offX, offY: offY, cw: cw, ch: ch }; }
  function ping(x, y) { pings.push({ x: x, y: y, t: 0 }); }
  function setStage(n) { if (n !== stageN) { stageN = n; bg = null; } fx = []; nums = []; parts = []; }

  function makeBg() {
    var p = PAL[stageN] || PAL[1], c = root.document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    var g = c.getContext('2d'); g.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
    var X0 = ext.x0, Y0 = ext.y0, EW = ext.x1 - ext.x0, EH = ext.y1 - ext.y0, HX = FX, HY = FY;
    var gr = g.createRadialGradient(FX, FY, 30, FX, FY, 520); gr.addColorStop(0, p.g1); gr.addColorStop(1, p.g2);
    g.fillStyle = gr; g.fillRect(X0, Y0, EW, EH);
    var r = rnd(stageN * 977 + 5), i, x, y;
    for (i = 0; i < 420; i++) { x = X0 + r() * EW; y = Y0 + r() * EH; g.fillStyle = p.dot; g.globalAlpha = 0.35 + r() * 0.4; g.fillRect(x, y, 1.5 + r() * 2, 1.5 + r() * 2); }
    g.globalAlpha = 1;
    // grass tufts / ground marks
    for (i = 0; i < 70; i++) {
      x = X0 + r() * EW; y = Y0 + r() * EH; if (Math.hypot(x - HX, y - HY) < 70) continue;
      g.strokeStyle = p.tree2; g.lineWidth = 1.4; g.beginPath();
      for (var k = -1; k <= 1; k++) { g.moveTo(x + k * 3, y); g.lineTo(x + k * 4 + (r() - 0.5) * 2, y - 5 - r() * 4); }
      g.stroke();
    }
    // rocks
    for (i = 0; i < 13; i++) { x = X0 + r() * EW; y = Y0 + r() * EH; if (Math.hypot(x - HX, y - HY) < 90) continue; g.fillStyle = p.rock; g.globalAlpha = 0.7; ell(g, x, y, 5 + r() * 6, 3 + r() * 4); g.globalAlpha = 1; }
    // stage decorations
    if (stageN === 3) for (i = 0; i < 6; i++) { x = 30 + r() * (W - 60); y = 40 + r() * (H - 80); if (Math.hypot(x - HX, y - HY) < 110) continue; g.fillStyle = p.rock; g.fillRect(x - 6, y - 22, 12, 24); g.fillStyle = p.tree2; g.fillRect(x - 8, y - 25, 16, 5); }
    if (stageN === 2) for (i = 0; i < 7; i++) { x = X0 + r() * EW; y = Y0 + r() * EH; if (Math.hypot(x - HX, y - HY) < 100) continue; g.fillStyle = '#163b3f'; g.globalAlpha = 0.8; ell(g, x, y, 18 + r() * 14, 8 + r() * 6); g.globalAlpha = 1; }
    if (stageN === 4) for (i = 0; i < 10; i++) { x = X0 + r() * EW; y = Y0 + r() * EH; g.fillStyle = '#dfeaf6'; g.globalAlpha = 0.18; ell(g, x, y, 14 + r() * 20, 6 + r() * 8); g.globalAlpha = 1; }
    if (stageN === 5) for (i = 0; i < 14; i++) { x = X0 + r() * EW; y = Y0 + r() * EH; g.fillStyle = '#ff8a4a'; g.globalAlpha = 0.25; g.fillRect(x, y, 2, 2); g.globalAlpha = 1; }
    // a ring of trees just outside the field edge
    var trees = [];
    var tx0 = Math.min(0, X0 + 8), ty0 = Math.min(0, Y0 + 8), tx1 = Math.max(W, ext.x1 - 8), ty1 = Math.max(H, ext.y1 - 8);
    for (i = 0; i < 48; i++) {
      var side = i % 4, tt = r();
      if (side === 0) trees.push([X0 + tt * EW, ty0 - 6 + r() * 14]); else if (side === 1) trees.push([tx1 + 6 - r() * 14, Y0 + tt * EH]);
      else if (side === 2) trees.push([X0 + tt * EW, ty1 + 6 - r() * 14]); else trees.push([tx0 - 6 + r() * 14, Y0 + tt * EH]);
    }
    trees.forEach(function (t) {
      var s = 14 + r() * 10;
      g.fillStyle = p.tree; g.beginPath(); g.arc(t[0], t[1], s, 0, TAU); g.fill();
      g.fillStyle = p.tree2; g.globalAlpha = 0.6; g.beginPath(); g.arc(t[0] - s * 0.3, t[1] - s * 0.3, s * 0.55, 0, TAU); g.fill(); g.globalAlpha = 1;
    });
    // soft edge shade
    var v = g.createRadialGradient(FX, FY, 200, FX, FY, 480); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = v; g.fillRect(X0, Y0, EW, EH);
    // the campfire's stone ring
    for (i = 0; i < 9; i++) { var a = i / 9 * TAU; g.fillStyle = '#6d6a66'; ell(g, FX + Math.cos(a) * 16, FY + 2 + Math.sin(a) * 7, 4.2, 3); }
    g.fillStyle = '#5a3a24'; g.save(); g.translate(FX, FY + 2); g.rotate(0.5); g.fillRect(-12, -2.5, 24, 5); g.rotate(-1); g.fillRect(-12, -2.5, 24, 5); g.restore();
    bg = c;
  }
  function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }

  // ------------------------------------------------------------ events from the simulation
  function take(st, opts) {
    var e, i;
    for (i = 0; i < st.ev.length; i++) {
      e = st.ev[i];
      switch (e.k) {
        case 'hit':
          if (opts.nums) nums.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y, v: e.d >= 10 ? Math.round(e.d) : Math.round(e.d * 10) / 10, crit: e.crit, t: 0 });
          if (nums.length > 40) nums.shift();
          puff(e.x, e.y + 6, e.crit ? '#ffe28a' : '#ffffff', e.crit ? 6 : 3, e.crit ? 55 : 38);
          break;
        case 'die': puff(e.x, e.y, foeColor(e.t), e.boss ? 40 : e.elite ? 20 : 9, e.boss ? 90 : 50); break;
        case 'fade': puff(e.x, e.y, '#9aa', 6, 30); break;
        case 'nova': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 14, r1: e.r, t: 0, T: 16, c: e.ice ? '#bfe9ff' : '#ffb46b', w: 5 }); break;
        case 'chain': fx.push({ k: 'zap', pts: e.pts.map(function (p) { return { x: p.x, y: p.y }; }), t: 0, T: e.small ? 6 : 9, w: e.small ? 1.5 : 2.5 }); break;
        case 'boom': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 4, r1: e.r, t: 0, T: 12, c: e.small ? '#ffd27a' : '#d9c3a0', w: e.small ? 2 : 4, fill: true }); puff(e.x, e.y, '#c8b08a', e.small ? 3 : 8, 50); break;
        case 'flareWarn': fx.push({ k: 'warn', x: e.x, y: e.y, r: e.r, t: 0, T: 12, c: '#ffb46b' }); break;
        case 'flare': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 8, r1: e.r, t: 0, T: 16, c: '#ff8a3c', w: 6, fill: true }); puff(e.x, e.y, '#ffb46b', 16, 80); break;
        case 'slam': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: e.r, t: 0, T: 14, c: '#e0c9a6', w: 6 }); break;
        case 'hurt': hurtT = 10; break;
        case 'revive': reviveT = 60; fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: 150, t: 0, T: 24, c: '#ffe08a', w: 8 }); break;
        case 'chill': chillT = 120; break;
        case 'block': puff(e.x, e.y, '#ffe9b0', 3, 30); break;
        case 'spawn': if (e.boss || e.elite) fx.push({ k: 'ring', x: e.x, y: e.y, r0: 4, r1: e.boss ? 46 : 30, t: 0, T: 20, c: e.boss ? '#ff9a9a' : '#ffd86b', w: 3 }); break;
        case 'chest': fx.push({ k: 'chest', x: e.x, y: e.y, t: 0, T: 50 }); break;
        case 'lvl': fx.push({ k: 'ring', x: hx, y: hy, r0: 10, r1: 40, t: 0, T: 18, c: '#9fd8ff', w: 3 }); break;
        case 'guard': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 8, r1: 44, t: 0, T: 18, c: '#ffe08a', w: 5 }); fx.push({ k: 'txt', x: e.x, y: e.y - 20, s: '막았다!', t: 0, T: 40 }); puff(e.x, e.y, '#fff1c2', 12, 60); break;
        case 'log': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: 60, t: 0, T: 22, c: '#ffcf7a', w: 4, fill: true }); puff(e.x, e.y - 8, '#ffd27a', 18, 70); break;
        case 'iceBurst': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 6, r1: e.r, t: 0, T: 14, c: '#cfeeff', w: 5, fill: true }); puff(e.x, e.y, '#e8f8ff', 10, 50); break;
        case 'heal': if (e.x != null) { fx.push({ k: 'ring', x: e.x, y: e.y, r0: 6, r1: 26, t: 0, T: 16, c: '#8fe39a', w: 3 }); puff(e.x, e.y - 6, '#a8f0b0', 6, 30); } break;
        case 'relicGet': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 8, r1: 46, t: 0, T: 22, c: '#ffd86b', w: 4 }); puff(e.x, e.y - 8, '#ffe9a0', 14, 60); break;
      }
    }
    st.ev.length = 0;
  }
  function puff(x, y, c, n, sp) {
    for (var i = 0; i < n && parts.length < 220; i++) {
      var a = Math.random() * TAU, v = (0.3 + Math.random()) * sp / 30;
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.2, t: 0, T: 18 + Math.random() * 14, c: c, s: 1.5 + Math.random() * 2 });
    }
  }
  function foeColor(t) { return { rat: '#8a86a6', slime: '#7cc46a', bat: '#6a5a8a', beetle: '#a6774a', wisp: '#8fd6ff', golem: '#9aa0a8', toad: '#6fae5a', crow: '#4a4560', guard: '#a0a4b0', witch: '#bfe3ff', drake: '#e0744a' }[t] || '#fff'; }

  // ------------------------------------------------------------ frame
  function frame(st, alpha, now, opts) {
    if (!cv) return;
    if (!bg) makeBg();
    var dtf = lastNow ? Math.min(3, (now - lastNow) / 16.7) : 1; lastNow = now;
    if (opts.paused) dtf = 0;
    hx = st.opx + (st.px - st.opx) * alpha; hy = st.opy + (st.py - st.opy) * alpha;
    if (st.moving) walkT += dtf; 
    take(st, opts);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
    var tsec = now / 1000, i, e, hpF = Math.max(0, Math.min(1, st.hp / (st.maxHp || 1)));
    // fire light: bigger and warmer while the fire is strong
    var fl = 0.9 + 0.06 * Math.sin(tsec * 7.3) + 0.04 * Math.sin(tsec * 13.1);
    var lg = ctx.createRadialGradient(FX, FY - 8, 6, FX, FY - 8, (90 + 110 * hpF) * fl);
    lg.addColorStop(0, 'rgba(255,190,110,' + (0.12 + 0.22 * hpF) + ')'); lg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = lg; ctx.fillRect(ext.x0, ext.y0, ext.x1 - ext.x0, ext.y1 - ext.y0);
    // the burst's reach, faint; brighter when the burst is ready
    var bReady = st.phase === 'fight' && st.flareCd <= 0;
    ctx.strokeStyle = 'rgba(255,170,90,' + (bReady ? 0.32 : 0.1) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 8]); ctx.lineDashOffset = tsec * 6;
    circ(FX, FY, EK.BURSTR); ctx.stroke(); ctx.setLineDash([]);
    // where the keeper was sent
    if (st.tx >= 0 && !st.over) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.moveTo(hx, hy + 6); ctx.lineTo(st.tx, st.ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.2 * Math.sin(tsec * 6)) + ')'; ctx.lineWidth = 1.5; ell2(st.tx, st.ty, 9, 4);
    }
    for (i = pings.length - 1; i >= 0; i--) { var pg = pings[i]; pg.t += dtf; if (pg.t > 18) { pings.splice(i, 1); continue; } ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - pg.t / 18)) + ')'; ctx.lineWidth = 2; circ(pg.x, pg.y, 4 + pg.t * 1.2); ctx.stroke(); }
    // thorn patches
    st.patches.forEach(function (p) { drawPatch(p, tsec, st); });
    // frost aura
    if (st.aura) {
      ctx.fillStyle = 'rgba(170,220,255,0.07)'; circ(hx, hy, st.aura); ctx.fill();
      ctx.strokeStyle = 'rgba(190,230,255,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -tsec * 12;
      circ(hx, hy, st.aura); ctx.stroke(); ctx.setLineDash([]);
    }
    // ground effects (warnings)
    drawWarns(st, tsec);
    fx.forEach(function (f) { if (f.k === 'warn') { var a = f.t / f.T; ctx.strokeStyle = f.c; ctx.globalAlpha = 0.35 + 0.4 * a; ctx.lineWidth = 2; circ(f.x, f.y, f.r); ctx.stroke(); ctx.fillStyle = f.c; ctx.globalAlpha = 0.12 * a; circ(f.x, f.y, f.r * a); ctx.fill(); ctx.globalAlpha = 1; } });
    // drops
    st.drops.forEach(function (d) {
      var x = lerp(d.ox, d.x, alpha), y = lerp(d.oy, d.y, alpha);
      if (d.k === 'gem') { ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y); ctx.fill(); }
      else if (d.k === 'coin') { ctx.fillStyle = '#ffd34d'; circ(x, y, 3); ctx.fill(); ctx.fillStyle = '#fff3b0'; circ(x - 1, y - 1, 1); ctx.fill(); }
      else if (d.k === 'heart') { var hb = 1 + 0.12 * Math.sin(tsec * 6), fade = d.age > 280 && !d.pull ? 0.4 + 0.6 * ((Math.floor(tsec * 8) % 2)) : 1; ctx.globalAlpha = fade; heart(x, y - 2, 5.5 * hb); ctx.globalAlpha = 1; }
      else if (d.k === 'chest') { var cb = Math.sin(tsec * 3) * 1.5; ctx.fillStyle = 'rgba(255,216,107,0.25)'; circ(x, y, 14); ctx.fill(); ctx.fillStyle = '#c98b2a'; ctx.fillRect(x - 8, y - 6 + cb, 16, 11); ctx.fillStyle = '#8a5a1a'; ctx.fillRect(x - 8, y - 2 + cb, 16, 2); ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 2, y - 3 + cb, 4, 4); }
    });
    // shells' shadows
    st.shells.forEach(function (s) { var a = s.t / s.T; ctx.fillStyle = 'rgba(0,0,0,0.25)'; ell(ctx, s.tx, s.ty, 4 + 6 * a, 2 + 3 * a); ctx.strokeStyle = 'rgba(230,210,170,' + (0.25 + 0.3 * a) + ')'; ctx.lineWidth = 1; circ(s.tx, s.ty, s.r); ctx.stroke(); });
    // enemies, sorted by y so the lower ones stand in front
    var es = st.enemies.slice().sort(function (a, b) { return a.y - b.y; });
    // the keeper and the fire stand in the same depth order as the foes
    var heroDrawn = false, fireDrawn = false;
    for (i = 0; i < es.length; i++) {
      e = es[i]; if (e.hp <= 0) continue;
      if (!fireDrawn && e.y > FY) { drawFire(tsec, hpF); fireDrawn = true; }
      if (!heroDrawn && e.y > hy) { drawHero(st, tsec); heroDrawn = true; }
      drawFoe(e, alpha, tsec);
    }
    if (!fireDrawn) drawFire(tsec, hpF);
    if (!heroDrawn) drawHero(st, tsec);
    // lanterns
    if (st.orbs) st.orbs.forEach(function (o) {
      var g = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, 14); g.addColorStop(0, 'rgba(255,225,150,0.9)'); g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g; circ(o.x, o.y, 14); ctx.fill(); ctx.fillStyle = '#fff1c2'; circ(o.x, o.y, 4.5); ctx.fill(); ctx.strokeStyle = '#a06a2a'; ctx.lineWidth = 1.2; circ(o.x, o.y, 5.5); ctx.stroke();
    });
    // shots
    st.shots.forEach(function (s) {
      var x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha);
      ctx.strokeStyle = 'rgba(255,240,180,0.45)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - s.vx * 1.6, y - s.vy * 1.6); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#fffbe8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - s.vx * 0.9, y - s.vy * 0.9); ctx.lineTo(x, y); ctx.stroke();
    });
    st.foeShots.forEach(function (s) {
      var x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha);
      ctx.fillStyle = 'rgba(255,120,160,0.3)'; circ(x, y, 6); ctx.fill(); ctx.fillStyle = '#ff9fc0'; circ(x, y, 3); ctx.fill();
    });
    st.shells.forEach(function (s) {
      var a = s.t / s.T, x = lerp(s.x0, s.tx, a), y = lerp(s.y0, s.ty, a) - Math.sin(a * Math.PI) * 60;
      ctx.fillStyle = '#9b8a72'; circ(x, y, 4.5); ctx.fill(); ctx.fillStyle = '#c9b89a'; circ(x - 1.2, y - 1.2, 1.6); ctx.fill();
    });
    // effects
    for (i = fx.length - 1; i >= 0; i--) {
      var f = fx[i]; f.t += dtf;
      if (f.t >= f.T) { fx.splice(i, 1); continue; }
      var q = f.t / f.T;
      if (f.k === 'ring') {
        var rr = f.r0 + (f.r1 - f.r0) * easeOut(q);
        if (f.fill) { ctx.fillStyle = f.c; ctx.globalAlpha = 0.18 * (1 - q); circ(f.x, f.y, rr); ctx.fill(); }
        ctx.strokeStyle = f.c; ctx.globalAlpha = 0.85 * (1 - q); ctx.lineWidth = f.w * (1 - q * 0.6); circ(f.x, f.y, rr); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.k === 'zap') {
        ctx.strokeStyle = '#d9f1ff'; ctx.globalAlpha = 1 - q; ctx.lineWidth = f.w; ctx.beginPath();
        for (var p = 0; p < f.pts.length - 1; p++) {
          var a0 = f.pts[p], a1 = f.pts[p + 1]; ctx.moveTo(a0.x, a0.y);
          for (var s = 1; s <= 4; s++) { var u = s / 4, jx = s < 4 ? (Math.random() - 0.5) * 8 : 0, jy = s < 4 ? (Math.random() - 0.5) * 8 : 0; ctx.lineTo(lerp(a0.x, a1.x, u) + jx, lerp(a0.y, a1.y, u) + jy); }
        }
        ctx.stroke(); ctx.strokeStyle = 'rgba(140,200,255,0.4)'; ctx.lineWidth = f.w * 3; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.k === 'txt') {
        ctx.globalAlpha = Math.min(1, (1 - q) * 2); ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(f.s, f.x, f.y - q * 16); ctx.fillStyle = '#ffe08a'; ctx.fillText(f.s, f.x, f.y - q * 16); ctx.globalAlpha = 1;
      } else if (f.k === 'chest') {
        ctx.globalAlpha = 1 - q; ctx.fillStyle = '#c98b2a'; ctx.fillRect(f.x - 8, f.y - 6 - q * 14, 16, 11); ctx.fillStyle = '#ffe08a'; ctx.fillRect(f.x - 2, f.y - 3 - q * 14, 4, 4); ctx.globalAlpha = 1;
      }
    }
    // particles
    for (i = parts.length - 1; i >= 0; i--) {
      var pt = parts[i]; pt.t += dtf; if (pt.t >= pt.T) { parts.splice(i, 1); continue; }
      pt.x += pt.vx * dtf; pt.y += pt.vy * dtf; pt.vx *= 0.94; pt.vy *= 0.94;
      ctx.globalAlpha = 1 - pt.t / pt.T; ctx.fillStyle = pt.c; ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
    }
    ctx.globalAlpha = 1;
    // damage numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = nums.length - 1; i >= 0; i--) {
      var n = nums[i]; n.t += dtf; if (n.t > 28) { nums.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, (28 - n.t) / 10); ctx.font = (n.crit ? 'bold 13px' : '600 10px') + ' system-ui, sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(n.v, n.x, n.y - n.t * 0.7);
      ctx.fillStyle = n.crit ? '#ffe28a' : '#ffffff'; ctx.fillText(n.v, n.x, n.y - n.t * 0.7);
    }
    ctx.globalAlpha = 1;
    // gentle edge tints for being hit / chilled (no shaking)
    if (hurtT > 0) { hurtT -= dtf; edgeTint('rgba(255,90,90,', 0.22 * Math.max(0, hurtT) / 10); }
    if (chillT > 0 || st.chill > 0) { chillT -= dtf; edgeTint('rgba(160,210,255,', 0.25); }
    if (reviveT > 0) reviveT -= dtf;
  }
  function edgeTint(c, a) {
    var g = ctx.createRadialGradient(FX, FY, 180, FX, FY, 460); g.addColorStop(0, c + '0)'); g.addColorStop(1, c + a + ')');
    ctx.fillStyle = g; ctx.fillRect(ext.x0, ext.y0, ext.x1 - ext.x0, ext.y1 - ext.y0);
  }
  function easeOut(q) { return 1 - (1 - q) * (1 - q); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ell2(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke(); }

  function heart(x, y, s) {
    ctx.fillStyle = '#ff6b7f'; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.7, y - s * 1.3, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.6, y - s * 0.1, x, y + s * 0.9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; circ(x - s * 0.45, y - s * 0.45, s * 0.22); ctx.fill();
  }
  function drawWarns(st, t) {
    st.warns.forEach(function (w) {
      var q = Math.min(1, w.t / w.T);
      if (w.k === 'spawn') {
        ctx.strokeStyle = 'rgba(210,200,255,' + (0.15 + 0.35 * q) + ')'; ctx.lineWidth = 1.5;
        for (var i = 0; i < 3; i++) { var a = t * 4 + i * 2.1; ctx.beginPath(); ctx.arc(w.x, w.y, w.r * (0.5 + 0.5 * q), a, a + 1.2); ctx.stroke(); }
        return;
      }
      var col = w.c === 'ice' ? '170,225,255' : '255,120,110';
      if (w.k === 'circle') {
        ctx.fillStyle = 'rgba(' + col + ',' + (0.08 + 0.1 * q) + ')'; circ(w.x, w.y, w.r); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (0.18 + 0.12 * q) + ')'; circ(w.x, w.y, w.r * q); ctx.fill();
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.55 + 0.35 * q) + ')'; ctx.lineWidth = 2; circ(w.x, w.y, w.r); ctx.stroke();
      } else if (w.k === 'line') {
        var dx = w.x2 - w.x, dy = w.y2 - w.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
        ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(' + col + ',' + (0.1 + 0.1 * q) + ')'; ctx.fillRect(0, -w.r, L, w.r * 2);
        ctx.fillStyle = 'rgba(' + col + ',' + (0.22 + 0.15 * q) + ')'; ctx.fillRect(0, -w.r, L * q, w.r * 2);
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.5 + 0.3 * q) + ')'; ctx.lineWidth = 1.5; ctx.strokeRect(0, -w.r, L, w.r * 2);
        ctx.restore();
      }
      if (w.bx != null) shieldSpot(w.bx, w.by, w.br, q, t);
    });
  }
  // the gold spot where the keeper can stand to block a marked attack
  function shieldSpot(x, y, r, q, t) {
    var pulse = 0.5 + 0.5 * Math.sin(t * 9);
    ctx.fillStyle = 'rgba(255,220,120,' + (0.10 + 0.10 * pulse) + ')'; circ(x, y, r); ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,138,' + (0.65 + 0.3 * pulse) + ')'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 10; circ(x, y, r); ctx.stroke(); ctx.setLineDash([]);
    // closing ring shows the time left
    ctx.strokeStyle = 'rgba(255,240,190,0.8)'; ctx.lineWidth = 1.5; circ(x, y, Math.max(3, r * (1 - q) + 3)); ctx.stroke();
    // a tiny shield mark
    ctx.fillStyle = 'rgba(255,230,150,0.9)'; ctx.beginPath(); ctx.moveTo(x - 5, y - 6); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 5, y); ctx.quadraticCurveTo(x + 4, y + 5, x, y + 7); ctx.quadraticCurveTo(x - 4, y + 5, x - 5, y); ctx.closePath(); ctx.fill();
  }
  function drawFire(t, f) {
    var x = FX, y = FY, k = 0.55 + 0.65 * f;
    if (hurtT > 0) { ctx.fillStyle = 'rgba(255,90,90,' + (0.25 * hurtT / 10) + ')'; circ(x, y - 6, 24); ctx.fill(); }
    for (var i = 0; i < 3; i++) {
      var h = (14 + 4 * Math.sin(t * (6 + i) + i * 2)) * k * 1.25, w = (7 - i * 1.6) * (0.7 + 0.5 * f);
      ctx.fillStyle = ['#ff7a2a', '#ffb43c', '#fff0a0'][i];
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.6, y - h * 0.6, x + Math.sin(t * 5 + i) * 2, y - h); ctx.quadraticCurveTo(x + w * 0.6, y - h * 0.6, x + w, y); ctx.fill();
    }
  }
  function drawHero(st, t) {
    var c = HERO_COL[st.heroId] || HERO_COL.k, mv = st.moving, step = mv ? Math.sin(walkT * 0.55) : 0;
    var x = hx, y = hy - 2 + (mv ? -Math.abs(step) * 1.6 : Math.sin(t * 2.2) * 0.8);
    if (mv && Math.random() < 0.08) parts.push({ x: x + (Math.random() - 0.5) * 6, y: y + 9, vx: 0, vy: -0.15, t: 0, T: 16, c: 'rgba(200,180,140,0.6)', s: 2 });
    if (reviveT > 0) { ctx.fillStyle = 'rgba(255,224,138,' + (0.3 * reviveT / 60) + ')'; circ(x, y - 6, 22); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ell(ctx, x, hy + 7, 8, 3);
    ctx.save(); ctx.translate(x, y); ctx.scale(st.face < 0 ? -1 : 1, 1);
    // legs
    ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2.5, 7); ctx.lineTo(-2.5 + step * 3, 11); ctx.moveTo(2.5, 7); ctx.lineTo(2.5 - step * 3, 11); ctx.stroke();
    ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(-5, -6); ctx.lineTo(5, -6); ctx.lineTo(7, 8); ctx.fill();
    ctx.fillStyle = c[1]; ctx.fillRect(-5, -2, 10, 2.5);
    ctx.fillStyle = '#f2d2b0'; circ(1, -10, 5); ctx.fill();
    ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(1, -11, 5.6, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(0.6, -10.5, 1.4, 1.6); ctx.fillRect(3.6, -10.5, 1.4, 1.6);
    // staff with a tiny light, held forward
    var sw = mv ? step * 1.5 : 0;
    ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(8 + sw, -14); ctx.stroke();
    ctx.fillStyle = c[1]; circ(8 + sw, -15, 2.4 + 0.4 * Math.sin(t * 4)); ctx.fill();
    ctx.restore();
    if (st.inv > 0 && Math.floor(t * 10) % 2) { ctx.strokeStyle = 'rgba(255,230,150,0.7)'; ctx.lineWidth = 1.5; circ(x, y - 3, 14); ctx.stroke(); }
  }
  function drawPatch(p, t, st) {
    var a = Math.min(1, p.life / 20);
    ctx.globalAlpha = 0.85 * a;
    ctx.fillStyle = st.syn.rime ? 'rgba(160,210,240,0.22)' : 'rgba(110,140,60,0.25)'; circ(p.x, p.y, p.r); ctx.fill();
    ctx.fillStyle = st.syn.rime ? '#cfeaff' : '#8aa84a';
    for (var i = 0; i < 9; i++) {
      var an = i / 9 * TAU + p.x, rr = p.r * (0.3 + 0.55 * ((i * 37) % 10) / 10), sx = p.x + Math.cos(an) * rr, sy = p.y + Math.sin(an) * rr;
      ctx.beginPath(); ctx.moveTo(sx - 2.5, sy + 2); ctx.lineTo(sx, sy - 5); ctx.lineTo(sx + 2.5, sy + 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFoe(e, alpha, t) {
    var x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha), r = e.r, face = x < FX ? 1 : -1;
    var lift = e.air ? 18 : 0, moved = Math.abs(e.x - e.ox) + Math.abs(e.y - e.oy) > 0.2;
    if (moved && !e.air && e.t !== 'bat' && e.t !== 'wisp' && e.t !== 'crow') y -= Math.abs(Math.sin(t * 9 + e.id)) * 1.6;
    ctx.globalAlpha = Math.min(1, e.age / 12);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ell(ctx, x, y + r * 0.8, r * 0.9 * (lift ? 0.7 : 1), r * 0.35);
    y -= lift;
    // a swell and a red rim before a bite; a red tint while aiming a charge
    var sw = e.wind > 0 ? 1 + 0.28 * (1 - e.wind / 14) : 1, warnRim = e.wind > 0 || e.cs > 0 || e.slamT > 0;
    if (warnRim) { ctx.strokeStyle = 'rgba(255,110,100,' + (0.5 + 0.4 * Math.sin(t * 20)) + ')'; ctx.lineWidth = 2; circ(x, y, r * sw + 4); ctx.stroke(); }
    if (e.elite) { ctx.strokeStyle = 'rgba(255,215,107,' + (0.5 + 0.3 * Math.sin(t * 4)) + ')'; ctx.lineWidth = 2.5; circ(x, y, r + 5); ctx.stroke(); }
    if (e.frz > 0) { ctx.fillStyle = 'rgba(190,235,255,0.5)'; circ(x, y, r + 3); ctx.fill(); }
    var fn = SHAPES[e.t] || SHAPES.slime;
    ctx.save(); ctx.translate(x, y); ctx.scale(face * sw, sw);
    fn(r, t + e.id, e);
    if (e.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,255,255,' + (e.flash / 5) + ')'; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
    if (!e.boss && e.hp < e.max) {
      var w = Math.max(14, r * 1.8), f = Math.max(0, e.hp / e.max);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - w / 2, y - r - 8, w, 3);
      ctx.fillStyle = e.elite ? '#ffd86b' : '#ff8a7a'; ctx.fillRect(x - w / 2, y - r - 8, w * f, 3);
    }
    ctx.globalAlpha = 1;
  }
  function eyes(dx, dy, s, col) { ctx.fillStyle = col || '#ffe9a8'; ctx.fillRect(dx - s, dy, s, s); ctx.fillRect(dx + s * 0.8, dy, s, s); }
  var SHAPES = {
    rat: function (r, t) {
      var b = Math.sin(t * 14) * 0.8;
      ctx.strokeStyle = '#6a6686'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r, 2); ctx.quadraticCurveTo(-r * 1.8, -2 + b, -r * 2, 3); ctx.stroke();
      ctx.fillStyle = '#7a7696'; ell(ctx, 0, b * 0.3, r, r * 0.72);
      ctx.fillStyle = '#9692b4'; circ(r * 0.3, -r * 0.6, r * 0.32); ctx.fill(); circ(-r * 0.15, -r * 0.65, r * 0.3); ctx.fill();
      eyes(r * 0.55, -r * 0.2, 1.8);
    },
    slime: function (r, t) {
      var sq = 1 + Math.sin(t * 5) * 0.06;
      ctx.fillStyle = '#5fa85a'; ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * sq, r * 0.85 / sq, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9fdc8a'; ell(ctx, -r * 0.35, -r * 0.35, r * 0.28, r * 0.18);
      eyes(r * 0.15, -r * 0.1, 2.4, '#1d2a1a');
    },
    bat: function (r, t) {
      var f = Math.sin(t * 18);
      ctx.fillStyle = '#4a3d66';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * 1.6, -r * 0.4 - f * r * 0.6); ctx.lineTo(-r * 1.0, r * 0.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 1.6, -r * 0.4 - f * r * 0.6); ctx.lineTo(r * 1.0, r * 0.3); ctx.fill();
      ctx.fillStyle = '#5e4f80'; circ(0, 0, r * 0.7); ctx.fill();
      eyes(r * 0.15, -r * 0.2, 1.7, '#ffd0e0');
    },
    beetle: function (r, t) {
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.4;
      for (var i = -1; i <= 1; i++) { var w = Math.sin(t * 10 + i) * 1.5; ctx.beginPath(); ctx.moveTo(i * r * 0.4, 0); ctx.lineTo(i * r * 0.5 + w, r * 0.95); ctx.stroke(); }
      ctx.fillStyle = '#8a5a32'; ell(ctx, 0, 0, r, r * 0.78);
      ctx.strokeStyle = '#5a3a1e'; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.75); ctx.lineTo(-r * 0.2, r * 0.7); ctx.stroke();
      ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.2); ctx.lineTo(r * 1.35, -r * 0.75); ctx.lineTo(r * 0.95, 0); ctx.fill();
      ctx.fillStyle = '#c08a5a'; ell(ctx, -r * 0.45, -r * 0.35, r * 0.25, r * 0.15);
      eyes(r * 0.6, -r * 0.15, 1.6);
    },
    wisp: function (r, t) {
      var g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2); g.addColorStop(0, 'rgba(150,220,255,0.55)'); g.addColorStop(1, 'rgba(150,220,255,0)');
      ctx.fillStyle = g; circ(0, 0, r * 2); ctx.fill();
      ctx.fillStyle = '#8fd6ff'; ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.4); ctx.quadraticCurveTo(-r, -r * 0.6, Math.sin(t * 6) * 3, -r * 1.5); ctx.quadraticCurveTo(r, -r * 0.6, r * 0.8, r * 0.4); ctx.arc(0, r * 0.4, r * 0.8, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#e8f8ff'; circ(0, r * 0.2, r * 0.4); ctx.fill();
      eyes(r * 0.1, 0, 1.8, '#244a66');
    },
    golem: function (r, t) {
      ctx.fillStyle = '#7d838c'; ctx.beginPath(); ctx.moveTo(-r, r * 0.6); ctx.lineTo(-r * 0.9, -r * 0.5); ctx.lineTo(-r * 0.2, -r); ctx.lineTo(r * 0.7, -r * 0.7); ctx.lineTo(r, r * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c9a52'; ell(ctx, -r * 0.3, -r * 0.82, r * 0.45, r * 0.18);
      ctx.fillStyle = '#5f646c'; ctx.fillRect(-r * 0.3, r * 0.1, r * 0.8, r * 0.12);
      eyes(r * 0.2, -r * 0.3, 2.6, '#ffd86b');
    },
    toad: function (r, t) {
      var b = Math.abs(Math.sin(t * 2)) * 2;
      ctx.fillStyle = '#4f8a46'; ell(ctx, 0, -b, r, r * 0.75);
      ctx.fillStyle = '#7cbf68'; ell(ctx, r * 0.1, r * 0.25 - b, r * 0.7, r * 0.35);
      ctx.fillStyle = '#4f8a46'; circ(r * 0.25, -r * 0.6 - b, r * 0.28); ctx.fill(); circ(-r * 0.35, -r * 0.6 - b, r * 0.28); ctx.fill();
      ctx.fillStyle = '#fff3b0'; circ(r * 0.25, -r * 0.62 - b, r * 0.13); ctx.fill(); circ(-r * 0.35, -r * 0.62 - b, r * 0.13); ctx.fill();
      ctx.fillStyle = '#1a2a14'; circ(r * 0.28, -r * 0.62 - b, r * 0.06); ctx.fill(); circ(-r * 0.32, -r * 0.62 - b, r * 0.06); ctx.fill();
      crown(0, -r * 0.95 - b, r * 0.5);
    },
    crow: function (r, t) {
      var f = Math.sin(t * 6);
      ctx.fillStyle = '#2c283c';
      ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(-r * 1.7, -r * 0.6 - f * r * 0.5); ctx.lineTo(-r * 1.2, r * 0.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.2, 0); ctx.lineTo(r * 1.7, -r * 0.6 - f * r * 0.5); ctx.lineTo(r * 1.2, r * 0.4); ctx.fill();
      ctx.fillStyle = '#3c3654'; ell(ctx, 0, 0, r * 0.75, r * 0.9);
      ctx.fillStyle = '#e0b84a'; ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.35); ctx.lineTo(r * 1.05, -r * 0.2); ctx.lineTo(r * 0.5, -r * 0.05); ctx.fill();
      eyes(r * 0.2, -r * 0.45, 2.6, '#ff9fc0');
    },
    guard: function (r, t) {
      ctx.fillStyle = '#868b98'; ctx.fillRect(-r * 0.8, -r * 0.9, r * 1.6, r * 1.6);
      ctx.fillStyle = '#6a6f7c'; ctx.fillRect(-r, -r * 0.4, r * 0.25, r * 0.9); ctx.fillRect(r * 0.75, -r * 0.4, r * 0.25, r * 0.9);
      ctx.strokeStyle = 'rgba(170,200,255,' + (0.6 + 0.3 * Math.sin(t * 3)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.lineTo(0, -r * 0.35); ctx.lineTo(r * 0.3, 0); ctx.lineTo(0, r * 0.35); ctx.closePath(); ctx.stroke();
      eyes(r * 0.15, -r * 0.65, 3, '#b9d4ff');
    },
    witch: function (r, t) {
      ctx.fillStyle = '#9cc4e4'; ctx.beginPath(); ctx.moveTo(-r * 0.9, r * 0.8); ctx.lineTo(0, -r * 0.4); ctx.lineTo(r * 0.9, r * 0.8); ctx.fill();
      ctx.fillStyle = '#eef6ff'; circ(0, -r * 0.45, r * 0.35); ctx.fill();
      ctx.fillStyle = '#4a6a96'; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.15, -r * 1.6); ctx.lineTo(r * 0.6, -r * 0.6); ctx.fill();
      ctx.fillStyle = 'rgba(220,240,255,0.8)'; for (var i = 0; i < 3; i++) { var a = t * 2 + i * 2.1; circ(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.6, 2); ctx.fill(); }
      eyes(r * 0.1, -r * 0.5, 2, '#3a5a8a');
    },
    drake: function (r, t) {
      ctx.fillStyle = '#b8543a'; ctx.beginPath(); ctx.moveTo(-r, r * 0.2); ctx.quadraticCurveTo(-r * 1.8, r * 0.1, -r * 1.7, -r * 0.4); ctx.lineTo(-r * 0.8, -r * 0.1); ctx.fill();
      ctx.fillStyle = '#d0643f'; ell(ctx, 0, 0, r, r * 0.65);
      ctx.fillStyle = '#e88a5a'; ell(ctx, r * 0.75, -r * 0.35, r * 0.5, r * 0.36);
      ctx.fillStyle = '#7a2a1a'; for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.6 + i * r * 0.35, -r * 0.55); ctx.lineTo(-r * 0.45 + i * r * 0.35, -r * 0.95); ctx.lineTo(-r * 0.3 + i * r * 0.35, -r * 0.55); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,170,90,' + (0.4 + 0.3 * Math.sin(t * 5)) + ')'; circ(r * 1.25, -r * 0.3, 3); ctx.fill();
      eyes(r * 0.85, -r * 0.5, 2.6, '#ffe08a');
    }
  };
  function crown(x, y, w) { ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - w * 0.4); ctx.lineTo(x - w / 4, y - w * 0.15); ctx.lineTo(x, y - w * 0.5); ctx.lineTo(x + w / 4, y - w * 0.15); ctx.lineTo(x + w / 2, y - w * 0.4); ctx.lineTo(x + w / 2, y); ctx.fill(); }

  // small icon art for cards and the codex: draws a foe into any canvas
  function foeIcon(canvas, t) {
    var g = canvas.getContext('2d'), s = canvas.width, keep = ctx; ctx = g;
    g.clearRect(0, 0, s, s); g.save(); g.translate(s / 2, s / 2 + 2);
    var r = (EK.FOES[t] || EK.BOSSES[t]).r, k = (s * 0.32) / r; g.scale(k, k);
    (SHAPES[t] || SHAPES.slime)(r, 1, {}); g.restore(); ctx = keep;
  }

  root.EKR = { init: init, resize: resize, setStage: setStage, frame: frame, foeIcon: foeIcon, toField: toField, layout: layout, ping: ping, PAL: PAL };
})(typeof window !== 'undefined' ? window : this);
