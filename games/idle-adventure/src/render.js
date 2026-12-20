/* 모닥불 원정대 — the battle scene. One still side view: the camera never moves, zooms or shakes.
 * 2.3: the party walks in, fighters run up and strike, arrows and spells fly, foes reel back and burst into coins,
 * bosses land with a name plate and a big health bar, and signature skills slide a small banner across the top.
 * Drawn with plain canvas shapes. Reduced motion keeps every fact on screen and drops the movement. */
(function (root) {
  'use strict';
  var D = root.IAD, L = root.IAL;
  // the scene is 360 wide; the picture itself is 210 tall (BH). On tall phones the canvas grows upward (H up to 500)
  // and the extra band above is sky, so the ground, the party and the foes never move or shrink.
  var W = 360, BH = 210, H = 210, TOP = 0, GY = 158, cssW = 0, cssH = 0, sizeAcc = 0;
  var FIT = {}; (D.OUTFITS || []).forEach(function (o) { FIT[o.id] = o; });
  var cv = null, cx = null, bg = {}, fx = [], anim = { h: {}, f: {} }, lastB = null, lastWave = -1, clock = 0, chest = null, banner = null, reduce = false;
  var later = [], intro = null, cutin = null, enterT = 0, coinFly = [], arrival = null;

  function init(canvas) {
    cv = canvas; if (!cv || !cv.getContext) return;
    cx = cv.getContext('2d'); if (!cx) return;
    resize();
  }
  // When desktop CSS enlarges the scenic stage, rasterise vectors at their displayed size.
  // Mobile density is unchanged; all backing layers remain capped at 3x local resolution.
  function sceneDensity() { return Math.min(3, (root.devicePixelRatio || 1) * (cssW >= 600 ? cssW / W : 1)); }
  function resize() {
    if (!cv || !cx) return;
    var w = +cv.clientWidth || 0, h = +cv.clientHeight || 0;
    cssW = w; cssH = h; var dpr = sceneDensity();
    var nh = w > 0 && h > 0 ? Math.round(W * h / w) : BH; nh = Math.max(BH, Math.min(500, nh));
    if (nh !== H) { H = nh; TOP = H - BH; for (var k in bg) if (k.indexOf(':top') > 0) delete bg[k]; }
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  }
  function setReduce(v) { reduce = !!v; }

  // ---------------------------------------------------------------- positions
  // the line of friends fits inside the picture however many seats there are (the last one used to stand half outside)
  function heroPos(i) { var n = lastB && lastB.H ? lastB.H.length : 5, sp = n > 1 ? Math.min(32, 128 / (n - 1)) : 32; return { x: 152 - i * sp, y: GY + (i % 2 ? 16 : 0) }; }
  function foeXY(b, f) {
    var n = b.F.length, bossWave = b.F[0] && b.F[0].boss, p;
    if (f.boss) p = { x: 266, y: GY + 2 };
    else if (bossWave) p = { x: 326, y: GY + 8 };
    else p = { x: (n >= 4 ? 212 : 216) + f.slot * (n >= 4 ? 34 : 40), y: GY + (f.slot % 2 ? 9 : 0) };
    if (b.phase === 'enter') { var k = Math.min(1, b.pt / 0.9); p = { x: p.x + (1 - ease(k)) * 70, y: p.y, a: k }; }
    return p;
  }
  function ease(k) { return 1 - Math.pow(1 - k, 3); }
  // Animation is presentation-only: anticipation, a quick contact, then a soft settle.
  // The contact fraction follows the existing hitWait; it never delays the simulation.
  function strikePose(t, duration, contact, direction) {
    var q = Math.max(0, Math.min(1, t / duration)), c = contact / duration;
    var x = 0, lean = 0, squash = 0, swing = 0;
    if (q < c * .65) { var k = q / (c * .65); x = -2 * k; lean = -.07 * k; squash = .035 * k; swing = -.65 * k; }
    else if (q < c) { var k = (q - c * .65) / (c * .35); x = -2 + 11 * ease(k); lean = -.07 + .19 * k; squash = .035 - .09 * k; swing = -.65 + 1.55 * k; }
    else { var k = (q - c) / (1 - c), tail = Math.pow(1 - k, 2); x = 9 * tail; lean = .12 * tail; squash = -.055 * tail; swing = .9 * tail; }
    return { x: x * direction, lean: lean * direction, squash: squash, swing: swing * direction };
  }

  // Cached static art. The top band and battle strip share an exact seam colour.
  function scenery(reg, night, tall) {
    var key = reg.id + (night ? ":n" : ":d") + (tall ? ":top" + TOP : ""), dpr = sceneDensity();
    var h = tall ? TOP + 1 : BH, pixelW = Math.round(W * dpr), pixelH = Math.round(h * dpr);
    if (bg[key] && bg[key].width === pixelW && bg[key].height === pixelH) return bg[key];
    var c = root.document.createElement("canvas"), g = c.getContext("2d"); if (!g) return null;
    c.width = pixelW; c.height = pixelH; g.setTransform(pixelW / W, 0, 0, pixelH / h, 0, 0);
    root.IALandscape.paint(g, reg, night, tall ? TOP : 0); bg[key] = c; return c;
  }
  function mulberry(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function circle(g, x, y, r, c) { if (c) g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = n >> 8 & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); }
    return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
  }

  // ---------------------------------------------------------------- characters
  var TIERC = ['#9aa0a6', '#5fae5a', '#4b8bd6', '#a35fd0', '#e09a2b', '#ff6f98', '#7fe3ff'];
  function drawHero(g, h, x, y, a, s, pose) {
    var H0 = root.IA.HERO[h.id], hair = H0.c[0], cloth = H0.c[1], sz = s * (H0.size || 1) * 1.12, fit = h.fit ? FIT[h.fit] : null, walk = pose && pose.walk != null && !reduce ? pose.walk : null;
    if (fit) cloth = fit.c;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(sz, sz);
    if (pose && pose.lean) g.rotate(pose.lean);
    if (pose && pose.squash) g.scale(1 + pose.squash, 1 - pose.squash);
    // awakening: a warm ring under the feet, brighter with each step; a strong talent adds motes in its tier colour
    var aw = h.aw | 0;
    if (aw > 0) { var ap = reduce ? 0.5 : 0.5 + 0.3 * Math.sin(clock * 3 + x * 0.05); g.fillStyle = 'rgba(255,214,110,' + Math.min(0.5, 0.12 + aw * 0.04) * ap * 2 + ')'; g.beginPath(); g.ellipse(0, 1, 15 + Math.min(8, aw), 4.5, 0, 0, Math.PI * 2); g.fill(); }
    if (h.gift && h.gift.t >= 3 && !reduce) { var tc = TIERC[Math.min(6, h.gift.t)]; for (var mi = 0; mi < 3; mi++) { var ma = clock * 1.6 + mi * 2.1; g.globalAlpha = a * (0.5 + 0.4 * Math.sin(ma * 2)); star(g, Math.cos(ma) * 13, -20 + Math.sin(ma) * 9, 1.6, tc); } g.globalAlpha = a; }
    // A soft cast shadow plus a tight contact patch anchors the paper figure to the trail.
    g.fillStyle = 'rgba(7,10,22,.15)'; g.beginPath(); g.ellipse(4, 2.5, 15, 3.5, .12, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(5,8,15,.36)'; g.beginPath(); g.ellipse(0, 1, 9, 2.1, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,210,146,.25)'; g.lineWidth = .7; g.beginPath(); g.ellipse(-1, 1, 10, 2.5, 0, Math.PI, Math.PI * 2); g.stroke();
    // legs (a little run cycle while moving), body
    g.fillStyle = shade(cloth, -0.35);
    if (walk != null) { var l1 = Math.sin(walk) * 3.5, l2 = -l1; g.fillRect(-6 + l1, -9 + Math.max(0, -l1) * 0.5, 4, 9 - Math.max(0, -l1) * 0.5); g.fillRect(2 + l2, -9 + Math.max(0, -l2) * 0.5, 4, 9 - Math.max(0, -l2) * 0.5); }
    else { g.fillRect(-6, -9, 4, 9); g.fillRect(2, -9, 4, 9); }
    var lv = h.lv || 1, look = root.IA.lookAt(lv);
    if (look >= 3) { g.fillStyle = CAPES[Math.floor(lv / 25) % CAPES.length]; g.beginPath(); g.moveTo(-8, -25); g.lineTo(8, -25); g.lineTo(11, -5 + Math.sin(clock * 3) * (reduce ? 0 : 1)); g.lineTo(-13, -4); g.fill(); }
    roundRect(g, -9, -26, 18, 19, 6, cloth);
    if (look >= 1) { roundRect(g, -9, -27, 18, 5, 2.5, SCARF[Math.floor(lv / 5) % SCARF.length]); g.fillRect(-9, -24, 4, 8); }
    if (look >= 2) star(g, 4, -18, 3, '#ffe08a');
    if (fit) { g.fillStyle = fit.trim; g.fillRect(-9, -9, 18, 2); g.fillRect(-1, -26, 2, 17); if (!reduce) { var tw = 0.5 + 0.5 * Math.sin(clock * 3 + x * 0.1); g.globalAlpha = a * tw; star(g, -6, -21, 1.8, fit.trim); star(g, 6, -12, 1.4, fit.trim); g.globalAlpha = a; } }
    // Felt expedition cloaks and travelling equipment define each role in silhouette.
    var vocation=h.role||H0.role;
    if(vocation==='ranger'||vocation==='mage'||vocation==='healer'){
      g.fillStyle=shade(cloth,-.48);g.beginPath();g.moveTo(-7,-29);g.quadraticCurveTo(-15,-25,-15,-18);
      g.lineTo(-18,-4);g.quadraticCurveTo(-7,0,7,-7);g.lineTo(6,-23);g.closePath();g.fill();
      g.strokeStyle=shade(cloth,.31);g.lineWidth=1.35;g.beginPath();g.moveTo(-8,-27);g.quadraticCurveTo(-13,-20,-15,-8);g.stroke();
    } else if(vocation==='tank'||vocation==='warrior'){
      g.fillStyle='#4e4544';g.beginPath();g.moveTo(-12,-24);g.lineTo(-16,-20);g.lineTo(-13,-7);g.lineTo(-8,-4);g.lineTo(-5,-20);g.closePath();g.fill();
      roundRect(g,-14,-25,8,6,2,'#d1ae75');
    } else {
      roundRect(g,-15,-22,8,14,3,'#674338');roundRect(g,-15,-21,8,4,1,'#b58259');circle(g,-11,-16,1.4,'#e4b876');
    }
    tailoredRole(g, h.role || H0.role, cloth);
    // weapon behind/in front by role; mid-strike it swings
    if (pose && pose.swing) { g.save(); g.translate(6, -18); g.rotate(pose.swing); g.translate(-6, 18); weaponArm(g, cloth); weapon(g, h.role, cloth); g.restore(); } else { weaponArm(g, cloth); weapon(g, h.role, cloth); }
    // Warm cut-paper seams and small role accents, without enlarging the sprite.
    var role = h.role || H0.role;
    if (role === 'tank') roundRect(g, -11, -24, 6, 11, 2, shade(cloth, -.32));
    if (role === 'ranger' || role === 'healer') {
      g.fillStyle = shade(cloth, -.28); g.beginPath(); g.moveTo(-4,-28); g.quadraticCurveTo(-12,-23,-14,-9); g.lineTo(-6,-11); g.lineTo(-1,-25); g.fill();
    }
    if (role === 'warrior' || role === 'bard') roundRect(g, -10, -19, 4, 6, 1.6, '#765340');
    g.fillStyle = 'rgba(255,231,193,.46)'; g.beginPath(); g.moveTo(-6,-23); g.quadraticCurveTo(-3,-25,1,-24); g.lineTo(2,-23); g.lineTo(-5,-22); g.fill();
    g.fillStyle = 'rgba(57,35,56,.35)'; g.fillRect(-6,-12,11,1.1); circle(g,0,-11.2,1.4,'#e8c480');
    face(g, hair);
    if (H0.hat) hat(g, H0.hat, hair, cloth);
    if (look >= 4) { g.save(); g.translate(0, H0.hat ? -7 : 0); g.fillStyle = '#ffd54a'; g.beginPath(); g.moveTo(-6, -44); g.lineTo(-6, -50); g.lineTo(-3, -47); g.lineTo(0, -52); g.lineTo(3, -47); g.lineTo(6, -50); g.lineTo(6, -44); g.fill(); g.restore(); }
    if (look >= 5) { var rings = Math.min(4, look - 4), pulse = reduce ? 0 : Math.sin(clock * 2) * 1.5; g.lineWidth = 1.4; for (var ri = 0; ri < rings; ri++) { g.strokeStyle = 'rgba(255,225,140,' + (0.55 - ri * 0.1) + ')'; g.beginPath(); g.ellipse(0, -2, 14 + ri * 4 + pulse, 4 + ri, 0, 0, Math.PI * 2); g.stroke(); } }
    // sparkle companion (2.5): a pale shimmer over the body and four-point glints that twinkle around it
    if (h.shiny) {
      var sh = reduce ? 0.6 : 0.45 + 0.35 * Math.sin(clock * 2.4 + x * 0.07);
      g.globalAlpha = a * 0.22 * sh; roundRect(g, -10, -45, 20, 45, 8, '#fff6c8'); g.globalAlpha = a;
      var SP = [[-15, -40], [14, -30], [-12, -12], [13, -48]];
      for (var si = 0; si < SP.length; si++) {
        var tw = reduce ? 0.8 : Math.max(0, Math.sin(clock * 3.1 + si * 1.7)), r0 = 1.2 + 2.4 * tw;
        g.globalAlpha = a * (0.35 + 0.65 * tw); glint(g, SP[si][0], SP[si][1], r0, si % 2 ? '#bff4ff' : '#fff2a8');
      }
      g.globalAlpha = a;
    }
    g.restore();
  }
  // The lantern is to the upper left: matte cloth, worn leather and metal use
  // different edge treatments. Geometry stays inside the existing actor envelope.
  function cut(g, color, points, edge) {
    g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath(); g.fillStyle = color; g.fill();
    if (edge) { g.strokeStyle = edge; g.stroke(); }
  }
  function seams(g, color, width, points) {
    g.beginPath(); g.moveTo(points[0], points[1]);
    for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  }
  function face(g, hair) {
    g.save(); g.lineJoin = 'round'; g.lineWidth = .8;
    circle(g, 0, -33, 10.1, '#4c3336');
    g.fillStyle = '#f3c9a6'; g.beginPath(); g.moveTo(-8,-39); g.quadraticCurveTo(3,-44,8,-37);
    g.quadraticCurveTo(10,-32,7,-27); g.quadraticCurveTo(3,-22,-4,-24); g.quadraticCurveTo(-9,-26,-9,-32); g.closePath(); g.fill();
    cut(g,'#d79a7e',[-9,-36,-5,-37,-5,-30,-2,-26,5,-25,1,-23,-5,-25,-9,-30]);
    cut(g,'#ffe1b9',[-3,-38,5,-39,8,-35,7,-32,3,-35,-2,-34]);
    g.fillStyle = hair; g.beginPath(); g.moveTo(-10,-29); g.lineTo(-11,-37); g.quadraticCurveTo(-8,-46,0,-46);
    g.quadraticCurveTo(7,-45,10,-39); g.lineTo(8,-37); g.lineTo(4,-41); g.lineTo(-2,-37); g.lineTo(-5,-39); g.lineTo(-7,-31); g.closePath(); g.fill();
    seams(g,shade(hair,.42),.85,[-9,-38,-6,-43,-1,-44,3,-43]);
    circle(g,-6.8,-32,1.8,'#e8ad91');
    g.fillStyle='#332633'; g.fillRect(-1.7,-35,1.8,2.7); g.fillRect(4.4,-35.6,1.7,2.7);
    seams(g,'#915d57',.72,[1,-28.2,3,-27.6,4.7,-28.4]);
    g.restore();
  }
  // Coats and armor are deliberately simple at phone scale: silhouette first, then details.
  function tailoredRole(g, role, cloth) {
    g.save(); g.lineJoin = 'round'; g.lineWidth = .75;
    var outline='#302735', dark=shade(cloth,-.44), light=shade(cloth,.30), mid=shade(cloth,-.12);
    if (role === 'tank') {
      cut(g,'#69788a',[-14,-23,-9,-29,-4,-26,-4,-17,-11,-16],outline);
      cut(g,'#8a9aaa',[4,-27,10,-28,13,-23,11,-17,5,-16],outline);
      cut(g,'#556b7e',[-8,-25,7,-25,9,-18,5,-9,0,-6,-6,-10,-9,-17],outline);
      cut(g,'#9eacb3',[-7,-23,0,-21,6,-23,5,-17,0,-14,-5,-17]);
      seams(g,'#e5c694',1,[-10,-25,-13,-22,-11,-19]); seams(g,'#bb8b65',1,[-5,-13,0,-10,5,-13]);
      circle(g,0,-17,1.6,'#f4d699');
    } else if (role === 'warrior') {
      cut(g,dark,[-8,-26,7,-26,11,-19,6,-10,8,-5,1,-6,-1,-10,-5,-6,-12,-6,-9,-16],outline);
      cut(g,'#b57d54',[-13,-23,-10,-28,-5,-26,-5,-19,-10,-17],outline);
      cut(g,light,[-6,-24,6,-23,7,-18,0,-15,-6,-18]);
      seams(g,'#e9bd8a',1.2,[-8,-25,-6,-20,3,-15]);
      seams(g,'#482f31',1.5,[-8,-12,5,-12]); circle(g,0,-11.8,1.3,'#e4b875');
    } else if (role === 'ranger') {
      cut(g,dark,[-9,-27,1,-25,6,-19,11,-7,5,-7,1,-10,-7,-5,-14,-7,-10,-17],outline);
      cut(g,light,[-9,-26,1,-25,3,-21,-1,-18,-8,-22]);
      seams(g,'#c39068',1.7,[-7,-25,-4,-19,4,-10]);
      roundRect(g,-13,-24,4.5,13,1.2,'#674532');
      seams(g,'#f2d49a',.8,[-13,-23,-13,-30]); seams(g,'#a6d9b3',.8,[-11,-23,-11,-32]);
      circle(g,-4,-19,1.25,'#dcb171');
    } else if (role === 'mage' || role === 'healer') {
      var mage=role==='mage';
      cut(g,dark,[-7,-26,6,-26,9,-20,12,-7,6,-5,1,-8,-3,-5,-12,-6,-10,-17],outline);
      cut(g,mid,[-7,-25,-2,-22,-2,-13,-8,-7,-11,-8]);
      cut(g,light,[2,-24,6,-24,8,-17,6,-8,2,-9]);
      seams(g,mage?'#cfafe6':'#d7e3a4',.9,[-8,-24,-2,-20,0,-15,0,-9]);
      if(mage) cut(g,'#edcbff',[0,-21,3,-17,0,-13,-3,-17]);
      else { seams(g,'#e7f6cf',1.3,[-2,-17,2,-17]); seams(g,'#e7f6cf',1.3,[0,-19,0,-15]); }
      seams(g,'#d0af80',.75,[-11,-7,-6,-6,-3,-8]);
    } else {
      cut(g,dark,[-8,-26,8,-25,11,-17,9,-7,3,-5,0,-10,-4,-6,-10,-8],outline);
      cut(g,light,[-8,-25,-2,-23,1,-19,-2,-14,-8,-16]);
      seams(g,'#e9bf86',1.45,[-6,-24,-3,-20,4,-13]);
      roundRect(g,-10,-14,6,6,1.4,'#77513e'); circle(g,-7,-11,1,'#d6a775');
      seams(g,'#c69868',.8,[4,-23,8,-21,9,-17]);
    }
    g.restore();
  }
  function glint(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 1.6); g.quadraticCurveTo(x, y, x + r * 1.6, y); g.quadraticCurveTo(x, y, x, y + r * 1.6); g.quadraticCurveTo(x, y, x - r * 1.6, y); g.quadraticCurveTo(x, y, x, y - r * 1.6); g.fill(); }
  // every companion wears their own little hat, so the party reads at a glance
  function hat(g, k, hair, cloth) {
    var t = reduce ? 0 : clock;
    switch (k) {
      case 'helm':
        g.save();g.lineJoin='round';g.lineWidth=.8;
        cut(g,'#526275',[-12,-35,-12,-40,-8,-46,-2,-48,4,-47,9,-43,12,-35,7,-34,4,-38,-4,-38,-6,-34],'#312e36');
        cut(g,'#8f9da3',[-11,-39,-8,-45,-2,-47,4,-46,8,-43,3,-42,-2,-43,-6,-41]);
        seams(g,'#ced6ca',.9,[-9,-43,-5,-46,-1,-47]); seams(g,'#c8a480',1,[-11,-37,-6,-37,-4,-39,4,-39,6,-37,11,-37]);
        circle(g,-8,-38,1,'#edd9a9');circle(g,8,-38,1,'#edd9a9');g.restore();break;
      case 'acorn':
        g.save();g.lineJoin='round';g.lineWidth=.8;
        cut(g,'#775044',[-12,-40,-10,-45,-6,-47,0,-48,6,-46,11,-42,12,-40,7,-38,-7,-38],'#402c35');
        cut(g,'#b48156',[-9,-44,-5,-47,0,-47,4,-45,2,-43,-5,-42]);
        seams(g,'#d0a377',1,[-10,-41,-5,-42,2,-42,9,-41]);seams(g,'#513744',1.5,[-1,-47,-1,-50,1,-51]);g.restore();break;
      case 'feather': g.fillStyle = cloth; g.fillRect(-10, -42, 20, 3); g.fillStyle = '#fff6e8'; g.beginPath(); g.moveTo(5, -42); g.quadraticCurveTo(14, -52 + Math.sin(t * 2) * 0.8, 9, -58); g.quadraticCurveTo(8, -50, 5, -42); g.fill(); break;
      case 'sunhat': g.fillStyle = '#e8c878'; g.beginPath(); g.ellipse(0, -41, 17, 4, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(0, -41, 8, Math.PI, 2 * Math.PI); g.fill(); g.fillStyle = '#e2553f'; g.fillRect(-8, -43, 16, 2); break;
      case 'leaf': g.fillStyle = '#5fb05a'; g.save(); g.translate(1, -45); g.rotate(-0.5 + Math.sin(t * 1.5) * 0.08); g.beginPath(); g.ellipse(0, -6, 3.5, 7, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#3f7f3a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -11); g.stroke(); g.restore(); break;
      case 'ribbon': g.fillStyle = '#ff8fb0'; g.beginPath(); g.moveTo(6, -42); g.lineTo(1, -47); g.lineTo(1, -37); g.fill(); g.beginPath(); g.moveTo(6, -42); g.lineTo(11, -47); g.lineTo(11, -37); g.fill(); circle(g, 6, -42, 2, '#ff6f98'); break;
      case 'bandana': g.fillStyle = '#e2553f'; g.beginPath(); g.arc(0, -36, 10.8, Math.PI * 1.05, Math.PI * 1.95); g.fill(); g.fillRect(-11, -38, 22, 3); g.beginPath(); g.moveTo(-10, -37); g.lineTo(-17, -33 + Math.sin(t * 4) * 1); g.lineTo(-15, -38); g.fill(); break;
      case 'beanie': g.fillStyle = cloth; g.beginPath(); g.arc(0, -37, 11, Math.PI, 2 * Math.PI); g.fill(); g.fillStyle = shade(cloth, 0.3); g.fillRect(-11, -38, 22, 3.5); circle(g, 0, -49, 3, '#fff6e8'); break;
      case 'drop': g.fillStyle = '#7cc6f0'; g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(6, -48, 0, -45); g.quadraticCurveTo(-6, -48, 0, -56); g.fill(); circle(g, -1.5, -49, 1.2, '#e8f8ff'); break;
      case 'horns': g.fillStyle = '#f0e6d0'; for (var hs = -1; hs <= 1; hs += 2) { g.beginPath(); g.moveTo(hs * 6, -42); g.quadraticCurveTo(hs * 14, -46, hs * 12, -53); g.quadraticCurveTo(hs * 10, -46, hs * 3, -43); g.fill(); } break;
      case 'comet': g.fillStyle = 'rgba(255,224,138,0.45)'; g.beginPath(); g.moveTo(-12, -44); g.lineTo(3, -51); g.lineTo(3, -46); g.fill(); star(g, 4, -49, 5 + Math.sin(t * 3) * 0.6, '#ffe08a'); break;
      case 'band': g.fillStyle = shade(cloth, -0.1); g.fillRect(-10.5, -40, 21, 3); circle(g, 0, -38.5, 2.2, '#8fe3ff'); break;
      case 'antenna': g.strokeStyle = '#3a2c28'; g.lineWidth = 1; for (var as = -1; as <= 1; as += 2) { g.beginPath(); g.moveTo(as * 3, -44); g.lineTo(as * 6, -52); g.stroke(); circle(g, as * 6, -53 + Math.sin(t * 4 + as) * 0.8, 2, '#ffe08a'); } break;
      case 'shell': g.fillStyle = '#f2c6b0'; g.beginPath(); g.moveTo(-6, -43); g.lineTo(0, -52); g.lineTo(6, -43); g.fill(); g.strokeStyle = '#d99a80'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-3, -44); g.lineTo(0, -51); g.moveTo(3, -44); g.lineTo(0, -51); g.stroke(); break;
      case 'moss': circle(g, -5, -44, 3.5, '#6f9f4a'); circle(g, 0, -46, 4, '#7fb05a'); circle(g, 5, -44, 3.5, '#6f9f4a'); circle(g, 2, -48, 1.4, '#ffe08a'); break;
      case 'crest': g.fillStyle = '#ff9a3a'; g.beginPath(); g.moveTo(-5, -43); g.quadraticCurveTo(-3, -52, 0, -56 + Math.sin(t * 6) * 1); g.quadraticCurveTo(3, -52, 5, -43); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(-2, -43); g.quadraticCurveTo(0, -48, 0, -50); g.quadraticCurveTo(1, -47, 2, -43); g.fill(); break;
      case 'pearl': for (var pi = 0; pi < 5; pi++) circle(g, -8 + pi * 4, -42 - Math.sin(pi / 4 * Math.PI) * 2, 1.8, '#f4f0ff'); break;
      case 'cloud': circle(g, -5, -46, 4, '#ffffff'); circle(g, 1, -48, 5, '#ffffff'); circle(g, 6, -45.5, 3.5, '#ffffff'); break;
      case 'rock': g.fillStyle = '#9a948a'; g.beginPath(); g.moveTo(-7, -42); g.lineTo(-4, -50); g.lineTo(3, -51); g.lineTo(7, -43); g.fill(); g.fillStyle = '#b8b2a8'; g.fillRect(-2, -49, 3, 2); break;
      case 'tail': g.fillStyle = hair; g.beginPath(); g.ellipse(-12, -36 + Math.sin(t * 2) * 0.6, 4, 7, 0.5, 0, Math.PI * 2); g.fill(); star(g, -9, -42, 3, '#ffe08a'); break;
    }
  }
  var SCARF = ['#e2553f', '#f2b134', '#4fa35a', '#3f7fd0', '#9a5fd0'], CAPES = ['#8a2f3a', '#2f4f8a', '#2f7a4f', '#6a3f8a'];
  // The sleeve and grip share the weapon pivot, so swings read as a limb rather than a floating prop.
  function weaponArm(g, cloth) {
    g.save(); g.strokeStyle = shade(cloth, -.18); g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(4, -24); g.lineTo(5, -19); g.lineTo(9, -17); g.stroke();
    circle(g, 9, -17, 2.4, '#f6dcc0'); g.restore();
  }
  function weapon(g, role, cloth) {
    if (role === 'tank') {
      g.save(); g.lineJoin='round'; g.lineWidth=.8;
      cut(g,'#4a5b6b',[4,-26,10,-29,17,-26,16,-17,11,-10,6,-14],'#312e36');
      cut(g,'#a8b2b2',[5,-26,10,-28,16,-25,14,-23,10,-25,6,-23]);
      cut(g,'#718998',[6,-23,11,-25,15,-23,14,-17,11,-13,7,-16]);
      cut(g,'#c99960',[11,-23,14,-19,11,-15,8,-19]); circle(g,10.5,-19.3,1.25,'#ffe0a2');
      g.restore();
    }
    else if (role === 'warrior') {
      g.save(); g.translate(10,-18); g.rotate(-.7); g.lineWidth=.75; g.lineJoin='round';
      cut(g,'#65788b',[-2,1,-2,-14,0,-20,2,-15,2,1],'#3a3541');
      cut(g,'#dae4df',[0,-19,1.5,-14,1.5,-1,0,-1]);
      cut(g,'#b77f47',[-4,-.5,4,-.5,3,2,-3,2]);
      cut(g,'#593d44',[-1,2,1,2,1,6,-1,6]); circle(g,0,6,1.3,'#c59566');
      g.restore();
    }
    else if (role === 'ranger') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 2; g.beginPath(); g.arc(9, -18, 11, -1.2, 1.2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(9 + 11 * Math.cos(-1.2), -18 + 11 * Math.sin(-1.2)); g.lineTo(9 + 11 * Math.cos(1.2), -18 + 11 * Math.sin(1.2)); g.stroke(); }
    else if (role === 'mage') { g.fillStyle = '#7a5530'; g.fillRect(9, -40, 2.5, 34); star(g, 10, -42, 5, '#ffe08a'); g.fillStyle = shade(cloth, -0.2); g.beginPath(); g.moveTo(-11, -40); g.lineTo(0, -58); g.lineTo(11, -40); g.fill(); }
    else if (role === 'healer') { g.fillStyle = '#c9a26a'; g.fillRect(9, -38, 2.5, 32); circle(g, 10, -40, 4.5, '#bff0c4'); circle(g, 10, -40, 2, '#ffffff'); }
    else if (role === 'bard') { g.save(); g.translate(7, -16); g.rotate(-0.5); g.fillStyle = '#b07a3a'; g.beginPath(); g.ellipse(0, 0, 6, 7.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(-1, -17, 2.5, 12); circle(g, 0, 0, 2, '#3a2412'); g.restore(); }
  }
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  function roundRect(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }
  function eyes(g, x, y, sp, big) { var r = big ? 2.6 : 2; circle(g, x - sp, y, r + 1, '#fff'); circle(g, x + sp, y, r + 1, '#fff'); circle(g, x - sp - 0.8, y, r * 0.7, '#222'); circle(g, x + sp - 0.8, y, r * 0.7, '#222'); }
  function drawFoe(g, f, x, y, a, flash, sq) {
    var M = D.MOBS[f.mob], mc = f.golden ? '#f2c13a' : M.c, c = flash ? '#ffffff' : mc, s = f.boss ? 1.9 : 1, t = reduce ? 0 : clock;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s * (1 + (sq || 0) * 0.12), s * (1 - (sq || 0) * 0.12));
    // a golden foe: same strength, ten times the gold, a warm glow and a few slow sparkles
    if (f.golden) { g.fillStyle = 'rgba(255,214,90,' + (0.22 + (reduce ? 0 : Math.sin(t * 3) * 0.06)) + ')'; g.beginPath(); g.ellipse(0, -14, 22, 20, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(0, 1, 13, 3.5, 0, 0, Math.PI * 2); g.fill();
    var sh = M.shape;
    if (sh === 'blob') { var sq = 1 + Math.sin(t * 3 + f.slot) * 0.04; g.fillStyle = c; g.beginPath(); g.ellipse(0, -10 * sq, 13 / sq, 10 * sq, 0, 0, Math.PI * 2); g.fill(); circle(g, -4, -15, 3, 'rgba(255,255,255,0.5)'); eyes(g, -3, -11, 4); }
    else if (sh === 'shroom') {
      g.fillStyle=flash?'#fff':'#f0d7ae';g.beginPath();g.moveTo(-6,-15);g.quadraticCurveTo(-2,-8,-9,0);g.lineTo(7,0);g.quadraticCurveTo(3,-8,6,-15);g.closePath();g.fill();
      g.fillStyle=flash?'#fff':shade(mc,-.38);g.beginPath();g.moveTo(-16,-14);g.quadraticCurveTo(-8,-24,2,-25);g.quadraticCurveTo(12,-23,16,-15);g.quadraticCurveTo(7,-10,-16,-14);g.fill();
      g.fillStyle=c;g.beginPath();g.moveTo(-14,-15);g.quadraticCurveTo(-6,-26,2,-25);g.quadraticCurveTo(11,-24,14,-17);g.quadraticCurveTo(5,-13,-14,-15);g.fill();
      circle(g,-5,-19,2.6,'#fff2cb');circle(g,6,-20,2.2,'#fff2cb');eyes(g,-2,-8,3);
    }
    else if (sh === 'flyer') { var fl = Math.sin(t * 9 + f.slot) * 5, yy = -30 + Math.sin(t * 2 + f.slot) * 3; g.fillStyle = shade(mc, -0.15); if (flash) g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-10, yy - 2, 10, 5 + fl * 0.3, -0.4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(10, yy - 2, 10, 5 - fl * 0.3, 0.4, 0, Math.PI * 2); g.fill(); circle(g, 0, yy, 7, c); eyes(g, -2, yy - 1, 2.6); }
    else if (sh === 'biped') { g.fillStyle = shade(mc, -0.3); if (flash) g.fillStyle = '#fff'; g.fillRect(-6, -9, 4, 9); g.fillRect(2, -9, 4, 9); roundRect(g, -9, -26, 18, 19, 5, c); circle(g, 0, -33, 9.5, flash ? '#fff' : shade(mc, 0.25)); eyes(g, -3, -34, 3.2); g.fillStyle = '#8a7a6a'; g.save(); g.translate(-11, -18); g.rotate(0.6); g.fillRect(-1.5, -16, 3, 16); g.restore(); }
    else if (sh === 'beast') { g.fillStyle = c; g.beginPath(); g.ellipse(0, -11, 15, 9, 0, 0, Math.PI * 2); g.fill(); circle(g, -13, -16, 7.5, c); g.fillStyle = shade(mc, -0.25); if (flash) g.fillStyle = '#fff'; g.fillRect(-10, -4, 4, 5); g.fillRect(6, -4, 4, 5); g.beginPath(); g.moveTo(-17, -21); g.lineTo(-14, -29); g.lineTo(-11, -21); g.fill(); eyes(g, -15, -17, 2.4); }
    else if (sh === 'crab') { g.fillStyle = c; g.beginPath(); g.ellipse(0, -10, 14, 8, 0, 0, Math.PI * 2); g.fill(); circle(g, -15, -18, 5, c); circle(g, 15, -18, 5, c); g.fillStyle = shade(mc, -0.3); for (var l = -1; l <= 1; l += 2) { g.fillRect(l * 8 - 1, -4, 2, 5); g.fillRect(l * 12 - 1, -4, 2, 5); } eyes(g, 0, -17, 4); }
    else if (sh === 'eye') { var ey = -28 + Math.sin(t * 2.2 + f.slot) * 3; circle(g, 0, ey, 11, c); circle(g, 0, ey, 6, '#fff'); circle(g, -1.5, ey, 3.2, '#222'); g.fillStyle = c; g.beginPath(); g.moveTo(-8, ey + 7); g.lineTo(0, ey + 16); g.lineTo(8, ey + 7); g.fill(); }
    if (f.boss) { star(g, 0, sh === 'flyer' || sh === 'eye' ? -48 : sh === 'biped' ? -47 : -24, 5, '#ffd54a'); }
    if (f.golden) { for (var gi = 0; gi < 3; gi++) { var ga = (reduce ? 0 : t * 1.6) + gi * 2.1; star(g, Math.cos(ga) * 17, -18 + Math.sin(ga) * 12, 2.2, '#fff4c0'); } }
    g.restore();
  }

  // ---------------------------------------------------------------- bars, effects
  // a tiny star count over each companion in the scene (★3, ★12 ...), colored like the cards
  var STAR_COL = ['#ffd36b', '#ff9fc8', '#8fe3ff', '#c9a6ff', '#ffffff'];
  function starTag(g, x, y, st) {
    var band = st <= 5 ? 0 : st < 10 ? 1 : st < 20 ? 2 : st < 50 ? 3 : 4, txt = '★' + (st >= 1e6 ? L.fmt(st) : st);
    g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(30,18,12,0.75)';
    g.strokeText(txt, x, y); g.fillStyle = STAR_COL[band]; g.fillText(txt, x, y);
  }
  function hpBar(g, x, y, w, v, max, col) {
    g.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(g, x - w / 2, y, w, 4, 2, 'rgba(0,0,0,0.28)');
    if (v > 0) roundRect(g, x - w / 2, y, Math.max(2, w * v / max), 4, 2, col);
  }
  // each signature skill gets its own look, tinted with its owner's colour and bigger with rank
  function rgbaOf(hex) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ','; }
  function sigFx(b, e, p, HH) {
    var col = rgbaOf(HH.c[1]), big = 1 + Math.min(0.8, ((e.r || 1) - 1) * 0.12), k = e.sig;
    var onFoes = function (kind, extra) { b.F.forEach(function (f) { if (f.alive) { var q = foeXY(b, f); addFx(Object.assign({ k: kind, x: q.x, y: q.y - 16, t: 0, dur: 0.6, c: col, s: big }, extra || {})); } }); };
    var onHeroes = function (kind, extra) { b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx(Object.assign({ k: kind, x: q.x, y: q.y - 18, t: 0, dur: 0.7, c: col, s: big }, extra || {})); } }); };
    var front = function () { for (var j = 0; j < b.F.length; j++) if (b.F[j].alive) return foeXY(b, b.F[j]); return null; }, q;
    switch (k) {
      case 'bulwark': case 'mirror': onHeroes('ring'); addFx({ k: 'dome', x: p.x, y: p.y - 20, t: 0, dur: 0.9, c: col, s: big }); break;
      case 'picnic': case 'rain': onHeroes('rise', { text: k === 'rain' ? '✦' : '♥' }); break;
      case 'song': case 'lift': case 'still': case 'firefly': case 'grow': onHeroes('rise', { text: k === 'song' ? '♪' : k === 'lift' ? '≋' : k === 'still' ? '◌' : k === 'grow' ? '❀' : '✧' }); break;
      case 'anchor': addFx({ k: 'dome', x: p.x, y: p.y - 20, t: 0, dur: 1, c: col, s: big * 1.3 }); break;
      case 'rush': case 'sunburst': case 'edge': q = front(); if (q) addFx({ k: 'burst', x: q.x, y: q.y - 18, t: 0, dur: 0.6, c: col, s: big * (k === 'sunburst' ? 1.5 : 1) }); break;
      case 'volley': case 'meteor': b.F.forEach(function (f) { if (f.alive) { var r = foeXY(b, f); addFx({ k: 'fall', x: r.x, y: r.y - 16, t: 0, dur: 0.55, c: col, s: big, star: k === 'meteor' }); } }); break;
      case 'pin': q = front(); if (q) addFx({ k: 'arrow', x: p.x + 10, y: p.y - 20, x2: q.x, y2: q.y - 18, t: 0, dur: 0.25 }); break;
      case 'quake': onFoes('ring', { flat: 1, y0: 0 }); break;
      case 'tide': case 'riptide': onFoes('wave'); break;
      default: onFoes('ring');
    }
  }
  function addFx(o) { fx.push(o); if (fx.length > 120) fx.shift(); }
  var NUM_MAX = 8, NUM_COLORS = { hit: '#fff3e7', crit: '#ffd569', magic: '#d9c3ff', incoming: '#ffad9c', heal: '#a4f2b0', ward: '#b7e9ff' };
  var visibleNumbers = [], labelAreas = [], actorAreas = [];
  function hitAmount(b, kind, target, value, x, y) {
    if (!(value > 0) || !isFinite(value)) return false;
    var count = 0, oldest = -1;
    for (var i = fx.length - 1; i >= 0; i--) {
      var old = fx[i]; if (old.k !== 'num') continue;
      count++; oldest = i;
      if (old.b === b && old.wave === b.wave && old.target === target && old.kind === kind && old.t <= .18 && isFinite(old.value + value)) {
        old.value += value; old.hits++; old.text = hitText(old); return false;
      }
    }
    if (count >= NUM_MAX) fx.splice(oldest, 1);
    var e = { k: 'num', kind: kind, b: b, wave: b.wave, target: target, x: x, y: y, t: 0, dur: .64, value: value, hits: 1 };
    e.text = hitText(e); addFx(e); return true;
  }
  function hitText(e) {
    var marker = e.kind === 'heal' ? '+' : e.kind === 'incoming' ? '−' : e.kind === 'magic' ? '◇' : '';
    return (e.hits > 1 ? 'Σ' : '') + marker + L.combatFmt(e.value) + (e.kind === 'crit' ? '!' : '');
  }
  function impact(kind, x, y) { if (!reduce) addFx({ k: 'impact', kind: kind, x: x, y: y, t: 0, dur: kind === 'crit' ? .28 : .22 }); }
  function drawImpact(g, e, q) {
    var x = e.x, y = e.y, kind = e.kind, spread = 6 + 11 * q, j;
    g.globalAlpha = (1 - q) * .88; g.strokeStyle = NUM_COLORS[kind]; g.lineWidth = 2;
    g.beginPath();
    if (kind === 'crit') {
      for (j = 0; j < 6; j++) {
        var a = j * Math.PI / 3, cx0 = Math.cos(a), sy0 = Math.sin(a);
        g.moveTo(x + cx0 * spread * .55, y + sy0 * spread * .55); g.lineTo(x + cx0 * spread, y + sy0 * spread);
      }
    } else if (kind === 'magic') {
      g.ellipse(x, y, spread * 1.2, spread * .64, -.4, 0, Math.PI * 2);
      g.moveTo(x, y - spread); g.lineTo(x + spread * .45, y); g.lineTo(x, y + spread); g.lineTo(x - spread * .45, y); g.closePath();
    } else if (kind === 'heal') {
      g.moveTo(x - spread * .55, y); g.lineTo(x + spread * .55, y); g.moveTo(x, y - spread * .55); g.lineTo(x, y + spread * .55);
    } else if (kind === 'ward') {
      g.moveTo(x - spread, y - spread * .55); g.lineTo(x + spread, y - spread * .55); g.lineTo(x + spread * .55, y + spread * .45);
      g.lineTo(x, y + spread); g.lineTo(x - spread * .55, y + spread * .45); g.closePath();
    } else {
      g.moveTo(x - spread * .65, y + spread * .28); g.lineTo(x - spread * .12, y); g.moveTo(x + spread * .32, y - 2); g.lineTo(x + spread * .85, y - spread * .42);
    }
    g.stroke(); g.globalAlpha = 1;
  }
  function drawFloatLabel(g, e, q) {
    g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var w = Math.min(W - 12, Math.ceil(g.measureText(e.text).width) + 6), x = Math.max(6 + w / 2, Math.min(W - 6 - w / 2, e.x));
    var y = GY + 45, area = null;
    for(var li=0;li<4&&!area;li++){var ly=[GY+45,62,82,102][li], trial={x:x-w/2,y:ly-14,w:w,h:17};
      if(!(cutin&&intersects(trial,{x:0,y:lastB&&lastB.bossFloor?44:22,w:174,h:28}))&&!(intro&&intersects(trial,{x:94,y:56,w:172,h:38}))&&!actorAreas.some(function(a){return intersects(trial,a);})&&!labelAreas.some(function(a){return intersects(trial,a);})) {area=trial;y=ly;}
    }
    if(!area)return;
    g.globalAlpha = reduce ? 1 : Math.min(1, (1 - q) * 3); g.lineWidth = 3; g.strokeStyle = e.c ? shade(e.c, -0.55) : 'rgba(0,0,0,0.45)';
    g.strokeText(e.text, x, y, w - 4); g.fillStyle = '#ffe9a8'; g.fillText(e.text, x, y, w - 4); g.globalAlpha = 1;
    labelAreas.push(area);
  }
  function intersects(a, b) { return a.x < b.x + b.w + 3 && a.x + a.w + 3 > b.x && a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y; }
  // Prioritize fresh numbers and fit each clear of occupied labels, scene banners and edges.
  function damageNumbers(g, b) {
    var placed = visibleNumbers; placed.length = 0;
    var minY = intro ? 104 : (cutin ? 79 : 48), maxY = BH - 5;
    var offsets = [0, -19, 19, -38, 38, -57, 57, 76, 95];
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var i = fx.length - 1; i >= 0; i--) {
      var e = fx[i]; if (e.k !== 'num' || e.b !== b || e.wave !== b.wave) continue;
      var size = e.kind === 'crit' ? 16 : 14, w, h = size + 4;
      g.font = 'bold ' + size + 'px sans-serif'; w = Math.ceil(g.measureText(e.text).width) + 10;
      var x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, e.x));
      var q = e.t / e.dur, base = GY + 33, box = null;
      var xs=[x, Math.max(w/2+8,x-42), Math.min(W-w/2-8,x+42),W/2];
      for (var xi=0;xi<xs.length&&!box;xi++) for (var k = 0; k < offsets.length && !box; k++) {
        x=xs[xi];
        var y = Math.max(minY + h / 2, Math.min(maxY - h / 2, base + offsets[k]));
        var rect = { x: x - w / 2, y: y - h / 2, w: w, h: h, text: e.text, value: e.value, hits: e.hits, kind: e.kind };
        if (!placed.some(function (p) { return intersects(rect, p); }) && !labelAreas.some(function (p) { return intersects(rect, p); }) && !actorAreas.some(function(p){return intersects(rect,p);})) box = rect;
      }
      if (!box) continue;
      placed.push(box); g.globalAlpha = reduce || q < .74 ? 1 : (1 - q) / .26;
      roundRect(g, box.x, box.y, w, h, Math.round(h / 2), 'rgba(24,19,28,.91)');
      g.fillStyle = NUM_COLORS[e.kind]; g.fillText(e.text, x, box.y + h / 2 + .5);
    }
    g.restore();
  }
  // a hit lands when the blade, arrow or spell arrives, not when the swing starts
  function defer(sec, fn) { if (reduce || !(sec > 0) || later.length >= 96) fn(); else later.push({ t: sec, fn: fn }); }
  function foeHit(b, e) {
    var f = b.F[e.i]; if (!f) return;
    var p = foeXY(b, f), fa = anim.f[e.i] = anim.f[e.i] || {};
    fa.flash = reduce ? 0 : .07; fa.kb = reduce ? 0 : (e.crit ? .2 : .13);
    var src = b.H[e.from], kind = e.crit ? 'crit' : (src && src.role === 'mage' ? 'magic' : 'hit');
    if (!hitAmount(b, kind, e.i, e.v, p.x, p.y - (f.boss ? 63 : 42))) return;
    var y = p.y - (f.boss ? 31 : 18);
    if (src && !src.ranged) addFx({ k: 'slash', x: p.x - 4, y: y, t: 0, dur: .18, s: (f.boss ? 1.5 : 1) * (e.crit ? 1.25 : 1), c: NUM_COLORS[kind] });
    impact(kind, p.x, y);
  }
  function onEvents(G, evs) {
    var b = G.b; if (!b) return;
    evs.forEach(function (e) {
      var p;
      if (e.b && e.b !== b) return;
      if (e.k === 'hit') {
        if (e.side === 'f') {
          var fa = e.from != null && anim.h[e.from], wait = fa && fa.hitWait > 0 ? fa.hitWait : 0;
          defer(wait, function () { foeHit(b, e); });
        } else {
          var fa2 = anim.f[e.from], wait2 = fa2 && fa2.hitWait > 0 ? fa2.hitWait : 0;
          defer(wait2, function () {
            p = heroPos(e.i); var ha = anim.h[e.i] = anim.h[e.i] || {}; ha.flash = reduce ? 0 : .07; ha.kb = reduce ? 0 : .14;
            if (hitAmount(b, 'incoming', e.i, e.v, p.x, p.y - 44) && !reduce) addFx({ k: 'claw', x: p.x + 4, y: p.y - 22, t: 0, dur: .2 });
          });
        }
      } else if (e.k === 'heal') { p = heroPos(e.i); if (hitAmount(b, 'heal', e.i, e.v, p.x, p.y - 49)) impact('heal', p.x, p.y - 24); }
      else if (e.k === 'act') {
        if (e.side === 'h') {
          var a = anim.h[e.i] = anim.h[e.i] || {};
          var hp = heroPos(e.i), H1 = b.H[e.i];
          if (e.kind === 'melee' && b.F[e.to]) {
            var tp0 = foeXY(b, b.F[e.to]), role = H1 && H1.role;
            if (role === 'warrior' && !reduce) { var dist = Math.max(0, tp0.x - 24 - hp.x), go = 0.12 + dist / 1400; a.dash = { t: 0, dur: go * 2 + 0.12, go: go, dist: dist }; a.hitWait = go; }
            else { a.lunge = 0.22; a.hitWait = 0.08; }
            a.swingT = a.dash ? 0 : .3; a.strike = a.dash ? null : { t: 0, duration: .30, contact: .08 };
          } else if (e.kind === 'melee') a.lunge = 0.22;
          else if (e.kind === 'shot' && b.F[e.to]) { var tp = foeXY(b, b.F[e.to]); addFx({ k: 'arrow', x: hp.x + 10, y: hp.y - 20, x2: tp.x, y2: tp.y - 18, t: 0, dur: 0.22 }); a.lunge = 0.12; a.hitWait = 0.2; a.pull = 0.18; }
          else if (e.kind === 'magic') { b.F.forEach(function (f) { if (f.alive) { var q = foeXY(b, f); addFx({ k: 'orb', x: hp.x + 10, y: hp.y - 40, x2: q.x, y2: q.y - 18, t: 0, dur: 0.26, c: H1 ? H1.id : null }); } }); a.lunge = 0.1; a.hitWait = 0.24; a.cast = 0.3; }
          else if (e.kind === 'heal' && b.H[e.to]) { var hq = heroPos(e.to); addFx({ k: 'orb', x: hp.x + 10, y: hp.y - 40, x2: hq.x, y2: hq.y - 24, t: 0, dur: 0.3, heal: 1 }); a.cast = 0.3; }
        } else { var fa3 = anim.f[e.i] = anim.f[e.i] || {}; fa3.lunge = 0.26; fa3.hitWait = 0.1; fa3.strike = { t: 0, duration: .26, contact: .1 }; }
      } else if (e.k === 'skill') {
        p = heroPos(e.i); var HH = e.id && root.IA.HERO[e.id];
        var sigText = HH && HH.sig ? L.sigName(HH, e.r) : L.skillName(e.role);
        if (HH && HH.sig && !cutin) cutin = { t: 0, dur: .68, id: e.id, text: sigText, c: HH.c[1], h: b.H[e.i] };
        else addFx({ k: 'label', x: p.x, y: p.y - 66, t: 0, dur: .72, text: sigText, c: HH ? HH.c[1] : null });
        (anim.h[e.i] = anim.h[e.i] || {}).cast = 0.45;
        if (e.sig === 'bulwark' || e.sig === 'mirror' || e.sig === 'anchor') impact('ward', p.x, p.y - 24);
        if (HH && HH.sig) sigFx(b, e, p, HH); else if (e.role === 'healer') b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y - 16, t: 0, dur: 0.6, c: 'rgba(160,255,180,' }); } });
      } else if (e.k === 'slam') { b.H.forEach(function (h, i) { if (h.alive) { var q = heroPos(i); addFx({ k: 'ring', x: q.x, y: q.y, t: 0, dur: 0.6, c: 'rgba(255,120,100,', flat: 1 }); } }); }
      else if (e.k === 'kill') {
        var ff = b.F[e.i], ka = anim.h[e.from] ? anim.h[e.from].hitWait || 0 : 0;
        defer(ka, function () {
          if (ff) { p = foeXY(b, ff); for (var pi = 0; pi < 7; pi++) addFx({ k: 'puff', x: p.x, y: p.y - (ff.boss ? 26 : 14), a: pi / 7 * Math.PI * 2, r: ff.boss ? 2 : 1, t: 0, dur: 0.5 });
            if (ff.golden) { addFx({ k: 'label', x: p.x, y: p.y - 60, t: 0, dur: 1.3, text: L.t('r.golden') }); addFx({ k: 'ring', x: p.x, y: p.y - 16, t: 0, dur: 0.7, c: 'rgba(255,214,90,' }); }
            var nC = ff.boss ? 6 : ff.golden ? 12 : 2; for (var ci = 0; ci < nC; ci++) addFx({ k: 'coinFly', x: p.x + (ci - nC / 2) * 6, y: p.y - 20, t: -ci * 0.05, dur: 0.75 }); }
          (anim.f[e.i] = anim.f[e.i] || {}).die = 0;
        });
      }
      else if (e.k === 'drillCue' && !reduce) { p = heroPos(e.i); impact('ward', p.x, p.y - 24); addFx({ k:'ring',x:p.x,y:p.y-18,t:0,dur:.35,c:'rgba(255,202,106,' }); }
      else if (e.k === 'revive') { p = heroPos(e.i); addFx({ k: 'label', x: p.x, y: p.y - 64, t: 0, dur: 1.2, text: L.t('r.revive') }); addFx({ k: 'ring', x: p.x, y: p.y - 18, t: 0, dur: 0.8, c: 'rgba(200,230,255,' }); }
      else if (e.k === 'floorClear') { if (e.loot && e.loot.length) chest = { t: 0, loot: e.loot }; if (b.bossFloor) banner = { t: 0, dur: 1.6, text: L.t('r.bossDown') }; b.H.forEach(function (h, i) { if (h.alive) (anim.h[i] = anim.h[i] || {}).hop = 0.5 + i * 0.06; }); }
      else if (e.k === 'wave' && e.boss) { var bf = null; b.F.forEach(function (x) { if (x.boss) bf = x; }); intro = { t: 0, dur: 2.2, name: bf ? L.nm(D.MOBS[bf.mob]) : '' }; }
      else if (e.k === 'waveClear') { b.H.forEach(function (h, i) { if (h.alive) (anim.h[i] = anim.h[i] || {}).hop = 0.45 + i * 0.05; }); }
      else if (e.k === 'wipe') { banner = { t: 0, dur: 1.8, text: L.t('r.wipe') }; }
    });
  }

  // ---------------------------------------------------------------- frame
  function frame(G, dt, realDt) {
    if (!cx || !G || !G.b) return;
    var b = G.b, g = cx, effectsDt = realDt == null ? dt : realDt; clock += dt;
    if (b !== lastB || b.wave !== lastWave) { if (b !== lastB) { anim.h = {}; chest = null; later = []; enterT = b.wave === 0 ? 0.85 : 0; intro = null; } anim.f = {}; lastB = b; lastWave = b.wave; }
    for (var li = later.length - 1; li >= 0; li--) { later[li].t -= dt; if (later[li].t <= 0) { var fnL = later[li].fn; later.splice(li, 1); fnL(); } }
    if (enterT > 0) enterT = Math.max(0, enterT - dt);
    var night = !!(G.d && root.IA.isNight && b.mode === 'farm' && root.IA.isNight(G.d, b.place));
    sizeAcc += dt; if (sizeAcc > 0.5) { sizeAcc = 0; if (cv && (+cv.clientWidth !== cssW || +cv.clientHeight !== cssH)) resize(); }
    var img = scenery(b.place.region, night, false);
    g.save();
    if (TOP > 0) { var band = scenery(b.place.region, night, true); if (band) g.drawImage(band, 0, 0, W, TOP + 1); else { g.fillStyle = b.place.region.sky[0]; g.fillRect(0, 0, W, TOP + 1); } g.translate(0, TOP); }
    var travel = !reduce && b.phase==='enter' ? 1-ease(Math.min(1,b.pt/.9)) : 0;
    if (img) g.drawImage(img, -travel*2, 0, W+2, BH); else { g.fillStyle = b.place.region.sky[1]; g.fillRect(0, 0, W, BH); }
    if (b.season) seasonLayer(g, b.season, dt);
    // Warm practical light lives behind the party and underneath combat indicators.
    var fl = reduce ? 0 : Math.sin(clock * 6) * 1.2;
    if (!reduce) for (var aj=0;aj<4;aj++){var age=(clock*.19+aj*.24)%1;circle(g,17+Math.sin(age*4+aj)*5,GY-12-age*19,.65,'rgba(253,212,130,'+(0.54*(1-age))+')');}
    g.fillStyle = '#6b4a2a'; g.fillRect(8, GY - 2, 18, 4); circle(g, 17, GY - 9 - fl * 0.3, 6 + fl * 0.3, 'rgba(255,170,60,0.9)'); circle(g, 17, GY - 11 - fl * 0.5, 3.4, 'rgba(255,236,150,0.95)');
    if(travel>0){g.fillStyle='rgba(35,41,38,.72)';for(var pi=0;pi<4;pi++){var px=pi*117-24-travel*12;g.beginPath();g.ellipse(px,GY+28+(pi%2)*4,14,4,0,0,Math.PI*2);g.fill();}}
    if(arrival) arrival.left=Math.max(0,arrival.left-effectsDt);
    actorAreas.length=0;
    // heroes
    b.H.forEach(function (h, i) {
      var a = anim.h[i] || (anim.h[i] = {}), p = heroPos(i), bob = reduce ? 0 : Math.sin(clock * 2.4 + i) * 1.2, dx = 0, dy = 0, pose = {};
      if (a.lunge > 0) { if (!reduce) dx = Math.sin((1 - a.lunge / 0.22) * Math.PI) * 9; a.lunge -= dt; }
      if (a.hitWait > 0) a.hitWait -= dt;
      // the run-up: out to the foe, a strike, and back to the line
      if (a.dash) {
        var ds = a.dash; ds.t += dt; var gT = ds.go, sT = 0.12;
        if (ds.t < gT) { var approach = ds.t / gT; dx = ease(approach) * ds.dist; pose.walk = ds.t * 30;
          pose.lean = .12; pose.swing = -.65 * approach; pose.squash = .025 * Math.sin(approach * Math.PI); }
        else if (ds.t < gT + sT) { var contactQ = (ds.t - gT) / sT; dx = ds.dist + Math.sin(contactQ * Math.PI) * 2;
          pose.swing = .9 * Math.pow(1 - contactQ, 2); pose.lean = .10 * (1 - contactQ); pose.squash = -.045 * (1 - contactQ); }
        else if (ds.t < ds.dur) { var bk = (ds.t - gT - sT) / Math.max(0.01, ds.dur - gT - sT); dx = (1 - ease(bk)) * ds.dist; pose.walk = ds.t * 30; dy = -Math.sin(bk * Math.PI) * 4; }
        else a.dash = null;
      } else if (a.swingT > 0) { if (!reduce) pose.swing = -1.2 + 2 * (1 - a.swingT / 0.3); a.swingT -= dt; }
      if (a.strike) { var st = a.strike; st.t += dt;
        if (!a.dash && !reduce) { var sp = strikePose(st.t, st.duration, st.contact, 1); dx = sp.x; pose.lean = sp.lean; pose.swing = sp.swing; pose.squash = sp.squash; }
        if (st.t >= st.duration) a.strike = null;
      }
      if (a.pull > 0) { if (!reduce) { var bowQ = a.pull / .18; pose.lean = -.09 * bowQ; pose.squash = .035 * bowQ; pose.swing = -.28 * bowQ; } a.pull -= dt; }
      if (a.cast > 0) { if (!reduce) { var castQ = Math.sin(Math.min(1, a.cast / .45) * Math.PI); dy -= castQ * 3; pose.lean = -.045 * castQ; pose.squash = -.035 * castQ; } a.cast -= dt; }
      if (a.kb > 0) { if (!reduce) { var recoil = Math.max(0, a.kb / .14); dx -= 5 * recoil * recoil; pose.lean = -.08 * recoil; pose.squash = .045 * recoil; } a.kb -= dt; }
      if (a.hop > 0 && !reduce) { dy -= Math.abs(Math.sin(a.hop / 0.5 * Math.PI * 2)) * 7; a.hop -= dt; }
      // walking in at the start of a stage: from just inside the left edge, fading in, so nobody stands half outside the picture
      var inA = 1; if (enterT > 0) { var ek = enterT / 0.85; dx -= ease(ek) * Math.min(110 + i * 18, Math.max(0, p.x - 18)) * (reduce ? 0 : 1); inA = reduce ? 1 : Math.min(1, 1.25 - ek); pose.walk = clock * 14 + i; }
      if (p.x + dx < 18) dx = 18 - p.x;
      if (!h.alive) pose = {};
      var alpha = (h.alive ? 1 : 0.28) * inA;
      if (h.tauntT > 0 && h.alive) { g.strokeStyle = 'rgba(255,170,90,' + (0.45 + (reduce ? 0 : Math.sin(clock * 5) * 0.2)) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x + dx, p.y, 20, 6, 0, 0, Math.PI * 2); g.stroke(); }
      if (h.shieldT > 0) { g.strokeStyle = 'rgba(160,200,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x + dx, p.y - 22, 22, 0, Math.PI * 2); g.stroke(); }
      if (dx > 4 && pose.walk != null && !reduce && Math.random() < dt * 20) addFx({ k: 'dust', x: p.x + dx - 6, y: p.y, t: 0, dur: 0.4 });
      drawHero(g, h, p.x + dx, p.y + (h.alive ? bob + dy : 6), alpha, 1, pose);
      if (h.alive) {
        actorAreas.push({ x:p.x+dx-23, y:p.y-85+Math.min(dy,0), w:46, h:91+Math.max(dy,0) });
        actorAreas.push({ x:p.x-20, y:p.y-85, w:40, h:26 });
      }
      if (a.flash > 0) { g.fillStyle = 'rgba(255,120,110,' + (a.flash / 0.12 * 0.45) + ')'; circle(g, p.x + dx, p.y - 24, 14, null); a.flash -= dt; }
      if (h.alive) hpBar(g, p.x, p.y - 69, 26, h.hp, h.max, h.hp / h.max > 0.35 ? '#6fd17a' : '#f0a24a');
      if(arrival&&arrival.left>0&&arrival.id===h.id){g.strokeStyle='#ffe3a5';g.lineWidth=2;g.beginPath();g.ellipse(p.x,p.y+2,22,5,0,0,Math.PI*2);g.stroke();g.font='bold 9px sans-serif';g.textAlign='center';g.fillStyle='#fff0c1';g.fillText(String(i+1),p.x,p.y+14);}
      if (h.alive && h.st) starTag(g, p.x, p.y - 76, h.st);
      if (h.alive) { var cdk = 1 - Math.max(0, h.cd) / h.cdMax; g.fillStyle = 'rgba(255,220,120,0.9)'; g.fillRect(p.x - 13, p.y - 63, 26 * cdk, 1.6); }
    });
    if (!reduce && (b.sureT > 0 || b.liftT > 0 || b.tideT > 0 || b.growT > 0)) b.H.forEach(function (h, i) {
      if (!h.alive) return; var q = heroPos(i), w = clock * 3 + i * 1.7;
      if (b.sureT > 0) { g.globalAlpha = 0.5 + Math.sin(w * 2) * 0.4; circle(g, q.x - 12 + Math.sin(w) * 4, q.y - 30 + Math.cos(w) * 6, 1.6, '#fff6a0'); g.globalAlpha = 1; }
      if (b.liftT > 0) { g.strokeStyle = 'rgba(220,240,255,0.5)'; g.lineWidth = 1; var lx = q.x - 18 + ((clock * 40 + i * 13) % 30); g.beginPath(); g.moveTo(lx, q.y - 10); g.lineTo(lx + 8, q.y - 10); g.stroke(); }
      if (b.growT > 0) { g.fillStyle = 'rgba(120,200,110,0.7)'; g.beginPath(); g.ellipse(q.x + Math.sin(w) * 8, q.y - 4 - ((clock * 10 + i * 5) % 14), 2, 3.5, w, 0, Math.PI * 2); g.fill(); }
      if (b.tideT > 0 && i === 0) { g.globalAlpha = 0.6; circle(g, 240 + Math.sin(w) * 30, GY - 40 - ((clock * 15) % 30), 2.2, '#ffd54a'); g.globalAlpha = 1; }
    });
    if (b.songT > 0 && !reduce) { for (var n = 0; n < 3; n++) { var nx = 40 + ((clock * 30 + n * 40) % 120), ny = GY - 70 - Math.sin(clock * 3 + n) * 6; g.fillStyle = 'rgba(255,220,120,0.8)'; g.font = '12px sans-serif'; g.fillText('♪', nx, ny); } }
    // foes
    b.F.forEach(function (f, i) {
      var a = anim.f[i] || (anim.f[i] = {}), p = foeXY(b, f), dx = 0, al = p.a == null ? 1 : p.a;
      if (!f.alive) { a.die = (a.die || 0) + dt; al = Math.max(0, 1 - a.die / 0.5); if (al <= 0) return; }
      if (a.lunge > 0) a.lunge -= dt;
      if (a.strike) { var fs = a.strike; fs.t += dt; if (!reduce) dx = strikePose(fs.t, fs.duration, fs.contact, -1).x;
        if (fs.t >= fs.duration) a.strike = null; }
      if (a.hitWait > 0) a.hitWait -= dt;
      var sq = 0, dyF = 0;
      if (a.kb > 0) { var kq = a.kb / 0.28; dx += Math.sin(kq * Math.PI) * 7; sq = reduce ? 0 : kq; a.kb -= dt; }
      if (f.boss && intro && intro.t < 0.7 && !reduce) { var iq = intro.t / 0.7; dyF = -(1 - iq * iq) * 140; al = Math.min(al, 0.3 + iq); }
      if (f.boss && intro && !intro.landed && intro.t >= 0.7) { intro.landed = true; addFx({ k: 'ring', x: p.x, y: p.y - 6, t: 0, dur: 0.7, c: 'rgba(230,210,180,', flat: 1, s: 2.2 }); for (var dj = 0; dj < 8; dj++) addFx({ k: 'puff', x: p.x, y: p.y - 4, a: Math.PI + dj / 7 * Math.PI, r: 1.6, t: 0, dur: 0.6 }); }
      if(f.alive){g.fillStyle=f.slot%2?'rgba(255,200,114,.20)':'rgba(7,14,29,.45)';g.beginPath();g.ellipse(p.x,p.y+3,f.boss?35:18,4.5,0,0,Math.PI*2);g.fill();}
      drawFoe(g, f, p.x + dx, p.y + dyF + (f.alive ? 0 : a.die * 10), al, false, sq);
      if(f.alive) actorAreas.push({x:p.x+dx-(f.boss?43:25),y:p.y+(dyF||0)-(f.boss?105:64),w:f.boss?86:50,h:f.boss?116:76});
      if (a.flash > 0) { if(!reduce){g.strokeStyle='rgba(255,238,186,'+Math.min(.8,a.flash/.12)+')';g.lineWidth=1.8;g.beginPath();g.arc(p.x+dx-8,p.y-22,7,-.9,.9);g.stroke();} a.flash-=dt; }
      if (f.alive && f.exposeT > 0) { g.strokeStyle = '#b9e8ff'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y - 18 * (f.boss ? 1.9 : 1), f.boss ? 34 : 21, 0, Math.PI * 2); g.stroke(); }
      if (f.alive && f.markT > 0) { g.fillStyle = 'rgba(255,140,200,' + (0.18 + (reduce ? 0 : Math.sin(clock * 4) * 0.08)) + ')'; circle(g, p.x, p.y - 18 * (f.boss ? 1.9 : 1), f.boss ? 30 : 17, null); }
      if (f.alive && f.stunT > 0) { g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8f0ff'; g.fillText('z z', p.x + (reduce ? 0 : Math.sin(clock * 3) * 3), p.y - (f.boss ? 92 : 58)); }
      if (f.alive && al > 0.6 && !f.boss) hpBar(g, p.x, p.y - 52, 26, f.hp, f.max, '#e88a6a');
    });
    // chest
    if (chest && (b.phase === 'chest' || chest.t < 1.4)) {
      chest.t += dt; var k = Math.min(1, chest.t / 0.4), cxp = 235, cyp = GY - 4;
      g.save(); g.globalAlpha = Math.min(1, k * 1.5); roundRect(g, cxp - 13, cyp - 16 * k, 26, 16 * k, 3, '#b0743a'); roundRect(g, cxp - 14, cyp - 16 * k - 7, 28, 8, 3, '#c98a3a'); g.fillStyle = '#ffd54a'; g.fillRect(cxp - 2, cyp - 16 * k - 2, 4, 5); g.restore();
      if (chest.loot && chest.loot.length && chest.t > 0.4) chest.loot.forEach(function (it, j) { g.globalAlpha = Math.min(1, (chest.t - 0.4) * 3); star(g, cxp - 10 + j * 20, cyp - 34 - Math.min(10, (chest.t - 0.4) * 30), 6, D.RARITY[it.r].c); g.globalAlpha = 1; });
    } else if (chest && b.phase !== 'chest') chest = null;
    // effects
    labelAreas.length = 0;
    for (var j = fx.length - 1; j >= 0; j--) {
      var e = fx[j]; e.t += e.k === 'num' || e.k === 'impact' ? effectsDt : dt; var q = e.t / e.dur; if (q >= 1) { fx.splice(j, 1); continue; }
      if (e.k === 'num') continue;
      if (e.k === 'impact') { if (!reduce) drawImpact(g, e, q); }
      else if (e.k === 'arrow') { var ax = e.x + (e.x2 - e.x) * q, ay = e.y + (e.y2 - e.y) * q - Math.sin(q * Math.PI) * 8; g.strokeStyle = '#f7ecd4'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax - 7, ay); g.lineTo(ax + 2, ay); g.stroke(); }
      else if (e.k === 'spark') { g.globalAlpha = 1 - q; star(g, e.x, e.y, 5 + q * 6, '#ffcf7a'); g.globalAlpha = 1; }
      else if (e.k === 'ring') { var rs = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2.5; g.beginPath(); if (e.flat) g.ellipse(e.x, e.y + 14, (10 + q * 16) * rs, (3 + q * 5) * rs, 0, 0, Math.PI * 2); else g.arc(e.x, e.y, (8 + q * 16) * rs, 0, Math.PI * 2); g.stroke(); }
      else if (e.k === 'dome') { var ds = e.s || 1; g.fillStyle = e.c + (1 - q) * 0.22 + ')'; g.strokeStyle = e.c + (1 - q) * 0.8 + ')'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, (18 + q * 10) * ds, 0, Math.PI * 2); g.fill(); g.stroke(); }
      else if (e.k === 'rise') { g.globalAlpha = 1 - q; g.font = 'bold ' + Math.round(12 * (e.s || 1)) + 'px sans-serif'; g.textAlign = 'center'; g.fillStyle = e.c + '1)'; g.fillText(e.text, e.x + Math.sin(q * 6) * 3, e.y - 10 - q * 20); g.globalAlpha = 1; }
      else if (e.k === 'burst') { var bs = (e.s || 1) * (10 + q * 18); g.strokeStyle = e.c + (1 - q) + ')'; g.lineWidth = 2.5; g.beginPath(); for (var bi = 0; bi < 8; bi++) { var ba = bi * Math.PI / 4; g.moveTo(e.x + Math.cos(ba) * bs * 0.4, e.y + Math.sin(ba) * bs * 0.4); g.lineTo(e.x + Math.cos(ba) * bs, e.y + Math.sin(ba) * bs); } g.stroke(); }
      else if (e.k === 'fall') { var fy = e.y - (1 - q) * 46; g.globalAlpha = Math.min(1, (1 - q) * 3); if (e.star) star(g, e.x + (1 - q) * 14, fy, 5 * (e.s || 1), '#ffe08a'); else { g.strokeStyle = e.c + '1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x + (1 - q) * 10, fy - 8); g.lineTo(e.x + (1 - q) * 10 - 3, fy); g.stroke(); } g.globalAlpha = 1; }
      else if (e.k === 'wave') { var ws = e.s || 1; g.strokeStyle = e.c + (1 - q) * 0.9 + ')'; g.lineWidth = 2.5; g.beginPath(); for (var wi = -14; wi <= 14; wi += 2) { var wx = e.x + wi * ws, wy = e.y + 10 - q * 8 + Math.sin(wi * 0.5 + q * 6) * 3; if (wi === -14) g.moveTo(wx, wy); else g.lineTo(wx, wy); } g.stroke(); }
      else if (e.k === 'glow') { g.fillStyle = e.c + (1 - q) * 0.35 + ')'; circle(g, e.x, e.y, 16, null); }
      else if (e.k === 'slash') { if (q < 0) continue; var sr = 16 * (e.s || 1); g.strokeStyle = e.c; g.globalAlpha = 1 - q; g.lineWidth = 3.5 * (1 - q) + 1; g.beginPath(); g.arc(e.x - 6, e.y + 4, sr, -1.6 + q * 1.2, -0.2 + q * 1.2); g.stroke(); g.globalAlpha = 1; }
      else if (e.k === 'claw') { g.strokeStyle = 'rgba(255,120,110,' + (1 - q) + ')'; g.lineWidth = 2; for (var cl = -1; cl <= 1; cl++) { g.beginPath(); g.moveTo(e.x + 6 + cl * 4, e.y - 8); g.lineTo(e.x - 4 + cl * 4, e.y + 6); g.stroke(); } }
      else if (e.k === 'orb') { var ox = e.x + (e.x2 - e.x) * q, oy = e.y + (e.y2 - e.y) * q - Math.sin(q * Math.PI) * 12; var oc = e.heal ? '#9cf0a8' : '#ffcf7a'; g.globalAlpha = 0.35; circle(g, ox - (e.x2 - e.x) * 0.06, oy - (e.y2 - e.y) * 0.06, 3, oc); g.globalAlpha = 1; circle(g, ox, oy, 4, oc); circle(g, ox, oy, 1.8, '#ffffff'); if (q > 0.9 && !e.done) { e.done = 1; addFx({ k: e.heal ? 'glow' : 'spark', x: e.x2, y: e.y2, t: 0, dur: 0.35, c: 'rgba(160,255,180,' }); } }
      else if (e.k === 'puff') { var pr = (6 + q * 16) * (e.r || 1); g.globalAlpha = (1 - q) * 0.7; circle(g, e.x + Math.cos(e.a) * pr, e.y + Math.sin(e.a) * pr * 0.6, (3.5 - q * 2) * (e.r || 1), '#f4ece0'); g.globalAlpha = 1; }
      else if (e.k === 'dust') { g.globalAlpha = (1 - q) * 0.5; circle(g, e.x - q * 6, e.y - 2 - q * 4, 2 + q * 2, '#e8dcc8'); g.globalAlpha = 1; }
      else if (e.k === 'coinFly') { if (q < 0) continue; var cq = ease(q), fx0 = e.x + (24 - e.x) * cq, fy0 = e.y + (14 - e.y) * cq - Math.sin(q * Math.PI) * 30; g.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1; circle(g, fx0, fy0, 3.6, '#ffd54a'); circle(g, fx0 - 1, fy0 - 1, 1.4, '#fff4c0'); g.globalAlpha = 1; }
      else if (e.k === 'coin') { g.globalAlpha = 1 - q; circle(g, e.x, e.y - q * 22, 4, '#ffd54a'); circle(g, e.x - 1, e.y - q * 22 - 1, 1.6, '#fff4c0'); g.globalAlpha = 1; }
      else if (e.k === 'label') drawFloatLabel(g, e, q);
    }
    damageNumbers(g, b);
    overlays(g, b, dt);
    if (banner) {
      banner.t += dt; var bq = banner.t / banner.dur;
      if (bq >= 1) banner = null;
      else { g.globalAlpha = Math.min(1, (1 - bq) * 3, bq * 6); roundRect(g, 80, 18, 200, 28, 14, 'rgba(30,26,40,0.6)'); g.fillStyle = '#fff4d8'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(banner.text, 180, 37); g.globalAlpha = 1; }
    }
    g.restore();
  }
  // over the scene: wave pips, the boss's own health bar, the boss's arrival, and a skill banner
  function overlays(g, b, dt) {
    if (b.waves > 1) for (var w = 0; w < b.waves; w++) { var px = W - 14 - (b.waves - 1 - w) * 11; g.fillStyle = w < b.wave ? 'rgba(255,220,140,0.95)' : w === b.wave ? '#ffffff' : 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(px, 10, w === b.wave ? 3.6 : 3, 0, Math.PI * 2); g.fill(); }
    var boss = null; b.F.forEach(function (f) { if (f.boss && f.alive) boss = f; });
    if (intro) {
      intro.t += dt; var iq = intro.t / intro.dur;
      if (iq >= 1) intro = null;
      else {
        var dim = Math.min(1, intro.t / 0.25, (1 - iq) * 3) * 0.32; g.fillStyle = 'rgba(16,10,24,' + dim + ')'; g.fillRect(0, -TOP, W, H);
        var sl = reduce ? 0 : Math.max(0, 1 - intro.t / 0.35) * 160, al = Math.min(1, (1 - iq) * 4);
        g.globalAlpha = al; roundRect(g, 96 + sl, 58, 168, 34, 10, 'rgba(120,34,40,0.88)'); roundRect(g, 96 + sl, 58, 168, 4, 2, '#ffd54a');
        g.textAlign = 'center'; g.fillStyle = '#ffd9a0'; g.font = 'bold 10px sans-serif'; g.fillText(L.t('r.boss'), 180 + sl, 72); g.fillStyle = '#fff4e0'; g.font = 'bold 14px sans-serif'; g.fillText(intro.name, 180 + sl, 87); g.globalAlpha = 1;
      }
    }
    if (boss) {
      var bw = 200, bx = (W - bw) / 2, by = 18, k = Math.max(0, boss.hp / boss.max);
      roundRect(g, bx - 2, by - 2, bw + 4, 11, 5, 'rgba(30,18,24,0.7)'); if (k > 0) roundRect(g, bx, by, Math.max(3, bw * k), 7, 4, '#e0645a'); roundRect(g, bx, by, Math.max(3, bw * k), 2.5, 2, 'rgba(255,255,255,0.35)');
      g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(30,18,12,0.8)'; var bn = L.nm(D.MOBS[boss.mob]); g.strokeText(bn, W / 2, by + 19); g.fillStyle = '#ffe9c8'; g.fillText(bn, W / 2, by + 19);
    }
    if (cutin) {
      cutin.t += dt; var cq = cutin.t / cutin.dur;
      if (cq >= 1) cutin = null;
      else {
        var cy0 = boss ? 44 : 22, sx = reduce ? 0 : cq < 0.18 ? (1 - cq / 0.18) * -220 : cq > 0.82 ? (cq - 0.82) / 0.18 * 220 : 0;
        g.save(); g.globalAlpha = reduce ? Math.min(1, (1 - cq) * 4) : 1; g.translate(sx, 0);
        g.fillStyle = rgbaOf(cutin.c) + '0.85)'; g.beginPath(); g.moveTo(0, cy0); g.lineTo(170, cy0); g.lineTo(156, cy0 + 26); g.lineTo(0, cy0 + 26); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, cy0, 170, 2);
        g.save(); g.beginPath(); g.rect(0, cy0, 44, 26); g.clip(); drawHero(g, cutin.h || { id: cutin.id, role: root.IA.HERO[cutin.id].role, lv: 1 }, 24, cy0 + 56, 1, 1.1); g.restore();
        g.font = 'bold 13px sans-serif'; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = shade(cutin.c, -0.55); g.strokeText(cutin.text, 48, cy0 + 18); g.fillStyle = '#fff6dc'; g.fillText(cutin.text, 48, cy0 + 18);
        g.restore();
      }
    }
  }
  // the season's region: a soft tint and slow drifting petals, sun motes, leaves or snow (none when motion is reduced)
  var sfx = [], lookKind = null;
  function setSeasonLook(kind) { lookKind = D.SEASONS && D.SEASONS[kind] ? kind : null; }
  function seasonLayer(g, se, dt) {
    var kind = lookKind || se.kind, def = D.SEASONS[kind]; if (!def) return;
    g.fillStyle = def.tint; g.fillRect(0, -TOP, W, GY + TOP);
    if (reduce) return;
    if (sfx.length < 18 && Math.random() < dt * 5) sfx.push({ x: Math.random() * W, y: -6 - TOP, t: 0, v: 14 + Math.random() * 14, w: Math.random() * 6 });
    for (var i = sfx.length - 1; i >= 0; i--) {
      var p = sfx[i]; p.t += dt; p.y += p.v * dt; var px = p.x + Math.sin(p.t * 1.6 + p.w) * 10;
      if (p.y > GY + 6) { sfx.splice(i, 1); continue; }
      if (def.fx === 'snow') circle(g, px, p.y, 1.8, 'rgba(255,255,255,0.85)');
      else if (def.fx === 'petal') { g.fillStyle = 'rgba(255,180,205,0.85)'; g.beginPath(); g.ellipse(px, p.y, 2.6, 1.4, p.t * 2, 0, Math.PI * 2); g.fill(); }
      else if (def.fx === 'leaf') { g.fillStyle = 'rgba(226,120,50,0.85)'; g.beginPath(); g.ellipse(px, p.y, 3, 1.6, p.t * 3, 0, Math.PI * 2); g.fill(); }
      else { g.globalAlpha = 0.5 + 0.4 * Math.sin(p.t * 4); circle(g, px, p.y * 0.6, 1.4, '#fff3b0'); g.globalAlpha = 1; }
    }
  }
  // the title screen: the party sits around a big campfire under the night sky, sparks drifting up
  var tcv = null, tcx = null, tstill = null, tspark = [], tclock = 0;
  function shape(g, ink, pts) {
    g.fillStyle = ink; g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fill();
  }
  function pine(g, x, y, h, ink) {
    g.fillStyle = ink; g.fillRect(x - h * .035, y - h * .64, h * .07, h * .64);
    for (var i = 0; i < 3; i++) {
      var a = y - h + h * .19 * i, w = h * (.145 + .059 * i);
      shape(g, ink, [x, a, x - w, a + h * .43, x - w * .4, a + h * .38,
        x, a + h * .45, x + w * .42, a + h * .39, x + w, a + h * .44]);
    }
  }
  function titleStage(g) {
    var r = mulberry(71), sky = g.createLinearGradient(0, 0, 0, 161);
    sky.addColorStop(0, '#111b30'); sky.addColorStop(.62, '#335562'); sky.addColorStop(1, '#af8675');
    g.fillStyle = sky; g.fillRect(0, 0, 320, 200);
    var moon = g.createRadialGradient(221, 49, 4, 221, 49, 69);
    moon.addColorStop(0, 'rgba(255,235,186,.32)'); moon.addColorStop(1, 'rgba(255,235,186,0)');
    g.fillStyle = moon; g.fillRect(148, 0, 145, 124);
    for (var i = 0; i < 48; i++) {
      var x = 14 + r() * 292, y = 6 + r() * 88, a = .18 + r() * .49, size = .38 + r() * .60;
      circle(g, x, y, size, 'rgba(252,240,205,' + a + ')');
    }
    circle(g, 221, 49, 19, '#fae6ab'); circle(g, 229, 43, 18, '#324b5c');
    shape(g, '#637680', [0,105,39,70,55,83,100,54,135,86,154,94,182,77,194,85,226,82,259,70,284,80,320,52,320,151,0,151]);
    shape(g, '#526b77', [0,105,39,70,47,91,55,83,100,54,98,78,135,86,154,94,189,92,226,82,215,112,275,89,320,52,320,146,0,146]);
    var haze = g.createLinearGradient(0, 92, 0, 142);
    haze.addColorStop(0,'rgba(232,192,153,0)'); haze.addColorStop(.65,'rgba(232,192,153,.30)'); haze.addColorStop(1,'rgba(232,192,153,0)');
    g.fillStyle = haze; g.fillRect(0, 91, 320, 54);
    for (i = 0; i < 29; i++) pine(g, i * 11 + r() * 6, 143 + r() * 7, 17 + r() * 30,'#3a555d');
    shape(g, '#263c46', [0,132,34,126,68,134,95,131,132,141,161,134,193,138,217,130,254,135,287,119,320,124,320,200,0,200]);
    for (i = 0; i < 25; i++) pine(g, i * 14, 153 + 5 * Math.sin(i * .4), 17 + r() * (i < 6 || i > 18 ? 42 : 19),'#213744');
    var earth = g.createLinearGradient(0, 137, 0, 200);
    earth.addColorStop(0,'#3b4a49'); earth.addColorStop(1,'#161f2b');
    g.fillStyle=earth; g.beginPath();g.moveTo(0,152);g.bezierCurveTo(69,141,126,143,160,147);g.bezierCurveTo(218,139,268,143,320,151);g.lineTo(320,200);g.lineTo(0,200);g.closePath();g.fill();
    shape(g, '#58504a', [137,153,182,153,204,164,257,200,63,200,99,178]);
    shape(g, '#68594f', [144,156,181,157,211,177,194,191,112,199,121,178]);
    for (i = 0; i < 110; i++) {
      x = r() * 320; y = 150 + r() * 50;
      g.fillStyle = i % 3 ? 'rgba(238,202,152,.13)' : 'rgba(16,26,28,.30)';
      g.fillRect(x, y, 1 + r() * 6, .65 + r() * .73);
    }
    // Lit canvas tent, tied ridge and rails. One warm pocket on each side frames the gathering.
    shape(g,'#242c34',[24,151,57,105,83,112,105,151]); shape(g,'#ad865f',[31,151,63,108,83,112,69,151]);
    shape(g,'#d1a674',[63,108,91,148,69,151]); shape(g,'#614d47',[57,117,67,149,42,151]);
    shape(g,'#f0bb78',[55,124,62,148,46,148]); shape(g,'#807168',[247,150,272,118,286,122,304,148]);
    shape(g,'#3f4b52',[265,150,272,118,286,122,304,148]); shape(g,'#a3785c',[272,124,282,148,267,149]);
    g.strokeStyle='#151f2b';g.lineWidth=.8;g.beginPath();g.moveTo(62,110);g.lineTo(15,157);g.moveTo(82,112);g.lineTo(110,155);g.moveTo(271,121);g.lineTo(238,154);g.stroke();
    var glow = g.createRadialGradient(159, 156, 4, 159, 156, 104);
    glow.addColorStop(0,'rgba(255,173,93,.62)');glow.addColorStop(.42,'rgba(246,162,87,.25)');glow.addColorStop(1,'rgba(232,153,78,0)');
    g.fillStyle=glow;g.fillRect(55,52,209,148);
    // A still foreground silhouette gives depth without camera movement or motion cost.
    pine(g, -6,181,121,'#152531');pine(g, 322,176,111,'#142432');
    shape(g,'#101d29',[0,178,12,174,20,182,33,179,47,189,73,200,0,200]);
    shape(g,'#101d29',[320,173,303,179,297,175,284,186,266,188,256,200,320,200]);
    for (i=0;i<11;i++) {
      var theta=i*Math.PI*2/11;
      g.beginPath();g.ellipse(160+Math.cos(theta)*18,169+Math.sin(theta)*6,3.8,2.3,theta,0,Math.PI*2);g.fillStyle=i%2?'#9b8a76':'#756658';g.fill();
    }
  }
  function title(canvas, dt, ids) {
    if (!canvas || !canvas.getContext) return;
    if (canvas !== tcv) {
      tcv = canvas; tcx = canvas.getContext('2d'); var dpr = Math.min(3, root.devicePixelRatio || 1);
      canvas.width = 320 * dpr; canvas.height = 200 * dpr; if (tcx) tcx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var layer = root.document.createElement('canvas'); layer.width = canvas.width; layer.height = canvas.height;
      var lg = layer.getContext && layer.getContext('2d'); tstill = null;
      if (lg) { lg.setTransform(dpr, 0, 0, dpr, 0, 0); titleStage(lg); tstill = layer; }
    }
    var g = tcx; if (!g) return; tclock += dt; clock += dt;
    if (tstill) g.drawImage(tstill, 0, 0, 320, 200);
    else { g.fillStyle = '#213744'; g.fillRect(0, 0, 320, 200); }
    var fl = reduce ? 0 : Math.sin(tclock * 8) * 2;
    g.fillStyle = '#6b4a2a'; g.save(); g.translate(160, 172); g.rotate(0.3); g.fillRect(-16, -3, 32, 6); g.rotate(-0.6); g.fillRect(-16, -3, 32, 6); g.restore();
    g.fillStyle = 'rgba(255,140,50,0.95)'; g.beginPath(); g.moveTo(146, 170); g.quadraticCurveTo(150, 140 - fl, 160, 128 - fl); g.quadraticCurveTo(170, 140 + fl, 174, 170); g.fill();
    g.fillStyle = 'rgba(255,230,140,0.95)'; g.beginPath(); g.moveTo(153, 170); g.quadraticCurveTo(156, 152, 160, 146 - fl * 0.5); g.quadraticCurveTo(165, 152, 167, 170); g.fill();
    if (reduce) tspark.length = 0;
    if (!reduce && tspark.length < 18 && Math.random() < dt * 6) tspark.push({ x: 160 + (Math.random() - 0.5) * 16, y: 140, t: 0, vx: (Math.random() - 0.5) * 10 });
    for (var j = tspark.length - 1; j >= 0; j--) { var sp = tspark[j]; sp.t += dt; if (sp.t > 1.6) { tspark.splice(j, 1); continue; } circle(g, sp.x + sp.vx * sp.t, sp.y - sp.t * 40, 1.4, 'rgba(255,210,120,' + (1 - sp.t / 1.6) + ')'); }
    var seats = [[115, 174], [203, 176], [90, 167], [229, 164], [135, 185]];
    (ids || []).slice(0, 5).forEach(function (id, k) {
      var H0 = root.IA.HERO[id]; if (!H0) return;
      var s = seats[k], bob = reduce ? 0 : Math.sin(tclock * 2.2 + k * 1.3) * 1.4;
      g.beginPath(); g.ellipse(s[0], s[1] + 1, 13, 3, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(20,23,25,.43)'; g.fill();
      g.save(); if (s[0] > 160) { g.translate(s[0] * 2, 0); g.scale(-1, 1); }
      drawHero(g, { id: id, role: H0.role, lv: 1 }, s[0], s[1] + bob, 1, 1.1);
      g.restore();
    });
  }
  function reset() { arrival = null; actorAreas = []; fx = []; visibleNumbers = []; labelAreas = []; sfx = []; anim = { h: {}, f: {} }; lastB = null; chest = null; banner = null; later = []; intro = null; cutin = null; enterT = 0; }

  root.IAR = { peek: function () { return { H: H, TOP: TOP, heroX: lastB && lastB.H ? lastB.H.map(function (h, i) { return heroPos(i).x; }) : [], arrival:arrival&&arrival.left>0?arrival.id:null, intro: !!intro, cutin: !!cutin, numbers: visibleNumbers.slice(), actors:actorAreas.slice(), labels: labelAreas.slice(), impacts: fx.filter(function (e) { return e.k === 'impact'; }).map(function (e) { return e.kind; }), kinds: fx.map(function (e) { return e.k; }), dash: Object.keys(anim.h).some(function (k) { return !!anim.h[k].dash; }) }; }, highlightHero:function(id){arrival={id:id,left:3};}, title: title, init: init, resize: resize, frame: frame, onEvents: onEvents, reset: reset, setReduce: setReduce, setSeasonLook: setSeasonLook, drawHero: drawHero, drawFoe: drawFoe, W: W, H: H };
})(this);
