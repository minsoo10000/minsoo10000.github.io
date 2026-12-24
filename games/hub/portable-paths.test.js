// node hub/portable-paths.test.js — no script under games/ points at one person's machine (a Windows drive, a home
// folder or a mounted project folder). Tests and tools find playwright-core normally and write to os.tmpdir().
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const GAMES = path.resolve(__dirname, '..'), BAD = /['"`](?:[A-Za-z]:[\\/]|\/Users\/|\/home\/|\/mnt\/)/;
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.(c?js|mjs)$/.test(e.name) && p !== path.join(GAMES, '3d', 'g3d.js')) yield p;
  }
}
test('scripts and tests use no machine-specific absolute paths', () => {
  const found = [];
  for (const f of files(GAMES)) fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (BAD.test(line)) found.push(path.relative(GAMES, f) + ':' + (i + 1)); });
  assert.deepEqual(found, [], 'use playwright-core / os.tmpdir() / an environment variable instead');
});
