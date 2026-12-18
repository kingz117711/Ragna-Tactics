import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SKILLS, CARDS, ITEMS, GEAR_ITEMS, MATERIAL_RO_IDS,
  MAX_BASE_LEVEL, MAX_ASPD, BASE_STAT_CAP, ATTRIBUTE_CAP,
  ACTIVE_SLOTS, BUFF_SLOTS,
  gearIconPath, supplyIconPath, isActiveSkill, isBuffSkill, activeSlots, autoBuffSlots, baseNeed,
} from '../src/data.js';
import { skillIcon, skillIconPath, skillRow, comboPlanner } from '../src/skills-ui.js';
import {
  createGame, command, stats, tick, availablePoints,
  totalStatPoints, statRaiseCost, statRangeCost,
} from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';

// Genuine accepted mixed Forge lines bring the capped base stats across the
// current 380 instant-cast threshold; no impossible base allocation needed.
const castHead=(tier,bonus)=>({uid:`cast-head-${tier}`,itemId:`armory_field_${tier}_head`,refine:0,affixes:[],
  enchant:{version:1,sequence:1,misses:1,pending:null,applied:{normal:[
    {id:'dex',value:bonus},{id:'int',value:bonus},{id:'str',value:tier===150?6:5}],special:null}}});

function pngDimensions(absPath) {
  const buf = readFileSync(absPath);
  assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${absPath} must be a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('every registered skill renders a genuine 24x24 RO client icon PNG with zero procedural placeholders', () => {
  const ids = Object.keys(SKILLS);
  assert.ok(ids.length >= 229, `expected at least 229 skills, got ${ids.length}`);
  for (const id of ids) {
    const webPath = skillIconPath(id);
    assert.ok(webPath, `skill ${id} is missing a genuine RO icon route`);
    const absPath = resolve('public', webPath.replace(/^\//, ''));
    assert.ok(existsSync(absPath), `skill ${id} icon file missing: ${absPath}`);
    const { width, height } = pngDimensions(absPath);
    assert.equal(width, 24, `${id} icon width`);
    assert.equal(height, 24, `${id} icon height`);
    const markup = skillIcon(id);
    assert.match(markup, /class="skill-icon[^"]*skill-icon-art/, `${id} must render .skill-icon-art`);
    assert.match(markup, /<img src="\/assets\/skill-icons\/[a-z0-9_]+\.png"/, `${id} must render <img>`);
  }
});

test('all monster cards have genuine 300x400 RO card illustrations and all ores/materials have 24x24 RO item icons', () => {
  for (const [id, card] of Object.entries(CARDS)) {
    assert.ok(card.art, `${id} card missing art path`);
    assert.ok(card.icon, `${id} card missing icon path`);
    const artAbs = resolve('public', card.art.replace(/^\//, ''));
    const iconAbs = resolve('public', card.icon.replace(/^\//, ''));
    assert.ok(existsSync(artAbs), `${id} card art missing on disk`);
    assert.ok(existsSync(iconAbs), `${id} card icon missing on disk`);
    assert.deepEqual(pngDimensions(artAbs), { width: 300, height: 400 }, `${id} card art must be 300x400`);
    assert.deepEqual(pngDimensions(iconAbs), { width: 24, height: 24 }, `${id} card icon must be 24x24`);
  }

  for (const [key, item] of Object.entries(ITEMS)) {
    const iconWeb = supplyIconPath(item.roId);
    assert.ok(iconWeb, `ITEMS.${key} missing supply icon`);
    const abs = resolve('public', iconWeb.replace(/^\//, ''));
    assert.ok(existsSync(abs), `ITEMS.${key} icon missing on disk`);
    assert.deepEqual(pngDimensions(abs), { width: 24, height: 24 });
  }

  for (const materialName of Object.keys(MATERIAL_RO_IDS)) {
    const iconWeb = supplyIconPath(materialName);
    assert.ok(iconWeb, `material ${materialName} missing supply icon`);
    const abs = resolve('public', iconWeb.replace(/^\//, ''));
    assert.ok(existsSync(abs), `material ${materialName} icon missing on disk`);
    assert.deepEqual(pngDimensions(abs), { width: 24, height: 24 });
  }

  for (const [itemId, item] of Object.entries(GEAR_ITEMS)) {
    const iconWeb = gearIconPath(item);
    assert.ok(iconWeb, `GEAR_ITEMS.${itemId} missing gearIconPath`);
    const abs = resolve('public', iconWeb.replace(/^\//, ''));
    assert.ok(existsSync(abs), `GEAR_ITEMS.${itemId} icon missing on disk`);
  }
});

test('Base Level scales to 150, ASPD caps at 192, and RO sub-stats scale with progressive Renewal stat costs', () => {
  assert.equal(MAX_BASE_LEVEL, 150);
  assert.equal(MAX_ASPD, 192);
  assert.equal(BASE_STAT_CAP, 120);
  assert.equal(ATTRIBUTE_CAP, 119);
  assert.ok(baseNeed(100) > baseNeed(99));
  assert.ok(baseNeed(149) > baseNeed(100));

  // Progressive stat costs match Renewal brackets (2..11 for 1..99, 16..32 for 100..119).
  assert.equal(statRaiseCost(1), 2);
  assert.equal(statRaiseCost(11), 3);
  assert.equal(statRaiseCost(91), 11);
  assert.equal(statRaiseCost(100), 16);
  assert.equal(statRaiseCost(115), 28);
  assert.equal(statRangeCost(0, 10), 20);

  const s = createGame();
  const c = s.characters[0];
  c.level = 149;
  c.exp = baseNeed(149) - 1;
  // Defeating a field monster pushes c1 to Lv. 150 and clamps further Base EXP at 150.
  assert.equal(command(s, { type: 'gm', action: 'max-level', ids: ['c1'] }), null);
  assert.equal(c.level, 150);
  assert.ok(totalStatPoints(150) > totalStatPoints(99));

  // Extreme AGI + DEX on a fast class caps ASPD cleanly at 192 and never exceeds 192.
  c.job = 'assassinCross';
  c.attributes = { str: 80, agi: 119, vit: 60, int: 40, dex: 119, luk: 60 };
  const st = stats(c);
  assert.equal(st.aspd, 192);
  assert.ok(st.statusAtk > 0 && st.atk >= st.statusAtk);
  assert.ok(st.statusMatk > 0 && st.matk >= st.statusMatk);
  assert.ok(st.softDef > 0 && st.def >= st.softDef);
  assert.ok(st.softMdef > 0 && st.mdef >= st.softMdef);
  assert.ok(st.hitScore > 250);
  assert.ok(st.fleeScore > 250);
  assert.ok(st.perfectDodge >= 1);

  // Round-trip save validation at Lv. 150.
  c.job = 'novice';
  c.level = 150;
  c.attributes = { str: 60, agi: 60, vit: 60, int: 60, dex: 60, luk: 30 };
  c.hp = stats(c).hp;
  c.sp = stats(c).sp;
  assert.ok(availablePoints(c) >= 0);
  const {state:decoded} = decodeSave(encodeSave(s));
  assert.equal(decoded.characters[0].level, 150);
  assert.equal(decoded.characters[0].hp, c.hp);
  assert.equal(decoded.characters[0].sp, c.sp);
});

test('DEX and INT reduce variable cast time all the way to 0s instant cast in both stats() and live combat', () => {
  const s = createGame();
  const c = s.characters[0];
  c.job = 'mage';
  c.level = 150;
  c.jobLevel = 50;
  c.skills = { fire_bolt: 5 };
  c.activeSkills = ['fire_bolt'];
  c.activeSkill = 'fire_bolt';

  // Low DEX/INT has non-zero cast time.
  c.attributes = { dex: 0, int: 0 };
  const slow = stats(c);
  assert.ok(slow.baseCastTime > 0);
  assert.ok(slow.castTime > 0.4);
  assert.equal(slow.instantCast, false);

  // Mid DEX/INT reduces cast time substantially.
  c.attributes = { dex: 70, int: 60 };
  const mid = stats(c);
  assert.ok(mid.castTime < slow.castTime);
  assert.equal(mid.instantCast, false);

  // Reaching 2*DEX + INT >= 380 (or 155 total DEX) achieves instant cast.
  c.attributes = { dex: 119, int: 119 };
  c.gear.head=castHead(150,10);
  const instant = stats(c);
  assert.equal(instant.castTime, 0);
  assert.equal(instant.castReductionPct, 100);
  assert.equal(instant.instantCast, true);

  // Verify live combat fires Fire Bolt instantly without creating a pending cast bar.
  c.hp = instant.hp;
  c.sp = instant.sp;
  assert.equal(command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }), null);
  const mob = s.maps.meadow.monsters[0];
  mob.x = c.x + 4.5;
  mob.y = c.y;
  mob.hp = 5000;
  c.targetId = mob.id;
  c.cooldown = 0;
  c.attackTimer = 10;
  tick(s);
  assert.equal(c.cast, null, 'instant cast resolves immediately without leaving a pending cast channel');
  assert.ok(mob.hp < 5000, 'instant-cast spell dealt damage on the very first tick');
});

test('passive skills never enter active combo slots and combo priority can be reordered or preset cleanly', () => {
  const s = createGame();
  const c = s.characters[0];
  c.job = 'swordsman';
  c.jobLevel = 30;
  c.skills = { bash: 5, magnum_break: 3, provoke: 2, sword_mastery: 5, endure: 1 };
  c.activeSkills = ['bash'];
  c.activeSkill = 'bash';

  assert.equal(isActiveSkill('sword_mastery'), false);
  assert.equal(isActiveSkill('bash'), true);

  // Attempting to slot or cast a passive skill is rejected cleanly.
  assert.match(command(s, { type: 'skill-active', ids: ['c1'], skillId: 'sword_mastery' }), /Passive skills/);
  assert.match(command(s, { type: 'skill-slot', ids: ['c1'], skillId: 'sword_mastery' }), /Passive skills/);
  assert.ok(!activeSlots(c).includes('sword_mastery'));

  // Passive skill row shows Always active and no cast/slot buttons.
  const passiveMarkup = skillRow(c, 'sword_mastery');
  assert.match(passiveMarkup, /Passive/);
  assert.match(passiveMarkup, /Always active/);
  assert.doesNotMatch(passiveMarkup, /data-workspace-active=/);
  assert.doesNotMatch(passiveMarkup, /data-workspace-cast=/);

  // Preset fills active skills in exact priority order and ignores any passive IDs passed in.
  assert.equal(command(s, {
    type: 'skill-preset',
    ids: ['c1'],
    skills: ['sword_mastery', 'magnum_break', 'bash', 'provoke'],
  }), null);
  assert.deepEqual(activeSlots(c), ['magnum_break', 'bash', 'provoke']);
  assert.equal(c.activeSkill, 'magnum_break');

  // Reordering moves Bash ahead of Magnum Break into Slot #1.
  assert.equal(command(s, { type: 'skill-reorder', ids: ['c1'], skillId: 'bash', delta: -1 }), null);
  assert.deepEqual(activeSlots(c), ['bash', 'magnum_break', 'provoke']);
  assert.equal(c.activeSkill, 'bash');

  // Combo planner markup renders priority slots #1..#4 and bench active skills.
  const plannerMarkup = comboPlanner(c);
  assert.match(plannerMarkup, /Auto-Cast Combo Priority/);
  assert.match(plannerMarkup, /data-combo-skill="bash"/);
  assert.match(plannerMarkup, /Endure/);

  // Save migration strips passive skills from legacy activeSkills arrays without failing validation.
  const legacy = JSON.parse(encodeSave(s));
  legacy.state.characters[0].activeSkills = ['sword_mastery', 'bash'];
  legacy.state.characters[0].activeSkill = 'sword_mastery';
  const fixed=decodeSave(JSON.stringify(legacy)).state.characters[0];
  assert.deepEqual(fixed.activeSkills, ['bash']);
  assert.equal(fixed.activeSkill, 'bash');

  // Explicitly clearing combo slots (skills: []) persists across save/reload without re-populating.
  assert.equal(command(s, { type: 'skill-preset', ids: ['c1'], skills: [] }), null);
  assert.deepEqual(c.activeSkills, []);
  assert.equal(c.activeSkill, null);
  const reloadedCleared = decodeSave(encodeSave(s)).state.characters[0];
  assert.deepEqual(reloadedCleared.activeSkills, []);
  assert.equal(reloadedCleared.activeSkill, null);

  // Auto-fill preset (without explicit skills array) restores higher-tier learned actives first and excludes passives.
  c.job = 'knight';
  c.skills = { bash: 5, sword_mastery: 5, bowling_bash: 3 };
  assert.equal(command(s, { type: 'skill-preset', ids: ['c1'] }), null);
  assert.equal(c.activeSkills[0], 'bowling_bash');
  assert.ok(c.activeSkills.includes('bash'));
  assert.ok(!c.activeSkills.includes('sword_mastery'));
});

test('combo priority falls back to affordable ready slots when slot #1 is on cooldown and costs more SP', () => {
  const s = createGame();
  const c = s.characters[0];
  c.job = 'wizard';
  c.level = 120;
  c.jobLevel = 50;
  c.attributes = { int: 119, dex: 119 };
  c.gear.head=castHead(120,9); // Valid Forge lines reach instant cast.
  c.skills = { meteor_storm: 5, fire_bolt: 3 };
  c.activeSkills = ['meteor_storm', 'fire_bolt'];
  c.activeSkill = 'meteor_storm';
  c.hp = stats(c).hp;
  assert.equal(command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }), null);
  // Put Meteor Storm on cooldown and give enough SP for Fire Bolt (11 SP) but NOT Meteor Storm (34 SP).
  c.skillTimers = { meteor_storm: 9 };
  c.sp = 16;
  c.cooldown = 0;
  c.attackTimer = 10;
  const mob = s.maps.meadow.monsters[0];
  mob.x = c.x + 4.5;
  mob.y = c.y;
  mob.hp = 5000;
  c.targetId = mob.id;
  tick(s);
  assert.ok(mob.hp < 5000, 'Slot #2 (Fire Bolt) fires even when c.sp < Slot #1 (Meteor Storm) cost');
  assert.ok((c.skillTimers.fire_bolt || 0) > 0, 'Fire Bolt entered cooldown');
});

test('6-slot auto-skill hotbar supports direct slot assignment, swapping, and persistence', () => {
  assert.equal(ACTIVE_SLOTS, 6);
  const s = createGame();
  const c = s.characters[0];
  c.job = 'wizard';
  c.skills = {
    fire_bolt: 5, cold_bolt: 5, lightning_bolt: 5,
    fire_ball: 5, storm_gust: 5, meteor_storm: 5,
    lord_of_vermilion: 3,
  };
  c.activeSkills = [];
  c.activeSkill = null;
  const six = ['meteor_storm', 'storm_gust', 'lord_of_vermilion', 'fire_ball', 'lightning_bolt', 'cold_bolt'];
  six.forEach((skillId, slotIndex) => {
    assert.equal(command(s, { type: 'skill-slot', ids: ['c1'], skillId, slotIndex }), null);
  });
  assert.deepEqual(activeSlots(c), six);
  assert.equal(c.activeSkill, 'meteor_storm');
  // Assign a 7th learned skill directly into Slot #2 (index 1) and swap slots #1 and #6.
  assert.equal(command(s, { type: 'skill-slot', ids: ['c1'], skillId: 'fire_bolt', slotIndex: 1 }), null);
  assert.equal(c.activeSkills[1], 'fire_bolt');
  assert.equal(c.activeSkills.length, 6);
  assert.equal(command(s, { type: 'skill-slot', ids: ['c1'], skillId: 'cold_bolt', slotIndex: 0 }), null);
  assert.equal(c.activeSkills[0], 'cold_bolt');
  assert.equal(c.activeSkills[5], 'meteor_storm');

  const html = comboPlanner(c, { selectedComboSlot: 2 });
  assert.ok(html.includes('combo-slot-grid is-six'));
  assert.ok(html.includes('slot-picker-tray'));
  assert.ok(html.includes('data-assign-combo-slot="2"'));

  const decoded = decodeSave(encodeSave(s));
  assert.deepEqual(decoded.state.characters[0].activeSkills, c.activeSkills);
});

test('4-slot auto-buff upkeep maintains multiple party buffs independently of offensive skills', () => {
  assert.equal(BUFF_SLOTS, 4);
  const s = createGame();
  const priest = s.characters[1]; // Lyra (Acolyte -> Priest)
  priest.job = 'priest';
  priest.level = 150;
  priest.jobLevel = 50;
  priest.attributes = { int: 99, dex: 99, vit: 40 };
  priest.skills = { heal: 5, blessing: 5, angelus: 1, gloria: 5, kyrie_eleison: 5, holy_light: 1 };
  priest.activeSkills = ['holy_light', 'heal'];
  priest.activeSkill = 'holy_light';
  priest.hp = stats(priest).hp;
  priest.sp = stats(priest).sp;

  assert.ok(isBuffSkill('blessing') && isBuffSkill('angelus') && !isBuffSkill('holy_light'));
  assert.equal(command(s, { type: 'skill-buff-preset', ids: [priest.id] }), null);
  assert.equal(autoBuffSlots(priest).length, 4);
  assert.equal(command(s, { type: 'skill-buff-toggle', ids: [priest.id], value: false }), null);
  assert.equal(priest.autoBuffEnabled, false);
  assert.equal(command(s, { type: 'skill-buff-toggle', ids: [priest.id], value: true }), null);
  assert.equal(priest.autoBuffEnabled, true);

  const plannerHtml = comboPlanner(priest, { selectedBuffSlot: 0 });
  assert.ok(plannerHtml.includes('Auto-Buff Upkeep'));
  assert.ok(plannerHtml.includes('data-assign-buff-slot="0"'));

  priest.partyId = s.characters[0].partyId = 'p1';
  s.parties.push({ id: 'p1', name: 'Alpha', leaderId: 'c1' });
  assert.equal(command(s, { type: 'deploy', partyId: 'p1', mapId: 'meadow' }), null);
  s.characters[0].x = priest.x + 1;
  s.characters[0].y = priest.y;
  const mob = s.maps.meadow.monsters[0];
  mob.x = priest.x + 4;
  mob.y = priest.y;
  priest.cooldown = 0;
  tick(s);
  const firstBuff = priest.autoBuffs[0];
  assert.ok((priest.skillTimers?.[firstBuff] || 0) > 0, 'First buff cast on party');
  assert.ok((s.characters[0].buffTimer || 0) > 0, 'First buff applied to party ally');
  // Let the cast pose and cooldown expire naturally. Clearing only the
  // shared cooldown cannot make the next upkeep cast happen a tick later.
  const secondBuff = priest.autoBuffs[1];
  for(let i=0;i<25&&!(priest.skillTimers?.[secondBuff]>0);i++)tick(s);
  assert.ok(priest.skillTimers?.[secondBuff]>0, 'Second buff casts through the normal upkeep loop');
  assert.ok(priest.skillTimers?.[firstBuff]>0&&s.characters[0].buffTimer>0, 'The first buff is still up');

  const decoded = decodeSave(encodeSave(s));
  assert.deepEqual(decoded.state.characters[1].autoBuffs, priest.autoBuffs);
  assert.equal(decoded.state.characters[1].autoBuffEnabled, true);
});



test('current Base EXP budget preserves the documented late-game tempo adjustment', async () => {
  const {baseNeed,previousTempoBaseNeed,jobNeed,checkpointJobNeed}=await import('../src/data.js');
  const budget = curve => Array.from({length:149},(_,i)=>curve(i+1)).reduce((a,b)=>a+b,0);
  // The old measured budget remains the migration reference; the new
  // budget reflects Base Tempo Revision 1, not a new hours-to-cap claim.
  assert.equal(budget(previousTempoBaseNeed),342960270);
  assert.equal(budget(baseNeed),268834880);
  const firstJobBudget=curve=>Array.from({length:39},(_,i)=>curve(i+1,'swordsman')).reduce((a,b)=>a+b,0);
  assert.equal(firstJobBudget(checkpointJobNeed),67400,'old checkpoints retain their wire budget');
  assert.equal(firstJobBudget(jobNeed),880000,'the live first-job curve delays early promotions');
  assert.ok(jobNeed(25,'knight')>jobNeed(25,'swordsman'));
  assert.ok(jobNeed(25,'runeKnight')>jobNeed(25,'knight'));
});
