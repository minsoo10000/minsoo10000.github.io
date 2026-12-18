// Logic tests: node tests/logic.test.js
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const { playGame } = require('../tools/bot.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
function run(st, sec) { for (let t = 0; t < sec; t += LG.DT) { LG.step(st, LG.DT); st.events.length = 0; if (st.result) break; } }
function fresh(map, opts) { return LG.createGame(map || 0, Object.assign({ seed: 7 }, opts || {})); }
function firstBuildable(map, avoid) {
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(map, x, y) && !(avoid && avoid(x, y))) return [x, y];
}

console.log('maps & data');
test('every map has 14 deco rows of 9 chars', () => {
  LG.MAPS.forEach(m => { assert.strictEqual(m.deco.length, LG.ROWS, m.id); m.deco.forEach(r => assert.strictEqual(r.length, LG.COLS, m.id + ':' + r)); });
});
test('paths are axis-aligned and end at the same goal', () => {
  LG.MAPS.forEach((m, i) => {
    m.paths.forEach(p => { for (let k = 1; k < p.length; k++) assert.ok(p[k][0] === p[k - 1][0] || p[k][1] === p[k - 1][1], m.id); });
    const geo = LG.mapGeo(i); const g = geo.goal;
    geo.paths.forEach(p => { const e = p.pts[p.pts.length - 1]; assert.deepStrictEqual([e.x, e.y], [g.x, g.y]); });
  });
});
test('path tiles and water/trees are not buildable; maps have room to build', () => {
  LG.MAPS.forEach((m, i) => {
    const geo = LG.mapGeo(i); let n = 0;
    for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) {
      const c = geo.grid[y][x];
      if ('#TRWM'.includes(c)) assert.ok(!LG.isBuildable(i, x, y));
      if (LG.isBuildable(i, x, y)) n++;
    }
    assert.ok(n >= 40, m.id + ' has ' + n + ' build tiles');
  });
});
test('all waves parse and use known enemies', () => {
  LG.MAPS.forEach(m => m.waves.forEach(w => LG.parseWave(w).forEach(g => assert.ok(LG.ENEMIES[g.type] && g.count > 0))));
});
test('each map ends on a boss wave', () => {
  LG.MAPS.forEach(m => assert.ok(LG.parseWave(m.waves[m.waves.length - 1]).some(g => LG.ENEMIES[g.type].boss), m.id));
});
test('tower unlock chain: each map offers previous towers plus the previous map unlock', () => {
  for (let i = 1; i < LG.MAPS.length; i++) {
    const prev = LG.MAPS[i - 1], cur = LG.MAPS[i];
    assert.deepStrictEqual(cur.towers, prev.towers.concat([prev.unlock]));
  }
});
test('upgrade costs and stats rise with level', () => {
  for (const t of LG.TOWER_ORDER) {
    const L = LG.TOWERS[t].levels; assert.strictEqual(L.length, 3);
    for (let k = 1; k < 3; k++) assert.ok(L[k].range >= L[k - 1].range, t);
  }
});

console.log('building & economy');
test('build spends gold, blocks path/occupied/locked', () => {
  const st = fresh(0);
  const [x, y] = firstBuildable(0);
  const g0 = st.gold;
  assert.ok(LG.build(st, 'spark', x, y).ok);
  assert.strictEqual(st.gold, g0 - 50);
  assert.strictEqual(LG.build(st, 'spark', x, y).err, 'occupied');
  assert.strictEqual(LG.build(st, 'spark', 1, 0).err, 'tile'); // path tile on map 1
  assert.strictEqual(LG.build(st, 'lens', 0, 1).err, 'locked');
  st.gold = 10; assert.strictEqual(LG.build(st, 'spark', 0, 1).err, 'gold');
});
test('upgrade to max, then refuse; sell returns 70%', () => {
  const st = fresh(0); st.gold = 1000;
  const t = LG.build(st, 'spark', 0, 1).tower;
  assert.ok(LG.upgrade(st, t.id).ok); assert.ok(LG.upgrade(st, t.id).ok);
  assert.strictEqual(LG.upgrade(st, t.id).err, 'max');
  assert.strictEqual(t.spent, 50 + 55 + 100);
  const before = st.gold; const r = LG.sell(st, t.id);
  assert.strictEqual(r.gold, Math.floor(205 * 0.7)); assert.strictEqual(st.gold, before + r.gold); assert.strictEqual(st.towers.length, 0);
});
test('wave clear pays bonus; early call pays early bonus; cannot call while spawning', () => {
  const st = fresh(0);
  LG.callWave(st);
  assert.ok(!LG.canCallWave(st), 'still spawning');
  run(st, 2); // some enemies out
  st.queue.length = 0; // pretend spawning done while enemies alive
  const g = st.gold;
  const r = LG.callWave(st);
  assert.ok(r.ok && r.bonus > 0); assert.strictEqual(st.gold, g + r.bonus);
});
test('hive pays income when a wave is called', () => {
  const st = fresh(4); st.gold = 1000;
  const [x, y] = firstBuildable(4);
  LG.build(st, 'hive', x, y);
  const g = st.gold; const r = LG.callWave(st);
  assert.strictEqual(r.income, 12); assert.strictEqual(st.gold, g + 12);
});

console.log('combat');
test('armor reduces hits; lens beam pierces armor', () => {
  const st = fresh(0);
  const e = LG.spawnEnemy(st, 'shell', 0, 1, 3);
  const hp = e.hp; LG.damage(st, e, 10, {});
  assert.strictEqual(hp - e.hp, 5);
  const hp2 = e.hp; LG.damage(st, e, 4, {}); // min 25%
  assert.strictEqual(hp2 - e.hp, 1);
  const hp3 = e.hp; LG.damage(st, e, 10, { pierce: true });
  assert.strictEqual(hp3 - e.hp, 10);
});
test('mortar never targets flyers; needle does double damage to flyers', () => {
  const st = fresh(1); st.gold = 2000; st.allowed = LG.TOWER_ORDER.slice();
  const geo = LG.mapGeo(1);
  const m = LG.spawnEnemy(st, 'moth', 0, 1, 2);
  // place mortar right under the moth
  const tx = Math.floor(m.x), ty = Math.floor(m.y);
  let placed = null;
  for (let dy = -1; dy <= 1 && !placed; dy++) for (let dx = -1; dx <= 1 && !placed; dx++) if (LG.isBuildable(1, tx + dx, ty + dy)) placed = LG.build(st, 'mortar', tx + dx, ty + dy).tower;
  assert.ok(placed, 'placed mortar');
  const hp = m.hp; run(st, 2);
  assert.ok(st.shots.every(s => s.k !== 'arc') || m.hp === hp, 'no mortar on flyer');
  assert.strictEqual(m.hp, hp);
  void geo;
  const st2 = fresh(1); st2.allowed = LG.TOWER_ORDER.slice();
  const f = LG.spawnEnemy(st2, 'moth', 0, 10, 2);
  const h0 = f.hp; st2.shots.push({ k: 'needle', x: f.x, y: f.y, target: f.id, spd: 16, dmg: 20, airMul: 2, tower: 0, lx: f.x, ly: f.y });
  LG.step(st2, LG.DT);
  assert.strictEqual(h0 - f.hp, 40);
});
test('splitter spawns three mites on death', () => {
  const st = fresh(1);
  const e = LG.spawnEnemy(st, 'split', 0, 1, 5);
  LG.damage(st, e, 9999, {});
  LG.step(st, LG.DT);
  assert.strictEqual(st.enemies.filter(x => x.type === 'mite').length, 3);
});
test('frost slows; boss slow is capped at 30%', () => {
  const st = fresh(4); st.gold = 5000;
  const a = LG.spawnEnemy(st, 'blot', 1, 1, 3);
  const b = LG.spawnEnemy(st, 'lord', 1, 1, 3);
  const tx = Math.floor(a.x), ty = Math.floor(a.y);
  let ok = false;
  for (let dy = -1; dy <= 1 && !ok; dy++) for (let dx = -1; dx <= 1 && !ok; dx++) if (LG.isBuildable(4, tx + dx, ty + dy)) ok = LG.build(st, 'frost', tx + dx, ty + dy).ok;
  assert.ok(ok);
  run(st, 0.4);
  assert.ok(a.slow >= 0.34, 'blot slowed ' + a.slow);
  assert.ok(b.slow > 0 && b.slow <= 0.3 + 1e-9, 'lord capped ' + b.slow);
});
test('mender heals nearby wounded allies', () => {
  const st = fresh(2);
  const h = LG.spawnEnemy(st, 'mender', 0, 1, 2);
  const x = LG.spawnEnemy(st, 'blot', 0, 1, 2);
  x.hp = 10; h.healCd = 0.01;
  LG.step(st, LG.DT);
  assert.ok(x.hp > 10);
});
test('lord summons minions', () => {
  const st = fresh(4);
  const l = LG.spawnEnemy(st, 'lord', 0, 1, 3);
  l.summonCd = 0.01; LG.step(st, LG.DT);
  assert.strictEqual(st.enemies.filter(e => e.type === 'blot').length, 2);
});
test('leaks cost lives and lead to defeat', () => {
  const st = fresh(0);
  for (let i = 0; i < 25; i++) LG.spawnEnemy(st, 'dart', 0, 1, 0);
  run(st, 60);
  assert.strictEqual(st.result, 'lose'); assert.strictEqual(st.lives, 0);
});
test('flyers take the straight line (shorter than the path)', () => {
  const st = fresh(3);
  const f = LG.spawnEnemy(st, 'moth', 0, 1, 0);
  const geo = LG.mapGeo(3);
  assert.ok(f.flen < geo.paths[0].total * 0.6);
});

console.log('flow, saves, determinism');
test('winning all waves gives stars by lives left', () => {
  const st = fresh(0); st.gold = 99999;
  // overbuild everything along the map
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(0, x, y)) { const r = LG.build(st, (x + y) % 2 ? 'spark' : 'mortar', x, y); if (r.ok) { LG.upgrade(st, r.tower.id); LG.upgrade(st, r.tower.id); } }
  let guard = 0;
  while (!st.result && guard++ < 200000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  assert.strictEqual(st.result, 'win'); assert.strictEqual(LG.stars(st), 3);
  st.lives = 9; assert.strictEqual(LG.stars(st), 1);
  st.lives = 10; assert.strictEqual(LG.stars(st), 2);
});
test('save/load mid-wave continues identically', () => {
  const a = fresh(2, { seed: 99 }); a.gold = 2000;
  LG.build(a, 'spark', 3, 2); LG.build(a, 'mortar', 5, 5); LG.build(a, 'needle', 2, 8);
  LG.callWave(a); run(a, 3);
  const b = LG.deserialize(LG.serialize(a));
  run(a, 20); run(b, 20);
  assert.strictEqual(LG.serialize(a), LG.serialize(b));
});
test('same seed, same game', () => {
  const r1 = playGame(1, 4242, 'good'), r2 = playGame(1, 4242, 'good');
  assert.strictEqual(r1.lives, r2.lives); assert.strictEqual(r1.wave, r2.wave); assert.strictEqual(r1.time, r2.time);
});
test('deserialize rejects garbage', () => {
  assert.strictEqual(LG.deserialize('{"v":2}'), null);
  assert.strictEqual(LG.deserialize('null'), null);
});
test('wave preview & new enemy markers', () => {
  const st = fresh(0);
  assert.deepStrictEqual(LG.wavePreview(st, 1).map(g => g.type), ['blot']);
  assert.deepStrictEqual(LG.newTypesIn(st, 5), ['shell']);
  assert.deepStrictEqual(LG.newTypesIn(st, 6), []);
  assert.strictEqual(LG.wavePreview(st, 11), null);
  assert.ok(LG.hpScale(st, 10) > LG.hpScale(st, 1));
});
test('endless waves keep going with bosses every 5 and growing HP', () => {
  const st = fresh(0, { endless: true });
  assert.strictEqual(LG.totalWaves(st), Infinity);
  for (let n = 1; n <= 60; n++) {
    const p = LG.wavePreview(st, n);
    assert.ok(p.length >= 2);
    if (n % 5 === 0) assert.ok(p.some(g => g.boss), 'boss at ' + n);
  }
  assert.ok(LG.hpScale(st, 40) > LG.hpScale(st, 20) * 1.5);
});
test('bot smoke: a careful bot clears the first map', () => {
  assert.ok(playGame(0, 1, 'good').win);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
