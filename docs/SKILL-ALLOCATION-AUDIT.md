# Skill allocation audit (2026-12-11 UTC)

## Coverage and limits

The repository currently has 56 job lines with 185 playable build presets, plus Novice (which has no class build presets). `tests/build-level-progression.test.js` promotes a fresh character to each job, then exercises every preset at every job level from 1 to its cap. It checks legal and deterministic previews, each training action, point conservation, preservation of already trained ranks, caps, save round-trip at cap, and real ongoing auto-training at each job-level gain. It also checks prerequisite and build-goal structure and behavior when expanded skill-rank cloud admission is disabled. This is a synthetic progression audit: it does not prove every possible prior manual investment, refund, save version, combat effect, RO mapping or build preference. Existing broader promotion/refund tests are also needed.

The GX Katar Ripper preset previously listed Rolling Cutter before Cross Ripper Slasher. With the 0.2-second Cutter and fixed Auto Skills priority, that order can repeatedly spin without selecting Ripper. The preset now places Ripper first. Ripper waits for an existing counter, so Cutter opens, and Ripper can be used next. This does not auto-build 10 counters and does not reorder an existing player's custom slots automatically. Training goals remain Cutter before Ripper, because the latter has Cutter as a prerequisite.

## Important: allocation depends on when points are spent

Run `node scripts/audit-build-allocation.mjs` to reproduce the diagnostic. It compares a fresh character spending a selected build's points at every job level against the same initial character applying that build once at job cap. Before the future-reservation change in this PR, **44 of 185** builds had at least one different final rank. Both paths can be legal and spend their point budget: lower-rank unlocks and already-spent points constrain incremental progression. This difference affects high-priority class lines as well as other jobs.

Do not silently respec characters or present these two histories as identical. A future change needs an explicit product decision: hold points for future unlocks, preserve incremental decisions, or offer a player-approved rebuild/refund. Validate promotion, cloud reader gates, skill resets, legacy manual investments, fixed auto-skill priority, and job-stage point ownership before changing allocation policy. Damage may shift with a different trained build; do not retune mobs or remove the existing damage ramp without separately recorded measurements and approval.

In the table, `skill incremental/bulk` is the final trained rank for the two fresh-character paths; `0` means untrained. It is not a recommended refund or evidence that one path is necessarily correct.

| Job | Preset | Differences (incremental / bulk) |
|---|---|---|
| lordKnight | `knight-spear` | `concentration_knight` 8/10, `head_crush` 5/10, `parry` 7/0 |
| highPriest | `priest-support` | `assumptio` 9/10, `hp_holy_judgement` 5/0, `hp_mercy` 6/10 |
| highPriest | `priest-exorcist` | `assumptio` 9/10, `hp_benediction` 8/10, `hp_mercy` 3/0 |
| highWizard | `wizard-storm` | `hw_stave_crasher` 4/0, `hw_stormcraft` 9/10, `napalm_vulcan` 7/10 |
| highWizard | `wizard-control` | `hw_gravity_field` 9/10, `hw_stormcraft` 2/0, `mystical_amplification` 9/10 |
| sniper | `sniper-falcon` | `focused_arrow_strike` 9/10, `sniper_mark` 8/9, `sniper_trap_calibration` 3/1 |
| sniper | `sniper-traps` | `falcon_assault` 3/0, `focused_arrow_strike` 9/10, `sniper_mark` 8/10 |
| sniper | `ranger-warg` | `focused_arrow_strike` 9/10, `sniper_mark` 8/9, `sniper_trap_calibration` 3/1 |
| sniper | `ranger-trapper` | `falcon_assault` 3/0, `focused_arrow_strike` 9/10, `sniper_mark` 8/10 |
| paladin | `crusader-shield` | `gloria_domini` 3/0, `martyrs_reckoning` 5/9, `sacrifice_paladin` 4/3 |
| gypsy | `dancer-wanderer` | `gypsy_arrow_vulcan` 3/0, `gypsy_card` 8/10, `gypsy_tarot` 9/10 |
| champion | `monk-asura` | `champion_asura_mastery` 8/10, `champion_zen` 6/1, `glacier_fist` 8/10, `raging_palm_strike` 8/9 |
| champion | `sura-gates` | `champion_asura_mastery` 8/10, `champion_zen` 6/1, `glacier_fist` 8/10, `raging_palm_strike` 8/9 |
| champion | `sura-tank` | `chain_crush_combo` 3/1, `fury` 5/4, `glacier_fist` 7/10 |
| warlock | `wizard-storm` | `chain_lightning` 9/10, `wl_soul_expansion` 9/10, `wl_summon_lightning_ball` 2/1, `wl_summon_water_ball` 2/1 |
| warlock | `wizard-control` | `chain_lightning` 9/10, `comet` 9/10, `wl_summon_fire_ball` 2/1, `wl_summon_lightning_ball` 2/1 |
| warlock | `wl-tetra` | `chain_lightning` 9/10, `comet` 9/10, `wl_summon_lightning_ball` 2/1, `wl_summon_water_ball` 2/1 |
| warlock | `wl-frost-pair` | `chain_lightning` 9/10, `comet` 9/10, `wl_summon_fire_ball` 2/1, `wl_summon_lightning_ball` 2/1 |
| shadowChaser | `rogue-bow` | `manhole` 7/8, `th_throw_stone` 2/1 |
| shadowChaser | `rogue-copy` | `sc_dimensional_door` 13/14, `th_throw_stone` 2/1 |
| shadowChaser | `rogue-control` | `sc_dimensional_door` 13/14, `th_throw_stone` 2/1 |
| shadowChaser | `sc-bow` | `manhole` 7/8, `th_throw_stone` 2/1 |
| shadowChaser | `sc-dagger-menace` | `manhole` 7/8, `th_throw_stone` 2/1 |
| archBishop | `priest-support` | `ab_oratio` 2/1, `basilica` 2/1, `highness_heal` 9/10, `judex` 9/10 |
| archBishop | `priest-exorcist` | `ab_oratio` 2/1, `basilica` 2/1, `coluceo_heal` 9/10, `highness_heal` 9/10 |
| archBishop | `ab-covenant` | `ab_oratio` 2/1, `basilica` 2/1, `highness_heal` 9/10, `judex` 9/10 |
| archBishop | `ab-duple` | `ab_oratio` 2/1, `adoramus` 6/8, `aspen` 3/1, `basilica` 2/1, `highness_heal` 9/10, `judex` 9/10 |
| archBishop | `ab-exorcist` | `ab_oratio` 2/1, `basilica` 2/1, `coluceo_heal` 9/10, `highness_heal` 9/10 |
| gunslinger | `gun-pistol` | `gun_coin` 2/1, `gunslinger_pistol` 8/9 |
| soulLinker | `soul-linker-spirit` | `sl_eske` 7/10, `sl_kaahi` 3/1, `soul_link` 3/2 |
| soulLinker | `sl-strike` | `sl_eske` 7/10, `sl_kaahi` 3/1, `soul_link` 3/2 |
| kagerou | `ninja-magic` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 5/4, `ko_spell_form` 9/10, `ko_swirling_petal` 8/10, `ninja_fire` 2/1, `ninja_ice` 9/10, `ninja_lightning` 3/1, `ninja_sixteenth_night` 9/10, `nj_ice_spear` 6/4 |
| kagerou | `ninja-physical` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 9/10, `ko_shadow_snare` 9/10, `ninja_ice` 7/10, `ninja_sixteenth_night` 5/4, `nj_shuriken_training` 10/5 |
| kagerou | `kagerou-ice` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 5/4, `ko_spell_form` 9/10, `ko_swirling_petal` 8/10, `ninja_fire` 2/1, `ninja_ice` 9/10, `ninja_lightning` 3/1, `ninja_sixteenth_night` 9/10, `nj_ice_spear` 6/4 |
| kagerou | `kagerou-blade` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 9/10, `ko_shadow_snare` 9/10, `ninja_ice` 7/10, `ninja_sixteenth_night` 5/4, `nj_shuriken_training` 10/5 |
| oboro | `ninja-magic` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 5/9, `ko_spell_form` 9/10, `ko_swirling_petal` 9/10, `ninja_fire` 3/1, `ninja_lightning` 3/1, `ninja_sixteenth_night` 9/10, `nj_ice_spear` 8/4, `nj_wind_blade` 6/5, `oboro_dance` 9/10 |
| oboro | `ninja-physical` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 9/10, `ko_shadow_snare` 9/10, `ninja_shuriken` 9/5, `ninja_sixteenth_night` 5/9, `nj_shuriken_training` 10/5, `oboro_dance` 8/10 |
| oboro | `oboro-illusion` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 5/9, `ko_spell_form` 9/10, `ko_swirling_petal` 9/10, `ninja_fire` 3/1, `ninja_lightning` 3/1, `ninja_sixteenth_night` 9/10, `nj_ice_spear` 8/4, `nj_wind_blade` 6/5, `oboro_dance` 9/10 |
| oboro | `oboro-blade` | `ko_kunai_explosion` 9/10, `ko_kunai_splash` 9/10, `ko_shadow_snare` 9/10, `ninja_shuriken` 9/5, `ninja_sixteenth_night` 5/9, `nj_shuriken_training` 10/5, `oboro_dance` 8/10 |
| rebellion | `gunslinger-rifle` | `rl_anti_material_blast` 9/10, `rl_dragon_tail` 8/5, `rl_field_guard` 9/10, `rl_mass_spiral` 9/10 |
| rebellion | `gunslinger-gatling` | `rl_anti_material_blast` 9/10, `rl_dragon_tail` 8/5, `rl_field_guard` 9/10, `rl_mass_spiral` 9/10 |
| rebellion | `gunslinger-grenade` | `rl_anti_material_blast` 7/5, `rl_field_guard` 9/10, `rl_mass_spiral` 9/10 |
| rebellion | `reb-desperado` | `rl_anti_material_blast` 7/5, `rl_field_guard` 9/10, `rl_mass_spiral` 9/10 |
| rebellion | `reb-rifle` | `rl_anti_material_blast` 9/10, `rl_dragon_tail` 8/5, `rl_field_guard` 9/10, `rl_mass_spiral` 9/10 |

## Follow-up: authored goals versus achieved ranks

The diagnostic now also prints `goalShortfalls`, comparing each stage's authored goal list with the fresh incremental and bulk runs. Before future reservation was implemented, **93 of 185** stage/preset combinations had at least one authored goal below its target in the incremental run. In **42** of those, the bulk run reached at least one goal that the incremental run missed. These are not counts of broken builds, missed main skills, or proved feasible complete builds: the lists can contain secondary goals, goals from earlier jobs that the fresh promotion setup trained differently, and goals whose combined cost may exceed the budget. Likewise, success of an individual goal in the bulk path does not prove all goals are simultaneously feasible. The fixture chooses the tested build only after reaching the stage, so it is not yet a full Novice-to-endgame test of one selected build. A full-route goal and prerequisite feasibility audit is still required before claiming that any build can be completed without a reset.

### Source-checked design direction

- [iRO Wiki: Levels](https://irowiki.org/wiki/Levels): characters gain a skill point per job-level increase, reset job level on advancement, and have finite skill points. Changing jobs early can permanently forgo points. Transcendence has distinct rules. Job caps vary by class and game version; do not treat these values as universal Origin values.
- [Ragnarok Origin official first-job guide](https://ragnarok-origin.com/GameIntro/GameGuideDetail/14): one skill point per job-level increase and a recommended-build auto-distribution feature; it does not establish every class's endgame budget, skill caps, or the allocator's reservation algorithm.
- Tactics currently credits retained ranks as `skillPointCarry` at promotion, starts a fresh current-job budget, applies explicit job-level unlocks, and allocates authored goals greedily among currently legal choices. This differs from simply copying either game's full progression rules. Its routes contain target sums and prerequisites that have not been independently proven feasible.

Implementation requirements before promising complete no-reset builds: establish a versioned per-stage budget and exact, prioritized main-skill goals for each full promotion route; include prerequisite closure and ownership; prove simultaneous feasibility from a normal fresh character under actual promotion timing; train early skills only if the remaining future budget can still reach the chosen goals; expose genuinely impossible goals rather than silently reshuffling existing ranks. Test real XP progression, every promotion, early promotion where allowed, manual investments, build changes, cloud admission, saves and explicit player-approved recovery of previously spent points. Establish safe rank-cap migration before changing caps. This diagnostic is a starting point, not an implementation of those guarantees.

## Full-route XP diagnostic, first implementation slice (2026-12-11)

Run `node scripts/audit-full-build-routes.mjs > report.json` for maximum-level promotions, or add `--early` for promotion at the earliest allowed job level. For each of 185 final job/preset pairs, this diagnostic starts as a Novice, goes through real promotion commands, gains real job XP level by level, and opts into auto-training at each stage. Base level is set to 99 as a fixture shortcut; this is not an end-to-end base-XP simulation. At the time of this initial measurement, each promotion reset the selected preset to the new job default and cleared ongoing auto-training. The new same-ID continuation described below now preserves both when applicable; unmatched promotions still reset to the default and stop auto-training. The diagnostic deliberately reselects the final preset ID at a stage if that same ID is available, otherwise uses the stage's default, and explicitly re-enables training. This diagnostic explicitly enables training at each stage, including unmatched promotions; it does **not** mean live gameplay carries the choice across unmatched stages.

There are 687 stage visits in either run, with 298 matching the final preset ID (including final stages) and 389 default-stage fallbacks, including Novice. Of the 185 routes, 92 have at least one final-stage authored goal shortfall in each run. At least one stage goal is short on 147 cap-promotion routes and 178 early-promotion routes. No points remained unspent at promotion in these particular runs. Stage goals may be aspirational, include inherited skills or be mutually unaffordable; these figures are not a count of builds proven broken or DPS loss. Matches by ID and default fallbacks are only a reproducible approximation until cross-stage intent is explicitly authored. Runs exclude build changes, manual skill choices, early base-level promotion effects and cloud admission disabled. `tests/full-build-route-audit.test.js` checks that both modes cover the roster and traverse real class parents; it is not a test that builds meet their goals.

### Continuation order

1. Author explicit cross-stage build identities, main vs optional goals, and a supported promotion-level target; ID equality/default fallback is not sufficient. Include missing prerequisite closure, per-stage point ownership, and the starting rank granted on promotion. Report combinations that cannot afford all mandatory goals, rather than silently calling them complete.
2. Add a deterministic future-budget-aware allocator and regression tests showing each feasible mandatory goal is reached at the specified endpoint via real XP, without exceeding that stage's budget. Test early promotion separately: do not promise points the player chose not to earn.
3. Decide and implement player-visible consent/selection behavior for promotions: the current code preserves explicitly selected matching preset IDs and their existing auto opt-in, but still clears auto-training and resets the build for unmatched promotions. Do not silently enable an unrelated build. Ensure offline workers use the same canonical behavior.
4. Provide an explicit preview and player-confirmed recovery for existing ranks, accounting for cloud compatibility and refunds. Never auto-respec. Do not change rank caps until reader compatibility and migration are covered. Keep the current damage ramp and record DPS changes separately.

## Current-job reservation and matching promotion continuation

The selected combat-build planner now previews the existing authored allocation at the **current job's cap** while preserving already trained ranks. At the current level it only spends into ranks present in that preview, holding points when those ranks are not unlocked yet. It recalculates as the character levels, changes a build or manually invests points; it never removes a rank. Legacy training-only cards and staged refund allocation retain their prior policy. The cloud rank-admission gate applies to both previews. This is not an optimizer, does not certify the authored goals are affordable, and cannot reserve points for a different job or repair prior investments. The cap preview's existing goal ordering and prerequisite choices still require class-by-class review.

The training preview identifies currently held points. A promotion command refuses to discard points held by enabled auto-training; the player may keep levelling or manually allocate those points for an early promotion. Disabling auto-training preserves the existing manual promotion behavior. Points can be temporarily unspent to preserve a later current-job goal.

After this change, `audit-build-allocation.mjs` reports **0 incremental-versus-bulk rank differences** in its 185 fresh-stage fixtures (previously 44), with 87 stage/preset cases still short of at least one authored goal. The full-route diagnostic reports 85 cap-promotion and 86 early-promotion cases with at least one final-stage shortfall. These are synthetic fixtures, not proof of completeness, optimality, or DPS, and comparisons use the approximate stage selections described above. Goal feasibility, meaningful goal classification, future-job planning, earlier job rank ownership, existing-save recovery, and rank cap fidelity remain unfinished.

An explicit selected preset ID now survives promotion **only** if the destination job exposes the identical preset ID. Existing automatic-training opt-in also continues only in that case. An unmatched transition still defaults the build and disables auto-training; a player who did not opt in is never opted in automatically. These changes do not reset skills. Batch job-XP awards now apply training at each gained level rather than only after the entire award, matching incremental XP. The regression suite covers all current 185 builds and matching promotion transitions; offline worker compatibility must continue to be tested.

For version context, [Origin's official first-job guide](https://ragnarok-origin.com/GameIntro/GameGuideDetail/14) documents one point per job-level increase and recommended allocation, but not its internal reservation algorithm. An [Origin community Assassin guide](https://roo-global.gitbook.io/guide/job-guide/thief/assassin-lv70+) actually recommends a reset on switching builds; therefore no claim is made that every RO/Origin build can be maxed without planning or resets. Tactics' point reservation is a player-protective adaptation, not a verified copy of Origin. No rank caps, coefficients, or mobs were changed in this step.

## Reviewed Priest and Champion stage plans (2026-12-11)

Updated all three Priest presets, both High Priest presets, and the two Champion route variants that missed targets. The full-route regression checks that **all 10 Priest, High Priest, and Champion job/preset combinations** meet their authored stage goals at the job cap in both the early- and cap-promotion fixtures. The fixture still manually opts in at stages and uses matching IDs or default fallbacks; it does not establish that every possible manual history, save, player path, cloud setting, or entire late-game build is feasible.

Sources: [iRO Priest](https://irowiki.org/wiki/Priest) describes support as prioritizing resurrection, protective and party buffs, with Sanctuary as a useful option; [Origin High Priest guide](https://gamerjournalist.com/best-ragnarok-origin-high-priest-build-skill-tree/) highlights healing, Blessing, Kyrie, Sanctuary, Resurrection, Assumptio and Meditatio. [iRO Champion](https://irowiki.org/wiki/Champion) describes Asura/Zen and combo options and lists Raging Palm and Glacier at 5, Chain Crush at 10 and Zen at 1. Tactics deliberately retains its own current caps, rank-dependent mechanics and point totals pending safe save migration. For example, Tactics Zen gives charges to Palm and has ten ranks; Steel Body requires Zen 8. The reviewed targets are Tactics build decisions informed by these references, **not** assertions that RO or Origin use identical effects, prerequisite trees, builds, or budgets.

- Priest Field Support now prioritizes Sanctuary, Kyrie, Priest Blessing, Increase Agility and Resurrection; Lex Divina 5/Magnus 1 remain as the actual Tactics prerequisite for Archbishop Adoramus. In the cap fixture, Priest Blessing changes 5→10, Agility 1→10, and Magnus 10→1. This increases selected support potency but reduces this support build's Magnus damage; the separate Exorcist build retains Magnus 10. This is an allocation change for future training, not a skill coefficient nerf, and existing characters are never automatically respec'd.
- Priest Exorcist's advertised Kyrie target is 8 rather than an unaffordable 10 in that fixture, with its principal offensive/support targets unchanged. Priest Mace Fighter puts Aspersio/Mace/Blessing/Agility ahead of the one-rank Magnus prerequisite; the fixture's Kyrie rises 4→5. Low-priority Gloria is no longer falsely advertised as a target. High Priest support and exorcist no longer advertise respectively Holy Judgement 10 and Mercy 10 as if both fit alongside the five rank-10 priorities; the fixture's trained ranks remain unchanged for these two edits.
- Champion Spirit Striker retains Asura 5, Fury 5 and Asura Mastery 10. The cap fixture changes Palm 9→10 and Zen 1→10, at the cost of Chain Crush 10→8 and Glacier 10→2. This changes damage distribution: Zen empowers Palm, not Asura, in Tactics; Glacier and Chain Crush are weaker when used at those resulting ranks. Spirit Guard changes Fury 4→5 and Chain Crush 1→2 while Glacier falls 10→8; its Steel Body remains 10. No monster retune or coefficient change was made. Damage is intentionally ramped and remains under testing; measure before any retune.

After these goal and priority adjustments the current diagnostic reports 0 incremental/bulk differences, 79 fresh-stage/preset goal shortfalls, and final-stage goal shortfalls in 77 cap-promotion / 78 early-promotion full-route fixtures. These are not counts of confirmed broken primary builds, nor do lower counts prove overall completion: secondary/aspirational goals, cross-stage prerequisites and budget ownership still need class-by-class review. Ninja/Kagerou/Oboro in particular still need an explicit physical-versus-magic progression decision before removing their cross-job Kunai/Huuma prerequisites. The live game still stops auto-training and chooses a default on promotions without a matching preset ID; cross-stage intent and existing-save player-approved repair remain open.
