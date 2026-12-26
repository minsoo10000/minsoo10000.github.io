'use strict';
const assert = require('node:assert/strict');
const IA = require('../src/engine.js'), S = require('../src/save.js'), L = require('../src/i18n.js');
const fresh = () => { const d = S.migrate(null); d.created = 77; return d; };
const copy = d => JSON.parse(JSON.stringify(d));
let now = Date.UTC(2026, 11, 19, 3), passed = 0;
IA.setClock(() => now);
function test(name, run) { run(); passed++; console.log('ok', name); }
try {
  test('a delayed first return at stage 130 no longer awards half a million times permanent strength', () => {
    const d = fresh(); d.runBest = d.best = 130;
    assert.equal(IA.returnPotential(d), 2068950);
    assert.equal(IA.returnGain(d), 16);
    assert.equal(IA.homeBoost(d), 5);
    assert.ok(1 + .25 * IA.returnPotential(d) > 500000, 'fixture reproduces the old reward defect');
    const before = JSON.stringify(d); IA.homeBoost(d); IA.returnGain(d);
    assert.equal(JSON.stringify(d), before, 'preview is read only');
  });
  test('ordinary returns preserve the original reward and three trips remain meaningful', () => {
    const d = fresh(), observed = [];
    for (const stage of [25, 29, 37]) {
      d.runBest = stage; d.best = Math.max(d.best, stage);
      const potential = IA.returnPotential(d), before = IA.starPow(d.star), gain = IA.returnGain(d);
      assert.equal(gain, potential, 'ordinary current-strength reward remains unchanged at ' + stage);
      assert.equal(IA.goHome(d), gain);
      const boost = IA.starPow(d.star) / before; observed.push(boost);
      assert.ok(boost >= 1.5 && boost <= 3, 'a noticeable, bounded ordinary trip');
    }
    assert.equal(d.returns, 3); assert.equal(d.star, 37);
    assert.equal(observed.length, 3);
  });
  test('three consecutive very deep trips cannot reproduce the initial runaway but total growth has no permanent ceiling', () => {
    const d = fresh(); let previous = 1;
    for (let i = 0; i < 3; i++) {
      d.runBest = d.best = 130;
      const multiplier = IA.homeBoost(d); assert.ok(multiplier > 1 && multiplier <= 5);
      IA.goHome(d); const current = IA.starPow(d.star);
      assert.ok(current > previous && current <= previous * 5); previous = current;
    }
    assert.equal(IA.starPow(d.star), 125);
    d.star = 1e12; d.runBest = d.best = 1000;
    const old = IA.starPow(d.star); IA.goHome(d);
    assert.ok(IA.starPow(d.star) > old && d.star > 1e12, 'late game is not globally capped');
    assert.ok(IA.starPow(d.star) / old <= 5 + Number.EPSILON * 5);
  });
  test('old oversized rewards and every already-owned asset survive migration unchanged', () => {
    const d = fresh(); d.star = 2068950; d.returns = 1; d.best = 130;
    d.gold = 54321; d.embers = 121; d.heroes.bori.lv = 82; d.heroes.bori.st = 9;
    d.heroes.bori.g.w = { id: 23, s: 'w', r: 3, l: 130, v: 345, v2: 1 };
    d.camp = { fire: 3, purse: 4, seat: 1 }; d.bond.bori = 4000;
    d.awake.bori = 4; d.copies.bori = 13; d.shiny.bori = 2;
    const saved = JSON.stringify(d), after = S.migrate(saved);
    for (const key of ['star','returns','best','gold','embers','heroes','camp','bond','awake','copies','shiny']) {
      assert.deepEqual(after[key], d[key], 'preserve ' + key);
    }
    assert.equal(JSON.stringify(d), saved, 'migration does not mutate the supplied save');
  });
  test('the level reset and retained assets are unchanged by the reward correction', () => {
    const d = fresh(); d.best = d.runBest = 130; d.heroes.bori.lv = d.heroes.doto.lv = 100;
    d.gold = 9000; d.embers = 21; d.heroes.bori.g.w = { id: 8, s: 'w', r: 2, l: 30, v: 120 };
    const keep = copy(d.heroes.bori.g), best = d.best;
    assert.equal(IA.goHome(d), 16); assert.equal(d.cur, 1); assert.equal(d.runBest, 0);
    assert.equal(d.gold, 0); assert.equal(d.best, best); assert.ok(d.embers >= 21);
    assert.equal(d.heroes.bori.lv, 1); assert.equal(d.heroes.doto.lv, 1);
    assert.deepEqual(d.heroes.bori.g, keep);
  });
  test('reward is monotone with depth and bounded at extreme stages, existing stars and weekly bonuses', () => {
    for (const star of [0, 16, 96, 1000, 2068950, 1e12, 1e299, 1e300]) {
      const d = fresh(); d.star = star; let last = 0;
      for (const stage of [0,19,20,21,25,29,39,59,99,130,1000,1000000]) {
        d.runBest = stage; const g = IA.returnGain(d), boost = IA.homeBoost(d);
        assert.ok(Number.isFinite(g) && g >= last && g <= IA.BIG);
        assert.ok(Number.isFinite(boost) && boost >= 1 && boost <= 5 + 1e-12);
        last = g;
      }
    }
    for (let i = 0; i < 8; i++) {
      now = Date.UTC(2026, 11, 19, 3) + i * 7 * 864e5;
      const d = fresh(); d.runBest = 130;
      assert.ok(IA.homeBoost(d) <= 5);
    }
    now = Date.UTC(2026, 11, 19, 3);
  });
  test('Korean and English separate permanent and cumulative bonus from reset current levels', () => {
    for (const lang of ['ko','en']) {
      L.setLang(lang);
      const text = L.t('home.tripGain') + ' ' + L.t('home.permanent') + ' ' + L.t('home.previewOnly') + ' ' + L.t('home.diminish') + ' ' + L.t('home.reset');   // the page always lists what starts over
      assert.ok(!/undefined|NaN/.test(text));
      assert.ok(lang === 'ko' ? /영구/.test(text) && /누적/.test(text) && /레벨/.test(text) : /Permanent/.test(text) && /Total/.test(text) && /levels/.test(text));
    }
    L.setLang('ko');
  });
} finally { IA.setClock(null); }
console.log(passed + ' home balance checks passed');
