import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_REGIONS, ATLAS_SIZE, filterAtlas } from '../src/atlas.js';
import { MAPS, FIELD_MONSTER_TUNING, GEAR_ITEMS, JOBS, JOB_ROLES, ROLE_LABELS, classBuilds, jobChoices, jobLineage, promotionRequirement } from '../src/data.js';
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
  const sniperBuilds = new Map(classBuilds('sniper').map(build => [build.id,build]));
  assert.equal(sniperBuilds.get('sniper-auto')?.rotation,'rapid-crit');
  assert.ok(sniperBuilds.get('sniper-auto')?.skills.includes('Target Mark'));
  assert.equal(sniperBuilds.get('sniper-falcon')?.rotation,'falcon-proc');
  assert.ok(sniperBuilds.get('sniper-falcon')?.skills.includes('Falcon Assault'));
  assert.equal(sniperBuilds.get('sniper-traps')?.rotation,'trap-zone');
  assert.ok(sniperBuilds.get('sniper-traps')?.skills.includes('Ankle Snare'));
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

// ---------------------------------------------------------------------------
// Species tuning: every placed normal species must have coherent, level-scaled
// stats. This does not claim the numbers are final balance; it pins the two
// failure modes a data pass actually produced: a species whose stats came from a
// different level than the one it advertises, and a spread so wide that the same
// field hands out both free kills and walls.
// Hand-authored originals whose numbers come from their own first pass, not a
// curve. Every entry here is visible in src/data.js's MONSTERS literal; do not
// add a curve-generated species to this list to make the test pass.
const HAND_AUTHORED = new Set(['thiefBug', 'tarou', 'marse', 'obeaune', 'martin',
  'skeletonWorker', 'zombie', 'skeleton', 'scorpion', 'peco', 'poring', 'fabre', 'willow', 'chocho']);

test('every placed normal species carries stats coherent with its own level', async () => {
  const { PLACED_MONSTERS, MONSTERS, MAPS } = await import('../src/data.js');
  const offenders = [];
  // The first-pass authored starter species keep their identity on purpose and
  // predate the curve, so they are the only documented exceptions.
  for (const kind of PLACED_MONSTERS) {
    const m = MONSTERS[kind];
    if (!m || m.mvp || FIELD_MONSTER_TUNING[kind] || HAND_AUTHORED.has(kind)) continue;
    if (!Number.isInteger(m.level) || m.level < 1) { offenders.push(`${kind} has no level`); continue; }
    if (!(m.hp > 0) || !(m.atk > 0)) { offenders.push(`${kind} has no hp/atk`); continue; }
    // HP is the cleanest curve fingerprint: every curve-generated species uses
    // (80 + 13L + .13L^2) x band, and being off by more than the miniboss 2.35x
    // means the numbers came from a different level than the advertised one.
    const expected = 80 + m.level * 13 + m.level ** 2 * 0.13;
    const ratio = m.hp / expected;
    const band = m.miniBoss ? 2.35 : 1;
    if (Math.abs(ratio / band - 1) > 0.25) offenders.push(`${kind} ${m.hp}hp at level ${m.level} (${ratio.toFixed(2)}x curve)`);
  }
  assert.deepEqual(offenders, [], 'species stats disagree with their declared level');
  // Roster-species overrides are the case that regressed: the tuned levels were
  // written to the monster but not to its `level` field.
  for (const [kind, level] of [['merman', 31], ['nineTail', 23], ['kapha', 37]]) {
    assert.equal(MONSTERS[kind].level, level, `${kind} lost its tuned level`);
  }
});

test('a field never mixes a level-1 monster with a level-100 one', async () => {
  const { MAPS, MONSTERS } = await import('../src/data.js');
  const offenders = [];
  for (const map of Object.values(MAPS)) {
    if (map.boss) continue;
    const levels = (map.species || []).map(k => MONSTERS[k]?.level).filter(Boolean);
    if (!levels.length) continue;
    if (Math.max(...levels) - Math.min(...levels) > 45) offenders.push(`${map.id}: ${levels.join('/')}`);
  }
  assert.deepEqual(offenders, [], 'a field mixes monsters from incompatible level bands');
});
