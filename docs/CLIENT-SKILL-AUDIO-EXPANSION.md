# Skill sound review

The previous all-skills review left 85 of 346 active skills without a standard cast route. This update adds 50 client-backed sound routes and 34 original sounds made for Tactics. Sand Attack keeps its existing original Blind sound on a successful new Blind application. Envenom likewise keeps its original Poison sound on a new application, not when refreshing it. None of the 346 active skills is silent on its intended trigger in the field audit. Passive skills are outside this count.

## Still without a verified original

These 34 skills play individually authored Tactics sounds in this review build. These are not claimed as Ragnarok audio. Some Tactics skill names have no confirmed counterpart in those clients. For the others, an exact isolated recording, a verified native mapping, or a source WAV is needed to replace the authored cue.

| Skill | Job ID | Skill ID |
| --- | --- | --- |
| Arm Cannon | mechanic | arm_cannon |
| Benediction | highPriest | hp_benediction |
| Blood Sucker | genetic | gen_blood_sucker |
| Cluster Bomb | ranger | cluster_bomb |
| Corrosive Flask | creator | corrosive_flask |
| Counter Slash | guillotineCross | gx_counter_slash |
| Cultivate Plant | creator | cultivate_plant |
| Curse Explosion | soulReaper | sre_curse_explosion |
| Dagger Ambush | stalker | dagger_ambush |
| Dark Claw | guillotineCross | gc_dark_claw |
| Earth Grave | sorcerer | so_earth_grave |
| Enchant Blade | runeKnight | rk_enchant_blade |
| Encore | clown | performer_encore |
| Esha | soulReaper | sre_esha |
| Fire Dance | rebellion | rl_fire_dance |
| Full Moon Kick | starEmperor | se_full_moon_kick |
| Holy Judgement | highPriest | hp_holy_judgement |
| Lunar Stance | starEmperor | se_lunar_stance |
| New Moon Kick | starEmperor | se_new_moon_kick |
| Oratio | archBishop | ab_oratio |
| Poisoning Weapon | guillotineCross | gx_poisoning_weapon |
| Poisonous Smoke | guillotineCross | gx_poison_smoke |
| Praefatio | archBishop | praefatio |
| Round Trip | rebellion | rl_round_trip |
| Shadow Snare | kagerou | ko_shadow_snare |
| Shadow Spell | shadowChaser | sc_shadow_spell |
| Soul Curse | soulReaper | sre_soul_curse |
| Spirit Transfer | professor | professor_spirit_transfer |
| Spirit Ward | professor | professor_spirit_ward |
| Target Mark | sniper | sniper_mark |
| Venom Edge | assassinCross | ac_venom_edge |
| Vulcan Arm | mechanic | vulcan_arm |
| Warg Dash | ranger | ranger_warg_dash |
| Weapon Blocking | guillotineCross | gx_weapon_blocking |

## Client-backed recoveries

Ragnarok Online PC and RagnaGo archive mappings were checked. Shared samples are included only when the client mapping or recording supports the relationship. One cue (Axe Tornado) uses an isolated recorded client effect, not the raw source WAV. Performer audio may be shortened; the assets manifest and mapping data document those changes. Official Ragnarok Origin material was checked, but yielded no exact isolated additions. Where effect-phase evidence was unavailable, timing in Tactics is not represented as original.

References: [PC client skill/effect mapping](https://assets.latam-tools.com.br/effect/skill-map), [PC client effect table](https://assets.latam-tools.com.br/effect/table), [isolated effect captures](https://github.com/lukasrmattos/ragnarok_effects_list/blob/577ad9b7478b28ee76e85d236e2f12dab86e4d26/effects.json), [official Origin patch notes](https://roglobal.com/news/988). See [mapping data](../src/verified-client-audio-expansion.json) for sample-level provenance and SHA-256 and the [asset manifest](../public/assets/ro-combat-audio/manifest.json) for pinned output bytes.

| Skill | Client skill ID | Evidence | Sample |
| --- | --- | --- | --- |
| Axe Boomerang | 2278 | PC skill map effect 774, capture soundAssets explicit shared WAV | `shield-chain-ragnago.wav` |
| Axe Tornado | 2280 | NC_AXETORNADO effect 1495 | `client-capture-1495.wav` |
| Cart Momentum | 387 | direct shared clip and effect 391 | `ef_incagility.wav` |
| Chain Crush Combo | 372 | RagnaGo skill 372 effect 512 at 704ms | `chain-crush-ragnago.wav` |
| Chaos Panic | 2301 | direct WAV and ground effect 827 | `chaospanic.wav` |
| Chase Walk | 389 | RagnaGo skill 389 initiation effect 1195; PC effect 501 shared WAV | `ef_beginspell.wav` |
| Counter Instinct | 390 | direct shared clip and effect 392 | `counter-instinct-392.wav` |
| Deadly Infection | 2291 | direct WAV | `deadlyinfect.wav` |
| Deep Sleep Lullaby | 2422 | effect 858 | `deep-sleep-lullaby-858-intro.wav` |
| Demonic Fire | 2485 | original PC WAV named for this exact skill; legacy effect 916 did not bind audio in capture | `demonic-fire-client.wav` |
| Detonator | 2237 | PC 2237 -> effect 750; capture explicit shared WAV | `ac_concentration.wav` |
| Dimensional Door | 2300 | ground effect 825 | `dimension.wav` |
| Dragon Combo | 2326 | direct WAV | `sr_dragoncombo.wav` |
| Earth Shaker | 2328 | direct WAV plus effect 888 | `sr_earthshaker.wav` |
| Fallen Empire | 2329 | direct WAV | `sr_fallenempire.wav` |
| Fatal Menace | 2284 | PC modern fatalmenace capture effect 1395; explicit shared WAV (contact) | `ef_bash.wav` |
| Finger Offensive | 267 | effect 265 | `finger-offensive-265.wav` |
| Glacier Fist | 371 | effect 377 | `fury-ef261.wav` |
| Gloomy Day | 2425 | effect 847 | `gloomy-day-847-intro.wav` |
| Gloria Domini | 367 | RagnaGo skill 367 effect 365 | `gloria-domini-ragnago.wav` |
| Gravity Field | 484 | RagnaGo skill 484 ground effect | `wizard_earthspike.wav` |
| Illusion Doping | 5003 | direct WAV and effect 1049 | `gn_illusiondoping.wav` |
| Lover Symphony | 2351 | RagnaGo skill 2351 named cue | `lover-symphony-ragnago-intro.wav` |
| Magic Strings | 321 | effect 288 | `song-of-bravery-ef288-intro.wav` |
| Marionette Control | 396 | PC 396 -> effect 395; uniquely recovered by round-trip from captured soundAssets | `soul-change-ef384.wav` |
| Martyr’s Reckoning | 368 | RagnaGo skill 368 effect 366 at 352ms, existing original | `sacrifice-paladin-366.wav` |
| Maximum Power Thrust | 486 | direct shared clip and effect 128 | `black_overthrust.wav` |
| Moonlight Serenade | 2352 | RagnaGo skill 2352 named cue | `moonlight-serenade-ragnago-intro.wav` |
| Piety | 2322 | direct WAV | `lg_piety.wav` |
| Pinpoint Attack | 2312 | direct WAV | `lg_pinpointattack.wav` |
| Poison Buster | 2448 | original PC WAV named for this exact skill, independent captured 923 visual only | `poison-buster-client.wav` |
| Power Swing | 2279 | PC modern Power Swing effect 1702; isolated capture waveform matched wizard_fire_pillar_b, correlation .971 | `wizard_fire_pillar_b.wav` |
| Raging Palm Strike | 370 | hit effect 376 | `raging-palm-strike-376.wav` |
| Rapid Smiting | 480 | RagnaGo skill 480 contact effect 520 | `shield-chain-ragnago.wav` |
| Slim Potion Pitcher | 478 | RagnaGo skill 478 named slim_pitcher ground effect; SHA-256 verified | `slim-potion-pitcher-client.wav` |
| Song of Mana | 2427 | ground effect 868 | `song-of-mana-868-intro.wav` |
| Sonic Wave | 2002 | effect 832 | `soul-destroyer-ef361.wav` |
| Soul Expansion | 2202 | PC captured legacy Soul Expansion impact 730; uniquely decoded shared original WAV | `stave-crasher-latam.wav` |
| Spell Fist | 2445 | original PC WAV named for this skill; captured shared generic initiation separately | `spell-fist-client.wav` |
| Spore Explosion | 2481 | original PC WAV named for this exact skill; use at explosion | `spore-explosion-client.wav` |
| Stave Crasher | 365 | effect 380 | `stave-crasher-latam.wav` |
| Striking | 2451 | original PC WAV named for this exact skill; source timing unavailable | `striking-client.wav` |
| Tarot Card of Fate | 489 | RagnaGo skill 489 direct on-use | `tarot-fate-ragnago.wav` |
| Vacuum Extreme | 2453 | original PC WAV named for this exact skill, independent captured 921 visual only | `vacuum-extreme-client.wav` |
| Varetyr Spear | 2454 | RagnaGo skill 2454 effect 930 shared; waveform verified in PC captures 930 and 1561 | `gloria-domini-ragnago.wav` |
| Venom Splasher | 141 | direct WAV and effect 129 | `assasin_venomsplasher.wav` |
| Warmer | 2452 | effect 929 | `warmer-latam.wav` |
| Wind Cutter | 2005 | PC Wind Cutter capture effect 1690; explicit shared WAV | `wind-cutter-1690.wav` |
| Windmill Rush | 2381 | RagnaGo skill 2381 named cue | `windmill-rush-ragnago-intro.wav` |
| Zen | 401 | RagnaGo skill 401 initiation effect 12; shared WAV | `ef_beginspell.wav` |

## Validation

Run `node scripts/audit-combat-cues.mjs --full` for the per-skill field report, and `npx playwright test tests/browser/client-skill-audio-expansion.spec.js` for browser playback/decoding of all 84 additions. The audit watches actual committed skill events and distinguishes active skills, audio routes, and multi-hit presentation. No skill damage or balance was changed.
