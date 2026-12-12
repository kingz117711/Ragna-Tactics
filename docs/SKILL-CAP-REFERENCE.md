# Skill cap comparison — 2026-12-12

This supplements [the mechanics review](SKILL-FIDELITY-AUDIT.md). It covers all
421 skill IDs across 57 owning jobs, including passives that have no range row.
Shared skills are counted under the owning job only. Tactics ranks come from
`SKILLS`, not build goals. The comparison is against **rAthena Renewal**
[at the project pin](https://github.com/rathena/rathena/blob/6b917c1808cc93c65f27f47079b2c58a11df7c6c/db/re/skill_db.yml)
and [a second revision](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml).
Both database files had the same SHA-256 recorded in `src/skill-ranges.json`.
`MaxLevel` is a database limit, **not** proof the skill is obtainable at that
rank on modern iRO. The version-specific iRO checks in the playbook take
precedence. No live caps, ranks or damage formulas change with this table.

| Comparison | Same cap | Different cap |
|---|---:|---:|
| Normalized display name | 207 | 80 |
| Candidate (renamed, relocated or adapted) | 37 | 38 |

The remaining **59** have no safe one-to-one reference here. Do not assign a
cap from an approximate range mapping. For example, Shadow Snare is not
Sixteenth Night, Target Mark is not Sharp Shooting, and the local holy attack
Sacrifice is not Martyr's Reckoning. Smite and Shield Charge are distinct
local skills; only the latter is compared with `CR_SHIELDCHARGE`. A name
match does not establish behavior, job ownership or prerequisites. Reused
skills can appear in more than one local job. The source comments identify
`CR_CULTIVATION` as removed on kRO, not universally available.

To check the catalog and all cited rows, run `node scripts/check-skill-caps.mjs`
with the pinned `db/re/skill_db.yml` path as its argument. Without a file it
checks local coverage only. Review any differences manually: raising a cap
requires old-reader gating; lowering one requires a rank preservation plan.

| Job | Skill ID | Display | Tactics | Renewal code | Renewal | Mapping |
|---|---|---|---:|---|---:|---|
| acolyte | `angelus` | Angelus | 10 | AL_ANGELUS | 10 | name |
| acolyte | `aqua_benedicta` | Aqua Benedicta | 1 | AL_HOLYWATER | 1 | name |
| acolyte | `blessing` | Blessing | 10 | AL_BLESSING | 10 | name |
| acolyte | `cure` | Cure | 1 | AL_CURE | 1 | name |
| acolyte | `divine_protection` | Divine Protection | 10 | AL_DP | 10 | name |
| acolyte | `heal` | Heal | 10 | AL_HEAL | 10 | name |
| acolyte | `holy_light` | Holy Light | 10 | AL_HOLYLIGHT | 1 | name |
| alchemist | `acid_terror` | Acid Terror | 10 | AM_ACIDTERROR | 5 | name |
| alchemist | `al_acid_craft` | Corrosive Formula | 10 | — | — | local / unresolved |
| alchemist | `al_potion_craft` | Restorative Formula | 10 | — | — | local / unresolved |
| alchemist | `demonstration` | Demonstration | 10 | AM_DEMONSTRATION | 5 | candidate |
| alchemist | `learning_potion` | Learning Potion | 10 | AM_LEARNINGPOTION | 10 | candidate |
| alchemist | `potion_pitcher` | Potion Pitcher | 10 | AM_POTIONPITCHER | 5 | candidate |
| alchemist | `summon_flora` | Summon Flora | 5 | AM_CANNIBALIZE | 5 | name |
| archBishop | `ab_oratio` | Oratio | 7 | AB_ORATIO | 10 | name |
| archBishop | `ab_renovatio` | Renovatio | 5 | AB_RENOVATIO | 4 | name |
| archBishop | `adoramus` | Adoramus | 10 | AB_ADORAMUS | 10 | name |
| archBishop | `basilica` | Basilica | 5 | HP_BASILICA | 5 | name |
| archBishop | `coluceo_heal` | Coluceo Heal | 10 | AB_CHEAL | 3 | name |
| archBishop | `duple_light` | Duple Light | 10 | AB_DUPLELIGHT | 10 | name |
| archBishop | `epiclesis` | Epiclesis | 5 | AB_EPICLESIS | 5 | name |
| archBishop | `highness_heal` | Highness Heal | 10 | AB_HIGHNESSHEAL | 5 | name |
| archBishop | `judex` | Judex | 10 | AB_JUDEX | 10 | name |
| archBishop | `praefatio` | Praefatio | 10 | AB_PRAEFATIO | 10 | name |
| archer | `ac_owl` | Sharp Shooting | 5 | SN_SHARPSHOOTING | 5 | candidate |
| archer | `arrow_shower` | Arrow Shower | 10 | AC_SHOWER | 10 | name |
| archer | `charge_arrow` | Charge Arrow | 1 | AC_CHARGEARROW | 1 | candidate |
| archer | `double_strafe` | Double Strafe | 10 | AC_DOUBLE | 10 | name |
| archer | `improve_concentration` | Improve Concentration | 10 | AC_CONCENTRATION | 10 | name |
| archer | `owls_eye` | Owl's Eye | 10 | AC_OWL | 10 | name |
| archer | `vultures_eye` | Vulture's Eye | 10 | AC_VULTURE | 10 | name |
| assassin | `cloaking` | Cloaking | 10 | AS_CLOAKING | 10 | name |
| assassin | `enchant_poison` | Enchant Poison | 10 | AS_ENCHANTPOISON | 10 | name |
| assassin | `grimtooth` | Grimtooth | 10 | AS_GRIMTOOTH | 5 | name |
| assassin | `katar_mastery` | Katar Mastery | 10 | AS_KATAR | 10 | name |
| assassin | `meteor_assault` | Meteor Assault | 10 | ASC_METEORASSAULT | 10 | name |
| assassin | `sonic_blow` | Sonic Blow | 10 | AS_SONICBLOW | 10 | name |
| assassinCross | `ac_dagger_technique` | Dagger Technique | 10 | — | — | local / unresolved |
| assassinCross | `ac_katar_technique` | Katar Technique | 10 | — | — | local / unresolved |
| assassinCross | `ac_venom_edge` | Venom Edge | 7 | — | — | local / unresolved |
| assassinCross | `ac_venom_splasher` | Venom Splasher | 8 | AS_SPLASHER | 10 | name |
| assassinCross | `edp` | Enchant Deadly Poison | 5 | ASC_EDP | 5 | name |
| assassinCross | `meteor_assault_cross` | Meteor Assault | 10 | ASC_METEORASSAULT | 10 | name |
| assassinCross | `soul_destroyer` | Soul Destroyer | 10 | ASC_BREAKER | 10 | name |
| bard | `apple_of_idun` | Apple of Idun | 10 | BA_APPLEIDUN | 10 | candidate |
| bard | `arrow_vulcan` | Arrow Vulcan | 10 | CG_ARROWVULCAN | 10 | candidate |
| bard | `dissonance` | Dissonance | 10 | BA_DISSONANCE | 5 | candidate |
| bard | `musical_lesson` | Musical Lesson | 10 | BA_MUSICALLESSON | 10 | candidate |
| bard | `song_of_bravery` | Song of Bravery | 10 | — | — | local / unresolved |
| blacksmith | `adrenaline_rush` | Adrenaline Rush | 5 | BS_ADRENALINE | 5 | name |
| blacksmith | `hammer_fall` | Hammer Fall | 10 | BS_HAMMERFALL | 5 | name |
| blacksmith | `power_thrust` | Power Thrust | 10 | BS_OVERTHRUST | 5 | name |
| blacksmith | `smith_hammer` | Smith Hammer | 10 | — | — | local / unresolved |
| blacksmith | `weapon_perfection` | Weapon Perfection | 5 | BS_WEAPONPERFECT | 5 | name |
| blacksmith | `weaponry_research` | Weaponry Research | 10 | BS_WEAPONRESEARCH | 10 | name |
| champion | `asura_strike` | Asura Strike | 5 | MO_EXTREMITYFIST | 5 | name |
| champion | `chain_crush_combo` | Chain Crush Combo | 10 | CH_CHAINCRUSH | 10 | name |
| champion | `champion_asura_mastery` | Asura Mastery | 10 | — | — | local / unresolved |
| champion | `champion_steel_body` | Steel Body | 10 | MO_STEELBODY | 5 | candidate |
| champion | `champion_zen` | Zen | 10 | CH_SOULCOLLECT | 1 | name |
| champion | `fury` | Fury | 5 | MO_EXPLOSIONSPIRITS | 5 | name |
| champion | `glacier_fist` | Glacier Fist | 10 | CH_TIGERFIST | 5 | name |
| champion | `raging_palm_strike` | Raging Palm Strike | 10 | CH_PALMSTRIKE | 5 | name |
| clown | `clown_arrow` | Arrow Vulcan | 10 | CG_ARROWVULCAN | 10 | candidate |
| clown | `magic_strings` | Magic Strings | 10 | BA_POEMBRAGI | 10 | name |
| clown | `marionette_control` | Marionette Control | 10 | CG_MARIONETTE | 1 | name |
| clown | `performer_breath_control` | Performance Discipline | 10 | — | — | local / unresolved |
| clown | `performer_encore` | Encore | 10 | BD_ENCORE | 1 | name |
| clown | `tarot_card` | Tarot Card of Fate | 10 | CG_TAROTCARD | 5 | name |
| creator | `corrosive_flask` | Corrosive Flask | 10 | — | — | local / unresolved |
| creator | `creator_acid` | Acid Demonstration | 10 | CR_ACIDDEMONSTRATION | 10 | name |
| creator | `cultivate_plant` | Cultivate Plant | 10 | CR_CULTIVATION | 2 | candidate |
| creator | `full_chemical_protection` | Full Chemical Protection | 10 | CR_FULLPROTECTION | 5 | candidate |
| creator | `slim_potion_pitcher` | Slim Potion Pitcher | 10 | CR_SLIMPITCHER | 10 | candidate |
| crusader | `divine_protection_crusader` | Divine Protection | 10 | AL_DP | 10 | name |
| crusader | `faith` | Faith | 10 | CR_TRUST | 10 | name |
| crusader | `grand_cross` | Grand Cross | 10 | CR_GRANDCROSS | 10 | name |
| crusader | `heal_crusader` | Heal | 10 | AL_HEAL | 10 | name |
| crusader | `shield_charge` | Shield Charge | 5 | CR_SHIELDCHARGE | 5 | candidate |
| crusader | `smite` | Smite | 10 | — | — | local / unresolved |
| dancer | `dance_lesson` | Dance Lesson | 10 | DC_DANCINGLESSON | 10 | candidate |
| dancer | `dance_of_vigour` | Dance of Vigour | 10 | — | — | local / unresolved |
| dancer | `focus_deadly` | Focus Deadly | 10 | — | — | local / unresolved |
| dancer | `slinging_arrow` | Slinging Arrow | 10 | DC_THROWARROW | 5 | name |
| dancer | `ugly_dance` | Ugly Dance | 10 | DC_UGLYDANCE | 5 | candidate |
| genetic | `cart_boost` | Cart Boost | 5 | GN_CARTBOOST | 5 | name |
| genetic | `cart_cannon` | Cart Cannon | 5 | GN_CARTCANNON | 5 | name |
| genetic | `cart_remodeling` | Cart Remodeling | 5 | GN_REMODELING_CART | 5 | name |
| genetic | `cart_tornado` | Cart Tornado | 10 | GN_CART_TORNADO | 10 | name |
| genetic | `gen_blood_sucker` | Blood Sucker | 10 | GN_BLOOD_SUCKER | 5 | name |
| genetic | `gen_demonic_fire` | Demonic Fire | 5 | GN_DEMONIC_FIRE | 5 | name |
| genetic | `gen_illusion_doping` | Illusion Doping | 5 | GN_ILLUSIONDOPING | 5 | name |
| genetic | `special_pharmacy` | Special Pharmacy | 10 | GN_S_PHARMACY | 10 | name |
| genetic | `spore_explosion` | Spore Explosion | 10 | GN_SPORE_EXPLOSION | 10 | name |
| genetic | `thorn_trap` | Thorn Trap | 5 | GN_THORNS_TRAP | 5 | name |
| guillotineCross | `cross_impact` | Cross Impact | 5 | GC_CROSSIMPACT | 5 | name |
| guillotineCross | `cross_ripper_slasher` | Cross Ripper Slasher | 5 | GC_CROSSRIPPERSLASHER | 5 | name |
| guillotineCross | `dark_illusion` | Dark Illusion | 5 | GC_DARKILLUSION | 5 | name |
| guillotineCross | `gc_dark_claw` | Dark Claw | 5 | GC_DARKCROW | 5 | name |
| guillotineCross | `gc_hallucination_walk` | Hallucination Walk | 5 | GC_HALLUCINATIONWALK | 5 | name |
| guillotineCross | `gx_counter_slash` | Counter Slash | 10 | GC_COUNTERSLASH | 10 | name |
| guillotineCross | `gx_poison_smoke` | Poisonous Smoke | 10 | GC_POISONSMOKE | 5 | candidate |
| guillotineCross | `gx_poisoning_weapon` | Poisoning Weapon | 10 | GC_POISONINGWEAPON | 5 | name |
| guillotineCross | `gx_weapon_blocking` | Weapon Blocking | 10 | GC_WEAPONBLOCKING | 5 | name |
| guillotineCross | `rolling_cutter` | Rolling Cutter | 5 | GC_ROLLINGCUTTER | 5 | name |
| gunslinger | `gun_chain_action` | Chain Action | 10 | GS_CHAINACTION | 10 | name |
| gunslinger | `gun_coin` | Coin Flip | 10 | GS_GLITTERING | 5 | candidate |
| gunslinger | `gun_dust` | Dust | 10 | GS_DUST | 10 | name |
| gunslinger | `gun_fullbuster` | Full Buster | 5 | GS_FULLBUSTER | 10 | name |
| gunslinger | `gun_piercing_shot` | Piercing Shot | 5 | GS_PIERCINGSHOT | 5 | name |
| gunslinger | `gun_tracking` | Tracking | 5 | GS_TRACKING | 10 | name |
| gunslinger | `gunslinger_desperado` | Desperado | 10 | GS_DESPERADO | 10 | name |
| gunslinger | `gunslinger_pistol` | Single Action | 10 | GS_SINGLEACTION | 10 | name |
| gunslinger | `gunslinger_rapid` | Rapid Shower | 10 | GS_RAPIDSHOWER | 10 | name |
| gypsy | `gypsy_arrow_vulcan` | Arrow Vulcan | 10 | CG_ARROWVULCAN | 10 | candidate |
| gypsy | `gypsy_card` | Gypsy’s Kiss | 10 | DC_SERVICEFORYOU | 10 | name |
| gypsy | `gypsy_tarot` | Tarot Card of Fate | 10 | CG_TAROTCARD | 5 | name |
| highPriest | `assumptio` | Assumptio | 10 | HP_ASSUMPTIO | 5 | name |
| highPriest | `high_sanctuary` | High Sanctuary | 10 | — | — | local / unresolved |
| highPriest | `hp_benediction` | Benediction | 10 | — | — | local / unresolved |
| highPriest | `hp_holy_judgement` | Holy Judgement | 10 | — | — | local / unresolved |
| highPriest | `hp_mercy` | Vow of Mercy | 10 | — | — | local / unresolved |
| highPriest | `meditatio` | Meditatio | 10 | HP_MEDITATIO | 10 | name |
| highWizard | `amplify_magic_power` | Amplify Magic Power | 10 | — | — | local / unresolved |
| highWizard | `hw_gravity_field` | Gravity Field | 10 | HW_GRAVITATION | 5 | candidate |
| highWizard | `hw_stave_crasher` | Stave Crasher | 10 | HW_MAGICCRASHER | 1 | name |
| highWizard | `hw_stormcraft` | Stormcraft | 10 | — | — | local / unresolved |
| highWizard | `mystical_amplification` | Mystical Amplification | 10 | HW_MAGICPOWER | 10 | name |
| highWizard | `napalm_vulcan` | Napalm Vulcan | 10 | HW_NAPALMVULCAN | 5 | name |
| hunter | `ankle_snare` | Ankle Snare | 5 | HT_ANKLESNARE | 5 | name |
| hunter | `arrow_repel` | Arrow Repel | 5 | AC_CHARGEARROW | 1 | name |
| hunter | `beast_bane` | Beast Bane | 10 | HT_BEASTBANE | 10 | name |
| hunter | `blitz_beat` | Blitz Beat | 10 | HT_BLITZBEAT | 5 | name |
| hunter | `claymore_trap` | Claymore Trap | 5 | HT_CLAYMORETRAP | 5 | name |
| hunter | `falconry_mastery` | Falconry Mastery | 1 | HT_FALCON | 1 | name |
| hunter | `land_mine` | Land Mine | 5 | HT_LANDMINE | 5 | name |
| hunter | `skid_trap` | Skid Trap | 5 | HT_SKIDTRAP | 5 | name |
| hunter | `steel_crow` | Steel Crow | 10 | HT_STEELCROW | 10 | name |
| kagerou | `kagerou_shuriken` | Shadow Shuriken | 5 | — | — | local / unresolved |
| kagerou | `ko_kunai_explosion` | Kunai Explosion | 10 | KO_BAKURETSU | 5 | name |
| kagerou | `ko_kunai_splash` | Kunai Splash | 10 | KO_HAPPOKUNAI | 5 | name |
| kagerou | `ko_shadow_snare` | Shadow Snare | 10 | — | — | local / unresolved |
| kagerou | `ko_spell_form` | Moonlit Seal | 10 | — | — | local / unresolved |
| kagerou | `ko_swirling_petal` | Swirling Petal | 10 | KO_HUUMARANKA | 10 | name |
| kagerou | `ko_throwing_form` | Twin Throwing Form | 10 | — | — | local / unresolved |
| kagerou | `ninja_ice` | Frost Weave | 10 | — | — | local / unresolved |
| kagerou | `ninja_sixteenth_night` | Sixteenth Night | 10 | KO_IZAYOI | 5 | candidate |
| knight | `bowling_bash` | Bowling Bash | 10 | KN_BOWLINGBASH | 10 | name |
| knight | `brandish_spear` | Brandish Spear | 10 | KN_BRANDISHSPEAR | 10 | name |
| knight | `counter_attack` | Counter Attack | 5 | KN_AUTOCOUNTER | 5 | name |
| knight | `pierce` | Pierce | 10 | KN_PIERCE | 10 | name |
| knight | `riding` | Peco Peco Riding | 1 | KN_RIDING | 1 | name |
| knight | `spear_mastery` | Spear Mastery | 10 | KN_SPEARMASTERY | 10 | name |
| knight | `spear_stab` | Spear Stab | 10 | KN_SPEARSTAB | 10 | name |
| knight | `two_hand_quicken` | Two-Hand Quicken | 10 | KN_TWOHANDQUICKEN | 10 | name |
| lordKnight | `berserk` | Berserk | 1 | LK_BERSERK | 1 | candidate |
| lordKnight | `concentration_knight` | Concentration | 10 | LK_CONCENTRATION | 5 | name |
| lordKnight | `head_crush` | Head Crush | 10 | LK_HEADCRUSH | 5 | candidate |
| lordKnight | `joint_beat` | Joint Beat | 10 | LK_JOINTBEAT | 10 | candidate |
| lordKnight | `lk_iron_guard` | Iron Guard | 10 | — | — | local / unresolved |
| lordKnight | `lk_spear_form` | Spiral Form | 10 | — | — | local / unresolved |
| lordKnight | `parry` | Parry | 10 | LK_PARRYING | 10 | candidate |
| lordKnight | `spiral_pierce` | Spiral Pierce | 10 | LK_SPIRALPIERCE | 5 | name |
| mage | `cold_bolt` | Cold Bolt | 10 | MG_COLDBOLT | 10 | name |
| mage | `fire_ball` | Fire Ball | 10 | MG_FIREBALL | 10 | name |
| mage | `fire_bolt` | Fire Bolt | 10 | MG_FIREBOLT | 10 | name |
| mage | `fire_wall` | Fire Wall | 10 | MG_FIREWALL | 10 | name |
| mage | `frost_diver` | Frost Diver | 10 | MG_FROSTDIVER | 10 | name |
| mage | `increase_sp_recovery` | Increase SP Recovery | 10 | MG_SRECOVERY | 10 | name |
| mage | `lightning_bolt` | Lightning Bolt | 10 | MG_LIGHTNINGBOLT | 10 | name |
| mage | `napalm_beat` | Napalm Beat | 10 | MG_NAPALMBEAT | 10 | name |
| mage | `sight` | Sight | 1 | MG_SIGHT | 1 | name |
| mage | `soul_strike` | Soul Strike | 10 | MG_SOULSTRIKE | 10 | name |
| mage | `stone_spike` | Stone Spike | 5 | WZ_EARTHSPIKE | 5 | candidate |
| mechanic | `arm_cannon` | Arm Cannon | 5 | NC_ARMSCANNON | 5 | name |
| mechanic | `axe_boomerang` | Axe Boomerang | 5 | NC_AXEBOOMERANG | 5 | name |
| mechanic | `axe_mastery` | Axe Mastery | 10 | AM_AXEMASTERY | 10 | name |
| mechanic | `axe_tornado` | Axe Tornado | 5 | NC_AXETORNADO | 5 | name |
| mechanic | `boost_knuckle` | Boost Knuckle | 5 | NC_BOOSTKNUCKLE | 5 | name |
| mechanic | `cold_slower` | Cold Slower | 3 | NC_COLDSLOWER | 3 | name |
| mechanic | `flame_launcher` | Flame Launcher | 3 | NC_FLAMELAUNCHER | 3 | name |
| mechanic | `mado_gear` | Mado Gear | 5 | — | — | local / unresolved |
| mechanic | `mado_license` | Madogear License | 11 | NC_MADOLICENCE | 5 | candidate |
| mechanic | `mado_repair` | Repair | 5 | NC_REPAIR | 5 | name |
| mechanic | `power_swing` | Power Swing | 10 | NC_POWERSWING | 10 | name |
| mechanic | `vulcan_arm` | Vulcan Arm | 3 | NC_VULCANARM | 3 | name |
| merchant | `cart_revolution` | Cart Revolution | 10 | MC_CARTREVOLUTION | 1 | name |
| merchant | `discount` | Discount | 10 | MC_DISCOUNT | 10 | name |
| merchant | `enlarge_weight_limit` | Enlarge Weight Limit | 10 | MC_INCCARRY | 10 | name |
| merchant | `mammonite` | Mammonite | 10 | MC_MAMMONITE | 10 | name |
| merchant | `mc_loud` | Crazy Uproar | 5 | MC_LOUD | 1 | name |
| merchant | `pushcart` | Pushcart | 10 | MC_PUSHCART | 10 | name |
| minstrel | `deep_sleep_lullaby` | Deep Sleep Lullaby | 10 | WM_LULLABY_DEEPSLEEP | 5 | name |
| minstrel | `echo_song` | Echo Song | 10 | MI_ECHOSONG | 5 | name |
| minstrel | `gloomy_day` | Gloomy Day | 5 | WM_GLOOMYDAY | 5 | name |
| minstrel | `great_echo` | Great Echo | 5 | WM_GREAT_ECHO | 5 | name |
| minstrel | `metallic_sound` | Metallic Sound | 10 | WM_METALICSOUND | 10 | name |
| minstrel | `reverberation` | Reverberation | 5 | WM_REVERBERATION | 5 | name |
| minstrel | `severe_rainstorm` | Severe Rainstorm | 5 | WM_SEVERE_RAINSTORM | 5 | name |
| minstrel | `song_of_mana` | Song of Mana | 10 | WM_SONG_OF_MANA | 5 | name |
| minstrel | `windmill_rush` | Windmill Rush | 10 | MI_RUSH_WINDMILL | 5 | candidate |
| monk | `chain_combo` | Chain Combo | 5 | MO_CHAINCOMBO | 5 | candidate |
| monk | `dodge` | Dodge | 10 | MO_DODGE | 10 | name |
| monk | `investigate` | Investigate | 10 | MO_INVESTIGATE | 5 | candidate |
| monk | `iron_fists` | Iron Fists | 10 | MO_IRONHAND | 10 | name |
| monk | `monk_finger_offensive` | Finger Offensive | 5 | MO_FINGEROFFENSIVE | 5 | candidate |
| monk | `raging_trifecta` | Raging Trifecta Blow | 10 | MO_TRIPLEATTACK | 10 | name |
| ninja | `ninja_fire` | Crimson Fire Blossom | 10 | NJ_KOUENKA | 10 | candidate |
| ninja | `ninja_kagebunshin` | Shadow Clone | 5 | NJ_BUNSINJYUTSU | 10 | candidate |
| ninja | `ninja_kunai` | Throw Kunai | 10 | NJ_KUNAI | 5 | name |
| ninja | `ninja_lightning` | Lightning Spear | 10 | NJ_RAIGEKISAI | 5 | candidate |
| ninja | `ninja_shuriken` | Throw Shuriken | 10 | NJ_SYURIKEN | 10 | name |
| ninja | `nj_huuma` | Throw Huuma Shuriken | 5 | NJ_HUUMA | 5 | name |
| ninja | `nj_ice_spear` | Spear of Ice | 10 | NJ_HYOUSENSOU | 10 | name |
| ninja | `nj_mastery` | Ninja Mastery | 10 | NJ_NINPOU | 10 | candidate |
| ninja | `nj_shuriken_training` | Shuriken Training | 10 | NJ_TOBIDOUGU | 10 | name |
| ninja | `nj_wind_blade` | Wind Blade | 10 | NJ_HUUJIN | 10 | name |
| novice | `basic_skill` | Basic Skill | 9 | NV_BASIC | 9 | name |
| novice | `first_aid` | First Aid | 1 | NV_FIRSTAID | 1 | name |
| oboro | `oboro_dance` | Veil Dance | 10 | — | — | local / unresolved |
| paladin | `devotion` | Devotion | 10 | CR_DEVOTION | 5 | candidate |
| paladin | `gloria_domini` | Gloria Domini | 8 | PA_PRESSURE | 5 | name |
| paladin | `gospel` | Gospel | 10 | PA_GOSPEL | 10 | candidate |
| paladin | `martyrs_reckoning` | Martyr’s Reckoning | 10 | PA_SACRIFICE | 5 | name |
| paladin | `pal_guardian_vow` | Guardian’s Vow | 10 | — | — | local / unresolved |
| paladin | `pal_holy_focus` | Holy Conviction | 10 | — | — | local / unresolved |
| paladin | `rapid_smiting` | Rapid Smiting | 8 | PA_SHIELDCHAIN | 5 | candidate |
| paladin | `sacrifice_paladin` | Sacrifice | 5 | — | — | local / unresolved |
| priest | `aspen` | Aspersio | 5 | PR_ASPERSIO | 5 | name |
| priest | `blessing_priest` | Blessing | 10 | AL_BLESSING | 10 | name |
| priest | `gloria` | Gloria | 5 | PR_GLORIA | 5 | name |
| priest | `increase_agi` | Increase AGI | 10 | AL_INCAGI | 10 | name |
| priest | `kyrie_eleison` | Kyrie Eleison | 10 | PR_KYRIE | 10 | name |
| priest | `lex_divina` | Lex Divina | 10 | PR_LEXDIVINA | 10 | name |
| priest | `mace_mastery` | Mace Mastery | 10 | PR_MACEMASTERY | 10 | name |
| priest | `magnus_exorcismus` | Magnus Exorcismus | 10 | PR_MAGNUS | 10 | name |
| priest | `resurrection` | Resurrection | 1 | ALL_RESURRECTION | 4 | name |
| priest | `sanctuary` | Sanctuary | 10 | PR_SANCTUARY | 10 | name |
| professor | `double_casting` | Double Casting | 5 | PF_DOUBLECASTING | 5 | name |
| professor | `professor_bolt_study` | Elemental Study | 10 | — | — | local / unresolved |
| professor | `professor_reach` | Spirit Reach | 10 | — | — | local / unresolved |
| professor | `professor_spirit_transfer` | Spirit Transfer | 10 | — | — | local / unresolved |
| professor | `professor_spirit_ward` | Spirit Ward | 10 | — | — | local / unresolved |
| professor | `soul_change` | Soul Change | 10 | PF_SOULCHANGE | 1 | candidate |
| ranger | `aimed_bolt` | Aimed Bolt | 10 | RA_AIMEDBOLT | 10 | name |
| ranger | `arrow_storm` | Arrow Storm | 5 | RA_ARROWSTORM | 10 | name |
| ranger | `cluster_bomb` | Cluster Bomb | 5 | RA_CLUSTERBOMB | 5 | name |
| ranger | `ranger_detonator` | Detonator | 7 | RA_DETONATOR | 1 | name |
| ranger | `ranger_warg_dash` | Warg Dash | 7 | RA_WUGDASH | 1 | name |
| ranger | `trap_research` | Trap Research | 10 | RA_RESEARCHTRAP | 10 | candidate |
| ranger | `unlimit` | No Limits | 5 | RA_UNLIMIT | 5 | candidate |
| ranger | `warg_bite` | Warg Bite | 5 | RA_WUGBITE | 5 | name |
| ranger | `warg_mastery` | Warg Mastery | 1 | RA_WUGMASTERY | 1 | name |
| ranger | `warg_strike` | Warg Strike | 5 | RA_WUGSTRIKE | 5 | name |
| ranger | `warg_teeth` | Warg Teeth | 10 | RA_TOOTHOFWUG | 10 | candidate |
| rebellion | `rl_anti_material_blast` | Anti-Material Blast | 10 | RL_AM_BLAST | 5 | name |
| rebellion | `rl_crimson_marker` | Crimson Marker | 5 | RL_C_MARKER | 1 | name |
| rebellion | `rl_dragon_tail` | Dragon Tail | 10 | RL_D_TAIL | 10 | name |
| rebellion | `rl_field_guard` | Field Guard | 10 | — | — | local / unresolved |
| rebellion | `rl_fire_dance` | Fire Dance | 10 | RL_FIREDANCE | 10 | name |
| rebellion | `rl_mass_spiral` | Mass Spiral | 10 | RL_MASS_SPIRAL | 5 | name |
| rebellion | `rl_round_trip` | Round Trip | 10 | RL_R_TRIP | 10 | name |
| rebellion | `rl_weapon_drill` | Weapon Drill | 10 | — | — | local / unresolved |
| rogue | `back_stab` | Back Stab | 10 | RG_BACKSTAP | 10 | name |
| rogue | `raid` | Raid | 10 | RG_RAID | 5 | candidate |
| rogue | `rogue_ambushcraft` | Ambush Tactics | 10 | — | — | local / unresolved |
| rogue | `rogue_bowcraft` | Harrier Archery | 10 | — | — | local / unresolved |
| rogue | `rogue_double_strafe` | Rogue Double Strafe | 10 | AC_DOUBLE | 10 | candidate |
| rogue | `steal_coin` | Steal Coin | 10 | RG_STEALCOIN | 10 | candidate |
| rogue | `strip_armor` | Strip Armor | 5 | RG_STRIPARMOR | 5 | candidate |
| rogue | `tunnel_drive` | Tunnel Drive | 5 | RG_TUNNELDRIVE | 5 | candidate |
| royalGuard | `earth_drive` | Earth Drive | 5 | LG_EARTHDRIVE | 5 | name |
| royalGuard | `rg_banishing_point` | Banishing Point | 10 | LG_BANISHINGPOINT | 10 | name |
| royalGuard | `rg_cannon_spear` | Cannon Spear | 5 | LG_CANNONSPEAR | 5 | name |
| royalGuard | `rg_lance_discipline` | Lance Discipline | 10 | — | — | local / unresolved |
| royalGuard | `rg_overbrand` | Overbrand | 5 | LG_OVERBRAND | 5 | name |
| royalGuard | `rg_piety` | Piety | 7 | LG_PIETY | 5 | name |
| royalGuard | `rg_pinpoint_attack` | Pinpoint Attack | 8 | LG_PINPOINTATTACK | 5 | name |
| royalGuard | `rg_prestige` | Prestige | 5 | LG_PRESTIGE | 5 | name |
| royalGuard | `rg_shield_discipline` | Shield Discipline | 10 | — | — | local / unresolved |
| royalGuard | `rg_shield_press` | Shield Press | 10 | LG_SHIELDPRESS | 10 | name |
| royalGuard | `shield_spell` | Shield Spell | 5 | LG_SHIELDSPELL | 3 | name |
| runeKnight | `dragon_breath` | Dragon Breath | 10 | RK_DRAGONBREATH | 10 | name |
| runeKnight | `dragon_training` | Dragon Training | 10 | RK_DRAGONTRAINING | 5 | name |
| runeKnight | `hundred_spear` | Hundred Spears | 10 | RK_HUNDREDSPEAR | 10 | candidate |
| runeKnight | `ignition_break` | Ignition Break | 5 | RK_IGNITIONBREAK | 5 | name |
| runeKnight | `rk_enchant_blade` | Enchant Blade | 10 | RK_ENCHANTBLADE | 10 | name |
| runeKnight | `rk_sonic_wave` | Sonic Wave | 10 | RK_SONICWAVE | 10 | name |
| runeKnight | `rk_wind_cutter` | Wind Cutter | 5 | RK_WINDCUTTER | 5 | name |
| runeKnight | `rune_mastery` | Rune Mastery | 10 | RK_RUNEMASTERY | 10 | name |
| sage | `advanced_book` | Advanced Book | 10 | SA_ADVANCEDBOOK | 10 | candidate |
| sage | `cast_cancel` | Cast Cancel | 5 | SA_CASTCANCEL | 5 | name |
| sage | `dispell` | Dispell | 10 | SA_DISPELL | 5 | name |
| sage | `endow_blade` | Endow Blade | 10 | — | — | local / unresolved |
| sage | `magnetic_earth` | Magnetic Earth | 10 | SA_LANDPROTECTOR | 5 | name |
| sage | `sage_ley_focus` | Ley Focus | 10 | — | — | local / unresolved |
| sage | `spell_breaker` | Spell Breaker | 10 | SA_SPELLBREAKER | 5 | name |
| shadowChaser | `feint_bomb` | Feint Bomb | 8 | SC_FEINTBOMB | 10 | name |
| shadowChaser | `manhole` | Manhole | 8 | SC_MANHOLE | 3 | name |
| shadowChaser | `sc_chaos_panic` | Chaos Panic | 10 | SC_CHAOSPANIC | 3 | name |
| shadowChaser | `sc_deadly_infection` | Deadly Infection | 10 | SC_DEADLYINFECT | 5 | candidate |
| shadowChaser | `sc_dimensional_door` | Dimensional Door | 14 | SC_DIMENSIONDOOR | 3 | candidate |
| shadowChaser | `sc_fatal_menace` | Fatal Menace | 10 | SC_FATALMENACE | 10 | name |
| shadowChaser | `sc_shadow_spell` | Shadow Spell | 10 | SC_AUTOSHADOWSPELL | 10 | candidate |
| sniper | `falcon_assault` | Falcon Assault | 10 | SN_FALCONASSAULT | 5 | name |
| sniper | `focused_arrow_strike` | Focused Arrow Strike | 10 | SN_SHARPSHOOTING | 5 | name |
| sniper | `sniper_mark` | Target Mark | 10 | — | — | local / unresolved |
| sniper | `sniper_trap_calibration` | Trap Calibration | 10 | — | — | local / unresolved |
| sniper | `true_sight` | True Sight | 10 | SN_SIGHT | 10 | candidate |
| sniper | `wind_walk` | Wind Walker | 10 | SN_WINDWALK | 10 | name |
| sorcerer | `diamond_dust` | Diamond Dust | 5 | SO_DIAMONDDUST | 5 | name |
| sorcerer | `psychic_wave` | Psychic Wave | 10 | SO_PSYCHIC_WAVE | 5 | name |
| sorcerer | `so_cloud_kill` | Cloud Kill | 5 | SO_CLOUD_KILL | 5 | name |
| sorcerer | `so_earth_grave` | Earth Grave | 10 | SO_EARTHGRAVE | 5 | name |
| sorcerer | `so_poison_buster` | Poison Buster | 5 | SO_POISON_BUSTER | 5 | name |
| sorcerer | `so_spell_fist` | Spell Fist | 10 | SO_SPELLFIST | 10 | name |
| sorcerer | `so_striking` | Striking | 10 | SO_STRIKING | 5 | name |
| sorcerer | `so_vacuum` | Vacuum Extreme | 5 | SO_VACUUM_EXTREME | 5 | name |
| sorcerer | `so_varetyr_spear` | Varetyr Spear | 10 | SO_VARETYR_SPEAR | 10 | name |
| sorcerer | `so_warmer` | Warmer | 5 | SO_WARMER | 5 | name |
| soulLinker | `sl_eske` | Eske | 10 | SL_SKE | 3 | name |
| soulLinker | `sl_esma` | Esma | 10 | SL_SMA | 10 | name |
| soulLinker | `sl_estun` | Estun | 7 | SL_STUN | 7 | name |
| soulLinker | `sl_guardian_spirit` | Guardian Spirit | 10 | — | — | local / unresolved |
| soulLinker | `sl_kaahi` | Kaahi | 7 | SL_KAAHI | 7 | name |
| soulLinker | `sl_kaina` | Kaina | 10 | SL_KAINA | 7 | name |
| soulLinker | `sl_projection` | Spirit Projection | 10 | — | — | local / unresolved |
| soulLinker | `soul_link` | Soul Link | 5 | — | — | local / unresolved |
| soulReaper | `sr_soulcollect` | Soul Collect | 5 | SP_SOULCOLLECT | 5 | name |
| soulReaper | `sre_curse_explosion` | Curse Explosion | 10 | SP_CURSEEXPLOSION | 10 | name |
| soulReaper | `sre_esha` | Esha | 10 | SP_SHA | 5 | name |
| soulReaper | `sre_espa` | Espa | 10 | SP_SPA | 10 | name |
| soulReaper | `sre_eswhoo` | Eswhoo | 10 | SP_SWHOO | 10 | name |
| soulReaper | `sre_kaute` | Kaute | 5 | SP_KAUTE | 5 | name |
| soulReaper | `sre_soul_collection` | Soul Collection | 5 | — | — | local / unresolved |
| soulReaper | `sre_soul_curse` | Soul Curse | 10 | SP_SOULCURSE | 5 | name |
| soulReaper | `sre_soul_energy_research` | Soul Energy Research | 5 | SP_SOULENERGY | 5 | name |
| stalker | `counter_instinct` | Counter Instinct | 10 | ST_REJECTSWORD | 5 | name |
| stalker | `dagger_ambush` | Dagger Ambush | 10 | — | — | local / unresolved |
| stalker | `full_strip` | Full Strip | 10 | ST_FULLSTRIP | 5 | candidate |
| stalker | `stalker_chase_walk` | Chase Walk | 10 | ST_CHASEWALK | 5 | candidate |
| stalker | `triangle_shot` | Triangle Shot | 10 | SC_TRIANGLESHOT | 10 | name |
| starEmperor | `se_blaze_kick` | Blaze Kick | 7 | SJ_PROMINENCEKICK | 7 | candidate |
| starEmperor | `se_falling_stars` | Falling Stars | 7 | SJ_FALLINGSTAR | 10 | candidate |
| starEmperor | `se_flash_kick` | Flash Kick | 7 | SJ_FLASHKICK | 7 | name |
| starEmperor | `se_full_moon_kick` | Full Moon Kick | 7 | SJ_FULLMOONKICK | 10 | name |
| starEmperor | `se_light_of_moon` | Light of the Moon | 12 | SJ_LIGHTOFMOON | 5 | candidate |
| starEmperor | `se_lunar_stance` | Lunar Stance | 5 | SJ_LUNARSTANCE | 3 | name |
| starEmperor | `se_new_moon_kick` | New Moon Kick | 7 | SJ_NEWMOONKICK | 7 | name |
| starEmperor | `se_solar_explosion` | Solar Explosion | 7 | SJ_SOLARBURST | 10 | candidate |
| starEmperor | `se_solar_stance` | Solar Stance | 3 | SJ_SUNSTANCE | 3 | candidate |
| starEmperor | `se_stellar_stance` | Stellar Stance | 3 | SJ_STARSTANCE | 3 | candidate |
| starEmperor | `se_union` | Union of Stars | 5 | SG_FUSION | 1 | candidate |
| starGladiator | `sg_lunar_comfort` | Lunar Comfort | 8 | SG_MOON_COMFORT | 4 | candidate |
| starGladiator | `sg_nova` | Nova Kick | 10 | SJ_NOVAEXPLOSING | 5 | candidate |
| starGladiator | `sg_solar_warmth` | Solar Warmth | 8 | SG_SUN_WARM | 3 | candidate |
| starGladiator | `sg_stellar_anger` | Stellar Anger | 8 | SG_STAR_ANGER | 3 | candidate |
| starGladiator | `solar_wrath` | Solar Wrath | 10 | — | — | local / unresolved |
| starGladiator | `star_mark` | Star Mark | 10 | — | — | local / unresolved |
| superNovice | `sn_bash` | Bash | 10 | SM_BASH | 10 | name |
| superNovice | `sn_blessing` | Blessing | 10 | AL_BLESSING | 10 | name |
| superNovice | `sn_bolt` | Bolt of Choice | 10 | — | — | local / unresolved |
| superNovice | `sn_cold_bolt` | Cold Bolt | 10 | MG_COLDBOLT | 10 | name |
| superNovice | `sn_heal` | Novice Aid | 10 | — | — | local / unresolved |
| superNovice | `sn_magnum` | Novice Magnum | 5 | SM_MAGNUM | 10 | candidate |
| sura | `gate_of_hell` | Gate of Hell | 7 | SR_GATEOFHELL | 10 | name |
| sura | `sr_dragon_combo` | Dragon Combo | 10 | SR_DRAGONCOMBO | 10 | name |
| sura | `sr_earth_shaker` | Earth Shaker | 8 | SR_EARTHSHAKER | 5 | name |
| sura | `sr_fallen_empire` | Fallen Empire | 10 | SR_FALLENEMPIRE | 10 | name |
| sura | `sr_knuckle_arrow` | Knuckle Arrow | 10 | SR_KNUCKLEARROW | 10 | name |
| sura | `sr_rampage_blaster` | Rampage Blaster | 5 | SR_RAMPAGEBLASTER | 5 | name |
| sura | `sr_rising_dragon` | Rising Dragon | 5 | SR_RAISINGDRAGON | 10 | candidate |
| sura | `sr_tiger_cannon` | Tiger Cannon | 10 | SR_TIGERCANNON | 10 | name |
| sura | `tiger_knuckle` | Tiger Knuckle Fist | 5 | CH_TIGERFIST | 5 | candidate |
| swordsman | `bash` | Bash | 10 | SM_BASH | 10 | name |
| swordsman | `endure` | Endure | 10 | SM_ENDURE | 10 | name |
| swordsman | `magnum_break` | Magnum Break | 10 | SM_MAGNUM | 10 | name |
| swordsman | `provoke` | Provoke | 10 | SM_PROVOKE | 10 | name |
| swordsman | `sm_bash_guard` | Weapon Block | 5 | — | — | local / unresolved |
| swordsman | `sword_mastery` | Sword Mastery | 10 | SM_SWORD | 10 | name |
| taekwon | `tk_counter` | Counter Kick | 7 | TK_COUNTER | 7 | name |
| taekwon | `tk_flying` | Flying Kick | 9 | TK_JUMPKICK | 7 | name |
| taekwon | `tk_kick` | Taekwon Kick | 10 | — | — | local / unresolved |
| taekwon | `tk_kihop` | Kihop | 5 | TK_POWER | 5 | name |
| taekwon | `tk_roundhouse` | Roundhouse Kick | 10 | TK_TURNKICK | 7 | name |
| taekwon | `tk_tornado` | Tornado Kick | 10 | TK_STORMKICK | 7 | name |
| thief | `detoxify` | Detoxify | 1 | TF_DETOXIFY | 1 | name |
| thief | `double_attack` | Double Attack | 10 | TF_DOUBLE | 10 | name |
| thief | `envenom` | Envenom | 10 | TF_POISON | 10 | name |
| thief | `hiding` | Hiding | 10 | TF_HIDING | 10 | name |
| thief | `sand_attack` | Sand Attack | 10 | TF_SPRINKLESAND | 1 | name |
| thief | `steal` | Steal | 10 | TF_STEAL | 10 | name |
| thief | `th_throw_stone` | Throw Stone | 7 | TF_THROWSTONE | 1 | candidate |
| wanderer | `lover_symphony` | Lover Symphony | 10 | WA_SYMPHONY_OF_LOVER | 5 | candidate |
| wanderer | `moonlight_serenade` | Moonlight Serenade | 10 | WA_MOONLIT_SERENADE | 5 | candidate |
| wanderer | `sorrow_dance` | Sorrow Dance | 5 | — | — | local / unresolved |
| wanderer | `swing_dance` | Swing Dance | 5 | WA_SWING_DANCE | 5 | name |
| warlock | `chain_lightning` | Chain Lightning | 10 | WL_CHAINLIGHTNING | 5 | name |
| warlock | `comet` | Comet | 10 | WL_COMET | 5 | name |
| warlock | `wl_crimson_rock` | Crimson Rock | 5 | WL_CRIMSONROCK | 5 | name |
| warlock | `wl_earth_strain` | Earth Strain | 5 | WL_EARTHSTRAIN | 5 | name |
| warlock | `wl_frost_misty` | Frost Misty | 5 | WL_FROSTMISTY | 5 | candidate |
| warlock | `wl_hell_inferno` | Hell Inferno | 5 | WL_HELLINFERNO | 5 | name |
| warlock | `wl_jack_frost` | Jack Frost | 5 | WL_JACKFROST | 5 | name |
| warlock | `wl_soul_expansion` | Soul Expansion | 10 | WL_SOULEXPANSION | 5 | name |
| warlock | `wl_summon_fire_ball` | Summon Fire Ball | 2 | WL_SUMMONFB | 2 | name |
| warlock | `wl_summon_lightning_ball` | Summon Lightning Ball | 2 | WL_SUMMONBL | 2 | name |
| warlock | `wl_summon_stone` | Summon Stone | 2 | WL_SUMMONSTONE | 2 | name |
| warlock | `wl_summon_water_ball` | Summon Water Ball | 2 | WL_SUMMONWB | 2 | name |
| warlock | `wl_tetra_vortex` | Tetra Vortex | 10 | WL_TETRAVORTEX | 10 | name |
| whitesmith | `cart_termination` | Cart Termination | 10 | WS_CARTTERMINATION | 10 | name |
| whitesmith | `maximize_power` | Maximize Power | 10 | BS_MAXIMIZE | 5 | name |
| whitesmith | `maximum_power_thrust` | Maximum Power Thrust | 10 | WS_OVERTHRUSTMAX | 5 | name |
| whitesmith | `melt_down` | Melt Down | 10 | WS_MELTDOWN | 10 | candidate |
| whitesmith | `whitesmith_cart_boost` | Cart Momentum | 10 | — | — | local / unresolved |
| wizard | `frost_nova` | Frost Nova | 10 | WZ_FROSTNOVA | 10 | name |
| wizard | `jupitel_thunder` | Jupitel Thunder | 10 | WZ_JUPITEL | 10 | name |
| wizard | `lord_of_vermilion` | Lord of Vermilion | 10 | WZ_VERMILION | 10 | name |
| wizard | `meteor_storm` | Meteor Storm | 10 | WZ_METEOR | 10 | name |
| wizard | `spell_mastery` | Spell Mastery | 10 | — | — | local / unresolved |
| wizard | `storm_gust` | Storm Gust | 10 | WZ_STORMGUST | 10 | name |
