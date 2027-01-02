/* 내가 모닥불 — drawing. Canvas 2D, all art drawn in code (no image files).
 * Calm by design: the field never moves, zooms or shakes. It fills the whole screen (scaled to fit, centred; any spare
 * room is painted as more forest floor). The player is the campfire in the middle: a small fire spirit that grows
 * bigger and brighter with its level and build. Every big attack is drawn on the ground first; a fire burst breaks it.
 */
(function (root) {
  'use strict';
  var EK = root.EK;
  var W = EK.W, H = EK.H, FX = EK.FIREX, FY = EK.FIREY, TAU = Math.PI * 2;
  // fire and foes are painted larger than their rule circles, standing on the same spot, so they read on a small screen
  var FIRE_K = 1.55, FOE_K = 1.4;
  var cv, ctx, bg, lvY = 0, scale = 1, dpr = 1, offX = 0, offY = 0, cw = W, ch = H, ext = { x0: 0, y0: 0, x1: W, y1: H }, stageN = 0, fx = [], nums = [], parts = [], hurtT = 0, reviveT = 0, chillT = 0, lastNow = 0, hx = EK.HX, hy = EK.HY, walkT = 0, pings = [];

  var PAL = {
    1: { g1: '#3d6d45', g2: '#274a33', dot: '#4b8458', tree: '#15321f', tree2: '#2a5a3a', rock: '#66796a', acc: '#9fe08a' },
    2: { g1: '#346461', g2: '#20423f', dot: '#468480', tree: '#132f2d', tree2: '#2a615a', rock: '#62807c', acc: '#8ff0d6' },
    3: { g1: '#474a6e', g2: '#2d2f49', dot: '#5c618c', tree: '#1f2039', tree2: '#414670', rock: '#7d82a8', acc: '#d0ceff' },
    4: { g1: '#4a6888', g2: '#2f445e', dot: '#6d8eb0', tree: '#22364e', tree2: '#44688c', rock: '#a0b8d2', acc: '#e4f4ff' },
    5: { g1: '#63403a', g2: '#3e2926', dot: '#875448', tree: '#2c1a18', tree2: '#5a362f', rock: '#8a6a60', acc: '#ffbd85' }
  };
  // each flame kind burns in its own colours: outer, middle, heart
  // each evolution has its own colour: the fire bursts in it at the moment, and keeps a soft halo of it afterwards
  var EVO_COL = { bolt: '#9fd8ff', orbit: '#ffe066', nova: '#fff6c8', chain: '#c9a6ff', frost: '#bff0ff', mortar: '#ff8a6a', thorn: '#8fe39a' };
  // weather by chapter (visual only, nothing in the simulation): 1 drifting leaves, 2 rain and low mist, 3 slow fog, 4 snow, 5 rising ash.
  // The season (from the hub's season file, or the month) adds a few of its own: spring petals, summer fireflies, autumn leaves, winter flakes.
  var WEATHER = { 1: 'leaf', 2: 'rain', 3: 'fog', 4: 'snow', 5: 'ash' };
  var season = '', calmMode = false, wx = [], evoM = null;
  function setSeason(s) { season = s || ''; wx = []; }
  function setCalm(b) { calmMode = !!b; if (calmMode) wx = []; }
  var HERO_COL = { k: ['#ff7a2a', '#ffb43c', '#fff0a0'], m: ['#4fae5a', '#ffb43c', '#f2ffb0'], l: ['#ff9a3a', '#ffd27a', '#fff6d0'], s: ['#7a6ad6', '#9fd0ff', '#eef8ff'], t: ['#d0573a', '#8fc35a', '#fff0c0'] };

  function rnd(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // On a wide screen the field is drawn lying on its side: what comes from the top of the 400 x 720 field comes from the left,
  // so the same fight fills the width and everything is nearly twice as big. Only the drawing turns; rules and saves do not know.
  var turned = false, DIRS = { left: 'up', up: 'left', right: 'down', down: 'right' };
  function setTurned(b) {
    if (b === turned) return; turned = b;
    W = b ? EK.H : EK.W; H = b ? EK.W : EK.H; FX = b ? EK.FIREY : EK.FIREX; FY = b ? EK.FIREX : EK.FIREY;
    fx = []; nums = []; parts = []; wx = [];
  }
  // where something comes from, in the words of the picture on screen
  function dir(d) { return turned && DIRS[d] || d; }
  function flip(o) {
    var c = Object.create(o); c.x = o.y; c.y = o.x;
    if (o.ox != null) { c.ox = o.oy; c.oy = o.ox; }
    if (o.vx != null) { c.vx = o.vy; c.vy = o.vx; }
    if (o.x2 != null) { c.x2 = o.y2; c.y2 = o.x2; }
    if (o.tx != null) { c.tx = o.ty; c.ty = o.tx; }
    if (o.x0 != null) { c.x0 = o.y0; c.y0 = o.x0; }
    return c;
  }
  function turnState(st) {
    var v = Object.create(st);
    ['enemies', 'drops', 'shells', 'shots', 'foeShots', 'warns', 'patches', 'orbs'].forEach(function (k) { if (st[k]) v[k] = st[k].map(flip); });
    for (var i = 0; i < st.ev.length; i++) { var e = st.ev[i]; if (e.x != null || e.pts) { var c = Object.assign({}, e); if (e.x != null) { c.x = e.y; c.y = e.x; } if (e.pts) c.pts = e.pts.map(flip); st.ev[i] = c; } }
    return v;
  }

  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); resize(); }
  // the canvas covers the whole play screen; the W x H field is scaled to fit between the top bar and the buttons
  // (ins.t, ins.b in CSS px), so nothing on the field passes under them; the space around it is drawn as more forest
  var insT = 0, insB = 0;
  function resize(ins) {
    if (!cv) return;
    cw = cv.clientWidth || W; ch = cv.clientHeight || H; dpr = Math.min(3, root.devicePixelRatio || 1);
    if (ins) { insT = Math.max(0, +ins.t || 0); insB = Math.max(0, +ins.b || 0); }
    var t = insT, b = insB; if (t + b > ch * 0.4) { t = 0; b = 0; }
    var ah = ch - t - b, wide = cw / ah;
    setTurned(wide > (turned ? 1.02 : 1.12));
    scale = Math.min(cw / W, ah / H); offX = (cw - W * scale) / 2; offY = t + (ah - H * scale) / 2;
    ext = { x0: -offX / scale, y0: -offY / scale, x1: W + offX / scale, y1: H + (ch - offY - H * scale) / scale };
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    bg = null;
  }
  // screen point (client px) -> field point
  function toField(clientX, clientY) {
    var r = cv.getBoundingClientRect();
    var p = { x: (clientX - r.left - offX) / scale, y: (clientY - r.top - offY) / scale };
    return turned ? { x: p.y, y: p.x } : p;
  }
  function layout() { return { scale: scale, offX: offX, offY: offY, cw: cw, ch: ch, turned: turned }; }
  function ping() {}
  function setStage(n) { if (n !== stageN) { stageN = n; bg = null; wx = []; } fx = []; nums = []; parts = []; evoM = null; hurtT = 0; reviveT = 0; chillT = 0; tierT = 0; }

  // Cached artwork: dark foreground boughs, moonlit treeline, trails and scree.
  // All positions and randomness in this layer are decorative only.
  function makeBg() {
    var p = PAL[stageN] || PAL[1], c = root.document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    var g = c.getContext('2d'); g.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
    var X0 = ext.x0, Y0 = ext.y0, EW = ext.x1 - X0, EH = ext.y1 - Y0;
    var gr = g.createRadialGradient(FX, FY, 12, FX, FY, Math.max(EW * 0.58, EH * 0.67));
    gr.addColorStop(0, p.g1); gr.addColorStop(0.52, p.g2); gr.addColorStop(1, '#080d16');
    g.fillStyle = gr; g.fillRect(X0, Y0, EW, EH);
    var r = rnd(stageN * 977 + 5), i, x, y, a, d;
    // Composed dusk floor: a cool clearing, warm hearth, and long woodland shadows.
    // All geometry is decorative and cached. The center remains free of opaque cover.
    var dusk=g.createLinearGradient(X0,Y0,X0+EW,Y0+EH);
    dusk.addColorStop(0,'rgba(90,133,149,.17)');dusk.addColorStop(.53,'rgba(23,47,55,0)');dusk.addColorStop(1,'rgba(7,17,24,.18)');
    g.fillStyle=dusk;g.fillRect(X0,Y0,EW,EH);
    g.save();g.translate(FX,FY);
    for(var seam=0;seam<17;seam++) {
      var sy=-245+seam*30, sw=90+Math.abs(sy)*.24;
      g.strokeStyle=seam%3?'rgba(191,181,141,.055)':'rgba(202,188,151,.10)';g.lineWidth=.8;
      g.beginPath();g.moveTo(-sw,sy);g.bezierCurveTo(-sw*.3,sy-8,sw*.4,sy+7,sw,sy-3);g.stroke();
    }
    // Broad directional tree shadows belong to terrain, not enemy attack warnings.
    g.fillStyle='rgba(2,9,17,.12)';
    polygon(g,-145,-210,[-18,-22,12,-30,92,115,76,129]);
    polygon(g,143,-237,[-10,-20,18,-21,-37,153,-56,142]);
    g.restore();
    // Worn paths make the clearing read as a place, not a uniform grid. They have no gameplay meaning.
    g.save(); g.translate(FX, FY);
    var lanes = [.57, 1.94, 3.66, 5.08], fadePath = 285;
    for (i = 0; i < lanes.length; i++) {
      g.save(); g.rotate(lanes[i]);
      var road = g.createLinearGradient(0, 10, 0, -fadePath);
      road.addColorStop(0, 'rgba(184,128,91,0)');
      road.addColorStop(.34, 'rgba(191,161,116,.12)');
      road.addColorStop(.68, 'rgba(175,147,106,.07)');
      road.addColorStop(1, 'rgba(175,147,106,0)');
      var curve = (i % 2 ? 1 : -1) * 27;
      g.beginPath(); g.moveTo(-19, 11); g.bezierCurveTo(-34 + curve, -78, -28 - curve, -194, -38 + curve, -fadePath);
      g.lineTo(29 + curve, -fadePath); g.bezierCurveTo(29 - curve, -181, 25 + curve, -48, 20, 11); g.closePath();
      g.fillStyle = road; g.fill(); g.restore();
    }
    g.restore();
    // A broken, shallow terrace is part of the floor painting, not a wall or collision ring.
    g.save();g.translate(FX,FY+3);g.scale(1,.77);
    for(var terrace=0;terrace<8;terrace++) {
      var ta=terrace*TAU/8+.10, tb=ta+.49, rad=114;
      g.strokeStyle='rgba(2,7,12,.29)';g.lineWidth=10;g.beginPath();g.arc(3,5,rad,ta,tb);g.stroke();
      g.strokeStyle=p.rock;g.lineWidth=7;g.beginPath();g.arc(0,0,rad,ta,tb);g.stroke();
      g.strokeStyle='rgba(197,177,133,.31)';g.lineWidth=1.1;g.beginPath();g.arc(0,-1,rad-3,ta,tb);g.stroke();
    }
    g.restore();
    // Old flagstones and fire-scorched ground make a coherent inhabited clearing.
    // This layer is cached: fixed decoration never reads or advances gameplay RNG.
    g.strokeStyle = 'rgba(164,142,110,.16)'; g.lineWidth = 2;
    for (i = 0; i < 10; i++) {
      a = i * TAU / 10 + .16; x = FX + Math.cos(a) * 83; y = FY + Math.sin(a) * 66;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = 'rgba(7,13,17,.35)'; polygon(g, 2, 3, [-10,-7,9,-9,13,5,-7,8]);
      g.fillStyle = i % 3 ? p.rock : p.tree2; polygon(g, 0, 0, [-10,-7,9,-9,13,5,-7,8]);
      g.strokeStyle = 'rgba(213,194,153,.40)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-9,-6); g.lineTo(8,-8); g.lineTo(12,4); g.stroke();
      g.restore();
    }
    g.save(); g.translate(FX, FY + 8); g.scale(1,.65);
    var soot = g.createRadialGradient(0,0,18,0,0,64); soot.addColorStop(0,'rgba(8,12,16,.55)'); soot.addColorStop(1,'rgba(8,12,16,0)');
    g.fillStyle=soot; ell(g,0,0,64,64); g.restore();
    // A moonlit band above the clearing; the pool of heat below is drawn live.
    g.save(); g.translate(FX - 68, FY - 236); g.scale(1.45, 0.50);
    var m = g.createRadialGradient(0, 0, 0, 0, 0, 184);
    m.addColorStop(0, p.acc + '24'); m.addColorStop(1, p.acc + '00');
    g.fillStyle = m; g.fillRect(-184, -184, 368, 368); g.restore();
    // Cached boundary ruins give the clearing a built silhouette; the combat center stays untouched.
    for(var pillar=0;pillar<6;pillar++) {
      var pa=-Math.PI*.9+pillar*Math.PI*.36, pr=216, px=FX+Math.cos(pa)*pr*(turned?1.23:1), py=FY+Math.sin(pa)*pr*(turned?.8:1.23);
      var ph=18+(pillar%3)*9;
      g.fillStyle='rgba(2,6,13,.35)';ell(g,px+7,py+3,18,5);
      g.fillStyle=p.tree;polygon(g,px,py,[-9,0,-8,-ph,2,-ph-6,9,-ph+1,10,0]);
      g.fillStyle=p.rock;polygon(g,px,py,[-8,-ph,2,-ph-6,4,-5,-5,0]);
      g.strokeStyle=p.acc+'66';g.lineWidth=1;
      g.beginPath();g.moveTo(px-3,py-ph+6);g.lineTo(px-1,py-ph+12);g.lineTo(px+1,py-ph+5);g.stroke();
      g.strokeStyle='rgba(239,197,142,.25)';g.beginPath();g.moveTo(px-7,py-ph);g.lineTo(px+2,py-ph-5);g.stroke();
    }
    // Gnarled roots and broadleaf silhouettes frame the clearing at the viewport edges.
    // They are background decoration under actors, never new obstacles or controls.
    [false,true].forEach(function(right){
      g.save();if(right){g.translate(ext.x1,0);g.scale(-1,1);}else g.translate(X0,0);
      var edge=right?0:0;
      g.fillStyle=p.tree;polygon(g,edge,Y0,[0,0,25,0,19,EH*.23,10,EH*.43,0,EH*.69]);
      g.fillStyle=p.tree2;polygon(g,edge,Y0,[0,EH*.23,29,EH*.19,62,EH*.12,94,EH*.095,63,EH*.15,30,EH*.24,0,EH*.30]);
      g.strokeStyle=p.rock+'66';g.lineWidth=1.1;g.beginPath();g.moveTo(5,Y0+EH*.48);g.lineTo(12,Y0+EH*.25);g.lineTo(20,Y0+8);g.stroke();
      [[12,.08,31,17],[44,.07,32,16],[72,.045,27,13],[4,.32,23,30]].forEach(function(v){
        g.fillStyle=p.tree;ell(g,v[0],Y0+EH*v[1],v[2],v[3]);
        g.fillStyle=p.tree2;ell(g,v[0]+2,Y0+EH*v[1]-4,v[2]*.79,v[3]*.60);
      });
      g.restore();
    });
    // Scattered pine needles, fallen twigs and slate catch the light selectively.
    for (i = 0; i < 550; i++) {
      x = X0 + r() * EW; y = Y0 + r() * EH;
      g.globalAlpha = 0.12 + 0.32 * r(); g.fillStyle = i % 3 ? p.dot : p.rock;
      g.fillRect(x, y, 0.8 + r() * 2.6, 0.7 + r() * 1.6);
    }
    g.globalAlpha = 1;
    for (i = 0; i < 84; i++) {
      x = X0 + r() * EW; y = Y0 + r() * EH; d = Math.hypot(x - FX, y - FY);
      if (d < 32) continue;
      if (i % 4) {
        var reach = 3 + 7 * r();
        g.strokeStyle = d > 180 ? p.tree2 : 'rgba(189,157,112,.34)';
        g.lineWidth = 0.9; g.beginPath();
        g.moveTo(x - reach, y + 2); g.quadraticCurveTo(x - 2, y - reach, x + 1, y - 2);
        g.moveTo(x, y + 3); g.quadraticCurveTo(x + 4, y - 3, x + reach, y - 4); g.stroke();
      } else {
        var size = 3 + 7 * r();
        g.fillStyle = 'rgba(0,0,0,.32)'; ell(g, x + size * 0.4, y + 1, size * 1.45, size * .45);
        g.fillStyle = p.rock; polygon(g, x, y, [-size, 0, -size * .6, -size * .64, size * .3, -size * .72, size, -size * .13, size * .46, size * .4]);
        g.strokeStyle = 'rgba(213,203,167,.24)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - size * .6, y - size * .64); g.lineTo(x + size * .3, y - size * .72); g.stroke();
      }
    }
    // Layered silhouettes are painted on the floor under the playable actors.
    var flank = Math.max(0, (EW - W) * 0.5);
    var trees = [];
    for (i = 0; i < 48; i++) {
      a = TAU * i / 48 + r() * .12;
      trees.push({ x: FX + Math.cos(a) * ((turned ? 318 : 179) + flank * .64 + r() * 30), y: FY + Math.sin(a) * ((turned ? 172 : 274) + r() * (turned ? 44 : 96)), s: 15 + r() * 24, back: i % 2 === 0, lean: r() - .5 });
    }
    trees.sort(function (a, b) { return a.y - b.y; });
    trees.forEach(function (tr) {
      g.fillStyle = 'rgba(3,8,13,.24)'; ell(g, tr.x + tr.lean * tr.s, tr.y + 2, tr.s * .83, tr.s * .26);
      paintPine(g, tr.x, tr.y, tr.s, tr.lean, tr.back ? p.tree2 : p.tree, tr.back ? p.dot : '#142431');
    });
    var v = g.createLinearGradient(0, Y0, 0, ext.y1);
    v.addColorStop(0, 'rgba(5,9,16,.60)'); v.addColorStop(.24, 'rgba(5,9,16,0)');
    v.addColorStop(.75, 'rgba(5,9,16,0)'); v.addColorStop(1, 'rgba(5,9,16,.76)');
    g.fillStyle = v; g.fillRect(X0, Y0, EW, EH);
    bg = c;
  }
  function polygon(g, x, y, pts) {
    g.beginPath(); g.moveTo(x + pts[0], y + pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(x + pts[i], y + pts[i + 1]);
    g.closePath(); g.fill();
  }
  function paintPine(g, x, y, h, lean, c, light) {
    g.save(); g.translate(x, y); g.scale(h, h);
    g.fillStyle = '#0c141b'; g.fillRect(-.065, -.24, .13, .32);
    g.fillStyle = c;
    polygon(g, 0, 0, [lean *.24, -1, .28, -.70, .12, -.72, .41, -.43, .25, -.46, .49, -.17, .22, -.19, .31, -.12, -.30, -.09, -.19, -.20, -.47, -.16, -.23, -.45, -.39, -.43, -.10, -.72, -.24, -.69]);
    g.fillStyle = light; g.globalAlpha = .64;
    polygon(g, 0, 0, [lean * .24, -1, .03, -.30, -.31, -.20, -.23, -.38, -.36, -.44, -.11, -.70, -.20, -.70]);
    g.restore();
  }
  function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }

  // Geometric outcome seals: silhouette, not colour alone, communicates an actual event.
  // Coordinates stay local; there is no camera kick, hitbox change or extra simulation clock.
  function combatSeal(g, kind, x, y, size, opacity) {
    g.save(); g.translate(x, y); g.globalAlpha = Math.max(0, Math.min(1, opacity));
    g.strokeStyle = kind === 'block' ? '#bfe9ff' : kind === 'perfect' ? '#ffe6a1' : '#c8f0ca';
    g.fillStyle = '#101c24'; g.lineWidth = 2; g.lineJoin = 'round';
    g.beginPath();
    if (kind === 'block') {
      g.moveTo(0,-size); g.lineTo(size*.78,-size*.53); g.lineTo(size*.58,size*.43);
      g.lineTo(0,size); g.lineTo(-size*.58,size*.43); g.lineTo(-size*.78,-size*.53);
    } else if (kind === 'perfect') {
      for (var i=0;i<8;i++) { var a=-Math.PI/2+i*Math.PI/4,r=i%2?size*.32:size;
        if (!i) g.moveTo(Math.cos(a)*r,Math.sin(a)*r); else g.lineTo(Math.cos(a)*r,Math.sin(a)*r); }
    } else {
      g.moveTo(-size,-size*.5);g.lineTo(-size*.35,0);g.lineTo(-size,size*.5);
      g.lineTo(-size*.56,size*.82);g.lineTo(size*.35,0);g.lineTo(-size*.56,-size*.82);
    }
    g.closePath();g.fill();g.stroke();g.restore();
  }
  function outcomeSeal(kind,x,y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    // Large battles cannot accumulate an unbounded queue of decorative successes.
    var count=0; for(var i=fx.length-1;i>=0;i--) if(fx[i].k==='seal' && ++count>=20) fx.splice(i,1);
    fx.push({k:'seal',kind:kind,x:x,y:y-12,t:0,T:calmMode?14:22});
  }

  // ------------------------------------------------------------ events from the simulation
  function take(st, opts) {
    var e, i;
    for (i = 0; i < st.ev.length; i++) {
      e = st.ev[i];
      switch (e.k) {
        case 'hit':
          // numbers rise side by side: a new one starts just under the last one at the same spot, and a fourth at once is left out
          if (opts.nums) {
            var E3 = root.EK3, flat = !(E3 && E3.on), q0 = flat ? null : E3.point(e.x, e.y, 1), q1 = flat ? null : E3.point(e.x + 20, e.y + 20, 1), ux = flat ? 1 : Math.max(0.2, Math.abs(q1.x - q0.x) / 20) || 1, uy = flat ? 1 : Math.max(0.2, Math.abs(q1.y - q0.y) / 20) || 1;   // screen pixels to one step of the field
            var nx = e.x + (Math.random() - 0.5) * 8, ny = e.y, m, again = true, low = e.y + 40 / uy;
            while (again && ny < low) { again = false; for (m = 0; m < nums.length; m++) { var up = nums[m].y - nums[m].t * 0.7 / uy; if (Math.abs(nums[m].x - nx) < 28 / ux && Math.abs(up - ny) < 12.5 / uy) { ny = up + 13 / uy; again = true; } } }
            if (ny < low) nums.push({ x: nx, y: ny, v: e.d >= 1e4 && root.EKL ? root.EKL.num(e.d) : e.d >= 10 ? Math.round(e.d) : Math.round(e.d * 10) / 10, crit: e.crit, t: 0 });
          }
          if (nums.length > 40) nums.shift();
          puff(e.x, e.y + 6, e.crit ? '#ffe28a' : '#ffffff', e.crit ? 6 : 3, e.crit ? 55 : 38);
          break;
        case 'die':
          puff(e.x, e.y, foeColor(e.t), e.boss ? 40 : e.elite ? 20 : 9, e.boss ? 90 : 50);
          if (!calmMode && (e.boss || e.elite)) fx.push({ k: 'ring', x: e.x, y: e.y, r0: 6, r1: e.boss ? 46 : 25, t: 0, T: 22, c: '#ffd59a', w: 3 });
          break;
        case 'fade': puff(e.x, e.y, '#9aa', 6, 30); break;
        case 'nova': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 14, r1: e.r, t: 0, T: 16, c: e.ice ? '#bfe9ff' : '#ffb46b', w: 5 }); break;
        case 'move': fx.push({ k: 'mv', id: e.id, x: e.x, y: e.y, r: e.r, pts: e.pts, t: 0, T: e.id === 'bolt' ? 16 : e.id === 'mortar' ? 40 : e.id === 'thorn' ? 26 : 20, a: Math.random() * TAU }); if (e.id === 'chain' && e.pts) e.pts.forEach(function (p) { puff(p.x, p.y, '#e2ccff', 6, 60); }); break;
        case 'chain': fx.push({ k: 'zap', pts: e.pts.map(function (p) { return { x: p.x, y: p.y }; }), t: 0, T: e.small ? 6 : 9, w: e.small ? 1.5 : 2.5 }); break;
        case 'boom': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 4, r1: e.r, t: 0, T: 12, c: e.small ? '#ffd27a' : '#d9c3a0', w: e.small ? 2 : 4, fill: true }); puff(e.x, e.y, '#c8b08a', e.small ? 3 : 8, 50); break;
        case 'flareWarn': fx.push({ k: 'warn', x: e.x, y: e.y, r: e.r, t: 0, T: 12, c: '#ffb46b' }); break;
        case 'flare':
          fx.push({ k: 'blast', x: e.x, y: e.y, r: e.r, t: 0, T: calmMode ? 14 : 23 });
          if (!calmMode) { puff(e.x, e.y, '#ffad62', 20, 105); puff(e.x, e.y, '#ffeab4', 10, 64); }
          break;
        case 'clear': if (!calmMode) puff(FX, FY - 6, '#ffe0a0', 12, 62); break;
        case 'slam': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: e.r, t: 0, T: 14, c: '#e0c9a6', w: 6 }); break;
        case 'hurt': hurtT = 10; break;
        case 'lvl': if (fireTier(e.lv) > fireTier(e.lv - 1)) { tierC = tierCol(fireTier(e.lv), st.heroId)[1]; if (!calmMode) tierT = 40; } break;
        case 'revive': reviveT = 60; fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: 150, t: 0, T: 24, c: '#ffe08a', w: 8 }); break;
        case 'chill': chillT = 120; break;
        case 'block': outcomeSeal('block', e.x, e.y); puff(e.x, e.y, '#ffe9b0', 3, 30); break;
        case 'spawn': if (e.boss || e.elite) fx.push({ k: 'ring', x: e.x, y: e.y, r0: 4, r1: e.boss ? 46 : 30, t: 0, T: 20, c: e.boss ? '#ff9a9a' : '#ffd86b', w: 3 }); break;
        case 'chest': fx.push({ k: 'chest', x: e.x, y: e.y, t: 0, T: 50 }); break;
        case 'hot': fx.push({ k: 'ring', x: hx, y: hy, r0: 10, r1: 90, t: 0, T: 26, c: '#ff9a4a', w: 6 }); break;
        case 'evolve': nums = []; evoM = { id: e.id, at: 0, c: EVO_COL[e.id] || '#fff1a0' }; fx.push({ k: 'ring', x: hx, y: hy, r0: 10, r1: 160, t: 0, T: 36, c: '#fff1a0', w: 8 }); fx.push({ k: 'ring', x: hx, y: hy, r0: 4, r1: 110, t: 0, T: 28, c: '#ffb46b', w: 5 }); puff(hx, hy, '#fff1c2', 40, 140); break;
        case 'perfect': outcomeSeal('perfect', FX, FY); break;
        case 'guard': outcomeSeal('interrupt', e.x, e.y); fx.push({ k: 'ring', x: e.x, y: e.y, r0: 8, r1: 44, t: 0, T: 18, c: '#ffe08a', w: 5 }); fx.push({ k: 'txt', x: e.x, y: e.y - 66, s: root.EKL ? root.EKL.t('fx.block') : '막았다!', t: 0, T: 40 }); puff(e.x, e.y, '#fff1c2', 12, 60); break;
        case 'log': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 10, r1: 60, t: 0, T: 22, c: '#ffcf7a', w: 4, fill: true }); puff(e.x, e.y - 8, '#ffd27a', 18, 70); break;
        case 'iceBurst': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 6, r1: e.r, t: 0, T: 14, c: '#cfeeff', w: 5, fill: true }); puff(e.x, e.y, '#e8f8ff', 10, 50); break;
        case 'heal': if (e.x != null) { fx.push({ k: 'ring', x: e.x, y: e.y, r0: 6, r1: 26, t: 0, T: 16, c: '#8fe39a', w: 3 }); puff(e.x, e.y - 6, '#a8f0b0', 6, 30); } break;
        case 'relicGet': fx.push({ k: 'ring', x: e.x, y: e.y, r0: 8, r1: 46, t: 0, T: 22, c: '#ffd86b', w: 4 }); puff(e.x, e.y - 8, '#ffe9a0', 14, 60); break;
      }
    }
    st.ev.length = 0;
  }
  function puff(x, y, c, n, sp) {
    if (is3D()) { root.EK3.puff(x, y, c, n, sp); return; }
    for (var i = 0; i < n && parts.length < 220; i++) {
      var a = Math.random() * TAU, v = (0.3 + Math.random()) * sp / 30;
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.2, t: 0, T: 18 + Math.random() * 14, c: c, s: 1.5 + Math.random() * 2 });
    }
  }
  function foeColor(t) { return { rat: '#8a86a6', slime: '#7cc46a', bat: '#6a5a8a', beetle: '#a6774a', wisp: '#8fd6ff', golem: '#9aa0a8', toad: '#6fae5a', crow: '#4a4560', guard: '#a0a4b0', witch: '#bfe3ff', drake: '#e0744a' }[t] || '#fff'; }

  // ------------------------------------------------------------ the same frame in 3D: EK3 draws the world, this canvas keeps the words on top
  var was3D = false, tops = {};
  function is3D() { return !!(root.EK3 && root.EK3.on); }
  function frame3(st, alpha, now, opts, dtf) {
    var i, f, n, p, E3 = root.EK3, tier = fireTier(st.lv), sit = opts.situation || EK.flareSituation(st), evo = null, ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir(sit.direction)]; was3D = true; tops = {};
    for (i = fx.length - 1; i >= 0; i--) { fx[i].t += dtf; if (fx[i].t >= fx[i].T) fx.splice(i, 1); }
    parts.length = 0;
    if (evoM) { evoM.at += now - (evoM.last || now); evoM.last = now; var eq = evoM.at / 1700; if (eq >= 1) evoM = null; else evo = { c: evoM.c, q: eq, env: eq < 0.15 ? eq / 0.15 : eq > 0.7 ? (1 - eq) / 0.3 : 1 }; }
    E3.frame({ canvas: cv, cw: cw, ch: ch, insT: insT, insB: insB, turned: turned, stageN: stageN, st: st, alpha: alpha, now: now, dtf: dtf, fx: fx, FX: FX, FY: FY, calm: calmMode, season: season, hurtT: hurtT, reviveT: reviveT, tierT: tierT, tierC: tierC, evo: evo,
      grow: grow(st), fireCol: tierCol(tier, st.heroId), pale: tier > 0, rounds: Math.min(3, tierRound(tier)), TIER: TIER_COL, EVO: EVO_COL, burst: EK.burstR(st), ready: st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare, tops: tops,
      dir: st.phase === 'fight' && !st.over && !st.autoFlare && sit.blocks && ang != null ? ang : null, dirReady: sit.ready, pose: function (e) { return foePose(e, now / 1000, calmMode); } });
    // Present the completed GL frame on the same canvas as the combat HUD.
    // Separate GL/transparent-2D layers can lose their world on WebKit.
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(E3.stage.canvas, 0, 0, cv.width, cv.height);
    ctx.restore();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (evo) { var eg = ctx.createRadialGradient(cw / 2, ch / 2, 60, cw / 2, ch / 2, Math.max(cw, ch) * 0.7); eg.addColorStop(0, 'rgba(6,4,10,0)'); eg.addColorStop(1, 'rgba(6,4,10,' + 0.75 * evo.env + ')'); ctx.fillStyle = eg; ctx.fillRect(0, 0, cw, ch); }
    st.warns.forEach(function (w) { if (w.k !== 'circle' || !w.e || !w.e.lp) return; p = E3.point(w.x, w.y - w.r); leapLabel(w.x, p.x, p.y - 20, st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare); });
    st.enemies.forEach(function (e) { if (!e.pressure || e.hp <= 0) return; p = E3.point(lerp(e.ox, e.x, alpha), lerp(e.oy, e.y, alpha), tops[e.id] || 1); pressureMark(e, p.x, p.y - 14); });
    for (i = 0; i < fx.length; i++) { f = fx[i]; var q = f.t / f.T; if (f.k === 'seal') { p = E3.point(f.x, f.y, 0.9); combatSeal(ctx, f.kind, p.x, p.y, calmMode ? 11 : 10 + 2 * easeOut(q), 1 - q); } else if (f.k === 'txt') { p = E3.point(f.x, f.y, 1); word(f.s, p.x, p.y - q * 16, 'bold 14px', '#ffe08a', Math.min(1, (1 - q) * 2)); } }
    var lv = evo ? null : E3.point(FX, FY + 64); lvY = evo ? 0 : lv.y; if (!evo) { p = lv; word('Lv ' + st.lv, p.x, p.y, 'bold ' + (Math.min(cw, ch) > 560 ? 17 : 14) + 'px', tierCol(tier, st.heroId)[1], 1); }
    for (i = nums.length - 1; i >= 0; i--) { n = nums[i]; n.t += dtf; if (n.t > 28) { nums.splice(i, 1); continue; } p = E3.point(n.x, n.y, 1); var px = p.x, py = p.y - n.t * 0.7; if (lv && Math.abs(px - lv.x) < 34 && Math.abs(py - lv.y) < 15) px = lv.x + (px < lv.x ? -36 : 36);   /* never across the level under the fire */ word(n.v, px, py, n.crit ? 'bold 15px' : '700 12px', n.crit ? '#ffe28a' : '#ffffff', Math.min(1, (28 - n.t) / 10)); }
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
    if (hurtT > 0) { hurtT -= dtf; edgeTint('rgba(255,90,90,', 0.22 * Math.max(0, hurtT) / 10); }
    if (chillT > 0 || st.chill > 0) { chillT -= dtf; edgeTint('rgba(160,210,255,', 0.25); }
    if (reviveT > 0) reviveT -= dtf;
    if (tierT > 0) tierT -= dtf;
  }
  function word(s, x, y, font, c, a) { ctx.globalAlpha = a; ctx.font = font + ' system-ui, sans-serif'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,6,12,0.7)'; ctx.strokeText(s, x, y); ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.globalAlpha = 1; }
  function leapLabel(wx0, x, ly, ready) {
    ctx.save(); ctx.fillStyle = '#121b26'; ctx.fillRect(x - 38, ly - 10, 76, 20); ctx.strokeStyle = '#fff1c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 27, ly - 5); ctx.lineTo(x - 22, ly); ctx.lineTo(x - 27, ly + 5); ctx.lineTo(x - 32, ly); ctx.closePath(); ctx.stroke();
    if (!ready) { ctx.beginPath(); ctx.moveTo(x - 33, ly + 6); ctx.lineTo(x - 21, ly - 6); ctx.stroke(); }
    ctx.fillStyle = '#fff5db'; ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(root.EKL ? root.EKL.t(ready ? 'warn.burst' : 'warn.landing') : (ready ? 'BURST' : 'LANDING'), x + 6, ly); ctx.restore();
  }
  function pressureMark(e, x, y) {
    ctx.save(); ctx.fillStyle = '#172128'; ctx.strokeStyle = '#ffe1a6'; ctx.lineWidth = 1.5;
    if (e.pressure === 'heavy') { ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.strokeRect(-6, -6, 12, 12); }
    else { circ(x, y, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff1cf'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.pressure === 'lead' ? '1' : '2', x, y); }
    ctx.restore();
  }

  // ------------------------------------------------------------ frame
  function frame(st, alpha, now, opts) {
    if (!cv) return;
    if (!bg && !is3D()) makeBg();
    var dtf = lastNow ? Math.min(3, (now - lastNow) / 16.7) : 1; lastNow = now;
    if (opts.paused) dtf = 0;
    hx = FX; hy = FY;
    if (turned) st = turnState(st);
    take(st, opts);
    if (is3D()) { frame3(st, alpha, now, opts, dtf); return; }
    if (was3D) { was3D = false; cv.style.position = ''; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
    var tsec = now / 1000, i, e, hpF = Math.max(0, Math.min(1, st.hp / (st.maxHp || 1)));
    // fire light: bigger and warmer while the fire is strong
    var fl = calmMode ? .94 : .94 + .04 * Math.sin(tsec * 7.3) + .02 * Math.sin(tsec * 13.1);
    var gr = grow(st), rad = (150 + 130 * hpF) * fl * (.82 + .40 * gr);
    var light = tierCol(fireTier(st.lv), st.heroId)[1];
    ctx.save(); ctx.translate(FX, FY + 5); ctx.scale(1, .72);
    var lg = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
    lg.addColorStop(0, light + (hpF > .5 ? '99' : '55'));
    lg.addColorStop(.33, 'rgba(240,130,52,' + (.18 + .18 * hpF) + ')');
    lg.addColorStop(.70, 'rgba(196,96,44,.11)'); lg.addColorStop(1, 'rgba(166,72,39,0)');
    ctx.fillStyle = lg; ctx.fillRect(-rad, -rad, rad * 2, rad * 2); ctx.restore();
    // the burst's reach, faint; brighter when the burst is ready
    var bReady = st.phase === 'fight' && st.flareCd <= 0;
    ctx.strokeStyle = 'rgba(255,170,90,' + (bReady ? 0.32 : 0.1) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 8]); ctx.lineDashOffset = calmMode ? 0 : tsec * 6;
    circ(FX, FY, EK.burstR(st)); ctx.stroke(); ctx.setLineDash([]);
    // thorn patches
    st.patches.forEach(function (p) { drawPatch(p, tsec, st); });
    // frost aura
    if (st.aura) {
      ctx.fillStyle = 'rgba(170,220,255,0.07)'; circ(hx, hy, st.aura); ctx.fill();
      ctx.strokeStyle = 'rgba(190,230,255,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -tsec * 12;
      circ(hx, hy, st.aura); ctx.stroke(); ctx.setLineDash([]);
    }
    // ground effects (warnings)
    drawWarns(st, calmMode ? 0 : tsec);
    if (st.phase === 'fight' && !st.over && !st.autoFlare) drawDirection(opts.situation || EK.flareSituation(st));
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
    st.shells.forEach(function (s) { var a = Math.max(0, s.t / s.T); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ell(ctx, s.tx, s.ty, 4 + 6 * a, 2 + 3 * a); ctx.strokeStyle = 'rgba(230,210,170,' + (0.25 + 0.3 * a) + ')'; ctx.lineWidth = 1; circ(s.tx, s.ty, s.r); ctx.stroke(); });
    // enemies, sorted by y so the lower ones stand in front
    var es = st.enemies.slice().sort(function (a, b) { return a.y - b.y; });
    // the fire stands in the same depth order as the foes
    var fireDrawn = false;
    for (i = 0; i < es.length; i++) {
      e = es[i]; if (e.hp <= 0) continue;
      if (!fireDrawn && e.y > FY) { drawFire(st, tsec, hpF); fireDrawn = true; }
      drawFoe(e, alpha, tsec);
    }
    if (!fireDrawn) drawFire(st, tsec, hpF);
    // lanterns
    if (st.orbs) st.orbs.forEach(function (o) {
      if (st.deep && st.evo.orbit) { ctx.fillStyle = '#ffc93c'; for (var pe = 0; pe < 8; pe++) { var pa = pe * TAU / 8 + tsec * 2; ell(ctx, o.x + Math.cos(pa) * 8, o.y + Math.sin(pa) * 8, 4.2, 4.2); } }
      var g = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, 14); g.addColorStop(0, 'rgba(255,225,150,0.9)'); g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g; circ(o.x, o.y, 14); ctx.fill(); ctx.fillStyle = '#fff1c2'; circ(o.x, o.y, 4.5); ctx.fill(); ctx.strokeStyle = '#a06a2a'; ctx.lineWidth = 1.2; circ(o.x, o.y, 5.5); ctx.stroke();
    });
    // shots
    st.shots.forEach(function (s) {
      var x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha);
      if (s.k === 'seed') { ctx.fillStyle = 'rgba(255,190,70,.4)'; circ(x, y, 7); ctx.fill(); ctx.fillStyle = '#ffe066'; circ(x, y, 3.6); ctx.fill(); ctx.fillStyle = '#a0561a'; circ(x, y, 1.4); ctx.fill(); return; }
      ctx.strokeStyle = 'rgba(255,240,180,0.45)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - s.vx * 1.6, y - s.vy * 1.6); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#fffbe8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - s.vx * 0.9, y - s.vy * 0.9); ctx.lineTo(x, y); ctx.stroke();
    });
    st.foeShots.forEach(function (s) {
      var x = lerp(s.ox, s.x, alpha), y = lerp(s.oy, s.y, alpha);
      ctx.fillStyle = 'rgba(255,120,160,0.3)'; circ(x, y, 6); ctx.fill(); ctx.fillStyle = '#ff9fc0'; circ(x, y, 3); ctx.fill();
    });
    st.shells.forEach(function (s) {
      if (s.m) {            // a meteor comes straight down out of the sky with a burning tail
        if (s.t < 0) return; var ma = s.t / s.T, mx = s.tx + 100 * (1 - ma), my = s.ty - 260 * (1 - ma);
        [[13, 'rgba(255,120,50,.35)', 74], [8, 'rgba(255,180,80,.7)', 48], [4, '#fff2c0', 22]].forEach(function (w) { ctx.strokeStyle = w[1]; ctx.lineWidth = w[0]; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + w[2] * 0.36, my - w[2] * 0.93); ctx.stroke(); });
        ctx.fillStyle = '#6a3a2a'; circ(mx, my, 7); ctx.fill(); ctx.fillStyle = '#ffcf8a'; circ(mx - 2, my - 2, 2.6); ctx.fill(); return;
      }
      var a = s.t / s.T, x = lerp(s.x0, s.tx, a), y = lerp(s.y0, s.ty, a) - Math.sin(a * Math.PI) * 60;
      ctx.fillStyle = '#9b8a72'; circ(x, y, 4.5); ctx.fill(); ctx.fillStyle = '#c9b89a'; circ(x - 1.2, y - 1.2, 1.6); ctx.fill();
    });
    // effects
    for (i = fx.length - 1; i >= 0; i--) {
      var f = fx[i]; f.t += dtf;
      if (f.t >= f.T) { fx.splice(i, 1); continue; }
      var q = f.t / f.T;
      if (f.k === 'seal') {
        combatSeal(ctx,f.kind,f.x,f.y,calmMode?11:10+2*easeOut(q),1-q);
      } else if (f.k === 'ring') {
        var rr = f.r0 + (f.r1 - f.r0) * easeOut(q);
        if (f.fill) { ctx.fillStyle = f.c; ctx.globalAlpha = 0.18 * (1 - q); circ(f.x, f.y, rr); ctx.fill(); }
        ctx.strokeStyle = f.c; ctx.globalAlpha = 0.85 * (1 - q); ctx.lineWidth = f.w * (1 - q * 0.6); circ(f.x, f.y, rr); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.k === 'mv') { drawMove(f, q);
      } else if (f.k === 'blast') {
        var br = calmMode ? f.r : Math.max(2, f.r * (.14 + .86 * easeOut(q)));
        ctx.strokeStyle = '#f5a259'; ctx.lineWidth = 6; ctx.globalAlpha = .42 * (1 - q);
        circ(f.x, f.y, br); ctx.stroke();
        ctx.strokeStyle = '#fff1bc'; ctx.lineWidth = 1.6; ctx.globalAlpha = .94 * (1 - q);
        circ(f.x, f.y, br); ctx.stroke();
        if (!calmMode) {
          ctx.strokeStyle = '#e46b39'; ctx.lineWidth = 1.5; ctx.globalAlpha = .65 * (1 - q);
          circ(f.x, f.y, Math.max(1, br - 11)); ctx.stroke();
          ctx.strokeStyle = '#ffce84'; ctx.lineWidth = 2;
          for (var si = 0; si < 10; si++) {
            var sa = si * TAU / 10 + .19, sx = Math.cos(sa), sy = Math.sin(sa), at = br - 4 - (si % 3) * 8;
            ctx.beginPath(); ctx.moveTo(f.x + sx * (at - 12), f.y + sy * (at - 12));
            ctx.lineTo(f.x + sx * at, f.y + sy * at); ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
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
    var drag = Math.pow(0.94, dtf);   // the same slow-down per second at 60, 144 or 165 Hz (0.94 per 60 Hz frame)
    for (i = parts.length - 1; i >= 0; i--) {
      var pt = parts[i]; pt.t += dtf; if (pt.t >= pt.T) { parts.splice(i, 1); continue; }
      pt.x += pt.vx * dtf; pt.y += pt.vy * dtf; pt.vx *= drag; pt.vy *= drag;
      ctx.globalAlpha = 1 - pt.t / pt.T; ctx.fillStyle = pt.c; ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
    }
    ctx.globalAlpha = 1;
    drawWeather(st, tsec, dtf);
    // the evolution moment: the field goes dark for a breath, the fire bursts in the evolution's colour and comes back changed (no camera move)
    if (evoM) {
      evoM.at += now - (evoM.last || now); evoM.last = now;
      var eq = evoM.at / 1700; if (eq >= 1) evoM = null;
      else {
        var env = eq < 0.15 ? eq / 0.15 : eq > 0.7 ? (1 - eq) / 0.3 : 1;
        ctx.fillStyle = 'rgba(6,4,10,' + (0.62 * env) + ')'; ctx.fillRect(ext.x0, ext.y0, ext.x1 - ext.x0, ext.y1 - ext.y0);
        var er = calmMode ? 120 : 60 + 170 * easeOut(Math.min(1, eq * 1.6)), eg = ctx.createRadialGradient(FX, FY - 10, 4, FX, FY - 10, er);
        eg.addColorStop(0, evoM.c); eg.addColorStop(0.35, evoM.c + '88'); eg.addColorStop(1, evoM.c + '00');
        ctx.globalAlpha = env; ctx.fillStyle = eg; circ(FX, FY - 10, er); ctx.fill(); ctx.globalAlpha = 1;
        drawFire(st, tsec, 1, [evoM.c, '#ffffff', '#ffffff']);
      }
    }
    // damage numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = nums.length - 1; i >= 0; i--) {
      var n = nums[i]; n.t += dtf; if (n.t > 28) { nums.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, (28 - n.t) / 10); ctx.font = (n.crit ? 'bold 14px' : '700 11.5px') + ' system-ui, sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(n.v, n.x, n.y - n.t * 0.7);
      ctx.fillStyle = n.crit ? '#ffe28a' : '#ffffff'; ctx.fillText(n.v, n.x, n.y - n.t * 0.7);
    }
    ctx.globalAlpha = 1;
    // gentle edge tints for being hit / chilled (no shaking)
    if (hurtT > 0) { hurtT -= dtf; edgeTint('rgba(255,90,90,', 0.22 * Math.max(0, hurtT) / 10); }
    if (chillT > 0 || st.chill > 0) { chillT -= dtf; edgeTint('rgba(160,210,255,', 0.25); }
    if (reviveT > 0) reviveT -= dtf;
    if (tierT > 0) tierT -= dtf;
  }
  function wxNew(kind, any) {
    var x0 = ext.x0, x1 = ext.x1, y0 = ext.y0, y1 = ext.y1, r = Math.random;
    var p = { k: kind, x: x0 + r() * (x1 - x0), y: any ? y0 + r() * (y1 - y0) : y0 - 10, s: 0.6 + r() * 0.8, ph: r() * TAU, life: 0 };
    if (kind === 'ash') p.y = any ? p.y : y1 + 10;
    if (kind === 'fog') { p.x = any ? p.x : x0 - 120; p.y = y0 + r() * (y1 - y0); }
    if (kind === 'fly') { p.y = y0 + r() * (y1 - y0); }
    return p;
  }
  function drawWeather(st, t, dtf) {
    var kind = WEATHER[((stageN - 1) % 5 + 5) % 5 + 1] || 'leaf', sk = { spring: 'petal', summer: 'fly', autumn: 'leafA', winter: 'flake' }[season];
    // a faint tint that stays even with reduced motion: rain and fog dim the field a little, snow brightens it
    var tint = { rain: 'rgba(20,40,60,0.10)', fog: 'rgba(190,190,220,0.06)', snow: 'rgba(230,240,255,0.04)', ash: 'rgba(80,20,10,0.06)' }[kind];
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(ext.x0, ext.y0, ext.x1 - ext.x0, ext.y1 - ext.y0); }
    if (calmMode) return;
    var want = { leaf: 10, rain: 46, fog: 5, snow: 34, ash: 22 }[kind], wantS = sk ? 8 : 0, nK = 0, nS = 0, i, p;
    for (i = 0; i < wx.length; i++) { if (wx[i].k === kind) nK++; else if (wx[i].k === sk) nS++; }
    while (nK < want) { wx.push(wxNew(kind, true)); nK++; }
    while (nS < wantS) { wx.push(wxNew(sk, true)); nS++; }
    for (i = wx.length - 1; i >= 0; i--) {
      p = wx[i]; if (p.k !== kind && p.k !== sk) { wx.splice(i, 1); continue; }
      p.life += dtf; var out = false;
      switch (p.k) {
        case 'rain':
          p.x += -1.2 * dtf; p.y += 9 * p.s * dtf;
          ctx.strokeStyle = 'rgba(170,200,230,0.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 2, p.y - 10 * p.s); ctx.stroke();
          out = p.y > ext.y1 + 12; break;
        case 'snow': case 'flake':
          p.x += Math.sin(t * 1.3 + p.ph) * 0.35 * dtf; p.y += 0.7 * p.s * dtf;
          ctx.fillStyle = 'rgba(240,248,255,' + (p.k === 'flake' ? 0.55 : 0.7) + ')'; circ(p.x, p.y, 1.2 + p.s); ctx.fill();
          out = p.y > ext.y1 + 6; break;
        case 'ash':
          p.x += Math.sin(t * 2 + p.ph) * 0.3 * dtf; p.y -= 0.6 * p.s * dtf;
          ctx.fillStyle = 'rgba(255,' + (120 + Math.round(60 * p.s)) + ',70,' + (0.35 + 0.25 * Math.sin(t * 5 + p.ph)) + ')'; ctx.fillRect(p.x, p.y, 1.6, 1.6);
          out = p.y < ext.y0 - 8; break;
        case 'fog':
          p.x += 0.25 * p.s * dtf;
          var fg = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 120); fg.addColorStop(0, 'rgba(200,200,230,0.07)'); fg.addColorStop(1, 'rgba(200,200,230,0)');
          ctx.fillStyle = fg; circ(p.x, p.y, 120); ctx.fill();
          out = p.x > ext.x1 + 130; break;
        case 'fly':
          p.x += Math.sin(t * 0.7 + p.ph) * 0.4 * dtf; p.y += Math.cos(t * 0.9 + p.ph) * 0.3 * dtf;
          var fa = 0.25 + 0.5 * Math.max(0, Math.sin(t * 2.2 + p.ph * 3));
          ctx.fillStyle = 'rgba(220,255,140,' + (fa * 0.35) + ')'; circ(p.x, p.y, 5); ctx.fill(); ctx.fillStyle = 'rgba(240,255,190,' + fa + ')'; circ(p.x, p.y, 1.6); ctx.fill();
          out = p.life > 900; break;
        default: // leaf, leafA, petal
          p.x += (Math.sin(t * 1.1 + p.ph) * 0.6 + 0.3) * dtf; p.y += 0.55 * p.s * dtf;
          var col = p.k === 'petal' ? 'rgba(255,190,210,0.7)' : p.k === 'leafA' ? 'rgba(230,140,60,0.7)' : 'rgba(170,200,110,0.45)';
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 2 + p.ph)); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 3 * p.s + 1, 1.5 * p.s + 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
          out = p.y > ext.y1 + 8 || p.x > ext.x1 + 8;
      }
      if (out) wx[i] = wxNew(p.k, false);
    }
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
        var leap = !!(w.e && w.e.lp), ready = st.phase === 'fight' && st.flareCd <= 0 && !st.autoFlare;
        ctx.fillStyle = 'rgba(' + col + ',' + (0.08 + 0.1 * q) + ')'; circ(w.x, w.y, w.r); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (0.18 + 0.12 * q) + ')'; circ(w.x, w.y, w.r * q); ctx.fill();
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.55 + 0.35 * q) + ')'; ctx.lineWidth = 2; circ(w.x, w.y, w.r); ctx.stroke();
        if (leap) {
          // Simulation radius is untouched. An ink outline + ivory ring works without colour or motion.
          ctx.save(); ctx.strokeStyle = '#10151f'; ctx.lineWidth = 7; circ(w.x, w.y, w.r + 2); ctx.stroke();
          ctx.strokeStyle = '#fff1c7'; ctx.lineWidth = 2.5; circ(w.x, w.y, w.r + 2); ctx.stroke();
          ctx.lineWidth = ready ? 3 : 1.5; ctx.setLineDash(ready ? [] : [4, 4]);
          circ(w.x, w.y, w.r * (1 - .72 * q)); ctx.stroke(); ctx.setLineDash([]);
          for (var k = 0; k < Math.ceil((1 - q) * 8); k++) {
            var a = k * TAU / 8 - Math.PI / 2;
            ctx.beginPath(); ctx.moveTo(w.x + Math.cos(a) * (w.r + 6), w.y + Math.sin(a) * (w.r + 6));
            ctx.lineTo(w.x + Math.cos(a) * (w.r + 11), w.y + Math.sin(a) * (w.r + 11)); ctx.stroke();
          }
          // Diamond means Burst, the same mark used by its control. A slash means unavailable.
          var ly = w.y - w.r - 19; ctx.fillStyle = '#121b26'; ctx.fillRect(w.x - 38, ly - 10, 76, 20);
          ctx.strokeStyle = '#fff1c7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w.x - 27, ly - 5); ctx.lineTo(w.x - 22, ly); ctx.lineTo(w.x - 27, ly + 5); ctx.lineTo(w.x - 32, ly); ctx.closePath(); ctx.stroke();
          if (!ready) { ctx.beginPath(); ctx.moveTo(w.x - 33, ly + 6); ctx.lineTo(w.x - 21, ly - 6); ctx.stroke(); }
          ctx.fillStyle = '#fff5db'; ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(root.EKL ? root.EKL.t(ready ? 'warn.burst' : 'warn.landing') : (ready ? 'BURST' : 'LANDING'), w.x + 6, ly); ctx.restore();
        }
      } else if (w.k === 'line') {
        var dx = w.x2 - w.x, dy = w.y2 - w.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
        ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(' + col + ',' + (0.1 + 0.1 * q) + ')'; ctx.fillRect(0, -w.r, L, w.r * 2);
        ctx.fillStyle = 'rgba(' + col + ',' + (0.22 + 0.15 * q) + ')'; ctx.fillRect(0, -w.r, L * q, w.r * 2);
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.5 + 0.3 * q) + ')'; ctx.lineWidth = 1.5; ctx.strokeRect(0, -w.r, L, w.r * 2);
        ctx.strokeStyle = 'rgba(' + col + ',.88)'; ctx.lineWidth = 1.5;
        var tip=Math.min(L,Math.max(6,L*q)), wing=Math.min(5,w.r*.7,tip);
        ctx.beginPath();ctx.moveTo(tip-wing,-wing);ctx.lineTo(tip,0);ctx.lineTo(tip-wing,wing);ctx.stroke();
        ctx.restore();
      }
    });
  }
  // The HUD's genuine nearest interrupt also has a keyed direction marker by the hearth.
  // It points toward the source, not its distance or hitbox; dashed stem means cooling down.
  function drawDirection(situation) {
    var angles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
    var a = angles[dir(situation.direction)];
    if (!situation.blocks || a == null) return;
    var ready = situation.ready;
    ctx.save(); ctx.translate(FX, FY); ctx.rotate(a);
    ctx.globalAlpha = ready ? .80 : .61; ctx.lineCap = 'butt';
    ctx.setLineDash(ready ? [] : [3, 4]); ctx.strokeStyle = '#02080f'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(39, 0); ctx.lineTo(67, 0); ctx.stroke();
    ctx.strokeStyle = ready ? '#ffd28c' : '#f1c3aa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(39, 0); ctx.lineTo(67, 0); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = '#120d11'; polygon(ctx, 72, 0, [-8,-9, 7,0, -8,9, -4,0]);
    ctx.fillStyle = ready ? '#fff0b7' : '#ffd2b9'; polygon(ctx, 72, 0, [-5,-5, 3,0, -5,5, -2,0]);
    ctx.restore();
  }
  // how big the fire has grown: with its level, its evolved skills and its relics, from 0 at the start to about 1.4 late on
  // the fire's colour steps up every 5 levels: its own colour, then yellow, white, blue, violet, green, pink, gold; past gold the
  // colours come round again and each round adds a glowing ring (no top). Looks only.
  var TIER_COL = [null, ['#ffb43c', '#ffe066', '#fffbe0'], ['#ffd98a', '#fff6dc', '#ffffff'], ['#3f86ff', '#9fd0ff', '#f0fbff'], ['#8a5cff', '#d0a8ff', '#fff0ff'],
    ['#22b886', '#9ff0c8', '#f0fff6'], ['#ff5ca8', '#ffb0d8', '#fff0f8'], ['#e0a020', '#ffe27a', '#fffbe8']];
  function fireTier(lv) { return Math.max(0, Math.floor(((lv | 0) - 1) / 5)); }
  function tierCol(tier, heroId) { return tier <= 0 ? HERO_COL[heroId] || HERO_COL.k : TIER_COL[(tier - 1) % 7 + 1]; }
  function tierRound(tier) { return tier <= 0 ? 0 : Math.floor((tier - 1) / 7); }
  var tierT = 0, tierC = '#fff';
  function grow(st) { var ev = Object.keys(st.evo || {}).length; return Math.min(1.4, 0.035 * Math.max(0, st.lv - 1) + 0.12 * ev + 0.02 * st.relics.length); }
  // the player: a campfire with a small face, on a ring of logs. It grows with the build and dims as its health drops.
  function drawFire(st, t, f, cOver) {
    ctx.save(); ctx.translate(FX, FY + 12); ctx.scale(FIRE_K, FIRE_K); ctx.translate(-FX, -(FY + 12));
    paintFire(st, t, f, cOver);
    ctx.restore();
  }
  function paintFire(st, t, f, cOver) {
    var tier = fireTier(st.lv), x = FX, y = FY + 6, g = grow(st), hot = Math.min(1, ((st.hot || 1) - 1) / 2), k = (0.6 + 0.55 * f) * (1 + 0.55 * g) * (1 + 0.45 * hot), c = cOver || tierCol(tier, st.heroId);
    if (calmMode) t = 0.83;
    // each full round of colours leaves a ring around the fire (three at most are drawn), and a level-up to a new colour sends one out
    var rounds = Math.min(3, tierRound(tier));
    for (var rr = 0; rr < rounds; rr++) { ctx.strokeStyle = TIER_COL[(rr * 3) % 7 + 1][0] + '88'; ctx.lineWidth = 1.5; circ(x, y - 10, 36 + 8 * g + rr * 7 + (calmMode ? 0 : Math.sin(t * 2 + rr) * 1.5)); ctx.stroke(); }
    if (tierT > 0) { var tq = 1 - tierT / 40; ctx.strokeStyle = tierC; ctx.globalAlpha = 1 - tq; ctx.lineWidth = 5 * (1 - tq) + 1; circ(x, y - 10, 30 + 120 * tq); ctx.stroke(); ctx.globalAlpha = 1; }
    // an evolved fire keeps a soft halo in the colour of its latest evolution, and small sparks of every evolution it has
    var evs = Object.keys(st.evo || {});
    if (evs.length) {
      var hc = EVO_COL[evs[evs.length - 1]] || '#fff1a0', hg = ctx.createRadialGradient(x, y - 12, 4, x, y - 12, 44 + 10 * g);
      hg.addColorStop(0, hc + '55'); hg.addColorStop(1, hc + '00'); ctx.fillStyle = hg; circ(x, y - 12, 44 + 10 * g); ctx.fill();
      for (var q = 0; q < evs.length; q++) { var qa = t * 0.9 + q * TAU / evs.length; ctx.fillStyle = EVO_COL[evs[q]] || '#fff'; circ(x + Math.cos(qa) * (30 + 6 * g), y - 12 + Math.sin(qa) * (12 + 3 * g), 2.2); ctx.fill(); }
    }
    // the longer a wave drags, the hotter the fire: a wider orange glow
    if (hot > 0) { var hR = (40 + 46 * hot) * (1 + 0.06 * Math.sin(t * 7)), hG = ctx.createRadialGradient(x, y - 12, 6, x, y - 12, hR); hG.addColorStop(0, 'rgba(255,170,70,' + (0.3 + 0.3 * hot) + ')'); hG.addColorStop(1, 'rgba(255,110,40,0)'); ctx.fillStyle = hG; circ(x, y - 12, hR); ctx.fill(); }
    if (reviveT > 0) { ctx.fillStyle = 'rgba(255,224,138,' + (0.3 * reviveT / 60) + ')'; circ(x, y - 10, 34 * (1 + g * 0.4)); ctx.fill(); }
    if (hurtT > 0) { ctx.fillStyle = 'rgba(255,90,90,' + (0.25 * hurtT / 10) + ')'; circ(x, y - 10, 28 * (1 + g * 0.4)); ctx.fill(); }
    // Wash of ember light on rough stone and charred cross-logs, then a tapered three-tongue flame.
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(6,8,10,.68)'; ell(ctx, 0, 5, 30 + 6 * g, 9 + g * 2);
    ctx.fillStyle = '#35201c'; ell(ctx, 0, 0, 24 + 5 * g, 9 + g * 2);
    for (var s = 0; s < 9; s++) {
      var a = s / 9 * TAU, px = Math.cos(a) * (22 + 5 * g), py = Math.sin(a) * (8 + 2 * g);
      var sz = 3 + s % 3 + g;
      ctx.fillStyle = s % 2 ? '#9a8070' : '#6f6268'; polygon(ctx, px, py, [-sz,-.3, -sz*.63,-sz*.72, sz*.26,-sz*.63, sz,-.4, sz*.61,sz*.59, -sz*.38,sz*.64]);
      ctx.strokeStyle = 'rgba(255,191,126,.48)'; ctx.lineWidth = .85; ctx.beginPath(); ctx.moveTo(px - sz*.63, py - sz*.72); ctx.lineTo(px + sz*.26, py - sz*.63); ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2e1614'; ctx.lineWidth = 7 + g * 2;
    ctx.beginPath(); ctx.moveTo(-15 - 3 * g, 4); ctx.lineTo(15 + 3 * g, -4); ctx.moveTo(-15 - 3 * g, -4); ctx.lineTo(15 + 3 * g, 4); ctx.stroke();
    ctx.strokeStyle = '#a45935'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-13 - 3 * g, 2); ctx.lineTo(10 + 3 * g, -4); ctx.moveTo(-12 - 3 * g, -5); ctx.lineTo(13 + 3 * g, 1); ctx.stroke();
    // A crowned brazier reads as a solid hearth even when the flame is small.
    ctx.fillStyle='#331e23';polygon(ctx,0,3,[-24,-3,-17,8,-9,11,9,11,17,8,24,-3,17,0,-17,0]);
    ctx.fillStyle='#96604a';polygon(ctx,0,3,[-24,-3,-17,0,17,0,24,-3,17,4,-17,4]);
    ctx.fillStyle='#e6a974';polygon(ctx,0,3,[-20,-2,-13,-1,13,-1,20,-2,13,1,-13,1]);
    ctx.fillStyle='#d99055';polygon(ctx,0,7,[-3,0,0,-2,3,0,0,3]);
    // A small forged lantern cradle identifies the protagonist even when its flame dims.
    ctx.strokeStyle='#2a2027';ctx.lineWidth=3;ctx.beginPath();
    ctx.moveTo(-21-3*g,2);ctx.lineTo(-23-3*g,-17-3*g);ctx.lineTo(-15-3*g,-25-3*g);
    ctx.moveTo(21+3*g,2);ctx.lineTo(23+3*g,-17-3*g);ctx.lineTo(15+3*g,-25-3*g);ctx.stroke();
    ctx.strokeStyle='#bd8254';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(-20-3*g,0);ctx.lineTo(-22-3*g,-15-3*g);
    ctx.moveTo(20+3*g,0);ctx.lineTo(22+3*g,-15-3*g);ctx.stroke();
    ctx.restore();
    var h = (35 + 4 * Math.sin(t * 6.2)) * k, w = (15 + 6 * g) * (.72 + .41 * f), lean = Math.sin(t * 3.1) * w * .23;
    ctx.save(); ctx.translate(x, y);
    var fire = ctx.createLinearGradient(0, -h, 0, 2);
    fire.addColorStop(0, c[0]); fire.addColorStop(.54, c[0]); fire.addColorStop(1, c[1]);
    ctx.fillStyle = fire; ctx.beginPath();
    ctx.moveTo(-w, -1); ctx.bezierCurveTo(-w*1.20,-h*.34,-w*.58,-h*.48,-w*.72,-h*.67);
    ctx.quadraticCurveTo(-w*.33,-h*.62,-w*.14,-h*.48); ctx.bezierCurveTo(w*.11,-h*.67,-w*.12,-h*.74,lean,-h);
    ctx.bezierCurveTo(w*.12+lean,-h*.77,w*.67,-h*.63,w*.52,-h*.38);
    ctx.quadraticCurveTo(w*.83,-h*.39,w*.74,-h*.57); ctx.quadraticCurveTo(w*1.27,-h*.40,w,-2);
    ctx.quadraticCurveTo(w*.25,4,-w,-1); ctx.fill();
    ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(-w*.69,0); ctx.bezierCurveTo(-w*.82,-h*.32,-w*.20,-h*.40,-w*.14,-h*.68);
    ctx.bezierCurveTo(w*.26,-h*.52,w*.58,-h*.36,w*.65,-3); ctx.quadraticCurveTo(w*.04,3,-w*.69,0); ctx.fill();
    ctx.fillStyle = c[2]; ctx.beginPath(); ctx.moveTo(-w*.41,-1); ctx.quadraticCurveTo(-w*.39,-h*.27,w*.06,-h*.45);
    ctx.quadraticCurveTo(w*.37,-h*.24,w*.43,-1); ctx.quadraticCurveTo(0,3,-w*.41,-1); ctx.fill();
    ctx.restore();
    if (g > 0.3) for (var j = 0; j < Math.round(3 + 6 * g); j++) {
      var sa = t * (1.2 + j * 0.13) + j * 1.7, sr = (16 + 10 * g) + 6 * Math.sin(t * 2 + j);
      ctx.fillStyle = 'rgba(255,220,140,' + (0.35 + 0.3 * Math.sin(t * 4 + j)) + ')'; circ(x + Math.cos(sa) * sr, y - 14 * k + Math.sin(sa) * sr * 0.6, 1.6); ctx.fill();
    }
    // the face: two eyes that blink now and then, a small smile when it is doing well
    var ey = y - 9 * k, blink = (Math.floor(t * 10) % 37) === 0 ? 0.2 : 1, es2 = 1.8 + 0.5 * g;
    ctx.fillStyle = '#3a1a0a'; ctx.beginPath(); ctx.ellipse(x - 4 - g * 1.5, ey, es2, es2 * 1.3 * blink, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 4 + g * 1.5, ey, es2, es2 * 1.3 * blink, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = 1.3; ctx.beginPath();
    if (f > 0.4) ctx.arc(x, ey + 3, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); else { ctx.moveTo(x - 2, ey + 4.5); ctx.lineTo(x + 2, ey + 4.5); }
    ctx.stroke();
    // the fire's level under it, in its colour
    if (!cOver) { ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText('Lv ' + st.lv, x + 1, y + 19 + 3 * g); ctx.fillStyle = (tierCol(tier, st.heroId))[1]; ctx.fillText('Lv ' + st.lv, x, y + 18 + 3 * g); }
    if (st.inv > 0 && (calmMode || Math.floor(t * 10) % 2)) { ctx.strokeStyle = 'rgba(255,230,150,0.7)'; ctx.lineWidth = 1.5; circ(x, y - 10, 26 + 8 * g); ctx.stroke(); }
  }
  // the move of an evolved weapon, for a moment: a spear, petals, a second sun, falling lightning, a snowflake, a red glow, a growing hedge
  function drawMove(f, q) {
    var c = EVO_COL[f.id], i, a, u = easeOut(q); ctx.save(); ctx.lineCap = 'round';
    if (f.id === 'bolt') {
      var p0 = f.pts[0], p1 = f.pts[1], h = Math.min(1, q * 3), ex = lerp(p0.x, p1.x, h), ey = lerp(p0.y, p1.y, h); ctx.globalAlpha = 1 - q * q;
      [[f.r * 2, c, 0.3], [f.r * 1.1, c, 0.6], [f.r * 0.45, '#ffffff', 1]].forEach(function (w) { ctx.globalAlpha = (1 - q * q) * w[2]; ctx.strokeStyle = w[1]; ctx.lineWidth = w[0] * (1 - q * 0.7); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(ex, ey); ctx.stroke(); });
    } else if (f.id === 'orbit') {
      ctx.globalAlpha = 0.85 * (1 - q); for (i = 0; i < 12; i++) { a = f.a + i * TAU / 12; ctx.save(); ctx.translate(f.x + Math.cos(a) * (18 + u * f.r), f.y + Math.sin(a) * (18 + u * f.r)); ctx.rotate(a); ctx.fillStyle = i % 2 ? '#ffb43c' : c; ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    } else if (f.id === 'nova') {
      var g = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r * u + 6); g.addColorStop(0, 'rgba(255,246,200,.75)'); g.addColorStop(0.6, 'rgba(255,196,90,.35)'); g.addColorStop(1, 'rgba(255,150,60,0)'); ctx.globalAlpha = 1 - q; ctx.fillStyle = g; circ(f.x, f.y, f.r * u + 6); ctx.fill();
      ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 5 * (1 - q) + 1; circ(f.x, f.y, f.r * u); ctx.stroke();
      for (i = 0; i < 14; i++) { a = f.a + i * TAU / 14; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * f.r * u, f.y + Math.sin(a) * f.r * u); ctx.lineTo(f.x + Math.cos(a) * (f.r * u + 14), f.y + Math.sin(a) * (f.r * u + 14)); ctx.stroke(); }
    } else if (f.id === 'chain') {
      f.pts.forEach(function (p, n) { ctx.globalAlpha = 1 - q; [[7, c], [2.4, '#ffffff']].forEach(function (w) { ctx.strokeStyle = w[1]; ctx.lineWidth = w[0] * (1 - q * 0.6); ctx.beginPath(); ctx.moveTo(p.x + 26, p.y - 230); for (var s = 1; s < 6; s++) ctx.lineTo(p.x + 26 * (1 - s / 6) + (((n * 7 + s * 13) % 9) - 4) * 4, p.y - 230 * (1 - s / 6)); ctx.lineTo(p.x, p.y); ctx.stroke(); }); ctx.lineWidth = 2; circ(p.x, p.y, 6 + f.r * u); ctx.stroke(); });
    } else if (f.id === 'frost') {
      ctx.globalAlpha = 0.3 * (1 - q); ctx.fillStyle = '#dff6ff'; circ(f.x, f.y, f.r * Math.min(1, u * 1.4)); ctx.fill(); ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      for (i = 0; i < 6; i++) { a = i * TAU / 6 + 0.26; var R = f.r * Math.min(1, u * 1.4), cx = Math.cos(a), cy = Math.sin(a); ctx.beginPath(); ctx.moveTo(f.x + cx * 22, f.y + cy * 22); ctx.lineTo(f.x + cx * R, f.y + cy * R); [0.5, 0.78].forEach(function (k) { [-0.7, 0.7].forEach(function (o) { ctx.moveTo(f.x + cx * R * k, f.y + cy * R * k); ctx.lineTo(f.x + cx * R * k + Math.cos(a + o) * R * 0.17, f.y + cy * R * k + Math.sin(a + o) * R * 0.17); }); }); ctx.stroke(); }
    } else if (f.id === 'mortar') {
      ctx.globalAlpha = 0.3 * (1 - q); ctx.fillStyle = '#ff8a4a'; circ(f.x, f.y, f.r); ctx.fill(); ctx.globalAlpha = 0.8 * (1 - q); ctx.strokeStyle = '#ffd0a0'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); circ(f.x, f.y, f.r); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.globalAlpha = 1 - q; ctx.strokeStyle = c; ctx.lineWidth = 9 * (1 - q) + 2; ctx.beginPath(); ctx.arc(f.x, f.y, 92, f.a, f.a + TAU * Math.min(1, u * 1.2)); ctx.stroke();
    }
    ctx.restore();
  }
  function drawPatch(p, t, st) {
    var a = Math.min(1, p.life / 20);
    ctx.globalAlpha = 0.85 * a;
    // with the frost combo (서리 가시) the traps turn to ice: pale blue ground, a frosted rim and white crystal spikes
    var rime = !!st.syn.rime;
    ctx.fillStyle = rime ? 'rgba(150,205,245,0.38)' : 'rgba(110,140,60,0.25)'; circ(p.x, p.y, p.r); ctx.fill();
    if (rime) { ctx.strokeStyle = 'rgba(225,245,255,0.75)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.lineDashOffset = t * 4; circ(p.x, p.y, p.r); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = rime ? '#f2fbff' : '#8aa84a';
    for (var i = 0; i < 9; i++) {
      var an = i / 9 * TAU + p.x, rr = p.r * (0.3 + 0.55 * ((i * 37) % 10) / 10), sx = p.x + Math.cos(an) * rr, sy = p.y + Math.sin(an) * rr;
      ctx.beginPath(); ctx.moveTo(sx - 2.5, sy + 2); ctx.lineTo(sx, sy - 5); ctx.lineTo(sx + 2.5, sy + 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Read-only animation rig. The feet, shadow, health bar and collision centre remain
  // on the simulation position; only the upper silhouette poses inside its radius.
  function foePose(e, t, calm) {
    var p = { lean: 0, sx: 1, sy: 1, lift: 0, step: 0 };
    if (calm || e.frz > 0) return p;
    var moving = Math.abs(e.x - e.ox) + Math.abs(e.y - e.oy) > .2;
    var heavy = e.t === 'golem' || e.t === 'guard' || e.t === 'beetle';
    if (moving && !e.air && e.t !== 'bat' && e.t !== 'wisp' && e.t !== 'crow') {
      p.step = Math.sin(t * (heavy ? 7 : 12) + e.id);
      p.lean = p.step * (heavy ? .025 : .045);
      p.lift = Math.abs(p.step) * (heavy ? .8 : 1.4);
    }
    if (e.wind > 0 || e.cs > 0 || e.slamT > 0) {
      var wind = e.wind > 0 ? e.wind : e.cs > 0 ? e.cs : e.slamT;
      var q = 1 - Math.min(1, wind / (e.wind > 0 ? 22 : 36));
      // Settle backwards, then commit towards the campfire just before contact.
      p.lean = -.12 + .24 * q * q;
      p.sx = 1 + .10 * q; p.sy = 1 - .08 * q; p.lift = 0;
    } else if (e.ct > 0) {
      p.lean = .16; p.sx = 1.10; p.sy = .92;
    }
    if (e.flash > 0) {
      var hit = Math.min(1, e.flash / 5);
      p.lean -= .16 * hit; p.sx *= 1 - .10 * hit; p.sy *= 1 + .08 * hit;
    }
    return p;
  }

  function drawFoe(e, alpha, t) {
    var bx = lerp(e.ox, e.x, alpha), by = lerp(e.oy, e.y, alpha) + e.r * 0.8, k = e.r > 24 ? 1.18 : FOE_K;   // bosses are big already
    ctx.save(); ctx.translate(bx, by); ctx.scale(k, k); ctx.translate(-bx, -by);
    paintFoe(e, alpha, t);
    ctx.restore();
  }
  function paintFoe(e, alpha, t) {
    var x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha), r = e.r, face = x < FX ? 1 : -1;
    var lift = e.air ? 18 : 0;
    var pose = foePose(e, t, calmMode);
    ctx.globalAlpha = Math.min(1, e.age / 12);
    // Contact shadow and a short cast shadow point away from the real campfire.
    ctx.save(); ctx.translate(x, y + r * .55); ctx.rotate(Math.atan2(y - FY, x - FX));
    ctx.fillStyle = 'rgba(2,7,12,.23)'; ell(ctx, r * .6, 0, r * (lift ? .95 : 1.45), r * .38); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; ell(ctx, x, y + r * 0.8, r * 0.9 * (lift ? 0.7 : 1), r * 0.35);
    y -= lift;
    // a swell and a red rim before a bite; a red tint while aiming a charge
    var sw = e.wind > 0 ? 1 + 0.28 * (1 - e.wind / 14) : 1, warnRim = e.wind > 0 || e.cs > 0 || e.slamT > 0;
    if (warnRim) { ctx.strokeStyle = 'rgba(255,110,100,' + (0.5 + 0.4 * Math.sin(t * 20)) + ')'; ctx.lineWidth = 2; circ(x, y, r * sw + 4); ctx.stroke(); }
    if (e.pressure) {
      // Shape + ordinal, not color alone: one heavy diamond or the two-step pair.
      ctx.save();ctx.fillStyle='#172128';ctx.strokeStyle='#ffe1a6';ctx.lineWidth=1.5;
      if(e.pressure==='heavy'){ctx.translate(x,y-r-11);ctx.rotate(Math.PI/4);ctx.fillRect(-5,-5,10,10);ctx.strokeRect(-5,-5,10,10);}
      else {circ(x,y-r-11,7);ctx.fill();ctx.stroke();ctx.fillStyle='#fff1cf';ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(e.pressure==='lead'?'1':'2',x,y-r-11);}
      ctx.restore();
    }
    if (e.exposed > 0) { ctx.save(); ctx.strokeStyle = '#a9f6dc'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]); circ(x, y, r + 8); ctx.stroke(); ctx.restore(); }
    if (e.elite) { ctx.strokeStyle = 'rgba(255,215,107,' + (0.5 + 0.3 * Math.sin(t * 4)) + ')'; ctx.lineWidth = 2.5; circ(x, y, r + 5); ctx.stroke(); }
    if (e.frz > 0) { ctx.fillStyle = 'rgba(190,235,255,0.5)'; circ(x, y, r + 3); ctx.fill(); }
    // A static facing rim separates small ground foes from stones and the forest.
    // Airborne creatures have a detached dashed shadow; grounded ones keep a solid contact.
    if (!e.boss) {
      ctx.save(); ctx.strokeStyle = e.t === 'slime' ? '#c5f2ad' : '#e5dbff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r + 1, x < FX ? -.9 : Math.PI - .9, x < FX ? .9 : Math.PI + .9); ctx.stroke();
      if (e.t === 'bat' || e.t === 'crow' || e.t === 'wisp') {
        ctx.strokeStyle = '#c9c3e5'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x - r * .65, y + r + 9); ctx.lineTo(x + r * .65, y + r + 9); ctx.stroke();
      }
      ctx.restore();
    }
    var fn = SHAPES[e.t] || SHAPES.slime;
    ctx.save(); ctx.translate(x, y + r * .6);
    ctx.scale(face * sw, sw); ctx.rotate(pose.lean); ctx.scale(pose.sx, pose.sy);
    ctx.translate(0, -r * .6 - pose.lift);
    fn(r, calmMode ? e.id : t + e.id, e);
    ctx.restore();
    // The old source-atop rectangle washed out the battlefield rather than just the foe.
    // A short local impact glint preserves the silhouette and never resembles a damage area.
    if (e.flash > 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(y - FY, x - FX));
      ctx.globalAlpha *= Math.min(.85, e.flash / 5);
      ctx.strokeStyle = '#ffe8aa'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) {
        var a = j * .49, ax = Math.cos(a), ay = Math.sin(a), inner = r + 1, outer = r + (j ? 5 : 8);
        ctx.beginPath(); ctx.moveTo(ax * inner, ay * inner); ctx.lineTo(ax * outer, ay * outer); ctx.stroke();
      }
      ctx.restore();
    }
    if (!e.boss && e.hp < e.max) {
      var w = Math.max(14, r * 1.8), f = Math.max(0, e.hp / e.max);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - w / 2, y - r - 8, w, 3);
      ctx.fillStyle = e.elite ? '#ffd86b' : '#ff8a7a'; ctx.fillRect(x - w / 2, y - r - 8, w * f, 3);
    }
    ctx.globalAlpha = 1;
  }
  function material(r, light, shade) {
    var v = ctx.createLinearGradient(-r, -r, r, r); v.addColorStop(0, light); v.addColorStop(.4, light); v.addColorStop(1, shade); return v;
  }
  function eyes(dx, dy, s, col) { ctx.fillStyle = col || '#ffe9a8'; ctx.fillRect(dx - s, dy, s, s); ctx.fillRect(dx + s * 0.8, dy, s, s); }
  var SHAPES = {
    rat: function (r, t) {
      var b = Math.sin(t * 14) * 0.8;
      ctx.strokeStyle = '#6a6686'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r, 2); ctx.quadraticCurveTo(-r * 1.8, -2 + b, -r * 2, 3); ctx.stroke();
      ctx.fillStyle = material(r, '#a49caa', '#49495d');
      ctx.beginPath(); ctx.moveTo(-r,r*.3); ctx.quadraticCurveTo(-r*1.1,-r*.65,-r*.2,-r*.7); ctx.lineTo(r*.45,-r*.46); ctx.quadraticCurveTo(r*.85,-r*.5,r*1.2,r*.05); ctx.lineTo(r*.75,r*.48); ctx.lineTo(-r*.6,r*.65); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='#c1b8ba'; ctx.lineWidth=.8; ctx.beginPath(); ctx.moveTo(-r*.7,-r*.3); ctx.lineTo(-r*.2,-r*.48); ctx.stroke();
      ctx.fillStyle='#494452'; ctx.fillRect(-r*.55,r*.48,r*.28,r*.24); ctx.fillRect(r*.35,r*.42,r*.25,r*.24);
      ctx.fillStyle = '#9692b4'; circ(r * 0.3, -r * 0.6, r * 0.32); ctx.fill(); circ(-r * 0.15, -r * 0.65, r * 0.3); ctx.fill();
      eyes(r * 0.55, -r * 0.2, 1.8);
    },
    slime: function (r, t) {
      var sq = 1 + Math.sin(t * 5) * 0.06;
      ctx.fillStyle = material(r, '#a7cc82', '#315840');
      ctx.beginPath(); ctx.moveTo(-r*sq,r*.48); ctx.bezierCurveTo(-r*1.1,-r*.3,-r*.45,-r*.96,0,-r*.83); ctx.bezierCurveTo(r*.65,-r*.97,r*1.04,-r*.1,r*sq,r*.45); ctx.quadraticCurveTo(r*.4,r*.85,0,r*.67); ctx.quadraticCurveTo(-r*.6,r*.85,-r*sq,r*.48); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(214,243,181,.55)';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-r*.78,0);ctx.quadraticCurveTo(-r*.63,-r*.61,-r*.2,-r*.65);ctx.stroke();
      ctx.fillStyle = '#9fdc8a'; ell(ctx, -r * 0.35, -r * 0.35, r * 0.28, r * 0.18);
      eyes(r * 0.15, -r * 0.1, 2.4, '#1d2a1a');
    },
    bat: function (r, t) {
      var lift = Math.sin(t * 18) * .48, tip = -.46 - lift;
      for(var side=-1;side<=1;side+=2){
        ctx.save();ctx.scale(side,1);
        ctx.fillStyle='#8877a8';ctx.beginPath();ctx.moveTo(0,-r*.12);ctx.lineTo(r*1.64,r*tip);
        ctx.quadraticCurveTo(r*1.24,r*(tip+.35),r*1.28,r*.27);ctx.quadraticCurveTo(r*.95,r*.08,r*.75,r*.48);
        ctx.quadraticCurveTo(r*.45,r*.22,0,r*.29);ctx.closePath();ctx.fill();
        ctx.strokeStyle='#d2acd6';ctx.lineWidth=Math.max(.85,r*.09);ctx.beginPath();ctx.moveTo(r*.26,-r*.16);
        ctx.lineTo(r*1.64,r*tip);ctx.stroke();
        ctx.strokeStyle='#564667';ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(r*1.29,r*(tip+.06));ctx.lineTo(r*.75,r*.48);ctx.stroke();ctx.restore();
      }
      ctx.fillStyle='#523951';polygon(ctx,0,0,[-r*.53,0,-r*.56,-r*.66,-r*.14,-r*.42,r*.18,-r*.43,r*.52,-r*.67,r*.58,0,r*.26,r*.49,-r*.32,r*.43]);
      eyes(r*.08,-r*.13,1.7,'#ffdfad');
    },
    beetle: function (r, t) {
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.4;
      for (var i = -1; i <= 1; i++) { var w = Math.sin(t * 10 + i) * 1.5; ctx.beginPath(); ctx.moveTo(i * r * 0.4, 0); ctx.lineTo(i * r * 0.5 + w, r * 0.95); ctx.stroke(); }
      ctx.fillStyle = material(r, '#c49c67', '#4c372d'); ell(ctx, 0, 0, r, r * 0.78);
      ctx.strokeStyle='rgba(232,205,155,.48)';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(0,-r*.1,r*.8,r*.56,0,Math.PI,TAU);ctx.stroke();
      ctx.strokeStyle='#49352d';ctx.beginPath();ctx.moveTo(-r*.65,-r*.47);ctx.lineTo(-r*.35,r*.45);ctx.moveTo(r*.1,-r*.65);ctx.lineTo(r*.32,r*.5);ctx.stroke();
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
      ctx.fillStyle = material(r, '#a8b5b2', '#4a535e'); ctx.beginPath(); ctx.moveTo(-r, r * 0.6); ctx.lineTo(-r * 0.9, -r * 0.5); ctx.lineTo(-r * 0.2, -r); ctx.lineTo(r * 0.7, -r * 0.7); ctx.lineTo(r, r * 0.6); ctx.closePath(); ctx.fill();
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
      ctx.fillStyle = material(r, '#c4c9c9', '#596471');
      polygon(ctx,0,0,[-r*.8,r*.7,-r*.88,-r*.4,-r*.55,-r*.96,r*.4,-r*.96,r*.8,-r*.5,r*.8,r*.7]);
      ctx.strokeStyle='#d3c3a4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-r*.66,-r*.4);ctx.lineTo(-r*.4,-r*.8);ctx.lineTo(r*.34,-r*.8);ctx.stroke();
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
    if (is3D() && root.EK3.icon(canvas, t)) return;
    var g = canvas.getContext('2d'), s = canvas.width, keep = ctx; ctx = g;
    g.clearRect(0, 0, s, s); g.save(); g.translate(s / 2, s / 2 + 2);
    var r = (EK.FOES[t] || EK.BOSSES[t]).r, k = (s * 0.32) / r; g.scale(k, k);
    (SHAPES[t] || SHAPES.slime)(r, 1, {}); g.restore(); ctx = keep;
  }

  root.EKR = { lvY: function () { return lvY; }, init: init, resize: resize, setStage: setStage, setSeason: setSeason, setCalm: setCalm, frame: frame, foeIcon: foeIcon, toField: toField, dir: dir, layout: layout, ping: ping, PAL: PAL, EVO_COL: EVO_COL, WEATHER: WEATHER, fireTier: fireTier, tierCol: tierCol, TIER_COL: TIER_COL };
})(typeof window !== 'undefined' ? window : this);
