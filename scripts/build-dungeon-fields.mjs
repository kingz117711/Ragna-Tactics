// Verify or rebuild simulation floor geometry in src/dungeon-fields.json against world-art layouts.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { EXPANSION_MAP_IDS } from '../src/data.js';

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));

if (!process.argv.includes('--check')) {
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const res = spawnSync(py, ['tools/world-art/build-overhaul-worlds.py'], { stdio: 'inherit' });
  if (res.status) process.exit(res.status);
}

const fields = read('src/dungeon-fields.json');
assert.deepEqual(Object.keys(fields).sort(), [...EXPANSION_MAP_IDS].sort(), 'dungeon-fields covers all 75 expansion maps');

for (const id of EXPANSION_MAP_IDS) {
  const field = fields[id];
  const layout = read('public/assets/world-art/' + id + '/layout.json');
  assert.deepEqual(field.bounds, layout.bounds, id + ' bounds');
  assert.deepEqual(field.levels, layout.levels, id + ' levels');
  assert.equal(field.walk.length, field.bounds.y * 2 + 1, id + ' walk rows');
  for (const row of field.walk) assert.equal(row.length, field.bounds.x * 2 + 1, id + ' walk width');

  const walkable = (x, y) => field.walk[y + field.bounds.y]?.[x + field.bounds.x] === '.';
  assert.ok(walkable(field.deploy.x, field.deploy.y), id + ' deploy walkable');
  const queue = [field.deploy];
  const seen = new Set([field.deploy.x + ',' + field.deploy.y]);
  for (let i = 0; i < queue.length; i++) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = queue[i].x + dx, ny = queue[i].y + dy, k = nx + ',' + ny;
      if (walkable(nx, ny) && !seen.has(k)) { seen.add(k); queue.push({ x: nx, y: ny }); }
    }
  }
  assert.ok(field.zones.length >= 3, id + ' has 3 hunt zones');
  for (const z of field.zones) {
    assert.ok(seen.has(z.x + ',' + z.y), id + ' connected to ' + z.label);
  }
}
console.log(`Verified ${EXPANSION_MAP_IDS.length} connected dungeon-fields geometries.`);
