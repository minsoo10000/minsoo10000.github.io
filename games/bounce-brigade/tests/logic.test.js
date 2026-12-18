// Rule and save tests for 통통 원정대. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const B = require('../src/engine.js'), S = require('../src/save.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const KEY = B.freeKey(12345, B.BASE_POOL, 'meadow', {});
// an empty board with one guard far away, so the stage doesn't end by itself
function board(...ents) {
  const st = B.newGame(KEY); st.spawnLeft = 0; st.bossDue = 0; st.balls = 1; st.lx = 140;
  st.ents = [{ t: 'slime', col: 0, row: 0, hp: 99 }].concat(ents).map((e, i) => Object.assign({ id: 100 + i, w: 1, h: 1, shield: 0, frozen: 0, skip: 0, max: e.hp || 0, hp: 0 }, e));
  B.rebuild(st); return st;
}
const UP = 90;   // straight up from the middle column
const find = (st, id) => st.ents.find(e => e.id === id);

test('keys: daily, free, stars, bad keys', () => {
  ok(B.newGame('D20261218'), 'daily'); eq(B.newGame('D20260231'), null, 'no Feb 31');
  const k = B.freeKey(777, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }, 3), st = B.newGame(k);
  eq([st.world, st.star, st.balls, st.rerolls, st.pool.length], ['snow', 3, 8, 1, B.UP_IDS.length]);
  eq(B.freeKey(777, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }, 0).endsWith('.2010'), true, 'star 0 adds nothing to the key');
  eq(B.newGame(B.freeKey(1, B.BASE_POOL, 'meadow', {})).star, 0);
  eq(B.newGame('F1.m1.9000'), null, 'shop over max'); eq(B.newGame('F1.m1.0000'), null, 'pool must hold the base');
  eq(B.newGame('F1.m' + B.poolMask(B.BASE_POOL).toString(36) + '.00006'), null, 'star 6 does not exist');
});
test('daily world turns with the day', () => {
  const ws = new Set(); for (let d = 18; d < 22; d++) ws.add(B.newGame('D202612' + d).world); eq(ws.size, 4);
});
test('same key and same aims give the same run', () => {
  const run = () => { const st = B.newGame(KEY); for (const k of [80, 100, 60, 120, 90, 70]) { if (st.phase === 'pick') B.input(st, 'X'); else B.shoot(st, k); } return [st.score, st.log.join(''), st.ents.length, st.lx]; };
  eq(run(), run());
});
test('aim: straight up is 90, pointing down is no shot', () => {
  eq(B.aimFor(0, -100), 90); eq(B.aimFor(0, 50), -1); ok(B.aimFor(-50, -50) < 90 && B.aimFor(50, -50) > 90);
  const st = board(), pts = B.traceAim(st, UP, 1); eq(pts[0][0], 140); ok(pts.length === 2 && pts[1][1] < 20, 'guide reaches the ceiling');
});
test('a ball hits the block above it once and comes back', () => {
  const st = board({ t: 'slime', col: 3, row: 5, hp: 3 });
  B.shoot(st, UP); const e = find(st, 101);
  eq([e.hp, st.hits, st.phase], [2, 1, 'aim']); eq(e.row, 6, 'rows step down after the volley');
});
test('more balls, more power', () => {
  const st = board({ t: 'slime', col: 3, row: 5, hp: 20 }); st.balls = 3; st.power = 2;
  B.shoot(st, UP); eq(find(st, 101).hp, 14);
});
test('shield takes hits first', () => {
  const st = board({ t: 'beetle', col: 3, row: 5, hp: 3, shield: 2 });
  B.shoot(st, UP); const e = find(st, 101); eq([e.shield, e.hp], [1, 3]);
});
test('a bomb bug hurts its neighbours when it pops', () => {
  const st = board({ t: 'bomb', col: 3, row: 5, hp: 1 }, { t: 'slime', col: 2, row: 4, hp: 10 }, { t: 'slime', col: 4, row: 5, hp: 10 });
  B.shoot(st, UP); eq([find(st, 102).hp, find(st, 103).hp], [7, 7]); ok(!find(st, 101), 'bomb gone'); eq(st.kills, 1);
});
test('ice ball freezes: the monster skips one step down', () => {
  const st = board({ t: 'slime', col: 3, row: 5, hp: 9 }); st.specials = ['ice'];
  B.shoot(st, UP); eq(find(st, 101).row, 5, 'frozen one turn');
  st.specials = []; B.shoot(st, 10); eq(find(st, 101).row, 6, 'moves again');
});
test('golems step every other turn', () => {
  const st = board({ t: 'golem', col: 6, row: 2, hp: 50 }); const rows = [];
  for (let i = 0; i < 4; i++) { B.shoot(st, 10); rows.push(find(st, 101).row); }
  eq(rows, [2, 3, 3, 4]);
});
test('a ball orb gives one more ball', () => {
  const st = board({ t: 'ball', col: 3, row: 6, hp: 0 });
  B.shoot(st, UP); eq([st.balls, st.orbs], [2, 1]); ok(!find(st, 101));
});
test('a monster that reaches the bottom costs a heart, not the run', () => {
  const st = board({ t: 'slime', col: 6, row: 8, hp: 5 });
  B.shoot(st, 10); eq([st.hearts, st.over, st.heartsLost], [2, false, 1]); ok(!find(st, 101), 'it leaves');
  const s2 = board({ t: 'slime', col: 6, row: 8, hp: 5 }); s2.hearts = 1; B.shoot(s2, 10); eq([s2.over, s2.cause], [true, 'out']);
});
test('the boss steps back to the top instead of leaving', () => {
  const st = board({ t: 'boss', col: 2, row: 7, w: 3, h: 2, hp: 50, skip: 1 }); st.hearts = 5;
  B.shoot(st, 10); eq([find(st, 101).row, st.hearts], [0, 3]);
});
test('a boss falls and its helpers run', () => {
  const st = board({ t: 'boss', col: 2, row: 3, w: 3, h: 2, hp: 1 }); st.ents[0].hp = 99;
  B.shoot(st, UP); eq(st.bossKills, 1); eq(st.stagesCleared, 1, 'the guard ran away too, so the stage ends');
});
test('stage clear: pick 1 of 3, then the next stage', () => {
  const st = board({ t: 'slime', col: 3, row: 5, hp: 1 }); st.ents.shift(); B.rebuild(st);
  B.shoot(st, UP); eq(st.phase, 'pick'); eq(st.offer.length, 3); eq(new Set(st.offer).size, 3);
  st.offer = ['more', 'power', 'fire']; const balls = st.balls;
  ok(B.input(st, 'X')); eq([st.stage, st.phase, st.balls], [2, 'aim', balls + 2]); ok(st.ents.length > 3, 'new rows');
  ok(!B.input(st, 'Y'), 'no pick outside the pick screen');
});
test('special balls go first and synergies light up', () => {
  const st = board({ t: 'slime', col: 3, row: 5, hp: 1 }); st.ents.shift(); B.rebuild(st); st.balls = 6;
  B.shoot(st, UP); st.offer = ['fire', 'ice', 'more']; B.input(st, 'X');
  st.ents = []; st.spawnLeft = 1; st.phase = 'pick'; st.offer = ['ice', 'more', 'power']; B.input(st, 'X');
  eq(st.specials, ['fire', 'ice']); eq(st.syn, ['steam']);
});
test('reroll only with the shop upgrade', () => {
  const st = B.newGame(B.freeKey(9, B.BASE_POOL, 'meadow', { reroll: 1 })); st.phase = 'pick'; st.rerollsLeft = 1; st.offer = ['more', 'power', 'fire'];
  ok(B.input(st, 'R')); ok(!B.input(st, 'R'), 'one per stage');
  const s2 = B.newGame(KEY); s2.phase = 'pick'; s2.offer = ['more', 'power', 'fire']; ok(!B.input(s2, 'R'));
});
test('stars make monsters tougher', () => {
  const a = B.newGame(B.freeKey(5, B.BASE_POOL, 'cave', {}, 0)), b = B.newGame(B.freeKey(5, B.BASE_POOL, 'cave', {}, 5));
  const hp = s => s.ents.reduce((t, e) => t + e.hp, 0); ok(hp(b) > hp(a) * 1.8, hp(a) + ' vs ' + hp(b));
});
test('a whole run ends and its share code verifies; tampering fails', () => {
  const { play } = require('../tools/bot.js'); const st = play(KEY, 'casual', 3);
  ok(st.over); const code = B.shareCode(st), v = B.verify(code); ok(v.ok, 'verifies'); eq(v.score, st.score);
  const p = code.split('-'); eq(B.verify([p[0], p[1], +p[2] + 1, p[3], p[4]].join('-')).ok, false, 'score changed');
  const bad = B.verify([p[0], p[1], p[2], p[3].slice(0, -2) + (p[3].slice(-2) === '10' ? '11' : '10'), p[4]].join('-')); eq(bad.ok, false, 'moves changed');
  eq(B.replay(st.key, st.log.join('')).score, st.score, 'replay');
});
test('frozen codes from this ruleset still verify', () => {
  for (const name of ['bb1-codes.json', 'bb1-stage-codes.json', 'bb1-journey-codes.json', 'bb1-endless-codes.json']) {
    const f = path.join(__dirname, 'fixtures', name); ok(fs.existsSync(f), 'run node tools/make-fixtures.js');
    for (const c of JSON.parse(fs.readFileSync(f, 'utf8'))) { const v = B.verify(c.code); ok(v.ok && v.score === c.score, c.key); }
  }
});
test('numbered stages: 80, eight lands, a boss every 10th', () => {
  eq(B.STAGE_COUNT, 80); eq(new Set(B.LANDS).size, 8);
  const bosses = []; for (let n = 1; n <= 80; n++) if (B.stageInfo(n).boss) bosses.push(n);
  eq(bosses, [10, 20, 30, 40, 50, 60, 70, 80]); eq(B.stageInfo(0), null); eq([B.stageInfo(81).land, B.stageInfo(81).lap, B.stageInfo(90).boss, B.stageInfo(161).land, B.stageInfo(175).land], ['meadow', 1, true, 'meadow', 'cave']); eq(B.newGame(B.stageKey(81, B.BASE_POOL)), null, 'old single stages stop at 80');
  eq([B.stageInfo(1).land, B.stageInfo(11).land, B.stageInfo(71).land], ['meadow', 'cave', 'stars']);
  eq([B.stageInfo(5).waves, B.stageInfo(10).waves], [2, 1]);
});
test('stage keys: same stage, same board for everyone; bad keys refused', () => {
  const a = B.newGame(B.stageKey(23, B.BASE_POOL)), b = B.newGame(B.stageKey(23, B.BASE_POOL));
  eq(a.ents.map(e => [e.t, e.col, e.row, e.hp]), b.ents.map(e => [e.t, e.col, e.row, e.hp]));
  eq([a.mode, a.stageNo, a.world, a.waves], ['stage', 23, 'snow', 2]);
  for (const k of ['S0.' + B.poolMask(B.BASE_POOL).toString(36) + '.0000', 'S81.' + B.poolMask(B.BASE_POOL).toString(36) + '.0000', 'S01.' + B.poolMask(B.BASE_POOL).toString(36) + '.0000', 'S5.1.0000']) eq(B.newGame(k), null, k);
  ok(B.newGame(B.stageKey(60, B.BASE_POOL)).balls > B.newGame(B.stageKey(2, B.BASE_POOL)).balls, 'more balls later');
  const avg = s => { const m = s.ents.filter(e => B.FOES[e.t].kind !== 'o'); return m.reduce((t, e) => t + e.hp, 0) / m.length; }; ok(avg(B.newGame(B.stageKey(60, B.BASE_POOL))) > avg(B.newGame(B.stageKey(2, B.BASE_POOL))) * 3, 'tougher later');
});
test('a stage ends after its waves, with 1 to 3 stars by hearts kept', () => {
  const { play } = require('../tools/bot.js'); const st = play(B.stageKey(4, B.BASE_POOL), 'careful', 1);
  eq([st.cause, st.stagesCleared], ['clear', 2]); eq(st.stars, st.heartsLost === 0 ? 3 : st.heartsLost === 1 ? 2 : 1);
  ok(B.verify(B.shareCode(st)).ok, 'stage code verifies');
  const boss = play(B.stageKey(10, B.BASE_POOL), 'careful', 2); eq(boss.bossKills, boss.cause === 'clear' ? 1 : 0);
  const s2 = B.newGame(B.stageKey(3, B.BASE_POOL)); s2.ents = []; s2.spawnLeft = 0; s2.stage = 2; s2.heartsLost = 2; B.rebuild(s2); B.shoot(s2, 90); eq([s2.cause, s2.stars], ['clear', 1]);
});
test('save: defaults, junk, unknown fields kept', () => {
  const d = S.migrate(null); eq([d.schema, d.world, d.missions.length], [S.SCHEMA, 'meadow', 3]);
  eq(S.migrate('{oops').runs, 0); const k = S.migrate({ runs: 4, future: 'x', world: 'castle', speed: 9 });
  eq([k.runs, k.future, k.world, k.speed], [4, 'x', 'meadow', 1]);
  eq(S.migrate({ worldClear: { meadow: 1 } }).starClear.meadow, 1, 'old clears open star 1');
});
test('save: a cleared world opens the next one and star 1', () => {
  const d = S.migrate(null), st = B.newGame(KEY); st.over = true; st.cause = 'clear'; st.stagesCleared = 5; st.score = 3000;
  const out = S.recordRun(d, B.summary(st), {}); eq([out.newWorld, out.newStar, d.starClear.meadow], ['cave', 1, 1]);
  ok(S.worldOpen(d, 'cave') && !S.worldOpen(d, 'snow')); d.starSel.meadow = 4; eq(S.starOf(d, 'meadow'), 1, 'only opened stars');
  ok(out.xp > 0 && out.candy > 0 && d.run === null);
});
test('save: stages open one by one, keep the best stars, give candy every 15 stars', () => {
  const d = S.migrate({ runs: 3 }); eq([d.stageTop, S.nextStage(d), S.stageOpen(d, 2)], [0, 1, false]);
  const clear = (n, stars) => S.recordRun(d, { mode: 'stage', stageNo: n, stars, cause: 'clear', world: B.stageInfo(n).land, score: 100, stagesCleared: 2, kills: 5, coins: 2, crates: 0, balls: 6, bestVolley: 10, heartsLost: 3 - stars, bossKills: 0 }, {});
  let o = clear(1, 2); eq([d.stageTop, d.stageStars[1], o.newStage], [1, 2, 2]); ok(S.stageOpen(d, 2) && !S.stageOpen(d, 3));
  clear(1, 1); eq(d.stageStars[1], 2, 'best kept'); clear(1, 3); eq(d.stageStars[1], 3);
  let gift = 0; for (let n = 2; n <= 5; n++) gift += clear(n, 3).starGift || 0; eq([S.starTotal(d), gift, d.starGifts], [15, 40, 1]);
  S.recordRun(d, { mode: 'stage', stageNo: 6, stars: 0, cause: 'out', world: 'meadow', score: 5, stagesCleared: 0, kills: 1, coins: 0, crates: 0, heartsLost: 3, bossKills: 0 }, {}); eq(d.stageTop, 5, 'a loss opens nothing');
  ok(!S.worldOpen(d, 'cave')); d.stageTop = 10; ok(S.worldOpen(d, 'cave'), 'land boss opens the free expedition there too');
});
test('save: quitting gives half', () => {
  const st = B.newGame(KEY); st.stagesCleared = 2; st.kills = 30; st.coins = 10;
  const a = S.migrate(null); a.missions = []; B.quit(st); const q = S.recordRun(a, B.summary(st), {});
  const st2 = B.newGame(KEY); st2.stagesCleared = 2; st2.kills = 30; st2.coins = 10; st2.over = true; st2.cause = 'out';
  const b = S.migrate(null); b.missions = []; const o = S.recordRun(b, B.summary(st2), {});
  ok(q.candy < o.candy, q.candy + ' < ' + o.candy);
});
test('save: missions finish and refill', () => {
  const d = S.migrate(null); d.missions = [{ t: 'kills', need: 10, have: 0, tier: 0 }, { t: 'tcoins', need: 30, have: 25, tier: 0 }, { t: 'boss', need: 1, have: 0, tier: 0 }];
  const st = B.newGame(KEY); st.kills = 12; st.coins = 6; st.over = true; st.cause = 'out';
  const out = S.recordRun(d, B.summary(st), {}); eq(out.done.length, 2); eq(d.missions.length, 3); ok(d.missions.some(m => m.t === 'boss'));
  ok(S.swapMission(d, 0) && !S.swapMission(d, 1), 'one swap between runs');
});
test('save: shop costs and limits', () => {
  const d = S.migrate(null); d.candy = 10000; let n = 0; while (S.buy(d, 'balls', B.SHOP.balls.max)) n++;
  eq([n, d.shop.balls, d.candy], [5, 5, 10000 - (80 + 240 + 600 + 1200 + 2000)]); const d2 = S.migrate(null); ok(!S.buy(d2, 'hearts', 3), 'needs candy');
});
test('save: ranks open things in order', () => {
  const d = S.migrate(null); eq(S.rankOf(0).level, 1); d.xp = 100; ok(S.unlockedUps(d, B.BASE_POOL).includes('thunder')); ok(!S.unlockedUps(d, B.BASE_POOL).includes('pierce'));
  eq(S.nextUnlock(d).id, 'sunset'); ok(!S.unlocked(d, 'gold', 'theme'));
});
test('save: backup round trip, also from a whole game-box backup', () => {
  const store = { 'bounce-brigade:v1': JSON.stringify({ runs: 7 }) };
  const text = S.makeBackup(k => store[k] || null, 0), b = S.readBackup(text); ok(b.ok); eq(JSON.parse(b.entries['bounce-brigade:v1']).runs, 7);
  const hub = JSON.stringify({ app: 'games-box', format: 1, data: { 'tiny-grove:v1': '{}', 'bounce-brigade:v1': '{"runs":3}' } });
  const h = S.readBackup(hub); ok(h.ok); eq(Object.keys(h.entries), ['bounce-brigade:v1']); eq(S.readBackup('nope').ok, false);
});
test('journey keys: carry rebuilt from the key, bad carries refused', () => {
  const k1 = B.chainKey(1, B.BASE_POOL), s1 = B.newGame(k1);
  eq([s1.stageNo, s1.chain, s1.hearts, s1.balls, s1.ups.length], [1, true, 3, 5, 0]);
  const k = B.chainKey(12, B.BASE_POOL, { hearts: 1 }, { hearts: 2, balls: 17, ups: ['power', 'fire', 'heart'] }), s = B.newGame(k);
  eq([s.hearts, s.maxHearts, s.balls, s.power, s.specials], [2, 5, 17, 2, ['fire']]);
  eq(B.newGame(B.chainKey(2, B.BASE_POOL, {}, { hearts: 3, balls: 9, ups: ['power', 'power'] })), null, 'more picks than stage 2 allows');
  eq(B.newGame(B.chainKey(5, B.BASE_POOL, {}, { hearts: 4, balls: 9, ups: [] })), null, 'more hearts than the max');
  eq(B.newGame(B.chainKey(5, B.BASE_POOL, { balls: 3 }, { hearts: 3, balls: 6, ups: [] })), null, 'fewer balls than you start with');
  eq(B.newGame(B.chainKey(5, B.BASE_POOL, {}, { hearts: 3, balls: 9, ups: ['heavy'] })), null, 'a pick outside the pool');
  eq(B.newGame('C05.2zz.0000.307.'), null, 'leading zero'); eq(B.newGame('C81.2zz.0000.307.'), null, 'past the last stage');
  eq(B.picksBefore(11), 9); eq(B.picksBefore(1), 0);
});
test('journey: a clear hands on hearts, balls and picks; a boss refills the hearts; balls stop at 30', () => {
  const bot = require('../tools/bot.js');
  const st = bot.play(B.chainKey(1, B.BASE_POOL), 'careful', 3); eq(st.cause, 'clear');
  const nx = B.parseKey(B.nextChainKey(st));
  eq([nx.stageNo, nx.carry.balls, nx.carry.ups, nx.carry.hearts], [2, st.balls, st.ups, Math.min(st.maxHearts, st.hearts + 1)]);
  eq(B.summary(st).next, B.nextChainKey(st));
  const b = B.newGame(B.chainKey(10, B.BASE_POOL, {}, { hearts: 1, balls: 20, ups: Array(9).fill('power') })); b.over = true; b.cause = 'clear';
  eq(B.parseKey(B.nextChainKey(b)).carry.hearts, b.maxHearts, 'boss stage refills');
  const free = B.newGame(KEY); free.over = true; free.cause = 'clear'; eq(B.nextChainKey(free), '', 'only journeys hand on');
  const c = B.newGame(B.chainKey(30, B.BASE_POOL, {}, { hearts: 3, balls: 30, ups: [] }));
  c.ents = [{ id: 900, t: 'ball', col: 3, row: 7, w: 1, h: 1, hp: 0, max: 0, shield: 0, frozen: 0, skip: 0 }]; B.rebuild(c);
  const before = c.balls; B.shoot(c, UP); eq(c.balls >= before && c.balls <= 30, true, 'cap');
  eq(B.newGame(B.chainKey(40, B.BASE_POOL)).ents.filter(e => B.FOES[e.t].kind === 'm').reduce((t, e) => t + e.hp, 0) > B.newGame(B.chainKey(2, B.BASE_POOL)).ents.filter(e => B.FOES[e.t].kind === 'm').reduce((t, e) => t + e.hp, 0) * 20, true, 'later stages much tougher');
});
test('save: the journey moves on with each clear, a fall sends it back to 1, records stay', () => {
  const d = S.migrate(null); d.missions = [];
  const bot = require('../tools/bot.js');
  const s1 = bot.play(B.chainKey(1, B.BASE_POOL), 'careful', 3);
  const o1 = S.recordRun(d, B.summary(s1), { journey: true });
  eq([d.journey.n, d.journey.key, d.stageTop, o1.journeyBest], [2, B.nextChainKey(s1), 1, 1]);
  eq(S.journeyStage(d), 2);
  const s2 = B.newGame(d.journey.key); B.quit(s2);
  const o2 = S.recordRun(d, B.summary(s2), { journey: true });
  eq([d.journey, o2.journeyEnd, d.stageTop, d.journeys, S.journeyStage(d), d.journeyBest], [null, 2, 1, 1, 1, 1]);
  ok(d.stageStars[1] >= 1, 'stars stay');
  // a friend's journey code played from the verify screen doesn't touch yours
  const d2 = S.migrate(null); d2.missions = []; S.recordRun(d2, B.summary(s1), {}); eq([d2.journey, d2.stageTop], [null, 0]);
  // a broken saved journey is dropped on load
  eq(S.migrate(JSON.stringify({ journey: { key: 5 } })).journey, null); eq(S.migrate(JSON.stringify({ journey: { key: 'C3.2zz.0000.307.', n: 3 } })).journey.n, 3);
});
test('endless journey keys: shop levels with no top, stages past 80, bad keys refused', () => {
  const k = B.journeyKey(1, B.BASE_POOL, { power: 40, balls: 12, hearts: 7, reroll: 1 }), s = B.newGame(k);
  eq([s.power, s.balls, s.hearts, s.maxHearts, s.ballCap, s.rerolls, s.jv], [41, 17, 10, 10, 42, 1, 2]);
  const k2 = B.journeyKey(250, B.BASE_POOL, { power: 3 }, { hearts: 2, balls: 25, ups: ['power', 'fire', 'power', 'heart'] }), s2 = B.newGame(k2);
  eq([s2.stageNo, s2.world, s2.power, s2.maxHearts, s2.specials], [250, 'meadow', 6, 4, ['fire']]);
  eq(B.newGame(k2.replace('.2-p.', '.5-p.')), null, 'more hearts than the max');
  eq(B.newGame(B.journeyKey(2, B.BASE_POOL, {}, { hearts: 3, balls: 5, ups: ['power', 'power'] })), null, 'more picks than allowed');
  eq(B.newGame(B.journeyKey(5, B.BASE_POOL, {}, { hearts: 3, balls: 31, ups: [] })), null, 'past the ball limit');
  eq(B.newGame('J05.2zz.0-0-0-0.3-5.'), null, 'leading zero'); eq(B.newGame('J1.2zz.0-0-0-2.3-5.'), null, 'reroll 0 or 1');
  ok(B.newGame(B.journeyKey(1, B.BASE_POOL)).ents.length > 0);
  const st = B.newGame(B.journeyKey(80, B.BASE_POOL)); st.over = true; st.cause = 'clear'; ok(/^J81\./.test(B.nextChainKey(st)), '80 leads to 81');
  const hp = n => B.newGame(B.journeyKey(n, B.BASE_POOL)).ents.filter(e => B.FOES[e.t].kind === 'm').reduce((t, e) => t + e.hp, 0);
  ok(hp(161) > hp(81) * 2 && hp(81) > hp(41) * 2, 'keeps getting tougher');
});
test('endless shop: every level costs more, candy grows with the stage and the candy level', () => {
  const d = S.migrate(null); d.candy = 1e9; let last = 0;
  for (let i = 0; i < 60; i++) { const c = S.jCost(d, 'power'); ok(c > last || c === last && i > 0, 'rising ' + i); last = c; ok(S.jBuy(d, 'power')); }
  eq(d.jshop.power, 60, 'no top'); eq(S.journeyLv(d).power, 60);
  const d2 = S.migrate(null); eq(S.jBuy(d2, 'power'), false, 'needs candy'); eq(S.jBuy(d2, 'nope'), false);
  const sum = n => ({ coins: 10, stagesCleared: 2, cause: 'clear', stageNo: n });
  ok(S.journeyCandy(d2, sum(60)) > S.journeyCandy(d2, sum(5)) * 3, 'further pays more');
  d2.jshop.candy = 5; eq(S.journeyCandy(d2, sum(5)), Math.round((10 + 4 + 16) * 1.5));
  eq(S.migrate(JSON.stringify({ shop: { power: 3, balls: 2 }, jshop: { power: 4 } })).jshop.power, 7, 'old capped journey power moves over');
});
test('index.html is built from src', () => {
  const { build } = require('../tools/build.js');
  const cur = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(cur === build(), 'run node tools/build.js');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
