// Tests for the campaign stages: 6 chapters of 10 stages, old saves, and fair, frozen stages.
// Run: node tests/stages.test.js (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');
const LGS = require('../src/save.js');
const { playGame } = require('../tools/bot.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
const MADE = LG.STAGES.filter(id => typeof id !== 'number');

console.log('stages');
test('60 stages in 6 chapters; chapters 1-5 start on the old hand-made map', () => {
  assert.strictEqual(LG.STAGES.length, 60);
  assert.strictEqual(LG.CHAPTERS.length, 6);
  for (let c = 1; c <= 5; c++) assert.strictEqual(LG.STAGES[(c - 1) * 10], c - 1);
  assert.strictEqual(LG.STAGES[50], 's6-1');
  assert.deepStrictEqual(LG.stageOf('s3-4'), { chapter: 3, n: 4, index: 23, endless: false });
  assert.deepStrictEqual(LG.stageOf(2), { chapter: 3, n: 1, index: 20, endless: false });
  assert.strictEqual(LG.stageOf('g20270101'), null);
  assert.strictEqual(LG.nextStage(0), 's1-2');
  assert.strictEqual(LG.nextStage('s1-10'), 1);
  assert.strictEqual(LG.nextStage('s6-10'), 's7-1', 'endless chapters follow the campaign');
});
test('one place says which rules a new adventure uses: the game and npm run sim both read LG.ADVENTURE_RULES', () => {
  assert.strictEqual(LG.ADVENTURE_RULES, 13);
  assert.ok(/var ADVENTURE_RULES = LG\.ADVENTURE_RULES\b/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'ui.js'), 'utf8')));
  assert.ok(/LG\.ADVENTURE_RULES/.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'sim.js'), 'utf8')));
});
test('stage ids outside the campaign are not maps', () => {
  ['s1-1', 's1-11', 's0-3', 's1-02x', 'x1-2', 's7-11', 's99999999999999-1'].forEach(id => assert.strictEqual(LG.getMap(id), undefined, id));
});
test('chapters never run out: endless chapters past 6 are real maps that keep getting harder', () => {
  const a = LG.getMap('s7-1'), b = LG.getMap('s7-10'), far = LG.getMap('s1000-5');
  assert.ok(a && b && far && LG.stageOf('s7-1').endless);
  assert.ok(far.hpMul > b.hpMul && b.hpMul >= a.hpMul && isFinite(far.hpMul));
  assert.strictEqual(LG.stageAt(LG.stageIndex('s123-4')), 's123-4');
  assert.ok(LG.stageOpen({ 's6-10': true }, 's7-1'));
});
test('every made stage passes the same map checks as today\'s map (no fallback)', () => {
  const L = LG.GEN_LIMITS;
  for (const id of MADE) {
    const m = LG.getMap(id), s = m.stats;
    assert.ok(m.tries < 60, id + ' fell back');
    const lim = m.paths.length > 1 ? L.fork : L.single;
    s.lens.forEach(l => assert.ok(l >= lim[0] && l <= lim[1], id + ' path length ' + l));
    assert.ok(s.build >= L.build && s.near >= L.near, id + ' room to build');
  }
});
test('stages are frozen: same paths, scenery, waves, HP and towers as when they shipped', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'stages-snapshot.json'), 'utf8'));
  assert.strictEqual(Object.keys(snap).length, MADE.length);
  for (const id of MADE) {
    const m = LG.getMap(id), f = snap[id];
    assert.deepStrictEqual({ name: m.name, hp: m.hpMul, gold: m.gold, towers: m.towers.join(','), paths: m.paths, deco: m.deco, waves: m.waves }, f, id + ' changed');
  }
});
test('towers grow chapter by chapter, with the tower the chapter\'s first map gives', () => {
  assert.deepStrictEqual(LG.getMap('s1-2').towers, ['spark', 'mortar', 'frost']);
  assert.ok(LG.getMap('s2-5').towers.includes('needle') && !LG.getMap('s2-5').towers.includes('lens'));
  assert.strictEqual(LG.getMap('s5-3').towers.length, 6);
  assert.strictEqual(LG.getMap('s6-1').towers.length, 6);
});
test('each chapter ends on a boss stage, and the waves get longer through a chapter', () => {
  for (let c = 1; c <= 6; c++) {
    const boss = LG.getMap('s' + c + '-10'), last = LG.parseWave(boss.waves[boss.waves.length - 1]);
    assert.ok(last.some(g => LG.ENEMIES[g.type].boss), 'chapter ' + c + ' boss');
    assert.strictEqual(boss.sub, '챕터 보스');
    assert.ok(LG.getMap('s' + c + '-9').waves.length >= LG.getMap('s' + c + '-2').waves.length);
  }
  assert.ok(LG.parseWave(LG.getMap('s4-10').waves.slice(-1)[0]).some(g => g.type === 'lord'), 'Shadow Lord from chapter 4');
  assert.ok(!MADE.filter(id => LG.stageOf(id).chapter < 4).some(id => LG.getMap(id).waves.some(w => /L/.test(w))), 'no Shadow Lord before chapter 4');
});
test('a stage can be played, saved mid-run and continued', () => {
  const st = LG.createGame('s2-3', { seed: 5 });
  LG.build(st, 'spark', 4, 5); LG.callWave(st);
  for (let i = 0; i < 200; i++) LG.step(st, LG.DT);
  const back = LG.deserialize(LG.serialize(st));
  assert.ok(back && back.map === 's2-3' && back.towers.length === st.towers.length);
  assert.ok(LG.newTypesIn(LG.createGame('s1-2'), 1).length === 0, 'nothing new on 1-2 after the first map');
});
test('old saves keep their stars and open every stage up to the furthest map they cleared', () => {
  const d = LGS.migrate({ cleared: { 0: true, 1: true, 2: true }, stars: { 0: 3, 1: 2, 2: 1 }, best: { 0: 12 } });
  assert.strictEqual(d.stars[0], 3); assert.strictEqual(d.best[0], 12);
  const far = Math.max.apply(null, LG.STAGES.map((id, i) => d.cleared[id] ? i : -1));
  assert.strictEqual(far, 20, 'map 3 is stage 3-1');
  const open = id => LG.stageOpen(d.cleared, id);
  assert.ok(open('s1-7') && open('s2-10') && open('s3-2') && !open('s3-3'));
  assert.ok(LG.stageOpen({}, 0) && !LG.stageOpen({}, 's1-2') && LG.stageOpen({ 0: true }, 's1-2') && !LG.stageOpen({}, 'g20270101'));
});
test('the good bot wins every made stage', () => {
  const lost = MADE.filter(id => !playGame(id, 1000, 'good').win);
  assert.deepStrictEqual(lost, []);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
