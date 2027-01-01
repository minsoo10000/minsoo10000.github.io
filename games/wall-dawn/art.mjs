/* Every picture in the game, drawn by hand on canvas. Coordinates are fractions of one cell (s = cell size in px). */

// light comes from the upper left; each material is [top, face, edge]
export const TIERS = [
  ['#c59a62', '#93683c', '#4d3620'], // 1 wooden stakes
  ['#a8774a', '#754c2c', '#3f2816'], // 2 log wall
  ['#b9b6aa', '#858379', '#4a4944'], // 3 fieldstone
  ['#c9856a', '#95543f', '#532a1f'], // 4 brick
  ['#9aa7b4', '#667484', '#333c48'], // 5 iron
  ['#cdd9e4', '#8598ab', '#46576a'], // 6 steel
  ['#6d5f86', '#453859', '#1e1730'], // 7 obsidian
  ['#a9ecea', '#55b0bd', '#226574'], // 8 moonstone
  ['#ffe6a1', '#e0a844', '#8a5a14']  // 9 and above: dawn gold
];
export const tierOf = lv => Math.min(TIERS.length, lv) - 1;

const TAU = Math.PI * 2;
export function round(c, x, y, w, h, r, fill) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
}
const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); };
const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = fill; c.fill(); };
const poly = (c, pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); };
const line = (c, x1, y1, x2, y2, col, w) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
const shadow = (c, x, y, rx, ry) => oval(c, x, y, rx, ry, 'rgba(22,30,24,.28)');

// ---------------------------------------------------------------- ground
const LAND = {
  meadow: ['#7fa653', '#77a04d', '#6c9345', '#a9c96a'],
  river: ['#6f9f68', '#689762', '#5e8b59', '#9cc488'],
  canyon: ['#c09a66', '#b9925f', '#a98453', '#dcbc86'],
  snow: ['#dfe8ee', '#d8e2ea', '#c4d2de', '#ffffff'],
  ruins: ['#8c9070', '#848869', '#777a5e', '#b0b28f']
};
function hash(x, y, n = 0) { let h = (x * 374761393 + y * 668265263 + n * 974711) >>> 0; h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0; return (h >>> 8) / 16777216; }

/** The still part of a field. `at(col,row)` gives the ground kind there. */
export function drawGround(c, s, cols, rows, place, at) {
  const [a, b, dark, light] = LAND[place] || LAND.meadow;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    c.fillStyle = (x + y) % 2 ? a : b; c.fillRect(x * s, y * s, s + 1, s + 1);
    for (let i = 0; i < 3; i++) {
      const px = (x + hash(x, y, i)) * s, py = (y + hash(y, x, i + 9)) * s;
      if (i === 0) { line(c, px, py, px - s * .03, py - s * .09, dark, s * .03); line(c, px, py, px + s * .05, py - s * .08, dark, s * .03); }
      else disc(c, px, py, s * .018, light);
    }
  }
  const same = (x, y, k) => x < 0 || y < 0 || x >= cols || y >= rows || at(x, y) === k;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const k = at(x, y), X = x * s, Y = y * s;
    if (k === 2) { // water with a sandy shore
      const t = same(x, y - 1, 2), r = same(x + 1, y, 2), bt = same(x, y + 1, 2), l = same(x - 1, y, 2), pad = s * .1;
      round(c, X + (l ? -1 : pad * .3), Y + (t ? -1 : pad * .3), s + (l ? 1 : -pad * .3) + (r ? 1 : -pad * .3), s + (t ? 1 : -pad * .3) + (bt ? 1 : -pad * .3), s * .22, '#d8c590');
      round(c, X + (l ? -1 : pad), Y + (t ? -1 : pad), s + (l ? 1 : -pad) + (r ? 1 : -pad), s + (t ? 1 : -pad) + (bt ? 1 : -pad), s * .18, place === 'snow' ? '#86b9d6' : '#3f8fa8');
    }
    if (k === 1) { // boulders
      shadow(c, X + s * .54, Y + s * .74, s * .44, s * .2);
      const j = n => (hash(x, y, n) - .5) * s * .14;
      poly(c, [[X + s * .1, Y + s * .68], [X + s * .2 + j(1), Y + s * .3 + j(2)], [X + s * .52, Y + s * .14 + j(3)], [X + s * .82 + j(4), Y + s * .34], [X + s * .92, Y + s * .7], [X + s * .5, Y + s * .84]], place === 'snow' ? '#8d9aa8' : '#7d7b72');
      poly(c, [[X + s * .2 + j(1), Y + s * .3 + j(2)], [X + s * .52, Y + s * .14 + j(3)], [X + s * .82 + j(4), Y + s * .34], [X + s * .5, Y + s * .46]], place === 'snow' ? '#f2f6fa' : '#a5a397');
    }
    if (k === 3) {
      shadow(c, X + s * .56, Y + s * .8, s * .36, s * .16);
      line(c, X + s * .5, Y + s * .78, X + s * .5, Y + s * .6, '#6b4a2c', s * .1);
      const leaf = place === 'snow' ? ['#3e6b62', '#4d8174', '#eef5f8'] : place === 'canyon' ? ['#5d7a3a', '#718f46', '#93ad5a'] : ['#2f6138', '#3d7a43', '#5a9a4e'];
      for (let i = 0; i < 3; i++) poly(c, [[X + s * (.14 + i * .07), Y + s * (.66 - i * .19)], [X + s * .5, Y + s * (.22 - i * .16)], [X + s * (.86 - i * .07), Y + s * (.66 - i * .19)]], leaf[i]);
    }
    if (k === 4) { // a vein of gold in the ground
      oval(c, X + s * .5, Y + s * .54, s * .38, s * .3, 'rgba(70,52,28,.35)');
      for (const [dx, dy, r] of [[.34, .48, .11], [.6, .4, .09], [.56, .66, .12], [.72, .56, .06]]) {
        poly(c, [[X + s * (dx - r), Y + s * dy], [X + s * dx, Y + s * (dy - r)], [X + s * (dx + r), Y + s * dy], [X + s * dx, Y + s * (dy + r * .8)]], '#e9b63e');
        poly(c, [[X + s * (dx - r), Y + s * dy], [X + s * dx, Y + s * (dy - r)], [X + s * dx, Y + s * dy]], '#ffe08a');
      }
    }
  }
}

// ---------------------------------------------------------------- walls
const post = (c, s, x, y, tier) => {
  const [top, face, edge] = TIERS[tier];
  if (tier < 2) { // sharpened timber
    for (const [dx, dy] of [[-.2, -.04], [.2, -.02], [0, .06]]) {
      const X = x + dx * s, Y = y + dy * s, w = s * (tier ? .2 : .16), h = s * (tier ? .5 : .46);
      round(c, X - w / 2, Y - h * .62, w, h, w * .3, face);
      c.fillStyle = top; c.fillRect(X - w / 2 + w * .14, Y - h * .6, w * .26, h * .9);
      poly(c, [[X - w / 2, Y - h * .58], [X, Y - h * .92], [X + w / 2, Y - h * .58]], tier ? top : '#e0bb82');
      line(c, X - w / 2, Y - h * .1, X + w / 2, Y - h * .1, edge, s * .035);
    }
    return;
  }
  round(c, x - s * .34, y - s * .22, s * .68, s * .5, s * .08, edge);
  round(c, x - s * .31, y - s * .19, s * .62, s * .44, s * .06, face);
  round(c, x - s * .34, y - s * .44, s * .68, s * .42, s * .09, edge);
  round(c, x - s * .31, y - s * .42, s * .62, s * .36, s * .07, top);
  if (tier === 2) for (const [dx, dy, r] of [[-.14, -.28, .11], [.14, -.22, .12], [0, -.34, .07]]) disc(c, x + dx * s, y + dy * s, r * s, '#a19e93');
  if (tier === 3) { c.strokeStyle = face; c.lineWidth = s * .03; line(c, x - s * .3, y - s * .25, x + s * .3, y - s * .25, face, s * .035); line(c, x, y - s * .42, x, y - s * .25, face, s * .035); line(c, x - s * .15, y - s * .25, x - s * .15, y - s * .08, face, s * .035); line(c, x + s * .15, y - s * .25, x + s * .15, y - s * .08, face, s * .035); }
  if (tier >= 4) for (const dx of [-.2, .2]) for (const dy of [-.34, -.15]) disc(c, x + dx * s, y + dy * s, s * .036, edge);
  if (tier === 6) poly(c, [[x - s * .08, y - s * .24], [x, y - s * .4], [x + s * .08, y - s * .24], [x, y - s * .1]], '#b58cff');
  if (tier >= 7) { poly(c, [[x - s * .11, y - s * .24], [x, y - s * .44], [x + s * .11, y - s * .24], [x, y - s * .06]], tier === 7 ? '#e6ffff' : '#fff6d1'); }
  // merlons
  for (const dx of [-.34, .18]) { round(c, x + dx * s, y - s * .58, s * .16, s * .2, s * .03, edge); round(c, x + dx * s + s * .02, y - s * .57, s * .12, s * .15, s * .02, top); }
};
const arm = (c, s, x, y, tier, dx, dy) => {
  const [top, face, edge] = TIERS[tier], ex = x + dx * s * .5, ey = y + dy * s * .5;
  if (tier < 2) {
    line(c, x, y + s * .03, ex, ey + s * .03, edge, s * .2); line(c, x, y - s * .02, ex, ey - s * .02, face, s * .16);
    line(c, x, y - s * .22, ex, ey - s * .22, edge, s * .11); line(c, x, y - s * .23, ex, ey - s * .23, top, s * .06);
    return;
  }
  line(c, x, y + s * .04, ex, ey + s * .04, edge, s * .36); line(c, x, y, ex, ey, face, s * .3);
  line(c, x, y - s * .22, ex, ey - s * .22, edge, s * .32); line(c, x, y - s * .23, ex, ey - s * .23, top, s * .25);
  round(c, x + dx * s * .36 - s * .07, y + dy * s * .36 - s * .47, s * .14, s * .16, s * .02, top);
};
/** A stretch of wall centred on (x,y); `links` bits: 1 up, 2 right, 4 down, 8 left. */
export function drawWall(c, s, x, y, lv, links) {
  const t = tierOf(lv);
  shadow(c, x + s * .08, y + s * .26, s * .4, s * .16);
  if (links & 1) arm(c, s, x, y, t, 0, -1);
  if (links & 8) arm(c, s, x, y, t, -1, 0);
  if (links & 2) arm(c, s, x, y, t, 1, 0);
  post(c, s, x, y, t);
  if (links & 4) arm(c, s, x, y + s * .02, t, 0, 1);
  if (links & 4) post(c, s, x, y, t);
}
export function drawRubble(c, s, x, y, lv) {
  const [top, face, edge] = TIERS[tierOf(lv)];
  oval(c, x, y + s * .14, s * .36, s * .2, 'rgba(60,45,30,.35)');
  for (const [dx, dy, r, col] of [[-.18, .08, .13, face], [.14, .16, .15, edge], [.04, -.02, .1, top], [.22, -.06, .07, face], [-.05, .22, .08, top]])
    poly(c, [[x + (dx - r) * s, y + dy * s], [x + dx * s, y + (dy - r) * s], [x + (dx + r) * s, y + (dy - r * .2) * s], [x + (dx + r * .5) * s, y + (dy + r * .6) * s]], col);
}
export function drawCracks(c, s, x, y, ratio) {
  if (ratio > .66) return;
  const col = 'rgba(30,20,14,.75)', w = s * .035;
  line(c, x - s * .18, y - s * .34, x - s * .04, y - s * .2, col, w); line(c, x - s * .04, y - s * .2, x - s * .14, y - s * .02, col, w);
  if (ratio > .33) return;
  line(c, x + s * .2, y - s * .36, x + s * .08, y - s * .14, col, w); line(c, x + s * .08, y - s * .14, x + s * .2, y + s * .06, col, w); line(c, x - s * .04, y - s * .2, x + s * .08, y - s * .14, col, w);
}

// ---------------------------------------------------------------- towers, mine, keep
const plinth = (c, s, x, y, lv) => {
  shadow(c, x + s * .08, y + s * .28, s * .44, s * .18);
  const [top, face, edge] = TIERS[lv >= 6 ? 5 : lv >= 3 ? 2 : 1];
  poly(c, [[x - s * .34, y + s * .32], [x - s * .25, y - s * .18], [x + s * .25, y - s * .18], [x + s * .34, y + s * .32]], edge);
  poly(c, [[x - s * .28, y + s * .28], [x - s * .21, y - s * .16], [x + s * .21, y - s * .16], [x + s * .28, y + s * .28]], face);
  poly(c, [[x - s * .28, y + s * .28], [x - s * .21, y - s * .16], [x - s * .06, y - s * .16], [x - s * .08, y + s * .28]], top);
};
const pips = (c, s, x, y, lv) => {
  if (lv < 2) return;
  const n = Math.min(lv - 1, 5);
  for (let i = 0; i < n; i++) disc(c, x + (i - (n - 1) / 2) * s * .14, y + s * .37, s * .055, lv > 6 ? '#fff0b0' : '#f3c14f');
};
export function drawTower(c, s, x, y, kind, lv, br, now = 0) {
  plinth(c, s, x, y, lv);
  if (kind === 'arrow') {
    const roof = br === 'a' ? '#d86a45' : br === 'b' ? '#3d6aa8' : '#b0543a';
    round(c, x - s * .32, y - s * .36, s * .64, s * .22, s * .05, '#6f4a2c'); c.fillStyle = '#c99a62'; c.fillRect(x - s * .3, y - s * .36, s * .6, s * .06);
    line(c, x - s * .24, y - s * .36, x - s * .24, y - s * .56, '#6f4a2c', s * .06); line(c, x + s * .24, y - s * .36, x + s * .24, y - s * .56, '#6f4a2c', s * .06);
    if (br === 'b') { poly(c, [[x - s * .32, y - s * .54], [x, y - s * 1.04], [x + s * .32, y - s * .54]], roof); line(c, x - s * .36, y - s * .46, x + s * .36, y - s * .46, '#e8d7ad', s * .05); }
    else poly(c, [[x - s * .4, y - s * .52], [x, y - s * .88], [x + s * .4, y - s * .52]], roof);
    poly(c, [[x - s * .4, y - s * .52], [x, y - s * .88], [x, y - s * .52]], 'rgba(255,255,255,.18)');
    if (br === 'a') for (const dx of [-.13, 0, .13]) line(c, x + dx * s, y - s * .38, x + dx * s * 1.5, y - s * .5, '#f7ecd2', s * .035);
    else disc(c, x, y - s * .44, s * .08, '#f0caa0');
  } else if (kind === 'cannon') {
    oval(c, x, y - s * .22, s * .36, s * .22, '#55575c'); oval(c, x, y - s * .28, s * .32, s * .2, br === 'b' ? '#8a8f99' : '#74767d');
    const big = br === 'b' ? 1.25 : 1;
    line(c, x, y - s * .34, x + s * .3, y - s * .62, '#2b2d32', s * .28 * big); line(c, x - s * .03, y - s * .4, x + s * .22, y - s * .62, '#5a5e68', s * .08 * big);
    oval(c, x + s * .31, y - s * .63, s * .13 * big, s * .11 * big, '#1a1b1e');
    disc(c, x - s * .05, y - s * .3, s * .14 * big, br === 'a' ? '#c1552f' : '#3c3f45');
    if (br === 'a') { const f = Math.sin(now * .012 + x) * .03; poly(c, [[x + s * .24, y - s * .68], [x + s * (.34 + f), y - s * .92], [x + s * .42, y - s * .66]], '#ffae45'); }
  } else if (kind === 'frost') {
    oval(c, x, y - s * .2, s * .32, s * .16, '#5f7f8d');
    const bob = Math.sin(now * .003 + x + y) * s * .04, h = br === 'a' ? 1.15 : 1;
    const gem = br === 'b' ? ['#f0fbff', '#9fc8ff', '#5b7fd6'] : ['#eaffff', '#8fdce8', '#3f9fb8'];
    const Y = y - s * .52 + bob;
    poly(c, [[x - s * .19, Y], [x, Y - s * .38 * h], [x, Y + s * .26]], gem[1]); poly(c, [[x + s * .19, Y], [x, Y - s * .38 * h], [x, Y + s * .26]], gem[2]);
    poly(c, [[x - s * .08, Y - s * .05], [x, Y - s * .38 * h], [x + s * .04, Y - s * .02]], gem[0]);
    if (br === 'b') for (const d of [-1, 1]) poly(c, [[x + d * s * .24, Y + s * .14], [x + d * s * .36, Y - s * .2], [x + d * s * .14, Y + s * .04]], gem[1]);
    if (br === 'a') for (let i = 0; i < 4; i++) { const a = now * .002 + i * TAU / 4; disc(c, x + Math.cos(a) * s * .34, Y + Math.sin(a) * s * .16, s * .04, '#fff'); }
  }
  else if (kind === 'storm') {
    const gold = br === 'b';
    round(c, x - s * .22, y - s * .34, s * .44, s * .2, s * .05, '#4a4f63');
    line(c, x, y - s * .3, x, y - s * .78, '#c7ccda', s * .09);
    for (const h of [.46, .58, .7]) line(c, x - s * (.86 - h) * .55, y - s * h, x + s * (.86 - h) * .55, y - s * h, '#c98b46', s * .05);
    disc(c, x, y - s * .86, s * .13, gold ? '#ffe27a' : '#8fd6ff'); disc(c, x - s * .04, y - s * .9, s * .045, '#fff');
    const n = br === 'a' ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = now * .006 + i * TAU / n + x, r = s * (.2 + .04 * Math.sin(now * .02 + i));
      line(c, x + Math.cos(a) * s * .14, y - s * .86 + Math.sin(a) * s * .14, x + Math.cos(a + .35) * r * 1.5, y - s * .86 + Math.sin(a + .35) * r, gold ? '#fff0a8' : '#cdefff', s * .03);
    }
  }
  pips(c, s, x, y, lv);
}
/** The sign of a tower that has woken: a slow ring of light at its foot. */
export function drawAwake(c, s, x, y, now) {
  c.strokeStyle = 'rgba(255,224,120,.85)'; c.lineWidth = s * .04;
  c.beginPath(); c.ellipse(x, y + s * .3, s * .46, s * .18, 0, 0, TAU); c.stroke();
  for (let i = 0; i < 3; i++) { const a = now * .0018 + i * TAU / 3; disc(c, x + Math.cos(a) * s * .46, y + s * .3 + Math.sin(a) * s * .18, s * .05, '#fff6c9'); }
}
/** A tower the frost witch has stopped. */
export function drawIced(c, s, x, y) {
  c.globalAlpha = .62; round(c, x - s * .38, y - s * .7, s * .76, s * 1.04, s * .16, '#bfe6ff'); c.globalAlpha = 1;
  line(c, x - s * .2, y - s * .5, x + s * .04, y - s * .24, '#fff', s * .05); line(c, x + s * .18, y - s * .1, x + s * .04, y + s * .12, '#fff', s * .04);
}
export function drawMine(c, s, x, y, lv, now = 0) {
  shadow(c, x + s * .08, y + s * .28, s * .44, s * .18);
  poly(c, [[x - s * .42, y + s * .3], [x - s * .26, y - s * .24], [x + s * .04, y - s * .42], [x + s * .34, y - s * .18], [x + s * .42, y + s * .3]], '#8b745a');
  poly(c, [[x - s * .26, y - s * .24], [x + s * .04, y - s * .42], [x + s * .34, y - s * .18], [x + s * .02, y - s * .12]], '#ab9273');
  round(c, x - s * .2, y - s * .08, s * .34, s * .38, s * .12, '#2c2117');
  line(c, x - s * .23, y - s * .06, x + s * .17, y - s * .06, '#c99a62', s * .08); line(c, x - s * .2, y - s * .04, x - s * .2, y + s * .3, '#a87a48', s * .07); line(c, x + s * .14, y - s * .04, x + s * .14, y + s * .3, '#a87a48', s * .07);
  const gold = Math.min(3 + lv, 9);
  for (let i = 0; i < gold; i++) { const dx = .2 + (i % 3) * .09, dy = .26 - Math.floor(i / 3) * .09; disc(c, x + dx * s, y + dy * s, s * .065, '#d99a24'); disc(c, x + dx * s - s * .012, y + dy * s - s * .018, s * .036, '#ffe28a'); }
  if ((now + x * 37) % 1600 < 220) { const gx = x + s * .28, gy = y + s * .1; line(c, gx - s * .07, gy, gx + s * .07, gy, '#fff', s * .03); line(c, gx, gy - s * .07, gx, gy + s * .07, '#fff', s * .03); }
  pips(c, s, x, y, lv);
}
export function drawKeep(c, s, x, y, lv, now = 0) {
  shadow(c, x + s * .14, y + s * .36, s * .74, s * .26);
  round(c, x - s * .54, y - s * .3, s * 1.08, s * .74, s * .07, '#6a6358');
  round(c, x - s * .5, y - s * .3, s * 1.0, s * .68, s * .05, '#d8cdb2');
  c.fillStyle = '#bfb294'; c.fillRect(x + s * .18, y - s * .3, s * .32, s * .68);
  round(c, x - s * .14, y + s * .04, s * .28, s * .34, s * .12, '#5a3a24');
  for (const dx of [-.34, .34]) { round(c, x + dx * s - s * .08, y - s * .12, s * .16, s * .18, s * .06, '#ffcf70'); line(c, x + dx * s, y - s * .11, x + dx * s, y + s * .05, '#8a6030', s * .03); }
  poly(c, [[x - s * .64, y - s * .26], [x - s * .3, y - s * .78], [x + s * .3, y - s * .78], [x + s * .64, y - s * .26]], '#a8432f');
  poly(c, [[x - s * .64, y - s * .26], [x - s * .3, y - s * .78], [x, y - s * .78], [x - s * .1, y - s * .26]], '#c4553a');
  line(c, x - s * .64, y - s * .26, x + s * .64, y - s * .26, '#6e2a1e', s * .06);
  line(c, x, y - s * .76, x, y - s * 1.28, '#5a3a24', s * .06);
  const w = Math.sin(now * .005) * s * .06;
  poly(c, [[x + s * .02, y - s * 1.28], [x + s * .42, y - s * 1.2 + w], [x + s * .02, y - s * 1.04]], lv > 2 ? '#f3c14f' : '#3f7fb0');
  if (lv > 1) for (const dx of [-.54, .54]) { round(c, x + dx * s - s * .1, y - s * .56, s * .2, s * .5, s * .04, '#cfc3a6'); poly(c, [[x + dx * s - s * .16, y - s * .54], [x + dx * s, y - s * .82], [x + dx * s + s * .16, y - s * .54]], '#a8432f'); }
}
export function drawBuilder(c, s, x, y, now, busy, moving) {
  const hop = moving ? Math.abs(Math.sin(now * .018)) * s * .09 : 0, Y = y - hop;
  shadow(c, x, y + s * .2, s * .2, s * .09);
  line(c, x - s * .08, Y + s * .05, x - s * .1, Y + s * .19, '#3c3328', s * .08); line(c, x + s * .08, Y + s * .05, x + s * .1, Y + s * .19, '#3c3328', s * .08);
  round(c, x - s * .16, Y - s * .2, s * .32, s * .3, s * .12, '#3f7fb0');
  disc(c, x, Y - s * .29, s * .14, '#f1c9a0'); disc(c, x - s * .05, Y - s * .29, s * .02, '#33261b'); disc(c, x + s * .05, Y - s * .29, s * .02, '#33261b');
  oval(c, x, Y - s * .38, s * .19, s * .08, '#e9a93a'); oval(c, x, Y - s * .42, s * .11, s * .08, '#f6c35a');
  const a = busy ? -1.1 + Math.abs(Math.sin(now * .014)) * 1.6 : -.4, hx = x + s * .14, hy = Y - s * .08, tx = hx + Math.cos(a) * s * .24, ty = hy + Math.sin(a) * s * .24;
  line(c, hx, hy, tx, ty, '#7a5232', s * .055); line(c, tx - Math.sin(a) * s * .08, ty + Math.cos(a) * s * .08, tx + Math.sin(a) * s * .08, ty - Math.cos(a) * s * .08, '#b9c2cc', s * .1);
}

// ---------------------------------------------------------------- creatures of the night
const eyes = (c, s, x, y, gap, r, col = '#ffe15a') => { for (const d of [-1, 1]) { disc(c, x + d * gap * s, y, r * s, col); disc(c, x + d * gap * s, y, r * s * .4, '#5a1c10'); } };
export function drawEnemy(c, s, e, x, y, now) {
  // slowed ones stand in frost; their own colours stay, so that each kind can still be told apart
  if (e.slow > 0) oval(c, x, y + s * .22, s * .36, s * .14, 'rgba(170,228,255,.55)');
  if (!e.elite) return creature(c, s, e, x, y, now);
  c.save(); c.translate(x, y); c.scale(1.28, 1.28); creature(c, s, e, 0, 0, now); c.restore();
  for (const d of [-1, 0, 1]) poly(c, [[x + d * s * .13 - s * .06, y - s * .66], [x + d * s * .13, y - s * (d ? .78 : .84)], [x + d * s * .13 + s * .06, y - s * .66]], '#ffd45c');
}
function creature(c, s, e, x, y, now) {
  const k = e.k, t = now * .008 + e.id, bob = Math.sin(t * 1.4) * s * .035;
  const body = (dark, lit) => [dark, lit];
  if (k === 'shade') {
    const [d, l] = body('#4b3a7a', '#7f68b8'); shadow(c, x, y + s * .22, s * .26, s * .1);
    c.beginPath(); c.moveTo(x - s * .25, y + s * .22); c.quadraticCurveTo(x - s * .3, y - s * .36 + bob, x, y - s * .38 + bob); c.quadraticCurveTo(x + s * .3, y - s * .36 + bob, x + s * .25, y + s * .22);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + s * (.19 - i * .125), y + s * (i % 2 ? .24 : .08), x + s * (.125 - i * .125), y + s * .2);
    c.fillStyle = d; c.fill(); oval(c, x - s * .08, y - s * .2 + bob, s * .09, s * .11, l); eyes(c, s, x, y - s * .12 + bob, .09, .048);
  } else if (k === 'wolf') {
    const [d, l] = body('#5d6270', '#8d93a3'), run = Math.sin(t * 2.6) * s * .07; shadow(c, x, y + s * .2, s * .3, s * .09);
    for (const [dx, p] of [[-.2, 1], [-.08, -1], [.1, 1], [.22, -1]]) line(c, x + dx * s, y + s * .04, x + dx * s + run * p, y + s * .2, d, s * .07);
    line(c, x - s * .24, y - s * .06, x - s * .4, y - s * .2 + run * .5, d, s * .08);
    oval(c, x, y - s * .04 + bob, s * .28, s * .16, l); disc(c, x + s * .22, y - s * .14 + bob, s * .15, l);
    for (const dx of [.14, .28]) poly(c, [[x + dx * s - s * .05, y - s * .24 + bob], [x + dx * s, y - s * .4 + bob], [x + dx * s + s * .05, y - s * .24 + bob]], d);
    eyes(c, s, x + s * .24, y - s * .15 + bob, .06, .035, '#ff8a4a');
  } else if (k === 'bat') {
    const [d, l] = body('#6b2d62', '#a4508f'), flap = Math.sin(t * 3.4) * s * .17, Y = y - s * .3 + bob;
    shadow(c, x, y + s * .22, s * .16, s * .07);
    for (const q of [-1, 1]) poly(c, [[x + q * s * .08, Y], [x + q * s * .42, Y - flap - s * .08], [x + q * s * .34, Y + s * .06], [x + q * s * .22, Y + s * .01], [x + q * s * .12, Y + s * .12]], d);
    disc(c, x, Y, s * .14, l); poly(c, [[x - s * .12, Y - s * .08], [x - s * .1, Y - s * .24], [x - s * .02, Y - s * .12]], l); poly(c, [[x + s * .12, Y - s * .08], [x + s * .1, Y - s * .24], [x + s * .02, Y - s * .12]], l);
    eyes(c, s, x, Y - s * .02, .055, .035);
  } else if (k === 'thrower') {
    const [d, l] = body('#4d7140', '#7fae62'); shadow(c, x, y + s * .22, s * .25, s * .1);
    round(c, x - s * .2, y - s * .18 + bob, s * .4, s * .4, s * .16, d); disc(c, x, y - s * .24 + bob, s * .17, l);
    for (const q of [-1, 1]) poly(c, [[x + q * s * .13, y - s * .3 + bob], [x + q * s * .34, y - s * .36 + bob], [x + q * s * .15, y - s * .18 + bob]], l);
    eyes(c, s, x, y - s * .25 + bob, .065, .035); disc(c, x + s * .26, y - s * .36 + bob + Math.sin(t) * s * .04, s * .12, '#9a968a');
  } else if (k === 'bomber') {
    shadow(c, x, y + s * .22, s * .25, s * .1);
    const pulse = 1 + Math.sin(t * 2) * .06;
    line(c, x - s * .1, y + s * .1, x - s * .12, y + s * .22, '#4a1c14', s * .08); line(c, x + s * .1, y + s * .1, x + s * .12, y + s * .22, '#4a1c14', s * .08);
    disc(c, x, y - s * .06 + bob, s * .25 * pulse, '#a8382a'); disc(c, x - s * .08, y - s * .14 + bob, s * .07, '#e0664c');
    eyes(c, s, x, y - s * .08 + bob, .085, .045, '#fff1a8');
    line(c, x, y - s * .3 + bob, x + s * .08, y - s * .42 + bob, '#d8c19a', s * .045); disc(c, x + s * .09, y - s * .44 + bob, s * (.05 + .025 * Math.abs(Math.sin(t * 5))), '#ffd24a');
  } else if (k === 'brute') {
    const [d, l] = body('#6f5540', '#a07c5a'); shadow(c, x, y + s * .26, s * .42, s * .15);
    for (const q of [-1, 1]) { round(c, x + q * s * .18 - s * .1, y + s * .06, s * .2, s * .22, s * .07, d); disc(c, x + q * s * .34, y - s * .02 + bob, s * .13, d); }
    oval(c, x, y - s * .12 + bob, s * .36, s * .33, l); disc(c, x, y - s * .32 + bob, s * .21, l);
    for (const q of [-1, 1]) disc(c, x + q * s * .17, y - s * .48 + bob, s * .08, d);
    oval(c, x, y - s * .25 + bob, s * .12, s * .09, '#c7a888'); disc(c, x, y - s * .27 + bob, s * .04, '#2a1c12'); eyes(c, s, x, y - s * .38 + bob, .09, .035);
  } else if (k === 'shield') {
    const [d, l] = body('#4a5566', '#7d8aa0'); shadow(c, x, y + s * .22, s * .27, s * .1);
    line(c, x - s * .09, y + s * .1, x - s * .11, y + s * .23, d, s * .09); line(c, x + s * .09, y + s * .1, x + s * .11, y + s * .23, d, s * .09);
    disc(c, x, y - s * .28 + bob, s * .16, l); eyes(c, s, x, y - s * .3 + bob, .06, .03);
    poly(c, [[x - s * .27, y - s * .18 + bob], [x + s * .27, y - s * .18 + bob], [x + s * .22, y + s * .08 + bob], [x, y + s * .22 + bob], [x - s * .22, y + s * .08 + bob]], '#c9ced8');
    poly(c, [[x - s * .2, y - s * .13 + bob], [x + s * .2, y - s * .13 + bob], [x + s * .16, y + s * .05 + bob], [x, y + s * .16 + bob], [x - s * .16, y + s * .05 + bob]], d);
    disc(c, x, y - s * .01 + bob, s * .06, '#ffd45c');
  } else if (k === 'splitter' || k === 'mite') {
    const small = k === 'mite' ? .6 : 1, [d, l] = body('#2f7d63', '#58b894'), w = 1 + Math.sin(t * 2) * .07;
    shadow(c, x, y + s * .2, s * .28 * small, s * .09 * small);
    oval(c, x, y + s * .02, s * .3 * small * w, s * .2 * small / w, d); oval(c, x, y - s * .06 * small, s * .24 * small * w, s * .2 * small / w, l);
    oval(c, x - s * .08 * small, y - s * .14 * small, s * .07 * small, s * .05 * small, '#c6f5e0'); eyes(c, s, x, y - s * .05 * small, .085 * small, .045 * small);
    if (k === 'splitter') for (const q of [-1, 1]) disc(c, x + q * s * .1, y + s * .08, s * .045, '#9fe8c9');
  } else if (k === 'mender') {
    const [d, l] = body('#d9d2bd', '#fff6dc'); shadow(c, x, y + s * .22, s * .24, s * .09);
    poly(c, [[x - s * .24, y + s * .22], [x, y - s * .3 + bob], [x + s * .24, y + s * .22]], d); disc(c, x, y - s * .24 + bob, s * .16, l); disc(c, x, y - s * .22 + bob, s * .1, '#3a3148'); eyes(c, s, x, y - s * .23 + bob, .04, .025, '#8dff9a');
    line(c, x + s * .28, y + s * .2, x + s * .28, y - s * .38 + bob, '#7a5232', s * .045); disc(c, x + s * .28, y - s * .42 + bob, s * .09, '#6fe08a');
    line(c, x + s * .28, y - s * .47 + bob, x + s * .28, y - s * .37 + bob, '#fff', s * .03); line(c, x + s * .23, y - s * .42 + bob, x + s * .33, y - s * .42 + bob, '#fff', s * .03);
  } else if (k === 'mole') {
    const [d, l] = body('#5b4334', '#8b6a52'); shadow(c, x, y + s * .22, s * .3, s * .1);
    oval(c, x, y - s * .06 + bob, s * .27, s * .27, l); oval(c, x, y + s * .06 + bob, s * .17, s * .12, '#c9a88a'); disc(c, x, y + s * .01 + bob, s * .06, '#e8877a'); eyes(c, s, x, y - s * .15 + bob, .09, .03);
    for (const q of [-1, 1]) { disc(c, x + q * s * .28, y + s * .1, s * .09, d); for (const n of [-1, 0, 1]) line(c, x + q * s * .3, y + s * .14, x + q * s * .33 + n * s * .05, y + s * .25, '#efe6d2', s * .03); }
  } else if (k === 'ram') {
    const [d, l] = body('#6b4a2c', '#9a7045'); shadow(c, x, y + s * .26, s * .46, s * .14);
    for (const dx of [-.26, .26]) { disc(c, x + dx * s, y + s * .17, s * .12, '#2b241c'); disc(c, x + dx * s, y + s * .17, s * .05, '#a8977c'); }
    round(c, x - s * .38, y - s * .14 + bob, s * .76, s * .3, s * .07, d);
    poly(c, [[x - s * .4, y - s * .14 + bob], [x, y - s * .46 + bob], [x + s * .4, y - s * .14 + bob]], l);
    oval(c, x, y + s * .04 + bob, s * .16, s * .15, '#9aa0aa'); disc(c, x, y + s * .04 + bob, s * .07, '#5f656f'); eyes(c, s, x, y - s * .24 + bob, .11, .035, '#ff8a4a');
  } else if (k === 'wraith') {
    const Y = y - s * .24 + bob * 2;
    shadow(c, x, y + s * .22, s * .18, s * .07);
    c.globalAlpha *= .82;
    c.beginPath(); c.moveTo(x - s * .22, Y + s * .3); c.quadraticCurveTo(x - s * .3, Y - s * .3, x, Y - s * .32); c.quadraticCurveTo(x + s * .3, Y - s * .3, x + s * .22, Y + s * .3);
    c.lineTo(x + s * .1, Y + s * .16); c.lineTo(x, Y + s * .34); c.lineTo(x - s * .1, Y + s * .16); c.closePath(); c.fillStyle = '#cfe9ec'; c.fill();
    c.globalAlpha /= .82; eyes(c, s, x, Y - s * .08, .085, .05, '#2ee6d6');
  } else if (k === 'queen') {
    const [d, l] = body('#33214a', '#5d3a80'), flap = Math.sin(t * 2.2) * s * .2, Y = y - s * .42 + bob;
    shadow(c, x, y + s * .34, s * .5, s * .16);
    for (const q of [-1, 1]) poly(c, [[x + q * s * .14, Y - s * .04], [x + q * s * .88, Y - flap - s * .26], [x + q * s * .7, Y + s * .04], [x + q * s * .52, Y - s * .02], [x + q * s * .36, Y + s * .2], [x + q * s * .14, Y + s * .18]], d);
    oval(c, x, Y + s * .08, s * .25, s * .3, l); disc(c, x, Y - s * .26, s * .19, l);
    poly(c, [[x - s * .07, Y - s * .22], [x, Y - s * .06], [x + s * .07, Y - s * .22]], '#ffb347');
    for (const dx of [-.14, 0, .14]) poly(c, [[x + dx * s - s * .06, Y - s * .42], [x + dx * s, Y - s * .6], [x + dx * s + s * .06, Y - s * .42]], '#ffd45c');
    eyes(c, s, x, Y - s * .3, .085, .045, '#ff6a4a');
  } else if (k === 'worm') {
    const [d, l] = body('#8a4a2f', '#c27746'); shadow(c, x, y + s * .3, s * .62, s * .18);
    for (let i = 4; i >= 0; i--) { const q = Math.sin(t * 1.4 - i * .9) * s * .1; disc(c, x + q, y + s * .22 - i * s * .15, s * (.33 - i * .018), i % 2 ? d : l); }
    const hx = x + Math.sin(t * 1.4 - 4.5) * s * .1, hy = y - s * .52;
    disc(c, hx, hy, s * .29, l); disc(c, hx, hy + s * .08, s * .14, '#3a140c');
    for (const q of [-1, 1]) { poly(c, [[hx + q * s * .2, hy + s * .02], [hx + q * s * .42, hy + s * .24], [hx + q * s * .1, hy + s * .2]], '#f0dfc0'); }
    eyes(c, s, hx, hy - s * .12, .11, .05);
  } else if (k === 'witch') {
    const [d, l] = body('#2f5f8a', '#6aa9d4'); shadow(c, x, y + s * .34, s * .46, s * .15);
    poly(c, [[x - s * .42, y + s * .32], [x - s * .12, y - s * .42 + bob], [x + s * .12, y - s * .42 + bob], [x + s * .42, y + s * .32]], d);
    disc(c, x, y - s * .5 + bob, s * .2, '#dff3ff'); eyes(c, s, x, y - s * .5 + bob, .075, .04, '#2a7bd0');
    poly(c, [[x - s * .36, y - s * .6 + bob], [x, y - s * 1.14 + bob], [x + s * .36, y - s * .6 + bob]], l);
    line(c, x - s * .36, y - s * .6 + bob, x + s * .36, y - s * .6 + bob, '#eaffff', s * .07);
    line(c, x + s * .48, y + s * .24, x + s * .48, y - s * .46 + bob, '#d9e6f0', s * .06);
    poly(c, [[x + s * .38, y - s * .56 + bob], [x + s * .48, y - s * .78 + bob], [x + s * .58, y - s * .56 + bob], [x + s * .48, y - s * .42 + bob]], '#bdf0ff');
  } else if (k === 'colossus') {
    const [d, l] = body('#5b4a3a', '#8d7358'); shadow(c, x, y + s * .38, s * .72, s * .24);
    for (const q of [-1, 1]) { round(c, x + q * s * .3 - s * .17, y + s * .02, s * .34, s * .38, s * .05, d); round(c, x + q * s * .6 - s * .18, y - s * .34 + bob, s * .36, s * .52, s * .08, '#8a8f99'); }
    round(c, x - s * .46, y - s * .62 + bob, s * .92, s * .72, s * .1, l);
    for (const dy of [-.46, -.2]) { line(c, x - s * .44, y + dy * s + bob, x + s * .44, y + dy * s + bob, '#9aa0aa', s * .08); for (const dx of [-.3, 0, .3]) disc(c, x + dx * s, y + dy * s + bob, s * .04, '#3a3f48'); }
    round(c, x - s * .2, y - s * .94 + bob, s * .4, s * .34, s * .06, '#8a8f99'); eyes(c, s, x, y - s * .78 + bob, .09, .045, '#ff8a4a');
  } else { // the stone giant and the night eater
    const dev = k === 'devourer', [d, l] = body(dev ? '#3a1f66' : '#5a5866', dev ? '#6a3fb0' : '#8d8a9c');
    shadow(c, x, y + s * .36, s * .66, s * .23);
    for (const q of [-1, 1]) { round(c, x + q * s * .26 - s * .15, y + s * .04, s * .3, s * .34, s * .09, d); disc(c, x + q * s * .56, y - s * .1 + bob, s * .2, d); line(c, x + q * s * .36, y - s * .34 + bob, x + q * s * .56, y - s * .1 + bob, d, s * .18); }
    oval(c, x, y - s * .22 + bob, s * .48, s * .45, l); disc(c, x, y - s * .6 + bob, s * .27, l);
    for (const q of [-1, 1]) poly(c, [[x + q * s * .14, y - s * .78 + bob], [x + q * s * .5, y - s * 1.08 + bob], [x + q * s * .28, y - s * .64 + bob]], dev ? '#ffb347' : '#d8d3c4');
    if (dev) { disc(c, x, y - s * .2 + bob, s * (.17 + Math.sin(t) * .02), '#ff9a3c'); disc(c, x, y - s * .2 + bob, s * .09, '#fff0b0'); }
    else for (const [dx, dy] of [[-.2, -.3], [.18, -.12], [.06, -.4]]) disc(c, x + dx * s, y + dy * s + bob, s * .08, d);
    eyes(c, s, x, y - s * .62 + bob, .11, .055, dev ? '#ff6a4a' : '#ffe15a');
  }
}
