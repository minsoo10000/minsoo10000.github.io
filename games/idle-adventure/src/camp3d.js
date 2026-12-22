/* 모닥불 원정대 3D — the battle scene and the night camp as real 3D scenes. render.js keeps all timing, words and bars on its canvas;
 * this file draws the world and the figures under it. The camera is fixed so that a point (x, y) on the old 360 x 210 picture is the
 * same point on the ground here: everything painted on top still fits exactly. Rules and saves never see any of it. */
(function (root) {
  'use strict';
  var doc = root.document, P = root.G3P, G, S = null, M, D = root.IAD, TAU = Math.PI * 2, U = 20;
  var A = { on: false, stage: null }, rigs = {}, order = [], pools = {}, world = null, worldKey = '', lamp = null, view = { w: 0, h: 0 }, tick = 0, domes = {}, mode = '', pics = {}, picN = 0;
  var MAT = { metal: [.3, .72, 0, 0], emissive: [.5, 0, .8, 0], skin: [.5, 0, .03, 0], leather: [.5, 0, 0, 0], wood: [.68, 0, 0, 0], fiber: [.85, 0, 0, 0], solid: [.55, 0, 0, 0] };
  function pool(k, max, f, o) { return pools[k] || (pools[k] = S.pool(G.make(f), max, o)); }

  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; M = G.M; P.use();
    S = A.stage = new G.Stage({ fov: 24, quads: 1400, shadow: 9, sky: ['#4a78a0', '#b8d0c8', '#50604a'], onLost: function () { A.on = false; S.canvas.remove(); S.at = ''; last = null; } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; mode = ''; }); lamp = S.point('#ffb45a', 14, 9, 0, 1, 0);
    build('dew', false); S.size(64, 64); base(360, 210, 0, 210); S.warm().then(function () { A.on = true; if (A.ready) A.ready(); });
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

  // ------------------------------------------------------------ figures: the game's own XYZ models, smoothed and lit for real
  function matOf(f) { var c = f.c, m = c.emissive ? MAT.emissive : c.metal ? MAT.metal : MAT[c.finish] || MAT.solid; return { c: c.rgb, m: m }; }
  function rig(key, mesh) {
    var r = rigs[key]; if (r) { r.used = tick; return r; } var m = mesh(), piv = {}; Object.keys(m.groups).forEach(function (k) { piv[k] = m.groups[k].pivot; });
    r = rigs[key] = { geo: P.fromFaces(m, matOf, piv), piv: piv, kind: m.kind, used: tick, pool: {} }; order.push(key);
    if (order.length > 70) { order.sort(function (a, b) { return rigs[a].used - rigs[b].used; }); var old = order[0]; if (rigs[old].used < tick - 2) { order.shift(); var q = rigs[old]; Object.keys(q.pool).forEach(function (k) { S.unpool(q.pool[k]); }); Object.keys(q.geo).forEach(function (k) { q.geo[k].dispose(); }); delete rigs[old]; } }
    return r;
  }
  var m0, m1, m2;
  function joints(r, part, o, out) {      // the same joint angles as figures.js, as a matrix around the joint
    var t = o.time || 0, p = o.pose || {}, angle = 0, roll = 0, calm = o.calm, stride = calm || p.walk == null ? 0 : Math.sin(p.walk), strike = calm ? 0 : p.swing || 0, V = r.piv[part] || [0, 0, 0];
    if (!calm) {
      if (part === 'legL' || part === 'legR') { var s = part === 'legL' ? 1 : -1; angle = stride * s * .5; roll = .075 * stride * s; } else if (part === 'armR') { angle = -strike * .57 - stride * .16 + Math.sin(t * 2.2) * .03; roll = strike * .63 + stride * .025; } else if (part === 'armL') { angle = strike * .23 + stride * .22 - Math.sin(t * 2.2) * .03; roll = -strike * .12 - stride * .03; }
      else if (part === 'head' && r.kind === 'hero') { angle = -strike * .11 + Math.sin(t * 1.7) * .02; roll = -strike * .08; } else if (part === 'cape') { angle = -strike * .24 - Math.abs(stride) * .3 - .05 - Math.sin(t * 2) * .04; roll = stride * .07; } else if (part === 'wingL' || part === 'wingR') { angle = Math.sin(t * 7) * .32; roll = (part === 'wingL' ? -1 : 1) * Math.sin(t * 7) * .24; }
    }
    m1 = m1 || new G.T.Matrix4(); out.makeRotationY(o.yaw + (r.kind === 'hero' ? strike * .11 : 0)); out.multiply(m1.makeTranslation(V[0], V[1], V[2])); if (roll) out.multiply(m1.makeRotationZ(roll)); if (angle) out.multiply(m1.makeRotationX(angle)); return out;
  }
  // x, y: where the feet stand on the old picture; o.lift: px above the ground
  function figure(r, x, y, s, o) {
    var v = ground(x, y); if (!v) return; var k = v.k * s, p = o.pose || {}; m0 = m0 || new G.T.Matrix4(); m2 = m2 || new G.T.Matrix4(); var sq = (p.squash || 0) + (o.sq || 0), br = o.calm ? 0 : Math.sin((o.time || 0) * 2.4 + x * .05) * .008;
    m0.makeTranslation(v.x, (o.lift || 0) * v.k, v.z); if (p.lean) m0.multiply(m2.makeRotationZ(-p.lean)); m0.multiply(m2.makeScale(k * (1 + sq), k * (1 - sq + br), k * (1 + sq * .5)));
    var fx = { flash: o.flash || 0, frost: o.frost || 0, glow: o.glow || 0, alpha: o.alpha == null ? 1 : o.alpha };
    Object.keys(r.geo).forEach(function (part) { var q = r.pool[part] || (r.pool[part] = S.pool(r.geo[part], 10)); joints(r, part, o, m2); q.putM(new G.T.Matrix4().multiplyMatrices(m0, m2), fx); }); return v;
  }
  A.hero = function (def, style, x, y, s, o) {
    style = Object.assign({}, style, { high: true }); style.look = Math.min(4, style.look || 0); o.yaw = .48; var v = figure(rig(['h', def.id, style.cloth, style.trim, style.look, style.scarf, style.cape].join(), function () { return root.IAFigures.model(def, style); }), x, y, s, o), Q = S.quads; if (!v) return;
    var u = v.k * s; Q.flat(7, v.x + 6 * u, .02, v.z, 18 * u, '#000000', .34 * o.alpha, .1, 0, 7 * u);
    if (o.aw > 0) Q.flat(0, v.x, .03, v.z, (24 + Math.min(10, o.aw)) * u, '#ffd66e', Math.min(.9, .3 + o.aw * .06)); if (def.mix) { Q.flat(1, v.x, .04, v.z, 19 * u, def.c[1], .8, .1); Q.flat(2, v.x, .045, v.z, 21 * u, '#ffe296', .8, .07); } for (var i = 0; i < (o.rings || 0); i++) Q.flat(1, v.x, .05, v.z, (15 + i * 4) * u, '#ffe18c', .8 - i * .15, .06);
    if (o.shiny) Q.glow(v.x, 24 * u, v.z + .3, 30 * u, '#fff6c8', .16);
  };
  A.foe = function (shape, color, x, y, s, o) { o.yaw = -.42; var v = figure(rig(['f', shape, color].join(), function () { return root.IAFigures.foeMesh(shape, color, true); }), x, y, s, o), Q = S.quads; if (!v) return; var u = v.k * s; Q.flat(7, v.x + 4 * u, .02, v.z, 19 * u, '#000000', .36 * o.alpha, .1, 0, 7 * u); if (o.golden) { Q.glow(v.x, 16 * u, v.z + .2, 34 * u, '#ffd24a', .45); Q.flat(0, v.x, .03, v.z, 30 * u, '#ffd24a', .7); } if (shape === 'eye') Q.glow(v.x, 26 * u, v.z, 26 * u, color, .25); };
  A.prop = function (kind, x, y, s, o) { o = o || {}; o.calm = true; var v = figure(rig(['p', kind, o.step || 0].join(), function () { return root.IAFigures.propMesh(kind, o.step || 0, true); }), x, y, s, o); return v; };
  // ---- effects: extra light and matter around what the canvas paints
  A.burst = function (x, y, h, n, c, sp, size, o) { var v = ground(x, y); if (v) S.burst(v.x, h * v.k, v.z + .2, n, c, sp, size, .5, Object.assign({ floor: .03 }, o)); };
  A.ring = function (x, y, r, c) { var v = ground(x, y); if (v) S.ringOut(v.x, .06, v.z, r * v.k, c, .6, .14); };
  A.glow = function (x, y, h, r, c, a) { var v = ground(x, y); if (v) { S.quads.glow(v.x, h * v.k, v.z + .3, r * v.k, c, a); S.quads.flat(0, v.x, .04, v.z, r * 1.6 * v.k, c, a * .5); } };

  // ------------------------------------------------------------ places
  // sky [top, middle, low], ground [a, b], road, leaves, rock, sun, fog
  var LOOK = {
    trees: { sky: ['#2f6f80', '#a8ccae', '#3f5c40'], g: ['#38633a', '#5c8848'], road: '#94805a', leaf: ['#1d4a3a', '#5a9450'], rock: ['#566258', '#98a48e'], sun: '#ffe6b0', fog: '#8fb8a0', dim: .86 },
    hills: { sky: ['#5fa8d8', '#f2ecc8', '#8a9a5a'], g: ['#83a04c', '#b7be68'], road: '#cfb888', leaf: ['#567a38', '#a4bd58'], rock: ['#8a8470', '#cfc8a8'], sun: '#fff2d0', fog: '#d8dcb8' },
    cave: { sky: ['#101c30', '#33506a', '#1c2c3a'], g: ['#4c5a68', '#6d7c86'], road: '#8a949a', leaf: ['#3a7a90', '#a8ecec'], rock: ['#3d4c5c', '#7f93a0'], sun: '#bfe4ff', fog: '#2c4256', dim: .8, moon: 0 },
    castle: { sky: ['#57548c', '#e8b8a0', '#6a5c64'], g: ['#6c645e', '#8a8074'], road: '#a89a86', leaf: ['#4a5840', '#84905c'], rock: ['#5c5866', '#a49cac'], sun: '#ffdcb8', fog: '#b09aa4' },
    peaks: { sky: ['#4a88c8', '#e8f2f8', '#a0b4c4'], g: ['#b4c8d8', '#e8f2f8'], road: '#cfd6dc', leaf: ['#3a6470', '#7aa8b0'], rock: ['#7088a0', '#dce8f0'], sun: '#fff6e8', fog: '#cfe0ec', snow: '#f4faff' },
    stars: { sky: ['#0c1030', '#4a3f80', '#2c2650'], g: ['#403c70', '#625a98'], road: '#7a70a0', leaf: ['#5a58a8', '#c8c0ff'], rock: ['#4a4680', '#a098d8'], sun: '#d0c8ff', fog: '#3a346c', dim: .85, stars: 1 },
    sea: { sky: ['#4ab0d0', '#f4ecc8', '#c8b888'], g: ['#dcc898', '#f0e4bc'], road: '#e8d8ac', leaf: ['#2f7a58', '#8ccc70'], rock: ['#8a8478', '#d8d0b8'], sun: '#fff4d8', fog: '#cfe8e4' },
    dunes: { sky: ['#8a5a90', '#ffc48a', '#c08a5a'], g: ['#cf9c62', '#eac084'], road: '#e8c890', leaf: ['#5a7a48', '#9aac60'], rock: ['#a0704e', '#e0b080'], sun: '#ffd8a0', fog: '#eebc90' },
    mire: { sky: ['#1c3c44', '#7ca088', '#33483c'], g: ['#3f5c40', '#5d7a4c'], road: '#7c7c58', leaf: ['#264c3c', '#6a9c58'], rock: ['#4c5a50', '#8a9c84'], sun: '#d8f0c0', fog: '#5a7c6c', dim: .85 },
    clouds: { sky: ['#5c8ce0', '#ffeedc', '#c8d0e8'], g: ['#d4dcec', '#f6f8ff'], road: '#e8e0d4', leaf: ['#8aa8c8', '#e0ecff'], rock: ['#a8b4d0', '#ffffff'], sun: '#fff4e0', fog: '#dce4f4' }
  };
  function build(id, night) {
    var key = id + night; if (key === worldKey) return; worldKey = key; if (world) world.meshes.forEach(function (m) { S.drop(m); });
    var reg = D.REGIONS.filter(function (r) { return r.id === id; })[0] || D.REGIONS[0], kind = reg.deco, L = Object.assign({}, LOOK[kind] || LOOK.trees), R = G.rng(id.length * 911 + id.charCodeAt(0) * 37 + 5), out = [], sh = P.shade;
    if (night) { L.sky = ['#0c1636', '#3c5a80', '#1c2c38']; L.fog = '#2c4460'; L.sun = '#b8ccff'; L.stars = 1; L.dim = .8; }
    var green = kind === 'trees' || kind === 'hills' || kind === 'mire', gg = new G.T.PlaneGeometry(150, 110, 100, 90); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -44);
    var far = { hills: 5, dunes: 4.5, peaks: 3, trees: 2.4, mire: .9, sea: .1, castle: 1.6, clouds: 1, cave: 1.5, stars: 1.6 }[kind];
    var hill = function (x, z) { var b = Math.max(0, -z - 6.5) * .16; return b <= 0 ? P.wave(x * .8, z * .8) * .03 : Math.min(1, b) * (.5 + .5 * P.wave(x * .16 + 3, z * .14)) * far + P.wave(x * .8, z * .8) * .03; };
    var gr = G.make(function (b) { b.add(gg, { c: '#ffffff', m: [.95, 0, 0, 0], warp: function (v) { v.y = hill(v.x, v.z); } }); }), c0 = new G.T.Color(L.g[0]), c1 = new G.T.Color(L.g[1]), c2 = new G.T.Color(L.road);
    P.paint(gr, function (x, z, c) { var w = P.wave(x * .5, z * .6), road = Math.max(0, 1 - Math.pow(Math.abs(z - 2.6 - Math.sin(x * .25) * .35 - w * .2) / 2.3, 4)); c.copy(c0).lerp(c1, Math.max(0, Math.min(1, .5 + w * .7))).lerp(c2, road * .8); });
    out.push(S.mesh(gr, { cast: false }));
    if (kind === 'sea') { var sg = new G.T.PlaneGeometry(150, 60, 1, 1); sg.rotateX(-Math.PI / 2); sg.translate(0, .12, -37); out.push(G.water(S, sg, { deep: night ? '#123a5a' : '#2a8fb0', light: '#d8fff4', scale: .13 })); }
    if (kind === 'mire') { var wg = G.make(function (b) { [[-6, -5.5, 3.4], [5, -6.5, 4], [0, -10, 6]].forEach(function (q) { b.cyl(q[2], q[2], .02, { at: [q[0], .05, q[1]], s: [1, 1, .4], seg: 28 }); }); }); out.push(G.water(S, wg, { deep: '#1c4a44', light: '#a8e8b8', scale: .25, alpha: .85 })); }
    // things on the ground near the road
    out.push(S.mesh(G.make(function (b) {
      for (var i = 0; i < 260; i++) {
        var x = (R() * 2 - 1) * 13, z = 6.4 - R() * 13, t = R(), y = hill(x, z), road = Math.abs(z - 2.6) < 2; if (road && t < .82) continue; if (z > 4.6 && t < .4) continue;
        if (road) b.rock(.07 + R() * .06, { at: [x, y + .01, z], s: [1.6, .5, 1.1], c: L.rock[0], c2: L.rock[1], seed: i });
        else if (green && t < .7) P.tuft(b, x, y, z, 1.3 + R() * 1.2, L.leaf[1], t * 60, L.g[1]); else if (green && t < .85) P.flower(b, x, y, z, 1.4, ['#ff9ab8', '#ffe08a', '#ffffff', '#c8a8ff'][i % 4]); else if (kind === 'mire' && t < .93) P.shroom(b, x, y, z, 1, '#9fe08a');
        else if (kind === 'peaks' && t < .7) { if (t < .2) P.tuft(b, x, y, z, 1.2, '#9cc0cc', t * 50, '#ffffff'); } else if ((kind === 'cave' || kind === 'stars') && t < .3) b.gem(.09, .3 + t, { at: [x, y + .1, z], rot: [t - .1, t * 40, .15], c: L.leaf[0], c2: L.leaf[1], m: [.1, 0, .5, 0], seg: 5 });
        else if (kind === 'sea' && t < .25) b.ball(.1, { at: [x, y + .02, z], s: [1, .5, 1], c: i % 2 ? '#ffb0a0' : '#fff0dc', m: M.satin, seg: 7 }); else if (kind === 'dunes' && t < .14) cactus(b, x, y, z, .45 + t * 2); else if (t > .88) b.rock(.12 + R() * .16, { at: [x, y + .02, z], s: [1.3, .75, 1], c: L.rock[0], c2: L.rock[1], seed: i });
      }
    }), { cast: false }));
    // the backdrop, and two frames at the sides
    out.push(S.mesh(G.make(function (b) {
      var i, x, z, t, y, s, h;
      for (i = 0; i < 300; i++) {
        t = R(); z = -5.6 - Math.pow(R(), 1.5) * 46; x = (R() * 2 - 1) * (12 - z * .55); y = hill(x, z) - .06; s = 1.6 + R() * 1.5;
        if (kind === 'trees') t < .55 ? P.tree(b, x, y, z, s * 1.25, L.leaf, t * 40) : P.pine(b, x, y, z, s * 1.35, L.leaf, t * 40);
        else if (kind === 'mire') { if (z < -12) t < .5 ? P.dead(b, x, y, z, s * 1.4, t * 40, '#33443c') : P.tree(b, x, y, z, s * 1.2, L.leaf, t * 40); else if (t < .3) P.shroom(b, x, y, z, s * 1.6, t < .15 ? '#7ad890' : '#d8c86a'); else P.tuft(b, x, y, z, 5, L.leaf[1], t * 9); }
        else if (kind === 'hills') { if (t < .25) P.tree(b, x, y, z, s, L.leaf, t * 40); else if (t < .3) b.rock(.6, { at: [x, y, z], c: L.rock[0], c2: L.rock[1], seed: i }); }
        else if (kind === 'peaks') { if (t < .5) P.pine(b, x, y, z, s * 1.25, L.leaf, t * 40, L.snow); }
        else if (kind === 'cave' || kind === 'stars') { if (t < .22) crystal(b, x, y, z, s * (.6 + t * 3), L, i); else if (t < .5) b.rock(.9 + R(), { at: [x, y + .3, z], s: [1, 1.1 + R(), 1], c: L.rock[0], c2: L.rock[1], seed: i }); }
        else if (kind === 'dunes') { if (t < .16) cactus(b, x, y, z, s * .75); else if (t < .24) b.rock(1.1, { at: [x, y + .3, z], s: [1, 1.4, 1], c: L.rock[0], c2: L.rock[1], seed: i }); }
        else if (kind === 'castle') { if (t < .2) P.dead(b, x, y, z, s, t * 50, '#4c4448'); else if (t < .3) P.pine(b, x, y, z, s, L.leaf, t * 40); }
        else if (kind === 'clouds') { if (t < .5) puff(b, x, y - .3, z, s * .9, i); }
      }
      if (kind === 'peaks' || kind === 'stars' || kind === 'cave') for (i = 0; i < 13; i++) { x = -48 + i * 8 + R() * 3; h = 9 + R() * 11; z = -52 - R() * 8; b.cone(5 + R() * 4, h, { at: [x, h / 2 - 1, z], c: L.rock[0], c2: kind === 'peaks' ? '#ffffff' : L.rock[1], seg: 7, flat: true, jit: .2, seed: i }); }
      if (kind === 'castle') { [[-9, -20, 7, 1.5], [-5.5, -24, 9.5, 1.8], [0, -27, 12, 2.4], [5, -25, 10, 1.8], [9.5, -21, 7.5, 1.5]].forEach(function (q) { tower(b, q[0], q[1], q[2], q[3], L); }); [-7.2, -2.7, 2.7, 7.3].forEach(function (x) { b.box(4.6, 3.4, .9, { at: [x, 1.5, -23.5], c: L.rock[0], c2: L.rock[1] }); }); for (i = 0; i < 4; i++) { x = -9 + i * 6; b.cyl(.36, .42, 1 + i % 2 * 1.3, { at: [x, .6, -6.4], c: L.rock[0], c2: L.rock[1], seg: 10 }); b.box(1.1, .25, 1.1, { at: [x, .1, -6.4], c: L.rock[0] }); } }
      if (kind === 'clouds') { [[-6, -17, 7], [0, -22, 11], [6.5, -18, 8]].forEach(function (q) { tower(b, q[0], q[1], q[2], 1.6, { rock: ['#c8d0e8', '#ffffff'], roof: '#6a90e0' }); }); for (i = 0; i < 6; i++) { b.cyl(.28, .32, 2.6, { at: [-10 + i * 4, 1.2, -6.6], c: '#dcdce8', c2: '#ffffff', seg: 12, m: M.satin }); b.box(.9, .24, .9, { at: [-10 + i * 4, 2.6, -6.6], c: '#f4ead8' }); } }
      if (kind === 'hills') { mill(b, 5.6, hill(5.6, -12), -12, 1.6); P.fence(b, -6, 0, -5.4, 2.6, .1); P.fence(b, -3.2, 0, -5.5, 2.6, -.05); }
      if (kind === 'sea') { [[-9, -6.2, 1.3], [9.4, -6, 1.5], [-11.4, -5, 1.1]].forEach(function (q) { palm(b, q[0], 0, q[1], q[2], L); }); for (i = 0; i < 9; i++) { x = -36 + i * 9; b.rock(2 + R() * 3, { at: [x, .2, -34 - R() * 18], s: [1.6, .8 + R(), 1], c: '#6f8a80', c2: '#b8c890', seed: i }); } b.lathe([[0, 0], [1.4, .1], [1.8, .7], [1.6, .75], [0, .5]], { at: [4, .1, -15], s: [1.8, 1, .8], c: '#8a5a3a', seg: 14 }); b.cyl(.07, .09, 4, { at: [4, 2.4, -15], c: '#6a4630', seg: 6 }); b.plate([[0, 0], [1.9, .3], [0, 3]], .05, { at: [4.1, 1.1, -15], c: '#fff4dc' }); b.plate([[0, 0], [-1.2, .2], [0, 2.4]], .05, { at: [3.9, 1.1, -15], c: '#ff9a7a' }); }
      if (kind === 'dunes') { [[-8, -30, 9], [2, -40, 13], [12, -34, 8]].forEach(function (q) { b.cone(q[2] * .95, q[2], { at: [q[0], q[2] / 2, q[1]], rot: [0, .5, 0], c: '#c08a58', c2: '#ffdca0', seg: 4, flat: true }); }); b.cyl(.35, .5, 3.4, { at: [-6.6, 1.6, -6], c: '#b07a50', c2: '#f0c890', seg: 4, flat: true }); }
      // near frame: tall things at both edges, never in front of the road
      if (kind === 'trees' || kind === 'mire') [[-9.3, -3.4, 2.7], [9.6, -3.2, 2.9], [-11.4, -1.6, 2.4], [11.9, -1.2, 2.5]].forEach(function (q, i) { bigTree(b, q[0], q[1], q[2], L, i); }); else if (kind === 'peaks') [[-9.4, -3.2, 3], [9.8, -3, 3.2], [-7.6, -4.8, 2.2]].forEach(function (q, i) { P.pine(b, q[0], 0, q[1], q[2], L.leaf, i, L.snow); }); else if (kind === 'cave' || kind === 'stars') [[-9.2, -3.4, 3], [9.6, -3.2, 3.4]].forEach(function (q, i) { crystal(b, q[0], 0, q[1], q[2], L, i + 50); }); else if (kind === 'dunes') cactus(b, 9, 0, -3.8, 2.2);
      if (kind === 'cave') for (i = 0; i < 34; i++) { x = -19 + i * 1.15; h = 2 + R() * 3.6; b.cone(.7 + R() * .6, h, { at: [x, 13.5 - h / 2 + Math.abs(x) * -.12, -7 - R() * 9], rot: [Math.PI, 0, 0], c: L.rock[1], c2: L.rock[0], seg: 6, flat: true }); }
    })));
    // slow clouds high over the backdrop (none inside a cave)
    if (kind !== 'cave') out.push(S.mesh(G.make(function (b) { for (var i = 0; i < 7; i++) { var x = -27 + i * 9 + R() * 4, y = 13 + R() * 7, s = 1.5 + R() * 1.4; [[0, 0, 1], [1.1, -.15, .72], [-1.1, -.12, .75], [.4, .4, .7], [2, -.3, .45], [-1.9, -.28, .5]].forEach(function (q) { b.ball(q[2] * s, { at: [x + q[0] * s, y + q[1] * s, -58], s: [1.25, .62, .6], c: L.fog, c2: P.mix(L.fog, night || L.stars ? '#8090c8' : '#ffffff', .75), m: [.95, 0, .1, 0], seg: 12 }); }); } }), { cast: false, receive: false }));
    world = { meshes: out, L: L, kind: kind, night: night }; mode = '';
  }
  function crystal(b, x, y, z, s, L, i) { b.gem(.5 * s, 2.2 * s, { at: [x, y + .7 * s, z], rot: [.1, i, .12], c: L.leaf[0], c2: L.leaf[1], m: [.1, 0, .32, 0], seg: 6 }); b.gem(.3 * s, 1.3 * s, { at: [x + .5 * s, y + .4 * s, z + .1], rot: [.1, i, -.4], c: L.leaf[0], c2: L.leaf[1], m: [.1, 0, .32, 0], seg: 5 }); b.gem(.26 * s, 1.1 * s, { at: [x - .45 * s, y + .3 * s, z + .2], rot: [.2, i, .45], c: L.leaf[0], c2: L.leaf[1], m: [.1, 0, .32, 0], seg: 5 }); }
  function cactus(b, x, y, z, s) { b.at(x, y, z, function () { b.cyl(.2, .22, 1.3, { at: [0, .6, 0], c: '#4a8a50', c2: '#8cc070', seg: 9, m: M.satin }); b.ball(.2, { at: [0, 1.25, 0], c: '#8cc070', m: M.satin, seg: 9 }); b.tube([[.15, .5, 0], [.5, .55, 0], [.55, 1, 0]], .11, { c: '#5a9a58', c2: '#8cc070' }); b.tube([[-.15, .75, 0], [-.45, .8, 0], [-.48, 1.15, 0]], .1, { c: '#5a9a58', c2: '#8cc070' }); b.ball(.1, { at: [0, 1.46, 0], c: '#ff7aa0', m: M.soft, seg: 7 }); }, 0, x, 0, s); }
  function puff(b, x, y, z, s, i) { [[0, 0, 0, .9], [.8, -.1, .1, .62], [-.8, -.1, .1, .65], [.3, .35, -.1, .6]].forEach(function (q) { b.ball(q[3] * s, { at: [x + q[0] * s, y + q[1] * s + .3 * s, z + q[2] * s], c: '#dce4f6', c2: '#ffffff', m: [.95, 0, .06, 0], seg: 12 }); }); }
  function tower(b, x, z, h, r, L) { b.cyl(r * .92, r, h, { at: [x, h / 2, z], c: L.rock[0], c2: L.rock[1], seg: 14 }); b.cyl(r * 1.14, r * .95, .7, { at: [x, h + .2, z], c: L.rock[1], seg: 14 }); P.range(8, function (i, a) { b.box(.36, .4, .36, { at: [x + Math.cos(a) * r, h + .7, z + Math.sin(a) * r], c: L.rock[1] }); }); b.cone(r * 1.02, r * 2.1, { at: [x, h + .7 + r, z], c: L.roof || '#8a4a58', c2: L.roof ? '#b8d0ff' : '#d88a7a', seg: 14 }); [.35, .6, .82].forEach(function (k) { b.box(r * .3, r * .5, .1, { at: [x, h * k, z + r * .97], c: '#ffd88a', m: M.glow }); }); }
  function mill(b, x, y, z, s) { b.at(x, y, z, function () { b.cyl(.7, 1.1, 3, { at: [0, 1.5, 0], c: '#d8c8a8', c2: '#fff4dc', seg: 10 }); b.cone(1, 1.1, { at: [0, 3.5, 0], c: '#a85a48', c2: '#e09a78', seg: 10 }); b.box(.5, .9, .1, { at: [0, .5, 1.05], c: '#7a5236' }); b.at(0, 3, 1, function () { P.range(4, function (i, a) { b.at(0, 0, 0, function () { b.box(.09, 2.3, .06, { at: [0, 1.15, 0], c: '#7a5a40' }); b.box(.55, 1.6, .04, { at: [.3, 1.4, 0], c: '#fff8e8' }); }, 0, 0, a + .4); }); b.ball(.16, { c: '#7a5a40', seg: 8 }); }); }, 0, -.35, 0, s); }
  function palm(b, x, y, z, s, L) { b.at(x, y, z, function () { b.tube([[0, -.1, 0], [.2, 1.2, 0], [.1, 2.4, 0], [.35, 3.3, 0]], .13, { c: '#9a7450', c2: '#c8a070', seg: 10 }); P.range(7, function (i, a) { b.at(.35, 3.3, 0, function () { b.tube([[0, 0, 0], [.7, .3, 0], [1.4, -.15, 0], [1.75, -.7, 0]], .1, { s: [1, 1, 2.2], c: L.leaf[0], c2: L.leaf[1], seg: 7, sides: 4 }); }, 0, a, 0); }); [0, 1, 2].forEach(function (i) { b.ball(.13, { at: [.35 + Math.cos(i * 2) * .16, 3.15, Math.sin(i * 2) * .16], c: '#7a4c2c', seg: 7 }); }); }, 0, x, 0, s); }
  function bigTree(b, x, z, s, L, i) { b.at(x, 0, z, function () { b.tube([[0, -.2, 0], [.05, .8, 0], [-.08, 1.8, 0], [.1, 3, 0]], .24, { c: '#4a3828', c2: '#7a5c40', seg: 9, sides: 8 }); P.range(5, function (q, a) { b.tube([[0, .25, 0], [Math.cos(a) * .3, .05, Math.sin(a) * .3], [Math.cos(a) * .62, -.05, Math.sin(a) * .62]], .09, { c: '#4a3828', seg: 4, sides: 5 }); }); [[0, 3.2, 0, .95], [.8, 2.8, .1, .66], [-.85, 2.9, 0, .7], [.2, 3.7, -.2, .7], [-.3, 2.7, .5, .55], [.5, 3.3, .5, .5]].forEach(function (q) { b.ball(q[3], { at: [q[0], q[1], q[2]], c: L.leaf[0], c2: L.leaf[1], m: [.88, 0, 0, .2], jit: .2, seg: 11, flat: true }); }); }, 0, i, 0, s * .62); }
  function light(L, night) { var d = L.dim || 1; S.light({ sky: L.sky, fog: [L.fog, 30, 95], back: null, sunColor: L.sun, sunPower: 2.35 * d, sunDir: [-.5, .6, .5], hemi: .62 * d, rim: L.sky[1], exposure: 1, envPower: .75 * d, shadow: 10 }); S.aim(G.V(0, 0, 0), 10.5); S.haze(view.d + 9, view.d + 80); var k = L.sky.join() + !!L.stars + L.moon, x; for (x in domes) domes[x].visible = false; (domes[k] || (domes[k] = G.dome(S, { top: L.sky[0], mid: L.sky[1], low: L.fog, moon: L.stars ? [.2, .17, -1] : [.17, .15, -1], moonColor: L.stars ? '#e8f0ff' : '#fff0c0', moonSize: L.moon === 0 ? .0001 : .036, stars: L.stars ? 1 : 0 }))).visible = true; }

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
    var Q = S.quads, t = S.time, i, k = world.kind, fr = function (v) { return v - Math.floor(v); };
    if (!calm) { var fire = k === 'mire' || world.night || k === 'trees'; for (i = 0; i < (fire ? 26 : 12); i++) Q.glow(fr(i * .618) * 20 - 10 + Math.sin(t * .5 + i) * .6, .4 + fr(i * .37) * 2.6 + Math.sin(t * .8 + i) * .2, -4 + fr(i * .77) * 7, fire ? .09 : .05, fire ? '#dcff8a' : '#fff4d0', (fire ? .9 : .4) * Math.max(0, Math.sin(t * 1.5 + i * 2.1)));
      if (k === 'peaks' || season === 'snow') for (i = 0; i < 50; i++) { var u = fr(t * .06 + i * .27); Q.glow(fr(i * .618) * 24 - 12 + Math.sin(t + i) * .4, 9 * (1 - u), 4 - fr(i * .37) * 12, .07, '#ffffff', .85); } if (season === 'petal' || season === 'leaf') for (i = 0; i < 22; i++) { u = fr(t * .07 + i * .27); Q.face(4, fr(i * .618) * 24 - 12 + Math.sin(t + i) * .8, 8 * (1 - u), 4 - fr(i * .37) * 10, .11, season === 'petal' ? '#ffc0d4' : '#f09040', .9, .1, 0, .06, t * 2 + i); } }
    return S.end(Math.min(.1, dt));
  };

  // ------------------------------------------------------------ a figure on another canvas: cards, banners, ceremonies
  A.picture = function (g, key, mesh, o) {
    if (!A.on || !S.frames) return false; var p = o.pose || {}, w = o.calm || p.walk == null ? '' : Math.round(p.walk / TAU * 12) % 12, s = o.calm ? 0 : Math.round((p.swing || 0) * 4) / 4, id = key + ':' + w + ':' + s, im = pics[id];
    if (!im) {
      var r = rig(key, mesh), list = Object.keys(r.geo).map(function (part) { return { geo: r.geo[part], mat: joints(r, part, { yaw: o.yaw, calm: o.calm, time: 0, pose: { walk: w === '' ? null : w / 12 * TAU, swing: s } }, new G.T.Matrix4()).clone() }; });
      im = S.icon(list, Math.min(S.canvas.width, S.canvas.height, 300), { half: 38, mid: 30, ry: 0, tilt: .1, light: 1.2 }); if (!im) return false; if (++picN > 140) { pics = {}; picN = 0; } pics[id] = im;
    }
    g.drawImage(im, -38, -68, 76, 76); return true;
  };

  // ------------------------------------------------------------ title: the company around the fire
  var camp = null;
  function buildCamp() {
    camp = new G.T.Group(); S.scene.add(camp); var R = G.rng(71), add = function (g, o) { return S.mesh(g, Object.assign({ parent: camp }, o)); }, gg = new G.T.PlaneGeometry(80, 70, 60, 60), leaf = ['#1f4a44', '#4c8468'], hill = function (x, z) { var d = Math.max(0, -z - 3.4); return Math.min(3.4, d * .14) * (.7 + .3 * P.wave(x * .3, z * .3)); }; gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -22);
    var gr = G.make(function (b) { b.add(gg, { c: '#fff', m: [.95, 0, 0, 0], warp: function (v) { v.y = hill(v.x, v.z) + P.wave(v.x, v.z) * .02; } }); }), a = new G.T.Color('#3a5c48'), d = new G.T.Color('#8a6a4a'); P.paint(gr, function (x, z, c) { c.copy(a).lerp(d, Math.max(0, Math.min(1, 1.5 - Math.hypot(x * .8, z - .8) / 3 + P.wave(x, z) * .25))); }); add(gr, { cast: false });
    add(G.make(function (b) {
      var tent = function (x, z, s, ry, c, c2) { b.at(x, 0, z, function () { [-1, 1].forEach(function (k) { b.box(1.75, .06, 2.2, { at: [k * .52, .78, 0], rot: [0, 0, -k * 1.0], c: c, c2: c2, r: .02 }); }); b.cyl(.05, .05, 2.5, { at: [0, 1.52, 0], rot: [Math.PI / 2, 0, 0], c: '#6a4a30', seg: 6 }); b.plate([[-.85, .02], [.85, .02], [0, 1.45]], .04, { at: [0, 0, 1.0], c: '#ffcf8a', m: [.7, 0, .28, 0] }); b.plate([[-.2, .02], [.2, .02], [0, .95]], .05, { at: [0, 0, 1.03], c: '#5a3a28' }); }, 0, ry, 0, s); };
      tent(-5.0, -2.2, 1.35, .5, '#b06a48', '#f0b078'); tent(5.2, -2.6, 1.25, -.5, '#3f6a80', '#8ab8c0');
      for (var i = 0; i < 120; i++) { var x = (R() * 2 - 1) * 24, z = -4 - R() * 26, t = R(); if (Math.abs(x) < 3.2 && z > -7) continue; t < .75 ? P.pine(b, x, hill(x, z) - .1, z, 1.5 + R() * 1.2, leaf, t * 30) : P.tree(b, x, hill(x, z) - .1, z, 1.6 + R(), leaf, t * 30); }
      [[-8, .4, 2.6], [8.2, .2, 2.8]].forEach(function (q, i) { P.pine(b, q[0], 0, q[1], q[2], leaf, i); }); P.log(b, -2.5, .2, 1.9, 1.7, .24, .5); P.log(b, 2.6, .2, 1.8, 1.7, .24, -.5); [[3.9, 1.4], [-4, 2.6], [1.4, 3.3], [-1.6, 3.5]].forEach(function (q, i) { P.shroom(b, q[0], 0, q[1], 1 + i % 2 * .5, i % 2 ? '#e8607a' : '#f0a050'); b.rock(.2, { at: [q[0] + .4, .05, q[1]], c: '#5c6468', c2: '#a0a8a0', seed: i }); });
      for (i = 0; i < 90; i++) { x = (R() * 2 - 1) * 8; z = 4 - R() * 7; if (Math.hypot(x, z - .8) < 2.6) continue; R() < .75 ? P.tuft(b, x, 0, z, 1.6, '#5f9a68', x) : P.flower(b, x, 0, z, 1.2, ['#ff9ab8', '#ffe08a', '#ffffff'][i % 3]); }
    })); add(G.make(function (b) { P.hearth(b, .95); }));
    pool('flame', 24, P.flame, { shadow: false });
  }
  A.title = function (cv, dt, ids, heroOn, calm) {
    if (!camp) buildCamp(); tick++; camp.visible = true; if (world) world.meshes.forEach(function (m) { m.visible = false; }); under(cv, 320, 200, 0, 200);
    if (mode !== 'camp') { mode = 'camp'; light({ sky: ['#0b1434', '#4a6a90', '#2a4444'], fog: '#2f4c66', sun: '#a8c0ff', stars: 1, dim: .62 }); S.haze(view.d + 6, view.d + 46); lamp.distance = 16; }
    S.begin(Math.min(.1, dt)); var t = calm ? .8 : S.time, v = ground(160, 171), f = pool('flame', 24), Q = S.quads, x = v.x, z = v.z, c = ['#ff7a2a', '#ffb43c', '#fff0a0'], i;
    if (camp.children[2]) camp.children[2].position.set(x, 0, z);
    [[-.38, -.2, 1.1, .3], [.4, -.18, 1.0, -.3], [0, -.3, 1.6, .05]].forEach(function (q, i) { f.put(x + q[0], .2, z + q[1], i, 1, { sx: .8, sy: q[2] * (1 + Math.sin(t * (7 + i) + i * 2) * .12), sz: .8, rz: q[3], color: c[0] }); }); f.put(x, .2, z, 0, 1, { sx: 1.25, sy: 1.75 * (1 + Math.sin(t * 6) * .06), sz: 1.1, color: c[0] }); f.put(x, .22, z + .2, 0, 1, { sx: .9, sy: 1.2 * (1 - Math.sin(t * 7) * .07), sz: .9, color: c[1] }); f.put(x, .24, z + .38, 0, 1, { sx: .56, sy: .72, sz: .6, color: c[2] });
    Q.glow(x, 1, z - .3, 2.8, '#ff8a3a', .4); Q.flat(0, x, .04, z, 6, '#ff8a3a', .22); lamp.position.set(x, 1.7, z + .7); lamp.intensity = 46 * (calm ? 1 : 1 + .06 * Math.sin(t * 7.3) + .04 * Math.sin(t * 13));
    if (!calm) for (i = 0; i < 18; i++) { var u = (t * (.2 + i % 4 * .05) + i * .37) % 1; Q.glow(x + Math.sin(i * 2.4 + t) * (.2 + u * .8), 1.2 + u * 3.6, z, .06 * (1 - u) + .02, i % 3 ? '#ffb43c' : '#fff0a0', 1 - u); }
    heroOn(); return S.end(Math.min(.1, dt));
  };
  root.IA3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
