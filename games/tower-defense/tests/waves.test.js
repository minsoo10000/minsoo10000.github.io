// Tests for rules 5 waves: short spawn windows that get denser, wave twists shown before the wave,
// newer shadows (wisp, shieldbug), a mini boss every 5 waves and a boss every 10, LG5 share codes,
// and runs on the older rules keeping their old waves. Run: node tests/waves.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');
const { playGame } = require('../tools/bot.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
}
// calls wave n on a fresh copy and returns the queue it made, with times from the call
function waveQueue(id, opts, n, rules) {
  const st = LG.createGame(id, Object.assign({ seed: 3, rules }, opts));
  for (let k = 1; k < n; k++) { st.wave = k; st.rewarded = k; }
  st.queue.length = 0; st.enemies.length = 0;
  const t0 = st.time;
  LG.callWave(st);
  return { st, q: st.queue.map(q => Object.assign({}, q, { at: q.at - t0 })) };
}
const span = q => q.length ? q[q.length - 1].at : 0;

console.log('short waves');
test('every wave spawns within 25 s, from the first stage to wave 200 of the endless night', () => {
  for (const id of [0, 's1-5', 's2-10', 's4-6', 's6-10', 's9-10']) {
    const m = LG.getMap(id);
    for (let n = 1; n <= m.waves.length; n++) assert.ok(span(waveQueue(id, {}, n, 5).q) <= 25, id + ' wave ' + n + ' ' + span(waveQueue(id, {}, n, 5).q));
  }
  for (let n = 1; n <= 200; n += 7) assert.ok(span(waveQueue(0, { endless: true }, n, 5).q) <= 25, 'endless ' + n);
});
test('later waves get denser, not longer', () => {
  const early = waveQueue(0, { endless: true }, 6, 5).q, late = waveQueue(0, { endless: true }, 56, 5).q;
  const rate = q => q.length / Math.max(1, span(q));
  assert.ok(rate(late) > rate(early) * 2.5, rate(early) + ' -> ' + rate(late));
  assert.ok(span(late) < span(early) * 2.5, span(early) + ' -> ' + span(late));
});
test('the queue is in spawn order and groups come in side by side', () => {
  const q = waveQueue(0, { endless: true }, 23, 5).q;
  for (let i = 1; i < q.length; i++) assert.ok(q[i].at >= q[i - 1].at);
  const first = q.slice(0, Math.ceil(q.length / 2)).map(x => x.type);
  assert.ok(new Set(first).size >= 2, 'first half mixes kinds: ' + [...new Set(first)]);
});
test('runs on the older rules keep their old waves (a saved rules-4 run plays the same)', () => {
  const a = waveQueue(0, { endless: true }, 40, 4).q;
  assert.ok(span(a) > 60, 'rules 4 wave 40 still lasts ' + span(a));
  assert.ok(!a.some(x => x.type === 'wisp' || x.type === 'guard' || x.spd || x.boss));
  const p = LG.wavePlan(LG.createGame(0, { endless: true, rules: 4 }), 12);
  assert.strictEqual(p.mod, null);
});

console.log('twists and bosses');
test('most waves from wave 3 carry a twist, shown before the wave and the same every time', () => {
  const st = LG.createGame(0, { endless: true, rules: 5 });
  let twists = 0, normal = 0;
  const seen = new Set();
  for (let n = 1; n <= 60; n++) {
    const m = LG.waveMod(st, n), t = LG.waveTier(st, n);
    if (n <= 3) assert.strictEqual(m, null, 'the gentle start has no twist');
    if (t) { assert.strictEqual(m, null, 'boss waves have no twist'); continue; }
    if (n < 4) continue;
    normal++;
    if (m) { twists++; seen.add(m.id); assert.ok(m.name && m.desc); assert.deepStrictEqual(LG.waveMod(st, n), m); }
  }
  assert.ok(twists / normal > 0.45, twists + '/' + normal);
  assert.deepStrictEqual([...seen].sort(), ['hard', 'rush', 'swarm', 'swift']);
});
test('each twist does what it says', () => {
  const st = LG.createGame(0, { endless: true, rules: 5 });
  const find = id => { for (let n = 4; n < 400; n++) if (LG.waveMod(st, n) && LG.waveMod(st, n).id === id) return n; };
  let n = find('swift'), w = waveQueue(0, { endless: true }, n, 5).q;
  assert.ok(w.every(q => q.spd === 1.3));
  n = find('hard'); w = waveQueue(0, { endless: true }, n, 5);
  assert.ok(w.q.every(q => q.arm === 3));
  for (let i = 0; i < 200 && w.st.queue.length; i++) LG.step(w.st, LG.DT);
  assert.ok(w.st.enemies.some(e => e.armor >= LG.ENEMIES[e.type].armor + 3), 'spawned shadows wear the extra armor');
  n = find('swarm');
  const st4 = LG.createGame(0, { endless: true, rules: 4 }), base = LG.wavePlan(st4, n).groups.reduce((a, g) => a + g.count, 0);
  assert.ok(LG.wavePlan(st, n).groups.reduce((a, g) => a + g.count, 0) >= base * 1.4);
  n = find('rush'); w = waveQueue(0, { endless: true }, n, 5).q;
  let tight = 0; for (let i = 1; i < w.length; i++) if (w[i].at - w[i - 1].at < 0.2) tight++;
  assert.ok(tight >= w.length * 0.6, 'packs come close together: ' + tight + '/' + w.length);
});
test('a mini boss every 5 waves and a boss every 10, with an entrance when it appears', () => {
  for (const id of ['s1-10', 's2-10', 's6-10']) {
    const st = LG.createGame(id, { rules: 5 }), m = LG.getMap(id);
    if (m.waves.length >= 5) assert.strictEqual(LG.waveTier(st, 5), 'mini', id);
    if (m.waves.length >= 10) assert.strictEqual(LG.waveTier(st, 10), 'boss', id);
    assert.ok(LG.wavePlan(st, 5).groups.some(g => LG.ENEMIES[g.type].boss));
  }
  const st = LG.createGame(0, { endless: true, rules: 5 });
  for (let n = 5; n <= 60; n += 5) assert.strictEqual(LG.waveTier(st, n), n % 10 ? 'mini' : 'boss', 'wave ' + n);
  assert.ok(!LG.wavePlan(LG.createGame('s1-10', { rules: 5 }), 10).groups.some(g => g.type === 'lord'), 'no Shadow Lord before chapter 4');
  const w = waveQueue(0, { endless: true }, 10, 5);
  const evs = [];
  for (let i = 0; i < 60 * 12; i++) { LG.step(w.st, LG.DT); evs.push(...w.st.events); w.st.events.length = 0; }
  const b = evs.find(e => e.k === 'bossIn');
  assert.ok(b && b.tier === 'boss' && b.type === 'lord', JSON.stringify(b));
});

console.log('new shadows');
test('wisps and shieldbugs join over the adventure, not at the start', () => {
  const types = id => { const st = LG.createGame(id, { rules: 5 }), s = new Set(); for (let n = 1; n <= LG.getMap(id).waves.length; n++) LG.wavePlan(st, n).groups.forEach(g => s.add(g.type)); return s; };
  const early = new Set(); for (let i = 0; i < 4; i++) types(LG.stageAt(i)).forEach(t => early.add(t));
  assert.ok(!early.has('wisp') && !early.has('guard'), 'none in the first stages');
  const later = new Set(); for (let i = 12; i < 40; i++) types(LG.stageAt(i)).forEach(t => later.add(t));
  assert.ok(later.has('wisp') && later.has('guard'), [...later].join(','));
  const st = LG.createGame(0, { endless: true, rules: 5 }), e = new Set();
  for (let n = 1; n <= 40; n++) LG.wavePlan(st, n).groups.forEach(g => e.add(g.type));
  assert.ok(e.has('wisp') && e.has('guard'), 'the endless night brings them too');
  for (let n = 1; n < 8; n++) assert.ok(!LG.wavePlan(st, n).groups.some(g => g.type === 'wisp'));
});
test('a wisp ignores slows; a shieldbug\'s shield takes hits first and refills when left alone', () => {
  const st = LG.createGame(0, { rules: 5 });
  const wisp = LG.spawnEnemy(st, 'wisp', 0, 1, 1);
  assert.ok(wisp.flying && LG.ENEMIES.wisp.slowCap === 0);
  const g = LG.spawnEnemy(st, 'guard', 0, 1, 1);
  assert.ok(g.sh > 0 && g.sh === g.shMax);
  const hp = g.hp;
  LG.damage(st, g, g.shMax / 2, {});
  assert.strictEqual(g.hp, hp, 'the shield takes it');
  LG.damage(st, g, g.shMax, {});
  assert.ok(g.sh === 0 && g.hp < hp, 'past the shield it hurts');
  const left = g.sh;
  for (let i = 0; i < 60 * 4; i++) LG.step(st, LG.DT);
  assert.ok(g.hp > 0 ? g.sh > left : true, 'it refills after a pause');
});

console.log('share codes and balance');
test('a rules-5 daily run makes an LG5 code that checks out', () => {
  const st = LG.dailyGame(20261218, 5);
  const r = playGame(null, 11, 'good', { state: st, endless: true, stopAt: 12 });
  void r;
  const code = LG.shareCode(st);
  assert.ok(/^LG5-d20261218-\d+-/.test(code), code);
  const v = LG.verifyShare(code);
  assert.ok(v.ok && v.rules === 5, JSON.stringify(v));
});
test('the good bot still clears chapter 1 under the new waves', () => {
  let chain = { n: 0, gold: 0, lives: 0, bag: [] }, cleared = 0;
  for (let i = 0; i < 10; i++) {
    const id = LG.stageAt(i), st = LG.createGame(id, { seed: 91 + i, chain, rules: 5 });
    const r = playGame(id, 500 + i, 'good', { state: st });
    if (!r.win) break;
    cleared++; chain = LG.chainCarry(st);
  }
  assert.ok(cleared >= 8, 'cleared ' + cleared);
});

test('no shadow shares its name with a lantern (the wisp and the goblin fire once did)', () => {
  const lanterns = Object.keys(LG.TOWERS).map(k => LG.TOWERS[k].name);
  for (const k in LG.ENEMIES) assert.ok(!lanterns.includes(LG.ENEMIES[k].name), k + ' ' + LG.ENEMIES[k].name);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
