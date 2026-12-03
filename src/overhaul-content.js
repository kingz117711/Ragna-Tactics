import { FIELD_MINIBOSS_REPLACEMENTS, RETIRED_FIELD_MINIBOSSES } from './field-minibosses.js';
import { FIELD_MVP_ENCOUNTERS } from './field-mvp.js';

// Single source of truth for the 81-map (27 themes × 3 maps) Ragnarok Online overhaul,
// expanded authentic RO monster roster, and iconic RO Mini-Bosses.

// [spriteKey, displayName, element, material, baseLevel, range, flags]
// flags: 'normal' | 'miniboss' | 'boss'
const EXTRA_SPECIES = {
  // Prontera, Culvert & Labyrinth
  poporing: ['1031', 'Poporing', 'poison', 'Sticky Mucus', 11, 1.6, 'normal'],
  rocker: ['1052', 'Rocker', 'earth', 'Grasshopper Leg', 7, 1.6, 'normal'],
  spore: ['1014', 'Spore', 'water', 'Mushroom Spore', 10, 1.6, 'normal'],
  poisonSpore: ['1077', 'Poison Spore', 'poison', 'Mushroom Spore', 17, 1.7, 'normal'],
  ambernite: ['1094', 'Ambernite', 'water', 'Snail_Shell', 14, 1.6, 'normal'],
  cramp: ['cramp', 'Cramp', 'poison', 'Claw of Rat', 15, 1.6, 'normal'],
  smokie: ['1056', 'Smokie', 'earth', 'Raccoon Leaf', 15, 1.6, 'normal'],
  yoyo: ['1057', 'Yoyo', 'earth', 'Yoyo Tail', 19, 1.7, 'normal'],
  creamy: ['creamy', 'Creamy', 'wind', 'Butterfly Wing Powder', 16, 2.2, 'normal'],
  baphometJr: ['1101', 'Baphomet Jr.', 'shadow', 'Evil Horn', 23, 1.9, 'normal'],
  mastering: ['1090', 'Mastering', 'water', 'Unripe Apple', 6, 1.8, 'miniboss'],
  eclipse: ['eclipse', 'Eclipse', 'neutral', 'Four-Leaf Clover', 7, 1.8, 'miniboss'],
  angeling: ['1096', 'Angeling', 'holy', 'Soft Feather', 9, 2.2, 'miniboss'],
  vagabondWolf: ['vagabond_wolf', 'Vagabond Wolf', 'earth', 'Fang', 20, 1.9, 'miniboss'],
  ghostring: ['1120', 'Ghostring', 'ghost', 'Old Blue Fabric', 24, 2.3, 'miniboss'],

  // Byalan, Sunken Ship & Mjolnir Mine
  kukre: ['1070', 'Kukre', 'water', 'Worm Peeling', 21, 1.5, 'normal'],
  marina: ['1141', 'Marina', 'water', 'Single Cell', 25, 1.7, 'normal'],
  marineSphereOrb: ['marinesphere', 'Marine Sphere', 'water', 'Tendon', 27, 1.8, 'normal'],
  deviaceAbyss: ['deviace', 'Deviace', 'water', 'Ancient Tooth', 32, 2.1, 'normal'],
  phen: ['phen', 'Phen', 'water', 'Fin', 29, 1.8, 'normal'],
  angler: ['angler', 'Deep Angler', 'water', 'Sharp Scale', 31, 2.0, 'normal'],
  strouf: ['strouf', 'Strouf', 'water', 'Gill', 35, 3.6, 'miniboss'],
  coelacanth: ['coelacanth', 'Coelacanth', 'water', 'Abyssal Fin', 33, 2.4, 'normal'],
  megalodon: ['megalodon', 'Megalodon', 'undead', 'Rotten Scale', 25, 1.9, 'normal'],
  sedora: ['sedora', 'Sedora', 'water', 'Siren Locks', 26, 3.8, 'normal'],
  kingDramoh: ['kingdramoh', ' Baby Kraken', 'water', 'Tentacle', 24, 1.9, 'normal'],
  drake: ['drake', 'Drake', 'undead', 'Corsair Sabre', 58, 2.4, 'mvp'],
  arclouse: ['arclouse', 'Arclouse', 'earth', 'Round Shell', 37, 1.7, 'normal'],
  deleter: ['deleter', 'Sky Deleter', 'wind', 'Dragon Tooth', 40, 2.1, 'normal'],
  rsx0806: ['rsx0806', 'RSX-0806', 'neutral', 'Broken Steel Plate', 43, 2.5, 'miniboss'],

  // Payon, Woods, Cave & Turtle Island
  savageBabe: ['1167', 'Savage Babe', 'earth', 'Animal Skin', 6, 1.5, 'normal'],
  elderWillow: ['1033', 'Elder Willow', 'fire', 'Dead Branch', 9, 1.8, 'normal'],
  bigfoot: ['1060', 'Bigfoot', 'earth', 'Bear_Skin', 11, 1.8, 'normal'],
  woodie: ['woodie', 'Woodie', 'earth', 'Wooden Gnarl', 10, 1.6, 'normal'],
  dokebi: ['dokebi', 'Dokebi', 'shadow', 'Dokebi Horn', 17, 1.8, 'normal'],
  sohee: ['1170', 'Sohee', 'water', 'Black Hair', 19, 1.9, 'normal'],
  wildRose: ['wildrose', 'Wild Rose', 'wind', 'Cyfar', 11, 1.9, 'miniboss'],
  eddgaBoss: ['eddga', 'Eddga', 'fire', 'Tiger_Skin', 105, 2.4, 'mvp'],
  bacsojin: ['bacsojin', 'White Lady', 'wind', 'Celestial Veil', 25, 4.2, 'miniboss'],
  galapago: ['galapago', 'Galapago', 'earth', 'bill_of_birds', 37, 1.8, 'normal'],
  wootan: ['wootan', 'Wootan Fighter', 'earth', 'Wootan Bark', 43, 1.9, 'normal'],
  chungE: ['chunge', 'Green Maiden', 'wind', 'Lotus Hairpin', 44, 3.6, 'normal'],
  mobster: ['mobster', 'Mobster', 'neutral', 'Azure Sandals', 40, 2.0, 'miniboss'],
  ladyTanee: ['ladytanee', 'Lady Tanee', 'wind', 'Banana Leaf', 48, 4.0, 'miniboss'],

  // Morroc, Sograt, Ant Hell, Pyramid & Sphinx
  drops: ['1113', 'Drops', 'fire', 'Jellopy', 10, 1.5, 'normal'],
  muka: ['1055', 'Muka', 'earth', 'Cactus Needle', 13, 1.7, 'normal'],
  desertWolf: ['1106', 'Desert Wolf', 'fire', 'Wolf Claw', 16, 1.8, 'normal'],
  sandman: ['1165', 'Sandman', 'earth', 'Fine Grit', 22, 1.8, 'normal'],
  hode: ['hode', 'Hode', 'earth', 'Earthworm Peeling', 19, 1.7, 'normal'],
  sidewinder: ['sidewinder', 'Sidewinder', 'poison', 'Shining_Scales', 24, 1.9, 'normal'],
  miGao: ['migao', 'Mi Gao', 'earth', 'Dry Sand', 26, 1.8, 'normal'],
  grandPeco: ['grand_peco', 'Grand Peco', 'fire', 'Peco Crest', 25, 1.9, 'normal'],
  dragonFly: ['dragonfly', 'Dragon Fly', 'wind', 'Solid Shell', 17, 2.1, 'miniboss'],
  deviling: ['1582', 'Deviling', 'shadow', 'Little Evil Wing', 27, 2.2, 'miniboss'],
  hornScaraba: ['horn_scaraba', 'Horn Scaraba', 'earth', 'Scaraba Horn', 38, 1.9, 'normal'],
  antlerScaraba: ['antler_scaraba', 'Antler Scaraba', 'earth', 'Scaraba Carapace', 40, 2.0, 'normal'],
  queenScaraba: ['queen_scaraba', 'Scaraba Queen', 'earth', 'Queen Crown Shell', 42, 3.2, 'miniboss'],
  medusa: ['medusa', 'Medusa', 'neutral', 'Horrendous Hair', 63, 3.8, 'miniboss'],

  // Geffen, Orcs, Clock Tower & Glast Heim
  deviruchi: ['1109', 'Deviruchi', 'shadow', 'Little Evil Horn', 52, 1.8, 'normal'],
  darkIllusion: ['1302', 'Dark Illusion', 'undead', 'Illusion Skull', 56, 3.8, 'miniboss'],
  doppelganger: ['doppelganger', 'Doppelganger', 'shadow', 'Cursed Ruby', 68, 2.3, 'miniboss'],
  mystCase: ['mystcase', 'Myst Case', 'neutral', 'Piece of Cake', 75, 1.8, 'normal'],
  timeHolder: ['timeholder', 'Time Holder', 'neutral', 'Pocket Watch', 86, 3.8, 'miniboss'],
  rybio: ['rybio', 'Rybio', 'neutral', 'Shackles', 87, 1.9, 'normal'],
  phendark: ['phendark', 'Phendark', 'shadow', 'Execution Whip', 89, 2.2, 'normal'],
  draugr: ['draugr', 'Wraith Dead', 'undead', 'Phantom Shroud', 88, 2.4, 'normal'],
  bloodyKnight: ['1268', 'Bloody Knight', 'shadow', 'Broken_Armor', 95, 2.5, 'normal'],
  khalitzburg: ['khalitzburg', 'Khalitzburg', 'undead', 'Chivalry Crest', 93, 2.3, 'normal'],
  raydric: ['raydric', 'Raydric', 'shadow', 'Elunium', 94, 2.2, 'normal'],
  mysteltainn: ['mysteltainn', 'Mysteltainn', 'shadow', 'Young Twig', 98, 2.6, 'miniboss'],
  beelzebub: ['beelzebub', 'Beelzebub', 'wind', 'Broken Crown', 92, 4.0, 'miniboss'],

  // Juno, Magma, Thor, Abyss & Thanatos
  cendrawasih: ['cendrawasih', 'Cendrawasih', 'wind', 'Radiant Plume', 98, 3.6, 'normal'],
  skeggiold: ['skeggiold', 'Skeggiold', 'holy', 'Rune Fragment', 102, 3.5, 'miniboss'],
  fireImp: ['1837', 'Imp', 'fire', 'Flame Mane', 104, 2.2, 'normal'],
  banaspaty: ['banaspaty', 'Banaspaty', 'fire', 'Blazing Coal', 108, 2.0, 'normal'],
  kasa: ['1833', 'Kasa', 'fire', 'Lava Mantle', 111, 3.2, 'normal'],
  salamander: ['1831', 'Salamander', 'fire', 'Crimson Scale', 113, 2.3, 'normal'],
  ifrit: ['1832', 'Ifrit', 'fire', 'Fire Spirit Ring', 116, 3.4, 'mvp'],
  ferus: ['ferus', 'Ferus', 'fire', 'Dragon_Canine', 122, 2.5, 'normal'],
  stormKnight: ['stormknight', 'Stormy Knight', 'wind', 'Glacial Blade', 126, 2.8, 'miniboss'],
  dameSentinel: ['1700', 'Dame of Sentinel', 'neutral', 'Golden Ornament', 124, 2.4, 'normal'],
  baronessRetribution: ['1702', 'Baroness of Retribution', 'shadow', 'Black Feather', 126, 2.6, 'normal'],
  dolorThanatos: ['1707', 'Dolor of Thanatos', 'ghost', 'Fragment of Sorrow', 128, 2.2, 'normal'],
  maeroThanatos: ['1706', 'Maero of Thanatos', 'ghost', 'Fragment of Misery', 131, 2.4, 'normal'],
  desperoThanatos: ['1705', 'Despero of Thanatos', 'ghost', 'Fragment of Despair', 134, 2.5, 'normal'],
  odiumThanatos: ['thanatos_odium', 'Odium of Thanatos', 'ghost', 'Fragment of Hatred', 136, 2.5, 'normal'],

  // Rachel, Ice Dungeon & Biolabs
  siroma: ['siroma', 'Siroma', 'water', 'Ice Cubic', 102, 1.8, 'normal'],
  hatiiBabe: ['hatii_babe', 'Garm Baby', 'water', 'Frost Fang', 104, 1.9, 'normal'],
  uzhas: ['uzhas', 'Uzhas', 'water', 'Cursed Coral', 110, 3.4, 'normal'],
  iceTitan: ['icetitan', 'Ice Titan', 'water', 'Glacial Heart', 112, 2.3, 'normal'],
  aquaElemental: ['aqua_elemental', 'Aqua Elemental', 'water', 'Crystal Drop', 111, 4.0, 'normal'],
  atroce: ['atroce', 'Atroce', 'shadow', 'Bloodied Chain', 106, 2.5, 'miniboss'],
  hatii: ['hatii', 'Hatii', 'water', 'Fang of Hatii', 115, 2.6, 'miniboss'],
  succubus: ['succubus', 'Succubus', 'shadow', 'Dark Rosary', 121, 2.6, 'normal'],
  randgris: ['randgris', 'Valkyrie Randgris', 'holy', 'Valhalla Flower', 117, 3.4, 'miniboss'],
  gloomUnderNight: ['gloom', 'Gloom Under Night', 'ghost', 'Will of Red Darkness', 126, 3.5, 'mvp'],
  vanilmirth: ['vanilmirth', 'Vanilmirth', 'neutral', 'Alchemical Gel', 126, 1.9, 'normal'],
  howard: ['1636', 'Howard Alt-Eisen', 'water', 'Research Chart', 128, 2.1, 'normal'],
  cecil: ['1638', 'Cecil Damon', 'wind', 'Cursed Arrowhead', 130, 7.2, 'normal'],
  margaretha: ['1637', 'Margaretha Sorin', 'holy', 'Saintly Relic', 131, 4.2, 'normal'],
  kathryne: ['1639', 'Kathryne Keyron', 'ghost', 'Spell Scroll', 132, 5.8, 'normal'],
  seyren: ['1634', 'Seyren Windsor', 'fire', 'Crimson Emblem', 134, 2.3, 'normal'],
  naghtSieger: ['naght_sieger', 'Naght Sieger', 'ghost', 'Twin Edge Shard', 148, 3.2, 'miniboss'],
};

// The encounter registry is the authority on which species kinds are field MVPs.
// Imported lazily-ish (top of module) so the roster override below cannot
// accidentally re-classify one as an ordinary farm miniboss.
export const FIELD_MVP_KINDS = new Set(Object.values(FIELD_MVP_ENCOUNTERS).map(enc => enc.kind).filter(Boolean));
// Field MVPs are placed content even though they are not in a map's `species`
// list: a player who meets one must be able to record it, or the collector
// achievement becomes unreachable the moment an encounter ships. This is every
// registered encounter, matching OVERHAUL_MONSTERS (which declares all ten), and
// it is static: it does not depend on the runtime spawn gate.
export const FIELD_MVP_PLACED_KINDS = Object.freeze(
  [...new Set(Object.values(FIELD_MVP_ENCOUNTERS).filter(enc => enc.kind).map(enc => enc.kind))]);
const AFFINITY_FOR_ROSTER = Object.fromEntries(
  Object.values(FIELD_MVP_ENCOUNTERS).filter(enc => enc.kind).map(enc => [enc.kind, enc.element]));

export const OVERHAUL_MONSTERS = {};
export const OVERHAUL_AFFINITIES = {};
// Authored field MVP curve. This is the same shape documented and generated for
// the five imported MVP placements in scripts/build_roster.py; it lives here too
// because these five art-ready encounters are declared as extra species. An MVP
// is never `miniBoss`: it is a separate, consent-gated encounter with its own
// roaming, lifecycle and owner payout, and conflating the two is what let the
// old code hand it farm-species stats. Numbers are a documented first pass, not
// measured balance; EXP deliberately carries no role multiplier.
export function mvpCurve(level, element) {
  return {
    // x2 the original first-pass HP. Measured with the telegraphed attack live:
    // x1 killed in 30-100s (Lv 40 -> Lv 126), x2 in 70-210s, with identical
    // pressure either way (a reacting party bottoms out at 46-53% HP, a pinned one
    // at 22-34%). So HP buys fight length only; x2 is the shortest setting that is
    // still an encounter rather than a burst check. ATK is NOT scaled here --
    // raising it is what would make the fight unwinnable. See
    // docs/balance/MVP-ACTIVATION-DECISION.md.
    hp: Math.round((120 + level * 24 + level * level * 9.4) * MVP_HP_MULTIPLIER),
    atk: Math.round(12 + level * 2.6),
    def: Math.max(2, Math.round(level * 0.42)),
    exp: Math.round(10 + level * 7),
    jobExp: Math.round(7 + level * 4),
    zeny: Math.round((5 + level * 3) * 4),
    speed: level >= 70 ? 1.55 : 1.8,
    range: element === 'shadow' || element === 'wind' ? 3.6 : 2.4,
    interval: 1.8,
  };
}

// Ordinary field species and minibosses. One documented level curve, the same
// shape as the roster and MVP curves, so a species is placed by its level and
// its identity comes from element, range, attack delay and loot rather than
// bespoke HP. The roster curve is deliberately a little lower than this one:
// roster species keep their ranged/elite role, while an ordinary field monster
// is tuned around the number of hits it should take, not its own lore.
// A species that needs to sit outside the curve must add a documented override
// here rather than quietly getting a one-off number at the call site.
//
// ATK is scaled by FIELD_ATK_PRESSURE because the raw curve is a party number.
// Measured (tools/balance-research/species-tuning.mjs, 2026-12-02): at 1.0x a
// level-appropriate solo character holding the default tactics is downed in
// 80-160s on every field from Lv 40 to Lv 140, while a two-character party with
// a healer finishes 30 minutes untouched on all of them. 0.62x is the tested
// band where solo sustains a full session (Lv 40/60 survived 30 min; Lv 90/120
// 10-15 min; Lv 140 30 min) and a party stays comfortable rather than trivial.
// HP is untouched: fight length should come from durability, not from a
// one-sided damage race.
export const FIELD_ATK_PRESSURE = 0.62;

// Field MVP durability. Shared by both generators (mvpCurve below for the five
// art-ready encounters, scripts/build_roster.py for the five imported ones) so an
// MVP cannot end up with two different numbers depending on which pipeline built
// it. See docs/balance/MVP-ACTIVATION-DECISION.md for the measurement.
export const MVP_HP_MULTIPLIER = 2;

export function fieldCurve(level, kind) {
  const mini = kind === 'miniboss';
  return {
    hp: Math.round((80 + level * 13 + level * level * 0.13) * (mini ? 2.35 : 1)),
    atk: Math.round((7 + level * 1.05) * FIELD_ATK_PRESSURE * (mini ? 1.28 : 1)),
    def: Math.round(level * (mini ? 0.28 : 0.21)),
    exp: Math.round(Math.max(12, level ** 1.66) * (mini ? 2.8 : 1)),
    jobExp: Math.round(Math.max(8, level ** 1.52) * (mini ? 2.8 : 1)),
    zeny: Math.round(Math.max(7, level * 2.2) * (mini ? 2.8 : 1)),
    speed: mini ? 2.05 : 2.2,
    interval: mini ? 1.75 : 1.85,
    miniBoss: mini || undefined,
  };
}

for (const [id, [sprite, name, element, material, level, range, kind]] of Object.entries(EXTRA_SPECIES)) {
  const isMvp = kind === 'mvp';
  const isMini = kind === 'miniboss';
  const hpMult = isMini ? 2.35 : 1;
  const atkMult = isMini ? 1.28 : 1;
  const rewardMult = isMini ? 2.8 : 1;
  const mvp = isMvp ? mvpCurve(level, element) : null;
  OVERHAUL_MONSTERS[id] = {
    name,
    sprite: String(sprite),
    level,
    role: isMvp ? 'mvp' : undefined,
    miniBoss: isMini || undefined,
    material,
    range,
    ...(mvp || { ...fieldCurve(level, kind), ...(range > 4 ? { speed: 1.75 } : {}) }),
  };
  OVERHAUL_AFFINITIES[id] = element;
}

// Smooth level-curve overrides for staged ROSTER species now placed in live maps
// (keeps src/roster.json untouched while eliminating raw Renewal 70k–164k HP spikes at Lv 5–90).
const ROSTER_LEVEL_TUNING = {
  lunatic: [3, 'normal'],
  pupa: [4, 'normal'],
  familiar: [8, 'normal'],
  skeletonSoldier: [15, 'normal'],
  horn: [15, 'normal'],
  mantis: [19, 'normal'],
  savage: [19, 'normal'],
  anacondaq: [22, 'normal'],
  nineTail: [23, 'normal'],
  crab: [23, 'normal'],
  merman: [31, 'normal'],
  kapha: [37, 'normal'],
  liMeMangRyang: [44, 'normal'],
  anubis: [49, 'miniboss'],
  marionette: [53, 'normal'],
  evilDruid: [55, 'normal'],
  tirfing: [74, 'normal'],
  petit: [90, 'normal'],
  darkLord: [92, 'mvp'],
};
for (const [id, [level, kind]] of Object.entries(ROSTER_LEVEL_TUNING)) {
  // A roster species can be the same species as an art-ready field MVP (Dark
  // Lord is placed as the Glast Churchyard encounter). The roster override must
  // not demote it back to a farm miniboss with borrowed stats, so the MVP curve
  // wins wherever the encounter registry says this is an MVP kind.
  const isMvp = kind === 'mvp' || FIELD_MVP_KINDS.has(id);
  const element = OVERHAUL_AFFINITIES[id] || AFFINITY_FOR_ROSTER[id];
  const isMini = kind === 'miniboss' && !isMvp;
  const hpMult = isMini ? 2.35 : 1;
  const atkMult = isMini ? 1.28 : 1;
  const rewardMult = isMini ? 2.8 : 1;
  // `level` must be written back: the roster shipped high staged levels (Merman
  // at 124, Nine Tail at 128) whose stats were then replaced by the tuned level
  // below, so leaving the field alone produced a 593 HP monster that claimed to
  // be level 124. That mismatch also fed EXP eligibility, bounties and the
  // displayed level, not just the numbers.
  OVERHAUL_MONSTERS[id] = {
    level,
    ...(isMvp ? { ...mvpCurve(level, element), role: 'mvp' } : fieldCurve(level, kind)),
  };
}

// Named field variants reserve the original MVP identities for active encounters.
// Retired variants (a field an MVP has reclaimed) are deliberately NOT placed on
// any map, but their species stays registered: old saves may still hold living
// instances, collection records, cards and trophy counts for them.
for (const {kind, monster, element} of Object.values({...FIELD_MINIBOSS_REPLACEMENTS, ...RETIRED_FIELD_MINIBOSSES})) {
  OVERHAUL_MONSTERS[kind] = {...monster};
  OVERHAUL_AFFINITIES[kind] = element;
}

// Level-scaled real rAthena gear loot pools per tier band
const LOOT_POOLS = {
  novice: ['adventurer_s_backpack_2576', 'academy_of_badge_2751', 'cotton_shirt', 'knife'],
  early: ['jacket_2303', 'silver_guard_2146', 'sword_1101', 'brooch_2605'],
  coastal: ['wonder_nutshell_5050', 'water_dragon_coat_20728', 'mink_coat_2311', 'angelic_guard_2116'],
  desert: ['earth_pedigree_book_1596', 'safety_boots_2413', 'arm_guard_2117', 'brooch_2605'],
  tomb: ['skull_hood_5667', 'full_plate_2316', 'matyr_s_leash_2618', 'critical_ring_2616'],
  temple: ['crescent_helm_5142', 'thorny_buckler_2124', 'iron_wrist_2719', 'eden_slayer_ii_1193'],
  arcane: ['kronos_2004', 'survivor_s_rod_int_1620', 'exorcism_bible_2129', 'eden_group_foxtail_staff_ii_26100'],
  orcish: ['meteo_plate_armor_2364', 'black_leather_boots_2425', 'bone_plate_15000', 'thorny_buckler_2124'],
  clock: ['time_keeper_robe_15007', 'silversmith_bracelet_2949', 'diabolus_robe_2374'],
  glast: ['diabolus_armor_2375', 'staff_of_destruction_2000', 'valkyrja_s_shield_2115', 'shield_of_death_2177'],
  plateau: ['sylphid_manteau_2543', 'excelion_wing_20773', 'glorious_hunter_bow_1743'],
  volcano: ['meteo_plate_armor_2364', 'reissue_schmitz_helm_5757', 'brynhild_2383'],
  abyss: ['dragon_breath_2527', 'aegir_shoes_22059', 'ascendant_crown_5897', 'jormungand_2020'],
  glacial: ['tidal_shoes_2424', 'wool_scarf_2528', 'aegir_shoes_22059', 'feather_shield_460003'],
  sanctuary: ['exorcism_bible_2129', 'orleans_s_gown_2365', 'ascendant_crown_5897', 'asprika_2541'],
  biolabs: ['excelion_wing_20773', 'diabolus_robe_2374', 'reissue_schmitz_helm_5757', 'menblatt_wing_manteau_20863', 'ascendant_crown_5897'],
};

// All 81 maps across 6 regions (27 RO themes × 3 maps each).
// Every original 27 map ID is preserved so existing saves, bounties, and tests remain compatible.
export const OVERHAUL_MAPS = [
  // ======================== REGION 1: PRONTERA, IZLUDE & MT. MJOLNIR (15 MAPS) ========================
  // Theme 1: South Prontera Fields (prt_fild08 / prt_fild07 / prt_fild05)
  {
    id: 'meadow', region: 'prontera', theme: 'prontera-fields', variant: 0,
    name: 'South Prontera', roCode: 'prt_fild08', type: 'Field', levels: [1, 4], color: '#91b27d',
    note: 'Royal highway south of Prontera Gate with Poring pastures and orchard lanes.',
    subtitle: 'Prontera Gate · Poring Pasture · Fabre Orchard',
    species: ['poring', 'fabre', 'lunatic'], miniBoss: 'mastering', count: 12, loot: LOOT_POOLS.novice,
    archetype: 'prontera_royal_gate', biome: 'prontera_meadow',
  },
  {
    id: 'meadow-west', region: 'prontera', theme: 'prontera-fields', variant: 1,
    name: 'West Prontera Cloverfield', roCode: 'prt_fild07', type: 'Field', levels: [2, 5], color: '#8ab072',
    note: 'Windmill crossroads and clover meadows west of the capital.',
    subtitle: 'Clover Crossroads · Rocker Terrace · Chrysalis Dell',
    species: ['rocker', 'pupa', 'lunatic'], miniBoss: 'eclipse', count: 10, loot: LOOT_POOLS.novice,
    archetype: 'crossroads_ring', biome: 'prontera_meadow',
  },
  {
    id: 'meadow-east', region: 'prontera', theme: 'prontera-fields', variant: 2,
    name: 'Izlude Canal Causeway', roCode: 'prt_fild08e', type: 'Field', levels: [3, 6], color: '#84b589',
    note: 'Stone canal bridges linking South Prontera to satellite port Izlude.',
    subtitle: 'Izlude Stone Bridge · Canal Bend · Spore Bank',
    species: ['poporing', 'chocho', 'spore'], miniBoss: 'angeling', count: 10, loot: LOOT_POOLS.novice,
    archetype: 'twin_bridges', biome: 'prontera_meadow',
  },

  // Theme 2: Prontera Culvert (prt_sewb1 / prt_sewb2 / prt_sewb4)
  {
    id: 'prontera-culvert', region: 'prontera', theme: 'prontera-culvert', variant: 0,
    name: 'Prontera Culvert', roCode: 'prt_sewb1', type: 'Dungeon', levels: [5, 10], color: '#a99c74',
    note: 'Brick drainage walkways and iron sluice courts beneath Prontera.',
    subtitle: 'West Intake Sluice · Central Grate · East Drain',
    species: ['thiefBug', 'tarou', 'familiar'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'canal_sluice', biome: 'prontera_culvert',
  },
  {
    id: 'prontera-culvert-2f', region: 'prontera', theme: 'prontera-culvert', variant: 1,
    name: 'Culvert Floodgate 2F', roCode: 'prt_sewb2', type: 'Dungeon', levels: [8, 13], color: '#9c956d',
    note: 'Damp aqueduct cisterns patrolled by spores and sewer bats.',
    subtitle: 'Cistern Walk · Floodgate Basin · Valve Gallery',
    species: ['spore', 'poisonSpore', 'tarou'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'cistern_grid', biome: 'prontera_culvert',
  },
  {
    id: 'prontera-culvert-4f', region: 'prontera', theme: 'prontera-culvert', variant: 2,
    name: 'Culvert Deep Drain 4F', roCode: 'prt_sewb4', type: 'Dungeon', levels: [10, 15], color: '#8f8b68',
    note: 'Lower spillway vaults swarming with Cramps and Thief Bug packs.',
    subtitle: 'Lower Spillway · Valve Rotunda · Deep Sump',
    species: ['cramp', 'ambernite', 'thiefBug'], miniBoss: 'vagabondWolf', count: 10, loot: LOOT_POOLS.early,
    archetype: 'rotunda_spokes', biome: 'prontera_culvert',
  },

  // Theme 3: Hidden Temple / Labyrinth Forest (prt_maze01 / prt_maze02 / prt_maze03)
  {
    id: 'labyrinth-outer', region: 'prontera', theme: 'labyrinth-forest', variant: 0,
    name: 'Labyrinth Outer Hedge', roCode: 'prt_maze01', type: 'Dungeon', levels: [12, 18], color: '#7b9484',
    note: 'Ancient stone portals and mossy hedge corridors north of Prontera.',
    subtitle: 'Mossy Waystone · Smokie Glade · Beetle Hedge',
    species: ['smokie', 'horn', 'creamy'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'hedge_court', biome: 'labyrinth_forest',
  },
  {
    id: 'labyrinth-2f', region: 'prontera', theme: 'labyrinth-forest', variant: 1,
    name: 'Labyrinth Waystone Crossing', roCode: 'prt_maze02', type: 'Dungeon', levels: [16, 22], color: '#75878e',
    note: 'Interlocking forest bridges where Ghostring haunts the central stones.',
    subtitle: 'Waystone Plaza · Mantis Thicket · Boar Trail',
    species: ['yoyo', 'mantis', 'savage'], miniBoss: 'ghostring', count: 10, loot: LOOT_POOLS.early,
    archetype: 'crossroads_ring', biome: 'labyrinth_forest',
  },
  {
    id: 'arena', region: 'prontera', theme: 'labyrinth-forest', variant: 2,
    name: 'Labyrinth Forest', roCode: 'prt_maze03', type: 'Boss', levels: [18, 25], color: '#807e95',
    note: 'Baphomet and his horned acolytes roam the inner shrine. Watch for Dark Cross.',
    subtitle: 'Shrine Approach · Horned Sanctum · Baphomet Altar',
    species: ['baphomet', 'baphometJr', 'stemWorm'], count: 5, loot: LOOT_POOLS.arcane,
    archetype: 'ritual_sanctum', biome: 'labyrinth_forest',
  },

  // Theme 4: Byalan Undersea Tunnel (iz_dun01 / iz_dun02 / iz_dun04)
  {
    id: 'byalan-grotto', region: 'prontera', theme: 'byalan-dungeon', variant: 0,
    name: 'Byalan Tidal Cavern', roCode: 'iz_dun01', type: 'Dungeon', levels: [20, 26], color: '#86c5c8',
    note: 'Shallow coral sandbars and tide pools below Byalan Island.',
    subtitle: 'Coral Shoal · Tide Arch · Sphere Reef',
    species: ['kukre', 'crab', 'marina'], count: 9, loot: LOOT_POOLS.coastal,
    archetype: 'twin_bridges', biome: 'byalan_reef',
  },
  {
    id: 'byalan-dungeon', region: 'prontera', theme: 'byalan-dungeon', variant: 1,
    name: 'Byalan Dungeon', roCode: 'iz_dun02', type: 'Dungeon', levels: [23, 31], color: '#8dcac5',
    note: 'Luminous undersea terraces guarded by Marse and Obeaune sirens.',
    subtitle: 'Reef Terrace · Mermaid Court · Pearl Trench',
    species: ['marse', 'obeaune', 'marineSphereOrb'], count: 9, loot: LOOT_POOLS.coastal,
    archetype: 'terrace_loops', biome: 'byalan_reef',
  },
  {
    id: 'byalan-abyss', region: 'prontera', theme: 'byalan-dungeon', variant: 2,
    name: 'Byalan Undersea Temple', roCode: 'iz_dun04', type: 'Dungeon', levels: [27, 35], color: '#6eaeb8',
    note: 'Flooded colonnades where Merman lancers and Strouf patrol the trench.',
    subtitle: 'Sunken Colonnade · Merman Hall · Strouf Trench',
    species: ['merman', 'deviaceAbyss', 'phen'], miniBoss: 'strouf', count: 10, loot: LOOT_POOLS.coastal,
    archetype: 'ritual_sanctum', biome: 'byalan_reef',
  },

  // Theme 5: Mjolnir Dead Pit (mjo_dun01 / mjo_dun02 / mjo_dun03)
  {
    id: 'mjolnir-shaft', region: 'prontera', theme: 'mjolnir-dead-pit', variant: 0,
    name: 'Mjolnir Timber Adit', roCode: 'mjo_dun01', type: 'Dungeon', levels: [29, 35], color: '#bf9b73',
    note: 'Timbered upper coal shafts linking ore chutes and lantern landings.',
    subtitle: 'Timber Headframe · Bat Drift · Martin Gallery',
    species: ['martin', 'familiar', 'tarou'], count: 9, loot: LOOT_POOLS.desert,
    archetype: 'rail_ring', biome: 'mjolnir_mine',
  },
  {
    id: 'mjolnir-dead-pit', region: 'prontera', theme: 'mjolnir-dead-pit', variant: 1,
    name: 'Mjolnir Dead Pit', roCode: 'mjo_dun02', type: 'Dungeon', levels: [32, 39], color: '#c39c72',
    note: 'Mine cart trestles circling the central hoist and ore pockets.',
    subtitle: 'Ore Hoist · Rail Trestle · Miner Seam',
    // Sky Deleter carries the only ordinary Dragon Tooth source. It was authored
    // at level 40 and previously appeared only on fields whose band is far below
    // that, so the dragon emblem had no obtainable ingredient in play.
    species: ['martin', 'skeletonWorker', 'deleter'], count: 9, loot: LOOT_POOLS.desert,
    archetype: 'rotunda_spokes', biome: 'mjolnir_mine',
  },
  {
    id: 'mjolnir-foundry', region: 'prontera', theme: 'mjolnir-dead-pit', variant: 2,
    name: 'Mjolnir Deep Smelter', roCode: 'mjo_dun03', type: 'Dungeon', levels: [36, 43], color: '#b58b67',
    note: 'Abandoned deep forge chambers where RSX-0806 stalks the lower rails.',
    subtitle: 'Smelter Floor · Slag Crossing · Automaton Bay',
    species: ['skeletonWorker', 'cramp', 'arclouse'], miniBoss: 'rsx0806', count: 10, loot: LOOT_POOLS.desert,
    archetype: 'cistern_grid', biome: 'mjolnir_mine',
  },

  // ======================== REGION 2: PAYON & ALBERTA (12 MAPS) ========================
  // Theme 6: Payon Forest (pay_fild01 / pay_fild08 / pay_fild10)
  {
    id: 'forest', region: 'payon-alberta', theme: 'payon-forest', variant: 0,
    name: 'Payon Forest', roCode: 'pay_fild01', type: 'Field', levels: [4, 8], color: '#698a7b',
    note: 'Shaded pine and willow trails leading south from Payon Archer Village.',
    subtitle: 'Willow Trail · Spore Creek · Boar Clearing',
    species: ['willow', 'spore', 'savageBabe'], count: 9, loot: LOOT_POOLS.novice,
    archetype: 'crossroads_ring', biome: 'payon_forest',
  },
  {
    id: 'forest-bamboo', region: 'payon-alberta', theme: 'payon-forest', variant: 1,
    name: 'Payon Bamboo Grove', roCode: 'pay_fild08', type: 'Field', levels: [6, 11], color: '#729b7e',
    note: 'Red lacquer bridges and bamboo thickets prowled by Wild Rose.',
    subtitle: 'Lacquer Bridge · Bamboo Shrine · Elder Hollow',
    species: ['elderWillow', 'woodie', 'smokie'], miniBoss: 'wildRose', count: 10, loot: LOOT_POOLS.early,
    archetype: 'twin_bridges', biome: 'payon_forest',
  },
  {
    id: 'forest-ridge', region: 'payon-alberta', theme: 'payon-forest', variant: 2,
    name: 'Payon Tiger Foothills', roCode: 'pay_fild10', type: 'Field', levels: [9, 14], color: '#7d9870',
    note: 'Mountain shrine terraces where Eddga rules the southern ridge.',
    subtitle: 'Torii Steps · Bear Slope · Tiger Crag',
    species: ['bigfoot', 'wolf', 'dokebi'], count: 10, loot: LOOT_POOLS.early,
    archetype: 'terrace_loops', biome: 'payon_forest',
  },

  // Theme 7: Payon Cave (pay_dun00 / pay_dun02 / pay_dun04)
  {
    id: 'payon', region: 'payon-alberta', theme: 'payon-cave', variant: 0,
    name: 'Payon Cave', roCode: 'pay_dun00', type: 'Dungeon', levels: [12, 17], color: '#a49bb9',
    note: 'Stone-lantern undead halls beneath Archer Village. Bring Holy spells.',
    subtitle: 'Cave Mouth · Lantern Walk · Ossuary Bend',
    species: ['zombie', 'skeleton', 'skeletonSoldier'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'hedge_court', biome: 'payon_cave',
  },
  {
    id: 'payon-shrine', region: 'payon-alberta', theme: 'payon-cave', variant: 1,
    name: 'Payon Haunted Village 3F', roCode: 'pay_dun02', type: 'Dungeon', levels: [15, 21], color: '#ab95b8',
    note: 'Subterranean ruined shrines inhabited by Sohee spirits and Dokebi.',
    subtitle: 'Spirit Torii · Sohee Courtyard · Lantern Well',
    species: ['sohee', 'dokebi', 'skeleton'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'crossroads_ring', biome: 'payon_cave',
  },
  {
    id: 'payon-sanctum', region: 'payon-alberta', theme: 'payon-cave', variant: 2,
    name: 'Payon Fox Sanctum 5F', roCode: 'pay_dun04', type: 'Dungeon', levels: [19, 25], color: '#b894ad',
    note: 'Sacred subterranean bell pavilion guarded by Nine Tails and White Lady.',
    subtitle: 'Bell Pavilion · Nine-Tail Hall · Moon Altar',
    species: ['nineTail', 'sohee', 'dokebi'], miniBoss: 'bacsojin', count: 10, loot: LOOT_POOLS.coastal,
    archetype: 'ritual_sanctum', biome: 'payon_cave',
  },

  // Theme 8: Alberta Sunken Ship (alb2trea / treasure01 / treasure02)
  {
    id: 'sunken-quay', region: 'payon-alberta', theme: 'sunken-ship', variant: 0,
    name: 'Shipwreck Atoll', roCode: 'alb2trea', type: 'Field', levels: [17, 22], color: '#8fc0ba',
    note: 'Timber jetties and beached hull ribs outside Alberta harbor.',
    subtitle: 'Wreckage Jetty · Barnacle Sandbar · Hull Breach',
    species: ['crab', 'kukre', 'skeletonSoldier'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'twin_bridges', biome: 'sunken_ship',
  },
  {
    id: 'sunken-ship', region: 'payon-alberta', theme: 'sunken-ship', variant: 1,
    name: 'Sunken Ship Cargo Hold', roCode: 'treasure01', type: 'Dungeon', levels: [20, 26], color: '#98c0b5',
    note: 'Flooded plank gangways and cargo bays haunted by Whispers.',
    subtitle: 'Forecastle Gangway · Flooded Hold · Whisper Berth',
    species: ['wreckSkeleton', 'whisper', 'kingDramoh'], count: 9, loot: LOOT_POOLS.early,
    archetype: 'cistern_grid', biome: 'sunken_ship',
  },
  {
    id: 'sunken-captain', region: 'payon-alberta', theme: 'sunken-ship', variant: 2,
    name: 'Corsair Captain’s Quarters', roCode: 'treasure02', type: 'Dungeon', levels: [23, 29], color: '#7eaeb0',
    note: 'Stern galleon chambers where Captain Drake guards the treasure chest.',
    subtitle: 'Gun Deck · Chart Room · Captain’s Cabin',
    species: ['megalodon', 'sedora', 'whisper'], miniBoss: 'corsairSpecter', count: 10, loot: LOOT_POOLS.coastal,
    archetype: 'rotunda_spokes', biome: 'sunken_ship',
  },

  // Theme 9: Turtle Island (tur_dun01 / tur_dun02 / tur_dun03)
  {
    id: 'turtle-shore', region: 'payon-alberta', theme: 'turtle-island', variant: 0,
    name: 'Turtle Island Landing', roCode: 'tur_dun01', type: 'Field', levels: [34, 40], color: '#9bc487',
    note: 'Sunlit coastal palms, giant shell monoliths, and roaming Mobsters.',
    subtitle: 'Landing Pier · Otter Cove · Shell Headland',
    species: ['seaOtter', 'galapago', 'kapha'], miniBoss: 'mobster', count: 10, loot: LOOT_POOLS.coastal,
    archetype: 'terrace_loops', biome: 'turtle_island',
  },
  {
    id: 'turtle-island', region: 'payon-alberta', theme: 'turtle-island', variant: 1,
    name: 'Turtle Shell Cavern', roCode: 'tur_dun02', type: 'Dungeon', levels: [37, 44], color: '#97bf84',
    note: 'Moss-draped stone causeways through the island interior.',
    subtitle: 'Shell Arch · Permeter Walk · Jade Basin',
    species: ['permeter', 'seaOtter', 'crab'], count: 9, loot: LOOT_POOLS.coastal,
    archetype: 'crossroads_ring', biome: 'turtle_island',
  },
  {
    id: 'turtle-palace', region: 'payon-alberta', theme: 'turtle-island', variant: 2,
    name: 'Good Turtles Fortress', roCode: 'tur_dun03', type: 'Dungeon', levels: [41, 47], color: '#8ab47c',
    note: 'Eastern stone fortress bridges defended by ancient turtle retainers.',
    subtitle: 'Lacquer Causeway · Retainer Court · Fortress Shrine',
    species: ['liMeMangRyang', 'wootan', 'chungE'], miniBoss: 'ladyTanee', count: 10, loot: LOOT_POOLS.coastal,
    archetype: 'ritual_sanctum', biome: 'turtle_island',
  },

  // ======================== REGION 3: MORROC & SOGRAT DESERT (15 MAPS) ========================
  // Theme 10: Sograt Desert (moc_fild07 / moc_fild01 / moc_fild12)
  {
    id: 'morroc', region: 'morroc', theme: 'sograt-desert', variant: 0,
    name: 'Sograt Desert', roCode: 'moc_fild07', type: 'Field', levels: [8, 14], color: '#cba976',
    note: 'Sun-baked trade tracks lined with Saguaro cacti, Scorpions, and Peco herds.',
    subtitle: 'Caravan Post · Scorpion Flats · Peco Run',
    species: ['scorpion', 'peco', 'drops'], count: 8, loot: LOOT_POOLS.desert,
    archetype: 'crossroads_ring', biome: 'sograt_desert',
  },
  {
    id: 'morroc-mesa', region: 'morroc', theme: 'sograt-desert', variant: 1,
    name: 'Sograt Cactus Mesa', roCode: 'moc_fild01', type: 'Field', levels: [10, 16], color: '#d4ae73',
    note: 'Flowering cactus canyons and sandstone arches patrolled by Dragon Fly.',
    subtitle: 'Cactus Gulch · Sunbleached Ribcage · Mesa Overlook',
    species: ['muka', 'anacondaq', 'peco'], miniBoss: 'dragonFly', count: 10, loot: LOOT_POOLS.desert,
    archetype: 'terrace_loops', biome: 'sograt_desert',
  },
  {
    id: 'morroc-oasis', region: 'morroc', theme: 'sograt-desert', variant: 2,
    name: 'Morroc Palm Oasis', roCode: 'moc_fild11', type: 'Field', levels: [13, 18], color: '#c8b07b',
    note: 'Date-palm waterholes and sandstone ruins south of Morroc Castle.',
    subtitle: 'Date Palm Spring · Wolf Ridge · Broken Columns',
    species: ['desertWolf', 'hode', 'scorpion'], count: 10, loot: LOOT_POOLS.desert,
    archetype: 'twin_bridges', biome: 'sograt_desert',
  },

  // Theme 11: Phreeoni's Sandpit / Sograt Badlands (moc_fild16 / moc_fild18 / moc_fild17)
  {
    id: 'lair-badlands', region: 'morroc', theme: 'phreeoni-sandpit', variant: 0,
    name: 'Sograt Windscour Wastes', roCode: 'moc_fild16', type: 'Field', levels: [17, 23], color: '#cc986c',
    note: 'Shifting ochre dunes and buried obelisks stalked by Sandmen.',
    subtitle: 'Buried Obelisk · Shifting Crest · Viper Hollow',
    species: ['sandman', 'sidewinder', 'desertWolf'], count: 9, loot: LOOT_POOLS.desert,
    archetype: 'hedge_court', biome: 'sograt_rift',
  },
  {
    id: 'lair-dunes', region: 'morroc', theme: 'phreeoni-sandpit', variant: 1,
    name: 'Morroc Mirage Sinkhole', roCode: 'moc_fild18', type: 'Field', levels: [20, 27], color: '#c88d66',
    note: 'Cracked desert basin rimmed with ancient pillars and roaming Devilings.',
    subtitle: 'Mirage Rim · Grit Funnel · Pillar Ring',
    species: ['miGao', 'grandPeco', 'sandman'], miniBoss: 'deviling', count: 10, loot: LOOT_POOLS.desert,
    archetype: 'rotunda_spokes', biome: 'sograt_rift',
  },
  {
    id: 'lair', region: 'morroc', theme: 'phreeoni-sandpit', variant: 2,
    name: 'Sograt Desert · Phreeoni', roCode: 'moc_fild17', type: 'Boss', levels: [22, 30], color: '#c38667',
    note: 'Phreeoni surfaces anywhere across the sandpit alongside desert packs.',
    subtitle: 'Caravan Ruin · Sinkhole Basin · Phreeoni Crater',
    species: ['phreeoni', 'sandman', 'anacondaq'], count: 5, loot: LOOT_POOLS.tomb,
    archetype: 'ritual_sanctum', biome: 'sograt_rift',
  },

  // Theme 12: Ant Hell (anthell01 / anthell02 / anthell-hive)
  {
    id: 'ant-hell', region: 'morroc', theme: 'ant-hell', variant: 0,
    name: 'Ant Hell Upper Burrow', roCode: 'anthell01', type: 'Dungeon', levels: [28, 35], color: '#d7ae80',
    note: 'Earthen tunnel rings linking sandy brood mounds and egg chambers.',
    subtitle: 'West Mound · Worker Gallery · East Burrow',
    species: ['andre', 'thiefBug', 'familiar'], count: 9, loot: LOOT_POOLS.desert,
    archetype: 'terrace_loops', biome: 'ant_hell',
  },
  {
    id: 'ant-hell-2f', region: 'morroc', theme: 'ant-hell', variant: 1,
    name: 'Ant Hell Soldier Tunnels', roCode: 'anthell02', type: 'Dungeon', levels: [32, 39], color: '#cfa374',
    note: 'Deep clay pillars and crossroads defended by Mantis and Arclouse.',
    subtitle: 'Soldier Junction · Clay Spire · Pillbug Nest',
    species: ['arclouse', 'mantis', 'andre'], count: 9, loot: LOOT_POOLS.desert,
    archetype: 'crossroads_ring', biome: 'ant_hell',
  },
  {
    id: 'ant-hell-hive', region: 'morroc', theme: 'ant-hell', variant: 2,
    name: 'Ant Hell Royal Hive', roCode: 'anthell02b', type: 'Dungeon', levels: [35, 42], color: '#c79668',
    note: 'Crystalline royal brood chamber ruled by armored Scaraba beetles.',
    subtitle: 'Amber Broodcomb · Horned Gallery · Queen’s Vault',
    species: ['hornScaraba', 'antlerScaraba', 'arclouse'], miniBoss: 'queenScaraba', count: 10, loot: LOOT_POOLS.tomb,
    archetype: 'rotunda_spokes', biome: 'ant_hell',
  },

  // Theme 13: Morroc Pyramid (moc_pryd01 / moc_pryd03 / moc_pryd04)
  {
    id: 'pyramid-1f', region: 'morroc', theme: 'pyramid-dungeon', variant: 0,
    name: 'Pyramid Outer Maze 1F', roCode: 'moc_pryd01', type: 'Dungeon', levels: [39, 45], color: '#d4ac7b',
    note: 'Torchlit limestone corridors inside the northwest Morroc Pyramid.',
    subtitle: 'North Causeway · Obelisk Turn · Archer Alcove',
    species: ['familiar', 'skeleton', 'poporing'], count: 9, loot: LOOT_POOLS.tomb,
    archetype: 'cistern_grid', biome: 'morroc_pyramid',
  },
  {
    id: 'pyramid-dungeon', region: 'morroc', theme: 'pyramid-dungeon', variant: 1,
    name: 'Pyramid Sarcophagus 3F', roCode: 'moc_pryd03', type: 'Dungeon', levels: [42, 49], color: '#d0a575',
    note: 'Sandstone burial courts patrolled by Mummies and Isis serpents.',
    subtitle: 'Burial Forecourt · Isis Gallery · Embalming Hall',
    species: ['mummy', 'isis', 'zombie'], count: 9, loot: LOOT_POOLS.tomb,
    archetype: 'hedge_court', biome: 'morroc_pyramid',
  },
  {
    id: 'pyramid-crypt', region: 'morroc', theme: 'pyramid-dungeon', variant: 2,
    name: 'Pyramid Royal Crypt 4F', roCode: 'moc_pryd04', type: 'Dungeon', levels: [45, 52], color: '#c89a6b',
    note: 'Sunken royal antechamber guarded by Minorous bulls and Anubis.',
    subtitle: 'Golden Brazier · Bull Colonnade · Pharaoh’s Crypt',
    species: ['isis', 'minorous', 'mummy'], miniBoss: 'anubis', count: 10, loot: LOOT_POOLS.tomb,
    archetype: 'ritual_sanctum', biome: 'morroc_pyramid',
  },

  // Theme 14: Morroc Sphinx (in_sphinx2 / in_sphinx4 / in_sphinx5)
  {
    id: 'sphinx-hall', region: 'morroc', theme: 'sphinx', variant: 0,
    name: 'Sphinx Hypostyle 2F', roCode: 'in_sphinx2', type: 'Dungeon', levels: [49, 55], color: '#d6a879',
    note: 'Monumental sandstone colonnades west of Morroc.',
    subtitle: 'Sphinx Forecourt · Jackal Aisle · Sand Crypt',
    species: ['mummy', 'whisper', 'sidewinder'], count: 9, loot: LOOT_POOLS.temple,
    archetype: 'cistern_grid', biome: 'morroc_sphinx',
  },
  {
    id: 'sphinx', region: 'morroc', theme: 'sphinx', variant: 1,
    name: 'Sphinx Temple 4F', roCode: 'in_sphinx4', type: 'Dungeon', levels: [53, 60], color: '#d3a272',
    note: 'Brazier-lit sanctuary halls held by Pasana zealots and Minorous.',
    subtitle: 'Sun Obelisk · Pasana Cloister · Bull Nave',
    species: ['pasana', 'minorous', 'isis'], count: 9, loot: LOOT_POOLS.temple,
    archetype: 'crossroads_ring', biome: 'morroc_sphinx',
  },
  {
    id: 'sphinx-sanctum', region: 'morroc', theme: 'sphinx', variant: 2,
    name: 'Sphinx Inner Sanctum 5F', roCode: 'in_sphinx5', type: 'Dungeon', levels: [56, 63], color: '#ca9668',
    note: 'Deepest ceremonial chamber ruled by Anubis judges and Medusa.',
    subtitle: 'Scale of Judgment · Anubis Vault · Inner Sphinx',
    species: ['anubis', 'pasana', 'minorous'], miniBoss: 'medusa', count: 10, loot: LOOT_POOLS.temple,
    archetype: 'ritual_sanctum', biome: 'morroc_sphinx',
  },

  // ======================== REGION 4: GEFFEN & AL DE BARAN (15 MAPS) ========================
  // Theme 15: Geffen Dungeon (gef_dun00 / gef_dun01 / gef_dun02)
  {
    id: 'geffen-cellar', region: 'geffen-aldebaran', theme: 'geffen-dungeon', variant: 0,
    name: 'Geffen Tower Cellar 1F', roCode: 'gef_dun00', type: 'Dungeon', levels: [42, 48], color: '#b4a2c4',
    note: 'Arcane spiral foundations beneath the central Geffen Magic Tower.',
    subtitle: 'Tower Stairwell · Rune Circle · Spore Vault',
    species: ['marionette', 'familiar', 'poporing'], count: 9, loot: LOOT_POOLS.arcane,
    archetype: 'rotunda_spokes', biome: 'geffen_dungeon',
  },
  {
    id: 'geffen-dungeon', region: 'geffen-aldebaran', theme: 'geffen-dungeon', variant: 1,
    name: 'Geffen Necropolis 2F', roCode: 'gef_dun01', type: 'Dungeon', levels: [46, 53], color: '#b79cbe',
    note: 'Cursed catacombs where Ghouls and Whispers circle rune monoliths.',
    subtitle: 'Rune Monolith · Ghoul Gallery · Phantom Crypt',
    species: ['ghoul', 'whisper', 'zombie'], count: 9, loot: LOOT_POOLS.arcane,
    archetype: 'hedge_court', biome: 'geffen_dungeon',
  },
  {
    id: 'geffen-nightmare', region: 'geffen-aldebaran', theme: 'geffen-dungeon', variant: 2,
    name: 'Geffenia Rift 3F', roCode: 'gef_dun02', type: 'Dungeon', levels: [50, 56], color: '#a88eb8',
    note: 'Violet abyssal ruins haunted by Marionettes, Deviruchi, and Dark Illusion.',
    subtitle: 'Puppet Parlor · Demon Arch · Illusion Altar',
    species: ['marionette', 'deviruchi', 'evilDruid'], miniBoss: 'darkIllusion', count: 10, loot: LOOT_POOLS.arcane,
    archetype: 'ritual_sanctum', biome: 'geffen_dungeon',
  },

  // Theme 16: Orc Village (gef_fild03 / gef_fild10 / gef_fild14)
  {
    id: 'orc-outpost', region: 'geffen-aldebaran', theme: 'orc-village', variant: 0,
    name: 'East Orc Palisade', roCode: 'gef_fild03', type: 'Field', levels: [54, 60], color: '#9bb379',
    note: 'Timber watchtowers and wolf trails approaching the Orc valley.',
    subtitle: 'Skull Watchgate · Wolf Run · Palisade Road',
    species: ['orcWarrior', 'orcArcher', 'zenorc'], count: 9, loot: LOOT_POOLS.orcish,
    archetype: 'twin_bridges', biome: 'orc_village',
  },
  {
    id: 'orc-village', region: 'geffen-aldebaran', theme: 'orc-village', variant: 1,
    name: 'Orc Village Kraal', roCode: 'gef_fild10', type: 'Field', levels: [57, 64], color: '#98af73',
    note: 'Longhouse compounds with melee warriors and elevated bowmen.',
    subtitle: 'Chieftain Longhouse · War Drum Plaza · Archer Berm',
    species: ['orcWarrior', 'orcArcher', 'zenorc'], count: 9, loot: LOOT_POOLS.orcish,
    archetype: 'crossroads_ring', biome: 'orc_village',
  },
  {
    id: 'orc-stronghold', region: 'geffen-aldebaran', theme: 'orc-village', variant: 2,
    name: 'West Orc Stronghold', roCode: 'gef_fild14', type: 'Field', levels: [60, 67], color: '#8ea46b',
    note: 'Fortified war-camp where Doppelganger tests seasoned parties.',
    subtitle: 'War Banner Gate · Totem Ring · Stronghold Keep',
    species: ['orcArcher', 'orcWarrior', 'mantis'], miniBoss: 'doppelganger', count: 10, loot: LOOT_POOLS.orcish,
    archetype: 'terrace_loops', biome: 'orc_village',
  },

  // Theme 17: Orc Dungeon (orcsdun01 / orcsdun02 / orcsdun-depths)
  {
    id: 'orc-crypt', region: 'geffen-aldebaran', theme: 'orc-dungeon', variant: 0,
    name: 'Orc Bone Tunnel 1F', roCode: 'orcsdun01', type: 'Dungeon', levels: [64, 70], color: '#a8a48c',
    note: 'Shallow subterranean warrens beneath the Orc Village longhouses.',
    subtitle: 'Bone Archway · Undead Pit · Torch Passage',
    species: ['ghoul', 'skeletonSoldier', 'familiar'], count: 9, loot: LOOT_POOLS.orcish,
    archetype: 'rail_ring', biome: 'orc_dungeon',
  },
  {
    id: 'orc-dungeon', region: 'geffen-aldebaran', theme: 'orc-dungeon', variant: 1,
    name: 'Orc Brazier Cavern 2F', roCode: 'orcsdun02', type: 'Dungeon', levels: [67, 74], color: '#a3a087',
    note: 'Dense Zenorc packs and Orc Archer crossfire around subterranean braziers.',
    subtitle: 'Brazier Crossing · Zenorc Den · Archer Ledge',
    species: ['zenorc', 'orcArcher', 'arclouse'], count: 9, loot: LOOT_POOLS.orcish,
    archetype: 'cistern_grid', biome: 'orc_dungeon',
  },
  {
    id: 'orc-altar', region: 'geffen-aldebaran', theme: 'orc-dungeon', variant: 2,
    name: 'Orc Warlord’s Forge', roCode: 'orcsdun02b', type: 'Dungeon', levels: [70, 76], color: '#9c967e',
    note: 'Subterranean war-forge echoing with iron anvils and cursed blades.',
    subtitle: 'Anvil Pit · Totem Bridge · Warlord Sanctum',
    species: ['zenorc', 'tirfing', 'orcArcher'], miniBoss: 'rsx0806', count: 10, loot: LOOT_POOLS.orcish,
    archetype: 'rotunda_spokes', biome: 'orc_dungeon',
  },

  // Theme 18: Al De Baran Clock Tower (c_tower1 / c_tower3 / alde_dun04)
  {
    id: 'clock-belfry', region: 'geffen-aldebaran', theme: 'clock-tower', variant: 0,
    name: 'Clock Tower 1F Foyer', roCode: 'c_tower1', type: 'Dungeon', levels: [73, 79], color: '#c8ab80',
    note: 'Grand pendulum atrium at the heart of canal-city Al De Baran.',
    subtitle: 'Pendulum Hall · Escapement Balcony · Chime Gallery',
    species: ['mystCase', 'clock', 'marionette'], count: 9, loot: LOOT_POOLS.clock,
    archetype: 'crossroads_ring', biome: 'clock_tower',
  },
  {
    id: 'clock-tower', region: 'geffen-aldebaran', theme: 'clock-tower', variant: 1,
    name: 'Clock Tower 3F Gearworks', roCode: 'c_tower3', type: 'Dungeon', levels: [76, 83], color: '#c3a579',
    note: 'Interlocking brass gear bridges patrolled by Clocks and Tirfing blades.',
    subtitle: 'Mainspring Wheel · Brass Catwalk · Cog Chamber',
    species: ['clock', 'arclouse', 'tirfing'], count: 9, loot: LOOT_POOLS.clock,
    archetype: 'rotunda_spokes', biome: 'clock_tower',
  },
  {
    id: 'clock-basement', region: 'geffen-aldebaran', theme: 'clock-tower', variant: 2,
    name: 'Clock Tower Basement 4F', roCode: 'alde_dun04', type: 'Dungeon', levels: [80, 86], color: '#b7986f',
    note: 'Sealed chronometer vault ruled by Time Holder.',
    subtitle: 'Chronometer Seal · Arclouse Duct · Time Holder Vault',
    species: ['clock', 'tirfing', 'mystCase'], miniBoss: 'timeHolder', count: 10, loot: LOOT_POOLS.clock,
    archetype: 'ritual_sanctum', biome: 'clock_tower',
  },

  // Theme 19: Glast Heim (gl_prison / gl_chyard / gl_knt02)
  {
    id: 'glast-prison', region: 'geffen-aldebaran', theme: 'glast-heim', variant: 0,
    name: 'Glast Heim Underprison', roCode: 'gl_prison', type: 'Dungeon', levels: [84, 91], color: '#969ba8',
    note: 'Iron-barred cellblocks beneath the fallen capital of Schwartzvald’s border.',
    subtitle: 'Iron Cellblock · Rybio Ward · Torture Yard',
    species: ['rybio', 'phendark', 'draugr'], miniBoss: 'beelzebub', count: 10, loot: LOOT_POOLS.glast,
    archetype: 'cistern_grid', biome: 'glast_heim',
  },
  {
    id: 'glast-churchyard', region: 'geffen-aldebaran', theme: 'glast-heim', variant: 1,
    name: 'Glast Heim Churchyard', roCode: 'gl_chyard', type: 'Dungeon', levels: [88, 95], color: '#9197a6',
    note: 'Moonlit gothic abbey graveyards where Dark Lord summons meteor fire.',
    subtitle: 'Abbey Graveyard · Broken Rose Window · Dark Ossuary',
    species: ['evilDruid', 'wraith', 'draugr'], miniBoss: 'churchyardWraith', count: 10, loot: LOOT_POOLS.glast,
    archetype: 'hedge_court', biome: 'glast_heim',
  },
  {
    id: 'glast-heim', region: 'geffen-aldebaran', theme: 'glast-heim', variant: 2,
    name: 'Glast Heim Chivalry 2F', roCode: 'gl_knt02', type: 'Dungeon', levels: [91, 98], color: '#9aa0ad',
    note: 'Ruined knightly halls patrolled by Abysmal Knights, Raydrics, and Mysteltainn.',
    subtitle: 'Grand Armory · Chivalry Nave · Cursed Throne',
    species: ['abysmalKnight', 'khalitzburg', 'raydric'], miniBoss: 'mysteltainn', count: 10, loot: LOOT_POOLS.glast,
    archetype: 'ritual_sanctum', biome: 'glast_heim',
  },

  // ======================== REGION 5: JUNO & HUGEL (12 MAPS) ========================
  // Theme 20: Juno & El Mes Plateau (yuno_fild03 / yuno_fild06 / hu_fild04)
  {
    id: 'juno-gorge', region: 'juno-hugel', theme: 'juno-field', variant: 0,
    name: 'El Mes Sky Gorge', roCode: 'yuno_fild03', type: 'Field', levels: [88, 94], color: '#9cb992',
    note: 'Suspension bridges linking the floating Sage capital’s wind-carved cliffs.',
    subtitle: 'Sage Observatory · Sky Bridge · Petite Bluff',
    species: ['petit', 'stemWorm', 'harpy'], count: 9, loot: LOOT_POOLS.plateau,
    archetype: 'twin_bridges', biome: 'juno_plateau',
  },
  {
    id: 'juno-field', region: 'juno-hugel', theme: 'juno-field', variant: 1,
    name: 'Kiel Highland Plateau', roCode: 'yuno_fild06', type: 'Field', levels: [91, 98], color: '#a0bc91',
    note: 'Windswept highland pastures hunted by Harpy flocks and Stem Worms.',
    subtitle: 'Windmill Mesa · Harpy Crag · Highland Road',
    species: ['harpy', 'stemWorm', 'cendrawasih'], count: 9, loot: LOOT_POOLS.plateau,
    archetype: 'crossroads_ring', biome: 'juno_plateau',
  },
  {
    id: 'hugel-woods', region: 'juno-hugel', theme: 'juno-field', variant: 2,
    name: 'Odin Shrine Approach', roCode: 'hu_fild04', type: 'Field', levels: [95, 102], color: '#95b89a',
    note: 'Coastal shrine causeway between Hugel and Odin’s island temple.',
    subtitle: 'Rune Causeway · Breeze Meadow · Valkyrie Watch',
    species: ['harpy', 'cendrawasih', 'bloodyKnight'], miniBoss: 'skeggiold', count: 10, loot: LOOT_POOLS.plateau,
    archetype: 'terrace_loops', biome: 'juno_plateau',
  },

  // Theme 21: Magma Dungeon & Thor Volcano (mag_dun01 / mag_dun02 / thor_v03)
  {
    id: 'magma-dungeon', region: 'juno-hugel', theme: 'magma-dungeon', variant: 0,
    name: 'Nogg Road 1F', roCode: 'mag_dun01', type: 'Dungeon', levels: [99, 106], color: '#db9073',
    note: 'Basalt causeways spanning molten fissures beneath Mount Mjolnir’s north.',
    subtitle: 'Basalt Arch · Magmaring Pool · Golem Ledge',
    species: ['lavaGolem', 'magmaring', 'fireImp'], count: 9, loot: LOOT_POOLS.volcano,
    archetype: 'twin_bridges', biome: 'magma_volcano',
  },
  {
    id: 'magma-2f', region: 'juno-hugel', theme: 'magma-dungeon', variant: 1,
    name: 'Nogg Caldera 2F', roCode: 'mag_dun02', type: 'Dungeon', levels: [104, 111], color: '#d88367',
    note: 'Blazing obsidian rings patrolled by Sky Deleters and Banaspaty.',
    subtitle: 'Obsidian Ring · Flame Vent · Caldera Spire',
    species: ['banaspaty', 'magmaring', 'lavaGolem'], count: 9, loot: LOOT_POOLS.volcano,
    archetype: 'rotunda_spokes', biome: 'magma_volcano',
  },
  {
    id: 'thor-volcano', region: 'juno-hugel', theme: 'magma-dungeon', variant: 2,
    name: 'Thor Volcano Core 3F', roCode: 'thor_v03', type: 'Dungeon', levels: [108, 115], color: '#cf745c',
    note: 'Veins military magma core where Kasa, Salamanders, and Ifrit reign.',
    subtitle: 'Magma Conduit · Salamander Crucible · Ifrit Throne',
    species: ['salamander', 'kasa', 'fireImp'], miniBoss: 'volcanoSalamander', count: 10, loot: LOOT_POOLS.volcano,
    archetype: 'ritual_sanctum', biome: 'magma_volcano',
  },

  // Theme 22: Hugel Abyss Lake (hu_fild05 / abyss_02 / abyss_03)
  {
    id: 'abyss-shore', region: 'juno-hugel', theme: 'abyss-lake', variant: 0,
    name: 'Abyss Dragon Isle', roCode: 'hu_fild05', type: 'Field', levels: [112, 119], color: '#91bfb4',
    note: 'Crater-lake island ringed by dragon bones and sealed stone columns.',
    subtitle: 'Crater Causeway · Dragon Ribcage · Sealed Column',
    species: ['petit', 'ferus', 'stalacticGolem'], count: 9, loot: LOOT_POOLS.abyss,
    archetype: 'twin_bridges', biome: 'abyss_lake',
  },
  {
    id: 'abyss-lake', region: 'juno-hugel', theme: 'abyss-lake', variant: 1,
    name: 'Abyss Cavern 2F', roCode: 'abyss_02', type: 'Dungeon', levels: [116, 124], color: '#98c3b2',
    note: 'Subterranean dragon roosts with wide flank ledges for coordinated parties.',
    subtitle: 'Gold Wyrm Ledge · Crystal Roost · Golem Vault',
    species: ['acidus', 'ferus', 'stalacticGolem'], count: 9, loot: LOOT_POOLS.abyss,
    archetype: 'terrace_loops', biome: 'abyss_lake',
  },
  {
    id: 'abyss-sanctum', region: 'juno-hugel', theme: 'abyss-lake', variant: 2,
    name: 'Abyss Dragon Hoard 3F', roCode: 'abyss_03', type: 'Dungeon', levels: [120, 128], color: '#84b7a8',
    note: 'Ancient treasury at the heart of Abyss Lake guarded by elder wyrms.',
    subtitle: 'Wyrm Treasury · Scalespire Bridge · Hoard Altar',
    species: ['acidus', 'ferus', 'stalacticGolem'], miniBoss: 'stormKnight', count: 10, loot: LOOT_POOLS.abyss,
    archetype: 'ritual_sanctum', biome: 'abyss_lake',
  },

  // Theme 23: Thanatos Tower (tha_t04 / tha_t08 / tha_t12)
  {
    id: 'thanatos-gallery', region: 'juno-hugel', theme: 'thanatos-tower', variant: 0,
    name: 'Thanatos Lower Gallery', roCode: 'tha_t04', type: 'Dungeon', levels: [122, 130], color: '#b09cc4',
    note: 'Wind-torn marble skybridges partway up the ancient devil-slayer tower.',
    subtitle: 'Sentinel colonnade · Rune Seal · Wind Balcony',
    species: ['dameSentinel', 'baronessRetribution', 'dolorThanatos'], count: 9, loot: LOOT_POOLS.abyss,
    archetype: 'cistern_grid', biome: 'thanatos_tower',
  },
  {
    id: 'thanatos-choir', region: 'juno-hugel', theme: 'thanatos-tower', variant: 1,
    name: 'Thanatos Angelic Spire', roCode: 'tha_t08', type: 'Dungeon', levels: [126, 135], color: '#b498c8',
    note: 'Celestial upper rotunda guarded by sorrowful fragments and sentinel angels.',
    subtitle: 'Choir Rotunda · Sorrow Spiral · Sky Obelisk',
    species: ['maeroThanatos', 'desperoThanatos', 'baronessRetribution'], count: 9, loot: LOOT_POOLS.abyss,
    archetype: 'rotunda_spokes', biome: 'thanatos_tower',
  },
  {
    id: 'thanatos-tower', region: 'juno-hugel', theme: 'thanatos-tower', variant: 2,
    name: 'Thanatos Summit', roCode: 'tha_t12', type: 'Boss', levels: [129, 139], color: '#b59ac7',
    note: 'Memory of Thanatos and his fragments manifest across the rooftop seal.',
    subtitle: 'Broken Seal · Phantom Ring · Summit Dais',
    species: ['thanatos', 'odiumThanatos', 'desperoThanatos'], count: 5, loot: LOOT_POOLS.abyss,
    archetype: 'ritual_sanctum', biome: 'thanatos_tower',
  },

  // ======================== REGION 6: RACHEL & LIGHTHALZEN (12 MAPS) ========================
  // Theme 24: Rachel Ice Cave (ra_fild01 / ice_dun02 / ice_dun03)
  {
    id: 'audhumbla-tundra', region: 'rachel-lighthalzen', theme: 'ice-dungeon', variant: 0,
    name: 'Audhumbla Glacial Steppe', roCode: 'ra_fild01', type: 'Field', levels: [99, 106], color: '#9ec7db',
    note: ' windswept northern steppe outside Ice Cave prowled by frost wolves and Atroce.',
    subtitle: 'Glacial Ridge · Wolf Drift · Ice Cavern Mouth',
    species: ['siroma', 'hatiiBabe', 'snowier'], miniBoss: 'atroce', count: 10, loot: LOOT_POOLS.glacial,
    archetype: 'crossroads_ring', biome: 'ice_dungeon',
  },
  {
    id: 'ice-dungeon', region: 'rachel-lighthalzen', theme: 'ice-dungeon', variant: 1,
    name: 'Rachel Ice Cave 2F', roCode: 'ice_dun02', type: 'Dungeon', levels: [103, 111], color: '#98c6da',
    note: 'Translucent glacier bridges and crystal grottoes held by Snowiers.',
    subtitle: 'Crystal Span · Siroma Pocket · Rime Gallery',
    species: ['snowier', 'siroma', 'stalacticGolem'], count: 9, loot: LOOT_POOLS.glacial,
    archetype: 'twin_bridges', biome: 'ice_dungeon',
  },
  {
    id: 'ice-sanctum', region: 'rachel-lighthalzen', theme: 'ice-dungeon', variant: 2,
    name: 'Ice Titan’s Pillar 3F', roCode: 'ice_dun03', type: 'Dungeon', levels: [107, 114], color: '#86bad4',
    note: 'Frozen subterranean pillar ring guarded by Ice Titans and Hatii.',
    subtitle: 'Frozen Monolith · Titan Ring · Permafrost Core',
    species: ['iceTitan', 'uzhas', 'aquaElemental'], miniBoss: 'hatii', count: 10, loot: LOOT_POOLS.glacial,
    archetype: 'rotunda_spokes', biome: 'ice_dungeon',
  },

  // Theme 25: Rachel Sanctuary (ra_san01 / ra_san03 / ra_san05)
  {
    id: 'rachel-nave', region: 'rachel-lighthalzen', theme: 'rachel-sanctuary', variant: 0,
    name: 'Freya’s Outer Nave', roCode: 'ra_san01', type: 'Dungeon', levels: [108, 116], color: '#d7ab98',
    note: 'Crimson-carpeted marble halls beneath the Grand Temple of Cheshrumnir.',
    subtitle: 'Grand Portico · Zealot Aisle · Font Crossing',
    species: ['vanberk', 'dameSentinel', 'aquaElemental'], miniBoss: 'randgris', count: 10, loot: LOOT_POOLS.sanctuary,
    archetype: 'cistern_grid', biome: 'rachel_sanctuary',
  },
  {
    id: 'rachel-sanctuary', region: 'rachel-lighthalzen', theme: 'rachel-sanctuary', variant: 1,
    name: 'Rachel Sanctuary Cloister', roCode: 'ra_san03', type: 'Dungeon', levels: [113, 122], color: '#d4a591',
    note: 'Mirrored water courts and sanctuary wings patrolled by temple zealots.',
    subtitle: 'Reflecting Pool · West Cloister · East Reliquary',
    species: ['vanberk', 'wraith', 'baronessRetribution'], count: 9, loot: LOOT_POOLS.sanctuary,
    archetype: 'twin_bridges', biome: 'rachel_sanctuary',
  },
  {
    id: 'rachel-inner', region: 'rachel-lighthalzen', theme: 'rachel-sanctuary', variant: 2,
    name: 'Sanctuary Inner Chancel', roCode: 'ra_san05', type: 'Dungeon', levels: [118, 126], color: '#cc9788',
    note: 'Sealed lower altar where Gloom Under Night lurks in red darkness.',
    subtitle: 'Sealed Font · Crimson Chancel · Gloom Altar',
    species: ['succubus', 'vanberk', 'dameSentinel'], miniBoss: 'chancelSentinel', count: 10, loot: LOOT_POOLS.sanctuary,
    archetype: 'ritual_sanctum', biome: 'rachel_sanctuary',
  },

  // Theme 26: Lighthalzen Biolabs Research Wings (lhz_dun01 / lhz_dun02 / lhz_dun02e)
  {
    id: 'biolabs-1f', region: 'rachel-lighthalzen', theme: 'biolabs-2f', variant: 0,
    name: 'Somatology Intake 1F', roCode: 'lhz_dun01', type: 'Dungeon', levels: [122, 131], color: '#9eb8b4',
    note: 'Rekenber Corporation’s subterranean pipework and specimen intake.',
    subtitle: 'Security Airlock · Specimen Vat · Conduit Walk',
    species: ['egni', 'vanilmirth', 'seyren'], count: 9, loot: LOOT_POOLS.biolabs,
    archetype: 'canal_sluice', biome: 'biolabs_wing',
  },
  {
    id: 'biolabs-2f', region: 'rachel-lighthalzen', theme: 'biolabs-2f', variant: 1,
    name: 'Biolabs Specimen Wing 2F', roCode: 'lhz_dun02', type: 'Dungeon', levels: [127, 137], color: '#a3b9b2',
    note: 'Stasis-pod corridors patrolled by fallen first- and second-class clones.',
    subtitle: 'Stasis Bay · Clone Corridor · Reactor Junction',
    species: ['egni', 'eremes', 'howard'], count: 9, loot: LOOT_POOLS.biolabs,
    archetype: 'cistern_grid', biome: 'biolabs_wing',
  },
  {
    id: 'biolabs-arcane', region: 'rachel-lighthalzen', theme: 'biolabs-2f', variant: 2,
    name: 'Biolabs Arcane Sector 2F', roCode: 'lhz_dun02e', type: 'Dungeon', levels: [132, 142], color: '#9ab0bd',
    note: 'Ranged sniper and caster research chambers requiring tight line-of-sight.',
    subtitle: 'Arcane Pod Array · Sniper Catwalk · Bio-Vault',
    species: ['kathryne', 'margaretha', 'cecil'], count: 9, loot: LOOT_POOLS.biolabs,
    archetype: 'rotunda_spokes', biome: 'biolabs_wing',
  },

  // Theme 27: Biolabs 3F Containment Core (lhz_dun03n / lhz_dun03s / biolabs-3f)
  {
    id: 'biolabs-vanguard', region: 'rachel-lighthalzen', theme: 'biolabs-3f', variant: 0,
    name: 'Biolabs 3F · Vanguard Hall', roCode: 'lhz_dun03n', type: 'Dungeon', levels: [136, 144], color: '#ba9cb2',
    note: 'Transcendent melee & support test chambers preceding the core.',
    subtitle: 'Vanguard Airlock · Forge Chamber · Chapel Vat',
    species: ['seyren', 'howard', 'margaretha'], count: 9, loot: LOOT_POOLS.biolabs,
    archetype: 'crossroads_ring', biome: 'biolabs_core',
  },
  {
    id: 'biolabs-crucible', region: 'rachel-lighthalzen', theme: 'biolabs-3f', variant: 1,
    name: 'Biolabs 3F · Crucible Ring', roCode: 'lhz_dun03s', type: 'Dungeon', levels: [140, 148], color: '#be95af',
    note: 'High-lethality transcendent ring guarded by Naght Sieger.',
    subtitle: 'Spell Crucible · Ballistics Gallery · Twin-Edge Dais',
    species: ['kathryne', 'cecil', 'seyren'], miniBoss: 'naghtSieger', count: 10, loot: LOOT_POOLS.biolabs,
    archetype: 'terrace_loops', biome: 'biolabs_core',
  },
  {
    id: 'biolabs-3f', region: 'rachel-lighthalzen', theme: 'biolabs-3f', variant: 2,
    name: 'Biolabs 3F', roCode: 'lhz_dun03', type: 'Boss', levels: [142, 150], color: '#c198af',
    note: 'Commander Eremes Guile and transcendent clones roam the containment core.',
    subtitle: 'Core Conduit · Stasis Ring · Containment Dais',
    species: ['eremesMvp', 'seyren', 'kathryne'], count: 5, loot: LOOT_POOLS.biolabs,
    archetype: 'ritual_sanctum', biome: 'biolabs_core',
  },
];

export const OVERHAUL_MAP_BY_ID = Object.fromEntries(OVERHAUL_MAPS.map(m => [m.id, m]));
