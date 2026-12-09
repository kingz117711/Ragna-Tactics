// Refine the loot cadence without changing card rarity or the ordinary
// regional equipment roll. Boss gear names refer to existing local assets.
import { MAPS, mapLevels } from './data.js';
import { progressionFieldTierForMap, progressionLootPool, selectGearFromPool } from './progression-loot.js';
import { FIELD_MVP_GEAR_POOLS } from './field-mvp-gear.js';
export { FIELD_MVP_GEAR_POOLS } from './field-mvp-gear.js';

export const STARTER_LEGACY_GEAR_MAX_LEVEL = 30;
export const FIELD_MVP_REPEAT_GEAR_CHANCE = .25;

export function legacyFieldArmamentAvailable(mapId) {
  if (MAPS[mapId]?.boss) return true; // Preserve the older dedicated-expedition rolls.
  return (mapLevels(mapId)?.[0] ?? 1) <= STARTER_LEGACY_GEAR_MAX_LEVEL;
}
export function fieldMvpGearChance(id, payout) {
  if (!Object.hasOwn(FIELD_MVP_GEAR_POOLS,id) || !payout?.rewarded) return 0;
  return payout.firstClear ? 1 : FIELD_MVP_REPEAT_GEAR_CHANCE;
}

const regionalPools={meadow:['knife','cotton_shirt','cap','sandal'],forest:['bow','muffler','boots','circlet'],morroc:['mace','adventurer_suit','hood','clip'],payon:['rod','silk_robe','buckler','glove'],
      'prontera-culvert':['knife','buckler','boots','hood'],
      'byalan-dungeon':['rod','silk_robe','circlet','glove'],
      'mjolnir-dead-pit':['mace','buckler','adventurer_suit','clip']};
export const fieldTierForMap=id=>progressionFieldTierForMap(id,mapLevels(id)?.[1]||0);
export const regionalGearPool=id=>{
  const tier=fieldTierForMap(id),progression=progressionLootPool(tier,{grade:'standard'});
  if(progression.length)return progression;
  return MAPS[id]?.loot||regionalPools[id]||['knife','cotton_shirt','hood','sandal'];
};
export function regionalGearSelection(mapId,roll,compatible=()=>true,owned=()=>new Set()){
  const pool=regionalGearPool(mapId);
  return selectGearFromPool(pool,roll,compatible,owned,{weighted:true})||pool.find(compatible)||null;
}
export const mapLootSpecies=map=>[...new Set([map.monster,map.alternateMonster,...(map.species||[]),...(map.retinue||[]),map.miniBoss,...(map.zones||[]).map(zone=>zone.kind)].filter(Boolean))];
