/* 내가 모닥불 3D — the clearing as a real 3D scene. render.js keeps the show running (events, timing, words); when WebGL is there it
 * hands the picture over to this file. 20 field px = 1 unit, the campfire stands at 0,0. Rules, saves and replays never see it. */
(function (root) {
  'use strict';
  var doc = root.document, MD = root.EK3M, P = root.G3P, G, S = null, M, TAU = Math.PI * 2, U = 1 / 20;
  var A = { on: false, stage: null }, pools = {}, geos = {}, world = null, worldKey = '', mode = '', fire = null, icons = {}, home = {}, fitKey = '', dome = null, view = null;
  function geo(k, f) { return geos[k] || (geos[k] = G.make(f)); }
  function pool(k, max, f, o) { return pools[k] || (pools[k] = S.pool(geo(k, f), max, o)); }
  function foe(t) { return pool('E' + t, 260, MD.E[t] || MD.E.slime); }
  function part(k, max, o) { return pool('p' + k, max || 60, MD.parts[k], o); }
  function flames() { return pool('flame', 40, P.flame, { shadow: false }); }
  function mirror(k) { return function (b) { b.at(0, 0, 0, MD.E[k], 0, 0, 0, [-1, 1, 1]); }; }

  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; M = G.M; P.use(); MD.use(); var p = MD.PAL[0];
    S = A.stage = new G.Stage({ fov: 15, quads: 2200, shadow: 11, sky: p.sky, grain: 1.2, onLost: function () { A.on = false; S.canvas.remove(); S.at = ''; art(false); } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; mode = ''; });
    fire = S.point('#ff9a4a', 60, 17, 0, 2, .4);
    ['rat', 'slime', 'bat'].forEach(foe); flames(); hearth(); part('face', 2, { shadow: false }); wings(); part('gem', 160, { shadow: false }); build(1, false); S.size(64, 64); S.cam(G.V(0, 8, 9), G.V(0, 0, 0), true);
    S.warm().then(function () { A.on = true; if (A.ready) A.ready(); var t = doc.getElementById('title'); if (t) P.watch(t, title, 36); });
  });
  function hearth() { return pool('hearth', 2, function (b) { P.hearth(b, 1.15); }); }
  function wings() { return [pool('wR', 160, MD.E.batWing), pool('wL', 160, mirror('batWing'))]; }

  // ------------------------------------------------------------ the clearing of a chapter
  function build(n, turned) {
    n = ((n - 1) % 5 + 5) % 5; var key = n + ':' + turned; if (key === worldKey) return; worldKey = key; if (world) world.meshes.forEach(function (m) { S.drop(m); });
    var p = MD.PAL[n], hw = turned ? 18 : 10, hh = turned ? 10 : 18, R = G.rng(n * 977 + 5), out = [], gg = new G.T.PlaneGeometry(110, 110, 100, 100), fx = turned ? [0, 0] : [0, 0];
    gg.rotateX(-Math.PI / 2);
    var edge = function (x, z) { return Math.max(Math.abs(x) - hw, Math.abs(z) - hh); };
    var hill = function (x, z) { var d = edge(x, z); return d < .8 ? 0 : Math.min(5, Math.pow((d - .8) * .2, 1.6)) * (z > hh ? .25 : 1); };
    var ground = G.make(function (b) { b.add(gg, { c: '#ffffff', m: [.95, 0, 0, 0], warp: function (v) { v.y = hill(v.x, v.z); } }); }), c0 = new G.T.Color(p.g[0]), c1 = new G.T.Color(p.g[1]), c2 = new G.T.Color(p.g[2]);
    P.paint(ground, function (x, z, c) {
      var d = Math.hypot(x, z), w = P.wave(x * .55, z * .55), trail = Math.exp(-Math.pow(Math.sin(Math.atan2(z, x) * 2 + .5 + d * .09) * d * .55, 2)) * .5 * (n === 3 ? .5 : 1), dirt = Math.max(0, Math.min(1, (3.9 + w * .9 - d) / 1.6)), e = Math.max(0, Math.min(1, edge(x, z) / 7));
      c.copy(c0).lerp(c1, Math.max(0, Math.min(1, .5 + w * .7))).lerp(c2, Math.max(dirt * .85, trail)); c.multiplyScalar((.84 + P.fbm(x * .9 + 40, z * .9 + 40) * .36) * (1 - e * .4));
    });
    out.push(S.mesh(ground, { cast: false }));
    // a carpet of grass, thin where feet walk; low, so nobody can hide in it
    var gl = []; for (var q0 = 0; q0 < 2600; q0++) { var gx = (R() * 2 - 1) * (hw + 3), gz = (R() * 2 - 1) * (hh + 3), gd = Math.hypot(gx, gz), thick = P.fbm(gx * .45 + 20, gz * .45 + 20), tr = Math.pow(Math.sin(Math.atan2(gz, gx) * 2 + .5 + gd * .09) * gd * .55, 2); if (gd < 3.3 || tr < .5 || thick < (n === 4 ? .56 : .36)) continue; gl.push([gx, hill(gx, gz) - .02, gz, .16 + thick * .2]); }
    out.push(S.mesh(G.make(function (b) { P.meadow(b, gl, p.g[0], n === 3 ? '#f4fbff' : P.mix(p.tuft, '#fff0a0', .22)); }), { cast: false }));
    // small things in the clearing: nothing that could be taken for a foe or hide one
    out.push(S.mesh(G.make(function (b) {
      var a0; for (var i = 0; i < 620; i++) {
        var x = (R() * 2 - 1) * (hw + 2), z = (R() * 2 - 1) * (hh + 2), d = Math.hypot(x, z), t = R(), y = hill(x, z); if (d < 3.4 || P.wave(x * .55, z * .55) < -.15 && t > .3) continue;
        if (t < .72) P.tuft(b, x, y, z, 1.5 + R() * 1.7, p.tuft, t * 60, n === 3 ? '#ffffff' : p.g[1]); else if (t < .82) b.rock(.09 + R() * .1, { at: [x, y + .03, z], s: [1.3, .6, 1], c: p.rock[0], c2: p.rock[1], seed: i });
        else if (n === 4) { if (t < .88) b.rock(.1, { at: [x, y, z], s: [1.6, .35, 1], c: '#ff6a2a', m: M.glow, seed: i }); }
        else if (n === 3) { if (t < .88) b.gem(.07, .24, { at: [x, y + .06, z], rot: [.2, t * 9, .2], c: '#8fcfff', c2: '#ffffff', m: [.1, 0, .25, 0], seg: 5 }); }
        else if (t < .92) P.flower(b, x, y, z, 1.3, ['#ff9ab8', '#ffe08a', '#c8a8ff', '#ffffff', '#9fe0ff'][i % 5]); else if (t < .95) P.shroom(b, x, y, z, .9, n === 1 ? '#4fd0c0' : '#e8607a');
      }
      for (i = 0; i < 7; i++) { a0 = R() * TAU; x = Math.cos(a0) * (hw - 1.4); z = Math.sin(a0) * (hh - 1.6); if (Math.hypot(x, z) < 5) continue; R() < .5 ? P.log(b, x, .16, z, 1.5 + R(), .2, R() * 6, n === 3 ? '#6a6a78' : '#5a3a26') : P.range(4, function (q, a) { b.rock(.26 - q * .04, { at: [x + Math.cos(a) * .36, .05, z + Math.sin(a) * .3], s: [1.2, .8, 1], c: p.rock[0], c2: p.rock[1], seed: i * 9 + q }); }); }
      // the fireplace: a worn ring of flags laid in the earth, and outside it a wider one that the grass has half taken back
      P.range(17, function (i, a) { b.box(.86, .12, .62, { at: [Math.cos(a) * 2.75, -.015, Math.sin(a) * 2.75], rot: [0, -a + Math.PI / 2 + (i % 3 - 1) * .05, 0], c: P.shade(p.rock[0], .9), c2: P.mix(P.shade(p.rock[1], .5), p.g[2], .5), r: .05, m: M.clay, jit: .1 }); });
      P.range(26, function (i, a) { if (i % 5 === 2) return; b.box(.8 - i % 3 * .1, .09, .56, { at: [Math.cos(a) * 3.72, -.015, Math.sin(a) * 3.72], rot: [0, -a + Math.PI / 2 + (i % 4 - 1.5) * .07, 0], c: P.shade(p.rock[0], .75), c2: P.mix(P.shade(p.rock[1], .6), p.g[1], .5), r: .04, m: M.clay, jit: .14 }); });
      // old mossy stones at the four corners
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q, i) { var x = q[0] * (hw - .5), z = q[1] * (hh - 1.1); P.stone(b, x, 0, z, .62, { rock: p.rock }, i * 13 + n, 2.1, n < 3 ? p.tuft : null); P.range(4, function (j, a) { P.stone(b, x + Math.cos(a) * .8, 0, z + Math.sin(a) * .7, .2, { rock: p.rock }, i * 5 + j, .8); }); });
      P.range(22, function (i, a) { var r = 2.0 + (i % 3) * .24; b.rock(.13 + (i % 4) * .03, { at: [Math.cos(a) * r, .02, Math.sin(a) * r], s: [1.5, .5, 1.1], c: p.rock[0], c2: p.rock[1], seed: i }); });
    }), { cast: false }));
    // the wood around it
    out.push(S.mesh(G.make(function (b) {
      for (var i = 0; i < 520; i++) {
        var a = R() * TAU, q = R(), x = Math.cos(a) * (hw + 1 + q * q * 17) * 1.12, z = Math.sin(a) * (hh + 1 + q * q * 17) * 1.12, d = edge(x, z), t = R(), y = hill(x, z) - .08; if (d < .75 || d > 8 && i % 5 < 3) continue;
        if (z > hh - 1 && Math.abs(x) < hw + 6) { if (d < 1.2) continue; t < .5 ? b.rock(.3 + t * .7, { at: [x, y + .1, z], c: p.rock[0], c2: p.rock[1], seed: i }) : P.tuft(b, x, y, z, 2.6, p.tuft, t * 9); continue; }
        var s = 1.35 + R() * .9;
        if (n === 4) t < .62 ? P.dead(b, x, y, z, s, t * 20) : b.rock(.5 + R() * .7, { at: [x, y + .2, z], s: [1, 1.5, 1], c: p.rock[0], c2: p.rock[1], seed: i });
        else if (n === 2 && t < .2) { var h = 1 + R() * 2.2; b.cyl(.34, .4, h, { at: [x, y + h / 2, z], rot: [(R() - .5) * .3, 0, (R() - .5) * .3], c: '#7a80a4', c2: '#c8cee8', seg: 10, flat: true }); b.box(1, .22, 1, { at: [x, y + .1, z], c: '#8a90b4' }); }
        else if (n === 1 && t < .3) { P.shroom(b, x, y, z, 2.6 + R() * 2.4, t < .15 ? '#4fd0c0' : '#7a9cf0'); }
        else if (t < .7) { if (d > 6) P.pine(b, x, y, z, s, p.leaf, t * 40, p.snow); else P.fir(b, x, y, z, s * .6, { leaf: p.leaf }, i, d < 2.6 ? 1 : 0, p.snow); } else if (t < .9 && n !== 3) { if (d > 6) P.tree(b, x, y, z, s, p.leaf, t * 30); else P.oak(b, x, y, z, s * .5, { leaf: p.leaf }, i, d < 2.6 ? 1 : 0); } else b.rock(.6 + R() * .5, { at: [x, y + .2, z], c: p.rock[0], c2: p.rock[1], seed: i });
      }
    })));
    if (n === 1) { var wet = G.make(function (b) { [[-.62, -.5, 2.6], [.66, .42, 2.9], [.55, -.72, 1.9], [-.6, .7, 2.1]].forEach(function (q) { b.cyl(q[2], q[2], .02, { at: [q[0] * hw, .035, q[1] * hh], s: [1, 1, .72], seg: 26 }); }); }); out.push(G.water(S, wet, { deep: '#123f48', light: '#4a9a94', scale: .1, alpha: .85 })); }
    world = { meshes: out, p: p, n: n, hw: hw, hh: hh }; fitKey = ''; if (mode === 'play') light();
  }
  function light() { var p = world.p; S.light({ sky: p.sky.map(function (c) { return P.mix(c, '#74787c', .58); }), fog: [p.fog, 60, 110], back: null, sunColor: p.sun, sunPower: 1.45, sunDir: [-.6, .7, .25], hemi: .46, rim: p.rim, exposure: 1.12, envPower: .34, shadow: 11 }); S.aim(G.V(0, 0, 0), 12.5); S.haze((A.far || 60) + 8, (A.far || 60) + 44); }
  function setMode(m) { if (mode === m) return; mode = m; if (dome) dome.visible = m === 'title'; S.rig.set = false; fitKey = ''; S.parts.length = 0; home = {}; S.camera.fov = m === 'title' ? 27 : 14; if (m === 'play') light(); }

  // ------------------------------------------------------------ the campfire that is you
  function drawFire(o) {
    var t = o.t, k = o.k, c = o.c, Q = S.quads, f = flames(), g = o.g, x = o.x || 0, z = o.z || 0, s = o.s || 1, w = (.95 + .32 * g) * (.8 + .3 * o.hp) * s, h = 1.95 * k * s, y = .28, bob = o.calm ? 0 : Math.sin(t * 6.2) * .05 + Math.sin(t * 11) * .025;
    hearth().put(x, 0, z, .2, (1 + .16 * g) * (1 + (s - 1) * .7));
    // seen from high above, the spirit leans back so that it looks up at you: its face sits on the flame, not down between the stones
    var lean = o.up ? .62 : 0, cl = Math.cos(lean), sl = Math.sin(lean), put = function (px, py, pz, i, q) { if (lean) q.rx = -lean; f.put(x + px, y + py * cl + pz * sl, z + pz * cl - py * sl, i, 1, q); };
    // tongues at the back, body, inner light, heart: a small spirit, not a real fire
    [[-.5, -.18, .62, .3], [.52, -.16, .58, -.3], [-.2, -.4, .72, .12], [.25, -.42, .8, -.14]].forEach(function (q, i) { var u = o.calm ? 1 : 1 + Math.sin(t * (7 + i) + i * 2) * .14; put(q[0] * w, 0, q[1] * w, i, { sx: w * .68, sy: h * q[2] * u, sz: w * .68, rz: q[3], color: c[0] }); });
    put(0, 0, 0, 0, { sx: w * 1.32, sy: h * (1 + bob), sz: w * 1.15, color: c[0], flash: o.flash }); // a grown fire is nearly white at its heart, and with the bloom the face on it was lost: what lies behind the face keeps more of the outer colour
    put(0, .02, .22 * w, 0, { sx: w * 1.0, sy: h * .72 * (1 - bob), sz: w, color: o.pale ? P.mix(c[1], c[0], .55) : c[1], glow: o.pale ? 0 : .15, flash: o.flash }); put(0, .04, .42 * w, 0, { sx: w * .72, sy: h * .47 * (1 + bob * 1.6), sz: w * .8, color: o.pale ? P.mix(c[2], c[0], .65) : c[2], glow: o.pale ? 0 : .2 });
    var fs = w * 1.25; part(!o.calm && Math.floor(t * 10) % 37 === 0 ? 'blink' : 'face', 2, { shadow: false }).put(x, y + (h * .235 + .02) * cl + .84 * w * sl, z + .84 * w * cl - (h * .235 + .02) * sl, 0, o.up ? fs * 1.3 : fs, { rx: -.28 - lean });
    Q.glow(x, y + h * .4, z - .6, 2.4 * w, c[0], .3); Q.flat(0, x, .06, z, 4.2 + 2 * g + 2.2 * o.hp, c[0], .14 * (.5 + .5 * o.hp)); Q.flat(0, x, .05, z, 7.5 + 3 * o.hp, c[1], .1 * (.4 + .6 * o.hp));
    if (!o.calm) for (var i = 0; i < 9 + 8 * g; i++) { var u = (t * (.28 + i % 4 * .07) + i * .37) % 1, a = i * 2.4 + t * .4; Q.glow(x + Math.cos(a) * (.25 + u * .7) * w, y + .7 * h + u * 2.6, z + Math.sin(a) * .4 * w, .085 * (1 - u) + .025, i % 3 ? c[1] : c[2], (1 - u) * .95); }
    var fl = o.calm ? 1 : 1 + .06 * Math.sin(t * 7.3) + .04 * Math.sin(t * 13.1); fire.color.set(P.mix(c[0], c[1], .8)); fire.position.set(x, 5.4 + .3 * k, z + .9); fire.intensity = (84 + 92 * o.hp) * (.8 + .3 * g) * fl; fire.distance = 27 + 5 * g;
  }

  // ------------------------------------------------------------ foes
  function drawFoe(e, x, z, o) {
    var t = o.t, r = o.r, y = 0, fly = e.t === 'bat' || e.t === 'crow' || e.t === 'wisp', pose = o.pose, frz = e.frz > 0, ph = o.calm ? 1 : t + (e.id || 0) * 1.3, ry = Math.atan2(-x, -z), Q = S.quads, h = foe(e.t);
    if (fly) y = r * (e.t === 'wisp' ? .95 : 1.35) + (frz || o.calm ? 0 : Math.sin(ph * 3) * .09); if (e.air) y += 1.6 + (e.boss ? .6 : 0);
    var hop = pose.lift * U * 2.2, sw = 1 + (o.wind || 0) * .22, op = { sx: pose.sx * sw, sy: pose.sy * sw, sz: pose.sx * sw, rx: pose.lean * 1.6, rz: pose.step * .09, flash: Math.min(.55, (e.flash || 0) * .12), frost: frz ? .9 : e.slow > 0 ? .35 : 0, glow: o.wind ? .2 * o.wind : 0, alpha: o.alpha };
    h.put(x, y + hop, z, ry, r, op);
    if (e.t === 'bat') { var f = frz ? .1 : Math.sin(ph * 18) * .62; var w = wings(); w[0].put(x, y, z, ry, r, { rz: f, flash: op.flash, frost: op.frost, alpha: o.alpha }); w[1].put(x, y, z, ry, r, { rz: -f, flash: op.flash, frost: op.frost, alpha: o.alpha }); }
    if (e.t === 'crow') { f = frz ? .1 : Math.sin(ph * 6) * .5; pool('cR', 6, MD.E.crowWing).put(x, y + .15 * r, z, ry, r, { rz: f, flash: op.flash, frost: op.frost }); pool('cL', 6, mirror('crowWing')).put(x, y + .15 * r, z, ry, r, { rz: -f, flash: op.flash, frost: op.frost }); }
    if (e.t === 'wisp') Q.glow(x, y + .3 * r, z, r * 2.3, '#4fc0ff', .55); if (e.t === 'witch' && !frz) for (var i = 0; i < 4; i++) { var a = t * 2 + i * TAU / 4; Q.face(6, x + Math.cos(a) * r * 1.4, r * 1.1 + Math.sin(a * 2) * .2, z + Math.sin(a) * r * 1.4, .28, '#e0f4ff', .9); }
    if (e.t === 'drake') Q.glow(x, r * .9, z, r * 1.9, '#ff7a3a', .25); if (e.t === 'guard') Q.glow(x + Math.sin(ry) * r * .6, r * 1.1, z + Math.cos(ry) * r * .6, r * .9, '#6fb0ff', .4 + .2 * Math.sin(t * 3));
    // the shadow falls away from the fire
    var an = Math.atan2(z, x); Q.flat(7, x + Math.cos(an) * r * .6, .03, z + Math.sin(an) * r * .6, r * (fly ? 1.1 : 1.7), '#000000', fly ? .36 : .42, .1, 0, r * .85, an);
    if (frz) part('ice', 60).put(x, y, z, e.id || 0, r, { alpha: .5 });
    return y + hop;
  }
  function wall(x, z, r, c, a, q) { S.quads.flat(1, x, .07, z, r, c, a, Math.min(.5, .14 / r)); }

  // ------------------------------------------------------------ one play frame
  A.fit = function (V) {   // V: canvas, cw, ch, dpr, insT, insB, turned
    var host = V.canvas.parentNode; setMode('play'); build(V.stageN || 1, V.turned); if (P.under(S, host) === 2) fitKey = ''; S.canvas.style.width = V.cw + 'px'; S.canvas.style.height = V.ch + 'px'; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; V.canvas.style.position = 'relative';
    var key = [V.cw, V.ch, V.insT, V.insB, V.turned, worldKey].join(); if (key === fitKey) return; fitKey = key; var w = world.hw, h = world.hh;
    A.far = S.frame([[-w, 0, -h], [w, 0, -h], [-w, 0, h], [w, 0, h]].map(function (p) { return G.V(p[0], p[1], p[2]); }), V.turned ? [0, .8, .6] : [0, .87, .5], { l: 0, r: 0, t: V.insT + 10, b: V.insB + 4 }, true); S.rig.ease = 60; S.haze(A.far + 8, A.far + 44);
  };
  A.point = function (x, y, h) { return S.project((x - view.FX) * U, h || 0, (y - view.FY) * U); };
  A.puff = function (x, y, c, n, sp) { if (view) S.burst((x - view.FX) * U, .45, (y - view.FY) * U, Math.min(26, Math.ceil(n * .9)), c, sp * .07, .085, .5, { floor: .03 }); };
  A.frame = function (V) {
    view = V; var st = V.st, t = V.calm ? .83 : V.now / 1000, dt = V.dtf / 60, Q, i, X = function (x) { return (x - V.FX) * U; }, Z = function (y) { return (y - V.FY) * U; }, al = V.alpha, L = function (a, b) { return a + (b - a) * al; };
    A.fit(V); S.begin(dt); Q = S.quads; var hpF = Math.max(0, Math.min(1, st.hp / (st.maxHp || 1))), g = V.grow, hot = Math.min(1, ((st.hot || 1) - 1) / 2), c = V.evo ? [V.evo.c, '#ffffff', '#ffffff'] : V.fireCol, k = (.78 + .37 * hpF) * (1 + .4 * g) * (1 + .3 * hot);
    // held upright a phone shows the whole clearing from far above: the fire and its visitors are drawn larger there, their reach is not
    var near = V.ch > V.cw && V.cw <= 534 ? 1 : 0;
    // you are the fire: it is the one big figure on the field, and its face looks up at the player
    drawFire({ s: near ? 1.72 : 1.3, up: 1, pale: V.pale || !!V.evo, t: t, k: V.evo ? k * 1.25 : k, c: c, hp: hpF, g: g, calm: V.calm, flash: V.hurtT > 0 ? .25 * V.hurtT / 10 : 0 });
    if (hot > 0) Q.glow(0, 1.2, 0, 2.4 + 2.6 * hot, '#ff8a3a', .25 + .25 * hot); if (V.reviveT > 0) Q.glow(0, 1, 0, 3.4, '#ffe08a', .7 * V.reviveT / 60);
    for (i = 0; i < V.rounds; i++) Q.flat(1, 0, .1, 0, 2 + .4 * g + i * .42 + (V.calm ? 0 : Math.sin(t * 2 + i) * .06), V.TIER[(i * 3) % 7 + 1][0], .75, .05);
    if (V.tierT > 0) { var tq = 1 - V.tierT / 40; Q.flat(1, 0, .12, 0, 1.6 + 6.4 * tq, V.tierC, 1 - tq, .12); }
    var evs = Object.keys(st.evo || {}); evs.forEach(function (id, q) { var a = t * .9 + q * TAU / evs.length, r = 1.75 + .35 * g, col = V.EVO[id] || '#ffffff'; Q.glow(Math.cos(a) * r, 1.15 + Math.sin(a * 2) * .2, Math.sin(a) * r, .34, col, 1); Q.glow(Math.cos(a) * r, 1.15 + Math.sin(a * 2) * .2, Math.sin(a) * r, .12, '#ffffff', 1); }); if (evs.length) Q.flat(1, 0, .09, 0, 1.75 + .35 * g, V.EVO[evs[evs.length - 1]] || '#fff1a0', .5, .035);
    if (st.inv > 0 && (V.calm || Math.floor(t * 10) % 2)) Q.flat(1, 0, .1, 0, 1.6 + .4 * g, '#ffe696', .8, .06);
    // reach of the burst, frost ring
    var bready = st.phase === 'fight' && st.flareCd <= 0; Q.flat(2, 0, .05, 0, V.burst * U, '#ffaa5a', bready ? .55 : .2, .018); if (st.aura) { Q.flat(4, 0, .04, 0, st.aura * U, '#aadcff', .08, .1, .6); Q.flat(2, 0, .05, 0, st.aura * U, '#bee6ff', .7, .022); }
    st.patches.forEach(function (p) { var a = Math.min(1, p.life / 20), rime = !!st.syn.rime, r = p.r * U; Q.flat(4, X(p.x), .035, Z(p.y), r, rime ? '#96cdf5' : '#6e8c3c', .4 * a, .1, .1); if (rime) Q.flat(2, X(p.x), .045, Z(p.y), r, '#e1f5ff', .8 * a, .05); part(rime ? 'rime' : 'thorns', 70).put(X(p.x), 0, Z(p.y), p.x, r, { alpha: a, sy: Math.min(1.2, .9 / r) * a }); });
    // what is about to land, on the ground first
    st.warns.forEach(function (w) {
      var q = Math.min(1, w.t / w.T), x = X(w.x), z = Z(w.y), r = w.r * U, ice = w.c === 'ice', wc = ice ? '#8fdcff' : '#ff5a4a';
      // past the edge of the clearing the ground rises: the mark is lifted over it, straight toward the eye, so it stays where it was and is never sliced
      var line = w.k === 'line', over = Math.max(Math.abs(x) - world.hw, Math.abs(z) - world.hh, line ? Math.abs(X(w.x2)) - world.hw : -99, line ? Math.abs(Z(w.y2)) - world.hh : -99) + r - .8, up = over > 0 ? Math.min(1.1, Math.pow(over * .2, 1.6)) : 0, toEye = up * (V.turned ? .75 : .575); z += toEye;
      if (w.k === 'spawn') { Q.flat(1, x, up + .06, z, r * (.5 + .5 * q), '#cfc4ff', .25 + .5 * q, .12); Q.flat(0, x, up + .05, z, r * 1.5, '#8a6aff', .4 * q); return; }
      if (w.k === 'circle') {
        var leap = !!(w.e && w.e.lp); Q.flat(4, x, up + .05, z, r, wc, .16 + .14 * q, .1, .25); Q.flat(4, x, up + .055, z, r * q, wc, .28 + .16 * q, .1, .25); Q.flat(1, x, up + .06, z, r * 1.02, wc, .75 + .25 * q, Math.min(.3, .1 / r));
        if (leap) { Q.flat(1, x, up + .065, z, r * 1.1, '#10151f', .9, .14, 0); Q.flat(1, x, up + .07, z, r * 1.08, '#fff1c7', 1, .07, .2); Q.flat(V.ready ? 1 : 2, x, up + .07, z, r * (1 - .72 * q), '#fff1c7', 1, V.ready ? .09 : .06, .2); for (var j = 0; j < Math.ceil((1 - q) * 8); j++) { var a = j * TAU / 8 - Math.PI / 2; Q.beam(x + Math.cos(a) * (r + .3), up + .08, z + Math.sin(a) * (r + .3), x + Math.cos(a) * (r + .62), up + .08, z + Math.sin(a) * (r + .62), .07, '#fff1c7', 1, 1); } }
      } else if (w.k === 'line') {
        var x2 = X(w.x2), z2 = Z(w.y2) + toEye, dx = x2 - x, dz = z2 - z, D = Math.hypot(dx, dz) || 1, an = Math.atan2(dz, dx), nx = -dz / D * r, nz = dx / D * r;
        Q.raw(x + dx / 2, up + .05, z + dz / 2, dx / 2, 0, dz / 2, nx, 0, nz, wc, .18 + .1 * q, 12, 0, .25); Q.raw(x + dx / 2 * q, up + .055, z + dz / 2 * q, dx / 2 * q, 0, dz / 2 * q, nx, 0, nz, wc, .32 + .15 * q, 12, 0, .25);
        [-1, 1].forEach(function (s) { Q.beam(x + nx * s, up + .07, z + nz * s, x2 + nx * s, up + .07, z2 + nz * s, .06, wc, .9, .4); }); for (j = .12; j < 1; j += .22) if (j < q + .1) Q.flat(9, x + dx * j, up + .08, z + dz * j, r * .8, '#ffe0c8', .9, .1, .4, r * .8, an + Math.PI / 2);
      }
    });
    if (V.dir != null) { var ca = Math.cos(V.dir), sa = Math.sin(V.dir), ready = V.dirReady; Q.beam(ca * 2.1, .16, sa * 2.1, ca * 3.4, .16, sa * 3.4, .09, ready ? '#ffd28c' : '#f1c3aa', ready ? .95 : .6, ready ? 1 : 22, ready ? 5 : 13); Q.flat(9, ca * 3.75, .16, sa * 3.75, .46, ready ? '#fff0b7' : '#ffd2b9', 1, .1, .3, .46, V.dir + Math.PI / 2); }
    // drops
    st.drops.forEach(function (d) {
      var x = X(L(d.ox, d.x)), z = Z(L(d.oy, d.y)), b = V.calm ? 0 : Math.sin(t * 4 + d.x) * .05;
      if (d.k === 'gem') { part('gem', 160, { shadow: false }).put(x, .3 + b, z, t * 2 + d.x, 1); Q.glow(x, .3, z, .38, '#5fc4ff', .45); } else if (d.k === 'coin') { part('coin', 90, { shadow: false }).put(x, .28 + b, z, t * 3 + d.x, 1); Q.glow(x, .28, z, .32, '#ffd34d', .35); }
      else if (d.k === 'heart') { part('heart', 20).put(x, .5 + b * 2, z, V.calm ? 0 : Math.sin(t * 2) * .5, 1.35 * (1 + .1 * Math.sin(t * 6)), { alpha: d.age > 280 && !d.pull ? .4 + .6 * (Math.floor(t * 8) % 2) : 1 }); Q.glow(x, .5, z, .75, '#ff6a8a', .5); }
      else if (d.k === 'chest') { part('chest', 6).put(x, .1 + Math.abs(b) * 2, z, Math.sin(t) * .25, 1.15); Q.flat(0, x, .05, z, 1.5, '#ffd86b', .7); Q.beam(x, .3, z, x, 3, z, .5, '#ffd86b', .3, .2); }
    });
    // foes
    st.enemies.forEach(function (e) {
      if (e.hp <= 0) return; var x = X(L(e.ox, e.x)), z = Z(L(e.oy, e.y)), r = e.r * U * (e.boss ? 1.12 + .08 * near : 1.22 + .24 * near), wn = e.wind > 0 ? 1 - e.wind / 14 : 0, y = drawFoe(e, x, z, { t: t, r: r, pose: V.pose(e), calm: V.calm, wind: Math.max(0, wn), alpha: Math.min(1, e.age / 12) }), top = y + r * { rat: 1.75, slime: 1.9, bat: 1.2, beetle: 1.9, wisp: 1.7, golem: 2.4, toad: 2.1, crow: 1.8, guard: 2.8, witch: 3, drake: 2.4 }[e.t];
      if (e.wind > 0 || e.cs > 0 || e.slamT > 0) { Q.flat(1, x, .08, z, r * 1.5, '#ff6e64', .65 + .35 * Math.sin(t * 20), .12); Q.glow(x, y + r, z, r * 1.7, '#ff5a4a', .35); }
      if (e.exposed > 0) Q.flat(2, x, .08, z, r * 1.75, '#a9f6dc', .95, .12); if (e.elite) { Q.flat(1, x, .07, z, r * 1.45, '#ffd76b', .7 + .3 * Math.sin(t * 4), .13); Q.glow(x, y + r, z, r * 1.8, '#ffc84a', .22); part('crown', 40).put(x, top - r * .22, z, t, r * .8); }
      if (!e.boss && e.hp < e.max) Q.face(10, x, top + .22, z, Math.max(.36, r * .95), e.elite ? '#ffd86b' : '#ff8a7a', 1, Math.max(0, e.hp / e.max), .13, .065); e.top3 = 0; V.tops[e.id] = top;
    });
    if (st.orbs) st.orbs.forEach(function (o) { var x = X(o.x), z = Z(o.y); if (st.deep && st.evo.orbit) part('petal', 24, { shadow: false }).put(x, .62, z, t * 2, 1.15); part('orb', 24).put(x, .62, z, t * 2, 1.15, { glow: .3 }); Q.glow(x, .62, z, 1, '#ffbe5a', .75); Q.flat(0, x, .04, z, 1.3, '#ffa84a', .5); });
    st.shots.forEach(function (s) { var x = X(L(s.ox, s.x)), z = Z(L(s.oy, s.y)), vx = s.vx * U, vz = s.vy * U; if (s.k === 'seed') { Q.glow(x, .5, z, .5, '#ffc040', .9); Q.glow(x, .5, z, .2, '#fff6c0', 1); return; } Q.beam(x - vx * 2.2, .5, z - vz * 2.2, x, .5, z, .17, '#ffb84a', .9, .4); Q.beam(x - vx, .5, z - vz, x, .5, z, .08, '#ffffff', 1, 1); Q.glow(x, .5, z, .32, '#ffe08a', 1); });
    st.foeShots.forEach(function (s) { var x = X(L(s.ox, s.x)), z = Z(L(s.oy, s.y)); Q.glow(x, .5, z, .55, '#ff4a8a', .9); Q.glow(x, .5, z, .24, '#ffe0ec', 1); Q.flat(0, x, .04, z, .5, '#ff4a8a', .5); });
    st.shells.forEach(function (s) {
      var a = Math.max(0, s.t / s.T), tx = X(s.tx), tz = Z(s.ty), x, z, y; Q.flat(7, tx, .04, tz, .3 + .5 * a, '#000000', .5, .1, 0); Q.flat(1, tx, .05, tz, s.r * U, '#f0d8a8', .3 + .4 * a, Math.min(.3, .06 / (s.r * U)));
      if (s.m) { if (s.t < 0) return; x = tx + 4 * (1 - a); y = 13 * (1 - a) + .2; z = tz - 3 * (1 - a); part('meteor', 20).put(x, y, z, t * 5, 1.1, { rx: t * 6, glow: .6 }); Q.beam(x, y, z, x + 1.2, y + 3.9, z - .9, .5, '#ff7a32', .8, .3); Q.beam(x, y, z, x + .7, y + 2.3, z - .5, .24, '#ffe0a0', 1, 1); Q.glow(x, y, z, 1, '#ff9a4a', .9); return; }
      x = X(s.x0) + (tx - X(s.x0)) * a; z = Z(s.y0) + (tz - Z(s.y0)) * a; y = .4 + Math.sin(a * Math.PI) * 3.4; part('shell', 40).put(x, y, z, a * 6, 1.1, { rx: a * 8 });
    });
    V.fx.forEach(function (f) { effect(V, f, X, Z); });
    weather(V, t); if (V.evo && !V.calm) { var eq = V.evo.q, er = 3 + 8 * (1 - Math.pow(1 - Math.min(1, eq * 1.6), 2)); Q.glow(0, 1.4, 0, er, V.evo.c, V.evo.env * .8); for (i = 0; i < 12; i++) { var a = i * TAU / 12 + t * .5; Q.beam(0, 1.2, 0, Math.cos(a) * er * 1.1, 1.2 + Math.sin(i * 2) * .5, Math.sin(a) * er * 1.1, .25, V.evo.c, V.evo.env * .4, .3); } }
    return S.end(dt);
  };
  function out(q) { return 1 - (1 - q) * (1 - q); }
  function effect(V, f, X, Z) {
    var Q = S.quads, q = Math.min(1, f.t / f.T), x = X(f.x), z = Z(f.y), i, a, u = out(q), r;
    if (f.k === 'ring') { r = (f.r0 + (f.r1 - f.r0) * u) * U; if (f.fill) Q.flat(4, x, .08, z, r, f.c, .25 * (1 - q), .1, .8); Q.flat(1, x, .1, z, r, f.c, 1 - q, Math.min(.7, f.w * U * 1.3 / (r + .05))); Q.flat(0, x, .06, z, r * 1.1, f.c, .3 * (1 - q)); }
    else if (f.k === 'warn') { Q.flat(1, x, .07, z, f.r * U, f.c, .4 + .5 * q, .025); Q.flat(4, x, .06, z, f.r * U * q, f.c, .16 * q, .1, .8); }
    else if (f.k === 'blast') {
      r = V.calm ? f.r * U : Math.max(.2, f.r * U * (.14 + .86 * u)); Q.flat(1, x, .1, z, r, '#ff9a40', .9 * (1 - q), Math.min(.6, .5 / r)); Q.flat(1, x, .12, z, r, '#fff1bc', 1 - q, Math.min(.5, .14 / r)); Q.flat(0, x, .08, z, r * 1.15, '#ff7a2a', .75 * (1 - q)); if (V.calm) return;
      for (i = 0; i < 22; i++) { a = i * TAU / 22 + .19; var h = (.9 + (i % 3) * .5) * (1 - q) * Math.min(1, q * 6); flames().n < 38 && flames().put(x + Math.cos(a) * r * .94, .05, z + Math.sin(a) * r * .94, a, 1, { sx: .75 * (1 - q) + .1, sy: h + .05, sz: .75 * (1 - q) + .1, color: i % 2 ? '#ff7a2a' : '#ffc040' }); Q.beam(x + Math.cos(a) * r * .55, .4, z + Math.sin(a) * r * .55, x + Math.cos(a) * r * .97, .3, z + Math.sin(a) * r * .97, .2, '#ffb04a', .55 * (1 - q), .3); } Q.glow(x, 1.2, z, 2 + r * .5, '#ffce7a', .7 * (1 - q));
    } else if (f.k === 'zap') zap(f.pts.map(function (p) { return [X(p.x), .55, Z(p.y)]; }), 1 - q, f.w * .05, '#a0c8ff');
    else if (f.k === 'chest') part('chest', 6).put(x, .1 + q * 1.2, z, q * 3, 1.15, { alpha: 1 - q });
    else if (f.k === 'mv') {
      var c = V.EVO[f.id] || '#ffffff'; r = (f.r || 0) * U;
      if (f.id === 'bolt') { var p0 = f.pts[0], p1 = f.pts[1], e = Math.min(1, q * 3), x0 = X(p0.x), z0 = Z(p0.y), x1 = x0 + (X(p1.x) - x0) * e, z1 = z0 + (Z(p1.y) - z0) * e, o = 1 - q * q; Q.beam(x0, .7, z0, x1, .7, z1, r * 2.2 * (1 - q * .6), c, .7 * o, .3); Q.beam(x0, .7, z0, x1, .7, z1, r * .8 * (1 - q * .6), '#ffffff', o, 1); Q.glow(x1, .7, z1, 1.2, c, o); }
      else if (f.id === 'orbit') for (i = 0; i < 12; i++) { a = f.a + i * TAU / 12; part('petal', 24, { shadow: false }).put(x + Math.cos(a) * (.9 + u * r), .5, z + Math.sin(a) * (.9 + u * r), a * 2, .8 * (1 - q) + .2, { alpha: 1 - q }); }
      else if (f.id === 'nova') { Q.flat(0, x, .08, z, r * u * 1.2 + .3, '#ffc45a', .9 * (1 - q)); Q.flat(1, x, .12, z, r * u + .05, '#fff6c8', 1 - q, .07); for (i = 0; i < 14; i++) { a = f.a + i * TAU / 14; Q.beam(x + Math.cos(a) * r * u * .7, .4, z + Math.sin(a) * r * u * .7, x + Math.cos(a) * (r * u + .9), .4, z + Math.sin(a) * (r * u + .9), .22, '#fff0b0', 1 - q, .8); } }
      else if (f.id === 'chain') f.pts.forEach(function (p) { zap([[X(p.x) + 1.2, 11, Z(p.y) - 1], [X(p.x) + .4, 6, Z(p.y) - .4], [X(p.x), .1, Z(p.y)]], 1 - q, .3, c, .9); Q.flat(0, X(p.x), .06, Z(p.y), 1.8, c, .8 * (1 - q)); });
      else if (f.id === 'frost') { e = r * Math.min(1, u * 1.4); Q.flat(4, x, .06, z, e, '#cfeeff', .35 * (1 - q), .1, .5); for (i = 0; i < 6; i++) { a = i * TAU / 6 + .26; Q.beam(x + Math.cos(a), .12, z + Math.sin(a), x + Math.cos(a) * e, .12, z + Math.sin(a) * e, .2, '#eaf8ff', 1 - q, 1); [.5, .78].forEach(function (k) { [-1, 1].forEach(function (s) { var bx = x + Math.cos(a) * e * k, bz = z + Math.sin(a) * e * k; Q.beam(bx, .12, bz, bx + Math.cos(a + s * .8) * e * .2, .12, bz + Math.sin(a + s * .8) * e * .2, .13, '#eaf8ff', 1 - q, 1); }); }); } }
      else if (f.id === 'mortar') { Q.flat(4, x, .06, z, r, '#ff7a3a', .35 * (1 - q), .1, .8); Q.flat(2, x, .08, z, r, '#ffd0a0', .9 * (1 - q), .03); }
      else { e = Math.min(1, u * 1.2); for (i = 0; i < 26 * e; i++) { a = f.a + i / 26 * TAU; Q.glow(x + Math.cos(a) * 4.6, .4, z + Math.sin(a) * 4.6, .7, c, 1 - q); } }
    }
  }
  function zap(pts, a, w, c, k) { for (var i = 0; i < pts.length - 1; i++) { var p = pts[i], q = pts[i + 1], o = p; for (var s = 1; s <= 4; s++) { var u = s / 4, j = s < 4 ? (k || .45) : 0, n = [p[0] + (q[0] - p[0]) * u + (Math.random() - .5) * j, p[1] + (q[1] - p[1]) * u + (Math.random() - .5) * j * .5, p[2] + (q[2] - p[2]) * u + (Math.random() - .5) * j]; S.quads.beam(o[0], o[1], o[2], n[0], n[1], n[2], w * 2.4, c, a * .8, .3); S.quads.beam(o[0], o[1], o[2], n[0], n[1], n[2], w * .8, '#ffffff', a, 1); o = n; } } }
  function weather(V, t) {
    if (V.calm) return; var Q = S.quads, w = world.hw + 1, h = world.hh + 1, kind = ['leaf', 'rain', 'fog', 'snow', 'ash'][world.n], i, fr = function (v) { return v - Math.floor(v); }, sk = V.season;
    var at = function (i, sp, top) { var x = fr(i * .618) * 2 * w - w, z = fr(i * .377 + .2) * 2 * h - h, u = fr(t * sp + i * .271); return [x, top * (1 - u), z, u]; }, p;
    if (kind === 'rain') for (i = 0; i < 90; i++) { p = at(i, 1.1 + i % 5 * .08, 9); Q.beam(p[0], p[1], p[2], p[0] + .1, p[1] + .75, p[2], .025, '#b8dcf0', .35, 0); if (p[3] > .93) Q.flat(1, p[0], .05, p[2], .25 * (p[3] - .93) / .07 + .02, '#c8e8f4', .5, .12); }
    else if (kind === 'snow') for (i = 0; i < 110; i++) { p = at(i, .08 + i % 5 * .012, 8); Q.glow(p[0] + Math.sin(t * 1.3 + i) * .4, p[1], p[2], .07 + i % 3 * .02, '#ffffff', .85); }
    else if (kind === 'ash') for (i = 0; i < 60; i++) { p = at(i, .1 + i % 4 * .02, 6); Q.glow(p[0] + Math.sin(t * 2 + i) * .3, 6 - p[1], p[2], .07, i % 3 ? '#ff7a3a' : '#ffd08a', (1 - p[3]) * .9); }
    else if (kind === 'fog') for (i = 0; i < 9; i++) { var x = fr(i * .31 + t * .008) * 2.6 * w - 1.3 * w; Q.face(11, x, 1, fr(i * .47) * 2 * h - h, 5, '#aab0e0', .07, .1, 0, 1.8); }
    else for (i = 0; i < 14; i++) { p = at(i, .06, 6); Q.face(4, p[0] + Math.sin(t + i) * .6, p[1], p[2], .1, '#a8c86a', .7, .1, 0, .05, t * 1.5 + i); }
    if (sk === 'summer' || kind === 'leaf') for (i = 0; i < 18; i++) Q.glow(fr(i * .618 + .1) * 2 * w - w + Math.sin(t * .7 + i) * .7, .6 + fr(i * .43) * 1.4, fr(i * .77) * 2 * h - h + Math.cos(t * .5 + i) * .7, .1, '#d8ff7a', Math.max(0, Math.sin(t * 1.9 + i * 2.1)));
    if (sk === 'spring' || sk === 'autumn') for (i = 0; i < 12; i++) { p = at(i + 40, .07, 7); Q.face(4, p[0] + Math.sin(t + i) * .8, p[1], p[2], .11, sk === 'spring' ? '#ffc0d4' : '#f09040', .85, .1, 0, .06, t * 2 + i); }
    if (sk === 'winter' && kind !== 'snow') for (i = 0; i < 24; i++) { p = at(i + 80, .08, 7); Q.glow(p[0], p[1], p[2], .07, '#ffffff', .7); }
  }

  // ------------------------------------------------------------ title picture: the fire at night, eyes in the dark
  function art(on) { var a = doc.querySelector && doc.querySelector('#title .art'), s = a && a.querySelector('svg'); if (s) s.style.visibility = on ? 'hidden' : ''; return a; }
  function title(now) {
    if (!A.on) return; var el = art(true); if (!el) return; setMode('title'); build(1, false); if (!dome) dome = G.dome(S, { top: '#0a1230', mid: '#3a5f80', low: '#1a2e34', moon: [.15, .13, -1], moonSize: .042, stars: 1 }); dome.visible = true;
    var wide = el.clientWidth >= (root.innerWidth || 1e9) - 2 && el.clientWidth > el.clientHeight * 1.2; if (P.under(S, el, wide ? '' : '-webkit-mask-image:linear-gradient(transparent,#000 26%);mask-image:linear-gradient(transparent,#000 26%)') === 2 || !S.rig.set) { S.light({ sky: ['#15224a', '#46708a', '#22382f'], fog: ['#24435a', 14, 48], back: null, sunColor: '#a8c8ff', sunPower: 1.5, sunDir: [.5, .7, -.2], hemi: .7, rim: '#6a9ac8', exposure: 1.15, envPower: .8, shadow: 9 }); S.aim(G.V(0, 0, 0), 9); }
    var t = P.still() ? .83 : now / 1000, dt = Math.min(.05, (now - (A.tt || now)) / 1000), asp = S.w / S.h, d = 10.5 * Math.max(1, 1.5 / asp), off = wide ? .235 * asp * d * .48 : 0; A.tt = now; S.rig.ease = 60;   // a picture that fills a wide window: the fire stands on the left, the words on the right
    S.cam(G.V(Math.sin(t * .2) * .6 + off, 2.1, d), G.V(off, 1.5, 0)); S.begin(dt);
    drawFire({ t: t, k: 1.25, c: ['#ff7a2a', '#ffb43c', '#fff0a0'], hp: 1, g: .55, calm: P.still() }); var pose = { lean: 0, sx: 1, sy: 1, lift: 0, step: 0 };
    [['slime', -3.3, .9, .62], ['rat', 3.2, 1.3, .5], ['bat', -2.5, -2.6, .5], ['golem', 4.6, -2.6, 1], ['beetle', -5.2, -1.6, .75], ['wisp', 2.3, -3.4, .5], ['rat', -1.7, 3.0, .42]].forEach(function (q, i) { var st = Math.sin(t * 6 + i * 2); drawFoe({ t: q[0], id: i, frz: 0 }, q[1], q[2], { t: t, r: q[3], pose: P.still() ? pose : { lean: 0, sx: 1, sy: 1, lift: Math.abs(st) * .9, step: st }, alpha: 1 }); });
    for (var i = 0; i < 24; i++) S.quads.glow(Math.sin(i * 12.9 + t * .1) * 7, .5 + (i * .37 % 1) * 3, Math.cos(i * 7.7) * 4 - 2, .08, '#d8ff8a', Math.max(0, Math.sin(t * 1.8 + i * 2)));
    S.end(dt);
  }
  A.icon = function (cv, t) {
    if (!A.on || !S.frames) return false; var px = Math.max(96, cv.width), im = icons[t]; if (!im) { var list = [{ geo: geo('E' + t, MD.E[t]) }]; if (t === 'bat') list.push({ geo: geo('wR', MD.E.batWing) }, { geo: geo('wL', mirror('batWing')) }); if (t === 'crow') list.push({ geo: geo('cR', MD.E.crowWing) }, { geo: geo('cL', mirror('crowWing')) }); im = icons[t] = S.icon(list, px, { ry: .5, pad: 1.08 }); } if (!im) return false;
    var g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); return true;
  };
  root.EK3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
