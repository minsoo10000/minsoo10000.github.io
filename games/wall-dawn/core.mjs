/* 성벽의 새벽 · Walls at Dawn — the rules. No browser, no network, the same seed and commands give the same game.
 * A run: a small field with a keep in the middle. By day you build; at night creatures walk in from the edges and
 * break whatever stands between them and the keep. Ten nights wins the place; after that you may go on without end.
 * Commands answer { ok } or { ok:false, error } where error is a short code that i18n.mjs turns into words. */

export const W = 11, H = 15, CELLS = W * H, TPS = 20, NIGHTS = 10, KEEP = { x: 5, y: 7 };
export const SIDES = ['top', 'right', 'bottom', 'left'];
export const GROUND = { grass: 0, rock: 1, water: 2, tree: 3, ore: 4 };
export const idx = (x, y) => y * W + x;
export const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < W && y >= 0 && y < H;
/** The outermost ring stays open so that creatures always have somewhere to come in. */
export const buildable = (x, y) => inside(x, y) && x > 0 && y > 0 && x < W - 1 && y < H - 1;
export const passable = t => t === GROUND.grass || t === GROUND.ore;

export const KINDS = {
  wall: { cost: 12 },
  arrow: { cost: 45, dmg: 10, period: 14, range: 2.9, hp: 110, tower: true },
  cannon: { cost: 85, dmg: 24, period: 40, range: 2.8, splash: 1.1, hp: 130, tower: true },
  frost: { cost: 65, dmg: 3, period: 24, range: 2.3, slow: 0.45, hp: 110, tower: true },
  mine: { cost: 55, income: 1.5, hp: 100 }
};
export const BUILD_ORDER = ['wall', 'arrow', 'cannon', 'frost', 'mine'];
export const BRANCH_LEVEL = 3; // a tower's third level asks for one of two shapes

export const ENEMIES = {
  shade: { hp: 34, speed: 0.85, hit: 9, period: 20, bounty: 2, threat: 1 },
  wolf: { hp: 24, speed: 1.6, hit: 6, period: 14, bounty: 2, threat: 1.1 },
  bat: { hp: 20, speed: 1.15, hit: 7, period: 20, bounty: 3, threat: 1.6, flies: true },
  thrower: { hp: 52, speed: 0.7, hit: 15, period: 40, bounty: 5, threat: 3, range: 2.4 },
  bomber: { hp: 46, speed: 1.0, hit: 95, period: 1, bounty: 5, threat: 3, bursts: true },
  brute: { hp: 180, speed: 0.5, hit: 30, period: 32, bounty: 9, threat: 5.5 },
  giant: { hp: 650, speed: 0.4, hit: 42, period: 32, bounty: 60, threat: 22, boss: true },
  devourer: { hp: 1700, speed: 0.36, hit: 65, period: 30, bounty: 150, threat: 45, boss: true }
};

// Five places. `count` and `hp` scale the creatures; later places are meant to need permanent upgrades.
export const STAGES = [
  { id: 'meadow', count: 1, hp: 1, hit: 1, foes: ['shade', 'wolf', 'brute'], rocks: 2, water: 0, trees: 14, ore: 3 },
  { id: 'river', count: 1.1, hp: 1.35, hit: 1.15, foes: ['shade', 'wolf', 'bat', 'brute'], rocks: 2, water: 3, trees: 8, ore: 3 },
  { id: 'canyon', count: 1.2, hp: 1.75, hit: 1.3, foes: ['shade', 'wolf', 'thrower', 'brute'], rocks: 26, water: 0, trees: 2, ore: 4 },
  { id: 'snow', count: 1.3, hp: 2.3, hit: 1.5, foes: ['shade', 'wolf', 'bat', 'bomber', 'brute'], rocks: 8, water: 2, trees: 12, ore: 3 },
  { id: 'ruins', count: 1.4, hp: 3.0, hit: 1.75, foes: ['shade', 'wolf', 'bat', 'thrower', 'bomber', 'brute'], rocks: 10, water: 2, trees: 6, ore: 4 }
];
const FIRST_NIGHT = { shade: 1, wolf: 2, bat: 3, brute: 4, thrower: 4, bomber: 6 };

// Picked one of three at each dawn. They last for the run and stack.
export const PERKS = ['stakes', 'thorns', 'whet', 'powder', 'winter', 'pickaxe', 'hands', 'purse', 'keep', 'reach', 'bounty', 'masonry'];
// Bought with dawnlight between runs. No top level.
export const UPGRADES = ['gold', 'wall', 'tower', 'mine', 'repair'];

export function hashSeed(input) { let h = 2166136261; for (const c of String(input)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 || 1; }
function random(s) { let x = s.rng >>> 0; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; s.rng = x >>> 0 || 1; return s.rng / 4294967296; }
const pick = (s, list) => list[Math.floor(random(s) * list.length)];
const count = (obj, k) => obj[k] || 0;

// ---------------------------------------------------------------- numbers
export const wallMax = (s, lv) => Math.round(150 * 1.5 ** (lv - 1) * (1 + 0.08 * s.meta.wall) * (1 + 0.2 * count(s.perks, 'stakes')));
export function maxHp(s, kind, lv) {
  if (kind === 'wall') return wallMax(s, lv);
  return Math.round(KINDS[kind].hp * 1.4 ** (lv - 1) * (1 + 0.08 * s.meta.wall));
}
export const keepMax = s => Math.round(900 * (1 + 0.25 * (s.keepLevel - 1)) * (1 + 0.25 * count(s.perks, 'keep')));
export const mineIncome = (s, c, i) => KINDS.mine.income * c.lv * (s.terrain[i] === GROUND.ore ? 1.7 : 1) * (1 + 0.08 * s.meta.mine) * (1 + 0.3 * count(s.perks, 'pickaxe'));
export function income(s) { let v = 1.5 + (s.keepLevel - 1); for (let i = 0; i < CELLS; i++) if (s.cells[i]?.k === 'mine') v += mineIncome(s, s.cells[i], i); return v; }
/** What a tower does right now: damage, ticks between shots, range, splash, slow. */
export function towerStats(s, c) {
  const t = KINDS[c.k], lv = c.lv;
  let dmg = t.dmg * 1.5 ** (lv - 1) * (1 + 0.08 * s.meta.tower), period = t.period, range = t.range + 0.1 * (lv - 1) + 0.3 * count(s.perks, 'reach'),
    splash = t.splash || 0, slow = t.slow || 0, shots = 1, burn = 0, stun = 0;
  if (c.k === 'arrow') { dmg *= 1 + 0.25 * count(s.perks, 'whet'); if (c.br === 'a') shots = 3, dmg *= 0.6; if (c.br === 'b') range += 1.7, dmg *= 2.8, period = Math.round(period * 1.9); }
  if (c.k === 'cannon') {
    const p = count(s.perks, 'powder'); dmg *= 1 + 0.2 * p; splash *= 1 + 0.1 * p;
    if (c.br === 'a') burn = dmg * 0.22, splash += 0.25; if (c.br === 'b') dmg *= 1.5, stun = 14, period = Math.round(period * 1.15);
  }
  if (c.k === 'frost') { range += 0.4 * count(s.perks, 'winter'); if (c.br === 'a') range += 0.9, slow = 0.62; if (c.br === 'b') dmg *= 5; }
  return { dmg, period, range, splash, slow, shots, burn, stun };
}
export function buildCost(s, kind) {
  if (kind !== 'mine') return KINDS[kind].cost;
  let n = 0; for (const c of s.cells) if (c?.k === 'mine') n++;
  return Math.round(KINDS.mine.cost * 1.4 ** n);
}
export function upgradeCost(c) {
  if (c.k === 'wall') return Math.round(14 * 1.62 ** (c.lv - 1));
  if (c.k === 'mine') return Math.round(50 * 1.75 ** (c.lv - 1));
  return Math.round(KINDS[c.k].cost * 0.85 * 1.65 ** (c.lv - 1));
}
export const keepCost = s => Math.round(120 * 2.1 ** (s.keepLevel - 1));
export const sellValue = (s, c) => Math.floor(c.spent * 0.6 * Math.min(1, c.hp / maxHp(s, c.k, c.lv)));
export const repairCost = (s, c) => c.hp >= maxHp(s, c.k, c.lv) ? 0 : Math.ceil((1 - c.hp / maxHp(s, c.k, c.lv)) * c.spent * 0.5) + 1;
export const rubbleCost = r => Math.ceil(r.spent * 0.6);

// ---------------------------------------------------------------- a new run
function makeTerrain(s, stage) {
  const t = Array(CELLS).fill(GROUND.grass);
  const ring = (x, y) => Math.max(Math.abs(x - KEEP.x), Math.abs(y - KEEP.y));
  const free = (x, y) => ring(x, y) > 2 && t[idx(x, y)] === GROUND.grass;
  const scatter = (kind, n, run) => {
    for (let guard = 0, left = n; left > 0 && guard < 400; guard++) {
      let x = Math.floor(random(s) * W), y = Math.floor(random(s) * H);
      const dx = random(s) < 0.5 ? 1 : 0;
      for (let k = 0; k < run && left > 0; k++, x += dx, y += 1 - dx) {
        if (!inside(x, y) || !free(x, y)) break;
        t[idx(x, y)] = kind; left--;
      }
    }
  };
  scatter(GROUND.water, stage.water * 4, 4);
  scatter(GROUND.rock, stage.rocks, stage.rocks > 12 ? 4 : 1);
  scatter(GROUND.tree, stage.trees, 2);
  // one vein inside the first ring tempts a miner, the rest lie outside it
  t[idx(KEEP.x + (random(s) < 0.5 ? -1 : 1), KEEP.y + (random(s) < 0.5 ? -1 : 1))] = GROUND.ore;
  for (let guard = 0, left = stage.ore - 1; left > 0 && guard < 200; guard++) {
    const x = 1 + Math.floor(random(s) * (W - 2)), y = 1 + Math.floor(random(s) * (H - 2));
    if (free(x, y)) t[idx(x, y)] = GROUND.ore, left--;
  }
  // nothing walkable may be sealed off: clear the shortest straight line from any pocket to the keep
  for (;;) {
    const seen = new Set([idx(KEEP.x, KEEP.y)]), q = [...seen];
    for (let n = 0; n < q.length; n++) for (const j of around(q[n])) if (!seen.has(j) && passable(t[j])) seen.add(j), q.push(j);
    const lost = t.findIndex((v, i) => passable(v) && !seen.has(i));
    if (lost < 0) break;
    let x = lost % W, y = Math.floor(lost / W);
    while (!seen.has(idx(x, y))) {
      if (x !== KEEP.x) x += Math.sign(KEEP.x - x); else y += Math.sign(KEEP.y - y);
      if (!passable(t[idx(x, y)])) t[idx(x, y)] = GROUND.grass;
    }
  }
  return t;
}
export function around(i) {
  const x = i % W, out = [];
  if (i >= W) out.push(i - W);
  if (x < W - 1) out.push(i + 1);
  if (i < CELLS - W) out.push(i + W);
  if (x > 0) out.push(i - 1);
  return out;
}

/** meta: permanent upgrade levels {gold, wall, tower, mine, repair}. */
export function createRun(stage = 0, meta = {}, seed = 'dawn') {
  if (!STAGES[stage]) throw Error('unknown place');
  const levels = Object.fromEntries(UPGRADES.map(k => [k, Math.max(0, meta[k] | 0)]));
  const s = {
    v: 2, stage, seed: String(seed).slice(0, 40), rng: hashSeed(seed), tick: 0, phase: 'day', night: 0, endless: false,
    gold: 150 + 30 * levels.gold, keepLevel: 1, keepHp: 0, cells: Array(CELLS).fill(null), rubble: {}, terrain: [],
    enemies: [], queue: [], sides: [], perks: {}, offers: [], meta: levels, priority: -1, builder: { x: KEEP.x + 0.5, y: KEEP.y + 1.5 },
    nextId: 1, dawnAt: 0, shots: [], stats: { kills: 0, lost: 0, bosses: 0, keepLow: 1 }, paid: { nights: 0, bosses: 0 }
  };
  s.terrain = makeTerrain(s, STAGES[stage]);
  s.keepHp = keepMax(s);
  // a first fence with three gaps: the first thing to do is to close them
  const gaps = new Set([idx(KEEP.x, KEEP.y - 2), idx(KEEP.x - 2, KEEP.y), idx(KEEP.x + 1, KEEP.y + 2)]);
  for (let y = KEEP.y - 2; y <= KEEP.y + 2; y++) for (let x = KEEP.x - 2; x <= KEEP.x + 2; x++) {
    if (Math.max(Math.abs(x - KEEP.x), Math.abs(y - KEEP.y)) !== 2 || gaps.has(idx(x, y))) continue;
    s.cells[idx(x, y)] = { k: 'wall', lv: 1, hp: maxHp(s, 'wall', 1), br: '', cd: 0, spent: KINDS.wall.cost };
  }
  s.sides = nextSides(s);
  return s;
}
function nextSides(s) {
  const n = s.night + 1, many = n >= 10 ? 4 : n >= 7 ? 3 : n >= 3 ? 2 : 1;
  const all = [0, 1, 2, 3], out = [];
  while (out.length < many) out.push(...all.splice(Math.floor(random(s) * all.length), 1));
  return out;
}

// ---------------------------------------------------------------- commands
const ok = extra => ({ ok: true, ...extra }), no = error => ({ ok: false, error });
const enemyOn = (s, x, y, r) => s.enemies.some(e => Math.abs(e.x - x - 0.5) < r && Math.abs(e.y - y - 0.5) < r);
const isKeep = (x, y) => x === KEEP.x && y === KEEP.y;

export function buildError(s, kind, x, y) {
  if (!Object.hasOwn(KINDS, kind)) return 'kind';
  if (!buildable(x, y)) return 'edge';
  if (isKeep(x, y) || s.cells[idx(x, y)]) return 'taken';
  if (!passable(s.terrain[idx(x, y)])) return 'ground';
  if (enemyOn(s, x, y, 0.75)) return 'foe';
  if (s.gold < buildCost(s, kind)) return 'gold';
  return null;
}
function place(s, i, kind, lv, spent, br = '') { s.cells[i] = { k: kind, lv, hp: maxHp(s, kind, lv), br, cd: 0, spent }; delete s.rubble[i]; s.dirty = true; }

export function command(s, c) {
  if (!c || typeof c !== 'object') return no('command');
  if (s.phase === 'lost') return no('over');
  if (c.type === 'perk') {
    if (s.phase !== 'perk' || !s.offers.includes(c.id)) return no('command');
    takePerk(s, c.id); s.offers = []; s.phase = 'day'; s.sides = nextSides(s); return ok();
  }
  if (c.type === 'endless') { if (s.phase !== 'won') return no('command'); s.endless = true; offer(s); return ok(); }
  if (s.phase !== 'day' && s.phase !== 'night') return no('over');
  if (c.type === 'night') { if (s.phase !== 'day') return no('command'); startNight(s); return ok(); }
  if (c.type === 'priority') { if (!inside(c.x, c.y)) return no('command'); s.priority = idx(c.x, c.y); return ok(); }
  if (c.type === 'upgradeWalls') return upgradeWalls(s);
  if (c.type === 'rebuild') {
    const list = c.x === undefined ? Object.keys(s.rubble).map(Number) : [idx(c.x, c.y)];
    list.sort((a, b) => s.rubble[a]?.spent - s.rubble[b]?.spent);
    let done = 0;
    for (const i of list) {
      const r = s.rubble[i], x = i % W, y = Math.floor(i / W);
      if (!r || s.cells[i] || enemyOn(s, x, y, 0.75) || s.gold < rubbleCost(r)) continue;
      s.gold -= rubbleCost(r); place(s, i, r.k, r.lv, r.spent, r.br); done++;
    }
    return done ? ok({ count: done }) : no(list.length ? 'gold' : 'command');
  }
  if (!inside(c.x, c.y)) return no('command');
  const i = idx(c.x, c.y);
  if (c.type === 'build') {
    const e = buildError(s, c.kind, c.x, c.y); if (e) return no(e);
    const price = buildCost(s, c.kind); s.gold -= price; place(s, i, c.kind, 1, price); return ok();
  }
  if (isKeep(c.x, c.y)) {
    if (c.type === 'upgrade') {
      const price = keepCost(s); if (s.gold < price) return no('gold');
      s.gold -= price; const before = keepMax(s); s.keepLevel++; s.keepHp += keepMax(s) - before; return ok();
    }
    return no('command');
  }
  const cell = s.cells[i]; if (!cell) return no('empty');
  if (c.type === 'upgrade') {
    const price = upgradeCost(cell); if (s.gold < price) return no('gold');
    const branches = KINDS[cell.k].tower && cell.lv + 1 === BRANCH_LEVEL;
    if (branches && c.br !== 'a' && c.br !== 'b') return no('branch');
    s.gold -= price; const before = maxHp(s, cell.k, cell.lv); cell.lv++; cell.spent += price; cell.hp += maxHp(s, cell.k, cell.lv) - before;
    if (branches) cell.br = c.br; s.dirty = true; return ok();
  }
  if (c.type === 'repair') {
    const price = repairCost(s, cell); if (!price) return no('whole'); if (s.gold < price) return no('gold');
    s.gold -= price; cell.hp = maxHp(s, cell.k, cell.lv); s.dirty = true; return ok();
  }
  if (c.type === 'sell') {
    if (s.phase === 'night' && enemyOn(s, c.x, c.y, 1.3)) return no('foe');
    s.gold += sellValue(s, cell); s.cells[i] = null; s.dirty = true; return ok();
  }
  return no('command');
}
/** Raise the lowest walls first, those facing the coming night before the others, as far as the gold goes. */
function upgradeWalls(s) {
  const walls = []; for (let i = 0; i < CELLS; i++) if (s.cells[i]?.k === 'wall') walls.push(i);
  if (!walls.length) return no('empty');
  const low = Math.min(...walls.map(i => s.cells[i].lv));
  const facing = i => Math.min(...s.sides.map(d => [Math.floor(i / W), W - 1 - i % W, H - 1 - Math.floor(i / W), i % W][d]), 99);
  let done = 0;
  for (const i of walls.filter(i => s.cells[i].lv === low).sort((a, b) => facing(a) - facing(b))) {
    const r = command(s, { type: 'upgrade', x: i % W, y: Math.floor(i / W) });
    if (!r.ok) break; done++;
  }
  return done ? ok({ count: done, lv: low + 1 }) : no('gold');
}
function takePerk(s, id) {
  const before = s.cells.map(c => c && maxHp(s, c.k, c.lv)), keepBefore = keepMax(s);
  s.perks[id] = count(s.perks, id) + 1;
  if (id === 'masonry') for (const c of s.cells) if (c?.k === 'wall') c.lv++;
  s.cells.forEach((c, i) => { if (c) c.hp += maxHp(s, c.k, c.lv) - before[i]; });
  s.keepHp += keepMax(s) - keepBefore;
  if (id === 'keep') s.keepHp = keepMax(s);
  if (id === 'purse') s.gold += 110 + 15 * s.night;
  s.dirty = true;
}
function offer(s) {
  const pool = PERKS.filter(p => p !== 'masonry' || s.night % 3 === 2);
  s.offers = []; while (s.offers.length < 3) s.offers.push(...pool.splice(Math.floor(random(s) * pool.length), 1));
  s.phase = 'perk';
}

// ---------------------------------------------------------------- the night
/** Seconds between the last arrivals and sunrise. From sunrise on, creatures burn away. */
export const SUNRISE = 22;
export const isBossNight = n => n > 0 && n % 5 === 0;
export function nightPlan(s, n = s.night) {
  const stage = STAGES[s.stage], over = Math.max(0, n - NIGHTS);
  return {
    budget: (4 + 3.4 * n + 1.1 * n * n) * stage.count * 1.06 ** over,
    hp: (1 + 0.16 * (n - 1) + 0.022 * (n - 1) ** 2) * stage.hp * 1.1 ** over,
    hit: (1 + 0.13 * (n - 1)) * stage.hit * 1.06 ** over,
    foes: stage.foes.filter(k => FIRST_NIGHT[k] <= n),
    boss: isBossNight(n) ? (n % 10 === 0 ? 'devourer' : 'giant') : null,
    seconds: Math.min(45, 20 + n * 2)
  };
}
function startNight(s) {
  s.night++; s.phase = 'night'; s.priority = -1;
  const plan = nightPlan(s), q = [];
  let budget = plan.budget, n = 0;
  while (budget >= 1) {
    let k = pick(s, plan.foes);
    if (random(s) < 0.4 || ENEMIES[k].threat > budget) k = 'shade';
    budget -= ENEMIES[k].threat; q.push(k); n++;
    if (n > 220) break;
  }
  // three surges, each creature from one of the announced sides
  const span = plan.seconds * TPS;
  s.queue = q.map((k, j) => {
    const surge = j % 3, at = s.tick + 10 + Math.floor(surge * span / 3 + random(s) * span / 4.5);
    return { k, at, side: s.sides[j % s.sides.length] };
  });
  if (plan.boss) s.queue.push({ k: plan.boss, at: s.tick + Math.floor(span * 0.55), side: s.sides[0] });
  s.queue.sort((a, b) => a.at - b.at);
  s.dawnAt = s.tick + span + SUNRISE * TPS;
}
function spawn(s, z) {
  const plan = nightPlan(s), t = ENEMIES[z.k];
  let x = 0, y = 0;
  for (let tries = 0; tries < 20; tries++) {
    if (z.side === 0) x = Math.floor(random(s) * W), y = 0;
    else if (z.side === 2) x = Math.floor(random(s) * W), y = H - 1;
    else x = z.side === 1 ? W - 1 : 0, y = Math.floor(random(s) * H);
    if (t.flies || passable(s.terrain[idx(x, y)])) break;
  }
  const hp = Math.round(t.hp * plan.hp * (t.boss ? 1 / Math.sqrt(STAGES[s.stage].count) : 1));
  s.enemies.push({ id: s.nextId++, k: z.k, x: x + 0.5, y: y + 0.5, px: x + 0.5, py: y + 0.5, hp, max: hp, hit: t.hit * plan.hit, cd: 10, slow: 0, slowBy: 0, stun: 0, burn: 0, burnT: 0, to: -1 });
}

/** How dear each cell is to walk through, counted from the keep outwards: walls cost time, so creatures look for thin spots. */
export function field(s) {
  const dist = Array(CELLS).fill(Infinity), keep = idx(KEEP.x, KEEP.y), heap = [[0, keep]]; dist[keep] = 0;
  const push = (d, i) => { let n = heap.push([d, i]) - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= d) break; heap[n] = heap[p]; n = p; } heap[n] = [d, i]; };
  const pop = () => {
    const first = heap[0], last = heap.pop();
    if (heap.length) { let n = 0; for (;;) { let c = n * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[n] = heap[c]; n = c; } heap[n] = last; }
    return first;
  };
  while (heap.length) {
    const [d, i] = pop(); if (d > dist[i]) continue;
    const here = s.cells[i], w = d + 1 + (here ? 3 + here.hp / (28 * STAGES[s.stage].hit) : 0);
    for (const j of around(i)) if (passable(s.terrain[j]) && w < dist[j]) { dist[j] = w; push(w, j); }
  }
  return dist;
}
/** Cells from an edge to the keep that cross no building, or null when the keep is closed in. */
export function openPath(s) {
  const keep = idx(KEEP.x, KEEP.y), from = new Map([[keep, -1]]), q = [keep];
  for (let n = 0; n < q.length; n++) {
    const i = q[n], x = i % W, y = Math.floor(i / W);
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { const path = []; for (let k = i; k >= 0; k = from.get(k)) path.push(k); return path; }
    for (const j of around(i)) if (!from.has(j) && passable(s.terrain[j]) && !s.cells[j]) from.set(j, i), q.push(j);
  }
  return null;
}

function hurtBuilding(s, i, dmg, e) {
  if (i === idx(KEEP.x, KEEP.y)) {
    s.keepHp -= dmg; s.stats.keepLow = Math.min(s.stats.keepLow, Math.max(0, s.keepHp) / keepMax(s)); s.shots.push({ t: 'keep', x: KEEP.x + 0.5, y: KEEP.y + 0.5 });
    return;
  }
  const c = s.cells[i]; if (!c) return;
  c.hp -= dmg; s.shots.push({ t: 'hit', x: i % W + 0.5, y: Math.floor(i / W) + 0.5, fx: e.x, fy: e.y });
  if (c.k === 'wall') {
    const thorns = 9 * count(s.perks, 'thorns') * c.lv + (c.lv >= 5 ? 5 * (c.lv - 4) : 0);
    if (thorns) e.hp -= thorns;
  }
  if (c.hp <= 0) {
    s.cells[i] = null; s.rubble[i] = { k: c.k, lv: c.lv, br: c.br, spent: c.spent }; s.stats.lost++; s.dirty = true;
    s.shots.push({ t: 'break', x: i % W + 0.5, y: Math.floor(i / W) + 0.5 });
  }
}
function strike(s, e, i) {
  const t = ENEMIES[e.k];
  if (e.cd > 0) return;
  e.cd = t.period;
  if (t.bursts) {
    s.shots.push({ t: 'burst', x: e.x, y: e.y }); hurtBuilding(s, i, e.hit, e);
    for (const j of around(i)) if (s.cells[j]) hurtBuilding(s, j, e.hit * 0.4, e);
    e.hp = 0; e.spent = true; return;
  }
  if (t.range) s.shots.push({ t: 'rock', x: e.x, y: e.y, tx: i % W + 0.5, ty: Math.floor(i / W) + 0.5 });
  hurtBuilding(s, i, e.hit, e);
}
function moveEnemy(s, e, dist) {
  const t = ENEMIES[e.k], keep = idx(KEEP.x, KEEP.y);
  e.px = e.x; e.py = e.y;
  if (e.cd > 0) e.cd--;
  if (e.burnT > 0) { e.burnT--; e.hp -= e.burn / TPS; }
  if (e.slow > 0) e.slow--;
  if (e.stun > 0) { e.stun--; return; }
  const speed = t.speed / TPS * (e.slow > 0 ? 1 - e.slowBy * (t.boss ? 0.5 : 1) : 1);
  const go = (tx, ty) => { const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy); if (d <= speed) { e.x = tx; e.y = ty; return true; } e.x += dx / d * speed; e.y += dy / d * speed; return false; };
  if (t.flies) {
    if (Math.hypot(e.x - KEEP.x - 0.5, e.y - KEEP.y - 0.5) < 0.6) strike(s, e, keep); else go(KEEP.x + 0.5, KEEP.y + 0.5);
    return;
  }
  const x = Math.max(0, Math.min(W - 1, Math.floor(e.x))), y = Math.max(0, Math.min(H - 1, Math.floor(e.y))), here = idx(x, y);
  if (t.range) { // throwers stop as soon as something is within reach
    let best = -1, bd = t.range;
    for (let i = 0; i < CELLS; i++) if (s.cells[i] || i === keep) { const d = Math.hypot(i % W + 0.5 - e.x, Math.floor(i / W) + 0.5 - e.y); if (d < bd) bd = d, best = i; }
    if (best >= 0) { strike(s, e, best); return; }
  }
  if (e.to >= 0 && (s.cells[e.to] || e.to === keep)) { // a building in the next cell: walk up to it and hit
    const tx = e.to % W + 0.5, ty = Math.floor(e.to / W) + 0.5;
    if (Math.max(Math.abs(tx - e.x), Math.abs(ty - e.y)) > 0.8) go(tx, ty); else strike(s, e, e.to);
    return;
  }
  if (e.to < 0 || e.to === here && Math.abs(e.x - x - 0.5) < 0.06 && Math.abs(e.y - y - 0.5) < 0.06) {
    const next = around(here).filter(j => passable(s.terrain[j]) && dist[j] < dist[here]);
    if (!next.length) { e.to = here === keep ? keep : -1; if (e.to < 0) go(x + 0.5, y + 0.5); return; }
    const min = Math.min(...next.map(j => dist[j]));
    e.to = pick(s, next.filter(j => dist[j] <= min + 0.8));
  }
  if (!s.cells[e.to] && e.to !== keep) go(e.to % W + 0.5, Math.floor(e.to / W) + 0.5);
}

function fireTowers(s) {
  for (let i = 0; i < CELLS; i++) {
    const c = s.cells[i]; if (!c || !KINDS[c.k].tower) continue;
    if (c.cd > 0) { c.cd--; continue; }
    const st = towerStats(s, c), x = i % W + 0.5, y = Math.floor(i / W) + 0.5;
    const near = s.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= st.range);
    if (!near.length) continue;
    c.cd = st.period;
    if (c.k === 'frost') {
      for (const e of near) { e.hp -= st.dmg; e.slow = 32; e.slowBy = st.slow; }
      s.shots.push({ t: 'frost', x, y, r: st.range }); continue;
    }
    // closest to the keep first; the long bow goes for the biggest
    near.sort(c.k === 'arrow' && c.br === 'b' ? (a, b) => b.hp - a.hp : (a, b) => Math.hypot(a.x - KEEP.x - 0.5, a.y - KEEP.y - 0.5) - Math.hypot(b.x - KEEP.x - 0.5, b.y - KEEP.y - 0.5));
    if (c.k === 'cannon') {
      const at = near[0];
      for (const e of s.enemies) if (Math.hypot(e.x - at.x, e.y - at.y) <= st.splash) {
        e.hp -= st.dmg; if (st.burn) e.burn = st.burn, e.burnT = TPS * 3; if (st.stun && !ENEMIES[e.k].boss) e.stun = st.stun;
      }
      s.shots.push({ t: 'ball', x, y, tx: at.x, ty: at.y, r: st.splash, fire: c.br === 'a' }); continue;
    }
    for (const e of near.slice(0, st.shots)) { e.hp -= st.dmg; s.shots.push({ t: 'arrow', x, y, tx: e.x, ty: e.y, long: c.br === 'b' }); }
  }
}

/** The carpenter walks to the worst damaged thing (or the one you pointed at) and mends it. */
function work(s) {
  const b = s.builder, keep = idx(KEEP.x, KEEP.y);
  const ratio = i => i === keep ? s.keepHp / keepMax(s) : s.cells[i] ? s.cells[i].hp / maxHp(s, s.cells[i].k, s.cells[i].lv) : 1;
  let goal = s.priority >= 0 && ratio(s.priority) < 1 ? s.priority : -1;
  if (goal < 0) {
    if (b.to >= 0 && ratio(b.to) < 0.999) goal = b.to;
    let worst = goal >= 0 ? ratio(goal) - 0.25 : 1;
    for (let i = 0; i < CELLS; i++) { const r = ratio(i); if (r < worst) worst = r, goal = i; }
    if (s.priority >= 0) s.priority = -1;
  }
  b.to = goal; b.px = b.x; b.py = b.y;
  const tx = goal >= 0 ? goal % W + 0.5 : KEEP.x + 0.5, ty = goal >= 0 ? Math.floor(goal / W) + 0.5 : KEEP.y + 1.3;
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), reach = goal >= 0 ? 0.75 : 0.05, speed = 4.5 / TPS;
  b.busy = false;
  if (d > reach) { const step = Math.min(speed, d - reach + 0.01); b.x += dx / d * step; b.y += dy / d * step; return; }
  if (goal < 0) return;
  b.busy = true;
  const fast = (1 + 0.1 * s.meta.repair) * (1 + 0.4 * count(s.perks, 'hands'));
  if (goal === keep) s.keepHp = Math.min(keepMax(s), s.keepHp + (8 + keepMax(s) * 0.008) * fast / TPS);
  else { const c = s.cells[goal], max = maxHp(s, c.k, c.lv); c.hp = Math.min(max, c.hp + (6 + max * 0.05) * fast / TPS); }
}

function dawn(s) {
  const bonus = 20 + 4 * s.night + Math.round(income(s) * 6);
  s.gold += bonus; s.dawnGold = bonus; s.priority = -1;
  s.cells.forEach(c => { if (c) c.hp = maxHp(s, c.k, c.lv); });
  s.keepHp = Math.min(keepMax(s), s.keepHp + keepMax(s) * 0.2);
  if (s.night === NIGHTS && !s.endless) s.phase = 'won'; else offer(s);
  s.dirty = true;
}

/** One twentieth of a second. Only a night moves; days wait for you. */
export function step(s, ticks = 1) {
  for (let n = 0; n < ticks; n++) {
    if (s.phase !== 'night') return s;
    s.tick++;
    s.gold += income(s) / TPS;
    while (s.queue.length && s.queue[0].at <= s.tick) spawn(s, s.queue.shift());
    fireTowers(s);
    if (s.dirty || !s.route || s.tick % 10 === 0) { s.route = field(s); s.dirty = false; }
    for (const e of s.enemies) if (e.hp > 0) moveEnemy(s, e, s.route);
    // sunlight ends every night, so a fort nothing can break and nothing can shoot from never stalls the game
    if (s.tick > s.dawnAt) for (const e of s.enemies) if (e.hp > 0) { e.hp -= e.max * (ENEMIES[e.k].boss ? 0.035 : 0.09) / TPS; if (e.hp <= 0) e.sun = true; }
    for (const e of s.enemies) if (e.hp <= 0 && !e.spent) {
      const t = ENEMIES[e.k], gain = Math.round((t.bounty + s.night / 7) * (1 + 0.25 * count(s.perks, 'bounty')));
      if (e.sun) { s.shots.push({ t: 'die', x: e.x, y: e.y, k: e.k, gain: 0 }); continue; }
      s.gold += gain; s.stats.kills++; if (t.boss) s.stats.bosses++;
      s.shots.push({ t: 'die', x: e.x, y: e.y, k: e.k, gain });
    }
    s.enemies = s.enemies.filter(e => e.hp > 0);
    work(s);
    if (s.shots.length > 300) s.shots.splice(0, s.shots.length - 300);
    if (s.keepHp <= 0) { s.keepHp = 0; s.phase = 'lost'; return s; }
    if (!s.queue.length && !s.enemies.length) dawn(s);
  }
  return s;
}

// ---------------------------------------------------------------- saving
export function snapshot(s) { const { route, dirty, shots, ...rest } = s; return structuredClone(rest); }
const num = (v, min = 0, max = 1e12) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const int = (v, min = 0, max = 1e12) => Number.isSafeInteger(v) && v >= min && v <= max;
const building = c => !!c && Object.hasOwn(KINDS, c.k) && int(c.lv, 1, 200) && ['', 'a', 'b'].includes(c.br) && num(c.spent, 0, 1e15);
export function restore(d) {
  const bad = () => { throw Error('saved run'); };
  if (!d || d.v !== 2 || !int(d.stage, 0, STAGES.length - 1) || !['day', 'night', 'perk', 'won', 'lost'].includes(d.phase)) bad();
  if (!int(d.night, 0, 100000) || !int(d.tick) || !int(d.rng, 1, 0xffffffff) || !num(d.gold, 0, 1e15) || !int(d.keepLevel, 1, 100) || !num(d.keepHp, 0, 1e12) || !int(d.nextId, 1) || !int(d.dawnAt) || !int(d.priority, -1, CELLS - 1)) bad();
  if (!Array.isArray(d.terrain) || d.terrain.length !== CELLS || !d.terrain.every(v => int(v, 0, 4))) bad();
  if (!Array.isArray(d.cells) || d.cells.length !== CELLS || !d.cells.every((c, i) => c === null || building(c) && num(c.hp, 0, 1e15) && int(c.cd, 0, 1000) && passable(d.terrain[i]) && i !== idx(KEEP.x, KEEP.y))) bad();
  if (!d.rubble || typeof d.rubble !== 'object' || !Object.entries(d.rubble).every(([i, r]) => int(+i, 0, CELLS - 1) && building(r))) bad();
  if (!Array.isArray(d.enemies) || d.enemies.length > 600 || !d.enemies.every(e => e && Object.hasOwn(ENEMIES, e.k) && num(e.x, -1, W + 1) && num(e.y, -1, H + 1) && num(e.hp, -1e9) && num(e.max) && num(e.hit) && int(e.to, -1, CELLS - 1))) bad();
  if (!Array.isArray(d.queue) || d.queue.length > 600 || !d.queue.every(z => z && Object.hasOwn(ENEMIES, z.k) && int(z.at) && int(z.side, 0, 3))) bad();
  if (!Array.isArray(d.sides) || d.sides.length > 4 || !d.sides.every(v => int(v, 0, 3))) bad();
  if (!d.perks || !Object.entries(d.perks).every(([k, v]) => PERKS.includes(k) && int(v, 0, 100000))) bad();
  if (!Array.isArray(d.offers) || !d.offers.every(p => PERKS.includes(p)) || d.phase === 'perk' && !d.offers.length) bad();
  if (!d.meta || !UPGRADES.every(k => int(d.meta[k], 0, 10000))) bad();
  if (!d.stats || !['kills', 'lost', 'bosses'].every(k => int(d.stats[k])) || !num(d.stats.keepLow, 0, 1) || !d.paid || !int(d.paid.nights, 0, 100000) || !int(d.paid.bosses, 0, 100000)) bad();
  if (!d.builder || !num(d.builder.x, -1, W + 1) || !num(d.builder.y, -1, H + 1)) bad();
  const s = createRun(d.stage, d.meta, String(d.seed));
  for (const k of [...Object.keys(s), 'dawnGold']) if (k !== 'shots' && k in d) s[k] = structuredClone(d[k]);
  return s;
}
