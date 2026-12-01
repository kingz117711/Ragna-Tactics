import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_REGIONS, ATLAS_SIZE, filterAtlas } from '../src/atlas.js';
import { MAPS, GEAR_ITEMS, JOBS, JOB_ROLES, ROLE_LABELS, classBuilds, jobChoices, jobLineage, promotionRequirement } from '../src/data.js';
import { biomeFor } from '../src/terrain.js';

test('Renewal and expanded job branches form valid parent-linked promotion paths', () => {
  for (const [id, job] of Object.entries(JOBS)) {
    assert.ok(job.family, `${id} has a class family`);
    assert.ok(job.jobLevelCap >= 10, `${id} has a job-level cap`);
    if (job.parent) assert.ok(JOBS[job.parent], `${id} has a valid parent ${job.parent}`);
    if (id !== 'novice') assert.ok(JOB_ROLES[id] && ROLE_LABELS[JOB_ROLES[id]], `${id} has a combat role`);
  }
  assert.deepEqual(jobChoices('swordsman').map(([id]) => id).sort(), ['crusader', 'knight']);
  assert.equal(jobLineage('shadowChaser').at(-1), 'Shadow Chaser');
  assert.deepEqual(jobLineage('sura'), ['Novice', 'Acolyte', 'Monk', 'Champion', 'Sura']);
  assert.equal(promotionRequirement('runeKnight').jobLevel, 50);
  assert.equal(promotionRequirement('runeKnight').baseLevel, 99);
});

test('class families expose distinct idle build identities across the requested roster', () => {
  for (const job of ['sniper', 'ranger', 'sura', 'shadowChaser', 'archBishop']) {
    assert.ok(classBuilds(job).length >= 2, `${job} exposes multiple family builds`);
  }
  const sniperBuilds = classBuilds('sniper').map(build => build.name);
  assert.ok(sniperBuilds.some(name => /auto/i.test(name)));
  assert.ok(sniperBuilds.some(name => /falcon/i.test(name)));
  assert.ok(sniperBuilds.some(name => /trap/i.test(name)));
  assert.ok(classBuilds('sura').some(build => build.style === 'tank'));
  assert.ok(classBuilds('shadowChaser').some(build => build.rotation === 'debuff-control'));
});

test('the atlas covers each level through 150 and lists each live map once', () => {
  const entries = ATLAS_REGIONS.flatMap(region => region.destinations);
  assert.equal(entries.length, ATLAS_SIZE);
  assert.equal(ATLAS_SIZE, 81);
  assert.equal(ATLAS_REGIONS.length, 10);
  assert.equal(new Set(ATLAS_REGIONS.map(r => r.id)).size, 10);
  assert.ok(ATLAS_REGIONS.every(r => r.destinations.some(d => d.id === r.artwork)));
  assert.equal(new Set(entries.map(map => map.id)).size, ATLAS_SIZE);
  assert.ok(entries.every(map => map.name && map.note && map.min >= 1 && map.max <= 150 && map.min <= map.max));
  assert.deepEqual(filterAtlas(null, true).flatMap(region => region.destinations.map(map => map.id)).sort(), Object.keys(MAPS).sort());
  for (let level = 1; level <= 150; level++) assert.ok(filterAtlas([level, level], false).length, `Lv. ${level} has a destination`);
  assert.equal(Object.keys(MAPS).length, 81);
  for (const map of Object.values(MAPS)) {
    assert.ok((map.species || []).length >= 3, `${map.id} has at least 3 RO species`);
    assert.equal(new Set(map.species).size, map.species.length, `${map.id} species are distinct`);
    for (const item of map.loot || []) assert.ok(GEAR_ITEMS[item], map.id + ' loot ' + item);
  }
  assert.equal(filterAtlas([126,150],true).flatMap(r=>r.destinations).length, 11);
});

test('every atlas map resolves to a renderable terrain palette', () => {
  for (const [id, map] of Object.entries(MAPS)) {
    const palette = biomeFor(id);
    assert.ok(palette?.ground && palette?.fog, `${id} (${map.biome || 'legacy'}) has a ground and fog palette`);
  }
});

test('four MVPs use the owner-selected doubled-HP strong-trial baseline', async () => {
  const {MONSTERS, MVP_TEST_BASELINE}=await import('../src/data.js');
  assert.deepEqual(MVP_TEST_BASELINE,{
    baphomet:{hp:400000,atk:111},phreeoni:{hp:650000,atk:150},
    thanatos:{hp:1750000,atk:351},eremesMvp:{hp:2500000,atk:403},
  });
  for (const [id,expected] of Object.entries(MVP_TEST_BASELINE)) {
    assert.equal(MONSTERS[id].hp,expected.hp); assert.equal(MONSTERS[id].atk,expected.atk);
  }
});

test('starter field balancing uses explicitly authored species rather than one level-only profile', async () => {
  const {FIELD_MONSTER_TUNING,MONSTERS}=await import('../src/data.js');
  assert.ok(Object.keys(FIELD_MONSTER_TUNING).length>=20);
  for(const [id,row] of Object.entries(FIELD_MONSTER_TUNING)) {
    assert.ok(row.oldHp>0 && row.hp>0 && row.atk>0 && row.exp>0 && row.jobExp>0,id);
    assert.equal(MONSTERS[id].hp,row.hp);assert.equal(MONSTERS[id].atk,row.atk);
  }
  assert.notEqual(MONSTERS.poring.hp,MONSTERS.lunatic.hp);
  assert.ok(MONSTERS.scorpion.def>MONSTERS.peco.def);
  assert.ok(MONSTERS.peco.speed>MONSTERS.scorpion.speed);
});
