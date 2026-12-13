import {fieldCardDropRoll,encounterCardRate,cardForMonster} from '../src/field-card-expansion.js';
import {mvpTierProfile} from '../src/field-mvp-tier-tuning.js';
import {healthUnitAtLevel} from '../src/combat-vitality-rollout.js';
import {normalAttackFactor} from '../src/ordinary-card-effects.js';
import {snapToFloor} from '../src/dungeon-navigation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { autoAllocationPlan, availablePoints, createGame, command, advance, tick, random, gainExp, stats, settleOffline, rosterLimit, effectiveTactics, roleOf, advanceExpeditionGoals, canHeal, canHealAllies, character, sellPrice, ensureRecords, discoverRecords, addGearToBag, achievementState, guildState, GUILD_QUESTS, activeCardCombos } from '../src/sim.js';
import { PET_GRADE_INFO } from '../src/pets.js';
import { ATTRIBUTE_CAP, MAPS, monsterMaxHp, monsterAtk, baselineMonsterMaxHp, baselineMonsterAtk, PLAYER_DAMAGE_SCALE, monsterAtkScale, monsterLabel, ELITE_REWARD_MULT } from '../src/data.js';
import { OFFLINE_CAP, MONSTERS, mapBounds, SKILLS, CARDS, CARD_COMBOS } from '../src/data.js';
const ids = ['c1', 'c2'];
test('a marked hunt survives manual repositioning, resume and offline settlement', () => {
  const s = createGame();
  deploy(s, 'meadow', ['c1']);
  deploy(s, 'forest', ['c2']);
  const point = { x: 13, y: 13 };
  assert.equal(command(s, { type: 'rally', ids, mapId: 'meadow', point }), null);
  const [farmer, solo] = s.characters;
  assert.equal(solo.farmRadius, undefined);
  for (const enemy of s.maps.meadow.monsters) Object.assign(enemy, { x: -12, y: -12, home: { x: -12, y: -12 } });
  advance(s, 40);
  // Farm idle settles inside the 1.2-unit home guard (party spacing keeps the
  // pair from hugging the exact centre).
  assert.ok(Math.hypot(farmer.x - point.x, farmer.y - point.y) < 1.25);
  assert.equal(farmer.kills, 0);
  command(s, { type: 'move', ids: ['c1'], point: { x: 5, y: 5 } });
  advance(s, 6);
  command(s, { type: 'resume', ids: ['c1'] });
  assert.deepEqual(farmer.home, point);
  settleOffline(s, 15);
  assert.ok(Math.hypot(farmer.x - point.x, farmer.y - point.y) < 1.25);
});
test('rally radius is validated before changing either party member and survives a save', async () => {
  const { encodeSave, decodeSave } = await import('../src/persistence.js');
  const s = createGame();
  command(s, { type: 'party', ids });
  deploy(s);
  const rally = { type: 'rally', ids: ['c1'], mapId: 'meadow', point: { x: 1, y: 2 } };
  for (const radius of [3, 10, undefined]) {
    assert.equal(command(s, { ...rally, radius }), null);
    const loaded = decodeSave(encodeSave(s)).state;
    assert.ok(loaded.characters.every(c => c.farmRadius === (radius ?? 6)));
  }
  const before = structuredClone(s);
  for (const radius of [0, null, '6', 11]) assert.ok(command(s, { ...rally, radius }));
  assert.deepEqual(s, before);
});
test('Novice job readiness is recorded once and shared kills count once in an away report', () => {
  const s = createGame();
  gainExp(s, s.characters[0], 0, 1000);
  gainExp(s, s.characters[0], 0, 1000);
  assert.equal(s.journal.filter(e => e.message.includes('first job')).length, 1);
  command(s, { type: 'party', ids });
  deploy(s);
  const report = settleOffline(s, 60);
  assert.ok(report.kills > 0);
  assert.equal(report.kills, Object.values(s.inventory.materials).reduce((a,b) => a+b, 0));
  assert.ok(report.loot.some(drop => drop.count > 0 && drop.name === 'Jellopy'));
});
test('Sanctuary Ring spares adventurers in the centre and hits the marked band', () => {
  const s = createGame();
  promote(s, 0, 'swordsman'); promote(s, 1, 'archer'); deploy(s, 'arena');
  const map = s.maps.arena, boss = map.monsters[0];
  boss.hp = 1000; map.bossTimer = 0; tick(s);
  const cast = map.telegraph;
  assert.equal(cast.innerRadius, 3);
  for (const [index, c] of s.characters.entries()) {
    c.x = cast.x + index * 5; c.y = cast.y;
    command(s, { type: 'hold', ids: [c.id] });
  }
  const health = s.characters.map(c => c.hp);
  for (const m of map.monsters) m.timer = 8;
  cast.remaining = 0.05; tick(s);
  assert.equal(s.characters[0].hp, health[0]);
  assert.equal(s.characters[1].hp, Math.max(0, health[1] - Math.round(MONSTERS.baphomet.atk * 1.5)));
});
const deploy = (s, mapId = 'meadow', units = ids) => assert.equal(command(s, { type: 'deploy', ids: units, mapId }), null);
const promote = (s, i, job) => { const c = s.characters[i]; gainExp(s, c, 300, 1000); assert.equal(command(s, { type: 'promote', ids: [c.id], job }), null); };

test('a new guild starts with exactly two independent Novices and two unlocked slots', () => {
  const s = createGame(); assert.equal(s.characters.length, 2); assert.equal(rosterLimit(s), 2);
  assert.ok(s.characters.every(c => c.job === 'novice' && c.mapId === null && c.partyId === null));
  assert.match(command(s, { type: 'recruit', name: 'Third' }), /milestones/);
});
test('independent teams make progress on different maps in the same simulation', () => {
  const s = createGame(); promote(s, 0, 'swordsman'); promote(s, 1, 'archer');
  deploy(s, 'meadow', ['c1']); deploy(s, 'forest', ['c2']); advance(s, 90);
  assert.ok(s.characters[0].kills > 0); assert.ok(s.characters[1].kills > 0); assert.ok(s.milestones.forestKills > 0);
});
test('same seed and commands yield identical outcomes, regardless of view', () => {
  const a = createGame(22), b = createGame(22); deploy(a); deploy(b);
  advance(a, 120); advance(b, 120); assert.deepEqual(a, b);
});
test('party deployment expands a leader selection and keeps members on the same map', () => {
  const s = createGame(); assert.equal(command(s, { type: 'party', ids }), null);
  deploy(s, 'meadow', ['c1']); assert.ok(s.characters.every(c => c.mapId === 'meadow'));
  assert.equal(s.parties[0].leaderId, 'c1');
});
test('party formation refuses to silently link characters on different maps', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']); deploy(s, 'forest', ['c2']);
  assert.match(command(s, { type: 'party', ids }), /same map/);
});
test('a named party persists after members split and ends only when disbanded', () => {
  const s = createGame();
  assert.equal(command(s, { type: 'party', ids, name: 'Lower Guild' }), null);
  assert.equal(s.parties[0].name, 'Lower Guild');
  command(s, { type: 'split', ids: ['c1'] });
  assert.equal(s.parties.length, 1, 'the party keeps its record');
  assert.equal(s.parties[0].leaderId, 'c2', 'leadership passes to the remaining member');
  assert.equal(command(s, { type: 'disband', partyId: s.parties[0].id }), null);
  assert.equal(s.parties.length, 0); assert.ok(s.characters.every(c => c.partyId === null));
});
test('a party can be created with a chosen leader and extended only at camp', () => {
  const s = createGame();
  assert.match(command(s, { type: 'party', ids: ['c1'] }), /two/);
  assert.equal(command(s, { type: 'party', ids, leaderId: 'c2' }), null);
  assert.equal(s.parties[0].leaderId, 'c2');
  const second = createGame(); second.characters.push(character('c3', 'Mira'));
  command(second, { type: 'party', ids: ['c1', 'c2'] });
  command(second, { type: 'split', ids: ['c2'] });
  assert.equal(command(second, { type: 'party-join', partyId: second.parties[0].id, ids: ['c2'] }), null);
  assert.equal(second.characters[1].partyId, second.parties[0].id);
  assert.equal(command(second, { type: 'party-join', partyId: second.parties[0].id, ids: ['c3'] }), null, 'a camp recruit joins a camp party');
  assert.match(command(second, { type: 'party-join', partyId: second.parties[0].id, ids: ['c3'] }), /Split/, 'members cannot join twice');
});
test('deploying a party sends every member together', () => {
  const s = createGame(); command(s, { type: 'party', ids, name: 'Main' });
  const partyId = s.parties[0].id;
  assert.equal(command(s, { type: 'deploy', partyId, mapId: 'forest' }), null);
  assert.ok(s.characters.every(c => c.mapId === 'forest'));
  assert.match(command(s, { type: 'disband', partyId: 'p999' }), /no longer exists/);
});
test('an emptied party cannot be deployed', () => {
  const s = createGame(); command(s, { type: 'party', ids });
  const partyId = s.parties[0].id;
  command(s, { type: 'split', ids }); assert.equal(s.parties[0].leaderId, null);
  assert.match(command(s, { type: 'deploy', partyId, mapId: 'meadow' }), /no members/);
});
test('Novices must earn Job Lv. 10, then may choose their first job in the field', () => {
  const s = createGame(); assert.match(command(s, { type: 'promote', ids: ['c1'], job: 'mage' }), /Lv. 10/);
  gainExp(s, s.characters[0], 50, 1000); deploy(s, 'meadow', ['c1']);
  assert.equal(command(s, { type: 'promote', ids: ['c1'], job: 'mage' }), null);
  assert.equal(s.characters[0].mapId, 'meadow');
  assert.equal(s.characters[0].job, 'mage'); assert.equal(s.characters[1].job, 'novice'); assert.equal(s.characters[0].jobLevel, 1);
});
test('all six first jobs can advance and farm using original stable job IDs', () => {
  for (const job of ['swordsman', 'mage', 'archer', 'acolyte', 'merchant', 'thief']) {
    const s = createGame(); promote(s, 0, job); deploy(s, 'meadow', ['c1']); advance(s, 40);
    assert.ok(s.characters[0].kills > 0, job);
  }
});
test('movement overrides farming and ends in hold until explicitly resumed', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']);
  command(s, { type: 'move', ids: ['c1'], point: { x: s.characters[0].x+3, y:s.characters[0].y+2 } }); advance(s, 8);
  assert.equal(s.characters[0].order, 'hold');
  command(s, { type: 'resume', ids: ['c1'] }); assert.equal(s.characters[0].order, 'farm');
});
test('out-of-bounds and non-finite movement orders cannot corrupt positions', () => {
  const s = createGame(); deploy(s);
  assert.ok(command(s, { type: 'move', ids, point: { x: Infinity, y: 1 } }));
  // South Prontera and each field enforce their own playable bounds.
  assert.match(command(s, { type: 'move', ids, point: { x: mapBounds('meadow').x+1, y: 0 } }), /inside the battlefield/);
  assert.match(command(s, { type: 'move', ids, mapId: 'forest', point: { x: mapBounds('forest').x+1, y: 0 } }), /inside the battlefield/);
  assert.ok(s.characters.every(c => Number.isFinite(c.x)));
});
test('combat blocks redeployment, but Retreat casts before recalling and leaves a field effect', () => {
  const s = createGame(); deploy(s); const c = s.characters[0], m = s.maps.meadow.monsters[0];
  m.x = c.x; m.y = c.y; m.targetId = c.id;
  assert.match(command(s, { type: 'deploy', ids: ['c1'], mapId: 'forest' }), /Retreat/);
  assert.equal(command(s, { type: 'retreat', ids: ['c1'] }), null);
  assert.equal(c.mapId, 'meadow'); assert.equal(c.cast.kind, 'retreat');
  assert.match(command(s, { type: 'deploy', ids: ['c1'], mapId: 'forest' }), /cast/);
  assert.equal(c.cast.total,2);
  advance(s, 1.9); assert.equal(c.mapId, 'meadow');
  advance(s, 0.1);
  assert.equal(c.mapId, null); assert.equal(c.status, 'camp'); assert.equal(c.order, 'farm');
  assert.deepEqual([c.x, c.y], [0, 0]);
  assert.ok(s.effects.some(effect => effect.mapId === 'meadow' && effect.text === 'Butterfly Wing'));
  assert.equal(command(s, { type: 'deploy', ids: ['c1'], mapId: 'forest' }), null, 'the recalled adventurer can redeploy immediately');
});
test('automatic safety retreat also requires a cast', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']);
  const c = s.characters[0];
  command(s, { type: 'tactic-config', ids: ['c1'], key: 'retreatAt', value: 0.8 });
  c.hp = Math.round(stats(c).hp * 0.55);
  tick(s);
  assert.equal(c.mapId, 'meadow'); assert.equal(c.cast.kind, 'retreat');
  assert.equal(c.cast.total,3,'automatic safety timing is unchanged');
  advance(s, 3);
  assert.equal(c.mapId, null);
  assert.equal(c.status, 'camp');
  assert.equal(c.order, 'farm');
  assert.ok(s.effects.some(effect => effect.mapId === 'meadow' && effect.text === 'Butterfly Wing'));
});
test('defeat remains in place until a free manual revival', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']); const c = s.characters[0]; c.hp = 0;
  const pos = { x:c.x, y:c.y }, before = structuredClone(s.inventory);
  const corpse = { x:c.x+4, y:c.y+4 }; Object.assign(c,corpse);
  tick(s); assert.equal(c.status, 'down'); assert.equal(c.mapId, 'meadow');
  advance(s, 30); assert.equal(c.hp, 0); assert.deepEqual({x:c.x,y:c.y}, corpse);
  assert.match(command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }), /Revive/);
  assert.equal(command(s, { type: 'revive', ids: ['c1'] }), null);
  assert.equal(c.hp, Math.ceil(stats(c).hp * 0.3)); assert.equal(c.status, 'farming');
  assert.equal(c.mapId, 'meadow'); assert.deepEqual({x:c.x,y:c.y}, pos); assert.deepEqual(s.inventory, before);
});
test('equipment transfers preserve item counts and identity', () => {
  const s = createGame(); s.inventory.equipment.dune = 1;
  command(s, { type: 'equip', ids: ['c1'], item: 'dune' }); assert.equal(s.inventory.equipment.dune, 0);
  assert.ok(command(s, { type: 'equip', ids: ['c2'], item: 'dune' }));
  command(s, { type: 'equip', ids: ['c1'], item: 'training' }); assert.equal(s.inventory.equipment.dune, 1);
  command(s, { type: 'equip', ids: ['c2'], item: 'dune' }); assert.equal(s.inventory.equipment.dune, 0);
  assert.equal(s.characters[1].equipment, 'dune');
});
test('Legacy Red Potion purchases still honor exact price and the shared carry cap', () => {
  const s = createGame(); s.characters[0].potions = 98;
  assert.equal(command(s, { type: 'potion-buy', ids: ['c1'], quantity: 5 }), null);
  assert.equal(s.characters[0].potions, 100, 'a purchase never exceeds 100 carried across types');
  assert.equal(s.inventory.zeny, 110, 'only the potions actually added are charged');
  assert.match(command(s, { type: 'potion-buy', ids: ['c1'] }), /100 potions/);
  assert.equal(s.inventory.zeny, 110, 'a refused purchase costs nothing');
  deploy(s, 'meadow', ['c2']);
  assert.match(command(s, { type: 'potion-buy', ids: ['c2'] }), /camp/);
  assert.match(command(s, { type: 'potion-buy', ids: ['c1'], quantity: 101 }), /between one and 100/);
});
test('the heal threshold is offered only to jobs that can heal', () => {
  const s = createGame(); const c = s.characters[0];
  assert.equal(canHeal(c), true, 'a Novice heals itself with First Aid');
  assert.equal(canHealAllies(c), false, 'a Novice does not heal allies');
  c.job = 'assassin'; assert.equal(canHeal(c), true, 'promoted jobs retain access to Novice First Aid');
  assert.equal(canHealAllies(c), false);
  c.job = 'acolyte'; assert.equal(canHealAllies(c), true, 'an Acolyte line heals allies');
});
test('four-hour offline cap is shared elapsed time and applies to every deployed team', () => {
  const a = createGame(19), b = createGame(19);
  for (const s of [a, b]) { promote(s, 0, 'archer'); promote(s, 1, 'swordsman'); deploy(s, 'meadow', ['c1']); deploy(s, 'forest', ['c2']); }
  const ra = settleOffline(a, OFFLINE_CAP * 8), rb = settleOffline(b, OFFLINE_CAP);
  assert.equal(ra.seconds, OFFLINE_CAP); assert.equal(ra.capped, true); assert.equal(rb.capped, false);
  assert.equal(ra.kills, rb.kills); assert.deepEqual(a, b); assert.ok(ra.characters.every(c => c.levels > 0));
});
test('offline farming uses the same combat results as live farming, including custom tactics', () => {
  const a = createGame(17), b = createGame(17);
  for (const s of [a, b]) {
    promote(s, 0, 'archer');
    command(s, { type: 'tactic-config', ids: ['c1'], key: 'potionAt', value: 0.6 });
    command(s, { type: 'tactic-config', ids: ['c1'], key: 'targetPref', value: 'lowest' });
    deploy(s);
  }
  advance(a, 90, { effects: false }); settleOffline(b, 90);
  assert.deepEqual(a.characters, b.characters); assert.deepEqual(a.inventory, b.inventory); const withoutLiveOnlyMvp = maps => Object.fromEntries(Object.entries(maps).map(([id, map]) =>
    [id, {...map, monsters:map.monsters.filter(m=>!m.isFieldMvp)}]));
  assert.ok(Object.values(a.maps).some(map=>map.monsters.some(m=>m.isFieldMvp)), 'the active world spawns field MVPs');
  assert.ok(!Object.values(b.maps).some(map=>map.monsters.some(m=>m.isFieldMvp)), 'offline catch-up does not spawn field MVPs');
  assert.deepEqual(withoutLiveOnlyMvp(a.maps), b.maps);
});
test('offline defeat remains defeated, and bosses never generate offline rewards', () => {
  const s = createGame(); promote(s, 0, 'mage'); promote(s, 1, 'swordsman'); deploy(s, 'arena');
  const before = s.inventory.zeny; settleOffline(s, 100);
  assert.equal(s.milestones.bossKills, 0); assert.equal(s.inventory.zeny, before); assert.ok(s.characters.every(c => !c.mapId));
  s.characters[0].status = 'down'; s.characters[0].hp = 0; settleOffline(s, 100); assert.equal(s.characters[0].hp, 0);
});
test('negative or invalid offline time cannot grant rewards', () => {
  for (const elapsed of [-100, NaN, Infinity]) { const s = createGame(); deploy(s); const r = settleOffline(s, elapsed); assert.equal(r.seconds, 0); assert.equal(r.kills, 0); }
});
test('boss encounter telegraphs an attack before it resolves', () => {
  const s = createGame(); promote(s, 0, 'swordsman'); promote(s, 1, 'acolyte'); deploy(s, 'arena');
  s.maps.arena.bossTimer = 0; tick(s); const t = s.maps.arena.telegraph;
  assert.ok(t); assert.equal(t.remaining, 2.5); assert.equal(t.radius, 4);
  advance(s, 2.6); assert.equal(s.maps.arena.telegraph, null);
});
test('boss defeat grants one relic without unlocking recruitment, and cannot reward twice', () => {
  const s = createGame(); promote(s, 0, 'swordsman'); promote(s, 1, 'acolyte'); deploy(s, 'arena');
  const boss = s.maps.arena.monsters.find(m => m.kind === 'baphomet'); boss.hp = 1;
  s.characters[0].x = boss.x; s.characters[0].y = boss.y; tick(s);
  assert.equal(s.milestones.bossKills, 1); assert.equal(s.inventory.equipment.sanctuary, 1); assert.equal(rosterLimit(s), 2);
  advance(s, 5); assert.equal(s.inventory.equipment.sanctuary, 1);
  assert.ok(command(s, { type: 'recruit', name: 'Nia', sex: 'f' }));
});
test('roster cannot exceed five even after all achievements', () => {
  const s = createGame(); Object.assign(s.milestones, { forestKills:35, miniBossKills:15, miniBossMaps:{meadow:5,forest:5,morroc:5} });
  s.inventory.zeny = 100000; // hiring beyond the free first recruit costs Zeny
  for (let i = 0; i < 3; i++) assert.equal(command(s, { type: 'recruit', name: 'Novice ' + i }), null);
  assert.equal(s.characters.length, 5); assert.ok(command(s, { type: 'recruit', name: 'Extra' }));
});
test('party EXP is one reward pool with a 20% bonus, not a full reward per member', () => {
  const s = createGame(); command(s, { type: 'party', ids }); deploy(s);
  const m = s.maps.meadow.monsters[0]; m.x = s.characters[0].x; m.y = s.characters[0].y; m.hp = 1;
  const reward = MONSTERS[m.kind].exp; s.characters[1].order = 'hold'; s.characters[1].home = { x: s.characters[1].x, y: s.characters[1].y };
  tick(s);
  assert.equal(s.characters[0].kills, 1); assert.equal(s.characters[1].kills, 1);
  assert.ok(Math.abs(s.characters[0].exp + s.characters[1].exp - reward * 1.2) < 1e-8);
});
test('effects carry their map identity and cannot leak between viewed maps', () => {
  const s = createGame(); deploy(s);
  const observed = new Set();
  // Sample across the fight: effect lifetime is short, so a single frame can
  // legitimately fall between hits.
  for (let i = 0; i < 16; i++) {
    advance(s, 0.5);
    for (const e of s.effects) observed.add(e.mapId);
  }
  assert.ok(observed.has('meadow'));
  assert.ok([...observed].every(id => id === 'meadow'));
});
test('expedition goals progress in order, persist through completion, and unlock the first recruit', () => {
  const s = createGame(); assert.equal(s.milestones.expeditionStep, 0);
  command(s, { type: 'party', ids }); deploy(s);
  assert.equal(s.milestones.expeditionStep, 1);
  gainExp(s, s.characters[0], 0, 1000); gainExp(s, s.characters[1], 0, 1000); advance(s, 0.1);
  assert.equal(s.milestones.expeditionStep, 2);
  command(s, { type: 'retreat', ids }); advance(s, 3);
  assert.ok(s.characters.every(c => !c.mapId && c.status === 'camp'));
  assert.equal(command(s, { type: 'promote', ids: ['c1'], job: 'swordsman' }), null);
  assert.equal(s.milestones.expeditionStep, 2, 'one job choice does not complete the two-character job goal');
  assert.equal(command(s, { type: 'promote', ids: ['c2'], job: 'archer' }), null);
  assert.equal(s.milestones.expeditionStep, 4, 'both jobs and the prepared party advance the tutorial');
  s.milestones.forestKills = 35; advanceExpeditionGoals(s); assert.equal(s.milestones.expeditionStep, 5);
  assert.equal(command(s, { type: 'recruit', name: 'Nia' }), null);
  assert.equal(s.milestones.expeditionStep, 6);
});
test('tactics customization is bounded at the command boundary and controls survive Farm resume', () => {
  const s = createGame();
  assert.match(command(s, { type: 'tactic-config', ids: ['c1'], key: 'potionAt', value: 1.2 }), /between 0% and 95%/);
  assert.match(command(s, { type: 'tactic-config', ids: ['c1'], key: 'autoSkill', value: 1 }), /enabled or disabled/);
  assert.match(command(s, { type: 'tactic-config', ids: ['c1'], key: 'targetPref', value: 'invalid' }), /target preference/);
  assert.equal(command(s, { type: 'tactic-config', ids: ['c1'], key: 'autoSkill', value: false }), null);
  assert.equal(command(s, { type: 'tactic-config', ids: ['c1'], key: 'potionAt', value: 0.7 }), null);
  assert.equal(command(s, { type: 'tactic-config', ids: ['c1'], key: 'retreatAt', value: 0 }), null);
  assert.deepEqual(effectiveTactics(s.characters[0]), { autoSkill: false, healAt: 0.65, potionAt: 0.7, retreatAt: 0, spPotionAt: 0, targetPref: 'leader' });
  deploy(s, 'meadow', ['c1']); command(s, { type: 'move', ids: ['c1'], point: { x: 6, y: 6 } }); advance(s, 8);
  command(s, { type: 'resume', ids: ['c1'] }); assert.equal(s.characters[0].order, 'farm');
  assert.equal(s.characters[0].tactics.potionAt, 0.7);
});
test('party leader can be changed safely and followers promote an active member if the leader falls', () => {
  const s = createGame(); command(s, { type: 'party', ids });
  assert.equal(command(s, { type: 'leader', ids: ['c2'] }), null);
  assert.equal(s.parties[0].leaderId, 'c2');
  deploy(s, 'meadow'); s.characters[1].hp = 0; tick(s); tick(s);
  assert.equal(s.characters[1].status, 'down');
  assert.equal(s.parties[0].leaderId, 'c1');
});
test('job roles expose distinct frontline, ranged, and support positioning classes', () => {
  const s = createGame(); assert.equal(roleOf(s.characters[0]), 'frontline');
  promote(s, 0, 'archer'); assert.equal(roleOf(s.characters[0]), 'ranged');
  promote(s, 1, 'acolyte'); assert.equal(roleOf(s.characters[1]), 'support');
});
test('holding archers never damage leader targets outside attack range or hold leash', () => {
  const s = createGame(); promote(s, 0, 'swordsman'); promote(s, 1, 'archer');
  command(s, { type: 'party', ids }); deploy(s);
  const [leader, archer] = s.characters, enemy = s.maps.meadow.monsters[0];
  for (const m of s.maps.meadow.monsters) if (m !== enemy) { m.hp = 0; m.respawn = 100; }
  Object.assign(enemy, { x: 12.1, y: 0, hp: 1000, timer: 100, targetId: leader.id });
  command(s, { type: 'tactic-config', ids: ['c1'], key: 'autoSkill', value: false });
  Object.assign(leader, { x: 10.3, y: 0, home: { x: 10.3, y: 0 }, order: 'hold', status: 'holding', targetId: enemy.id, attackTimer: 100 });
  Object.assign(archer, { x: 0, y: 0, home: { x: 0, y: 0 }, order: 'hold', status: 'holding', targetId: null });
  const before = enemy.hp;
  tick(s);
  assert.equal(archer.targetId, null, 'hold must ignore a leader target outside its anchor leash');
  assert.equal(enemy.hp, before, 'leader assistance must not deal remote damage');
});
test('focused targets chase into attack range but never damage remotely or escape the leash', () => {
  const s = createGame(); promote(s, 0, 'swordsman'); promote(s, 1, 'archer');
  command(s, { type: 'party', ids }); deploy(s);
  const [leader, archer] = s.characters, enemy = s.maps.meadow.monsters[0];
  for (const m of s.maps.meadow.monsters) if (m !== enemy) { m.hp = 0; m.respawn = 100; }
  Object.assign(enemy, { x: 12, y: 0, hp: 1000, timer: 100, targetId: null });
  Object.assign(leader, { x: -8, y: 0, home: { x: -8, y: 0 }, order: 'hold', status: 'holding', attackTimer: 100 });
  Object.assign(archer, { x: 0, y: 0, home: { x: 0, y: 0 }, order: 'focus', targetId: enemy.id });
  const before = enemy.hp;
  tick(s);
  assert.equal(enemy.hp, before, 'focused target cannot be damaged before the Archer enters range');
  assert.equal(archer.status, 'moving');
  advance(s, 5);
  assert.ok(enemy.hp < before, 'the explicit focus becomes attackable after repositioning into range');

  Object.assign(archer, { x: 0, y: 0, home: { x: 0, y: 0 }, order: 'focus', targetId: enemy.id, attackTimer: 0 });
  Object.assign(enemy, { x: 22, y: 0, hp: 1000, targetId: null });
  const outOfLeash = enemy.hp;
  tick(s);
  assert.equal(enemy.hp, outOfLeash);
  assert.equal(archer.targetId, null);
  assert.deepEqual([archer.x, archer.y], [0, 0], 'an unreachable focus target does not pull a ranged follower away from Hold');
});
test('manual movement finishes before automatic recall and all repositioning stays in bounds', () => {
  const s = createGame(); promote(s, 0, 'archer'); deploy(s, 'meadow', ['c1']);
  const archer = s.characters[0], destination = { x: archer.x+3, y:archer.y+2 };
  command(s, { type: 'tactic-config', ids: ['c1'], key: 'retreatAt', value: 0.7 });
  archer.hp = stats(archer).hp * 0.5;
  command(s, { type: 'move', ids: ['c1'], point: destination });
  tick(s);
  assert.equal(archer.order, 'move', 'safety automation must not cancel a deliberate Move mid-route');
  let reachedDestinationBeforeRecall = false;
  for (let i = 0; i < 200 && archer.mapId; i++) {
    const before = { x: archer.x, y: archer.y };
    tick(s);
    if (!archer.mapId) reachedDestinationBeforeRecall = Math.hypot(before.x - destination.x, before.y - destination.y) < 0.1;
  }
  assert.ok(reachedDestinationBeforeRecall, 'the explicit Move completes before the next safety tick recalls them');
  assert.equal(archer.status, 'camp'); assert.equal(archer.order, 'farm');
  const bounds = mapBounds('meadow');
  assert.ok(Math.abs(archer.x) <= bounds.x && Math.abs(archer.y) <= bounds.y);
});
test('ranged kite repositioning is clamped to battlefield bounds', () => {
  const s = createGame(); promote(s, 0, 'archer'); deploy(s, 'meadow', ['c1']);
  const archer = s.characters[0], enemy = s.maps.meadow.monsters[0];
  command(s, { type: 'tactic-config', ids: ['c1'], key: 'autoSkill', value: false });
  for (const m of s.maps.meadow.monsters) if (m !== enemy) { m.hp = 0; m.respawn = 100; }
  Object.assign(archer, { x: 15, y: 15, home: { x: 15, y: 15 }, order: 'farm', attackTimer: 0 });
  Object.assign(enemy, { x: 14.9, y: 15, hp: 1000, timer: 100, targetId: null });
  advance(s, 2);
  const bounds = mapBounds('meadow');
  assert.ok(Math.abs(archer.x) <= bounds.x && Math.abs(archer.y) <= bounds.y);
});
test('ranged attackers stop inside their native range while supports stay with the engaging party', () => {
  const ranged = createGame(); promote(ranged, 0, 'archer'); deploy(ranged, 'meadow', ['c1']);
  const archer = ranged.characters[0], target = ranged.maps.meadow.monsters.find(m => m.kind === 'fabre');
  for (const m of ranged.maps.meadow.monsters) if (m !== target) { m.hp = 0; m.respawn = 100; }
  Object.assign(target, { x: 0, y: 0, hp: 1000 }); Object.assign(archer, { x: -5, y: 8, home: { x: -5, y: 8 } });
  advance(ranged, 4);
  assert.ok(Math.hypot(archer.x - target.x, archer.y - target.y) > 3.5);
  assert.ok(Math.hypot(archer.x - target.x, archer.y - target.y) <= stats(archer).range);

  const party = createGame(); promote(party, 0, 'swordsman'); promote(party, 1, 'acolyte');
  command(party, { type: 'party', ids }); deploy(party);
  const leader = party.characters[0], support = party.characters[1], enemy = party.maps.meadow.monsters[0];
  for (const m of party.maps.meadow.monsters) if (m !== enemy) { m.hp = 0; m.respawn = 100; }
  Object.assign(leader, { x: -2, y: 0, home: { x: -2, y: 0 } });
  Object.assign(support, { x: -3, y: 1, home: { x: -3, y: 1 } });
  Object.assign(enemy, { x: 0, y: 0, hp: 1000 }); advance(party, 8);
  assert.ok(Math.hypot(leader.x - support.x, leader.y - support.y) < 5.5);
  assert.ok(Math.hypot(support.x - enemy.x, support.y - enemy.y) <= 8);
  assert.equal(leader.targetId, support.targetId);
});

test('each second job follows its own first job and casts its signature skill', () => {
  for (const [base, job] of Object.entries({ swordsman: 'knight', mage: 'wizard', archer: 'hunter', acolyte: 'priest', merchant: 'blacksmith', thief: 'assassin' })) {
    const s = createGame(), [c, ally] = s.characters;
    const change = job => command(s, { type: 'promote', ids: [c.id], job });
    assert.ok(change(job)); promote(s, 0, base);
    assert.ok(change(job)); c.jobLevel = 40;
    assert.ok(change(job === 'knight' ? 'wizard' : 'knight'));
    assert.equal(change(job), null);
    assert.equal(c.jobLevel, 1);
    command(s, { type: 'party', ids }); deploy(s);
    const mobs = s.maps.meadow.monsters;
    for (const m of mobs) Object.assign(m, { x: c.x, y: c.y, hp: 300, timer: 0 });
    c.targetId = mobs[0].id;
    c.hp = 20; ally.hp = 20;
    assert.equal(command(s, { type: 'skill', ids: [c.id] }), null);
    if (job === 'priest') { assert.ok(ally.hp > 20 && c.hp > 20); continue; }
    const hits = mobs.filter(m => m.hp < 300);
    const expectedTargets = { hunter: 3, assassin: 1, swordsman: 1, merchant: 1, thief: 1 }[job] ?? mobs.length;
    assert.ok(hits.length > 0 && hits.length <= expectedTargets, `${job} should land at least one hit and respect its target cap`);
    if (job === 'wizard') assert.ok(hits.every(m => m.timer >= 2), 'Storm Gust freezes its cluster');
    // Every second job now casts a catalog skill with its own flourish.
    assert.ok(stats(c).skillFx, `${job} signature skill carries a flourish`);
  }
});

test('forging spends shared loot once and applies the resident Blacksmith discount', () => {
  const s = createGame(), inv = s.inventory;
  const forge = () => command(s, { type: 'forge', item: 'dune' });
  assert.ok(forge()); assert.equal(inv.zeny, 150);
  inv.zeny=300; inv.materials = { 'Scorpion Tail': 16, 'Peco Feather':10, Resin: 8 };
  s.characters[0].job = 'blacksmith';
  assert.equal(forge(), null); assert.equal(inv.zeny, 210);
  deploy(s, 'meadow', ['c1']);
  assert.equal(forge(), null); assert.equal(inv.zeny, 30);
  assert.ok(forge()); assert.equal(inv.equipment.dune, 2);
  assert.deepEqual(inv.materials, { 'Scorpion Tail': 0, 'Peco Feather':0, Resin: 0 });
});

test('socketed duplicates can be stored, transferred and unsocketed independently', () => {
  const s = createGame(), [a,b] = s.characters, inv = s.inventory;
  inv.equipment.dune = 2; inv.cards.scorpion = 1;
  const act = (c, type, args) => command(s, { type, ids: [c.id], ...args });
  for (const c of [a,b]) assert.equal(act(c,'equip',{item:'dune'}), null);
  const atk = stats(a).atk;
  assert.equal(act(a,'socket',{card:'scorpion'}), null);
  assert.equal(stats(a).atk,atk); assert.equal(stats(b).atk,atk);
  assert.equal(normalAttackFactor(stats(a).ordinary,{race:'plant'}),1.17);
  assert.equal(normalAttackFactor(stats(b).ordinary,{race:'plant'}),1);
  assert.equal(act(a,'equip',{item:'training'}), null);
  assert.equal(inv.socketed['dune/scorpion'], 1);
  assert.equal(act(b,'equip',{item:'dune',card:'scorpion'}), null);
  assert.equal(inv.equipment.dune, 1); assert.equal(inv.cards.scorpion, 0);
  assert.equal(act(b,'socket',{card:null}), null);
  assert.equal(inv.cards.scorpion, 1); assert.equal(stats(b).atk, atk);
});
test('Dunes card hunting settles the same earned cards live and offline', () => {
  const s=createGame(1),c=s.characters[0],map=s.maps.morroc;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'morroc'}),null);
  const mob=map.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
  Object.assign(c,{level:100,order:'hold',attackTimer:200,autoBuffEnabled:false,
    x:mob.x,y:mob.y,home:{x:mob.x,y:mob.y},autoBattle:{...c.autoBattle,enabled:false},
    tactics:{...c.tactics,autoSkill:false}});
  const rng={seed:1};random(rng);random(rng); // Respawn and retained relic draws.
  const rate=encounterCardRate({cardId:cardForMonster(mob.kind)});
  let id;for(let n=100000;n<750000;n++){if(fieldCardDropRoll(rng.seed,'m'+n)<rate){id='m'+n;break;}}
  assert.ok(id);
  Object.assign(mob,{id,hp:1,rewarded:false,statuses:{poison:{remaining:3,potency:1000,sourceId:c.id}}});
  map.monsters=[mob];s.seed=1;
  const live=structuredClone(s), report=settleOffline(s,1);advance(live,1);
  assert.deepEqual(s.inventory,live.inventory);
  assert.ok(report.loot.some(drop=>drop.name.endsWith(' Card')&&drop.count>0));
});

test('Sand Pact follows the marked adventurer and shares damage only among nearby allies', () => {
  const s = createGame(); promote(s,0,'swordsman'); promote(s,1,'acolyte'); deploy(s,'lair');
  const [a,b] = s.characters, map = s.maps.lair;
  for (const c of [a,b]) Object.assign(c,{ order:'hold', hp:5000, potions:0, tactics:{ ...c.tactics, autoSkill:false }, attackTimer:30 });

  Object.assign(map.monsters[0], { x:14,y:14,timer:20 });
  map.telegraph = { x:14,y:14,radius:4,remaining:0.05,duration:3.5,markedId:a.id };
  // The shared attack uses actual encounter ATK; preserve the spatial rule.
  const profile=mvpTierProfile(map.monsters[0]);
  const half = Math.ceil(monsterAtk(map.monsters[0])*1.2*(profile?.patternScale??1)/2)*healthUnitAtLevel(profile?.vitalityLevel??1);
  const share = (c, before) => Math.abs(before - half - c.hp) < 0.02 || Math.abs(before - half + stats(c).hpRegen - c.hp) < 0.02;
  tick(s); assert.ok(share(a, 5000), `a took its shared hit: ${a.hp}`); assert.ok(share(b, 5000), `b shared it: ${b.hp}`);
  map.telegraph = {x:b.x,y:b.y,radius:4,remaining:0.05,duration:3.5,markedId:a.id};
  b.x = 10; b.y = 10;
  const bBefore = b.hp, aBefore=a.hp;
  const alone=Math.ceil(monsterAtk(map.monsters[0])*1.2*(profile?.patternScale??1))*healthUnitAtLevel(profile?.vitalityLevel??1);
  tick(s); assert.ok(Math.abs(a.hp-Math.max(0,aBefore-alone))<.02);
  assert.ok(b.hp >= bBefore, `b was out of range: ${b.hp}`);
});
test('reserved Phreeoni cards cannot be awarded by local live, offline or replay settlement', () => {
  const setup=createGame(31337), [a,b]=setup.characters;
  Object.assign(a,{job:'swordsman',level:30,jobLevel:20,attributes:{luk:0},skills:{bash:5},autoSkill:false});
  Object.assign(b,{job:'swordsman',level:30,jobLevel:20,autoSkill:false});
  for (const c of [a,b]) {c.hp=stats(c).hp;c.sp=stats(c).sp;}
  deploy(setup,'lair');
  const off=structuredClone(setup);
  settleOffline(off,60);
  assert.ok(off.characters.every(c=>!c.mapId));
  assert.equal(off.inventory.cards.phreeoni,undefined);
  b.order='hold';b.attackTimer=100;
  const map=setup.maps.lair,m=map.monsters.find(x=>x.kind==='phreeoni');
  map.monsters=[m];Object.assign(m,{x:a.x,y:a.y,hp:1,timer:99});
  for (const [id,field] of Object.entries(setup.maps)) if(id!=='lair') field.monsters=[];
  command(setup,{type:'focus',ids:[a.id],mapId:'lair',targetId:m.id});a.attackTimer=0;
  for (const [seed,expected] of [[0,0],[43,0]]) {
    const s=structuredClone(setup);s.seed=seed;tick(s);
    assert.ok(s.maps.lair.bossDefeated);assert.equal(s.inventory.cards.phreeoni||0,expected);
    advance(s,4);assert.equal(s.inventory.cards.phreeoni||0,expected);
  }
});

test('stat training spends earned points atomically and survives job advancement', () => {
  const s = createGame(), c = s.characters[0]; c.level = 10; c.jobLevel = 10;
  const train = points => command(s,{type:'allocate',ids:['c1'],points});
  const before = stats(c);
  assert.ok(train({vit:30,str:30})); assert.equal(c.attributes,undefined);
  assert.equal(train({str:2,agi:2,vit:3,int:3,dex:3,luk:5}),null);
  const after = stats(c);
  assert.ok(after.hp > before.hp);
  assert.ok(after.def > before.def);
  assert.ok(after.atk > before.atk);
  assert.ok(after.matk > before.matk);
  assert.ok(after.aspd >= before.aspd && after.interval < before.interval);
  assert.ok(after.crit > before.crit);
  assert.ok(after.sp > before.sp);
  assert.equal(after.skillBonus, 6);
  assert.equal(command(s,{type:'promote',ids:['c1'],job:'mage'}),null);
  assert.equal(stats(c).crit, after.crit);
});

test('bounties count subsequent matching field kills offline and pay a single claim', () => {
  const s = createGame(), accept = id => command(s,{type:'bounty-accept',id});
  promote(s,0,'mage'); deploy(s,'forest',['c1']); assert.equal(accept('harvest'),null);
  assert.equal(accept('timber'),null); settleOffline(s,40); assert.equal(s.bounties.find(b=>b.id==='harvest').kills,0); assert.ok(s.bounties.find(b=>b.id==='timber').kills>0);
  deploy(s,'meadow',['c2']); settleOffline(s,600);
  assert.equal(s.bounties.find(b=>b.id==='harvest').kills,12);
  const {zeny,equipment} = s.inventory, stock = structuredClone(equipment);
  assert.equal(command(s,{type:'bounty-claim',id:'harvest'}),null);
  assert.equal(s.inventory.zeny,zeny+70); assert.deepEqual(equipment,stock);
  assert.ok(command(s,{type:'bounty-claim',id:'harvest'}));
  assert.equal(accept('harvest'),null); assert.equal(s.bounties.find(b=>b.id==='harvest').kills,0);
});

test('a guild holds up to three contracts, and each one counts its own kills', () => {
  const s = createGame(), accept = id => command(s,{type:'bounty-accept',id});
  assert.equal(accept('harvest'),null); assert.equal(accept('crypt'),null); assert.equal(accept('timber'),null);
  assert.match(accept('caravan'), /contracts at once/);
  assert.match(accept('harvest'), /already hold that contract/);
  assert.equal(command(s,{type:'bounty-abandon',id:'crypt'}),null);
  assert.equal(accept('caravan'),null);
  assert.equal(s.bounties.length,3);
});

test('prepared magic resolves each splash victim against its own affinity', () => {
  const s=createGame(); promote(s,0,'mage');
  assert.equal(command(s,{type:'attune',ids:['c1'],element:'wind'}),null);
  deploy(s,'meadow',['c1']); const c=s.characters[0], mobs=s.maps.meadow.monsters;
  const poring=mobs.find(m=>m.kind==='poring'), fabre=mobs.find(m=>m.kind==='fabre');
  for(const m of [poring,fabre]) Object.assign(m,{x:c.x,y:c.y,hp:400});
  c.targetId=fabre.id;
  // Cycling supported elements in the field is deliberate; switch back to
  // wind so the assertions below still verify each victim's wind affinity.
  assert.equal(command(s,{type:'attune',ids:['c1'],element:'fire'}),null);
  assert.equal(command(s,{type:'attune',ids:['c1'],element:'wind'}),null);
  assert.equal(command(s,{type:'skill',ids:['c1']}),null);
  // Low-level mobs share the current damage units, but each applies its
  // own element multiplier and defense. No legacy field-only tempo bonus.
  assert.equal(400-poring.hp,Math.round(stats(c).atk*1.4*1.5)*PLAYER_DAMAGE_SCALE);
  assert.equal(400-fabre.hp,Math.round(stats(c).atk*2.4-MONSTERS.fabre.def)*PLAYER_DAMAGE_SCALE);
  assert.equal(stats(c).skill,'Lightning Bolt');
});

test('Caravan brooch converts drops from both regions into wearable gear', () => {
  const s=createGame(); s.inventory.zeny=180;
  s.inventory.materials={'Scorpion Tail':8,'Peco Feather':5,Resin:4};
  assert.equal(command(s,{type:'forge',item:'dune'}),null);
  assert.equal(s.inventory.zeny,0); assert.equal(s.inventory.equipment.dune,1);
  assert.equal(command(s,{type:'equip',item:'dune',ids:['c1']}),null);
  assert.equal(stats(s.characters[0]).atk,16); assert.equal(s.inventory.equipment.dune,0);
});

test('Payon rewards a prepared Holy Priest and preserves the healing loadout', () => {
  const s=createGame(), [priest]=s.characters; priest.job='priest';
  const prepare = element => command(s,{type:'attune',ids:[priest.id],element});
  assert.ok(prepare('water')); assert.equal(prepare('holy'),null);
  deploy(s,'payon',[priest.id]); const mobs=s.maps.payon.monsters;
  for(const m of mobs) Object.assign(m,{x:priest.x,y:priest.y,hp:300});
  priest.targetId=mobs[0].id; assert.equal(command(s,{type:'skill',ids:[priest.id]}),null);
  assert.ok(mobs.filter(m=>m.hp<300).length >= Math.ceil(mobs.length * 0.65)); assert.equal(stats(priest).skill,'Magnus Exorcismus');
  assert.equal(prepare('support'),null); assert.equal(stats(priest).skill,'Sanctuary');
  assert.equal(priest.mapId,'payon','changing element does not retreat');
});

test('refinement follows a carded item independently of a second plain copy', async () => {
  const {decodeSave,encodeSave}=await import('../src/persistence.js');
  let s=createGame(); s.inventory.zeny=500; s.inventory.materials.Emveretarcon=13;
  s.inventory.equipment.dune=2; s.inventory.cards.peco=1;
  const act=(id,type,args)=>command(s,{ids:[id],type,...args});
  assert.equal(act('c1','equip',{item:'dune'}),null);
  assert.equal(act('c1','socket',{card:'peco'}),null);
  assert.equal(act('c2','equip',{item:'dune'}),null);
  for(const rank of [1,2,3]) {
    assert.equal(act('c1','refine',{rank}),null);
    assert.ok(act('c1','refine',{rank}));
  }
  assert.equal(s.inventory.zeny,0); assert.equal(s.inventory.materials.Emveretarcon,0);
  assert.equal(act('c1','equip',{item:'training'}),null);
  s=decodeSave(encodeSave(s)).state;
  assert.equal(act('c2','equip',{item:'dune',card:'peco',rank:3}),null);
  assert.equal(stats(s.characters[1]).atk,22); assert.equal(s.inventory.equipment.dune,1);
  assert.equal(act('c2','socket',{card:null}),null);
  assert.equal(act('c2','equip',{item:'training'}),null);
  assert.equal(s.inventory.socketed['dune//3'],1); assert.equal(s.inventory.cards.peco,1);
  assert.equal(decodeSave(encodeSave(s)).state.inventory.socketed['dune//3'],1);
});

test('Oridecon and Elunium refine matching gear from +3 to +4 and survive save validation', async () => {
  const { decodeSave, encodeSave } = await import('../src/persistence.js');
  const s = createGame(); s.inventory.zeny = 1000;
  Object.assign(s.characters[0], { equipment: 'dune', refine: 3 });
  Object.assign(s.characters[1], { equipment: 'reliquary', refine: 3 });
  assert.match(command(s, { type: 'refine', ids: ['c1'], rank: 4 }), /Oridecon/);
  s.inventory.materials.Oridecon = 1; s.inventory.materials.Elunium = 1;
  assert.equal(command(s, { type: 'refine', ids: ['c1'], rank: 4 }), null);
  assert.equal(command(s, { type: 'refine', ids: ['c2'], rank: 4 }), null);
  assert.equal(s.inventory.materials.Oridecon, 0); assert.equal(s.inventory.materials.Elunium, 0);
  assert.equal(s.characters[0].refine, 4); assert.equal(s.characters[1].refine, 4);
  const restored = decodeSave(encodeSave(s)).state;
  assert.equal(restored.inventory.materials.Oridecon, 0);
  assert.equal(restored.characters[0].refine, 4);
});

test('all six transcendent jobs keep their equipment and learned builds at second Job Lv. 50', async () => {
  const {decodeSave,encodeSave}=await import('../src/persistence.js');
  for(const [parent,job] of Object.entries({knight:'lordKnight',priest:'highPriest',wizard:'highWizard',blacksmith:'whitesmith',hunter:'sniper',assassin:'assassinCross'})){
    const s=createGame(), c=s.characters[0];
    Object.assign(c,{job:parent,jobLevel:49,level:35,equipment:'dune',card:'skeleton',refine:2,attributes:{vit:10}});
    if(parent==='wizard')c.element='earth'; if(parent==='priest')c.element='holy';
    const change=()=>command(s,{type:'promote',ids:['c1'],job});
    assert.ok(change()); c.jobLevel=50; assert.equal(change(),null);
    assert.equal(c.jobLevel,1); assert.equal(c.refine,2); assert.deepEqual(c.attributes,{vit:10});
    assert.equal(decodeSave(encodeSave(s)).state.characters[0].job,job);
    assert.ok(stats(c).skill); assert.ok(stats(c).hp>150);
    deploy(s,'payon',['c1']); advance(s,60); assert.ok(c.kills>0);
  }
});

test('field orders target one adventurer, support follows an ally, boss focus remains individual', () => {
  const s = createGame();
  const [a,b] = s.characters;
  a.job='swordsman'; b.job='archer';
  assert.equal(command(s,{type:'party',ids}),null);
  assert.equal(command(s,{type:'deploy',mapId:'meadow',ids}),null);
  assert.ok(command(s,{type:'field-order',ids:['c2'],mapId:'forest',order:'support',allyId:'c1'}));
  assert.equal(command(s,{type:'field-order',ids:['c2'],mapId:'meadow',order:'support',allyId:'c1'}),null);
  b.x = a.x + 12;
  const gap = b.x - a.x;
  tick(s); assert.equal(b.supportId,'c1'); assert.ok(b.x-a.x < gap);
  const boss = createGame();
  boss.characters.forEach((c,i)=>c.job=i?'archer':'swordsman');
  assert.equal(command(boss,{type:'party',ids}),null);
  assert.equal(command(boss,{type:'deploy',mapId:'arena',ids}),null);
  assert.equal(command(boss,{type:'field-order',ids:['c1'],mapId:'arena',order:'boss'}),null);
  assert.equal(boss.characters[0].order,'focus');
  assert.equal(boss.characters[1].order,'farm');
  assert.equal(command(boss,{type:'hold',ids:['c1'],individual:true}),null);
  assert.equal(boss.characters[0].order,'hold');
  assert.equal(boss.characters[1].order,'farm');
});

test('techniques train and persist per adventurer, and manual skills spend only that unit’s SP',async()=>{
  const {decodeSave,encodeSave}=await import('../src/persistence.js');
  const s=createGame(), [a,b]=s.characters; a.job='swordsman'; a.jobLevel=7; b.job='archer'; b.jobLevel=7;
  const run=(type,fields)=>command(s,{type,ids:['c1'],...fields});
  assert.ok(run('technique-train',{skillId:'arrowShower'}));
  assert.equal(run('technique-train',{skillId:'provoke'}),null);
  assert.equal(run('technique-train',{skillId:'magnum'}),null);
  assert.equal(run('technique-slot',{slot:0,skillId:'provoke',auto:false}),null);
  assert.equal(run('technique-slot',{slot:1,skillId:'magnum',auto:true}),null);
  assert.equal(run('deploy',{mapId:'meadow'}),null);
  const target=s.maps.meadow.monsters[0]; target.x=a.x+1; target.y=a.y; target.targetId='c2'; a.targetId=target.id;
  const sp=a.sp, allySp=b.sp;
  assert.ok(run('technique-cast',{slot:1,mapId:'forest'}));
  assert.equal(run('technique-cast',{slot:1,mapId:'meadow'}),null);
  assert.equal(target.targetId,'c1');
  assert.equal(a.sp,sp-5); assert.equal(b.sp,allySp);
  assert.ok(run('technique-cast',{slot:1,mapId:'meadow'}));
  assert.equal(run('technique-cast',{slot:2,mapId:'meadow'}),null);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.deepEqual(loaded.characters[0].techniques,a.techniques);
  assert.equal(loaded.characters[1].techniques,undefined);
});

test('equipment cards survive transfers and keep their effects on the worn instance',async()=>{
  const {decodeSave,encodeSave}=await import('../src/persistence.js');
  const s=createGame(), [a,b]=s.characters;
  s.inventory.gear={knife:1}; s.inventory.gearItems=[{uid:'test_knife',itemId:'knife',refine:0,affixes:[]}];
  s.inventory.cards.scorpion=1;
  const equip=id=>command(s,{type:'gear-equip',ids:[id],slot:'weapon',uid:'test_knife',item:'knife'});
  const socket=(id,card)=>command(s,{type:'gear-card',ids:[id],uid:'test_knife',card,index:0});
  assert.equal(equip(a.id),null); const atk=stats(a).atk;
  assert.equal(socket(a.id,'scorpion'),null); assert.equal(stats(a).atk,atk);
  assert.equal(normalAttackFactor(stats(a).ordinary,{race:'plant'}),1.17);
  assert.equal(command(s,{type:'gear-unequip',ids:[a.id],slot:'weapon'}),null);
  assert.deepEqual(decodeSave(encodeSave(s)).state.inventory.gearItems[0].cards,['scorpion']);
  assert.equal(equip(b.id),null); assert.deepEqual(b.gear.weapon.cards,['scorpion']);
  assert.equal(normalAttackFactor(stats(b).ordinary,{race:'plant'}),1.17);
  assert.equal(socket(b.id,null),null); assert.equal(s.inventory.cards.scorpion,1);
});

test('skills train by job level, one rank at a time, in camp and in the field', () => {
  const s = createGame(), c = s.characters[0];
  Object.assign(c, { job: 'swordsman', jobLevel: 1, skills: {}, activeSkill: null });
  const learn = id => command(s, { type: 'skill-learn', ids: ['c1'], skillId: id });
  // Rank 2 of Bash unlocks at Job Lv. 2; the first rank is immediate.
  assert.equal(learn('bash'), null);
  assert.equal(c.skills.bash, 1);
  assert.equal(c.activeSkill, 'bash', 'the first trained skill becomes the active cast');
  assert.match(learn('bash'), /Job Lv\. 2/);
  // Another line's skill is refused outright.
  assert.match(learn('fire_bolt'), /class line/);
  c.jobLevel = 6;
  assert.equal(learn('bash'), null);
  assert.equal(c.skills.bash, 2);
  // A learned skill can take over the cast without losing the earlier rank.
  assert.equal(learn('magnum_break'), null);
  assert.equal(c.activeSkill, 'bash');
  assert.equal(command(s, { type: 'skill-active', ids: ['c1'], skillId: 'magnum_break' }), null);
  assert.equal(c.activeSkill, 'magnum_break');
  assert.equal(stats(c).skill, 'Magnum Break');
  // Deployed adventurers can train without changing their auto-skill rotation.
  command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' });
  assert.equal(learn('bash'), null);
  assert.equal(c.skills.bash, 3);
  assert.equal(c.mapId, 'meadow');
  assert.equal(c.activeSkill, 'magnum_break');
  assert.equal(command(s, { type: 'skill-active', ids: ['c1'], skillId: 'bash' }), null);
  assert.equal(c.activeSkill,'bash');
  assert.equal(c.mapId,'meadow','changing active skills does not interrupt deployment');
});

test('trained ranks raise skill damage, add flourish data, and respect the area target cap', () => {
  const run = rank => {
    const s = createGame(4242), c = s.characters[0];
    Object.assign(c, { job: 'swordsman', level: 20, jobLevel: 20, skills: { bash: 1, magnum_break: rank }, activeSkills: ['magnum_break'], activeSkill: 'magnum_break' });
    command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' });
    c.sp = stats(c).sp; c.cooldown = 0;
    const mobs = s.maps.meadow.monsters;
    for (const m of mobs) Object.assign(m, { x: 0, y: 0, hp: 4000, timer: 0, statuses: {} });
    Object.assign(c, { x: 0, y: 0, home: { x: 0, y: 0 } });
    c.targetId = mobs[0].id;
    // Four casts share one seed, so both ranks see the same hit/miss rolls and
    // only the rank scaling differs.
    for (let i = 0; i < 4; i++) {
      c.cooldown = 0; c.sp = stats(c).sp;
      c.skillTimers = {};
      assert.equal(command(s, { type: 'skill', ids: ['c1'] }), null);
    }
    const hit = mobs.filter(m => m.hp < 4000);
    const damage = mobs.reduce((sum, m) => sum + (4000 - m.hp), 0);
    return { state: s, hit, damage, st: stats(c) };
  };
  const low = run(1), high = run(2);
  // Area skills are capped at three targets per cast and stagger them.
  assert.ok(low.hit.length > 0 && low.hit.length <= 3);
  assert.ok(low.hit.every(m => m.timer >= 2));
  // Rank 2 is strictly stronger than rank 1 for the same adventurer.
  assert.ok(high.damage > low.damage, `${high.damage} should exceed ${low.damage}`);
  assert.ok(high.st.skillPower > low.st.skillPower);
  // Burning is applied by Magnum Break and reported as an effect with its flourish.
  const fx = low.state.effects.filter(e => e.kind === 'skill' && e.fx === 'firePillar');
  assert.ok(fx.length > 0, 'the Magnum Break flourish travels with the effect record');
  assert.ok(low.hit.some(m => m.statuses.burning));
});

test('healing skills restore the most wounded ally once per cooldown', () => {
  const s = createGame(), [healer, ally] = s.characters;
  Object.assign(healer, { job: 'acolyte', jobLevel: 12, skills: { heal: 2 }, activeSkill: 'heal' });
  assert.equal(command(s, { type: 'party', ids: ['c1', 'c2'] }), null);
  assert.equal(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'meadow' }), null);
  healer.x = ally.x = 0; healer.y = ally.y = 0;
  ally.hp = 30; healer.hp = stats(healer).hp;
  assert.equal(command(s, { type: 'skill', ids: ['c1'] }), null);
  assert.ok(ally.hp > 30 && ally.hp <= stats(ally).hp);
  assert.ok(s.effects.some(e => e.kind === 'heal' && e.fx === 'heal' && e.text.startsWith('+')));
  const healed = ally.hp;
  assert.ok(command(s, { type: 'skill', ids: ['c1'] }), 'the cooldown blocks an immediate second cast');
  assert.equal(ally.hp, healed);
});

test('a job change starts the new line\'s training from its signature skill', () => {
  const s = createGame(), c = s.characters[0];
  Object.assign(c, { job: 'swordsman', jobLevel: 50, skills: { bash: 3, magnum_break: 2 }, activeSkill: 'magnum_break' });
  assert.equal(command(s, { type: 'promote', ids: ['c1'], job: 'knight' }), null);
  // Knights still train Swordsman skills, so the ranks survive the promotion and
  // the new line's signature skill joins them.
  assert.deepEqual(c.skills, { bash: 3, magnum_break: 2, pierce: 1 });
  assert.equal(c.activeSkill, 'bash');
  assert.equal(stats(c).skill, 'Bash');
  assert.ok(c.activeSkills.includes('pierce'));
  assert.ok(Object.hasOwn(SKILLS, c.activeSkill));
  // The trained cast carries a flourish the renderer can draw.
  assert.ok(stats(c).skillFx);
});

test('merchant sell-back pays half the buy price and removes the piece from storage', () => {
  const s = createGame();
  const before = s.inventory.gearItems.length, zeny = s.inventory.zeny;
  const uid = s.inventory.gearItems[0].uid, itemId = s.inventory.gearItems[0].itemId;
  assert.equal(command(s, { type: 'gear-sell', uid }), null);
  assert.equal(s.inventory.gearItems.length, before - 1);
  assert.equal(s.inventory.zeny, zeny + sellPrice(itemId));
  assert.ok(sellPrice(itemId) > 0);
  assert.match(command(s, { type: 'gear-sell', uid }), /not in shared storage/);
});

test('achievements pay their reward once and only when complete', () => {
  const s = createGame();
  assert.match(command(s, { type: 'achievement-claim', id: 'first-hunt' }), /not complete/);
  s.milestones.enemiesDefeated = 1;
  const zeny = s.inventory.zeny;
  assert.equal(command(s, { type: 'achievement-claim', id: 'first-hunt' }), null);
  assert.equal(s.inventory.zeny, zeny + 50);
  assert.match(command(s, { type: 'achievement-claim', id: 'first-hunt' }), /already claimed/);
  assert.match(command(s, { type: 'achievement-claim', id: 'no-such' }), /not complete/);
});

test('the collection book records monsters, gear and cards as they are found', () => {
  const s = createGame();
  ensureRecords(s);
  discoverRecords(s, { monster: 'poring' });
  discoverRecords(s, { monster: 'poring' });
  discoverRecords(s, { card: 'phreeoni' });
  addGearToBag(s, 'knife');
  assert.equal(s.collection.monsters.poring, 2);
  assert.equal(s.collection.cards.phreeoni, true);
  assert.equal(s.collection.items.knife, true);
  assert.equal(achievementState(s).find(a => a.id === 'first-card').complete, true);
});

test('a bounty claim counts toward the contract achievement', () => {
  const s = createGame();
  s.bounties = [{ id: 'harvest', kills: 12 }];
  assert.equal(command(s, { type: 'bounty-claim', id: 'harvest' }), null);
  assert.equal(s.milestones.bountiesClaimed, 1);
});

test('eggs hatch into pets whose grade follows the egg table', () => {
  const s = createGame();
  ensureRecords(s);
  s.inventory.eggs.common = 1;
  assert.equal(command(s, { type: 'egg-hatch', grade: 'common' }), null);
  assert.equal(s.inventory.eggs.common, 0);
  assert.equal(s.inventory.pets.length, 1);
  assert.ok(['common', 'rare', 'epic'].includes(s.inventory.pets[0].grade));
  assert.match(command(s, { type: 'egg-hatch', grade: 'common' }), /no Common egg/);
});

test('pets equip to an adventurer at camp, add a bonus, and return to storage', () => {
  const s = createGame();
  ensureRecords(s);
  s.inventory.pets.push({ uid: 'p900', species: 'poring', grade: 'epic' });
  const c = s.characters[0], before = stats(c);
  assert.equal(command(s, { type: 'pet-equip', id: c.id, uid: 'p900' }), null);
  assert.equal(c.pet.uid, 'p900');
  assert.equal(s.inventory.pets.length, 0);
  const after = stats(c);
  assert.equal(after.atk - before.atk, PET_GRADE_INFO.epic.atk);
  assert.equal(after.hp - before.hp, PET_GRADE_INFO.epic.hp);
  assert.equal(command(s, { type: 'pet-unequip', id: c.id }), null);
  assert.equal(c.pet, null);
  assert.equal(stats(c).atk, before.atk);
});

test('three same-grade pets merge into one pet of the next grade', () => {
  const s = createGame();
  ensureRecords(s);
  s.inventory.pets = ['a', 'b', 'c'].map(uid => ({ uid, species: 'fabre', grade: 'common' }));
  assert.equal(command(s, { type: 'pet-merge', grade: 'common' }), null);
  assert.equal(s.inventory.pets.length, 1);
  assert.equal(s.inventory.pets[0].grade, 'rare');
  assert.match(command(s, { type: 'pet-merge', grade: 'common' }), /needs 3/);
  assert.match(command(s, { type: 'pet-merge', grade: 'legendary' }), /cannot be merged/);
});

test('chat messages are validated, capped, and whispers need a name', () => {
  const s = createGame();
  assert.equal(command(s, { type: 'chat-send', channel: 'world', text: '  hello  ' }), null);
  assert.equal(s.chat.at(-1).text, 'hello');
  assert.match(command(s, { type: 'chat-send', channel: 'world', text: '   ' }), /1 to 200/);
  assert.match(command(s, { type: 'chat-send', channel: 'shout', text: 'x' }), /channel/);
  assert.match(command(s, { type: 'chat-send', channel: 'whisper', text: 'hi' }), /Whisper to a name/);
  assert.equal(command(s, { type: 'chat-send', channel: 'whisper', target: 'Lyra', text: 'hi' }), null);
  assert.equal(s.chat.at(-1).to, 'Lyra');
  for (let i = 0; i < 230; i++) command(s, { type: 'chat-send', channel: 'guild', text: 'x' });
  assert.equal(s.chat.length, 200);
});

test('friends are unique and capped', () => {
  const s = createGame();
  assert.equal(command(s, { type: 'friend-add', name: 'Mira' }), null);
  assert.match(command(s, { type: 'friend-add', name: 'mira' }), /already a friend/);
  assert.match(command(s, { type: 'friend-add', name: '' }), /1 to 20/);
});

test('the guild can be renamed and takes only empty logo slots', () => {
  const s = createGame();
  assert.equal(command(s, { type: 'guild-rename', name: '  Morning Hunters  ' }), null);
  assert.equal(guildState(s).name, 'Morning Hunters');
  assert.match(command(s, { type: 'guild-rename', name: '' }), /1 to 24/);
  assert.equal(command(s, { type: 'guild-logo', logo: 'slot-3' }), null);
  assert.equal(guildState(s).logo, 'slot-3');
  assert.match(command(s, { type: 'guild-logo', logo: 'slot-13' }), /logo slots/);
  assert.equal(command(s, { type: 'guild-logo', logo: null }), null);
});

test('guild quests count progress from the stage start and pay once per stage', () => {
  const s = createGame();
  s.milestones.enemiesDefeated = 40;
  assert.match(command(s, { type: 'guild-quest-claim' }), /not complete/);
  s.milestones.enemiesDefeated = 40 + GUILD_QUESTS[0].count;
  const zeny = s.inventory.zeny;
  assert.equal(command(s, { type: 'guild-quest-claim' }), null);
  assert.equal(s.inventory.zeny, zeny + GUILD_QUESTS[0].reward);
  assert.equal(guildState(s).quest.id, GUILD_QUESTS[1].id);
  assert.equal(guildState(s).progress, 0);
});


test('a card combo is active only while all of its cards are worn and adds its bonus', () => {
  const s = createGame();
  const c = s.characters[0];
  const base = stats(c);
  c.gear = { weapon: { uid: 'g900', itemId: 'knife', refine: 0, affixes: [], cards: ['scorpion'] } };
  assert.equal(activeCardCombos(c).length, 0);
  c.gear.head = { uid: 'g901', itemId: 'cap', refine: 0, affixes: [], cards: ['skeleton'] };
  assert.deepEqual(activeCardCombos(c).map(combo => combo.id), ['desert-hunt']);
  const withCombo = stats(c).atk;
  c.gear.head.cards = [];
  assert.equal(activeCardCombos(c).length, 0);
  assert.equal(withCombo - stats(c).atk, CARDS.skeleton.atk + CARD_COMBOS[0].bonus.atk);
  assert.ok(withCombo > base.atk);
});

test('auto allocation spends status points toward the selected build and stays within cost and cap', () => {
  const s = createGame(); const c = s.characters[0];
  c.level = 99; c.job = 'assassin'; c.buildId = 'assassin-katar'; c.attributes = {};
  const points = availablePoints(c);
  const plan = autoAllocationPlan(c);
  const total = Object.values(plan).reduce((sum, n) => sum + n, 0);
  assert.ok(total > 0, 'a plan is produced');
  assert.ok((plan.str || 0) > (plan.int || 0) && (plan.str || 0) > 0 && (plan.agi || 0) > 0, 'melee assassin favours STR and AGI');
  assert.equal(command(s, { type: 'allocate', ids: [c.id], points: plan }), null);
  assert.ok(availablePoints(c) >= 0 && availablePoints(c) < points, 'points are spent');
  assert.ok(Object.values(c.attributes).every(v => v <= ATTRIBUTE_CAP));
  // Re-running on a spent character only spends what is left, and never over-commits.
  const again = autoAllocationPlan(c);
  if (Object.keys(again).length) assert.equal(command(s, { type: 'allocate', ids: [c.id], points: again }), null);
  assert.ok(availablePoints(c) >= 0);
});

test('auto allocation follows caster and healer builds rather than melee weights', () => {
  const s = createGame(); const c = s.characters[0];
  c.level = 60; c.attributes = {};
  c.job = 'mage'; c.buildId = 'mage-bolts';
  const mage = autoAllocationPlan(c);
  assert.ok(mage.int > (mage.str || 0), 'mage favours INT over STR');
  c.job = 'acolyte'; c.buildId = 'acolyte-healer'; c.attributes = {};
  const healer = autoAllocationPlan(c);
  assert.ok(healer.int > (healer.str || 0) && healer.vit > 0, 'healer favours INT and VIT');
});

test('every field and dungeon spawns 3 RO species plus Elite and Mini-Boss variants, and Elites award 3x rewards', () => {
  const s = createGame(42);
  assert.equal(Object.keys(s.maps).length, 81);
  // Check South Prontera Gate (meadow): Poring, Fabre, Lunatic + [Mini-Boss] Mastering + [Elite]
  const meadow = s.maps.meadow.monsters;
  assert.ok(meadow.some(m => m.kind === 'poring') && meadow.some(m => m.kind === 'fabre') && meadow.some(m => m.kind === 'lunatic'));
  const mini = meadow.find(m => m.isMiniBoss);
  assert.ok(mini && mini.kind === 'mastering' && monsterLabel(mini).startsWith('[Mini-Boss] Mastering'));
  const elite = meadow.find(m => m.isElite);
  assert.ok(elite && monsterMaxHp(elite) === PLAYER_DAMAGE_SCALE * Math.round(MONSTERS[elite.kind].hp * 2.2));
  assert.equal(baselineMonsterAtk(elite), Math.round(MONSTERS[elite.kind].atk * 1.35));
  assert.equal(monsterAtk(elite), Math.round(baselineMonsterAtk(elite) * monsterAtkScale(elite)));
  assert.ok(monsterLabel(elite).startsWith('[Elite] '));

  // Verify 3x Zeny & EXP on Elite kill vs normal kill
  const hero = s.characters[0];
  promote(s, 0, 'swordsman');
  deploy(s, 'meadow', ['c1']);
  for (const m of meadow) if (m !== elite) { m.hp = 0; m.respawn = 99; }
  Object.assign(hero, { x: elite.x, y: elite.y, home: { x: elite.x, y: elite.y }, attackTimer: 0 });
  elite.hp = 1;
  const zenyBefore = s.inventory.zeny;
  advance(s, 2);
  assert.equal(s.inventory.zeny - zenyBefore, Math.round(MONSTERS[elite.kind].zeny * ELITE_REWARD_MULT));
});

test('boss maps spawn Boss at slot 0 with 4 retinue bodyguards and clear retinue upon Boss victory', () => {
  const s = createGame(77);
  promote(s, 0, 'swordsman'); promote(s, 1, 'archer');
  deploy(s, 'arena');
  const arena = s.maps.arena;
  assert.equal(arena.monsters.length, MAPS.arena.count);
  assert.equal(arena.monsters[0].kind, 'baphomet');
  assert.ok(arena.monsters.slice(1).some(m => m.kind === 'baphometJr'));
  assert.ok(arena.monsters.slice(1).some(m => m.kind === 'stemWorm'));
  arena.monsters[0].hp = 1;
  Object.assign(s.characters[0], { x: arena.monsters[0].x, y: arena.monsters[0].y, attackTimer: 0 });
  advance(s, 3);
  assert.equal(arena.bossDefeated, true);
  assert.ok(arena.monsters.every(m => m.hp <= 0), 'surviving retinue bodyguards clear when the Boss falls');
});

test('attack motion holds an automated fighter still, but a manual move cancels it', () => {
  const s = createGame(42);
  deploy(s, 'meadow', ['c1']);
  const c = s.characters[0], m = s.maps.meadow.monsters[0];
  c.tactics.autoSkill = false;
  Object.assign(c, { x: m.x + 1, y: m.y, home: { x: m.x, y: m.y }, targetId: m.id, order: 'focus', attackTimer: 0 });
  tick(s, 0.1);
  assert.ok(c.attackFlash > 0);
  const before = { x: c.x, y: c.y };
  m.x += 5;
  tick(s, 0.1);
  assert.deepEqual({ x: c.x, y: c.y }, before);
  assert.equal(command(s, { type: 'move', ids: ['c1'], point: snapToFloor('meadow',{ x: c.x + 4, y: c.y }) }), null);
  tick(s, 0.1);
  assert.equal(c.attackFlash, 0);
  assert.notDeepEqual({ x: c.x, y: c.y }, before);
});

test('manual skills cannot fire during an explicit move order', () => {
  const s = createGame(91);
  const c = s.characters[0];
  c.job = 'swordsman';
  deploy(s, 'meadow', ['c1']);
  const mob = s.maps.meadow.monsters[0];
  mob.x = c.x + 1; mob.y = c.y; c.targetId = mob.id;
  assert.equal(command(s, { type: 'move', ids: ['c1'], mapId: 'meadow', point: { x: c.x + 3, y: c.y } }), null);
  const hp = mob.hp, sp = c.sp;
  assert.ok(command(s, { type: 'skill', ids: ['c1'] }));
  assert.equal(mob.hp, hp);
  assert.equal(c.sp, sp);
});

test('auto-battle validates, filters monsters and range, and leaves manual focus available', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']);
  const c = s.characters[0];
  Object.assign(c, { x:0, y:0, home:{x:0,y:0}, order:'farm', targetId:null, attackTimer:100 });
  c.tactics.autoSkill = false;
  const poring = s.maps.meadow.monsters.find(m => m.kind === 'poring');
  const fabre = s.maps.meadow.monsters.find(m => m.kind === 'fabre');
  Object.assign(poring, { x:2, y:0, timer:100 });
  Object.assign(fabre, { x:12, y:0, timer:100 });
  s.maps.meadow.monsters = [poring, fabre];
  const config = {type:'auto-battle', ids:['c1'], enabled:true, target:'fabre', radius:6, wholeMap:false};
  const before = structuredClone(c.autoBattle);
  for (const invalid of [{radius:0}, {radius:3.2}, {target:'fake'}, {enabled:1}, {wholeMap:'yes'}]) {
    assert.ok(command(s, {...config, ...invalid})); assert.deepEqual(c.autoBattle, before);
  }
  assert.equal(command(s, config), null);
  tick(s); assert.equal(c.targetId, null, 'matching enemy outside radius is ignored');
  assert.equal(command(s, {...config, wholeMap:true}), null);
  tick(s); assert.equal(c.targetId, fabre.id, 'whole map finds the selected species');
  assert.equal(command(s, {...config, enabled:false, wholeMap:true}), null);
  tick(s); assert.equal(c.targetId, null, 'disabled auto-battle does not acquire a target');
  assert.equal(command(s, {type:'focus', ids:['c1'], targetId:poring.id}), null);
  tick(s); assert.equal(c.targetId, poring.id, 'manual focus ignores the auto filter');
});

test('SP auto potions use only carried Blue Potion stock with validated purchases', () => {
  const s = createGame();
  assert.ok(command(s, {type:'blue-potion-buy', ids:['c1'], quantity:0}));
  assert.ok(command(s, {type:'blue-potion-buy', ids:['c1'], quantity:2}));
  assert.equal(command(s, {type:'blue-potion-buy', ids:['c1'], quantity:1}), null);
  assert.equal(s.inventory.zeny, 50); assert.equal(s.inventory.items.blue_potion, 1);
  assert.equal(command(s,{type:'supply-transfer',ids:['c1'],item:'blue_potion',quantity:1}),null);
  assert.ok(command(s, {type:'tactic-config', ids:['c1'], key:'spPotionAt', value:1}));
  assert.equal(command(s, {type:'tactic-config', ids:['c1'], key:'spPotionAt', value:0.5}), null);
  deploy(s, 'meadow', ['c1']);
  const c = s.characters[0]; c.sp = 0; c.tactics.autoSkill = false;
  tick(s); assert.equal(c.supplies.blue_potion,undefined); assert.equal(s.inventory.items.blue_potion,0); assert.ok(c.sp > 40);
  c.sp = 0; tick(s); assert.ok(c.sp < 1, 'empty stock does not restore SP');
});

test('auto-battle species and carried SP potion rules agree during offline settlement', () => {
  const live = createGame(84);
  live.inventory.items.blue_potion=2;
  assert.equal(command(live,{type:'supply-transfer',ids:['c1'],item:'blue_potion',quantity:2}),null);
  deploy(live, 'meadow', ['c1']);
  const c = live.characters[0];
  c.sp = 0; c.tactics.spPotionAt = 0.5; c.tactics.autoSkill = false;
  command(live, {type:'auto-battle', ids:['c1'], enabled:true, target:'fabre', radius:12, wholeMap:true});
  const offline = structuredClone(live);
  advance(live, 5, {effects:false}); settleOffline(offline, 5);
  assert.deepEqual(offline.characters, live.characters);
  assert.deepEqual(offline.inventory, live.inventory);
});

test('standing auto-battle attacks in weapon range without chasing or kiting; explicit move wins', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']);
  const c = s.characters[0]; c.job='archer'; c.hp=stats(c).hp; c.sp=stats(c).sp;
  Object.assign(c, {x:0,y:0,home:{x:0,y:0},order:'farm',targetId:null});
  c.tactics.autoSkill = false;
  const enemy = s.maps.meadow.monsters.find(m => m.kind==='fabre');
  Object.assign(enemy,{x:stats(c).range+5,y:0,home:{x:stats(c).range+5,y:0},timer:100});
  s.maps.meadow.monsters=[enemy];
  assert.equal(command(s, {type:'auto-battle', ids:['c1'], enabled:true, target:'all', radius:32, wholeMap:false, standing:true}), null);
  advance(s, 1); assert.equal(c.x,0); assert.equal(c.y,0); assert.equal(c.targetId,null);
  Object.assign(enemy,{x:0.5,y:0,home:{x:0.5,y:0},timer:100});
  const hp=enemy.hp; advance(s,1); assert.ok(enemy.hp < hp); assert.equal(c.x,0); assert.equal(c.y,0);
  assert.equal(command(s,{type:'move',ids:['c1'],point:{x:5,y:0},individual:true}),null);
  advance(s,1); assert.ok(c.x > 0, 'explicit movement overrides stationary automation');
});

test('elite auto targeting distinguishes an elite monster from its normal species', () => {
  const s = createGame(); deploy(s, 'meadow', ['c1']);
  const c=s.characters[0]; Object.assign(c,{x:0,y:0,home:{x:0,y:0},order:'farm',targetId:null,attackTimer:100});
  c.tactics.autoSkill=false;
  const normal=s.maps.meadow.monsters.find(m=>m.kind==='fabre' && !m.isElite);
  const elite=s.maps.meadow.monsters.find(m=>m.isElite);
  Object.assign(elite,{kind:'fabre',x:4,y:0,timer:100}); Object.assign(normal,{x:1,y:0,timer:100});
  s.maps.meadow.monsters=[normal,elite];
  const cfg={type:'auto-battle',ids:['c1'],enabled:true,target:'elite:fabre',radius:20,wholeMap:false,standing:false};
  assert.equal(command(s,cfg),null); tick(s); assert.equal(c.targetId,elite.id);
  assert.ok(command(s,{...cfg,target:'elite:nope'}));
});

test('stationary targeting and elite preference settle identically offline', () => {
  const live=createGame(12); deploy(live,'meadow',['c1']);
  const c=live.characters[0]; c.job='archer'; c.tactics.autoSkill=false;
  command(live,{type:'auto-battle',ids:['c1'],enabled:true,target:'elite:fabre',radius:24,wholeMap:true,standing:true});
  const position={x:c.x,y:c.y}, offline=structuredClone(live);
  advance(live, 5, {effects:false}); settleOffline(offline,5);
  assert.deepEqual(offline.characters,live.characters);
  assert.equal(offline.characters[0].x,position.x); assert.equal(offline.characters[0].y,position.y);
});

test('auto-battle range preview follows the adventurer even in a marked farm', async () => {
  const {autoBattleArea}=await import('../src/sim.js');
  const s=createGame(); deploy(s,'meadow',['c1']); const c=s.characters[0];
  Object.assign(c,{x:4,y:5,home:{x:0,y:0},order:'farm'});
  const cfg={type:'auto-battle',ids:['c1'],enabled:true,target:'all',radius:12,wholeMap:false,standing:false};
  const preview=autoBattleArea(s,c,cfg,true);
  assert.deepEqual([preview.x,preview.y,preview.radius],[4,5,12]);
  command(s,cfg);
  const actual=autoBattleArea(s,c,c.autoBattle);
  assert.deepEqual([actual.x,actual.y,actual.radius],[preview.x,preview.y,preview.radius]);
  command(s,{type:'rally',ids:['c1'],individual:true,mapId:'meadow',point:{x:2,y:3},radius:6});
  const marked=autoBattleArea(s,c,cfg,true);
  command(s,cfg); const applied=autoBattleArea(s,c,c.autoBattle);
  assert.deepEqual([marked.x,marked.y],[4,5]);
  c.x=7; c.y=8; assert.deepEqual([autoBattleArea(s,c,c.autoBattle).x,autoBattleArea(s,c,c.autoBattle).y],[7,8]);
  assert.deepEqual([applied.x,applied.y,applied.radius],[marked.x,marked.y,12]);
});

test('moving range searches from the current position and accepts up to 192 units', () => {
  const s=createGame(); deploy(s,'meadow',['c1']); const c=s.characters[0];
  c.tactics.autoSkill=false; c.attackTimer=100;
  Object.assign(c,{x:0,y:0,home:{x:0,y:0},order:'farm'});
  const m=s.maps.meadow.monsters[0]; Object.assign(m,{x:20,y:0,timer:100,targetId:null}); s.maps.meadow.monsters=[m];
  const cfg={type:'auto-battle',ids:['c1'],enabled:true,target:'all',radius:10,wholeMap:false};
  assert.equal(command(s,cfg),null); tick(s); assert.equal(c.targetId,null);
  c.x=12; tick(s); assert.equal(c.targetId,m.id);
  assert.equal(command(s,{...cfg,radius:192}),null);
  assert.ok(command(s,{...cfg,radius:193}));
});

test('retreat casts can be cancelled by a move, survive damage, and do not survive defeat', () => {
  const s=createGame(); deploy(s,'meadow',['c1']); const c=s.characters[0];
  s.maps.meadow.monsters=[];
  command(s,{type:'retreat',ids:['c1']}); advance(s,1);
  assert.equal(c.cast.kind,'retreat');
  command(s,{type:'move',ids:['c1'],point:{x:c.x+2,y:c.y}});
  assert.equal(c.cast,null); assert.equal(c.order,'move'); advance(s,3); assert.equal(c.mapId,'meadow');
  const m=createGame().maps.meadow.monsters[0]; Object.assign(m,{x:c.x,y:c.y,home:{x:c.x,y:c.y},targetId:c.id,timer:0,attackFlash:0});
  s.maps.meadow.monsters=[m]; c.hp=stats(c).hp; c.potions=0;
  command(s,{type:'retreat',ids:['c1']}); const hp=c.hp; advance(s,0.5);
  assert.ok(c.hp<hp); assert.equal(c.cast.kind,'retreat');
  c.hp=0; tick(s); assert.equal(c.status,'down'); assert.equal(c.cast,null); assert.equal(c.mapId,'meadow');
});

test('a field return cast settles with the same timing online and offline', () => {
  const live=createGame(); deploy(live,'meadow',['c1']); live.maps.meadow.monsters=[];
  command(live,{type:'retreat',ids:['c1']}); advance(live,1,{effects:false});
  const offline=structuredClone(live); advance(live,1,{effects:false}); settleOffline(offline,1);
  assert.deepEqual(offline.characters,live.characters); assert.equal(live.characters[0].mapId,null);
});

test('manual revival selects individuals, keeps ordinary fields cooldown-free, and preserves dead units offline', () => {
  const s=createGame(); command(s,{type:'party',ids}); deploy(s);
  s.maps.meadow.monsters=[];
  const [a,b]=s.characters; a.hp=0; b.hp=0; tick(s);
  const positions=s.characters.map(c=>({x:c.x,y:c.y}));
  settleOffline(s,5);
  assert.ok(s.characters.every(c=>c.hp===0 && c.mapId==='meadow'));
  assert.deepEqual(s.characters.map(c=>({x:c.x,y:c.y})),positions);
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  assert.ok(a.hp>0); assert.equal(b.hp,0);
  a.hp=0; tick(s); assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  assert.equal(b.hp,0); assert.equal(command(s,{type:'revive',ids:['c2']}),null);
  assert.match(command(s,{type:'revive',ids:['c2']}),/defeated/);
});

test('MVP manual revive cooldown is per character, persists on save, and cannot be bypassed by selecting a group', async () => {
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  const s=createGame(); promote(s,0,'swordsman'); promote(s,1,'archer'); deploy(s,'arena');
  const [a,b]=s.characters; a.hp=0; b.hp=0; tick(s);
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  a.hp=0; tick(s);
  assert.match(command(s,{type:'revive',ids}),/cooldown/);
  assert.equal(b.hp,0,'group command is atomic');
  assert.equal(command(s,{type:'revive',ids:['c2']}),null);
  const loaded=decodeSave(encodeSave(s)).state, c=loaded.characters[0];
  assert.match(command(loaded,{type:'revive',ids:['c1']}),/cooldown/);
  // Isolate the clock from further combat; only simulation time passes.
  loaded.characters[1].hp=0; loaded.characters[1].status='down';
  advance(loaded,60);
  assert.equal(command(loaded,{type:'revive',ids:['c1']}),null);
  assert.ok(c.hp>0);
});

test('legacy fallen adventurers at camp can still recover and offline boss expeditions stay reward-free', () => {
  const s=createGame(); const c=s.characters[0]; c.hp=0; c.status='down';
  assert.equal(command(s,{type:'recover',ids:['c1']}),null);
  assert.equal(c.hp,stats(c).hp); assert.equal(c.status,'camp');
  promote(s,0,'swordsman'); promote(s,1,'archer'); deploy(s,'arena');
  c.hp=0; tick(s);
  const before=structuredClone(s.inventory); settleOffline(s,120);
  assert.equal(c.mapId,null); assert.equal(c.status,'down');
  assert.deepEqual(s.inventory,before); assert.equal(s.milestones.bossKills,0);
});

test('MVP cooldown does not restrict a cleared boss map or an ordinary field', () => {
  const s=createGame(); promote(s,0,'swordsman'); promote(s,1,'archer'); deploy(s,'arena');
  const c=s.characters[0]; c.hp=0; tick(s);
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  c.hp=0; tick(s); assert.match(command(s,{type:'revive',ids:['c1']}),/cooldown/);
  s.maps.arena.bossDefeated=true; s.maps.arena.monsters[0].hp=0;
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  c.mapId='meadow'; c.hp=0; c.status='down';
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
});

test('field miniboss hunts unlock roster slots without MVP kills and count distinct fields', () => {
  const s=createGame(); const c=s.characters[0]; c.level=100; c.hp=stats(c).hp; c.tactics.autoSkill=false;
  const maps=['meadow','forest','morroc'];
  for (let i=0;i<15;i++) {
    const id=maps[i%maps.length], map=s.maps[id], mini=map.monsters.find(m=>m.isMiniBoss);
    c.mapId=id; c.status='farming'; c.order='farm'; c.hp=stats(c).hp;
    c.x=mini.x; c.y=mini.y; c.home={x:c.x,y:c.y}; c.attackTimer=0;
    mini.hp=1; mini.rewarded=false; mini.targetId=null; mini.timer=100;
    map.monsters=[mini];
    advance(s,2);
    assert.equal(mini.rewarded,true,`miniboss kill ${i}`);
    assert.equal(s.milestones.miniBossKills,i+1);
    assert.equal(Object.values(s.inventory.minibossTokens).reduce((a,b)=>a+b,0),i+1);
    if (i===3) assert.equal(rosterLimit(s),2);
    if (i===4) assert.equal(rosterLimit(s),3);
  }
  assert.equal(Object.keys(s.milestones.miniBossMaps).length,3);
  assert.equal(rosterLimit(s),4);
  s.milestones.forestKills=35;
  assert.equal(rosterLimit(s),5); assert.equal(s.milestones.bossKills,0);
});

test('experimental insignias forge atomically, equip, affect stats and persist', async () => {
  const {FORGE}=await import('../src/data.js');
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  for (const item of Object.keys(FORGE).filter(id=>id.endsWith('_emblem'))) {
    const s=createGame(), c=s.characters[0], ingredients=FORGE[item].materials;
    for (const [key,count] of Object.entries(ingredients)) s.inventory.materials[key]=count;
    const first=Object.keys(ingredients)[0]; s.inventory.materials[first]--;
    const before=structuredClone(s.inventory);
    assert.match(command(s,{type:'forge',item}),/required/); assert.deepEqual(s.inventory,before);
    s.inventory.materials[first]++;
    const start=stats(c); const zeny=s.inventory.zeny;
    assert.equal(command(s,{type:'forge',item}),null);
    assert.equal(s.inventory.zeny,zeny); assert.equal(s.inventory.equipment[item],1);
    for (const key of Object.keys(ingredients)) assert.equal(s.inventory.materials[key],0);
    assert.equal(command(s,{type:'equip',ids:['c1'],item}),null);
    const after=stats(c);
    assert.ok(after.atk>start.atk); assert.ok(after.def>start.def);
    if (item==='scholar_emblem') assert.equal(after.matk-start.matk,20);
    const loaded=decodeSave(encodeSave(s)).state;
    assert.equal(loaded.characters[0].equipment,item); assert.equal(stats(loaded.characters[0]).atk,after.atk);
  }
});

test('miniboss mission progress is identical online and in offline settlement', () => {
  const live=createGame(), c=live.characters[0]; c.level=100; c.hp=stats(c).hp; c.tactics.autoSkill=false;
  deploy(live,'meadow',['c1']);
  const mini=live.maps.meadow.monsters.find(m=>m.isMiniBoss);
  Object.assign(mini,{x:c.x,y:c.y,hp:1,timer:100}); live.maps.meadow.monsters=[mini];
  const offline=structuredClone(live);
  advance(live,10,{effects:false}); settleOffline(offline,10);
  assert.ok(live.milestones.miniBossKills>=1);
  assert.deepEqual(offline.milestones.miniBossMaps,live.milestones.miniBossMaps);
  assert.equal(offline.milestones.miniBossKills,live.milestones.miniBossKills);
  assert.deepEqual(offline.inventory.minibossTokens,live.inventory.minibossTokens);
  assert.equal(rosterLimit(offline),rosterLimit(live));
});

test('field miniboss tokens are map-specific, exchangeable, and never duplicate exclusive gear', async () => {
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  // Tokens are bound to the field that issued them, so a stack earned on one
  // field can never pay for another field's armament, and nothing is spent when
  // an exchange is refused.
  const s=createGame(); s.inventory.minibossTokens={meadow:11,forest:19};
  const before=structuredClone(s.inventory);
  assert.match(command(s,{type:'miniboss-exchange',mapId:'meadow',item:'guard'}),/valid field/);
  assert.match(command(s,{type:'miniboss-exchange',mapId:'meadow',item:'sanctuary'}),/not sold/);
  assert.match(command(s,{type:'miniboss-exchange',mapId:'arena',item:'reliquary'}),/valid field/);
  assert.deepEqual(s.inventory,before);
  assert.deepEqual(decodeSave(encodeSave(s)).state.inventory.minibossTokens,{meadow:11,forest:19});
});

test('every experimental insignia ingredient has an ordinary field source and every field contributes', async () => {
  const {FORGE, MAPS, MONSTERS, EQUIPMENT}=await import('../src/data.js');
  const recipes=Object.entries(FORGE).filter(([id])=>id.endsWith('_emblem'));
  const ingredients=new Set();
  for (const [id,recipe] of recipes) {
    assert.ok(EQUIPMENT[id] && recipe.zeny===0);
    for (const [material,quantity] of Object.entries(recipe.materials)) {
      assert.ok(Number.isSafeInteger(quantity) && quantity>0);
      ingredients.add(material);
      assert.ok(Object.values(MAPS).some(map=>!map.boss && map.species.some(kind=>{
        const mob=MONSTERS[kind]; return mob?.material===material && !mob.miniBoss && !mob.mvp;
      })), `${id}: no normal field source for ${material}`);
    }
  }
  for (const map of Object.values(MAPS).filter(m=>!m.boss)) {
    assert.ok(map.species.some(kind=>{
      const mob=MONSTERS[kind]; return ingredients.has(mob?.material) && !mob.miniBoss && !mob.mvp;
    }), `${map.id} contributes no normal monster insignia ingredients`);
  }
});

test('new regional insignia supports cards, refinement and saved storage transfer', async () => {
  const {decodeSave,encodeSave}=await import('../src/persistence.js');
  let s=createGame(); s.inventory.equipment.glacial_emblem=1; s.inventory.cards.peco=1;
  s.inventory.zeny=500; s.inventory.materials.Emveretarcon=13;
  const act=(id,type,args)=>command(s,{ids:[id],type,...args});
  assert.equal(act('c1','equip',{item:'glacial_emblem'}),null);
  assert.equal(act('c1','socket',{card:'peco'}),null);
  for(const rank of [1,2,3]) assert.equal(act('c1','refine',{rank}),null);
  assert.equal(act('c1','equip',{item:'training'}),null);
  s=decodeSave(encodeSave(s)).state;
  assert.equal(act('c2','equip',{item:'glacial_emblem',card:'peco',rank:3}),null);
  assert.equal(s.characters[1].card,'peco'); assert.equal(s.characters[1].refine,3);
  assert.equal(decodeSave(encodeSave(s)).state.characters[1].equipment,'glacial_emblem');
});

test('MVP telegraph damage tracks boss attack while Sand Pact remains shareable', () => {
  const original = MONSTERS.phreeoni.atk;
  try {
    function run(atk, stacked) {
      MONSTERS.phreeoni.atk = atk;
      const s=createGame(); promote(s,0,'swordsman'); promote(s,1,'acolyte'); deploy(s,'lair');
      const [a,b]=s.characters, map=s.maps.lair;
      for (const c of [a,b]) Object.assign(c,{order:'hold',hp:5000,potions:0,attackTimer:30,tactics:{...c.tactics,autoSkill:false}});
      a.x=0;a.y=0;b.x=stacked?1:10;b.y=0;
      for (const m of map.monsters) { m.timer=30; m.hp=0; }
      map.monsters[0].hp=MONSTERS.phreeoni.hp; map.bossTimer=20;
      map.telegraph={x:0,y:0,radius:4,remaining:.05,duration:3.5,markedId:a.id};
      tick(s);
      return 5000-a.hp;
    }
    const profile=mvpTierProfile({kind:'phreeoni',mapId:'lair'});
    const expected=(atk,divisor)=>Math.ceil(Math.round(atk*monsterAtkScale({kind:'phreeoni',mapId:'lair'}))*1.2*(profile?.patternScale??1)/divisor)*healthUnitAtLevel(profile?.vitalityLevel??1);
    assert.equal(run(100,false),expected(100,1));
    assert.equal(run(200,false),expected(200,1));
    assert.equal(run(200,true),expected(200,2));
  } finally { MONSTERS.phreeoni.atk=original; }
});
