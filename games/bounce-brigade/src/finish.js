/* Presentation only: a small, lit tabletop. No game state, clock, RNG or storage access. */
(function (root) {
  'use strict';
  var A = root.BBArt;
  var ACCENT = { meadow: '#a9d4ad', cave: '#b6a4da', snow: '#c3e5ec', castle: '#c2c9df', desert: '#dfc590', sea: '#a2d9df', volcano: '#e2ac91', stars: '#c8b8e8' };
  function gradient(g, x, y, w, h, light, dark) {
    if (!g.createLinearGradient) return dark;
    var v = g.createLinearGradient(x, y, x + w * 0.35, y + h); v.addColorStop(0, light); v.addColorStop(1, dark); return v;
  }
  function paintSurface(g, w, h, world, color) {
    g.save();
    g.fillStyle = gradient(g, 0, 0, w, h, color || '#283d44', '#101b27'); g.fillRect(0, 0, w, h);
    // A recessed ceramic arena: etched channels and a central crest are cached once per theme.
    g.save();
    var halo = g.createRadialGradient(w * .34, h * .18, 0, w * .34, h * .18, h * .86);
    halo.addColorStop(0, 'rgba(173,215,200,.22)'); halo.addColorStop(.5, 'rgba(101,151,154,.06)'); halo.addColorStop(1, 'rgba(0,0,0,.24)');
    g.fillStyle = halo; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(191,212,193,.10)'; g.lineWidth = .8;
    for (var channel = 0; channel < 9; channel++) {
      var px = w * (channel + .5) / 9;
      g.beginPath(); g.moveTo(px, 6); g.bezierCurveTo(px + 12, h * .27, px - 16, h * .66, px + 4, h - 6); g.stroke();
    }
    g.strokeStyle = 'rgba(219,205,164,.15)'; g.lineWidth = 1.2;
    A.circ(g, w * .5, h * .56, w * .22); g.stroke();
    A.circ(g, w * .5, h * .56, w * .19); g.stroke();
    for (var rune = 0; rune < 8; rune++) {
      var an = rune * Math.PI / 4, cx = w * .5 + Math.cos(an) * w * .205, cy = h * .56 + Math.sin(an) * w * .205;
      g.beginPath(); g.moveTo(cx - 1.5, cy - 1.5); g.lineTo(cx + 1.5, cy + 1.5); g.stroke();
    }
    g.restore();
    // Fine inlay and quiet grain give depth without a transparent grid over the targets.
    g.strokeStyle = 'rgba(231,213,174,0.11)'; g.lineWidth = 1;
    for (var j = 1; j < 10; j++) { var y = h * j / 10; g.beginPath(); g.moveTo(7, y); g.bezierCurveTo(w * 0.25, y - 3, w * 0.7, y + 4, w - 7, y); g.stroke(); }
    var r = Math.min(16, w * 0.04);
    g.strokeStyle = 'rgba(0,0,0,0.32)'; g.lineWidth = 5; A.rr(g, 3, 3, w - 6, h - 6, r); g.stroke();
    g.strokeStyle = 'rgba(241,221,184,0.27)'; g.lineWidth = 1; A.rr(g, 5.5, 5.5, w - 11, h - 11, r); g.stroke();
    g.fillStyle = ACCENT[world] || ACCENT.meadow;
    for (var i = 0; i < 4; i++) { var x = i % 2 ? w - 10 : 10, cy = i < 2 ? 10 : h - 10; A.circ(g, x, cy, 1.4); g.fill(); }
    g.restore();
  }
  var surfaces = typeof WeakMap === 'function' ? new WeakMap() : null;
  function surface(g, w, h, world, color) {
    var target = g.canvas, dw = target && target.width, dh = target && target.height;
    if (!surfaces || !root.document || !(dw > 0 && dh > 0 && dw * dh <= 6000000) || !g.drawImage) { paintSurface(g, w, h, world, color); return; }
    var prior = surfaces.get(g);
    if (!prior || prior.w !== w || prior.h !== h || prior.dw !== dw || prior.dh !== dh || prior.world !== world || prior.color !== color) {
      var layer = root.document.createElement('canvas'); layer.width = dw; layer.height = dh;
      var cx = layer.getContext('2d');
      if (!cx) { paintSurface(g, w, h, world, color); return; }
      cx.setTransform(dw / w, 0, 0, dh / h, 0, 0);
      paintSurface(cx, w, h, world, color);
      prior = { w: w, h: h, dw: dw, dh: dh, world: world, color: color, layer: layer };
      surfaces.set(g, prior);
    }
    g.drawImage(prior.layer, 0, 0, w, h);
  }
  function tile(g, x, y, w, h, col, compact) {
    // All paint remains within the existing cell; visual depth never changes the hitbox.
    if (w < 3 || h < 3) return;
    var edge = compact ? 1 : Math.min(3, h * 0.07), r = compact ? Math.min(2, w / 5) : Math.min(8, w * 0.17);
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.32)'; A.rr(g, x, y + edge, w, h - edge, r); g.fill();
    g.fillStyle = col; A.rr(g, x, y, w, h - edge, r); g.fill();
    // Glazed faces and a chamfered bevel read as material, not flat HTML blocks.
    var glaze = gradient(g, x, y, w, h, 'rgba(255,255,255,.30)', 'rgba(4,20,27,.24)');
    g.fillStyle = glaze; A.rr(g, x, y, w, h - edge, r); g.fill();
    if (w >= 12 && h >= 10) {
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + w - 2, y + 2); g.lineTo(x + w * .63, y + h * .43); g.lineTo(x + 2, y + h * .61); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(15,35,40,.33)'; g.lineWidth = .8;
      g.beginPath(); g.moveTo(x + w - 2, y + 3); g.lineTo(x + w - 2, y + h - edge - 2); g.lineTo(x + 3, y + h - edge - 2); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + r, y + 0.7, Math.max(0, w - r * 2), Math.min(1.6, h * 0.08));
    g.fillStyle = 'rgba(10,22,34,0.21)'; g.fillRect(x + 1, y + h - edge - 1, Math.max(0, w - 2), 1);
    if (w >= 12 && h >= 10) {
      // A split chamfer makes the face read like an enamel arcade key, not a flat badge.
      g.fillStyle='rgba(255,246,215,.23)';g.beginPath();g.moveTo(x+2,y+2);g.lineTo(x+w-2,y+2);g.lineTo(x+w-5,y+5);g.lineTo(x+5,y+5);g.closePath();g.fill();
      g.fillStyle='rgba(2,16,26,.25)';g.beginPath();g.moveTo(x+w-2,y+3);g.lineTo(x+w-2,y+h-edge-2);g.lineTo(x+w-5,y+h-edge-5);g.lineTo(x+w-5,y+6);g.closePath();g.fill();
    }
    if (!compact) { g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 0.7; A.rr(g, x + 0.6, y + 0.6, w - 1.2, h - edge - 1.2, r); g.stroke(); }
    g.restore();
  }
  function launcher(g, x, y, r, aiming, pulse) {
    g.save();
    g.fillStyle = 'rgba(2,10,16,0.48)'; g.beginPath(); g.ellipse(x, y + 2, r + 8, 4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = aiming ? '#ffe7a8' : 'rgba(225,216,193,0.42)'; g.lineWidth = aiming ? 2 : 1;
    A.circ(g, x, y, r + 5); g.stroke();
    if (pulse > 0) { g.globalAlpha = Math.min(0.7, pulse); g.lineWidth = 2; g.strokeStyle = '#c3f0d4'; A.circ(g, x, y, r + 6 + (1 - pulse) * 11); g.stroke(); }
    g.restore();
  }
  var foe = A.foe, ball = A.ball;
  A.foe = function (g, type, x, y, w, h, t, fx, world) {
    var col = type === 'boss' ? '#566b79' : type === 'crate' ? '#8c633b' : '#344b56';
    tile(g, x + 1, y + 1, w - 2, h - 2, col, false);
    // Creature-specific engraved corner fittings are shape cues; they do not replace HP colour.
    g.save();g.strokeStyle=type==='crate'?'#f1cd8b':'#c4dbda80';g.lineWidth=Math.max(.7,Math.min(1.2,w*.035));
    var rim=Math.min(w,h)*.14;
    g.beginPath();g.moveTo(x+rim,y+h-rim*2);g.lineTo(x+rim,y+h-rim);g.lineTo(x+rim*2,y+h-rim);
    g.moveTo(x+w-rim*2,y+rim);g.lineTo(x+w-rim,y+rim);g.lineTo(x+w-rim,y+rim*2);g.stroke();g.restore();
    foe(g, type, x + w * 0.04, y + h * 0.03, w * 0.92, h * 0.92, t, fx, world);
  };
  A.ball = function (g, type, x, y, r, tier, count) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.25)'; A.circ(g, x + 1.3, y + 2, r + 0.3); g.fill();
    ball(g, type, x, y, r, tier, count);
    g.fillStyle = 'rgba(255,255,255,0.68)'; A.circ(g, x - r * 0.28, y - r * 0.32, Math.max(0.7, r * 0.22)); g.fill();
    g.restore();
  };
  // Shapes carry material identity even on a low-saturation phone display.
  function material(type) {
    if (type === 'crate') return { shape: 'splinter', color: '#e2ba76', gravity: .065 };
    if (type === 'golem' || type === 'beetle' || type === 'boss') return { shape: 'shard', color: '#c6d3df', gravity: .085 };
    if (type === 'bomb' || type === 'imp') return { shape: 'ember', color: '#ffbd75', gravity: -.012 };
    return { shape: 'drop', color: '#b5e8c7', gravity: .035 };
  }
  function fragment(g, p) {
    var r = p.sz || 3;
    g.save(); g.translate(p.x, p.y); g.rotate((1 - p.life) * (p.spin || 0));
    g.fillStyle = p.c;
    if (p.shape === 'splinter') g.fillRect(-r * .22, -r * .7, r * .44, r * 1.4);
    else if (p.shape === 'shard') { g.beginPath(); g.moveTo(-r*.6,r*.3); g.lineTo(-r*.3,-r*.65); g.lineTo(r*.7,-r*.15); g.lineTo(r*.3,r*.55); g.closePath(); g.fill(); }
    else if (p.shape === 'ember') { A.circ(g, 0, 0, r * .45); g.fill(); g.fillStyle = '#fff2c5'; A.circ(g, -r*.1, -r*.15, r*.18); g.fill(); }
    else { g.beginPath(); g.ellipse(0, 0, r * .55, r * .38, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  root.BBFinish = { surface: surface, tile: tile, launcher: launcher, material: material, fragment: fragment };
})(typeof window !== 'undefined' ? window : this);
