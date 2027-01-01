/* The field on screen: which way round it lies, what moves on it and what glows. */
import { W, H, KEEP, CELLS, STAGES, KINDS, ENEMIES, idx, maxHp, keepMax, towerStats, openPath, awake } from './core.mjs';
import * as Art from './art.mjs';

/** A wide box shows the field turned on its side, so that cells stay large on landscape phones and computers. */
export function boardLayout(boxW, boxH) {
  const turned = boxW > boxH * 0.98, cols = turned ? H : W, rows = turned ? W : H;
  const cell = Math.max(1, Math.floor(Math.min(boxW / cols, boxH / rows)));
  return { turned, cols, rows, cell, width: cols * cell, height: rows * cell };
}
export const toScreen = (L, x, y) => L.turned ? [y, x] : [x, y];
export function cellAt(L, px, py) {
  const a = Math.floor(px / L.cell), b = Math.floor(py / L.cell);
  if (a < 0 || b < 0 || a >= L.cols || b >= L.rows) return null;
  const [x, y] = L.turned ? [b, a] : [a, b];
  return { x, y };
}
/** 0 top, 1 right, 2 bottom, 3 left as seen on screen. */
export const screenSide = (L, side) => L.turned ? [3, 2, 1, 0][side] : side;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ground = document.createElement('canvas'), gloom = document.createElement('canvas');
  let L = boardLayout(W, H), dpr = 1, groundKey = '', dark = 0, effects = [], shake = new Map(), pathAt = 0, path = null, before = '', sunAt = -1e9;

  function resize(boxW, boxH) {
    L = boardLayout(boxW, boxH); dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(L.width * dpr); canvas.height = Math.round(L.height * dpr);
    canvas.style.width = L.width + 'px'; canvas.style.height = L.height + 'px';
    groundKey = '';
    return L;
  }
  const center = (x, y) => { const [a, b] = toScreen(L, x, y); return [a * L.cell, b * L.cell]; };

  function paintGround(s) {
    const key = [s.seed, s.stage, L.cell, L.turned, dpr].join();
    if (key === groundKey) return;
    groundKey = key;
    ground.width = canvas.width; ground.height = canvas.height;
    const g = ground.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    Art.drawGround(g, L.cell, L.cols, L.rows, STAGES[s.stage].id, (a, b) => s.terrain[L.turned ? idx(b, a) : idx(a, b)]);
  }

  /** Turn the rules' one-off events into things that fly, flash and fade. */
  function take(s, now) {
    for (const e of s.shots) {
      if (e.t === 'arrow') effects.push({ ...e, at: now, life: e.long ? 200 : 140 });
      else if (e.t === 'ball') effects.push({ ...e, at: now, life: 460 });
      else if (e.t === 'rock') effects.push({ ...e, at: now, life: 300 });
      else if (e.t === 'frost') effects.push({ ...e, at: now, life: 420 });
      else if (e.t === 'zap') effects.push({ ...e, at: now, life: 170 });
      else if (e.t === 'bell') effects.push({ ...e, at: now, life: 900 });
      else if (e.t === 'heal') effects.push({ ...e, at: now, life: 600 });
      else if (e.t === 'dig') effects.push({ t: 'debris', x: e.x, y: e.y, at: now, life: 600 });
      else if (e.t === 'burst') effects.push({ t: 'boom', x: e.x, y: e.y, r: 1.2, fire: true, at: now, life: 380 });
      else if (e.t === 'die') {
        effects.push({ t: 'puff', x: e.x, y: e.y, at: now, life: 420, col: e.gain ? '#6a4f9a' : '#ffd98a' });
        if (e.gain) effects.push({ t: 'text', x: e.x, y: e.y - .4, text: '+' + e.gain, col: '#ffd45c', at: now, life: 700 });
      } else if (e.t === 'break') { effects.push({ t: 'debris', x: e.x, y: e.y, at: now, life: 700 }); shake.set(idx(Math.floor(e.x), Math.floor(e.y)), now); }
      else if (e.t === 'hit') { shake.set(idx(Math.floor(e.x), Math.floor(e.y)), now); effects.push({ t: 'chip', x: e.x + (e.fx - e.x) * .4, y: e.y + (e.fy - e.y) * .4, at: now, life: 220 }); }
      else if (e.t === 'keep') shake.set(idx(KEEP.x, KEEP.y), now);
    }
    s.shots.length = 0;
    if (effects.length > 260) effects.splice(0, effects.length - 260);
  }
  const burst = (x, y, col, now) => {
    effects.push({ t: 'ring', x: x + .5, y: y + .5, col, at: now, life: 520 });
    for (let i = 0; i < 10; i++) effects.push({ t: 'spark', x: x + .5, y: y + .4, a: i / 10 * Math.PI * 2, col, at: now, life: 600 });
  };
  const say = (x, y, text, col, now) => effects.push({ t: 'text', x: x + .5, y: y - .2, text, col, at: now, life: 1100, big: true });

  function effectsPaint(now) {
    const s = L.cell;
    effects = effects.filter(e => now - e.at < e.life);
    for (const e of effects) {
      const p = Math.max(0, (now - e.at) / e.life), [x, y] = center(e.x, e.y);
      if (e.t === 'arrow' || e.t === 'rock' || e.t === 'ball') {
        const [tx, ty] = center(e.tx, e.ty), from = y - (e.t === 'rock' ? s * .2 : s * .6);
        if (e.t === 'arrow') {
          const q = Math.min(1, p * 1.3), ax = x + (tx - x) * q, ay = from + (ty - s * .15 - from) * q, dx = tx - x, dy = ty - from, d = Math.hypot(dx, dy) || 1, len = s * (e.long ? .6 : .3);
          ctx.strokeStyle = e.long ? '#bfe0ff' : '#fff3cf'; ctx.lineWidth = s * (e.long ? .1 : .055); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax - dx / d * len, ay - dy / d * len); ctx.stroke();
        } else {
          const flight = e.t === 'ball' ? Math.min(1, p / .45) : p;
          if (flight < 1) {
            const ax = x + (tx - x) * flight, ay = from + (ty - from) * flight - Math.sin(flight * Math.PI) * s * .8;
            ctx.fillStyle = e.t === 'rock' ? '#9a968a' : '#26272b'; ctx.beginPath(); ctx.arc(ax, ay, s * .12, 0, 7); ctx.fill();
          } else if (e.t === 'ball') boom(tx, ty, e.r * s, (p - .45) / .55, e.fire);
        }
      } else if (e.t === 'zap') {
        const [tx, ty] = center(e.tx, e.ty), from = y - s * (e.tower ? .86 : .2), to = ty - s * .2;
        for (const [col, w] of [['rgba(130,200,255,.55)', .14], ['#f4fbff', .045]]) {
          ctx.strokeStyle = col; ctx.globalAlpha = 1 - p; ctx.lineWidth = s * w; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, from);
          for (let i = 1; i < 4; i++) { const q = i / 4, off = Math.sin(e.at * .37 + i * 2.6 + e.tx) * s * .16; ctx.lineTo(x + (tx - x) * q + off, from + (to - from) * q - off * .6); }
          ctx.lineTo(tx, to); ctx.stroke(); ctx.globalAlpha = 1;
        }
      } else if (e.t === 'bell') {
        for (const d of [0, .18]) { const q = Math.max(0, p - d); ctx.strokeStyle = `rgba(255,226,130,${.85 * (1 - p)})`; ctx.lineWidth = s * .22 * (1 - p) + 1; ctx.beginPath(); ctx.arc(x, y, s * 9 * q, 0, 7); ctx.stroke(); }
        ctx.fillStyle = `rgba(255,214,130,${.2 * (1 - p)})`; ctx.fillRect(0, 0, L.width, L.height);
      } else if (e.t === 'heal') {
        ctx.strokeStyle = `rgba(130,240,150,${.9 * (1 - p)})`; ctx.lineWidth = s * .07;
        ctx.beginPath(); ctx.ellipse(x, y, s * (.3 + p * 1.4), s * (.2 + p), 0, 0, 7); ctx.stroke();
      } else if (e.t === 'boom') boom(x, y, e.r * s, p, e.fire);
      else if (e.t === 'frost') {
        ctx.strokeStyle = `rgba(200,242,255,${.75 * (1 - p)})`; ctx.lineWidth = s * .1;
        ctx.beginPath(); ctx.arc(x, y, e.r * s * (.3 + .7 * p), 0, 7); ctx.stroke();
        ctx.fillStyle = `rgba(170,226,255,${.12 * (1 - p)})`; ctx.fill();
      } else if (e.t === 'puff') {
        ctx.globalAlpha = 1 - p; ctx.fillStyle = e.col;
        for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * .35 * p, y - s * .1 + Math.sin(a) * s * .25 * p - s * .2 * p, s * .13 * (1 - p * .5), 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else if (e.t === 'debris') {
        ctx.globalAlpha = 1 - p;
        for (let i = 0; i < 9; i++) { const a = i * .7, r = s * .7 * p; ctx.fillStyle = i % 2 ? '#8a6a48' : '#b9b0a0'; ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r * .6 - Math.sin(p * Math.PI) * s * .4, s * .11, s * .11); }
        ctx.globalAlpha = 1;
      } else if (e.t === 'chip') { ctx.fillStyle = `rgba(255,236,190,${1 - p})`; ctx.beginPath(); ctx.arc(x, y - s * .2, s * (.06 + .12 * p), 0, 7); ctx.fill(); }
      else if (e.t === 'ring') { ctx.strokeStyle = e.col; ctx.globalAlpha = 1 - p; ctx.lineWidth = s * .09 * (1 - p) + 1; ctx.beginPath(); ctx.ellipse(x, y, s * (.3 + p * .8), s * (.22 + p * .6), 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      else if (e.t === 'spark') { const r = s * (.2 + p * .7); ctx.globalAlpha = 1 - p; ctx.fillStyle = e.col; ctx.beginPath(); ctx.arc(x + Math.cos(e.a) * r, y + Math.sin(e.a) * r * .7 - s * .4 * p, s * .06, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      else if (e.t === 'text') {
        ctx.globalAlpha = 1 - p * p; ctx.font = `800 ${Math.max(11, s * (e.big ? .46 : .34))}px system-ui,sans-serif`; ctx.textAlign = 'center';
        const ty = y - s * .55 * p, half = ctx.measureText(e.text).width / 2 + 2, tx = Math.max(half, Math.min(L.width - half, x));
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(28,20,12,.75)'; ctx.strokeText(e.text, tx, Math.max(s * .4, ty)); ctx.fillStyle = e.col; ctx.fillText(e.text, tx, Math.max(s * .4, ty)); ctx.globalAlpha = 1;
      }
    }
  }
  function boom(x, y, r, p, fire) {
    if (p >= 1) return;
    ctx.fillStyle = fire ? `rgba(255,132,50,${.55 * (1 - p)})` : `rgba(255,214,140,${.55 * (1 - p)})`; ctx.beginPath(); ctx.arc(x, y, r * (.35 + .65 * p), 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(255,244,214,${1 - p})`; ctx.lineWidth = 2; ctx.stroke();
  }

  function lights(s, now, alpha) {
    const gw = Math.round(canvas.width / 2), gh = Math.round(canvas.height / 2);
    if (gloom.width !== gw || gloom.height !== gh) gloom.width = gw, gloom.height = gh; // allocated once, not every frame
    const g = gloom.getContext('2d'); g.setTransform(dpr / 2, 0, 0, dpr / 2, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L.width, L.height);
    g.fillStyle = `rgba(13,18,52,${alpha})`; g.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${strength})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const flick = 1 + Math.sin(now * .011) * .03 + Math.sin(now * .029) * .02;
    const [kx, ky] = center(KEEP.x + .5, KEEP.y + .5); hole(kx, ky, L.cell * 4.4 * flick, .95);
    for (let i = 0; i < CELLS; i++) if (s.cells[i]) { const c = s.cells[i], [x, y] = center(i % W + .5, Math.floor(i / W) + .5); hole(x, y, L.cell * (c.k === 'wall' ? 1.1 : 1.8), c.k === 'wall' ? .45 : .7); }
    for (const e of effects) if (e.t === 'boom' || e.t === 'ball') { const [x, y] = center(e.tx ?? e.x, e.ty ?? e.y); hole(x, y, L.cell * 2, .5); }
    ctx.drawImage(gloom, 0, 0, L.width, L.height);
  }

  /** view: {now, dt, tool, selected, hover, alpha (how far between two ticks), still} */
  function draw(s, view) {
    const { now, dt = 16, selected = null, hover = null } = view, cs = L.cell;
    paintGround(s);
    take(s, now);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(ground, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const night = s.phase === 'night', a = night ? view.alpha ?? 1 : 1;
    const lerp = (e, k, pk) => (e[pk] ?? e[k]) + (e[k] - (e[pk] ?? e[k])) * a;

    // the way in, while there is one: something to close
    if (s.phase === 'day' || night) {
      if (now - pathAt > 250 || s.dirty) path = openPath(s), pathAt = now;
      if (path && s.phase === 'day') {
        ctx.strokeStyle = 'rgba(255,96,64,.9)'; ctx.lineWidth = Math.max(2, cs * .09); ctx.setLineDash([cs * .18, cs * .22]); ctx.lineDashOffset = -now * .02; ctx.lineCap = 'round';
        ctx.beginPath(); [...path].reverse().forEach((i, n) => { const [x, y] = center(i % W + .5, Math.floor(i / W) + .5); n ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // buildings and creatures, back to front as they appear on screen
    const things = [];
    const wallAt = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s.cells[idx(x, y)]?.k === 'wall';
    for (const key of Object.keys(s.rubble)) { const i = +key; if (s.cells[i]) continue; const [x, y] = center(i % W + .5, Math.floor(i / W) + .5); Art.drawRubble(ctx, cs, x, y, s.rubble[i].lv); }
    for (let i = 0; i < CELLS; i++) {
      const c = s.cells[i]; if (!c) continue;
      const cx = i % W, cy = Math.floor(i / W); let [x, y] = center(cx + .5, cy + .5);
      const hit = now - (shake.get(i) || -1e9); if (hit < 160 && !view.still) x += Math.sin(hit * .09) * cs * .05;
      things.push({ y: y, draw: () => {
        if (c.k === 'wall') {
          const dirs = L.turned ? [[-1, 0], [0, 1], [1, 0], [0, -1]] : [[0, -1], [1, 0], [0, 1], [-1, 0]];
          Art.drawWall(ctx, cs, x, y, c.lv, dirs.reduce((m, [dx, dy], n) => wallAt(cx + dx, cy + dy) ? m | 1 << n : m, 0));
          Art.drawCracks(ctx, cs, x, y, c.hp / maxHp(s, c.k, c.lv));
        } else if (c.k === 'mine') Art.drawMine(ctx, cs, x, y, c.lv, now);
        else {
          if (awake(c)) Art.drawAwake(ctx, cs, x, y, view.still ? 0 : now);
          Art.drawTower(ctx, cs, x, y, c.k, c.lv, c.br, now);
          if (c.frozen > 0) Art.drawIced(ctx, cs, x, y);
        }
      } });
    }
    const [kx, ky] = center(KEEP.x + .5, KEEP.y + .5), kHit = now - (shake.get(idx(KEEP.x, KEEP.y)) || -1e9);
    things.push({ y: ky, draw: () => Art.drawKeep(ctx, cs, kx + (kHit < 200 && !view.still ? Math.sin(kHit * .09) * cs * .06 : 0), ky, s.keepLevel, now) });
    // creatures that share a cell stand a little apart
    const foes = s.enemies.map(e => {
      const [x, y] = center(lerp(e, 'x', 'px'), lerp(e, 'y', 'py'));
      return { e, x: x + ((e.id * 53) % 11 - 5) * cs * .025, y: y + ((e.id * 29) % 9 - 4) * cs * .025 };
    });
    for (const f of foes) things.push({ y: f.y + 1, draw: () => Art.drawEnemy(ctx, cs, f.e, f.x, f.y, now) });
    const b = s.builder, idle = s.phase === 'day' && !view.still ? rounds(s, now) : null;
    const [bx, by] = idle ? center(idle.x, idle.y) : center(lerp(b, 'x', 'px'), lerp(b, 'y', 'py'));
    things.push({ y: by + cs * .3, draw: () => Art.drawBuilder(ctx, cs, bx, by, now, idle ? idle.busy : night && b.busy, idle ? !idle.busy : night && !b.busy && b.to >= 0) });
    if (s.relics.brother) {
      const o = s.builder2, [ox, oy] = idle ? center(KEEP.x + 1.6, KEEP.y + 1.4) : center(lerp(o, 'x', 'px'), lerp(o, 'y', 'py'));
      things.push({ y: oy + cs * .3, draw: () => Art.drawBuilder(ctx, cs, ox, oy, now + 200, night && o.busy, night && !o.busy && o.to >= 0) });
    }
    things.sort((p, q) => p.y - q.y).forEach(t => t.draw());

    // night falls and lifts over a second rather than switching
    const want = night ? 0.46 : 0;
    dark += Math.sign(want - dark) * Math.min(Math.abs(want - dark), dt * 0.0006);
    if (dark > .01) lights(s, now, dark);
    // moonlight on whatever is coming, so that it never hides in the dark
    for (const f of foes) {
      const big = ENEMIES[f.e.k].boss;
      if (dark > .2) {
        ctx.strokeStyle = 'rgba(205,222,255,.55)'; ctx.lineWidth = Math.max(1, cs * .045); ctx.beginPath(); ctx.ellipse(f.x, f.y + cs * (big ? .34 : .21), cs * (big ? .7 : .33), cs * (big ? .25 : .13), 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = .8; Art.drawEnemy(ctx, cs, f.e, f.x, f.y, now); ctx.globalAlpha = 1;
      }
      if (f.e.burnT > 0) { ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(f.x + Math.sin(now * .02 + f.e.id) * cs * .1, f.y - cs * .35, cs * .08, 0, 7); ctx.fill(); }
      if (f.e.hp < f.e.max) bar(f.x, f.y - cs * (big ? 1.25 : .58), cs * (big ? 1.4 : .6), f.e.hp / f.e.max, '#ff7b54');
    }

    for (let i = 0; i < CELLS; i++) { const c = s.cells[i]; if (!c) continue; const max = maxHp(s, c.k, c.lv); if (c.hp < max - .5) { const [x, y] = center(i % W + .5, Math.floor(i / W) + .5); bar(x, y + cs * .34, cs * .7, c.hp / max, c.hp / max > .5 ? '#a6e06a' : c.hp / max > .25 ? '#ffc04a' : '#ff6a4a'); } }
    if (s.keepHp < keepMax(s) - .5) bar(kx, ky + cs * .52, cs * 1.1, s.keepHp / keepMax(s), '#ff6a5a');

    if (night && s.priority >= 0) { const [x, y] = center(s.priority % W + .5, Math.floor(s.priority / W) + .5); ctx.fillStyle = '#ffd45c'; ctx.beginPath(); const t = y - cs * .85 + Math.sin(now * .008) * cs * .08; ctx.moveTo(x - cs * .16, t - cs * .16); ctx.lineTo(x + cs * .16, t - cs * .16); ctx.lineTo(x, t + cs * .08); ctx.fill(); }

    if (selected) {
      const [x, y] = center(selected.x + .5, selected.y + .5), c = s.cells[idx(selected.x, selected.y)];
      if (c && KINDS[c.k].tower) range(x, y, towerStats(s, c).range);
      frame(x, y, '#fff3c4', now);
    }
    if (hover) {
      const [x, y] = center(hover.x + .5, hover.y + .5);
      if (view.tool && KINDS[view.tool].tower && !hover.error && !s.cells[idx(hover.x, hover.y)]) range(x, y, towerStats(s, { k: view.tool, lv: 1, br: '' }).range);
      frame(x, y, hover.error ? '#ff7a5a' : '#fff', now);
    }
    // spots that want a wall during the first day
    if (view.guide) for (const g of view.guide) { const [x, y] = center(g.x + .5, g.y + .5); ctx.fillStyle = `rgba(255,226,120,${.3 + .22 * Math.sin(now * .007)})`; ctx.fillRect(x - cs * .42, y - cs * .42, cs * .84, cs * .84); frame(x, y, '#ffe278', now); }
    effectsPaint(now);
    if (s.phase === 'day') arrows(s, now);
    // sunrise washes over the field
    if (before === 'night' && (s.phase === 'perk' || s.phase === 'relic' || s.phase === 'won')) sunAt = now;
    before = s.phase;
    const sun = (now - sunAt) / 1400;
    if (sun >= 0 && sun < 1) {
      const g = ctx.createLinearGradient(0, 0, 0, L.height), v = Math.sin(Math.min(1, sun * 1.4) * Math.PI * .75);
      g.addColorStop(0, `rgba(255,214,130,${.5 * v})`); g.addColorStop(1, `rgba(255,120,70,${.22 * v})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, L.width, L.height);
    }
  }
  /** By day the carpenter walks the fence and taps at it. Only a picture: the rules keep no such thing. */
  function rounds(s, now) {
    const walls = [];
    for (let i = 0; i < CELLS; i++) if (s.cells[i]?.k === 'wall') walls.push(i);
    if (!walls.length) return null;
    const n = Math.floor(now / 2600), q = Math.min(1, (now / 2600 - n) * 2);
    const spot = m => { const i = walls[(m * 7) % walls.length], x = i % W + .5, y = Math.floor(i / W) + .5; return { x: x + Math.sign(KEEP.x + .5 - x) * .55, y: y + Math.sign(KEEP.y + .5 - y) * .45 }; };
    const a = spot(n - 1), c = spot(n);
    return { x: a.x + (c.x - a.x) * q, y: a.y + (c.y - a.y) * q, busy: q >= 1 };
  }
  function range(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r * L.cell, 0, 7); ctx.fillStyle = 'rgba(255,240,180,.13)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,240,180,.8)'; ctx.lineWidth = 1.5; ctx.stroke(); }
  function frame(x, y, col, now) {
    const h = L.cell * (.47 + Math.sin(now * .006) * .015), q = L.cell * .22;
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, L.cell * .07); ctx.lineCap = 'round'; ctx.beginPath();
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + dx * h, y + dy * (h - q)); ctx.lineTo(x + dx * h, y + dy * h); ctx.lineTo(x + dx * (h - q), y + dy * h); }
    ctx.stroke();
  }
  function bar(x, y, w, v, col) {
    const h = Math.max(3, L.cell * .09);
    ctx.fillStyle = 'rgba(20,16,12,.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, v)), h);
  }
  // where tonight's creatures will come from
  function arrows(s, now) {
    const cs = L.cell, push = Math.sin(now * .006) * cs * .12;
    for (const side of s.sides) {
      const d = screenSide(L, side);
      ctx.save();
      ctx.translate(d === 1 ? L.width : d === 3 ? 0 : L.width / 2, d === 2 ? L.height : d === 0 ? 0 : L.height / 2);
      ctx.rotate(d * Math.PI / 2);
      for (const off of [-cs * 1.6, 0, cs * 1.6]) {
        ctx.beginPath(); ctx.moveTo(off - cs * .34, cs * .14 + push); ctx.lineTo(off, cs * .52 + push); ctx.lineTo(off + cs * .34, cs * .14 + push);
        ctx.strokeStyle = 'rgba(50,10,6,.65)'; ctx.lineWidth = cs * .2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.strokeStyle = '#ff6b48'; ctx.lineWidth = cs * .11; ctx.stroke();
      }
      ctx.restore();
    }
  }
  return { resize, draw, burst, say, layout: () => L, reset() { effects = []; shake.clear(); groundKey = ''; dark = 0; path = null; pathAt = 0; before = ''; sunAt = -1e9; } };
}
