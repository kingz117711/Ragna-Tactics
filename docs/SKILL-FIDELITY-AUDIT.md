# Skill fidelity audit — preliminary
See [the full cap reference](SKILL-CAP-REFERENCE.md) for the later 421-ID cross-check, including passive skills outside the range registry. The original inventory below is historical.

This is an inventory, **not a completed mechanics review**. Tactics has 421 authored skills across 57 skill-owning jobs. Ragnarok Online, iRO Renewal, and Ragnarok Origin differ by patch and server; never assume every skill has ten ranks. For this first comparison the pinned rAthena Renewal database already used by `src/skill-ranges.json` was used as an index, not as proof of identical mechanics.

Reference: [rAthena skill database at pinned commit](https://github.com/rathena/rathena/blob/6b917c1808cc93c65f27f47079b2c58a11df7c6c/db/re/skill_db.yml), SHA-256 `e7d6748fc042f2c569083865774f91934ce2fcf8ec3bf201ff18e942e5bc0fdb`. RO IDs below come from Tactics' existing range mapping, which sometimes intentionally maps differently named skills for range only. A row was compared **only when the normalized displayed names match exactly**; identical names alone are not proof of identity. Remaining matches, version differences, prerequisites, effects, cooldowns, targets, and rank migration need individual review.

Summary: 125 exact-name rows have matching maxima; 55 exact-name rows differ; 61 mapped rows have different names and need manual identity review; 180 have no usable mapping. No rank maximum was changed by this inventory: reducing one can invalidate existing saves and builds. Review save migration and skill-point accounting before changing maxima.

## Per-job coverage

`Same` means name and maximum match, **not** that the effect or identity is verified. `Name differs` includes possible renamed skills and approximate range-only mappings. `Unmapped` includes Tactics-specific skills.

| Job | Same | Rank differs | Name differs | Unmapped |
|---|---:|---:|---:|---:|
| acolyte | 0 | 1 | 0 | 6 |
| alchemist | 0 | 1 | 1 | 5 |
| archBishop | 3 | 1 | 0 | 6 |
| archer | 2 | 0 | 2 | 3 |
| assassin | 2 | 1 | 0 | 3 |
| assassinCross | 2 | 1 | 1 | 3 |
| bard | 0 | 0 | 2 | 3 |
| blacksmith | 0 | 1 | 1 | 4 |
| champion | 2 | 2 | 0 | 4 |
| clown | 0 | 1 | 1 | 4 |
| creator | 1 | 0 | 2 | 2 |
| crusader | 1 | 1 | 1 | 3 |
| dancer | 0 | 0 | 2 | 3 |
| genetic | 6 | 1 | 0 | 3 |
| guillotineCross | 6 | 0 | 1 | 3 |
| gunslinger | 5 | 2 | 0 | 2 |
| gypsy | 1 | 1 | 1 | 0 |
| highPriest | 0 | 0 | 1 | 5 |
| highWizard | 0 | 2 | 1 | 3 |
| hunter | 4 | 2 | 0 | 3 |
| kagerou | 1 | 2 | 3 | 3 |
| knight | 4 | 0 | 0 | 4 |
| lordKnight | 0 | 1 | 2 | 5 |
| mage | 8 | 0 | 1 | 2 |
| mechanic | 8 | 0 | 1 | 3 |
| merchant | 1 | 1 | 0 | 4 |
| minstrel | 5 | 1 | 0 | 3 |
| monk | 1 | 0 | 3 | 2 |
| ninja | 3 | 1 | 3 | 3 |
| novice | 0 | 0 | 0 | 2 |
| oboro | 0 | 0 | 1 | 0 |
| paladin | 0 | 1 | 3 | 4 |
| priest | 2 | 0 | 0 | 8 |
| professor | 0 | 0 | 2 | 4 |
| ranger | 4 | 3 | 0 | 4 |
| rebellion | 3 | 3 | 0 | 2 |
| rogue | 1 | 0 | 4 | 3 |
| royalGuard | 5 | 2 | 0 | 4 |
| runeKnight | 5 | 0 | 1 | 2 |
| sage | 0 | 2 | 1 | 4 |
| shadowChaser | 1 | 3 | 2 | 1 |
| sniper | 0 | 2 | 1 | 3 |
| sorcerer | 6 | 2 | 0 | 2 |
| soulLinker | 2 | 1 | 0 | 5 |
| soulReaper | 4 | 2 | 0 | 3 |
| stalker | 1 | 0 | 2 | 2 |
| starEmperor | 2 | 1 | 3 | 5 |
| starGladiator | 0 | 0 | 3 | 3 |
| superNovice | 2 | 0 | 2 | 2 |
| sura | 5 | 2 | 1 | 1 |
| swordsman | 3 | 0 | 0 | 3 |
| taekwon | 1 | 3 | 1 | 1 |
| thief | 1 | 1 | 1 | 4 |
| wanderer | 0 | 0 | 1 | 3 |
| warlock | 5 | 3 | 1 | 4 |
| whitesmith | 1 | 0 | 1 | 3 |
| wizard | 5 | 0 | 0 | 1 |

## Exact-name rank differences for individual review

| Job | Tactics ID | Name | Tactics max | rAthena max | Reference ID |
|---|---|---|---:|---:|---|
| acolyte | `holy_light` | Holy Light | 10 | 1 | `AL_HOLYLIGHT` |
| alchemist | `acid_terror` | Acid Terror | 10 | 5 | `AM_ACIDTERROR` |
| archBishop | `ab_oratio` | Oratio | 7 | 10 | `AB_ORATIO` |
| assassin | `grimtooth` | Grimtooth | 10 | 5 | `AS_GRIMTOOTH` |
| assassinCross | `ac_venom_splasher` | Venom Splasher | 8 | 10 | `AS_SPLASHER` |
| blacksmith | `hammer_fall` | Hammer Fall | 10 | 5 | `BS_HAMMERFALL` |
| champion | `glacier_fist` | Glacier Fist | 10 | 5 | `CH_TIGERFIST` |
| champion | `raging_palm_strike` | Raging Palm Strike | 10 | 5 | `CH_PALMSTRIKE` |
| clown | `tarot_card` | Tarot Card of Fate | 10 | 5 | `CG_TAROTCARD` |
| crusader | `smite` | Smite | 10 | 5 | `CR_SHIELDCHARGE` |
| genetic | `gen_blood_sucker` | Blood Sucker | 10 | 5 | `GN_BLOOD_SUCKER` |
| gunslinger | `gun_fullbuster` | Full Buster | 5 | 10 | `GS_FULLBUSTER` |
| gunslinger | `gun_tracking` | Tracking | 5 | 10 | `GS_TRACKING` |
| gypsy | `gypsy_tarot` | Tarot Card of Fate | 10 | 5 | `CG_TAROTCARD` |
| highWizard | `napalm_vulcan` | Napalm Vulcan | 10 | 5 | `HW_NAPALMVULCAN` |
| highWizard | `hw_stave_crasher` | Stave Crasher | 10 | 1 | `HW_MAGICCRASHER` |
| hunter | `arrow_repel` | Arrow Repel | 5 | 1 | `AC_CHARGEARROW` |
| hunter | `blitz_beat` | Blitz Beat | 10 | 5 | `HT_BLITZBEAT` |
| kagerou | `ko_kunai_explosion` | Kunai Explosion | 10 | 5 | `KO_BAKURETSU` |
| kagerou | `ko_kunai_splash` | Kunai Splash | 10 | 5 | `KO_HAPPOKUNAI` |
| lordKnight | `spiral_pierce` | Spiral Pierce | 10 | 5 | `LK_SPIRALPIERCE` |
| merchant | `cart_revolution` | Cart Revolution | 10 | 1 | `MC_CARTREVOLUTION` |
| minstrel | `deep_sleep_lullaby` | Deep Sleep Lullaby | 10 | 5 | `WM_LULLABY_DEEPSLEEP` |
| ninja | `ninja_kunai` | Throw Kunai | 10 | 5 | `NJ_KUNAI` |
| paladin | `martyrs_reckoning` | Martyr’s Reckoning | 10 | 5 | `PA_SACRIFICE` |
| ranger | `arrow_storm` | Arrow Storm | 5 | 10 | `RA_ARROWSTORM` |
| ranger | `ranger_detonator` | Detonator | 7 | 1 | `RA_DETONATOR` |
| ranger | `ranger_warg_dash` | Warg Dash | 7 | 1 | `RA_WUGDASH` |
| rebellion | `rl_anti_material_blast` | Anti-Material Blast | 10 | 5 | `RL_AM_BLAST` |
| rebellion | `rl_crimson_marker` | Crimson Marker | 5 | 1 | `RL_C_MARKER` |
| rebellion | `rl_mass_spiral` | Mass Spiral | 10 | 5 | `RL_MASS_SPIRAL` |
| royalGuard | `rg_pinpoint_attack` | Pinpoint Attack | 8 | 5 | `LG_PINPOINTATTACK` |
| royalGuard | `shield_spell` | Shield Spell | 5 | 3 | `LG_SHIELDSPELL` |
| sage | `dispell` | Dispell | 10 | 5 | `SA_DISPELL` |
| sage | `spell_breaker` | Spell Breaker | 10 | 5 | `SA_SPELLBREAKER` |
| shadowChaser | `sc_chaos_panic` | Chaos Panic | 10 | 3 | `SC_CHAOSPANIC` |
| shadowChaser | `feint_bomb` | Feint Bomb | 8 | 10 | `SC_FEINTBOMB` |
| shadowChaser | `manhole` | Manhole | 8 | 3 | `SC_MANHOLE` |
| sniper | `falcon_assault` | Falcon Assault | 10 | 5 | `SN_FALCONASSAULT` |
| sniper | `focused_arrow_strike` | Focused Arrow Strike | 10 | 5 | `SN_SHARPSHOOTING` |
| sorcerer | `so_earth_grave` | Earth Grave | 10 | 5 | `SO_EARTHGRAVE` |
| sorcerer | `psychic_wave` | Psychic Wave | 10 | 5 | `SO_PSYCHIC_WAVE` |
| soulLinker | `sl_eske` | Eske | 10 | 3 | `SL_SKE` |
| soulReaper | `sre_esha` | Esha | 10 | 5 | `SP_SHA` |
| soulReaper | `sre_soul_curse` | Soul Curse | 10 | 5 | `SP_SOULCURSE` |
| starEmperor | `se_full_moon_kick` | Full Moon Kick | 7 | 10 | `SJ_FULLMOONKICK` |
| sura | `sr_earth_shaker` | Earth Shaker | 8 | 5 | `SR_EARTHSHAKER` |
| sura | `gate_of_hell` | Gate of Hell | 7 | 10 | `SR_GATEOFHELL` |
| taekwon | `tk_flying` | Flying Kick | 9 | 7 | `TK_JUMPKICK` |
| taekwon | `tk_roundhouse` | Roundhouse Kick | 10 | 7 | `TK_TURNKICK` |
| taekwon | `tk_tornado` | Tornado Kick | 10 | 7 | `TK_STORMKICK` |
| thief | `sand_attack` | Sand Attack | 10 | 1 | `TF_SPRINKLESAND` |
| warlock | `chain_lightning` | Chain Lightning | 10 | 5 | `WL_CHAINLIGHTNING` |
| warlock | `comet` | Comet | 10 | 5 | `WL_COMET` |
| warlock | `wl_soul_expansion` | Soul Expansion | 10 | 5 | `WL_SOULEXPANSION` |

## GX combo: verified reference and intentional adaptations

- [iRO Wiki: Rolling Cutter](https://irowiki.org/wiki/Rolling_Cutter): maximum 5, katar, 5 SP, 0.2 s after-cast delay; each spin builds a counter, with a 10-second duration.
- [iRO Wiki: Cross Ripper Slasher](https://irowiki.org/wiki/Cross_Ripper_Slasher): maximum 5, requires a counter and katar; 20–36 SP; recent iRO does not consume counters.
- [RateMyServer Renewal](https://ratemyserver.net/index.php?page=skill_db&skid=2036) notes a 10-counter maximum. Different historical/mobile versions can have different timings and consumption.
- Tactics uses its own hit, damage, movement and combat scaling; this patch keeps its existing damage multipliers rather than claiming RO-identical damage. Only landed spins currently build counters, and automatic skills still follow configured fixed priority: put Rolling Cutter first to build/spam or Ripper first to use it as soon as one counter is present. Automatically building to ten and then switching while preserving user priority is **not implemented**. Area scaling, empty/missed spins, all displacement paths and other-class combos need more review.

## Skills requiring identity mapping or custom-design review

A range mapping is not proof that two skills have the same mechanics. A dash indicates no usable mapping in the pinned database.

| Job | Tactics ID | Tactics name | Range reference / description |
|---|---|---|---|
| acolyte | `angelus` | Angelus | — |
| acolyte | `aqua_benedicta` | Aqua Benedicta | — |
| acolyte | `blessing` | Blessing | — |
| acolyte | `cure` | Cure | — |
| acolyte | `divine_protection` | Divine Protection | — |
| acolyte | `heal` | Heal | — |
| alchemist | `al_acid_craft` | Corrosive Formula | — |
| alchemist | `demonstration` | Demonstration | `AM_DEMONSTRATION` / Bomb |
| alchemist | `learning_potion` | Learning Potion | — |
| alchemist | `potion_pitcher` | Potion Pitcher | — |
| alchemist | `al_potion_craft` | Restorative Formula | — |
| alchemist | `summon_flora` | Summon Flora | — |
| archBishop | `basilica` | Basilica | — |
| archBishop | `coluceo_heal` | Coluceo Heal | — |
| archBishop | `duple_light` | Duple Light | — |
| archBishop | `highness_heal` | Highness Heal | — |
| archBishop | `praefatio` | Praefatio | — |
| archBishop | `ab_renovatio` | Renovatio | — |
| archer | `charge_arrow` | Charge Arrow | `AC_CHARGEARROW` / Arrow Repel |
| archer | `improve_concentration` | Improve Concentration | — |
| archer | `owls_eye` | Owl's Eye | — |
| archer | `ac_owl` | Sharp Shooting | `SN_SHARPSHOOTING` / Focused Arrow Strike |
| archer | `vultures_eye` | Vulture's Eye | — |
| assassin | `cloaking` | Cloaking | — |
| assassin | `enchant_poison` | Enchant Poison | — |
| assassin | `katar_mastery` | Katar Mastery | — |
| assassinCross | `ac_dagger_technique` | Dagger Technique | — |
| assassinCross | `edp` | Enchant Deadly Poison | — |
| assassinCross | `ac_katar_technique` | Katar Technique | — |
| assassinCross | `ac_venom_edge` | Venom Edge | `AS_VENOMDUST` / Venom Dust |
| bard | `apple_of_idun` | Apple of Idun | — |
| bard | `arrow_vulcan` | Arrow Vulcan | `CG_ARROWVULCAN` / Vulcan Arrow |
| bard | `dissonance` | Dissonance | `BA_DISSONANCE` / Unchained Serenade |
| bard | `musical_lesson` | Musical Lesson | — |
| bard | `song_of_bravery` | Song of Bravery | — |
| blacksmith | `adrenaline_rush` | Adrenaline Rush | — |
| blacksmith | `power_thrust` | Power Thrust | — |
| blacksmith | `smith_hammer` | Smith Hammer | `BS_HAMMERFALL` / Hammer Fall |
| blacksmith | `weapon_perfection` | Weapon Perfection | — |
| blacksmith | `weaponry_research` | Weaponry Research | — |
| champion | `champion_asura_mastery` | Asura Mastery | — |
| champion | `fury` | Fury | — |
| champion | `champion_steel_body` | Steel Body | — |
| champion | `champion_zen` | Zen | — |
| clown | `clown_arrow` | Arrow Vulcan | `CG_ARROWVULCAN` / Vulcan Arrow |
| clown | `performer_encore` | Encore | — |
| clown | `magic_strings` | Magic Strings | — |
| clown | `marionette_control` | Marionette Control | — |
| clown | `performer_breath_control` | Performance Discipline | — |
| creator | `corrosive_flask` | Corrosive Flask | `GN_FIRE_EXPANSION_ACID` / Fire Expansion Acid |
| creator | `cultivate_plant` | Cultivate Plant | `CR_CULTIVATION` / Plant Cultivation |
| creator | `full_chemical_protection` | Full Chemical Protection | — |
| creator | `slim_potion_pitcher` | Slim Potion Pitcher | — |
| crusader | `divine_protection_crusader` | Divine Protection | — |
| crusader | `faith` | Faith | — |
| crusader | `heal_crusader` | Heal | — |
| crusader | `shield_charge` | Shield Charge | `CR_SHIELDCHARGE` / Smite |
| dancer | `dance_lesson` | Dance Lesson | — |
| dancer | `dance_of_vigour` | Dance of Vigour | — |
| dancer | `focus_deadly` | Focus Deadly | — |
| dancer | `slinging_arrow` | Slinging Arrow | `BA_MUSICALSTRIKE` / Melody Strike |
| dancer | `ugly_dance` | Ugly Dance | `DC_UGLYDANCE` / Hip Shaker |
| genetic | `cart_boost` | Cart Boost | — |
| genetic | `cart_remodeling` | Cart Remodeling | — |
| genetic | `special_pharmacy` | Special Pharmacy | — |
| guillotineCross | `gc_hallucination_walk` | Hallucination Walk | — |
| guillotineCross | `gx_poisoning_weapon` | Poisoning Weapon | — |
| guillotineCross | `gx_poison_smoke` | Poisonous Smoke | `GC_POISONSMOKE` / Poison Smoke |
| guillotineCross | `gx_weapon_blocking` | Weapon Blocking | — |
| gunslinger | `gun_chain_action` | Chain Action | — |
| gunslinger | `gun_coin` | Coin Flip | — |
| gypsy | `gypsy_arrow_vulcan` | Arrow Vulcan | `CG_ARROWVULCAN` / Vulcan Arrow |
| highPriest | `assumptio` | Assumptio | — |
| highPriest | `hp_benediction` | Benediction | — |
| highPriest | `high_sanctuary` | High Sanctuary | — |
| highPriest | `hp_holy_judgement` | Holy Judgement | `AB_JUDEX` / Judex |
| highPriest | `meditatio` | Meditatio | — |
| highPriest | `hp_mercy` | Vow of Mercy | — |
| highWizard | `amplify_magic_power` | Amplify Magic Power | — |
| highWizard | `hw_gravity_field` | Gravity Field | `HW_GRAVITATION` / Gravitation Field |
| highWizard | `mystical_amplification` | Mystical Amplification | — |
| highWizard | `hw_stormcraft` | Stormcraft | — |
| hunter | `beast_bane` | Beast Bane | — |
| hunter | `falconry_mastery` | Falconry Mastery | — |
| hunter | `steel_crow` | Steel Crow | — |
| kagerou | `ninja_ice` | Frost Weave | `NJ_HYOUSENSOU` / Spear of Ice |
| kagerou | `ko_spell_form` | Moonlit Seal | — |
| kagerou | `kagerou_shuriken` | Shadow Shuriken | `KO_HAPPOKUNAI` / Kunai Splash |
| kagerou | `ko_shadow_snare` | Shadow Snare | `KO_IZAYOI` / 16th Night |
| kagerou | `ninja_sixteenth_night` | Sixteenth Night | — |
| kagerou | `ko_throwing_form` | Twin Throwing Form | — |
| knight | `counter_attack` | Counter Attack | — |
| knight | `riding` | Peco Peco Riding | — |
| knight | `spear_mastery` | Spear Mastery | — |
| knight | `two_hand_quicken` | Two-Hand Quicken | — |
| lordKnight | `berserk` | Berserk | — |
| lordKnight | `concentration_knight` | Concentration | — |
| lordKnight | `head_crush` | Head Crush | `LK_HEADCRUSH` / Traumatic Blow |
| lordKnight | `lk_iron_guard` | Iron Guard | — |
| lordKnight | `joint_beat` | Joint Beat | `LK_JOINTBEAT` / Vital Strike |
| lordKnight | `parry` | Parry | — |
| lordKnight | `lk_spear_form` | Spiral Form | — |
| mage | `increase_sp_recovery` | Increase SP Recovery | — |
| mage | `sight` | Sight | — |
| mage | `stone_spike` | Stone Spike | `WZ_EARTHSPIKE` / Earth Spike |
| mechanic | `axe_mastery` | Axe Mastery | — |
| mechanic | `mado_gear` | Mado Gear | `NC_MADOLICENCE` / Mado License |
| mechanic | `mado_license` | Madogear License | — |
| mechanic | `mado_repair` | Repair | — |
| merchant | `mc_loud` | Crazy Uproar | — |
| merchant | `discount` | Discount | — |
| merchant | `enlarge_weight_limit` | Enlarge Weight Limit | — |
| merchant | `pushcart` | Pushcart | — |
| minstrel | `echo_song` | Echo Song | — |
| minstrel | `song_of_mana` | Song of Mana | — |
| minstrel | `windmill_rush` | Windmill Rush | — |
| monk | `chain_combo` | Chain Combo | `MO_CHAINCOMBO` / Raging Quadruple Blow |
| monk | `dodge` | Dodge | — |
| monk | `monk_finger_offensive` | Finger Offensive | `MO_FINGEROFFENSIVE` / Throw Spirit Sphere |
| monk | `investigate` | Investigate | `MO_INVESTIGATE` / Occult Impaction |
| monk | `iron_fists` | Iron Fists | — |
| ninja | `ninja_fire` | Crimson Fire Blossom | `NJ_KOUENKA` / Crimson Fire Petal |
| ninja | `ninja_lightning` | Lightning Spear | `NJ_RAIGEKISAI` / Lightning Strike of Destruction |
| ninja | `nj_mastery` | Ninja Mastery | — |
| ninja | `ninja_kagebunshin` | Shadow Clone | — |
| ninja | `nj_shuriken_training` | Shuriken Training | — |
| ninja | `nj_wind_blade` | Wind Blade | `NJ_KAMAITACHI` / Kamaitachi |
| novice | `basic_skill` | Basic Skill | — |
| novice | `first_aid` | First Aid | — |
| oboro | `oboro_dance` | Veil Dance | `OB_OBOROGENSOU` / Moonlight Fantasy |
| paladin | `devotion` | Devotion | — |
| paladin | `gloria_domini` | Gloria Domini | `PA_GOSPEL` / Battle Chant |
| paladin | `gospel` | Gospel | — |
| paladin | `pal_guardian_vow` | Guardian’s Vow | — |
| paladin | `pal_holy_focus` | Holy Conviction | — |
| paladin | `rapid_smiting` | Rapid Smiting | `PA_SHIELDCHAIN` / Shield Chain |
| paladin | `sacrifice_paladin` | Sacrifice | `PA_SACRIFICE` / Martyr's Reckoning |
| priest | `aspen` | Aspersio | — |
| priest | `blessing_priest` | Blessing | — |
| priest | `gloria` | Gloria | — |
| priest | `increase_agi` | Increase AGI | — |
| priest | `kyrie_eleison` | Kyrie Eleison | — |
| priest | `mace_mastery` | Mace Mastery | — |
| priest | `resurrection` | Resurrection | — |
| priest | `sanctuary` | Sanctuary | — |
| professor | `double_casting` | Double Casting | — |
| professor | `professor_bolt_study` | Elemental Study | — |
| professor | `soul_change` | Soul Change | `PF_SOULCHANGE` / Soul Exhale |
| professor | `professor_reach` | Spirit Reach | — |
| professor | `professor_spirit_transfer` | Spirit Transfer | `HP_MANARECHARGE` / Mana Recharge |
| professor | `professor_spirit_ward` | Spirit Ward | — |
| ranger | `unlimit` | No Limits | — |
| ranger | `trap_research` | Trap Research | — |
| ranger | `warg_mastery` | Warg Mastery | — |
| ranger | `warg_teeth` | Warg Teeth | — |
| rebellion | `rl_field_guard` | Field Guard | — |
| rebellion | `rl_weapon_drill` | Weapon Drill | — |
| rogue | `rogue_ambushcraft` | Ambush Tactics | — |
| rogue | `rogue_bowcraft` | Harrier Archery | — |
| rogue | `raid` | Raid | `RG_RAID` / Sightless Mind |
| rogue | `rogue_double_strafe` | Rogue Double Strafe | `AC_DOUBLE` / Double Strafe |
| rogue | `steal_coin` | Steal Coin | `RG_STEALCOIN` / Mug |
| rogue | `strip_armor` | Strip Armor | `RG_STRIPARMOR` / Divest Armor |
| rogue | `tunnel_drive` | Tunnel Drive | — |
| royalGuard | `rg_lance_discipline` | Lance Discipline | — |
| royalGuard | `rg_piety` | Piety | — |
| royalGuard | `rg_prestige` | Prestige | — |
| royalGuard | `rg_shield_discipline` | Shield Discipline | — |
| runeKnight | `dragon_training` | Dragon Training | — |
| runeKnight | `rk_enchant_blade` | Enchant Blade | — |
| runeKnight | `hundred_spear` | Hundred Spears | `RK_HUNDREDSPEAR` / Hundred Spear |
| sage | `advanced_book` | Advanced Book | — |
| sage | `cast_cancel` | Cast Cancel | — |
| sage | `endow_blade` | Endow Blade | — |
| sage | `sage_ley_focus` | Ley Focus | — |
| sage | `magnetic_earth` | Magnetic Earth | `SA_GRAVITY` / Gravity |
| shadowChaser | `sc_deadly_infection` | Deadly Infection | `SC_BLOODYLUST` / Bloody Lust |
| shadowChaser | `sc_dimensional_door` | Dimensional Door | `SC_DIMENSIONDOOR` / Dimension Door |
| shadowChaser | `sc_shadow_spell` | Shadow Spell | — |
| sniper | `sniper_mark` | Target Mark | `SN_SHARPSHOOTING` / Focused Arrow Strike |
| sniper | `sniper_trap_calibration` | Trap Calibration | — |
| sniper | `true_sight` | True Sight | — |
| sniper | `wind_walk` | Wind Walker | — |
| sorcerer | `so_spell_fist` | Spell Fist | — |
| sorcerer | `so_striking` | Striking | — |
| soulLinker | `sl_guardian_spirit` | Guardian Spirit | — |
| soulLinker | `sl_kaahi` | Kaahi | — |
| soulLinker | `sl_kaina` | Kaina | — |
| soulLinker | `soul_link` | Soul Link | — |
| soulLinker | `sl_projection` | Spirit Projection | — |
| soulReaper | `sre_kaute` | Kaute | — |
| soulReaper | `sre_soul_collection` | Soul Collection | — |
| soulReaper | `sre_soul_energy_research` | Soul Energy Research | — |
| stalker | `stalker_chase_walk` | Chase Walk | — |
| stalker | `counter_instinct` | Counter Instinct | — |
| stalker | `dagger_ambush` | Dagger Ambush | `SC_FEINTBOMB` / Feint Bomb |
| stalker | `full_strip` | Full Strip | `ST_FULLSTRIP` / Divest All |
| starEmperor | `se_blaze_kick` | Blaze Kick | `SJ_PROMINENCEKICK` / Prominence Kick |
| starEmperor | `se_falling_stars` | Falling Stars | — |
| starEmperor | `se_light_of_moon` | Light of the Moon | — |
| starEmperor | `se_lunar_stance` | Lunar Stance | — |
| starEmperor | `se_solar_explosion` | Solar Explosion | `SJ_SOLARBURST` / Solar Burst |
| starEmperor | `se_solar_stance` | Solar Stance | — |
| starEmperor | `se_stellar_stance` | Stellar Stance | — |
| starEmperor | `se_union` | Union of Stars | `SG_FUSION` / Union of the Sun Moon and Stars |
| starGladiator | `sg_lunar_comfort` | Lunar Comfort | — |
| starGladiator | `sg_nova` | Nova Kick | `SJ_NOVAEXPLOSING` / Nova Explosion |
| starGladiator | `sg_solar_warmth` | Solar Warmth | — |
| starGladiator | `solar_wrath` | Solar Wrath | `SJ_SOLARBURST` / Solar Burst |
| starGladiator | `star_mark` | Star Mark | `SJ_STARSTANCE` / Star Stance |
| starGladiator | `sg_stellar_anger` | Stellar Anger | — |
| superNovice | `sn_blessing` | Blessing | — |
| superNovice | `sn_bolt` | Bolt of Choice | `MG_FIREBOLT` / Fire Bolt |
| superNovice | `sn_heal` | Novice Aid | — |
| superNovice | `sn_magnum` | Novice Magnum | `SM_MAGNUM` / Magnum Break |
| sura | `sr_rising_dragon` | Rising Dragon | — |
| sura | `tiger_knuckle` | Tiger Knuckle Fist | `CH_TIGERFIST` / Glacier Fist |
| swordsman | `endure` | Endure | — |
| swordsman | `sword_mastery` | Sword Mastery | — |
| swordsman | `sm_bash_guard` | Weapon Block | — |
| taekwon | `tk_kihop` | Kihop | — |
| taekwon | `tk_kick` | Taekwon Kick | `TK_STORMKICK` / Tornado Kick |
| thief | `detoxify` | Detoxify | — |
| thief | `double_attack` | Double Attack | — |
| thief | `hiding` | Hiding | — |
| thief | `steal` | Steal | — |
| thief | `th_throw_stone` | Throw Stone | `TF_THROWSTONE` / Stone Fling |
| wanderer | `lover_symphony` | Lover Symphony | — |
| wanderer | `moonlight_serenade` | Moonlight Serenade | — |
| wanderer | `sorrow_dance` | Sorrow Dance | `DC_UGLYDANCE` / Hip Shaker |
| wanderer | `swing_dance` | Swing Dance | — |
| warlock | `wl_frost_misty` | Frost Misty | `WL_FROSTMISTY` / Frosty Misty |
| warlock | `wl_summon_fire_ball` | Summon Fire Ball | — |
| warlock | `wl_summon_lightning_ball` | Summon Lightning Ball | — |
| warlock | `wl_summon_stone` | Summon Stone | — |
| warlock | `wl_summon_water_ball` | Summon Water Ball | — |
| whitesmith | `whitesmith_cart_boost` | Cart Momentum | — |
| whitesmith | `maximize_power` | Maximize Power | — |
| whitesmith | `maximum_power_thrust` | Maximum Power Thrust | — |
| whitesmith | `melt_down` | Melt Down | `WS_MELTDOWN` / Shattering Strike |
| wizard | `spell_mastery` | Spell Mastery | — |
