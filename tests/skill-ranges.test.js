// Every attack skill's reach has to come from the real Ragnarok Online number.
//
// The bug this locks down: the catalog was authored without a spatial field on
// most rows, so `skillReach` fell back to the character's basic-attack range and
// Soul Destroyer, Fire Bolt, Arrow Vulcan, Acid Demonstration and about sixty
// other ranged skills all resolved as melee. These tests read the compiled
// registry (`src/skill-ranges.json`) and the live catalog together, so a skill
// that loses its range fails here before a player ever presses the key.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS, JOBS, SKILLS, SKILL_RANGES, STEP, MAPS} from '../src/data.js';
import {command, createGame, manualSkillAim, stats, tick} from '../src/sim.js';

const ATTACK_SHAPES = ['strike', 'area', 'ground', 'taunt'];
const DASHES = new Set(['sc_dimensional_door', 'ranger_warg_dash', 'ranger_detonator']);
// Axe Boomerang is the one class-weapon check in this list, so the fixture hands
// the Mechanic a real axe instead of testing the error path.
const AXE_WEAPON = Object.keys(GEAR_ITEMS).find((id) => /^(Two-Handed Axe|One-Handed Axe)$/i.test(GEAR_ITEMS[id]?.kind ?? ''));
const WEAPON_IDS = new Set(['axe_boomerang']);
const attackSkills = Object.entries(SKILLS).filter(([, def]) => ATTACK_SHAPES.includes(def.shape));

test('the compiled registry is usable: it pins its source and covers every attack skill it names', () => {
  assert.equal(SKILL_RANGES.source.repo, 'rathena/rathena');
  assert.equal(SKILL_RANGES.source.path, 'db/re/skill_db.yml');
  assert.match(SKILL_RANGES.source.sha256, /^[0-9a-f]{64}$/);
  assert.ok(SKILL_RANGES.skills.length > 150, 'a partial registry would leave skills on the melee fallback');
  for (const row of SKILL_RANGES.skills) {
    assert.ok(SKILLS[row.id], `${row.id} is in the range registry but not in the catalog`);
    assert.ok(Number.isInteger(row.cells), `${row.id} has no cell count`);
    assert.ok(row.reach > 0, `${row.id} resolves to a zero reach`);
    // 14 is the client's clamp on a server-side cast range, plus the 2.6 melee
    // envelope, so nothing may exceed that once the cell is converted.
    assert.ok(row.reach <= SKILL_RANGES.units.meleeEnvelope + 14 * SKILL_RANGES.units.cell + 1e-9,
      `${row.id} is past the 14-cell clamp`);
    assert.ok(Math.abs(row.cells) <= SKILL_RANGES.units.maxCells, `${row.id} claims more than 14 cells`);
  }
});

test('the registry orders the ladder by cells: a longer RO cast range is a longer Tactics reach', () => {
  const byCells = new Map();
  for (const row of SKILL_RANGES.skills) {
    if (row.cells === 0 || row.cells < 0) continue; // self sweep / weapon-plus-N
    const previous = byCells.get(row.cells);
    if (previous != null) assert.equal(row.reach, previous, `${row.id}: same cell count, different reach`);
    byCells.set(row.cells, row.reach);
  }
  const cells = [...byCells.keys()].sort((a, b) => a - b);
  assert.ok(cells.length >= 5, 'the explicit-range ladder should span several RO tiers');
  for (let i = 1; i < cells.length; i++) {
    assert.ok(byCells.get(cells[i]) > byCells.get(cells[i - 1]),
      `${cells[i]} cells must reach further than ${cells[i - 1]}`);
  }
  // The examples the player actually notices.
  assert.ok(SKILLS.fire_bolt.range > SKILLS.soul_destroyer.range, 'a 9-cell bolt outranges a 4-cell shockwave');
  assert.ok(SKILLS.cross_ripper_slasher.range > SKILLS.cross_impact.range, '13 cells outranges 7');
});

test('no non-melee attack skill is authored shorter than the melee envelope it replaces', () => {
  // A skill that is not self-centred, not a dash and not a 1-cell melee poke
  // (Bash, Back Stab, Mammonite are negative one-cell rows) must leave melee.
  // The per-class floor (skill > your own basic attack) is enforced by the
  // behavioural tests below, because it depends on the character, not the row.
  const broken = [];
  for (const row of SKILL_RANGES.skills) {
    if (Math.abs(row.cells) <= 1 || DASHES.has(row.id)) continue;
    if (!(row.reach >= SKILL_RANGES.units.meleeEnvelope - 1e-9)) broken.push(`${row.id}: ${row.reach}`);
  }
  assert.deepEqual(broken, []);
});

test('the user\'s example: Soul Destroyer is a 4-cell ranged hit, not a melee strike', () => {
  const def = SKILLS.soul_destroyer;
  assert.equal(def.roSkill, 'ASC_BREAKER');
  assert.equal(def.cells, 4);
  assert.ok(def.range > JOBS.assassinCross.range, 'Soul Destroyer must outreach a katar swing');
  // 4 cells converts to 3.9 units: past the 2.6 melee envelope, and the runtime
  // raises it to the Assassin Cross's own swing + 0.5 (1.8 + 0.5 = 2.3 here).
  assert.equal(def.range, 3.9);
});

test('self-centred RO skills stay at the melee envelope instead of inheriting a weapon', () => {
  for (const id of ['magnum_break', 'frost_nova', 'meteor_assault', 'meteor_assault_cross', 'rolling_cutter']) {
    const def = SKILLS[id];
    assert.equal(def.cells, 0, `${id} should be a self-centred RO sweep`);
    assert.ok(def.range <= 2.6 + 1e-9, `${id} should not reach past the caster`);
  }
});

test('negative RO ranges stay ranged: the weapon range plus N cells still beats melee', () => {
  for (const id of ['double_strafe', 'arrow_repel', 'gun_tracking', 'rl_mass_spiral', 'rl_anti_material_blast']) {
    assert.ok(SKILLS[id].cells < 0, `${id} should keep the signed RO value`);
    assert.ok(SKILLS[id].range > 2.6, `${id} should be authored as ranged`);
  }
});

test('rank-scaled RO ranges expose their ladder and the trained reach is the authored one', () => {
  const grimtooth = SKILLS.grimtooth;
  assert.ok(grimtooth.rangeByRank, 'Grimtooth scales from 3 to 7 cells by rank');
  const ranks = Object.keys(grimtooth.rangeByRank).map(Number).sort((a, b) => a - b);
  assert.deepEqual(ranks, [1, 2, 3, 4, 5]);
  // Rank 1 of Grimtooth is RO's 3-cell throw and rank 5 is its 7-cell throw.
  assert.equal(grimtooth.rangeByRank[1], 3.5, 'rank 1 is RO\'s 3-cell throw');
  assert.equal(grimtooth.range, 5.2);
  assert.equal(grimtooth.rangeByRank[5], 5.2, 'rank 5 is RO\'s 7-cell throw');
  // The catalog advertises maximum reach; a real cast uses the learned rank.
  assert.equal(grimtooth.range, grimtooth.rangeByRank[ranks.at(-1)]);
  const ladder = ranks.map((rank) => grimtooth.rangeByRank[rank]);
  for (let i = 1; i < ladder.length; i++) {
    assert.ok(ladder[i] >= ladder[i - 1], 'each rank must reach at least as far as the one before it');
  }
});

// ---------------------------------------------------------------------------
// Behavioural checks: a ranged skill must actually land from range in the sim.
// ---------------------------------------------------------------------------
// A ranged skill must land on a foe that is beyond the character's swing but
// inside its declared reach, without the character walking into melee first.
for (const [id, job, gear] of [['soul_destroyer', 'assassinCross'], ['fire_bolt', 'mage'],
  ['arrow_vulcan', 'clown'], ['creator_acid', 'creator'], ['ac_owl', 'archer'],
  ['grimtooth', 'assassin'], ['axe_boomerang', 'mechanic']]) {
  test(`${id} lands from beyond melee reach`, () => {
    const s = createGame(170);
    const c = s.characters[0];
    const def = SKILLS[id];
    const skills = {[id]: 5};
    const walk = (d) => { for (const [pre, rank] of d.prereq) { skills[pre] = Math.max(rank, skills[pre] ?? 0); walk(SKILLS[pre]); } };
    walk(def);
    Object.assign(c, {job, level: 145, jobLevel: JOBS[job].jobLevelCap, skills,
      activeSkills: [id], activeSkill: id, autoBuffEnabled: false});
    const weapon = gear ?? AXE_WEAPON;
    if (WEAPON_IDS.has(id)) {
      assert.ok(GEAR_ITEMS[weapon], `${id} needs its real weapon`);
      c.gear.weapon = {itemId: weapon, uid: 'qa-weapon', refine: 0, cards: [], affixes: []};
    }
    const mapId = 'meadow';
    const send = (type, extra = {}) => command(s, {type, ids: [c.id], mapId, ...extra});
    assert.equal(send('deploy'), null);
    const before = stats(c);
    c.hp = before.hp;
    c.sp = before.sp;
    // Live reach is the compiled RO reach, raised to this character's own basic
    // attack + 0.5 (see skillRange in sim.js). Place the foe at the far end of
    // it, and past the swing either way.
    const reach = Math.max(def.range, before.range + 0.5);
    const at = Math.max(before.range + 0.45, reach - 0.5);
    assert.ok(at <= reach && at > before.range, `${id}: ${at} should sit inside ${reach} and outside ${before.range}`);
    const [mob, spare] = s.maps[mapId].monsters.filter((m) => !m.isElite && !m.isMiniBoss && !m.isFieldMvp);
    const home = {x: c.x, y: c.y};
    Object.assign(mob, {x: home.x + at, y: home.y, hp: 1e7, timer: 1e6, targetId: null,
      statuses: {stun: {remaining: 30, potency: 0, sourceId: c.id}}});
    s.maps[mapId].monsters = spare ? [mob, spare] : [mob];
    if (spare) Object.assign(spare, {x: home.x + 30, y: home.y + 30, hp: 1e7, timer: 1e6, targetId: null});

    // Manual aim: the shot is legal from here and illegal from one unit further.
    assert.equal(send('manual-hotbar-slot', {slot: 0, skillId: id}), null);
    const aim = manualSkillAim(c, id) === 'ground' ? {point: {x: mob.x, y: mob.y}} : {targetId: mob.id};
    assert.equal(send('manual-skill', {skillId: id, ...aim}), null, 'the skill should accept a target inside its range');
    for (let i = 0; i < 75 && mob.hp === 1e7; i++) tick(s, STEP, {idleMaps: idleMaps(s, mapId)});
    assert.ok(mob.hp < 1e7, `${id} never damaged the foe inside its reach`);
    assert.deepEqual({x: c.x, y: c.y}, home, `${id} must not walk into melee to land`);

    // And the same aim from outside the reach is refused without spending SP.
    c.cooldown = 0;
    c.skillTimers = {};
    c.cast = null;
    Object.assign(mob, {x: home.x + reach + 6, y: home.y, hp: 1e7});
    const sp = c.sp;
    const far = manualSkillAim(c, id) === 'ground' ? {point: {x: mob.x, y: mob.y}} : {targetId: mob.id};
    assert.match(send('manual-skill', {skillId: id, ...far}), /out of range/i);
    assert.equal(c.sp, sp, 'an out-of-range cast must not spend SP');
  });
}

test('every class\'s attack skills carry a real RO distance, and none is left on the melee fallback', () => {
  const classes = new Set();
  for (const [, def] of attackSkills) classes.add(def.job);
  const uncovered = attackSkills.filter(([id]) => !SKILL_RANGES.skills.some((row) => row.id === id)).map(([id]) => id);
  assert.deepEqual(uncovered, [], 'an attack skill with no compiled row falls back to the caster\'s swing');
  assert.ok(classes.size >= 25, `only ${classes.size} classes were covered`);
  // The kit as a whole has to be a ladder, not one distance repeated. If the
  // conversion ever collapses, every skill lands on the same number and this fails.
  const ladder = new Set(SKILL_RANGES.skills.map((row) => row.reach));
  assert.ok(ladder.size >= 10, `only ${ladder.size} distinct reaches across 241 skills`);
});

test('a compiled row replaces an authored placeholder instead of stacking on it', () => {
  // The registry is applied at import time as a floor, so `def.range` must equal
  // max(compiled, flagged-old) - never the sum of the compiled row and whatever
  // the author wrote. The old additive `st.range + def.range` form was the
  // reported bug, and it is what this catches if anyone re-adds it.
  const wrong = [];
  for (const row of SKILL_RANGES.skills) {
    if (DASHES.has(row.id)) continue;
    const def = SKILLS[row.id];
    const expected = Math.max(row.reach, row.review?.was ?? 0);
    if (Math.abs(def.range - expected) > 1e-9) wrong.push(`${row.id}: ${def.range} !== ${expected}`);
  }
  assert.deepEqual(wrong, []);
});

test('rows where RO\'s number would be a downgrade are flagged, reviewed and kept at their played reach', () => {
  // 241 rows compiled and 77 came back shorter than the reach the skill already
  // played at (RO files Storm Gust at 9 cells but the Renewal table played 8
  // units). Each one is recorded with its old number so the decision is visible
  // in review instead of being silently lost.
  const flagged = SKILL_RANGES.skills.filter((row) => row.review);
  assert.ok(flagged.length > 0, 'a review list that is always empty is not a review list');
  for (const row of flagged) {
    assert.ok(row.review.was > row.reach, `${row.id} is flagged but RO is not shorter`);
    assert.ok(SKILLS[row.id].range >= row.review.was - 1e-9, `${row.id} lost its played reach`);
  }
  // And every unflagged row plays exactly the compiled RO distance.
  for (const row of SKILL_RANGES.skills) {
    if (row.review || DASHES.has(row.id)) continue;
    assert.ok(SKILLS[row.id].range >= row.reach - 1e-9, `${row.id} is below its compiled reach`);
  }
});

function idleMaps(s, mapId) {
  return new Set(Object.keys(MAPS).filter((id) => id !== mapId));
}

// Runtime regression: the rank ladder must govern manual casts and stand-ground
// auto-casts. The same distance is legal at rank 5 but not rank 1 or by katar.
function katarRangeFixture(id,rank,at,auto) {
  const s=createGame(170),c=s.characters[0],mapId='meadow',job=id==='grimtooth'?'assassin':'assassinCross';
  Object.assign(c,{job,level:145,jobLevel:JOBS[job].jobLevelCap,skills:{[id]:rank,sonic_blow:5},
    gear:{...c.gear,weapon:{itemId:'unity_katar_28011',uid:'katar-fixture',refine:0,cards:[],affixes:[]}},
    activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
  const send=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
  assert.equal(send('deploy'),null);
  const st=stats(c), home={x:c.x,y:c.y};
  assert.equal(st.range,1.8);
  Object.assign(c,{hp:st.hp,sp:st.sp,order:'farm',attackTimer:0});
  c.tactics={...c.tactics,autoSkill:auto};
  c.autoBattle={...c.autoBattle,enabled:auto,standing:true,target:'all',wholeMap:true};
  const m=s.maps[mapId].monsters.find(e=>!e.isElite&&!e.isMiniBoss&&!e.isFieldMvp);
  Object.assign(m,{x:c.x+at,y:c.y,hp:1e7,timer:1e6,statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});
  s.maps[mapId].monsters=[m];
  const run=()=>{for(let i=0;i<45&&m.hp===1e7;i++)tick(s,STEP,{idleMaps:idleMaps(s,mapId)});};
  return {s,c,m,home,send,run};
}
for(const auto of [false,true]) {
  test(`the learned Grimtooth range governs ${auto?'automatic':'manual'} casting`,()=>{
    for(const [rank,distance,lands] of [[1,3.49,true],[1,3.51,false],[5,4.5,true],[10,5.19,true],[10,5.21,false]]){
      const {c,m,home,send,run}=katarRangeFixture('grimtooth',rank,distance,auto);
      if(!auto){
        assert.equal(send('manual-hotbar-slot',{slot:0,skillId:'grimtooth'}),null);
        const error=send('manual-skill',{skillId:'grimtooth',targetId:m.id});
        if(lands)assert.equal(error,null);else assert.match(error,/out of range/i);
      }
      run();
      assert.equal(m.hp<1e7,lands,`rank ${rank} at ${distance}`);
      assert.deepEqual({x:c.x,y:c.y},home);
    }
  });
}
test('Soul Destroyer opens from range while normal katar swings cannot reach',()=>{
  for(const auto of [false,true]){
    const {c,m,home,run}=katarRangeFixture('soul_destroyer',1,3.7,auto);
    if(!auto)c.autoBattle.enabled=true;
    run();
    assert.equal(m.hp<1e7,auto);
    assert.deepEqual({x:c.x,y:c.y},home);
  }
});
