// Refine the loot cadence without changing card rarity or the ordinary
// regional equipment roll. Boss gear names refer to existing local assets.
import { MAPS, mapLevels } from './data.js';

export const STARTER_LEGACY_GEAR_MAX_LEVEL = 30;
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
export const regionalGearPool=id=>MAPS[id]?.loot||regionalPools[id]||['knife','cotton_shirt','hood','sandal'];
export const mapLootSpecies=map=>[...new Set([map.monster,map.alternateMonster,...(map.species||[]),...(map.retinue||[]),map.miniBoss,...(map.zones||[]).map(zone=>zone.kind)].filter(Boolean))];
