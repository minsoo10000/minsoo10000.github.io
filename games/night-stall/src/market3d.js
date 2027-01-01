/* 야시장 한 바퀴 3D — the managed night as a real 3D street. stage.js keeps the layout, the walking, the tapping and the words; this file
 * draws the street, the stalls and the people under it. The camera never moves, and every thing stands on the ground point that
 * lies behind its place in the old picture, so a tap still lands where it looks. It reads the run and never changes it. */
(function (root) {
  'use strict';
  var P = root.G3P, G, S = null, M, TAU = Math.PI * 2, U = 40, TILT = 38 * Math.PI / 180, LOOK_W = 0;
  var A = { on: false, stage: null }, pools = {}, world = null, worldKey = '', view = { W: 0, H: 0 }, last = '', cv0 = null, lamps = [], boards = {}, pics = {}, then = 0, m0, m1, m2;
  function pool(k, max, f, o) { return pools[k] || (pools[k] = S.pool(G.make(f), max, o)); }

  root.G3DLoad && root.G3DLoad(function () {
    G = root.G3D; M = G.M; P.use(); m0 = new G.T.Matrix4(); m1 = new G.T.Matrix4(); m2 = new G.T.Matrix4();
    S = A.stage = new G.Stage({ fov: 24, quads: 1000, shadow: 16, sky: ['#16243c', '#5a6a80', '#4a3a34'], onLost: function () { A.on = false; S.canvas.remove(); last = ''; if (cv0) A.release(cv0); } });
    S.canvas.addEventListener('webglcontextrestored', function () { A.on = true; worldKey = ''; });
    lamps = [S.point('#ffcf9a', 60, 26, 0, 9, 0), S.point('#ffd6a8', 40, 24, 0, 9, 0)];
    stalls(); people(); foods(); S.size(64, 64); fit(900, 620); build(1, {}); S.warm().then(function () { A.on = true; if (A.ready) A.ready(); });
  });

  // ------------------------------------------------------------ camera and the old picture's coordinates
  function fit(W, H) {
    view.W = W; view.H = H; var d = H / 2 / U / Math.tan(12 * Math.PI / 180); view.d = d;
    S.cam(G.V(0, Math.sin(TILT) * d, Math.cos(TILT) * d), G.V(0, 0, 0), true); S.camera.far = d + 140; S.camera.updateProjectionMatrix();
  }
  // point of the old picture -> ground; k = size of 40 old pixels there
  function at(x, y) { var v = S.ground(x / view.W * S.w, y / view.H * S.h, 0), c = S.camera.position; if (!v) return G.V(0, 0, 0); v.k = -((v.x - c.x) * 0 + (v.y - c.y) * Math.sin(TILT) + (v.z - c.z) * Math.cos(TILT)) / view.d; return v; }
  A.release = function (cv) { if (cv.style.background) { cv.style.background = ''; } S && S.canvas.remove(); last = ''; };

  // ------------------------------------------------------------ dishes. Each stands on y = 0 and is about .8 wide
  var FOOD = {
    odeng: function (b) { [-.13, .13].forEach(function (x, i) { b.at(x, .1, 0, function () { b.cyl(.02, .02, .95, { at: [0, .36, 0], c: '#d8b078', seg: 6 }); [0, 1, 2].forEach(function (k) { b.box(.3, .16, .12, { at: [k % 2 ? .04 : -.04, .16 + k * .19, 0], rot: [0, 0, k % 2 ? -.35 : .35], c: '#f0963a', c2: '#ffd070', r: .05, m: M.soft }); }); }, 0, i * .5, i ? -.22 : .22); }); },
    tteok: function (b) { b.lathe([[0, 0], [.26, 0], [.42, .16], [.4, .18], [0, .12]], { c: '#f6ead4', m: M.glaze, seg: 20 }); b.cyl(.37, .34, .06, { at: [0, .15, 0], c: '#c22e14', m: M.glaze, seg: 18 }); P.range(8, function (i, a) { b.cyl(.065, .065, .3, { at: [Math.cos(a) * (i % 2 ? .1 : .22), .21 + (i % 3) * .035, Math.sin(a) * (i % 2 ? .1 : .22)], rot: [Math.PI / 2, 0, a * 1.7], c: '#ff6a34', m: M.glaze, seg: 8 }); }); [0, 1, 2, 3].forEach(function (i) { b.ring(.05, .018, { at: [Math.sin(i * 2) * .2, .31, Math.cos(i * 2.3) * .18], rot: [1.4, 0, 0], c: '#7ac050', seg: 8, sides: 4 }); }); },
    pancake: function (b) { b.cyl(.42, .4, .05, { at: [0, .03, 0], c: '#f0e6d4', m: M.glaze, seg: 22 }); b.cyl(.36, .37, .1, { at: [0, .1, 0], c: '#c8802c', c2: '#f4c45c', m: M.satin, seg: 20 }); P.range(7, function (i, a) { b.box(.3, .025, .045, { at: [Math.cos(a) * .15, .16, Math.sin(a) * .15], rot: [0, a * 1.6, 0], c: i % 3 ? '#5ea040' : '#e8683a', r: .01 }); }); },
    punch: function (b) { b.lathe([[0, 0], [.2, 0], [.28, .55], [.25, .56], [.24, .5], [0, .5]], { c: '#f0a030', c2: '#ffe08a', m: [.12, .02, .2, 0], seg: 18 }); b.cyl(.29, .27, .07, { at: [0, .54, 0], c: '#fffdf4', m: M.glaze, seg: 16 }); P.range(5, function (i, a) { b.ball(.04, { at: [Math.cos(a) * .13, .59, Math.sin(a) * .13], c: '#ffe8a8', m: M.soft, seg: 6 }); }); b.cyl(.025, .025, .6, { at: [.1, .62, 0], rot: [0, 0, -.25], c: '#ff8a7a', seg: 6 }); },
    fishbun: function (b) { b.at(0, .28, 0, function () { b.ball(.36, { s: [1.05, .72, .42], c: '#b8702c', c2: '#f6bc62', m: M.satin, seg: 18 }); b.plate([[.26, 0], [.6, .24], [.52, 0], [.6, -.24]], .12, { c: '#c8803a', c2: '#f4b860', m: M.satin }); b.plate([[-.02, .2], [.12, .38], [.2, .18]], .1, { c: '#c8803a', m: M.satin }); b.ball(.04, { at: [-.22, .06, .13], c: '#40240f', seg: 7 }); [0, 1, 2].forEach(function (i) { b.ring(.09, .014, { at: [-.04 + i * .11, 0, .145], rot: [0, .1, 1.2], arc: 2.2, c: '#9a5a20', seg: 8, sides: 4 }); }); }, -.35); },
    potato: function (b) { b.rock(.34, { at: [0, .22, 0], s: [1.2, .72, .85], c: '#8a5228', c2: '#c88a4c', jit: .12, seed: 3, flat: false, detail: 2 }); b.ball(.26, { at: [0, .36, .03], s: [1.15, .4, .62], c: '#ffc23c', c2: '#fff0a0', m: [.5, 0, .14, 0], seg: 14 }); b.box(.14, .09, .14, { at: [.03, .49, .03], rot: [.1, .5, .1], c: '#fff4c0', m: M.glaze }); },
    dumpling: function (b) { b.cyl(.44, .44, .16, { at: [0, .08, 0], c: '#b8854a', c2: '#e0b478', seg: 20 }); [[-.18, .1], [.18, .1], [0, -.17]].forEach(function (q) { b.lathe([[0, 0], [.17, .02], [.2, .1], [.12, .2], [.03, .27], [0, .26]], { at: [q[0], .15, q[1]], c: '#f4e6cc', c2: '#fffaf0', m: M.satin, seg: 14 }); P.range(6, function (i, a) { b.box(.014, .1, .05, { at: [q[0] + Math.cos(a) * .075, .35, q[1] + Math.sin(a) * .075], rot: [0, -a, .5], c: '#d8c4a0', r: 0 }); }); }); }
  };
  function foods() { Object.keys(FOOD).forEach(function (k) { pool('f:' + k, 60, FOOD[k]); }); }
  // the dish as a small picture, for speech bubbles and lists. x, y: middle, s: like NSTArt.food
  A.icon = function (g, x, y, id, s) {
    if (!A.on || !S.frames || !FOOD[id]) return false; var im = pics[id];
    if (!im) { var ge = G.make(FOOD[id]); im = S.icon(ge, 160, { ry: id === 'fishbun' ? .15 : .35, tilt: .55, pad: 1.05, light: 1.7 }); ge.dispose(); if (!im) return false; pics[id] = im; }
    var r = 24 * s; g.drawImage(im, x - r, y - r, r * 2, r * 2); return true;
  };

  // ------------------------------------------------------------ stalls. 1 = 40 old pixels; the middle of the floor area is 0,0
  var ROOF = { odeng: '#1f8a86', tteok: '#d8432e', pancake: '#5f9a3a', punch: '#2f86b4', fishbun: '#d08a34', potato: '#8a62b4', dumpling: '#6ea070' };
  function stalls() {
    var wood = ['#6e4028', '#b0743f'];
    pool('stall', 14, function (b) {
      b.box(4, 1.15, 1.35, { at: [0, .62, 0], c: wood[0], c2: wood[1], r: .06 }); for (var i = -3; i <= 3; i++) b.box(.05, .95, .03, { at: [i * .56, .6, .69], c: '#54301e', r: 0 });
      b.box(4.4, .14, 1.65, { at: [0, 1.25, .04], c: '#d8b27c', c2: '#f0d0a0', m: M.satin, r: .05 }); b.box(4.1, .1, .1, { at: [0, .12, .72], c: '#4a2a1c' });
      [-1.92, 1.92].forEach(function (x) { b.cyl(.07, .08, 3, { at: [x, 1.6, .62], c: '#5a3a26', seg: 8 }); b.cyl(.07, .08, 3.5, { at: [x, 1.8, -.62], c: '#5a3a26', seg: 8 }); });
      b.box(3.8, .08, .4, { at: [0, 2.2, -.55], c: '#8a5a36' }); ['#e8c890', '#7a9a80', '#d88a5a', '#c8d0c8', '#a8704a', '#e0b858', '#6a8a98'].forEach(function (c, i) { b.cyl(.13, .12, .34 + i % 2 * .12, { at: [-1.5 + i * .5, 2.44, -.55], c: c, m: M.glaze, seg: 10 }); });
      b.box(4, 2, .06, { at: [0, 1.7, -.74], c: '#4a3428', c2: '#6a4a34', r: 0 });
      // cream stripes and the cream hem of the roof; the coloured ones are their own model
      stripes(b, 1); b.cyl(.05, .05, 4.7, { at: [0, 3.72, -.72], rot: [0, 0, Math.PI / 2], c: '#6a4630', seg: 8 }); b.cyl(.04, .04, 4.6, { at: [0, 2.98, 1.28], rot: [0, 0, Math.PI / 2], c: '#6a4630', seg: 8 });
      b.ball(.16, { at: [0, 2.72, .5], c: '#fff0c0', m: M.glow, seg: 10 }); b.cone(.24, .16, { at: [0, 2.9, .5], c: '#3a4a4a', seg: 12 });
    });
    function stripes(b, odd) {
      for (var i = 0; i < 9; i++) if (i % 2 === odd) { var x = (i - 4) * .52; b.box(.52, .07, 2.12, { at: [x, 3.37, .28], rot: [.35, 0, 0], c: odd ? '#fff0d4' : '#ffffff', m: [.7, 0, .06, 0], r: .02 }); b.cyl(.26, .26, .07, { at: [x, 2.95, 1.29], rot: [Math.PI / 2, 0, 0], c: odd ? '#ffe8c4' : '#e8e8e8', m: [.7, 0, .08, 0], seg: 14 }); }
    }
    pool('roof', 14, function (b) { stripes(b, 0); });
    pool('gold', 14, function (b) { b.box(4.5, .1, .1, { at: [0, 1.36, .88], c: '#ffcf5a', m: M.brass }); [-2.2, 2.2].forEach(function (x) { b.ball(.17, { at: [x, 3.78, -.72], c: '#ffd86a', m: M.brass, seg: 12 }); }); b.star(5, .3, .13, .1, { at: [0, 3.98, -.7], c: '#ffe07a', m: [.25, .4, .3, 0] }); });
    pool('star', 40, function (b) { b.star(5, .17, .075, .06, { c: '#ffd860', m: [.3, .3, .45, 0] }); });
    pool('lantern', 90, function (b) { b.ball(.3, { s: [1, 1.12, 1], c: '#ffffff', m: [.6, 0, .85, 0], seg: 14 }); [-.31, .31].forEach(function (y) { b.cyl(.13, .13, .08, { at: [0, y, 0], c: '#5a3a28', seg: 10 }); }); [-.14, 0, .14].forEach(function (y) { b.ring(Math.sqrt(.09 - y * y * .7) + .004, .009, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], c: '#b8906a', seg: 14, sides: 3 }); }); b.cyl(.012, .03, .22, { at: [0, -.46, 0], c: '#e8604a', seg: 5 }); }, { shadow: false });
    pool('dining', 44, function(b){b.cyl(.9,.94,.12,{at:[0,1.06,0],c:'#c79862',c2:'#efc68b',m:M.satin,seg:32});b.ring(.82,.025,{at:[0,1.13,0],rot:[Math.PI/2,0,0],c:'#8e6044',seg:32});b.cyl(.12,.18,.98,{at:[0,.52,0],c:'#424852',m:M.metal,seg:16});b.cyl(.6,.65,.08,{at:[0,.06,0],c:'#303640',m:M.metal,seg:24});});
    pool('counter', 3, function (b) {
      b.box(3, 1.35, 1.1, { at: [0, .68, 0], c: '#5e3a24', c2: '#a06a3c', r: .07 }); for (var i = -2; i <= 2; i++) b.box(.05, 1.1, .03, { at: [i * .58, .66, .56], c: '#4a2c1c', r: 0 }); b.box(3.5, .16, 1.4, { at: [0, 1.42, 0], c: '#d8a868', c2: '#f4d09a', m: M.satin, r: .06 });
      b.box(.66, .3, .5, { at: [1.1, 1.65, .05], c: '#3f7a74', m: M.satin }); b.box(.56, .4, .08, { at: [1.1, 1.98, -.12], rot: [-.3, 0, 0], c: '#2c5a56', m: M.satin }); b.box(.44, .27, .03, { at: [1.1, 1.99, -.065], rot: [-.3, 0, 0], c: '#c8ffe0', m: M.glow, r: 0 }); b.lathe([[0, 0], [.12, 0], [.13, .06], [.03, .12], [0, .13]], { at: [.5, 1.5, .3], c: '#ffd060', m: M.brass, seg: 14 });
    });
    // what stands on each cooking table
    var gear = {
      odeng: function (b) { b.box(1.9, .34, .95, { at: [-.5, 1.5, .05], c: '#7a8a8c', c2: '#c8d4d2', m: M.metal }); b.box(1.7, .06, .76, { at: [-.5, 1.67, .05], c: '#d08a40', m: M.glaze }); for (var i = 0; i < 6; i++) b.at(-1.15 + i * .26, 1.5, i % 2 ? .16 : -.06, function () { FOOD.odeng(b); }, 0, i, 0, .62); },
      tteok: function (b) { b.box(2, .24, 1, { at: [-.45, 1.44, .05], c: '#3c4244', m: M.metal }); b.box(1.8, .08, .82, { at: [-.45, 1.55, .05], c: '#c42a12', c2: '#e8401c', m: M.glaze }); for (var i = 0; i < 22; i++) b.cyl(.065, .065, .3, { at: [-1.2 + (i * .618 % 1) * 1.5, 1.62, -.25 + (i * .37 % 1) * .6], rot: [Math.PI / 2, 0, i * 1.3], c: '#ff7038', m: M.glaze, seg: 7 }); },
      pancake: function (b) { b.cyl(.72, .7, .16, { at: [-.7, 1.42, .05], c: '#2c3234', c2: '#545c5c', m: M.metal, seg: 24 }); [[-1, .1], [-.55, -.2], [-.5, .32]].forEach(function (q) { b.cyl(.24, .24, .07, { at: [q[0], 1.53, q[1]], c: '#d8902c', c2: '#f8cc60', m: M.satin, seg: 16 }); }); b.at(.35, 1.34, .1, function () { FOOD.pancake(b); }, 0, 0, 0, .8); },
      punch: function (b) { b.lathe([[0, 0], [.42, 0], [.62, .3], [.6, .8], [.45, 1], [.48, 1.06], [.4, 1.06], [.38, .9], [0, .88]], { at: [-.95, 1.32, 0], c: '#b8c8c0', c2: '#f0f4e8', m: M.glaze, seg: 22 }); b.cyl(.38, .38, .03, { at: [-.95, 2.26, 0], c: '#f0c878', m: M.glaze, seg: 18 }); [[-.05, .2], [.4, -.05], [.8, .22]].forEach(function (q) { b.at(q[0], 1.32, q[1], function () { FOOD.punch(b); }, 0, q[0], 0, .85); }); },
      fishbun: function (b) { b.box(2.1, .2, .95, { at: [-.45, 1.42, .05], c: '#2c3234', c2: '#50585a', m: M.metal }); for (var i = 0; i < 6; i++) b.at(-1.15 + (i % 3) * .7, 1.42, i < 3 ? -.18 : .3, function () { FOOD.fishbun(b); }, -.7, 0, 0, .72); },
      potato: function (b) { b.cyl(.62, .7, .72, { at: [-.85, 1.66, 0], c: '#5a4a44', c2: '#8a6e60', seg: 18 }); b.cyl(.5, .5, .04, { at: [-.85, 2.03, 0], c: '#ff7a2a', m: M.glow, seg: 16 }); [[-1, .1], [-.68, -.12]].forEach(function (q) { b.at(q[0], 2, q[1], function () { FOOD.potato(b); }, 0, q[0] * 3, 0, .62); }); b.at(.35, 1.32, .12, function () { FOOD.potato(b); }, 0, .4, 0, .8); },
      dumpling: function (b) { [0, .3, .6].forEach(function (y) { b.cyl(.66, .66, .27, { at: [-.75, 1.46 + y, 0], c: '#a8763c', c2: '#dcb078', seg: 24 }); b.cyl(.69, .69, .05, { at: [-.75, 1.56 + y, 0], c: '#8a5c30', seg: 24 }); }); for (var i = 0; i < 5; i++) { var a = i / 5 * TAU; b.lathe([[0, 0], [.17, .02], [.2, .1], [.12, .2], [.03, .27], [0, .26]], { at: [-.75 + Math.cos(a) * .38, 2.16, Math.sin(a) * .38], c: '#f4e6cc', c2: '#fffaf0', m: M.satin, seg: 12 }); } b.at(.45, 1.32, .12, function () { FOOD.dumpling(b); }, 0, 0, 0, .8); }
    };
    Object.keys(gear).forEach(function (k) { pool('g:' + k, 4, gear[k]); });
  }
  var VENT = { odeng: [-.5, 1.8], tteok: [-.45, 1.7], pancake: [-.7, 1.6], fishbun: [-.45, 1.7], potato: [-.85, 2.1], dumpling: [-.75, 2.4] };

  // ------------------------------------------------------------ people. Feet on 0, about 2.1 tall, looking towards +z; white parts take the colour of the wearer
  function people() {
    var n = 40;
    pool('leg', n * 2, function (b) { b.cyl(.13, .12, .46, { at: [0, -.24, 0], c: '#2c3a48', c2: '#3c4c5c', seg: 9 }); b.box(.25, .15, .38, { at: [0, -.46, .05], c: '#2a2422', r: .06, m: M.satin }); });
    pool('coat', n, function (b) { b.lathe([[0, 0], [.33, 0], [.37, .08], [.35, .35], [.28, .62], [.16, .74], [0, .76]], { s: [1, 1, .8], c: '#d0d0d0', c2: '#ffffff', seg: 18 }); [-1, 1].forEach(function (k) { b.box(.14, .05, .04, { at: [k * .08, .64, .2], rot: [-.3, 0, -k * .7], c: '#ffffff', r: .01 }); }); });
    pool('arm', n * 2, function (b) { b.cyl(.085, .1, .4, { at: [0, -.19, 0], c: '#e0e0e0', c2: '#ffffff', seg: 9 }); b.ball(.1, { at: [0, 0, 0], c: '#ffffff', seg: 9 }); });
    pool('hand', n * 2, function (b) { b.ball(.1, { at: [0, -.42, 0], c: '#ffffff', m: M.satin, seg: 9 }); });
    pool('head', n, function (b) { b.ball(.43, { at: [0, .38, 0], s: [1, .96, .94], c: '#f4f4f4', c2: '#ffffff', m: [.55, 0, .04, 0], seg: 22 }); [-1, 1].forEach(function (k) { b.ball(.09, { at: [k * .42, .34, 0], s: [.6, 1, 1], c: '#ffffff', m: M.satin, seg: 8 }); }); b.ball(.05, { at: [0, .3, .41], c: '#f0d0c0', m: M.satin, seg: 8 }); });
    var face = function (b) { b.eyes(.15, .38, .375, .055, { c: '#22181a' }); [-1, 1].forEach(function (k) { b.ball(.07, { at: [k * .25, .25, .33], s: [1.1, .6, .4], c: '#e8806a', m: M.soft, seg: 8 }); }); };
    pool('happy', n, function (b) { face(b); b.ring(.09, .022, { at: [0, .22, .37], rot: [.15, 0, Math.PI + .35], arc: 2.4, c: '#7a2e28', seg: 10 }); });
    pool('calm', n, function (b) { face(b); b.box(.11, .024, .03, { at: [0, .2, .385], c: '#7a3a30', r: .008 }); });
    pool('angry', n, function (b) { face(b); b.ring(.075, .022, { at: [0, .13, .37], rot: [.1, 0, .5], arc: 2.1, c: '#7a2e28', seg: 10 }); [-1, 1].forEach(function (k) { b.box(.15, .035, .04, { at: [k * .16, .5, .37], rot: [0, 0, k * .4], c: '#3a2420', r: .01 }); }); });
    pool('hair', n, function (b) { b.ball(.46, { at: [0, .42, -.05], t1: 1.6, rot: [-.72, 0, 0], c: '#d8d8d8', c2: '#ffffff', m: [.5, 0, 0, 0], seg: 18 }); [-.2, 0, .2].forEach(function (x) { b.ball(.13, { at: [x, .78, .17], s: [1, .55, .8], c: '#ffffff', m: [.5, 0, 0, 0], seg: 8 }); }); });
    pool('straw', n, function (b) { b.at(0, .1, -.1, function () { b.cyl(.56, .58, .05, { at: [0, .62, 0], c: '#d8b070', c2: '#f0d298', seg: 22 }); b.cyl(.36, .42, .26, { at: [0, .76, 0], c: '#d8b070', c2: '#f8e0a8', seg: 18 }); b.cyl(.425, .43, .07, { at: [0, .67, 0], c: '#a84a38', seg: 18 }); }, -.12); });
    pool('cookhat', 12, function (b) { b.cyl(.38, .4, .22, { at: [0, .74, 0], c: '#f0ece0', seg: 16 }); [[-.2, 0], [.2, .02], [0, .15], [0, -.14], [0, 0]].forEach(function (q) { b.ball(.24, { at: [q[0], .96, q[1]], c: '#e8e4d8', c2: '#ffffff', seg: 10 }); }); });
    pool('band', 20, function (b) { b.ring(.42, .055, { at: [0, .56, 0], rot: [Math.PI / 2 - .12, 0, 0], c: '#fff4d8', seg: 20 }); b.box(.12, .26, .04, { at: [.1, .5, -.46], rot: [.2, 0, .4], c: '#fff4d8' }); });
    pool('cap', 3, function (b) { b.ball(.43, { at: [0, .66, -.01], t1: 1.5, rot: [-.16, 0, 0], s: [1, .8, 1], c: '#e0e0e0', c2: '#ffffff', m: M.satin, seg: 20 }); b.ring(.425, .035, { at: [0, .68, -.01], rot: [Math.PI / 2 - .16, 0, 0], c: '#909090', seg: 24 }); b.cyl(.25, .29, .05, { at: [0, .7, .42], s: [1, 1, .9], rot: [-.14, 0, 0], c: '#b8b8b8', seg: 18 }); b.ball(.05, { at: [0, 1.01, -.06], c: '#ffe08a', m: M.brass, seg: 8 }); });   /* a small cap on the crown with hair all round it: one that covered the head read as a red ball from behind */
    pool('apron', 24, function (b) { b.box(.46, .56, .06, { at: [0, .28, .27], rot: [-.08, 0, 0], c: '#e0e0e0', c2: '#ffffff', r: .03 }); b.box(.3, .15, .04, { at: [0, .24, .32], rot: [-.08, 0, 0], c: '#c0c0c0', r: .02 }); [-1, 1].forEach(function (k) { b.box(.05, .3, .04, { at: [k * .14, .6, .2], rot: [-.5, 0, 0], c: '#e8e8e8', r: .01 }); }); });
    pool('scarf', n, function (b) { b.ring(.2, .075, { at: [0, .7, .01], rot: [Math.PI / 2, 0, 0], c: '#ffffff', seg: 16 }); b.box(.13, .34, .06, { at: [.12, .5, .25], rot: [-.15, 0, .1], c: '#e8e8e8', r: .02 }); });
    pool('tray', 40, function (b) { b.cyl(.5, .44, .06, { c: '#2c1a14', c2: '#4a2c20', m: M.satin, seg: 22 }); b.ring(.48, .025, { at: [0, .04, 0], rot: [Math.PI / 2, 0, 0], c: '#f0c070', seg: 22, sides: 5 }); });   // dark, so that pale food stands out
    pool('plate', 24, function (b) { b.cyl(.5, .36, .07, { at: [0, .035, 0], c: '#1f4a78', c2: '#3f7fb4', m: M.glaze, seg: 22 }); b.ring(.48, .028, { at: [0, .075, 0], rot: [Math.PI / 2, 0, 0], c: '#fff2d8', seg: 22, sides: 5 }); });
    pool('coin', 8, function (b) { b.cyl(.28, .28, .1, { rot: [Math.PI / 2, 0, 0], c: '#ffc83c', m: M.brass, seg: 20 }); b.star(4, .16, .07, .13, { c: '#fff0a8', m: [.3, .3, .3, 0] }); });
    pool('gull', 4, function (b) { b.ball(.34, { s: [.8, .75, 1.25], c: '#f4f2ec', c2: '#ffffff', seg: 14 }); b.ball(.22, { at: [0, .2, .36], c: '#ffffff', seg: 12 }); b.eyes(.1, .25, .53, .035); b.cone(.07, .24, { at: [0, .16, .62], rot: [Math.PI / 2, 0, 0], c: '#ffa838', seg: 7 }); b.cone(.16, .4, { at: [0, .04, -.52], rot: [-Math.PI / 2, 0, 0], s: [1, 1, .4], c: '#8c9aa4', seg: 6 }); });
    pool('wing', 8, function (b) { b.plate([[0, -.16], [.5, -.12], [.98, .1], [.52, .2], [0, .2]], .05, { rot: [-Math.PI / 2, 0, 0], c: '#dfe6ea', m: M.satin }); b.plate([[.7, -.02], [1, .1], [.74, .16]], .06, { rot: [-Math.PI / 2, 0, 0], c: '#5a6670' }); });
  }
  var SKIN = ['#f2bd90', '#cf9068', '#ffd3a8', '#a9704c'], HAIR = ['#3a302c', '#5a3626', '#26262e', '#8a5a3a'], COAT = ['#4f8ab0', '#c0605a', '#c8a83e', '#4c9a72'], SCARF = ['#e8b040', '#f0e0c0', '#d05a4a', '#e08a50'];
  function part(k, x, y, z, rx, rz, color, fx) { m1.makeTranslation(x, y, z); m2.multiplyMatrices(m0, m1); if (rz) m2.multiply(m1.makeRotationZ(rz)); if (rx) m2.multiply(m1.makeRotationX(rx)); pools[k].putM(m2, { color: color, flash: fx || 0 }); }
  /* one person; x, y: the old picture's place of the actor (its feet were 34 px lower). o: role guest|cook|service|owner, id, hat, mood, walk, yaw, carry, work, style */
  A.person = function (x, y, sc, o) {
    var v = at(x, y + 32 * sc), s = sc * v.k, t = S.time, still = o.still, id = Math.abs(o.id || 0), q = id % 4, st = o.style || {}, role = o.role, beat = o.steps == null ? t * 11 + id : o.steps * TAU, w = o.walk && !still ? Math.sin(beat) : 0, bob = o.walk && !still ? Math.abs(Math.cos(beat)) * .07 : still ? 0 : Math.sin(t * 2.2 + id * 1.7) * .015, mad = o.mood === 'angry' && !still ? Math.sin(t * 22) * .025 : 0;
    var coat = role === 'guest' ? COAT[q] : role === 'cook' ? '#fff2dc' : role === 'service' ? '#2f8f86' : '#e07a3a', skin = SKIN[role === 'owner' ? 0 : q], hair = HAIR[q]; if (st.staffOutfit && (role === 'cook' || role === 'service')) coat = '#ffbe4c';
    m0.makeRotationY((o.yaw || 0) + mad * 3); m0.setPosition(v.x, bob * s, v.z); m0.multiply(m1.makeScale(s, s, s)); if (w) m0.multiply(m1.makeRotationZ(w * .05));
    part('leg', -.16, .54, 0, w * .75); part('leg', .16, .54, 0, -w * .75); part('coat', 0, .5, 0, 0, 0, coat);
    // seen from behind, the body would hide the dish: then it is carried on one hand, out at the shoulder
    var back = o.carry ? Math.max(0, Math.min(1, (.25 - Math.cos(o.yaw || 0)) / .7)) : 0, hold = o.carry ? -1.15 : 0, l = hold || -w * .7, r = hold || w * .7; if (o.work && !still) { l = -1 + Math.sin(t * 7 + id) * .3; r = -1 - Math.sin(t * 7 + id) * .3; } else if (back) { l = hold * (1 - back) - w * .5 * back; r = -1.15 - .35 * back; } else if (o.mood === 'happy' && !o.carry) l = r = -2.6 + (still ? 0 : Math.sin(t * 9 + id) * .25);
    [[-1, l], [1, r]].forEach(function (k) { var out = k[0] * (k[0] > 0 ? .22 + back * 1.15 : .22); part('arm', k[0] * .33, 1.12, 0, k[1], out, coat); part('hand', k[0] * .33, 1.12, 0, k[1], out, skin); });
    var hy = 1.2, tip = o.work && !still ? -.2 : -.4; part('head', 0, hy, 0, tip, 0, skin); part(o.mood === 'angry' ? 'angry' : o.mood === 'waiting' ? 'calm' : 'happy', 0, hy, 0, tip); part('hair', 0, hy, 0, tip, 0, hair);
    if (role === 'guest') { if (o.hat) part('straw', 0, hy, 0, tip); if (q !== 3) part('scarf', 0, .5, 0, 0, 0, SCARF[q]); }
    else { part('apron', 0, .5, 0, 0, 0, role === 'cook' ? '#b05a42' : role === 'service' ? '#ffe6b0' : '#4a3a3c'); if (role === 'cook') part('cookhat', 0, hy, 0, tip); else if (role === 'service') part('band', 0, hy, 0, tip); else part('cap', 0, hy, 0, tip, 0, st.ownerHat ? '#7ad0b4' : '#c83c2c'); }
    if (o.carry && pools['f:' + o.carry]) { var tx = back * .98, ty = 1 + back * .22, tz = .56 - back * .3; part('tray', tx, ty, tz); m1.makeTranslation(tx, ty + .04, tz); m2.multiplyMatrices(m0, m1); m2.multiply(m1.makeScale(.9, .9, .9)); pools['f:' + o.carry].putM(m2); }
    S.quads.flat(7, v.x, .03, v.z, .62 * s, '#000000', .4, .1, 0, .46 * s); if (role === 'owner') { S.quads.flat(1, v.x, .05, v.z, .95 * s, '#ffd88a', .75, .1); S.quads.flat(0, v.x, .04, v.z, 1.3 * s, '#ffc860', .3); } return v;
  };

  // ------------------------------------------------------------ boards with words
  function board(key, text, w, h, style) {
    var id = key + '|' + text + '|' + (style && style.signStyle ? 1 : 0), m = boards[key]; if (m && m.words !== id) { S.drop(m); m.material.map.dispose(); m.material.dispose(); m = null; }
    if (!m) { m = boards[key] = G.board(S, w, h, 320, function (g, W, H) { g.fillStyle = '#6a4226'; g.beginPath(); g.roundRect(0, 0, W, H, H * .2); g.fill(); g.fillStyle = '#2c211e'; g.beginPath(); g.roundRect(H * .08, H * .08, W - H * .16, H * .84, H * .14); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe6ae'; g.font = (style && style.signStyle ? 'italic 800 ' : '800 ') + H * .6 + 'px ' + (style && style.signStyle ? 'Georgia,serif' : 'system-ui,sans-serif'); g.fillText(text, W / 2, H * .54, W * .88); }); m.words = id; }
    m.seen = S.frames; return m;
  }
  A.stall = function (key, x, y, sc, o) {
    var v = at(x, y + 38 * sc), s = sc * v.k, style = o.style || {}, i; pools.stall.put(v.x, 0, v.z, 0, s, { color: style.goldStall ? '#ffe2a0' : '#ffffff' }); pools.roof.put(v.x, 0, v.z, 0, s, { color: style.awning ? '#3fae98' : ROOF[o.menu] || ROOF.odeng }); if (style.goldStall) pools.gold.put(v.x, 0, v.z, 0, s); (pools['g:' + o.menu] || pools['g:odeng']).put(v.x, 0, v.z, 0, s);
    var b = board(key, o.label, 2.5, .62, style); b.visible = true; b.position.set(v.x, .66 * s, v.z + .72 * s); b.scale.setScalar(s); for (i = 0; i < Math.min(3, (o.level || 1) - 1); i++) pools.star.put(v.x + (1.56 + (i % 2) * .3) * s, (.86 - (i > 1 ? .36 : 0)) * s, v.z + .74 * s, 0, s * .9);
    for (i = 0; i < Math.min(4, Math.floor(o.stock || 0)); i++) pools['f:' + o.menu].put(v.x + (.3 + i * .44) * s, 1.32 * s, v.z + .52 * s, .2, s * .48);
    pools.lantern.put(v.x + 2.2 * s, 2.45 * s, v.z + 1.2 * s, 0, s * .85, { color: '#ffb054', glow: .1 }); var Q = S.quads; Q.glow(v.x + 2.2 * s, 2.45 * s, v.z + 1.3 * s, .9 * s, '#ffa840', .4); Q.glow(v.x, 2.7 * s, v.z + .6 * s, 1.3 * s, '#ffd890', .16); Q.flat(0, v.x, .03, v.z + 1.5 * s, 3 * s, '#ffb050', .3, .1, 1, 1.9 * s); Q.flat(7, v.x, .025, v.z + .2 * s, 2.7 * s, '#000000', .45, .1, 0, 1.3 * s);
    var e = VENT[o.menu]; if (e && !o.still) for (i = 0; i < 5; i++) { var u = (S.time * .3 + i * .2 + x * .01) % 1; Q.face(11, v.x + (e[0] + Math.sin(i * 2.4 + u * 3) * .3) * s, (e[1] + u * 1.7) * s, v.z + .1, (.22 + u * .34) * s, '#fff2e0', .3 * Math.sin(u * Math.PI), .1, 0); }
  };
  A.counter = function (key, x, y, sc, o) {
    var v = at(x, y + 28 * sc), s = sc * v.k; pools.counter.put(v.x, 0, v.z, 0, s); var b = board(key, o.label, 2.1, .6, o.style); b.visible = true; b.position.set(v.x, .72 * s, v.z + .59 * s); b.scale.setScalar(s); S.quads.flat(7, v.x, .025, v.z + .2 * s, 2.1 * s, '#000000', .45, .1, 0, 1.2 * s);
    (o.shelf || []).forEach(function (m, i) { if (!pools['f:' + m]) return; var x = v.x + (-1.4 + i * .55) * s, z = v.z + (i % 2 ? -.16 : .2) * s; pools.plate.put(x, 1.48 * s, z, 0, s * .66); pools['f:' + m].put(x, 1.53 * s, z, .2, s * .86); }); if (o.style && o.style.goldStall) S.quads.beam(v.x - 1.7 * s, 1.52 * s, v.z + .72 * s, v.x + 1.7 * s, 1.52 * s, v.z + .72 * s, .05, '#ffd060', .9);
  };
  A.table = function(x,y,sc){var v=at(x,y+32*sc),k=sc*v.k;pools.dining.put(v.x,0,v.z,0,k);};
  A.coin = function (x, y, i, still) { var v = at(x, y + 14); pools.coin.put(v.x, (.42 + (still ? 0 : Math.abs(Math.sin(S.time * 3 + i)) * .16)) * v.k, v.z, still ? .3 : S.time * 2 + i, v.k); S.quads.flat(7, v.x, .03, v.z, .34, '#000000', .4, .1, 0, .24); S.quads.glow(v.x, .4, v.z + .2, .6, '#ffd050', .35); };
  A.gull = function (x, y, life, still) {   // flies above the ground: the point in the air that covers x, y
    var h = 3.4, v = S.ground(x / view.W * S.w, y / view.H * S.h, h), k = at(x, y).k * 1.25, f = still ? .2 : Math.sin(S.time * 13) * .65; pools.gull.put(v.x, h, v.z, .5, k); [-1, 1].forEach(function (q) { m0.makeRotationY(.5); m0.setPosition(v.x, h + .08 * k, v.z); m0.multiply(m1.makeScale(q * k, k, k)); m0.multiply(m1.makeRotationZ(f)); m0.multiply(m1.makeTranslation(.18, 0, 0)); pools.wing.putM(m0); });
    S.quads.face(1, v.x, h, v.z, 1.15 * k, '#ff9e74', .3 + .6 * life, .09); S.quads.glow(v.x, h, v.z, 1.5 * k, '#ff8a5a', .25);
  };
  A.dish = function (x, y, id) { var v = S.ground(x / view.W * S.w, y / view.H * S.h, 2.6); if (v && pools['f:' + id]) pools['f:' + id].put(v.x, 2.6, v.z, S.time * 9, 1.1); };
  A.spot = function (x, y, r) { var v = at(x, y + 40); S.quads.flat(0, v.x, .035, v.z, r / U, '#ffcf70', .42); S.quads.flat(2, v.x, .045, v.z, r * .8 / U, '#ffe0a0', .55, .05); };
  A.guests = function (x, y, order) { var v = at(x, y + 42); S.quads.flat(1, v.x, .05, v.z, 1.05 * v.k, order ? '#ffc04f' : '#ff7a5a', .9, .12); };
  A.pop = function (x, y, c, n) { var v = at(x, y + 30); S.burst(v.x, 1.6, v.z, n || 10, c, 2.6, .1, .7, { g: 3 }); };

  // ------------------------------------------------------------ the six streets
  var LOOK = {
    1: { sky: ['#14223c', '#53688a', '#5a4032'], g: ['#5c5f66', '#86817c'], mosaic: '#b4805a', wall: ['#6e4c38', '#b07c54'], roof: '#33464e', fog: '#1a2c3c', moon: '#a8c4ff', lan: ['#ff9a3c', '#ffb85a'] },
    2: { sky: ['#0e2038', '#3f7088', '#3a4a4a'], g: ['#77604a', '#96795a'], wall: ['#3f5a68', '#6f8c94'], roof: '#9a4a38', fog: '#143246', moon: '#a0d4ff', lan: ['#ffc05a', '#ff8a5a'], sea: 1 },
    3: { sky: ['#1a1a3e', '#5a5088', '#4a3a48'], g: ['#61617c', '#7f7c90'], wall: ['#54425a', '#85688a'], roof: '#3a3a5c', fog: '#22244a', moon: '#c0b8ff', lan: ['#ff7a8a', '#ffc05a', '#8ad0ff'], sea: 1 },
    4: { sky: ['#12281f', '#4c7460', '#4a4434'], g: ['#6e6e68', '#8e8a7c'], wall: ['#6a3a30', '#a05a44'], roof: '#2f4a42', fog: '#1a3a2e', moon: '#d4e4dc', lan: ['#ff8a6a', '#ffd070', '#9ae08a'], pine: 1 },
    5: { sky: ['#1a2c4a', '#7c98b8', '#6a7484'], g: ['#a4b6c8', '#cfdce6'], wall: ['#5e4c48', '#927a6c'], roof: '#e8f2fa', fog: '#4a6480', moon: '#d0e4ff', lan: ['#ff8a4a', '#ffd06a'], pine: 1, snow: '#f6fbff' },
    6: { sky: ['#120e30', '#5a4c94', '#4a3c70'], g: ['#7c789a', '#a49ebc'], wall: ['#5a4a86', '#8c78bc'], roof: '#d8b860', fog: '#241c50', moon: '#dcd6f4', lan: ['#ffe07a', '#c8a0ff', '#8ae0ff'], moonland: 1 }
  };
  function build(ch, style) {
    var L = LOOK[ch] || LOOK[1], key = [ch, Math.round(view.W / 20), Math.round(view.H / 20), !!style.lanterns].join(); if (key === worldKey) return; worldKey = key; if (world) { world.meshes.forEach(function (m) { if (m.material && m.material.uniforms) m.material.dispose(); S.drop(m); }); } var out = [], R = G.rng(ch * 31 + 5), W = view.W, H = view.H, sky = Math.min(120, H * .16);
    var zb = at(W / 2, sky + 26).z, zf = at(W / 2, H + 40).z, half = function (z) { return W / 2 / U * (view.d - z * Math.cos(TILT)) / view.d; }, hb = half(zb) + 1, hf = half(zf), snow = L.snow;
    var a = new G.T.Color(L.g[0]), b2 = new G.T.Color(L.g[1]), q = new G.T.Color();
    out.push(S.mesh(G.make(function (b) {   // paving, or planks on the pier, or moon dust
      var deck = ch === 2, w = deck ? 3.4 : 1.3, d = deck ? .62 : .82, mid = (zb + zf) / 2 + 1, warm = new G.T.Color(L.mosaic || '#a8805c'); b.box(hb * 2 + 8, .3, zf - zb + 14, { at: [0, -.32, (zb + zf) / 2 - 3], c: P.shade(L.g[0], .45), r: 0 });
      for (var z = zb - .2, n = 0; z < zf; z += d, n++) for (var x = -hb - 2 - (n % 2) * w / 2; x < hb + 2; x += w) { if (Math.abs(x + w / 2) > half(z) + w) { R(); continue; } var t = R(); q.copy(a).lerp(b2, t); if (t > .9) q.multiplyScalar(.8); if (!deck) { var rr = Math.hypot(x + w / 2, (z + d / 2 - mid) * 1.1), ed = half(z) - Math.abs(x + w / 2); if (rr > 3.6 && rr < 4.5 || rr < 1.1 || ed > .7 && ed < 1.7) q.lerp(warm, .62); } b.box(w - .07, .2, d - .07, { at: [x + w / 2, -.1 + (t - .5) * .02, z + d / 2], c: '#' + q.getHexString(), r: deck ? .035 : .06, m: L.moonland ? [.6, 0, .03, 0] : [.3 + t * .25, 0, 0, 0] }); }
      if (snow) for (var i = 0; i < 40; i++) { z = zb + R() * (zf - zb); var sd = R() < .5 ? -1 : 1; b.ball(.5 + R() * .7, { at: [sd * (half(z) - R() * .8), -.05, z], s: [1.3, .35, 1], c: '#dcE8f4', c2: snow, seg: 10 }); }
    }), { cast: false }));
    if (L.sea) { var wg = new G.T.PlaneGeometry(80, 40, 1, 1); wg.rotateX(-Math.PI / 2); wg.translate(0, -.7, zb - 21); out.push(G.water(S, wg, { deep: ch === 2 ? '#0f3a54' : '#2a2a64', light: ch === 2 ? '#8ae0e8' : '#c8a8ff', scale: .16 })); }
    out.push(S.mesh(G.make(function (b) {
      var x, i, t;
      if (L.sea) {
        for (x = -hb; x <= hb; x += 1.9) { b.cyl(.13, .16, 1.5, { at: [x, .3, zb - .55], c: '#5a4030', c2: '#8a684a', seg: 8 }); b.ball(.17, { at: [x, 1.05, zb - .55], c: snow || '#c8a070', seg: 8 }); } [.42, .84].forEach(function (y) { b.cyl(.045, .045, hb * 2, { at: [0, y, zb - .55], rot: [0, 0, Math.PI / 2], c: '#c0a078', seg: 6 }); });
        for (i = 0; i < 4; i++) boat(b, -hb + (i + .6) * hb / 2, -.55, zb - 3.4 - i % 2 * 2.8, 1 + R() * .3, i, L);
        if (ch === 3) { b.tube([[-hb - 4, -.4, zb - 9], [-hb / 2, 1.8, zb - 9], [0, 2.4, zb - 9], [hb / 2, 1.8, zb - 9], [hb + 4, -.4, zb - 9]], .3, { c: '#8a5a5a', c2: '#e0a888', seg: 40, sides: 8, s: [1, 1, 1] }); }
      } else for (i = 0, x = -hb - 1; x < hb + 1; i++) { t = 3 + R() * 1.4; house(b, x + t / 2, zb - 1.7, t - .15, 3 + R() * 1.6, 2.4, L, i, R); if (R() < .9) house(b, x + t / 2 + 1, zb - 5.2, t, 4.4 + R() * 1.6, 2.4, L, i + 3, R); x += t; }
      if (L.pine) for (i = 0; i < 26; i++) { x = (R() * 2 - 1) * (hb + 2); P.fir(b, x, 0, zb - 3.4 - R() * 6, (1.7 + R()) * .56, { leaf: snow ? ['#3a6470', '#8ab4bc'] : ['#1f4a38', '#5a9a5c'] }, i, 1, snow); }
      // things along both sides, always near the edge
      for (var y = 190, k = 0; y < H; y += 150, k++) [-1, 1].forEach(function (sd, j) {
        var v = at(sd < 0 ? 26 : W - 26, y + (j ? 60 : 0)), id = (k * 2 + j + ch) % 4;
        if (id === 0) { b.at(v.x, 0, v.z, function () { b.box(.95, .6, .7, { at: [0, .3, 0], c: '#6a4630', c2: '#a87a50' }); P.range(7, function (i, a) { b.ball(.26, { at: [Math.cos(a) * .25, .8 + (i % 3) * .16, Math.sin(a) * .18], c: snow ? '#9cc0c0' : '#2f6a44', c2: snow || '#7cc06a', m: [.8, 0, 0, .3], seg: 8, flat: true, jit: .2, seed: i }); }); P.flower(b, .1, .95, .3, 1.6, '#ff9ab8'); P.flower(b, -.25, .9, .25, 1.5, '#ffe08a'); }); }
        else if (id === 1) { b.at(v.x, 0, v.z, function () { b.box(.8, .62, .7, { at: [0, .31, 0], c: '#7a5232', c2: '#b8854e' }); b.box(.7, .56, .62, { at: [.1, .9, 0], rot: [0, .25, 0], c: '#8a6038', c2: '#c8965c' }); [0, 1, 2, 3].forEach(function (i) { b.ball(.17, { at: [-.1 + i % 2 * .3, 1.24, -.1 + (i >> 1) * .22], c: ['#e8603a', '#ffb040', '#e8603a', '#8ac060'][i], m: M.satin, seg: 9 }); }); }); }
        else if (id === 2) { b.at(v.x, 0, v.z, function () { b.cyl(.09, .13, 3, { at: [0, 1.5, 0], c: '#2c3a40', m: M.metal, seg: 8 }); b.box(.5, .56, .5, { at: [0, 3.1, 0], c: '#ffe0a0', m: M.glow }); b.cone(.5, .32, { at: [0, 3.55, 0], c: snow || '#2c3a40', seg: 4, rot: [0, Math.PI / 4, 0] }); }); lights.push([v.x, 3.1, v.z, '#ffd080', 1.5]); }
        else { b.at(v.x, 0, v.z, function () { b.lathe([[0, 0], [.34, 0], [.46, .4], [.36, .8], [.4, .86], [0, .8]], { c: '#4a2e24', c2: '#8a5a40', m: M.glaze, seg: 16 }); b.lathe([[0, 0], [.24, 0], [.33, .3], [.25, .56], [.28, .6], [0, .56]], { at: [.6 * -sd, 0, .3], c: '#54382c', c2: '#a8704c', m: M.glaze, seg: 16 }); }); }
      });
    })));
    var lights0 = lights; lights = []; world = { meshes: out, L: L, ch: ch, zb: zb, hb: hb, lights: lights0, strings: [] };
    // strings of paper lanterns across the street
    var rows = style.lanterns ? 3 : 2; for (var r = 0; r < rows; r++) { var z0 = zb + .7 + r * .9 + (r > 1 ? (zf - zb) * .3 : 0), hx = half(z0) + .8, n = Math.max(5, Math.round(hx * .95)), pts = [], y0 = 4.3 + r * .15; for (var i = 0; i <= 12; i++) { var u = i / 12 * 2 - 1; pts.push([u * hx, y0 - (1 - u * u) * 1.05, z0]); } if (r > 1) y0 += .5; world.strings.push({ z: z0, hx: hx, n: n, y: y0 }); if (r > 1) pts.forEach(function (p) { p[1] += .5; }); out.push(S.mesh(G.make(function (b) { b.tube(pts, .025, { c: '#1a2228', seg: 30, sides: 4 }); }), { cast: false })); }
    S.light({ sky: L.sky, fog: [L.fog, view.d + 8, view.d + 40], back: L.fog, sunColor: L.moon, sunPower: 1.9, sunDir: [-.6, .75, .45], hemi: .95, rim: L.moon, exposure: 1.08, envPower: .5, post: { wet: L.snow ? null : { y: .02, k: .75, dry: .4, h: .16 } }, shadow: 10 }); S.aim(G.V(0, 0, 0), Math.min(20, Math.max(W, H / Math.sin(TILT)) / 2 / U + 1));
  }
  var lights = [];
  function house(b, x, z, w, h, d, L, i, R) {
    b.at(x, 0, z, function () {
      b.box(w, h, d, { at: [0, h / 2, 0], c: L.wall[0], c2: L.wall[1], r: .05 }); var n = Math.max(2, Math.floor(w / 1.1)), k, r;
      for (r = 0; r < 2; r++) for (k = 0; k < n; k++) { var X = (k - (n - 1) / 2) * w / n, on = R() < .68, Y = r ? h - .75 : .95; b.box(.66, r ? .7 : 1.25, .08, { at: [X, Y, d / 2 + .02], c: '#33241e', r: .02 }); b.box(.55, r ? .58 : 1.1, .06, { at: [X, Y, d / 2 + .06], c: on ? (i + k) % 3 ? '#ffc068' : '#ffdf9a' : '#3a4858', m: on ? [.6, 0, .55, 0] : M.glaze, r: 0 }); b.box(.05, r ? .58 : 1.1, .05, { at: [X, Y, d / 2 + .1], c: '#33241e', r: 0 }); b.box(.55, .05, .05, { at: [X, Y, d / 2 + .1], c: '#33241e', r: 0 }); }
      [-1, 1].forEach(function (s) { b.box(w + .5, .16, d * .72, { at: [0, h + .3, s * d * .31], rot: [s * .5, 0, 0], c: P.shade(L.roof, .75), c2: L.roof, r: .04 }); }); for (k = 0; k < Math.round((w + .4) / .3); k++) b.cyl(.07, .07, d * .74, { at: [-w / 2 - .12 + k * .3, h + .4, d * .31], rot: [Math.PI / 2 + .5, 0, 0], c: L.roof, seg: 5 }); b.cyl(.12, .12, w + .6, { at: [0, h + .68, 0], rot: [0, 0, Math.PI / 2], c: L.snow || P.shade(L.roof, 1.2), seg: 8 });
      if (i % 2) b.box(w * .8, .07, .8, { at: [0, 1.85, d / 2 + .4], rot: [.35, 0, 0], c: ['#c85a48', '#4a8a80', '#d09a48'][i % 3], c2: '#f0d8b0', r: .02 });
      if (L.moonland) b.ball(.3, { at: [0, h + 1.05, 0], c: '#ffe9a0', m: M.glow, seg: 12 });
    });
  }
  function boat(b, x, y, z, s, i, L) { b.at(x, y, z, function () { b.lathe([[0, 0], [.7, .08], [1.05, .5], [.98, .56], [.7, .3], [0, .26]], { s: [1.9, 1.1, .85], c: ['#8a4a34', '#3f6a80', '#a07a40'][i % 3], c2: '#e8c8a0', seg: 18 }); b.box(1.1, .8, .8, { at: [-.4, .8, 0], c: '#d8c4a0', c2: '#fff0d8' }); b.box(1.4, .12, 1.05, { at: [-.4, 1.26, 0], c: L.roof }); b.box(.4, .34, .05, { at: [-.4, .86, .42], c: '#ffd890', m: M.glow, r: 0 }); b.cyl(.05, .06, 2.4, { at: [.7, 1.4, 0], c: '#6a4a34', seg: 6 }); b.ball(.16, { at: [.7, 2.7, 0], c: '#ffd070', m: M.glow, seg: 9 }); }, 0, (i % 2 ? .25 : -.2), 0, s); lights.push([x, y + 2.6 * s, z, '#ffc060', 1.2], [x, -.5, z + 1.4, '#ffb060', 1.4]); }

  // ------------------------------------------------------------ frames
  function under(cv, W, H) {
    var host = cv.parentNode, w = cv.clientWidth, h = cv.clientHeight, k = [w, h, W, H, cv.offsetLeft, cv.offsetTop].join(); cv0 = cv; if (S.canvas.parentNode !== host) { S.canvas.style.position = 'absolute'; host.insertBefore(S.canvas, cv); last = ''; } if (cv.style.background !== 'none') cv.style.background = 'none';
    if (k === last) return; last = k; S.canvas.style.cssText = 'position:absolute;z-index:0;pointer-events:none;left:' + (cv.offsetLeft + cv.clientLeft) + 'px;top:' + (cv.offsetTop + cv.clientTop) + 'px'; S.size(w, h); fit(W, H);
  }
  function open(ch, style) { var now = root.performance.now(), dt = Math.min(.1, (now - then) / 1000 || 0); then = now; build(ch, style); S.begin(dt); A.dt = dt; Object.keys(boards).forEach(function (k) { boards[k].visible = false; }); }
  function lampShare(d) { return 1 / (1 + .8 * Math.max(0, 1 - d / 9)); }
  function close(still, spots) {
    var Q = S.quads, t = still ? 0 : S.time, L = world.L; world.strings.forEach(function (r, j) { for (var i = 0; i < r.n; i++) { var u = (i + .5) / r.n * 2 - 1, x = u * r.hx, y = r.y - (1 - u * u) * 1.05 - .42, c = L.lan[(i + j) % L.lan.length]; pools.lantern.put(x, y, r.z, 0, 1, { rz: Math.sin(t * 1.1 + i * 1.7) * .07, color: c, glow: .06 }); Q.glow(x, y, r.z + .2, 1.1, c, .38); if (i % 2 === j % 2) Q.flat(0, x, .03, r.z + 1.2 + j * 1.6, 2.7, c, .26, .1, 1, 1.9); } });
    world.lights.forEach(function (q) { Q.glow(q[0], q[1], q[2] + .3, q[4], q[3], .4); }); if (!still) for (var i = 0; i < 16; i++) Q.glow(((i * .618 + t * .004) % 1 * 2 - 1) * world.hb, 1 + (i * .37 % 1) * 3 + Math.sin(t * .7 + i) * .3, world.zb + (i * .77 % 1) * 16, .07, world.L.snow ? '#ffffff' : '#ffe09a', .7 * Math.max(0, Math.sin(t * 1.3 + i * 2.1)));
    // two lamps high above the street: near together they share their light, so nobody under them turns into a white shape
    var p0 = spots[0], p1 = spots[spots.length - 1], near = lampShare(Math.hypot(p1.x - p0.x, p1.y - p0.y) / U);
    lamps.forEach(function (l, i) { var q = spots[Math.min(i, spots.length - 1)], v = at(q.x, q.y + 60); l.position.set(v.x, 9, v.z + 3); l.intensity = [64,54][i] * near * (world.dim || 1) * (still ? 1 : 1 + Math.sin(S.time * 5 + i) * .02); }); return S.end(A.dt);
  }
  // the whole night: fill() places everything
  A.frame = function (cv, p, o, fill) { under(cv, p.W, p.H); open(o.chapter, o.style || {}); fill(A); return close(o.still, [p.kitchen, p.hall]); };
  // a still picture into another canvas (the title card); the next frame of the night puts everything back
  A.poster = function (cv, W, H, o, fill) {
    var w = Math.max(2, cv.clientWidth), h = Math.max(2, cv.clientHeight); S.size(w, h); fit(W, H); last = ''; open(o.chapter, {}); world.dim = .55; fill(A); var ok = close(true, [{ x: W / 2, y: H * .5 }]); world.dim = 1; if (!ok) return false; var g = cv.getContext('2d'); cv.width = S.canvas.width; cv.height = S.canvas.height; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(S.canvas, 0, 0); return true;
  };
  root.NST3 = A;
})(typeof window !== 'undefined' ? window : globalThis);
