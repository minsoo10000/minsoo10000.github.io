// A player that only uses legal commands: keeps the fence closed, fills the inside, raises walls and towers.
import * as C from '../core.mjs';
const { W, KEEP, idx } = C;
const ring = [], inner = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x || y) (Math.max(Math.abs(x), Math.abs(y)) === 2 ? ring : inner).push({ x: KEEP.x + x, y: KEEP.y + y });
const ORDER = ['arrow', 'arrow', 'mine', 'cannon', 'arrow', 'frost', 'mine', 'cannon'];
export function spend(s) {
  if (s.phase === 'perk') { const want = ['masonry', 'stakes', 'whet', 'thorns', 'powder', 'hands', 'pickaxe', 'reach']; C.command(s, { type: 'perk', id: want.find(p => s.offers.includes(p)) || s.offers[0] }); return; }
  C.command(s, { type: 'rebuild' });
  for (const p of ring) if (!s.cells[idx(p.x, p.y)]) C.command(s, { type: 'build', kind: 'wall', ...p });
  for (let n = 0; n < 40; n++) {
    const built = inner.filter(p => s.cells[idx(p.x, p.y)]).length;
    if (built < inner.length) {
      const free = inner.filter(p => !s.cells[idx(p.x, p.y)]), vein = free.find(p => s.terrain[idx(p.x, p.y)] === C.GROUND.ore);
      const kind = ORDER[built], spot = kind === 'mine' && vein ? vein : free.find(p => p !== vein) || free[0];
      if (C.command(s, { type: 'build', kind, ...spot }).ok) continue;
    }
    const towers = s.cells.map((c, i) => c && C.KINDS[c.k].tower ? { c, i } : null).filter(Boolean).sort((a, b) => C.upgradeCost(a.c) - C.upgradeCost(b.c));
    const walls = s.cells.filter(c => c?.k === 'wall');
    if (walls.length && (!towers.length || Math.min(...walls.map(c => c.lv)) <= towers[0].c.lv) && C.command(s, { type: 'upgradeWalls' }).ok) continue;
    if (towers.length && C.command(s, { type: 'upgrade', x: towers[0].i % W, y: Math.floor(towers[0].i / W), br: 'a' }).ok) continue;
    return;
  }
}
/** Plays whole nights until the run ends (or `nights` have been survived). `check` sees the state now and then. */
export function play(s, nights = C.NIGHTS, check) {
  for (let guard = 0; guard < 400 && s.phase !== 'lost'; guard++) {
    if (s.phase === 'won') { if (nights <= C.NIGHTS) return s; C.command(s, { type: 'endless' }); continue; }
    spend(s);
    if (s.phase !== 'day') continue;
    if (s.night >= nights) return s;
    C.command(s, { type: 'night' });
    for (let t = 0; s.phase === 'night'; t += 20) {
      if (t > 20000) throw Error(`night ${s.night} never ended`);
      C.step(s, 20); s.shots.length = 0;
      if (t % 100 === 0) spend(s);
      if (t % 400 === 0) check?.(s);
    }
  }
  return s;
}
