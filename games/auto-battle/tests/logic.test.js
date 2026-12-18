// Rule and save tests for 모닥불 지킴이. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const T = require('../src/engine.js'), S = require('../src/save.js'), B = require('../tools/bot.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
function runTo(st, cond, limit) { let g = 0; while (!st.over && !cond(st) && g++ < (limit || 200000)) { if (st.phase === 'offer') T.pick(st, 0); else T.step(st); } return st; }

test('run keys parse, round-trip and refuse bad input', () => {
  const k = T.freeKey(42, 3, 2, 'm', { h: 2, d: 1 });
  eq(k, 'F42.s3h2.m.h2d1');
  const p = T.parseKey(k); eq([p.mode, p.stage, p.heat, p.hero, p.camp], ['free', 3, 2, 'm', { h: 2, d: 1 }]);
  eq(T.freeKey(1, 1, 0, 'k', {}), 'F1.s1h0.k.-');
  ok(!T.parseKey('F1.s41h0.k.-'), 'stage 41'); ok(!T.parseKey('F1.s0h0.k.-'), 'stage 0'); ok(!T.parseKey('F1.s07h0.k.-'), 'stage 07');
  const p40 = T.parseKey('F1.s40h0.k.-'); eq([p40.ch, p40.plan.idx, p40.plan.boss], [5, 8, true]); ok(!T.parseKey('F1.s1h6.k.-'), 'heat 6'); ok(!T.parseKey('F1.s1h0.z.-'), 'hero z');
  ok(!T.parseKey('F1.s1h0.k.h9'), 'camp over max'); ok(!T.parseKey('F1.s1h0.k.h1h1'), 'camp twice'); ok(!T.parseKey('F1.s1h0.k.q1'), 'unknown camp');
  ok(T.parseKey('D20261218')); ok(!T.parseKey('D20261332')); ok(!T.parseKey('D20250229'));
});
test('the daily run is the same for everyone and ignores camp upgrades', () => {
  const a = T.parseKey('D20261218'), b = T.parseKey('D20261218');
  eq(a, b); eq(a.camp, {}); ok(a.ch >= 1 && a.ch <= 5); eq([a.plan.waves, a.plan.boss], [5, true]);
  const days = new Set(); for (let i = 1; i <= 10; i++) days.add(T.parseKey('D202612' + String(i).padStart(2, '0')).ch);
  ok(days.size === 5, 'all five chapters come up across ten days');
});
test('the simulation uses no platform-dependent math', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/Math\.(sin|cos|tan|atan2?|pow|exp|log|random|hypot|cbrt)\b/.test(src), 'found a Math call that can differ between browsers');
  for (let i = 0; i < T.AN; i += 17) ok(Math.abs(T.COS[i] ** 2 + T.SIN[i] ** 2 - 1) < 1e-12);
  ok(Math.abs(T.COS[64]) < 1e-9 && Math.abs(T.SIN[64] - 1) < 1e-9, 'quarter turn');
});
test('same key and same inputs give the same run; replay from the log matches', () => {
  const a = B.play('F2024.s2h0.l.-', {}), b = B.play('F2024.s2h0.l.-', {});
  eq([a.score, a.kills, a.t, a.waveClear], [b.score, b.kills, b.t, b.waveClear]);
  const r = T.replay(a.key, a.log); ok(!r.bad && r.st.over); eq([r.st.score, r.st.t, r.st.kills], [a.score, a.t, a.kills]);
});
test('a fresh keeper starts with the hero weapon; later stages start with prep picks', () => {
  const s1 = T.newRun('F1.s1h0.k.-'); eq(s1.skills, { bolt: 1 }); eq(s1.phase, 'rest');
  const s9 = T.newRun('F1.s9h0.t.-'); eq(s9.skills, { thorn: 1 }); eq(s9.phase, 'offer'); eq(s9.pendPicks, 3);
  eq(T.newRun('F1.s3h0.k.-').pendPicks, 2); eq(T.newRun('F1.s16h0.k.-').pendPicks, 10); eq(T.newRun('F1.s40h0.k.-').pendPicks, 19);
  const sc = T.newRun('F1.s1h0.k.s1'); eq(sc.phase, 'offer'); eq(sc.pendPicks, 1);
  eq(T.newRun('F1.s1h0.k.h3').maxHp, 140); eq(T.newRun('F1.s1h0.k.r2').rerolls, 3);
});
test('stages are short: 3 or 4 waves, a strong foe on wave 3 of stages x-4 and x-7, the chapter boss on the last wave of x-8', () => {
  eq([1, 2, 3, 4, 7, 8, 9, 40].map(n => T.stageInfo(n).waves), [3, 3, 4, 4, 4, 4, 3, 4]);
  eq(T.NSTAGES, 40); eq(T.stageName(13), '2-5');
  const runIt = (k, check) => { const st = T.newRun(k); st.noEv = true; T.setAuto(st, true); st.revives = 99; let g = 0;
    while (!st.over && g++ < 200000) { if (st.phase === 'offer') { check(st, 'offer'); T.pick(st, 0); continue; } T.step(st); check(st, 'step'); } return st; };
  let elite = 0, relic = 0;
  const a = runIt('F55.s4h0.k.h5d5', (st, w) => { if (w === 'offer' && st.offer.kind === 'relic') relic++; if (st.enemies.some(e => e.elite)) { elite++; eq(st.wave, 3); } if (st.boss) throw new Error('no boss on 1-4'); });
  ok(elite && relic, [elite, relic].join()); ok(a.won); eq(a.waveClear, 4);
  let boss = 0;
  const b = runIt('F56.s8h0.k.h5d5', st => { if (st.boss) { boss++; eq(st.wave, 4); } if (st.enemies.some(e => e.elite)) throw new Error('no strong foe on 1-8'); });
  ok(boss && b.won, 'chapter boss'); eq(b.waveClear, 4);
  const c = runIt('F57.s1h0.k.-', () => {}); ok(c.won); eq(c.waveClear, 3);
});
test('picks raise levels, respect 4 attack and 4 helper slots, and offers fill up when nothing is left', () => {
  const st = T.newRun('F3.s1h0.k.-');
  ['orbit', 'nova', 'chain'].forEach(id => { st.skills[id] = 1; st.order.push(id); });
  st.pendPicks = 1; st.phase = 'offer'; st.offer = null;
  for (let i = 0; i < 200; i++) { const ch = st.ro && T.SK_IDS; void ch; }
  // roll many offers: no fifth weapon may appear
  for (let i = 0; i < 60; i++) {
    const s = T.newRun('F' + i + '.s1h0.k.-'); ['orbit', 'nova', 'chain'].forEach(id => { s.skills[id] = 1; s.order.push(id); });
    s.pendPicks = 1; s.phase = 'rest'; s.wave = 1;
    // force an offer the same way the engine does
    s.phase = 'offer'; s.offer = { kind: 'skill', ch: [], left: 0 };
    T.reroll(s);
    s.offer.ch.forEach(id => ok(!(T.SK[id] && T.SK[id].kind === 'w' && !s.skills[id]), 'offered a fifth weapon: ' + id));
  }
  const full = T.newRun('F9.s1h0.k.-'); T.SK_IDS.forEach(id => { if (!full.skills[id]) full.order.push(id); full.skills[id] = 5; });
  full.phase = 'offer'; full.offer = { kind: 'skill', ch: [], left: 0 }; full.rerolls = 1; T.reroll(full);
  eq(full.offer.ch.sort(), ['coins', 'heal', 'heal'].sort());
});
test('combos switch on when both skills reach Lv 2, and the hint says so first', () => {
  const st = T.newRun('F4.s1h0.k.-'); st.pendPicks = 3;
  st.phase = 'offer'; st.offer = { kind: 'skill', ch: ['might', 'bolt', 'heal'], left: 2 };
  eq(T.synHint(st, 'might')[0], { id: 'pierce', name: '꿰뚫는 빛', done: false, with: '빛 화살' });
  T.pick(st, 0); // might 1
  st.offer = { kind: 'skill', ch: ['bolt', 'might', 'heal'], left: 1 };
  ok(!T.synHint(st, 'bolt')[0].done, 'might is only Lv 1');
  T.pick(st, 0); // bolt 2
  st.offer = { kind: 'skill', ch: ['might', 'heal', 'coins'], left: 0 };
  ok(T.synHint(st, 'might')[0].done, 'might 2 would finish the combo');
  T.pick(st, 0); ok(st.syn.pierce, 'combo on');
  const ins = T.newRun('F4.s1h0.k.-'); const r0 = ins.rerolls; ins.phase = 'offer'; ins.pendPicks = 4;
  [['wisdom'], ['wisdom'], ['haste'], ['haste']].forEach(c => { ins.offer = { kind: 'skill', ch: c, left: 1 }; T.pick(ins, 0); });
  eq(ins.rerolls, r0 + 2, 'insight gives 2 rerolls');
});
test('rerolls are limited and logged', () => {
  const st = T.newRun('F1.s2h0.k.-'); eq(st.phase, 'offer'); eq(st.rerolls, 1);
  ok(T.reroll(st)); ok(!T.reroll(st), 'no rerolls left'); eq(st.log, ['r']);
});
test('the fire burst needs a full charge, hits all around the fire after a short wait, and replays from the log', () => {
  const st = T.newRun('F8.s1h0.k.-'); st.noEv = true;
  runTo(st, s => s.phase === 'fight' && s.enemies.length >= 3);
  runTo(st, s => s.flareCd === 0 && s.enemies.length >= 2);
  ok(T.flare(st)); ok(!T.flare(st), 'second burst must wait'); ok(st.flareCd > 0);
  ok(!T.input(st, 'f' + (st.t - 5)), 'a burst logged for another tick is refused'); ok(!T.input(st, 'f' + st.t + ':10:10'), 'a burst takes no spot');
  for (let i = 0; i < 13; i++) T.step(st);
  const r = T.replay(st.key, st.log, st.t); eq([r.st.t, r.st.kills, r.st.score, r.st.flareCd], [st.t, st.kills, st.score, st.flareCd]);
  const s2 = T.newRun('F8.s1h0.k.-'); s2.noEv = true; runTo(s2, s => s.flareCd === 0 && s.enemies.length >= 2);
  const e = s2.enemies.find(x => x.hp > 0 && !x.boss); e.x = T.FIREX + 50; e.y = T.FIREY; e.frz = 9999; e.hp = e.max = 1e6;
  const far = s2.enemies.find(x => x.hp > 0 && x !== e); if (far) { far.x = 10; far.y = 10; far.frz = 9999; far.hp = far.max = 1e6; }
  T.flare(s2); for (let i = 0; i < 10; i++) T.step(s2);
  ok(e.hp < 1e6, 'a foe beside the fire was hit'); ok(!far || far.hp === 1e6, 'a foe at the edge was not');
});
test('a log feeds the fire a quarter of its strength, then needs a long wait; auto adds one when the fire runs low', () => {
  const st = T.newRun('F9.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight' && s.logCd === 0);
  st.hp = st.maxHp; ok(!T.addLog(st), 'not while the fire is full');
  st.hp = st.maxHp * 0.4; ok(T.addLog(st)); ok(Math.abs(st.hp - st.maxHp * 0.65) < 1e-9, 'fed ' + st.hp); eq(st.logCd, T.LOGCD); ok(!T.addLog(st), 'needs to dry first');
  const s2 = T.newRun('F9.s1h0.k.-'); s2.noEv = true; T.setAuto(s2, true); runTo(s2, s => s.phase === 'fight' && s.logCd === 0);
  s2.hp = s2.maxHp * 0.3; ok(!T.addLog(s2), 'the button is off while auto is on'); T.step(s2); ok(s2.hp > s2.maxHp * 0.5, 'auto fed the fire');
});
test('one tap sends the keeper there at a steady pace; left far from the fire it walks back by itself', () => {
  const st = T.newRun('F21.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.frz = 9999; }); st.spawnQ = [];
  const x0 = st.px, y0 = st.py;
  ok(T.go(st, x0 + 150, y0)); ok(!T.input(st, 'g' + st.t + ':999:10'), 'outside the field is refused'); ok(!T.input(st, 'g' + st.t), 'a tap needs a spot');
  for (let i = 0; i < 10; i++) T.step(st);
  ok(Math.abs(st.px - x0 - 10 * T.HSPD) < 1e-9 && Math.abs(st.py - y0) < 1e-9, 'walked right ' + (st.px - x0));
  ok(st.log.some(x => /^g\d+:\d+:\d+$/.test(x)));
  T.go(st, 5, 5); for (let i = 0; i < 400 && st.tx >= 0; i++) T.step(st);
  ok(st.px >= 12 && st.py >= 18, 'stays inside the field');
  for (let i = 0; i < 400; i++) T.step(st);
  ok(Math.hypot(st.px - T.HX, st.py - T.HY) < 1, 'back by the fire, no tap needed');
  const r = T.replay(st.key, st.log, st.t); eq([r.st.px, r.st.py], [st.px, st.py]);
});
test('resuming mid-wave rebuilds exactly the same field', () => {
  const st = T.newRun('F31.s2h0.s.-'); st.noEv = true; T.setAuto(st, true);
  runTo(st, s => s.wave === 3 && s.phase === 'fight' && s.waveT === 200);
  const r = T.replay(st.key, st.log.join(','), st.t);
  eq(JSON.stringify(r.st.enemies.map(e => [e.id, e.x, e.y, e.hp])), JSON.stringify(st.enemies.map(e => [e.id, e.x, e.y, e.hp])));
  eq([r.st.hp, r.st.xp, r.st.gold, r.st.flareCd], [st.hp, st.xp, st.gold, st.flareCd]);
});
function biteNow(st) { st.px = st.opx = 30; st.py = st.opy = 600; st.tx = -1; st.back = 0; const e = st.enemies.find(x => x.hp > 0 && !x.boss); e.x = T.FIREX + T.FIRER + e.r - 3; e.y = T.FIREY; e.atk = 0; e.wind = 0; e.frz = 0; e.dmg = 50; e.hp = e.max = 1e6; return e; }
test('the fire going out once flares it back to half with foes pushed back; going out again ends the run', () => {
  const st = T.newRun('F6.s1h0.k.-'); st.noEv = true;
  runTo(st, s => s.phase === 'fight' && s.enemies.length > 0);
  st.hp = 1; st.inv = 0; biteNow(st); runTo(st, s => s.revives === 0, 40);
  eq(st.revives, 0); ok(st.hp === st.maxHp * 0.5, 'half health'); ok(st.inv > 0);
  ok(st.enemies.every(e => e.boss || Math.hypot(e.x - T.FIREX, e.y - T.FIREY) >= 140), 'pushed back');
  st.inv = 0; st.hp = 1; biteNow(st); runTo(st, s => s.over, 60); ok(st.over && !st.won);
});
test('bites go for the fire: a foe swells first, one bite never takes more than a quarter, and the keeper is a wall', () => {
  const st = T.newRun('F23.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight' && s.enemies.length > 0);
  st.enemies.slice(1).forEach(e => { e.x = 5; e.y = 5; e.frz = 9999; }); st.spawnQ = [];
  const e = biteNow(st); e.dmg = 999;
  T.step(st); ok(e.wind > 0, 'winding up'); eq(st.hurt, 0, 'no harm before the swell ends');
  for (let i = 0; i < 20; i++) T.step(st);
  ok(st.hurt > 0, 'the fire was bitten'); ok(st.hurt <= st.maxHp * 0.25 + 1e-9, 'one bite never takes more than a quarter: ' + st.hurt);
  const s2 = T.newRun('F23.s1h0.k.-'); s2.noEv = true; runTo(s2, s => s.phase === 'fight' && s.enemies.length > 0);
  s2.enemies.slice(1).forEach(x => { x.x = 5; x.y = 5; x.frz = 9999; }); s2.spawnQ = [];
  const f = s2.enemies[0]; f.hp = f.max = 1e6; f.x = T.FIREX + 140; f.y = T.FIREY; f.frz = 0;
  s2.px = s2.opx = T.FIREX + 70; s2.py = s2.opy = T.FIREY; s2.tx = -1; s2.back = -9999;
  let closest = 1e9; for (let i = 0; i < 40; i++) { T.step(s2); closest = Math.min(closest, Math.hypot(f.x - s2.px, f.y - s2.py)); }
  ok(closest >= f.r + T.KEEPR - 0.5, 'walked through the keeper: ' + closest.toFixed(1));
});
test('marked attacks come with a gold shield spot; the keeper on it blocks the hit, missing it costs the fire a little', () => {
  const st = T.newRun('F24.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.x = 5; e.y = 5; e.frz = 9999; e.hp = e.max = 1e6; }); st.spawnQ = [{ at: 1e9, t: 'rat', x: 5, y: 5 }];
  const spot = { x: T.FIREX + 24, y: T.FIREY - 10 };
  st.warns.push({ k: 'circle', x: spot.x, y: spot.y, r: 34, T: 40, t: 0, fn: 'ice', dmg: 20, c: 'ice', bx: spot.x, by: spot.y, br: T.BLOCKR });
  ok(T.go(st, spot.x, spot.y)); for (let i = 0; i < 45; i++) T.step(st);
  eq([st.blocks, st.hurt], [1, 0]);
  st.warns.push({ k: 'circle', x: spot.x, y: spot.y, r: 34, T: 20, t: 0, fn: 'ice', dmg: 20, c: 'ice', bx: spot.x, by: spot.y, br: T.BLOCKR });
  T.go(st, 30, 600); for (let i = 0; i < 25; i++) T.step(st);
  eq(st.blocks, 1); ok(st.hurt > 0 && st.hurt <= st.maxHp * 0.25, 'missed: ' + st.hurt);
  const sh = B.play('F25.s20h0.k.h5d5x5', { sharp: true }); ok(sh.blocks >= 3, 'a sharp player blocks on a chapter 3 stage: ' + sh.blocks);
});
test('charges, slams, leaps and ice are marked on the ground before they land', () => {
  const seen = { line: 0, circle: 0, ice: 0 }, keys = ['F31.s10h0.k.h5d5', 'F32.s20h0.k.h5d5', 'F33.s32h0.k.h5d5x5', 'F34.s8h0.k.h5d5'];
  keys.forEach(k => {
    const st = T.newRun(k); st.noEv = true; T.setAuto(st, true); st.revives = 99; let g = 0;
    while (!st.over && g++ < 60000) { if (st.phase === 'offer') { T.pick(st, 0); continue; } T.step(st); st.warns.forEach(w => { if (w.k === 'line') seen.line++; if (w.k === 'circle') seen.circle++; if (w.fn === 'ice') seen.ice++; if ((w.k === 'line' || w.k === 'circle') && w.bx == null) seen.noSpot = (seen.noSpot || 0) + 1; }); }
  });
  ok(seen.line && seen.circle && seen.ice && !seen.noSpot, JSON.stringify(seen));
});
test('nothing ever appears close to the fire', () => {
  const st = T.newRun('F41.s2h0.k.-'); st.noEv = true; T.setAuto(st, true); let g = 0, close = 0;
  while (!st.over && st.wave < 4 && g++ < 30000) {
    if (st.phase === 'offer') { T.pick(st, 0); continue; }
    const n0 = st.nextId; T.step(st);
    st.enemies.forEach(e => { if (e.id >= n0 && !e.boss && e.age <= 1 && Math.hypot(e.x - T.FIREX, e.y - T.FIREY) < 150) close++; });
  }
  eq(close, 0);
});
test('loot near the fire flies in by itself; far loot waits for a tap; hearts feed the fire; the strong foe leaves a chest', () => {
  const st = T.newRun('F51.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.x = 5; e.y = 700; e.frz = 9999; e.hp = e.max = 1e6; }); st.spawnQ = [{ at: 1e9, t: 'rat', x: 5, y: 5 }];
  const g0 = st.gold; st.drops.push({ k: 'coin', x: T.FIREX + 60, y: T.FIREY - 30, ox: 0, oy: 0, v: 1, age: 20 });
  for (let i = 0; i < 40; i++) T.step(st); ok(st.gold > g0, 'near the fire it came by itself');
  const far = { k: 'coin', x: 30, y: 40, ox: 0, oy: 0, v: 1, age: 20 }; st.drops.push(far);
  for (let i = 0; i < 60; i++) T.step(st); ok(st.drops.includes(far), 'far loot waits');
  const g1 = st.gold; T.go(st, 30, 40); for (let i = 0; i < 160; i++) T.step(st); ok(st.gold > g1 && !st.drops.includes(far), 'one tap fetched it');
  st.hp = st.maxHp / 2; st.drops.push({ k: 'heart', x: st.px, y: st.py + 5, ox: 0, oy: 0, v: 1, age: 20 }); const h0 = st.hp; T.step(st); T.step(st);
  ok(st.hp > h0 + st.maxHp * 0.07, 'a heart feeds the fire');
  const st2 = T.newRun('F52.s4h0.k.h5d5'); st2.noEv = true; T.setAuto(st2, true);
  runTo(st2, s => s.wave === 3 && s.drops.some(d => d.k === 'chest'));
  ok(st2.drops.some(d => d.k === 'chest'), 'chest on the ground'); eq(st2.pendRelic, 0);
  runTo(st2, s => s.phase === 'offer'); eq(st2.offer.kind, 'relic');
});
test('the fire gets no free warmth: only logs, hearts and skills feed it', () => {
  const st = T.newRun('F61.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.frz = 9999; e.x = 5; e.y = 5; }); st.spawnQ = [{ at: 1e9, t: 'rat', x: 5, y: 5 }];
  st.hp = 50; for (let i = 0; i < 60; i++) T.step(st); eq(st.hp, 50);
});
test('giving up ends the run and still verifies', () => {
  const st = T.newRun('F12.s1h0.k.-'); st.noEv = true; runTo(st, s => s.wave === 2);
  T.quit(st); ok(st.over && st.quit);
  ok(T.verify(T.shareCode(st)).ok);
});
test('shooters and bosses step in over time, so a short-range build always finishes', () => {
  const st = B.play('F77.s24h0.l.h5d5', {}); ok(st.t < 30 * 60 * 6, 'run took ' + (st.t / 1800).toFixed(1) + ' min');
});
test('share codes verify; a changed score does not', () => {
  const st = B.play('F5.s1h0.k.-', {}), code = T.shareCode(st), v = T.verify(code);
  ok(v.ok); eq(v.score, st.score); eq(v.wave, st.waveClear);
  ok(/^EK3-/.test(code));
  const d = T.decode(code), bad = 'EK3-' + Buffer.from([d.key, d.score + 10, d.wave, d.log].join('|')).toString('base64url');
  eq(T.verify(bad).why, 'mismatch'); eq(T.verify('nope').why, 'code'); eq(T.verify('EK3-@@').why, 'code');
});
test('codes made with the shipped rules still verify; codes from earlier rules say so', () => {
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'ek3-codes.json'), 'utf8'));
  eq(fx.ruleset, T.RULESET);
  fx.codes.forEach(c => { const v = T.verify(c.code); ok(v.ok, c.key + ' no longer verifies (' + v.why + ')'); eq(v.score, c.score); });
  ok(fx.codes.some(c => /g\d+:/.test(T.decode(c.code).log)), 'a fixture with field taps');
  ok(fx.codes.some(c => /(^|,)l\d+/.test(T.decode(c.code).log)), 'a fixture with a log');
  ['ek1-codes.json', 'ek2-codes.json'].forEach(f => { const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8')); old.codes.forEach(c => eq(T.verify(c.code).why, 'old')); });
});
test('save: garbage, old and newer data all load safely', () => {
  const d0 = S.migrate('not json'); eq(d0.schema, S.SCHEMA); eq(d0.gold, 0); eq(d0.hero, 'k');
  const d1 = S.migrate({ schema: 2, gold: 55.7, camp: { h: 9, zz: 2 }, hero: 's', stage: 20, cleared: 3, stars: { 1: 3, 2: 9, 3: 0, 77: 2 }, future: { x: 1 }, run: { key: 'bad', log: '', t: 0 } });
  eq(d1.gold, 55); eq(d1.camp.h, 5); eq(d1.hero, 'k', 'locked hero falls back'); eq(d1.stage, 1, 'locked stage falls back'); eq(d1.future, { x: 1 }, 'unknown fields kept'); eq(d1.run, null);
  eq(d1.stars, { 1: 3, 2: 3 }, 'stars are 1 to 3 on real stages');
  const d2 = S.migrate({ schema: 2, run: { key: 'F1.s1h0.k.-', log: 'p0', t: 40 } }); eq(d2.run.t, 40);
});
test('a save from the five-field version becomes chapters: a kept field counts as its whole chapter', () => {
  const old = { schema: 1, gold: 300, cleared: 2, heat: { 1: 2 }, best: { 1: { score: 9000, wave: 10, heat: 0, hero: 'k' } }, hero: 'm', stage: 3, run: { key: 'F1.s2h0.k.-', log: '', t: 5 } };
  const d = S.migrate(old);
  eq(d.schema, 2); eq(d.cleared, 16); eq(d.stage, 17); eq(d.gold, 300); eq(d.hero, 'm');
  eq(Object.keys(d.stars).length, 16); eq(d.stars[16], 1); eq(d.best, {}); eq(d.best1[1].score, 9000, 'old records kept'); eq(d.heat1, { 1: 2 }); eq(d.run, null);
  ok(S.heroOpen(d, 'l') && !S.heroOpen(d, 's'));
});
test('keeping a stage opens the next one; stars only go up and pay a little gold; a chapter boss opens a hero', () => {
  const d = S.defaults();
  const sum = { mode: 'free', key: 'F1.s1h0.k.-', stage: 1, heat: 0, hero: 'k', won: true, stars: 2, wave: 3, score: 3000, kills: 60, gold: 20, secs: 70, picks: ['bolt', 'might', 'R:star'], syn: ['pierce'], seen: ['f:rat'] };
  let out = S.recordRun(d, sum, {});
  eq(out.newClear, 1); eq(out.newStars, 2); eq(out.starGold, 12); eq(d.gold, 32); ok(S.stageOpen(d, 2)); ok(!S.stageOpen(d, 3)); eq(d.stage, 2); eq(S.nextStage(d), 2);
  ok(d.codexK.bolt && d.codexR.star && d.codexS.pierce && d.codexF['f:rat']);
  out = S.recordRun(d, Object.assign({}, sum, { stars: 1 }), {}); eq(out.newStars, 0); eq(d.stars[1], 2, 'stars never drop');
  out = S.recordRun(d, Object.assign({}, sum, { stars: 3 }), {}); eq(out.newStars, 1); eq(d.stars[1], 3);
  out = S.recordRun(d, Object.assign({}, sum, { won: false, stars: 0 }), {}); eq(d.stars[1], 3); eq(d.cleared, 1);
  for (let n = 2; n <= 8; n++) out = S.recordRun(d, Object.assign({}, sum, { stage: n, key: 'F1.s' + n + 'h0.k.-' }), {});
  eq(out.chapterDone, 1); eq(out.newHeroes, ['m']); eq(d.cleared, 8); eq(d.stage, 9); eq(S.starCount(d), 3 + 7 * 2); eq(S.starCount(d, 1), 17); eq(S.starCount(d, 2), 0);
  eq(d.runs, 11); eq(d.wins, 10);
});
test('daily records keep the best score and count tries, without touching field progress', () => {
  const d = S.defaults(), base = { mode: 'daily', key: 'D20261218', stage: 3, heat: 0, hero: 'l', won: true, wave: 10, kills: 1, gold: 10, secs: 1, picks: [], syn: [], seen: [] };
  S.recordRun(d, Object.assign({ score: 500 }, base), { code: 'A' }); S.recordRun(d, Object.assign({ score: 300 }, base), { code: 'B' });
  eq(d.daily['20261218'].score, 500); eq(d.daily['20261218'].code, 'A'); eq(d.daily['20261218'].tries, 2); eq(d.cleared, 0);
});
test('camp upgrades cost gold and stop at their max', () => {
  const d = S.defaults(); d.gold = 100;
  ok(S.buyCamp(d, 'g')); eq(d.gold, 85); eq(d.camp.g, 1);
  ok(S.buyCamp(d, 'g')); eq(d.gold, 50);
  ok(!S.buyCamp(d, 's'), 'not enough gold'); d.gold = 1000; ok(S.buyCamp(d, 's')); ok(!S.buyCamp(d, 's'), 'max 1');
  ok(!S.buyCamp(d, 'nope'));
});
test('backup round-trip, also from a whole-hub backup', () => {
  const store = { [S.KEY]: JSON.stringify(Object.assign(S.defaults(), { gold: 77 })) };
  const text = S.makeBackup(k => store[k] || null, 0);
  const r = S.readBackup(text); ok(r.ok); eq(JSON.parse(r.entries[S.KEY]).gold, 77);
  const hub = JSON.stringify({ app: 'games-box', data: { [S.KEY]: store[S.KEY], other: '1' } });
  ok(S.readBackup(hub).ok); eq(S.readBackup('{}').err, 'shape'); eq(S.readBackup('{"data":{}}').err, 'empty');
});
test('balance stays in its band (bot, 30 runs each)', () => {
  const w = r => parseFloat(r.win), full = 'h5d5x5g5r3f3b2s1', mid = 'h3d3x3g3r2f2b1s1';
  const s1 = B.run(1, 0, 'k', '-', 30, true), s1idle = B.run(1, 0, 'k', '-', 30, true, { idle: true });
  const s24 = B.run(24, 0, 'k', mid, 30, true), s24idle = B.run(24, 0, 'k', mid, 30, true, { idle: true });
  const s40 = B.run(40, 0, 'k', '-', 30, true), s40m = B.run(40, 0, 'k', full, 30, true);
  ok(w(s1) >= 90, 'stage 1-1 should be gentle, got ' + s1.win);
  ok(w(s1idle) >= 70, 'stage 1-1 forgives even no taps at all, got ' + s1idle.win);
  ok(w(s24) >= 65, 'with a middling camp the chapter 3 boss is fair, got ' + s24.win);
  ok(w(s24) - w(s24idle) >= 15, 'a few well-timed taps matter: ' + s24.win + ' vs ' + s24idle.win + ' with no taps');
  ok(w(s40) <= 30, 'the last boss needs the camp, got ' + s40.win);
  ok(w(s40m) >= 35 && w(s40m) <= 90, 'with a full camp the last boss is a real fight, got ' + s40m.win);
  ok(parseFloat(s24.tapsPerWave) <= 6 && parseFloat(s40m.tapsPerWave) <= 9, 'a few taps per wave, never constant: ' + s24.tapsPerWave + ' / ' + s40m.tapsPerWave);
  ok(parseFloat(s1.mins) < 2.5 && parseFloat(s40m.mins) < 4.5, 'stages stay short: ' + s1.mins + ' / ' + s40m.mins + ' min');
  ok(s40m.logChars < 6000, 'share codes stay short enough: ' + s40m.logChars);
});
test('a whole journey from nothing reaches stage 40 with a few tries to spare (casual bot)', () => {
  const c = B.campaign(7, {}); eq(c.stages.length, 40); ok(c.stages[39].stars >= 1);
  ok(c.tries <= 70, 'tries ' + c.tries); ok(c.mins >= 60 && c.mins <= 180, 'minutes ' + c.mins);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
