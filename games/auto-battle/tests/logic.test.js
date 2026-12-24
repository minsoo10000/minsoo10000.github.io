// Rule and save tests for 내가 모닥불. node tests/logic.test.js
'use strict';
const fs = require('fs'), path = require('path');
const T = require('../src/engine.js'), S = require('../src/save.js'), B = require('../tools/bot.js');
let pass = 0, fail = 0;
function test(name, f) { try { f(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n     ', e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'not ok'); }
function runTo(st, cond, limit) { let g = 0; while (!st.over && !cond(st) && g++ < (limit || 200000)) { if (st.phase === 'offer') T.pick(st, 0); else T.step(st); } return st; }

test('run keys parse, round-trip and refuse bad input; the road goes on past 5-8', () => {
  const k = T.freeKey(42, 3, 2, 'm', { h: 2, d: 1 });
  eq(k, 'F42.s3h2.m.d1h2');
  const p = T.parseKey(k); eq([p.mode, p.stage, p.heat, p.hero, p.camp.h, p.camp.d], ['free', 3, 2, 'm', 2, 1]);
  eq(T.freeKey(1, 1, 0, 'k', {}), 'F1.s1h0.k.-');
  ok(T.parseKey('F1.s41h0.k.-'), 'stage 41 is the endless road'); ok(T.parseKey('F1.s500h0.k.-'), 'stage 500');
  ok(!T.parseKey('F1.s0h0.k.-'), 'stage 0'); ok(!T.parseKey('F1.s07h0.k.-'), 'stage 07'); ok(!T.parseKey('F1.s100000h0.k.-'), 'a stage no one can reach');
  const p40 = T.parseKey('F1.s40h0.k.-'); eq([p40.ch, p40.plan.idx, p40.plan.boss], [5, 8, true]); ok(!T.parseKey('F1.s1h6.k.-'), 'heat 6'); ok(!T.parseKey('F1.s1h0.z.-'), 'hero z');
  ok(T.parseKey('F1.s1h0.k.h40d77'), 'camp levels have no top'); ok(!T.parseKey('F1.s1h0.k.h1h1'), 'camp twice'); ok(!T.parseKey('F1.s1h0.k.q1'), 'unknown camp');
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
test('a fresh fire starts with the hero weapon; later stages start with prep picks', () => {
  const s1 = T.newRun('F1.s1h0.k.-'); eq(s1.skills, { bolt: 1 }); eq(s1.phase, 'rest');
  const s9 = T.newRun('F1.s9h0.t.-'); eq(s9.skills, { thorn: 1 }); eq(s9.phase, 'offer'); eq(s9.pendPicks, 3);
  eq(T.newRun('F1.s3h0.k.-').pendPicks, 2); eq(T.newRun('F1.s16h0.k.-').pendPicks, 10); eq(T.newRun('F1.s40h0.k.-').pendPicks, 19);
  const sc = T.newRun('F1.s1h0.k.s1'); eq(sc.phase, 'offer'); eq(sc.pendPicks, 1);
  eq(T.newRun('F1.s1h0.k.h3').maxHp, 155); eq(T.newRun('F1.s1h0.k.r2').rerolls, 3);
});
test('stages are short: 3 or 4 waves, a strong foe on wave 3 of stages x-4 and x-7, the chapter boss on the last wave of x-8', () => {
  eq([1, 2, 3, 4, 7, 8, 9, 40].map(n => T.stageInfo(n).waves), [3, 3, 4, 4, 4, 4, 3, 4]);
  eq(T.NSTAGES, 40); eq(T.stageName(13), '2-5');
  const runIt = (k, check) => { const st = T.newRun(k); st.noEv = true; T.setAuto(st, true); st.revives = 99; let g = 0;
    while (!st.over && g++ < 200000) { if (st.phase === 'offer') { check(st, 'offer'); T.pick(st, 0); continue; } T.step(st); check(st, 'step'); } return st; };
  let elite = 0, relic = 0;
  const a = runIt('F56.s4h0.k.h5d5', (st, w) => { if (w === 'offer' && st.offer.kind === 'relic') relic++; if (st.enemies.some(e => e.elite)) { elite++; eq(st.wave, 3); } if (st.boss) throw new Error('no boss on 1-4'); });
  ok(elite && relic, [elite, relic].join()); ok(a.won); eq(a.waveClear, 4);
  let boss = 0;
  const b = runIt('F56.s8h0.k.h5d5', st => { if (st.boss) { boss++; eq(st.wave, 4); } if (st.enemies.some(e => e.elite)) throw new Error('no strong foe on 1-8'); });
  ok(boss && b.won, 'chapter boss'); eq(b.waveClear, 4);
  const c = runIt('F57.s1h0.k.-', () => {}); ok(c.won); eq(c.waveClear, 3);
});
test('picks raise levels, respect 4 attack and 4 helper slots, and offers fill up when nothing new is left', () => {
  for (let i = 0; i < 60; i++) {
    const s = T.newRun('F' + i + '.s1h0.k.-'); ['orbit', 'nova', 'chain'].forEach(id => { s.skills[id] = 1; s.order.push(id); });
    s.pendPicks = 1; s.wave = 1; s.phase = 'offer'; s.offer = { kind: 'skill', ch: [], left: 0 };
    T.reroll(s);
    s.offer.ch.forEach(id => ok(!(T.SK[id] && T.SK[id].kind === 'w' && !s.skills[id]), 'offered a fifth weapon: ' + id));
  }
  const full = T.newRun('F9.s1h0.k.-'); T.SK_IDS.forEach(id => { if (!full.skills[id]) full.order.push(id); full.skills[id] = 5; });
  let grow = 0;
  for (let i = 0; i < 20; i++) {
    full.phase = 'offer'; full.offer = { kind: 'skill', ch: [], left: 0 }; full.rerolls = 1; T.reroll(full);
    full.offer.ch.forEach(id => { ok(full.skills[id] || T.FILLERS[id], 'offered ' + id); if (id === 'ember' || id === 'grow') grow++; });
  }
  ok(grow > 0, 'the endless fillers come up');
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
test('the fire never moves: there is nothing to walk to, and a field tap is not an input', () => {
  const st = B.play('F21.s2h0.k.-', {}); let moved = 0;
  ok(T.go === undefined, 'no walking');
  const r = T.replay(st.key, st.log, null); ok(!r.bad); eq([r.st.px, r.st.py], [T.FIREX, T.FIREY]); void moved;
  const s2 = T.newRun('F21.s1h0.k.-'); s2.noEv = true; runTo(s2, s => s.phase === 'fight');
  ok(!T.input(s2, 'g' + s2.t + ':100:100'), 'a field tap is refused'); ok(!s2.log.some(x => /^g/.test(x)));
  ok(!T.verify('EK7-' + Buffer.from(['F1.s1h0.k.-', 0, 0, 'g5:100:100'].join('|')).toString('base64url')).ok, 'an old field tap in a code does not verify');
});
test('resuming mid-wave rebuilds exactly the same field', () => {
  const st = T.newRun('F31.s2h0.s.-'); st.noEv = true; T.setAuto(st, true);
  runTo(st, s => s.wave === 3 && s.phase === 'fight' && s.waveT === 200);
  const r = T.replay(st.key, st.log.join(','), st.t);
  eq(JSON.stringify(r.st.enemies.map(e => [e.id, e.x, e.y, e.hp])), JSON.stringify(st.enemies.map(e => [e.id, e.x, e.y, e.hp])));
  eq([r.st.hp, r.st.xp, r.st.gold, r.st.flareCd], [st.hp, st.xp, st.gold, st.flareCd]);
});
function biteNow(st) { const e = st.enemies.find(x => x.hp > 0 && !x.boss); e.x = T.FIREX + T.FIRER + e.r - 3; e.y = T.FIREY; e.atk = 0; e.wind = 0; e.frz = 0; e.dmg = 50; e.hp = e.max = 1e6; return e; }
test('the fire going out once flares it back to half with foes pushed back; going out again ends the run', () => {
  const st = T.newRun('F6.s1h0.k.-'); st.noEv = true;
  runTo(st, s => s.phase === 'fight' && s.enemies.length > 0);
  st.hp = 1; st.inv = 0; biteNow(st); runTo(st, s => s.revives === 0, 40);
  eq(st.revives, 0); ok(st.hp === st.maxHp * 0.5, 'half health'); ok(st.inv > 0);
  ok(st.enemies.every(e => e.boss || Math.hypot(e.x - T.FIREX, e.y - T.FIREY) >= 140), 'pushed back');
  st.inv = 0; st.hp = 1; biteNow(st); runTo(st, s => s.over, 60); ok(st.over && !st.won);
});
test('bites go for the fire: a foe swells first, and one bite never takes more than a quarter', () => {
  const st = T.newRun('F23.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight' && s.enemies.length > 0);
  st.enemies.slice(1).forEach(e => { e.x = 5; e.y = 5; e.frz = 9999; }); st.spawnQ = [];
  const e = biteNow(st); e.dmg = 999;
  T.step(st); ok(e.wind > 0, 'winding up'); eq(st.hurt, 0, 'no harm before the swell ends');
  for (let i = 0; i < 20; i++) T.step(st);
  ok(st.hurt > 0, 'the fire was bitten'); ok(st.hurt <= st.maxHp * 0.25 + 1e-9, 'one bite never takes more than a quarter: ' + st.hurt);
});
test('marked attacks are drawn first; a burst breaks them, and without one they land for a little', () => {
  const st = T.newRun('F24.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.x = 5; e.y = 5; e.frz = 9999; e.hp = e.max = 1e6; }); st.spawnQ = [{ at: 1e9, t: 'rat', x: 5, y: 5 }];
  const w = { k: 'circle', x: T.FIREX + 24, y: T.FIREY - 10, r: 34, T: 40, t: 0, fn: 'ice', dmg: 20, c: 'ice' };
  st.warns.push(w); ok(T.threat(st, 99), 'a mark near the fire is a threat');
  st.flareCd = 0; ok(T.flare(st)); for (let i = 0; i < 45; i++) T.step(st);
  ok(!st.warns.includes(w), 'the mark is gone'); eq([st.blocks, st.hurt], [1, 0]);
  st.warns.push({ k: 'circle', x: T.FIREX + 24, y: T.FIREY - 10, r: 34, T: 20, t: 0, fn: 'ice', dmg: 20, c: 'ice' });
  for (let i = 0; i < 25; i++) T.step(st);
  eq(st.blocks, 1); ok(st.hurt > 0 && st.hurt <= st.maxHp * 0.25, 'landed: ' + st.hurt);
  const sh = B.play('D20261221', { sharp: true }); ok(sh.blocks >= 3, 'a sharp player breaks marks on a boss day: ' + sh.blocks);
});
test('charges, slams, leaps and ice are marked on the ground before they land', () => {
  const seen = { line: 0, circle: 0, ice: 0 }, keys = ['F31.s10h0.k.h5d5', 'F32.s20h0.k.h5d5', 'F33.s32h0.k.d12h12x8', 'F34.s8h0.k.h5d5'];
  keys.forEach(k => {
    const st = T.newRun(k); st.noEv = true; T.setAuto(st, true); st.revives = 99; let g = 0;
    while (!st.over && g++ < 60000) { if (st.phase === 'offer') { T.pick(st, 0); continue; } T.step(st); st.warns.forEach(w => { if (w.k === 'line') seen.line++; if (w.k === 'circle') seen.circle++; if (w.fn === 'ice') seen.ice++; }); }
  });
  ok(seen.line && seen.circle && seen.ice, JSON.stringify(seen));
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
test('all loot flies to the fire by itself, far loot too; hearts feed the fire; the strong foe leaves a chest', () => {
  const st = T.newRun('F51.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.enemies.forEach(e => { e.x = 5; e.y = 700; e.frz = 9999; e.hp = e.max = 1e6; }); st.spawnQ = [{ at: 1e9, t: 'rat', x: 5, y: 5 }];
  const g0 = st.gold; st.drops.push({ k: 'coin', x: T.FIREX + 60, y: T.FIREY - 30, ox: 0, oy: 0, v: 1, age: 20 });
  for (let i = 0; i < 40; i++) T.step(st); ok(st.gold > g0, 'near the fire it came by itself');
  const far = { k: 'coin', x: 30, y: 40, ox: 0, oy: 0, v: 1, age: 20 }; st.drops.push(far); const g1 = st.gold;
  for (let i = 0; i < 160; i++) T.step(st); ok(st.gold > g1 && !st.drops.includes(far), 'far loot came too, no tap');
  st.hp = st.maxHp / 2; st.drops.push({ k: 'heart', x: T.FIREX, y: T.FIREY + 5, ox: 0, oy: 0, v: 1, age: 20 }); const h0 = st.hp; T.step(st); T.step(st);
  ok(st.hp > h0 + st.maxHp * 0.07, 'a heart feeds the fire');
  const st2 = T.newRun('F52.s4h0.k.h5d5'); st2.noEv = true; T.setAuto(st2, true);
  runTo(st2, s => s.wave === 3 && s.drops.some(d => d.k === 'chest'));
  ok(st2.drops.some(d => d.k === 'chest'), 'chest on the ground');
  runTo(st2, s => s.phase === 'offer' && s.offer.kind === 'chest'); eq(st2.offer.kind, 'chest'); ok(st2.offer.rw.length >= 1);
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
  ok(/^EK7-/.test(code));
  const d = T.decode(code), bad = 'EK7-' + Buffer.from([d.key, d.score + 10, d.wave, d.log].join('|')).toString('base64url');
  eq(T.verify(bad).why, 'mismatch'); eq(T.verify('nope').why, 'code'); eq(T.verify('EK7-@@').why, 'code');
});
test('codes made with the shipped rules still verify; codes from earlier rules say so', () => {
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'ek7-codes.json'), 'utf8'));
  eq(fx.ruleset, T.RULESET);
  fx.codes.forEach(c => { const v = T.verify(c.code); ok(v.ok, c.key + ' no longer verifies (' + v.why + ')'); eq(v.score, c.score); });
  ok(fx.codes.some(c => /(^|,)f\d+/.test(T.decode(c.code).log)), 'a fixture with a burst');
  ok(fx.codes.some(c => /(^|,)l\d+/.test(T.decode(c.code).log)), 'a fixture with a log');
  ['ek1-codes.json', 'ek2-codes.json', 'ek3-codes.json', 'ek4-codes.json', 'ek6-codes.json'].forEach(f => { const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8')); old.codes.forEach(c => eq(T.verify(c.code).why, 'old')); });
});
test('save: garbage, old and newer data all load safely', () => {
  const d0 = S.migrate('not json'); eq(d0.schema, S.SCHEMA); eq(d0.gold, 0); eq(d0.hero, 'k');
  const d1 = S.migrate({ schema: 2, gold: 55.7, camp: { h: 9, zz: 2 }, hero: 's', stage: 20, cleared: 3, stars: { 1: 3, 2: 9, 3: 0, 77: 2 }, future: { x: 1 }, run: { key: 'bad', log: '', t: 0 } });
  eq(d1.gold, 55); eq(d1.camp.h, 9, 'camp levels have no top'); eq(d1.hero, 'k', 'locked hero falls back'); eq(d1.stage, 1, 'locked stage falls back'); eq(d1.future, { x: 1 }, 'unknown fields kept'); eq(d1.run, null);
  eq(d1.stars, { 1: 3, 2: 3, 77: 2 }, 'stars are 1 to 3, and stage 77 is real on the endless road');
  const d2 = S.migrate({ schema: 2, run: { key: 'D20261218', log: 'p0', t: 40 } }); eq(d2.dailyRun.t, 40, 'an open daily run survives the journey update');
  eq(S.migrate({ schema: 2, cleared: 5, run: { key: 'F1.s3h0.k.-', log: 'p0', t: 40 } }).run, null, 'a lone stage left open is dropped');
  const d3 = S.migrate({ schema: 3, journey: { hero: 'k', stage: 1, carry: null, camp: {} }, run: { key: 'F1.s1h0.k.-', log: 'p0', t: 40, carry: null } }); eq(d3.run, null, 'a stage left open under the old foes restarts'); eq(d3.journey.stage, 1);
  eq(S.migrate({ schema: 3, journey: { hero: 'k', stage: 5, carry: 'nonsense' } }).journey, null, 'a broken journey is dropped');
  eq(S.migrate({ schema: 3, journey: { hero: 'q', stage: 1 } }).journey, null);
});
test('a save from the five-field version becomes chapters: a kept field counts as its whole chapter', () => {
  const old = { schema: 1, gold: 300, cleared: 2, heat: { 1: 2 }, best: { 1: { score: 9000, wave: 10, heat: 0, hero: 'k' } }, hero: 'm', stage: 3, run: { key: 'F1.s2h0.k.-', log: '', t: 5 } };
  const d = S.migrate(old);
  eq(d.schema, S.SCHEMA); eq(d.cleared, 16); eq(d.stage, 17); eq(d.journey, null); eq(d.gold, 300); eq(d.hero, 'm');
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
test('camp upgrades cost gold, grow in price and have no top', () => {
  const d = S.defaults(); d.gold = 100;
  ok(S.buyCamp(d, 'g')); eq(d.gold, 70); eq(d.camp.g, 1);
  ok(S.buyCamp(d, 'g')); eq(d.gold, 26);
  ok(!S.buyCamp(d, 's'), 'not enough gold'); d.gold = 1000; ok(S.buyCamp(d, 's')); eq(d.gold, 880); ok(S.buyCamp(d, 's'), 'a second level, no max'); eq(d.gold, 658);
  d.camp.d = 5000; d.gold = 1e300; ok(S.buyCamp(d, 'd')); eq(d.camp.d, 5001); ok(Number.isFinite(d.gold));
  ok(!S.buyCamp(d, 'nope'));
});
test('backup round-trip, also from a whole-hub backup', () => {
  const store = { [S.KEY]: JSON.stringify(Object.assign(S.defaults(), { gold: 77 })) };
  const text = S.makeBackup(k => store[k] || null, 0);
  const r = S.readBackup(text); ok(r.ok); eq(JSON.parse(r.entries[S.KEY]).gold, 77);
  const hub = JSON.stringify({ app: 'games-box', data: { [S.KEY]: store[S.KEY], other: '1' } });
  ok(S.readBackup(hub).ok); eq(S.readBackup('{}').err, 'shape'); eq(S.readBackup('{"data":{}}').err, 'empty');
});
test('carry: what a stage leaves behind starts the next one, and nothing else gets in', () => {
  const a = B.play('F301.s1h0.k.-', {}); ok(a.won); const sum = T.summary(a), c = sum.next;
  ok(/^h\d+;l\d+;x\d+;s[a-z:0-9,]+;r[a-z,]*;p\d+;q\d+;v\d+;k\d+,\d+;e[a-z,]*$/.test(c), c);
  const b = T.newRun('F302.s2h0.k.-', c), p = T.parseCarry(c);
  eq(b.lv, a.lv); eq(b.skills, a.skills); eq(b.relics, a.relics); eq(b.order, a.order); eq(b.revives, a.revives);
  eq(Math.round(b.hp), Math.round(Math.min(b.maxHp, p.hp + b.maxHp * T.TUNE.rest)), 'the fire rests a little between stages');
  ok(b.prep === 0, 'no ready-made picks on a journey');
  eq(T.makeCarry(T.newRun('F303.s3h0.k.-', c)).split(';').slice(1, 7), c.split(';').slice(1, 7));
  const tail = ';k0,0;e';
  [c.replace('sbolt', 'szzz'), c.replace(/l\d+/, 'l0'), c.replace(/;v\d+/, ''), 'h10;l1;x0;sbolt:0;r;p0;q0;v1' + tail, 'h10;l1;x0;sbolt:1,bolt:2;r;p0;q0;v1' + tail,
    'h10;l1;x0;sbolt:1,orbit:1,nova:1,chain:1,frost:1;r;p0;q0;v1' + tail, 'h10;l1;x0;sbolt:1;rstar,star;p0;q0;v1' + tail, 'h10;l1;x0;sbolt:1;r;p0;q0;v1;k0,0;ezzz'].forEach(x => ok(!T.parseCarry(x), 'refused: ' + x));
  ok(T.parseCarry('h10;l30;x0;sbolt:40,might:12;r;p0;q0;v1;k25,9;e'), 'levels past 5 carry');
  let threw = false; try { T.newRun('D20261218', c); } catch (e) { threw = true; } ok(threw, 'the daily run takes no carry');
});
test('a carried stage replays and its share code verifies with the carry', () => {
  const a = B.play('F311.s1h0.k.-', {}), c = T.summary(a).next, b = B.play('F312.s2h0.k.-', { carry: c });
  const code = T.shareCode(b), v = T.verify(code); ok(v.ok, v.why); eq(v.score, b.score); eq(v.carry, c);
  const r = T.replay(b.key, b.log.join(','), null, false, c); eq(r.st.score, b.score);
  const other = T.replay(b.key, b.log.join(','), null, false, null); ok(other.bad || other.st.score !== b.score || other.st.lv !== b.lv, 'the carry is part of the run');
});
test('pending picks and the revive carry over; a used revive stays used', () => {
  const st = T.newRun('F321.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight');
  st.pendPicks = 2; st.revives = 0; st.hp = 30; const c = T.makeCarry(st);
  const n = T.newRun('F322.s2h0.k.-', c); eq(n.phase, 'offer'); eq(n.offer.left, 1); eq(n.revives, 0);
});
test('journey: a kept stage moves the journey on; the fire going out sends the next one back to 1-1; 5-8 counts as done and the road goes on', () => {
  const d = S.defaults(); d.camp = { h: 2 }; S.startJourney(d, 'k'); eq(d.journeys, 1); eq(S.journeyNext(d).stage, 1);
  d.camp = { h: 3 }; eq(S.journeyNext(d).camp, { h: 2 }, 'camp bought on the way waits for the next journey');
  const a = B.play(T.freeKey(9, 1, 0, 'k', { h: 2 }), {}); ok(a.won);
  let out = S.recordRun(d, T.summary(a), {}); eq(out.journeyNext, 2); eq(d.journey.stage, 2); eq(d.journey.carry, T.summary(a).next); eq(d.journey.camp, { h: 2 });
  const j = S.journeyNext(d), b = T.newRun(T.freeKey(10, j.stage, 0, j.hero, j.camp), j.carry); T.quit(b);
  out = S.recordRun(d, T.summary(b), {}); ok(out.journeyEnd); eq(out.journeyReached, 1); eq(d.journey, null); eq(d.lastJourney, 1); eq(d.journeyBest, 1);
  eq(S.journeyNext(d).stage, 1); eq(S.journeyNext(d).carry, null); eq(S.journeyNext(d).camp, { h: 3 }); eq(d.stars[1] >= 1, true, 'stars stay'); eq(d.cleared, 1);
  S.startJourney(d, 'k'); d.journey.stage = 40; d.journey.carry = T.summary(a).next;
  out = S.recordRun(d, Object.assign(T.summary(a), { stage: 40, key: 'F1.s40h0.k.-' }), {}); ok(out.journeyDone); eq(d.journeysDone, 1); eq(d.journey.stage, 41, 'the endless road goes on');
  S.endJourney(d); eq(d.journey, null); eq(d.lastJourney, 40);
  S.startJourney(d, 'k'); S.endJourney(d); eq(d.journey, null); eq(d.journeys, 3);
  const dd = S.defaults(); S.startJourney(dd, 'k'); S.recordRun(dd, Object.assign(T.summary(a), { mode: 'daily', key: 'D20261218' }), {}); eq(dd.journey.stage, 1, 'the daily run leaves the journey alone');
});
test('balance stays in its band (bot, 8 journeys each)', () => {
  const camp = 'd9h10x8g9f6b5r4s3a14', w = r => parseFloat(r.win);
  const s1 = B.run(1, 0, 'k', '-', 30, true), s1idle = B.run(1, 0, 'k', '-', 30, true, { idle: true });
  ok(w(s1) >= 90, 'stage 1-1 should be gentle, got ' + s1.win); ok(w(s1idle) >= 70, 'stage 1-1 forgives even no presses at all, got ' + s1idle.win);
  const J = (c, o) => { const r = []; for (let i = 1; i <= 8; i++) r.push(B.journey(i, c, o)); return r; }, med = r => r.map(x => x.reach).sort((a, b) => a - b)[4], done = r => r.filter(x => x.done).length;
  const fresh = J('-', {}), fi = J('-', { idle: true }), fc = J(camp, {});
  ok(med(fresh) >= 8 && med(fresh) <= 16 && done(fresh) === 0, 'a first journey with no camp ends around stage 10: ' + fresh.map(x => x.reach));
  ok(done(fc) >= 2 && done(fc) <= 7, 'with a grown camp the whole journey is reachable but not certain: ' + fc.map(x => x.reach));
  ok(med(fi) <= med(fresh), 'a few well-timed presses help: ' + fi.map(x => x.reach) + ' with none');
  const all = fresh.concat(fc), tpw = all.reduce((a, x) => a + x.tapsPerWave, 0) / all.length, mps = all.reduce((a, x) => a + x.secs, 0) / all.reduce((a, x) => a + x.stages, 0) / 60;
  ok(tpw <= 6, 'a few presses per wave, never constant: ' + tpw.toFixed(1)); ok(mps < 3, 'stages stay short: ' + mps.toFixed(2) + ' min');
  ok(Math.max.apply(null, all.map(x => x.logMax)) < 6000, 'share codes stay short enough');
});
test('bot --all follows journeys: later stages are met with the carried keeper, not at level 1', () => {
  const rows = B.stageFunnel('-', 3, { kind: 'deep' });
  eq(rows[1].reached, 3, 'every journey starts at 1-1'); ok(rows[2] && rows[2].lvIn / rows[2].reached > 1, 'stage 2 starts above level 1');
  for (let no = 2; rows[no]; no++) ok(rows[no].reached <= rows[no - 1].kept, 'only a kept stage leads on: ' + no);
  ok(B.KINDS.deep === T.deepKey && !B.campaign, 'new journeys play deepKey; the old fresh-keeper --campaign is gone');
});
test('journeys from nothing: the camp grows and 5 to 10 journeys reach the end (casual bot)', () => {
  const c = B.journeys(7, {}, 14); ok(c.done, 'not done in 14 journeys: ' + c.reach);
  ok(c.journeys >= 4 && c.journeys <= 10, 'journeys ' + c.journeys + ': ' + c.reach); ok(c.mins >= 180 && c.mins <= 540, 'minutes ' + c.mins);
});
test('a level-up during a wave opens the pick right away, and the same fight goes on after it', () => {
  const st = T.newRun('F81.s1h0.k.-'); st.noEv = true; T.setAuto(st, true); let g = 0;
  while (!st.over && g++ < 100000 && !(st.phase === 'offer' && st.midFight)) { if (st.phase === 'offer') T.pick(st, 0); else T.step(st); }
  ok(st.midFight, 'a pick opened mid-wave'); eq(st.offer.kind, 'skill'); const w = st.wave, wt = st.waveT, ids = st.enemies.map(e => e.id).join();
  while (st.phase === 'offer') T.pick(st, 0);
  eq([st.phase, st.wave, st.waveT, st.midFight], ['fight', w, wt, 0]); eq(st.enemies.map(e => e.id).join(), ids, 'the same foes are still there');
  for (let i = 0; i < 60; i++) T.step(st);
  const r = T.replay(st.key, st.log, st.t); ok(!r.bad); eq([r.st.lv, r.st.t, r.st.score, r.st.kills], [st.lv, st.t, st.score, st.kills]);
});
test('a chest opens its rewards one by one; a Lv 5 weapon with its combo on can evolve and hits twice as hard', () => {
  const st = T.newRun('F91.s1h0.k.-'); st.noEv = true; T.setAuto(st, true); runTo(st, s => s.phase === 'fight');
  st.skills.bolt = 5; if (!st.skills.might) { st.skills.might = 2; st.order.push('might'); } else st.skills.might = Math.max(2, st.skills.might); st.syn.pierce = 1;
  eq(T.evoReady(st), ['bolt']); const m0 = T.wMul(st, 'bolt');
  st.drops.push({ k: 'chest', x: T.FIREX + 30, y: T.FIREY, ox: 0, oy: 0, v: 1, age: 20 });
  runTo(st, s => s.phase === 'offer' && s.offer.kind === 'chest');
  eq(st.offer.kind, 'chest'); eq(st.offer.rw[0], 'E:bolt', 'a ready evolution comes first'); T.pick(st, 0);
  ok(st.evo.bolt, 'evolved'); ok(T.wMul(st, 'bolt') >= m0 * 2 - 1e-9, 'twice as hard ' + m0 + ' -> ' + T.wMul(st, 'bolt'));
  ok(/;e[a-z,]*bolt/.test(T.makeCarry(st)), 'the evolution carries to the next stage');
});
test('no caps and nothing breaks at huge values: stages, camp, levels, carry, numbers, saves', () => {
  const big = T.freeKey(9, 99999, 5, 'k', { d: 999999, h: 999999, x: 999999, g: 999999, f: 999999, a: 999999 });
  ok(T.parseKey(big), big);
  const st = T.newRun(big, 'h99999999;l900;x0;sbolt:500,might:300,orbit:80;r;p0;q0;v1;k300,300;e'); st.noEv = true; T.setAuto(st, true);
  for (let i = 0; i < 4000 && !st.over; i++) { if (st.phase === 'offer') T.pick(st, 0); else T.step(st); }
  [st.hp, st.maxHp, st.score, st.gold, st.xp, st.lv].forEach(n => ok(Number.isFinite(n), 'finite: ' + n));
  st.enemies.forEach(e => ok(Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y), 'foe ' + e.hp));
  const c = T.makeCarry(st); ok(!/NaN|Infinity|e\+/.test(c) && T.parseCarry(c), c.slice(0, 80));
  eq(T.powi(2, 10), 1024); eq(T.powi(2, -2), 0.25); eq(T.powi(7, 0), 1); ok(Math.abs(T.powi(1.43, 7) - 1.43 ** 7) < 1e-9);
  ok(T.campCostAt('d', 999998) <= T.BIG && T.campCostAt('d', 3) === Math.round(40 * T.powi(1.43, 3)));
  eq(T.fmtBig(1234), '1,234'); eq(T.fmtBig(12345), '1.23만'); eq(T.fmtBig(3e8), '3억'); ok(/e300$/.test(T.fmtBig(1e300)), T.fmtBig(1e300)); eq(T.fmtBig(Infinity), '아주 많이');
  const I = require('../src/i18n.js'), l0 = I.lang;
  I.set('en'); eq(I.num(123456), '123K'); eq(I.num(2.5e9), '2.5B'); ok(/e/.test(I.num(1e200)), I.num(1e200)); eq(I.num(NaN), '0');
  I.set('ko'); eq(I.num(123456), '12.3만'); I.set(l0);
  ok(T.masteryLevel(1e15) > 1000, 'mastery keeps growing');
  const d = S.migrate({ schema: 4, gold: 1e308, camp: { d: 999999, h: 123456 }, cleared: 99999, mxp: 1e20, journey: { hero: 'k', stage: 500, carry: c, at: 500, camp: { d: 999999 } } });
  eq(d.camp.d, 999999); eq(d.cleared, 99999); ok(Number.isFinite(d.gold) && d.journey && d.journey.stage === 500);
});
test('every word on screen has Korean and English', () => {
  const I = require('../src/i18n.js'), src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
  for (const k in I.S) ok(Array.isArray(I.S[k]) && I.S[k].length === 2 && I.S[k][0] && I.S[k][1], 'key ' + k);
  const both = (o, id, n) => ok(o && o[id] && (n == null || o[id].length === n), 'English missing: ' + id);
  T.HERO_IDS.forEach(id => both(I.EN.hero, id, 2));
  T.SK_IDS.forEach(id => { both(I.EN.sk, id, 2); eq(I.EN.sk[id][1].length, T.SK[id].d.length, 'levels of ' + id); });
  T.RELIC_IDS.forEach(id => both(I.EN.relic, id, 2)); Object.keys(T.FOES).forEach(id => both(I.EN.foe, id, 2)); Object.keys(T.BOSSES).forEach(id => both(I.EN.boss, id, 2));
  T.SYN.forEach(s => both(I.EN.syn, s.id, 2)); T.CAMP.filter(c => c.id !== 'a').forEach(c => both(I.EN.camp, c.id, 2)); Object.keys(T.FILLERS).forEach(id => both(I.EN.filler, id, 2));
  Object.keys(T.EVO).forEach(id => both(I.EN.evo, id)); eq(I.EN.place.length, T.STAGES.length);
  const used = new Set(); (src('ui.js') + src('render.js')).replace(/\bt\(\s*'([^']+)'\s*[,)]/g, (m, k) => used.add(k));
  ok(used.size > 50, 'found ' + used.size + ' words'); used.forEach(k => ok(I.S[k], 'missing key ' + k));
  src('index.template.html').replace(/data-i18n(?:-[a-z]+)?="([^"]+)"/g, (m, k) => ok(I.S[k], 'missing key in page: ' + k));
  ok(!/[\uac00-\ud7a3]/.test(src('ui.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'ui.js shows Korean words that are not in i18n.js');
  const mem = v => ({ getItem: () => v, setItem: () => {} });
  eq(I.init(mem('en')), 'en'); eq(I.init(mem('ko')), 'ko'); eq(I.init(mem('xx')), 'en', 'no browser language means English'); eq(I.LANG_KEY, 'gamebox:lang');
  I.set('en'); eq(I.stageShort(41), I.t('map.endless', { a: 1 })); ok(!/[\uac00-\ud7a3]/.test(I.stageName(13) + I.nm.sk('bolt') + I.skillDesc('bolt', 7)), 'English words stay English'); I.set('ko');
});
test('a save from before the endless road keeps its camp and journey; mastery starts from the stages already kept', () => {
  const d = S.migrate({ schema: 3, gold: 50, camp: { h: 5, d: 5 }, cleared: 12, stars: { 1: 3 }, journey: { hero: 'k', stage: 4, carry: 'h100;l3;x0;sbolt:2;r;p0;q0;v1', at: 4, camp: { h: 5 } }, run: { key: 'F1.s4h0.k.h5', log: 'p0', t: 40, carry: null } });
  eq(d.schema, S.SCHEMA); eq([d.camp.h, d.camp.d], [5, 5]); eq(d.mxp, 78); eq(d.run, null, 'an open stage restarts');
  ok(d.journey && d.journey.stage === 4 && /;k0,0;e$/.test(d.journey.carry) && T.parseCarry(d.journey.carry), 'the journey goes on');
});
test('ads: off by default; when on, never during play, never in the first 3 minutes, one break per 3 minutes, no reward ads', () => {
  const GA = require('../src/ads.js'), ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8');
  ok(!GA.enabled, 'off with no ads-config'); ok(!GA.breakAt('death', 'x')); eq(GA._log[GA._log.length - 1].why, 'off');
  ok(!GA.make({ GAMEBOX_ADS: { enabled: true, client: 'nope' } }).enabled, 'a bad client id stays off');
  ok(!GA.make({ GAMEBOX_ADS: { enabled: false, client: 'ca-pub-1234567890' } }).enabled, 'enabled:false stays off');
  let now = 0, paused = 0; const calls = [];
  const win = { GAMEBOX_ADS: { enabled: true, client: 'ca-pub-1234567890', gapMs: 1000 }, adBreak: o => { calls.push(o); o.beforeAd(); o.afterAd(); o.adBreakDone(); } };
  const a = GA.make(win, () => now); a.onPause(() => paused++); ok(a.enabled);
  now = 60000; ok(!a.breakAt('death')); eq(a._log[0].why, 'early');
  now = 200000; a.setPlaying(true); ok(!a.breakAt('death')); eq(a._log[1].why, 'playing');
  a.setPlaying(false); ok(a.breakAt('death', 'fire-out')); eq(paused, 1, 'sound pauses for the ad');
  now = 300000; ok(!a.breakAt('next')); eq(a._log[3].why, 'gap', 'the gap stays 3 minutes even if asked for less');
  now = 380000; ok(a.breakAt('result')); now = 700000; ok(!a.breakAt('reward')); eq(a._log[5].why, 'kind');
  ok(calls.every(c => c.type === 'next'), 'never a reward ad'); eq(calls.length, 2);
  ok(/GA\.setPlaying\(true\)/.test(ui), 'the game says when play starts');
  (ui.match(/breakAt\('([a-z]+)'/g) || []).forEach(m => ok(/'(death|next|result)'/.test(m), m));
});

// ---------------------------------------------------------------- weekly rules, lock, evolution book, golden runs
test('weekly rules: Monday to Sunday share one rule, the six rules take turns, the date alone decides', () => {
  const mon = T.weekRule(20261214), fri = T.weekRule(20261218), sun = T.weekRule(20261220), next = T.weekRule(20261221);
  eq([mon.id, fri.id, sun.id], [mon.id, mon.id, mon.id]); ok(next.id !== mon.id, 'Monday brings the next rule');
  eq([mon.daysLeft, fri.daysLeft, sun.daysLeft, next.daysLeft], [7, 3, 1, 7]);
  const ids = []; for (let w = 0; w < 6; w++) { const dt = new Date(Date.UTC(2026, 11, 14 + 7 * w)); ids.push(T.weekRule(dt.getUTCFullYear() * 10000 + (dt.getUTCMonth() + 1) * 100 + dt.getUTCDate()).id); }
  eq(ids.slice().sort(), [1, 2, 3, 4, 5, 6]);
  eq(T.weekRule(20270104).id, T.weekRule(20270110).id, 'across the new year'); ok(T.weekRule(20261231).week === T.weekRule(20270103).week, 'one week across the year end');
  ok(!T.weekRule(20261332) && !T.weekRule(0), 'a bad date has no rule');
  eq(T.WEEKLY.slice(1).map(w => w.id), ['gold', 'wise', 'swarm', 'spark', 'lucky', 'giant']);
});
test('weekly rules go in the run key: .w1-.w6, old keys mean no rule, codes with a rule verify', () => {
  eq(T.freeKey(5, 2, 0, 'k', { h: 1 }, 4), 'F5.s2h0.k.h1.w4'); eq(T.freeKey(5, 2, 0, 'k', {}, 0), 'F5.s2h0.k.-'); eq(T.freeKey(5, 2, 0, 'k', {}, 9), 'F5.s2h0.k.-');
  eq(T.parseKey('F5.s2h0.k.h1.w4').week, 4); eq(T.parseKey('F5.s2h0.k.-').week, 0);
  ['F5.s2h0.k.-.w0', 'F5.s2h0.k.-.w7', 'F5.s2h0.k.-.w', 'F5.s2h0.k.-.w44', 'F5.s2h0.k.-w4'].forEach(k => ok(!T.parseKey(k), k));
  eq(T.newRun('D20261218').week, 0, 'the daily run has no weekly rule');
  const a = B.play('F77.s2h0.k.-.w5', {}); const v = T.verify(T.shareCode(a)); ok(v.ok, 'a week run verifies: ' + v.why); eq(v.key, 'F77.s2h0.k.-.w5');
});
test('each weekly rule does what its card says', () => {
  const base = T.newRun('F9.s3h0.k.h2'), w = id => T.newRun('F9.s3h0.k.h2.w' + id);
  ok(Math.abs(w(1).m.gold - base.m.gold * 1.5) < 1e-9, 'gold +50%'); ok(Math.abs(w(2).m.xp - base.m.xp * 1.2) < 1e-9, 'xp +20%');
  ok(Math.abs(w(3).hpMul - base.hpMul * 0.75) < 1e-9, 'swarm: weaker'); ok(Math.abs(w(6).hpMul - base.hpMul * 1.35) < 1e-9, 'giant: tougher');
  ok(Math.abs(w(6).m.xp - base.m.xp * 1.4) < 1e-9 && Math.abs(w(6).m.gold - base.m.gold * 1.4) < 1e-9, 'giant: worth more');
  ok(w(4).m.flareCd < base.m.flareCd && Math.abs(T.burstR(w(4)) - T.burstR(base) * 1.2) < 1e-9, 'spark: quicker, wider burst');
  ok(Math.abs(w(5).m.crit - base.m.crit - 0.05) < 1e-9, 'lucky: crit +5%');
  // wave sizes: count every foe the first two waves bring
  const foes = k => { const st = T.newRun(k); const seen = new Set(); let g = 0; while (!st.over && st.wave <= 2 && g++ < 60000) { if (st.phase === 'offer') T.pick(st, 0); else { T.step(st); st.enemies.forEach(e => seen.add(e.id)); st.hp = st.maxHp; } } return seen.size; };
  const n0 = foes('F9.s3h0.k.h2'), n3 = foes('F9.s3h0.k.h2.w3'), n6 = foes('F9.s3h0.k.h2.w6');
  ok(n3 > n0 * 1.15 && n6 < n0 * 0.85, 'swarm brings more foes, giant fewer: ' + [n0, n3, n6]);
  const lucky = T.newRun('F9.s3h0.k.h2.w5'); let small = 99; for (let i = 0; i < 40; i++) small = Math.min(small, T.rollChest(lucky, false).length); ok(small >= 2, 'lucky: small chests give 2 or more');
});
test('weekly rules keep the first journey in the same band (fresh keeper, 8 seeds each)', () => {
  for (let w = 0; w <= 6; w++) { const r = []; for (let s = 1; s <= 8; s++) r.push(B.journey(s, '-', { week: w }).reach); r.sort((a, b) => a - b); ok(r[4] >= 9 && r[4] <= 15, 'week ' + w + ' median ' + r[4] + ' (' + r + ')'); }
});
test('a journey keeps the rule it started with; saves clamp a bad rule', () => {
  const d = S.defaults(); S.startJourney(d, 'k', 4); eq(d.journey.week, 4); eq(S.journeyNext(d).week, 4);
  const a = B.play(T.freeKey(3, 1, 0, 'k', d.journey.camp, 4), {}); ok(a.won, 'stage 1 won'); S.recordRun(d, T.summary(a)); eq([d.journey.stage, d.journey.week], [2, 4]);
  const e = S.defaults(); eq(S.journeyNext(e, 2).week, 2, 'no journey yet: this week'); S.startJourney(e, 'k', 9); eq(e.journey.week, 0);
  const m = S.migrate(JSON.parse(JSON.stringify(Object.assign(S.defaults(), { journey: { hero: 'k', stage: 1, carry: null, at: 1, camp: {}, week: 'x' } })))); eq(m.journey.week, 0);
});
test('lock: a locked skill stays first through rerolls and later offers until taken; logs replay the same', () => {
  let st = T.newRun('F21.s1h0.k.-'), g = 0, done = false;
  while (!st.over && !done && g++ < 200000) {
    if (st.phase !== 'offer') { T.step(st); continue; }
    if (st.offer.kind !== 'skill' || st.offer.ch.length < 2 || !T.SK[st.offer.ch[1]] || st.rerolls < 1) { T.pick(st, 0); continue; }
    const id = st.offer.ch[1];
    ok(!T.input(st, 'k9') && !T.input(st, 'k01') && !T.input(st, 'kx'), 'bad lock inputs are refused');
    ok(T.lock(st, 1), 'lock'); eq([st.lock, st.offer.ch[0]], [id, id]);
    ok(T.reroll(st)); eq(st.offer.ch[0], id, 'stays through a reroll');
    // take something else: the lock waits for the next skill offer
    const other = st.offer.ch.findIndex(c => c !== id); T.pick(st, other); eq(st.lock, id);
    runTo(st, s => s.phase === 'offer' && s.offer.kind === 'skill');
    if (!st.over) { eq(st.offer.ch[0], id, 'still first in the next offer'); T.pick(st, 0); eq(st.lock, '', 'taking it clears the lock'); }
    done = true;
  }
  ok(done, 'found an offer to lock');
  runTo(st, () => false);
  const r = T.replay(st.key, st.log); ok(!r.bad && r.st.over); eq([r.st.score, r.st.t, r.st.kills], [st.score, st.t, st.kills]);
  ok(st.log.some(x => /^k\d$/.test(x)), 'the lock is in the log'); ok(T.verify(T.shareCode(st)).ok, 'and the share code verifies');
  const c = T.newRun('F21.s1h0.k.-'); c.phase = 'offer'; c.offer = { kind: 'relic', ch: ['shell', 'crown', 'boots'], left: 0 }; ok(!T.input(c, 'k0'), 'no lock on relics');
});
test('the evolution book keeps the first day; a later evolution of the same kind keeps it', () => {
  const d = S.defaults(); eq(d.codexE, {});
  const sum = Object.assign(T.summary(B.play('F5.s1h0.k.-', {})), { evo: ['bolt'] });
  const o1 = S.recordRun(d, sum, { day: '2026-12-18' }); eq(d.codexE, { bolt: '2026-12-18' }); ok(o1.newCodex.indexOf('e:bolt') >= 0);
  const o2 = S.recordRun(d, sum, { day: '2026-12-25' }); eq(d.codexE.bolt, '2026-12-18'); ok(o2.newCodex.indexOf('e:bolt') < 0);
  const m = S.migrate(JSON.parse(JSON.stringify(Object.assign(S.defaults(), { codexE: { bolt: '2026-12-18', nope: '2026-12-18', orbit: 3 } })))); eq(m.codexE, { bolt: '2026-12-18' });
  const st = T.newRun('F5.s1h0.k.-'); st.evo.bolt = 1; eq(T.summary(st).evo, ['bolt']);
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8'); ok(/day: isoDay\(\)/.test(ui), 'the game passes the day');
});
test('golden runs: fixed keys and inputs give exactly the recorded results (same on every device)', () => {
  const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden.json'), 'utf8')); eq(G.ruleset, T.RULESET);
  const fp = st => T.hashS(JSON.stringify([st.score, st.t, st.kills, st.hp, st.gold, st.xp, st.lv, st.enemies.map(e => [e.x, e.y, e.hp]), st.picks])) >>> 0;
  G.runs.forEach(g => { const r = T.replay(g.key, g.log, null, false, g.carry); ok(!r.bad && r.st.over, g.key); eq([r.st.score, r.st.t, r.st.kills, r.st.waveClear, r.st.won, fp(r.st)], [g.score, g.t, g.kills, g.wave, g.won, g.hash], g.key); });
  ok(G.runs.some(g => /\.w\d$/.test(g.key)) && G.runs.some(g => g.carry) && G.runs.some(g => g.key[0] === 'D'), 'covers a weekly rule, a carried keeper and the daily');
});
test('season and weather are looks only: the simulation never reads them', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8');
  ok(!/GameSeason|season|weather/i.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), 'engine mentions season or weather');
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8'), tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
  ok(/<script src="\.\.\/season\.js"><\/script>/.test(tpl), 'the page asks for the shared season file'); ok(/root\.GameSeason/.test(ui) && /getMonth/.test(ui), 'reads it, falls back to the month');
});
test('a combo that leads with a weapon renames it (가시 덫 → 서리 가시), level kept; the partner keeps its name', () => {
  const L = require('../src/i18n.js'); L.set && L.set('ko');
  const st = T.newRun('F5.s1h0.k.-'); st.skills = { thorn: 3, frost: 2 }; st.order = ['thorn', 'frost']; st.syn = { rime: 1 };
  eq([L.skName(st, 'thorn'), L.skName(st, 'frost'), L.comboOf(st, 'thorn')], ['서리 가시', '서리 고리', 'rime']);
  st.evo.thorn = 1; eq(L.skName(st, 'thorn'), '가시 숲', 'an evolution name wins');
  const p = T.newRun('F5.s1h0.k.-'); p.syn = { hearth: 1 }; eq(L.skName(p, 'regen'), L.nm.sk('regen'), 'passives keep their names');
  ok(T.SYN.filter(s => T.SK[s.a].kind === 'w').length >= 8, 'most combos lead with a weapon');
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8'); ok(/syn\.upW/.test(ui), 'the combo banner names the upgrade');
});
test('a combo upgrade restarts the shown level at Lv 1 but keeps the strength; evolution does the same (★, ★★)', () => {
  const G = require('./fixtures/golden.json'), g = G.runs.find(r => r.key[0] === 'D'), st = T.replay(g.key, g.log, null, false, g.carry).st;
  ok(st.lvBase.bolt > 0 && st.syn.zap, 'the daily run upgrades its bolt');
  eq([st.skills.bolt, T.shownLv(st, 'bolt'), T.tier(st, 'bolt'), T.tier(st, 'chain')], [5, 5 - st.lvBase.bolt, 1, 0], 'real level stays, shown level restarts');
  const e = T.newRun('F5.s1h0.k.-'); e.skills = { thorn: 6 }; e.order = ['thorn']; e.lvBase = { thorn: 5 }; e.evo = { thorn: 1 };
  eq([T.shownLv(e, 'thorn'), T.tier(e, 'thorn')], [1, 2], 'an evolved weapon wears two stars');
  const c = T.makeCarry(st); ok(/;b[a-z]+:\d+$/.test(c), 'the carry keeps the upgrade');
  const n = T.newRun('F12.s2h0.m.-', c); eq(n.lvBase, st.lvBase, 'the next stage shows the same levels');
  ok(T.parseCarry(c.replace(/;b.*$/, '')) && !T.parseCarry(c.replace(/;b.*$/, ';bbolt:5')) && !T.parseCarry(c.replace(/;b.*$/, ';bnova:1')) && !T.parseCarry(c.replace(/;b.*$/, ';bbolt:1,bolt:1')), 'bad upgrade notes are refused');
  const plain = T.newRun('F5.s1h0.k.-'); plain.skills = { bolt: 2 }; plain.order = ['bolt']; ok(/;e$/.test(T.makeCarry(plain)), 'a run with no upgrade writes the old carry, byte for byte');
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8'); ok(/EK\.shownLv/.test(ui) && /tierMark/.test(ui) && !/num\(st\.skills\[id\]\)/.test(ui), 'every level the player sees is the shown level');
});
test('praise: a burst by hand in the last 0.3 s before an attack lands is "perfect"; early or auto bursts are not; the score is the same', () => {
  const mk = (left, auto) => {
    const st = T.newRun('F8.s1h0.k.-'); st.noEv = true; runTo(st, s => s.phase === 'fight'); st.noEv = false; st.ev = [];
    st.warns.push({ k: 'circle', x: 230, y: 360, r: 20, T: 30, t: 30 - left, fn: 'ice', dmg: 1, c: 'ice' }); st.flareCd = 0;
    if (auto) { T.setAuto(st, true); T.step(st); } else ok(T.flare(st));
    return st;
  };
  const a = mk(T.PERFECT), b = mk(T.PERFECT + 6), c = mk(3, true);
  ok(a.ev.some(e => e.k === 'perfect'), 'just in time'); ok(!b.ev.some(e => e.k === 'perfect'), 'too early'); ok(c.flareCd > 0 && !c.ev.some(e => e.k === 'perfect'), 'auto bursts but never earns it');
  eq(a.score, b.score, 'praise adds no points, so challenge codes keep verifying');
  const G = require('./fixtures/golden.json'); G.runs.forEach(g => { const st = T.replay(g.key, g.log, null, false, g.carry).st, sm = T.summary(st); ok(st.lowFr <= 1 && typeof sm.close === 'boolean' && sm.close === st.lowFr < 0.1, g.key); });
});
test('the game is called 내가 모닥불 / I Am the Campfire everywhere; the save key and challenge codes keep the old name', () => {
  const L = require('../src/i18n.js'), S = require('../src/save.js'), tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.template.html'), 'utf8');
  eq(L.S.title, ['내가 모닥불', 'I Am the Campfire']); ok(/<title>내가 모닥불 · I Am the Campfire<\/title>/.test(tpl) && !/모닥불 지킴이|Ember Keeper/.test(tpl.replace(/예전 이름 모닥불 지킴이/, '')), 'page title and meta');
  ok(!Object.keys(L.S).some(k => L.S[k].some(v => /모닥불 지킴이|Ember Keeper/.test(v))), 'no old name on screen');
  eq(S.KEY, 'ember-keeper:v1', 'records carry on');
});
test('a journey keeps the record it set out to beat (b0), through every stage it clears; old saves without it still load', () => {
  const d = S.defaults(); d.journeyBest = 7; S.startJourney(d, 'k', 0); eq(d.journey.b0, 7);
  const st = T.newRun('F3.s1h0.k.-'); runTo(st, s => false); const sum = Object.assign(T.summary(st), { won: true, stage: 1, next: 'x' });
  S.recordRun(d, sum, {}); ok(d.journey && d.journey.stage === 2, 'journey moved on'); eq(d.journey.b0, 7, 'b0 carried');
  d.journeyBest = 9; eq(d.journey.b0, 7, 'the line keeps the old record while the journey goes on');
  const d2 = S.defaults(); d2.journey = { hero: 'k', stage: 2, carry: null, at: 2, camp: {} }; ok(S.journeyNext(d2).stage === 2, 'a journey saved before b0 existed still goes on');
});
test('chapter 1 grows tougher stage by stage (1-1 as before); later chapters and the daily are unchanged', () => {
  eq(T.foeHp(1), 1.3); ok(T.foeHp(2) > T.foeHp(1) && T.foeHp(7) > T.foeHp(6) && T.foeHp(8) < T.foeHp(9), 'rises inside chapter 1, chapter 2 still a step up');
  eq(T.foeHp(9), 24); eq(T.RULESET, 8);
});
test('every relic has its own icon on the relic choice', () => {
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8'), m = /var REL = \{([\s\S]*?)\};/.exec(ui); ok(m, 'relic icon table');
  const ids = [...m[1].matchAll(/(\w+): \['([^']+)'/g)]; eq(ids.map(x => x[1]).sort(), Object.keys(T.RELICS).sort()); eq(new Set(ids.map(x => x[2])).size, ids.length, 'all different');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
