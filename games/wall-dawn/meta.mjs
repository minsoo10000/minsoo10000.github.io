/* What stays between runs: dawnlight, permanent upgrades, stars and records. Pure, also used by the hub's restore. */
import { STAGES, UPGRADES, NIGHTS } from './core.mjs';

export const newMeta = () => ({ v: 2, earned: 0, up: Object.fromEntries(UPGRADES.map(k => [k, 0])), stars: STAGES.map(() => 0), best: STAGES.map(() => 0), runs: 0 });
export const upgradePrice = level => Math.round(8 * 1.3 ** level);
export function spentLight(m) { let n = 0; for (const k of UPGRADES) for (let i = 0; i < m.up[k]; i++) n += upgradePrice(i); return n; }
export const light = m => Math.max(0, m.earned - spentLight(m));
export function buyUpgrade(m, id) {
  if (!UPGRADES.includes(id) || light(m) < upgradePrice(m.up[id])) return false;
  m.up[id]++; return true;
}
/** A place opens once the one before it has been survived. */
export const unlocked = (m, stage) => stage === 0 || m.stars[stage - 1] > 0;

/**
 * Pay for what the run has done since it was last paid: safe to call at a win, again after endless nights, or when a
 * run is given up. `lasted` is the number of nights survived.
 */
export function settle(m, s) {
  const lasted = s.phase === 'night' || s.phase === 'lost' ? Math.max(0, s.night - 1) : s.night;
  const worth = 1 + s.stage * 0.6;
  const nights = Math.max(0, lasted - s.paid.nights), bosses = Math.max(0, s.stats.bosses - s.paid.bosses);
  let gained = 0;
  for (let n = s.paid.nights + 1; n <= lasted; n++) gained += 2 + Math.ceil(n / 3);
  gained = Math.round(gained * worth + bosses * 6 * worth);
  s.paid = { nights: s.paid.nights + nights, bosses: s.paid.bosses + bosses };
  let stars = 0;
  if (lasted >= NIGHTS) {
    stars = 1;
    if (s.stats.keepLow >= 0.7) stars++;
    if (s.stats.lost <= 6) stars++;
  }
  const fresh = Math.max(0, stars - m.stars[s.stage]);
  gained += Math.round(fresh * 12 * worth);
  m.stars[s.stage] = Math.max(m.stars[s.stage], stars);
  m.best[s.stage] = Math.max(m.best[s.stage], lasted);
  m.earned += gained;
  return { gained, stars, fresh, lasted };
}

const int = (v, max = 1e9) => Number.isSafeInteger(v) && v >= 0 && v <= max;
export function restoreMeta(d) {
  if (!d || d.v !== 2 || !int(d.earned, 1e12) || !int(d.runs) || !d.up || !UPGRADES.every(k => int(d.up[k], 200))
    || !Array.isArray(d.stars) || !Array.isArray(d.best) || d.stars.length > STAGES.length || d.best.length > STAGES.length
    || !d.stars.every(v => int(v, 3)) || !d.best.every(v => int(v, 100000))) throw Error('saved progress');
  const m = newMeta();
  m.earned = d.earned; m.runs = d.runs;
  for (const k of UPGRADES) m.up[k] = d.up[k];
  d.stars.forEach((v, i) => { m.stars[i] = v; });
  d.best.forEach((v, i) => { m.best[i] = v; });
  return m;
}
/** Restoring a backup never takes progress away: the larger of each. */
export function mergeMeta(a, b) {
  const m = newMeta();
  m.runs = Math.max(a.runs, b.runs);
  for (const k of UPGRADES) m.up[k] = Math.max(a.up[k], b.up[k]);
  m.stars = m.stars.map((_, i) => Math.max(a.stars[i], b.stars[i]));
  m.best = m.best.map((_, i) => Math.max(a.best[i], b.best[i]));
  m.earned = Math.max(a.earned, b.earned, spentLight(m));
  return m;
}

/** For the Game Box restore: the text to store for one of this game's keys, or null if the file's value is not usable. */
export function checkBackup(key, data, current, restoreRun) {
  try {
    if (key === 'walls-at-dawn.v2') {
      const incoming = restoreMeta(data);
      let mine = null;
      try { mine = current ? restoreMeta(JSON.parse(current)) : null; } catch { mine = null; }
      return JSON.stringify(mine ? mergeMeta(mine, incoming) : incoming);
    }
    if (key === 'walls-at-dawn.run.v2') return JSON.stringify(restoreRun(data), (k, v) => k === 'shots' ? undefined : v);
    // a run from the first version: kept so that an old backup file still restores, though the game no longer reads it
    if (key === 'walls-at-dawn.solo.v1') return data && data.version === 1 ? JSON.stringify(data) : null;
  } catch { return null; }
  return null;
}
