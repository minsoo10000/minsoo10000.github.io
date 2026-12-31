// New journeys start on 9 keys: the same walls as 8 keys for the first land, tougher after it. 8 keys never change.
'use strict';
const A = require('assert'), B = require('../src/engine.js');
const raw = n => B.partyJourneyKey(n, B.BASE_POOL, {}), hp = st => st.ents.reduce((t, e) => t + e.hp, 0);
for (const n of [1, 5, 10]) A.equal(hp(B.newGame(B.hardKey(raw(n)))), hp(B.newGame(B.evenKey(raw(n)))), 'first land ' + n);
for (const n of [11, 25, 60]) { const r = hp(B.newGame(B.hardKey(raw(n)))) / hp(B.newGame(B.evenKey(raw(n)))); A.ok(r > Math.pow(1.04, n - 10) * 0.9, 'stage ' + n + ' x' + r); }
const st = B.newGame(B.hardKey(raw(12))); st.over = true; st.cause = 'clear';
A.equal(B.nextChainKey(st)[0], '9', 'the journey stays on its rules');
A.equal(B.partyKeyOf(B.hardKey(raw(12))), B.hardKey(raw(12)), 'a saved journey keeps its key');
A.equal(B.partyKeyOf(B.evenKey(raw(12))), B.evenKey(raw(12)), 'a journey saved before this is not made harder');
A.equal(B.newGame('9' + raw(3).slice(1)), null);
const done = B.newGame(B.hardKey(raw(1))); for (let i = 0; i < 40 && !done.over; i++) { if (done.phase === 'pick') B.input(done, 'X'); else B.shoot(done, 40 + i * 13 % 100); }
if (done.over) A.ok(B.parseShare(B.shareCode(done)), 'a challenge code of a new journey reads back');
console.log('PASS late walls: first land unchanged, later stages tougher, older journeys and codes kept');
