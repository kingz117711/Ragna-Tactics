// Tactics signatures for gear already obtainable in the existing reward pools.
// Bonuses are intrinsic to matching equipped pieces, never enchant rolls.
// Same original item ID and sprite; these overrides are game balance, not
// changes to the imported Ragnarok catalog.
export const BOSS_GEAR_BALANCE=Object.freeze({
  jormungand_2020:Object.freeze({matk:310,slots:1}),
  // Unslotted catalog variant: keep legacy copies with an explicit empty cards array readable.
  kronos_2004:Object.freeze({slots:0}),
  survivor_s_rod_int_1620:{matk:91},
  keris_13067:{atk:64,weaponLevel:2},
});

export const BOSS_GEAR_SETS = [
  {id:'mvp_orclord_bulwark',name:'Warlord’s Bulwark',boss:'orcLord',
    items:['2364','2115'],slots:['armor','shield'],bonus:{defPct:5,hpPct:4}},
  {id:'mvp_darklord_deathguard',name:'Dreadguard',boss:'darkLord',
    items:['2177','2375'],slots:['shield','armor'],bonus:{defPct:8,hpPct:5}},
  {id:'mvp_detale_spellscale',name:'Spellscale',boss:'detardeurus',
    items:['2020','2527'],slots:['weapon','garment'],bonus:{matkPct:13,magicDamagePct:9}},
];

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

// A hunt replaces part of the existing miniboss Armory roll. Each item
// already has a card slot, original art and a save-compatible catalog ID.
export const MINI_GEAR = {
  10:{id:'flapping_angeling_5334',stats:{hpPct:3,spRegenPct:4}},
  30:{id:'fallen_angel_s_tear_490033',stats:{basicPct:3,crit:2}},
  50:{id:'mask_of_ifrit_5420',stats:{areaPct:4}},
  80:{id:'sorin_doll_hat_5342',stats:{healPct:5,castCutPct:3}},
  100:{id:'temporal_transcendence_ring_32221',stats:{strikePct:4}},
  120:{id:'moonlight_bell_480446',stats:{castCutPct:5,magicDamagePct:3}},
  150:{id:'imp_powered_suit_450209',stats:{hpPct:7,defPct:4}},
};

// Item specialties are independent of the three existing set bonuses.
const signatures = {
  full_plate_2316:{defPct:6}, safety_boots_2413:{hpPct:4}, silver_guard_2146:{hpPct:3},
  brynhild_2383:{hpPct:6,strikePct:4}, reissue_schmitz_helm_5757:{basicPct:6},
  feather_shield_460003:{flee:14}, water_dragon_coat_20728:{mdef:8},
  black_leather_boots_2425:{speedPct:4}, thorny_buckler_2124:{meleePhysicalDamagePct:4},
  skull_hood_5667:{magicDamagePct:4}, critical_ring_2616:{crit:3,critDamagePct:5},
  diabolus_armor_2375:{strikePct:4}, silversmith_bracelet_2949:{castCutPct:5},
  diabolus_robe_2374:{healPct:7,spRegenPct:6}, iron_wrist_2719:{meleePhysicalDamagePct:5},
  meteo_plate_armor_2364:{hpPct:4}, valkyrja_s_shield_2115:{mdef:12},
  shield_of_death_2177:{bossPct:4}, staff_of_destruction_2000:{areaPct:5},
  ascendant_crown_5897:{bossPct:6}, dragon_breath_2527:{mdef:10},
  asprika_2541:{flee:16,defPct:5}, menblatt_wing_manteau_20863:{rangedDamagePct:6},
  kronos_2004:{magicDamagePct:4}, survivor_s_rod_int_1620:{healPct:5},
  exorcism_bible_2129:{magicDamagePct:4}, keris_13067:{crit:3,basicPct:4},
  matyr_s_leash_2618:{speedPct:3,hpPct:3}, aegir_shoes_22059:{healingReceivedPct:6},
  excelion_wing_20773:{strikePct:5},
};

export function huntRewards(maps){
  const rewards=new Map();
  const mvps=[...Object.values(FIELD_MVP_GEAR_POOLS),...Object.values(maps).filter(m=>m.boss).map(m=>m.loot)];
  for(const id of mvps.flat())rewards.set(id,{hunt:'MVP',specialty:signatures[id]??{}});
  for(const {id,stats} of Object.values(MINI_GEAR))rewards.set(id,{hunt:'Miniboss',specialty:stats});
  return rewards;
}
