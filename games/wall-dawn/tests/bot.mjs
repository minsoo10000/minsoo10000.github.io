// A player that only uses legal commands: keeps the fence closed, fills the inside, raises walls and towers,
// and rings the bell when the night gets close.
import * as C from '../core.mjs';
const { W, KEEP, idx } = C;
const ring = [], inner = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x || y) (Math.max(Math.abs(x), Math.abs(y)) === 2 ? ring : inner).push({ x: KEEP.x + x, y: KEEP.y + y });
const ORDER = ['arrow', 'arrow', 'mine', 'cannon', 'arrow', 'frost', 'mine', 'cannon'];
const PERK_WANT = ['masonry', 'stakes', 'whet', 'thorns', 'powder', 'smith', 'hands', 'pickaxe', 'charge', 'reach'];
const RELIC_WANT = ['ballista', 'twinbell', 'royal', 'mortar', 'ember', 'brother', 'fork', 'glacier', 'crown', 'vault'];
export function spend(s) {
  if (s.phase === 'relic') { C.command(s, { type: 'relic', id: RELIC_WANT.find(p => s.relicOffers.includes(p)) }); }
  if (s.phase === 'perk') { C.command(s, { type: 'perk', id: PERK_WANT.find(p => s.offers.includes(p)) || s.offers[0] }); return; }
  if (s.phase === 'night' && s.bells && s.enemies.some(e => Math.hypot(e.x - KEEP.x - 0.5, e.y - KEEP.y - 0.5) < 3.2) && s.enemies.length > 5) C.command(s, { type: 'bell' });
  C.command(s, { type: 'rebuild' });
  for (const p of ring) if (!s.cells[idx(p.x, p.y)]) C.command(s, { type: 'build', kind: 'wall', ...p });
  const walls = () => s.cells.filter(c => c?.k === 'wall');
  for (let n = 0; n < 60; n++) {
    const built = inner.filter(p => s.cells[idx(p.x, p.y)]).length;
    const strong = s.cells.filter(c => c && C.KINDS[c.k].tower).length;
    if (built < inner.length) {
      const free = inner.filter(p => !s.cells[idx(p.x, p.y)]), vein = free.find(p => s.terrain[idx(p.x, p.y)] === C.GROUND.ore);
      let kind = ORDER[built] || (built % 4 === 0 ? 'mine' : built % 4 === 2 && C.unlockedKind(s, 'storm') ? 'storm' : built % 4 === 1 ? 'cannon' : 'arrow');
      if (built < 8 || C.buildCost(s, kind) < 0.5 * s.gold + 60 || strong < 8) {
        const spot = kind === 'mine' && vein ? vein : free.find(p => p !== vein) || free[0];
        if (C.command(s, { type: 'build', kind, ...spot }).ok) continue;
        // the first buildings are worth saving up for
        if (built < 6) return;
      }
    }
    const towers = s.cells.map((c, i) => c && C.KINDS[c.k].tower ? { c, i } : null).filter(Boolean).sort((a, b) => C.upgradeCost(a.c, s) - C.upgradeCost(b.c, s));
    if (walls().length && (!towers.length || Math.min(...walls().map(c => c.lv)) <= towers[0].c.lv) && C.command(s, { type: 'upgradeWalls' }).ok) continue;
    if (towers.length && C.command(s, { type: 'upgrade', x: towers[0].i % W, y: Math.floor(towers[0].i / W), br: towers[0].i % 3 ? 'a' : 'b' }).ok) continue;
    if (s.gold > C.keepCost(s) * 2 && C.command(s, { type: 'upgrade', ...KEEP }).ok) continue;
    return;
  }
}
/** Plays whole nights until the run ends (or `nights` have been survived). `check` sees the state now and then. */
export function play(s, nights = C.NIGHTS, check) {
  for (let guard = 0; guard < 1200 && s.phase !== 'lost'; guard++) {
    if (s.phase === 'won') { if (nights <= C.NIGHTS) return s; C.command(s, { type: 'endless' }); continue; }
    spend(s);
    if (s.phase !== 'day') continue;
    if (s.night >= nights) return s;
    C.command(s, { type: 'night' });
    for (let t = 0; s.phase === 'night'; t += 20) {
      if (t > 20000) throw Error(`night ${s.night} never ended`);
      C.step(s, 20); s.shots.length = 0;
      if (t % 60 === 0) spend(s);
      if (t % 400 === 0) check?.(s);
    }
  }
  return s;
}
