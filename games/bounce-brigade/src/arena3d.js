/* 통통 원정대 3D — the board as a real, lit table. ui.js keeps every rule, time and word on its own canvas; this file presents the 3D scene on that same canvas.
 * Height 0 is the plane the balls fly in, and the top face of every block lies in it: the camera looks straight down on that plane, so a point
 * (x, y) of the board is the same point on screen and aiming stays exact. Blocks hang down into the table; a fixed shear shows their fronts. */
(function (root) {
  'use strict';
  var doc = root.document, P = root.G3P, G, M, S = null, U = 24, SHEAR = .42, A = { on: false, stage: null }, pools = {}, board = {}, land = '', view = { w: 0, h: 0 }, last = '', lamp;
  var BALL = { n: '#fff6e4', fire: '#ff7a30', ice: '#7fd8ff', thunder: '#ffdc3c', split: '#b084ff', pierce: '#4fe09c', heavy: '#8d97a6' };
  // floor a and b, side wall, sky glow, accent
  var LAND = {
    meadow: { f: ['#1c4a34', '#3f7c40'], path: '#7c6644', blade: '#86b850', leaf: ['#1c5a38', '#7cc04c'], wall: '#a87c4c', sky: ['#4fa8c8', '#f0ecc8', '#2c5a48'], sun: '#fff0c8', acc: '#ffd86a' }, cave: { f: ['#2c2c58', '#4a4684'], wall: '#54508a', sky: ['#3a3c88', '#a890e0', '#1c1c40'], sun: '#d8ccff', acc: '#a8f0ff' },
    snow: { f: ['#34587c', '#6c9cbc'], path: '#8cb4cc', wall: '#b8d0e0', sky: ['#5c9cd8', '#f4faff', '#48708c'], sun: '#fff8ec', acc: '#ffffff' }, castle: { f: ['#4a5478', '#6c78a0'], wall: '#a4a8c0', sky: ['#6c8cd0', '#ffe8d8', '#3c4468'], sun: '#fff0dc', acc: '#ffd890' },
    desert: { f: ['#5c3a30', '#9a683c'], path: '#a87c50', wall: '#d0a468', sky: ['#c88858', '#ffe8b8', '#6c4430'], sun: '#ffe0a8', acc: '#7ad8b0' }, sea: { f: ['#1c5474', '#2c84a0'], wall: '#4c98a8', sky: ['#2c90c0', '#c8fff4', '#143c5c'], sun: '#d8fcff', acc: '#ff9aa8' },
    volcano: { f: ['#3c2430', '#643438'], wall: '#54343c', sky: ['#a04838', '#ffc890', '#30181c'], sun: '#ffd0a0', acc: '#ff7a30' }, stars: { f: ['#241c50', '#44327c'], wall: '#6c58b0', sky: ['#4838a0', '#e0b8ff', '#181038'], sun: '#ecdcff', acc: '#ffe98a' }
  };
  var FACE = { slime: ['#46b04a', '#a4f07c'], bat: ['#7a50d0', '#c8a4ff'], beetle: ['#148c88', '#5ce0c8'], bomb: ['#d03c34', '#ff8c68'], golem: ['#7c8088', '#c4c4b8'], imp: ['#e07420', '#ffc05c'], crate: ['#9c6030', '#dca05c'] };
  var H = .52;     // how deep a block reaches into the table
  function tile(b, h, rad, bv, o) { var q = .5 - bv, s = new G.T.Shape(), k = q - rad; s.moveTo(-k, -q); s.lineTo(k, -q); s.quadraticCurveTo(q, -q, q, -k); s.lineTo(q, k); s.quadraticCurveTo(q, q, k, q); s.lineTo(-k, q); s.quadraticCurveTo(-q, q, -q, k); s.lineTo(-q, -k); s.quadraticCurveTo(-q, -q, -k, -q); b.plate(s, h - bv * 2, Object.assign({ bevel: bv, seg: 4, rot: [-Math.PI / 2, 0, 0], at: [0, -h / 2, 0] }, o)); }
  function slab(b, c, c2, m, o) { tile(b, H, o && o.r || .2, .055, { c: P.mix(c, '#203040', .12), c2: P.mix(c, c2, .5), m: m || [.32, 0, 0, 0] }); }
  // faces look up at the camera: x to the right, z down the board, y towards the viewer
  function eye(b, x, z, r, o) { o = o || {}; b.ball(r, { at: [x, .0, z], s: [1, .5, 1.1], c: '#ffffff', m: M.glaze, seg: 12 }); b.ball(r * .58, { at: [x + r * .12, r * .32, z + r * .12], s: [1, .5, 1.1], c: '#1c1430', m: M.glaze, seg: 9 }); b.ball(r * .2, { at: [x + r * .3, r * .62, z - r * .14], c: '#ffffff', m: M.glow, seg: 6 }); if (o.brow) b.box(r * 1.7, .06, r * .5, { at: [x, r * .4, z - r * 1.0], rot: [0, x < 0 ? -.35 : .35, 0], c: o.brow, r: .02 }); }
  function pair(b, z, r, d, o) { eye(b, -d, z, r, o); eye(b, d, z, r, o); }
  var MAKE = {
    slime: function (b) { var c = FACE.slime; slab(b, c[0], c[1], [.16, 0, .05, 0], { r: .24 }); b.ball(.42, { at: [0, -.16, -.02], s: [1, .55, .92], c: c[0], c2: P.mix(c[0], c[1], .6), m: [.12, 0, .04, 0], seg: 18 }); b.at(0, .07, 0, function () { pair(b, -.08, .13, .19); }); b.tube([[-.1, .1, .17], [0, .1, .23], [.1, .1, .17]], .026, { c: '#17402c' }); b.ball(.06, { at: [-.29, .02, -.26], c: '#f0ffe0', m: M.glow, seg: 7 }); },
    bat: function (b) { var c = FACE.bat; slab(b, c[0], c[1], M.satin); [-1, 1].forEach(function (s) { b.plate([[0, 0], [s * .3, -.06], [s * .16, .32]], .1, { at: [s * .17, 0, -.24], rot: [-Math.PI / 2, 0, 0], c: '#54308c', c2: c[1] }); b.tube([[s * .22, .02, .1], [s * .36, .06, .0], [s * .46, .02, .2]], .045, { c: '#54308c' }); b.cone(.04, .12, { at: [s * .08, .04, .27], rot: [Math.PI / 2, 0, 0], c: '#ffffff', m: M.glaze, seg: 7 }); }); pair(b, -.02, .125, .18, { brow: '#3c2068' }); b.tube([[-.13, .04, .2], [0, .05, .23], [.13, .04, .2]], .022, { c: '#2a1448' }); },
    beetle: function (b) { var c = FACE.beetle; slab(b, '#0f5f64', c[0], M.satin); b.ball(.43, { at: [0, -.12, .06], s: [1, .5, .92], c: c[0], c2: c[1], m: [.14, .35, 0, 0], seg: 20 }); b.box(.03, .05, .56, { at: [0, .085, .14], c: '#0c4448', r: .01 }); [[-.2, .24], [.2, .24], [-.26, .02], [.26, .02]].forEach(function (q) { b.ball(.06, { at: [q[0], .045, q[1]], s: [1, .4, 1], c: '#0c4448', seg: 8 }); }); b.ball(.22, { at: [0, -.02, -.3], s: [1.25, .5, .75], c: '#0c4c54', m: M.satin, seg: 14 }); [-1, 1].forEach(function (s) { b.tube([[s * .1, .05, -.38], [s * .2, .08, -.44], [s * .28, .06, -.42]], .022, { c: '#ffd86a', m: M.metal }); }); pair(b, -.29, .1, .13); },
    bomb: function (b) { var c = FACE.bomb; slab(b, c[0], c[1], M.satin); b.ball(.35, { at: [0, -.06, .05], s: [1, .75, 1], c: '#2c2434', c2: '#5c4c68', m: [.16, .5, 0, 0], seg: 20 }); b.cyl(.09, .11, .1, { at: [.2, .16, -.2], rot: [-.8, 0, -.7], c: '#c8a060', m: M.metal, seg: 10 }); b.tube([[.23, .2, -.23], [.34, .24, -.3], [.38, .2, -.4]], .026, { c: '#f0e0b0' }); b.ball(.08, { at: [.38, .2, -.41], c: '#ffe070', m: M.glow, seg: 9 }); pair(b, .06, .095, .13); b.ball(.05, { at: [-.17, .17, -.12], c: '#ffffff', m: M.glow, seg: 7 }); },
    golem: function (b) { var c = FACE.golem; slab(b, c[0], c[1], M.matte, { r: .08 }); [[-.28, -.28, .2], [.27, -.3, .22], [-.32, .28, .18], [.3, .26, .24], [0, .33, .2]].forEach(function (q, i) { b.rock(q[2], { at: [q[0], -.05, q[1]], s: [1.1, .6, 1], c: c[0], c2: c[1], seed: i * 7 + 2 }); }); b.box(.62, .1, .1, { at: [0, .05, -.18], c: '#5c6068', r: .03 }); [-1, 1].forEach(function (s) { b.box(.16, .05, .1, { at: [s * .16, .05, .0], c: '#9ff0ff', m: M.glow, r: .02 }); }); b.box(.26, .04, .05, { at: [0, .04, .17], c: '#3c4048', r: .01 }); b.ball(.1, { at: [-.36, .0, -.38], s: [1.3, .5, 1], c: '#7cb85c', seg: 8 }); },
    imp: function (b) { var c = FACE.imp; slab(b, c[0], c[1], M.satin); [-1, 1].forEach(function (s) { b.tube([[s * .22, .02, -.26], [s * .32, .1, -.36], [s * .27, .16, -.47]], .06, { c: '#7c2c18', c2: '#ffe0a0', t1: .2 }); b.ball(.07, { at: [s * .33, .0, .13], s: [1, .4, .8], c: '#ff8c6c', seg: 8 }); }); pair(b, -.04, .13, .18, { brow: '#7c2c18' }); b.box(.3, .05, .09, { at: [0, .03, .21], c: '#5c1c18', r: .04 }); b.cone(.035, .08, { at: [-.08, .06, .22], rot: [Math.PI / 2, 0, 0], c: '#fff', seg: 6 }); b.cone(.035, .08, { at: [.08, .06, .22], rot: [Math.PI / 2, 0, 0], c: '#fff', seg: 6 }); },
    crate: function (b) { var c = FACE.crate; slab(b, c[0], c[1], M.matte, { r: .06 }); [-1, 0, 1].forEach(function (i) { b.box(.94, .05, .02, { at: [0, .0, i * .22], c: '#5c3418', r: .005 }); }); [-1, 1].forEach(function (s) { b.box(.13, .1, 1.0, { at: [s * .33, .0, 0], c: '#ffcc50', m: M.metal, r: .02 }); }); b.box(1, .09, .16, { at: [0, .0, 0], c: '#ffd860', m: M.metal, r: .02 }); b.box(.24, .12, .26, { at: [0, .05, .02], c: '#fff0b0', m: M.metal, r: .04 }); b.cyl(.04, .04, .06, { at: [0, .12, .02], c: '#4c2c14', seg: 9 }); },
    ball: function (b) { b.ball(.36, { at: [0, -.1, 0], c: '#c8f4ff', c2: '#ffffff', m: [.08, .1, .25, 0], seg: 20 }); b.box(.34, .06, .1, { at: [0, .25, 0], c: '#1c7c8c', m: M.satin, r: .02 }); b.box(.1, .06, .34, { at: [0, .25, 0], c: '#1c7c8c', m: M.satin, r: .02 }); b.ring(.41, .05, { at: [0, -.12, 0], rot: [Math.PI / 2, 0, 0], c: '#ffd86a', m: M.metal }); },
    heart: function (b) { [-1, 1].forEach(function (s) { b.ball(.21, { at: [s * .15, -.05, -.1], s: [1, .7, 1], c: '#ff5c8c', c2: '#ffb4cc', m: M.glaze, seg: 14 }); }); b.cone(.3, .4, { at: [0, -.05, .15], rot: [Math.PI / 2, 0, 0], s: [1.08, 1, .62], c: '#ff5c8c', c2: '#ff8cac', m: M.glaze, seg: 16 }); },
    // the thin wall: one small creature, tinted by how tough it is
    wall: function (b) { tile(b, .8, .2, .06, { c: '#d8d8d8', c2: '#ffffff', m: [.26, 0, 0, 0] }); [-1, 1].forEach(function (s) { b.ball(.15, { at: [s * .2, .0, -.1], s: [1, .5, 1.1], c: '#ffffff', m: M.glow, seg: 7 }); b.ball(.085, { at: [s * .2 + .03, .07, -.07], s: [1, .5, 1.2], c: '#140c24', m: M.glaze, seg: 6 }); }); },
    armor: function (b) { tile(b, .8, .08, .06, { c: '#c8c8c8', c2: '#ffffff', m: [.24, .55, 0, 0] }); b.box(.7, .1, .3, { at: [0, .0, -.06], c: '#1c1c2c', r: .03 }); [-1, 1].forEach(function (s) { b.box(.17, .06, .13, { at: [s * .18, .06, -.06], c: '#ffffff', m: M.glow, r: .02 }); }); },
    furnace: function (b) { tile(b, .8, .2, .06, { c: '#c0b8b0', c2: '#ffffff', m: M.satin }); b.ball(.3, { at: [0, -.06, .02], s: [1, .5, 1], c: '#2c2434', m: M.glaze, seg: 11 }); b.ball(.1, { at: [.26, .08, -.28], c: '#ffd860', m: M.glow, seg: 7 }); [-1, 1].forEach(function (s) { b.ball(.075, { at: [s * .12, .08, .0], s: [1, .5, 1.2], c: '#ffffff', m: M.glow, seg: 6 }); }); },
    wing: function (b) { tile(b, .8, .2, .06, { c: '#c8c0d8', c2: '#ffffff', m: M.satin }); [-1, 1].forEach(function (s) { b.cone(.13, .26, { at: [s * .28, .02, -.4], rot: [-Math.PI / 2, 0, 0], c: '#e0d8f0', seg: 6 }); b.ball(.14, { at: [s * .2, .0, -.02], s: [1, .5, 1.1], c: '#ffffff', m: M.glow, seg: 7 }); b.ball(.08, { at: [s * .2, .07, .02], s: [1, .5, 1.2], c: '#140c24', m: M.glaze, seg: 6 }); }); },
    fuse: function (b) { b.box(1, .5, 1, { at: [0, -.25, 0], r: .12, c: '#7c5820', c2: '#ffd86a', m: M.metal }); b.box(.66, .12, .66, { at: [0, .0, 0], r: .06, c: '#4c3410', c2: '#8c6420' }); [-1, 1].forEach(function (s) { b.cone(.17, .2, { at: [s * .2, .06, 0], rot: [0, 0, -s * Math.PI / 2], s: [1, 1, .6], c: '#fff0b0', m: M.glow, seg: 4 }); }); }
  };
  // bosses fill a box one unit high; w is their width in the same units
  function crown(b, z, s) { b.at(0, .16, z, function () { b.box(.66, .16, .16, { at: [0, 0, 0], c: '#f0a820', c2: '#ffe880', m: M.metal, r: .03 }); [-1, 0, 1].forEach(function (i) { b.cone(.11, .26, { at: [i * .24, 0, -.18], rot: [-Math.PI / 2, 0, 0], c: '#ffd850', m: M.metal, seg: 8 }); b.ball(.055, { at: [i * .24, .03, -.32], c: i ? '#7cf0ff' : '#ff6c8c', m: M.glow, seg: 8 }); }); }, 0, 0, 0, s || 1); }
  var BOSS = {
    meadow: function (b, w) { b.ball(.5, { at: [0, -.12, .08], s: [w * .9, .75, .82], c: '#2f9444', c2: '#a8f47c', m: [.12, 0, .06, 0], seg: 28 }); b.ball(.3, { at: [-w * .33, -.2, .3], c: '#3fa84c', c2: '#a8f47c', m: M.glaze, seg: 14 }); b.ball(.26, { at: [w * .35, -.2, .32], c: '#3fa84c', c2: '#a8f47c', m: M.glaze, seg: 14 }); b.at(0, .24, .06, function () { pair(b, 0, .13, .24); b.tube([[-.16, .02, .2], [0, .03, .28], [.16, .02, .2]], .03, { c: '#144028' }); }); crown(b, -.3, 1); },
    cave: function (b, w) { P.range(8, function (i) { var s = i < 4 ? -1 : 1, k = i % 4, z = -.3 + k * .2; b.tube([[s * .25, .05, z * .6], [s * w * .33, .2, z - .1], [s * w * .47, -.15, z + .12]], .05, { c: '#2c1c50', c2: '#8c6cd8', seg: 8 }); }); b.ball(.4, { at: [0, .0, -.1], s: [1.15, .75, .95], c: '#3c2874', c2: '#8c6cd8', m: M.satin, seg: 22 }); b.ball(.26, { at: [0, .08, .26], s: [1.2, .75, .9], c: '#50369c', c2: '#a488f0', seg: 16 }); [[-.13, .18, .085], [.13, .18, .085], [-.25, .28, .05], [.25, .28, .05], [-.07, .34, .045], [.07, .34, .045]].forEach(function (q) { b.ball(q[2], { at: [q[0], .27, q[1]], s: [1, .5, 1], c: '#ff6c9c', m: M.glow, seg: 9 }); }); b.star(4, .16, .06, .05, { at: [0, .31, -.14], rot: [-Math.PI / 2, 0, 0], c: '#ffd86a', m: M.glow }); },
    snow: function (b, w) { b.box(w * .58, .6, .92, { at: [0, -.1, .02], r: .2, c: '#8cb4d8', c2: '#f4fbff', m: M.satin }); [-1, 1].forEach(function (s) { b.ball(.24, { at: [s * w * .37, -.06, .16], s: [1, .9, 1.25], c: '#9cc4e4', c2: '#ffffff', seg: 14 }); }); b.box(w * .4, .1, .36, { at: [0, .2, -.06], r: .05, c: '#3c5c84' }); b.at(0, .25, -.05, function () { pair(b, 0, .1, .2); }); [-.3, 0, .3].forEach(function (x, i) { b.gem(.1, .34, { at: [x * w * .7, .1, -.44], rot: [-1.3, 0, x], c: '#6cc8f0', c2: '#e8fcff', m: M.glow, seg: 5 }); }); b.box(.4, .06, .08, { at: [0, .22, .3], r: .02, c: '#4c6c94' }); },
    castle: function (b, w) { b.box(w * .54, .6, .9, { at: [0, -.1, .04], r: .16, c: '#6c7c9c', c2: '#dce4f8', m: M.metal }); b.box(w * .42, .1, .16, { at: [0, .2, -.06], r: .03, c: '#1c2234' }); [-1, 1].forEach(function (s) { b.ball(.055, { at: [s * .16, .25, -.06], c: '#ffe07a', m: M.glow, seg: 9 }); b.ball(.2, { at: [s * w * .33, .0, .16], c: '#7c8cac', c2: '#e4ecff', m: M.metal, seg: 14 }); }); b.box(.08, .1, .7, { at: [0, .22, .12], r: .02, c: '#ffd86a', m: M.metal }); [0, 1, 2].forEach(function (i) { b.ball(.17 - i * .02, { at: [.1 + i * .15, .2, -.36 - i * .02], s: [1.2, .7, .8], c: '#e04858', c2: '#ff98a0', seg: 11 }); }); [-.24, .24].forEach(function (x) { b.box(.24, .06, .05, { at: [x, .21, .26], r: .01, c: '#4c5878' }); }); },
    desert: function (b, w) { P.range(4, function (i) { b.ball(.26 - i * .02, { at: [0, -.02, .22 - i * .17], s: [1.5 - i * .15, .7, .7], c: '#a86428', c2: '#ffc46c', m: M.satin, seg: 16 }); }); b.tube([[0, .1, -.32], [.3, .34, -.42], [.42, .5, -.2], [.26, .56, -.06]], .08, { c: '#b87434', c2: '#ffd080' }); b.cone(.08, .2, { at: [.2, .54, .02], rot: [Math.PI / 2, 0, .5], c: '#ff5c5c', m: M.glow, seg: 8 }); [-1, 1].forEach(function (s) { b.tube([[s * .3, .0, .22], [s * w * .33, .08, .1], [s * w * .38, .08, .3]], .07, { c: '#a86428', c2: '#ffc46c' }); b.ball(.17, { at: [s * w * .39, .06, .34], s: [1, .7, 1.2], c: '#c47c38', c2: '#ffd88c', m: M.satin, seg: 13 }); P.range(3, function (i) { b.tube([[s * .3, 0, .1 - i * .13], [s * .52, .1, .06 - i * .16], [s * .66, -.15, .12 - i * .16]], .035, { c: '#8c5020' }); }); }); b.at(0, .18, .3, function () { pair(b, 0, .09, .14); }); },
    sea: function (b, w) { P.range(8, function (i) { var s = i < 4 ? -1 : 1, k = i % 4; b.tube([[s * .15, 0, .15], [s * (.35 + k * .1) * w * .7, .06, .05 + k * .1], [s * (.3 + k * .06) * w, -.1, .3 + (3 - k) * .05], [s * (.22 + k * .07) * w, .0, .44]], .065, { c: '#c0406c', c2: '#ff9cb4' }); }); b.ball(.42, { at: [0, .06, -.1], s: [1.15, .8, .92], c: '#cc4874', c2: '#ffacc0', m: M.glaze, seg: 24 }); [[-.2, -.3], [.24, -.26], [.02, -.38]].forEach(function (q) { b.ball(.07, { at: [q[0], .32, q[1]], s: [1, .4, 1], c: '#ffd0dc', seg: 8 }); }); b.at(0, .34, .02, function () { pair(b, 0, .13, .2); }); },
    volcano: function (b, w) { b.ball(.5, { at: [0, -.05, .02], s: [w * .62, .75, .84], c: '#4c2828', c2: '#a04c34', seg: 26 }); [[0, 0, .22], [-.36, -.02, .16], [.36, -.02, .16], [-.18, -.25, .13], [.18, -.25, .13], [-.18, .24, .13], [.18, .24, .13]].forEach(function (q) { b.cyl(q[2] * .72, q[2], .14, { at: [q[0], .3 - Math.abs(q[0]) * .2, q[1]], c: '#6c3430', c2: '#d0643c', seg: 6 }); b.cyl(q[2] * .5, q[2] * .5, .04, { at: [q[0], .38 - Math.abs(q[0]) * .2, q[1]], c: '#ffb040', m: M.glow, seg: 6 }); }); b.ball(.19, { at: [0, .0, .4], s: [1.15, .8, .9], c: '#c0603c', c2: '#ffb080', seg: 14 }); b.at(0, .14, .42, function () { pair(b, 0, .07, .1); }); [-1, 1].forEach(function (s) { [-.25, .28].forEach(function (z) { b.ball(.14, { at: [s * w * .33, -.15, z], s: [1.3, .7, 1], c: '#a85038', c2: '#f0946c', seg: 11 }); }); }); },
    stars: function (b, w) { b.ball(.46, { at: [0, -.12, .18], s: [w * .6, .7, .66], c: '#4c2c9c', c2: '#a47cf0', m: M.satin, seg: 24 }); b.ball(.28, { at: [0, .06, .04], s: [1, .8, .95], c: '#f0c8a0', c2: '#ffe8cc', seg: 18 }); b.cyl(.42, .44, .07, { at: [0, .16, -.12], c: '#3c2088', c2: '#7c58d8', seg: 26 }); b.cone(.27, .5, { at: [.05, .22, -.3], rot: [-1.1, 0, -.2], c: '#4c2c9c', c2: '#b48cff', seg: 18 }); b.star(5, .12, .05, .05, { at: [.05, .4, -.2], rot: [-1.2, 0, 0], c: '#ffe880', m: M.glow }); b.at(0, .27, .1, function () { pair(b, 0, .075, .12); }); b.cone(.2, .3, { at: [0, .16, .32], rot: [Math.PI / 2, 0, 0], c: '#f4f0ff', c2: '#ffffff', seg: 12 }); b.tube([[w * .3, 0, .42], [w * .34, .15, -.24]], .04, { c: '#c89850' }); b.gem(.12, .26, { at: [w * .345, .2, -.36], rot: [-1.4, 0, 0], c: '#7cf0ff', c2: '#ffffff', m: M.glow, seg: 6 }); }
  };
  function geo(k) { var p = k.split(':'); return G.make(function (b) { if (p[0] === 'boss') (BOSS[p[1]] || BOSS.meadow)(b, +p[2]); else MAKE[k](b); }); }
  function pool(k, f, max, o) { return pools[k] || (pools[k] = S.pool(f ? G.make(f) : geo(k), max || (/wall|armor|furnace|wing/.test(k) ? 1000 : /boss/.test(k) ? 3 : 320), o)); }
  function balls() { return pool('orb', function (b) { b.ball(1, { c: '#ffffff', m: [.12, .12, .16, 0], seg: 16 }); }, 700); }
  function half(k) { return pool('half' + k, function (b) { b.lathe([[0, 1], [.38, .92], [.71, .71], [.92, .38], [1, 0], [.0, 0]].reverse(), { c: '#ffffff', m: [.12, .12, .22, 0], seg: 16 }); }, 160); }

  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; M = G.M; P.use();
    S = A.stage = new G.Stage({ fov: 11, quads: 1800, shadow: 9, sky: LAND.meadow.sky, onLost: function () { A.on = false; S.canvas.remove(); last = ''; } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; land = ''; }); lamp = S.point('#ffe0a8', 0, 8, 0, 1, 0);
    S.camera.up.set(0, 0, -1); Object.keys(MAKE).forEach(function (k) { pool(k); }); balls(); half(0); cannon(); setLand('meadow', 360, 480, false); S.size(64, 64); fit(360, 480); S.warm().then(function () { A.on = true; if (A.ready) A.ready(); });
  });
  function cannon() { board.gun = S.mesh(G.make(function (b) { b.cyl(.62, .7, .22, { at: [0, -.3, 0], c: '#5c3c20', c2: '#b08048', seg: 24 }); b.ring(.62, .07, { at: [0, -.19, 0], rot: [Math.PI / 2, 0, 0], c: '#ffcc60', m: M.metal }); [-1, 1].forEach(function (s) { b.box(1.1, .16, .1, { at: [.28, -.04, s * .36], r: .03, c: '#c88c38', c2: '#ffe090', m: M.metal }); b.cyl(.09, .09, .24, { at: [-.22, -.04, s * .36], c: '#ffe8a0', m: M.metal, seg: 10 }); }); b.ring(.36, .07, { at: [.78, -.04, 0], rot: [0, Math.PI / 2, 0], c: '#ffd870', m: M.metal }); })); }

  // ------------------------------------------------------------ the camera: straight above the plane of the balls, with a fixed shear
  function fit(w, h) {
    view.w = w; view.h = h; var c = S.camera, d = h / 2 / U / Math.tan(5.5 * Math.PI / 180); S.rig.ease = 60; S.cam(G.V(0, d, 0), G.V(0, 0, 0), true); S.haze(d + 40, d + 200); c.near = d - 6; c.far = d + 12; c.updateProjectionMatrix();
    c.projectionMatrix.multiply(new G.T.Matrix4().set(1, 0, 0, 0, 0, 1, SHEAR, SHEAR * d, 0, 0, 1, 0, 0, 0, 0, 1)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); S.aim(G.V(0, 0, 0), Math.max(w, h) / 2 / U + 1);
  }
  function X(x) { return (x - view.w / 2) / U; } function Z(y) { return (y - view.h / 2) / U; }
  function place(cv, w, h) { return [cv.id, cv.clientWidth, cv.clientHeight, w, h, cv.offsetLeft, cv.offsetTop].join(); }
  A.stale = function (cv, w, h) { return place(cv, w, h) !== last || S.canvas.parentNode !== cv.parentNode; };   // a still picture is drawn again only when its box moved
  function under(cv, w, h) {
    var W = cv.clientWidth || cv.width, Hh = cv.clientHeight || cv.height, k = place(cv, w, h), host = cv.parentNode, c = S.canvas;
    if (c.parentNode !== host || c.nextSibling !== cv) { if (root.getComputedStyle(host).position === 'static') host.style.position = 'relative';  c.style.position = "absolute"; host.insertBefore(c, cv); last = ''; }
    if (k !== last) { last = k; c.style.cssText = 'position:absolute;pointer-events:none;margin:0;left:' + (cv.offsetLeft + cv.clientLeft) + 'px;top:' + (cv.offsetTop + cv.clientTop) + 'px;border-radius:' + root.getComputedStyle(cv).borderRadius; cv.style.position = 'relative'; cv.classList.add('in3d'); S.size(W, Hh); fit(w, h); }
  }
  A.release = function (cv) { if (cv.style.position) { cv.style.position = ''; cv.classList.remove('in3d'); } };

  // Copy immediately after rendering, before the WebGL drawing buffer may be discarded.
  // A separate GL layer under a transparent HUD is not reliably composited in WebKit.
  A.present = function (cv) {
    var g = cv.getContext('2d');
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(A.stage.canvas, 0, 0, cv.width, cv.height);
    g.restore();
  };

  // ------------------------------------------------------------ the table of each land
  function setLand(id, w, h, title) {
    var key = [id, w, h, title].join(); if (key === land) return; land = key; ['floor', 'deco'].forEach(function (k) { S.drop(board[k]); });
    var L = LAND[id] || LAND.meadow, R = G.rng(id.length * 97 + id.charCodeAt(0) * 13), W = w / U, D = h / U, c1 = new G.T.Color(L.f[0]), c2 = new G.T.Color(L.f[1]), c3 = new G.T.Color(L.path || L.f[1]), deep = -1.05, dark = P.shade(L.wall, -.35);
    view.w = w; view.h = h; board.L = L; board.id = id;
    var g = new G.T.PlaneGeometry(W + 4, D + 6, 60, 80); g.rotateX(-Math.PI / 2);
    var fl = G.make(function (b) { b.add(g, { c: '#ffffff', m: id === 'snow' || id === 'sea' ? [.4, 0, 0, 0] : [.8, 0, 0, 0], warp: function (v) { v.y = deep + P.wave(v.x * 1.1, v.z * 1.1) * .1; } }); });
    P.paint(fl, function (x, z, c) { var k = P.wave(x * .8, z * .8), ring = Math.abs(Math.hypot(x, z - D * .06) - W * .3), v = Math.max(Math.abs(x) / W, Math.abs(z) / D) * 2; c.copy(c1).lerp(c2, Math.max(0, Math.min(1, P.fbm(x * .7 + 50, z * .7 + 50) * 1.7 - .35 + k * .15))); if (L.path) { k = Math.abs(x - Math.sin(z * .42) * W * .13); if (k < 1.5) c.lerp(c3, .8 * Math.min(1, (1.5 - k) * 2.2)); } if (ring < .1) c.lerp(c2, .8); c.multiplyScalar(1.02 - .35 * v * v); }); board.floor = S.mesh(fl, { cast: false });
    board.deco = S.mesh(G.make(function (b) {
      // what grows or lies on this floor, thickest along the walls: always deep below the balls
      if (L.blade) { var gl = [], q; for (q = 0; q < 1500; q++) { var gx = (R() - .5) * W * .98, gz = (R() - .5) * D * .98; if (L.path && Math.abs(gx - Math.sin(gz * .42) * W * .13) < 1.25) continue; if (P.fbm(gx * .6 + 9, gz * .6 + 9) < .34) continue; gl.push([gx, deep, gz, .17 + R() * .15]); } P.meadow(b, gl, L.f[0], L.blade); }
      if (L.leaf) [-1, 1].forEach(function (s) { for (var z = -D / 2 + .6; z < D / 2 - 1.6; z += 1.1 + R() * .9) P.bush(b, s * (W / 2 - .3 - R() * .3), deep, z, .5 + R() * .28, { leaf: L.leaf }, z * 7, R() > .6 ? L.acc : null); });
      else [-1, 1].forEach(function (s) { for (var z = -D / 2 + .5; z < D / 2 - 1.4; z += .7 + R() * .8) P.stone(b, s * (W / 2 - .25 - R() * .3), deep, z, .2 + R() * .24, { rock: [P.shade(L.f[0], .9), P.mix(L.f[1], L.acc, .25)] }, z * 3, .8); });
      // a raised rim just inside the picture: the walls the balls bounce from
      [-1, 1].forEach(function (s) { b.box(.3, 1.2, D + 2, { at: [s * (W / 2 + .1), -.62, 0], r: .06, c: dark, c2: L.wall, m: M.satin }); }); b.box(W + 1, 1.2, .3, { at: [0, -.62, -D / 2 - .1], r: .06, c: dark, c2: L.wall, m: M.satin });
      for (var i = 0; i < 46; i++) {
        var x = (R() - .5) * W * .96, z = (R() - .5) * D * .96, t = R(), y = deep, s = .7 + R() * .7;
        if (id === 'meadow') t < .7 ? P.tuft(b, x, y, z, s * 1.5, L.f[1], t * 40, '#8cd070') : P.flower(b, x, y, z, s * 1.5, ['#ff9ab8', '#ffe08a', '#ffffff'][i % 3]);
        else if (id === 'cave' || id === 'stars') t < .5 ? b.gem(.12 * s, .5 * s, { at: [x, y + .12, z], rot: [t - .2, t * 40, .3], c: L.wall, c2: L.acc, m: [.15, 0, .3, 0], seg: 5 }) : b.rock(.2 * s, { at: [x, y, z], c: L.f[0], c2: L.f[1], seed: i });
        else if (id === 'snow') t < .4 ? P.fir(b, x, y, z, s * .26, { leaf: ['#2c5c70', '#6ca8b8'] }, i, 0, '#f4faff') : b.ball(.28 * s, { at: [x, y, z], s: [1.4, .4, 1], c: '#a8ccdc', c2: '#e8f6ff', seg: 9 });
        else if (id === 'castle') { if (t < .8) b.box(.8 + R() * .5, .12, .5, { at: [x, y - .02, z], rot: [0, (i % 2) * .05, 0], c: L.f[0], c2: L.f[1], r: .04 }); else b.cyl(.2, .24, .3, { at: [x, y + .1, z], c: L.wall, seg: 10 }); }
        else if (id === 'desert') { if (t < .35) { b.cyl(.09, .1, .5 * s, { at: [x, y + .2, z], c: '#3c7c50', c2: '#7cc078', seg: 8 }); b.ball(.1, { at: [x, y + .46 * s, z], c: '#7cc078', seg: 8 }); } else b.rock(.2 * s, { at: [x, y, z], c: L.f[0], c2: '#e0b070', seed: i }); }
        else if (id === 'sea') { if (t < .5) P.range(4, function (q, a) { b.tube([[x, y, z], [x + Math.cos(a) * .1, y + .2, z + Math.sin(a) * .1], [x + Math.cos(a) * .2, y + .36 * s, z + Math.sin(a) * .2]], .045, { c: ['#ff7c8c', '#ffb060', '#c07cf0'][i % 3], c2: '#fff0dc' }); }); else b.star(5, .2 * s, .09 * s, .06, { at: [x, y + .08, z], rot: [-Math.PI / 2, 0, t * 9], c: '#ff9a7c', c2: '#ffd0a8' }); }
        else t < .45 ? b.ball(.22 * s, { at: [x, y - .06, z], s: [1.6, .5, 1], c: '#ff5a10', m: [.6, 0, .4, 0], seg: 10 }) : b.rock(.26 * s, { at: [x, y, z], c: L.f[0], c2: '#8c5048', seed: i });
      }
    }));
    // the light keeps only half of the colour of its sky, or floor and creatures all turn into one colour
    S.light({ sky: L.sky.map(function (c) { return P.mix(c, '#a4a4a0', .5); }), fog: [L.sky[2], 60, 300], sunColor: P.mix(L.sun, '#ffffff', .4), sunPower: 3.5, sunDir: [-.62, 1, -.45], hemi: .58, rim: L.sky[1], exposure: 1.03, envPower: .5, shadow: 9 });
  }

  // ------------------------------------------------------------ one frame
  // o = { w, h, world, ents: [{ id, t, x, y, w, h, a, tint, flash, frost, boss, arm }], balls: [{ x, y, r, type, tier, w, vx, vy, a, b, kid }], gun: { x, y, dir, ready, k }, slots, slotFlash, slotTop, zap, t, calm, title }
  A.frame = function (cv, o, dt) {
    under(cv, o.w, o.h); setLand(o.world, o.w, o.h, !!o.title); S.begin(Math.min(.1, dt)); var Q = S.quads, t = o.calm ? 0 : o.t, i, q, k, L = board.L;
    for (i = 0; i < o.ents.length; i++) {
      q = o.ents[i]; var s = Math.min(q.w, q.h) / U, x = X(q.x + q.w / 2), z = Z(q.y + q.h / 2), br = 1 + Math.sin(t * 2.4 + q.id * 1.7) * .012, fx = { sx: q.w / U, sy: s, sz: q.h / U, flash: q.flash || 0, frost: q.frost || 0, alpha: q.a == null ? 1 : q.a, color: q.tint || '#ffffff' };
      if (q.boss) { var ww = Math.round(q.w / q.h * 2) / 2; k = 'boss:' + q.boss + ':' + ww; s = q.h / U; fx.sx = q.w / ww / U * br; fx.sy = s; fx.sz = s * (2 - br); pool(k).put(x, 0, z, 0, 1, fx); Q.flat(7, x, -1.0, z + .3, s * 1.1, '#000000', .4, .1, 0, s * .7); continue; }
      if (q.t === 'ball' || q.t === 'heart') { s *= 1.02; pool(q.t).put(x, Math.sin(t * 2.6 + q.id) * .04, z, 0, s, { flash: fx.flash, alpha: fx.alpha }); Q.glow(x, .1, z, s * 1.1, q.t === 'ball' ? '#a0f0ff' : '#ff8cb0', .3); continue; }
      if (q.t === 'imp' || q.t === 'slime' || q.t === 'bat') { fx.sx *= br; fx.sz *= 2 - br; } pool(q.t).put(x, q.flash ? -.05 * q.flash : 0, z, 0, 1, fx);
      if (q.t === 'bomb' || q.t === 'furnace') Q.glow(x + .38 * fx.sx, .25, z - .41 * fx.sz - .1, s * (.34 + .1 * Math.sin(t * 9 + q.id)), '#ffc040', .9); if (q.arm) Q.glow(x, .2, z, s * 1.5, '#ff5030', .5 + .4 * Math.sin(t * 14));
    }
    var P0 = balls();
    for (i = 0; i < o.balls.length; i++) {
      q = o.balls[i]; var r = q.r / U, c = BALL[q.type] || '#ffffff', c1 = q.a ? BALL[q.a] : c, c2 = q.b ? BALL[q.b] : c, v = Math.hypot(q.vx || 0, q.vy || 0); x = X(q.x); z = Z(q.y);
      if (q.a && !q.kid) { r *= 1.12; half(0).put(x, 0, z, 0, r, { rx: t * 7 + i, rz: t * 3, color: c1, glow: .35 }); half(0).put(x, 0, z, 0, r, { rx: t * 7 + i + Math.PI, rz: t * 3, color: c2, glow: .35 }); } else P0.put(x, 0, z, 0, r * (1 + Math.min(4, q.tier || 0) * .05), { color: q.kid ? c2 : c, glow: q.type === 'n' ? .12 : .4, sy: .4 });
      Q.flat(7, x - .2, -1.0, z + .22, r * 1.5, '#000000', .3, .1, 0); if (q.type !== 'n' || q.w > 1) Q.glow(x, .05, z, r * (2.3 + Math.min(5, q.tier || 0) * .16), q.w > 1 ? '#fff0b0' : c, .5);
      for (k = 1; k <= Math.min(3, Math.ceil((q.tier || 0) / 3)); k++) Q.flat(1, x, .02, z, r * (1.25 + k * .28), ['#ffe08a', '#7cf0ff', '#ff9bf0'][k - 1], .85, .12);
      if (v && !o.calm && i < 60) { var tl = (q.a ? 26 : 15) / U / v; Q.beam(x - q.vx * tl, -.02, z - q.vy * tl, x, -.02, z, r * 1.1, c1, .3, 0); if (q.a) Q.beam(x - q.vx * tl * .7, 0, z - q.vy * tl * .7, x, 0, z, r, c2, .6, 0); }
    }
    var gun = o.gun; board.gun.visible = !!gun; lamp.intensity = 0;
    if (gun) { x = X(gun.x); z = Z(gun.y); var an = gun.dir ? Math.atan2(gun.dir[1], gun.dir[0]) : -Math.PI / 2, back = (gun.k || 0) * .16; s = gun.s || 1; board.gun.position.set(x - Math.cos(an) * back, -.04, z - Math.sin(an) * back); board.gun.rotation.y = -an; board.gun.scale.setScalar(s); if (gun.ready) { Q.flat(1, x, -.1, z, s * 1.0, '#ffe08a', .8, .08); Q.glow(x, .1, z, s * 1.1, '#ffd070', .35); } if (gun.k > 0) Q.flat(1, x, .05, z, s * (.7 + (1 - gun.k) * .8), '#c3f0d4', gun.k * .8, .1); lamp.position.set(x, 1.6, z - .5); lamp.intensity = 5; }
    if (o.slots) for (i = 0; i < 7; i++) { var sw = o.w / 7, m = o.slots[i], f = o.slotFlash && o.slotFlash[i] || 0, col = m === 3 ? '#ffd246' : m === 2 ? '#6ec8ff' : '#8c98c8', h0 = o.h - o.slotTop; Q.flat(12, X(sw * (i + .5)), -.9, Z(o.slotTop + h0 / 2), sw / U * .45, col, (m === 1 ? .06 : .2) + f * .5, .1, 1, h0 / U * .46); pool('peg', function (b) { b.cyl(.09, .12, .9, { at: [0, -.5, 0], c: '#a07038', c2: '#ffe090', m: M.metal, seg: 12 }); b.ball(.11, { c: '#ffe8a8', m: M.metal, seg: 12 }); }, 10).put(X(sw * i), 0, Z(o.h - 4), 0, i ? 1 : 0); }
    (o.zap || []).forEach(function (q) { Q.beam(-o.w / 2 / U, .15, Z(q.y), o.w / 2 / U, .15, Z(q.y), .5, '#ffe65a', q.life, 1); });
    var image = S.end(Math.min(.1, dt));
    A.present(cv);
    return image;
  };
  A.burst = function (x, y, n, c, big) { S.burst(X(x), .1, Z(y), Math.min(n, 18), c, big ? 5 : 3.2, big ? .13 : .09, big ? .6 : .45, { g: 5 }); };
  A.ring = function (x, y, r, c) { S.ringOut(X(x), .08, Z(y), r / U, c, .4, .1); };
  // what a fused ball does: steam and big blasts as real smoke, sparks and light. Returns false when the canvas should draw it
  A.fused = function (kind, x, y) {
    if (kind === 'puff') { S.burst(X(x), .1, Z(y), 9, '#fff2e6', 2.6, .36, .7, { kind: 11, g: -.6, add: 0 }); return true; }
    if (kind === 'blast') { S.burst(X(x), .1, Z(y), 16, '#ff9a3c', 6, .16, .6, { g: 3 }); S.burst(X(x), .1, Z(y), 6, '#5a4a48', 2.4, .4, .7, { kind: 11, g: -.6, add: 0 }); S.ringOut(X(x), .08, Z(y), 2.6, '#ffe28a', .5, .2); return true; } return false;
  };

  // small pictures for cards
  var pics = {};
  A.icon = function (g, id, size, world) {
    if (!A.on || !S.frames) return false; var B = root.BB, f = B && B.FUSED[id], k = id + (id === 'boss' ? world : ''), im = pics[k];
    if (!im) {
      var ge = f || BALL[id] && id !== 'n' ? G.make(function (b) { var c = f ? BALL[f.of[0]] : BALL[id], c2 = f ? BALL[f.of[1]] : P.mix(c, '#ffffff', .06); b.ball(.5, { c: P.shade(c, f ? 1 : .5), c2: c2, m: [.2, .05, .12, 0], seg: 26 }); if (f) b.ring(.52, .1, { rot: [1.3, .4, 0], c: c2, m: M.metal }); else b.ball(.1, { at: [-.2, .32, .3], c: '#ffffff', m: M.glow, seg: 9 }); }) : id === 'boss' ? geo('boss:' + world + ':2') : MAKE[id] ? geo(id) : null; if (!ge) return false;
      im = S.icon(ge, 160, { ry: 0, tilt: MAKE[id] || id === 'boss' ? 1.9 : .5, half: id === 'boss' ? 1.05 : .72, mid: id === 'boss' ? 0 : MAKE[id] ? -.12 : 0, light: BALL[id] ? 1.02 : 1.25 }); ge.dispose(); if (!im) return false; pics[k] = im;
    }
    g.drawImage(im, 0, 0, size, size); return true;
  };
  // the ball of the melting scene, large: two halves that both stay in sight, held by a bright band, and round it the sign of what it does
  var born = {}, SIGN = { steam: 'orb', plasma: 'star', firework: 'flame', lava: 'orb', meteor: 'flame', blizzard: 'gem', shard: 'gem', lance: 'gem', iceberg: 'gem', twin: 'orb', cross: 'star', quake: 'arc', pinwheel: 'arc', cascade: 'orb', comet: 'flame' };
  A.meltBall = function (id, of, px, t) {
    if (!A.on || !S.frames) return null; var k = id, a = BALL[of[0]], c = BALL[of[1]], ge = born[k] || (born[k] = [G.make(function (b) {
      var m = [.2, .04, .1, 0];
      b.at(0, 0, 0, function () {
        b.ball(.5, { t0: 0, t1: Math.PI / 2, c: a, c2: P.shade(a, .55), m: m, seg: 36, rings: 14 }); b.ball(.5, { t0: Math.PI / 2, t1: Math.PI / 2, c: P.shade(c, .55), c2: c, m: m, seg: 36, rings: 14 });
        b.ring(.505, .05, { rot: [Math.PI / 2, 0, 0], c: '#ffe08a', m: M.metal, seg: 40, sides: 8 }); P.range(6, function (i, q) { b.ball(.06, { at: [Math.cos(q) * .55, 0, Math.sin(q) * .55], c: '#fff6d8', m: M.glow, seg: 10 }); });
      }, 0, 0, 1.15);
    }), G.make(function (b) {
      var kind = SIGN[id] || 'orb', n = kind === 'star' ? 4 : kind === 'arc' ? 2 : 6;
      for (var i = 0; i < n; i++) (function (q, col) {
        if (kind === 'arc') { b.ring(.7, .045, { rot: [0, 0, q], arc: 2.2, c: col, m: M.glow, seg: 22, sides: 7 }); b.at(Math.cos(q + 2.3) * .7, Math.sin(q + 2.3) * .7, 0, function () { b.cone(.12, .24, { c: col, m: M.glow, seg: 8 }); }, 0, 0, q + 2.3); return; }
        b.at(Math.cos(q) * .69, Math.sin(q) * .69, 0, function () {
          if (kind === 'gem') b.gem(.075, .3, { c: P.mix(col, '#ffffff', .35), m: M.glow, seg: 5 }); else if (kind === 'flame') { b.cone(.085, .26, { c: col, m: M.glow, seg: 9 }); b.ball(.085, { at: [0, -.13, 0], c: '#ffe28a', m: M.glow, seg: 9 }); } else if (kind === 'star') b.star(4, .16, .05, .05, { c: '#fff2a0', m: M.glow }); else b.ball(i % 2 ? .062 : .09, { c: P.mix(col, '#ffffff', .15), m: M.glow, seg: 12 });
        }, 0, 0, q - Math.PI / 2);
      })(i / n * Math.PI * 2, i % 2 ? c : a);
    })]);
    var z = t * .9, cz = Math.cos(z), sz = Math.sin(z), fr = S.frames; S.frames = 0;
    var im = S.icon([{ geo: ge[0], rx: Math.sin(t * .8) * .3, ry: Math.sin(t * 1.1) * .4 }, { geo: ge[1], mat: { elements: [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } }], px, { ry: 0, tilt: .12, half: .9, mid: 0, light: 1.05 }); S.frames = fr; return im;
  };
  root.BB3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
