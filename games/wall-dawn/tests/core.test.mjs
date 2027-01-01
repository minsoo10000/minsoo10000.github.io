import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../core.mjs';
import * as M from '../meta.mjs';
import { play } from './bot.mjs';

const cell = (s, x, y) => s.cells[C.idx(x, y)];
const freeSpot = (s, kind) => { for (let y = 1; y < C.H - 1; y++) for (let x = 1; x < C.W - 1; x++) { const e = C.buildError(s, kind, x, y); if (!e) return { x, y }; } return null; };
const frozen = s => JSON.stringify(C.snapshot(s));

test('a new run is a fence with three gaps around the keep, and closing them closes the way in', () => {
  const s = C.createRun(0, {}, 'a');
  assert.equal(s.cells.filter(c => c?.k === 'wall').length, 13);
  assert.ok(C.openPath(s));
  for (const [dx, dy] of [[0, -2], [-2, 0], [1, 2]]) assert.equal(C.command(s, { type: 'build', kind: 'wall', x: C.KEEP.x + dx, y: C.KEEP.y + dy }).ok, true);
  assert.equal(C.openPath(s), null);
});

test('every walkable cell reaches the keep on every place and many seeds', () => {
  for (let stage = 0; stage < C.STAGES.length; stage++) for (let seed = 0; seed < 60; seed++) {
    const s = C.createRun(stage, {}, `s${seed}`), q = [C.idx(C.KEEP.x, C.KEEP.y)], seen = new Set(q);
    for (let n = 0; n < q.length; n++) for (const j of C.around(q[n])) if (!seen.has(j) && C.passable(s.terrain[j])) seen.add(j), q.push(j);
    s.terrain.forEach((v, i) => { if (C.passable(v)) assert.ok(seen.has(i), `place ${stage}, seed ${seed}, cell ${i}`); });
  }
});

test('refused commands spend nothing and change nothing', () => {
  const s = C.createRun(0, {}, 'b'), before = frozen(s);
  for (const c of [null, {}, { type: 'give', gold: 1e9 }, { type: 'build', kind: '__proto__', x: 3, y: 3 }, { type: 'build', kind: 'wall', x: 0, y: 3 },
    { type: 'build', kind: 'wall', x: C.KEEP.x, y: C.KEEP.y }, { type: 'build', kind: 'wall', x: 3.5, y: 3 }, { type: 'upgrade', x: 2, y: 2 }, { type: 'sell', x: C.KEEP.x, y: C.KEEP.y },
    { type: 'perk', id: 'purse' }, { type: 'endless' }, { type: 'repair', x: 3, y: 5 }, { type: 'rebuild' }]) {
    assert.equal(C.command(s, c).ok, false, JSON.stringify(c));
    assert.equal(frozen(s), before, JSON.stringify(c));
  }
  s.gold = 0;
  assert.equal(C.command(s, { type: 'upgradeWalls' }).error, 'gold');
});

test('walls have no top level; a tower takes a shape at its third', () => {
  const s = C.createRun(0, {}, 'c'); s.gold = 1e9;
  for (let i = 0; i < 12; i++) assert.equal(C.command(s, { type: 'upgrade', x: 3, y: 5 }).ok, true);
  assert.equal(cell(s, 3, 5).lv, 13);
  assert.equal(cell(s, 3, 5).hp, C.maxHp(s, 'wall', 13));
  const at = freeSpot(s, 'arrow');
  C.command(s, { type: 'build', kind: 'arrow', ...at });
  C.command(s, { type: 'upgrade', ...at });
  assert.equal(C.command(s, { type: 'upgrade', ...at }).error, 'branch');
  assert.equal(C.command(s, { type: 'upgrade', ...at, br: 'b' }).ok, true);
  assert.equal(cell(s, at.x, at.y).br, 'b');
  assert.ok(C.towerStats(s, cell(s, at.x, at.y)).range > C.KINDS.arrow.range + 1);
});

test('raising all walls lifts the lowest first', () => {
  const s = C.createRun(0, {}, 'd'); s.gold = 1e6;
  C.command(s, { type: 'upgrade', x: 3, y: 5 });
  const r = C.command(s, { type: 'upgradeWalls' });
  assert.deepEqual([r.ok, r.lv, r.count], [true, 2, 12]);
  assert.ok(s.cells.every(c => c?.k !== 'wall' || c.lv === 2));
});

test('the same seed and commands give the same night, also after saving in the middle', () => {
  const a = C.createRun(1, {}, 'same'), at = freeSpot(a, 'arrow');
  C.command(a, { type: 'build', kind: 'arrow', ...at }); C.command(a, { type: 'night' }); C.step(a, 300); a.shots.length = 0;
  const b = C.restore(JSON.parse(frozen(a)));
  C.step(a, 600); C.step(b, 600);
  a.shots.length = 0; b.shots.length = 0;
  assert.equal(frozen(b), frozen(a));
});

test('an undefended keep falls, and then the run takes no more commands', () => {
  const s = C.createRun(0, {}, 'e'); s.cells.fill(null);
  C.command(s, { type: 'night' });
  for (let i = 0; i < 300 && s.phase === 'night'; i++) C.step(s, 20);
  // one night of shades may not be enough; keep them coming
  while (s.phase !== 'lost') { if (s.phase === 'perk') C.command(s, { type: 'perk', id: s.offers[0] }); C.command(s, { type: 'night' }); C.step(s, 4000); s.cells.fill(null); }
  assert.equal(s.keepHp, 0);
  assert.equal(C.command(s, { type: 'night' }).error, 'over');
});

test('sunrise ends a night even when nothing can reach the creatures', () => {
  const s = C.createRun(0, { wall: 60 }, 'f'); s.gold = 1e6;
  for (const [dx, dy] of [[0, -2], [-2, 0], [1, 2]]) C.command(s, { type: 'build', kind: 'wall', x: C.KEEP.x + dx, y: C.KEEP.y + dy });
  C.command(s, { type: 'night' });
  C.step(s, 100 * C.TPS);
  assert.equal(s.phase, 'perk');
  assert.equal(s.stats.kills, 0);
});

test('fallen buildings leave rubble that can be raised again as they were', () => {
  const s = C.createRun(0, {}, 'g'); s.gold = 1e5;
  C.command(s, { type: 'upgrade', x: 3, y: 5 }); C.command(s, { type: 'night' });
  cell(s, 3, 5).hp = 0.1; s.priority = -1;
  s.enemies.push({ id: 999, k: 'brute', x: 3.5, y: 4.9, px: 3.5, py: 4.9, hp: 1e6, max: 1e6, hit: 500, cd: 0, slow: 0, slowBy: 0, stun: 0, burn: 0, burnT: 0, to: C.idx(3, 5) });
  s.builder = { x: 9, y: 13 };
  C.step(s);
  assert.equal(cell(s, 3, 5), null);
  assert.equal(s.rubble[C.idx(3, 5)].lv, 2);
  s.enemies = []; 
  assert.equal(C.command(s, { type: 'rebuild' }).ok, true);
  assert.equal(cell(s, 3, 5).lv, 2);
});

test('the carpenter mends the worst damage, or what was pointed at first', () => {
  const s = C.createRun(0, {}, 'h'); C.command(s, { type: 'night' }); s.queue = [{ k: 'shade', at: 1e9, side: 0 }]; s.dawnAt = 1e9;
  const a = cell(s, 3, 5), b = cell(s, 7, 9); a.hp = 20; b.hp = 100;
  C.command(s, { type: 'priority', x: 7, y: 9 });
  C.step(s, 2 * C.TPS);
  assert.ok(b.hp > 100 && a.hp === 20);
  C.step(s, 16 * C.TPS);
  assert.equal(a.hp, C.maxHp(s, 'wall', 1));
});

test('a sensible player can survive the first place and the save stays readable', () => {
  let wins = 0;
  for (let n = 0; n < 5; n++) {
    const s = play(C.createRun(0, {}, `bot${n}`), C.NIGHTS, st => assert.equal(frozen(C.restore(JSON.parse(frozen(st)))), frozen(st)));
    if (s.phase === 'won') wins++;
  }
  assert.ok(wins >= 3, `won ${wins} of 5`);
});

test('the last place asks for permanent upgrades', () => {
  const last = C.STAGES.length - 1;
  assert.equal(play(C.createRun(last, {}, 'x')).phase, 'lost');
  assert.equal(play(C.createRun(last, { gold: 9, wall: 9, tower: 9, mine: 9, repair: 9 }, 'x')).phase, 'won');
});

test('after winning the nights go on until the keep falls or for a long while', () => {
  const s = play(C.createRun(0, {}, 'bot0'), 14);
  assert.ok(s.night > C.NIGHTS && s.endless);
});

test('a bad save is refused', () => {
  const s = C.createRun(0, {}, 'i');
  for (const edit of [d => d.v = 1, d => d.gold = -1, d => d.terrain.pop(), d => d.cells[C.idx(3, 5)].k = 'constructor', d => d.cells[C.idx(3, 5)].hp = Infinity, d => d.stage = 9, d => d.phase = 'perk', d => d.perks = { cheat: 1 }]) {
    const d = C.snapshot(s); edit(d); assert.throws(() => C.restore(d), edit.toString());
  }
});

test('dawnlight is paid once per night, stars open the next place, upgrades cost more each time', () => {
  const m = M.newMeta();
  assert.equal(M.unlocked(m, 1), false);
  const s = play(C.createRun(0, {}, 'bot0'));
  const first = M.settle(m, s);
  assert.ok(first.gained > 40 && first.stars >= 1);
  assert.equal(M.settle(m, s).gained, 0);
  assert.equal(M.unlocked(m, 1), true);
  const price = M.upgradePrice(0);
  assert.equal(M.buyUpgrade(m, 'wall'), true);
  assert.equal(M.light(m), first.gained - price);
  assert.ok(M.upgradePrice(1) > price);
  assert.equal(M.buyUpgrade(m, 'nothing'), false);
});

test('a run given up mid-night pays only for the nights already survived', () => {
  const m = M.newMeta(), s = C.createRun(0, {}, 'j');
  C.command(s, { type: 'night' });
  assert.deepEqual(M.settle(m, s), { gained: 0, stars: 0, fresh: 0, lasted: 0 });
});
