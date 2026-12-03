# Staged monster roster — map-author handoff

Rebuilt from the interrupted-session transcript, not a byte-for-byte recovery.
**Do not build or enable maps as part of this roster task.** The atlas has 27
destinations, six currently playable. This roster supplies 42 additional monsters
and cards, with at least two candidate species for each of the other 21 entries.
Pets and their existing egg/hatch/equip/merge systems are retained unchanged.

## Source of truth and limits

Edit the specs and candidate assignments in `scripts/build_roster.py`, then run
`python3 scripts/build_roster.py`. Do not hand-edit `src/roster.json` or the table
between the generated markers below. `npm run assets:verify` checks both outputs.
Stats, card bonuses and chances are **provisional Ragna Tactics tuning**, not
rAthena/official RO values. EXP uses a level curve, not boss-multiplied HP. Gear
pools use only existing basic catalog items, with set pieces excluded and required
levels capped at 80 (also no higher than the monster's level, except low-level
fallback stock). Each kill awards the monster's material, Base/Job EXP and Zeny.
A per-monster card roll and additional basic-gear roll are wired into the sim.
Existing live monsters' drop RNG is not changed by merely adding this roster.

Native monster atlases are copied byte-for-byte from the owner's Prontera-Grind
repository at the commit in `public/assets/provenance.json`. Sprite filenames use
the source texture's actual PNG/WebP extension. IDs and sound sets are evidence,
not a guarantee of species identity: verify every working name against the art.
No replacement monster art was generated, recolored, or flattened.

**Candidate coverage is not an approved canonical spawn plan.** The source subset
has no appropriate native laboratory humans, clockwork enemies or Thanatos boss.
Fallback candidates are explicitly marked in the coverage table. They must be
approved or replaced with correctly sourced native art before those maps ship.
Low-level candidates are not scaled to a late-game map just to fill a row.
All 42 card definitions have their own genuine 300×400 RO illustration and a
24×24 inventory card icon, imported through `scripts/import_card_art.py` with
explicit mappings in `scripts/roster-card-sources.json`. These images are pinned
to Data.grf commit `880119b4aeec95a814d62e98c7673a728eeee8bf` with SHA-256
provenance. Card bonuses remain custom prototype tuning, not official effects.
All unplaced cards stay hidden from normal card books and socket menus.

## After a map is built: insert the staged content

1. Confirm the map's stable atlas ID, intended level band and native monster
   identity. Replace flagged habitat/art fallbacks; tune level, stats and drops
   in the generator rather than generated JSON. Check that the card mapping
   matches the approved native monster identity; reimport art if identity changes.
2. Add simulation map rules in `MAPS` only after the separate map-author work is
   ready. Set `monster`, `zones[].kind`, and/or `alternateMonster` on that map.
   The shared `PLACED_MONSTERS` list derives from these exact fields; do not keep
   a second hard-coded list in the spawner, sprite loader or UI.
3. Never place an entry with missing or incorrectly identified native card art.
   Keep the roster integration test's art gate passing when enabling it. Candidate
   `destinations` are documentation only and never spawn anything by themselves.
4. Startup loads only placed monster textures. If supporting maps activated at
   runtime later, call `sprites.loadMonster(spriteId)` before rendering that map.
   Merely selecting an unplayable atlas row must not fetch its monster textures.
5. Exercise native sprite animation/feet, combat, affinity, material/EXP/Zeny,
   own gear pool/card chance, save round-trip, offline parity, and bestiary/card
   visibility. Boss tuning does not implement a boss AI/telegraph: author that
   separately. Do not reuse Baphomet/Phreeoni hard-coded victory hooks.
6. Run check, tests, assets:verify, build, smoke and browser tests. Inspect desktop
   and phone screenshots. Update this guide and HANDOFF with the maps now live.

The nine currently placed species remain the only normal spawns. Unplaced
monsters do not appear in the bestiary/card book, do not count against the complete
bestiary achievement, and their textures do not load at startup. Their files are
included in the static build for later map integration; shipping bytes and startup
requests are different costs.

<!-- roster:start -->
| ID / working name | Sprite | Lv / role | HP / ATK / DEF | Base / Job EXP | Zeny | Material | Card / prototype bonus | Card % / gear % | Basic gear pool |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `hornet` · Hornet | 1004 | 7 / field | 259 / 26 / 2 | 59 / 35 | 26 | Bee Sting | Hornet Card · +1 ATK · +1 DEF | 2% / 8% | gungnir_1413, guard_2101, sunglasses_2201, cotton_shirt_2301, sandals_2401, hood_2501 |
| `pupa` · Pupa | 1008 | 5 / field | 175 / 20 / 1 | 45 / 27 | 20 | Chrysalis | Pupa Card · +1 ATK · +1 DEF | 2% / 8% | gungnir_1413, guard_2101, sunglasses_2201, cotton_shirt_2301, sandals_2401, hood_2501 |
| `obeaune` · Obeaune | 1044 | 25 / field | 1735 / 80 / 8 | 185 / 107 | 80 | Mermaid Heart | Obeaune Card · +1 ATK · +1 DEF | 2% / 8% | angel_s_reincarnation_2420, belt_2627, fortune_sword_1223, silver_guard_2146, puente_robe_15012, angelic_cardigan_2521 |
| `deviace` · Deviace | 1108 | 31 / elite | 5030 / 98 / 10 | 454 / 262 | 196 | Deviace Scale | Deviace Card · +2 ATK · +1 DEF | 2% / 8% | buster_1357, mink_coat_2311, safety_boots_2413, shinobi_sash_2654, wonder_nutshell_5050, water_dragon_coat_20728 |
| `familiar` · Familiar | 1005 | 32 / field | 2659 / 101 / 10 | 234 / 135 | 101 | Bat Tooth | Familiar Card · +2 ATK · +1 DEF | 2% / 8% | buster_1357, mink_coat_2311, safety_boots_2413, shinobi_sash_2654, wonder_nutshell_5050, water_dragon_coat_20728 |
| `stalacticGolem` · Stalactic Golem | 1278 | 40 / elite | 7910 / 125 / 13 | 580 / 334 | 250 | Stone Heart | Stalactic Golem Card · +2 ATK · +1 DEF | 2% / 8% | full_plate_2316, safety_ring_2615, noble_cross_16029, aegir_shoes_22059, wonder_nutshell_5050, water_dragon_coat_20728 |
| `skeletonSoldier` · Skeleton | 1076 | 20 / field | 1195 / 65 / 6 | 150 / 87 | 65 | Old Hilt | Skeleton Card · +1 ATK · +1 DEF | 2% / 8% | dragonfly_sitting_foxtail_staff_1685, angelic_guard_2116, angelic_cardigan_2521, ring_2601, spore_hat_5029, red_eco_friendly_shoes_22077 |
| `whisper` · Whisper | 1179 | 26 / field | 1855 / 83 / 8 | 192 / 111 | 83 | Fabric | Whisper Card · +1 ATK · +1 DEF | 2% / 8% | eden_group_foxtail_i_1699, angel_s_reincarnation_2420, belt_2627, silver_guard_2146, puente_robe_15012, angelic_cardigan_2521 |
| `crab` · Crab | 1073 | 35 / field | 3115 / 110 / 11 | 255 / 147 | 110 | Crab Shell | Crab Card · +2 ATK · +1 DEF | 2% / 8% | celebrant_s_mitten_2617, buster_1357, mink_coat_2311, safety_boots_2413, wonder_nutshell_5050, water_dragon_coat_20728 |
| `seaOtter` · Sea Otter | 1323 | 43 / field | 4507 / 134 / 14 | 311 / 179 | 134 | Otter Fur | Sea Otter Card · +2 ATK · +1 DEF | 2% / 8% | full_plate_2316, safety_ring_2615, noble_cross_16029, aegir_shoes_22059, wonder_nutshell_5050, water_dragon_coat_20728 |
| `horn` · Horn | 1128 | 30 / field | 2375 / 95 / 10 | 220 / 127 | 95 | Horn Shell | Horn Card · +2 ATK · +1 DEF | 2% / 8% | buster_1357, mink_coat_2311, safety_boots_2413, shinobi_sash_2654, wonder_nutshell_5050, water_dragon_coat_20728 |
| `mantis` · Mantis | 1139 | 38 / field | 3607 / 119 / 12 | 276 / 159 | 119 | Mantis Scythe | Mantis Card · +2 ATK · +1 DEF | 2% / 8% | celebrant_s_mitten_2617, buster_1357, mink_coat_2311, safety_boots_2413, wonder_nutshell_5050, water_dragon_coat_20728 |
| `mummy` · Mummy | 1041 | 41 / field | 4135 / 128 / 13 | 297 / 171 | 128 | Rotten Bandage | Mummy Card · +2 ATK · +1 DEF | 2% / 8% | full_plate_2316, safety_ring_2615, noble_cross_16029, aegir_shoes_22059, wonder_nutshell_5050, water_dragon_coat_20728 |
| `isis` · Isis | 1029 | 48 / elite | 11014 / 149 / 16 | 692 / 398 | 298 | Shining Scale | Isis Card · +3 ATK · +1 DEF | 2% / 8% | balmung_1161, dragon_breath_2527, half_megingjard_2856, half_brynhild_15023, aegir_shoes_22059, wonder_nutshell_5050 |
| `minorous` · Minorous | 1149 | 53 / elite | 13214 / 164 / 17 | 762 / 438 | 328 | Nose Ring | Minorous Card · +3 ATK · +2 DEF | 2% / 8% | giant_axe_1387, advanced_arm_guard_2119, spiky_band_2258, ninja_suit_2337, eye_of_dullahan_2614, dragon_breath_2527 |
| `anubis` · Anubis | 1098 | 61 / elite | 17150 / 188 / 20 | 874 / 502 | 376 | Anubis Wrapping | Anubis Card · +4 ATK · +2 DEF | 2% / 8% | mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949, 2012_rwc_winners_helmet_18828, orleans_s_server_2123 |
| `marionette` · Marionette | 1143 | 44 / field | 4699 / 137 / 14 | 318 / 183 | 137 | Puppet String | Marionette Card · +2 ATK · +1 DEF | 2% / 8% | full_plate_2316, safety_ring_2615, noble_cross_16029, aegir_shoes_22059, wonder_nutshell_5050, water_dragon_coat_20728 |
| `evilDruid` · Evil Druid | 1117 | 53 / elite | 13214 / 164 / 17 | 762 / 438 | 328 | Torn Robe | Evil Druid Card · +3 ATK · +2 DEF | 2% / 8% | giant_axe_1387, advanced_arm_guard_2119, spiky_band_2258, ninja_suit_2337, eye_of_dullahan_2614, dragon_breath_2527 |
| `orcWarrior` · Orc Warrior | 1023 | 55 / field | 7075 / 170 / 18 | 395 / 227 | 170 | Orcish Voucher | Orc Warrior Card · +3 ATK · +2 DEF | 2% / 8% | orleans_s_server_2123, meteo_plate_armor_2364, goibne_s_greaves_2419, goibne_s_spaulders_2520, goibne_s_helm_5128, giant_axe_1387 |
| `orcArcher` · Orc Archer | 1189 | 64 / ranged | 9379 / 197 / 21 | 458 / 263 | 197 | Orcish Bow String | Orc Archer Card · +4 ATK · +2 DEF | 2% / 8% | mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949, 2012_rwc_winners_helmet_18828, orleans_s_server_2123 |
| `zenorc` · Zenorc | 1177 | 66 / field | 9935 / 203 / 22 | 472 / 271 | 203 | Zenorc Fang | Zenorc Card · +4 ATK · +2 DEF | 2% / 8% | valkyrja_s_shield_2115, mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949, 2012_rwc_winners_helmet_18828 |
| `ghoul` · Ghoul | 1036 | 74 / field | 12319 / 227 / 24 | 528 / 303 | 227 | Ghoul Nail | Ghoul Card · +4 ATK · +2 DEF | 2% / 8% | bone_helm_5017, valkyrja_s_shield_2115, mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `tirfing` · Ogretooth (Tirfing) | 1204 | 76 / elite | 25910 / 233 / 25 | 1084 / 622 | 466 | Cursed Sword Fragment | Ogretooth Card · +5 ATK · +3 DEF | 2% / 8% | bone_helm_5017, valkyrja_s_shield_2115, mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `wraith` · Wraith | 1192 | 84 / field | 15659 / 257 / 28 | 598 / 343 | 257 | Tattered Shroud | Wraith Card · +5 ATK · +3 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `abysmalKnight` · Abysmal Knight | 1219 | 89 / elite | 34958 / 272 / 29 | 1266 / 726 | 544 | Reins | Abysmal Knight Card · +5 ATK · +3 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `darkLord` · Dark Lord | 1272 | 97 / boss | 164792 / 296 / 32 | 2756 / 1580 | 2368 | Dark Crown Fragment | Dark Lord Card · +6 ATK · +3 DEF | 10% / 25% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `lunatic` · Lunatic | 1063 | 5 / field | 175 / 20 / 1 | 45 / 27 | 20 | Soft Fur | Lunatic Card · +1 ATK · +1 DEF | 2% / 8% | gungnir_1413, guard_2101, sunglasses_2201, cotton_shirt_2301, sandals_2401, hood_2501 |
| `chocho` · Chonchon | 1011 | 8 / field | 307 / 29 / 2 | 66 / 39 | 29 | Chocho Acorn | Chonchon Card · +1 ATK · +1 DEF | 2% / 8% | gungnir_1413, guard_2101, sunglasses_2201, cotton_shirt_2301, sandals_2401, hood_2501 |
| `eddga` · Eddga | 1115 | 105 / boss | 191800 / 320 / 35 | 2980 / 1708 | 2560 | Tiger Footskin | Eddga Card · +7 ATK · +4 DEF | 10% / 25% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `pasana` · Pasana | 1154 | 101 / field | 22255 / 308 / 33 | 717 / 411 | 308 | Torn Desert Cloth | Pasana Card · +6 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `petit` · Petit | 1155 | 116 / field | 29035 / 353 / 38 | 822 / 471 | 353 | Dragon Scale | Earth Petite Card · +7 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `merman` · Merman | 1264 | 124 / ranged | 33019 / 377 / 41 | 878 / 503 | 377 | Merman Spear Fragment | Merman Card · +8 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `nineTail` · Nine Tail | 1180 | 128 / elite | 70214 / 389 / 42 | 1812 / 1038 | 778 | Nine Tail Fur | Nine Tail Card · +8 ATK · +5 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `wolf` · Wolf | 1013 | 12 / field | 539 / 41 / 4 | 94 / 55 | 41 | Wolf Claw | Wolf Card · +1 ATK · +1 DEF | 2% / 8% | enriched_foxtail_staff_1683, temporal_boots_2499, recovery_ring_2936, sedora_hat_18727, ring_of_calamity_28523, guard_2101 |
| `snowier` · Snowier | 1775 | 104 / field | 23539 / 317 / 34 | 738 / 423 | 317 | Ice Heart | Snowier Card · +6 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `marineSphere` · Marine Sphere | 1142 | 110 / field | 26215 / 335 / 36 | 780 / 447 | 335 | Marine Sphere Shell | Marine Sphere Card · +7 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `kapha` · Kapha | 1406 | 112 / field | 27139 / 341 / 37 | 794 / 455 | 341 | Kapha Shell | Kapha Card · +7 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `liMeMangRyang` · Jing Guai (Li Me Mang Ryang) | 1517 | 122 / elite | 63998 / 371 / 40 | 1728 / 990 | 742 | Spirit Token | Jing Guai Card · +8 ATK · +4 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `metaller` · Metaller | 1052 | 25 / field | 1735 / 80 / 8 | 185 / 107 | 80 | Grasshopper Leg | Metaller Card · +1 ATK · +1 DEF | 2% / 8% | angel_s_reincarnation_2420, belt_2627, fortune_sword_1223, silver_guard_2146, puente_robe_15012, angelic_cardigan_2521 |
| `anacondaq` · Anacondaq | 1030 | 32 / field | 2659 / 101 / 10 | 234 / 135 | 101 | Venom Fang | Anacondaq Card · +2 ATK · +1 DEF | 2% / 8% | buster_1357, mink_coat_2311, safety_boots_2413, shinobi_sash_2654, wonder_nutshell_5050, water_dragon_coat_20728 |
| `savage` · Savage | 1166 | 36 / field | 3275 / 113 / 12 | 262 / 151 | 113 | Mane | Savage Card · +2 ATK · +1 DEF | 2% / 8% | celebrant_s_mitten_2617, buster_1357, mink_coat_2311, safety_boots_2413, wonder_nutshell_5050, water_dragon_coat_20728 |
| `stapo` · Stapo | 1836 | 91 / field | 18235 / 278 / 30 | 647 / 371 | 278 | Stapo Pebble | Stapo Card · +6 ATK · +3 DEF | 2% / 8% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `goldenThiefBugBoss` · Golden Thief Bug | golden_thief_bug | 40 / mvp | 32240 / 116 / 17 | 290 / 167 | 500 | Gold Cobweb | Golden Thief Bug Card · +2 ATK · +1 DEF | 10% / 25% | full_plate_2316, safety_ring_2615, noble_cross_16029, aegir_shoes_22059, wonder_nutshell_5050, water_dragon_coat_20728 |
| `osirisBoss` · Osiris | osiris | 62 / mvp | 75483 / 173 / 26 | 444 / 255 | 764 | Osiris Doll | Osiris Card · +4 ATK · +2 DEF | 10% / 25% | mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949, 2012_rwc_winners_helmet_18828, orleans_s_server_2123 |
| `pharaohBoss` · Pharaoh | pharaoh | 78 / mvp | 118363 / 215 / 33 | 556 / 319 | 956 | Sacred Sphinx Mark | Pharaoh Card · +5 ATK · +3 DEF | 10% / 25% | bone_helm_5017, valkyrja_s_shield_2115, mysterious_foxtail_staff_1690, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `orcLordBoss` · Orc Lord | orc_lord | 86 / mvp | 143413 / 236 / 36 | 612 / 351 | 1052 | Orc Lord Fang | Orc Lord Card · +5 ATK · +3 DEF | 10% / 25% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |
| `detaleBoss` · Detardeurus | detale | 118 / mvp | 267675 / 319 / 50 | 836 / 479 | 1436 | Ice Scale Fragment | Detardeurus Card · +7 ATK · +4 DEF | 10% / 25% | staff_of_destruction_2000, bone_helm_5017, valkyrja_s_shield_2115, glittering_jacket_2319, vital_tree_shoes_2450, silversmith_bracelet_2949 |

## Candidate coverage (not live placement)

| Atlas destination | Candidates | Review |
| --- | --- | --- |
| `prontera-culvert` | hornet, pupa, lunatic, chocho | Fallback art / habitat: replace or approve before placement |
| `byalan-dungeon` | obeaune, deviace, marineSphere | Check levels and identity before placement |
| `mjolnir-dead-pit` | familiar, stalacticGolem | Check levels and identity before placement |
| `sunken-ship` | skeletonSoldier, whisper | Check levels and identity before placement |
| `turtle-island` | crab, seaOtter, kapha | Check levels and identity before placement |
| `ant-hell` | horn, mantis | Fallback art / habitat: replace or approve before placement |
| `pyramid-dungeon` | mummy, isis | Check levels and identity before placement |
| `sphinx` | minorous, anubis, pasana | Check levels and identity before placement |
| `geffen-dungeon` | marionette, evilDruid | Check levels and identity before placement |
| `orc-village` | orcWarrior, orcArcher, wolf | Check levels and identity before placement |
| `orc-dungeon` | zenorc, ghoul | Check levels and identity before placement |
| `clock-tower` | tirfing, wraith | Fallback art / habitat: replace or approve before placement |
| `glast-heim` | abysmalKnight, darkLord | Check levels and identity before placement |
| `juno-field` | stapo, savage, metaller, anacondaq | Check levels and identity before placement |
| `magma-dungeon` | eddga, pasana | Check levels and identity before placement |
| `abyss-lake` | petit, merman | Fallback art / habitat: replace or approve before placement |
| `thanatos-tower` | abysmalKnight, wraith, nineTail | Fallback art / habitat: replace or approve before placement |
| `ice-dungeon` | snowier, marineSphere | Check levels and identity before placement |
| `rachel-sanctuary` | evilDruid, liMeMangRyang | Fallback art / habitat: replace or approve before placement |
| `biolabs-2f` | marionette, orcArcher | Fallback art / habitat: replace or approve before placement |
| `biolabs-3f` | darkLord, abysmalKnight | Fallback art / habitat: replace or approve before placement |
<!-- roster:end -->
