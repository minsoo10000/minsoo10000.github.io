// The balance audit measures the journey a new player starts today, unless asked for an older route.
'use strict';
const test = require('node:test'), A = require('node:assert/strict'), B = require('../src/engine.js'), audit = require('../tools/balance-audit.js');
test('the default route is the current journey: picture walls, every brick, next stage from the save module', () => {
  const rows = audit.audit('casual', 1, 2, 'current', {});
  A.deepEqual(rows.map(r => r.n), [1, 2]);
  A.ok(rows.every(r => r.route === 'current'));
  const first = B.newGame(B.allBricksKey(B.partyJourneyKey(1, B.BASE_POOL, {})));
  A.ok(first.allBricks && first.party, 'a new journey starts on the picture walls with party balls');
  A.equal(rows[0].initialHp, first.ents.reduce((s, e) => s + e.hp + e.shield, 0), 'stage 1 is that board');
});
test('older routes stay available for comparing with earlier notes, and true/false still mean balanced/old', () => {
  A.deepEqual(audit.ROUTES, ['current', 'old', 'balanced']);
  A.equal(audit.audit('casual', 1, 1, true, {})[0].route, 'balanced');
  A.equal(audit.audit('casual', 1, 1, false, {})[0].route, 'old');
  A.throws(() => audit.audit('casual', 1, 1, 'nope', {}), /unknown route/);
});
