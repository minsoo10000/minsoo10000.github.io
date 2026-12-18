// Tests for rules 9 and the round-2 phone check: summons land where they defend, 1-1's last waves are
// gentler, every adventure stage starts with at least half the hearts, and nothing changes for older rules
// or for today's and this week's runs (whose share codes stay LG8).
// Run: node tests/first-stage.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const { playGame } = require('../tools/bot.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
const fresh = () => ({ n: 0, gold: 0, lives: 0, bag: [] });

test('autoTile picks a free tile that reaches the path, never a tile taken or off the map', () => {
  const st = LG.createGame(LG.stageAt(0), { seed: 5, rules: 9, chain: fresh() });
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    LG.summon(st); const h = st.hand[st.hand.length - 1];
    const a = LG.autoTile(st, h.t, h.g);
    assert.ok(a && LG.isBuildable(st.map, a.x, a.y) && !LG.towerAt(st, a.x, a.y), JSON.stringify(a));
    assert.ok(!seen.has(a.x + ',' + a.y)); seen.add(a.x + ',' + a.y);
    assert.ok(LG.place(st, st.hand.length - 1, a.x, a.y).ok);
    st.gold += 500;
  }
  // every placed lantern has path in reach
  const geo = LG.mapGeo(st.map), pts = [];
  geo.paths.forEach(p => { for (let d = 0; d <= p.total; d += 0.25) pts.push(LG.pathPos(p, d)); });
  st.towers.forEach(t => {
    const r = LG.gradeLv(st, { type: t.type, g: 1, lvl: 0 }).range;
    assert.ok(pts.some(q => (q.x - t.x - 0.5) ** 2 + (q.y - t.y - 0.5) ** 2 <= r * r), t.type + ' at ' + t.x + ',' + t.y + ' reaches no path');
  });
});

test('a full garden gets null from autoTile', () => {
  const st = LG.createGame(LG.stageAt(0), { seed: 5, rules: 9, chain: fresh() });
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y)) st.towers.push({ id: 900 + x * 20 + y, type: 'spark', g: 1, x, y, cx: x + .5, cy: y + .5 });
  assert.strictEqual(LG.autoTile(st, 'spark', 1), null);
});

test('a player who leaves every summon where the game puts it clears 1-1 (bot, waves on their own)', () => {
  let win = 0;
  for (let k = 0; k < 6; k++) {
    const st = LG.createGame(LG.stageAt(0), { seed: 77 + k * 131, chain: fresh(), rules: 9 });
    if (playGame(LG.stageAt(0), 900 + k * 7919, 'drop', { state: st, auto: true, actEvery: 4 }).win) win++;
  }
  assert.ok(win >= 5, 'won ' + win + ' of 6');
});

test('rules 9: 1-1 waves 6 on have less health; waves 1-5, other stages and rules 8 are unchanged', () => {
  const a = LG.createGame(LG.stageAt(0), { seed: 1, rules: 8, chain: fresh() }), b = LG.createGame(LG.stageAt(0), { seed: 1, rules: 9, chain: fresh() });
  for (let n = 1; n <= 5; n++) assert.strictEqual(LG.hpScale(a, n), LG.hpScale(b, n), 'wave ' + n);
  for (let n = 6; n <= 10; n++) assert.ok(Math.abs(LG.hpScale(b, n) / LG.hpScale(a, n) - 0.7) < 1e-9, 'wave ' + n);
  const c = LG.createGame(LG.stageAt(1), { seed: 1, rules: 8, chain: fresh() }), d = LG.createGame(LG.stageAt(1), { seed: 1, rules: 9, chain: fresh() });
  for (let n = 1; n <= 8; n++) assert.strictEqual(LG.hpScale(c, n), LG.hpScale(d, n));
});

test('rules 9: a stage starts with at least half the hearts; rules 8 keeps what was carried', () => {
  const ch = { n: 1, gold: 100, lives: 1, bag: [] };
  assert.strictEqual(LG.createGame(LG.stageAt(1), { seed: 2, rules: 9, chain: ch }).lives, 10);
  assert.strictEqual(LG.createGame(LG.stageAt(1), { seed: 2, rules: 8, chain: ch }).lives, 1);
  assert.strictEqual(LG.createGame(LG.stageAt(1), { seed: 2, rules: 9, chain: { n: 1, gold: 0, lives: 17, bag: [] } }).lives, 17);
});

test('today\'s run is the same under rules 8 and 9, so its LG8 code still checks out', () => {
  const day = 20261219;
  const a = LG.dailyGame(day, 8), b = LG.dailyGame(day, 9);
  for (let n = 1; n <= 12; n++) assert.strictEqual(LG.hpScale(a, n), LG.hpScale(b, n));
  assert.strictEqual(a.lives, b.lives); assert.strictEqual(a.gold, b.gold);
  LG.summon(b); LG.place(b, 0, LG.autoTile(b, b.hand[0].t, b.hand[0].g).x, LG.autoTile(b, b.hand[0].t, b.hand[0].g).y);
  for (let i = 0; i < 3000 && !b.result; i++) { if (LG.canCallWave(b) && !b.enemies.length) LG.callWave(b); LG.step(b, LG.DT); }
  const code = LG.shareCode(b);
  assert.ok(/^LG8-d20261219-/.test(code), code);
  assert.ok(LG.verifyShare(code).ok, 'verifies');
});

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
