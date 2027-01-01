import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createRun, restore, snapshot } from '../core.mjs';
import { newMeta, checkBackup } from '../meta.mjs';
const HubBackup = createRequire(import.meta.url)('../../hub/backup.js');
const check = (k, d, current) => checkBackup(k, d, current, restore);
const plan = (key, value, current = null) => HubBackup.plan(key, JSON.stringify(value), current, null, check);

test('a saved run is read by the game rules before it is restored', () => {
  const s = snapshot(createRun(0, {}, 'backup'));
  const r = plan('walls-at-dawn.run.v2', { ...s, extra: 'dropped' });
  assert.ok(r.ok);
  assert.deepEqual(JSON.parse(r.raw), s);
  assert.equal(plan('walls-at-dawn.run.v2', { ...s, tick: 0.5 }).ok, false);
});
test('restoring progress never takes any away', () => {
  const here = { ...newMeta(), earned: 90, stars: [3, 1, 0, 0, 0] }, file = { ...newMeta(), earned: 40, stars: [1, 2, 0, 0, 0] };
  file.up.wall = 2;
  const merged = JSON.parse(plan('walls-at-dawn.v2', file, JSON.stringify(here)).raw);
  assert.deepEqual([merged.earned, merged.stars, merged.up.wall], [90, [3, 2, 0, 0, 0], 2]);
  assert.equal(plan('walls-at-dawn.v2', { v: 2, earned: -1 }).ok, false);
});
test('a backup made by the first version still restores; unknown keys do not', () => {
  assert.equal(plan('walls-at-dawn.solo.v1', { version: 1, tick: 3 }).ok, true);
  assert.equal(plan('walls-at-dawn.room.v1', { token: 'synthetic' }).ok, false);
});
