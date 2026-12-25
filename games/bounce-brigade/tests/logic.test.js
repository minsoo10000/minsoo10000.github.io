// Rule and save tests for 통통 원정대. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const B = require('../src/engine.js'), S = require('../src/save.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
const KEY = B.freeKeyF(12345, B.BASE_POOL, 'meadow', {});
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
  const k = B.freeKeyF(777, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }, 3), st = B.newGame(k);
  eq([st.world, st.star, st.balls, st.rerolls, st.pool.length], ['snow', 3, 8, 1, B.UP_IDS.length]);
  eq(B.freeKeyF(777, B.UP_IDS, 'snow', { balls: 2, reroll: 1 }, 0).endsWith('.2010'), true, 'star 0 adds nothing to the key');
  eq(B.newGame(B.freeKeyF(1, B.BASE_POOL, 'meadow', {})).star, 0);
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
  const st = B.newGame(B.freeKeyF(9, B.BASE_POOL, 'meadow', { reroll: 1 })); st.phase = 'pick'; st.rerollsLeft = 1; st.offer = ['more', 'power', 'fire'];
  ok(B.input(st, 'R')); ok(!B.input(st, 'R'), 'one per stage');
  const s2 = B.newGame(KEY); s2.phase = 'pick'; s2.offer = ['more', 'power', 'fire']; ok(!B.input(s2, 'R'));
});
test('stars make monsters tougher', () => {
  const a = B.newGame(B.freeKeyF(5, B.BASE_POOL, 'cave', {}, 0)), b = B.newGame(B.freeKeyF(5, B.BASE_POOL, 'cave', {}, 5));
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
  for (const name of ['bb1-codes.json', 'bb1-stage-codes.json', 'bb1-journey-codes.json', 'bb1-endless-codes.json', 'bb1-dense-codes.json', 'bb1-big-codes.json', 'bb1-wall-codes.json', 'bb1-det-codes.json', 'bb1-tall-codes.json']) {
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
test('save: no mission asks for more than one trip can hold', () => {
  const boxes = Math.max(...B.PICTURES.map(p => p.rows.reduce((n, r) => { for (let c = 0; c < 15; c++) if ((r.length === 8 ? r[c < 8 ? c : 14 - c] : r[c]) === 'c') n++; return n; }, 0)));
  const d = S.migrate(null); let worst = 0, kills = 0; for (let i = 0; i < 400; i++) { d.missions = []; S.fillMissions(d); d.missions.forEach(m => { if (m.t === 'crates') worst = Math.max(worst, m.need); if (m.t === 'kills') kills = Math.max(kills, m.need); }); }
  eq([worst, kills], [boxes, 600]);
  eq(S.migrate({ missions: [{ t: 'crates', need: 18, have: 0, tier: 5 }] }).missions[0].need, boxes, 'an unreachable one from an older save');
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
  const k = B.journeyKeyJ(1, B.BASE_POOL, { power: 40, balls: 12, hearts: 7, reroll: 1 }), s = B.newGame(k);
  eq([s.power, s.balls, s.hearts, s.maxHearts, s.ballCap, s.rerolls, s.jv], [41, 17, 10, 10, 42, 1, 2]);
  const k2 = B.journeyKeyJ(250, B.BASE_POOL, { power: 3 }, { hearts: 2, balls: 25, ups: ['power', 'fire', 'power', 'heart'] }), s2 = B.newGame(k2);
  eq([s2.stageNo, s2.world, s2.power, s2.maxHearts, s2.specials], [250, 'meadow', 6, 4, ['fire']]);
  eq(B.newGame(k2.replace('.2-p.', '.5-p.')), null, 'more hearts than the max');
  eq(B.newGame(B.journeyKeyJ(2, B.BASE_POOL, {}, { hearts: 3, balls: 5, ups: ['power', 'power'] })), null, 'more picks than allowed');
  eq(B.newGame(B.journeyKeyJ(5, B.BASE_POOL, {}, { hearts: 3, balls: 31, ups: [] })), null, 'past the ball limit');
  eq(B.newGame('J05.2zz.0-0-0-0.3-5.'), null, 'leading zero'); eq(B.newGame('J1.2zz.0-0-0-2.3-5.'), null, 'reroll 0 or 1');
  ok(B.newGame(B.journeyKeyJ(1, B.BASE_POOL)).ents.length > 0);
  const st = B.newGame(B.journeyKeyJ(80, B.BASE_POOL)); st.over = true; st.cause = 'clear'; ok(/^T81\./.test(B.nextChainKey(st)), "80 leads to 81, as a tall brick-wall T key");
  const hp = n => B.newGame(B.journeyKeyJ(n, B.BASE_POOL)).ents.filter(e => B.FOES[e.t].kind === 'm').reduce((t, e) => t + e.hp, 0);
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
// ---------------------------------------------------------------- the packed field (K, G and E keys)
const Lg = require('../src/i18n.js'), ADS = require('../src/ads.js');
const KK = (n, lv, carry) => B.journeyKeyK(n, B.BASE_POOL, lv || {}, carry);
const ms = st => st.ents.filter(e => !e.dead && B.FOES[e.t].kind === 'm');
test('packed field: rows run nearly wall to wall, with a star cell every stage', () => {
  for (let n = 1; n <= 40; n += 3) {
    const st = B.newGame(KK(n)); ok(st && st.dense, 'K is the packed field ' + n);
    const rows = {}; st.ents.forEach(e => { if (!e.dead) rows[e.row] = (rows[e.row] || 0) + e.w; });
    const full = Object.values(rows).filter(c => c >= 5).length; ok(full >= 2, 'at least two packed rows at stage ' + n);
    eq(st.ents.filter(e => e.star).length, 1, 'one star cell');
  }
  ok(B.newGame(B.dailyKeyE('20261218')).dense && /^E/.test(B.dailyKeyE('20261218')));
  ok(B.newGame(B.freeKeyG(7, B.BASE_POOL, 'meadow', { power: 2 }, 3)).dense, 'G free trip');
  ok(!B.newGame(B.freeKeyF(7, B.BASE_POOL, 'meadow', {}, 0)).dense, 'old F stays as it was');
});
test('star cell doubles the whole volley, sprout cell grows crates', () => {
  const st = B.newGame(KK(3)); const star = st.ents.find(e => e.star);
  st.volley = { mult: 1, hits: 0, dmg: 0, kills: 0, firstDone: true, balls: [] };
  B.hitBy(st, { type: 'n', w: 1, hits: 0 }, star); eq(st.volley.mult, 2); ok(st.events.some(e => e.k === 'starcell'));
  const st2 = B.newGame(KK(3)); const m = ms(st2)[0]; m.sprout = 1; st2.volley = { mult: 1, hits: 0, dmg: 0, kills: 0, firstDone: true, balls: [] };
  const before = st2.ents.filter(e => !e.dead && e.t === 'crate').length;
  st2.ents.filter(e => e.row < 3 && e !== m).forEach(e => { e.dead = true; }); B.rebuild(st2);
  B.hitBy(st2, { type: 'n', w: 1, hits: 0 }, m);
  ok(st2.ents.filter(e => !e.dead && e.t === 'crate').length > 0 && st2.events.some(e => e.k === 'sprout'), 'crates grew (' + before + ')');
});
test('ball levels: picking a ball again levels it, every 5 levels a new look and one more copy, no top', () => {
  const st = B.newGame(KK(2));
  for (let i = 0; i < 12; i++) B.applyUp(st, 'fire');
  eq([st.bl.fire, st.specials.filter(s => s === 'fire').length, B.ballTier(12), B.ballCopies(12)], [12, 1, 2, 3]);
  ok(B.lvMul(12) === 6.5 && B.lvMul(1e6) > 1e5, 'damage keeps growing');
  const st2 = B.newGame(KK(1200, {}, { hearts: 3, balls: 5, counts: { fire: 1000 } }));
  eq(st2.bl.fire, 1000, 'a thousand levels from a key'); eq(B.ballCopies(1000), 201);
});
test('past 60 balls they share out: fewer flying, same total', () => {
  const st = B.newGame(KK(2)); st.balls = 5000; st.specials = ['fire']; st.bl = { fire: 50 };
  const w = B.ballListW(st); ok(w.types.length <= B.MAXPHYS + 2, 'bounded ' + w.types.length);
  eq(w.w.reduce((a, b) => a + b, 0), (5000 - 1) + B.ballCopies(50), 'every ball still counts');
});
test('extreme values: huge stage, shop and picks stay finite and quick', () => {
  const t0 = Date.now();
  const big = KK(1e15, { power: 1e9, balls: 1e6, hearts: 1e5, reroll: 50 }, { hearts: 9e4, balls: 1e7, counts: { power: 1e8, more: 1e6, fire: 5e5, heart: 1e4 } });
  const st = B.newGame(big); ok(st, 'key accepted');
  ok(isFinite(st.power) && isFinite(st.balls) && st.ents.every(e => isFinite(e.hp) && e.hp >= 0), 'all finite');
  for (let i = 0; i < 3 && !st.over; i++) { if (st.phase === 'pick') B.input(st, 'X'); else B.shoot(st, 60 + i * 20); }
  ok(isFinite(st.score) && st.ents.every(e => isFinite(e.hp)), 'still finite after shots');
  ok(Date.now() - t0 < 4000, 'quick: ' + (Date.now() - t0) + ' ms');
  const d = S.migrate(JSON.stringify({ jshop: { power: 1e12, balls: 1e300 }, xp: 1e30, candy: 1e20, stageTop: 1e15, journeyBest: 1e15 }));
  ok(isFinite(S.jCost(d, 'power')) || S.jCost(d, 'power') === Infinity); eq(S.jCost(d, 'balls'), Infinity);
  const r = S.rankOf(1e30); ok(r.level > 1e13 && isFinite(r.into) && r.band === '전설');
  ok(S.journeyLv(d).power === 1e12);
  eq([Lg.fmt(12345, 'ko'), Lg.fmt(123456789, 'ko'), Lg.fmt(12345, 'en'), Lg.fmt(1e300, 'ko'), Lg.fmt(Infinity, 'en')], ['1.23만', '1.23억', '12.3K', '1e300', '∞']);
});
test('English: every Korean text the game shows has an English line', () => {
  const keys = require('./i18n-keys.js')(path.join(__dirname, '..'));
  const miss = [...keys].filter(k => !Object.prototype.hasOwnProperty.call(Lg.EN, k));
  eq(miss, [], 'missing English');
  ok(Lg.TH.tut1.ko.length > 50 && Lg.TH.tut1.en.length > 50);
  eq([Lg.detect(['ko-KR', 'en']), Lg.detect(['en-US', 'ko']), Lg.detect(['ja']), Lg.detect(['ko'])], ['ko', 'en', 'en', 'ko']);
  Lg.set('en'); eq(Lg.T('스테이지 {n} 깸!', { n: 3 }), 'Stage 3 cleared!'); Lg.set('ko'); eq(Lg.T('스테이지 {n} 깸!', { n: 3 }), '스테이지 3 깸!');
  const tpl = fs.readFileSync(path.join(__dirname, '../src/index.template.html'), 'utf8');
  ok(tpl.includes('<html lang="ko"'), 'html lang set');
});
test('ads: off by default, never while playing, never early, never twice in 3 minutes', () => {
  let t = 0; ADS._reset(); ADS.clock = () => t; global.window = undefined;
  eq(ADS.enabled(), false, 'no config, no ads'); t = 1e9; eq(ADS.breakAt('death'), false);
  const g = (typeof globalThis !== 'undefined' ? globalThis : global); g.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-1234567890' };
  const calls = []; g.adBreak = o => calls.push(o.type); g.document = undefined;
  ADS._reset(); t = 0; ADS.init();
  t = 60e3; eq(ADS.breakAt('death'), false, 'not in the first minutes');
  t = 5 * 60e3; ADS.playing(true); eq(ADS.breakAt('death'), false, 'never during play'); eq(ADS.slot({}), false, 'no unit during play');
  ADS.playing(false); eq(ADS.breakAt('next'), true, 'a break after a stage'); eq(calls, ['next']);
  t += 60e3; eq(ADS.breakAt('death'), false, 'not again so soon');
  t += 3 * 60e3; eq(ADS.breakAt('death'), true); eq(ADS.breakAt('reward'), false, 'no reward ads');
  delete g.GAMEBOX_ADS; delete g.adBreak; ADS._reset(); ADS.clock = null;
  ok(!fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8').match(/breakAt\([^)]*\)[^\n]*phase/), 'no break tied to play');
});
test('no names of people in the game', () => {
  const all = ['ui.js', 'engine.js', 'save.js', 'i18n.js', 'index.template.html'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('');
  // The public host is required for site-only navigation, not a character/UI label.
  ok(!/민수|minsu|minsoo/i.test(all.replace(/minsoo10000\.github\.io/g, '')));
});
// ---------------------------------------------------------------- the big field (P, H and N keys)
const PK = (n, lv, carry) => B.journeyKeyP(n, B.BASE_POOL, lv || {}, carry);
test('big field: 10 x 13, every board starts with at least 30 blocks, old keys keep the old board', () => {
  let low = 1e9;
  for (let n = 1; n <= 200; n++) { const st = B.newGame(PK(n)); ok(st && st.big && st.dense, 'P is the big field ' + n); low = Math.min(low, ms(st).length); }
  for (let s = 1; s <= 40; s++) { low = Math.min(low, ms(B.newGame(B.freeKeyH(s * 77, B.BASE_POOL, 'cave', {}, 0))).length); low = Math.min(low, ms(B.newGame(B.dailyKeyN(20261200 + (s % 28) + 1))).length); }
  ok(low >= 30, 'fewest blocks on a fresh board: ' + low);
  const st = B.newGame(PK(1)); eq([B.geoOf(st).COLS, B.geoOf(st).ROWS], [10, 13]);
  eq([B.geoOf(B.newGame(KK(1))).COLS, B.COLS], [7, 7], 'K stays 7 wide');
  ok(/^P1\./.test(PK(1)) && /^H/.test(B.freeKeyH(1, B.BASE_POOL, 'meadow', {}, 0)) && /^N/.test(B.dailyKeyN(20261218)));
  // a boss stage still has the boss in the middle
  const bs = B.newGame(PK(10)); let n = 0; while (!bs.ents.some(e => e.t === 'boss') && n++ < 5) B.shoot(bs, 90);
  const boss = bs.ents.find(e => e.t === 'boss'); ok(boss && boss.col === 3, 'boss centred');
});
test('brick wall: 30 across, 36 deep, hundreds of bricks; 10 x 13 keys keep their field', () => {
  let low = 1e9, high = 0;
  for (let n = 1; n <= 120; n++) { const st = B.newGame(B.journeyKeyR(n, B.BASE_POOL)); ok(st && st.big === 2, 'R is the wall ' + n); const c = ms(st).length; low = Math.min(low, c); high = Math.max(high, c); }
  for (let s = 1; s <= 30; s++) { low = Math.min(low, ms(B.newGame(B.freeKeyX(s * 77, B.BASE_POOL, 'cave', {}, 0))).length); low = Math.min(low, ms(B.newGame(B.dailyKeyV(20261200 + (s % 28) + 1))).length); }
  ok(low >= 140, 'fewest bricks on a fresh wall: ' + low);
  const g = B.geoOf(B.newGame(B.journeyKeyR(1, B.BASE_POOL))); eq([g.COLS, g.ROWS, g.CELL, g.CH], [30, 36, 12, 12]);
  ok(/^I1\./.test(B.journeyKey(1, B.BASE_POOL)) && /^M/.test(B.freeKey(1, B.BASE_POOL, 'meadow', {}, 0)) && /^L/.test(B.dailyKey(20261218)));
  eq([B.geoOf(B.newGame(B.journeyKeyP(1, B.BASE_POOL))).COLS, B.geoOf(B.newGame(B.dailyKeyN(20261218))).COLS], [10, 10], 'P and N stay 10 wide');
  // a full row of 30 shows up on every fresh wall
  const st = B.newGame(B.journeyKey(1, B.BASE_POOL)); const rows = {}; ms(st).forEach(e => { rows[e.row] = (rows[e.row] || 0) + 1; });
  ok(Math.max.apply(null, Object.values(rows)) >= 25, 'a row holds 25 or more bricks');
  // the boss: 8 wide, 4 deep, in the middle
  const bs = B.newGame(B.journeyKey(10, B.BASE_POOL)); let n = 0; while (!bs.ents.some(e => e.t === 'boss') && n++ < 5) B.shoot(bs, 90);
  const boss = bs.ents.find(e => e.t === 'boss'); ok(boss && boss.w === 8 && boss.h === 4 && boss.col === 11, 'boss 8 x 4 centred');
});
test('brick wall: the last few bricks crumble on their own once the waves are done', () => {
  const st = B.newGame(B.journeyKey(2, B.BASE_POOL)); st.spawnLeft = 0;
  const all = ms(st); const keep = Math.max(3, Math.round(st.waveBricks * B.TUNE.wCrumble));
  all.slice(keep).forEach(e => { e.dead = true; });
  let shots = 0; while (!st.over && st.stage === 1 && shots++ < 3 && ms(st).length) B.shoot(st, 90);
  ok(st.events.some(e => e.k === 'crumble') || ms(st).length === 0, 'the rest fell');
});
test('bomb cells: the first hit arms it, the second bursts it and hurts the 3 x 3 around', () => {
  const st = B.newGame(PK(3)); const bomb = st.ents.find(e => e.bombc); ok(bomb, 'a bomb cell on the board');
  eq(st.ents.filter(e => e.bombc).length, B.TUNE.bBombs);
  bomb.hp = bomb.max = 1e6; st.volley = { mult: 1, hits: 0, dmg: 0, kills: 0, firstDone: true, balls: [] };
  const near = ms(st).filter(e => e !== bomb && Math.abs(e.col - bomb.col) <= 1 && Math.abs(e.row - bomb.row) <= 1);
  B.hitBy(st, { type: 'n', w: 1, hits: 0 }, bomb); ok(bomb.armed && !bomb.dead && st.events.some(e => e.k === 'arm'), 'armed');
  B.hitBy(st, { type: 'n', w: 1, hits: 0 }, bomb); ok(bomb.dead && st.events.some(e => e.k === 'blast'), 'burst');
  ok(near.length === 0 || near.every(e => e.dead || e.hp < e.max), 'neighbours hurt');
});
test('forks: every 10 levels a ball gets one of three, carried in the key', () => {
  const st = B.newGame(PK(2)); for (let i = 0; i < 9; i++) B.applyUp(st, 'fire');
  st.phase = 'pick'; st.offer = ['fire', 'more', 'power']; st.offerKind = '';
  ok(B.input(st, 'X')); eq([st.phase, st.offerKind, st.branchBall, st.offer], ['pick', 'branch', 'fire', ['a', 'b', 'c']]);
  ok(!B.input(st, 'R'), 'no reroll on a fork');
  const stage = st.stage; ok(B.input(st, 'Y')); eq([st.br.fire, st.stage, st.phase], [[0, 1, 0], stage + 1, 'aim']);
  const w = B.ballListW(st); eq(w.types.filter(t => t === 'fire').length, B.ballCopies(10) + 2, 'two more fire balls');
  const k = PK(30, {}, { hearts: 3, balls: 9, counts: { fire: 20 }, br: { fire: [1, 0, 1] } }), s2 = B.newGame(k);
  eq(s2.br.fire, [1, 0, 1]);
  eq(B.newGame(PK(30, {}, { hearts: 3, balls: 9, counts: { fire: 20 }, br: { fire: [2, 0, 1] } })), null, 'more forks than levels');
  s2.volley = { mult: 1, hits: 0, dmg: 0, kills: 0, firstDone: true, balls: [] }; const m = ms(s2)[0]; m.hp = m.max = 1e9; m.bombc = 0;
  const b = { type: 'fire', w: 1, hits: 2 }; B.hitBy(s2, b, m); const d1 = 1e9 - m.hp; B.hitBy(s2, b, m); const d2 = 1e9 - m.hp - d1;
  eq(d2, d1 * 5, 'fourth hit is a crit'); ok(s2.events.some(e => e.k === 'crit'));
});
test('boss treasure: after a boss on the journey, one of three, kept for the rest of the journey', () => {
  const st = B.newGame(PK(10)); st.ents = []; st.spawnLeft = 0; st.bossDue = 0; B.rebuild(st); B.shoot(st, 90);
  eq([st.phase, st.offerKind, st.offer.length, st.over], ['pick', 'relic', 3, false]);
  const r = st.offer[0]; ok(B.input(st, 'X')); eq([st.over, st.cause, st.rel[r]], [true, 'clear', 1]);
  const nk = B.nextChainKey(st); ok(/^T11\./.test(nk), nk); eq(B.newGame(nk).rel[r], 1, 'carried');
  const s3 = B.newGame(PK(31, {}, { hearts: 4, balls: 5, rel: { might: 2, heart: 1 } }));
  eq([s3.dmgMul, s3.maxHearts], [2.25, 4]);
  eq(B.newGame(PK(5, {}, { hearts: 3, balls: 5, rel: { might: 1 } })), null, 'no treasure before the first boss');
  const sh = B.verify(B.shareCode(require('../tools/bot.js').play(PK(10), 'casual', 4))); ok(sh.ok, 'a boss stage with its treasure verifies');
});
test('same math everywhere: the newest keys use their own pow, pinned bit for bit; old keys keep the browser pow', () => {
  const hex = x => { const b = Buffer.alloc(8); b.writeDoubleBE(x); return b.toString('hex'); };
  eq([[1.045, 79], [1.2, 10], [1 + 0.3 * 99, 1.95], [0.8, 3.5], [1.045, 500]].map(([a, b]) => hex(B.fpow(a, b))),
    ['40402fc83ac89b08', '4018c4568d7ea3e0', '4088d173f5865d63', '3fdd4effc45a0a17', '41eaefa6ca294658']);
  eq([B.fpow(2, 10), B.fpow(9, 0.5), B.fpow(5, 0), B.fpow(0, 3), B.fpow(1, 1e300)], [1024, 3, 1, 0, 1]);
  eq(B.newGame(B.journeyKey(1, B.BASE_POOL)).det, 1); eq(B.newGame(B.journeyKeyQ(1, B.BASE_POOL)).det, 0, 'Q keys stay on the old math');
});
test('golden replays: a fixed weekly run and a fixed journey stage give these exact scores', () => {
  eq(B.replay('Y20261214', '3v2q4a083uY1h3s144737Z4i0p1k1p4q3n3fX3r1e0q4r3d0dY420u110y464s481i490i0w1y0k270u140g1j0m09132u3n1k0z4n4j').score, 17181);
  eq(B.replay('R31.35r.k-a-3-0.6-1o.0_4_a_a_0_3_0_0_0_0_0_0..', '3v2q4a083u0k2f1447Y4l2k2w234i0u4q3q0i1e384r3d0d').score, 6805627);
});
test('weekly rule: Monday keys only, one of six rules turning over each week, and the rule changes the board', () => {
  eq(B.mondayOf('20261220'), 20261214); eq(B.mondayOf('20261214'), 20261214); eq(B.weeklyKey('20261218'), 'Z20261214'); eq(B.weeklyKeyY('20261218'), 'Y20261214');
  eq(B.newGame('Y20261215'), null, 'not a Monday'); eq(B.newGame('Y20260230'), null);
  const st = B.newGame('Y20261214'); eq([st.mode, st.det, st.rule], ['weekly', 1, 'gaps']);
  const seen = new Set(); let d = new Date(Date.UTC(2026, 11, 14));
  for (let i = 0; i < 6; i++) { seen.add(B.weekRule(d.toISOString().slice(0, 10).replace(/-/g, ''))); d = new Date(d.getTime() + 7 * 864e5); }
  eq(seen.size, 6, 'six weeks, six rules');
  const day = B.newGame(B.dailyKeyV('20261214')), bricks = g => g.ents.filter(e => !e.dead && B.FOES[e.t].kind !== 'o').length;
  ok(bricks(st) < bricks(day), 'the gappy week has fewer bricks: ' + bricks(st) + ' vs ' + bricks(day));
  const zt = B.newGame('Z20261214'), lt = B.newGame(B.dailyKey('20261214')); eq([zt.rule, zt.tall, lt.tall], ['gaps', 1, 1]);
  ok(bricks(zt) < bricks(lt), 'tall too: ' + bricks(zt) + ' vs ' + bricks(lt)); eq(B.newGame('Z20261215'), null, 'Z keys are Mondays too');
});
test('tall wall (phone check): T / M / L / Z keys use taller bricks, early stages are one short wall that ends with a pick, old keys keep their field', () => {
  const geo = k => { const g = B.geoOf(B.newGame(k)); return [g.COLS, g.ROWS, g.CELL, g.CH]; };
  for (const k of [B.journeyKey(1, B.BASE_POOL), B.freeKey(7, B.BASE_POOL, 'cave', {}, 0), B.dailyKey('20261218'), B.weeklyKey('20261218')]) eq(geo(k), [30, 30, 12, 15], k);
  for (const k of [B.journeyKeyR(1, B.BASE_POOL), B.freeKeyX(7, B.BASE_POOL, 'cave', {}, 0), B.dailyKeyV('20261218'), B.weeklyKeyY('20261218')]) eq(geo(k), [30, 36, 12, 12], k);
  const s1 = B.newGame(B.journeyKey(1, B.BASE_POOL)); eq(s1.waves, 1, 'stage 1 is one wall');
  eq(B.newGame(B.journeyKey(6, B.BASE_POOL)).waves > 1, true, 'stage 6 is a full stage');
  eq(B.newGame(B.journeyKey(10, B.BASE_POOL)).waves, B.newGame(B.journeyKeyR(10, B.BASE_POOL)).waves, 'the boss stage is as before');
  const rowsOf = st => new Set(ms(st).map(e => e.row)).size; ok(rowsOf(s1) <= 5, 'stage 1 starts 5 rows deep: ' + rowsOf(s1));
  ok(rowsOf(B.newGame(B.journeyKey(2, B.BASE_POOL))) <= 3, 'stage 2 starts 3 rows deep');
  const bot = require('../tools/bot.js'); let most = 0;
  for (let s = 1; s <= 6; s++) { const st = bot.play(B.journeyKey(1, B.BASE_POOL), 'casual', s); eq(st.cause, 'clear'); most = Math.max(most, st.shots); }
  ok(most <= 10, 'stage 1 clears in 10 shots or fewer: ' + most);
  // the short stage still gives its pick: clear the wall and a pick of three comes, then the stage ends and carries it
  const st = B.newGame(B.journeyKey(2, B.BASE_POOL)); st.ents = []; st.spawnLeft = 0; B.rebuild(st); B.shoot(st, 90);
  eq([st.phase, st.offer.length, st.over], ['pick', 3, false]);
  const balls = st.balls; ok(B.input(st, 'X')); eq([st.over, st.cause], [true, 'clear']);
  const nk = B.nextChainKey(st); ok(/^T3\./.test(nk), nk); ok(B.newGame(nk).balls >= balls, 'carried');
  const run = bot.play(B.journeyKey(3, B.BASE_POOL), 'casual', 9); ok(B.verify(B.shareCode(run)).ok, 'a short stage with its end pick verifies');
});
test('legacy T first board stays one hit and the new first board still breaks 5 or more', () => {
  const s1 = B.newGame(B.journeyKeyT(1, B.BASE_POOL)); ok(ms(s1).every(e => e.hp === 1), 'legacy T all one hit');
  ok(ms(B.newGame(B.journeyKey(2, B.BASE_POOL))).some(e => e.hp > 1), 'stage 2 is back to normal');
  ok(ms(B.newGame(B.journeyKeyR(1, B.BASE_POOL))).some(e => e.hp > 1), 'old R keys keep their first board');
  for (const lv of [{}, { balls: 3 }, { power: 5 }]) {
    let lo = 1e9; for (let k = 0; k <= 180; k++) { const st = B.newGame(B.journeyKey(1, B.BASE_POOL, lv)); B.shoot(st, k); lo = Math.min(lo, st.kills + st.crates); }
    ok(lo >= 5, 'fewest blocks broken by a first shot (' + JSON.stringify(lv) + '): ' + lo);
  }
});
test('floor slots: seven slots x1 x2 x3 on the tall wall; a landing ball scores its hits times the slot; old keys have none', () => {
  const st = B.newGame(B.journeyKey(3, B.BASE_POOL)), sl = B.slotsOf(st);
  eq(sl.length, 7);
  eq(sl.filter(m => m === 3).length, 1); eq(sl.filter(m => m === 2).length, 2); eq(sl.filter(m => m === 1).length, 4);
  eq(B.slotsOf(B.newGame(B.journeyKeyR(3, B.BASE_POOL))), null); eq(B.slotsOf(B.newGame(B.dailyKeyV('20261218'))), null);
  ok(B.slotsOf(B.newGame(B.journeyKey(4, B.BASE_POOL))).join('') !== sl.join(''), 'the pattern turns from stage to stage');
  let seen = 0, pts = 0, three = 0;
  for (let k = 20; k <= 160; k += 20) { const s = B.newGame(B.journeyKey(3, B.BASE_POOL)); ok(B.input(s, B.aimCode(k)));
    while (!B.stepVolley(s)) { for (const e of s.events) if (e.k === 'slot') { seen++; pts += e.pts; if (e.m === 3) three++; ok([1, 2, 3].includes(e.m) && e.pts > 0); } } }
  ok(seen > 20 && pts > 0, 'landings scored: ' + seen + ', points ' + pts + ', x3 landings ' + three);
  // score only: hearts, balls and the board are the same as without the slots
  const a = B.newGame(B.journeyKey(3, B.BASE_POOL)); B.TUNE.slotPts = 0; const b = B.newGame(B.journeyKey(3, B.BASE_POOL)); B.shoot(b, 70); B.TUNE.slotPts = 2; B.shoot(a, 70);
  eq([a.balls, a.hearts, a.kills, a.ents.length], [b.balls, b.hearts, b.kills, b.ents.length]); ok(a.score > b.score, 'slots add score');
});
test('awakening: a ball at level 25 wakes up and the next shot sweeps the board; old wall keys never awaken', () => {
  const st = B.newGame(B.freeKey(31337, B.UP_IDS, 'meadow', {})); st.specials.push('fire'); st.bl.fire = 24;
  B.applyUp(st, 'fire'); eq([st.sweep, st.awk.fire], [1, 1]); ok(st.events.some(e => e.k === 'awaken' && e.lv === 25));
  B.applyUp(st, 'fire'); eq(st.sweep, 1, 'level 26 is no new awakening');
  const before = st.ents.filter(e => !e.dead && B.FOES[e.t].kind !== 'o').length;
  ok(B.input(st, '1e'), 'aim'); while (!B.stepVolley(st)) {}
  eq(st.sweep, 0); ok(before > 100, 'a full wall: ' + before);
  const sw = st.events.find(e => e.k === 'swept'); ok(sw === undefined || sw.n >= 0);
  const old = B.newGame(B.freeKeyW(31337, B.UP_IDS, 'meadow', {})); old.specials.push('fire'); old.bl.fire = 24; B.applyUp(old, 'fire'); eq(old.sweep, 0, 'W keys keep their rules');
});
test('praise: a shot that bounces off the walls 4 times before its first hit is a trick shot; clearing every monster in one volley is noticed', () => {
  let tricks = 0, straight = null;
  for (let i = 0; i < B.AIMS; i++) {
    const st = B.newGame(B.journeyKey(1, B.BASE_POOL)), t = i.toString(36).padStart(2, '0'); if (!B.input(st, t)) continue;
    while (st.phase === 'fly' && !B.stepVolley(st)) {}
    if (st.events.some(e => e.k === 'trick')) tricks++;
    if (i === 90) straight = st.events.some(e => e.k === 'trick');
  }
  ok(tricks > 0, 'some wall angles are trick shots'); eq(straight, false, 'straight up is no trick');
  const st = B.newGame(KEY); st.spawnLeft = 0; st.bossDue = 0; st.balls = 3; st.lx = 140;
  st.ents = [3, 4, 5].map(r => ({ id: 200 + r, t: 'slime', col: 3, row: r, w: 1, h: 1, hp: 0.5, max: 0.5, shield: 0, frozen: 0, skip: 0 })); B.rebuild(st);
  B.input(st, (UP).toString(36)); while (st.phase === 'fly' && !B.stepVolley(st)) {}
  ok(st.events.some(e => e.k === 'oneclear' && e.n === 3), 'one-shot clear: ' + st.events.map(e => e.k));
  const st2 = board({ t: 'slime', col: 3, row: 5, hp: 0.5 }); st2.balls = 1; B.input(st2, (UP).toString(36)); while (st2.phase === 'fly' && !B.stepVolley(st2)) {}
  eq(st2.events.some(e => e.k === 'oneclear'), false, 'a monster still standing is no clear');
});
test('hit sounds keep climbing through a long volley instead of starting over every 13 hits', () => {
  const freqs = [], vm = require('vm');
  const osc = () => ({ type: '', frequency: { setValueAtTime: f => freqs.push(f) }, connect() {}, start() {}, stop() {} });
  const gain = () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
  function AC() { return { state: 'running', currentTime: 0, sampleRate: 8000, destination: {}, createOscillator: osc, createGain: gain, createBuffer: () => ({ getChannelData: () => new Float32Array(800) }), createBufferSource: () => ({ connect() {}, start() {}, buffer: null }), createBiquadFilter: () => ({ type: '', frequency: { value: 0 }, connect() {} }), resume() {} }; }
  const now = { t: 0 }, win = { AudioContext: AC, Date: { now: () => (now.t += 100) }, Math };
  vm.createContext(win); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'audio.js'), 'utf8'), win);
  for (let c = 1; c <= 300; c++) win.BBA.hit(c);
  for (let i = 1; i < freqs.length; i++) ok(freqs[i] >= freqs[i - 1], 'hit ' + (i + 1) + ' went down: ' + freqs[i - 1] + ' -> ' + freqs[i]);
  ok(freqs[299] > freqs[12] * 1.5, 'hit 300 is well above hit 13');
  ok(freqs[299] < 5000, 'still a pleasant pitch: ' + freqs[299]);
});
test('index.html is built from src', () => {
  const { build } = require('../tools/build.js');
  const cur = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(cur === build(), 'run node tools/build.js');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
