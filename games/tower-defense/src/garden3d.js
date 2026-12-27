/* 등불 정원 3D — the garden as a real 3D scene. render.js keeps running the show (events, timing, words);
 * when WebGL is there it hands the picture over to this file. Rules, saves and replays never see any of it. */
(function (root) {
  'use strict';
  var doc = root.document, LG = root.LGView || root.LG, MD = root.LG3M, P = root.G3P, G, S = null, TAU = Math.PI * 2;
  var A = { on: false, stage: null }, pools = {}, geos = {}, board = null, boardKey = '', titleSet = null, mode = '', lampLight = null, icons = {}, motion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
  var PATH_Y = -.13, stale = true, home = {}, enters = {}, lastAim = {}, pops = [], spots = {}, gone = [];
  function still() { return !!(motion && motion.matches); }
  function geo(k, f) { return geos[k] || (geos[k] = G.make(f)); }
  function pool(k, max, f, o) { return pools[k] || (pools[k] = S.pool(geo(k, f), max, o)); }
  function palette(map) { var ch = LG.stageOf(map); return MD.PAL[(ch ? ch.chapter - 1 : LG.hashSeed(String(map)) % 5 + 5) % 5]; }
  function look(p) { return { sky: p.sky.map(function (c) { return P.mix(c, '#949494', .62); }), fog: [p.fog, 34, 74], sunColor: P.mix(p.sun, '#fff4e4', .5), sunPower: 4.1, sunDir: [-.8, .56, .12], hemi: .72, rim: p.rim, exposure: 1.28, envPower: .55, shadow: 9.5 }; }

  // ------------------------------------------------------------ start
  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; P.use(); MD.use();
    S = A.stage = new G.Stage({ fov: 15, quads: 1500, shadow: 9.5, sky: MD.PAL[0].sky, onLost: function () { A.on = false; doc.documentElement.classList.remove('is3d'); if (S.canvas.parentNode) S.canvas.remove(); if (A.changed) A.changed(); } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; doc.documentElement.classList.add('is3d'); mode = ''; if (A.changed) A.changed(); });
    lampLight = S.point('#ffb45a', 9, 7, 0, 1, 0);
    // the kinds a first garden needs are compiled before the picture is handed over: no hitch on the first summon
    ['spark', 'mortar', 'frost', 'needle'].forEach(function (t) { tower(t, 0); }); enemy('blot'); enemy('dart'); lampPool(); pool('pip', 420, MD.parts.pip, { shadow: false });
    buildTitle(); S.size(64, 64); S.cam(G.V(0, 3, 8), G.V(0, 0, 0), true);
    S.warm().then(function () { A.on = true; doc.documentElement.classList.add('is3d'); if (A.changed) A.changed(); });
  });
  function tower(type, lvl) { lvl = Math.max(0, Math.min(2, lvl | 0)); var h = MD.headOf(type), k = 'T' + type + lvl; return { body: pool(k, 100, function (b) { MD.T[type](b, lvl); }), head: h && h.h ? pool('H' + type + lvl, 100, function (b) { h.h.f(b, lvl, h.x); }) : null, h: h && h.h }; }
  function enemy(type) { return pool('E' + type, 160, MD.E[type]); }
  function lampPool() { return pool('lamp', 2, MD.parts.lamp); }

  // ------------------------------------------------------------ the garden of one map
  function buildBoard(map, rules) {
    var wide = LG.isWide ? LG.isWide() : false, key = map + ':' + rules + ':' + wide; if (boardKey === key) return; boardKey = key;
    if (board) { board.meshes.forEach(function (m) { S.drop(m); }); }
    var g = LG.mapGeo(map, rules), p = palette(map), R = G.rng(LG.hashSeed(String(map)) ^ 581237), C = LG.COLS, N = LG.ROWS, out = [], M = G.M;
    var grid = function (x, y) { return y >= 0 && y < N && x >= 0 && x < C ? g.grid[y][x] : ''; };
    // rolling ground under and around the garden
    var gg = new G.T.PlaneGeometry(64, 64, 56, 56); gg.rotateX(-Math.PI / 2); gg.translate(C / 2, 0, N / 2);
    var hill = function (x, z) { var d = Math.max(-x, x - C, -z, z - N, 0); return d <= .4 ? -.3 : -.3 + Math.min(4, Math.pow((d - .4) * .22, 1.5)) + Math.sin(x * .7 + z * .4) * Math.min(.5, d * .06); };
    var ground = G.make(function (b) { b.add(gg, { c: p.ground, m: [.95, 0, 0, 0], warp: function (v) { v.y = hill(v.x, v.z); } }); });
    var lo = new G.T.Color(p.ground), up = new G.T.Color(p.grass[0]); P.paint(ground, function (x, z, c) { var d = Math.max(-x, x - C, -z, z - N, 0), k = P.fbm(x * .5 + 30, z * .5 + 30); c.copy(lo).lerp(up, Math.max(0, Math.min(1, k * 1.5 - .2)) * Math.max(.25, 1 - d * .06)); });
    out.push(S.mesh(ground, { cast: false }));
    // grass: short on every bed so that a lantern still stands clear, longer on the slopes outside
    var gl = [], y, x, i; for (y = 0; y < N; y++) for (x = 0; x < C; x++) { if (grid(x, y) === '#' || grid(x, y) === 'W' || !LG.isBuildable(map, x, y, rules)) continue; for (i = 0; i < 7; i++) { var ex = R(), ez = R(); if (Math.max(Math.abs(ex - .5), Math.abs(ez - .5)) < .26 && i % 3) continue; gl.push([x + .12 + ex * .76, -.015, y + .12 + ez * .76, .07 + R() * .05]); } }
    for (i = 0; i < 1100; i++) { x = C / 2 + (R() * 2 - 1) * (C / 2 + 7); y = N / 2 + (R() * 2 - 1) * (N / 2 + 7); if (Math.max(-x, x - C, -y, y - N) < .15) continue; gl.push([x, hill(x, y) - .02, y, .15 + R() * .16]); }
    out.push(S.mesh(G.make(function (b) { P.meadow(b, gl, shade(p.grass[0], .8).getStyle(), P.mix(p.grass[1], '#f4ffa0', .3)); }), { cast: false }));
    // stone lanterns stand along the hedge: behind and beside the beds, never in front of them
    var posts = []; for (x = .5; x < C; x += 3) posts.push([x, -.75]); for (y = 2; y < N - 1; y += 3) posts.push([-.72, y], [C + .72, y]); posts = posts.filter(function (o) { return !g.paths.some(function (q) { return Math.hypot(q.pts[0].x - o[0], q.pts[0].y - o[1]) < 1.5; }); });
    out.push(S.mesh(G.make(function (b) { posts.forEach(function (o) { b.at(o[0], hill(o[0], o[1]) + .02, o[1], function () { b.box(.36, .1, .36, { at: [0, .03, 0], c: shade(p.stone, .7), r: .02 }); b.cyl(.07, .1, .36, { at: [0, .25, 0], c: shade(p.stone, .8), c2: p.stone, seg: 8 }); b.box(.3, .06, .3, { at: [0, .45, 0], c: p.stone, r: .02 }); b.box(.19, .19, .19, { at: [0, .57, 0], c: '#ffb850', c2: '#ffe6a0', m: M.glow, r: .02 }); b.cone(.29, .2, { at: [0, .76, 0], rot: [0, .785, 0], c: shade(p.stone, .75), c2: p.stone, seg: 4, flat: true }); b.ball(.045, { at: [0, .88, 0], c: p.stone, seg: 7 }); }); }); })));
    var tiles = G.make(function (b) {
      for (var y = 0; y < N; y++) for (var x = 0; x < C; x++) {
        var c = grid(x, y), k = R(), cx = x + .5, cz = y + .5; if (c === '#' || c === 'W') continue;
        var can = LG.isBuildable(map, x, y, rules), top = p.grass[(x + y) & 1 ? 1 : 0], h = can ? 0 : -.09;
        if (!can) { b.box(.99, .3, .99, { at: [cx, h - .15, cz], c: shade(p.grass[0], .62 + k * .1), r: .05, m: M.matte }); continue; }
        // a low stone frame with a cushion of moss in it
        b.box(.985, .3, .985, { at: [cx, -.19, cz], c: shade(p.stone, .86 + k * .22), ao: .5, r: .045, m: [.7, 0, 0, 0] });
        b.box(.85, .12, .85, { at: [cx, -.06, cz], c: shade(top, .93 + R() * .14), r: .055, m: [.95, 0, 0, 0] });
        if (k > .8) b.rock(.05, { at: [x + .2 + R() * .1, .0, y + .84], s: [1.3, .7, 1], c: p.stone, seed: k * 99 });
        if (k < .5) { MD.tuft(b, x + (k < .25 ? .12 : .88), 0, y + .12 + R() * .1, .8 + R() * .5, p.grass[1], k * 9); if (k < .16) MD.flower(b, x + .87, 0, y + .86, .62, ['#ffd0e0', '#fff0a8', '#cfe6ff'][x % 3]); }
      }
    });
    out.push(S.mesh(tiles, { cast: false }));
    // flagstones
    out.push(S.mesh(G.make(function (b) {
      g.paths.forEach(function (q) {
        for (var i = 1; i < q.pts.length; i++) { var a = q.pts[i - 1], e = q.pts[i]; b.box(Math.abs(e.x - a.x) + 1.02, .12, Math.abs(e.y - a.y) + 1.02, { at: [(a.x + e.x) / 2, PATH_Y - .1, (a.y + e.y) / 2], c: p.edge, r: .03, m: M.matte }); }
      });
      for (var y = 0; y < N; y++) for (var x = 0; x < C; x++) { if (grid(x, y) !== '#') continue; var row = 0;
        for (var z = 0; z < 3; z++) { var cut = R() < .5 ? [.36, .3, .34] : [.28, .4, .32], at = 0; for (var j = 0; j < 3; j++) { var k = R(); b.box(cut[j] - .035, .1, .3, { at: [x + at + cut[j] / 2, PATH_Y - .04 + k * .016, y + .167 + z * .333], rot: [0, (k - .5) * .07, 0], c: shade(p.path, .72 + k * .5), r: .035, m: [.8, 0, 0, 0] }); at += cut[j]; } } }
    }), { cast: false }));
    // things that stand in the garden, and the wood around it
    out.push(S.mesh(G.make(function (b) {
      for (var y = 0; y < N; y++) for (var x = 0; x < C; x++) {
        var c = grid(x, y), cx = x + .5, cz = y + .5, r = R(), h = -.09;
        if (c === 'T') { r > .45 ? P.fir(b, cx + (r - .5) * .2, h, cz, .36 + r * .1, { leaf: p.leaf }, r * 60, 1) : P.oak(b, cx + (r - .5) * .2, h, cz, .3 + r * .08, { leaf: p.leaf }, r * 60, 1); MD.tuft(b, cx + .32, h, cz + .3, 1, p.leaf[1], r * 9); }
        else if (c === 'R') { b.rock(.32, { at: [cx, .06, cz], s: [1.1, .8, .95], c: '#5c6a78', c2: '#9aacb8', seed: r * 50 }); b.rock(.17, { at: [cx + .28, 0, cz + .24], c: '#5c6a78', c2: '#8a9ca8', seed: r * 70 }); }
        else if (c === 'M') { MD.shroom(b, cx, h, cz - .08, 1.1, '#e8607a'); MD.shroom(b, cx - .24, h, cz + .16, .7, '#4fd0c0'); MD.shroom(b, cx + .24, h, cz + .18, .6, '#f0a050'); }
        else if (c === 'F') range(5, function (i, a) { MD.flower(b, cx + Math.cos(a) * .24, h, cz + Math.sin(a) * .22, 1.15 + (i % 2) * .3, ['#ff9ab8', '#ffe08a', '#c8a8ff', '#9fe0ff', '#ffffff'][i]); MD.tuft(b, cx + Math.cos(a + .6) * .3, h, cz + Math.sin(a + .6) * .3, 1, p.grass[1], a); });
        else if (c === 'H') { b.cyl(.44, .48, .07, { at: [cx, .02, cz], c: '#4c7fb0', c2: '#9fd0f0', seg: 8, m: M.satin, flat: true }); b.cone(.13, .1, { at: [cx, .1, cz], c: '#ffffff', seg: 4, m: M.soft }); range(4, function (i, a) { b.box(.07, .13, .07, { at: [cx + Math.cos(a + .785) * .42, .08, cz + Math.sin(a + .785) * .42], c: '#cfe6f6', m: M.satin }); }); }
        else if (c === 'S') { b.cyl(.45, .48, .06, { at: [cx, .02, cz], c: '#c8862c', c2: '#ffd878', seg: 16, m: M.satin }); range(8, function (i, a) { b.cone(.05, .15, { at: [cx + Math.cos(a) * .33, .06, cz + Math.sin(a) * .33], rot: [Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57], c: '#fff3b0', m: M.soft, seg: 4 }); }); b.ball(.15, { at: [cx, .05, cz], s: [1, .4, 1], c: '#fff3b0', m: M.glow, seg: 12 }); }
      }
      for (var i = 0; i < 230; i++) {
        var a = R() * TAU, q = R(), x0 = C / 2 + Math.cos(a) * (C / 2 + 1.1 + q * q * 13), z0 = N / 2 + Math.sin(a) * (N / 2 + 1.1 + q * q * 13), dd = Math.max(-x0, x0 - C, -z0, z0 - N); if (dd < .9 || z0 > N + .4 && dd < 1.4) continue;
        var near = g.paths.some(function (pp) { var o = pp.pts[0]; return Math.hypot(o.x - x0, o.y - z0) < 1.7; }); if (near) continue; var hy = hill(x0, z0) - .05, t = R();
        // low things in front, tall things behind: nothing may stand between the player and the garden
        if (z0 > N - 1) { t < .4 ? b.rock(.3 + t * .4, { at: [x0, hy + .1, z0], c: '#3c4c54', c2: '#7c9098', seed: i }) : MD.shroom(b, x0, hy, z0, .9 + t, t > .7 ? '#e8607a' : '#4fd0c0'); }
        else if (t < .62) dd > 6 ? MD.pine(b, x0, hy, z0, .95 + t * 1.1, p, t * 40) : P.fir(b, x0, hy, z0, .55 + t * .6, { leaf: p.leaf }, i, dd < 2.4 ? 1 : 0); else if (t < .85) dd > 6 ? MD.tree(b, x0, hy, z0, 1 + t * .6, p, t * 30) : P.oak(b, x0, hy, z0, .46 + t * .3, { leaf: p.leaf }, i, dd < 2.4 ? 1 : 0); else b.rock(.5, { at: [x0, hy + .15, z0], c: '#3c4c54', c2: '#7c9098', seed: i });
      }
    })));
    var wet = []; for (y = 0; y < N; y++) for (x = 0; x < C; x++) if (grid(x, y) === 'W') wet.push([x, y]);
    if (wet.length) { var wg = G.make(function (b) { wet.forEach(function (w) { b.box(1.02, .02, 1.02, { at: [w[0] + .5, -.12, w[1] + .5], r: 0 }); }); }); out.push(G.water(S, wg, { deep: '#0f4a68', light: '#9fe8f0', scale: .3 })); }
    // gates
    g.paths.forEach(function (q) { var a = q.pts[0], e = q.pts[1], x = Math.max(.1, Math.min(C - .1, a.x)), y = Math.max(.1, Math.min(N - .1, a.y)), m = S.mesh(geo('portal', MD.parts.portal), { at: [x, PATH_Y, y] }); m.rotation.y = Math.atan2(e.x - a.x, e.y - a.y); m.userData.keep = 1; out.push(m); });
    board = { meshes: out, posts: posts, geo: g, pal: p, C: C, N: N }; S.light(look(p)); S.aim(G.V(C / 2, 0, N / 2), Math.max(C, N) * .66); if (A.far) S.haze(A.far + 5, A.far + 42);
  }
  function range(n, f) { for (var i = 0; i < n; i++) f(i, i / n * TAU); }
  function shade(c, k) { return new G.T.Color(c).multiplyScalar(k); }

  // ------------------------------------------------------------ title picture: a corner of the garden at night
  function buildTitle() {
    var p = MD.PAL[0], M = G.M; titleSet = new G.T.Group(); S.scene.add(titleSet);
    titleSet.dome = G.dome(S, { top: '#070f2a', mid: '#2f6684', low: '#16332c', moon: [.2, .085, -1], moonSize: .062, stars: 1 }); titleSet.dome.visible = false;
    var R = G.rng(80280), hill = function (x, z) { var d = Math.hypot(x, z * 1.1); return d < 3.4 ? -.02 : -.02 + Math.min(3, Math.pow((d - 3.4) * .16, 1.5)) * (z < 0 ? 1 : -.15); };
    var add = function (g) { return S.mesh(g, { parent: titleSet }); }, gg = new G.T.PlaneGeometry(60, 50, 60, 50); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, -8);
    add(G.make(function (b) { b.add(gg, { c: '#2c6a4c', m: [.95, 0, 0, 0], warp: function (v) { v.y = hill(v.x, v.z) + Math.sin(v.x * 1.3) * Math.cos(v.z) * .04; } }); }));
    add(G.make(function (b) {
      for (var i = 0; i < 15; i++) { var u = i / 14, x = Math.sin(u * 3.6) * .75 - u * 1.2, z = 1.0 + u * 4.4; [-.24, .22].forEach(function (w, j) { b.box(.4, .1, .32, { at: [x + w, .02, z + j * .1], rot: [0, R() - .5, 0], c: R() > .5 ? '#a08a6c' : '#84725a', r: .05 }); }); }
      for (i = 0; i < 95; i++) { var a = Math.PI + R() * Math.PI, d = 4.3 + R() * 11; x = Math.cos(a) * d * 1.15; z = Math.sin(a) * d + 1; if (Math.abs(x) < 3.4 && z > -7) continue; P.fir(b, x, hill(x, z) - .1, z, ((Math.abs(x) < 6 ? .8 : 1.2) + R() * .6) * .56, { leaf: p.leaf }, i, z > -5 ? 1 : 0); }
      [[-3.7, .9], [3.8, .6], [-4.3, 2.0], [4.4, 1.9]].forEach(function (q, i) { P.fir(b, q[0], 0, q[1], .84 + (i % 2) * .17, { leaf: p.leaf }, i, 2); });
      [[-1.9, 1.7], [2.2, 1.9], [-2.9, .1], [3, .1], [.9, 2.6]].forEach(function (q, i) { MD.shroom(b, q[0], 0, q[1], 1.1 + (i % 2) * .5, ['#e8607a', '#4fd0c0', '#f0a050'][i % 3]); b.rock(.3, { at: [q[0] + .5, .08, q[1] + .3], c: '#4c5c64', c2: '#92a4ac', seed: i }); });
      for (i = 0; i < 60; i++) { a = R() * TAU; d = 1.3 + R() * 2.9; x = Math.cos(a) * d; z = Math.sin(a) * d * .8 + .6; R() > .5 ? MD.flower(b, x, 0, z, 1.2, ['#ff9ab8', '#ffe08a', '#c8a8ff', '#ffffff'][i % 4]) : MD.tuft(b, x, 0, z, 1.5, '#6fc06a', a); }
    }));
    titleSet.visible = false;
  }
  function setMode(m) {
    if (mode === m) return; mode = m; titleSet.visible = titleSet.dome.visible = m === 'title'; if (board) board.meshes.forEach(function (x) { x.visible = m === 'board'; });
    if (m === 'title') { S.light(Object.assign(look(MD.PAL[0]), { fog: ['#2b6078', 11, 40], shadow: 6, sunDir: [.5, .7, .25], sunPower: 1.7, hemi: .75, back: null })); S.aim(G.V(0, 0, 0), 6); lampLight.position.set(0, 1.5, 1.5); lampLight.intensity = 8; S.camera.fov = 26; }
    else { S.camera.fov = 15; boardKey = ''; }
    S.rig.set = false; stale = true;
  }
  var tSize = '';
  A.title = function (cv, time) {
    if (!A.on) return false; setMode('title');
    if (S.canvas.parentNode !== cv.parentNode) { cv.parentNode.insertBefore(S.canvas, cv); tSize = ''; } S.canvas.style.cssText = 'position:absolute;left:0;top:0;border-radius:inherit;pointer-events:none;width:' + (cv.clientWidth || 340) + 'px;height:' + (cv.clientHeight || 214) + 'px'; if (getComputedStyle(cv.parentNode).position === 'static') cv.parentNode.style.position = 'relative'; cv.style.opacity = '0';
    var w = cv.clientWidth || 340, h = cv.clientHeight || 214, k = w + 'x' + h; if (tSize !== k) { tSize = k; S.size(w, h); } S.canvas.style.left = cv.offsetLeft + 'px'; S.canvas.style.top = cv.offsetTop + 'px';
    var sw = still() ? 0 : Math.sin(time * .22) * .5; S.rig.ease = 60; var off = w > h * 1.2 && w >= (root.innerWidth || 1e9) - 2 ? .22 * 3.88 * w / h : 0;   // a picture that fills a wide window: the lantern stands on the left, the words on the right
    S.cam(G.V(sw + off, 1.75, 8.4 * Math.max(1, 1.6 / (w / h))), G.V(off, 1.32, 0)); S.begin(Math.min(.05, Math.max(0, time - (A.tt || time)))); A.tt = time;
    lampPool().put(0, .06, 0, .3, 1.5, { glow: .1 + Math.sin(time * 5) * .06 });
    [['spark', -1.75, .55, 0], ['frost', 1.8, .6, 1], ['needle', -1.05, -1.1, 0], ['hive', 1.1, -1.15, 0], ['fox', 2.7, 1.5, 0], ['mortar', -2.75, 1.45, 1]].forEach(function (q, i) { putTower(q[0], q[3], q[1], 0, q[2], 1.05, -1.2 + i * .1, time + i, null); });
    var Q = S.quads; Q.glow(0, 1.2, -.8, 3.1, '#ff9a3c', .34); Q.flat(0, 0, .05, .2, 3.4, '#ff9a40', .5);
    for (var i = 0; i < 26; i++) { var x = Math.sin(i * 12.9 + time * (.1 + i % 5 * .03)) * 4, y = .5 + ((i * .37) % 1) * 2.2 + Math.sin(time * .7 + i) * .2, z = Math.cos(i * 7.7 + time * .1) * 2.5; Q.glow(x, y, z, .09, '#d8ff8a', .5 + .5 * Math.sin(time * 1.8 + i * 2)); }
    return S.end(0);
  };

  // ------------------------------------------------------------ board: where the canvas sits, taps, words
  // the 3D picture fills the whole board area; the old canvas lies on top for words and stays the thing you touch
  A.fit = function (self, canvas, w, h, dpr) {
    if (!A.on) return false; setMode('board'); var C = LG.COLS, N = LG.ROWS, wide = LG.isWide && LG.isWide(), key = [w, h, dpr, wide].join();
    if (S.canvas.parentNode !== canvas.parentNode) { canvas.parentNode.insertBefore(S.canvas, canvas); self.fitKey = ''; } S.canvas.style.cssText = 'position:absolute;inset:0;border-radius:14px;pointer-events:none;width:' + w + 'px;height:' + h + 'px'; canvas.classList.add('is3d');
    if (self.fitKey === key && !stale) return true; self.fitKey = key; stale = false; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; self.dpr = dpr;
    S.camera.fov = wide ? 19 : 14; S.size(w, h); var pts = [[0, 0, 0], [C, 0, 0], [0, 0, N], [C, 0, N], [.4, .95, .5], [C - .4, .95, .5]].map(function (p) { return G.V(p[0], p[1], p[2]); });
    // a short, wide place for the upright garden: look from a little lower, so that the beds use the width too and come out bigger
    var lean = Math.max(0, Math.min(1, (w / h - .72) / .5)), up = .86 - .11 * lean;
    var far = S.frame(pts, wide ? [0, .8, .6] : [0, up, Math.sqrt(1 - up * up)], { l: 5, r: 5, t: 6, b: 9 }, true); S.rig.ease = 60; A.far = far; S.haze(far + 5, far + 42);
    var a = S.project(C / 2 - .5, 0, N / 2), b = S.project(C / 2 + .5, 0, N / 2); self.T = Math.max(12, b.x - a.x); self.px = w; self.py = h; return true;
  };
  A.pick = function (px, py) { var v = S.ground(px, py, 0); return v ? { x: Math.floor(v.x), y: Math.floor(v.z) } : { x: -1, y: -1 }; };
  A.live = function () { return A.on && mode === 'board'; };
  A.leave = function (canvas) { canvas.classList.remove('is3d'); };

  var RB = MD.RAIN;
  function putTower(type, lvl, x, y, z, s, aim, time, o) {
    o = o || {}; var t = tower(type, lvl), ry = Math.PI / 2 - (aim || 0), p = o.pose, d = LG.TOWERS[type], sx = 1, sy = 1, dy = 0, kick = 0; if (p) { sx = p.sx; sy = p.sy; dy = -p.dy; kick = p.kick || 0; }
    var br = still() ? 1 : 1 + Math.sin(time * 2.1) * .008, face = d && d.uniq ? Math.sin(time * .5) * .22 : 0, op = { sx: sx, sy: sy * br, sz: sx, glow: o.glow || 0, alpha: o.alpha, flash: o.flash };
    t.body.put(x, y + dy, z, face, s, op);
    if (t.head) { var h = t.h, hy = h.y * s * sy + dy; if (h.spin) { t.head.put(x, y + hy + (still() ? 0 : Math.sin(time * 1.7) * .025), z, time * h.spin, s, op); } else if (h.turn) t.head.put(x - Math.cos(aim) * kick * .12, y + hy, z - Math.sin(aim) * kick * .12, ry, s, op); else t.head.put(x, y + hy, z, 0, s, { rz: still() ? 0 : Math.sin(time * 2.2) * .1, glow: o.glow, alpha: o.alpha }); }
  }
  A.icon = function (cv, kind, type, lvl, w, dpr) {
    if (!A.on || !S.frames) return false; var k = kind + type + (kind === 'tower' ? Math.min(2, lvl || 0) : ''), px = Math.round(w * dpr), im = icons[k];
    if (!im || im.width < px * .8) {
      var list = [];
      if (kind === 'tower') { var l = Math.max(0, Math.min(2, lvl | 0)), h = MD.headOf(type); list.push({ geo: geo('T' + type + l, function (b) { MD.T[type](b, l); }) }); if (h && h.h) list.push({ geo: geo('H' + type + l, function (b) { h.h.f(b, l, h.x); }), at: [0, h.h.y, 0], ry: .2 }); }
      else { list.push({ geo: geo('E' + type, MD.E[type]) }); if (type === 'moth') { list.push({ geo: geo('wingR', MD.parts.wing) }); list.push({ geo: geo('wingL', wingL) }); } if (type === 'guard') list.push({ geo: geo('shield', MD.parts.shield) }); }
      im = icons[k] = S.icon(list, Math.max(96, Math.min(200, px)), { ry: kind === 'tower' ? .35 : .4, pad: kind === 'tower' ? 1.05 : 1.08 }); if (!im) return false;
    }
    cv.width = cv.height = px; cv.getContext('2d').drawImage(im, 0, 0, px, px); return true;
  };
  // the lantern of a big moment (a new combination, a legend): the real model, large, turning and hopping on its own canvas
  // while that card is open. It is painted right before the garden's own picture, so the shared canvas never shows it.
  var hero = null;
  A.hero = function (cv, type, lvl, on) { if (!A.live()) return false; hero = { cv: cv, type: type, l: Math.max(0, Math.min(2, lvl | 0)), on: on, t: 0 }; return true; };
  function drawHero(dt) {
    if (!hero) return; var h = hero, cv = h.cv; if (!cv.isConnected || !h.on()) { hero = null; return; }
    var calm = still(), t = h.t += Math.min(.05, dt), g = cv.getContext('2d'), n = cv.width, up = Math.min(1, t / .7), pop = calm ? 1 : G.ease.back(up), hop = calm ? 0 : Math.max(0, Math.sin(t * 2.4)) * .045, sq = calm ? 0 : Math.cos(t * 4.8) * .012, hd = MD.headOf(h.type), list = [{ geo: geo('T' + h.type + h.l, function (b) { MD.T[h.type](b, h.l); }) }];
    if (hd && hd.h) list.push({ geo: geo('H' + h.type + h.l, function (b) { hd.h.f(b, h.l, hd.x); }), at: [0, hd.h.y, 0], ry: hd.h.spin && !calm ? t * hd.h.spin : .2 });
    var frames = S.frames; S.frames = 0; var im = S.icon(list, n, { ry: calm ? .35 : .35 + Math.sin(t * .9) * .55 + (1 - up) * 2.4, pad: 1.36, light: 1.5 }); S.frames = frames;   // no second garden picture: the frame's own one follows
    g.clearRect(0, 0, n, n); if (!im) return; var w = n * pop * (1 + sq), hh = n * pop * (1 - sq); g.drawImage(im, (n - w) / 2, (n - hh) * .62 - hop * n, w, hh);
    if (calm) return; g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 14; i++) { var u = (t * .32 + i * .619) % 1, a = i * 2.4 + t * .3, r = n * (.2 + .2 * ((i * .37) % 1)), x = n / 2 + Math.cos(a) * r, y = n * (.9 - u * .8), z = n * .02 * (.5 + (i % 3) * .3) * Math.sin(u * Math.PI); g.fillStyle = i % 3 ? '#ffe9a8' : '#ffffff'; g.globalAlpha = Math.sin(u * Math.PI) * .9; g.beginPath(); g.moveTo(x, y - z * 2); g.quadraticCurveTo(x, y, x + z * 2, y); g.quadraticCurveTo(x, y, x, y + z * 2); g.quadraticCurveTo(x, y, x - z * 2, y); g.quadraticCurveTo(x, y, x, y - z * 2); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function wingL(b) { b.at(0, 0, 0, MD.parts.wing, 0, 0, 0, [-1, 1, 1]); }

  // ---- effects that events ask for (x, y on the ground; h above it)
  A.burst = function (x, y, n, c, spd, size, life) { S.burst(x, .35, y, Math.min(n, 34), c, spd * .75, size * 1.15, (life || .5) * 1.15, { floor: PATH_Y + .03 }); };
  A.ring = function (x, y, r, c, life, w) { r = Math.min(r, 3.2); var m = /rgba?\((\d+),(\d+),(\d+)/.exec(c); S.ringOut(x, .07, y, r, m ? '#' + [m[1], m[2], m[3]].map(function (v) { return (+v + 256).toString(16).slice(1); }).join('') : c, (life || .4) * 1.1, (w || .06) * 1.7); };
  // a lantern is set down (big 0), two become one (1), a wonder is born (2). The sparks start around the lantern, not inside it
  A.pop = function (x, y, c, big) { if (still()) return; if (pops.length > 24) pops.shift(); pops.push({ x: x, y: y, c: c, big: big || 0, t: 0, wait: 0 }); };
  function sparkOut(p) {
    var n = (p.big ? 16 + p.big * 6 : 8), k; if (S.tier > 1 || S.parts.length > 260) n = Math.ceil(n / 3);
    for (k = 0; k < n; k++) { var a = (k + Math.random() * .8) / n * TAU, v = (p.big ? 1.5 : .9) + Math.random() * (.7 + p.big * .5), l = .42 + Math.random() * .3 + p.big * .08; S.parts.push({ x: p.x + Math.cos(a) * .4, y: .3 + Math.random() * .5, z: p.y + Math.sin(a) * .4, vx: Math.cos(a) * v, vy: (p.big ? 2.3 : 1.4) + Math.random() * 1.7, vz: Math.sin(a) * v, l: l, m: l, c: k % 3 ? p.c : '#fff6d2', s: (k % 2 ? .1 : .06) * (p.big ? 1.25 : 1), g: 7, k: k % 2 ? 6 : 0, add: 1, floor: PATH_Y + .03 }); }
  }
  function drawPops(Q, dt) {
    var now = S.time; gone = gone.filter(function (g) { return now - g.at < .25; });
    pops = pops.filter(function (p) {
      if (!p.t && p.big) { var best = -1, bd = 99; gone.forEach(function (g, i) { var d = Math.hypot(g.x - p.x, g.y - p.y); if (d > .3 && d < bd) { bd = d; best = i; } }); if (best >= 0) { p.from = gone.splice(best, 1)[0]; p.wait = .14; } }
      p.t += dt; if (p.t < p.wait) {   // the other lantern's light flies over first
        var u = p.t / p.wait, e = u * u, x = p.from.x + (p.x - p.from.x) * e, y = p.from.y + (p.y - p.from.y) * e, h = .5 + Math.sin(u * Math.PI) * .5, b = Math.max(0, u - .35); b *= b;
        Q.beam(p.from.x + (p.x - p.from.x) * b, .5 + Math.sin(Math.sqrt(b) * Math.PI) * .5, p.from.y + (p.y - p.from.y) * b, x, h, y, .16, p.from.c, .9, .8); Q.glow(x, h, y, .42, p.from.c, 1); Q.glow(x, h, y, .16, '#ffffff', 1); return true;
      }
      if (!p.done) { p.done = true; sparkOut(p); }
      var v = (p.t - p.wait) / (p.big ? .3 + p.big * .15 : .26), f = 1 - v; if (v >= 1) return false;
      Q.glow(p.x, .5, p.y, (p.big ? .95 + p.big * .2 : .6) * (.7 + v * .5), p.c, f * f); Q.glow(p.x, .55, p.y, (p.big ? .5 : .32) * f, '#fffbe6', f);
      if (p.big) Q.beam(p.x, .05, p.y, p.x, 1.1 + p.big * .5 + v * .6, p.y, .42 * f, p.c, .85 * f, .9);
      return true;
    });
  }
  A.smoke = function (x, y, c, n) { S.burst(x, .2, y, n || 6, c, .9, .16, .7, { kind: 11, g: -1, add: 0 }); };
  A.hit = function (e) { var c = e.kind === 'slow' ? '#c9eeff' : e.kind === 'spark' || e.kind === 'boom' ? '#ffcf8a' : '#fff7d4'; if (S.parts.length < 500) S.parts.push({ x: e.x, y: .35, z: e.y, vx: 0, vy: 0, vz: 0, l: .16, m: .16, c: c, s: .3, g: 0, k: 6, add: 1, floor: -9 }); };
  A.shake = function () {};   // the 3D camera never shakes; the setting for it is hidden while 3D is on

  // ------------------------------------------------------------ one frame
  A.draw = function (self, st, ui, dt, H) {
    var geoB, Q = S.quads, time = S.time, rules = LG.gardenRules(st), wasKey = boardKey; buildBoard(st.map, rules); geoB = board.geo; if (wasKey !== boardKey) { enters = {}; pops = []; gone = []; }
    var nowT = performance.now(); if (hero) drawHero((nowT - (hero.at || nowT)) / 1000); if (hero) hero.at = nowT;   // on its own clock: the garden stands still meanwhile
    S.begin(dt); time = still() ? 2 : S.time;
    var px = function (x) { return x + .5; }, col = H.lanternColor, i;
    board.posts.forEach(function (o, k) { var f = .9 + .1 * Math.sin(time * 3 + k * 2); Q.glow(o[0], .35, o[1] + .15, .85, '#ffb050', .95 * f); Q.flat(0, o[0], .03, o[1] + .1, 2.1, '#ff9a40', .75 * f); });
    // gates and the way the shadows walk
    geoB.paths.forEach(function (q, pi) {
      var a = q.pts[0], b = q.pts[1], x = Math.max(.1, Math.min(board.C - .1, a.x)), y = Math.max(.1, Math.min(board.N - .1, a.y)), hot = !!st.queue.length && st.queue[0].path === pi, c = hot ? '#ff5aa8' : '#8a5cff', horiz = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
      Q.raw(x, .42, y, horiz ? 0 : .5, 0, horiz ? .5 : 0, 0, .62, 0, c, .75 + .2 * Math.sin(time * 3), 0, 0, 1); Q.flat(0, x, -.05, y, 1.1, c, .5); if (hot && !still() && Math.random() < .3) S.burst(x, .5, y, 1, c, .7, .05, .8, { g: -1 });
      for (var d = (time * .55) % 1.6; d < q.total; d += 1.6) { var o = LG.pathPos(q, d), f = LG.pathPos(q, Math.min(q.total, d + .06)), an = Math.atan2(f.y - o.y, f.x - o.x); Q.flat(9, o.x, PATH_Y + .035, o.y, .17, '#ffe2a0', .38 * Math.min(1, d * 2, (q.total - d) * 1.5), .1, .6, .17, an + Math.PI / 2); }
    });
    // marks on the ground
    var sq = function (x, y, c, a, kind, w, s) { Q.flat(kind || 3, px(x), .025, px(y), s || .49, c, a, w || .09, .55); };
    if (ui && ui.cursor) sq(ui.cursor.x, ui.cursor.y, ui.cursor.carry ? '#ffdc7a' : '#d6efff', 1, ui.cursor.carry ? 8 : 3, .1);
    if (ui && ui.sel) { var s = ui.sel; if (s.range) { Q.flat(4, px(s.x), .02, px(s.y), s.range, s.bad ? '#ff6464' : '#ffe6a0', .1, .1, .7); Q.flat(2, px(s.x), .03, px(s.y), s.range, s.bad ? '#ff7878' : '#ffe6a0', .85, .035, .6); } sq(s.x, s.y, s.bad ? '#ff6b6b' : '#ffe7a0', 1); }
    if (ui && ui.targets) ui.targets.forEach(function (id) { var t = LG.towerById(st, id); if (t) { sq(t.x, t.y, '#8cffb8', .6 + .4 * Math.sin(time * 6), 3, .12); Q.flat(12, px(t.x), .02, px(t.y), .48, '#8cffb8', .16 + .1 * Math.sin(time * 6)); } });
    if (ui && ui.hint) { sq(ui.hint.x, ui.hint.y, '#ffe08a', 1, 3, .13); Q.flat(12, px(ui.hint.x), .02, px(ui.hint.y), .48, '#ffe08a', .35 + .2 * Math.sin(time * 4)); Q.face(9, px(ui.hint.x), .75 + Math.abs(Math.sin(time * 4)) * .15, px(ui.hint.y), .2, '#ffe08a', 1, .1, .3, -.2); }
    if (ui && ui.free) for (var gy = 0; gy < board.N; gy++) for (var gx = 0; gx < board.C; gx++) if (LG.isBuildable(st.map, gx, gy, rules) && !st.towers.some(function (t) { return t.x === gx && t.y === gy; })) sq(gx, gy, '#ffeebc', .26, 3, .06, .45);
    if (ui && ui.drag && ui.drag.inside && ui.drag.kind !== 'same') { var D = ui.drag, dc = { move: '#7dffd0', swap: '#ffc97a', blocked: '#ff6f80' }[D.kind]; sq(D.x, D.y, dc, 1, 3, .13); Q.flat(12, px(D.x), .02, px(D.y), .48, dc, .3); if (D.kind !== 'blocked') Q.beam(px(D.ox), .12, px(D.oy), px(D.x), .12, px(D.y), .05, dc, .9, 12, 13); if (D.kind === 'move') putTower(D.type, D.level, px(D.x), 0, px(D.y), 1, -1.2, time, { alpha: .55 }); }
    if (ui && ui.spark) ui.spark.forEach(function (id) { var t = LG.towerById(st, id); if (!t) return; for (var q = 0; q < 2; q++) { var sa = time * 2.4 + id * 1.7 + q * Math.PI; Q.face(6, t.cx + Math.cos(sa) * .4, .45 + Math.sin(sa * 1.3) * .22, t.cy + Math.sin(sa) * .4, .13, '#fff7d0', .55 + .45 * Math.sin(time * 6 + q + id)); } });
    if (ui && ui.ready) ui.ready.forEach(function (p, pi) {
      var a = LG.towerById(st, p.a), b = p.b != null ? LG.towerById(st, p.b) : null; [a, b].forEach(function (t) { if (!t) return; sq(t.x, t.y, p.col, .75 + .25 * Math.sin(time * 5 + pi), 8, .13); Q.face(9, t.cx, 1.25 + .09 * Math.abs(Math.sin(time * 4 + pi)), t.cy, .15, p.col, 1, .1, .2, -.15); });
      if (a && b) Q.beam(a.cx, .1, a.cy, b.cx, .1, b.cy, .045, p.col, .6, Math.hypot(a.cx - b.cx, a.cy - b.cy) * 14, 13);
    });
    (st.links || []).forEach(function (l, li) { var a = LG.towerById(st, l[0]), b = LG.towerById(st, l[1]), c = LG.COMBO_BY_ID[l[2]]; if (a && b && c) Q.beam(a.cx, .14, a.cy, b.cx, .14, b.cy, .1, c.color, .5 + .25 * Math.sin(time * 4 + li), .5); });
    // lanterns
    var pip = pool('pip', 420, MD.parts.pip, { shadow: false }), alive = {}, seen = st.towers.length;
    st.towers.forEach(function (t) {
      var c = col(t.type), kl = st.rules >= 4 ? LG.kupLv(st, t.type) : 0, g = st.rules >= 4 && t.g ? t.g : t.lvl + 1, k = t.id, d = LG.TOWERS[t.type], z = t.cy, x = t.cx; alive[k] = 1; spots[k] = [x, z, c]; if (enters[k] == null) enters[k] = S.time;
      var u = still() ? 1 : Math.min(1, (S.time - enters[k]) / .38), pose = H.pose(t.cx, t.cy, t.aim), want = t.aim || 0, la = lastAim[k] == null ? want : lastAim[k], df = Math.atan2(Math.sin(want - la), Math.cos(want - la)); la = lastAim[k] = la + df * Math.min(1, dt * 14);
      var s = (1.26 + Math.min(.2, Math.floor(kl / 10) * .035) + (d.uniq ? .08 + Math.min(.2, Math.max(0, g - 2) * .025) : 0)) * (u < 1 ? .4 + .6 * G.ease.back(u) : 1);
      putTower(t.type, t.lvl, x, u < 1 ? (1 - u) * (1 - u) * .7 : 0, z, s, la, time + k, { pose: pose, glow: .05 + .05 * Math.sin(time * 3 + k) + (pose && pose.fire ? .5 * pose.fire : 0) + Math.min(.35, kl / 160) });
      Q.flat(0, x, .03, z, .92 + Math.min(.3, kl / 90), c, .34 + .05 * Math.sin(time * 3 + k)); Q.glow(x, .42, z, .5, c, (d.uniq ? .1 : .22) + (pose && pose.fire ? .4 * pose.fire : 0));
      if (g <= 3) for (i = 0; i < g; i++) pip.put(x + (i - (g - 1) / 2) * .15, .1, z + .41, time * 1.5 + i, 1);
      if (kl >= 20) for (i = 0; i < Math.min(5, 2 + Math.floor(kl / 25)); i++) { var a = time * .86 + i / 5 * TAU; Q.glow(x + Math.cos(a) * .42, .35, z + Math.sin(a) * .42, .1, kl >= 50 ? '#fff4c7' : c, .9); }
      if (t.sh) { Q.flat(2, x, .04, z, .56, RB[Math.floor(time * 3 + k) % 6], .9, .1); for (i = 0; i < 4; i++) { var b = time * 1.3 + i * TAU / 4; Q.face(6, x + Math.cos(b) * .42, .55, z + Math.sin(b) * .42, .12, RB[i], .9); } }
      if (d.legend) { Q.flat(1, x, .035, z, .62 + .04 * Math.sin(time * 2), H.tierColor(d.tier), .8, .09); Q.beam(x, .1, z, x, 2.1, z, .24, H.tierColor(d.tier), .16 + .05 * Math.sin(time * 2 + k), .2); }
      if (t.type === 'bell') Q.flat(8, x, .02, z, 1.5, '#ffcf8a', .22 + .08 * Math.sin(time * 2.6), .025);
      if (t.type === 'icejail' || t.type === 'frost' || t.type === 'blizzard') { var fa = (time * .5 + k * .37) % 1; Q.glow(x + Math.sin(k * 5 + time) * .25, .9 - fa * .7, z + Math.cos(k * 3 + time) * .25, .05, '#ffffff', 1 - fa); }
    });
    for (var ek in enters) if (!alive[ek]) { if (spots[ek]) gone.push({ x: spots[ek][0], y: spots[ek][1], c: spots[ek][2], at: S.time }); delete spots[ek]; delete enters[ek]; delete lastAim[ek]; }
    drawPops(Q, dt);
    // lamp at the heart of the garden
    var goal = geoB.goal, frac = st.lives / st.maxLives, lc = frac <= .35 ? '#ff6a5a' : '#ffa850', fl = 1 + Math.sin(time * 5) * .06 + Math.sin(time * 11.3) * .03; lampPool().put(goal.x, PATH_Y + .1, goal.y, 0, 1, { glow: (frac <= .35 ? -.1 : .12) * fl, flash: self.lampHurt > 0 ? self.lampHurt * .5 : 0, rz: self.lampHurt > 0 && !still() ? Math.sin(time * 40) * .05 * self.lampHurt : 0 });
    lampLight.position.set(goal.x, 1.6, goal.y + .5); lampLight.color.set(lc); lampLight.intensity = (3 + frac * 7) * fl; Q.flat(0, goal.x, .04, goal.y, 1.7 + frac * .9, lc, .85 * fl); Q.glow(goal.x, .5, goal.y, .9, lc, .32 * fl); if (self.lampHurt > 0) Q.flat(1, goal.x, .05, goal.y, 1 + (1 - self.lampHurt) * 1.2, '#ff5a6a', self.lampHurt, .1);
    if (!still()) for (i = 0; i < 3; i++) { var eu = (time * .4 + i / 3) % 1; Q.glow(goal.x + Math.sin(time * 2 + i * 9) * .16 * eu, 1.2 + eu * .9, goal.y, .05, '#ffcf7a', 1 - eu); }
    (st.traps || []).forEach(function (p) { pool('trap', 60, MD.parts.trap).put(p.x, PATH_Y, p.y, p.x * 3, Math.min(1, Math.max(.2, (st.time - p.at) / .3))); });
    // shadows
    var bars = [];
    st.enemies.forEach(function (e) {
      var d = LG.ENEMIES[e.type], r = d.r * 1.1, frozen = e.frz > 0, w = frozen ? 1 : e.wob || 0, fly = d.flying, ry = Math.atan2(e.dx == null ? 0 : e.dx, e.dy == null ? 1 : e.dy), key = 'e' + e.id;
      var y = fly ? .62 + Math.sin(w * 2) * .06 : PATH_Y + .02, hop = fly || still() ? 0 : Math.abs(Math.sin(w * 2.2)) * .1 * (d.boss ? .5 : 1), sqz = still() ? 0 : Math.cos(w * 4.4) * .045;
      if (home[key] == null) home[key] = ry; ry = home[key] += Math.atan2(Math.sin(ry - home[key]), Math.cos(ry - home[key])) * Math.min(1, dt * 10);
      var o = { sy: 1 + sqz, sx: 1 - sqz * .6, flash: Math.min(.3, (e.flash || 0) * 3), frost: frozen ? .9 : e.slow > 0 ? .3 : 0, rz: still() ? 0 : Math.sin(w * 2.2) * .07, glow: 0 };
      enemy(e.type).put(e.x, y + hop, e.y, ry, r, o);
      if (e.type === 'moth') { var f = Math.sin(w * 9) * .75; pool('wingR', 90, MD.parts.wing).put(e.x, y + .02, e.y, ry, r, { rz: f, flash: o.flash, frost: o.frost }); pool('wingL', 90, wingL).put(e.x, y + .02, e.y, ry, r, { rz: -f, flash: o.flash, frost: o.frost }); }
      if (e.type === 'wisp') { Q.glow(e.x, y, e.y, .55, '#3fc8ff', .8); for (var tw = 1; tw < 4; tw++) Q.glow(e.x - (e.dx || 0) * tw * .17, y, e.y - (e.dy || 0) * tw * .17, .3 - tw * .06, '#3fb8ff', .5 / tw); }
      if (e.type === 'guard') { var sf = e.shMax ? e.sh / e.shMax : 0; if (sf > 0) { pool('shield', 90, MD.parts.shield).put(e.x, y + hop, e.y, ry, r, { alpha: .45 + sf * .55, glow: sf * .3 }); Q.glow(e.x, y + .3, e.y, .5, '#6fb0ff', sf * .4); } }
      if (frozen) pool('ice', 60, MD.parts.ice).put(e.x, y, e.y, e.id, r, { alpha: .62 });
      if (e.type === 'lord') { Q.flat(0, e.x, .0, e.y, 1.5, '#8a3cff', .55 + .15 * Math.sin(time * 3)); Q.glow(e.x, .9, e.y, 1.1, '#8a3cff', .3); }
      if (e.type === 'mender') Q.flat(1, e.x, 0, e.y, .5 + (time * .5 + e.id * .3) % 1 * .9, '#8be08b', .5 * (1 - (time * .5 + e.id * .3) % 1), .08);
      if (fly) Q.flat(7, e.x, .03, e.y, r * 1.3, '#000000', .45, .1, 0);
      var hp = e.hp / e.maxHp; if (hp < 1 || d.boss) bars.push([e.x, y + hop + r * (e.type === 'lord' ? 3.2 : e.type === 'mender' ? 2.8 : fly ? 1.3 : 2.3) + .1, e.y, Math.max(.24, r * 1.05), hp, d.boss]);
      home[key + 't'] = S.time;
    });
    if (S.frames % 240 === 0) for (var hk in home) if (hk.slice(-1) === 't' && S.time - home[hk] > 4) { delete home[hk]; delete home[hk.slice(0, -1)]; }
    (st.walk || []).forEach(function (w) { pool('goblin', 12, MD.parts.goblin).put(w.x, PATH_Y + Math.abs(Math.sin(time * 9)) * .12, w.y, Math.sin(time * 5) * .6, 1); Q.flat(0, w.x, .02, w.y, 1, '#4fffa0', .7); if (!still()) S.burst(w.x, .2, w.y, 1, '#7dffb0', .8, .07, .5, { g: -2 }); });
    // beams
    st.towers.forEach(function (t) {
      var bd = LG.TOWERS[t.type]; if (!t.beam || !bd || bd.kind !== 'beam') return; var e = null; for (var i = 0; i < st.enemies.length; i++) if (st.enemies[i].id === t.beam) { e = st.enemies[i]; break; } if (!e) return;
      var f = Math.min(1, t.beamT / (LG.effLv(st, t).ramp || 1)), c = col(t.type), y1 = .62, y2 = LG.ENEMIES[e.type].flying ? .62 : .22, w = .1 + f * .13;
      if (t.type === 'prism' || t.type === 'origin') for (i = 0; i < 6; i++) { var o = (i - 2.5) * .035; Q.beam(t.cx + o, y1, t.cy, e.x + o, y2, e.y, w * .45, RB[i], .75, .5); } else Q.beam(t.cx, y1, t.cy, e.x, y2, e.y, w * (t.type === 'sun' || t.type === 'bigsun' ? 1.6 : 1.15), c, .75 + f * .25, 1);
      Q.beam(t.cx, y1, t.cy, e.x, y2, e.y, w * .35, '#ffffff', .7 + f * .3, 1); Q.glow(e.x, y2 + .1, e.y, .34 + f * .3, c, .9); Q.glow(t.cx, y1, t.cy, .24, '#ffffff', .8); if (!still() && Math.random() < .35) S.burst(e.x, y2, e.y, 1, c, 1.6, .045, .35);
    });
    // shots
    var from = {}; st.towers.forEach(function (t) { from[t.id] = t.type; });
    st.shots.forEach(function (s) {
      var f = from[s.tower];
      if (s.k === 'arc') {
        var p = Math.min(1, s.t / s.dur), x, z, h;
        if (s.star) { var q = 1 - p * p; x = s.tx + q * 1.6; z = s.ty - q * 1.2; h = q * 5; pool('starshot', 40, MD.parts.starshot).put(x, h, z, p * 7, 1.2, { glow: 1 }); Q.beam(x, h, z, x + .55, h + 1.7, z - .4, .13, '#ffb8f0', .9, 1); Q.glow(x, h, z, .5, '#ffb8f0', .9); Q.flat(2, s.tx, .04, s.ty, s.splash * (1.25 - p * .45), '#ffb8f0', .3 + p * .6, .06); return; }
        x = s.sx + (s.tx - s.sx) * p; z = s.sy + (s.ty - s.sy) * p; h = .55 * (1 - p) + 1.45 * 4 * p * (1 - p);
        if (f === 'meteor') { pool('starshot', 40, MD.parts.starshot).put(x, h, z, p * 9, .85, { glow: .8, rx: p * 6 }); Q.glow(x, h, z, .36, '#ffb070', .9); if (!still()) S.burst(x, h, z, 1, '#ffb070', .3, .06, .4, { g: 0 }); } else pool('acorn', 60, MD.parts.acorn).put(x, h, z, p * 5, f === 'giant' ? 1.7 : 1.15, { rx: p * 9 });
        Q.flat(7, x, .03, z, .16, '#000000', .4, .1, 0); if (p > .55) Q.flat(1, s.tx, .04, s.ty, s.splash * (1.3 - p * .3), '#ffb45a', (p - .5) * 1.4, .05); return;
      }
      var an = Math.atan2(s.ly - s.y, s.lx - s.x), y = .36, c = Math.cos(an), n = Math.sin(an);
      if (s.bee || s.k === 'hive') { pool('bee', 90, MD.parts.bee, { shadow: false }).put(s.x, y + Math.sin(time * 14 + (s.id || s.tower)) * .05, s.y, Math.PI / 2 - an, s.bee ? 1.2 : f === 'swarm' ? 1 : .8); Q.glow(s.x, y, s.y, .2, '#ffd84a', .5); }
      else if (s.bow != null && f === 'rainbow') { for (var rb = 0; rb < 6; rb++) { var of = (rb - 2.5) * .045; Q.beam(s.x - n * of, y, s.y + c * of, s.x - c * .8 - n * of, y, s.y - n * .8 + c * of, .035, RB[rb], .95, .3); } Q.glow(s.x, y, s.y, .3, '#ffffff', 1); }
      else if (f === 'ember') { pool('shard', 90, MD.parts.shard, { shadow: false }).put(s.x, y, s.y, Math.PI / 2 - an, 1.3, { glow: .6 }); Q.beam(s.x, y, s.y, s.x - c * .5, y, s.y - n * .5, .08, '#9fe3ff', .8, .6); Q.glow(s.x, y, s.y, .26, '#7fd0ff', .8); }
      else { var sc = s.u ? col(s.u) : s.k === 'needle' ? '#fff0a0' : f === 'storm' ? '#8fc0ff' : col(f || 'spark'), len = s.k === 'needle' ? .85 : .45; Q.beam(s.x, y, s.y, s.x - c * len, y, s.y - n * len, s.k === 'needle' ? .05 : .1, sc, 1, 1); Q.glow(s.x, y, s.y, s.k === 'needle' ? .2 : .34, sc, 1); Q.glow(s.x, y, s.y, .1, '#ffffff', 1); }
    });
    (self.arcs || []).forEach(function (b) {
      var f = b.life / b.max, u = 1 - f, i, q;
      if (b.k === 'bow') { for (i = 0; i < 6; i++) for (q = 0; q < 6; q++) { var a = q / 6, e = (q + 1) / 6, H0 = function (v) { return .3 + Math.sin(v * Math.PI) * (.9 + i * .06); }; Q.beam(b.x + (b.x2 - b.x) * a, H0(a), b.y + (b.y2 - b.y) * a, b.x + (b.x2 - b.x) * e, H0(e), b.y + (b.y2 - b.y) * e, .035, RB[i], f, .3); } }
      else if (b.k === 'whirl') { for (i = 0; i < 3; i++) for (q = 0; q < 9; q++) { var w = b.r * (1 - u * .75), a0 = u * 9 + i * 2.09 + q * .32, a1 = a0 + .32, r0 = w * q / 9, r1 = w * (q + 1) / 9; Q.beam(b.x + Math.cos(a0) * r0, .12 + u * .3, b.y + Math.sin(a0) * r0, b.x + Math.cos(a1) * r1, .12 + u * .3, b.y + Math.sin(a1) * r1, .1, i % 2 ? '#e6f6ff' : '#5fb0ff', f, .7); } }
      else if (b.k === 'reap') { for (q = 0; q < 8; q++) { var v0 = -1.9 + u * 2.6 + q * .22; Q.beam(b.x + Math.cos(v0) * .6, .4, b.y + Math.sin(v0) * .6, b.x + Math.cos(v0 + .22) * .6, .4, b.y + Math.sin(v0 + .22) * .6, .15 * f * (q + 2) / 9, '#d8b8ff', 1, 1); } }
      else if (b.k === 'fly') { var es = u * u * (3 - 2 * u); Q.glow(b.x + (b.x2 - b.x) * es, .4 + Math.sin(u * Math.PI) * 1.1, b.y + (b.y2 - b.y) * es, .34, b.c, 1); Q.glow(b.x + (b.x2 - b.x) * es, .4 + Math.sin(u * Math.PI) * 1.1, b.y + (b.y2 - b.y) * es, .12, '#ffffff', 1); }
    });
    (self.bolts || []).forEach(function (b) { var f = b.life / b.max; for (var q = 2; q < b.p.length; q += 2) { var x = b.p[q - 2], z = b.p[q - 1], y = .5; for (var j = 1; j <= 4; j++) { var u = j / 4, k = j === 4 ? 0 : .3, nx = b.p[q - 2] + (b.p[q] - b.p[q - 2]) * u + (Math.random() - .5) * k, nz = b.p[q - 1] + (b.p[q + 1] - b.p[q - 1]) * u + (Math.random() - .5) * k, ny = .45 + (Math.random() - .5) * k; Q.beam(x, y, z, nx, ny, nz, .16 * f, b.c, f, 1); x = nx; z = nz; y = ny; } } });
    (self.flakes || []).forEach(function (fl) { var q = 1 - fl.life / fl.max; for (i = 0; i < 9; i++) { var a = i / 9 * TAU + fl.rot + q; Q.face(6, fl.x + Math.cos(a) * fl.r * (.3 + .7 * q), .25 + q * .3, fl.y + Math.sin(a) * fl.r * (.3 + .7 * q), .2, '#eaf8ff', 1 - q); } });
    (self.seals || []).forEach(function (e) { var u = e.age / .5; Q.flat(3, e.x, .04, e.y, .42 + u * .3, e.color, 1 - u, .1); });
    bars.forEach(function (b) { var c = b[4] > .5 ? '#7fe88a' : b[4] > .25 ? '#ffcf4a' : '#ff5f5f', h = b[5] ? .075 : .052; Q.face(10, b[0], b[1], b[2], b[3], c, 1, Math.max(0, b[4]), h / b[3], h); });
    if (!still() && seen + st.enemies.length < 90) for (i = 0; i < 22; i++) Q.glow((i * 2.7 + Math.sin(time * .3 + i * 2) * .8 + 30) % (board.C + 2) - 1, .5 + ((i * .37) % 1) * 1.1 + Math.sin(time * .8 + i) * .15, (i * 3.9 + Math.cos(time * .24 + i) * .8 + 30) % (board.N + 1), .07, '#d4ff7a', Math.max(0, .35 + .65 * Math.sin(time * 1.7 + i * 2.3)));
    return S.end(dt);
  };
  A.point = function (x, y, h) { return S.project(x, h || 0, y); };
  root.LG3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
