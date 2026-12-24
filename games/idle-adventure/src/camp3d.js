/* 모닥불 원정대 3D — the battle scene and the night camp as real 3D scenes. render.js keeps all timing, words and bars on its canvas;
 * this file draws the world and the figures under it. The camera is fixed so that a point (x, y) on the old 360 x 210 picture is the
 * same point on the ground here: everything painted on top still fits exactly. Rules and saves never see any of it. */
(function (root) {
  'use strict';
  var doc = root.document, P = root.G3P, G, S = null, M, D = root.IAD, TAU = Math.PI * 2, U = 20;
  var A = { on: false, stage: null }, rigs = {}, order = [], pools = {}, world = null, worldKey = '', lamp = null, view = { w: 0, h: 0 }, tick = 0, domes = {}, mode = '', pics = {}, picN = 0;
  function pool(k, max, f, o) { return pools[k] || (pools[k] = S.pool(G.make(f), max, o)); }

  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; M = G.M; P.use(); root.IACast.use();
    S = A.stage = new G.Stage({ fov: 24, quads: 1400, shadow: 9, sky: ['#4a78a0', '#b8d0c8', '#50604a'], onLost: function () { A.on = false; S.canvas.remove(); S.at = ''; last = null; } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; mode = ''; }); lamp = S.point('#ffb45a', 14, 9, 0, 1, 0);
    build('dew', false); S.size(64, 64); base(360, 210, 0, 210); S.warm().then(function () { A.on = true; });
  });

  // ------------------------------------------------------------ the fixed camera and the old picture's coordinates
  var TILT = 9 * Math.PI / 180, DIST = 210 / 2 / U / Math.tan(12 * Math.PI / 180), eye;
  function base(w, h, top, full) {
    view.w = w; view.h = full; view.top = top; eye = G.V(0, 0, 0); S.rig.ease = 60; var c = S.camera; c.fov = h === 210 ? 24 : 30; var d = h === 210 ? DIST : 200 / 2 / U / Math.tan(15 * Math.PI / 180) * .92, t = h === 210 ? TILT : 7 * Math.PI / 180, look = G.V(0, 2.2, 0);
    S.cam(G.V(0, look.y + Math.sin(t) * d, Math.cos(t) * d), look, true); c.setViewOffset(w, h, 0, -top, w, full); c.updateProjectionMatrix(); view.d = d;
  }
  // old picture point -> ground point, plus the size of one old pixel there
  function ground(x, y) { var v = S.ground(x / view.w * S.w, (y + view.top) / view.h * S.h, 0); if (!v) return null; var c = S.camera.position, f = G.V(0, 2.2, 0).sub(c).normalize(), z = v.clone().sub(c).dot(f); v.k = z / view.d / U; return v; }
  A.at = function (x, y) { return ground(x, y); };

  // ------------------------------------------------------------ figures: sculpted in cast3d.js, one geometry per joint
  function rig(key) {
    var r = rigs[key]; if (r) { r.used = tick; return r; }
    r = rigs[key] = root.IACast.make(key); r.used = tick; r.pool = {}; order.push(key);
    if (order.length > 70) { order.sort(function (a, b) { return rigs[a].used - rigs[b].used; }); var old = order[0]; if (rigs[old].used < tick - 2) { order.shift(); var q = rigs[old]; Object.keys(q.pool).forEach(function (k) { S.unpool(q.pool[k]); }); Object.keys(q.geo).forEach(function (k) { q.geo[k].dispose(); }); delete rigs[old]; } }
    return r;
  }
  var m0, m1, m2, m3;
  function joints(r, part, o, out) {      // the same joint angles as figures.js, as a matrix around the joint, in the old model's units
    var t = o.time || 0, p = o.pose || {}, angle = 0, roll = 0, calm = o.calm, stride = calm || p.walk == null ? 0 : Math.sin(p.walk), strike = calm ? 0 : p.swing || 0, V = r.piv[part] || [0, 0, 0], u = r.unit;
    if (!calm) {
      if (part === 'legL' || part === 'legR') { var s = part === 'legL' ? 1 : -1; angle = stride * s * .7; roll = .06 * stride * s; } else if (part === 'armR') { angle = -strike * .57 - stride * .2 + Math.sin(t * 2.2) * .05; roll = -strike * .63 + stride * .025; } else if (part === 'armL') { angle = strike * .23 + stride * .5 - Math.sin(t * 2.2) * .05; roll = -strike * .12 - stride * .03; }
      else if (part === 'head') { angle = -strike * .11 + Math.sin(t * 1.7) * .025; roll = -strike * .08 + Math.sin(t * 1.1) * .03; } else if (part === 'cape') { angle = strike * .24 + Math.abs(stride) * .3 + .05 + Math.sin(t * 2) * .05; roll = stride * .07; } else if (part === 'wingL' || part === 'wingR') { angle = Math.sin(t * 7) * .2; roll = (part === 'wingL' ? -1 : 1) * Math.sin(t * 7) * .42; }
    }
    if (part === 'lid') angle = -(o.step || 0) / 8 * 1.9;
    m1 = m1 || new G.T.Matrix4(); out.makeRotationY(o.yaw + r.turn + (r.kind === 'hero' ? strike * .11 : 0)); out.multiply(m1.makeScale(u, u, u)); out.multiply(m1.makeTranslation(V[0], V[1], V[2])); if (roll) out.multiply(m1.makeRotationZ(roll)); if (angle) out.multiply(m1.makeRotationX(angle)); return out;
  }
  // x, y: where the feet stand on the old picture; o.lift: px above the ground
  function figure(r, x, y, s, o) {
    var v = ground(x, y); if (!v) return; var k = v.k * s, p = o.pose || {}; m0 = m0 || new G.T.Matrix4(); m2 = m2 || new G.T.Matrix4(); m3 = m3 || new G.T.Matrix4(); var sq = (p.squash || 0) + (o.sq || 0), br = o.calm ? 0 : Math.sin((o.time || 0) * 2.4 + x * .05) * .012;
    m0.makeTranslation(v.x, (o.lift || 0) * v.k, v.z); if (p.lean) m0.multiply(m2.makeRotationZ(-p.lean)); m0.multiply(m2.makeScale(k * (1 + sq), k * (1 - sq + br), k * (1 + sq * .5)));
    var fx = { flash: (o.flash || 0) * .26, frost: o.frost || 0, glow: o.glow || 0, alpha: o.alpha == null ? 1 : o.alpha };
    Object.keys(r.geo).forEach(function (part) { var q = r.pool[part] || (r.pool[part] = S.pool(r.geo[part], 10)); joints(r, part, o, m2); q.putM(m3.multiplyMatrices(m0, m2), fx); }); return v;
  }
  A.hero = function (def, style, x, y, s, o) {
    o.yaw = .5; var v = figure(rig(['h', def.id, style.cloth, style.trim, Math.min(4, style.look || 0), style.scarf, style.cape].join()), x, y, s, o), Q = S.quads; if (!v) return;
    var u = v.k * s; Q.flat(7, v.x + 5 * u, .02, v.z, 19 * u, '#000000', .34 * o.alpha, .1, 0, 8 * u); Q.flat(7, v.x, .022, v.z, 11 * u, '#000000', .4 * o.alpha, .1, 0, 6 * u);
    if (o.aw > 0) Q.flat(0, v.x, .03, v.z, (24 + Math.min(10, o.aw)) * u, '#ffd66e', Math.min(.9, .3 + o.aw * .06)); if (def.mix) { Q.flat(1, v.x, .04, v.z, 19 * u, def.c[1], .8, .1); Q.flat(2, v.x, .045, v.z, 21 * u, '#ffe296', .8, .07); } for (var i = 0; i < (o.rings || 0); i++) Q.flat(1, v.x, .05, v.z, (15 + i * 4) * u, '#ffe18c', .8 - i * .15, .06);
    if (o.shiny) Q.glow(v.x, 24 * u, v.z + .3, 30 * u, '#fff6c8', .16);
  };
  A.foe = function (shape, color, x, y, s, o) { o.yaw = -.42; var v = figure(rig(['f', shape, color, o.mob || ''].join()), x, y, s, o), Q = S.quads; if (!v) return; var u = v.k * s; Q.flat(7, v.x + 4 * u, .02, v.z, 20 * u, '#000000', .36 * o.alpha, .1, 0, 8 * u); if (o.golden) { Q.glow(v.x, 16 * u, v.z + .2, 34 * u, '#ffd24a', .45); Q.flat(0, v.x, .03, v.z, 30 * u, '#ffd24a', .7); } if (shape === 'eye') Q.glow(v.x, 26 * u, v.z - .3, 30 * u, color, .3 * o.alpha); };
  A.prop = function (kind, x, y, s, o) { o = o || {}; o.calm = true; return figure(rig('p,' + kind), x, y, s, o); };
  // ---- effects: extra light and matter around what the canvas paints
  A.burst = function (x, y, h, n, c, sp, size, o) { var v = ground(x, y); if (v) S.burst(v.x, h * v.k, v.z + .2, n, c, sp, size, .5, Object.assign({ floor: .03 }, o)); };
  A.ring = function (x, y, r, c) { var v = ground(x, y); if (v) S.ringOut(v.x, .06, v.z, r * v.k, c, .6, .14); };
  A.glow = function (x, y, h, r, c, a) { var v = ground(x, y); if (v) { S.quads.glow(v.x, h * v.k, v.z + .3, r * v.k, c, a); S.quads.flat(0, v.x, .04, v.z, r * 1.6 * v.k, c, a * .5); } };

  // ------------------------------------------------------------ growing things and stones
  // smooth value noise 0..1, two or three octaves of it make soil, moss and rock look worn instead of painted
  function h2(x, y) { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
  function vn(x, y) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; }
  function fbm(x, y) { return vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1) * .3 + vn(x * 4.7, y * 4.7 + 3) * .15; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function C(c) { return new G.T.Color(c); }
  // raw points for a builder: leaves and grass, each with a colour of its own and a soft normal that is not the leaf's own
  function pusher(b) {
    var M = b.stack[b.stack.length - 1], v = G.V(0, 0, 0);
    return { at: function (x, y, z, nx, ny, nz, c, k, sway, glow) { v.set(x, y, z).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.set(nx, ny, nz).transformDirection(M); b.n.push(v.x, v.y, v.z); b.c.push(c.r * k, c.g * k, c.b * k); b.m.push(.78, 0, glow || 0, sway || 0); return b.p.length / 3 - 1; }, tri: function (i, j, k) { b.i.push(i, j, k); } };
  }
  // a cloud of leaves round a dark heart. n leaves of size q; light tips on top, deep shade below
  function leaves(b, x, y, z, r, n, q, c0, c1, seed, o) {
    o = o || {}; var sy = o.sy || .86, A0 = C(c0), A1 = C(c1), cc = C(c0), push, i;
    b.ball(r * .86, { at: [x, y, z], s: [1, sy, 1], c: P.shade(c0, .5), c2: P.mix(c0, c1, .3), m: [.95, 0, 0, .1], seg: 9 }); push = pusher(b);
    for (i = 0; i < n; i++) {
      var dy = 1 - (i + .5) / n * 1.82, rr = Math.sqrt(Math.max(0, 1 - dy * dy)), a = i * 2.39996 + seed, h = h2(i + seed, seed * 3.1), g = h2(seed, i * 1.7), dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, R = r * (.84 + h * .3), px = x + dx * R, py = y + dy * R * sy, pz = z + dz * R;
      // two directions across the surface, turned at random
      var tx = -dz, ty = 0, tz = dx, tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; var bx = dy * tz, by = dz * tx - dx * tz, bz = -dy * tx, w = g * 6.283, cs = Math.cos(w), sn = Math.sin(w), ux = tx * cs + bx * sn, uy = by * sn, uz = tz * cs + bz * sn, wx = -tx * sn + bx * cs, wy = by * cs, wz = -tz * sn + bz * cs, s = q * (.7 + h * .6);
      cc.copy(A0).lerp(A1, clamp(.12 + (dy * .5 + .5) * .62 + (g - .5) * .5)); var nx = dx, ny = dy + .35, nz = dz + .1, sw = o.sway == null ? .22 : o.sway;
      var p0 = push.at(px - ux * s, py - uy * s, pz - uz * s, nx, ny, nz, cc, .72, sw), p1 = push.at(px + wx * s * .52 + dx * s * .14, py + wy * s * .52 + dy * s * .14, pz + wz * s * .52 + dz * s * .14, nx, ny, nz, cc, .95, sw), p2 = push.at(px + ux * s + dx * s * .5, py + uy * s + dy * s * .5, pz + uz * s + dz * s * .5, nx, ny, nz, cc, 1.16, sw), p3 = push.at(px - wx * s * .52 + dx * s * .14, py - wy * s * .52 + dy * s * .14, pz - wz * s * .52 + dz * s * .14, nx, ny, nz, cc, .95, sw);
      push.tri(p0, p2, p1); push.tri(p0, p3, p2);
    }
  }
  // a round-headed tree; fine: 0 far away, 1 in the middle, 2 beside the road
  function oak(b, x, y, z, s, L, seed, fine) {
    b.at(x, y, z, function () {
      var c0 = L.leaf[0], c1 = L.leaf[1], bark = L.bark || '#5a4030', H = [[0, 2.5, 0, .82], [.72, 2.15, .12, .58], [-.74, 2.22, .05, .6], [.12, 3.02, -.1, .56], [-.22, 1.98, .5, .5], [.42, 2.6, .42, .46]], n = [46, 90, 190][fine], q = [.3, .22, .16][fine];
      b.tube([[.04, -.15, 0], [0, .5, .02], [.07, 1.1, 0], [-.02, 1.9, 0]], .15, { c: P.shade(bark, .6), c2: P.mix(bark, '#ffffff', .12), seg: 7, sides: fine ? 8 : 5, m: [.95, 0, 0, 0] });
      if (fine) { b.tube([[.03, 1.1, 0], [.3, 1.5, .08], [.6, 1.95, .1]], .065, { c: bark, seg: 5, sides: 6 }); b.tube([[.02, 1.25, 0], [-.32, 1.65, .04], [-.62, 2.0, .05]], .06, { c: bark, seg: 5, sides: 6 }); P.range(5, function (i, a) { b.tube([[Math.cos(a) * .06, .3, Math.sin(a) * .06], [Math.cos(a) * .2, .07, Math.sin(a) * .2], [Math.cos(a) * .42, -.04, Math.sin(a) * .42]], .06, { c: P.shade(bark, .75), seg: 4, sides: 5 }); }); }
      H.slice(0, fine ? 6 : 4).forEach(function (h, i) { leaves(b, h[0], h[1], h[2], h[3], n, q, i % 2 ? P.mix(c0, c1, .16) : c0, i % 3 ? c1 : P.mix(c1, '#fff0a0', .22), seed + i * 7.7); });
    }, 0, seed, 0, s);
  }
  // a conifer: tiers of drooping sprays over a dark heart
  function fir(b, x, y, z, s, L, seed, fine, snow) {
    b.at(x, y, z, function () {
      var c0 = C(L.leaf[0]), c1 = C(L.leaf[1]), sn = snow ? C(snow) : null, cc = C(c0), T = fine ? 7 : 5, N = [9, 12, 16][fine], push, i, j; b.cyl(.07, .13, .8, { at: [0, .25, 0], c: '#4a3426', seg: 6 });
      for (i = 0; i < T; i++) b.cone(.72 * (1 - i / (T + .6)), .95, { at: [0, .85 + i * 2.15 / T, 0], c: P.shade(L.leaf[0], .42), c2: P.shade(L.leaf[0], .85), m: [.95, 0, 0, .05 + i * .05], seg: 8 }); push = pusher(b);
      for (i = 0; i < T; i++) for (j = 0; j < N * 2; j++) {
        var row = j >= N ? 1 : 0, h = h2(i * 9 + j, seed), a = (j + row * .5 + h * .6) / N * 6.283 + i * .7, R = (1 - i / (T + .6)) * (.98 + h * .22) * (row ? .74 : 1), yy = .52 + i * 2.15 / T + row * .16, ca = Math.cos(a), sa = Math.sin(a), wd = 2.5 / N * R * (.9 + h * .4), sw = .05 + i * .06, k = .75 + h * .5;
        cc.copy(c0).lerp(c1, clamp(.18 + i / T * .4 + h * .35 + (row ? .1 : 0))); if (sn && (h > .32 || row)) cc.lerp(sn, .55 + h * .4);
        var p0 = push.at(ca * R * .3, yy + .36 * (1.1 - i / T * .5), sa * R * .3, ca * .5, 1, sa * .5, cc, k * .7, sw), p1 = push.at(ca * R * .68 - sa * wd, yy + .06, sa * R * .68 + ca * wd, ca, .7, sa, cc, k * .9, sw), p2 = push.at(ca * R * 1.05, yy - .16, sa * R * 1.05, ca, .45, sa, cc, k * 1.15, sw), p3 = push.at(ca * R * .68 + sa * wd, yy + .06, sa * R * .68 - ca * wd, ca, .7, sa, cc, k * .9, sw);
        push.tri(p0, p1, p2); push.tri(p0, p2, p3);
      }
      b.cone(.1, .42, { at: [0, .95 + 2.15, 0], c: L.leaf[0], c2: snow || L.leaf[1], seg: 6, m: [.8, 0, 0, .4] });
    }, 0, seed, 0, s);
  }
  function bush(b, x, y, z, s, L, seed, berry) { b.at(x, y, z, function () { [[0, .32, 0, .42], [.4, .22, .06, .3], [-.42, .24, 0, .32]].forEach(function (q, i) { leaves(b, q[0], q[1], q[2], q[3], 46, .13, L.leaf[0], L.leaf[1], seed + i * 3, { sway: .1 }); }); if (berry) for (var i = 0; i < 7; i++) b.ball(.05, { at: [Math.cos(i * 2.4) * .5, .34 + h2(i, seed) * .28, .26 + h2(seed, i) * .16], c: berry, m: M.satin, seg: 6 }); }, 0, seed, 0, s); }
  function fern(b, x, y, z, s, c, c2, seed) { b.at(x, y, z, function () { P.range(8, function (i, a) { b.at(0, 0, 0, function () { root.IACast.sheet(b, function (u, v) { var w = Math.sin(Math.PI * Math.pow(v, .6)) * .15 * (Math.sin(v * 44) * .3 + .8); return [(u - .5) * 2 * w, Math.sin(v * 2.1) * .62, v * .85]; }, 2, 13, { c: c, c2: c2, m: [.75, 0, 0, .2] }); }, 0, a + seed, 0); }); }, 0, 0, 0, s); }
  // blades of grass, one triangle each, lit from above so a meadow reads as one soft carpet
  function meadow(list, c0, c1) { return G.make(function (b) { var push = pusher(b), A0 = C(c0), A1 = C(c1), cc = C(c0); list.forEach(function (q, n) { for (var i = 0; i < 5; i++) { var h = h2(n, i), a = h2(i, n) * 6.283, l = q[3] * (.6 + h * .8), w = .018 + q[3] * .035, x = q[0] + Math.cos(a) * q[3] * .3, z = q[2] + Math.sin(a) * q[3] * .3, lean = (h - .4) * l * .7; cc.copy(A0).lerp(A1, clamp(h2(n * 3, 5) * .7 + h * .4)); push.tri(push.at(x - w, q[1], z, 0, 1, .2, cc, .55, 0), push.at(x + w, q[1], z, 0, 1, .2, cc, .55, 0), push.at(x + Math.cos(a) * lean, q[1] + l, z + Math.sin(a) * lean, 0, 1, .2, cc, 1.25, .5)); } }); }); }
  // a mountain: a ridged cone, painted by height and steepness
  function mount(b, x, y, z, r, h, c, c2, seed, snow, line) {
    var from = b.c.length / 3, g = new G.T.CylinderGeometry(.02, 1, 1, 34, 12, true);
    b.add(g, { at: [x, y, z], c: c, m: [.5, 0, 0, 0], warp: function (v) { var a = Math.atan2(v.z, v.x), u = v.y + .5, ridge = Math.abs(vn(a * 2.2 + seed, u * 2.4 + seed) - .5) * 2, k = r * (1 - u) * (.78 + ridge * .5) + .02; v.y = u * h * (1 - (1 - u) * .1) + (vn(a * 5 + seed, u * 7) - .5) * h * .09 * (1 - u); v.x = Math.cos(a) * k + (vn(seed, u * 3) - .5) * r * .3 * u; v.z = Math.sin(a) * k; } });
    var A0 = C(c), A1 = C(c2), S0 = snow ? C(snow) : null, cc = C(c); for (var i = from; i < b.c.length / 3; i++) { var u = (b.p[i * 3 + 1] - y) / h, n = fbm(b.p[i * 3] * .5 + seed, b.p[i * 3 + 1] * .8), st = b.n[i * 3 + 1]; cc.copy(A0).lerp(A1, clamp(u * .7 + n * .6 - .1)); if (S0 && u + (n - .5) * .5 + (st - .4) * .3 > (line || .5)) cc.lerp(S0, .92); b.c[i * 3] = cc.r; b.c[i * 3 + 1] = cc.g; b.c[i * 3 + 2] = cc.b; }
  }
  function stone(b, x, y, z, r, L, seed, sy, moss) { var from = b.c.length / 3; b.add(new G.T.CylinderGeometry(.001, .001, 0, 3), { c: L.rock[0] }); b.ball(r, { at: [x, y, z], s: [1.15, sy || .8, 1], rot: [0, seed, 0], c: P.shade(L.rock[0], .8), c2: L.rock[1], m: [.92, 0, 0, 0], seg: 11, warp: function (v) { var k = .78 + vn(v.x / r * 1.6 + seed * 3.7, v.z / r * 1.6 + v.y / r * 1.3) * .5; v.multiplyScalar(k); } }); if (moss) { var mc = C(moss); for (var i = from; i < b.c.length / 3; i++) if (b.n[i * 3 + 1] > .5 + h2(i, seed) * .35) { b.c[i * 3] = mc.r; b.c[i * 3 + 1] = mc.g; b.c[i * 3 + 2] = mc.b; } } }

  // ------------------------------------------------------------ places
  // sky [top, middle, low], g: soil or grass [deep, light], blade: grass, road, leaves, rock, sun, fog, ray: light shafts, sunAt: where the sun stands
  var LOOK = {
    trees: { sky: ['#3f93b8', '#dff0c4', '#4a6a40'], g: ['#2f5a30', '#5f9440'], blade: ['#2f6a30', '#a4d45a'], road: '#b0905e', leaf: ['#1f5a34', '#8ecb4a'], rock: ['#5c665c', '#b4bca4'], sun: '#ffe2a0', fog: '#c4e2b4', ray: '#fff2b0', sunAt: [15, 13] },
    hills: { sky: ['#3a8ee0', '#fbeec4', '#8a9a5a'], g: ['#6f9a3c', '#c4cc62'], blade: ['#7a9c34', '#dccf5e'], road: '#d8bc84', leaf: ['#4a7a2c', '#c0d850'], rock: ['#8a8068', '#e0d4b0'], sun: '#ffeabc', fog: '#f0e8c0', sunAt: [17, 13] },
    cave: { sky: ['#0a1426', '#2c5878', '#16242e'], g: ['#33424e', '#62788a'], road: '#8494a0', leaf: ['#1a8ab8', '#b8fff4'], rock: ['#2c3a4a', '#7c94a8'], sun: '#a8dcff', fog: '#24506c', dim: .82, moon: 0, ray: '#a8f0ff', glow: 1 },
    castle: { sky: ['#3c3c84', '#ffb88c', '#6a5c64'], g: ['#544c4c', '#8a7a68'], blade: ['#4a5638', '#a8a058'], road: '#b8a084', leaf: ['#6a3a34', '#e08a4a'], rock: ['#5a5468', '#c0b0b4'], sun: '#ffc48c', fog: '#e4a898', sunAt: [-15, 10] },
    peaks: { sky: ['#2f78d0', '#e4f2fc', '#a0b4c4'], g: ['#90b4dc', '#eef6ff'], road: '#c8d4e2', leaf: ['#1f5260', '#5a9aa0'], rock: ['#54688a', '#a8bcd4'], sun: '#fff0d8', fog: '#c4dcf4', dim: .84, snow: '#f8fcff', sunAt: [15, 14] },
    stars: { sky: ['#080a28', '#6a3f9a', '#2c2650'], g: ['#2c2860', '#6258a0'], road: '#8478b4', leaf: ['#5a4ae0', '#e0d0ff'], rock: ['#38336c', '#9a88d8'], sun: '#d8c0ff', fog: '#523c8c', dim: .86, stars: 1, glow: 1 },
    sea: { sky: ['#1f9ad8', '#e8f8f0', '#c8b888'], g: ['#e0c88c', '#fff0c8'], road: '#f0dcac', leaf: ['#1f7a48', '#a0dc58'], rock: ['#8a7c6c', '#e4d8bc'], sun: '#fff0c4', fog: '#d0f0ec', bark: '#8a6440', sunAt: [15, 15] },
    dunes: { sky: ['#5a4aa8', '#ffb488', '#c08a5a'], g: ['#c08a58', '#f0d098'], road: '#f4dcb0', leaf: ['#3f7a48', '#a8c860'], rock: ['#a0603c', '#f0b880'], sun: '#ffdca8', fog: '#f0b4a0', sunAt: [10, 7] },
    mire: { sky: ['#122c3c', '#8ab890', '#33483c'], g: ['#2c4434', '#5a7844'], blade: ['#2f5a34', '#a8c04c'], road: '#7a7450', leaf: ['#1c4a38', '#7cb050'], rock: ['#445048', '#8c9c80'], sun: '#dcf4b0', fog: '#6a9a80', dim: .88, bark: '#44382e', ray: '#d8ffb0', glow: 1 },
    clouds: { sky: ['#3a78e8', '#fff0dc', '#c8d0e8'], g: ['#9ab4e8', '#eef4ff'], road: '#f0d8b4', leaf: ['#7a9ad8', '#e8f2ff'], rock: ['#8aa0d8', '#f4f8ff'], sun: '#ffe2b8', fog: '#c8dcfc', dim: .82, sunAt: [16, 13] }
  };
  function build(id, night) {
    var key = id + night; if (key === worldKey) return; worldKey = key; if (world) world.meshes.forEach(function (m) { S.drop(m); });
    var reg = D.REGIONS.filter(function (r) { return r.id === id; })[0] || D.REGIONS[0], kind = reg.deco, L = Object.assign({}, LOOK[kind] || LOOK.trees), R = G.rng(id.length * 911 + id.charCodeAt(0) * 37 + 5), out = [], i, j;
    if (night) { L.sky = ['#0a1438', '#3f68a0', '#1c2c38']; L.fog = '#345a84'; L.sun = '#b8ccff'; L.stars = 1; L.dim = .84; L.ray = 0; L.sunAt = 0; }
    var green = kind === 'trees' || kind === 'hills' || kind === 'mire', tall = { hills: 5, dunes: 5.5, peaks: 3.4, trees: 2.6, mire: .8, sea: .1, castle: 1.8, clouds: 1, cave: 1.2, stars: 1.6 }[kind];
    var hill = function (x, z) { var d = Math.max(0, -z - 6.5) * .16, e = (fbm(x * .7, z * .7) - .5) * .12; return e + (d <= 0 ? 0 : Math.min(1, d) * (.5 + .5 * P.wave(x * .16 + 3, z * .14)) * tall) + (kind === 'dunes' && d > 0 ? Math.min(1, d) * Math.abs(Math.sin(x * .13 + z * .3 + vn(x * .1, z * .1) * 3)) * 1.6 : 0); };
    var roadMid = function (x) { return 2.6 + Math.sin(x * .25) * .35; }, onRoad = function (x, z) { return clamp(1.55 - Math.abs(z - roadMid(x)) / 1.75 + (fbm(x * .9 + 5, z * 1.3) - .5) * 1.1); };
    // one sheet of ground: fine squares near the road, wide ones far away
    var gg = new G.T.PlaneGeometry(2, 1, 128, 96); gg.rotateX(-Math.PI / 2);
    var gr = G.make(function (b) { b.add(gg, { c: '#ffffff', m: [.96, 0, 0, 0], warp: function (v) { var x = v.x, w = v.z + .5; v.x = x * 12.5 + Math.pow(x, 5) * 66; v.z = w > .4 ? -8 + (w - .4) / .6 * 19.5 : -8 - Math.pow((.4 - w) / .4, 2.2) * 92; v.y = hill(v.x, v.z) - onRoad(v.x, v.z) * (v.z > -3 ? .05 : 0); } }); });
    var c0 = C(L.g[0]), c1 = C(L.g[1]), c2 = C(L.road), c3 = P.shade(L.road, .62), c4 = P.mix(L.road, '#ffffff', .22), snowy = kind === 'peaks';
    P.paint(gr, function (x, z, c) {
      var n = fbm(x * .55, z * .7), f = fbm(x * 2.3 + 9, z * 2.6), rd = z > -4 ? onRoad(x, z) : 0; c.copy(c0).lerp(c1, clamp((n - .5) * 2.1 + .5 + (f - .5) * .5)); if (green || snowy) c.multiplyScalar(z < -5.5 ? Math.max(.62, 1 + (z + 5.5) * .1) : 1);
      if (rd > 0) { var q = z - roadMid(x), rut = Math.exp(-Math.pow((Math.abs(q) - .62) / .2, 2)) * .5; c.lerp(c3, rd * .55 * (1 - rd * .4)); c.lerp(f > .55 ? c4 : c2, clamp(rd * 1.25 - .25) * .92); c.lerp(c3, clamp(rut * rd * (n * 1.4))); }
    });
    out.push(S.mesh(gr, { cast: false }));
    if (kind === 'sea') { var sg = new G.T.PlaneGeometry(190, 80, 1, 1); sg.rotateX(-Math.PI / 2); sg.translate(0, .16, -47.2); out.push(G.water(S, sg, { deep: night ? '#123a5a' : '#128ac0', light: '#e0fff8', scale: .16 })); }
    if (kind === 'mire' || kind === 'cave') { var wg = G.make(function (b) { (kind === 'mire' ? [[-6, -5.2, 3.6], [5, -6.3, 4.4], [0, -11, 8]] : [[3.5, -8.4, 5.4], [-7, -11, 5]]).forEach(function (q) { b.cyl(q[2], q[2], .02, { at: [q[0], .1, q[1]], s: [1, 1, .36], seg: 40, warp: function (v) { var a = Math.atan2(v.z, v.x); v.multiplyScalar(1); v.x *= 1 + Math.sin(a * 3) * .08; v.z *= 1 + Math.sin(a * 5) * .07; } }); }); }); out.push(G.water(S, wg, kind === 'mire' ? { deep: '#16463f', light: '#b8f0b0', scale: .3, alpha: .9 } : { deep: '#0c4a70', light: '#a8fff4', scale: .3, alpha: .92 })); }
    // grass, thick beside the road and thinning out towards the wood
    if (L.blade) { var bl = []; for (i = 0; i < 3600; i++) { var gx = (R() * 2 - 1) * 13.5, gz = 8 - Math.pow(R(), .85) * 16.7, near = onRoad(gx, gz), thick = fbm(gx * .5 + 3, gz * .6); if (near > .22 || thick < (kind === 'castle' ? .52 : .3)) continue; bl.push([gx, hill(gx, gz) - .02, gz, (.13 + thick * .24) * (kind === 'hills' ? 1.35 : 1) * (gz > 4.8 ? 1.25 : 1)]); } out.push(S.mesh(meadow(bl, L.blade[0], L.blade[1]), { cast: false, double: true })); }
    // things on the ground near the road
    out.push(S.mesh(G.make(function (b) {
      for (var i = 0; i < 230; i++) {
        var x = (R() * 2 - 1) * 13, z = 6.4 - R() * 13, t = R(), y = hill(x, z), rd = onRoad(x, z);
        if (rd > .5) { if (t < .3) b.ball(.035 + R() * .06, { at: [x, y - .02, z], s: [1.4, .55, 1], c: P.shade(L.rock[0], .9), c2: L.rock[1], seg: 7 }); continue; }
        if (rd > .02 && t < .5) { stone(b, x, y + .02, z, .09 + R() * .12, L, i, .7, green && t < .3 ? L.blade[1] : 0); continue; }
        if (green && t < .34) P.range(3, function (k, a) { P.flower(b, x + Math.cos(a + t * 9) * .2, y, z + Math.sin(a + t * 9) * .16, 1.3 + k * .25, [['#ff8ab0', '#ffe070', '#ffffff', '#b090ff'], ['#ff7a5a', '#ffd84a', '#ffffff', '#7ab0ff'], ['#c8a0ff', '#f0e8a0', '#a8e8ff', '#ffffff']][kind === 'trees' ? 0 : kind === 'hills' ? 1 : 2][i % 4]); });
        else if (kind === 'trees' && t < .42 && z < 0) fern(b, x, y, z, .55 + R() * .4, '#2a6a34', '#8ecc54', i); else if ((kind === 'mire' || kind === 'trees') && t < .5) { P.shroom(b, x, y, z, 1 + R(), kind === 'mire' ? '#6af0c8' : '#ff7058'); P.shroom(b, x + .16, y, z + .08, .7, kind === 'mire' ? '#b0ff8a' : '#ffa050'); }
        else if (kind === 'castle' && t < .16) b.box(.34, .2, .26, { at: [x, y + .05, z], rot: [t, t * 40, .2], c: P.shade(L.rock[0], .9), c2: L.rock[1], r: .04 });
        else if (kind === 'peaks' && t < .3) b.ball(.3 + R() * .4, { at: [x, y - .02, z], s: [1.6, .35, 1], c: '#b8d0ea', c2: '#ffffff', m: [.7, 0, .06, 0], seg: 12 });
        else if (L.glow && kind !== 'mire' && t < .34) { P.range(3, function (k, a) { b.gem(.05 + t * .12, .24 + t + k * .06, { at: [x + Math.cos(a) * .12, y + .1, z + Math.sin(a) * .1], rot: [Math.sin(a) * .4, t * 40, -Math.cos(a) * .4], c: L.leaf[0], c2: L.leaf[1], m: [.08, 0, .55, 0], seg: 6 }); }); }
        else if (kind === 'sea' && t < .3) { if (t < .08) b.star(5, .16, .075, .05, { at: [x, y + .03, z], rot: [-1.5, 0, t * 90], c: '#ff8a5a', m: M.satin }); else if (t < .2) b.lathe([[0, 0], [.1, .02], [.09, .1], [.05, .18], [0, .24]], { at: [x, y + .04, z], rot: [1.2, t * 60, 0], c: '#f0a890', c2: '#fff4e8', m: M.satin, seg: 10 }); else P.tuft(b, x, y, z, 2.4, '#7aa84a', t * 50, '#d8e080'); }
        else if (kind === 'dunes' && t < .16) cactus(b, x, y, z, .42 + t * 2); else if (kind === 'dunes' && t < .26) P.tuft(b, x, y, z, 2, '#b08a40', t * 50, '#f0d880'); else if (kind === 'clouds' && t < .35) puff(b, x, y - .12, z, .3 + t * .8, i);
        else if (t > .86) stone(b, x, y + .02, z, .14 + R() * .2, L, i, .8, green ? L.blade[1] : snowy ? '#ffffff' : 0);
      }
    }), { cast: false }));
    // only what stands near the road throws a shadow: the rest is drawn once instead of twice
    halves(G.make(function (b) { SCENE[kind](b, R, L, hill, night); }), -9.5).forEach(function (g, i) { out.push(S.mesh(g, { cast: !i })); });
    world = { meshes: out, L: L, kind: kind, night: night }; mode = '';
  }
  function halves(g, z0) { var p = g.attributes.position, ix = g.index.array, near = [], far = [], i; for (i = 0; i < ix.length; i += 3) (p.getZ(ix[i]) > z0 ? near : far).push(ix[i], ix[i + 1], ix[i + 2]); return [near, far].map(function (list) { var q = new G.T.BufferGeometry(); for (var k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new G.T.BufferAttribute(p.count > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1)); q.computeBoundingSphere(); return q; }); }
  // spots for the wood: full at both sides, open in the middle so one can see far into it
  function wood(R, n, fn, open) { for (var i = 0; i < n; i++) { var z = -7.2 - Math.pow(R(), 1.35) * 40, side = 12 - z * .52, x = (R() * 2 - 1) * side, gap = (open || 3.4) * (z > -26 ? 1 : .25); if (Math.abs(x - 1.2) < gap) { if (z > -14) continue; x += x > 1.2 ? gap * .7 : -gap * .7; } fn(x, z, R(), z > -11 ? 1 : 0, i); } }
  var SCENE = {
    trees: function (b, R, L, hill) {
      var far = { leaf: [P.mix(L.leaf[0], '#4a8a7a', .3), P.mix(L.leaf[1], '#a8d8a0', .3)] };
      wood(R, 96, function (x, z, t, f, i) { var y = hill(x, z) - .1, s = 1 + R() * .7; t < .52 ? oak(b, x, y, z, s * 1.05, z < -20 ? far : L, i, f) : fir(b, x, y, z, s * 1.45, z < -20 ? far : { leaf: ['#174a3c', '#5fa85a'] }, i, f); });
      [[-8.9, -3.6, 1.55, 1], [9.4, -3.3, 1.7, 2], [-11.6, -1.4, 1.5, 3], [12, -1, 1.5, 4]].forEach(function (q) { oak(b, q[0], -.05, q[1], q[2], L, q[3] * 5, 2); });
      for (var i = 0; i < 17; i++) { var x = -12 + i * 1.5 + R(), z = -5.6 - R() * 1.8; if (Math.abs(x - 1) < 2) continue; bush(b, x, hill(x, z) - .08, z, .8 + R() * .5, i % 3 ? L : { leaf: ['#3f6a24', '#d0d850'] }, i, i % 4 === 1 ? '#ff5a5a' : 0); }
      stone(b, -4.4, .15, -4.8, .75, L, 4, .8, '#7ab84a'); stone(b, 5.2, .1, -5, .6, L, 8, .75, '#7ab84a'); P.log(b, 3.6, .24, -4.6, 1.9, .26, .3, '#6a4a30'); [3, 3.5, 4.2].forEach(function (x, i) { P.shroom(b, x, .42, -4.55, 1.2, ['#ff7a5a', '#ffd070', '#ff7a5a'][i]); });
    },
    hills: function (b, R, L, hill) {
      for (var i = 0; i < 9; i++) mount(b, -52 + i * 13 + R() * 5, -3, -62 - R() * 6, 12 + R() * 5, 11 + R() * 7, '#6a90a8', '#a8c0b8', i * 3.3 + 1);
      wood(R, 46, function (x, z, t, f, i) { var y = hill(x, z) - .1; if (t < .7) oak(b, x, y, z, .8 + R() * .5, i % 4 ? L : { leaf: ['#a86a24', '#ffd860'] }, i, f); else bush(b, x, y, z, 1.4, L, i); }, 3);
      mill(b, 5.4, hill(5.4, -12), -12, 1.75); oak(b, -9.2, -.05, -3.9, 1.6, L, 3, 2); oak(b, 11, -.05, -3.4, 1.35, { leaf: ['#a86a24', '#ffd860'] }, 9, 2);
      [[-6.2, -5.2, .1], [-3.4, -5.35, -.05], [-.6, -5.3, .03]].forEach(function (q) { P.fence(b, q[0], hill(q[0], q[1]), q[1], 2.6, q[2], '#c8a070'); }); [[7.4, -4.6], [8.3, -5.2]].forEach(function (q) { b.cyl(.42, .42, .8, { at: [q[0], .4, q[1]], rot: [Math.PI / 2, 0, .3], c: '#c89a40', c2: '#ffe48a', m: [.95, 0, 0, 0], seg: 18 }); b.ring(.25, .03, { at: [q[0], .4, q[1] + .41], c: '#a87a30', seg: 16 }); });
      for (i = 0; i < 8; i++) { var x = -11 + i * 3 + R(); bush(b, x, hill(x, -6.3), -6.3, .7 + R() * .4, L, i); }
    },
    cave: function (b, R, L, hill) {
      var i, x, z, h; for (i = 0; i < 60; i++) { z = -6.4 - Math.pow(R(), 1.3) * 30; x = (R() * 2 - 1) * (12 - z * .5); if (Math.abs(x) < 3 && z > -14) continue; R() < .4 ? crystal(b, x, hill(x, z), z, 1 + R() * 1.5, L, i) : stone(b, x, hill(x, z) + .3, z, .8 + R() * 1.2, L, i, 1 + R()); }
      for (i = 0; i < 12; i++) mount(b, -46 + i * 8.4, -2, -36 - R() * 14, 6 + R() * 3, 12 + R() * 14, L.rock[0], '#5c8aa8', i * 2.7);
      for (i = 0; i < 44; i++) { x = -21 + i + R() * .6; z = -6.6 - R() * 13; h = 1.6 + R() * 4.4; b.add(new G.T.CylinderGeometry(.5 + R() * .5, .03, h, 9, 5), { at: [x, 13.6 - h / 2 - Math.abs(x) * .16 + (z + 6) * -.06, z], c: L.rock[1], c2: P.shade(L.rock[0], .7), m: [.6, 0, 0, 0], warp: function (v) { var k = 1 + (vn(v.y * 1.5 + i, i) - .5) * .5; v.x *= k; v.z *= k; } }); }
      [[-9.2, -3.6, 2.5], [9.7, -3.3, 2.9], [-6.4, -5.8, 1.5], [6, -6, 1.3]].forEach(function (q, i) { crystal(b, q[0], 0, q[1], q[2], i % 2 ? { leaf: ['#7a4ae0', '#f0c8ff'] } : L, i + 50); }); [[-3.6, -5.6, .8], [2.6, -5.5, .55], [-10.8, -1.8, 1.1], [11.4, -1.6, 1.2]].forEach(function (q, i) { stone(b, q[0], .2, q[1], q[2], L, i * 3, .9); });
    },
    castle: function (b, R, L, hill) {
      var i, x; [[-10.5, -19, 7.5, 1.6], [-5.4, -25, 11, 1.9], [0.6, -29, 15, 2.6], [6.2, -26, 11.5, 1.9], [11, -20, 8, 1.6]].forEach(function (q, i) { tower(b, q[0], q[1], q[2], q[3], L, i); });
      [[-8, -22, 5.6], [-2.6, -24, 5], [3.2, -24, 5], [8.6, -22, 5.6]].forEach(function (q, k) { b.box(q[2], 4.6, 1, { at: [q[0], 2, q[1]], c: P.shade(L.rock[0], .8), c2: L.rock[1], r: .06 }); for (i = 0; i < 26; i++) b.box(.55, .26, .1, { at: [q[0] + (R() - .5) * (q[2] - .7), .3 + R() * 3.5, q[1] + .5], c: P.mix(L.rock[0], L.rock[1], R() * .9), r: .03 }); for (i = 0; i < 6; i++) b.box(.55, .6, 1.1, { at: [q[0] - q[2] / 2 + .5 + i * (q[2] - .9) / 5, 4.5, q[1]], c: L.rock[0], c2: L.rock[1], r: .05 }); });
      b.box(2.6, 3.4, .5, { at: [.3, 1.5, -23.5], c: '#4a3228', c2: '#7a5236', r: .1 }); b.ring(1.3, .24, { at: [.3, 3.2, -23.3], c: L.rock[1], arc: Math.PI, seg: 18 });
      wood(R, 40, function (x, z, t, f, i) { var y = hill(x, z) - .1; t < .3 ? P.dead(b, x, y, z, 1.5 + R(), t * 50, '#4a3c44') : t < .75 ? oak(b, x, y, z, .8 + R() * .5, L, i, f) : fir(b, x, y, z, 1.4, { leaf: ['#34404a', '#7a8070'] }, i, f); }, 5);
      [[-9.4, -4.2, 3], [-6.4, -5.6, 1.5], [6.8, -5.4, 2.2], [9.9, -3.9, 3.4]].forEach(function (q, i) { pillar(b, q[0], q[1], q[2], L, i); }); oak(b, -12, 0, -2, 1.5, L, 4, 2); for (i = 0; i < 9; i++) { x = -11 + i * 2.8; bush(b, x, hill(x, -6.4), -6.4, .7 + R() * .4, i % 2 ? L : { leaf: ['#4a5638', '#a0a058'] }, i); }
      [-3.2, 4.2].forEach(function (x) { b.at(x, 0, -4.6, function () { b.cyl(.05, .07, 2.6, { at: [0, 1.3, 0], c: '#5a4038', seg: 8 }); b.box(.9, .05, .05, { at: [0, 2.45, .05], c: '#5a4038' }); root.IACast.sheet(b, function (u, v) { return [(u - .5) * .78, 2.42 - v * 1.35 + Math.abs(u - .5) * (v > .99 ? .5 : 0), .08 + Math.sin(u * 7 + v * 4) * .05 * v]; }, 8, 6, { c: '#7a2434', c2: '#d8485a', m: [.8, 0, 0, .05] }); b.star(4, .17, .07, .03, { at: [0, 1.85, .16], c: '#ffd070', m: M.brass }); }); });
    },
    peaks: function (b, R, L, hill) {
      var i; for (i = 0; i < 11; i++) mount(b, -52 + i * 10.4 + R() * 3, -3, -50 - R() * 12, 9 + R() * 4, 15 + R() * 13, '#4a6490', '#8aa4c8', i * 4.1 + 2, '#ffffff', .34); for (i = 0; i < 6; i++) mount(b, -30 + i * 12 + R() * 4, -2, -32, 6, 6 + R() * 4, '#54709a', '#9ab4d4', i * 2.9, '#f8fcff', .3);
      wood(R, 84, function (x, z, t, f, i) { fir(b, x, hill(x, z) - .1, z, 1.3 + R() * .8, L, i, f, L.snow); }, 4.2); [[-9.2, -3.8, 2], [9.7, -3.5, 2.2], [-11.8, -1.6, 1.8], [12.1, -1.4, 1.9], [-6.8, -5.4, 1.35]].forEach(function (q, i) { fir(b, q[0], 0, q[1], q[2], L, i * 3, 2, L.snow); });
      [[-4, -5.2, .7], [3.4, -5.4, .9], [6.4, -4.9, .55]].forEach(function (q, i) { stone(b, q[0], .15, q[1], q[2], L, i * 5, .85, '#ffffff'); }); [[2.2, -5.7], [7.6, -5.6]].forEach(function (q, i) { P.range(4, function (k, a) { b.gem(.13, .7 + k * .14, { at: [q[0] + Math.cos(a) * .26, .2, q[1] + Math.sin(a) * .2], rot: [Math.sin(a) * .35, 0, -Math.cos(a) * .35], c: '#5ab0f0', c2: '#f0fcff', m: [.05, 0, .25, 0] }); }); });
    },
    stars: function (b, R, L, hill) {
      var i, x, z; for (i = 0; i < 11; i++) mount(b, -50 + i * 10, -3, -46 - R() * 12, 7 + R() * 4, 10 + R() * 11, '#2c2860', '#8468c8', i * 3.7);
      for (i = 0; i < 46; i++) { z = -6.4 - Math.pow(R(), 1.3) * 30; x = (R() * 2 - 1) * (12 - z * .5); if (Math.abs(x - 1) < 3 && z > -16) continue; R() < .45 ? crystal(b, x, hill(x, z), z, 1 + R() * 1.6, i % 3 ? L : { leaf: ['#e04ab0', '#ffd8f0'] }, i) : stone(b, x, hill(x, z) + .3, z, .7 + R() * 1.1, L, i, 1 + R()); }
      // islands adrift, and a ringed planet
      [[-8.5, 8.2, -20, 2], [5, 10.5, -26, 2.6], [11, 7, -17, 1.6], [-15, 11, -30, 2.6]].forEach(function (q, k) { b.add(new G.T.CylinderGeometry(q[3], .1, q[3] * 1.7, 14, 6), { at: [q[0], q[1], q[2]], c: '#2c2860', c2: '#8a70d0', m: [.9, 0, 0, 0], warp: function (v) { var n = .7 + vn(v.x * 1.2 + k * 5, v.y * 1.5 + v.z) * .7; v.x *= n; v.z *= n; } }); b.ball(q[3] * .92, { at: [q[0], q[1] + q[3] * .8, q[2]], s: [1, .22, 1], c: '#5a50a8', c2: '#c0a8ff', seg: 14 }); crystal(b, q[0], q[1] + q[3] * .9, q[2], q[3] * .55, L, k); });
      b.ball(4.6, { at: [-14, 17, -56], c: '#e07aa8', c2: '#ffe0b0', m: [.8, 0, .4, 0], seg: 30 }); b.ring(7.4, .5, { at: [-14, 17, -56], rot: [1.25, .3, 0], s: [1, 1, .15], c: '#ffd8a0', m: [.6, 0, .5, 0], seg: 60, sides: 6 });
      [[-9.4, -3.6, 2.5], [9.8, -3.4, 2.8]].forEach(function (q, i) { crystal(b, q[0], 0, q[1], q[2], i ? { leaf: ['#e04ab0', '#ffd8f0'] } : L, i + 50); }); [[-4.4, -5.4, .8], [5.4, -5.3, .7], [-11.6, -1.8, 1.1], [12, -1.6, 1.1]].forEach(function (q, i) { stone(b, q[0], .2, q[1], q[2], L, i * 3, .9); });
    },
    sea: function (b, R, L, hill) {
      var i, x; for (i = 0; i < 8; i++) { x = -44 + i * 12 + R() * 4; mount(b, x, -.6, -44 - R() * 14, 6 + R() * 4, 4 + R() * 7, '#4a9a78', '#b0d868', i * 3.1 + 1); }
      [[-13, -19, 2.4], [14, -24, 3]].forEach(function (q, k) { stone(b, q[0], .2, q[1], q[2], L, k + 3, .7, '#8ac850'); palm(b, q[0], 1.4, q[1], 1.3, L); palm(b, q[0] + 1.2, 1.2, q[1] + .4, 1, L); });
      [[-9.2, -4.6, 1.55], [9.6, -4.4, 1.75], [-11.6, -3.4, 1.35], [12, -3, 1.45], [-7, -6, 1.1]].forEach(function (q) { palm(b, q[0], 0, q[1], q[2], L); });
      b.at(3.6, .1, -15, function () { b.lathe([[0, -.3], [.9, -.2], [1.5, .3], [1.7, .85], [1.55, .85], [1.3, .3], [0, .1]], { s: [1.7, 1, .72], c: '#6a3a24', c2: '#c8844a', m: [.6, 0, 0, 0], seg: 22 }); b.ring(1.62, .07, { at: [0, .84, 0], rot: [Math.PI / 2, 0, 0], s: [1.7, .72, 1], c: '#ffe0a0', seg: 30 }); b.cyl(.08, .11, 5.4, { at: [0, 3.2, 0], c: '#6a4630', seg: 8 }); [[1, 2.4, 3.4], [-1, 1.6, 2.8]].forEach(function (q) { root.IACast.sheet(b, function (u, v) { return [q[0] * (.12 + u * q[1] * v), 5.4 - v * q[2], Math.sin(u * 2.6) * .5 * v]; }, 8, 8, { c: q[0] > 0 ? '#e8d8b8' : '#e05a48', c2: q[0] > 0 ? '#ffffff' : '#ffa080', m: [.8, 0, .08, 0] }); }); b.plate([[0, 0], [.7, .2], [0, .4]], .03, { at: [.05, 5.6, 0], c: '#ff6a5a' }); }, 0, .15, 0);
      ['#ff7a8a', '#ffb050', '#c080f0', '#ff9ac0', '#5ad0c0'].forEach(function (c, i) { var x = [-5.4, -3.4, 5.4, 7.2, 1.8][i]; P.range(5, function (k, a) { b.tube([[x, .05, -5.6], [x + Math.cos(a) * .16, .35, -5.6 + Math.sin(a) * .14], [x + Math.cos(a) * .4, .72 + k % 2 * .2, -5.6 + Math.sin(a) * .3]], .06, { c: P.shade(c, .7), c2: P.mix(c, '#ffffff', .3), m: M.satin, seg: 6, sides: 6 }); b.ball(.08, { at: [x + Math.cos(a) * .4, .74 + k % 2 * .2, -5.6 + Math.sin(a) * .3], c: P.mix(c, '#ffffff', .4), m: M.soft, seg: 7 }); }); });
      [[-2, -5.4, .55], [4.2, -5.2, .7], [-8, -5.2, .8]].forEach(function (q, i) { stone(b, q[0], .12, q[1], q[2], L, i * 4, .75); });
    },
    dunes: function (b, R, L, hill) {
      var i; [[-13, -36, 11], [3, -48, 17], [17, -40, 10]].forEach(function (q) { b.add(new G.T.CylinderGeometry(.02, q[2] * .98, q[2], 4, 1), { at: [q[0], q[2] / 2 - 1, q[1]], rot: [0, .55, 0], flat: true, c: '#b87444', c2: '#ffd890' }); for (i = 1; i < 9; i++) b.add(new G.T.CylinderGeometry(q[2] * .98 * (1 - i / 9) + .03, q[2] * .98 * (1 - i / 9) + .05, .06, 4, 1), { at: [q[0], i * q[2] / 9 - 1, q[1]], rot: [0, .55, 0], flat: true, c: '#a8643c' }); });
      for (i = 0; i < 7; i++) mount(b, -50 + i * 16, -3, -64, 11, 7 + R() * 7, '#b0604a', '#f0a070', i * 5);
      wood(R, 34, function (x, z, t, f, i) { var y = hill(x, z) - .05; t < .5 ? cactus(b, x, y, z, 1 + R() * .7) : stone(b, x, y + .3, z, .7 + R() * .8, L, i, 1.1); }, 3);
      [[-8.9, -4.4, 3.4], [-6.5, -5.6, 1.6], [8.2, -5.5, 2.5]].forEach(function (q, i) { pillar(b, q[0], q[1], q[2], { rock: ['#b07448', '#ffdca0'] }, i); }); cactus(b, 10.2, 0, -3.8, 2); cactus(b, -11.6, 0, -2.6, 1.6); palm(b, 12, 0, -5, 1.4, L); [[3.6, -5.5, .8], [-3.4, -5.4, .6]].forEach(function (q, i) { stone(b, q[0], .15, q[1], q[2], L, i * 4 + 1, .8); });
    },
    mire: function (b, R, L, hill) {
      wood(R, 74, function (x, z, t, f, i) { var y = hill(x, z) - .1; t < .3 ? P.dead(b, x, y, z, 2.2 + R(), t * 60, '#33403a') : t < .72 ? willow(b, x, y, z, 1.1 + R() * .5, L, i, f) : oak(b, x, y, z, 1.05 + R() * .4, L, i, f); }, 3.2);
      [[-9.1, -3.8, 1.6, 1], [9.7, -3.5, 1.75, 2], [-11.9, -1.8, 1.5, 3], [12.2, -1.6, 1.5, 4]].forEach(function (q) { willow(b, q[0], -.05, q[1], q[2], L, q[3] * 5, 2); });
      for (var i = 0; i < 26; i++) { var x = -10 + R() * 20, z = -4.4 - R() * 3.4; if (i < 14) { P.range(4, function (k, a) { b.tube([[x + Math.cos(a) * .1, 0, z + Math.sin(a) * .1], [x + Math.cos(a) * .16, .6, z], [x + Math.cos(a) * .26, 1.1 + k * .12, z]], .018, { c: '#3f6a34', c2: '#a8c860', seg: 5, sides: 4, m: [.8, 0, 0, .2] }); if (k % 2) b.ball(.05, { at: [x + Math.cos(a) * .26, 1.18 + k * .12, z], s: [1, 2.6, 1], c: '#6a4024', c2: '#a87040', m: [.9, 0, 0, .2], seg: 7 }); }); } else { b.ball(.3, { at: [x, .13, z], s: [1, .1, .8], c: '#3f8a4a', c2: '#a0dc70', m: M.satin, seg: 12 }); if (i % 3 === 0) P.range(6, function (k, a) { root.IACast.lock(b, x, .16, z, .05, .2, [Math.sin(a) * .8, 0, -Math.cos(a) * .8], '#e878b0', '#fff0f8', M.soft, .5); }); } }
      [[-4.6, -4.7, 2.6, '#5af0c0'], [-4.1, -4.4, 1.8, '#b0ff8a'], [4.8, -4.5, 3, '#7ad8ff'], [5.4, -4.2, 1.9, '#5af0c0'], [7.4, -4.6, 2.2, '#c8a0ff']].forEach(function (q) { P.shroom(b, q[0], 0, q[1], q[2], q[3]); });
    },
    clouds: function (b, R, L, hill) {
      [[-9, -20, 9, 1.7], [-3.2, -26, 13, 2.1], [2.6, -30, 18, 2.8], [8.4, -26, 13, 2.1], [13, -20, 9, 1.7]].forEach(function (q, i) { tower(b, q[0], q[1], q[2], q[3], { rock: ['#8aa0dc', '#f0e8ec'], roof: ['#2f58c8', '#90b8ff'], flag: '#ffd060' }, i); });
      [[-6, -23, 5.4], [0, -26, 4.6], [5.6, -26, 4.6], [10.8, -23, 5.2]].forEach(function (q) { b.box(q[2], 4.4, 1, { at: [q[0], 2, q[1]], c: '#b8c8ec', c2: '#ffffff', r: .06 }); for (var i = 0; i < 6; i++) b.box(.5, .55, 1.1, { at: [q[0] - q[2] / 2 + .5 + i * (q[2] - .9) / 5, 4.4, q[1]], c: '#d8e2f8', c2: '#ffffff', r: .05 }); });
      wood(R, 46, function (x, z, t, f, i) { puff(b, x, hill(x, z) - .3, z, 1.5 + R() * 1.6, i); }, 1.5); for (var i = 0; i < 13; i++) puff(b, -13 + i * 2.2 + R(), -.2, -6 - R() * 1.5, 1 + R() * .7, i + 70);
      [[-9.6, -4.4, 3.6], [-6.8, -5.4, 2.6], [7.2, -5.4, 2.6], [10, -4.4, 3.8]].forEach(function (q, i) { pillar(b, q[0], q[1], q[2], { rock: ['#b8c4e4', '#ffffff'], gold: 1 }, i, 1); });
      ['#ff8a9a', '#ffc07a', '#fff09a', '#98e09a', '#88c8f8', '#c0a0f8'].forEach(function (c, i) { b.ring(17 - i * .55, .29, { at: [1, -3, -44], c: c, m: [.6, 0, .75, 0], arc: Math.PI, seg: 60, sides: 5 }); });
    }
  };
  function crystal(b, x, y, z, s, L, i) { [[0, .7, 0, .42, 2.3, .1, .12], [.5, .4, .1, .27, 1.4, .1, -.42], [-.46, .36, .2, .25, 1.25, .2, .48], [.2, .3, .42, .18, .9, .5, -.15], [-.2, .28, -.34, .2, 1.1, -.4, .2]].forEach(function (q) { b.gem(q[3] * s, q[4] * s, { at: [x + q[0] * s, y + q[1] * s, z + q[2] * s], rot: [q[5], i, q[6]], c: L.leaf[0], c2: L.leaf[1], m: [.06, 0, .36, 0], seg: 6 }); }); }
  function cactus(b, x, y, z, s) { b.at(x, y, z, function () { b.cyl(.2, .22, 1.3, { at: [0, .6, 0], c: '#2f7a48', c2: '#90cc68', seg: 12, m: M.satin }); b.ball(.2, { at: [0, 1.25, 0], c: '#90cc68', m: M.satin, seg: 12 }); P.range(8, function (i, a) { b.tube([[Math.cos(a) * .215, .02, Math.sin(a) * .215], [Math.cos(a) * .205, 1.2, Math.sin(a) * .205]], .02, { c: '#2a6a40', c2: '#c0e890', seg: 1, sides: 4 }); }); [[1, .5, .55, 1, .11], [-1, .75, .48, 1.18, .1]].forEach(function (q) { b.tube([[q[0] * .15, q[1], 0], [q[0] * q[2] * .9, q[1] + .04, 0], [q[0] * q[2], q[3], 0]], q[4], { c: '#3a8a50', c2: '#90cc68', sides: 9, m: M.satin }); b.ball(q[4], { at: [q[0] * q[2], q[3], 0], c: '#90cc68', m: M.satin, seg: 9 }); }); P.range(5, function (i, a) { root.IACast.lock(b, 0, 1.42, 0, .06, .18, [Math.sin(a) * .8, 0, -Math.cos(a) * .8], '#ff5a90', '#ffd0dc', M.soft, .5); }); }, 0, x, 0, s); }
  function puff(b, x, y, z, s, i) { [[0, .1, 0, .9], [.85, -.08, .1, .62], [-.85, -.06, .1, .66], [.35, .5, -.12, .6], [-.4, .44, -.1, .55], [0, -.05, .5, .6]].forEach(function (q, k) { b.ball(q[3] * s, { at: [x + q[0] * s, y + q[1] * s + .3 * s, z + q[2] * s], c: '#88a4e4', c2: '#ffffff', m: [.6, 0, .05, 0], seg: 11 }); }); }
  // a round tower with courses of stone, lit windows, battlements and a tiled roof
  function tower(b, x, z, h, r, L, seed) {
    var a, i, roof = L.roof || ['#6a2c44', '#d87a6a']; b.lathe([[r * 1.18, -1], [r * 1.1, .4], [r, 1.2], [r * .93, h * .93], [r * 1.16, h], [r * 1.18, h + .5], [0, h + .5]], { at: [x, 0, z], c: P.shade(L.rock[0], .75), c2: L.rock[1], m: [.5, 0, 0, 0], seg: 22 });
    for (i = 0; i < 46; i++) { a = h2(i, seed) * Math.PI; var y = .5 + h2(seed, i) * (h - 1.4), q = r * (1.005 - y / h * .07); b.box(.5, .24, .12, { at: [x + Math.cos(a) * q, y, z + Math.sin(a) * q], rot: [0, Math.PI / 2 - a, 0], c: P.mix(L.rock[0], L.rock[1], h2(i, i + seed)), r: .03 }); }
    [.33, .66].forEach(function (k) { b.ring(r * 1.0, .09, { at: [x, h * k, z], rot: [Math.PI / 2, 0, 0], c: L.rock[1], seg: 24, sides: 5 }); }); P.range(11, function (i, a) { b.box(.42, .5, .3, { at: [x + Math.cos(a) * r * 1.08, h + .7, z + Math.sin(a) * r * 1.08], rot: [0, Math.PI / 2 - a, 0], c: L.rock[0], c2: L.rock[1], r: .04 }); });
    for (i = 0; i < 5; i++) b.cone(r * 1.12 * (1 - i * .19), r * .85, { at: [x, h + .9 + i * r * .42, z], tip: r * 1.12 * (1 - i * .19) * .62 * (i === 4 ? .02 : 1), c: roof[0], c2: roof[1], seg: 18, m: [.7, 0, 0, 0] }); b.cyl(.04, .05, 1.5, { at: [x, h + 1.4 + r * 2.2, z], c: '#e8c070', m: M.brass, seg: 6 }); b.plate([[0, 0], [1.1, .24], [0, .56]], .04, { at: [x + .05, h + 1.5 + r * 2.2, z], c: L.flag || '#e05a5a', m: [.7, 0, .1, 0] });
    [[.36, .25], [.58, -.3], [.8, .1]].forEach(function (q) { b.at(x + Math.sin(q[1]) * r * .98, h * q[0], z + Math.cos(q[1]) * r * .98, function () { b.box(r * .36, r * .62, .1, { c: L.rock[1], r: .05 }); b.box(r * .22, r * .46, .14, { c: '#ffd070', c2: '#fff0a8', m: M.glow, r: .04 }); b.cyl(r * .11, r * .11, .14, { at: [0, r * .23, 0], rot: [Math.PI / 2, 0, 0], c: '#fff0a8', m: M.glow, seg: 10 }); b.box(.03, r * .56, .17, { c: L.rock[0], r: 0 }); }, 0, q[1], 0); });
  }
  // a fluted column, broken off unless whole
  function pillar(b, x, z, h, L, seed, whole) { b.at(x, 0, z, function () { b.box(1.05, .26, 1.05, { at: [0, .08, 0], c: P.shade(L.rock[0], .85), c2: L.rock[1], r: .06 }); b.ring(.36, .1, { at: [0, .3, 0], rot: [Math.PI / 2, 0, 0], c: L.gold ? '#f0c860' : L.rock[1], m: L.gold ? M.brass : M.clay, seg: 20 }); b.cyl(.31, .35, h, { at: [0, h / 2 + .2, 0], c: P.shade(L.rock[0], .8), c2: L.rock[1], seg: 16 }); P.range(10, function (i, a) { b.cyl(.045, .05, h * .96, { at: [Math.cos(a) * .32, h / 2 + .2, Math.sin(a) * .32], c: L.rock[0], c2: L.rock[1], seg: 5 }); }); if (whole) { b.ring(.36, .1, { at: [0, h + .2, 0], rot: [Math.PI / 2, 0, 0], c: '#f0c860', m: M.brass, seg: 20 }); b.box(1, .24, 1, { at: [0, h + .4, 0], c: L.rock[0], c2: L.rock[1], r: .06 }); } else { [0, 1, 2, 3].forEach(function (i) { b.box(.2, .3 + i % 2 * .16, .2, { at: [Math.cos(i * 1.6 + seed) * .17, h + .26, Math.sin(i * 1.6 + seed) * .17], rot: [.1 * i, i, .1], c: L.rock[0], c2: L.rock[1], r: .04 }); }); b.cyl(.31, .31, .7, { at: [.85, .24, .5], rot: [Math.PI / 2, 0, .8], c: L.rock[0], c2: L.rock[1], seg: 14 }); } }, 0, seed, seed % 2 && !whole ? .06 : 0); }
  function mill(b, x, y, z, s) { b.at(x, y, z, function () { b.lathe([[1.15, -.2], [1.1, .1], [.72, 2.9], [.84, 3], [.84, 3.12], [0, 3.12]], { c: '#c8b490', c2: '#fff8e4', m: [.4, 0, 0, 0], seg: 20 }); for (var i = 0; i < 4; i++) b.cone(.98 * (1 - i * .24), .52, { at: [0, 3.3 + i * .27, 0], tip: .98 * (1 - i * .24) * .62 * (i === 3 ? .02 : 1), c: '#8a3a30', c2: '#e8806a', seg: 18 }); b.box(.56, .95, .12, { at: [0, .5, 1.02], rot: [-.13, 0, 0], c: '#5a3a26', c2: '#8a5c3c' }); [[0, 1.75, .86], [.5, 1.1, .82]].forEach(function (q) { b.box(.36, .42, .1, { at: q, rot: [-.13, q[0] * .6, 0], c: '#7a5236' }); b.box(.26, .32, .13, { at: q, rot: [-.13, q[0] * .6, 0], c: '#a8dcf0', c2: '#f0fcff', m: M.glaze }); }); b.at(0, 2.75, 1.02, function () { P.range(4, function (i, a) { b.at(0, 0, 0, function () { b.box(.08, 2.5, .07, { at: [0, 1.25, 0], c: '#6a4a32' }); b.box(.58, 1.75, .03, { at: [.32, 1.45, 0], c: '#f0e0c0', c2: '#fffaf0' }); for (var k = 0; k < 5; k++) b.box(.6, .035, .05, { at: [.32, .66 + k * .4, .01], c: '#8a6444', r: 0 }); [.05, .32, .6].forEach(function (x) { b.box(.035, 1.75, .05, { at: [x, 1.45, .01], c: '#8a6444', r: 0 }); }); }, 0, 0, a + .4); }); b.ball(.17, { c: '#6a4a32', c2: '#a87c54', seg: 12 }); }); }, 0, -.35, 0, s); }
  function palm(b, x, y, z, s, L) { b.at(x, y, z, function () { var p = [[0, -.1, 0], [.18, 1.1, 0], [.12, 2.2, 0], [.4, 3.2, 0]]; b.tube(p, .13, { c: '#7a5434', c2: '#d8ac74', seg: 12, sides: 8 }); for (var i = 0; i < 9; i++) b.ring(.13, .022, { at: [.05 + Math.sin(i * .34) * .12 + i * .022, .2 + i * .33, 0], rot: [Math.PI / 2, 0, 0], c: '#8a6440', seg: 9, sides: 4 }); P.range(10, function (i, a) { b.at(.4, 3.2, 0, function () { root.IACast.sheet(b, function (u, v) { var w = Math.sin(Math.PI * Math.pow(v, .55)) * .3 * (.72 + .3 * Math.abs(Math.sin(v * 26))), q = (u - .5) * 2; return [q * w, .1 + Math.sin(v * 2.1) * .55 - v * v * 1.25 - Math.abs(q) * w * .75, v * 1.95]; }, 4, 14, { c: L.leaf[0], c2: L.leaf[1], m: [.6, 0, 0, .14], swayAll: true }); }, 0, a + (i % 2) * .2, i % 2 ? .25 : 0); }); [0, 1, 2, 3].forEach(function (i) { b.ball(.14, { at: [.4 + Math.cos(i * 1.6) * .19, 3.06, Math.sin(i * 1.6) * .19], c: '#5a3420', c2: '#a8703c', m: M.satin, seg: 10 }); }); }, 0, x, 0, s); }
  // a swamp tree with roots like legs and curtains of moss
  function willow(b, x, y, z, s, L, seed, fine) { b.at(x, y, z, function () { var bark = '#4a4034'; b.tube([[.1, .5, 0], [-.06, 1.1, .03], [.1, 1.7, 0], [0, 2.3, 0]], .19, { c: P.shade(bark, .7), c2: '#8a7a60', seg: 8, sides: 7 }); P.range(6, function (i, a) { b.tube([[.08, .75, 0], [Math.cos(a) * .3, .5, Math.sin(a) * .3], [Math.cos(a) * .55, .05, Math.sin(a) * .55], [Math.cos(a) * .7, -.2, Math.sin(a) * .7]], .075, { c: P.shade(bark, .7), c2: bark, seg: 6, sides: 5 }); }); [[0, 2.6, 0, .8], [.75, 2.3, .1, .56], [-.76, 2.36, 0, .58], [.1, 2.3, .55, .5]].slice(0, fine ? 4 : 3).forEach(function (q, i) { leaves(b, q[0], q[1], q[2], q[3], [40, 80, 160][fine], [.3, .22, .16][fine], L.leaf[0], L.leaf[1], seed + i * 5, { sy: .62 }); }); P.range(fine ? 15 : 8, function (i, a) { var l = .6 + h2(i, seed) * .9; b.at(Math.cos(a) * .95, 2.3, Math.sin(a) * .62, function () { root.IACast.sheet(b, function (u, v) { return [(u - .5) * .2 * (1 - v * .7), -v * l, Math.sin(v * 5 + i) * .05]; }, 1, 5, { c: '#8aa860', c2: '#4a6a44', m: [.9, 0, 0, .3] }); }, 0, a, 0); }); }, 0, seed, 0, s); }
  function light(L, night) {
    var d = L.dim || 1, x; S.light({ sky: L.sky, fog: [L.fog, 30, 95], back: null, sunColor: L.sun, sunPower: 3.1 * d, sunDir: [-.3, .62, .7], hemi: .5 * d, rim: P.mix(L.sky[1], L.sun, .4), exposure: 1.06, envPower: .72 * d, shadow: 10 }); S.aim(G.V(0, 0, 0), 10.5); S.haze(view.d + 6, view.d + 62);
    var k = L.sky.join() + !!L.stars + L.moon; for (x in domes) domes[x].visible = false; (domes[k] || (domes[k] = G.dome(S, { top: L.sky[0], mid: L.sky[1], low: L.fog, moon: L.stars ? [.2, .17, -1] : [.17, .15, -1], moonColor: L.stars ? '#e8f0ff' : L.sun, moonSize: L.stars ? .034 : .0001, halo: L.moon === 0 ? 0 : L.stars ? .8 : .22, rise: L.stars ? 1.7 : 2.7, stars: L.stars ? 1 : 0 }))).visible = true;
  }
  // the air: a soft sun, drifting clouds made of light and shade, shafts of light between the trees
  function air(L, t, calm) {
    var Q = S.quads, i, k, s, x; if (calm) t = 3;
    if (L.sunAt) { Q.face(0, L.sunAt[0], L.sunAt[1], -78, 22, L.sun, .24); Q.face(0, L.sunAt[0], L.sunAt[1], -78, 6, '#fff4d0', .45); Q.face(4, L.sunAt[0], L.sunAt[1], -78, 2, '#fffbe8', .95, .1, .1); }
    if (L.moon !== 0) {
      if (air.k !== L) { air.k = L; air.lo = P.mix(L.fog, L.sky[0], L.stars ? .1 : .32); air.hi = L.stars ? P.mix(L.fog, '#c8d0ff', .3) : P.mix(P.mix(L.fog, L.sun, .4), '#ffffff', L.ray ? .4 : .72); }
      for (i = 0; i < 6; i++) { s = 2.1 + h2(i, 3) * 1.7; x = ((h2(i, 1) * 30 + i * 13 + t * (.16 + h2(i, 2) * .14)) % 78) - 39; var y = 12.5 + (i * 5 % 6) * 1.7;
        for (k = 0; k < 24; k++) { var u = h2(k, i * 3.1) * 2 - 1, h = (1 - u * u) * h2(i * 5.3, k), low = k < 9; Q.face(11, x + u * s * 1.9, y + (low ? h * .25 - .16 : h * .95) * s, -70 + k * .04, s * (.34 + (1 - u * u) * .42), low ? air.lo : air.hi, L.stars ? .3 : low ? .6 : .72, .1, 0, s * (.24 + (1 - u * u) * (low ? .16 : .34))); } }
    }
    if (L.ray) for (i = 0; i < 6; i++) { x = -5.5 + i * 2.7 + Math.sin(t * .13 + i * 2) * .5; Q.beam(x + 6.4, 13, -9 - i % 3 * 2, x - 1.5, -.5, -5 - i % 3, 1 + i % 3 * .55, L.ray, (.1 + .06 * Math.sin(t * .4 + i * 1.9)) * (L.moon === 0 ? .8 : 1), 0); }
  }

  // ------------------------------------------------------------ frames
  var last = null;
  function under(cv, w, h, top, full) {
    var host = cv.parentNode, W = cv.clientWidth || 360, H = cv.clientHeight || 210, k = [W, H, w, h, top, full, cv.offsetLeft, cv.offsetTop].join(), cs;
    if (S.canvas.parentNode !== host) { if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; S.canvas.style.position = 'absolute'; host.insertBefore(S.canvas, cv); last = null; }
    if (k === last) return; last = k; cs = getComputedStyle(cv); S.canvas.style.cssText = 'position:absolute;pointer-events:none;left:' + (cv.offsetLeft + cv.clientLeft) + 'px;top:' + (cv.offsetTop + cv.clientTop) + 'px;border-radius:' + cs.borderRadius; cv.style.position = 'relative'; cv.style.background = 'none'; S.size(W, H); base(w, h, top, full); mode = '';
  }
  A.begin = function (cv, regionId, night, W, BH, TOP, H, dt) {
    tick++; build(regionId, night); if (camp) camp.visible = false; world.meshes.forEach(function (m) { m.visible = true; }); under(cv, W, BH, TOP, H); if (mode !== worldKey) { mode = worldKey; light(world.L, night); lamp.distance = 9; }
    S.begin(Math.min(.1, dt)); var v = A.prop('lantern', 17, 159, 1.15, { yaw: .49 }); if (v) { var f = P.still() ? 1 : 1 + Math.sin(S.time * 5) * .06; S.quads.glow(v.x, 9 * v.k, v.z, 1.5, '#ffb45a', .6 * f); S.quads.flat(0, v.x, .03, v.z, 2.6, '#ffa040', .4 * f); lamp.position.set(v.x + .4, .9, v.z + .6); lamp.intensity = (world.L.dim ? 16 : 7) * f; }
  };
  A.end = function (dt, season, calm) {
    air(world.L, S.time, calm); var Q = S.quads, t = S.time, i, k = world.kind, fr = function (v) { return v - Math.floor(v); };
    if (!calm) { var fire = k === 'mire' || world.night || k === 'trees'; for (i = 0; i < (fire ? 26 : 12); i++) Q.glow(fr(i * .618) * 20 - 10 + Math.sin(t * .5 + i) * .6, .4 + fr(i * .37) * 2.6 + Math.sin(t * .8 + i) * .2, -4 + fr(i * .77) * 7, fire ? .09 : .05, fire ? '#dcff8a' : '#fff4d0', (fire ? .9 : .4) * Math.max(0, Math.sin(t * 1.5 + i * 2.1)));
      if (k === 'peaks' || season === 'snow') for (i = 0; i < 50; i++) { var u = fr(t * .06 + i * .27); Q.glow(fr(i * .618) * 24 - 12 + Math.sin(t + i) * .4, 9 * (1 - u), 4 - fr(i * .37) * 12, .07, '#ffffff', .85); } if (season === 'petal' || season === 'leaf') for (i = 0; i < 22; i++) { u = fr(t * .07 + i * .27); Q.face(4, fr(i * .618) * 24 - 12 + Math.sin(t + i) * .8, 8 * (1 - u), 4 - fr(i * .37) * 10, .11, season === 'petal' ? '#ffc0d4' : '#f09040', .9, .1, 0, .06, t * 2 + i); } }
    return shown(S.end(Math.min(.1, dt)));
  };

  // ------------------------------------------------------------ a figure on another canvas: cards, banners, ceremonies
  A.picture = function (g, key, mesh, o) {   // `mesh` is the drawn picture's model: not needed here
    if (!A.on || !S.frames) return false; var p = o.pose || {}, w = o.calm || p.walk == null ? '' : Math.round(p.walk / TAU * 12) % 12, s = o.calm ? 0 : Math.round((p.swing || 0) * 4) / 4, id = key + ':' + w + ':' + s, im = pics[id];
    if (!im) {
      var r = rig(key), list = Object.keys(r.geo).map(function (part) { return { geo: r.geo[part], mat: joints(r, part, { yaw: o.yaw, calm: o.calm, time: 0, pose: { walk: w === '' ? null : w / 12 * TAU, swing: s } }, new G.T.Matrix4()).clone() }; });
      var H = S.hemi, N = S.sun, T = S.scene, keep = [H.color.clone(), H.groundColor.clone(), H.intensity, N.color.clone(), N.intensity, T.environmentIntensity, lamp.intensity];   // portraits always stand in the same clear light
      var frames = S.frames; S.frames = 0;   // icon() would redraw the whole scene in the portrait light; it is drawn once below, in its own
      H.color.set('#fff4e4'); H.groundColor.set('#8a7a78'); H.intensity = 1.25; N.color.set('#fff0d8'); N.intensity = 2.5; T.environmentIntensity = .22; lamp.intensity = 0;
      im = S.icon(list, Math.min(S.canvas.width, S.canvas.height, 300), { half: 38, mid: 30, ry: 0, tilt: .1, light: 1.05 }); S.frames = frames; H.color.copy(keep[0]); H.groundColor.copy(keep[1]); H.intensity = keep[2]; N.color.copy(keep[3]); N.intensity = keep[4]; T.environmentIntensity = keep[5]; lamp.intensity = keep[6]; if (S.frames && !S.lost) S.renderer.render(T, S.camera); if (!im) return false; if (++picN > 140) { pics = {}; picN = 0; } pics[id] = im;
    }
    g.drawImage(im, -38, -68, 76, 76); return true;
  };

  // the first picture is out: portraits drawn before it can be drawn again in 3D
  var told = false; function shown(ok) { if (ok && !told) { told = true; if (A.ready) root.setTimeout(A.ready, 0); } return ok; }

  // ------------------------------------------------------------ title: the company around the fire
  var camp = null;
  function buildCamp() {
    camp = new G.T.Group(); S.scene.add(camp); var R = G.rng(71), add = function (g, o) { return S.mesh(g, Object.assign({ parent: camp }, o)); }, gg = new G.T.PlaneGeometry(2, 1, 100, 80), L = { leaf: ['#1c5048', '#6ab07c'], rock: ['#565e6c', '#b0b0b0'], bark: '#5a4234' }, hill = function (x, z) { var d = Math.max(0, -z - 3.4); return Math.min(3.4, d * .14) * (.7 + .3 * P.wave(x * .3, z * .3)) + (fbm(x * .8, z * .8) - .5) * .1; }; gg.rotateX(-Math.PI / 2);
    var gr = G.make(function (b) { b.add(gg, { c: '#fff', m: [.95, 0, 0, 0], warp: function (v) { var x = v.x, w = v.z + .5; v.x = x * 10 + Math.pow(x, 5) * 34; v.z = w > .4 ? -7 + (w - .4) / .6 * 17 : -7 - Math.pow((.4 - w) / .4, 2) * 50; v.y = hill(v.x, v.z); } }); }), a = C('#2f5a40'), a2 = C('#5c8a50'), d = C('#a07a50'), d2 = C('#6a4c36'); P.paint(gr, function (x, z, c) { var n = fbm(x * .8, z * .9), f = fbm(x * 2.6, z * 2.8); c.copy(a).lerp(a2, clamp((n - .5) * 2 + .5)).lerp(f > .5 ? d : d2, clamp(1.75 - Math.hypot(x * .72, z - .9) / 2.7 + (n - .5) * 1.3) * .9); }); add(gr, { cast: false });
    var bl = []; for (var i = 0; i < 1900; i++) { var x = (R() * 2 - 1) * 10, z = 5 - R() * 11; if (Math.hypot(x * .72, z - .9) < 3.6 + R() * .9) continue; bl.push([x, hill(x, z) - .02, z, .16 + fbm(x, z) * .22]); } add(meadow(bl, '#2f6a44', '#90c870'), { cast: false, double: true });
    halves(G.make(function (b) {
      var tent = function (x, z, s, ry, c, c2, st) { b.at(x, 0, z, function () {
        [-1, 1].forEach(function (k) { root.IACast.sheet(b, function (u, v) { return [k * (.03 + v * (1.0 + Math.sin(u * Math.PI) * -.08)), 1.62 - v * 1.6 + (1 - Math.sin(u * Math.PI)) * .05 * (1 - v), (.5 - u) * 2.3 * (1 + v * .05)]; }, 10, 7, { c: c, c2: c2, m: [.85, 0, .02, 0] }); [-.3, .3].forEach(function (z) { b.box(.05, 1.88, .16, { at: [k * .53, .82, z * 1.6], rot: [0, 0, k * .55], c: st, m: [.85, 0, 0, 0], r: .02 }); }); b.tube([[k * .98, .06, 1.1], [k * 1.4, .0, 1.35]], .014, { c: '#e8d8b0', seg: 1 }); b.box(.05, .3, .05, { at: [k * 1.4, .08, 1.35], rot: [.3, 0, -k * .3], c: '#7a5636' }); });
        b.cyl(.04, .04, 2.7, { at: [0, 1.64, 0], rot: [Math.PI / 2, 0, 0], c: '#7a5636', seg: 7 }); b.plate([[-.93, .02], [.93, .02], [0, 1.52]], .03, { at: [0, 0, -.2], c: '#ff9a3c', c2: '#ffe0a0', m: [.7, 0, .75, 0] }); [-1, 1].forEach(function (k) { root.IACast.sheet(b, function (u, v) { return [k * (.02 + u * .96 * v + (1 - u) * v * .3), 1.55 - v * 1.52, 1.1 + Math.sin(u * 9) * .04 * v + (1 - u) * .22 * v]; }, 8, 7, { c: P.shade(c, .85), c2: c2, m: [.85, 0, .06, 0] }); }); b.box(1.2, .1, .5, { at: [0, .05, .6], c: '#a84a4a', c2: '#e88a70', r: .04 }); }, 0, ry, 0, s); };
      tent(-5.2, -2.3, 1.45, .55, '#a8482e', '#ffb070', '#ffe8c0'); tent(5.4, -2.7, 1.35, -.55, '#2a5f86', '#8ad0dc', '#f4f0e0');
      for (var i = 0; i < 84; i++) { var x = (R() * 2 - 1) * 22, z = -4.6 - R() * 24, t = R(); if (Math.abs(x) < 3 && z > -11) continue; t < .68 ? fir(b, x, hill(x, z) - .1, z, 1.35 + R() * .75, L, i, z > -8 ? 1 : 0) : oak(b, x, hill(x, z) - .1, z, 1 + R() * .4, L, i, z > -8 ? 1 : 0); }
      [[-8.2, .1, 1.9], [8.4, -.1, 2.1]].forEach(function (q, i) { fir(b, q[0], 0, q[1], q[2], L, i * 4, 2); }); for (i = 0; i < 9; i++) { x = -8 + i * 2 + R(); if (Math.abs(x) > 1.6) bush(b, x, 0, -4 - R(), .7 + R() * .3, L, i, i % 3 ? 0 : '#ff6a6a'); }
      P.log(b, -2.7, .24, 2.0, 1.7, .26, .5, '#7a5236'); P.log(b, 2.8, .24, 1.9, 1.7, .26, -.5, '#7a5236'); [[3.9, 1.4], [-4.1, 2.6], [1.5, 3.5], [-1.7, 3.7]].forEach(function (q, i) { P.shroom(b, q[0], 0, q[1], 1.1 + i % 2 * .6, i % 2 ? '#ff6a7a' : '#ffa850'); stone(b, q[0] + .42, .05, q[1], .2, L, i, .8, '#5a8a4a'); }); stone(b, -6.6, .1, .8, .5, L, 3, .8, '#5a8a4a'); stone(b, 6.8, .1, .9, .6, L, 6, .8, '#5a8a4a');
      // a pack, a map and a kettle on a tripod: this company lives here
      b.at(-3.7, 0, .2, function () { b.box(.62, .7, .42, { at: [0, .36, 0], c: '#6a4a2c', c2: '#b88850', r: .12 }); b.box(.66, .26, .46, { at: [0, .62, .01], c: '#8a3a34', c2: '#e07a60', r: .1 }); b.cyl(.12, .12, .84, { at: [0, .84, 0], rot: [0, 0, Math.PI / 2], c: '#3f6a8a', c2: '#90c0d8', seg: 12 }); b.box(.3, .26, .1, { at: [0, .24, .24], c: '#a87844', r: .04 }); }, 0, .4, 0); b.at(3.8, 0, -.3, function () { b.cyl(.36, .4, .5, { at: [0, .25, 0], c: '#5a3a26', c2: '#a87848', seg: 14 }); b.cyl(.34, .34, .02, { at: [0, .51, 0], c: '#e0b880', seg: 16 }); b.box(.5, .02, .36, { at: [0, .54, .02], rot: [0, .4, 0], c: '#fff0c8', r: .005 }); b.box(.03, .025, .2, { at: [.05, .55, 0], rot: [0, .9, 0], c: '#d84a3c', r: 0 }); });
      [[-6.4, 3.4, -1.6, -8.4, 3.6, 0], [6.4, 3.2, -1.8, 8.4, 3.6, -.2]].forEach(function () { }); b.tube([[-8.2, 3.7, -.1], [-5, 2.95, -2], [-1.8, 3.4, -4.2], [1.6, 3.0, -4.4], [5, 2.95, -2.4], [8.4, 3.8, -.2]], .014, { c: '#3a2c28', seg: 40, sides: 4 });
      for (i = 0; i < 30; i++) { x = (R() * 2 - 1) * 8; z = 4 - R() * 7; if (Math.hypot(x, z - .8) > 3.4) P.flower(b, x, 0, z, 1.4, ['#ff9ab8', '#ffe08a', '#ffffff'][i % 3]); }
    }), -8.5).forEach(function (g, i) { add(g, { cast: !i }); }); add(G.make(function (b) { P.hearth(b, .95); }));
    pool('flame', 24, P.flame, { shadow: false });
  }
  var BULB = [[-6.9, 3.3], [-5.3, 2.98], [-3.7, 3.08], [-2.1, 3.3], [-.3, 3.18], [1.5, 2.96], [3.3, 2.94], [4.9, 2.92], [6.6, 3.24]], NIGHT = { sky: ['#0a1440', '#4f74a8', '#2a4444'], fog: '#3a6084', sun: '#a8c0ff', stars: 1, dim: .62 };
  A.title = function (cv, dt, ids, heroOn, calm) {
    if (!camp) buildCamp(); tick++; camp.visible = true; if (world) world.meshes.forEach(function (m) { m.visible = false; }); under(cv, 320, 200, 0, 200);
    if (mode !== 'camp') { mode = 'camp'; light(NIGHT, true); S.haze(view.d + 4, view.d + 40); lamp.distance = 17; }
    S.begin(Math.min(.1, dt)); air(NIGHT, S.time, calm); var t = calm ? .8 : S.time, v = ground(160, 171), f = pool('flame', 24), Q = S.quads, x = v.x, z = v.z, c = ['#ff6a1a', '#ffa82c', '#fff0a0'], i;
    if (camp.children[4]) camp.children[4].position.set(x, 0, z);
    [[-.4, -.16, 1.1, .3], [.42, -.14, 1.0, -.3], [.02, -.28, 1.7, .05], [-.2, .12, .9, .16], [.24, .16, .8, -.18]].forEach(function (q, i) { f.put(x + q[0], .2, z + q[1], i, 1, { sx: .74, sy: q[2] * (1 + Math.sin(t * (7 + i) + i * 2) * .14), sz: .74, rz: q[3] + Math.sin(t * 5 + i) * .05, color: i > 2 ? c[1] : c[0] }); }); f.put(x, .2, z, 0, 1, { sx: 1.1, sy: 1.7 * (1 + Math.sin(t * 6) * .07), sz: 1, color: c[0] }); f.put(x, .22, z + .42, 0, 1, { sx: .72, sy: 1.1 * (1 - Math.sin(t * 7) * .08), sz: .5, color: c[1] }); f.put(x, .24, z + .66, 0, 1, { sx: .4, sy: .62, sz: .3, color: c[2] });
    Q.glow(x, 1, z - .4, 4.2, '#ff8a3a', .5); Q.glow(x, .8, z + .5, 1.4, '#ffd070', .4); Q.flat(0, x, .05, z, 7.5, '#ff8a3a', .3); lamp.position.set(x, 1.5, z + .9); lamp.intensity = 62 * (calm ? 1 : 1 + .06 * Math.sin(t * 7.3) + .04 * Math.sin(t * 13));
    BULB.forEach(function (q, i) { var bz = -.3 - (1 - Math.pow(Math.abs(q[0]) / 8.4, 1.5)) * 4.1, k = .85 + .15 * Math.sin(t * 2 + i * 2); Q.glow(q[0], q[1], bz, .62, '#ffb050', .55 * k); Q.glow(q[0], q[1], bz, .16, '#fff4c0', 1); }); [[-5.1, -1.6], [5.3, -2]].forEach(function (q) { Q.glow(q[0], .9, q[1] + 1.2, 1.9, '#ffa040', .3); });
    if (!calm) { for (i = 0; i < 26; i++) { var u = (t * (.16 + i % 4 * .05) + i * .37) % 1; Q.glow(x + Math.sin(i * 2.4 + t) * (.2 + u * 1.1), 1.2 + u * 4.4, z, .07 * (1 - u) + .02, i % 3 ? '#ffb43c' : '#fff0a0', 1 - u); } for (i = 0; i < 5; i++) { u = (t * .12 + i * .2) % 1; Q.face(11, x + Math.sin(t * .4 + i) * .3 * u + u * .8, 2 + u * 4, z - .3, .4 + u * 1.1, '#8a90b0', .1 * (1 - u) * Math.min(1, u * 5), .1, 0); } for (i = 0; i < 12; i++) Q.glow(h2(i, 2) * 15 - 7.5 + Math.sin(t * .5 + i) * .5, .5 + h2(i, 4) * 1.8 + Math.sin(t * .8 + i * 2) * .2, -2 + h2(i, 6) * 5, .09, '#d8ff8a', .8 * Math.max(0, Math.sin(t * 1.2 + i * 2.3))); }
    heroOn(); return shown(S.end(Math.min(.1, dt)));
  };
  root.IA3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
