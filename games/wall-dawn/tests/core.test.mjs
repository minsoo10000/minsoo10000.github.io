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

const STRONG = { gold: 14, wall: 14, tower: 14, mine: 14, repair: 14 };
const strong = play(C.createRun(0, STRONG, 'bot1'));

test('the first run ends well short of fifty nights, and upgrades carry a run all the way', () => {
  for (let n = 0; n < 3; n++) {
    const s = play(C.createRun(0, {}, `bot${n}`));
    assert.equal(s.phase, 'lost');
    assert.ok(s.night >= 12 && s.night <= 35, `run ${n} fell on night ${s.night}`);
  }
  assert.deepEqual([strong.phase, strong.night], ['won', C.NIGHTS]);
  assert.equal(Object.keys(strong.relics).length, 4);
});

test('the last place can be started but asks for far more', () => {
  const last = C.STAGES.length - 1;
  assert.ok(play(C.createRun(last, {}, 'x')).night < 20);
  assert.ok(play(C.createRun(last, STRONG, 'x')).night >= 25);
});

test('a save taken at any point of a long run reads back as it was', () => {
  let seen = 0;
  play(C.createRun(4, STRONG, 'save'), C.NIGHTS, st => { seen++; assert.equal(frozen(C.restore(JSON.parse(frozen(st)))), frozen(st)); });
  assert.ok(seen > 30, `checked ${seen} times`);
});

test('after fifty nights the run goes on until the keep falls', () => {
  const s = C.restore(JSON.parse(frozen(strong)));
  assert.equal(C.command(s, { type: 'endless' }).ok, true);
  assert.equal(s.phase, 'relic');
  play(s, 200);
  assert.equal(s.phase, 'lost');
  assert.ok(s.endless && s.night > C.NIGHTS && s.night < 100, `fell on night ${s.night}`);
});

test('a chapter ends with its boss, a relic and then a supply', () => {
  assert.deepEqual([5, 10, 20, 30, 40, 50, 55, 60].map(C.bossOf), ['giant', 'queen', 'worm', 'witch', 'colossus', 'devourer', 'giant', 'queen']);
  const s = C.createRun(0, STRONG, 'relic');
  play(s, 9);
  C.command(s, { type: 'night' });
  s.queue = []; s.enemies = [];
  C.step(s);
  assert.equal(s.phase, 'relic');
  assert.equal(s.relicOffers.length, 3);
  assert.equal(C.command(s, { type: 'perk', id: 'purse' }).ok, false);
  assert.equal(C.command(s, { type: 'relic', id: s.relicOffers[0] }).ok, true);
  assert.equal(s.phase, 'perk');
});

test('the supplies can be drawn again once, for gold', () => {
  const s = C.createRun(0, {}, 'reroll');
  C.command(s, { type: 'night' }); s.queue = []; s.enemies = []; C.step(s);
  const first = [...s.offers], gold = s.gold;
  assert.equal(C.command(s, { type: 'reroll' }).ok, true);
  assert.equal(s.gold, gold - C.rerollCost(s));
  assert.ok(s.offers.every(p => !first.includes(p)));
  assert.equal(C.command(s, { type: 'reroll' }).ok, false);
});

test('the bell stops the foes once a night, but not a wraith', () => {
  const s = C.createRun(0, {}, 'bell');
  assert.equal(C.command(s, { type: 'bell' }).ok, false);
  C.command(s, { type: 'night' }); C.step(s, 60);
  s.enemies.push({ ...s.enemies[0], id: 9999, k: 'wraith' });
  assert.equal(C.command(s, { type: 'bell' }).ok, true);
  assert.ok(s.enemies.every(e => e.hp < e.max && (e.k === 'wraith' ? e.stun === 0 : e.stun > 0)));
  assert.equal(C.command(s, { type: 'bell' }).ok, false);
});

test('storm towers open after the first chapter, and a tower wakes at its seventh level', () => {
  const s = C.createRun(0, {}, 'storm'); s.gold = 1e9;
  const at = freeSpot(s, 'arrow');
  assert.equal(C.buildError(s, 'storm', at.x, at.y), 'locked');
  s.night = 10;
  assert.equal(C.command(s, { type: 'build', kind: 'storm', ...at }).ok, true);
  for (let i = 0; i < 5; i++) C.command(s, { type: 'upgrade', ...at, br: 'a' });
  const before = C.towerStats(s, cell(s, at.x, at.y)).jumps;
  assert.equal(C.awake(cell(s, at.x, at.y)), false);
  C.command(s, { type: 'upgrade', ...at });
  assert.equal(C.awake(cell(s, at.x, at.y)), true);
  assert.ok(C.towerStats(s, cell(s, at.x, at.y)).jumps > before);
});

test('raising all towers leaves the ones still waiting for a shape', () => {
  const s = C.createRun(0, {}, 'towers'); s.gold = 1e6;
  const a = freeSpot(s, 'arrow'); C.command(s, { type: 'build', kind: 'arrow', ...a });
  assert.deepEqual(C.command(s, { type: 'upgradeTowers' }).count, 1);
  assert.equal(cell(s, a.x, a.y).lv, 2);
  assert.equal(C.command(s, { type: 'upgradeTowers' }).error, 'empty');
});

test('a run saved when ten nights were the whole game carries on towards fifty', () => {
  const s = C.snapshot(C.createRun(0, {}, 'old'));
  for (const k of ['relics', 'relicOffers', 'rerolled', 'bells', 'twist', 'boost', 'builder2']) delete s[k];
  Object.assign(s, { night: 10, phase: 'won' });
  const back = C.restore(s);
  assert.deepEqual([back.phase, back.night, back.endless], ['day', 10, false]);
  assert.equal(C.command(back, { type: 'night' }).ok, true);
  // a great one saved mid-night before they had tricks can still be saved again
  C.step(back, 400);
  back.enemies.push({ id: 999, k: 'devourer', x: 0.5, y: 0.5, px: 0.5, py: 0.5, hp: 1e9, max: 1e9, hit: 1, cd: 10, slow: 0, slowBy: 0, stun: 0, burn: 0, burnT: 0, to: -1 });
  C.step(back, 5);
  assert.doesNotThrow(() => C.restore(JSON.parse(frozen(back))));
});

test('a bad save is refused', () => {
  const s = C.createRun(0, {}, 'i');
  for (const edit of [d => d.v = 1, d => d.gold = -1, d => d.terrain.pop(), d => d.cells[C.idx(3, 5)].k = 'constructor', d => d.cells[C.idx(3, 5)].hp = Infinity, d => d.stage = 9, d => d.phase = 'perk', d => d.phase = 'relic', d => d.perks = { cheat: 1 }, d => d.relics = { cheat: 1 }, d => d.boost = 0, d => d.twist = 'constructor']) {
    const d = C.snapshot(s); edit(d); assert.throws(() => C.restore(d), edit.toString());
  }
});

test('dawnlight is paid once per night, stars open the next place, upgrades cost more each time', () => {
  const m = M.newMeta();
  assert.equal(M.unlocked(m, 1), false);
  const s = C.restore(JSON.parse(frozen(strong)));
  const first = M.settle(m, s);
  assert.ok(first.gained > 300 && first.stars === 3, JSON.stringify(first));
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
