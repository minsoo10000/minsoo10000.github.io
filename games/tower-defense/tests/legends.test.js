// Tests for rules 6 legends: legend recipes from two ★4 specials, myths and the first light above them,
// the rare summon with its growing chance, skills that hit the whole path (bosses take a share),
// legend upgrades with no cap, carry-over, LG6 share codes, and older rules staying as they were.
// Run: node tests/legends.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
function game(rules, opts) { return LG.createGame(LG.stageAt(3), Object.assign({ seed: 5, rules: rules || 6 }, opts)); }
function free(st) {
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y)) return [x, y];
  return null;
}
function put(st, t, g) { st.hand.push({ t, g, s: 0 }); const [x, y] = free(st); assert.ok(LG.place(st, st.hand.length - 1, x, y).ok); return LG.towerAt(st, x, y); }
function kinds(evs, k) { return evs.filter(e => e.k === k); }

test('two ★4 specials of a legend recipe become a legend, on the field and in the hand', () => {
  for (const r of LG.LRECIPES.slice(0, 4)) {
    const st = game();
    const a = put(st, r.a, 4);
    st.hand.push({ t: r.b, g: 4, s: 0 });
    assert.ok(LG.place(st, 0, a.x, a.y).ok);
    assert.strictEqual(a.type, r.out); assert.strictEqual(a.g, 4);
    const ev = kinds(st.events, 'legend');
    assert.strictEqual(ev.length, 1); assert.strictEqual(ev[0].type, r.out); assert.strictEqual(ev[0].tier, 1); assert.strictEqual(ev[0].how, 'field');
    assert.ok(kinds(st.events, 'recipe').length === 0, 'a legend has its own reveal, not the recipe banner');
    const h = game();
    h.hand.push({ t: r.a, g: 5, s: 0 }, { t: r.b, g: 5, s: 0 });
    assert.ok(LG.mergeHand(h, 0, 1).ok);
    assert.deepStrictEqual([h.hand[0].t, h.hand[0].g], [r.out, 5]);
    assert.strictEqual(kinds(h.events, 'legend')[0].how, 'hand');
  }
});
test('below ★4, or on the older rules, the same pair does not make a legend', () => {
  assert.strictEqual(LG.mergeResult({ t: 'ember', g: 3 }, { t: 'swarm', g: 3 }, game()), null);
  assert.strictEqual(LG.mergeResult({ t: 'ember', g: 4 }, { t: 'swarm', g: 4 }, game(5)), null);
  assert.strictEqual(LG.mergeResult({ t: 'ember', g: 4 }, { t: 'swarm', g: 5 }, game()), null);
});
test('two legends make a myth, two myths the first light, and twins of any of them merge with no top', () => {
  const st = game();
  let r = LG.mergeResult({ t: 'storm', g: 4 }, { t: 'moon', g: 4 }, st);
  assert.deepStrictEqual([r.t, r.legend], ['eclipse', 2]);
  r = LG.mergeResult({ t: 'dawn', g: 4 }, { t: 'giant', g: 4 }, st);
  assert.deepStrictEqual([r.t, r.legend], ['grove', 2]);
  r = LG.mergeResult({ t: 'eclipse', g: 6 }, { t: 'grove', g: 6 }, st);
  assert.deepStrictEqual([r.t, r.g, r.legend], ['origin', 6, 3]);
  r = LG.mergeResult({ t: 'origin', g: 40 }, { t: 'origin', g: 40 }, st);
  assert.deepStrictEqual([r.t, r.g], ['origin', 41]);
  assert.strictEqual(LG.mergeResult({ t: 'storm', g: 4 }, { t: 'giant', g: 4 }, st), null);
});
test('every legend has a skill, an English name and a recipe that leads to it', () => {
  assert.strictEqual(LG.LEGEND_ORDER.length, 7);
  LG.LEGEND_ORDER.forEach(k => {
    const d = LG.LEGENDS[k];
    assert.ok(d.special && d.legend >= 1 && d.skill.length >= 1 && d.skill.every(s => LG.LSKILL_ORDER.includes(s)), k);
    assert.ok(LG.LRECIPES.some(r => r.out === k), k);
    assert.ok(LG.TOWERS[k] === d && d.from.length === 2, k);
  });
});

test('summons bring no legend before the third chapter, and the older rules draw exactly as before', () => {
  const a = game(5), b = game(6);
  a.gold = b.gold = 1e9;
  for (let i = 0; i < 400; i++) { LG.summon(a); LG.summon(b); }
  assert.deepStrictEqual(a.hand.map(h => h.t + h.g), b.hand.map(h => h.t + h.g));
  assert.ok(!b.hand.some(h => LG.LEGENDS[h.t]));
});
test('past the second chapter a summon can bring a legend; the chance grows until one comes, then starts again', () => {
  const st = LG.createGame(LG.stageAt(20), { seed: 9, rules: 6, chain: { n: 20, gold: 0, lives: 20, bag: [] } });
  assert.ok(LG.legendOpen(st));
  st.gold = 1e12;
  let got = 0, firstAt = -1, maxGap = 0, gap = 0, chances = [];
  for (let i = 0; i < 3000; i++) {
    chances.push(LG.legendChance(st));
    const r = LG.summon(st); gap++;
    if (LG.LEGENDS[r.item.t]) {
      got++; if (firstAt < 0) firstAt = i; maxGap = Math.max(maxGap, gap); gap = 0;
      assert.strictEqual(r.item.g, 4); assert.strictEqual(LG.LEGENDS[r.item.t].tier, 1);
      assert.strictEqual(st.lpity, 0);
      assert.strictEqual(kinds(st.events, 'legend').pop().how, 'summon');
    }
    st.events.length = 0;
  }
  assert.ok(got >= 20 && got <= 80, 'legends in 3000 summons: ' + got);
  assert.ok(firstAt >= LG.TUNE.lp0 - 1, 'never in the first summons: ' + firstAt);
  assert.ok(maxGap <= LG.TUNE.lp0 + 1 / LG.TUNE.lp1 + 1, 'a legend always comes in the end: ' + maxGap);
  assert.strictEqual(LG.legendChance({ lpity: 10 }), 0);
  assert.ok(LG.legendChance({ lpity: 60 }) < LG.legendChance({ lpity: 90 }));
});

test('a legend skill waits for shadows, then hits along the whole path on its cooldown', () => {
  const st = game();
  const tw = put(st, 'storm', 4);
  for (let i = 0; i < 600; i++) LG.step(st, LG.DT);
  assert.strictEqual(kinds(st.events, 'lskill').length, 0, 'no shadows, no skill');
  st.events.length = 0;
  for (let k = 0; k < 10; k++) LG.spawnEnemy(st, 'blot', 0, 50, 0.5 + k * 0.4);
  for (let i = 0; i < 60 * 25; i++) LG.step(st, LG.DT);
  const ev = kinds(st.events, 'lskill');
  assert.ok(ev.length >= 2, 'fired ' + ev.length);
  assert.deepStrictEqual(ev[0].skill, ['chain']);
  assert.ok(ev[0].dmg > 0 && ev[0].pts.length === 2 * Math.min(ev[0].n, LG.lskillAt('storm', 0).chain), JSON.stringify(ev[0]));
  assert.ok(tw.sk > 0 && tw.sk <= LG.lskillAt('storm', 0).cd);
});
test('stomp pushes ground shadows back but not bosses; time stop slows all but bosses only a little; bosses take 40%', () => {
  const st = game();
  const tw = put(st, 'grove', 4);
  put(st, 'moon', 4);
  const blot = LG.spawnEnemy(st, 'blot', 0, 1e6, 6), lord = LG.spawnEnemy(st, 'lord', 0, 1e6, 6);
  const d0 = blot.dist, l0 = lord.dist, bh = blot.hp, lh = lord.hp;
  st.towers.forEach(t => { t.sk = 0.001; t.cd = 99; });
  LG.step(st, LG.DT);
  assert.ok(blot.dist < d0 - 0.9, 'pushed back ' + (d0 - blot.dist));
  assert.ok(lord.dist >= l0, 'the boss stands its ground');
  assert.ok(blot.slow >= 0.7 && lord.slow <= 0.35 && lord.slow > 0, blot.slow + ' / ' + lord.slow);
  const lost = bh - blot.hp, lostB = lh - lord.hp;
  assert.ok(lostB > 0 && Math.abs(lostB / lost - LG.LEGEND_BOSS) < 0.05, lost + ' vs boss ' + lostB);
  void tw;
});

test('legend upgrades need the legend, cost more each time, have no cap and grow the skill every 5 levels', () => {
  const st = game();
  st.gold = 1e15;
  assert.strictEqual(LG.legendUpgrade(st, 'storm').ok, false);
  put(st, 'storm', 4);
  let last = 0, ms = 0;
  for (let i = 0; i < 120; i++) {
    const c = LG.lupCost(st, 'storm'); assert.ok(c > last); last = c;
    const r = LG.legendUpgrade(st, 'storm'); assert.ok(r.ok);
    if (r.milestone) ms++;
  }
  assert.strictEqual(LG.lupLv(st, 'storm'), 120); assert.strictEqual(ms, 24);
  const a = LG.lskillAt('storm', 0), b = LG.lskillAt('storm', 5), z = LG.lskillAt('storm', 120);
  assert.ok(b.chain > a.chain && b.cd < a.cd && b.push > a.push && b.slowT > a.slowT);
  assert.ok(z.cd >= 3 && isFinite(LG.lskillDmg(st, 'storm')) && LG.lskillDmg(st, 'storm') > 10 * LG.lskillAt('storm', 0).chain);
  const up = kinds(st.events, 'lup');
  assert.ok(up.length === 120 && up[4].ms === 5 && up[3].ms === 0 && up[0].after > up[0].before);
});
test('the next stage keeps the legends, their upgrades and the summon count toward the next legend', () => {
  const st = game();
  put(st, 'dawn', 5);
  st.gold = 1e9; LG.legendUpgrade(st, 'dawn'); LG.legendUpgrade(st, 'dawn');
  st.lpity = 17;
  const c = LG.chainCarry(st);
  assert.deepStrictEqual(c.lup, { dawn: 2 }); assert.strictEqual(c.lpity, 17);
  assert.ok(c.bag.some(b => b.t === 'dawn' && b.g === 5));
  const nx = LG.createGame(LG.stageAt(4), { seed: 6, rules: 6, chain: c });
  assert.strictEqual(LG.lupLv(nx, 'dawn'), 2); assert.strictEqual(nx.lpity, 17);
  assert.ok(nx.hand.some(h => h.t === 'dawn' && h.g === 5));
});

test('a rules-6 daily run makes an LG6 code that checks out, and the replay knows the legend upgrade move', () => {
  const day = 20261218, st = LG.dailyGame(day, 6);
  st.gold = 5000;
  LG.summon(st); LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y);
  const base = JSON.parse(JSON.stringify(st.log));
  assert.ok(base.length === 3);
  let g = 0;
  while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const code = LG.shareCode(st);
  assert.ok(/^LG6-d20261218-\d+-/.test(code), code);
  const v = LG.verifyShare(code);
  assert.ok(v.ok && v.rules === 6, JSON.stringify(v));
  assert.ok(LG.parseShare('LG6-d20261218-3-0.l.0-zz') === null, 'a bad check is refused');
  const op = LG.parseShare((() => { const b = 'LG6-d20261218-0-a.l.0'; return b + '-' + (LG.hashSeed(b) >>> 0).toString(36); })());
  assert.ok(op && op.moves[0][1] === 'l', 'the legend upgrade move is known to the replay');
});
test('a saved rules-5 run comes back as rules 5, with no legends and the same moves', () => {
  const st = game(5);
  assert.ok(st.lup === undefined && st.lpity === undefined);
  const back = LG.deserialize(LG.serialize(st));
  assert.strictEqual(back.rules, 5); assert.ok(back.lup === undefined);
  const s6 = LG.deserialize(LG.serialize(game(6)));
  assert.deepStrictEqual([s6.rules, s6.lup, s6.lpity], [6, {}, 0]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
