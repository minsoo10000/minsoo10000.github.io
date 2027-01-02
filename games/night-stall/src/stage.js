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
    const arranged = g.NSTServiceFlow?.active(s) || !!s.layout?.active || s.stations.length > menus.length;
    const top = tall ? Math.max(138, H * .19) : H * .33,span=g.NSTServiceFlow?.active(s)?680:520;
    const map = q => ({ x: (tall ? 78 : 110) + (q.x - 150) / 1000 * (W - (tall ? 156 : 320)), y: top + (q.y - 150) / span * (H * (tall ? .5 : .52)) });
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
    return { ...f, map, span, arranged, crowd: tall && rows > 1, guest: tall && rows > 1 ? 1.08 : 1.28, kitchen, hall, stations, counters, scale: arranged ? small : tall ? .95 : 1.05 };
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

  // ---- walking: everybody on the street is somebody who came on foot. Positions ease along with the game's own clock.
  // The rules hand a dish over in an instant; here it is cooked, picked up at the stall, carried to the counter and
  // taken by its guest. So the picture runs a second or so behind the till, and never changes a number.
  function look(s) { let v = looks.get(s); if (!v) { v = { guests: new Map(), gone: [], owner: null, crew: { cook: [], service: [] }, boss: null, dishes: [], known: new Map(), parts: 0, time: s.time, tossed: [], seen: 0, bossServes: s.ops?.bossServes || 0, fresh: true, taps: [] }; looks.set(s, v); } return v; }
  // Walking for real: speed builds up and dies down, feet turn over with the ground covered, nobody walks through a
  // stall, the counter or another person. walls are boxes in the same coordinates as the people.
  const wallsOf = p => [...p.stations.map(z => [z.x - 70 * z.scale, z.y - 46 * z.scale, z.x + 70 * z.scale, z.y + 34 * z.scale]), ...p.counters.map(c => [c.x - 72 * p.scale, c.y - 22 * p.scale, c.x + 72 * p.scale, c.y + 26 * p.scale])];
  const inside = (w, x, y) => x > w[0] && x < w[2] && y > w[1] && y < w[3];
  function blocked(walls, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    for (const w of walls) { if (inside(w, ax, ay) || inside(w, bx, by)) continue; let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[ax, dx, w[0], w[2]], [ay, dy, w[1], w[3]]]) { if (Math.abs(d) < 1e-6) { if (o <= lo || o >= hi) t0 = 2; continue; } const m = (lo - o) / d, n = (hi - o) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } if (t0 < t1) return true; }
    return false;
  }
  function route(walls, a, to) {   // the shortest way round, corner by corner
    const pts = [{ x: a.x, y: a.y, d: 0 }, { x: to.x, y: to.y, d: 1e9 }]; for (const w of walls) for (const [x, y] of [[w[0] - 5, w[1] - 5], [w[2] + 5, w[1] - 5], [w[0] - 5, w[3] + 5], [w[2] + 5, w[3] + 5]]) if (!walls.some(q => inside(q, x, y))) pts.push({ x, y, d: 1e9 });
    for (;;) { let at = null; for (const q of pts) if (!q.done && q.d < 1e9 && (!at || q.d < at.d)) at = q; if (!at || at === pts[1]) break; at.done = true; for (const q of pts) if (!q.done) { const d = at.d + Math.hypot(q.x - at.x, q.y - at.y); if (d < q.d && !blocked(walls, at.x, at.y, q.x, q.y)) { q.d = d; q.from = at; } } }
    const way = []; for (let q = pts[1]; q && q !== pts[0]; q = q.from) way.unshift({ x: q.x, y: q.y }); return pts[1].from ? way : [to];
  }
  function go(a, to, speed, dt, world) {
    if (!(speed < 1e6)) { a.x = to.x; a.y = to.y; a.vx = a.vy = 0; a.moving = false; return true; }
    const left = Math.hypot(to.x - a.x, to.y - a.y); a.vx ||= 0; a.vy ||= 0;
    if (left < 3 || !(dt > 0)) { if (left < 3) { a.x = to.x; a.y = to.y; a.vx = a.vy = 0; a.moving = false; a.way = null; return true; } return false; }
    const walls = world.walls, free = a.ghost > 0; a.ghost = Math.max(0, (a.ghost || 0) - dt); let aim = to, last = true;
    if (!free && blocked(walls, a.x, a.y, to.x, to.y)) {
      if (!a.way?.length || Math.hypot(a.way.at(-1).x - to.x, a.way.at(-1).y - to.y) > 14) a.way = route(walls, a, to);
      while (a.way.length > 1 && (Math.hypot(a.way[0].x - a.x, a.way[0].y - a.y) < 7 || !blocked(walls, a.x, a.y, a.way[1].x, a.way[1].y))) a.way.shift();
      aim = a.way[0]; last = a.way.length === 1;
    } else a.way = null;
    const dx = aim.x - a.x, dy = aim.y - a.y, d = Math.hypot(dx, dy) || 1, pace = speed * (last ? clamp(left / 30, .28, 1) : 1); let wx = dx / d * pace, wy = dy / d * pace;
    if (!free && left > 34) for (const o of world.people) {   // step aside, always to the same side, so two never dance
      if (o === a) continue; const ox = a.x - o.x, oy = (a.y - o.y) * 1.6, r = Math.hypot(ox, oy); if (r > 62 || Math.hypot(o.x - to.x, o.y - to.y) < 20) continue;
      const k = (1 - r / 62) * speed * 1.45, n = r || 1, ahead = -(ox * wx + oy * wy) > 0; wx += ox / n * k * .9; wy += oy / n * k * .55; if (ahead) { wx += -dy / d * k * 1.1; wy += dx / d * k * .9; }
    }
    const most = Math.hypot(wx, wy); if (most > speed * 1.1) { wx *= speed * 1.1 / most; wy *= speed * 1.1 / most; }
    const ease = Math.min(1, dt * 10); a.vx += (wx - a.vx) * ease; a.vy += (wy - a.vy) * ease;
    let nx = a.x + a.vx * dt, ny = a.y + a.vy * dt; if (left < Math.hypot(a.vx, a.vy) * dt) { nx = to.x; ny = to.y; }
    if (!free) for (const w of walls) if (!inside(w, a.x, a.y) && inside(w, nx, ny)) { if (!inside(w, nx, a.y)) ny = a.y; else if (!inside(w, a.x, ny)) nx = a.x; else { nx = a.x; ny = a.y; } }
    const step = Math.hypot(nx - a.x, ny - a.y); a.x = nx; a.y = ny; a.steps = (a.steps || 0) + step / 84; const v = step / dt; a.moving = v > 16;
    a.stuck = v < speed * .15 && left > 12 ? (a.stuck || 0) + dt : 0; if (a.stuck > .7) { a.ghost = 1; a.stuck = 0; }
    if (a.moving) { a.head = Math.atan2(a.vx, a.vy); if (Math.abs(a.vx) > 8) a.face = a.vx < 0 ? -1 : 1; } return false;
  }
  function face(a, rest, dt) { const want = a.moving ? a.head : rest; if (a.yaw == null) a.yaw = want; let d = (want - a.yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; a.yaw += d * Math.min(1, dt * 11); }
  const edge = (p, side, y) => ({ x: side ? p.W + 60 : -60, y });
  // where work is done: beside the pot, behind the counter, and the guests' side of the counter
  const pot = (z, n) => ({ x: z.x + [66, 14, 108][Math.min(2, n)] * z.scale, y: z.y + (60 + (n ? 14 : 0)) * z.scale });
  const desk = (p, c, n) => ({ x: c.x + ([0, 46, -46, 74][n] || 0) * p.scale, y: c.y - 36 * p.scale });
  const till = (p, c, n) => ({ x: clamp(c.x + [0, 56, -56][n], 40, p.W - 40), y: c.y + (p.tall && p.arranged && c.y > p.H * .62 ? -78 : 72) });
  function track(s, p, v, still) {   // what happened in the rules since the last picture
    const o = s.ops, now = new Set(o.ready), fresh = v.fresh;
    const cook = (menu, at) => { const q = { menu, at, state: 'pot', who: null, side: 0 }; v.dishes.push(q); return q; };
    for (const z of o.ready) if (!v.known.has(z)) { const q = cook(z.menu, s.time); if (fresh || still) q.state = 'shelf'; v.known.set(z, q); }
    const left = []; for (const [z, q] of v.known) if (!now.has(z)) { v.known.delete(z); left.push(q); }
    const take = menu => { const i = left.findIndex(q => q.menu === menu); return i < 0 ? null : left.splice(i, 1)[0]; };
    for (const f of s.fx) if (f.who && f.t > v.seen) {
      const a = v.guests.get(f.who); if (f.heart || !a || still) { v.tossed.push({ f, at: s.time, x: clamp(a?.x ?? p.hall.x, 40, p.W - 40), y: a?.y ?? p.hall.y }); if (a) a.hold = a.menu; else if (!f.heart) { const q = take(o.worker?.menu); if (q) q.who = 'away'; } if (still && a) { const q = take(a.menu); if (q) q.who = 'away'; } continue; }
      const menu = a.next || a.menu, q = take(menu) || cook(menu, s.time); q.who = f.who; q.fx = f; q.sold = s.time; q.side = a.side; a.due.push(q); a.next = a.q.items[0];
    }
    while ((o.bossServes || 0) > v.bossServes) { v.bossServes++; const q = left.shift() || cook(o.worker?.menu || s.boss?.menus[0], s.time); q.who = 'boss'; q.sold = s.time; }
    for (const q of left) q.who = 'away';   // the owner took it for a guest himself, or it got cold
    v.seen = s.time; v.fresh = false;
  }
  function carriers(s, p, v, still, dt) {
    const o = s.ops, e = o.errand, w = v.owner, service = v.crew.service, cooks = v.crew.cook, move = (a, to, speed) => go(a, to, still ? 1e9 : speed, dt, v.world), alone = !service.length;
    const stallOf = menu => p.stations.find(z => z.id === menu) || p.stations[0];
    for (const role of ['cook', 'service']) while (v.crew[role].length < o.crew[role]) { const n = v.crew.cook.length + v.crew.service.length, a = { ...edge(p, n % 2 === 0, p.tall ? p.hall.y - 20 : p.hall.y + 120), role, id: role === 'cook' ? v.crew.cook.length : v.crew.service.length + 3, job: null, wait: 0 }; if (v.start || still) a.settle = true; v.crew[role].push(a); }
    // what guests want that nobody has put on the counter yet, in the order the kitchen will make it
    const have = {}, need = []; for (const q of v.dishes) if (!q.who) have[q.menu] = (have[q.menu] || 0) + 1;
    for (const c of s.customers) { if (c.age <= .2 || c.id === e?.id) continue; if (have[c.menu] > 0) have[c.menu]--; else if (!need.includes(c.menu)) need.push(c.menu); }
    v.need = need; if (o.parts > v.last + .01) v.parts = o.parts; v.last = Math.max(0, o.parts);
    const hand = v.dishes.some(q => q.state === 'shelf' && !q.who && s.customers.some(c => c.menu === q.menu));
    const wait = () => v.dishes.filter(q => q.state === 'pot' && !q.by && q.who !== 'away');
    v.dishes = v.dishes.filter(q => !(q.who === 'away' && q.state !== 'hand'));
    const crew = service, rush = clamp(wait().length / Math.max(1, crew.length), 1, 2.2), pace = 250 * (1 + .025 * Math.min(20, s.lv.staff)) * (.6 + .4 * rush);
    const side = (a, c) => { if (a.end == null) a.end = (a.x < c.x ? -1 : 1) * (service.some(q => q !== a && q.end && (q.end < 0) === (a.x < c.x) && Math.abs(q.end) < 50) ? 78 : 44); return { x: c.x + a.end * p.scale, y: c.y - 36 * p.scale }; };
    const slot = (a, z) => { if (a.pot !== z.uid) { a.pot = z.uid; const used = [w, ...service].filter(q => q !== a && q.pot === z.uid).map(q => q.slot); a.slot = [0, 1, 2].find(i => !used.includes(i)) ?? 2; } return pot(z, a.slot); };
    const run = (a, n) => {   // one round: to the pot, wait for the food, carry it to the counter, put it down
      if (a.give) { a.gave += dt; if (!a.give.gone && a.gave < 2.6 && !still) { a.act = 'work'; a.rest = 0; a.carry = null; a.moving = false; return true; } a.give = null; }   // he hands it over himself
      if (!a.job) { const list = wait(); if (!list.length) return false; const most = Math.min(3, Math.ceil(list.length / crew.length)), first = list[0]; a.job = list.filter(q => q.menu === first.menu && q.side === first.side).slice(0, most); a.job.forEach(q => { q.by = a; }); a.leg = 'pot'; a.wait = 0; }
      const z = stallOf(a.job[0].menu), c = p.counters[a.job[0].side] || p.hall;
      if (a.leg === 'pot') { if (move(a, slot(a, z), pace)) { if (!a.wait) a.need = Math.max(.35, (a.job[0].who ? .8 : 1.15) - (a.heat === z.id ? a.stood : 0)) / (rush * rush); a.wait += dt; a.act = 'work'; if (a.wait > a.need || still) { a.leg = 'desk'; a.job.forEach(q => { q.state = 'hand'; }); } } else a.act = 'walk'; a.rest = -2.1; }
      else { a.pot = null; a.carry = a.job[0].menu; a.act = 'walk'; if (move(a, a === w ? desk(p, c, 0) : side(a, c), pace)) { a.job.forEach(q => { q.state = 'shelf'; q.by = null; }); if (alone) { a.give = a.job.find(q => q.who > 0) || null; a.gave = 0; } a.stood = 0; a.end = null; a.job = null; a.carry = null; a.act = 'idle'; } a.rest = 0; }
      return true;
    };
    const idle = (a, n) => {   // nothing to carry: hand over at the counter, or stand by the pot that is cooking
      a.carry = null; const c = p.counters[n % p.counters.length] || p.hall, z = need.length ? stallOf(need[n % need.length]) : p.stations[n % p.stations.length], sell = hand && alone;
      if (sell) a.pot = null; const there = move(a, sell ? desk(p, c, 0) : slot(a, z), 190); a.rest = sell ? 0 : -2.1; a.act = there ? sell || need.length ? 'work' : 'idle' : 'walk';
      if (there && !sell && need.length) { a.stood = a.heat === z.id ? (a.stood || 0) + dt : 0; a.heat = z.id; }
    };
    service.forEach((a, n) => { if (a.settle) { Object.assign(a, desk(p, p.counters[0], n + 1)); a.settle = false; } if (!run(a, n)) idle(a, n); face(a, a.rest || 0, still ? 1 : dt); });
    cooks.forEach((a, i) => { const z = p.stations[i % p.stations.length], to = { x: z.x - 60 * z.scale + Math.floor(i / p.stations.length) * 46, y: z.y + 58 * z.scale }; if (a.settle) { Object.assign(a, to); a.settle = false; } const busy = need.includes(z.id) || v.dishes.some(q => q.menu === z.id && q.state === 'pot'); a.busy = busy ? 1.2 : Math.max(0, (a.busy || 0) - dt); a.act = move(a, to, 200) ? (a.busy > 0 ? 'work' : 'idle') : 'walk'; face(a, .5, still ? 1 : dt); });
    // The owner moves only for a player-selected guest, post or ground destination.
    let to, act = 'idle'; w.id = 0;
    if (e) {
      v.ownerTo = null; v.ownerCommand = o.ownerCommand;
      if (w.job) { w.job.forEach(q => { q.by = null; if (q.state === 'hand') q.state = 'shelf'; }); w.job = null; }
      const a = v.guests.get(e.id), taken = e.cook <= e.start; w.carry = null;
      if (s.time < e.cook) { to = pot(stallOf(e.menu), 0); act = 'work'; w.rest = -2.1; } else if (taken && s.time < e.start + .45) { to = desk(p, p.counters[0], 0); w.rest = 0; } else { to = a ? { x: a.x - 46, y: a.y + 4 } : p.hall; w.carry = e.menu; w.rest = .9; }
      const d = Math.hypot(to.x - w.x, to.y - w.y); w.give = null; move(w, to, clamp(d * 1.2 / Math.max(.12, s.time < e.cook ? .5 : taken && s.time < e.start + .45 ? .35 : e.at - s.time - .25), 300, 640)); w.act = w.moving ? 'walk' : act;
      if (!service.length) for (const q of wait()) if (s.time - q.at > 1.6) q.state = 'shelf';   // his hands are full, so the kitchen passes it across
    } else {
      // No autonomous patrol or carrying: the owner only follows an explicit player order.
      w.carry = null; w.job = null; w.give = null;
      if (o.ownerCommand !== v.ownerCommand) {
        v.ownerCommand = o.ownerCommand; v.ownerTo = null;
        if (o.ownerPoint) v.ownerTo = { x: o.ownerPoint.u * p.W, y: o.ownerPoint.v * p.H };
        else if (o.focus === 'cook') v.ownerTo = slot(w, p.stations.find(z => String(z.uid) === o.ownerStation) || p.stations[0]);
        else if (o.focus === 'service') v.ownerTo = desk(p, p.counters[o.ownerCounter || 0] || p.hall, 0);
      }
      if (v.ownerTo) {
        if (move(w, v.ownerTo, 250)) v.ownerTo = null;
        w.act = w.moving ? 'walk' : o.focus === 'balanced' ? 'idle' : 'work';
      } else { w.vx = w.vy = 0; w.moving = false; w.act = o.focus === 'balanced' ? 'idle' : 'work'; }
      // The automated kitchen passes dishes across when no server is hired. It never moves the owner.
      if (!service.length) for (const q of wait()) if (s.time - q.at > 1.6 || still) q.state = 'shelf';
    }
    face(w, w.rest || 0, still ? 1 : dt);
    if (s.boss) { const at = { x: p.tall ? p.W - 54 : p.W - 70, y: p.hall.y + (p.tall ? 16 : -30) }; if (!v.boss) v.boss = v.start || still ? { ...at } : { ...edge(p, true, at.y) }; move(v.boss, at, 130); face(v.boss, -.5, still ? 1 : dt); } else v.boss = null;
    for (const q of v.dishes) if (q.who === 'boss' && (q.state === 'shelf' || s.time - q.sold > 6)) { q.gone = true; }
    v.dishes = v.dishes.filter(q => !q.gone);
  }
  function physicalView(s,p,v,still) {
    const f=g.NSTServiceFlow.init(s), now=s.time, dt=clamp(now-v.time,0,.2);v.time=now;v.need=[];v.more=0;v.fresh=false;
    const person=a=>({...p.map(a),id:a.id,artId:a.role==='cook'?20+Number(String(a.id).replace(/\D/g,'')):a.role==='service'?30+Number(String(a.id).replace(/\D/g,'')):0,role:a.role,moving:!still&&a.moving,steps:a.steps||0,yaw:a.yaw||0,carry:a.carry?.menu||null,act:a.act||'idle',job:a.job});
    v.owner=person(f.actors[0]);v.crew={cook:f.actors.filter(a=>a.role==='cook').map(person),service:f.actors.filter(a=>a.role==='service').map(person)};
    const here=new Set(s.customers.map(c=>c.id));
    for(const [id,a]of v.guests)if(!here.has(id)){v.guests.delete(id);v.gone.push({...a,at:now,happy:s.fx.some(q=>q.who===id),hold:a.menu});}
    for(const c of s.customers){if(!c.walker){v.more++;continue;}const a=person(c.walker);v.guests.set(c.id,{...a,q:c,left:c.left,menu:c.menu,count:c.items.length,due:[],side:c.counter||0,held:false});}
    for(const a of v.gone){a.x+=dt*(a.x<p.W/2?-160:160);a.moving=!still;}
    v.gone=v.gone.filter(a=>a.x>-90&&a.x<p.W+90&&now-a.at<15);
    v.dishes=s.ops.ready.map(q=>({...q,state:'pot'}));
    for(const fx of s.fx)if(!v.known.has(fx)){v.known.set(fx,true);const p0=p.map({x:fx.x,y:fx.y+40});v.tossed.push({f:fx,at:fx.t,x:p0.x,y:p0.y,px:p0.x,py:p0.y});}
    v.tossed=v.tossed.filter(q=>now-q.at<1.1);if(v.known.size>100)v.known=new Map(s.fx.map(q=>[q,true]));
    v.world={walls:wallsOf(p),people:[v.owner,...v.crew.cook,...v.crew.service,...v.guests.values()]};
    v.boss=s.boss?{...p.map(g.NSTServiceFlow.closestConnected(s,{x:1100,y:420})),moving:false,steps:0,yaw:0,hold:f.lastBossMenu||null}:null;
    return v;
  }
  const stockOnStage=(s,z)=>g.NSTServiceFlow?.active(s)?s.ops.ready.filter(q=>q.station===z.uid).length:z.stock;
  function animate(s, p, still) {
    if(g.NSTServiceFlow?.active(s))return physicalView(s,p,look(s),still);
    const v = look(s), dt = clamp(s.time - v.time, 0, .2); v.time = s.time; v.start = v.fresh && s.time > 1.5;
    if (!v.owner) v.owner = { ...desk(p, p.counters[0] || p.hall, 0), job: null, wait: 0 };
    v.world = { walls: wallsOf(p), people: [v.owner, ...v.crew.cook, ...v.crew.service, ...v.guests.values(), ...v.gone] };
    const topology = v.world.walls.map(b => b.join(',')).join('|');
    if (v.topology && v.topology !== topology) {
      // A player moved furniture (or resized the view). Never strand a person inside the new footprint.
      v.ownerTo = null;
      for (const a of v.world.people) {
        a.way = null;
        for (let n = 0; n < v.world.walls.length; n++) {
          const box = v.world.walls.find(b => inside(b, a.x, a.y)); if (!box) break;
          const edges = [{x:box[0]-6,y:a.y},{x:box[2]+6,y:a.y},{x:a.x,y:box[1]-6},{x:a.x,y:box[3]+6}].filter(q => q.x>12&&q.x<p.W-12&&q.y>100&&q.y<p.H-20&&!v.world.walls.some(b=>inside(b,q.x,q.y))).sort((u,z)=>Math.hypot(u.x-a.x,u.y-a.y)-Math.hypot(z.x-a.x,z.y-a.y));
          if (edges[0]) { a.x=edges[0].x;a.y=edges[0].y;a.vx=a.vy=0;a.moving=false; } else break;
        }
      }
    }
    v.topology = topology;
    track(s, p, v, still); carriers(s, p, v, still, dt);
    // the line: whoever has paid but not yet eaten keeps the place until the dish is in hand
    const seats = SEATS(p), here = new Set(s.customers.map(q => q.id)), all = s.customers.map(q => ({ id: q.id, q }));
    for (const [id, a] of v.guests) if (!here.has(id)) { if (a.due.length && !still) { a.held = true; all.push({ id, q: a.q, a }); } else { v.guests.delete(id); v.gone.push({ ...a, at: s.time, happy: a.held || a.left > .12 }); } }
    all.sort((m, n) => m.id - n.id); v.more = 0;
    // everybody keeps the spot he chose; only when a place at the front frees up does somebody from the back row move up
    const order = p.counters.length < 2 && p.tall ? [1, 2, 0, 3, 5, 6, 4, 7] : Array.from({ length: seats }, (_, i) => i), used = p.counters.map(() => new Set()); for (const a of v.guests.values()) used[a.side]?.add(a.rank);
    for (const { id, q } of all) {
      const c = q.counter || 0, mine = used[c] || used[0]; let a = v.guests.get(id), open = 0; while (mine.has(open)) open++;
      if (!a && open >= seats) { v.more++; continue; }
      const rank = a && (a.held || open > a.rank - 3 || s.time - a.sat < 2) ? a.rank : open; if (a && rank !== a.rank) { mine.delete(a.rank); a.rank = rank; a.sat = s.time; } mine.add(rank);
      const seatAt = seat(p, s, q, order[rank]), cc = p.counters[c] || p.hall;
      if (!a) { a = v.start || still ? { ...seatAt } : p.tall ? edge(p, id % 2 === 0, p.H - 60) : edge(p, true, seatAt.y + 30); a.due = []; a.side = c; a.rank = rank; a.sat = s.time; v.guests.set(id, a); v.world.people.push(a); }
      a.q = q; if (!a.held) a.left = q.left; if (!a.due.length) a.next = null;
      const dish = a.due[0], ready = dish && dish.state === 'shelf'; let to = seatAt;
      if (dish && a.till == null) { const taken = [...v.guests.values()].filter(q => q.side === c && q.till != null).map(q => q.till); a.till = [0, 1, 2].find(i => !taken.includes(i)) ?? null; }   // paid: come up to the counter
      if (!dish) a.till = null; else if (a.till != null) to = till(p, cc, a.till);
      const there = go(a, to, still ? 1e9 : dish ? 235 : 205, dt, v.world);
      if (dish && ((ready && a.till != null && there && (a.pause = (a.pause || 0) + dt) > .22) || s.time - dish.sold > 7)) { a.due.shift(); a.pause = 0; a.hold = dish.menu; dish.gone = true; if (dish.by) { dish.by.job = dish.by.job.filter(z => z !== dish); if (!dish.by.job.length) dish.by.job = null; } v.tossed.push({ f: dish.fx, at: s.time, x: clamp(a.x + 58, 40, p.W - 40), y: a.y + 46, px: a.x, py: a.y }); }
      a.menu = a.due[0]?.menu ?? a.q.menu ?? a.hold; a.count = a.due.length + (a.held ? 0 : a.q.items.length);
      face(a, dish && a.till != null ? Math.PI : clamp((cc.x - a.x) / 260, -.6, .6), still ? 1 : dt);
    }
    v.dishes = v.dishes.filter(q => !q.gone);
    for (const a of v.gone) { if (s.time - a.at > .45) { a.out ||= p.tall || !a.hold ? { x: a.x < p.W * .5 ? -80 : p.W + 80, y: a.y + 12 } : { x: -80, y: p.H - 74 }; go(a, a.out, still ? 1e9 : 215, dt, v.world); } else a.moving = false; face(a, a.yaw || 0, still ? 1 : dt); }
    v.gone = v.gone.filter(a => a.x > -70 && a.x < p.W + 70 && s.time - a.at < 14).slice(-14);
    v.tossed = v.tossed.filter(q => s.time - q.at < 1.1);
    return v;
  }
  // what guests have paid but not yet collected: the purse on screen waits for the hand-over
  function due(s) { if(g.NSTServiceFlow?.active(s))return 0;const v = looks.get(s); let n = 0; if (v && s.phase === 'playing') for (const a of v.guests.values()) for (const q of a.due) n += q.fx?.value || 0; return n; }
  const shelf = (v, i) => v.dishes.filter(q => q.state === 'shelf' && q.side === i);
  // a bar over the pot that is cooking what the next guest wants
  function cooking(c, s, p, v) {
    if(g.NSTServiceFlow?.active(s)){for(const a of s.ops.flow?.actors||[]){const j=a.job;if(j?.phase==='cooking'){const z=p.stations.find(q=>q.uid===j.station);if(z)bar(c,z.x,z.y-98*z.scale,clamp(j.elapsed/j.duration,0,1));}}return;}
    const bars = new Map(), id = v.need[0]; if (id && v.parts > .25 && v.last > 0) bars.set(id, .75 * (1 - v.last / v.parts));   // the last quarter is dishing up
    for (const a of [v.owner, ...v.crew.service]) if (a.job && a.leg === 'pot' && !a.moving && a.need) bars.set(a.job[0].menu, .75 + .25 * a.wait / a.need);
    for (const [menu, f] of bars) { const z = p.stations.find(q => q.id === menu); if (z) bar(c, z.x, z.y - 98 * z.scale, clamp(f, 0, 1)); }
  }
  function bar(c, x, y, f) { const w = 74; c.fillStyle = '#141b22'; c.beginPath(); c.roundRect(x - w / 2 - 3, y - 3, w + 6, 16, 8); c.fill(); c.fillStyle = '#ffb648'; c.beginPath(); c.roundRect(x - w / 2, y, Math.max(10, w * f), 10, 5); c.fill(); }

  // ---- what a finger can reach, nearest first
  function hits(s, w, h) {
    if (s.quality !== 3) return [];
    const p = place(s, w, h), v = look(s), out = [], add = (kind, id, x, y, r) => out.push({ kind, id, x: x * p.k, y: y * p.k, r: Math.max(24, r * p.k) });
    s.gulls.forEach((b, i) => { const q = gull(p, b, i); add('gull', i, q.x, q.y, 46); });
    s.pickups.slice(0, 6).forEach((b, i) => { const q = coin(p, i); add('coin', i, q.x, q.y, 30); });
    for (const [id, a] of v.guests) if (!a.held) add('guest', id, a.x, a.y - 34, 62);
    for (const z of p.stations) add('station', String(z.uid), z.x, z.y - 24 * z.scale, 84 * z.scale);
    p.counters.forEach((c, i) => add('counter', 'c' + i, c.x, c.y - 8, 74 * p.scale));
    return out;
  }
  function hit(s, w, h, x, y, equipmentOnly = false) {
    const order = { gull: 0, coin: 1, guest: 2, station: 3, counter: 3 };
    return hits(s, w, h).filter(q => (!equipmentOnly || q.kind === 'station' || q.kind === 'counter') && Math.hypot(q.x - x, q.y - y) < q.r).sort((a, b) => order[a.kind] - order[b.kind] || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;
  }
  function layoutSpots(s,w,h,id) {const p=place(s,w,h);return NSTEngine.layoutSlots.map((q,slot)=>({slot,x:p.map(q).x*p.k,y:p.map(q).y*p.k,...NSTEngine.layoutQuote(s,id,slot)}));}
  function command(s, w, h, x, y, q) {
    if (!NSTEngine.managed(s) || s.phase !== 'playing' || ![w,h,x,y].every(Number.isFinite) || w<=0 || h<=0) return false;
    const p = place(s, w, h), o = s.ops;
    if (q?.kind === 'station' || q?.kind === 'counter') {
      const ok=NSTEngine.focus(s,q.kind==='station'?'cook':'service',true);if(ok){if(q.kind==='station')o.ownerStation=String(q.id);else o.ownerCounter=Number(String(q.id).slice(1));}return ok;
    }
    const to = { x: clamp(x / p.k, 20, p.W - 20), y: clamp(y / p.k, 115, p.H - 32) };
    if (wallsOf(p).some(box => inside(box, to.x, to.y))) return false;
    // Moving elsewhere is a new explicit order, not an implicit continuation of a guest errand.
    if((o.errand||o.errands?.length)&&!g.NSTServiceFlow?.active(s))return false;
    if(g.NSTServiceFlow?.active(s)){const top=p.tall?Math.max(138,p.H*.19):p.H*.33;NSTEngine.point(s,150+(to.x-(p.tall?78:110))/(p.W-(p.tall?156:320))*1000,150+(to.y-top)/(p.H*(p.tall?.5:.52))*p.span,false);}
    o.focus = 'balanced'; o.ownerPoint = { u: to.x / p.W, v: to.y / p.H }; o.ownerCommand = (o.ownerCommand || 0) + 1;
    return true;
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
  // a word with a plate of its own: it is read over the counter and its sign as well as over the street
  function hintTag(c, text, x, y, size) { c.font = '800 ' + size + 'px system-ui,sans-serif'; const w = c.measureText(text).width + 26, h = size + 13, top = y - size - 3; c.fillStyle = '#16222b'; c.strokeStyle = '#ffd57c'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - w / 2, top, w, h, 11); c.fill(); c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe9b4'; c.fillText(text, x, top + h / 2 + 1); c.textBaseline = 'alphabetic'; }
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
  function bubble(c, a, p, s, order, still, v, bars) {
    if (a.held && a.till != null) return;   // paid and on the way to the counter
    const q = a.q, late = q.left < 8 && !a.held, x = a.x, y = a.y - (p.crowd ? 82 : 96) + (late && !still ? Math.sin(s.time * 16) * 2 : 0), n = a.count, wide = n > 1 ? 74 : 54;
    // on a busy night somebody still walking to a table keeps the order to themselves while it would lie over the order of one who sits (or came first)
    const near = z => z !== a && !z.held && Math.abs(z.x - x) < (p.crowd ? 58 : 70) && Math.abs(z.y - a.y) < (p.crowd ? 40 : 48);
    const wait = !order && !a.held && !!g.NSTServiceFlow?.active(s) && !q.arrived && [...v.guests.values()].some(z => near(z) && (z.q.arrived || z.q.id < q.id)); a.hush = still ? +wait : clamp((a.hush || 0) + (wait ? .2 : -.2), 0, 1);
    // somebody passes behind with a dish in hand: the bubble thins out so that the food shows
    const cover = !late && !order && [...v.guests.values(), ...v.gone].some(z => z !== a && z.hold && z.happy !== false && Math.abs(z.x - x) < 66 && Math.abs(z.y - y) < 44); a.thin = clamp((a.thin || 0) + (cover ? .12 : -.12), 0, 1); c.save(); c.globalAlpha = (1 - a.thin * .75) * (1 - a.hush);
    if (p.crowd) { c.translate(x, y + 28); c.scale(.8, .8); c.translate(-x, -y - 28); }   // a full street: the bubble keeps clear of the face behind it
    c.fillStyle = late ? '#ffe0d2' : '#fff4df'; c.strokeStyle = order ? '#ffc04f' : late ? '#e26a50' : '#3a4448'; c.lineWidth = order ? 5 : 2.5;
    c.beginPath(); c.roundRect(x - wide / 2, y - 24, wide, 44, 13); c.moveTo(x - 6, y + 20); c.lineTo(x, y + 28); c.lineTo(x + 6, y + 20); c.fill(); c.beginPath(); c.roundRect(x - wide / 2, y - 24, wide, 44, 13); c.stroke();
    if (!live() || !g.NST3.icon(c, n > 1 ? x - 14 : x, y - 2, a.menu, .95)) g.NSTArt.food(c, n > 1 ? x - 14 : x, y - 3, a.menu, 1.12);
    if (n > 1) { c.font = '800 ' + (p.crowd ? 24 : 20) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a2a22'; c.fillText('×' + n, x + 20, y - 1); }
    c.restore(); if (a.hush > .5) return; const full = Math.max(1, q.left + q.age), bar = () => { c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 27, a.y + (p.crowd ? 34 : 40), 54, 7, 3.5); c.fill(); c.fillStyle = late ? '#ee7e61' : '#93cda6'; c.beginPath(); c.roundRect(x - 27, a.y + (p.crowd ? 34 : 40), Math.max(6, 54 * q.left / full), 7, 3.5); c.fill(); };
    if (bars) bars.push(bar); else bar();   // in the drawn picture a table stands in front of the guest: the bar is drawn after it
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
    for (const z of p.stations) d.stall('s' + z.uid, z.x, z.y, z.scale, { ...base, menu: z.id, level: s.lv.fire, stock: stockOnStage(s,z.z), label: t[z.id] });
    p.counters.forEach((q, i) => d.counter('c' + i, q.x, q.y, p.scale, { ...base, label: t.counter + (p.counters.length > 1 ? ' ' + (i + 1) : ''), shelf: shelf(v, i).slice(0, 5).map(z => z.menu) }));
    for (const a of [...v.crew.cook, ...v.crew.service]) helper(a.x, a.y, a.role, a.artId??a.id, { work: a.act === 'work' && !a.moving, walk: a.moving, steps: a.steps, carry: a.carry, yaw: a.yaw });
    const list = o.errands || [];
    for (const [id, q] of v.guests) { if(g.NSTServiceFlow?.active(s)&&q.q.arrived)d.table(q.x,q.y+38,.75);const order = o.errand?.id === id || list.includes(id); d.person(q.x, q.y, p.guest, { ...base, role: 'guest', id, hat: id % 5 === 0, mood: q.held ? 'happy2' : q.q.left < 8 ? 'angry' : 'waiting', walk: q.moving, steps: q.steps, carry: q.hold, yaw: q.yaw }); if (order || (q.q.left < 8 && !q.held)) d.guests(q.x, q.y, order); }
    for (const q of v.gone) d.person(q.x, q.y, p.guest, { ...base, role: 'guest', id: q.q.id, hat: q.q.id % 5 === 0, mood: q.happy ? 'happy' : 'angry', carry: q.happy ? q.hold : null, walk: q.moving, steps: q.steps, yaw: q.yaw });
    const w = v.owner; d.person(w.x, w.y, 1.38, { ...base, role: 'owner', id: 0, mood: 'happy2', walk: w.moving, steps: w.steps, work: w.act === 'work' && !w.moving, carry: w.carry, yaw: w.yaw });
    if (v.boss) d.person(v.boss.x, v.boss.y, 1.75, { ...base, walk: v.boss.moving, steps: v.boss.steps, yaw: v.boss.yaw, role: 'guest', id: 99, hat: true, mood: s.boss.done ? 'happy' : 'waiting', carry: g.NSTServiceFlow?.active(s)?v.boss.hold:s.boss.menus[0] });
    s.pickups.slice(0, 6).forEach((_, i) => { const q = coin(p, i); d.coin(q.x, q.y, i, still); });
    s.gulls.forEach((b, i) => { const q = gull(p, b, i); d.gull(q.x, q.y, clamp(1 - b.age / 4, 0, 1), still); });
    for (const q of v.tossed) { if (!q.f) continue; if (!q.popped) { q.popped = true; if (!still) d.pop(q.px ?? q.x, q.py ?? q.y, q.f.heart ? '#ff9d8e' : '#ffd860', q.f.heart ? 14 : 8); } }
  }
  // the count of the big regular: over the head, or beside it while somebody's order hangs there. It moves over only when the place stays taken for a moment
  const BESIDE = [[0, 0], [96, 44], [-96, 44]];
  function bossSpot(s, p, v, x, y, still) {
    const hit = ([dx, dy]) => { const X = x + dx, Y = y + dy; return X - 48 < 0 || X + 48 > p.W || [...v.guests.values()].some(a => { if (a.held) return false; const w = (a.count > 1 ? 74 : 54) * (p.crowd ? .4 : .5), top = a.y - (p.crowd ? 96 : 120), foot = a.y - (p.crowd ? 54 : 68); return Math.abs(a.x - X) < w + 46 && top < Y - 92 && foot > Y - 132; }); };
    const free = () => { const i = BESIDE.findIndex(q => !hit(q)); return i < 0 ? 0 : i; }, q = v.tag || (v.tag = { i: free(), at: null });
    if (hit(BESIDE[q.i])) { q.at ??= s.time; if (still || s.time - q.at > .5 || s.time < q.at) { q.i = free(); q.at = null; } } else q.at = null;
    const [dx, dy] = BESIDE[q.i]; q.dx = still || q.dx == null ? dx : q.dx + (dx - q.dx) * .2; q.dy = still || q.dy == null ? dy : q.dy + (dy - q.dy) * .2;
    return { x: x + q.dx, y: y + q.dy };
  }
  const bossBar = (c, s, p, boss, v, still) => { const at = bossSpot(s, p, v, boss?.x ?? (p.tall ? p.W - 54 : p.W - 70), boss?.y ?? (p.hall.y + (p.tall ? 16 : -30)), still), x = at.x, y = at.y, f = clamp(s.boss.served / s.boss.need, 0, 1); c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 46, y - 104, 92, 12, 6); c.fill(); c.fillStyle = s.boss.done ? '#9bdba6' : '#ffc25c'; c.beginPath(); c.roundRect(x - 46, y - 104, Math.max(12, 92 * f), 12, 6); c.fill(); words(c, s.boss.done ? '♥' : s.boss.served + '/' + s.boss.need, x, y - 112, '#ffe6ae', 20, 96); };
  function signs(c, s, p, v, still) {
    const o = s.ops, list = o.errands || []; cooking(c, s, p, v); { const n = shelf(v, 0).length; if (n > 5) words(c, '+' + (n - 5), p.hall.x + 84 * p.scale, p.hall.y - 42 * p.scale, '#ffe6ae', 20); }
    const lit = id => o.errand?.id === id || list.includes(id);
    // the lit order, the one being fetched, is never under a neighbour's
    for (const [id, q] of [...v.guests].sort((m, n) => lit(m[0]) - lit(n[0]) || m[1].y - n[1].y)) bubble(c, q, p, s, lit(id), still, v);
    for (const q of v.gone) if (q.happy) heart(c, q.x + 24, q.y - 66 - (s.time - q.at) * 14, 8, '#ff9d8e'); if (s.boss) bossBar(c, s, p, g.NSTServiceFlow?.active(s)?v.boss:null, v, still);
  }
  function render(c, s, t, still, style = {}, ui = {}) {
    const el = c.canvas, r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const d = Math.min(2, g.devicePixelRatio || 1), cw = Math.round(r.width * d), ch = Math.round(r.height * d); if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
    const p = place(s, r.width, r.height), v = animate(s, p, still), a = g.NSTArt, o = s.ops, time = still ? 0 : s.time, phase = still ? 0 : (s.time * 2.4) % 1;
    c.setTransform(cw / p.W, 0, 0, cw / p.W, 0, 0); const three = live() && g.NST3.frame(el, p, { chapter: NSTEngine.chapter(s.night).id, style, still }, d => figures(d, s, t, p, v, still, style));
    // Composite the actual WebGL frame and HUD in one canvas: WebKit may drop the separate GPU layer under a transparent 2D HUD.
    if (three) { c.clearRect(0, 0, p.W, p.H + 2);c.drawImage(g.NST3.stage.canvas,0,0,p.W,p.H); signs(c, s, p, v, still); }
    else {
    floor(c, s, p, style);
    // where the owner stands to help
    if (o.focus !== 'balanced') { const q = o.focus === 'cook' ? p.kitchen : p.hall, m = c.createRadialGradient(q.x, q.y + 30, 20, q.x, q.y + 30, 210); m.addColorStop(0, '#ffd98a40'); m.addColorStop(1, '#ffd98a00'); c.fillStyle = m; c.fillRect(q.x - 210, q.y - 180, 420, 420); }
    const cast = [], bars = [];
    passersby(cast, a, s, p, still, style);
    for (const z of p.stations) cast.push([z.y + 40 * z.scale, () => { c.save(); c.translate(z.x, z.y); c.scale(z.scale, z.scale); a.stall(c, 0, 0, { menu: z.id, level: s.lv.fire, stock: stockOnStage(s,z.z), cook: z.z.clock, label: t[z.id], time, style }); c.restore(); }]);
    p.counters.forEach((q, i) => cast.push([q.y + 30, () => { c.save(); c.translate(q.x, q.y); c.scale(p.scale, p.scale); a.counter(c, 0, 0, { label: t.counter + (p.counters.length > 1 ? ' ' + (i + 1) : ''), time, style }); const all = shelf(v, i); all.slice(0, 5).forEach((z, k) => { const x = -54 + k * 25; for (const [rx, ry, col] of [[13, 4.6, '#fff2d8'], [11.6, 3.6, '#2f6796']]) { c.fillStyle = col; c.beginPath(); c.ellipse(x, -41, rx, ry, 0, 0, TAU); c.fill(); } a.food(c, x, -49, z.menu, .95); }); c.restore(); if (all.length > 5) words(c, '+' + (all.length - 5), q.x + 84 * p.scale, q.y - 42 * p.scale, '#ffe6ae', 20); }]));
    const helper = (x, y, role, action, variant, extra) => cast.push([y, () => a.actor(c, x, y, { kind: 'helper', role, action, phase, scale: 1.15, variant, style, ...extra })]);
    for (const w of [...v.crew.cook, ...v.crew.service]) helper(w.x, w.y, w.role, w.moving ? 'walk' : w.act === 'walk' ? 'idle' : w.act, w.artId??w.id, { carrying: w.carry || undefined, phase: (w.steps || 0) % 1 });
    const list = o.errands || [];
    if(g.NSTServiceFlow?.active(s))for(const q of v.guests.values())if(q.q.arrived)cast.push([q.y+30,()=>{c.fillStyle='#424852';c.fillRect(q.x-4,q.y+35,8,24);c.fillStyle='#c79862';c.beginPath();c.ellipse(q.x,q.y+31,27,12,0,0,TAU);c.fill();c.strokeStyle='#efc68b';c.lineWidth=2;c.stroke();}]);
    for (const [id, q] of v.guests) cast.push([q.y, () => { a.actor(c, q.x, q.y, { kind: 'customer', variant: id, hat: id % 5 === 0, mood: q.held ? 'happy' : q.q.left < 8 ? 'angry' : 'waiting', action: q.moving ? 'walk' : 'idle', carrying: q.hold || undefined, phase: (q.steps || 0) % 1, scale: p.guest, style }); bubble(c, q, p, s, o.errand?.id === id || list.includes(id), still, v, bars); }]);
    for (const q of v.gone) cast.push([q.y, () => { a.actor(c, q.x, q.y, { kind: 'customer', variant: q.q.id, hat: q.q.id % 5 === 0, mood: q.happy ? 'happy' : 'angry', action: q.moving ? 'walk' : 'idle', carrying: (q.happy && q.hold) || undefined, phase: (q.steps || 0) % 1, scale: p.guest, style }); if (q.happy) heart(c, q.x + 24, q.y - 66 - (s.time - q.at) * 14, 8, '#ff9d8e'); else { c.strokeStyle = '#e88469'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(q.x - 12 + i * 12, q.y - 66); c.lineTo(q.x - 12 + i * 12, q.y - 76); c.stroke(); } } }]);
    cast.push([v.owner.y + .5, () => { const w = v.owner; c.fillStyle = '#ffd88a30'; c.beginPath(); c.ellipse(w.x, w.y + 46, 44, 13, 0, 0, TAU); c.fill(); a.actor(c, w.x, w.y, { kind: 'vendor', role: 'manager', action: w.moving ? 'walk' : w.act === 'walk' ? 'idle' : w.act, carrying: w.carry || undefined, phase: (w.steps || 0) % 1, scale: 1.5, style }); }]);
    if (v.boss) { const { x, y } = v.boss; cast.push([y, () => { a.actor(c, x, y, { kind: 'customer', variant: 99, hat: true, mood: s.boss.done ? 'happy' : 'waiting', action: v.boss.moving ? 'walk' : 'idle', carrying: g.NSTServiceFlow?.active(s)?v.boss.hold:s.boss.menus[0], phase, scale: 1.75, style }); const f = clamp(s.boss.served / s.boss.need, 0, 1); c.fillStyle = '#1d282b'; c.beginPath(); c.roundRect(x - 46, y - 104, 92, 12, 6); c.fill(); c.fillStyle = s.boss.done ? '#9bdba6' : '#ffc25c'; c.beginPath(); c.roundRect(x - 46, y - 104, Math.max(12, 92 * f), 12, 6); c.fill(); words(c, s.boss.done ? '♥' : s.boss.served + '/' + s.boss.need, x, y - 112, '#ffe6ae', 20, 96); }]); }
    cast.sort((m, n) => m[0] - n[0]); for (const q of cast) q[1](c); for (const bar of bars) bar(); cooking(c, s, p, v);
    }
    if (v.more) { const say = ko(t) ? '대기 ' + v.more + '명' : v.more + ' waiting'; c.font = '800 25px system-ui,sans-serif'; words(c, say, p.W - 14 - c.measureText(say).width / 2, p.H - 20, '#e9f3ee', 25); } // the guests who do not fit on the street: in words, since a bare “+27” read like coins
    if (!three) s.pickups.slice(0, 6).forEach((_, i) => { const q = coin(p, i), y = q.y - (still ? 0 : Math.abs(Math.sin(s.time * 3 + i)) * 5); c.fillStyle = '#a8792f'; c.beginPath(); c.arc(q.x, y + 2, 12, 0, TAU); c.fill(); c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(q.x, y, 12, 0, TAU); c.fill(); c.fillStyle = '#fff1bd'; c.beginPath(); c.arc(q.x - 3, y - 3, 4, 0, TAU); c.fill(); });
    if (!three) s.gulls.forEach((b, i) => { const q = gull(p, b, i), f = still ? 0 : Math.sin(s.time * 11) * 9; c.save(); c.translate(q.x, q.y); c.fillStyle = '#ff9e7430'; c.beginPath(); c.arc(0, 0, 40, 0, TAU); c.fill(); c.strokeStyle = '#ff9e74'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 40, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - b.age / 4, 0, 1)); c.stroke(); c.fillStyle = '#f6f2e6'; c.beginPath(); c.ellipse(0, 4, 17, 11, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-6, 2); c.lineTo(-30, -8 - f); c.lineTo(-2, -6); c.moveTo(6, 2); c.lineTo(30, -8 - f); c.lineTo(2, -6); c.fill(); c.fillStyle = '#8c99a0'; c.beginPath(); c.ellipse(-26, -7 - f, 6, 3, .4, 0, TAU); c.ellipse(26, -7 - f, 6, 3, -.4, 0, TAU); c.fill(); c.fillStyle = '#e8a24a'; c.beginPath(); c.moveTo(-3, 8); c.lineTo(3, 8); c.lineTo(0, 17); c.fill(); c.fillStyle = '#2b3338'; c.beginPath(); c.arc(-5, 1, 2, 0, TAU); c.arc(5, 1, 2, 0, TAU); c.fill(); c.restore(); });
    weather(c, s, p, still);
    for (const q of v.tossed) { if (!q.f) continue; const age = s.time - q.at; if (!q.rung) { q.rung = true; g.NSTStage.onpaid?.(); } c.globalAlpha = clamp((1.1 - age) * 2.4, 0, 1); words(c, '+' + NSTEcon.compact(q.f.value), q.x, q.y - 118 - age * 46, q.f.heart ? '#ffc9b8' : '#ffe39a', q.f.heart ? 32 : 27); if (q.f.heart) heart(c, q.x + 44, q.y - 128 - age * 46, 10, '#ff8f80'); c.globalAlpha = 1; }
    if (ui.teach) { // the words climb over any neighbour's order bubble instead of covering it; of all who wait, the one whose words stay closest is shown, and stays the one
      const all = [...v.guests.values()], wait = all.filter(z => !z.moving && !z.held), climb = q => { const x = clamp(q.x, 80, p.W - 80); let y = q.y - 138; for (const o of all.filter(o => o !== q && !o.held && Math.abs(o.x - x) < 108).sort((m, n) => n.y - m.y)) if (y > o.y - 142 && y - 24 < o.y - 66) y = o.y - 142; return y; }, far = q => q.y - 138 - climb(q);
      let q = wait.find(z => z.q.id === v.shown); if (!q || far(q) > 0) q = wait.slice().sort((m, n) => far(m) - far(n))[0]; v.shown = q && q.q.id; if (q) { const z = still ? .5 : (s.time * .9) % 1; c.strokeStyle = '#ffd57c'; c.globalAlpha = 1 - z; c.lineWidth = 6; c.beginPath(); c.arc(q.x, q.y - 34, 40 + z * 34, 0, TAU); c.stroke(); c.globalAlpha = 1;
      hintTag(c, ko(t) ? '눌러 보세요' : 'Tap me', clamp(q.x, 86, p.W - 86), Math.max(44, climb(q)), 25); } }
    for (const q of ui.taps || []) { const z = (ui.now - q.at) / 320; if (z < 1) { c.globalAlpha = 1 - z; c.strokeStyle = '#fff0c4'; c.lineWidth = 4; c.beginPath(); c.arc(q.x / p.k, q.y / p.k, 14 + z * 34, 0, TAU); c.stroke(); c.globalAlpha = 1; } }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  // a still picture for the title card
  let shown = null; const again = () => { if (shown && shown[0].canvas.isConnected && shown[0].canvas.clientWidth) poster(...shown); };
  if (g.NST3) g.NST3.ready = again;
  const POSTER_W = 560;
  function poster(c, t, style = {}) {
    shown = [c, t, style]; if (live() && c.canvas.clientWidth) { const q = c.canvas.clientWidth / Math.max(1, c.canvas.clientHeight), h = Math.max(330, POSTER_W / q), w = h * q, x = w / 2, y = h * (q > 1.7 ? .52 : .6);
      if (g.NST3.poster(c.canvas, w, h, { chapter: 1 }, d => { [['tteok', -205], ['odeng', 0], ['fishbun', 205]].forEach(([id, dx], i) => d.stall('p' + i, x + dx, y - (dx ? 22 : 6), dx ? .9 : 1.05, { menu: id, level: 3, stock: 4, label: t[id], still: true })); d.person(x, y + 100, 1.35, { role: 'owner', id: 0, mood: 'happy2', carry: 'odeng', still: true }); d.person(x - 116, y + 104, 1.2, { role: 'guest', id: 1, mood: 'happy', yaw: .4, still: true }); d.person(x + 122, y + 106, 1.2, { role: 'guest', id: 5, hat: true, mood: 'happy', yaw: -.4, still: true }); })) return; }
    const el = c.canvas, r = el.getBoundingClientRect(), d = Math.min(2, g.devicePixelRatio || 1); el.width = Math.round(r.width * d); el.height = Math.round(r.height * d); if (!el.width) return;
    const q = r.width / Math.max(1, r.height), H = Math.max(330, POSTER_W / q), W = H * q, a = g.NSTArt, x = W / 2, y = H * (q > 1.7 ? .54 : .6); c.setTransform(el.width / W, 0, 0, el.width / W, 0, 0);
    a.ground(c, { width: W, height: H, chapter: 1, time: 0, style }); const m = c.createRadialGradient(x, y, 20, x, y, 260); m.addColorStop(0, '#ffcf7a55'); m.addColorStop(1, '#ffcf7a00'); c.fillStyle = m; c.fillRect(0, 0, W, H);
    [['tteok', -205], ['odeng', 0], ['fishbun', 205]].forEach(([id, dx]) => { c.save(); c.translate(x + dx, y - (dx ? 14 : 0)); c.scale(dx ? .86 : 1.08, dx ? .86 : 1.08); a.stall(c, 0, 0, { menu: id, level: 3, stock: 4, label: t[id], time: 1, style }); c.restore(); });
    a.actor(c, x + 6, y + 96, { kind: 'vendor', role: 'manager', action: 'serve', carrying: 'odeng', scale: 1.5, style }); a.actor(c, x - 120, y + 100, { kind: 'customer', variant: 1, mood: 'happy', scale: 1.2 }); a.actor(c, x + 130, y + 102, { kind: 'customer', variant: 2, hat: true, mood: 'happy', scale: 1.2 }); heart(c, x + 158, y + 30, 9, '#ff9d8e'); c.setTransform(1, 0, 0, 1, 0, 0);
  }
  g.NSTStage = { command, layoutSpots, render, hits, hit, poster, place, due, bossSpot, follow: (s, w, h, still) => animate(s, place(s, w, h), !!still) };
})(globalThis);
