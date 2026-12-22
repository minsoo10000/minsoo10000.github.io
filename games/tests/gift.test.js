// games/gift.js: the daily present. Storage is a plain map here.
'use strict';
const { test } = require('node:test');
const A = require('node:assert/strict');
const G = require('../gift.js');
const map = new Map();
globalThis.GAMEBOX_STORE = { getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, v) };

test('one stamp a day, a missed day loses nothing, seven then round again', () => {
  const day = n => new Date(2026, 11, n, 12);
  A.equal(G.claim('t', day(1)), 1);
  A.equal(G.claim('t', day(1)), null);
  A.equal(G.state('t', day(1)).claimable, false);
  A.equal(G.claim('t', day(2)), 2);
  A.equal(G.claim('t', day(9)), 3);                  // a week away: still the next stamp
  for (let n = 10; n < 14; n++) G.claim('t', day(n));
  A.equal(G.claim('t', day(14)), 1);                 // the eighth visit starts the next row
  A.equal(G.claim('t', day(3)), null);               // a clock turned back gives nothing
});

test('a damaged record starts again instead of failing', () => {
  map.set(G.KEY + 'x', '{bad');
  A.equal(G.state('x').day, 1);
  A.equal(G.state('x').claimable, true);
});
