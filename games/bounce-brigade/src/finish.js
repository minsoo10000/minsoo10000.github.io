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
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + r, y + 0.7, Math.max(0, w - r * 2), Math.min(1.6, h * 0.08));
    g.fillStyle = 'rgba(10,22,34,0.21)'; g.fillRect(x + 1, y + h - edge - 1, Math.max(0, w - 2), 1);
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
    foe(g, type, x + w * 0.04, y + h * 0.03, w * 0.92, h * 0.92, t, fx, world);
  };
  A.ball = function (g, type, x, y, r, tier, count) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.25)'; A.circ(g, x + 1.3, y + 2, r + 0.3); g.fill();
    ball(g, type, x, y, r, tier, count);
    g.fillStyle = 'rgba(255,255,255,0.68)'; A.circ(g, x - r * 0.28, y - r * 0.32, Math.max(0.7, r * 0.22)); g.fill();
    g.restore();
  };
  root.BBFinish = { surface: surface, tile: tile, launcher: launcher };
})(typeof window !== 'undefined' ? window : this);
