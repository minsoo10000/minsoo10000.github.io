// Tests that protect old saves, old share codes and the daily challenge rules.
// Run: node tests/longevity.test.js   (no packages needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LG = require('../src/engine.js');
const LGS = require('../src/save.js');
const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}

console.log('save data');
test('a v1 save from the launch version migrates and keeps everything', () => {
  const d = LGS.migrate(fx('save-v1.json'));
  assert.strictEqual(d.schema, LGS.SCHEMA);
  assert.deepStrictEqual(d.stars, { 0: 3, 1: 2 });
  assert.strictEqual(d.best[0], 14);
  assert.strictEqual(d.sound, true);
  assert.strictEqual(d.dmg, false);
  assert.deepStrictEqual(d.daily, {});
  assert.strictEqual(d.futureField, 'keep me', 'unknown fields survive');
});
test('garbage, null and wrong types fall back to defaults without throwing', () => {
  for (const bad of [null, '', '{', '[]', '42', JSON.stringify({ stars: 'x', daily: 5 })]) {
    const d = LGS.migrate(bad);
    assert.strictEqual(typeof d.stars, 'object');
    assert.strictEqual(typeof d.daily, 'object');
  }
});
test('a save written by a newer version keeps its higher schema number', () => {
  const d = LGS.migrate({ schema: 99, stars: { 0: 1 }, newThing: [1, 2] });
  assert.strictEqual(d.schema, 99);
  assert.deepStrictEqual(d.newThing, [1, 2]);
});
test('every schema below the current one has a migration step', () => {
  for (let v = 1; v < LGS.SCHEMA; v++) assert.strictEqual(typeof LGS.MIGRATIONS[v], 'function', 'missing migration ' + v);
});
test('daily records are trimmed so the save cannot grow forever', () => {
  const d = LGS.defaults();
  for (let i = 0; i < 300; i++) d.daily[20270000 + i] = { s: i, c: '' };
  LGS.trimDaily(d);
  assert.strictEqual(Object.keys(d.daily).length, 120);
  assert.ok(d.daily[20270299], 'newest kept');
});
test('backup round trip restores both keys and migrates the old save', () => {
  const store = { [LGS.KEY]: fx('save-v1.json').trim(), [LGS.RUN_KEY]: LG.serialize(LG.createGame(0,{rules:1,seed:3})) };
  const text = LGS.makeBackup(k => store[k], Date.UTC(2030, 0, 1));
  const r = LGS.readBackup(text);
  assert.ok(r.ok);
  assert.strictEqual(r.entries[LGS.RUN_KEY], store[LGS.RUN_KEY]);
  assert.strictEqual(JSON.parse(r.entries[LGS.KEY]).schema, LGS.SCHEMA);
  assert.strictEqual(r.createdAt, '2030-01-01T00:00:00.000Z');
});
test('a whole-hub backup is accepted; other apps and broken text are refused', () => {
  const hub = JSON.stringify({ app: 'games-box', format: 1, data: { [LGS.KEY]: fx('save-v1.json').trim(), 'diceDungeon.v1': '{}'  } });
  const r = LGS.readBackup(hub);
  assert.ok(r.ok); assert.deepStrictEqual(Object.keys(r.entries), [LGS.KEY]);
  assert.strictEqual(LGS.readBackup('{"data":{"other":"1"}}').err, 'empty');
  assert.strictEqual(LGS.readBackup('not json').err, 'json');
  assert.strictEqual(LGS.readBackup(JSON.stringify({ data: { [LGS.KEY]: 5 } })).err, 'value');
});
test('an in-progress run saved before the daily challenge still loads', () => {
  const st = LG.createGame(0, { seed: 3 }); delete st.salt; delete st.daily; delete st.tick;
  const back = LG.deserialize(JSON.stringify(st));
  assert.ok(back); assert.strictEqual(back.salt, null); assert.strictEqual(back.daily, 0); assert.strictEqual(back.tick, 0);
});

console.log("today's challenge");
test('date keys: real dates only, leap years handled, works past 2040', () => {
  assert.strictEqual(LG.dayKey(new Date(2026, 11, 18)), 20261218);
  assert.ok(LG.validDayKey(20400229)); assert.ok(!LG.validDayKey(20390229)); assert.ok(!LG.validDayKey(20261301));
  assert.ok(LG.validDayKey(20991231));
});
test('rules are the same every time for a date and differ across dates', () => {
  assert.deepStrictEqual(LG.dailyRule(20300101), LG.dailyRule(20300101));
  const seen = new Set();
  for (let d = 1; d <= 28; d++) seen.add(JSON.stringify(LG.dailyRule(20270200 + d)));
  assert.ok(seen.size > 20);
});
test('every daily challenge for 15 years has 4 towers including one that hits the air', () => {
  const start = new Date(2026, 11, 18);
  for (let i = 0; i < 365 * 15; i += 3) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    for (const rules of [2, 3]) {
      const r = LG.dailyRule(LG.dayKey(d), rules);
      assert.strictEqual(r.towers.length, 4);
      assert.ok(r.towers.some(t => LG.TOWERS[t].air && t !== 'hive'));
      assert.ok(LG.getMap(r.map));
    }
  }
});
test('the daily challenge rules match the frozen snapshot (old share codes depend on it)', () => {
  const snap = JSON.parse(fx('rules-snapshot.json'));
  // rules 2 (LG1 and LG2 codes) keep the campaign map the snapshot was taken with
  assert.deepStrictEqual(LG.dailyRule(20261218, 2), snap.dailyRule20261218);
  assert.deepStrictEqual(LG.dailyRule(20400229, 2), snap.dailyRule20400229);
  assert.deepStrictEqual(LG.endlessWave(0, 7), snap.endless0w7, 'plain endless waves unchanged');
});
test('a share code made in Dec 2026 still re-simulates to the same score', () => {
  const code = fx('share-20261218.txt').trim();
  const v = LG.verifyShare(code);
  assert.ok(v.ok, JSON.stringify(v));
  assert.strictEqual(v.score, JSON.parse(fx('rules-snapshot.json')).shareScore);
});
test('a faked score is caught even when the checksum is recomputed', () => {
  const code = fx('share-20261218.txt').trim();
  const body = code.slice(0, code.lastIndexOf('-')).replace(/^(LG1-\d+-)(\d+)/, (m, a, b) => a + (+b + 7));
  const forged = body + '-' + (LG.hashSeed(body) >>> 0).toString(36);
  assert.ok(LG.parseShare(forged), 'forged code parses');
  assert.strictEqual(LG.verifyShare(forged).ok, false);
  assert.strictEqual(LG.parseShare(code.replace(/.$/, c => c === '0' ? '1' : '0')), null, 'typo is rejected');
});
test('move log survives save and continue', () => {
  const st = LG.dailyGame(20261218);
  LG.callWave(st); for (let i = 0; i < 300; i++) LG.step(st, LG.DT);
  const back = LG.deserialize(LG.serialize(st));
  assert.deepStrictEqual(back.log, st.log); assert.strictEqual(back.tick, 300); assert.strictEqual(back.daily, 20261218);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

for(const value of ['not json','null','[]','7']) { assert.equal(LGS.readBackup(JSON.stringify({data:{[LGS.KEY]:value}})).err,'value');assert.equal(LGS.readBackup(JSON.stringify({data:{[LGS.RUN_KEY]:value}})).err,'value'); }

for(const inner of [{},{otherApp:true},{cleared:[]},{stars:{},shards:-1}])assert.equal(LGS.readBackup(JSON.stringify({data:{[LGS.KEY]:JSON.stringify(inner)}})).err,'value');
for(const inner of [{},{v:1},{v:1,map:0},{...LG.createGame(0),queue:{}},{...LG.createGame(0),towers:[{}]}])assert.equal(LGS.readBackup(JSON.stringify({data:{[LGS.RUN_KEY]:JSON.stringify(inner)}})).err,'value');
const oldRun=LG.createGame(0,{seed:3});delete oldRun.rules;delete oldRun.salt;delete oldRun.daily;delete oldRun.tick;assert.ok(LGS.readBackup(JSON.stringify({data:{[LGS.RUN_KEY]:JSON.stringify(oldRun)}})).ok);
