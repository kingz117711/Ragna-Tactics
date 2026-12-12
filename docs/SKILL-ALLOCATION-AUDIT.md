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

A selected preset survives promotion when the destination exposes the identical ID or an explicitly authored successor (currently the Ninja aliases below). Existing automatic-training opt-in also continues only in those cases. An unmatched transition still defaults the build and disables auto-training; a player who did not opt in is never opted in automatically. These changes do not reset skills. Batch job-XP awards now apply training at each gained level rather than only after the entire award, matching incremental XP. The regression suite covers all current 185 builds and matching promotion transitions; offline worker compatibility must continue to be tested.

For version context, [Origin's official first-job guide](https://ragnarok-origin.com/GameIntro/GameGuideDetail/14) documents one point per job-level increase and recommended allocation, but not its internal reservation algorithm. An [Origin community Assassin guide](https://roo-global.gitbook.io/guide/job-guide/thief/assassin-lv70+) actually recommends a reset on switching builds; therefore no claim is made that every RO/Origin build can be maxed without planning or resets. Tactics' point reservation is a player-protective adaptation, not a verified copy of Origin. No rank caps, coefficients, or mobs were changed in this step.

## Reviewed Priest and Champion stage plans (2026-12-11)

Updated all three Priest presets, both High Priest presets, and the two Champion route variants that missed targets. The full-route regression checks that **all 10 Priest, High Priest, and Champion job/preset combinations** meet their authored stage goals at the job cap in both the early- and cap-promotion fixtures. The fixture still manually opts in at stages and uses matching IDs or default fallbacks; it does not establish that every possible manual history, save, player path, cloud setting, or entire late-game build is feasible.

Sources: [iRO Priest](https://irowiki.org/wiki/Priest) describes support as prioritizing resurrection, protective and party buffs, with Sanctuary as a useful option; [Origin High Priest guide](https://gamerjournalist.com/best-ragnarok-origin-high-priest-build-skill-tree/) highlights healing, Blessing, Kyrie, Sanctuary, Resurrection, Assumptio and Meditatio. [iRO Champion](https://irowiki.org/wiki/Champion) describes Asura/Zen and combo options and lists Raging Palm and Glacier at 5, Chain Crush at 10 and Zen at 1. Tactics deliberately retains its own current caps, rank-dependent mechanics and point totals pending safe save migration. For example, Tactics Zen gives charges to Palm and has ten ranks; Steel Body requires Zen 8. The reviewed targets are Tactics build decisions informed by these references, **not** assertions that RO or Origin use identical effects, prerequisite trees, builds, or budgets.

- Priest Field Support now prioritizes Sanctuary, Kyrie, Priest Blessing, Increase Agility and Resurrection; Lex Divina 5/Magnus 1 remain as the actual Tactics prerequisite for Archbishop Adoramus. In the cap fixture, Priest Blessing changes 5→10, Agility 1→10, and Magnus 10→1. This increases selected support potency but reduces this support build's Magnus damage; the separate Exorcist build retains Magnus 10. This is an allocation change for future training, not a skill coefficient nerf, and existing characters are never automatically respec'd.
- Priest Exorcist's advertised Kyrie target is 8 rather than an unaffordable 10 in that fixture, with its principal offensive/support targets unchanged. Priest Mace Fighter puts Aspersio/Mace/Blessing/Agility ahead of the one-rank Magnus prerequisite; the fixture's Kyrie rises 4→5. Low-priority Gloria is no longer falsely advertised as a target. High Priest support and exorcist no longer advertise respectively Holy Judgement 10 and Mercy 10 as if both fit alongside the five rank-10 priorities; the fixture's trained ranks remain unchanged for these two edits.
- Champion Spirit Striker retains Asura 5, Fury 5 and Asura Mastery 10. The cap fixture changes Palm 9→10 and Zen 1→10, at the cost of Chain Crush 10→8 and Glacier 10→2. This changes damage distribution: Zen empowers Palm, not Asura, in Tactics; Glacier and Chain Crush are weaker when used at those resulting ranks. Spirit Guard changes Fury 4→5 and Chain Crush 1→2 while Glacier falls 10→8; its Steel Body remains 10. No monster retune or coefficient change was made. Damage is intentionally ramped and remains under testing; measure before any retune.

After the Priest and Champion adjustments, the diagnostic reported 0 incremental/bulk differences, 79 fresh-stage/preset goal shortfalls, and final-stage goal shortfalls in 77 cap-promotion / 78 early-promotion full-route fixtures. These are not counts of confirmed broken primary builds, nor do lower counts prove overall completion: secondary/aspirational goals, cross-stage prerequisites and budget ownership still need class-by-class review. Ninja/Kagerou/Oboro in particular still need an explicit physical-versus-magic progression decision before removing their cross-job Kunai/Huuma prerequisites. The live game still stops auto-training and chooses a default on promotions without a matching preset ID; cross-stage intent and existing-save player-approved repair remain open.

**Unresolved Champion job budget difference:** current iRO's [Champion class reference](https://irowiki.org/wiki/Champion) lists Job Lv. 70 (69 earned skill points after starting at level 1), whereas Tactics caps Champion at Job Lv. 50 and its `skillPointsFor` formula gives a 50-point stage budget including the starting allocation. The reviewed Tactics build goals above are fitted to the existing Tactics budget; they do not close that version difference. Raising the job cap would affect XP curves, promotion, save validators, older readers, refund/rebuild budgets and the damage of every Champion, so do not change it without a versioned migration, balance tests and an explicit compatibility plan.

## Ninja line build-path review

The [iRO Ninja guide](https://irowiki.org/wiki/Ninja) distinguishes magic and throwing builds, with magic depending on elemental spells and throwing depending on Kunai/Huuma. These Tactics presets are inspired by those roles, not complete copies of iRO or Origin mechanics. Tactics Kunai still has a 10-rank cap rather than iRO's 5; reducing it requires the previously documented save migration. No rank cap, damage coefficient or mob was changed here.

- Ninja Elemental previously prioritized Kunai/Huuma over its listed spells. Its cap-promotion fixture had Mastery 10, Ice Spear 10, Wind Blade 8, Fire 1 and Lightning 1, plus throwing prerequisites. The revised 50-point plan has Mastery 9 and all four elemental attacks at 10 (the automatically granted first-job skill consumes a point). This increases those trained elemental damage ranks and sacrifices the previously trained physical package; choose the physical build for throwing. Existing characters are not reset.
- Ninja Throwing keeps Training/Shuriken/Kunai/Mastery 10 and Huuma 5; removing an unrelated one-rank ice goal lets Shadow Clone reach 5 rather than 4 in the cap fixture.
- Kagerou/Oboro physical goals retain the Ninja throwing prerequisite chain and prioritize the three Kunai/Huuma attacks. Early promotion does not grant unearned Ninja points: for example, the Oboro blade early fixture reaches Shuriken 5 and Sixteenth Night 9 instead of the cap fixture's 10/10. Caster goals still include some physical spillover; removing it caused staged-refund allocation regressions, so the existing caster goals were retained pending a refund-aware design. Its retained inherited/physical goals can remain short, especially after early promotion.
- Promotion now explicitly maps the duplicate Ninja Elemental and Throwing cards to the already-authored `ninja-magic` and `ninja-physical` equivalents for either Kagerou or Oboro. It carries auto-training only when the player had opted in; manual-only players remain manual. Other unrelated or unmapped job transitions keep their previous behavior. The diagnostic also maps each authored Kagerou/Oboro final preset to its Ninja magic/physical foundation, but still explicitly selects and enables training in each stage and cannot prove all live choices.

With these changes the fixture reaches all authored goals for all four Ninja and all four physical Kagerou/Oboro stage/preset combinations at the final job cap under both early- and cap-promotion scenarios. The four caster Kagerou/Oboro presets still have outstanding goals. This includes explicitly mapped Ninja foundations. The all-roster report now has 70 final-stage shortfalls in each scenario (rather than 77/78 before this review); 385 stage visits still use defaults rather than a matching or explicitly mapped final preset, including Novice. Zero incremental/bulk differences still holds in the 185 fresh-stage fixtures, with 75 fresh-stage cases missing an authored goal. These are not guarantees for different manual histories, cloud admission states, or unreviewed paths. No mob retuning was performed; the existing damage ramp remains under testing.

## Hunter, Sniper and Arch Bishop follow-up

Source review: [iRO Hunter](https://irowiki.org/wiki/Hunter) identifies Falconry, Blitz Beat and Steel Crow as core falcon skills and distinguishes trap builds; [iRO Sniper](https://irowiki.org/wiki/Sniper) distinguishes Falcon Assault and Focused Arrow Strike. [iRO Arch Bishop](https://irowiki.org/wiki/Arch_Bishop) separates support, magic and melee builds, with Praefatio, healing and the caster's Judex/Adoramus as relevant skills. The targets below are **Tactics** decisions, not a claim of exact RO or Origin mechanics. For example, Tactics Blitz Beat and Falcon Assault currently cap at 10 rather than iRO's 5; no cap was changed because existing ranks and reader compatibility require migration first.

- Hunter Falcon/Bow retains its actual 10/10 Falcon skills and makes its optional trap goal ranks match the 50-point stage: Claymore 3 and Skid 1. Hunter Trap retains Ankle/Land Mine/Claymore/Skid 5 and Steel Crow 4, still above the Tactics Falcon Assault prerequisite 3. These goal changes did not change trained ranks in the cap fixture.
- Sniper Falcon retains Falcon Assault, Focused Arrow Strike, True Sight and Mark 10, using the point previously spent on unrelated Trap Calibration: Mark rises 9→10 in the cap fixture. Wind Walk still reached 10 there even though its authored minimum is 9. Sniper Trap no longer advertises a separate Falcon Assault 10 target, but retains Calibration/Focused Arrow/True Sight/Mark 10. Existing ranks are never automatically reset.
- Arch Bishop support retains its principal heals/wards and Judex/Adoramus, with Duple and Basilica treated as lower targets so Oratio reaches 3 in the cap fixture rather than 1. The exorcist keeps Judex/Adoramus 10; Oratio is **manual-only** in Tactics and affects ordinary monsters, not elites or bosses. The Duple melee plan retains Duple 10 and raises Aspersio 1→5 in the cap fixture, no longer promising Adoramus as a primary goal. The selected exact build and previous jobs affect results; `ab-exorcist` now only requires Magnus 1 as Adoramus' Tactics prerequisite, not a promise to max Magnus after switching from a support Priest.
- In the fixture, support Duple 7→5 and exorcist Duple 8→6; damage with those secondary melee procs can fall while manually applied Oratio is stronger. The Duple build prioritizes its melee buff and may have fewer ranks for Adoramus. No skill coefficient, rank cap or mob was changed; the existing damage ramp remains under testing.

All six Hunter, six Sniper and five Arch Bishop presets reach their revised stage goals at the final job cap in the tested early- and cap-promotion histories. Full staged-refund tests pass. This is not proof of all histories, cross-stage identities, DPS, or full RO fidelity.

## Current unresolved final-stage goal inventory

Reproduce with `node scripts/audit-full-build-routes.mjs` (and `--early`). In the current fixtures, 55 of 185 job/preset combinations across these 23 jobs have at least one listed final-stage shortfall in **each** promotion mode. A shortfall may be secondary, inherited, impossible within the stage budget, or a genuine main-skill problem; classify it before changing a target. Zero shortfalls in the other jobs is not proof that those classes were fully researched or are optimal. The simulator chooses a matching or explicitly mapped foundation where available, otherwise a default, and re-enables auto training at each stage.

| Job ID | Presets with a final-stage goal shortfall |
|---|---|
| `swordsman` | `swordsman-vanguard`, `swordsman-guard` |
| `mage` | `mage-bolts`, `mage-control` |
| `archer` | `archer-volley`, `archer-trapper` |
| `thief` | `thief-assassin`, `thief-trickster` |
| `knight` | `knight-spear`, `knight-dragon` |
| `wizard` | `wizard-storm`, `wizard-control` |
| `assassin` | `assassin-katar`, `assassin-poison` |
| `lordKnight` | `knight-spear`, `knight-dragon` |
| `highWizard` | `wizard-storm`, `wizard-control` |
| `crusader` | `crusader-shield`, `crusader-spear` |
| `sage` | `sage-elemental` |
| `alchemist` | `alchemist-homunculus` |
| `paladin` | `crusader-shield`, `crusader-spear` |
| `gypsy` | `dancer-wanderer` |
| `runeKnight` | `rk-blade` |
| `warlock` | `wizard-storm`, `wizard-control`, `wl-frost-pair` |
| `sorcerer` | `sage-elemental`, `sage-enchanter`, `sorc-poison`, `sorc-fist` |
| `superNovice` | `supernovice-mix`, `sn-generalist`, `sn-survivor` |
| `gunslinger` | `gunslinger-rifle`, `gunslinger-gatling`, `gunslinger-grenade`, `gun-pistol`, `gun-rifle`, `gun-shotgun` |
| `soulLinker` | `soul-linker-support`, `soul-linker-spirit`, `sl-link`, `sl-strike` |
| `kagerou` | `ninja-magic`, `kagerou-ice` |
| `oboro` | `ninja-magic`, `oboro-illusion` |
| `rebellion` | `gunslinger-rifle`, `gunslinger-gatling`, `gunslinger-grenade`, `reb-desperado`, `reb-rifle` |

Fresh-stage diagnostics report 60/185 goal shortfalls and 0 incremental/bulk differences. The full-route audit is not an actual live player continuation: 385 stage visits use defaults instead of an explicit final-preset match or mapping (including Novice). Ninja caster/refund dependencies, selected-build continuity on unmapped promotions, safe existing-save recovery, real damage benchmarks and the wider catalog/version review remain open.

Verification note: the pre-existing `Duple Light adds Holy follow-up` test failed even against the previous route file because it checked only at the end of 15 seconds: short-lived effects had expired and the alternating physical/magic flag can flip back after an even number of procs. The test now observes the proc during the encounter without changing combat behavior. The full focused 384-test set, static build and browser build check passed after this test correction.

## Foundation and successor follow-up (2026-12-11)

The inventory above records the previous run; this section supersedes its counts. The current cap and early fixtures each report **42/185** final-stage goal shortfalls across **16 jobs**: wizard, lordKnight, highWizard, crusader, sage, alchemist, paladin, gypsy, warlock, sorcerer, superNovice, gunslinger, soulLinker, kagerou, oboro and rebellion. The fresh-stage audit reports **48/185** goal shortfalls and zero incremental/bulk differences. These counts cannot establish build quality, cross-job continuity or skill accuracy.

### Foundation budgets versus actual allocation

Reviewed the two Swordsman, Mage, Archer, Thief, Knight and Assassin targets against the Tactics per-job budget and prerequisites. These presets previously promised more ranks than could be purchased. Revised only their **secondary minimum goals to ranks they already achieved**; in both cap/early diagnostic fixtures the listed final-stage ranks did not change, and no combat improvement or DPS increase should be inferred from the 12 fewer reported shortfalls. Their existing core skills remain explicitly asserted: Bash; Mage fire/cold bolts or Frost Diver/Fire Wall; Double Strafe and Concentration plus Arrow Shower for Volley; Assassin Thief's Double Attack and Disruptor's Sand/Throw Stone; Knight Pierce/Brandish or Bowling Bash; and Assassin Katar/Sonic/Grimtooth or dagger Enchant Poison/Meteor Assault. Lower secondary ranks include Vulture's Eye 8 for Volley, and Endure 9 for Vanguard. Goal minima describe the stage specialization, not promises about an early promotion.

Sources: [iRO Wiki Classic Mage](https://irowiki.org/classic/Mage) describes bolts, Frost Diver and Fire Wall; [iRO Knight](https://irowiki.org/wiki/Knight) distinguishes spear Pierce/Brandish from Bowling Bash builds; [iRO Assassin](https://irowiki.org/wiki/Assassin) distinguishes dagger and katar skills. Tactics remains an adaptation: its Grimtooth maximum is 10 versus iRO's 5, and its Bowling Bash prerequisites differ from [iRO's](https://irowiki.org/wiki/Bowling_Bash). This review does not validate every skill's formula, cap or version.

### Targeted route continuity

- `gun-pistol` now explicitly promotes to Rebellion `reb-desperado`, preserving the selected build, existing opt-in state and learned ranks. The full-route diagnostic also chooses `gun-pistol` as that destination's Gunslinger foundation. This avoids the prior default rifle foundation in this fixture: cap promotion retains Rapid Shower 10 and Desperado 10. The early-promotion fixture retains only Desperado 4; **the current system cannot later spend the lost Gunslinger points**, so this is not a no-reset solution for early promotion. Stay through Gunslinger cap for the tested cap route. [iRO Fire Dance](https://irowiki.org/wiki/Fire_Dance) uses a pistol and has an inherited Desperado prerequisite; its iRO maximum and damage interaction differ from Tactics. No coefficient was changed.
- The diagnostic now explicitly chooses Knight/Lord Knight `knight-dragon` for the later `rk-blade` card, reaching inherited Bowling Bash 10 in both fixture modes. This is a **diagnostic foundation selection only**: the `rk-blade` card is not automatically selected on promotion, because the existing `knight-dragon` destination remains a valid same-ID build. A player must select `rk-blade` at Rune Knight. This is not evidence that choosing it only at endgame can retroactively fix a spear foundation.
- The diagnostic re-selects and enables training at each stage; it is not a literal hands-off progression test. Prior investments, differing build switches, manual allocation, and early promotions can still prevent targets. Resolving lost early-promotion points and generic successor/foundation selection requires a separate policy and safe save migration, not silently refunding ranks.

No skill coefficients, caps, mob tuning or existing saved skill ranks changed. The existing damage ramp remains under testing. The user-visible result for the 12 foundation presets is corrected goal guidance, not increased damage; the revolver successor mapping can improve inherited skills compared with the prior rifle-default route when followed from Gunslinger.

## Earlier-job catch-up implementation in progress (not enabled)

The user approved the catch-up approach. `src/job-catch-up.js` currently contains **isolated accounting only**, with `tests/job-catch-up.test.js`: records an early-promotion stage and its level/XP, lets a future integration select or pause an earlier stage, consumes a job-XP award once, returns cap overflow for the current job, and tracks earned-but-unspent earlier-job points. Nine early-promotable foundations are covered. There is no change to live promotions, skill spending, UI, offline replay or saves yet; do not describe this feature as shipped.

Integration still required before enabling it:
1. Record the actual promotion level, preserve separate stage-owned points, use earlier-job unlock levels, and route selected job XP through this ledger in `gainExp` with incremental/bulk equivalence and overflow. Integrate the ledger into both manual and automatic skill training; the current single `skillPointCarry`/refund model cannot safely account for an extra pool by itself. Do not let a point be spent on the wrong job or be spent twice.
2. Add a clear player-facing selection/progress UI, including pause and capped-stage behavior, and show earlier/current points separately. No automatic opt-in or respec.
3. Add versioned save validation/roundtrip, reader/cloud/offline compatibility and safe interaction with promotions, earlier-job rebuilds, resets, refund and selected-build planner. Older saves may not preserve the true promotion level; do not infer an entitlement or silently mint points without an explicit policy. The user said not to worry about players, but the saved state still must not corrupt or duplicate ranks.
4. Test real XP through promotion and catch-up, pooled spending, manual/auto training, stale-plan protection, chained promotions, cloud gates and worker replay, plus cap and early build routes. Add UI/browser coverage and record XP costs and the impact on progression.

### Catch-up point-spending prototype

The isolated prototype now validates the earlier skill's owner, unlock level, prerequisites, cloud rank admission and pending refund before spending a stage point. It increments inherited-rank credit at the same time as the earlier rank, leaving the current-job pool unchanged. A separate pure planner can preview the earlier stage's selected build; it does not fill unrelated skills when goals are exhausted. Shared-owner skill spending remains deliberately disabled until owner attribution is resolved. This code is **not wired into the live trainer** and its planner is not yet the live auto-training policy; normal skill slot/buff presentation and save-reader gating also still need integration.

Tests use real early-promotion simulations but manually invoke the prototype accounting and rank drafts, not live catch-up commands. In the fixture, Gunslinger Revolver promoted at 40, earned the remaining ten levels and reached Rapid Shower/Desperado 10 without resetting or spending Rebellion points. All 25 foundation presets in the level-40 first-successor fixture preserved current-job points and had matching one-level-at-a-time versus bulk prototype outcomes. This does not establish equivalence for other histories, multiple promotions, rank-admission states or save/replay paths. Auto-training at every catch-up level, rather than only after a bulk XP award, is required on integration.

### Experimental simulation integration (disabled)

The previous statement that the prototype is entirely disconnected is superseded: `src/sim.js` now has a **disabled-by-default**, test-only admission switch. When explicitly enabled in a simulation, an early promotion records the actual level and former build/auto-training choice; commands can select/pause a track or spend an owned catch-up point; job XP is redirected one level at a time, auto-training runs after each earned level, and overflow resumes current-job XP. Normal skill slot seeding is shared with ordinary training. Save decoding validates the experimental ledger, and simulation tests cover roundtrip, bulk versus incremental, pause/manual spending and a later promotion. Existing refund/rebuild/reset commands are temporarily blocked whenever an experimental ledger exists to prevent double budgets.

**Not released or available to players:** the admission switch is false by default and no player UI enables it. Offline worker admission/configuration and all cloud reader/write and conflict protocols remain unimplemented; do not enable the switch in production. Save shape validation alone does not prevent an older reader from dropping or overwriting a ledger. Earlier-job rebuild integration, safe legacy policy, full roster live tests, manual skill-tree selection, UI and player-facing copy still need implementation. The current experimental block on all skill reset operations must be replaced by a coherent accounting policy before shipping. These tests do not prove compatibility with older saves, connected cloud accounts or offline replay.

### Cloud-reader protection (experimental; catch-up still disabled)

A distinct `jobCatchUpReader=1` capability is now requested by the current authenticated transport and echoed by the Worker only alongside the cumulative rank reader. Saves containing a `jobCatchUp` ledger require that reader and the rank protocol, are validated on write, and receive the existing protected rank-row generation. The Worker denies unsupported reads, stale-reader checkpoint writes and deletes; Forge and Solo MVP state readers also check the capability before exposing affected saves. The browser refuses to sync an affected state without an acknowledged compatible reader and checkpoint support. SQLite-backed tests cover normal and v5 reads, old-client overwrite/delete attempts, Forge admission, invalid ledger rejection and profile negotiation.

This is not a complete rollout protocol: the simulation admission switch is still off, no UI or worker-replay opt-in exists, and local old-client saves, mixed deployment/rollback, legacy-history migration, Solo MVP integration tests and reset/rebuild accounting still require explicit verification. The cloud validation checks ledger shape and bounds; this client-authoritative save system does not independently prove that every XP award was earned. Do not enable the feature or promise complete old-reader protection until all deployment paths are tested, including Worker and client rollout ordering.

A SQLite-backed Solo MVP **start-admission** test also confirms that a non-capable reader is rejected before the roster is decoded. It does not cover an in-flight encounter's settlement/replay or every authoritative save-modifying route; those remain release blockers.

### Integrated catch-up: review status (supersedes experimental notes above)

The UI and replay are now wired: a compatible signed-in session can record an actual early promotion, select/pause the former-job XP track, turn its recorded build's auto-training on/off, and spend owned points through **Earlier +** in Skills. XP goes to the selected former job instead of the current job until capped, with overflow returning to the current job. Current and former pools remain separate; shared-owner skills are intentionally unavailable for earlier-point spending. A full reset and earlier-job rebuild are blocked while any catch-up stage is unfinished or has unspent points; a completed full reset removes the ledger. A current-job reset remains available. Saves predating this feature cannot establish their true promotion history and receive no inferred catch-up entitlement.

Cloud admission requires negotiated reader, skill-rank and checkpoint support. An affected save cannot be opened/imported without the compatible session, and new early promotion is blocked rather than silently losing the track if admission is absent. Browser tests cover early promotion, mobile/desktop controls, cloud save/readback, and native worker replay; compatibility-worker and authoritative MVP payout fixtures also exercise catch-up XP. This does **not** establish that rollback to an older deployed Worker or old local client is safe: the ledger shares an existing rank-row generation and an older rank-capable reader may not recognize it. A coordinated deployment and further old-reader/rollback and in-flight authoritative writer verification are required before release. Validation establishes bounded shape, not a server-side proof of XP.

The 185-preset route diagnostic above still does not model complete real-game catch-up or prove every build reaches every goal. Its 42 reported final-stage shortfalls need individual review; optional goals, preset selection and actual point budgets differ. Likewise, not all class skill caps have received a version-specific source audit. Keep this PR in draft until those items and deployment compatibility are resolved. Skill damage is already ramped and still being tested; the changes in this integration do not retune monsters or alter skill coefficients.

### 2026-12-12 — Gunslinger and Rebellion budgets; immediate catch-up

These results supersede the 42-route and Desperado 4 figures above. Run
`node scripts/audit-full-build-routes.mjs` with the following options:

| Promotion history | Final presets with an unmet target |
|---|---:|
| At cap (no flag) | 31/185 |
| At minimum level without catch-up (`--early`) | 32/185 |
| At minimum level, then immediately complete each earlier job (`--catch-up`) | 31/185 |

The third run enables admission in the diagnostic process, selects each track
through the simulation command and earns one level per XP award. Across 157
tracks (1,570 levels), no earlier points remained. The new job stayed at level
1 with zero XP and unchanged spendable points during catch-up. Final **goal
ranks** matched cap promotion for all presets; this does not compare every
non-goal rank or prove delayed, manual, cloud or rollback histories.

- Gunslinger previously targeted 75 ranks with 50 points. Preserve the chosen
  rotation and prerequisites for all Rebellion branches instead of targeting
  every off-weapon rank. Revolver now reaches Rapid Shower 10 and Desperado 7
  at 40, then Desperado 10 at cap or after catch-up. Without catch-up those
  three ranks account for the extra missing preset in the early run.
- Rebellion previously targeted 75 new ranks with 70 points. Rifle and Gatling
  stop at Dragon Tail 5; Grenade and Revolver stop at Anti-Material Blast 5.
  These are training targets, not changes to learnable caps. `gun-rifle` now
  continues to `reb-rifle` with auto-training still opt-in.
- No existing ranks are refunded. No skill coefficients or monster stats changed.
  Review the remaining 14 jobs separately; keep the rollout safeguards above.

### 2026-12-12 — Remaining 14 jobs: complete route budgets

This pass supersedes the 31-preset shortfall count. The diagnostic starts at
Novice, opts into each chosen stage, and uses the matched, mapped or default
foundation described above. It checks **1,498 final targets across 185 presets**.

| Training history | Presets missing a final target | Presets missing a rotation skill | Unspent final points |
|---|---:|---:|---:|
| Promote at cap | 0 | 0 | 0 |
| Promote early and immediately finish each earlier job | 0 | 0 | 0 |
| Promote early without catch-up | 5 | 0 | 0 |

The cap run also met every intermediate stage target. `missingRotation` checks
learned ranks independently of the target list; it does not test gear, slot
selection, timing or damage. The no-catch-up exceptions are `reb-desperado`
(Desperado 7), Kagerou's two caster presets (Kunai Explosion 4) and Oboro's
two caster presets (Kunai Explosion 8, Kunai Splash 1). All four Ninja caster
paths finish Mastery and their elemental spells before off-role attacks.

Budget decisions (preset targets only, **not** new skill caps):

- Wizard Storm finishes Jupitel Thunder rather than opening Frost Nova. Control
  keeps Meteor Storm 1 for Warlock's fire sphere. High Wizard specializes in
  Stormcraft or Stave Crasher. Warlock keeps all four summons, one enhanced
  sphere on Storm/Frost and Tetra Vortex 10.
- Sage accounts for the Cast Cancel starter and favors Ley Focus over the last
  Dispell rank. Sorcerer trims secondary Striking, Spell Fist or poison ranks
  according to the preset, not the selected rotation.
- Lord Knight keeps the spear and blade specialties separate and accounts for
  the Spiral Pierce starter on blade. Crusader and Paladin reserve the main
  shield or holy attacks before spending on alternate offense or defense.
- Gypsy support leaves Arrow Vulcan to whip. Alchemist Flora keeps Demonstration
  5. Super Novice limits the secondary Bash or Bolt to 5. Soul Linker chooses
  between full defensive support and full Estun/Esma damage.
- Kagerou and Oboro casters avoid the Huuma prerequisite chain; physical paths
  retain all three throwing skills at 10. Existing trained ranks are not reset.

Run `node --test tests/full-build-route-audit.test.js` to enforce these results.
This is not a guarantee for a late preset switch, a different foundation,
manual investments or delayed catch-up. Old-reader rollback, authoritative
settlement and version-by-version skill cap research remain separate work.

### 2026-12-12 — Save generation and settlement follow-up

This supersedes the shared-generation warning above for **new checkpoints**.
The simulation stays v1. A ledger-bearing save uses envelope v2 and its last
valid local backup is fenced with the same header, including when the prior
checkpoint predates promotion. The current client still accepts v1; the base
client cannot silently resume a stale backup over a v2 primary.

The cumulative reader still negotiates `jobCatchUpReader=1`. Cloud rows with
ledgers use `rt-card-vR:` (rank), `rt-card-vG:` (Forge) or `rt-card-vF:` (field)
so the previous Worker's unknown-generation predicate protects them even from
checkpoint-matched legacy writes and deletes. A full reset without a ledger
can return to the underlying generation. An unfinished Solo MVP pins the
reader requirement, not a second copy of the XP ledger. Native payout uses
the latest matched cloud snapshot; stale revisions conflict and a replay of
the receipt cannot pay twice.

Deploy compatible Worker and encounter code before enabling new clients.
A rollback blocks access to these rows; restore compatible readers to recover,
never strip the prefix. A Worker that predates all `rt-card-v` protections is
**not** a supported rollback target. If an experimental deployment wrote
ledgers under v6/7/8, keep compatible readers live until those rows have been
rewritten and verified; new prefixes cannot retroactively protect old bytes.

To rerun the actual rollback comparison, extract `src`, `cloudflare` and
`package.json` from `ba4971c` into a temporary directory and set
`RT_PREVIOUS_ROOT` to that absolute directory when running
`node --test tests/job-catch-up-cloud.test.js`. Without this variable the
suite covers the current Worker and simulated old requests only.
