import test from 'node:test';
import A from 'node:assert/strict';
import * as S from '../sky-engine.js';
import {CRAFT as Classic} from '../flight-engine.js';
function fly(r, seed, skill = .8) {
  const s = S.create({id: r.next, seed, levels: r.levels, craft: r.craft, first: !r.flights}); let target = -1, catchIt = true;
  while (s.phase !== 'landed') {
    if (s.phase === 'pick') { S.pick(s, 0); continue; }
    const n = S.near(s); if (n && n.thing.n !== target) { target = n.thing.n; catchIt = ((target * 7919 + seed) % 100) / 100 < skill; }
    if (n?.sweet && catchIt) S.tap(s); S.step(s); A.ok(s.t < 120);
  }
  S.settle(r, s); return s;
}
function spend(r) { for (;;) { const n = S.canUnlock(r); if (n) S.choose(r, n); const k = S.KEYS.slice().sort((a, b) => S.price(a, r.levels[a]) - S.price(b, r.levels[b]))[0]; if (!S.buy(r, k)) break; } }
test('a huge bank or one great flight cannot skip all aircraft; owned aircraft never relock', () => {
  const r = S.empty(); r.coins = 100000; r.best = 100000;
  A.equal(S.canUnlock(r), 0); A.equal(S.choose(r, 5), false);
  r.licenses[0].stage = 4; A.equal(S.canUnlock(r), 1); A.equal(S.choose(r, 1), true); A.equal(S.canUnlock(r), 0);
  const old = {...S.empty(), unlocked: 5, craft: 5, coins: 28765, best: 54321, flights: 85, levels: {launcher: 35, wing: 20, pilot: 15, rider: 17}}; delete old.licenses;
  const read = S.readRecord(old); for (const k of ['unlocked', 'craft', 'coins', 'best', 'flights', 'levels']) A.deepEqual(read[k], old[k], k);
  for (let id = 0; id < 6; id++) A.equal(S.choose(read, id), true);
  A.equal(read.coins, old.coins); A.equal(read.best, old.best);
});
test('a contract advances once per settled flight and pays its displayed reward exactly once', () => {
  const r = S.empty(), s = S.create(); s.phase = 'landed'; s.dist = 600; s.coins = 12;
  const out = S.settle(r, s); A.equal(r.licenses[0].stage, 1); A.equal(out.certificate.reward, 40); A.equal(r.coins, 12 + 30 + 40);
  const raw = JSON.stringify(r); A.equal(S.settle(r, s), null); A.equal(JSON.stringify(r), raw);
  const two = S.create({id: r.next}); two.phase = 'landed'; two.letters = 3; S.settle(r, two); A.equal(r.licenses[0].progress, 3);
  const recovered = S.readRecord(JSON.parse(JSON.stringify(r))); A.equal(recovered.licenses[0].progress, 3);
});
test('craft-specialist contracts count real rings, lift, recovery, dash and stars, not currency', () => {
  for (const [i, kind] of [[0, 'rings'], [1, 'climbed'], [2, 'bounces'], [3, 'rings'], [4, 'dash'], [5, 'stars']]) {
    const r = S.empty(); r.craft = r.unlocked = i; r.licenses[i].stage = 2; const s = S.create({craft: i}); s.coins = 100000;
    A.equal(S.contractProgress(r, s).done, false);
    if (kind === 'bounces') s.bounced = S.CONTRACTS[i][2].goal; else s.log[kind] = S.CONTRACTS[i][2].goal;
    A.equal(S.contractProgress(r, s).done, true);
  }
  const r = S.empty(); r.licenses[0].stage = 3; const s = S.create(); s.dist = 9999; s.letters = 2;
  A.equal(S.contractProgress(r, s).done, false); s.letters = 3; A.equal(S.contractProgress(r, s).done, true);
});
test('telemetry does not change an in-air v4 flight, events, payout, or legacy craft rules', () => {
  A.deepEqual(Classic.map(c => [c.need, c.fee]), [[0, 0], [450, 45], [710, 110], [1050, 235], [1600, 460], [2400, 800]]);
  for (let craft = 0; craft < 6; craft++) {
    const a = S.create({seed: 123, craft}), b = structuredClone(a); delete b.log;
    for (let n = 0; n < 2000 && a.phase !== 'landed'; n++) {
      if (a.phase === 'pick') { A.equal(S.pick(a, 0), S.pick(b, 0)); continue; }
      if (S.near(a)?.sweet) A.deepEqual(S.tap(a), S.tap(b)); A.deepEqual(S.step(a), S.step(b)); const snap = structuredClone(a); delete snap.log; A.deepEqual(snap, b);
    }
    A.equal(S.pay(a), S.pay(b));
  }
});
test('instruments describe actual height and velocity even while a thermal fails to overcome descent', () => {
  const s = S.create(); Object.assign(s, {alt: 13, vy: -2.5, spd: 100, warm: 1, dash: 0}); let v = S.instruments(s);
  A.equal(v.altitude, 13); A.equal(v.vertical, -2.5); A.equal(v.speed, 100); A.equal(v.direction, 'down'); A.equal(v.source, 'thermal');
  s.vy = 4; A.equal(S.instruments(s).direction, 'up'); s.vy = .1; A.equal(S.instruments(s).direction, 'level'); s.alt = -1; A.equal(S.instruments(s).altitude, 0);
});
test('seed sweeps retain early gifts and put distinct aircraft chapters between launch and the final craft', () => {
  for (const skill of [.5, .8, 1]) for (const seed of [1, 3, 7, 12, 20]) {
    const r = S.empty(); const unlocks = [0];
    for (let n = 1; n <= 65 && r.unlocked < 5; n++) { const s = fly(r, seed * 100 + n, skill); if (n === 1) { A.ok(s.stop >= 1); A.ok(r.coins >= 40); A.equal(r.unlocked, 0); } const old = r.unlocked; spend(r); if (r.unlocked > old) unlocks.push(n); }
    A.equal(r.unlocked, 5, JSON.stringify({skill, seed, r})); A.equal(unlocks.length, 6);
    A.ok(unlocks[5] >= 20 && unlocks[5] <= 40, JSON.stringify({skill, seed, unlocks}));
    for (let i = 1; i < unlocks.length; i++) A.ok(unlocks[i] - unlocks[i - 1] >= 4);
  }
});

test('specialist telemetry is generated by the actual flight loop, not only contract labels', () => {
  for (let craft = 0; craft < 6; craft++) {
    const r = S.empty(); r.craft = r.unlocked = craft; const s = fly(r, 783 + craft, 1);
    A.ok(s.log.rings > 0 && s.log.climbed > 0);
    if (craft === 1) A.ok(S.stats({}, craft).sink < S.stats({}, 0).sink);
    if (craft === 2) A.ok(s.bounced > 0);
    if (craft === 3) A.ok(S.stats({}, craft).wind > S.stats({}, 0).wind);
    if (craft === 4) A.ok(s.log.dash >= 1.6);
    if (craft === 5) A.ok(s.log.stars > 0);
  }
});

test('broken optional telemetry cannot break an otherwise valid in-air checkpoint', () => {
  for (const broken of ['partial', {}, {rings: 1, climbed: NaN, dash: 0, stars: 0}]) {
    const r = S.empty(), s = S.create({seed: 7}); s.log = broken; r.checkpoint = s;
    const read = S.readRecord(r); A.ok(read.checkpoint); A.equal(read.checkpoint.log, undefined); A.equal(read.coins, r.coins);
    A.doesNotThrow(() => S.step(read.checkpoint)); A.equal(read.checkpoint.id, s.id);
  }
  const r = S.empty(); r.checkpoint = S.create(); A.deepEqual(S.readRecord(r).checkpoint, r.checkpoint);
});

test('actual short jet dashes accumulate fractional seconds across flights and save reloads', () => {
  let r = S.empty(); r.craft = r.unlocked = 4; r.licenses[4].stage = 2; let actual = 0;
  for (let seed = 21; seed <= 27; seed++) {
    const s = S.create({seed, craft: 4, id: r.next});
    while (s.phase !== 'landed') { if (s.phase === 'pick') S.pick(s, s.offer.findIndex(k => k !== 'rocket')); else S.step(s); A.ok(s.t < 120); }
    actual += s.log.dash; const result = S.settle(r, s); r = S.readRecord(JSON.parse(JSON.stringify(r)));
    if (actual < 10) { A.equal(r.licenses[4].stage, 2); A.ok(Math.abs(r.licenses[4].progress - actual) < 1e-9); A.equal(result.certificate, null); }
    else { A.equal(r.licenses[4].stage, 3); A.equal(result.certificate.stage, 2); A.equal(r.licenses[4].progress, 0); }
  }
  A.ok(actual > 11 && actual < 12); A.equal(r.licenses[4].stage, 3);
  for (const craft of [1, 4]) { const save = S.empty(); save.licenses[craft] = {stage: 2, progress: 1.23456789}; A.equal(S.readRecord(JSON.parse(JSON.stringify(save))).licenses[craft].progress, 1.23456789); }
});
