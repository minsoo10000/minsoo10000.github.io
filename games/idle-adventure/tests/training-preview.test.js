'use strict';
const assert = require('node:assert/strict');
const IA = require('../src/engine.js'), S = require('../src/save.js');
for (const gold of [0, 9, 10, 11, 100, 9999, 1e20]) {
  for (const limit of [0, 1, 30, 100000]) {
    const d = S.migrate(null); d.gold = gold;
    const before = JSON.stringify(d), p = IA.trainPreview(d, limit);
    assert.equal(JSON.stringify(d), before, 'preview mutates live save');
    const copy = JSON.parse(before), n = limit ? IA.train(copy, limit) : 0;
    assert.equal(p.n, n); assert.equal(p.gold, copy.gold); assert.equal(p.after, IA.power(copy));
    assert.equal(p.heroes.reduce((n, h) => n + h.n, 0), n);
  }
}
console.log('training preview: 28 exact projections and unchanged source PASS');
