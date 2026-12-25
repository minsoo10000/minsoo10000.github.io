// A giant's stomp works less each time on the same shadow, so giants can't hold a round open forever.
// Run: node tests/stomp-fade.test.js (no packages needed)
'use strict';
const assert = require('assert');
const LG = require('../src/engine.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const adventure = (giants, rules) => {
  const st = LG.createGame('s7-4', { seed: 7, rules: rules || LG.ADVENTURE_RULES, chain: { n: 60, gold: 0, lives: 0, lup: { giant: 40 }, bag: giants.map(g => ({ t: 'giant', g, s: 0 })).concat([{ t: 'frost', g: 4, s: 0 }, { t: 'frost', g: 4, s: 0 }]) } });
  while (st.hand.length) { const a = LG.autoTile(st, st.hand[0].t, st.hand[0].g); assert.ok(a && LG.place(st, 0, a.x, a.y).ok); }
  st.lives = st.maxLives = 1e9; st.wave = 5; st.rewarded = 4;
  return st;
};
// how far each stomp throws one shadow that stands still far down the path
function throws(st, n) {
  const e = LG.spawnEnemy(st, 'guard', 0, 1e9, 20), giants = st.towers.filter(t => t.type === 'giant'), out = [];
  e.speed = 0;
  for (let i = 0; i < n; i++) {
    st.towers.forEach(t => { t.sk = 99; t.cd = 99; }); giants[i % giants.length].sk = 0.001;
    const was = e.dist; LG.step(st, LG.DT); st.events.length = 0; out.push(was - e.dist);
  }
  return { out, e };
}
// two Shield Bugs too tough for the garden walk in; seconds until the round is over (at most `cap`)
function round(st, cap) {
  st.queue = [0.5, 1.5].map(at => ({ at, type: 'guard', path: 0, scale: 1e9 }));
  while ((st.queue.length || st.enemies.length) && st.time < cap) { LG.step(st, LG.DT); st.events.length = 0; }
  return st.time;
}

test('the first stomp throws a shadow the full distance, the next ones less, whichever giant stomps', () => {
  const { out, e } = throws(adventure([6, 4]), 6), full = LG.lskillAt('giant', 40).push;
  assert.ok(Math.abs(out[0] - full) < 1e-9, out[0] + ' vs ' + full);
  out.forEach((d, i) => assert.ok(Math.abs(d - full * Math.pow(LG.TUNE.stompTire, i)) < 1e-9, i + ': ' + d));
  assert.strictEqual(e.stomped, 6);
});
test('two giants and Shield Bugs nobody can break: the round ends, where it used to go on without end', () => {
  const was = LG.TUNE.stompTire;
  LG.TUNE.stompTire = 1;
  let before; try { before = round(adventure([6, 4]), 1200); } finally { LG.TUNE.stompTire = was; }
  assert.ok(before >= 1200, 'the old rule shows the problem: ' + before);
  const now = round(adventure([6, 4]), 1200);
  assert.ok(now < 240, 'now ' + now);
});
test('a saved run picks it up, and saving in the middle changes nothing', () => {
  const st = adventure([6, 4], 11); throws(st, 3);
  const back = LG.deserialize(LG.serialize(st));
  for (let i = 0; i < 1500; i++) { LG.step(st, LG.DT); LG.step(back, LG.DT); st.events.length = back.events.length = 0; }
  assert.strictEqual(LG.fingerprint(back), LG.fingerprint(st));
});
test("today's and this week's runs stomp as before, so their codes still replay", () => {
  for (const st of [LG.dailyGame(20261225, 8), LG.weeklyGame(202652, 8)]) {
    st.hand.push({ t: 'giant', g: 4, s: 0 });
    const a = LG.autoTile(st, 'giant', 4); assert.ok(LG.place(st, st.hand.length - 1, a.x, a.y).ok);
    const { out, e } = throws(st, 4);
    out.forEach(d => assert.ok(Math.abs(d - out[0]) < 1e-9 && d > 0.9, String(out)));
    assert.strictEqual(e.stomped, undefined);
  }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
