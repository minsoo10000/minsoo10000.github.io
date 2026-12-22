'use strict';
const A = require('node:assert/strict');
const C = require('node:crypto');
const E = require('../src/engine');
const S = require('../src/save');
const F = require('./fixtures/decision-baseline.json');

// The deployed engine intentionally records a local calendar day. Pin each
// golden run's zone explicitly; the contributor/CI machine's default is irrelevant.
const originalTZ = process.env.TZ;
E.setClock(() => F.at);
try {
  A.equal(new Date(F.at).toISOString(), F.instant);
  for (const zone of F.zones) {
    process.env.TZ = zone.tz;
    A.equal(E.dayKey(new Date(F.at)), zone.localDay, zone.tz + ' fixture local date');
    for (const {n, sha256} of zone.rows) {
      const d = S.migrate(null);
      d.best = d.runBest = n - 1;
      d.cur = d.att = n;
      d.heroes.bori.lv = d.heroes.doto.lv = 10 + n;
      d.auto = false;
      // Additive default-OFF UI settings are not part of the frozen pre-feature combat state.
      A.equal(d.autoMerge.enabled, false);
      delete d.autoMerge;
      A.equal(Object.keys(d.care).length, 0);   // 2.7: which parts the big button does, empty by default
      delete d.care;
      const g = E.session(d, {at: F.at});
      E.step(g, F.seconds);
      A.equal(C.createHash('sha256').update(JSON.stringify(g)).digest('hex'), sha256,
        zone.tz + ' baseline full combat state ' + n);
    }
  }
} finally {
  if (originalTZ === undefined) delete process.env.TZ;
  else process.env.TZ = originalTZ;
  E.setClock(null);
}
console.log('PASS 60 complete frozen deployed battle/RNG/session states in KST and UTC, no full-bag policy triggered');
