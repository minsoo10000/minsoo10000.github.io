'use strict';
const A = require('node:assert/strict');
const X = require('../src/engine'), S = require('../src/save');
const at = Date.UTC(2026, 11, 20, 3);

// Recreate ordinary training and the party changes preceding the long fights.
// All saves are synthetic. The browser suite uses the same snapshots.
function trainUntil(interval, stop) {
  const d = S.defaults();
  d.started = true;
  const g = X.session(d, { at });
  for (let t = 10; t <= 30000; t += 10) {
    X.step(g, 10);
    g.ev = [];
    if (t % interval === 0 && X.train(d, 100000)) X.refresh(g);
    if (stop(d)) return g;
  }
  throw Error('training fixture never reached');
}
function stalled(interval = 60) {
  const { d } = trainUntil(interval, d => d.att === 662);
  A.equal(d.cur, 20);
  d.att--; // session() starts the target attempt
  return d;
}
function playable() {
  const g = trainUntil(10, d => d.best >= 22), d = g.d;
  d.auto = false;
  X.setFloor(g, 19);
  for (let t = 0; d.att < 896 && t < 30000; t++) {
    X.step(g, 1);
    g.ev = [];
  }
  ['siru', 'noeul', 'pado'].forEach((id, i) => {
    d.party[i] = id;
    X.refresh(g);
  });
  A.equal(d.att, 899);
  return d;
}
function victory() {
  const d = stalled();
  d.party.forEach(id => { d.heroes[id].lv = id === 'morae' ? 47 : 35; });
  return Object.assign(d, { lastSeen: at - 3600000, best: 22, runBest: 22, cur: 23, att: 5840 });
}
function cases() {
  X.setClock(() => at);
  return [
    { d: stalled(), seconds: 3600, winTick: 0, reward: 30, next: 20 },
    { d: playable(), seconds: 287, winTick: 2863, reward: 343, next: 19 },
    { d: victory(), seconds: 561, winTick: 5603, reward: 97, next: 24 }
  ];
}
module.exports = { at, cases, stalled };
