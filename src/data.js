import {INSTANT_CAST_DEX, INSTANT_CAST_SCORE} from './cast-threshold.js';
import {combatMapLevel,combatNumberUnit,reviewBossRelativeHp} from './combat-tuning.js';
import {COMBAT_TUNING_ROWS} from './combat-tuning-rows.js';
import {equipmentWithBaseStats} from './equipment-passive-policy.js';
import { fieldRouteBalance,fieldVariantFloor } from './field-route-balance.js';
import {BOSS_GEAR_BALANCE,BOSS_GEAR_SETS,huntRewards} from './boss-gear-sets.js';
import {FOOTWEAR_ROLL_ID} from './footwear-walking.js';
import {stageBuildRoute} from './class-stage-routes.js';
import {ORDINARY_FIELD_PRESSURE_ENABLED,WORLD_DAMAGE_GROWTH_ENABLED,worldDamageUnitAtLevel} from './combat-vitality-rollout.js';
import {mvpTierProfile} from './field-mvp-tier-tuning.js';
import {THANATOS_PILOT_HP,THANATOS_OUTGOING_FACTOR,isThanatosPilot} from './combat-vitality-rollout.js';
import {proposedRefineChance,proposedRefineCost} from './refine-economy-proposal.js';
import {ordinaryCardDetail,normalIds} from './ordinary-card-effects.js';
import {FIELD_MVP_ENCOUNTERS} from './field-mvp.js';
import {CARD_PLAYSTYLES} from './card-playstyles.js';
import {FIELD_CARDS,cardForMonster} from './field-card-expansion.js';
import { CARD_SIGNATURES } from './card-tuning.js';
import {scaleAuthoredField} from './authored-scale.js';
import {runtimeImportedFields as importedFields, NATIVE_WORLD_EXPANSION} from './native-world-scale.js';
import { FIELD_MONSTER_TUNING } from './monster-balance.js';
import {REGIONAL_ENCOUNTERS, regionalLoot, regionalMonsters, regionalAffinities} from './regional-encounters.js';
import { OVERHAUL_MAP_BY_ID } from './overhaul-content.js';
import { setTokenLevelResolver } from './miniboss-tokens.js';
import destinationLevels from './destination-levels.json' with {type:'json'};
import dungeonFields from './dungeon-fields.json' with {type:'json'};
import { SKILLS, SKILL_BUILDS } from './skills-catalog.js';
import { canLearnSkill as canLearnSkillFor, learnedRank as learnedRankFor } from './skills.js';
import { RENEWAL_JOBS, BUILD_FAMILIES, STATUS_EFFECTS } from './renewal.js';
// Generated from rAthena's renewal item database by scripts/build_gear_catalog.py.
import GEAR_CATALOG from './gear-catalog.json' with { type: 'json' };
import GEAR_SHOP_KEYS from './gear-shop.json' with { type: 'json' };
// Generated from rAthena's item combination database by scripts/build_gear_sets.py.
import GEAR_SET_DATA from './gear-sets.json' with { type: 'json' };
// The real-item ladder, its farm-only sets, and the first pass's items kept as
// equip-only legacy gear so an existing save never silently changes its gear.
import { ARMORY, ARMORY_SETS, ARMORY_ACCESSORY_SETS, ARMORY_SHOP, MERCHANT_EQUIP_MAX } from './armory.js';
import LEGACY_PROGRESSION from './progression-legacy.json' with { type: 'json' };
import ROSTER from './roster.json' with { type: 'json' };

export const HUNT_RADII = [3, 6, 10];
export const DEFAULT_HUNT_RADIUS = 6;
export const MAX_AUTO_BATTLE_RADIUS = 192;
export const VERSION = 1;
export const STEP = 0.1;
// How much wall-clock time the field replay will pay out while the player is
// away. Three hours is a full session's worth of farming and keeps the worst
// case catch-up bounded; the cap is reported to the player, never silent.
export const OFFLINE_CAP = 3 * 60 * 60;
// Rendered in every "you were away" message instead of spelling the limit out,
// so the copy can never drift from the constant above.
export const OFFLINE_CAP_LABEL = `${OFFLINE_CAP / 3600}-hour`;
// RO fields span broad, connected hunting grounds rather than small combat pads.
// Coordinates are game-world units; source-map names in MAP-RESEARCH.md are visual references.
export const MAPS = {
  meadow: {
    id: 'meadow', name: 'South Prontera', roCode: 'prt_fild08', subtitle: 'Prontera Gate · Poring Pasture · Fabre Orchard', tier: 'FIELD · LV 1–4', color: '#91b27d',
    monster: 'poring', alternateMonster: 'fabre', species: ['poring', 'fabre', 'lunatic'], miniBoss: 'mastering', count: 12, radius: 16, placementSeed: 1002,
    bounds: { x: 42, y: 32 },
    terrain: { base: 'grass_olive', accent: 'grass_blossom', path: 'dirt_path', edge: 'cliff_rock' },
    camp: { x: -35, y: 26 }, deploy: { x: -27, y: 19 }, worldGate: { x: 0, y: -30.5, label: 'World Gate' },
    loot: regionalLoot.meadow,
    zones: [
      { kind: 'poring', x: -25, y: 17, r: 12, label: 'Poring Pasture' },
      { kind: 'fabre', x: 23, y: 8, r: 12, label: 'Fabre Orchard' },
      { kind: 'lunatic', x: 0, y: -14, r: 11, label: 'Prontera Gate Road' },
    ],
    road: [[[-35, 26], [-25, 17], [0, 2], [23, 8]], [[0, -24], [0, 2], [0, 22]]],
  },
  forest: {
    id: 'forest', name: 'Payon Forest', roCode: 'pay_fild01', subtitle: 'Willow Trail · Spore Creek · Boar Clearing', tier: 'FIELD · LV 4–8', color: '#698a7b',
    monster: 'willow', alternateMonster: 'spore', species: ['willow', 'spore', 'savageBabe'], miniBoss: 'vagabondWolf', count: 9, radius: 16, placementSeed: 1010,
    bounds: { x: 32, y: 27 },
    loot: regionalLoot.forest,
    zones: [
      { kind: 'willow', x: -8, y: 6, r: 11, label: 'Willow Trail' },
      { kind: 'spore', x: 14, y: -8, r: 11, label: 'Spore Creek' },
      { kind: 'savageBabe', x: -14, y: -12, r: 10, label: 'Boar Clearing' },
    ],
    terrain: { base: 'grass_forest', accent: 'grass_olive', path: 'dirt_payon', edge: 'cliff_rock' },
    road: [[[-26, 20], [-8, 6], [4, -2], [24, -18]]],
  },
  payon: {
    id: 'payon', name: 'Payon Cave', roCode: 'pay_dun00', subtitle: 'Cave Mouth · Lantern Walk · Ossuary Bend', tier: 'DUNGEON · LV 12–17', color: '#a49bb9',
    monster: 'zombie', alternateMonster: 'skeleton', species: ['zombie', 'skeleton', 'skeletonSoldier'], miniBoss: OVERHAUL_MAP_BY_ID.payon?.miniBoss, count: 9, radius: 16, placementSeed: 1015,
    bounds: { x: 29, y: 27 },
    loot: regionalLoot.payon,
    zones: [
      { kind: 'zombie', x: -7, y: 6, r: 10, label: 'Lantern Walk' },
      { kind: 'skeleton', x: 12, y: -7, r: 10, label: 'Ossuary Bend' },
      { kind: 'skeletonSoldier', x: -12, y: -11, r: 10, label: 'Shrine Niche' },
    ],
    terrain: { base: 'ruin_cobble', accent: 'cliff_rock', path: 'dirt_payon', edge: 'cliff_rock' },
    road: [[[-24, 18], [-7, 6], [6, -4], [22, -16]]],
  },
  morroc: {
    id: 'morroc', name: 'Sograt Desert', roCode: 'moc_fild07', subtitle: 'Caravan Post · Scorpion Flats · Peco Run', tier: 'FIELD · LV 8–14', color: '#cba976',
    monster: 'scorpion', alternateMonster: 'peco', species: ['scorpion', 'peco', 'drops'], miniBoss: 'dragonFly', count: 8, radius: 16, placementSeed: 1001,
    bounds: { x: 33, y: 27 },
    loot: regionalLoot.morroc,
    zones: [
      { kind: 'scorpion', x: -7, y: 6, r: 11, label: 'Scorpion Flats' },
      { kind: 'peco', x: 13, y: -7, r: 11, label: 'Peco Run' },
      { kind: 'drops', x: -14, y: -11, r: 10, label: 'Cactus Post' },
    ],
    terrain: { base: 'sand', accent: 'sand_dark', path: 'dirt_path', edge: 'cliff_sand' },
    road: [[[-26, 20], [-7, 6], [8, -4], [25, -18]]],
  },
  arena: {
    id: 'arena', boss: true, name: 'Labyrinth Forest', roCode: 'prt_maze03', subtitle: 'Shrine Approach · Horned Sanctum · Baphomet Altar', tier: 'BOSS · LV 18–25', color: '#807e95',
    monster: 'baphomet', retinue: ['baphometJr', 'stemWorm'], species: ['baphomet', 'baphometJr', 'stemWorm'], count: 5, radius: 16, placementSeed: 1039,
    bounds: { x: 22, y: 20 },
    loot: regionalLoot.arena,
    zones: [
      { kind: 'baphometJr', x: -10, y: 2, r: 8, label: 'West Hedge' },
      { kind: 'stemWorm', x: 10, y: 2, r: 8, label: 'East Hedge' },
      { x: 0, y: -8, r: 9, label: 'Baphomet Altar' },
    ],
    terrain: { base: 'ruin_cobble', accent: 'cliff_rock', path: 'ruin_cobble', edge: 'cliff_rock' },
  },
};
MAPS.lair = {
  id: 'lair', boss: true, name: 'Sograt Desert · Phreeoni', roCode: 'moc_fild17', subtitle: 'Caravan Ruin · Sinkhole Basin · Phreeoni Crater', tier: 'MVP · LV 22–30', color: '#c38667',
  monster: 'phreeoni', retinue: ['sandman', 'anacondaq'], species: ['phreeoni', 'sandman', 'anacondaq'], count: 5, radius: 16, placementSeed: 1159,
  bounds: { x: 25, y: 23 },
  loot: regionalLoot.lair,
  zones: [
    { kind: 'sandman', x: -11, y: 2, r: 8, label: 'Sandman Ridge' },
    { kind: 'anacondaq', x: 11, y: 2, r: 8, label: 'Viper Basin' },
    { x: 0, y: -9, r: 9, label: 'Phreeoni Crater' },
  ],
  terrain: { base: 'sand_dark', accent: 'sand', path: 'sand', edge: 'cliff_sand' },
};
const DUNGEON_ENCOUNTERS = {
  'prontera-culvert': { seed:1051, species: ['thiefBug','tarou','familiar'], miniBoss: OVERHAUL_MAP_BY_ID['prontera-culvert']?.miniBoss, count: 9, color: '#a99c74', subtitle: 'West Intake Sluice · Central Grate · East Drain' },
  'byalan-dungeon': { seed:1144, species: ['marse','obeaune','marineSphereOrb'], miniBoss: OVERHAUL_MAP_BY_ID['byalan-dungeon']?.miniBoss, count: 9, color: '#8dcac5', subtitle: 'Reef Terrace · Mermaid Court · Pearl Trench' },
  // Sky Deleter is the only ordinary Dragon Tooth source (dragon emblem), and it
  // is a level-40 species, so it belongs on the dead pit's 32-39 band rather
  // than the level-17 Poison Spore that used to sit here.
  'mjolnir-dead-pit': { seed:1145, species: ['martin','skeletonWorker','deleter'], miniBoss: OVERHAUL_MAP_BY_ID['mjolnir-dead-pit']?.miniBoss, count: 9, color: '#c39c72', subtitle: 'Ore Hoist · Rail Trestle · Miner Seam' },
};
for (const [id,[first,second,type,biome,color,third,miniBoss]] of Object.entries(REGIONAL_ENCOUNTERS)) {
  const field = dungeonFields[id] || { zones: [{ x: -16, y: -8, r: 10, label: 'West Wing' }, { x: 16, y: -8, r: 10, label: 'East Wing' }, { x: 0, y: 12, r: 10, label: 'Inner Court' }] };
  const meta = OVERHAUL_MAP_BY_ID[id];
  const spList = [first, second, third].filter(Boolean);
  DUNGEON_ENCOUNTERS[id]={species:spList,type,biome,color,miniBoss,
    seed: meta ? (1000 + OVERHAUL_MAP_BY_ID[id].levels[0] * 17 + id.length * 31) : 1337,
    subtitle: meta?.subtitle || field.zones.map(zone=>zone.label).join(' · '),
    count: meta?.count || (type==='Boss'?7:9)};
}
// Encounter density follows the floor, not a fixed head-count: the doubled maps
// used to spawn the same nine to twelve monsters as the starter meadow.
export const FIELD_SLOTS = 36;
export function fieldPopulation(map) {
  if (!map) return 0;
  if (map.boss) return Math.round((map.count || 7) * 1.6);
  const area = 4 * (map.bounds?.x || 20) * (map.bounds?.y || 20);
  const baseline = 4 * 32 * 26; // the original South Prontera footprint
  const scaled = Math.round((map.count || 9) * Math.sqrt(Math.max(0.5, area / baseline)) * 1.85);
  return Math.max((map.count || 9) + 4, Math.min(FIELD_SLOTS, scaled));
}
for (const id of ['meadow', 'forest', 'payon', 'morroc']) MAPS[id].count = 24;
export const EXPANSION_MAP_IDS = Object.keys(DUNGEON_ENCOUNTERS);
for (const id of EXPANSION_MAP_IDS) {
  const meta = OVERHAUL_MAP_BY_ID[id];
  const field = dungeonFields[id] || {
    name: meta?.name || id,
    levels: meta?.levels || [1, 10],
    bounds: { x: 36, y: 29 },
    deploy: { x: -22, y: 14 },
    road: [[[-22, 14], [0, 0], [22, -14]]],
    zones: [{ x: -16, y: -8, r: 10, label: 'West Pocket' }, { x: 16, y: -8, r: 10, label: 'East Pocket' }, { x: 4, y: 14, r: 10, label: 'Inner Pocket' }],
  };
  const {name,levels,bounds,deploy,road,zones}=field;
  const {species,count,color,subtitle,seed,miniBoss,type='Dungeon',biome='cave'}=DUNGEON_ENCOUNTERS[id];
  const isBoss = type === 'Boss';
  const retinue = isBoss ? species.slice(1) : undefined;
  MAPS[id]={id,name:meta?.name||name,roCode:meta?.roCode,bounds,deploy,road,camp:deploy,boss:isBoss,biome,
    campLabel:type==='Field'?'Field Camp':'Dungeon Entrance',arrivalZoom:0.68,placementSeed:seed,
    monster:species[0],alternateMonster:species[1],species,retinue,miniBoss,
    loot:regionalLoot[id],count,color,subtitle,
    tier:type.toUpperCase()+' · LV '+levels.join('–'),radius:16,levels,
    bossSpawn:isBoss?zones.at(-1):undefined,
    zones:zones.map((zone,i)=>({...zone,kind:isBoss?(retinue?.[i%Math.max(1,retinue.length)]):species[i%species.length]}))};
  MAPS[id].count=fieldPopulation(MAPS[id]);
}
// The authored package owns every field's geometry, including the original six.
for(const [id,base] of Object.entries(dungeonFields)) {
  const field=scaleAuthoredField(id,base);
  const map=MAPS[id];
  if(!map) continue;
  map.theme=OVERHAUL_MAP_BY_ID[id]?.theme || id;
  map.worldGate={...field.deploy,label:id==='meadow'?'World Gate':'Arrival Portal'};
  map.bounds=field.bounds; map.deploy=field.deploy; map.camp=field.deploy; map.road=field.road;
  map.zones=field.zones.map((zone,i)=>({...zone,kind:map.boss?map.retinue?.[i%map.retinue.length]:map.species[i%map.species.length]}));
  map.bossSpawn=map.boss && !['arena','lair'].includes(id)?field.zones.at(-1):undefined;
  if(id==='meadow')map.worldGate={...field.deploy,label:'World Gate'};
}
// Source geometry preserves destination IDs, progression rules and population counts.
for(const [id,field] of Object.entries(importedFields)) {
  const map=MAPS[id];if(!map)continue;
  map.importedSource=field.source;map.deploy=field.entry;map.camp=field.entry;
  if(field.worldScale)map.bounds=field.bounds;
  else if(NATIVE_WORLD_EXPANSION[id]){
    const k=NATIVE_WORLD_EXPANSION[id];map.bounds={x:map.bounds.x*k,y:map.bounds.y*k};
  }
  map.worldGate={...field.entry,label:id==='meadow'?'World Gate':'Arrival Portal'};
  map.zones=field.zones.map((zone,i)=>({...zone,kind:map.boss?map.retinue?.[i%map.retinue.length]:map.species[i%map.species.length]}));
  // Keep the original regional encounter tuning, but seat its dais on the native floor.
  if(field.bossAnchor && map.boss)map.importedBossSeat=map.zones.at(-1);
  if(map.bossSpawn && map.zones.length){const {x,y}=map.zones.at(-1);map.bossSpawn={...map.bossSpawn,x,y};}
}
// Shared placement source for spawning, loading, collection UI and achievements.
// Candidate destinations in roster.json never make a monster playable.
export const PLACED_MONSTERS = [...new Set(Object.values(MAPS).flatMap(map =>
  [map.monster, map.alternateMonster, ...(map.species || []), ...(map.retinue || []), map.miniBoss, ...(map.zones || []).map(zone => zone.kind)].filter(Boolean)))];

// Normal species selections also include their elite variants; an elite:
// selection narrows the filter to elite instances of that species.
export function validAutoTarget(target) {
  if (target === 'all') return true;
  if (typeof target !== 'string') return false;
  const kind = target.startsWith('elite:') ? target.slice(6) : target;
  return Object.hasOwn(MONSTERS, kind) && PLACED_MONSTERS.includes(kind);
}

// Every map's recommended level range. Only a few expansion maps declare
// `levels`, so the atlas is the authority for the rest; it imports this module,
// which makes a direct import circular and unstable (`atlas.js` reads `MAPS` at
// module scope). The ranges are therefore extracted from the atlas by
// scripts/build_atlas_levels.py into `destination-levels.json`, which is data
// rather than code and is checkable with `--check`. Without it every legacy
// field would silently price in the first token band.
const DESTINATION_MINMAX = destinationLevels.levels;
export const mapLevels = mapId => MAPS[mapId]?.levels || DESTINATION_MINMAX[mapId] || null;
setTokenLevelResolver(mapId => DESTINATION_MINMAX[mapId] || null);

export const mapBounds = mapId => MAPS[mapId]?.bounds || { x: 15, y: 15 };
// Encounter density follows the floor, not a fixed head-count. A 95x79 field and
// a starter meadow used to spawn the same nine to twelve monsters, so the doubled
// maps read as empty. One placement slot per ~78 walkable units keeps target
// density roughly constant while the player covers four times the ground.
export const JOBS = {
  novice: { name: 'Novice', native: 0, role: 'A new beginning', hp: 100, atk: 10, def: 1, range: 1.8, speed: 3.1, interval: 1.05, skill: 'First Aid', cost: 8, cooldown: 10, description: 'Recover your own HP. Learn the basics before choosing a path.' },
  swordsman: { name: 'Swordsman', native: 1, role: 'Frontline · protection', hp: 180, atk: 17, def: 5, range: 1.9, speed: 3.1, interval: 1.05, skill: 'Bash', cost: 7, cooldown: 5, description: 'A heavy strike that draws enemy attention.' },
  mage: { name: 'Mage', native: 2, role: 'Area damage · magic', hp: 100, atk: 21, def: 1, range: 6, speed: 3, interval: 1.5, skill: 'Fire Bolt', cost: 10, cooldown: 6, description: 'Strike a target and nearby enemies with fire.' },
  archer: { name: 'Archer', native: 3, role: 'Ranged · focus damage', hp: 120, atk: 16, def: 2, range: 7, speed: 3.4, interval: 0.9, skill: 'Double Strafe', cost: 8, cooldown: 5, description: 'Two quick arrows against a priority target.' },
  acolyte: { name: 'Acolyte', native: 4, role: 'Healing · support', hp: 135, atk: 12, def: 2, range: 4, speed: 3.1, interval: 1.1, skill: 'Heal', cost: 9, cooldown: 5, description: 'Restore the most injured party member; supports solo play too.' },
  merchant: { name: 'Merchant', native: 5, role: 'Sustain · supplies', hp: 155, atk: 15, def: 3, range: 1.8, speed: 3, interval: 1.1, skill: 'Mammonite', cost: 8, cooldown: 6, description: 'A forceful single-target strike. No currency cost in this prototype.' },
  thief: { name: 'Thief', native: 6, role: 'Melee · burst damage', hp: 125, atk: 16, def: 2, range: 1.8, speed: 4, interval: 0.75, skill: 'Envenom', cost: 7, cooldown: 5, description: 'A quick piercing strike against a single enemy.' },
};
const secondJobs = {
  knight: { parent: 'swordsman', native: 7, name: 'Knight', hp: 250, atk: 25, def: 8, skill: 'Brandish Spear', description: 'Sweep nearby enemies and draw them onto the Knight.', splash: 3.5, cost: 11 },
  priest: { parent: 'acolyte', native: 8, name: 'Priest', hp: 175, atk: 16, def: 4, skill: 'Sanctuary', description: 'Restore HP to injured party members within eight tiles.', cost: 15 },
  wizard: { parent: 'mage', native: 9, name: 'Wizard', hp: 135, atk: 29, def: 2, skill: 'Storm Gust', description: 'Blast a cluster around the target and delay their next attacks.', splash: 4, cost: 16 },
  blacksmith: { parent: 'merchant', native: 10, name: 'Blacksmith', hp: 210, atk: 23, def: 6, skill: 'Hammer Fall', description: 'Strike clustered foes and delay their next attacks. Forge gear for half the Zeny at camp.', splash: 2.5, cost: 11 },
  hunter: { parent: 'archer', native: 11, name: 'Hunter', hp: 155, atk: 22, def: 3, range: 8, skill: 'Blitz Beat', description: 'Your falcon strikes the target and up to two nearby enemies.', splash: 4, cost: 12 },
  assassin: { parent: 'thief', native: 12, name: 'Assassin', hp: 165, atk: 23, def: 4, skill: 'Sonic Blow', description: 'Burst down a single foe. Deals extra damage below half health.', cost: 12 },
};
for (const [id, job] of Object.entries(secondJobs)) JOBS[id] = { ...JOBS[job.parent], ...job };
const transcendent = {
  lordKnight: { parent:'knight', native:4008, name:'Lord Knight', hp:325, atk:34, def:12, splash:5, skill:'Spiral Pierce', description:'A sweeping spear strike draws enemies within five tiles.' },
  highPriest: { parent:'priest', native:4009, name:'High Priest', hp:220, atk:22, def:6, skill:'High Sanctuary', description:'Group healing also restores 5 SP to each injured ally.' },
  highWizard: { parent:'wizard', native:4010, name:'High Wizard', hp:172, atk:39, def:3, splash:5.5, description:'Amplified elemental spells hit a wider area and stagger foes.' },
  whitesmith: { parent:'blacksmith', native:4011, name:'Whitesmith', hp:265, atk:32, def:9, skill:'Cart Termination', description:'An empowered hammer strike staggers enemies for three seconds. Retains the camp forge discount.' },
  sniper: { parent:'hunter', native:4012, name:'Sniper', hp:195, atk:31, def:5, range:9, skill:'Falcon Assault', description:'Your falcon strikes the target and up to four nearby enemies.' },
  assassinCross: { parent:'assassin', native:4013, name:'Assassin Cross', hp:225, atk:31, def:6, skill:'Soul Breaker', description:'A finishing strike deals five times attack to enemies below half HP.' },
};
for (const [id, job] of Object.entries(transcendent)) JOBS[id] = { ...JOBS[job.parent], ...job, mastery: job.parent, tier: 'transcendent', jobLevelCap: 50 };
for (const [id, job] of Object.entries(RENEWAL_JOBS)) {
  const base = JOBS[job.parent];
  JOBS[id] = { ...base, ...job, parent: job.parent, jobLevelCap: job.tier.includes('Third') || job.tier === 'third' ? 70 : 50,
    mastery: job.tier === 'transcendent' ? job.parent : undefined };
}
const CLASS_FAMILY_FOR_JOB = {
  knight:'knight', lordKnight:'knight', runeKnight:'knight', crusader:'crusader', paladin:'crusader', royalGuard:'crusader',
  wizard:'wizard', highWizard:'wizard', warlock:'wizard', sage:'sage', professor:'sage', sorcerer:'sage',
  hunter:'hunter', sniper:'hunter', ranger:'hunter', bard:'bard', clown:'bard', minstrel:'bard', dancer:'dancer', gypsy:'dancer', wanderer:'dancer',
  priest:'priest', highPriest:'priest', archBishop:'priest', monk:'monk', champion:'monk', sura:'monk',
  blacksmith:'blacksmith', whitesmith:'blacksmith', mechanic:'blacksmith', alchemist:'alchemist', creator:'alchemist', genetic:'alchemist',
  assassin:'assassin', assassinCross:'assassin', guillotineCross:'assassin', rogue:'rogue', stalker:'rogue', shadowChaser:'rogue',
};
for (const [id, job] of Object.entries(JOBS)) {
  if (!job.tier) job.tier = id === 'novice' ? 'novice' : job.parent ? 'second' : 'first';
  if (!job.jobLevelCap) job.jobLevelCap = id === 'novice' ? 10 : 50;
  if (!job.family) job.family = CLASS_FAMILY_FOR_JOB[id] || (job.parent ? JOBS[job.parent]?.family || job.parent : id);
}
export const CLASS_BUILDS = BUILD_FAMILIES;
export const STATUS = STATUS_EFFECTS;
export const BASE_CLASS_PROFILE = {
  novice: { hp:100, atk:10, def:1, range:2, speed:3, interval:1.2, skill:'First Aid', cost:8, cooldown:10, description:'A flexible start; choose a role through job advancement.' },
  knight: { hp:250, atk:25, def:8, range:2, speed:3.1, interval:1.05, skill:'Pierce', cost:11, cooldown:5, description:'A durable melee striker who can draw monster focus.' },
  crusader: { hp:245, atk:22, def:12, range:2, speed:2.9, interval:1.15, skill:'Shield Charge', cost:12, cooldown:6, description:'A shield-bearing frontline protector.' },
  wizard: { hp:135, atk:29, def:2, range:6, speed:3, interval:1.5, skill:'Storm Gust', cost:16, cooldown:6, splash:4, description:'Elemental area spells with cast windows and crowd control.' },
  sage: { hp:155, atk:21, def:4, range:6, speed:3, interval:1.4, skill:'Dispell', cost:12, cooldown:6, description:'Elemental control and team enchantments.' },
  hunter: { hp:155, atk:22, def:3, range:8, speed:3.4, interval:.9, skill:'Focused Arrow Strike', cost:12, cooldown:5, splash:3, description:'Bow, traps, and falcon options.' },
  bard: { hp:145, atk:20, def:4, range:7, speed:3.2, interval:1, skill:'Arrow Vulcan', cost:12, cooldown:6, description:'Ranged damage and party songs.' },
  dancer: { hp:145, atk:20, def:4, range:7, speed:3.2, interval:1, skill:'Slinging Arrow', cost:12, cooldown:6, description:'Ranged control and party dances.' },
  priest: { hp:175, atk:16, def:4, range:4, speed:3.1, interval:1.1, skill:'Heal', cost:15, cooldown:5, description:'Healing, cleansing, buffs, and Holy damage.' },
  monk: { hp:195, atk:25, def:6, range:2, speed:3.4, interval:.9, skill:'Raging Trifecta Blow', cost:12, cooldown:5, description:'Spirit-sphere combos and powerful finishers.' },
  blacksmith: { hp:210, atk:23, def:6, range:2, speed:3, interval:1.1, skill:'Cart Termination', cost:11, cooldown:6, splash:2.5, description:'Heavy melee strikes, weapon buffs, and crafting.' },
  alchemist: { hp:200, atk:20, def:7, range:3, speed:2.9, interval:1.2, skill:'Acid Demonstration', cost:14, cooldown:7, description:'Companion support, potions, and reagent attacks.' },
  assassin: { hp:165, atk:23, def:4, range:2, speed:4, interval:.75, skill:'Sonic Blow', cost:12, cooldown:5, description:'Fast melee burst and poison pressure.' },
  rogue: { hp:165, atk:20, def:4, range:6, speed:3.5, interval:.9, skill:'Triangle Shot', cost:10, cooldown:5, description:'Bow kiting, copied skills, and disruptive debuffs.' },
};
for (const [id, definition] of Object.entries(RENEWAL_JOBS)) {
  Object.assign(JOBS[id], BASE_CLASS_PROFILE[definition.family] || {}, definition);
  JOBS[id].parent = definition.parent;
  JOBS[id].jobLevelCap = definition.tier.includes('Third') || definition.tier === 'third' ? 70 : 50;
  if (definition.tier === 'transcendent') JOBS[id].mastery = definition.parent;
  else delete JOBS[id].mastery;
}
const FAMILY_COMBAT_JOB = { knight:'knight', crusader:'crusader', wizard:'wizard', sage:'sage', hunter:'hunter', bard:'bard', dancer:'dancer', priest:'priest', monk:'monk', blacksmith:'blacksmith', alchemist:'alchemist', assassin:'assassin', rogue:'rogue' };
export function combatJob(job) { return JOBS[job]?.combat || JOBS[job]?.mastery || FAMILY_COMBAT_JOB[JOBS[job]?.family] || job; }
const RENEWAL_PLAYABLE_PRESETS=new Set(['rk-blade','rg-lancer','rg-bastion','wl-tetra','wl-frost-pair','sorc-poison','sorc-fist','gc-ripper','gc-wound','sc-dagger-menace','sc-bow','sura-dragon','sura-rush','sura-asura','gc-sustain','mech-mado','mech-axe','genetic-plant','genetic-cannon','genetic-support','reb-desperado','reb-rifle','kagerou-ice','kagerou-blade','oboro-illusion','oboro-blade','ninja-shuriken','ninja-element','gun-pistol','gun-rifle','gun-shotgun','sn-generalist','sn-survivor','tk-kicks','tk-spin','sg-solar','sg-mark','se-burst','se-stellar','sl-link','sl-strike','sr-curse','sr-drain']);
export function classBuilds(job) {
  const family=CLASS_BUILDS[JOBS[job]?.family] || CLASS_BUILDS[job] || [];
  const applyStage=build=>{
    const route=stageBuildRoute(job,build.id);
    return route?{...build,name:route.name,blurb:route.approach,
      ...(route.statStyle?{statStyle:route.statStyle}:{}),...(route.gearRole?{gearRole:route.gearRole}:{}),
      ...(route.gearWeaponKind?{gearWeaponKind:route.gearWeaponKind}:{}),...(route.dualDaggers?{dualDaggers:true}:{}),
      ...(route.trainingFallback?{trainingFallback:route.trainingFallback}:{}),
      ...(route.rotationSkills?{resource:'SP',skillIds:route.rotationSkills,skills:route.rotationSkills.map(id=>SKILLS[id].name)}:{})}:build;
  };
  const existing=family.map(applyStage);
  const own=SKILL_BUILDS[job]?.filter(b=>RENEWAL_PLAYABLE_PRESETS.has(b.id)||b.rotation==='ro-support')||[];
  if(!own.length)return existing;
  return [...existing,...own.filter(b=>!existing.some(old=>old.id===b.id)).map(b=>applyStage({
    ...b,resource:'SP',skillIds:b.skills,setup:b.id==='wl-tetra'
      ?['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone']:[],
    skills:b.skills.map(id=>SKILLS[id]?.name||id),
  }))];
}
// Keep a learned pre-promotion spell in a preset until its successor is ready.
export function withBuildTrainingFallback(c, build, ids) {
  const fallback=build?.trainingFallback;
  if(!fallback||learnedRankFor(c,fallback.untilLearned)>0)return ids;
  const selected=(fallback.skills??[fallback.skill]).filter(id=>
    !ids.includes(id)&&canLearnSkillFor(c.job,id)&&learnedRankFor(c,id)>0);
  return selected.length?[...ids,...selected]:ids;
}
export function defaultBuild(job) { return classBuilds(job)[0]?.id || null; }
export function selectedBuild(job, buildId) { return classBuilds(job).find(build => build.id === buildId) || classBuilds(job)[0] || null; }
export function promotionRequirement(job) {
  const tier = JOBS[job]?.tier;
  if (tier === 'novice') return { jobLevel:10, baseLevel:1 };
  if (tier === 'first' || tier === 'expanded') return { jobLevel:40, baseLevel:1 };
  if (tier === 'transcendent') return { jobLevel:50, baseLevel:99 };
  if (tier === 'second' || tier === 'expandedSecond') return { jobLevel:50, baseLevel:1 };
  if (tier === 'third' || tier === 'expandedThird') return { jobLevel:50, baseLevel:99 };
  return { jobLevel:Infinity, baseLevel:Infinity };
}
export function promotionLevel(job) { return promotionRequirement(job).jobLevel; }
export function jobLineage(job) {
  const path = [];
  while (job && job !== 'novice') {
    path.unshift(JOBS[job].name);
    job = JOBS[job].parent;
  }
  return ['Novice', ...path];
}
// Preserve definitions for existing character saves without offering retired job lines.
export const jobIsSelectable = job => Object.hasOwn(JOBS,job) && JOBS[job].family !== 'doram';
export function jobChoices(job) {
  return Object.entries(JOBS).filter(([id, data]) => id !== 'novice' && jobIsSelectable(id) && (data.parent || 'novice') === job);
}
export const FORGE = {
  frontier_emblem: { zeny:0, materials:{ Jellopy:28800, Resin:33600, 'Rotten Bandage':25000 } },
  desert_emblem: { zeny:0, materials:{ 'Scorpion Tail':24000, 'Peco Feather':28000, 'Decayed Nail':24000 } },
  scholar_emblem: { zeny:0, materials:{ 'Skel-Bone':26000, 'Insect Feeler':26000, 'Rat Tail':24000 } },
  abyssal_emblem: { zeny:0, materials:{ 'Merman Spear Fragment':24000, 'Ancient Tooth':22000, Fin:26000 } },
  spirit_emblem: { zeny:0, materials:{ 'Sticky Mucus':26000, 'Black Hair':24000, 'Little Evil Horn':22000 } },
  palace_emblem: { zeny:0, materials:{ 'Spirit Token':24000, 'Wootan Bark':26000, 'Lotus Hairpin':22000 } },
  scaraba_emblem: { zeny:0, materials:{ 'Scaraba Horn':24000, 'Scaraba Carapace':22000, 'Dry Sand':26000 } },
  coastal_emblem: { zeny:0, materials:{ 'Squid Ink':24000, 'Mermaid Heart':26000, 'Crab Shell':22000 } },
  woodland_emblem: { zeny:0, materials:{ 'Soft Fur':24000, 'Raccoon Leaf':26000, 'Mantis Scythe':22000 } },
  highland_emblem: { zeny:0, materials:{ 'Mole Whiskers':24000, Lantern:24000, 'Wolf Claw':26000 } },
  corsair_emblem: { zeny:0, materials:{ Fabric:26000, 'Rotten Scale':22000, 'Siren Locks':22000 } },
  turtle_emblem: { zeny:0, materials:{ 'Turtle Shell':24000, 'Sea-Otter Fur':26000, 'Kapha Shell':22000 } },
  pharaoh_emblem: { zeny:0, materials:{ 'Rotten Bandage':24000, 'Shining Scale':26000, 'Nose Ring':22000 } },
  orc_emblem: { zeny:0, materials:{ 'Orcish Voucher':26000, 'Orc Fang':24000, 'Zenorc Fang':22000 } },
  clockwork_emblem: { zeny:0, materials:{ 'Clock Hand':26000, 'Cursed Sword Fragment':22000, 'Piece of Cake':24000 } },
  chivalry_emblem: { zeny:0, materials:{ Reins:24000, 'Chivalry Crest':24000, 'Phantom Shroud':26000 } },
  skyward_emblem: { zeny:0, materials:{ 'Harpy Feather':26000, Stem:24000, 'Radiant Plume':22000 } },
  volcanic_emblem: { zeny:0, materials:{ 'Burning Heart':34000, 'Flame Mane':201000, 'Lava Mantle':39000 } },
  dragon_emblem: { zeny:0, materials:{ 'Dragon Scale':38000, Dragon_Canine:430000, 'Dragon Tooth':22000 } },
  glacial_emblem: { zeny:0, materials:{ 'Ice Heart':24000, 'Ice Cubic':26000, 'Glacial Heart':22000 } },
  sanctuary_emblem: { zeny:0, materials:{ 'White Mask':26000, 'Golden Ornament':24000, 'Black Feather':22000 } },
  laboratory_emblem: { zeny:0, materials:{ 'Laboratory Permit':26000, 'Research Chart':24000, 'Spell Scroll':22000 } },
  reliquary: { zeny:240, materials:{ 'Decayed Nail':8, 'Skel-Bone':5, 'Peco Feather':4 } },
  dune: { zeny: 180, materials: { 'Scorpion Tail': 8, 'Peco Feather': 5, Resin: 4 } },
};
export const MONSTERS = {
  ...regionalMonsters,
  thiefBug: { name:'Thief Bug', sprite:'1051', hp:92, atk:11, def:2, exp:21, jobExp:14, zeny:9, material:'Insect Feeler', speed:2.4, range:1.4, interval:1.5 },
  tarou: { name:'Tarou', sprite:'1175', hp:137, atk:15, def:2, exp:30, jobExp:19, zeny:14, material:'Rat Tail', speed:2.9, range:1.4, interval:1.5 },
  marse: { name:'Marse', sprite:'1144', hp:485, atk:38, def:6, exp:112, jobExp:62, zeny:37, material:'Squid Ink', speed:1.9, range:1.8, interval:1.8 },
  obeaune: { name:'Obeaune', sprite:'1044', hp:580, atk:42, def:6, exp:139, jobExp:82, zeny:43, material:'Mermaid Heart', speed:1.7, range:4.5, interval:2.1 },
  martin: { name:'Martin', sprite:'1145', hp:745, atk:46, def:8, exp:171, jobExp:92, zeny:52, material:'Mole Whiskers', speed:2.4, range:1.5, interval:1.55 },
  skeletonWorker: { name:'Skeleton Worker', sprite:'1169', hp:980, atk:52, def:10, exp:218, jobExp:124, zeny:65, material:'Lantern', speed:1.65, range:1.9, interval:2.15 },
  zombie: { name: 'Zombie', sprite: '1015', hp: 320, atk: 31, def: 4, exp: 69, jobExp: 35, zeny: 25, material: 'Decayed Nail', speed: 1.2, range: 1.5, interval: 2 },
  skeleton: { name: 'Archer Skeleton', sprite: '1016', hp: 185, atk: 25, def: 2, exp: 65, jobExp: 38, zeny: 24, material: 'Skel-Bone', speed: 2, range: 7, interval: 1.7 },
  phreeoni: { name: 'Phreeoni', sprite: '1159', mvp: true, hp: 5100, atk: 33, def: 8, exp: 550, jobExp: 300, zeny: 700, material: 'Tongue of the Desert', speed: 1.8, range: 3.2, interval: 1.6 },
  scorpion: { name: 'Scorpion', sprite: '1001', hp: 175, atk: 24, def: 6, exp: 44, jobExp: 26, zeny: 20, material: 'Scorpion Tail', speed: 1.45, range: 2, interval: 2.4 },
  peco: { name: 'Peco Peco', sprite: '1019', hp: 210, atk: 16, def: 2, exp: 46, jobExp: 28, zeny: 22, material: 'Peco Feather', speed: 3.8, range: 1.7, interval: 1.2 },
  poring: { name: 'Poring', sprite: '1002', hp: 35, atk: 5, def: 0, exp: 10, jobExp: 7, zeny: 5, material: 'Jellopy', speed: 1.3, range: 1.5, interval: 1.8 },
  fabre: { name: 'Fabre', sprite: '1007', hp: 43, atk: 6, def: 1, exp: 12, jobExp: 8, zeny: 6, material: 'Fluff', speed: 1.2, range: 1.5, interval: 1.7 },
  willow: { name: 'Willow', sprite: '1010', hp: 120, atk: 13, def: 3, exp: 26, jobExp: 16, zeny: 13, material: 'Resin', speed: 1.6, range: 1.7, interval: 1.9 },
  baphomet: { name: 'Baphomet', sprite: '1039', mvp: true, hp: 2400, atk: 19, def: 5, exp: 220, jobExp: 100, zeny: 300, material: 'Sanctuary Sigil', speed: 1.6, range: 2.6, interval: 1.8 },
};
export const ELEMENTS = {
  holy: { name:'Holy', beats:'undead', acolyte:'Holy Light', priest:'Magnus Exorcismus' },
  fire: { name:'Fire', beats:'earth', mage:'Fire Bolt', wizard:'Meteor Storm' },
  water: { name:'Water', beats:'fire', mage:'Cold Bolt', wizard:'Storm Gust' },
  wind: { name:'Wind', beats:'water', mage:'Lightning Bolt', wizard:'Lord of Vermilion' },
  earth: { name:'Earth', beats:'wind', mage:'Stone Spike', wizard:'Heaven’s Drive' },
};
for(const [id,staged] of Object.entries(ROSTER.monsters)) { MONSTERS[id]={...staged,...MONSTERS[id]}; }
// Apply individually authored field playtest values without changing species identity.
for (const [id, {oldHp, ...values}] of Object.entries(FIELD_MONSTER_TUNING)) {
  if (!MONSTERS[id]) throw new Error(`Unknown tuned monster ${id}`);
  Object.assign(MONSTERS[id], values);
}
export { FIELD_MONSTER_TUNING };
// Owner-selected doubled-HP strong-trial baseline; these are playtest values.
// ATK is unchanged from that strong trial, not from the old live bosses.
export const MVP_TEST_BASELINE = {
  baphomet:{hp:400000, atk:111}, phreeoni:{hp:650000, atk:150},
  thanatos:{hp:1750000, atk:351}, eremesMvp:{hp:2500000, atk:403},
};
for (const [id, values] of Object.entries(MVP_TEST_BASELINE)) Object.assign(MONSTERS[id], values);
// Renewal levels for the original hand-authored monsters, from rAthena's
// db/re/mob_db.yml (blob 22f407219321b98d6632ad00264a54f50a4dfaa4).
const ORIGINAL_MONSTER_LEVELS = { poring:1, fabre:6, willow:8, zombie:17, skeleton:50,
  scorpion:16, peco:25, baphomet:81, phreeoni:71, thiefBug:21, tarou:22,
  marse:47, martin:39, skeletonWorker:44 };
for (const [id, level] of Object.entries(ORIGINAL_MONSTER_LEVELS)) MONSTERS[id].level ??= level;
export const ELITE_HP_MULT = 2.2;
export const ELITE_ATK_MULT = 1.35;
export const ELITE_REWARD_MULT = 3;
// These bands tune normal field combat against actual built heroes, not raw
// Ragnarok NPC stats. Special encounters retain their authored numbers.
export const REGULAR_COMBAT_REVISION = 1;
const PRESSURE = [
  // Effective monster level, HP multiplier, ATK multiplier, min. damage share.
  [1, 1.08, 1.00, 0], [10, 1.14, 1.08, 0],
  [40, 1.24, 1.22, .12], [80, 1.31, 1.38, .16], [149, 1.35, 1.60, .18],
];
function regularPressure(m, column, base) {
  if (!m || !Object.hasOwn(MAPS, m.mapId) || MAPS[m.mapId].boss ||
      m.isElite || m.isMiniBoss || m.isFieldMvp || MONSTERS[m.kind]?.mvp) return base;
  const level = monsterLevel(m);
  for (let i = 1; i < PRESSURE.length; i++) {
    const low = PRESSURE[i - 1], high = PRESSURE[i];
    if (level <= high[0]) {
      const t = Math.max(0, (level - low[0]) / (high[0] - low[0]));
      return low[column] + t * (high[column] - low[column]);
    }
  }
  return PRESSURE.at(-1)[column];
}
const ORDINARY_FIELD_BANDS = [[10,1,1,0], [25,1.22,1.14,12], [50,1.50,1.27,25], [85,1.58,1.34,48], [115,1.63,1.40,70], [150,1.65,1.43,100]];
const ordinaryFieldBand=Array.from({length:151},(_,level)=>{
  for(let i=1;i<ORDINARY_FIELD_BANDS.length;i++){
    const [a,hpA,atkA,hitA]=ORDINARY_FIELD_BANDS[i-1], [b,hpB,atkB,hitB]=ORDINARY_FIELD_BANDS[i];
    if(level<=b){
      const t=Math.max(0,(level-a)/(b-a));
      return [hpA+(hpB-hpA)*t,atkA+(atkB-atkA)*t,hitA+(hitB-hitA)*t];
    }
  }
  return [1.65,1.43,100];
});
const untouchedFieldPressure=[1,1,0];
function ordinaryBattleScale(m){
  if(!ORDINARY_FIELD_PRESSURE_ENABLED||!m||!Object.hasOwn(MAPS,m.mapId)||MAPS[m.mapId].boss||m.isElite||m.isMiniBoss||m.isFieldMvp||MONSTERS[m.kind]?.mvp)return untouchedFieldPressure;
  return ordinaryFieldBand[Math.min(150,Math.max(0,Math.round(monsterLevel(m))))];
}
export const usesOrdinaryBattlePressure=m=>ordinaryBattleScale(m)[0]!==1;
const ordinaryTargetDamageUnit=m=>WORLD_DAMAGE_GROWTH_ENABLED&&m&&Object.hasOwn(MAPS,m.mapId)?worldDamageUnitAtLevel(monsterLevel(m)):1;
// Stage the existing encounter at the new reference damage units so its
// previously tested pacing stays roughly the same. The cap never reads party
// level, composition, size or current attack.
const mvpUnitConversion=(referenceLevel,previous)=>WORLD_DAMAGE_GROWTH_ENABLED?
  worldDamageUnitAtLevel(referenceLevel)/previous:1;
export const usesFieldCombatWireHp=m=>encounterNumberUnit(m)!==1||campaignTuningRow(m)!==null||fieldRouteBalance(m)!==null||(!MONSTERS[m?.kind]?.mvp&&fieldVariantFloor(m)!==null)||usesOrdinaryBattlePressure(m)||ordinaryTargetDamageUnit(m)!==1;
export function priorMonsterMaxHp(m) {
  const base = MONSTERS[m?.kind]?.hp || 1;
  return m?.isElite ? Math.round(base * ELITE_HP_MULT) : base;
}
export const COMBAT_NUMBER_REVISION = 2;
export const PLAYER_DAMAGE_SCALE = 3;
// Number-only revision: real hits and enemy HP grow together, so existing
// kill targets do not automatically take longer.
export const combatNumberScaleFor=revision=>revision===2?PLAYER_DAMAGE_SCALE:revision===1?2:1;
export function baselineMonsterMaxHp(m) {
  return Math.round(priorMonsterMaxHp(m) * regularPressure(m, 1, 1));
}
export const isGloomMvp=m=>m?.mapId==='rachel-inner' && m.kind==='gloomUnderNight' && m.isFieldMvp===true;
// Tower-only marker: never infer an MVP from a rotated species catalog flag.
export const isTowerMvp=m=>Boolean(MAPS[m?.mapId]?.towerInstance && Number.isFinite(m.towerMvpAttack) && m.towerMvpAttack>0 && Number.isSafeInteger(m.towerMvpLevel));
export const isTowerGuard=m=>Boolean(MAPS[m?.mapId]?.towerInstance && Number.isFinite(m.towerGuardAttack) && m.towerGuardAttack>0 && Number.isSafeInteger(m.towerMvpLevel));
export const isTowerTemplateUnit=m=>isTowerMvp(m)||isTowerGuard(m);
export function encounterCombatLevel(m){
  return isTowerTemplateUnit(m)?m.towerMvpLevel:(mvpTierProfile(m)?.vitalityLevel||combatMapLevel(MAPS[m?.mapId])||monsterLevel(m));
}
export const encounterNumberUnit=m=>combatNumberUnit(encounterCombatLevel(m));
function campaignTuningRow(m){
  if(!m||m.isElite||m.isMiniBoss||m.isFieldMvp||MONSTERS[m.kind]?.mvp)return null;
  return COMBAT_TUNING_ROWS[m.mapId]?.[m.kind]??null;
}
export const isNativeEremesEncounter=m=>m?.mapId==='biolabs-3f'&&m.kind==='eremesMvp';
// Extra durability applies to ordinary field mobs only and follows their
// encounter level, not the adventurer, party size, gear or enchant rolls.
const FIELD_DURABILITY_LADDER=[[50,1],[75,1.0075],[85,1.015],[100,1.0325],[125,1.05],[150,1.065]];
export function ordinaryFieldDurability(m){
  if(!m||!Object.hasOwn(MAPS,m.mapId)||MAPS[m.mapId].boss||
    m.isElite||m.isMiniBoss||m.isFieldMvp||MONSTERS[m.kind]?.mvp)return 1;
  // Keep existing sustain-sensitive routes at baseline. High Wizard in
  // Clock Tower and Warlock in Arcane can exhaust Reds even without extra HP.
  if(m.mapId==='biolabs-arcane'||m.mapId==='clock-tower')return 1;
  const level=monsterLevel(m);
  for(let i=1;i<FIELD_DURABILITY_LADDER.length;i++){
    const [low,a]=FIELD_DURABILITY_LADDER[i-1],[high,b]=FIELD_DURABILITY_LADDER[i];
    if(level<=high)return a+(b-a)*Math.max(0,(level-low)/(high-low));
  }
  return FIELD_DURABILITY_LADDER.at(-1)[1];
}
export function monsterMaxHp(m) {
  if (MAPS[m?.mapId]?.towerInstance && Number.isSafeInteger(m.towerMaxHp) && m.towerMaxHp > 0) return m.towerMaxHp;
  const unit=encounterNumberUnit(m);
  const isBoss=Boolean(m?.isFieldMvp||MONSTERS[m?.kind]?.mvp);
  // Thanatos keeps its proven relative HP. The shared display/damage unit
  // is applied equally to the player output and the encounter HP.
  const relative=isBoss&&!isThanatosPilot(m)&&!isNativeEremesEncounter(m)?reviewBossRelativeHp(encounterCombatLevel(m)):1;
  const tuned=campaignTuningRow(m);
  return Math.max(1,Math.round((tuned?.[0]??rawMonsterMaxHp(m))*unit*relative*ordinaryFieldDurability(m)));
}
function rawMonsterMaxHp(m) {
  if(isThanatosPilot(m))return Math.round(THANATOS_PILOT_HP*mvpUnitConversion(150,THANATOS_OUTGOING_FACTOR));
  const fieldProfile=mvpTierProfile(m);
  if(fieldProfile)return Math.round(fieldProfile.hp*mvpUnitConversion(fieldProfile.vitalityLevel,fieldProfile.outgoingScale));
  const route=fieldRouteBalance(m);
  if(route)return route[0];
  const hp=baselineMonsterMaxHp(m)*PLAYER_DAMAGE_SCALE;
  const normal=Math.round(hp*(isGloomMvp(m)?1.8:ordinaryBattleScale(m)[0])*ordinaryTargetDamageUnit(m));
  const floor=MONSTERS[m?.kind]?.mvp?null:fieldVariantFloor(m);
  return floor?Math.max(normal,floor[0]):normal;
}

export function baselineMonsterAtk(m) {
  if(isTowerMvp(m))return m.towerMvpAttack;
  if(isTowerGuard(m))return m.towerGuardAttack;
  const tuned=campaignTuningRow(m);
  if(tuned)return tuned[1];
  const route=fieldRouteBalance(m);
  if(route)return route[1];
  const base = MONSTERS[m?.kind]?.atk || 1;
  const atk=m?.isElite ? Math.round(base * ELITE_ATK_MULT) : Math.round(base * regularPressure(m, 2, 1));
  const floor=MONSTERS[m?.kind]?.mvp?null:fieldVariantFloor(m);
  const tunedPeers=Object.hasOwn(COMBAT_TUNING_ROWS,m?.mapId)?COMBAT_TUNING_ROWS[m.mapId]:null;
  if(!floor||!tunedPeers)return floor?Math.max(atk,floor[1]):atk;
  // A field variant must remain stronger after level-dependent hit scaling,
  // not merely on the attack basis. Do not change dedicated bosses or MVPs.
  const peers=(!m.isMiniBoss&&Object.hasOwn(tunedPeers,m.kind))?[m.kind]:Object.keys(tunedPeers);
  const peerHit=Math.max(...peers.map(kind=>Math.round(tunedPeers[kind][1]*monsterAtkScale({mapId:m.mapId,kind}))));
  const factor=m.isMiniBoss?1.12:1.08;
  return Math.max(atk,floor[1],Math.ceil(peerHit*factor/monsterAtkScale(m)));
}
// Enemies need more threat without doubling how quickly an adventurer falls.
export function monsterAtkScale(m) {
  if(isTowerTemplateUnit(m))return 1;
  if (MAPS[m?.mapId]?.boss && MONSTERS[m?.kind]?.mvp) return 1.25;
  if (m?.isFieldMvp || MONSTERS[m?.kind]?.mvp) return 1.32;
  if (m?.isMiniBoss) return 1.32;
  if (m?.isElite) return 1.3;
  return (1.17 + Math.min(1, Math.max(0, (monsterLevel(m) - 10) / 140)) * 0.28)*ordinaryBattleScale(m)[1];
}
export function monsterAtk(m) {
  // Only detached tower instances may apply their active-time soft enrage.
  const stacks=MAPS[m?.mapId]?.towerInstance && Number.isSafeInteger(m.towerEnrageStacks)
    ? Math.max(0,m.towerEnrageStacks) : 0;
  const scale=MAPS[m?.mapId]?.towerInstance && Number.isFinite(m.towerAttackScale) && m.towerAttackScale>0 && m.towerAttackScale<=1 ? m.towerAttackScale : 1;
  return Math.max(1, Math.round(baselineMonsterAtk(m) * monsterAtkScale(m) * scale * (1+stacks*.1)));
}
export function monsterHitDamage(m, atk, defense, guard = 1, curse = 1) {
  if(isTowerTemplateUnit(m))return Math.max(1,Math.round(Math.max(atk-defense,atk*.1)*guard*curse));
  // Flat DEF can otherwise reduce a mid/late ordinary hit to one damage.
  // Every other mitigation (tank guard, curse) still applies after DEF.
  // Read legacy defense in its unchanged units; scale damage after mitigation
  // so a bigger number does not also negate the player's defensive build.
  const factor = monsterAtkScale(m), baseline = baselineMonsterAtk(m);
  const baseAtk = atk === Math.max(1, Math.round(baseline * factor)) ? baseline : atk / factor;
  const prior = Math.max(1, Math.round(Math.max(baseAtk - defense, baseAtk * regularPressure(m, 3, 0), ordinaryBattleScale(m)[2]) * guard * curse));
  return Math.max(1, Math.round(prior * factor));
}
// Local field variants use the atlas challenge band for EXP eligibility and
// normal-field combat pressure. Base species data and drops are not changed.
export function monsterLevel(m) {
  const native = MONSTERS[m?.kind]?.level || 1;
  const map = MAPS[m?.mapId];
  if (!map || map.boss || m?.isFieldMvp || MONSTERS[m?.kind]?.mvp) return native;
  const band = map.levels || OVERHAUL_MAP_BY_ID[map.id]?.levels;
  return band ? Math.min(band[1], Math.max(band[0], native)) : native;
}
// Difference is monster minus recipient. Party share is calculated first;
// the unearned fraction is not reallocated and ordinary drops never change.
export function monsterExpModifier(monsterLevel, recipientLevel) {
  const gap=monsterLevel-recipientLevel;
  if (gap>15) return 0;
  if (gap>10) return .5;
  if (gap>=-5) return 1;
  if (gap>=-15) return .75;
  if (gap>=-30) return .35;
  return .1;
}
export function monsterLabel(m) {
  const base = MONSTERS[m?.kind]?.name || m?.kind || '';
  const level = MONSTERS[m?.kind] ? monsterLevel(m) : null;
  const label = `${base}${level ? ` · Lv. ${level}` : ''}`;
  if (m?.isFieldMvp) return `[MVP] ${label}`;
  if (m?.isMiniBoss) return `[Mini-Boss] ${label}`;
  if (m?.isElite) return `[Elite] ${label}`;
  return label;
}
export const AFFINITIES = { ...Object.fromEntries(Object.entries(ROSTER.monsters).map(([id,mob])=>[id,mob.element])), ...regionalAffinities, thiefBug:'earth', tarou:'neutral', marse:'water', obeaune:'water', martin:'earth', skeletonWorker:'undead', zombie:'undead', skeleton:'undead', poring:'water', fabre:'earth', willow:'earth', peco:'fire', scorpion:'fire', phreeoni:'wind', baphomet:'neutral' };
export function spellElement(c) {
  const job = combatJob(c.job);
  if (job === 'acolyte' || job === 'priest') return c.element === 'holy' ? 'holy' : null;
  if (job !== 'mage' && job !== 'wizard') return null;
  return c.element || (job === 'mage' ? 'fire' : 'water');
}
// Extra attack elements exist only as damage types (poison/ghost), so they get
// their own beat table instead of a spellbook entry.
const EXTRA_BEATS = { poison: 'earth', ghost: 'ghost' };
export function affinityMultiplier(element, kind) {
  if (!element) return 1;
  const beats = ELEMENTS[element]?.beats ?? EXTRA_BEATS[element];
  if (!beats) return 1;
  if (beats === AFFINITIES[kind]) return 1.5;
  return element === AFFINITIES[kind] ? 0.75 : 1;
}
export const BOUNTIES = {
  sluice: { name:'Clear the intake', map:'prontera-culvert', target:'thiefBug', count:12, zeny:180 },
  tide: { name:'Watch on the tide shelf', map:'byalan-dungeon', target:'obeaune', count:14, zeny:600 },
  mine: { name:'Reopen the mine railway', map:'mjolnir-dead-pit', target:'skeletonWorker', count:16, zeny:850 },
  crypt: { name: 'Silence the sentries', map:'payon', target:'skeleton', count:12, zeny:360 },
  harvest: { name: 'Jellopy harvest', map: 'meadow', target: 'poring', count: 12, zeny: 70 },
  timber: { name: 'Willow patrol', map: 'forest', target: 'willow', count: 16, zeny: 160 },
  caravan: { name: 'Caravan escort', map: 'morroc', target: 'scorpion', count: 20, zeny: 420 },
  graves: { name: 'Clear the graves', map: 'payon', target: 'zombie', count: 15, zeny: 300 },
  porings: { name: 'Poring cull', map: 'meadow', target: 'poring', count: 30, zeny: 150 },
  herd: { name: 'Stray Peco herd', map: 'morroc', target: 'peco', count: 10, zeny: 260 },
  grove: { name: 'Willow grove', map: 'forest', target: 'willow', count: 30, zeny: 420 },
};
export const ATTRIBUTES = {
  str: { name: 'Strength', short: 'STR', effect: 'Melee Status ATK & weapon mastery (secondary for ranged)' },
  agi: { name: 'Agility', short: 'AGI', effect: 'Attack Speed (ASPD up to 192) & FLEE evasion' },
  vit: { name: 'Vitality', short: 'VIT', effect: 'Max HP, Soft DEF & HP recovery' },
  int: { name: 'Intelligence', short: 'INT', effect: 'Status MATK, Max SP, Soft MDEF, SP regen & Cast Time reduction' },
  dex: { name: 'Dexterity', short: 'DEX', effect: `HIT, Ranged ATK & Cast Time reduction (Instant variable cast at ${INSTANT_CAST_DEX} DEX or 2×DEX+INT ≥ ${INSTANT_CAST_SCORE})` },
  luk: { name: 'Luck', short: 'LUK', effect: 'CRIT rate (+0.3%/LUK), Perfect Dodge & secondary ATK/MATK/HIT/FLEE' },
};
export const MAX_BASE_LEVEL = 150;
export const MAX_ASPD = 192;
export const BASE_STAT_CAP = 120;
export const ATTRIBUTE_CAP = BASE_STAT_CAP - 1;
// Hand-picked card combos. A combo is active while every listed card is socketed on the
// adventurer's gear (or their legacy card slot). These are original designs, not imported combos.
export const CARD_COMBOS = [
  { id: 'desert-hunt', name: 'Desert Hunt', cards: ['scorpion', 'skeleton'], bonus: { atk: 12 }, description: '+12 ATK' },
  { id: 'stone-guard', name: 'Stone Guard', cards: ['peco', 'phreeoni'], bonus: { def: 10 }, description: '+10 DEF' },
  { id: 'pack-rider', name: 'Pack Rider', cards: ['peco', 'scorpion'], bonus: { def: 6, hp: 80 }, description: '+6 DEF · +80 Max HP' },
  { id: 'mvp-banner', name: 'MVP Banner', cards: ['phreeoni', 'scorpion', 'skeleton'], bonus: { atk: 20, hp: 200 }, description: '+20 ATK · +200 Max HP' },
];

export const CARDS = {
  skeleton: { name:'Archer Skeleton Card', roId: 4094, art: '/assets/card-art/skeleton.png', icon: '/assets/card-art/card-icon.png', slotLabel: 'Weapon', description:'+8 ATK', atk:8, def:0 },
  phreeoni: { name: 'Phreeoni Card', roId: 4121, art: '/assets/card-art/phreeoni.png', icon: '/assets/card-art/card-icon.png', slotLabel: 'Weapon · MVP', mvp: true, description: '+4 ATK · +3 DEF', atk: 4, def: 3 },
  scorpion: { name: 'Scorpion Card', roId: 4068, art: '/assets/card-art/scorpion.png', icon: '/assets/card-art/card-icon.png', slotLabel: 'Weapon', description: '+6 ATK', atk: 6, def: 0 },
  peco: { name: 'Peco Peco Card', roId: 4031, art: '/assets/card-art/peco.png', icon: '/assets/card-art/card-icon.png', slotLabel: 'Armor', description: '+4 DEF', atk: 0, def: 4 },
};
Object.assign(CARDS, ROSTER.cards, FIELD_CARDS);
for (const [id,signature] of Object.entries(CARD_SIGNATURES)) {
  CARDS[id] = {...CARDS[id], description:`${CARDS[id].description} · Signature: ${signature.description} (once per adventurer)`};
}
for (const [id,preset] of Object.entries(CARD_PLAYSTYLES)) {
  if (CARDS[id]) CARDS[id] = {...CARDS[id], ...(preset.mvp?{mvp:true}:{}),
    description:`${CARDS[id].description} · ${preset.mvp?'Boss effect':'Playstyle'} · ${preset.role}: ${preset.effect} (once per adventurer)`};
}
for(const id of normalIds()){
  if(!CARDS[id])continue;
  const detail=ordinaryCardDetail(id);
  if(!detail.effect)continue;
  CARDS[id]={...CARDS[id],atk:0,def:0,description:detail.effect,slotLabel:Array.isArray(detail.slot)?[...new Set(detail.slot.map(slot=>slot.replace(/^Head_.*/, 'Headgear').replace(/^Both_Accessory$/, 'Accessory').replace(/^Right_Hand$/, 'Weapon').replace(/^Left_Hand$/, 'Shield').replace(/^Shoes$/, 'Footgear').replace(/_/g, ' ')))].join(' / '):CARDS[id].slotLabel};
}
export const PLACED_CARDS = [...new Set([...PLACED_MONSTERS,...Object.values(FIELD_MVP_ENCOUNTERS).map(e=>e.kind)].map(cardForMonster))].filter(id => CARDS[id] && !CARDS[id].staged && CARDS[id].art);
export const MATERIAL_RO_IDS = {
  Jellopy: 909,
  Fluff: 914,
  Resin: 907,
  'Scorpion Tail': 904,
  'Peco Feather': 7101,
  'Skel-Bone': 932,
  'Decayed Nail': 957,
  'Tongue of the Desert': 1015,
  'Sanctuary Sigil': 923,
  Emveretarcon: 1011,
  Oridecon: 984,
  Elunium: 985,
};
export function supplyIconPath(roIdOrMaterial) {
  const roId = typeof roIdOrMaterial === 'number' ? roIdOrMaterial : MATERIAL_RO_IDS[roIdOrMaterial];
  return roId ? `/assets/item-icons/${roId}.png` : null;
}
export const ORE_INFO = {
  Emveretarcon: { description: 'Payon refinement ore used for the first three ranks.' },
  Elunium: { description: 'A defensive refinement ore found in Payon Cave.' },
  Oridecon: { description: 'A weapon refinement ore found in Payon Cave.' },
};
export const REFINEMENT = [null,
  { material: 'Emveretarcon', ore: 2, zeny: 60 },
  { material: 'Emveretarcon', ore: 4, zeny: 140 },
  { material: 'Emveretarcon', ore: 7, zeny: 300 },
  { material: null, ore: 1, zeny: 500 },
  { material: null, ore: 2, zeny: 900 },
];
export function gearKey(item, card, rank, cardStars = 0) {
  if (card && cardStars) return [item,card,rank || 0,cardStars].join('/');
  if (rank) return item + '/' + (card || '') + '/' + rank;
  return card ? item + '/' + card : item;
}
export function gearVariant(key) {
  const [item, card, rank, cardStars] = key.split('/');
  return { item, card:card || null, rank:rank === undefined ? 0 : Number(rank),
    cardStars:cardStars === undefined ? 0 : Number(cardStars) };
}
export const EQUIPMENT = {
  frontier_emblem: { name:'Frontier insignia', atk:20, def:8, refineMaterial:'Oridecon', description:'+20 ATK · +8 DEF · experimental long-term frontier recipe.' },
  desert_emblem: { name:'Desert sentinel insignia', atk:10, def:20, refineMaterial:'Elunium', description:'+10 ATK · +20 DEF · experimental long-term desert recipe.' },
  scholar_emblem: { name:'Scholar insignia', atk:4, matk:20, def:8, refineMaterial:'Oridecon', description:'+4 ATK · +20 MATK · +8 DEF · experimental long-term dungeon recipe.' },
  abyssal_emblem: { name:'Abyssal current insignia', atk:10, matk:16, def:10, refineMaterial:'Oridecon', description:'+10 ATK · +16 MATK · +10 DEF · experimental Byalan recipe.' },
  spirit_emblem: { name:'Spirit veil insignia', atk:6, matk:20, def:8, refineMaterial:'Oridecon', description:'+6 ATK · +20 MATK · +8 DEF · experimental spirit recipe.' },
  palace_emblem: { name:'Turtle palace insignia', atk:8, matk:16, def:12, refineMaterial:'Elunium', description:'+8 ATK · +16 MATK · +12 DEF · experimental palace recipe.' },
  scaraba_emblem: { name:'Scaraba insignia', atk:10, def:20, refineMaterial:'Elunium', description:'+10 ATK · +20 DEF · experimental hive recipe.' },
  coastal_emblem: { name:'Coastal insignia', atk:14, matk:10, def:8, refineMaterial:'Oridecon', description:'+14 ATK · +10 MATK · +8 DEF · experimental coastal recipe.' },
  woodland_emblem: { name:'Woodland insignia', atk:18, def:10, refineMaterial:'Oridecon', description:'+18 ATK · +10 DEF · experimental woodland recipe.' },
  highland_emblem: { name:'Highland insignia', atk:12, def:18, refineMaterial:'Elunium', description:'+12 ATK · +18 DEF · experimental mountain recipe.' },
  corsair_emblem: { name:'Corsair insignia', atk:20, def:8, refineMaterial:'Oridecon', description:'+20 ATK · +8 DEF · experimental shipwreck recipe.' },
  turtle_emblem: { name:'Turtle isle insignia', atk:8, def:22, refineMaterial:'Elunium', description:'+8 ATK · +22 DEF · experimental island recipe.' },
  pharaoh_emblem: { name:'Pharaoh insignia', atk:6, matk:18, def:10, refineMaterial:'Oridecon', description:'+6 ATK · +18 MATK · +10 DEF · experimental pyramid recipe.' },
  orc_emblem: { name:'Orc warband insignia', atk:22, def:6, refineMaterial:'Oridecon', description:'+22 ATK · +6 DEF · experimental orc recipe.' },
  clockwork_emblem: { name:'Clockwork insignia', atk:8, matk:18, def:10, refineMaterial:'Oridecon', description:'+8 ATK · +18 MATK · +10 DEF · experimental clock tower recipe.' },
  chivalry_emblem: { name:'Chivalry insignia', atk:10, def:20, refineMaterial:'Elunium', description:'+10 ATK · +20 DEF · experimental Glast Heim recipe.' },
  skyward_emblem: { name:'Skyward insignia', atk:20, def:8, refineMaterial:'Oridecon', description:'+20 ATK · +8 DEF · experimental highland recipe.' },
  volcanic_emblem: { name:'Volcanic insignia', atk:22, def:6, refineMaterial:'Oridecon', description:'+22 ATK · +6 DEF · experimental volcano recipe.' },
  dragon_emblem: { name:'Dragonward insignia', atk:12, def:18, refineMaterial:'Elunium', description:'+12 ATK · +18 DEF · experimental dragon recipe.' },
  glacial_emblem: { name:'Glacial insignia', atk:8, matk:16, def:12, refineMaterial:'Elunium', description:'+8 ATK · +16 MATK · +12 DEF · experimental ice recipe.' },
  sanctuary_emblem: { name:'Sanctuary insignia', atk:6, matk:20, def:8, refineMaterial:'Oridecon', description:'+6 ATK · +20 MATK · +8 DEF · experimental sanctuary recipe.' },
  laboratory_emblem: { name:'Laboratory insignia', atk:10, matk:18, def:8, refineMaterial:'Oridecon', description:'+10 ATK · +18 MATK · +8 DEF · experimental laboratory recipe.' },
  reliquary: { name:'Payon reliquary', atk:3, def:6, refineMaterial:'Elunium', description:'+3 attack · +6 defense · a feather-bound ward from Payon Cave.' },
  dune: { name: 'Caravan brooch', atk: 6, def: 2, refineMaterial:'Oridecon', description: '+6 attack · +2 defense · forged from Sograt Desert and Payon Forest materials.' },
  training: { name: 'Training weapon', atk: 0, def: 0, description: 'A dependable first companion.' },
  sanctuary: { name: 'Sanctuary relic', atk: 9, def: 2, refineMaterial:'Oridecon', description: '+9 attack · +2 defense · earned from Baphomet.' },
};
// Curated Renewal equipment records; item base values are sourced from the pinned rAthena data snapshot.
export const GEAR_SLOTS = { weapon:'Weapon', armor:'Armor', shield:'Shield', head:'Headgear', garment:'Garment', footwear:'Footwear', accessory1:'Accessory I', accessory2:'Accessory II' };
export const OFFHAND_DAGGER_SLOT='offhand';
export const OFFHAND_DAGGER_LABEL='Off-hand dagger';
export const hasDaggerOffhandSlot=job=>job==='guillotineCross';
export const characterGearSlots=job=>hasDaggerOffhandSlot(job)
  ? {...GEAR_SLOTS,[OFFHAND_DAGGER_SLOT]:OFFHAND_DAGGER_LABEL} : GEAR_SLOTS;
export const gearItemFor=instance=>GEAR_ITEMS[typeof instance==='string'?instance:instance?.itemId];
const twoHanded=/^(Two-Handed |Bow$|Katar$|Rifle$|Shotgun$|Gatling Gun$|Grenade Launcher$|Huuma Shuriken$)/;
export const gearUsesBothHands=item=>item?.slot==='weapon'&&twoHanded.test(item.kind);
export const shieldEquipBlock=c=>gearUsesBothHands(gearItemFor(c?.gear?.weapon))
  ? 'Shield unavailable: the equipped weapon uses both hands.' : '';
// This Thief weapon license follows the Rogue branch, not the Assassin branch.
export const assassinBowBlocked=(job,item)=>combatJob(job)==='assassin'&&item?.slot==='weapon'&&item.kind==='Bow';
export const gearJobRestriction=(job,item)=>assassinBowBlocked(job,item)?'Assassins cannot equip bows.':'';

export const isDaggerGear=item=>item?.slot==='weapon'&&item.kind==='Dagger';
export function dualDaggersEquipped(c) {
  return hasDaggerOffhandSlot(c?.job)&&!c.gear?.shield&&isDaggerGear(gearItemFor(c.gear?.weapon))&&isDaggerGear(gearItemFor(c.gear?.offhand));
}
export function gearFitsSlot(item, slot) {
  return item?.slot === slot || (slot===OFFHAND_DAGGER_SLOT&&isDaggerGear(item))
    || (item?.slot?.startsWith('accessory') && slot?.startsWith('accessory'));
}
export const GEAR_ITEMS = {
  knife:{name:'Knife',roId:1201,slot:'weapon',kind:'Dagger',atk:17,weaponLevel:1,range:1,slots:3,weight:40,buy:50,equipLevel:1,refineable:true,classes:['novice','swordsman','mage','archer','merchant','thief','alchemist','assassin','blacksmith','crusader','knight','rogue','hunter','bard','dancer','ninja','kagerou','oboro','soul_linker']},
  sword:{name:'Sword',roId:1101,slot:'weapon',kind:'One-Handed Sword',atk:25,weaponLevel:1,range:1,slots:3,weight:50,buy:100,equipLevel:2,refineable:true,classes:['novice','swordsman','knight','crusader','merchant','thief']},
  bow:{name:'Bow',roId:1702,slot:'weapon',kind:'Bow',atk:15,weaponLevel:1,range:5,slots:4,weight:50,buy:1000,equipLevel:4,refineable:true,classes:['archer','hunter','bard','dancer','thief','rogue']},
  rod:{name:'Rod',roId:1602,slot:'weapon',kind:'Rod',atk:15,matk:30,weaponLevel:1,range:1,slots:4,weight:40,buy:50,equipLevel:1,refineable:true,classes:['novice','mage','acolyte','monk','priest','sage','soul_linker']},
  mace:{name:'Club',roId:1501,slot:'weapon',kind:'Mace',atk:23,weaponLevel:1,range:1,slots:3,weight:70,buy:120,equipLevel:2,refineable:true,classes:['novice','swordsman','acolyte','merchant','knight','crusader','monk','priest','blacksmith','alchemist']},
  cotton_shirt:{name:'Cotton Shirt',roId:2301,slot:'armor',def:10,armorLevel:1,slots:0,weight:10,buy:10,refineable:true},
  silk_robe:{name:'Silk Robe',roId:2321,slot:'armor',def:20,mdef:10,armorLevel:1,slots:0,weight:40,buy:8000,refineable:true,classes:['novice','swordsman','mage','acolyte','merchant','knight','crusader','wizard','sage','priest','monk','blacksmith','alchemist','soul_linker']},
  adventurer_suit:{name:'Jacket',roId:2303,slot:'armor',def:15,armorLevel:1,slots:0,weight:20,buy:200,refineable:true},
  full_plate:{name:'Chain Mail',roId:2314,slot:'armor',def:55,armorLevel:1,slots:0,weight:330,buy:65000,refineable:true,classes:['swordsman','knight','crusader','merchant']},
  guard:{name:'Guard',roId:2101,slot:'shield',def:20,armorLevel:1,slots:0,weight:30,buy:500,refineable:true},
  buckler:{name:'Guard',roId:2102,slot:'shield',def:20,armorLevel:1,slots:1,weight:30,buy:500,refineable:true},
  cap:{name:'Sunglasses',roId:2201,slot:'head',blindRes:5,armorLevel:1,slots:0,weight:10,buy:5000,refineable:false},
  circlet:{name:'Gemmed Sallet',roId:2230,slot:'head',def:8,mdef:3,armorLevel:1,slots:0,weight:50,buy:50000,refineable:true,classes:['swordsman','merchant','thief','knight','crusader','assassin','rogue','blacksmith','alchemist']},
  hood:{name:'Hood',roId:2501,slot:'garment',def:4,armorLevel:1,slots:0,weight:20,buy:1000,refineable:true},
  muffler:{name:'Muffler',roId:2503,slot:'garment',def:8,armorLevel:1,slots:0,weight:40,buy:5000,refineable:true},
  sandal:{name:'Sandals',roId:2401,slot:'footwear',def:5,armorLevel:1,slots:0,weight:20,buy:400,refineable:true},
  boots:{name:'Shoes',roId:2403,slot:'footwear',def:10,armorLevel:1,slots:0,weight:40,buy:3500,refineable:true},
  clip:{name:'Clip',roId:2607,slot:'accessory1',sp:10,armorLevel:1,slots:1,weight:10,buy:30000,refineable:false},
  rosary:{name:'Rosary',roId:2608,slot:'accessory2',mdef:5,luk:2,armorLevel:1,slots:0,weight:10,buy:15000,equipLevel:20,refineable:false,excluded:['novice']},
  glove:{name:'Glove',roId:2604,slot:'accessory1',dex:2,armorLevel:1,slots:0,weight:10,buy:30000,equipLevel:20,refineable:false,excluded:['novice']},
  ring:{name:'Ring',roId:2601,slot:'accessory2',str:2,armorLevel:1,slots:0,weight:10,buy:30000,equipLevel:20,refineable:false,excluded:['novice']},
};
// The wider shop inventory: real Ragnarok Online items whose stats are read
// straight from rAthena's renewal item database and whose shop icons are the
// client's own item art (scripts/build_gear_catalog.py + import_equipment_icons.py).
// Keys stay stable because saves store item ids.
const CATALOG = typeof GEAR_CATALOG === 'object' ? GEAR_CATALOG : {};
export const GEAR_ITEMS_CORE = Object.fromEntries(Object.entries(GEAR_ITEMS).map(([id,item])=>[id,equipmentWithBaseStats(item)]));
const EXPANDED_MERCHANT_WEAPONS=['novice_revolver_13116','novice_rifle_13180','novice_shotgun_13181','paradise_ninja_punishment_shuriken_650010'];
for (const [roId, item] of Object.entries(CATALOG)) {
  const key = item.key || ('ro_' + roId);
  if (GEAR_ITEMS[key]) continue;
  const entry = { ...item, roId: Number(roId) };
  delete entry.key;
  GEAR_ITEMS[key] = entry;
}
// Legacy first-pass progression gear, kept only so an existing save still owns
// a real item. Equip-only: never sold, never dropped. The dump is keyed by piece
// id, so each entry is one frozen item record.
const LEGACY_ARMOR = Object.entries(LEGACY_PROGRESSION.armor)
  .map(([pieceId, item]) => [pieceId, { ...item, legitimateLegacy: true }]);
Object.assign(GEAR_ITEMS, Object.fromEntries(LEGACY_ARMOR), LEGACY_PROGRESSION.weapons, ARMORY);
for(const [id,override] of Object.entries(BOSS_GEAR_BALANCE))if(GEAR_ITEMS[id])Object.assign(GEAR_ITEMS[id],override);
const rewards=huntRewards(MAPS);
for(const [id,item] of Object.entries(GEAR_ITEMS))
  GEAR_ITEMS[id]=equipmentWithBaseStats({...item,...rewards.get(id)});
// The unslotted and slotted catalog variants can share a display name.
const rewardNames=new Set([...rewards.keys()].map(id=>GEAR_ITEMS[id].name));
export const reservedGear=id=>rewards.has(id)||rewardNames.has(GEAR_ITEMS[id]?.name);
// Admin-only gear. These exist so a GM grant can hand them out; they must never
// reach a player through a shop, a drop, a quest reward, or a "best available
// weapon" query. Angra Manyu is a 5000 ATK / 5000 MATK joke weapon from the real
// database with no equipLevel, which made it the unambiguous best weapon at
// level 1 for every class that can hold a mace.
export const GM_ONLY_GEAR = new Set(['angra_manyu_1599']);
for (const id of GM_ONLY_GEAR) if (GEAR_ITEMS[id]) GEAR_ITEMS[id].gmOnly = true;
export const isGmOnlyGear = id => GM_ONLY_GEAR.has(id);
export const GEAR_SHOP = [...new Set([...(Array.isArray(GEAR_SHOP_KEYS) ? GEAR_SHOP_KEYS : Object.keys(CATALOG)),...EXPANDED_MERCHANT_WEAPONS,...ARMORY_SHOP])]
  .filter(id=>GEAR_ITEMS[id]&&!reservedGear(id)&&(GEAR_ITEMS[id].equipLevel||0)<=MERCHANT_EQUIP_MAX);
export { ARMORY, ARMORY_SETS, ARMORY_ACCESSORY_SETS, MERCHANT_EQUIP_MAX };
// Gear sets: real Ragnarok Online item combinations (rAthena `item_combos.yml`), kept only
// when every piece is in this game's catalog and no two pieces share a slot. The bonus
// numbers are translated from the upstream `bonus` script by scripts/build_gear_sets.py.
export const GEAR_SETS = Array.isArray(GEAR_SET_DATA?.sets) ? GEAR_SET_DATA.sets : [];
// Legacy first-pass sets keep working for a save that already wears the pieces.
const LEGACY_SETS = [
  ...(LEGACY_PROGRESSION.sets || []),
  ...(LEGACY_PROGRESSION.accessories || []),
].map(set => ({ ...set, progression: true, legacyProgression: true }));
export const RECOGNIZED_GEAR_SETS = [...GEAR_SETS, ...ARMORY_SETS, ...ARMORY_ACCESSORY_SETS,
  ...LEGACY_SETS, ...BOSS_GEAR_SETS];
// The sets that carry an activatable bonus. This used to be BOSS_GEAR_SETS alone,
// so the eight real rAthena combinations in GEAR_SETS were listed in the catalog -
// and asserted by tests - while gearSetsFor()/gearSetOf() knew nothing about them.
// A combination could be worn in full and still apply nothing.
//
// It deliberately excludes ARMORY_SETS and ARMORY_ACCESSORY_SETS: those role and
// accessory sets are defined to grant base stats only and stay bonus-free (see
// tests/progression-sets.test.js), and LEGACY_SETS belong to older saves.
//
// Boss combinations are the boss-flagged members of the same list, keeping the
// original meaning of "a boss combination" available to callers and tests.
export const ALL_GEAR_SETS = [...GEAR_SETS, ...BOSS_GEAR_SETS];
export const BOSS_GEAR_COMBOS = ALL_GEAR_SETS.filter(set => set.boss);
export const gearSetPieceId = item => item?.setPieceId ?? (item?.roId ? String(item.roId) : null);
const SET_BY_ID = new Map(ALL_GEAR_SETS.map(set => [set.id, set]));
const SET_BY_PIECE = new Map();
for (const set of ALL_GEAR_SETS) {
  for (const item of set.items) {
    if (!SET_BY_PIECE.has(item)) SET_BY_PIECE.set(item, []);
    SET_BY_PIECE.get(item).push(set);
  }
}
export function gearSetOf(pieces) {
  const worn = new Set(pieces.map(String));
  return ALL_GEAR_SETS.filter(set => set.items.every(item => worn.has(item)));
}
export function gearSetsFor(itemId) { return SET_BY_PIECE.get(String(itemId)) || []; }
export function gearSet(id) { return SET_BY_ID.get(id) || null; }
export function gearIconPath(item) {
  if (item?.iconPath) return item.iconPath;
  const iconId = item?.iconRoId ?? item?.roId;
  return iconId ? '/assets/equipment-icons/' + iconId + '.png' : null;
}
export const GEAR_AFFIXES = {
  [FOOTWEAR_ROLL_ID]:{name:'Fleet',stat:'walkSpeedPct',min:2,max:14,slots:['footwear'],progressionOnly:true},
  mighty:{name:'Mighty',stat:'atk',min:2,max:8,slots:['weapon']},arcane:{name:'Arcane',stat:'matk',min:3,max:10,slots:['weapon','accessory1','accessory2']},
  sturdy:{name:'Sturdy',stat:'def',min:1,max:5,slots:['armor','shield','head','garment','footwear']},vital:{name:'Vital',stat:'hp',min:12,max:55,slots:['armor','shield','head','garment','footwear','accessory1','accessory2']},
  focused:{name:'Focused',stat:'crit',min:1,max:4,slots:['weapon','head','accessory1','accessory2']},swift:{name:'Swift',stat:'speed',min:1,max:4,slots:['weapon','garment','footwear','accessory1','accessory2']},
  wise:{name:'Wise',stat:'sp',min:8,max:30,slots:['head','armor','accessory1','accessory2']},keen:{name:'Keen',stat:'skill',min:2,max:8,slots:['weapon','head','accessory1','accessory2']},
};
export const REFINE_SAFE_LIMIT = {1:7,2:6,3:5,4:4,armor:4};
export function refineSafeLimit(item){return item?.slot==='weapon'?REFINE_SAFE_LIMIT[item.weaponLevel]??4:REFINE_SAFE_LIMIT.armor;}
export function refineSuccessPercent(item,currentRefine){return proposedRefineChance(item,currentRefine);}
export function refineCost(item,currentRefine){
  if(!item?.refineable||!Number.isInteger(currentRefine)||currentRefine<0||currentRefine>=20)return null;
  return proposedRefineCost(item,currentRefine,refineSafeLimit(item));
}
export const ITEMS = { red_potion:{name:'Red Potion',type:'consumable',description:'Recover HP when used.',effect:'hp',amount:65,roId:501},blue_potion:{name:'Blue Potion',type:'consumable',description:'Recover SP when used.',effect:'sp',amount:45,roId:505},phracon:{name:'Phracon',type:'refining ore',roId:1010},emveretarcon:{name:'Emveretarcon',type:'refining ore',roId:1011},oridecon:{name:'Oridecon',type:'refining ore',roId:984},elunium:{name:'Elunium',type:'refining ore',roId:985},bradium:{name:'Bradium',type:'refining ore',roId:6224},carnium:{name:'Carnium',type:'refining ore',roId:6223}};
// Field techniques are additional active skills. The existing class build
// supplies slot one. Each eligible class keeps its techniques after promotion.
export const FIRST_JOB_KIT = {
  swordsman:'sword', archer:'bow', mage:'rod', acolyte:'mace', merchant:'mace', thief:'knife',
  gunslinger:'novice_revolver_13116', ninja:'knife',
};
// Hotbar "field skills" are the classic first-job techniques, drawn from the
// learnable catalog so there is one source of truth for costs and effects.
// `levels` are the job levels at which each rank unlocks.
// The hotbar predates the catalog and keeps its own (cheaper) costs so existing
// saves and muscle memory still work; everything else comes from the catalog.
const FIELD_COSTS = { provoke:[5,8], magnum_break:[10,9], endure:[8,12], arrow_shower:[9,7], double_strafe:[7,4], improve_concentration:[8,14], frost_diver:[9,9], fire_ball:[12,8], cold_bolt:[9,5], blessing:[9,12], heal:[11,10], holy_light:[10,5], cart_revolution:[9,8], mammonite:[8,5], pushcart:[8,12], envenom:[6,8], sand_attack:[5,8], hiding:[6,14] };
function fieldBoard(ids) {
  const board = {};
  for (const id of ids) {
    const [sp, time] = FIELD_COSTS[id] || [SKILLS[id].sp, SKILLS[id].cooldown];
    board[id] = { ...SKILLS[id], sp, levels: SKILLS[id].unlock, time, text: SKILLS[id].desc };
  }
  return board;
}
export const FIELD_SKILLS = {
  ...fieldBoard(['provoke', 'magnum_break', 'endure']),
  ...fieldBoard(['arrow_shower', 'double_strafe', 'improve_concentration']),
  ...fieldBoard(['frost_diver', 'fire_ball', 'cold_bolt']),
  ...fieldBoard(['blessing', 'heal', 'holy_light']),
  ...fieldBoard(['cart_revolution', 'mammonite', 'pushcart']),
  ...fieldBoard(['envenom', 'sand_attack', 'hiding']),
};
// Legacy alias map: the hotbar board kept its own ids for these techniques.
export const FIELD_SKILL_ALIASES = { magnum: 'magnum_break', bless: 'blessing', mend: 'heal', cart: 'cart_revolution', rallyCry: 'volunteer', venom: 'envenom', snare: 'ankle_snare' };
export function fieldSkillAvailable(job, id) {
  const canonical = FIELD_SKILL_ALIASES[id] || id;
  return Object.hasOwn(FIELD_SKILLS, canonical) && canLearnSkillFor(job, canonical);
}
// Skill catalog, flourishes and helpers live in their own modules; re-exported
// here so the rest of the game keeps importing a single data surface.
export { SKILLS, SKILL_BUILDS, SKILL_RANGES } from './skills-catalog.js';
export {
  FX_IDS, skillDef, skillMaxRank, skillUnlockLevel, skillFamily, skillCatalog,
  activeSlots, activeSkillList, ACTIVE_SLOTS, BUFF_SLOTS, autoBuffSlots, learnedPassive, isActiveSkill, isBuffSkill,
  jobSkills, canLearnSkill, learnedRank, skillMultiplier, learnedSkillPower,
  activeSkillId, activeSkill, signatureSkillId, defaultSkills, skillSp,
  skillCooldown, skillPower, rankValue, skillPoints, skillPointsFor, inheritedSkillPointCredit, passiveBonus, prereqMet,
  missingPrereqs, buildRotation, jobChain, jobTier,
} from './skills.js';

export const TACTICS = {
  safe: { name: 'Safe farming', retreat: 0.22, skill: true },
  aggressive: { name: 'Aggressive', retreat: 0.1, skill: true },
  conserve: { name: 'Conserve SP', retreat: 0.25, skill: false },
  balanced: { name: 'Balanced', retreat: 0.15, skill: true },
  farmer: { name: 'Cautious farmer', retreat: 0.3, skill: true },
  boss: { name: 'Boss hunt', retreat: 0.08, skill: true },
};
// Per-character tactics. A preset is a starting point; the detailed fields below
// are what the simulation actually reads. Thresholds are HP fractions (0–0.95).
export const TACTIC_PRESETS = {
  safe: { autoSkill: true, healAt: 0.65, potionAt: 0.45, retreatAt: 0.22, targetPref: 'leader' },
  aggressive: { autoSkill: true, healAt: 0.5, potionAt: 0.3, retreatAt: 0.1, targetPref: 'nearest' },
  conserve: { autoSkill: false, healAt: 0.65, potionAt: 0.45, retreatAt: 0.25, targetPref: 'leader' },
  balanced: { autoSkill: true, healAt: 0.6, potionAt: 0.4, retreatAt: 0.15, targetPref: 'nearest' },
  farmer: { autoSkill: true, healAt: 0.75, potionAt: 0.55, retreatAt: 0.3, targetPref: 'nearest' },
  boss: { autoSkill: true, healAt: 0.8, potionAt: 0.6, retreatAt: 0.08, targetPref: 'lowest' },
};
export const TARGET_PREFS = {
  nearest: 'Nearest enemy',
  leader: 'Assist party leader',
  lowest: 'Lowest HP (focus fire)',
};
export const JOB_ROLES = {
  novice: 'frontline', swordsman: 'frontline', merchant: 'frontline', thief: 'frontline',
  mage: 'ranged', archer: 'ranged', acolyte: 'support',
};
for (const [id, job] of Object.entries(secondJobs)) JOB_ROLES[id] = JOB_ROLES[job.parent];
for (const [id, job] of Object.entries(transcendent)) JOB_ROLES[id] = JOB_ROLES[job.parent];
for (const [id, job] of Object.entries(RENEWAL_JOBS)) JOB_ROLES[id] = job.role === 'support' ? 'support' : job.role === 'ranged' ? 'ranged' : 'frontline';
export const ROLE_LABELS = {
  frontline: 'Frontline — approaches and engages',
  ranged: 'Ranged — keeps attack distance',
  support: 'Support — stays near the party',
};
// Provisional playtest progression: analytical 168 credited hours at eight
// level-appropriate normal-equivalent kills per minute, without bonuses.
// Actual combat, gear and map uptime can differ substantially.
const PROGRESSION_ANCHORS = [[1,.5],[10,2],[20,6],[40,18],[60,35],[80,60],[100,100],[120,150],[140,220],[149,260]];
function rawProgressionMinutes(level) {
  for (let i=1; i<PROGRESSION_ANCHORS.length; i++) {
    const [x,y]=PROGRESSION_ANCHORS[i], [a,b]=PROGRESSION_ANCHORS[i-1];
    if (level<=x) return b+(y-b)*(level-a)/(x-a);
  }
  return PROGRESSION_ANCHORS.at(-1)[1];
}
// The analytical curve above assumes 8 normal-equivalent kills a minute. That
// assumption was measured against the real simulation and is now calibrated, not
// guessed: tools/balance-research/species-tuning.mjs farms a level-appropriate
// field for 30 active minutes per band at every ninth level and integrates the
// observed kill rate. The anchors are multiplied by the ratio of the measured
// rate to the assumed one, so the shipped budget still targets ~168 credited
// hours but now accounts for how fast characters actually kill.
// 0.6 is chosen so the *measured party* rate lands on the owner's target: a
// two-character party needs ~171 credited active hours to Lv 150 (the goal is
// ~168), and a solo character ~144 because its measured kill rate is higher.
// Those two historical numbers are the reason this is a judgement call: a single multiplier
// cannot put both on 168. Party was chosen as the anchor because it is the
// intended way to play and the slower of the two, so a solo player cannot
// undershoot the goal by much.
const MEASURED_GAP_FACTOR = 0.6;
const PROGRESSION_SCALE = (168*60 / Array.from({length:149},(_,i)=>rawProgressionMinutes(i+1)).reduce((a,b)=>a+b,0)) * (1 + MEASURED_GAP_FACTOR);
export const legacyBaseNeed = level => (level < 100
  ? 24 + level * 18
  : (24 + 99 * 18) + (level - 99) * 45 + (level - 99) ** 2 * 2);
export const legacyJobNeed = level => 8 + level * 3;
export const previousTempoBaseNeed = level => {
  const l=Math.max(1,Math.min(149,Math.floor(level)));
  return Math.round(8*Math.max(10,Math.round(l**1.66))*rawProgressionMinutes(l)*PROGRESSION_SCALE);
};
// Lv 1–79 keep the existing thresholds. Lv 80–99 gradually enter the
// measured late-game adjustment, avoiding a discontinuity near promotion.
// The anchor is a typical trained Knight/Priest-line duo, half active and
// half credited offline. Boss drops, per-kill XP and Job EXP are unchanged.
export const BASE_TEMPO_REVISION = 1;
export const LATE_BASE_XP_FACTOR = .764;
export function baseTempoMultiplier(level) {
  const weight = Math.min(1,Math.max(0,(Math.floor(level)-79)/20));
  return 1 - (1 - LATE_BASE_XP_FACTOR) * weight;
}
export const baseNeed = level => Math.round(previousTempoBaseNeed(level) * baseTempoMultiplier(level));
// Independent tier budgets preserve early Novice access and provide separate
// promotion pacing. These are provisional and need real class playtesting.
const JOB_BUDGETS = {first:67400,expanded:67400,second:2510000,expandedSecond:2510000,transcendent:9460000,third:60400000,expandedThird:60400000};
const JOB_REFERENCE_CAPS = {first:40,expanded:40,second:50,expandedSecond:50,transcendent:50,third:70,expandedThird:70};
const jobWeight = level => Math.pow(level,1.5);
const JOB_WEIGHT_SUMS = Object.fromEntries(Object.entries(JOB_REFERENCE_CAPS).map(([tier,cap])=>[tier,Array.from({length:cap-1},(_,i)=>jobWeight(i+1)).reduce((a,b)=>a+b,0)]));
export function checkpointJobNeed(level, job = 'novice') {
  const tier=JOBS[job]?.tier || 'novice';
  if (!JOB_BUDGETS[tier]) return legacyJobNeed(level);
  return Math.max(1,Math.round(JOB_BUDGETS[tier]*jobWeight(level)/JOB_WEIGHT_SUMS[tier]));
}

// Trial first-job pacing, separate from Base EXP and from expanded or later job lines.
const FIRST_JOB_40_TARGET=880000;
const firstJobRamp=level=>Math.pow(Math.max(0,level-19)/20,1.8);
const FIRST_JOB_OLD_TOTAL=Array.from({length:39},(_,i)=>checkpointJobNeed(i+1,'thief')).reduce((a,b)=>a+b,0);
const FIRST_JOB_RAMP_SUM=Array.from({length:20},(_,i)=>firstJobRamp(i+20)).reduce((a,b)=>a+b,0);
const FIRST_JOB_RAMP_GAIN=(FIRST_JOB_40_TARGET-FIRST_JOB_OLD_TOTAL)/FIRST_JOB_RAMP_SUM;
const firstJobExtraTotal=level=>Math.round(FIRST_JOB_RAMP_GAIN*Array.from({length:Math.max(0,level-19)},(_,i)=>firstJobRamp(i+20)).reduce((a,b)=>a+b,0));
const FIRST_JOB_ADDED_XP=Array.from({length:50},(_,i)=>firstJobExtraTotal(i+1)-firstJobExtraTotal(i));
export function jobNeed(level, job='novice') {
  if(JOBS[job]?.tier!=='first'||level<20)return checkpointJobNeed(level,job);
  const l=Math.max(20,Math.min(50,Math.floor(level)));
  return checkpointJobNeed(l,job)+FIRST_JOB_ADDED_XP[l-1];
}
