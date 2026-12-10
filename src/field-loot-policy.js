// Refine the loot cadence without changing card rarity or the ordinary
// regional equipment roll. Boss gear names refer to existing local assets.
import { GEAR_ITEMS, GEAR_SHOP, MAPS, MONSTERS, mapLevels, monsterLevel } from './data.js';
import {armoryDraw, armoryLootPool, armoryTierForMap} from './armory.js';

export const FIELD_MVP_REPEAT_GEAR_CHANCE = .25;
export const FIELD_MVP_GEAR_POOLS = Object.freeze({
  goldenThiefBug:Object.freeze(['full_plate_2316','safety_boots_2413','silver_guard_2146']),
  eddga:Object.freeze(['brynhild_2383','reissue_schmitz_helm_5757','feather_shield_460003']),
  drake:Object.freeze(['water_dragon_coat_20728','black_leather_boots_2425','thorny_buckler_2124']),
  osiris:Object.freeze(['skull_hood_5667','critical_ring_2616','diabolus_armor_2375']),
  pharaoh:Object.freeze(['silversmith_bracelet_2949','diabolus_robe_2374','iron_wrist_2719']),
  orcLord:Object.freeze(['meteo_plate_armor_2364','valkyrja_s_shield_2115','black_leather_boots_2425']),
  darkLord:Object.freeze(['shield_of_death_2177','staff_of_destruction_2000','diabolus_armor_2375']),
  ifrit:Object.freeze(['brynhild_2383','ascendant_crown_5897','reissue_schmitz_helm_5757']),
  detardeurus:Object.freeze(['dragon_breath_2527','jormungand_2020','ascendant_crown_5897']),
  gloomUnderNight:Object.freeze(['asprika_2541','ascendant_crown_5897','menblatt_wing_manteau_20863']),
});

export function fieldMvpGearChance(id, payout) {
  if (!Object.hasOwn(FIELD_MVP_GEAR_POOLS,id) || !payout?.rewarded) return 0;
  return payout.firstClear ? 1 : FIELD_MVP_REPEAT_GEAR_CHANCE;
}

const regionalPools={meadow:['knife','cotton_shirt','cap','sandal'],forest:['bow','muffler','boots','circlet'],morroc:['mace','adventurer_suit','hood','clip'],payon:['rod','silk_robe','buckler','glove'],
      'prontera-culvert':['knife','buckler','boots','hood'],
      'byalan-dungeon':['rod','silk_robe','circlet','glove'],
      'mjolnir-dead-pit':['mace','buckler','adventurer_suit','clip']};
export const regionalGearPool=id=>MAPS[id]?.loot||regionalPools[id]||['knife','cotton_shirt','hood','sandal'];
export const mapLootSpecies=map=>[...new Set([map.monster,map.alternateMonster,...(map.species||[]),...(map.retinue||[]),map.miniBoss,...(map.zones||[]).map(zone=>zone.kind)].filter(Boolean))];

// Only residents which the simulation actually spawns can receive an assignment.
export function fieldGearResidents(map) {
  if (!map || map.id === 'camp') return [];
  if (map.boss) return [...new Set([map.monster,...(map.retinue ?? (map.species ?? []).slice(1))].filter(Boolean))];
  const species = map.species?.length ? map.species : [map.monster,map.alternateMonster];
  return [...new Set([...species, map.count >= 4 && map.miniBoss].filter(Boolean))];
}

export const fieldGearTier = (mapId,kind) =>
  armoryTierForMap(mapId,Math.max(mapLevels(mapId)?.[1] || 0, monsterLevel({kind,mapId})));
const shop = new Set(GEAR_SHOP);
const dedicated = new Set(Object.values(FIELD_MVP_GEAR_POOLS).flat());
const cache = new Map();

function configuredPools(armory) {
  if (cache.has(armory)) return cache.get(armory);
  const tiers = new Map();
  const legacyBands = new Map();
  const neighboringResidents=new Map();
  const expeditionItems=new Set();
  for (const [mapId,map] of Object.entries(MAPS)) {
    if(!map.boss)continue;
    for(const kind of fieldGearResidents(map))
      for(const id of [...regionalGearPool(mapId),...(MONSTERS[kind]?.gearDrop?.pool??[])])expeditionItems.add(id);
  }
  for (const [mapId,map] of Object.entries(MAPS)) {
    if (map.boss) continue;
    for (const kind of fieldGearResidents(map)) {
      const level = fieldGearTier(mapId,kind);
      if (!tiers.has(level)) tiers.set(level,new Map());
      const species = tiers.get(level);
      if (!species.has(kind)) species.set(kind,new Set());
      const key=level+':'+kind;
      if(!neighboringResidents.has(key))neighboringResidents.set(key,new Set());
      for(const other of fieldGearResidents(map))
        if(other!==kind&&fieldGearTier(mapId,other)===level)neighboringResidents.get(key).add(other);
      for (const id of [...regionalGearPool(mapId),...(MONSTERS[kind]?.gearDrop?.pool ?? [])]) {
        if (GEAR_ITEMS[id]) {
          species.get(kind).add(id);
          if(!legacyBands.has(id))legacyBands.set(id,new Set());
          legacyBands.get(id).add(level);
        }
      }
    }
  }
  const result = new Map();
  for (const [tier,species] of tiers) {
    const tierArmory = armory ? armoryLootPool(tier,{forgeGear:true}) : [];
    const availableWithoutForge = new Set(armoryLootPool(tier));
    const gated = new Set(tierArmory.filter(id=>!availableWithoutForge.has(id)));
    const slots = [...species.keys()].sort().flatMap(kind=>Array.from({length:3},(_,index)=>({kind,index})));
    const choices = new Map();
    for (const [kind,legacy] of species) {
      for (const id of new Set([...legacy,...tierArmory])) {
        if (!choices.has(id)) choices.set(id,[]);
        choices.get(id).push(kind);
      }
    }
    const elsewhere = id=>Number(shop.has(id)||dedicated.has(id)||expeditionItems.has(id));
    for(const [kind,legacy] of species) {
      const exclusive=[...legacy].filter(id=>choices.get(id)?.length===1&&!elsewhere(id));
      if(exclusive.length<=3)continue;
      // Reserve the original hunter as first choice. If four exclusive items
      // compete for three slots, an existing neighbor can retain the surplus
      // in the same hunt area and band instead of deleting it from the game.
      for(const id of exclusive)choices.get(id).push(...neighboringResidents.get(tier+':'+kind));
    }
    const ordered = [...choices].map(([id,kinds])=>({
      id,
      // All slots of a species can carry ordinary gear. Only the third can
      // carry gated gear, so a missing Forge capability never empties a pool.
      slots:slots.filter(slot=>kinds.includes(slot.kind)&&(!gated.has(id)||slot.index===2))
        .sort((a,b)=>Number(species.get(b.kind).has(id))-Number(species.get(a.kind).has(id))||
          a.index-b.index||armoryDraw(`field-v2:${tier}:${id}:${a.kind}`)-armoryDraw(`field-v2:${tier}:${id}:${b.kind}`)),
    }));
    // Match distinct items to species slots. The augmenting path can move a
    // piece to another compatible resident to save a scarce drop source.
    // Prioritize equipment without a shop/MVP source where capacity is short.
    const match = new Map();
    const assign = (entry,seen) => {
      for (const slot of entry.slots) {
        if (seen.has(slot)) continue;
        seen.add(slot);
        const former = match.get(slot);
        if (!former || assign(former,seen)) {
          match.set(slot,entry);
          return true;
        }
      }
      return false;
    };
    const priority = ({id})=>{
      // A legacy piece found in just this band and with no dedicated source
      // would vanish entirely if displaced. Armory has explicit MVP fallback.
      const bands=legacyBands.get(id);
      return bands?.size===1&&!expeditionItems.has(id)?0:tierArmory.includes(id)?1:2;
    };
    ordered.sort((a,b)=>elsewhere(a.id)-elsewhere(b.id)||priority(a)-priority(b)||a.slots.length-b.slots.length||
      armoryDraw(`field-v2:priority:${tier}:${a.id}`)-armoryDraw(`field-v2:priority:${tier}:${b.id}`)||a.id.localeCompare(b.id));
    for (const entry of ordered) assign(entry,new Set());
    const frequency = new Map([...match.values()].map(({id})=>[id,1]));
    for (const kind of species.keys()) {
      const ids = slots.filter(slot=>slot.kind===kind).map(slot=>match.get(slot)?.id).filter(Boolean);
      // Sparse older catalogs may repeat an item across species, but no
      // monster repeats an item within its own shortlist.
      const candidates = [...new Set([...species.get(kind),...tierArmory])].filter(id=>!gated.has(id));
      while (ids.length<2 || (ids.filter(id=>!gated.has(id)).length<2)) {
        const id = candidates.filter(id=>!ids.includes(id)).sort((a,b)=>(frequency.get(a)||0)-(frequency.get(b)||0)||
          armoryDraw(`field-v2:fill:${tier}:${kind}:${a}`)-armoryDraw(`field-v2:fill:${tier}:${kind}:${b}`)||a.localeCompare(b))[0];
        if (!id || ids.length===3) break;
        ids.push(id);
        frequency.set(id,(frequency.get(id)||0)+1);
      }
      result.set(tier+':'+kind,Object.freeze(ids));
    }
  }
  cache.set(armory,result);
  return result;
}

const noFieldLoot=Object.freeze([]);
export function fieldSpeciesGearPool(mapId,kind,{armory=false,forgeGear=false}={}) {
  if (!MAPS[mapId] || MAPS[mapId].boss || !MONSTERS[kind]) return noFieldLoot;
  const tier = fieldGearTier(mapId,kind);
  const pools = configuredPools(armory);
  // Save-compatible older or migrated placements use the roster's existing
  // band assignment when possible, never the entire regional/Armory pool.
  const pool = pools.get(tier+':'+kind) ?? configuredPools(false).get(tier+':'+kind);
  if (!pool) return noFieldLoot;
  if (!armory || forgeGear) return pool;
  const base = armoryLootPool(tier);
  const all = armoryLootPool(tier,{forgeGear:true});
  return pool.filter(id=>!all.includes(id)||base.includes(id));
}

// Reproduce the pre-update regional choice only for consuming its legacy affix
// RNG draw count. This item is never used as a non-boss payout.
export function regionalAffixDrawItem(mapId,kind,draw) {
  const ids=regionalGearPool(mapId),map=MAPS[mapId];
  const species=[...new Set([...(map?.species??[map?.monster,map?.alternateMonster]),map?.miniBoss].filter(Boolean))];
  if (!map || map.boss || species.length<=1 || !species.includes(kind)) return ids[Math.floor(draw*ids.length)];
  const order=[...new Set(ids)].sort((a,b)=>armoryDraw('species-pool:'+mapId+':'+a)-
    armoryDraw('species-pool:'+mapId+':'+b)||a.localeCompare(b));
  const index=species.indexOf(kind);
  const old=order.length<species.length?[order[index%order.length]]:order.filter((_,i)=>i%species.length===index);
  return old[Math.floor(draw*old.length)];
}
