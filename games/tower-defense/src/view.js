/* 등불 정원 — how the garden lies on the screen.
 * The rules always run on the same 9x14 garden. On a wide screen the picture is turned over its diagonal, so shadows
 * walk from left to right and every tile is about twice as large. This file is the only place that knows about it:
 * render.js and garden-art.js draw through LGView (same names as LG), ui.js turns taps back into garden tiles with it.
 * Nothing here is saved, and no rule, seed or replay ever sees it. */
(function (root) {
  'use strict';
  var L = root.LG, wide = false, V = Object.create(L);
  function pt(p) { return { x: p.y, y: p.x }; }
  function turned(g) {
    if (g.turned) return g.turned;
    var grid = [], x, y;
    for (x = 0; x < L.COLS; x++) { grid.push([]); for (y = 0; y < L.ROWS; y++) grid[x].push(g.grid[y][x]); }
    var paths = g.paths.map(function (p) {
      return { pts: p.pts.map(pt), total: p.total, segs: p.segs.map(function (s) { return { ax: s.ay, ay: s.ax, dx: s.dy, dy: s.dx, len: s.len, start: s.start }; }) };
    });
    var t = { grid: grid, paths: paths, goal: pt(g.goal), flyStarts: g.flyStarts.map(pt) };
    Object.defineProperty(g, 'turned', { value: t });
    return t;
  }
  Object.defineProperty(V, 'COLS', { get: function () { return wide ? L.ROWS : L.COLS; } });
  Object.defineProperty(V, 'ROWS', { get: function () { return wide ? L.COLS : L.ROWS; } });
  V.mapGeo = function (map, rules) { var g = L.mapGeo(map, rules); return wide ? turned(g) : g; };
  V.isBuildable = function (map, x, y, rules) { return wide ? L.isBuildable(map, y, x, rules) : L.isBuildable(map, x, y, rules); };
  V.effLv = function (st, t) { return L.effLv(st.asRules || st, t.asRules || t); };
  V.isWide = function () { return wide; };
  V.setWide = function (on) { wide = !!on; };
  // a tile or step on the screen <-> the same tile or step in the rules (the turn is its own inverse)
  V.tile = function (x, y) { return wide ? { x: y, y: x } : { x: x, y: y }; };
  function over(src, map) {
    var o = Object.create(src);
    for (var k in map) if (src[map[k]] !== undefined) o[k] = src[map[k]];
    return o;
  }
  var EV = { x: 'y', y: 'x', x2: 'y2', y2: 'x2', tx: 'ty', ty: 'tx', fx: 'fy', fy: 'fx' };
  var AT = { x: 'y', y: 'x' }, LAMP = { x: 'y', y: 'x', cx: 'cy', cy: 'cx' }, FOE = { x: 'y', y: 'x', dx: 'dy', dy: 'dx' };
  var SHOT = { x: 'y', y: 'x', lx: 'ly', ly: 'lx', sx: 'sy', sy: 'sx', tx: 'ty', ty: 'tx' }, DRAG = { x: 'y', y: 'x', ox: 'oy', oy: 'ox' };
  // what the renderer reads each frame, seen from the turned side
  V.state = function (st) {
    if (!wide) return st;
    var v = Object.create(st);
    v.asRules = st;
    v.towers = st.towers.map(function (t) { var o = over(t, LAMP); o.asRules = t; o.aim = Math.PI / 2 - (t.aim || 0); return o; });
    v.enemies = st.enemies.map(function (e) { return over(e, FOE); });
    v.shots = st.shots.map(function (s) { return over(s, SHOT); });
    if (st.walk) v.walk = st.walk.map(function (w) { return over(w, AT); });
    if (st.traps) v.traps = st.traps.map(function (w) { return over(w, AT); });
    return v;
  };
  V.ui = function (ui) {
    if (!wide || !ui) return ui;
    var v = Object.create(ui);
    ['sel', 'hint', 'cursor'].forEach(function (k) { if (ui[k]) v[k] = over(ui[k], AT); });
    if (ui.drag) v.drag = over(ui.drag, DRAG);
    return v;
  };
  V.event = function (e) {
    if (!wide || e.x == null) return e;
    var o = over(e, EV);
    if (e.pts) { o.pts = []; for (var i = 0; i < e.pts.length; i += 2) o.pts.push(e.pts[i + 1], e.pts[i]); }
    return o;
  };
  root.LGView = V;
})(typeof window !== 'undefined' ? window : globalThis);
