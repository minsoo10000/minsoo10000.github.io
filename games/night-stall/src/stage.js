// The managed night on screen: who stands where, how they walk, and what can be tapped.
// Reads the run, never changes it. Drawing and tapping share one layout, so a target is always where it looks.
(function (g) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), looks = new WeakMap(), floors = new Map();
  const ko = t => t.lang === 'English';   // the button names the other language

  // ---- layout: a stage that always fills its box
  function frame(w, h) {
    const tall = w / Math.max(1, h) < 1.1, a = w / Math.max(1, h);
    const W = tall ? 540 : Math.max(800, 560 * a), H = W / a;
    return { tall, W, H, k: w / W };
  }
  function place(s, w, h) {
    const f = frame(w, h), { W, H, tall } = f, menus = [...new Set(s.stations.map(z => z.id))];
    const arranged = !!s.layout?.active || s.stations.length > menus.length;
    const top = tall ? Math.max(138, H * .19) : H * .33;
    const map = q => ({ x: (tall ? 78 : 110) + (q.x - 150) / 1000 * (W - (tall ? 156 : 320)), y: top + (q.y - 150) / 520 * (H * (tall ? .5 : .52)) });
    const small = arranged ? (tall ? .56 : .74) : menus.length > 4 ? (tall ? .72 : .74) : menus.length > 3 ? (tall ? .72 : .84) : menus.length > 1 ? (tall ? .82 : 1) : tall ? 1.05 : 1.15;
    const cols = Math.min(tall ? 3 : menus.length > 4 ? 3 : 2, Math.max(1, menus.length));
    const gapX = (tall ? 178 : 196) * Math.min(1, small + (tall ? .06 : .04)), gapY = (tall ? 128 : 152) * Math.min(1, small + .1);
    const kitchen = arranged ? map(s.stations[0]) : { x: tall ? W * .5 : Math.max(W * .27, (cols - 1) * gapX / 2 + 96 * small + 44), y: top + 34 };
    const rows = Math.ceil(menus.length / cols);
    const hall = arranged ? map(s.counter) : { x: tall ? W * .5 : Math.max(W * .58, kitchen.x + (cols - 1) * gapX / 2 + 96 * small + 92), y: tall ? Math.max(kitchen.y + rows * gapY + (rows > 1 ? 16 : 34), H * .4) : H * .5 };
    const stations = (arranged ? s.stations : menus.map(id => s.stations.find(z => z.id === id))).map((z, i) => {
      const inRow = Math.min(cols, menus.length - Math.floor(i / cols) * cols);
      const q = arranged ? map(z) : { x: kitchen.x + (i % cols - (inRow - 1) / 2) * gapX, y: kitchen.y + Math.floor(i / cols) * gapY };
      return { ...q, z, id: z.id, uid: z.uid ?? s.stations.indexOf(z) + 1, scale: small };
    });
    const counters = s.counters.map((c, i) => arranged ? map(c) : { x: hall.x + (s.counters.length > 1 ? (i ? 1 : -1) * (tall ? 112 : 100) : 0), y: hall.y });
    return { ...f, arranged, crowd: tall && rows > 1, guest: tall && rows > 1 ? 1.08 : 1.28, kitchen, hall, stations, counters, scale: arranged ? small : tall ? .95 : 1.05 };
  }
  const front = (p, id) => { const z = p.stations.find(q => q.id === id) || p.stations[0]; return { x: z.x + 74 * z.scale, y: z.y + 62 * z.scale }; };
  function seat(p, s, q, i) {   // i: place in the line of its own counter
    const c = p.counters[q.counter || 0] || p.hall, two = p.counters.length > 1;
    if (p.tall) {
      const cols = two ? 2 : 4, gap = two ? 108 : 122, up = p.arranged && c.y > p.H * .62;
      return { x: clamp(c.x + (i % cols - (cols - 1) / 2) * gap, 44, p.W - 44), y: clamp(c.y + (up ? -1 : 1) * ((p.crowd ? 134 : 154) + Math.floor(i / cols) * (p.crowd ? 120 : 138)), 150, p.H - 52) };
    }
    if (two && !(q.counter || 0)) return { x: c.x - 20 + (i % 2) * 86, y: clamp(c.y + 130 + Math.floor(i / 2) * 118, 150, p.H - 44) };
    // beside the counter first, then a row along the front of the street
    const x0 = c.x + 138 * p.scale, cols = two ? 2 : clamp(Math.floor((p.W - 52 - x0) / 92) + 1, 2, 4), step = Math.min(92, (p.W - 52 - x0) / (cols - 1)), row = Math.floor(i / cols);
    if (two || row < 2) return { x: x0 + (i % cols) * step, y: clamp(c.y - 40 + row * 122, 150, p.H - 48) };
    return { x: p.W - 52 - (i - cols * 2) * 96, y: Math.min(p.H - 52, c.y - 40 + 252) };
  }
  const SEATS = p => p.counters.length > 1 ? 4 : p.tall ? 8 : 9;

  // ---- walking: positions ease along with the game's own clock
  function look(s) { let v = looks.get(s); if (!v) { v = { guests: new Map(), gone: [], owner: null, time: s.time, tossed: [], seen: 0, taps: [] }; looks.set(s, v); } return v; }
  function go(a, to, dist) { const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy); a.moving = d > 2; if (Math.abs(dx) > 1) a.face = dx < 0 ? -1 : 1; if (d <= dist || d < .5) { a.x = to.x; a.y = to.y; } else { a.x += dx / d * dist; a.y += dy / d * dist; } }
  function animate(s, p, still) {
    const v = look(s), dt = clamp(s.time - v.time, 0, .2), far = still ? 1e9 : 0; v.time = s.time;
    const line = new Map(), seats = SEATS(p), here = new Set();
    v.more = 0;
    for (const q of s.customers) {
      const c = q.counter || 0, i = line.get(c) || 0; line.set(c, i + 1); here.add(q.id);
      if (i >= seats) { v.more++; v.guests.delete(q.id); continue; }
      const to = seat(p, s, q, i); let a = v.guests.get(q.id);
      if (!a) { a = q.age < 1 ? { x: p.tall ? (q.id % 2 ? -50 : p.W + 50) : p.W + 60, y: p.tall ? p.H - 60 : to.y + 30 } : { ...to }; v.guests.set(q.id, a); }
      a.q = q; a.left = q.left; go(a, to, far || dt * 300);
    }
    for (const [id, a] of v.guests) if (!here.has(id)) { v.guests.delete(id); v.gone.push({ ...a, at: s.time, happy: a.left > .12 }); }
    for (const a of v.gone) if (s.time - a.at > .45) go(a, { x: a.x < p.W * .5 ? -80 : p.W + 80, y: a.y + 6 }, far || dt * 330);
    v.gone = v.gone.filter(a => a.x > -70 && a.x < p.W + 70 && s.time - a.at < 5).slice(-12);
    const o = s.ops, e = o.errand; let to, act = 'idle', carry = null;
    if (e) { const a = v.guests.get(e.id); if (s.time < e.cook) { to = front(p, e.menu); act = 'work'; } else { to = a ? { x: a.x - 46, y: a.y + 4 } : p.hall; carry = e.menu; } }
    else if (o.focus === 'cook') { to = front(p, s.stations[0].id); act = 'work'; }
    else if (o.focus === 'service') { to = { x: p.hall.x - 104 * p.scale, y: p.hall.y + (p.tall ? 14 : 58) }; act = 'work'; }
    else {   // on patrol he strolls: stall, counter, along the line, back again
      const stops = [front(p, s.stations[Math.floor(s.time / 5) % s.stations.length].id), { x: p.hall.x - 118 * p.scale, y: p.hall.y + (p.tall ? 12 : 62) }, { x: p.tall ? p.W * .17 : p.W * .42, y: p.tall ? p.hall.y - 30 : p.hall.y + 130 }];
      to = stops[Math.floor(s.time / 3.2) % stops.length];
    }
    if (!v.owner) v.owner = { ...to };
    const d = Math.hypot(to.x - v.owner.x, to.y - v.owner.y), pace = e ? Math.max(360, d / Math.max(.12, (s.time < e.cook ? .5 : e.at - s.time - .25))) : 210;
    go(v.owner, to, far || dt * pace); v.owner.act = v.owner.moving ? 'walk' : act; v.owner.carry = carry;
    for (const f of s.fx) if (f.who && f.t > v.seen) { const a = v.guests.get(f.who) || v.gone.find(q => q.q?.id === f.who); v.tossed.push({ f, x: clamp(a?.x ?? p.hall.x, 40, p.W - 40), y: a?.y ?? p.hall.y, menu: a?.q?.menu }); }
    v.seen = s.time; v.tossed = v.tossed.filter(q => s.time - q.f.t < 1.1);
    return v;
  }

  // ---- what a finger can reach, nearest first
  function hits(s, w, h) {
    if (s.quality !== 3) return [];
    const p = place(s, w, h), v = look(s), out = [], add = (kind, id, x, y, r) => out.push({ kind, id, x: x * p.k, y: y * p.k, r: Math.max(24, r * p.k) });
    s.gulls.forEach((b, i) => { const q = gull(p, b, i); add('gull', i, q.x, q.y, 46); });
    s.pickups.slice(0, 6).forEach((b, i) => { const q = coin(p, i); add('coin', i, q.x, q.y, 30); });
    for (const [id, a] of v.guests) add('guest', id, a.x, a.y - 34, 62);
    for (const z of p.stations) add('station', String(z.uid), z.x, z.y - 24 * z.scale, 84 * z.scale);
    p.counters.forEach((c, i) => add('counter', 'c' + i, c.x, c.y - 8, 74 * p.scale));
    return out;
  }
  function hit(s, w, h, x, y) {
    const order = { gull: 0, coin: 1, guest: 2, station: 3, counter: 3 };
    return hits(s, w, h).filter(q => Math.hypot(q.x - x, q.y - y) < q.r).sort((a, b) => order[a.kind] - order[b.kind] || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;
  }
  const gull = (p, b, i) => { const z = p.stations.find(q => q.id === b.menu) || p.stations[0]; return { x: z.x + 40 * z.scale + (i % 2) * 30, y: z.y - 92 * z.scale }; };
  const coin = (p, i) => ({ x: p.hall.x - 150 * p.scale + (i % 3) * 30, y: p.hall.y + 78 + Math.floor(i / 3) * 26 });

  // ---- drawing
  // while the street front is still empty, two tables of happy diners sit there (part of the painted floor)
  function diners(c, a, w, h) {
    for (const [x, v] of [[w * .19, 1], [w * .42, 2]]) {
      const y = h - 62;
      a.actor(c, x - 34, y - 14, { kind: 'customer', variant: v, mood: 'happy', scale: .8 }); a.actor(c, x + 36, y - 14, { kind: 'customer', variant: v + 2, hat: v === 2, mood: 'happy', scale: .8 });
      c.fillStyle = '#122e3855'; c.beginPath(); c.ellipse(x + 4, y + 34, 62, 14, 0, 0, TAU); c.fill();
      c.fillStyle = '#4f4b3f'; c.beginPath(); c.ellipse(x, y + 12, 46, 20, 0, 0, TAU); c.fill(); c.fillStyle = '#b8976a'; c.beginPath(); c.ellipse(x, y + 6, 46, 20, 0, 0, TAU); c.fill();
      a.food(c, x - 16, y, v === 1 ? 'odeng' : 'tteok', .72); a.food(c, x + 18, y + 5, v === 1 ? 'punch' : 'fishbun', .62);
    }
  }
  function floor(c, s, p, style) {
    const w = Math.ceil(p.W), h = Math.ceil(p.H), room = !p.tall && s.stations.length <= 2, key = [NSTEngine.chapter(s.night).id, w, h, !!style.lanterns, room].join(':');
    let image = floors.get(key);
    if (!image) { image = c.canvas.ownerDocument.createElement('canvas'); image.width = w; image.height = h; const fc = image.getContext('2d'); g.NSTArt.ground(fc, { width: w, height: h, chapter: NSTEngine.chapter(s.night).id, time: 0, style }); if (room) diners(fc, g.NSTArt, w, h); if (floors.size > 2) floors.delete(floors.keys().next().value); floors.set(key, image); }
    c.drawImage(image, 0, 0);
  }
  function words(c, text, x, y, color, size, max) { c.font = '800 ' + size + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = '#141b22'; c.strokeText(text, x, y, max); c.fillStyle = color; c.fillText(text, x, y, max); }
  function heart(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.7, y - r * .1, x - r * .8, y - r * 1.3, x, y - r * .4); c.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.7, y - r * .1, x, y + r); c.fill(); }
  function weather(c, s, p, still) {
    const ev = NSTEngine.nightEvent(s), rule = NSTEngine.chapter(s.night).rule.id, t = still ? 1 : s.time, on = ev && ev.windows.some(q => s.time >= q.start && s.time < q.start + q.duration), id = on ? ev.id : '';
    if (id === 'rain') { c.strokeStyle = '#b9d6e655'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 137.5 + t * 90) % (p.W + 60) - 30, y = (i * 89.3 + t * 760) % (p.H + 40) - 20; c.moveTo(x, y); c.lineTo(x - 5, y + 20); } c.stroke(); }
    else if (id === 'mist') { for (let i = 0; i < 5; i++) { const y = p.H * (.3 + i * .15), x = Math.sin(t * .16 + i * 1.9) * p.W * .2 + p.W * (.2 + .2 * (i % 4)), m = c.createRadialGradient(x, y, 10, x, y, p.W * .36); m.addColorStop(0, '#dbe6ea2e'); m.addColorStop(1, '#dbe6ea00'); c.fillStyle = m; c.fillRect(0, y - p.W * .36, p.W, p.W * .72); } }
    else if (id === 'blizzard' || NSTEngine.chapter(s.night).id === 5) { const n = id ? 90 : 34, sp = id ? 260 : 46; c.fillStyle = '#eef6ffb0'; for (let i = 0; i < n; i++) { const x = (i * 211.7 - t * (id ? 300 : 14)) % p.W, y = (i * 97.1 + t * sp * (.7 + i % 4 * .15)) % p.H; c.beginPath(); c.arc((x + p.W) % p.W, y, 1.5 + i % 3, 0, TAU); c.fill(); } }
    if (id === 'meteors') for (let i = 0; i < 4; i++) { const z = (t * .7 + i * .27) % 1, x = p.W * (.95 - z * .8) + i * 20, y = 10 + z * p.H * .22 + i * 9; const m = c.createLinearGradient(x, y, x + 70, y - 34); m.addColorStop(0, '#fff3c4'); m.addColorStop(1, '#fff3c400'); c.strokeStyle = m; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70, y - 34); c.stroke(); }
    if (id === 'doubleFireworks' || (rule === 'fireworks' && s.time % 50 >= 25 && s.time % 50 < 45)) for (let i = 0; i < 4; i++) { const z = still ? .5 : (t * .8 + i * .31) % 1, n = Math.floor(t * .8 + i * .31), x = p.W * (((n * 37 + i * 53) % 80 + 10) / 100), y = 34 + (n * 23 + i * 17) % 60, col = ['#ffd67e', '#ff9d8a', '#a9e2d0', '#d6b7ff'][(n + i) % 4]; c.globalAlpha = 1 - z; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, r = 12 + z * 52; c.moveTo(x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); c.globalAlpha = 1; }
  }
  function bubble(c, a, p, s, order, still) {
    const q = a.q, late = q.left < 8, x = a.x, y = a.y - (p.crowd ? 82 : 96) + (late && !still ? Math.sin(s.time * 16) * 2 : 0), n = q.items.length, wide = n > 1 ? 74 : 54;
    c.fillStyle = late ? '#ffe0d2' : '#fff4df'; c.strokeStyle = order ? '#ffc04f' : late ? '#e26a50' : '#3a4448'; c.lineWidth = order ? 5 : 2.5;
    c.beginPath(); c.roundRect(x - wide / 2, y - 24, wide, 44, 13); c.moveTo(x - 6, y + 20); c.lineTo(x, y + 28); c.lineTo(x + 6, y + 20); c.fill(); c.beginPath(); c.roundRect(x - wide / 2, y - 24, wide, 44, 13); c.stroke();
    if (!live() || !g.NST3.icon(c, n > 1 ? x - 14 : x, y - 2, q.menu, .95)) g.NSTArt.food(c, n > 1 ? x - 14 : x, y - 3, q.menu, 1.12);
    if (n > 1) { c.font = '800 20px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a2a22'; c.fillText('×' + n, x + 20, y - 1); }
    const full = Math.max(1, q.left + q.age); c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 27, a.y + (p.crowd ? 34 : 40), 54, 7, 3.5); c.fill(); c.fillStyle = late ? '#ee7e61' : '#93cda6'; c.beginPath(); c.roundRect(x - 27, a.y + (p.crowd ? 34 : 40), Math.max(6, 54 * q.left / full), 7, 3.5); c.fill();
  }
  // people strolling along the back of the street: company only, drawn behind the stalls and never tapped
  function strollers(s, p, still, each) {
    const n = p.tall ? 3 : 6, y = Math.min(120, p.H * .16) + 36, t = still ? 4 : s.time, span = p.W + 180;
    for (let i = 0; i < n; i++) { const dir = i % 2 ? -1 : 1; each(i, (((i * 263 + dir * t * (26 + i % 3 * 9)) % span) + span) % span - 90, y + (i % 3) * 12, dir, t); }
  }
  function passersby(cast, a, s, p, still, style) {
    strollers(s, p, still, (i, x, yy, dir, t) => cast.push([yy - 40, (c) => { c.save(); c.globalAlpha = .7; a.actor(c, x, yy, { kind: 'customer', variant: i + 2, hat: i % 3 === 0, mood: 'happy', action: 'walk', phase: (t * 1.7 + i * .2) % 1, scale: .74, style }); c.restore(); }]));
  }
  // the same night in 3D: the street, stalls and people come from market3d.js, words and bars stay here
  const live = () => !!(g.NST3 && g.NST3.on);
  function figures(d, s, t, p, v, still, style) {
    const o = s.ops, base = { still, style }, helper = (x, y, role, id, extra) => d.person(x, y, 1.12, { ...base, role, id, ...extra });
    if (o.focus !== 'balanced') { const q = o.focus === 'cook' ? p.kitchen : p.hall; d.spot(q.x, q.y + 30, 190); }
    strollers(s, p, still, (i, x, y, dir) => d.person(x, y - 22, .8, { ...base, role: 'guest', id: i + 2, hat: i % 3 === 0, mood: 'waiting', walk: true, yaw: dir * 1.4 }));
    for (const z of p.stations) d.stall('s' + z.uid, z.x, z.y, z.scale, { ...base, menu: z.id, level: s.lv.fire, stock: z.z.stock, label: t[z.id] });
    p.counters.forEach((q, i) => d.counter('c' + i, q.x, q.y, p.scale, { ...base, label: t.counter + (p.counters.length > 1 ? ' ' + (i + 1) : ''), shelf: i ? [] : o.ready.filter(z => s.time - z.at > .8).slice(0, 5).map(z => z.menu) }));
    for (let i = 0; i < o.crew.cook; i++) { const z = p.stations[i % p.stations.length]; helper(z.x - 60 * z.scale + Math.floor(i / p.stations.length) * 46, z.y + 58 * z.scale, 'cook', i, { work: !(o.errand && s.time < o.errand.cook), walk: !!(o.errand && s.time < o.errand.cook), yaw: .5 }); }
    for (let i = 0; i < o.crew.service; i++) helper(p.hall.x - 44 * p.scale + i * 44 * p.scale, p.hall.y - 34 * p.scale, 'service', i + 3, { work: true });
    for (const z of o.ready) { const age = s.time - z.at; if (age > .8 || still) continue; const from = front(p, z.menu), q = clamp(age / .8, 0, 1), dx = p.hall.x - from.x, dy = p.hall.y + 34 - from.y; helper(from.x + dx * q, from.y + dy * q, 'service', 5, { carry: z.menu, walk: true, yaw: clamp(Math.atan2(dx, dy), -1.2, 1.2) }); }
    const list = o.errands || [], turn = (a, rest) => a.moving ? (a.face || 1) * 1 : rest;
    for (const [id, q] of v.guests) { const c = p.counters[q.q.counter || 0] || p.hall, order = o.errand?.id === id || list.includes(id); d.person(q.x, q.y, p.guest, { ...base, role: 'guest', id, hat: id % 5 === 0, mood: q.q.left < 8 ? 'angry' : 'waiting', walk: q.moving, yaw: turn(q, clamp((c.x - q.x) / 260, -.6, .6)) }); if (order || q.q.left < 8) d.guests(q.x, q.y, order); }
    for (const q of v.gone) d.person(q.x, q.y, p.guest, { ...base, role: 'guest', id: q.q.id, hat: q.q.id % 5 === 0, mood: q.happy ? 'happy' : 'angry', walk: s.time - q.at > .45, yaw: q.x < p.W * .5 ? -1 : 1 });
    const w = v.owner; d.person(w.x, w.y, 1.38, { ...base, role: 'owner', id: 0, mood: 'happy2', walk: w.act === 'walk', work: w.act === 'work', carry: w.carry, yaw: w.moving ? (w.face || 1) * .9 : 0 });
    if (s.boss) d.person(p.tall ? p.W - 54 : p.W - 70, p.hall.y + (p.tall ? 16 : -30), 1.75, { ...base, role: 'guest', id: 99, hat: true, mood: s.boss.done ? 'happy' : 'waiting', carry: s.boss.menus[0] });
    s.pickups.slice(0, 6).forEach((_, i) => { const q = coin(p, i); d.coin(q.x, q.y, i, still); });
    s.gulls.forEach((b, i) => { const q = gull(p, b, i); d.gull(q.x, q.y, clamp(1 - b.age / 4, 0, 1), still); });
    for (const q of v.tossed) { const age = s.time - q.f.t; if (q.menu && age < .3 && !still && !q.f.heart) { const z = age / .3; d.dish(p.hall.x + (q.x - p.hall.x) * z, p.hall.y - 50 + (q.y + 10 - p.hall.y) * z - Math.sin(z * Math.PI) * 60, q.menu); } if (!q.popped) { q.popped = true; if (!still) d.pop(q.x, q.y, q.f.heart ? '#ff9d8e' : '#ffd860', q.f.heart ? 14 : 8); } }
  }
  const bossBar = (c, s, p) => { const x = p.tall ? p.W - 54 : p.W - 70, y = p.hall.y + (p.tall ? 16 : -30), f = clamp(s.boss.served / s.boss.need, 0, 1); c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 46, y - 104, 92, 12, 6); c.fill(); c.fillStyle = s.boss.done ? '#9bdba6' : '#ffc25c'; c.beginPath(); c.roundRect(x - 46, y - 104, Math.max(12, 92 * f), 12, 6); c.fill(); words(c, s.boss.done ? '♥' : s.boss.served + '/' + s.boss.need, x, y - 112, '#ffe6ae', 20, 96); };
  function signs(c, s, p, v, still) {
    const o = s.ops, list = o.errands || []; if (o.ready.length > 5) words(c, '+' + (o.ready.length - 5), p.hall.x + 84 * p.scale, p.hall.y - 42 * p.scale, '#ffe6ae', 20);
    for (const [id, q] of [...v.guests].sort((m, n) => m[1].y - n[1].y)) bubble(c, q, p, s, o.errand?.id === id || list.includes(id), still);
    for (const q of v.gone) if (q.happy) heart(c, q.x + 24, q.y - 66 - (s.time - q.at) * 14, 8, '#ff9d8e'); if (s.boss) bossBar(c, s, p);
  }
  function render(c, s, t, still, style = {}, ui = {}) {
    const el = c.canvas, r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const d = Math.min(2, g.devicePixelRatio || 1), cw = Math.round(r.width * d), ch = Math.round(r.height * d); if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
    const p = place(s, r.width, r.height), v = animate(s, p, still), a = g.NSTArt, o = s.ops, time = still ? 0 : s.time, phase = still ? 0 : (s.time * 2.4) % 1;
    c.setTransform(cw / p.W, 0, 0, cw / p.W, 0, 0); const three = live() && g.NST3.frame(el, p, { chapter: NSTEngine.chapter(s.night).id, style, still }, d => figures(d, s, t, p, v, still, style));
    if (three) { c.clearRect(0, 0, p.W, p.H + 2); signs(c, s, p, v, still); }
    else {
    floor(c, s, p, style);
    // where the owner stands to help
    if (o.focus !== 'balanced') { const q = o.focus === 'cook' ? p.kitchen : p.hall, m = c.createRadialGradient(q.x, q.y + 30, 20, q.x, q.y + 30, 210); m.addColorStop(0, '#ffd98a40'); m.addColorStop(1, '#ffd98a00'); c.fillStyle = m; c.fillRect(q.x - 210, q.y - 180, 420, 420); }
    const cast = [];
    passersby(cast, a, s, p, still, style);
    for (const z of p.stations) cast.push([z.y + 40 * z.scale, () => { c.save(); c.translate(z.x, z.y); c.scale(z.scale, z.scale); a.stall(c, 0, 0, { menu: z.id, level: s.lv.fire, stock: z.z.stock, cook: z.z.clock, label: t[z.id], time, style }); c.restore(); }]);
    p.counters.forEach((q, i) => cast.push([q.y + 30, () => { c.save(); c.translate(q.x, q.y); c.scale(p.scale, p.scale); a.counter(c, 0, 0, { label: t.counter + (p.counters.length > 1 ? ' ' + (i + 1) : ''), time, style }); const shelf = o.ready.filter(z => s.time - z.at > .8).slice(0, 5); if (!i) shelf.forEach((z, k) => a.food(c, -54 + k * 25, -49, z.menu, .95)); c.restore(); if (!i && o.ready.length > 5) words(c, '+' + (o.ready.length - 5), q.x + 84 * p.scale, q.y - 42 * p.scale, '#ffe6ae', 20); }]));
    const helper = (x, y, role, action, variant, extra) => cast.push([y, () => a.actor(c, x, y, { kind: 'helper', role, action, phase, scale: 1.15, variant, style, ...extra })]);
    for (let i = 0; i < o.crew.cook; i++) { const z = p.stations[i % p.stations.length]; helper(z.x - 60 * z.scale + Math.floor(i / p.stations.length) * 46, z.y + 58 * z.scale, 'cook', o.errand && s.time < o.errand.cook ? 'walk' : 'work', i); }
    for (let i = 0; i < o.crew.service; i++) helper(p.hall.x - 44 * p.scale + i * 44 * p.scale, p.hall.y - 26 * p.scale, 'service', 'work', i + 3);
    for (const z of o.ready) { const age = s.time - z.at; if (age > .8 || still) continue; const from = front(p, z.menu), q = clamp(age / .8, 0, 1); helper(from.x + (p.hall.x - from.x) * q, from.y + (p.hall.y + 34 - from.y) * q, 'service', 'walk', 5, { carrying: z.menu }); }
    const list = o.errands || [];
    for (const [id, q] of v.guests) cast.push([q.y, () => { a.actor(c, q.x, q.y, { kind: 'customer', variant: id, hat: id % 5 === 0, mood: q.q.left < 8 ? 'angry' : 'waiting', action: q.moving ? 'walk' : 'idle', phase, scale: p.guest, style }); bubble(c, q, p, s, o.errand?.id === id || list.includes(id), still); }]);
    for (const q of v.gone) cast.push([q.y, () => { a.actor(c, q.x, q.y, { kind: 'customer', variant: q.q.id, hat: q.q.id % 5 === 0, mood: q.happy ? 'happy' : 'angry', action: s.time - q.at > .45 ? 'walk' : 'idle', phase, scale: p.guest, style }); if (q.happy) heart(c, q.x + 24, q.y - 66 - (s.time - q.at) * 14, 8, '#ff9d8e'); else { c.strokeStyle = '#e88469'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(q.x - 12 + i * 12, q.y - 66); c.lineTo(q.x - 12 + i * 12, q.y - 76); c.stroke(); } } }]);
    cast.push([v.owner.y + .5, () => { const w = v.owner; c.fillStyle = '#ffd88a30'; c.beginPath(); c.ellipse(w.x, w.y + 46, 44, 13, 0, 0, TAU); c.fill(); a.actor(c, w.x, w.y, { kind: 'vendor', role: 'manager', action: w.act, carrying: w.carry || undefined, phase, scale: 1.5, style }); }]);
    if (s.boss) { const x = p.tall ? p.W - 54 : p.W - 70, y = p.hall.y + (p.tall ? 16 : -30); cast.push([y, () => { a.actor(c, x, y, { kind: 'customer', variant: 99, hat: true, mood: s.boss.done ? 'happy' : 'waiting', action: 'idle', carrying: s.boss.menus[0], phase, scale: 1.75, style }); const f = clamp(s.boss.served / s.boss.need, 0, 1); c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 46, y - 104, 92, 12, 6); c.fill(); c.fillStyle = s.boss.done ? '#9bdba6' : '#ffc25c'; c.beginPath(); c.roundRect(x - 46, y - 104, Math.max(12, 92 * f), 12, 6); c.fill(); words(c, s.boss.done ? '♥' : s.boss.served + '/' + s.boss.need, x, y - 112, '#ffe6ae', 20, 96); }]); }
    cast.sort((m, n) => m[0] - n[0]); for (const q of cast) q[1](c);
    }
    if (v.more) words(c, '+' + v.more, p.tall ? p.W - 34 : p.W - 46, p.H - 20, '#ffe6ae', 24);
    if (!three) s.pickups.slice(0, 6).forEach((_, i) => { const q = coin(p, i), y = q.y - (still ? 0 : Math.abs(Math.sin(s.time * 3 + i)) * 5); c.fillStyle = '#a8792f'; c.beginPath(); c.arc(q.x, y + 2, 12, 0, TAU); c.fill(); c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(q.x, y, 12, 0, TAU); c.fill(); c.fillStyle = '#fff1bd'; c.beginPath(); c.arc(q.x - 3, y - 3, 4, 0, TAU); c.fill(); });
    if (!three) s.gulls.forEach((b, i) => { const q = gull(p, b, i), f = still ? 0 : Math.sin(s.time * 11) * 9; c.save(); c.translate(q.x, q.y); c.fillStyle = '#ff9e7430'; c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.fill(); c.strokeStyle = '#ff9e74'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 40, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - b.age / 4, 0, 1)); c.stroke(); c.fillStyle = '#f6f2e6'; c.beginPath(); c.ellipse(0, 4, 17, 11, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-6, 2); c.lineTo(-30, -8 - f); c.lineTo(-2, -6); c.moveTo(6, 2); c.lineTo(30, -8 - f); c.lineTo(2, -6); c.fill(); c.fillStyle = '#8c99a0'; c.beginPath(); c.ellipse(-26, -7 - f, 6, 3, .4, 0, TAU); c.ellipse(26, -7 - f, 6, 3, -.4, 0, TAU); c.fill(); c.fillStyle = '#e8a24a'; c.beginPath(); c.moveTo(-3, 8); c.lineTo(3, 8); c.lineTo(0, 17); c.fill(); c.fillStyle = '#2b3338'; c.beginPath(); c.arc(-5, 1, 2, 0, TAU); c.arc(5, 1, 2, 0, TAU); c.fill(); c.restore(); });
    weather(c, s, p, still);
    for (const q of v.tossed) { const age = s.time - q.f.t; if (!three && q.menu && age < .3 && !still && !q.f.heart) { const z = age / .3; a.food(c, p.hall.x + (q.x - p.hall.x) * z, p.hall.y - 50 + (q.y - 40 - p.hall.y + 50) * z - Math.sin(z * Math.PI) * 60, q.menu, 1); } c.globalAlpha = clamp((1.1 - age) * 2.4, 0, 1); words(c, '+' + NSTEcon.compact(q.f.value), q.x, q.y - 118 - age * 46, q.f.heart ? '#ffc9b8' : '#ffe39a', q.f.heart ? 32 : 27); if (q.f.heart) heart(c, q.x + 44, q.y - 128 - age * 46, 10, '#ff8f80'); c.globalAlpha = 1; }
    if (ui.teach) { const q = [...v.guests.values()].find(z => !z.moving); if (q) { const z = still ? .5 : (s.time * .9) % 1; c.strokeStyle = '#ffd57c'; c.globalAlpha = 1 - z; c.lineWidth = 6; c.beginPath(); c.arc(q.x, q.y - 34, 40 + z * 34, 0, TAU); c.stroke(); c.globalAlpha = 1; words(c, ko(t) ? '눌러 보세요' : 'Tap me', clamp(q.x, 80, p.W - 80), Math.max(40, q.y - 138), '#ffe39a', 25); } }
    for (const q of ui.taps || []) { const z = (ui.now - q.at) / 320; if (z < 1) { c.globalAlpha = 1 - z; c.strokeStyle = '#fff0c4'; c.lineWidth = 4; c.beginPath(); c.arc(q.x / p.k, q.y / p.k, 14 + z * 34, 0, TAU); c.stroke(); c.globalAlpha = 1; } }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  // a still picture for the title card
  let shown = null; const again = () => { if (shown && shown[0].canvas.isConnected && shown[0].canvas.clientWidth) poster(...shown); };
  if (g.NST3) g.NST3.ready = again;
  function poster(c, t, style = {}) {
    shown = [c, t, style]; if (live() && c.canvas.clientWidth) { const h = 330, w = h * c.canvas.clientWidth / Math.max(1, c.canvas.clientHeight), x = w / 2, y = 200;
      if (g.NST3.poster(c.canvas, w, h, { chapter: 1 }, d => { [['tteok', -205], ['odeng', 0], ['fishbun', 205]].forEach(([id, dx], i) => d.stall('p' + i, x + dx, y - (dx ? 22 : 6), dx ? .9 : 1.05, { menu: id, level: 3, stock: 4, label: t[id], still: true })); d.person(x, y + 62, 1.35, { role: 'owner', id: 0, mood: 'happy2', carry: 'odeng', still: true }); d.person(x - 116, y + 72, 1.2, { role: 'guest', id: 1, mood: 'happy', yaw: .4, still: true }); d.person(x + 122, y + 74, 1.2, { role: 'guest', id: 5, hat: true, mood: 'happy', yaw: -.4, still: true }); })) return; }
    const el = c.canvas, r = el.getBoundingClientRect(), d = Math.min(2, g.devicePixelRatio || 1); el.width = Math.round(r.width * d); el.height = Math.round(r.height * d); if (!el.width) return;
    const H = 330, W = H * r.width / Math.max(1, r.height), a = g.NSTArt, x = W / 2, y = 205; c.setTransform(el.width / W, 0, 0, el.width / W, 0, 0);
    a.ground(c, { width: W, height: H, chapter: 1, time: 0, style }); const m = c.createRadialGradient(x, y, 20, x, y, 260); m.addColorStop(0, '#ffcf7a55'); m.addColorStop(1, '#ffcf7a00'); c.fillStyle = m; c.fillRect(0, 0, W, H);
    [['tteok', -205], ['odeng', 0], ['fishbun', 205]].forEach(([id, dx]) => { c.save(); c.translate(x + dx, y - (dx ? 14 : 0)); c.scale(dx ? .86 : 1.08, dx ? .86 : 1.08); a.stall(c, 0, 0, { menu: id, level: 3, stock: 4, label: t[id], time: 1, style }); c.restore(); });
    a.actor(c, x + 6, y + 66, { kind: 'vendor', role: 'manager', action: 'serve', carrying: 'odeng', scale: 1.5, style }); a.actor(c, x - 120, y + 74, { kind: 'customer', variant: 1, mood: 'happy', scale: 1.2 }); a.actor(c, x + 130, y + 76, { kind: 'customer', variant: 2, hat: true, mood: 'happy', scale: 1.2 }); heart(c, x + 158, y + 4, 9, '#ff9d8e'); c.setTransform(1, 0, 0, 1, 0, 0);
  }
  g.NSTStage = { render, hits, hit, poster, place };
})(globalThis);
