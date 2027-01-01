/* 성벽의 새벽 · Walls at Dawn — the rules. No browser, no network, the same seed and commands give the same game.
 * A run: a small field with a keep in the middle. By day you build; at night creatures walk in from the edges and
 * break whatever stands between them and the keep. Fifty nights in five chapters of ten win the place; after that you
 * may go on without end.
 * Commands answer { ok } or { ok:false, error } where error is a short code that i18n.mjs turns into words. */

export const W = 11, H = 15, CELLS = W * H, TPS = 20, NIGHTS = 50, CHAPTER = 10, KEEP = { x: 5, y: 7 };
/** Nights that earn the first, second and third star. The first also opens the next place. */
export const STAR_NIGHTS = [20, 35, 50];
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
  storm: { cost: 120, dmg: 14, period: 24, range: 2.6, jumps: 3, hp: 120, tower: true, after: 10 }, // from night 11
  mine: { cost: 55, income: 1.5, hp: 100 }
};
export const BUILD_ORDER = ['wall', 'arrow', 'cannon', 'frost', 'storm', 'mine'];
export const BRANCH_LEVEL = 3; // a tower's third level asks for one of two shapes
export const AWAKEN_LEVEL = 7; // and at its seventh that shape wakes

export const ENEMIES = {
  shade: { hp: 34, speed: 0.85, hit: 9, period: 20, bounty: 2, threat: 1 },
  wolf: { hp: 24, speed: 1.6, hit: 6, period: 14, bounty: 2, threat: 1.1 },
  bat: { hp: 20, speed: 1.15, hit: 7, period: 20, bounty: 3, threat: 1.6, flies: true },
  brute: { hp: 180, speed: 0.5, hit: 30, period: 32, bounty: 9, threat: 5.5 },
  shield: { hp: 110, speed: 0.7, hit: 12, period: 22, bounty: 6, threat: 3.5, armor: true }, // arrows and lightning glance off
  thrower: { hp: 52, speed: 0.7, hit: 15, period: 40, bounty: 5, threat: 3, range: 2.4 },
  splitter: { hp: 80, speed: 0.75, hit: 10, period: 22, bounty: 5, threat: 3.5, splits: true },
  mite: { hp: 14, speed: 1.25, hit: 5, period: 16, bounty: 1, threat: 0.6 },
  bomber: { hp: 46, speed: 1.0, hit: 95, period: 1, bounty: 5, threat: 3, bursts: true },
  mender: { hp: 66, speed: 0.75, hit: 8, period: 24, bounty: 7, threat: 4, heals: true },
  mole: { hp: 85, speed: 0.9, hit: 13, period: 20, bounty: 7, threat: 4.5, digs: true },
  ram: { hp: 300, speed: 0.45, hit: 26, period: 30, bounty: 12, threat: 8, siege: 3.5 },
  wraith: { hp: 85, speed: 1.0, hit: 12, period: 20, bounty: 8, threat: 5, flies: true, ghost: true }, // no slowing or stopping it
  giant: { hp: 650, speed: 0.4, hit: 42, period: 32, bounty: 60, threat: 22, boss: true },
  queen: { hp: 800, speed: 0.45, hit: 30, period: 30, bounty: 110, threat: 30, boss: true, flies: true, calls: 'bat', every: 5 },
  worm: { hp: 1200, speed: 0.5, hit: 45, period: 28, bounty: 130, threat: 36, boss: true, digs: true, every: 6 },
  witch: { hp: 1100, speed: 0.34, hit: 40, period: 34, bounty: 140, threat: 40, boss: true, freezes: true, every: 6 },
  colossus: { hp: 2100, speed: 0.3, hit: 45, period: 34, bounty: 170, threat: 55, boss: true, armor: true, siege: 3 },
  devourer: { hp: 2600, speed: 0.34, hit: 65, period: 30, bounty: 250, threat: 70, boss: true, calls: 'shade', every: 4 }
};
/** The boss of each chapter, in order. The fifth night of a chapter brings a stone giant. */
export const CHAPTER_BOSSES = ['queen', 'worm', 'witch', 'colossus', 'devourer'];

// Five places. `count` and `hp` scale the creatures; `likes` come more often there. Later places need permanent upgrades.
export const STAGES = [
  { id: 'meadow', count: 1, hp: 1, hit: 1, likes: ['wolf', 'brute'], rocks: 2, water: 0, trees: 14, ore: 3 },
  { id: 'river', count: 1.08, hp: 1.2, hit: 1.1, likes: ['bat', 'splitter'], rocks: 2, water: 3, trees: 8, ore: 3 },
  { id: 'canyon', count: 1.16, hp: 1.45, hit: 1.2, likes: ['thrower', 'shield'], rocks: 26, water: 0, trees: 2, ore: 4 },
  { id: 'snow', count: 1.24, hp: 1.75, hit: 1.3, likes: ['bomber', 'ram'], rocks: 8, water: 2, trees: 12, ore: 3 },
  { id: 'ruins', count: 1.32, hp: 2.1, hit: 1.4, likes: ['wraith', 'mender', 'mole'], rocks: 10, water: 2, trees: 6, ore: 4 }
];
/** The night each creature first walks. */
export const FIRST_NIGHT = { shade: 1, wolf: 2, bat: 4, brute: 6, shield: 8, thrower: 11, splitter: 13, bomber: 16, mender: 19, mole: 23, ram: 27, wraith: 32 };
export const ELITE_NIGHT = 36;
/** Some nights have a turn of their own, told the day before. */
export const TWISTS = {
  blood: { count: 1.35, bounty: 1.6 },
  fog: { range: 0.82, dawn: 1.7 },
  gale: { speed: 1.25, bounty: 1.5 },
  pack: { only: 'wolf', dawn: 1.4 },
  flock: { only: 'bat', dawn: 1.4 }
};

// Picked one of three at each dawn. They last for the run and stack.
export const PERKS = ['stakes', 'thorns', 'whet', 'powder', 'winter', 'charge', 'pickaxe', 'hands', 'purse', 'keep', 'reach', 'bounty', 'masonry', 'smith', 'chime'];
export const PERK_MAX = { reach: 5, winter: 5, smith: 6, chime: 3 };
// One of three after each chapter boss. Each changes how the run plays.
export const RELICS = ['twinbell', 'brother', 'vault', 'ballista', 'crown', 'fork', 'ember', 'glacier', 'mortar', 'royal'];
// Bought with dawnlight between runs. No top level.
export const UPGRADES = ['gold', 'wall', 'tower', 'mine', 'repair'];

export function hashSeed(input) { let h = 2166136261; for (const c of String(input)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 || 1; }
function random(s) { let x = s.rng >>> 0; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; s.rng = x >>> 0 || 1; return s.rng / 4294967296; }
const pick = (s, list) => list[Math.floor(random(s) * list.length)];
const count = (obj, k) => obj[k] || 0;

// ---------------------------------------------------------------- numbers
export const wallMax = (s, lv) => Math.round(150 * 1.5 ** (lv - 1) * (1 + 0.12 * s.meta.wall) * (1 + 0.2 * count(s.perks, 'stakes')));
export function maxHp(s, kind, lv) {
  if (kind === 'wall') return wallMax(s, lv);
  return Math.round(KINDS[kind].hp * 1.4 ** (lv - 1) * (1 + 0.12 * s.meta.wall));
}
export const keepMax = s => Math.round(900 * (1 + 0.25 * (s.keepLevel - 1)) * (1 + 0.25 * count(s.perks, 'keep')));
export const mineIncome = (s, c, i) => KINDS.mine.income * c.lv * (s.terrain[i] === GROUND.ore ? 1.7 : 1) * (1 + 0.12 * s.meta.mine) * (1 + 0.3 * count(s.perks, 'pickaxe'));
export function income(s) { let v = 1.5 + (s.keepLevel - 1); for (let i = 0; i < CELLS; i++) if (s.cells[i]?.k === 'mine') v += mineIncome(s, s.cells[i], i); return v; }
export const awake = c => !!KINDS[c.k].tower && !!c.br && c.lv >= AWAKEN_LEVEL;
export const unlockedKind = (s, kind) => !KINDS[kind].after || s.night > KINDS[kind].after || s.night === KINDS[kind].after && s.phase !== 'night';
/** What a tower does right now: damage, ticks between shots, range, splash, slow. */
export function towerStats(s, c) {
  const t = KINDS[c.k], lv = c.lv, up = awake(c);
  let dmg = t.dmg * 1.5 ** (lv - 1) * (1 + 0.12 * s.meta.tower), period = t.period, range = t.range + Math.min(1.2, 0.1 * (lv - 1)) + 0.3 * count(s.perks, 'reach'),
    splash = t.splash || 0, slow = t.slow || 0, shots = 1, burn = 0, stun = 0, jumps = t.jumps || 0, freeze = 0;
  if (c.k === 'arrow') {
    dmg *= 1 + 0.25 * count(s.perks, 'whet');
    if (c.br === 'a') shots = up ? 5 : 3, dmg *= 0.6;
    if (c.br === 'b') { range += 1.7; dmg *= 2.8; period = Math.round(period * 1.9); if (up) splash = 0.9; }
  }
  if (c.k === 'cannon') {
    const p = count(s.perks, 'powder'); dmg *= 1 + 0.2 * p; splash *= 1 + Math.min(1, 0.1 * p);
    if (c.br === 'a') burn = dmg * (up ? 0.5 : 0.22), splash += up ? 0.55 : 0.25;
    if (c.br === 'b') dmg *= up ? 2.1 : 1.5, stun = up ? 24 : 14, period = Math.round(period * 1.15);
  }
  if (c.k === 'frost') {
    range += 0.4 * count(s.perks, 'winter');
    if (c.br === 'a') { range += 0.9; slow = 0.62; if (up) freeze = 18; }
    if (c.br === 'b') dmg *= up ? 12 : 5;
  }
  if (c.k === 'storm') {
    const p = count(s.perks, 'charge'); dmg *= 1 + 0.15 * p; jumps += p;
    if (c.br === 'a') jumps += up ? 7 : 3;
    if (c.br === 'b') { jumps = 0; dmg *= 5; stun = 10; period = Math.round(period * 1.8); shots = up ? 2 : 1; }
  }
  if (count(s.relics, 'ember')) burn = Math.max(burn, dmg * 0.18);
  if (s.twist === 'fog' && s.phase === 'night') range *= TWISTS.fog.range;
  return { dmg, period, range, splash, slow, shots, burn, stun, jumps, freeze };
}
/** Each tower after the sixth costs more to put up, so raising them stays worth it. */
export function buildCost(s, kind) {
  if (kind === 'mine') {
    let n = 0; for (const c of s.cells) if (c?.k === 'mine') n++;
    return Math.round(KINDS.mine.cost * 1.4 ** n);
  }
  if (!KINDS[kind].tower) return KINDS[kind].cost;
  let n = 0; for (const c of s.cells) if (c && KINDS[c.k].tower) n++;
  return Math.round(KINDS[kind].cost * 1.12 ** Math.max(0, n - 6));
}
export function upgradeCost(c, s) {
  const off = s ? 1 - 0.06 * count(s.perks, 'smith') : 1;
  if (c.k === 'wall') return Math.round(14 * 1.6 ** (c.lv - 1) * off);
  if (c.k === 'mine') return Math.round(50 * 1.75 ** (c.lv - 1) * off);
  return Math.round(KINDS[c.k].cost * 0.85 * 1.62 ** (c.lv - 1) * off);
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
    enemies: [], queue: [], sides: [], perks: {}, offers: [], relics: {}, relicOffers: [], rerolled: false, bells: 0, twist: '', boost: 1,
    meta: levels, priority: -1, builder: { x: KEEP.x + 0.5, y: KEEP.y + 1.5 }, builder2: { x: KEEP.x + 1.5, y: KEEP.y + 1.5 },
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
  planNext(s);
  return s;
}
/** Settle, by day, where tonight comes from and what turn it takes. */
function planNext(s) {
  const n = s.night + 1, many = n >= 24 ? 4 : n >= 13 ? 3 : n >= 4 ? 2 : 1;
  const all = [0, 1, 2, 3]; s.sides = [];
  while (s.sides.length < many) s.sides.push(...all.splice(Math.floor(random(s) * all.length), 1));
  s.twist = n >= 7 && !isBossNight(n) && random(s) < 0.28 ? pick(s, Object.keys(TWISTS)) : '';
}

// ---------------------------------------------------------------- commands
const ok = extra => ({ ok: true, ...extra }), no = error => ({ ok: false, error });
const enemyOn = (s, x, y, r) => s.enemies.some(e => Math.abs(e.x - x - 0.5) < r && Math.abs(e.y - y - 0.5) < r);
const isKeep = (x, y) => x === KEEP.x && y === KEEP.y;

export function buildError(s, kind, x, y) {
  if (!Object.hasOwn(KINDS, kind)) return 'kind';
  if (!buildable(x, y)) return 'edge';
  if (isKeep(x, y) || s.cells[idx(x, y)]) return 'taken';
  if (!unlockedKind(s, kind)) return 'locked';
  if (!passable(s.terrain[idx(x, y)])) return 'ground';
  if (enemyOn(s, x, y, 0.75)) return 'foe';
  if (s.gold < buildCost(s, kind)) return 'gold';
  return null;
}
function place(s, i, kind, lv, spent, br = '') { s.cells[i] = { k: kind, lv, hp: maxHp(s, kind, lv), br, cd: 0, spent }; delete s.rubble[i]; s.dirty = true; }

export const rerollCost = s => 20 + 6 * s.night;
export function command(s, c) {
  if (!c || typeof c !== 'object') return no('command');
  if (s.phase === 'lost') return no('over');
  if (c.type === 'perk') {
    if (s.phase !== 'perk' || !s.offers.includes(c.id)) return no('command');
    takePerk(s, c.id); s.offers = []; s.phase = 'day'; planNext(s); return ok();
  }
  if (c.type === 'reroll') {
    if (s.phase !== 'perk' || s.rerolled) return no('command');
    const price = rerollCost(s); if (s.gold < price) return no('gold');
    s.gold -= price; offer(s, s.offers); s.rerolled = true; return ok();
  }
  if (c.type === 'relic') {
    if (s.phase !== 'relic' || !s.relicOffers.includes(c.id)) return no('command');
    takeRelic(s, c.id); s.relicOffers = []; offer(s); return ok();
  }
  if (c.type === 'endless') { if (s.phase !== 'won') return no('command'); s.endless = true; offerRelic(s); return ok(); }
  if (s.phase !== 'day' && s.phase !== 'night') return no('over');
  if (c.type === 'night') { if (s.phase !== 'day') return no('command'); startNight(s); return ok(); }
  if (c.type === 'bell') return ring(s);
  if (c.type === 'priority') { if (!inside(c.x, c.y)) return no('command'); s.priority = idx(c.x, c.y); return ok(); }
  if (c.type === 'upgradeWalls') return raiseAll(s, k => k === 'wall');
  if (c.type === 'upgradeTowers') return raiseAll(s, k => !!KINDS[k].tower);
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
    const price = upgradeCost(cell, s); if (s.gold < price) return no('gold');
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
/**
 * Raise the lowest of a sort by one step each, as far as the gold goes: walls facing the coming night first.
 * A tower waiting for its shape is left for its owner to choose.
 */
export function raisable(s, is) {
  const list = [];
  for (let i = 0; i < CELLS; i++) { const c = s.cells[i]; if (c && is(c.k) && !(KINDS[c.k].tower && c.lv + 1 === BRANCH_LEVEL)) list.push(i); }
  if (!list.length) return [];
  const low = Math.min(...list.map(i => s.cells[i].lv));
  const facing = i => Math.min(...s.sides.map(d => [Math.floor(i / W), W - 1 - i % W, H - 1 - Math.floor(i / W), i % W][d]), 99);
  return list.filter(i => s.cells[i].lv === low).sort((a, b) => facing(a) - facing(b) || upgradeCost(s.cells[a], s) - upgradeCost(s.cells[b], s));
}
function raiseAll(s, is) {
  const list = raisable(s, is);
  if (!list.length) return no('empty');
  const lv = s.cells[list[0]].lv + 1, done = [];
  for (const i of list) if (command(s, { type: 'upgrade', x: i % W, y: Math.floor(i / W) }).ok) done.push(i);
  return done.length ? ok({ count: done.length, lv, cells: done }) : no('gold');
}
/** The dawn bell: once a night everything that can be stopped stands still, and is hurt. */
function ring(s) {
  if (s.phase !== 'night' || s.bells < 1 || !s.enemies.length) return no('bell');
  s.bells--;
  const more = count(s.perks, 'chime');
  for (const e of s.enemies) {
    const t = ENEMIES[e.k];
    e.hp -= e.max * (t.boss ? 0.04 : 0.15) * (1 + 0.5 * more);
    if (!t.ghost) e.stun = Math.max(e.stun, Math.round((t.boss ? 1.5 : 3.5) * (1 + 0.3 * more) * TPS));
  }
  s.shots.push({ t: 'bell', x: KEEP.x + 0.5, y: KEEP.y + 0.5 });
  return ok();
}
function takePerk(s, id) {
  grow(s, () => {
    s.perks[id] = count(s.perks, id) + 1;
    if (id === 'masonry') for (const c of s.cells) if (c?.k === 'wall') c.lv++;
  });
  if (id === 'keep') s.keepHp = keepMax(s);
  if (id === 'purse') s.gold += 110 + 25 * s.night;
}
function takeRelic(s, id) {
  grow(s, () => {
    s.relics[id] = 1;
    if (id === 'royal') for (const c of s.cells) if (c && KINDS[c.k].tower && c.lv + 1 !== BRANCH_LEVEL) c.lv++;
  });
}
/** Whatever raises a maximum raises the health under it by as much. */
function grow(s, change) {
  const before = s.cells.map(c => c && maxHp(s, c.k, c.lv)), keepBefore = keepMax(s);
  change();
  s.cells.forEach((c, i) => { if (c) c.hp += maxHp(s, c.k, c.lv) - before[i]; });
  s.keepHp += keepMax(s) - keepBefore;
  s.dirty = true;
}
const draw3 = (s, pool) => { const out = []; while (out.length < 3 && pool.length) out.push(...pool.splice(Math.floor(random(s) * pool.length), 1)); return out; };
function offer(s, skip = []) {
  const pool = PERKS.filter(p => !skip.includes(p) && count(s.perks, p) < (PERK_MAX[p] ?? Infinity)
    && (p !== 'masonry' || s.night % 3 === 2) && (p !== 'charge' || s.night >= KINDS.storm.after));
  s.offers = draw3(s, pool); s.rerolled = false; s.phase = 'perk';
}
function offerRelic(s) {
  s.relicOffers = draw3(s, RELICS.filter(r => !s.relics[r]));
  if (s.relicOffers.length) s.phase = 'relic'; else offer(s);
}

// ---------------------------------------------------------------- the night
/** Seconds between the last arrivals and sunrise. From sunrise on, creatures burn away. */
export const SUNRISE = 22, MOST = 110;
export const isBossNight = n => n > 0 && n % 5 === 0;
export const bossOf = n => !isBossNight(n) ? null : n % CHAPTER ? 'giant' : CHAPTER_BOSSES[(n / CHAPTER - 1) % CHAPTER_BOSSES.length];
export const chapterOf = n => Math.ceil(Math.max(1, n) / CHAPTER);
export function nightPlan(s, n = s.night) {
  const stage = STAGES[s.stage], over = Math.max(0, n - NIGHTS), twist = n === (s.phase === 'night' ? s.night : s.night + 1) ? s.twist : '';
  const only = twist && TWISTS[twist].only;
  // a place's own hardness comes on over its first dozen nights, so that every place can be got going in
  const ramp = Math.max(0, Math.min(1, 0.2 + (n - 1) / 15)), hard = 1 + (stage.hp - 1) * ramp, many = 1 + (stage.count - 1) * ramp;
  return {
    twist, only,
    budget: (4 + 2.6 * n + 0.6 * n * n) * many * (TWISTS[twist]?.count || 1) * 1.07 ** over,
    hp: (1 + 0.45 * (n - 1) + 0.012 * (n - 1) ** 2) * 1.065 ** Math.max(0, n - 8) * hard * 1.12 ** over,
    hit: (1 + 0.1 * (n - 1)) * stage.hit * 1.08 ** over,
    foes: only ? [only] : Object.keys(FIRST_NIGHT).filter(k => FIRST_NIGHT[k] <= n),
    boss: bossOf(n),
    seconds: Math.min(38, 19 + n)
  };
}
function startNight(s) {
  s.night++; s.phase = 'night'; s.priority = -1; s.bells = 1 + count(s.relics, 'twinbell');
  const plan = nightPlan(s), q = [], stage = STAGES[s.stage];
  // the newest creatures and the ones this place likes come a little more often
  const pool = plan.foes.flatMap(k => Array(1 + (stage.likes.includes(k) ? 1 : 0) + (s.night - FIRST_NIGHT[k] < 5 ? 1 : 0)).fill(k));
  let budget = plan.budget;
  while (budget >= 1 && q.length < MOST) {
    let k = pick(s, pool);
    if (!plan.only && (random(s) < (s.night < 12 ? 0.4 : 0.18) || ENEMIES[k].threat > budget)) k = 'shade';
    const elite = s.night >= ELITE_NIGHT && random(s) < 0.12;
    budget -= ENEMIES[k].threat * (elite ? 3 : 1); q.push({ k, elite });
  }
  // once the field is as full as it gets, what is left of the budget makes them tougher instead
  s.boost = budget >= 1 ? plan.budget / (plan.budget - budget) : 1;
  // three surges, each creature from one of the announced sides
  const span = plan.seconds * TPS;
  s.queue = q.map(({ k, elite }, j) => {
    const surge = j % 3, at = s.tick + 10 + Math.floor(surge * span / 3 + random(s) * span / 4.5);
    return { k, at, side: s.sides[j % s.sides.length], ...(elite && { elite }) };
  });
  if (plan.boss) s.queue.push({ k: plan.boss, at: s.tick + Math.floor(span * 0.55), side: s.sides[0] });
  s.queue.sort((a, b) => a.at - b.at);
  s.dawnAt = s.tick + span + SUNRISE * TPS;
}
function creature(s, k, x, y, elite) {
  const plan = nightPlan(s), t = ENEMIES[k];
  const hp = Math.round(t.hp * plan.hp * (t.boss ? 1 / Math.sqrt(STAGES[s.stage].count) : s.boost) * (elite ? 2.5 : 1));
  return { id: s.nextId++, k, x, y, px: x, py: y, hp, max: hp, hit: t.hit * plan.hit * (elite ? 1.3 : 1), cd: 10, slow: 0, slowBy: 0, stun: 0, burn: 0, burnT: 0, to: -1,
    ...(elite && { elite }), ...(t.every && { timer: t.every * TPS }) };
}
function spawn(s, z) {
  const t = ENEMIES[z.k];
  let x = 0, y = 0;
  for (let tries = 0; tries < 20; tries++) {
    if (z.side === 0) x = Math.floor(random(s) * W), y = 0;
    else if (z.side === 2) x = Math.floor(random(s) * W), y = H - 1;
    else x = z.side === 1 ? W - 1 : 0, y = Math.floor(random(s) * H);
    if (t.flies || passable(s.terrain[idx(x, y)])) break;
  }
  s.enemies.push(creature(s, z.k, x + 0.5, y + 0.5, z.elite));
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
  const bite = 28 * STAGES[s.stage].hit * (1 + 0.1 * Math.max(0, s.night - 1)); // what a night's teeth take off in a while
  while (heap.length) {
    const [d, i] = pop(); if (d > dist[i]) continue;
    const here = s.cells[i], w = d + 1 + (here ? 3 + here.hp / bite : 0);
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
  c.hp -= dmg * (c.k === 'wall' ? ENEMIES[e.k].siege || 1 : 1); s.shots.push({ t: 'hit', x: i % W + 0.5, y: Math.floor(i / W) + 0.5, fx: e.x, fy: e.y });
  if (c.k === 'wall') {
    const thorns = (9 * count(s.perks, 'thorns') + 14 * count(s.relics, 'crown')) * c.lv + (c.lv >= 5 ? 5 * (c.lv - 4) : 0);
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
  if (t.digs && !e.dug && s.cells[i]?.k === 'wall' && dig(s, e, i)) return;
  if (t.bursts) {
    s.shots.push({ t: 'burst', x: e.x, y: e.y }); hurtBuilding(s, i, e.hit, e);
    for (const j of around(i)) if (s.cells[j]) hurtBuilding(s, j, e.hit * 0.4, e);
    e.hp = 0; e.spent = true; return;
  }
  if (t.range) s.shots.push({ t: 'rock', x: e.x, y: e.y, tx: i % W + 0.5, ty: Math.floor(i / W) + 0.5 });
  hurtBuilding(s, i, e.hit, e);
}
/** Under the wall in cell `i` and up on its far side, if there is room there. Once, unless it is the great worm. */
function dig(s, e, i) {
  const from = idx(Math.max(0, Math.min(W - 1, Math.floor(e.x))), Math.max(0, Math.min(H - 1, Math.floor(e.y))));
  const x = 2 * (i % W) - from % W, y = 2 * Math.floor(i / W) - Math.floor(from / W);
  if (!inside(x, y) || !passable(s.terrain[idx(x, y)]) || s.cells[idx(x, y)] || isKeep(x, y)) return false;
  s.shots.push({ t: 'dig', x: e.x, y: e.y }, { t: 'dig', x: x + 0.5, y: y + 0.5 });
  e.x = e.px = x + 0.5; e.y = e.py = y + 0.5; e.to = -1; e.dug = true;
  return true;
}
function moveEnemy(s, e, dist) {
  const t = ENEMIES[e.k], keep = idx(KEEP.x, KEEP.y);
  e.px = e.x; e.py = e.y;
  if (e.cd > 0) e.cd--;
  if (e.burnT > 0) { e.burnT--; e.hp -= e.burn / TPS; }
  if (e.slow > 0) e.slow--;
  if (e.stun > 0) { e.stun--; return; }
  let speed = t.speed / TPS * (e.slow > 0 ? 1 - e.slowBy * (t.boss ? 0.5 : 1) : 1) * (TWISTS[s.twist]?.speed || 1);
  if (!t.ghost && s.relics.glacier) speed *= 0.82;
  if (e.k === 'devourer' && e.hp < e.max / 2) speed *= 1.6;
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

/** Damage from a building: armour turns most of an arrow or a bolt aside, and embers keep burning. */
function hurt(e, dmg, kind, st) {
  e.hp -= ENEMIES[e.k].armor && (kind === 'arrow' || kind === 'storm') ? dmg * 0.4 : dmg;
  if (st?.burn) e.burn = Math.max(e.burnT > 0 ? e.burn : 0, st.burn), e.burnT = TPS * 3;
}
const stop = (e, ticks) => { const t = ENEMIES[e.k]; if (ticks && !t.boss && !t.ghost) e.stun = Math.max(e.stun, ticks); };
function fireTowers(s) {
  for (let i = 0; i < CELLS; i++) {
    const c = s.cells[i]; if (!c || !KINDS[c.k].tower) continue;
    if (c.frozen > 0) { c.frozen--; continue; }
    if (c.cd > 0) { c.cd--; continue; }
    const st = towerStats(s, c), x = i % W + 0.5, y = Math.floor(i / W) + 0.5;
    const near = s.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= st.range);
    if (!near.length) continue;
    c.cd = st.period;
    if (c.k === 'frost') {
      c.beat = (c.beat || 0) % 4 + 1;
      for (const e of near) {
        hurt(e, st.dmg, c.k, st);
        if (!ENEMIES[e.k].ghost) e.slow = 32, e.slowBy = st.slow;
        if (c.beat === 4) stop(e, st.freeze);
      }
      s.shots.push({ t: 'frost', x, y, r: st.range }); continue;
    }
    // closest to the keep first; the long bow and the thunderbolt go for the biggest
    const big = c.br === 'b' && (c.k === 'arrow' || c.k === 'storm');
    near.sort(big ? (a, b) => b.hp - a.hp : (a, b) => Math.hypot(a.x - KEEP.x - 0.5, a.y - KEEP.y - 0.5) - Math.hypot(b.x - KEEP.x - 0.5, b.y - KEEP.y - 0.5));
    if (c.k === 'cannon') {
      const at = near[0];
      for (const e of s.enemies) if (e.hp > 0 && Math.hypot(e.x - at.x, e.y - at.y) <= st.splash) { hurt(e, st.dmg, c.k, st); stop(e, st.stun); }
      s.shots.push({ t: 'ball', x, y, tx: at.x, ty: at.y, r: st.splash, fire: c.br === 'a' }); continue;
    }
    if (c.k === 'storm') {
      for (const first of near.slice(0, st.shots)) {
        let from = { x, y }, at = first, power = st.dmg; const hit = new Set();
        for (let n = 0; at && n <= st.jumps; n++) {
          hurt(at, power, c.k, st); stop(at, st.stun); hit.add(at.id); power *= 0.85;
          s.shots.push({ t: 'zap', x: from.x, y: from.y, tx: at.x, ty: at.y, tower: n === 0 });
          from = at;
          at = s.enemies.find(e => e.hp > 0 && !hit.has(e.id) && Math.hypot(e.x - from.x, e.y - from.y) <= 1.8);
        }
      }
      continue;
    }
    for (const e of near.slice(0, st.shots)) {
      hurt(e, st.dmg, c.k, st); s.shots.push({ t: 'arrow', x, y, tx: e.x, ty: e.y, long: c.br === 'b' });
      if (st.splash) { for (const o of s.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= st.splash) hurt(o, st.dmg * 0.6, c.k, st); s.shots.push({ t: 'burst', x: e.x, y: e.y }); }
      if (s.relics.fork) {
        const o = s.enemies.find(o => o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= 1.5);
        if (o) hurt(o, st.dmg * 0.7, c.k, st), s.shots.push({ t: 'arrow', x: e.x, y: e.y + 0.4, tx: o.x, ty: o.y });
      }
    }
  }
  if (s.relics.ballista && s.tick % 16 === 0) {
    const kx = KEEP.x + 0.5, ky = KEEP.y + 0.5;
    let best = null, bd = 4.2;
    for (const e of s.enemies) { const d = Math.hypot(e.x - kx, e.y - ky); if (e.hp > 0 && d < bd) bd = d, best = e; }
    if (best) hurt(best, 40 * s.keepLevel * (1 + s.night / 8) * (1 + 0.12 * s.meta.tower), 'keep'), s.shots.push({ t: 'arrow', x: kx, y: ky, tx: best.x, ty: best.y, long: true });
  }
}
/** What the special ones do while they walk. Nothing of it goes on after sunrise. */
function cunning(s) {
  const born = [];
  if (s.tick > s.dawnAt) return born;
  for (const e of s.enemies) {
    const t = ENEMIES[e.k];
    if (e.hp <= 0) continue;
    if (t.heals && e.stun <= 0 && (s.tick + e.id) % TPS === 0) {
      let any = false;
      // one mending a second is all anyone can take, however many menders stand around
      for (const o of s.enemies) if (o !== e && o.hp > 0 && o.hp < o.max && s.tick - (o.mended || -1e9) >= TPS && Math.hypot(o.x - e.x, o.y - e.y) <= 1.8) {
        o.hp = Math.min(o.max, o.hp + o.max * (ENEMIES[o.k].boss ? 0.01 : 0.06)); o.mended = s.tick; any = true;
      }
      if (any) s.shots.push({ t: 'heal', x: e.x, y: e.y });
    }
    // (a boss saved before bosses had tricks has no timer yet)
    if (t.every && (e.timer = (e.timer ?? t.every * TPS) - 1) <= 0) {
      e.timer = t.every * TPS;
      if (t.calls && s.enemies.length + born.length < 160) for (const dx of [-0.35, 0.35]) born.push(creature(s, t.calls, Math.max(0.5, Math.min(W - 0.5, e.x + dx)), e.y));
      if (t.digs) e.dug = false;
      if (t.freezes) {
        const towers = [];
        for (let i = 0; i < CELLS; i++) if (s.cells[i] && KINDS[s.cells[i].k].tower) towers.push(i);
        towers.sort((a, b) => Math.hypot(a % W + 0.5 - e.x, Math.floor(a / W) + 0.5 - e.y) - Math.hypot(b % W + 0.5 - e.x, Math.floor(b / W) + 0.5 - e.y));
        for (const i of towers.slice(0, 3)) s.cells[i].frozen = TPS * 3;
        s.shots.push({ t: 'frost', x: e.x, y: e.y, r: 2 });
      }
    }
  }
  return born;
}

/** A carpenter walks to the worst damaged thing (or the one you pointed at) and mends it. */
function work(s, b, other) {
  const keep = idx(KEEP.x, KEEP.y), lead = b === s.builder;
  const ratio = i => i === keep ? s.keepHp / keepMax(s) : s.cells[i] ? s.cells[i].hp / maxHp(s, s.cells[i].k, s.cells[i].lv) : 1;
  let goal = lead && s.priority >= 0 && ratio(s.priority) < 1 ? s.priority : -1;
  if (goal < 0) {
    if (b.to >= 0 && ratio(b.to) < 0.999) goal = b.to;
    let worst = goal >= 0 ? ratio(goal) - 0.25 : 1;
    for (let i = 0; i < CELLS; i++) { const r = ratio(i); if (r < worst && i !== other) worst = r, goal = i; }
    if (lead && s.priority >= 0) s.priority = -1;
  }
  b.to = goal; b.px = b.x; b.py = b.y;
  const tx = goal >= 0 ? goal % W + 0.5 : KEEP.x + (lead ? 0.5 : 1.3), ty = goal >= 0 ? Math.floor(goal / W) + 0.5 : KEEP.y + 1.3;
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), reach = goal >= 0 ? 0.75 : 0.05, speed = 4.5 / TPS;
  b.busy = false;
  if (d > reach) { const step = Math.min(speed, d - reach + 0.01); b.x += dx / d * step; b.y += dy / d * step; return; }
  if (goal < 0) return;
  b.busy = true;
  const fast = (1 + 0.15 * s.meta.repair) * (1 + 0.4 * count(s.perks, 'hands'));
  if (goal === keep) s.keepHp = Math.min(keepMax(s), s.keepHp + (8 + keepMax(s) * 0.008) * fast / TPS);
  else { const c = s.cells[goal], max = maxHp(s, c.k, c.lv); c.hp = Math.min(max, c.hp + (6 + max * 0.05) * fast / TPS); }
}

function dawn(s) {
  const bonus = Math.round((20 + 4 * s.night + income(s) * 6) * (TWISTS[s.twist]?.dawn || 1))
    + (s.relics.vault ? Math.min(100 + 20 * s.night, Math.round(s.gold * 0.12)) : 0);
  s.gold += bonus; s.dawnGold = bonus; s.priority = -1; s.bells = 0; s.twist = ''; s.boost = 1;
  s.cells.forEach(c => { if (c) c.hp = maxHp(s, c.k, c.lv), delete c.frozen; });
  s.keepHp = Math.min(keepMax(s), s.keepHp + keepMax(s) * 0.2);
  if (s.night === NIGHTS && !s.endless) s.phase = 'won';
  else if (s.night % CHAPTER === 0) offerRelic(s); else offer(s);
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
    const born = cunning(s);
    if (s.relics.mortar && s.tick % TPS === 0) for (const c of s.cells) if (c?.k === 'wall') c.hp = Math.min(maxHp(s, c.k, c.lv), c.hp + maxHp(s, c.k, c.lv) * 0.015);
    // sunlight ends every night, so a fort nothing can break and nothing can shoot from never stalls the game
    if (s.tick > s.dawnAt) for (const e of s.enemies) if (e.hp > 0) { e.hp -= e.max * (ENEMIES[e.k].boss ? 0.035 : 0.09) / TPS; if (e.hp <= 0) e.sun = true; }
    for (const e of s.enemies) if (e.hp <= 0 && !e.spent) {
      const t = ENEMIES[e.k], gain = Math.max(1, Math.round((t.bounty * 0.45 + s.night / 30) * (1 + 0.25 * count(s.perks, 'bounty')) * (TWISTS[s.twist]?.bounty || 1) * (e.elite ? 3 : 1)));
      if (e.sun) { s.shots.push({ t: 'die', x: e.x, y: e.y, k: e.k, gain: 0 }); continue; }
      s.gold += gain; s.stats.kills++; if (t.boss) s.stats.bosses++;
      s.shots.push({ t: 'die', x: e.x, y: e.y, k: e.k, gain });
      if (t.splits) for (const dx of [-0.3, 0, 0.3]) born.push(creature(s, 'mite', Math.max(0.5, Math.min(W - 0.5, e.x + dx)), e.y));
    }
    s.enemies = s.enemies.filter(e => e.hp > 0).concat(born);
    work(s, s.builder, s.relics.brother ? s.builder2.to : undefined);
    if (s.relics.brother) work(s, s.builder2, s.builder.to);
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
  if (!d || d.v !== 2 || !int(d.stage, 0, STAGES.length - 1) || !['day', 'night', 'relic', 'perk', 'won', 'lost'].includes(d.phase)) bad();
  if (!int(d.night, 0, 100000) || !int(d.tick) || !int(d.rng, 1, 0xffffffff) || !num(d.gold, 0, 1e15) || !int(d.keepLevel, 1, 100) || !num(d.keepHp, 0, 1e12) || !int(d.nextId, 1) || !int(d.dawnAt) || !int(d.priority, -1, CELLS - 1)) bad();
  if (!Array.isArray(d.terrain) || d.terrain.length !== CELLS || !d.terrain.every(v => int(v, 0, 4))) bad();
  if (!Array.isArray(d.cells) || d.cells.length !== CELLS || !d.cells.every((c, i) => c === null || building(c) && num(c.hp, 0, 1e15) && int(c.cd, 0, 1000) && passable(d.terrain[i]) && i !== idx(KEEP.x, KEEP.y)
    && (c.frozen === undefined || int(c.frozen, 0, 1000)) && (c.beat === undefined || int(c.beat, 0, 4)))) bad();
  if (!d.rubble || typeof d.rubble !== 'object' || !Object.entries(d.rubble).every(([i, r]) => int(+i, 0, CELLS - 1) && building(r))) bad();
  if (!Array.isArray(d.enemies) || d.enemies.length > 600 || !d.enemies.every(e => e && Object.hasOwn(ENEMIES, e.k) && num(e.x, -1, W + 1) && num(e.y, -1, H + 1) && num(e.hp, -1e9, 1e18) && num(e.max, 0, 1e18) && num(e.hit) && int(e.to, -1, CELLS - 1) && (e.timer === undefined || int(e.timer, -1, 1000)))) bad();
  if (!Array.isArray(d.queue) || d.queue.length > 600 || !d.queue.every(z => z && Object.hasOwn(ENEMIES, z.k) && int(z.at) && int(z.side, 0, 3))) bad();
  if (!Array.isArray(d.sides) || d.sides.length > 4 || !d.sides.every(v => int(v, 0, 3))) bad();
  if (!d.perks || !Object.entries(d.perks).every(([k, v]) => PERKS.includes(k) && int(v, 0, 100000))) bad();
  // the fields below are newer than the first saves of these rules: a save without them is filled in
  if (d.relics !== undefined && !(d.relics && Object.entries(d.relics).every(([k, v]) => RELICS.includes(k) && v === 1))) bad();
  if (d.relicOffers !== undefined && !(Array.isArray(d.relicOffers) && d.relicOffers.every(r => RELICS.includes(r)))) bad();
  if (d.phase === 'relic' && !d.relicOffers?.length) bad();
  if (d.bells !== undefined && !int(d.bells, 0, 5) || d.boost !== undefined && !num(d.boost, 1, 1e9) || d.twist !== undefined && d.twist !== '' && !Object.hasOwn(TWISTS, d.twist)) bad();
  if (d.rerolled !== undefined && typeof d.rerolled !== 'boolean') bad();
  if (d.builder2 !== undefined && !(d.builder2 && num(d.builder2.x, -1, W + 1) && num(d.builder2.y, -1, H + 1))) bad();
  if (!Array.isArray(d.offers) || !d.offers.every(p => PERKS.includes(p)) || d.phase === 'perk' && !d.offers.length) bad();
  if (!d.meta || !UPGRADES.every(k => int(d.meta[k], 0, 10000))) bad();
  if (!d.stats || !['kills', 'lost', 'bosses'].every(k => int(d.stats[k])) || !num(d.stats.keepLow, 0, 1) || !d.paid || !int(d.paid.nights, 0, 100000) || !int(d.paid.bosses, 0, 100000)) bad();
  if (!d.builder || !num(d.builder.x, -1, W + 1) || !num(d.builder.y, -1, H + 1)) bad();
  const s = createRun(d.stage, d.meta, String(d.seed));
  s.twist = '';
  for (const k of [...Object.keys(s), 'dawnGold']) if (k !== 'shots' && k in d) s[k] = structuredClone(d[k]);
  // a run saved when ten nights were the whole of it carries on towards fifty
  if (s.night < NIGHTS) { s.endless = false; if (s.phase === 'won') s.phase = 'day', planNext(s); }
  return s;
}
