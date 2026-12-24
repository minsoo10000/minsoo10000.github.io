// node hub/sw-stamp.test.js — the offline cache names follow the cached files (tools/stamp-sw.js). No packages.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const S = require('../tools/stamp-sw.js'), GAMES = path.resolve(__dirname, '..');

for (const w of S.WORKERS) {
  const source = fs.readFileSync(path.join(GAMES, w.file), 'utf8');
  test(w.file + ': the cache name carries the fingerprint of today\'s files', () => {
    const r = S.stamp({ check: true }).find(x => x.file === w.file);
    assert.ok(r.ok, 'run node games/tools/stamp-sw.js: ' + r.now);
  });
  test(w.file + ': every listed file exists inside games/', () => {
    const list = S.cached(w, source);
    assert.ok(list.length > 5);
    for (const f of list) assert.ok(fs.statSync(f).isFile(), f);
  });
  test(w.file + ': a change to the worker changes the fingerprint; its own name line and line endings do not', () => {
    const fp = S.fingerprint(w, source);
    assert.match(fp, /^[0-9a-f]{8}$/);
    assert.notEqual(S.fingerprint(w, source + '\n// changed'), fp);
    assert.equal(S.fingerprint(w, source.replace(w.line, () => w.make('2000-01-01', 'ffffffff'))), fp);
    assert.equal(S.fingerprint(w, source.replace(/\n/g, '\r\n')), fp);
  });
}
test('the Game Box and Moonlight Airmail cache names keep the prefixes their workers delete by', () => {
  const box = fs.readFileSync(path.join(GAMES, 'sw.js'), 'utf8'), sky = fs.readFileSync(path.join(GAMES, 'skiffstamp/sw.js'), 'utf8');
  assert.match(box, /const VERSION = '\d{4}-\d{2}-\d{2}\.[0-9a-f]{8}';/);
  assert.match(sky, /const CACHE='skiffstamp-courier-v1\.[0-9a-f]{8}';/);
  assert.ok(!/const CACHE='skiffstamp-courier-v0/.test(sky), 'v0 names make the worker reload open pages');
});
