// Tests for rules 8: the second summon of a run is the first one's twin (first merge within seconds),
// sparkle (shiny) lanterns and how their shine survives placing, merging, moving and the next stage,
// LG8 share codes, and rules 7 summons staying exactly as they were.
// Run: node tests/twin-shiny.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
function free(st, skip) {
  let n = 0;
  for (let y = 0; y < LG.ROWS; y++) for (let x = 0; x < LG.COLS; x++) if (LG.isBuildable(st.map, x, y) && !LG.towerAt(st, x, y) && n++ >= (skip || 0)) return [x, y];
  return null;
}

test('rules 8: the second summon of every run matches the first, kind and stars', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const st = LG.createGame(LG.stageAt(0), { seed: seed, rules: 8 });
    const a = LG.summon(st).item, b = LG.summon(st).item;
    assert.strictEqual(a.t + a.g, b.t + b.g, 'seed ' + seed);
  }
  // a stronger start (permanent luck) keeps the pair matching
  for (let seed = 1; seed <= 100; seed++) {
    const st = LG.createGame(LG.stageAt(0), { seed: seed, rules: 8, meta: { luck: 1e6 } });
    const a = LG.summon(st).item, b = LG.summon(st).item;
    assert.strictEqual(a.t + a.g, b.t + b.g, 'luck seed ' + seed);
  }
});
test('the first merge needs only the starting gold: summon, place, summon, place on top', () => {
  for (let c = 0; c < 6; c++) {
    const st = LG.createGame(LG.stageAt(c * LG.STAGE_N), { seed: 11 + c, rules: 8 });
    const g0 = st.gold;
    assert.ok(LG.summon(st).ok);
    const [x, y] = free(st); assert.ok(LG.place(st, 0, x, y).ok);
    assert.ok(LG.summon(st).ok);
    const r = LG.place(st, 0, x, y);
    assert.ok(r.ok && r.merged && r.tower.g === 2, 'chapter ' + (c + 1));
    assert.ok(g0 >= LG.summonCost({ summons: 0 }) + LG.summonCost({ summons: 1 }));
  }
});
test('rules 7 summons are untouched: no forced twin, no sparkle', () => {
  let twins = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const st = LG.createGame(LG.stageAt(3), { seed: seed, rules: 7 });
    st.gold = 1e9;
    const a = LG.summon(st).item, b = LG.summon(st).item;
    if (a.t === b.t && a.g === b.g) twins++;
    for (let i = 0; i < 20; i++) assert.ok(!LG.summon(st).item.sh);
    assert.ok(st.ft === undefined);
  }
  assert.ok(twins < 300, 'twins happen only by chance: ' + twins);
});
test('the twin rule is for a fresh run only: the next stage of an adventure draws as usual', () => {
  const st = LG.createGame(LG.stageAt(0), { seed: 4, rules: 8 });
  st.gold = 1e9; for (let i = 0; i < 5; i++) LG.summon(st);
  const nx = LG.createGame(LG.stageAt(1), { seed: 4, rules: 8, chain: LG.chainCarry(st) });
  assert.strictEqual(nx.summons, 5);
  assert.ok(nx.ft === undefined);
});
test('about one summon in forty is a sparkle lantern, and the draw says so', () => {
  let n = 0, sh = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const st = LG.createGame(LG.stageAt(3), { seed: seed, rules: 8 });
    st.gold = 1e12;
    for (let i = 0; i < 40; i++) {
      st.hand.length = 0; const r = LG.summon(st); n++;
      const ev = st.events.filter(e => e.k === 'draw').pop(); st.events.length = 0;
      assert.strictEqual(!!r.item.sh, ev.shiny);
      if (r.item.sh) sh++;
    }
  }
  const p = sh / n;
  assert.ok(p > 0.018 && p < 0.033, 'rate ' + p);
  assert.strictEqual(LG.SHINY, 1 / 40);
});
test('a sparkle stays through placing, merging (field, hand, move) and the next stage', () => {
  const st = LG.createGame(LG.stageAt(3), { seed: 2, rules: 8 });
  const k = LG.TOWER_ORDER[0];
  st.hand.push({ t: k, g: 1, s: 40, sh: 1 }, { t: k, g: 1, s: 40 });
  const [x, y] = free(st);
  let r = LG.place(st, 0, x, y); assert.ok(r.ok && r.tower.sh === 1, 'placed');
  r = LG.place(st, 0, x, y); assert.ok(r.ok && r.tower.g === 2 && r.tower.sh === 1, 'a plain one merged onto it');
  const merge = st.events.filter(e => e.k === 'merge').pop(); assert.strictEqual(merge.shiny, true);
  // a plain ★2 moved onto it keeps the sparkle too
  st.hand.push({ t: k, g: 2, s: 80 });
  const [x2, y2] = free(st); LG.place(st, 0, x2, y2);
  const plain = LG.towerAt(st, x2, y2); assert.ok(!plain.sh);
  r = LG.move(st, plain.id, x, y); assert.ok(r.ok && r.tower.g === 3 && r.tower.sh === 1, 'moved');
  // the sparkle moved onto a plain one carries over
  st.hand.push({ t: k, g: 3, s: 160 });
  const [x3, y3] = free(st); LG.place(st, 0, x3, y3);
  r = LG.move(st, LG.towerAt(st, x, y).id, x3, y3); assert.ok(r.ok && r.tower.g === 4 && r.tower.sh === 1, 'carried onto a plain one');
  // in the hand
  st.hand.push({ t: k, g: 1, s: 40 }, { t: k, g: 1, s: 40, sh: 1 });
  r = LG.mergeHand(st, st.hand.length - 2, st.hand.length - 1); assert.ok(r.ok && r.item.sh === 1, 'hand');
  // to the next stage
  const c = LG.chainCarry(st);
  assert.ok(c.bag.filter(b => b.sh).length === 2, JSON.stringify(c.bag));
  const nx = LG.createGame(LG.stageAt(4), { seed: 3, rules: 8, chain: c });
  assert.strictEqual(nx.hand.filter(h => h.sh).length, 2);
  // a save keeps it
  const back = LG.deserialize(LG.serialize(nx));
  assert.strictEqual(back.hand.filter(h => h.sh).length, 2);
});
test('plain lanterns never get a sparkle field, so older saves and replays look the same', () => {
  const st = LG.createGame(LG.stageAt(3), { seed: 2, rules: 7 });
  st.gold = 1e9; for (let i = 0; i < 30; i++) LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y);
  assert.ok(!('sh' in st.towers[0]) && st.hand.every(h => !('sh' in h)));
  assert.ok(LG.chainCarry(st).bag.every(b => !('sh' in b)));
});
test('a rules-8 daily run makes an LG8 code that checks out, and LG7 codes still parse', () => {
  const st = LG.dailyGame(20261219, 8);
  st.gold = 5000;
  LG.summon(st); LG.summon(st);
  const [x, y] = free(st); LG.place(st, 0, x, y); LG.place(st, 0, x, y);
  assert.strictEqual(st.towers[0].g, 2, 'the daily also starts with a twin');
  let g = 0;
  while (!st.result && g++ < 300000) { if (LG.canCallWave(st) && st.enemies.length === 0) LG.callWave(st); LG.step(st, LG.DT); st.events.length = 0; }
  const code = LG.shareCode(st);
  assert.ok(/^LG8-d20261219-\d+-/.test(code), code);
  const v = LG.verifyShare(code);
  assert.ok(v.ok && v.rules === 8, JSON.stringify(v));
  const s7 = LG.dailyGame(20261219, 7); s7.result = 'lose';
  const c7 = LG.shareCode(s7);
  assert.ok(/^LG7-/.test(c7) && LG.parseShare(c7).rules === 7);
  assert.strictEqual(LG.parseShare('LG9-d20261219-1--abc'), null);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
