# Balance research, confirmed owner decisions and implementation handoff

**Current scope:** research plus manual revival, field-hunt roster unlocks and tokens, three experimental insignias and the four-MVP playtest baseline described below. Other balance systems and the research models remain unimplemented prototypes. This document supersedes conflicting recommendations in `V2-PROPOSAL.md` and `PROPOSAL.md`; those files are kept for historical research. Do not present a research-only trial as a feature already working in game.

## 1. Confirmed owner decisions

1. The target for one **independently farming** character to reach Base 150 is about **three weeks** when deployed for **4h offline + 4h active field farming per day** (approximately **168 credited hours**). Early leveling can be fast. The current four-hour offline *settlement* cap is concurrent across all maps, not a 4h daily EXP cap. No daily cap was requested. Time in town, deaths and bosses affect actual progression; player behavior can exceed 8h/day.
2. Use an RO-inspired party EXP split and anti-carry system. Allow EXP sharing at a **20 Base-level contributor gap** (inclusive); 21+ is outside sharing eligibility. Allow stronger builds to help characters within the 20-level gap. The player also approved the earlier monster-level EXP modifiers; these are independent of the party gap. **Only EXP is penalized**, not ordinary crafting materials. High-level players must be able to return to old maps for insignia.
3. Tune individual normal monster species using Ragnarok identity and stats as references; don't set all monsters of a level to identical HP/ATK/EXP. Starting in midgame, account for high refinement (up to +20), skills and buffs. Tune elites/minibosses around those species, avoiding accidental double scaling. Miniboss tokens for non-exclusive map gear/new rewards are approved.
4. When defeated, a character **lies at the location of death**. Player clicks to revive **in place, free**. An Acolyte-line character should be able to learn/use an automatic party-revival skill so the party can continue farming. For an **active MVP fight**, free manual revive is subject to a **per-character cooldown**; duration is not approved yet. In ordinary fields free manual revive is not subject to the proposed MVP-specific cooldown. A solo owner must be able to recover their last fallen character.
5. Remove MVP kills as roster unlock prerequisites; replace with hunt/mission goals. MVPs should be hard mid/end-game content but still clearable by a solo owner controlling a character party. Add **more MVPs on existing live farming maps**; they must be **active-play only, never fought or rewarded during offline settlement**.
6. For the initial four-MVP baseline, **double HP only** from V2's most recent strong-trial table and **keep that table's ATK unchanged**. This baseline is for testing and can change after owner's manual testing; the owner did not approve doubling ATK.
7. Each eligible owner has independent MVP loot and tokens; their owner EXP award is split across participating characters subject to anti-carry. Owner approved the proposed 10-minute rewarded-clear cooldown, unlimited unrewarded attempts and a deterministic token exchange direction. Final reward probabilities/prices require testing. MVP cards/equipment are long-term goals.
8. Add more farmable insignia as mid/end-game content. Existing old maps must remain useful. A recipe should take **several days to a week for a developed roster working concurrently**, not one character in isolation. Put the example recipe in as a proposed baseline for later manual testing, not as evidence of a finished feature.
9. Lv 150 is the start of endgame: insignia, +20 gear, boss cards and equipment, future affix expansion, future dungeon tower and co-op bosses. Multiplayer is future work and current local sim/save are not secure.

## 2. Three-week projection and limitations

`v2-level-projection.csv` contains every level and `v2-progression.mjs` regenerates it. It is an **analytical target**, assuming one appropriately geared solo character averages 8 normal-equivalent kills/minute at every level, including travel and all field reward types; no XP from MVPs, quests, bounties or assignment bonuses. It is not a measured playthrough. At that assumption 1→150 requires 214,350,166 Base XP; current game is 325,001. Both the reward distribution and requirement curve must be fitted together, and the actual relative value has no independent significance.

| Level | Target hours | Approximate days at 8 credited h/day |
|---:|---:|---:|
| 10 | 0.15 | 0.02 |
| 20 | 0.69 | 0.09 |
| 40 | 4.00 | 0.50 |
| 60 | 11.39 | 1.42 |
| 80 | 24.67 | 3.08 |
| 99 | 45.66 | 5.71 |
| 100 | 47.04 | 5.88 |
| 120 | 82.10 | 10.26 |
| 140 | 134.01 | 16.75 |
| 150 | 168.00 | 21.00 |

No end-to-end simulation with promotions, budgets, deaths, automatic revival, map changes or MVP time has been performed. A single average kill rate is not representative of all classes: do not deploy the analytical curve as tested balance. Job EXP uses its own curve and tier reset; current requirements (Job 1→40 only 2,652 EXP) will be too small under larger monster rewards. Use the tier goals in V2 as a hypothesis and test real progression.

## 3. RO-inspired EXP specification and tests

Reference: [iRO Wiki](https://irowiki.org/wiki/Experience) documents a 15-level range and +20% total pool per additional party member in its ruleset; the older [official RO guide](https://www.playragnarok.com/gameguide/howtoplay_basicsystem05.aspx) describes a different 10-level/attacker formula. [Ragnarok Origin community research](https://gamingph.com/2023/04/all-monsters-and-calculator-exp-tool-for-ragnarok-origin-roo-guide/) reports a different bonus and is explicitly approximate/version-specific. The **20-level threshold** is Ragna Tactics' owner-approved choice, not a claim about official RO.

Field pool: `baseOrJobExp × (1 + .20 × (eligibleCount − 1)) / eligibleCount`, then apply each recipient's monster-gap modifier. Eligible recipients must be alive, in the party, same map/in range and within **20 levels** of the encounter's highest-level meaningful contributor. Record actual meaningful damage, tanking and support contributions over the encounter, including help from outside party, pets, DOTs and AoE; MVP and field ownership must be future server-authoritative. Don't let an unrelated stranger grief a hunt by tagging it: lock encounter participation to consenting owners and reject or explicitly handle unsolicited contributions. Include support without requiring direct damage.

Monster level relative to recipient: +0..+10 or −0..−5 → 100%; +11..+15 → 50%; +16 or more → 0%; −6..−15 → 75%; −16..−30 → 35%; −31 or less → 10%. The **party gap** and **monster gap** are separate: two party members 20 apart can be within the sharing range but the lower one still gets 0 EXP from a monster 16+ above them. Example Lv 70 + Lv 50 hunting Lv 60: pool 1,200 for 1,000 normal XP, shares **450 / 600**, since Lv 70 receives 75% of its 600 share. Against a Lv 70 monster, the Lv 50 share is 0. At character levels 71/50 the Lv 50 receives 0 for that encounter due to the 21-level contributor gap. Loot materials are not reduced by these multipliers. See `v3-party-examples.csv` and `v3-party-model.mjs`.

The candidate 1.5× field EXP/min rate limiter in V2 was only an optional idea; **it was not approved and must not be implemented by default**. Do not add daily caps or an EXP tax to insignia materials. Owner accepts carries within 20 levels. A high-level kill outside party can currently bypass a party-only check unless encounter contributor data is explicitly tracked. The current `kill()` has no such tracking or gap rule.

Map level consistency is a blocker: Pyramid 3F contains Lv 17 Zombie, Clock 3F has Lv 37 Arclouse, and Abyss 3F Lv 40 Deleter despite much higher atlas bands. Review maps and author explicit map-specific variants/placements/levels before activating monster-gap penalties, preserving original stable IDs and their old-map farm uses. For MVP owner awards, divide among that owner's participating characters, then apply challenge-level and contributor protections per recipient; ineligible portions are not reallocated. This is a proposal requiring exploit and support-player tests.

## 4. Field stress tests and the four-hour offline check

Previous 360 × 2-minute and 108 × 10-minute snapshots are in `v2-fields.jsonl` and `v2-fields-long.jsonl`; methods and class/gear profiles are documented in V2. Prototype monster buffs varied by species' existing values but were blanket level-band multipliers **for stress testing only**. The candidate killed several +4 builds quickly, while +20 + artificially sustained 30% ATK builds survived more easily. Those buffs are **rejected as ship-ready**, not final species tuning. Full audits of 165 currently map-associated species are in `v2-species-prototype.csv`; it includes retinue-associated rows and is not an implementation-ready monster catalog.

A new test ran actual `settleOffline(..., 14400)` with one seed (11) per case, fixed Lv 100, Juno field, +4 gear, rank-1 signature skills, 10 starting potions, auto retreat disabled and EXP set to zero in memory so level-up heals don't skew comparisons. The scenario used the **pre-increment death rules**, not the new manual revival feature. Kills/min uses the entire 4h elapsed window, including time after death; under those old rules deaths returned to camp. One seed, artificial static level and minimal builds do not represent normal play.

| Rules | Class | 4h kills | End state |
|---|---|---:|---|
| Current | Rune Knight | 424 | dead at camp |
| Current | Ranger | 4,381 | alive on map |
| Current | Warlock | 624 | dead at camp |
| Stress candidate | Rune Knight | 9 | dead at camp |
| Stress candidate | Ranger | 1,579 | alive on map |
| Stress candidate | Warlock | 8 | dead at camp |

Reproduce: `LEVELS=100 PROFILES=mid+4 SECONDS=14400 SEEDS=1 OFFLINE=1 node tools/balance-research/v2-fields.mjs`. These are diagnostic, not four-hour balance acceptance tests: automatic revive, valid progression, potions, skill points, builds, authored species values and multiple seeds remain to test. Result confirms the stressed field curve and the 168h progression target are **not ready to be wired into production**.

## 5. On-map MVP plans and doubled-HP experiments

User chose **MVPs on existing live farming maps**, not separate-only encounters. This is not supported yet: existing MVP reset, telegraphs, victory hook and offline skip assume `MAPS[mapId].boss`; the renderer also recognizes bosses through that map flag. A boss added to an ordinary field without new encounter logic could be fought/rewarded offline. Never simply insert an MVP into an ordinary species array.

Candidate new region encounters, to be individually researched and tested, not currently MVP content:

| Candidate | Existing location | Current reality / integration warning |
|---|---|---|
| Eddga | Payon Tiger Foothills | `eddgaBoss` is already a **miniboss**, not an MVP |
| Drake | Corsair Captain’s Quarters | `drake` is already a **miniboss** |
| Dark Lord | Glast Heim Churchyard | `darkLord` is already a **miniboss** |
| Hatii | Ice Titan’s Pillar | `hatii` is already a **miniboss** |
| Ifrit | Thor Volcano Core | `ifrit` is already a **miniboss** |
| Gloom Under Night | Sanctuary Inner Chancel | `gloomUnderNight` is already a **miniboss** |

Author distinct MVP variants/stable IDs without silently transforming or removing existing minibosses, their token opportunities or achievements. Confirm native sprite/action availability and license, MVP card/equipment source and fit, map geometry, intended mechanics and challenge-level labels. These boss identities are inspired by Ragnarok, e.g. [Eddga](https://ratemyserver.net/index.php?mob_id=1115&page=re_mob_db); raw RO numbers are not assumed compatible. Additional MVPs are proposals; no spawn or card is implemented by this PR.

**Required lifecycle design:** keep the normal map and its non-boss farming alive; introduce an explicit active-only MVP encounter/spawn flag and owner/participant consent. Warn players before dangerous encounters and allow avoidance/retreat. On background/offline settlement remove or suspend the MVP *before any offline ticks*; clear target/threat/telegraph safely; no offline MVP damage, XP, token, loot, cooldown progression exploits or state duplication. Define safe reset/full-HP and re-entry semantics, including switching maps, disconnects, all-dead, save/load and multi-owner future syncing. Normal map farming must still settle concurrently for its four-hour cap. Implement and test same-world visual distinction, telegraphs, engagement and personal reward accounting instead of reusing the boss-map-only checks. Manual revival cooldown interacts with the encounter even while all characters are down; don't accidentally end/restart it to clear cooldown or rewards.

### Owner-chosen doubled HP baseline: measured test results

`MODES=candidate HP_SCALE=5 ATK_SCALE=1.3 FIGHT_LIMIT=600 node tools/balance-research/v2-bosses.mjs` reproduces `v3-bosses-double-hp.jsonl`. Three seeds per boss/team size. These constructed +4 teams start with a healer with Heal 5 and Blessing 5, normal signatures otherwise, no manual orders, no modeled revival; XP disabled in memory. First-hit combat duration sampled once per second. Boss skills/adds are **current**, not improved. User baseline is twice the prior hard-test HP, with unchanged ATK:

| Boss | HP / ATK | 3-character first-hit duration | 5-character duration | Outcome |
|---|---:|---:|---:|---|
| Baphomet | 400,000 / 111 | 213–218s | 154–157s | all 6 won, no deaths |
| Phreeoni | 650,000 / 150 | 271–274s | 202–204s | all 6 won, no deaths |
| Thanatos | 1,750,000 / 351 | 206–213s | 177–178s | all 6 won, no deaths |
| Eremes | 2,500,000 / 403 | 295–300s | 264–424s | all 6 won; 1 death in one five-character trial |

A further 24 trials with the support character's **healing disabled** (`NO_HEAL=1`) also produced 24/24 wins and no deaths; it kept Blessing and Holy Light, and there was still no manual intervention. The exact five-person Eremes outcome differed (three no-heal results 265–266s), demonstrating seed/path/AI variability rather than proving healing hurts. Results: `v3-bosses-noheal.jsonl`. These samples say the HP baseline is longer but **does not yet demonstrate tactical difficulty**; current Baphomet/Phreeoni telegraphs use fixed 50/75 and 110/shared-180 damage, independent of boss ATK. Improve readable mechanic consequences and counterplay as separate tested changes; do not change the owner-selected HP baseline behind their back. The four boss HP/ATK playtest baseline is now implemented on the existing boss maps; additional on-map MVPs, improved mechanics and owner-based rewards remain unimplemented and require further playtesting.

Maintain owner-approved personal loot and 10-minute rewarded clear cooldown; atomic per-owner encounter/reward IDs, meaningful participation, no reset/respawn farming or double reward. Suggested initial owner Base/Job budgets in V2 are provisional. Do not remove existing cards/relics or slots. Co-op scaling in V2 remains untested, not authorized server implementation.

## 6. Death and revival: implementation contract and asset blocker

**First production increment:** defeated field characters remain at their saved position, are excluded from combat and ordinary healing, and may be selected via the field or roster and revived by the Party tab's **Revive** button. The free manual command restores provisional 30% max HP, preserves SP and location, resumes farming and does not revive unselected party members. Group revive is atomic if anyone is on cooldown. On existing live boss maps, the first manual revive is immediate and subsequent revives have a provisional per-character 60-second simulation-time cooldown persisted in saves. Regular fields have no such cooldown. Older down-at-camp saves remain recoverable at camp; boss parties still return to camp when offline settlement starts and cannot fight bosses offline. The field currently shows a selectable **Fallen** marker, not a lying sprite. This is a functional interim marker, not fulfillment of the requested death pose. Current skill catalog has no Resurrection skill; automatic Acolyte revival is not implemented. [RO's Priest Resurrection](https://ratemyserver.net/index.php?jid=8&page=skill_db) provides inspiration, but the owner asked for the Acolyte class tree and free manual revival; avoid asserting an exact RO rule.

Proposed candidate specification, subject to balance/manual review: preserve `mapId`, x/y, direction, equipment, party and farming assignment when HP reaches zero; clear attacks/casts/target/threat, persist `status='down'`, prevent movement, EXP and targeting as living, and visibly render the corpse. Provide an accessible roster/sheet and field control issuing one **validated** revive command; free manual revive in place restores an initial trial 30% HP, preserves SP as an explicitly chosen policy, and resumes a valid prior farming/party order. In a live MVP, first manual revive may be immediate but later manual revives per character use a candidate **60-second** cooldown measured from last successful MVP manual revive; only the cooldown concept, not 60 seconds or 30% HP, was approved. Keep cooldown through save/load and reconnect; test across death, reset and all-dead. Do not accidentally restrict ordinary-map free manual revival.

Acolyte-line auto revival should be a **learnable** skill inherited through the job tree, not a free passive on every character. A test candidate is 40 SP, 45s per-caster cooldown, within 8 world units, same party and same map, prior to normal heal/attack if a valid corpse exists; owner requested Acolyte lineage, so class eligibility including its later branches must be explicitly designed and tested rather than assuming only Priest. The player retains manual action if no live support character remains. Define training, prerequisites, ranks, resource use, range/pathing, cast/interrupt and skill UX before shipping. Auto revival during offline settlement must be deterministic and use the same skill/resource/cooldown rules as active farming; no manual clicks or offline boss fights. Exclude dead targets from regular healing and attack targets but allow revive targeting. Include party leader changes, multiple corpses, two healers targeting one corpse, out-of-range/path blocked, no SP, repeated kills and no exploit through relog/settlement. Current v1 down-at-camp saves should remain recoverable; don't invent a field corpse when its map/coordinates were never saved.

**Native art blocker:** the present imported wardrobe action metadata exposes idle/walk/attack (or class-specific attack routes), not a verified native death action; `renderer.js` now draws a selectable fallen marker instead of an unverified death sprite. AGENTS requires preserving native sprite pixels/actions and prohibits substitute art/tint/flatten/guess. Audit the pinned authentic sprite source and import/verify a genuine death action for all supported class/sex combinations, or agree on a compliant fallback with the owner; do not claim a lying pose is already available or simply rotate/tint a living sprite.

`node --test tools/balance-research/v3-policy.test.mjs` runs 6 tests against small **research-only** EXP and revival policy models. The candidate 30%/40 SP/45s/60s are model inputs, not owner-approved final balance, and tests do not exercise real sim/UI/offline code. They cover 20/21 gap, monster modifier, outside-party helper, field manual revive, MVP manual cooldown, and basic same-party support eligibility.

## 7. Insignia baseline and long-term economy

The owner wants new hard insignia and revisiting *all* maps. Recipe assignment/coverage across the 81-map atlas must be authored and audited; don't imply the three-map example covers all maps. Individual recipe affects and slots are not decided. Each region should matter for multiple distinct recipes where sensible; use actual drops, stable IDs, equipment eligibility and the two separate legacy/new ore inventories. No XP-level penalty to normal crafting materials.

The **Frontier insignia** now implements the baseline for manual/economic testing: **28,800 Jellopy + 33,600 Resin + 25,000 Rotten Bandages**, no other cost in the model. `v2-insignia.mjs` ran five seeds × 10 minutes on current monsters, five constructed Lv 150 +4 Rangers concurrently (2 Poring, 2 Willow, 1 Mummy) and balanced assignment: averages 150.6 / 174.8 / 132.2 materials per 10 minutes. Projecting that short sample to exactly 8h/day gives a slowest-component estimate around 4 days of concurrent roster time. This is **not validated** against future mobs, long-term offline, other classes, materials assignment (which doubles killer guaranteed materials), stockpiles or 81-map coverage. Large numbers may merit newly authored lower-rate map components after economy testing; don't replace the owner's baseline without review.

## 8. Manual test plan for a future playable implementation

The three insignia recipes, field-token exchanges, roster hunts and existing four boss values are now playable experimental baselines. Other features below remain unimplemented. Use backups/test saves and clearly labeled fixtures; the owner will need:

1. Mid-game (+0/+4) and mature (+10/+20) valid builds across melee, ranged, caster and Acolyte-line support; record expected gear, skills and timing. Compare solo, same-owner party, and 20 vs 21-level sharing, including monster gap and out-of-party help.
2. Die in field: observe genuine lying sprite and preserved position, manual click revive, repeated deaths, wipe with no healer, save/load, and four-hour offline settlement. Test support auto revival with sufficient/insufficient SP, wrong party/map, range and cooldown; make sure ordinary healing doesn't resurrect. Test active MVP manual cooldown and all-dead recovery.
3. Spawn and avoid an on-map live-only MVP; manually dodge/stack, use skill interrupts, attempt with/without support and co-op once implemented. Record first-hit combat time, deaths, damage, casts, windows and subjective fairness. Verify the baseline HP table and owner-specific loot/reward cooldown; settlement or tab close during encounter never grants an offline boss kill and normal maps continue farming.
4. Run insignia material routes across several regions with explicit roster composition and per-map yields; verify completion time, material consumption, eligible rewards and inventory/source labels. Test existing saves and already-earned roster unlocks/cards.
5. Avoid using developer/GMs in measurement unless clearly documented; they can make results nonrepresentative. Record version, random seeds, equipment, skills, timings and video/notes. Any user feedback may replace the trial numbers.

## 9. Verification and delivery

Research reproduction scripts modify imported objects **only in their own process**; they do not modify production gameplay data or commands. The separate revival increment changes production code as described above. Captured outputs and arguments above are checked in for the next agents. `npm test` passed 334/334 during this research; `npm run check`, `npm run build`, `npm run assets:verify`, static build browser verification, jsdom smoke 18/18 and research-policy 6/6 passed. The static browser verification initially failed because the default Playwright browser was absent, then passed with the available `PLAYWRIGHT_CHROMIUM_PATH=/tmp/chromium` and NSS library paths. Full browser suite and live/manual acceptance were **not rerun** for this research-only change; previously known unrelated browser failures remain. No 21-day end-to-end simulation or validated multiplayer exists.

Implementation should be split into reviewable slices, with save migration and current rules preserved until tests pass: (1) death/corpse and revival; (2) authored monster metadata/species with map-gap audit and progression/job simulations; (3) party attribution and anti-carry, then offline parity; (4) miniboss roster missions/tokens; (5) explicit active-only on-map MVP lifecycle, abilities, rewards and owner manual tests; (6) insignia recipes/economy; (7) eventual authoritative multiplayer. These are sequencing suggestions, not a claim of completed implementation.


## 10. Implementation increment and next-agent checklist

Implemented: in-place death and manual revival, field/roster selection and marker, per-character MVP manual cooldown, optional validated saved deadline, old camp recovery, and preservation of boss-free offline settlement. HP 30% and cooldown 60 seconds are **provisional playtest values**, not approved final balance. `manualReviveReadyAt` uses local simulation time; the existing local-only save cannot provide server-authoritative anti-cheat. The current field action resets an interrupted order to farming rather than restoring a previous focus/move/hold; confirm the desired post-revival behavior. Repeated MVP attempts and reward eligibility are still legacy systems, not the proposed owner-based system.

Tests for this increment: `npm test` 337/337; `npm run check` and `npm run build`; focused Playwright revival and roster tests 4/4 including desktop/mobile roster UI; isolated policy tests 6/6 (only prototypes). No owner manual testing, full browser rerun, long-form simulated progression or balancing acceptance was done. The previous browser suite had five unrelated failures.

Next: import and verify authentic lying actions for all supported bodies; build learnable Acolyte-tree resurrection with SP/cooldown/range and deterministic live/offline targeting; implement and verify the 20-level contribution rules and map-level audit, 168h progression, per-species tuning, additional live-only on-map MVP encounters and personal reward eligibility, and broader map-wide insignia recipes. Re-run four-hour offline and MVP simulations after auto revival and rebalance exist, then obtain owner manual play feedback.


## 11. Production increment: roster hunts, tokens, insignias and existing MVPs

- New slots are unlocked by 35 Payon Forest kills, 5 field miniboss kills, and 15 field miniboss kills across at least 3 non-boss maps. A miniboss kill counts once and also grants one **map-specific** token, including offline field settlement. The Vault exchanges 20 tokens from one field for a choice of Iron armament, Guard insignia, Caravan brooch or Payon reliquary; all are obtainable by other means. Price/pool are experimental. A validated per-map ledger survives saves. Existing saves grandfather their previously earned boss/forest slot count once; subsequent boss kills do not grant slots. Existing recruited characters are always preserved. Previously earned legacy slots and new goals combine by maximum, not addition: a player with 3 grandfathered slots needs two new goals for slot 4. The expedition tutorial now directs players to the forest rather than Baphomet.
- Three new forgeable relic-slot insignias are playable; all stats and the untested recipes are provisional. **Frontier** (+20 ATK/+8 DEF) uses the approved 28,800 Jellopy, 33,600 Resin, 25,000 Rotten Bandage and no Zeny. **Desert sentinel** (+10 ATK/+20 DEF) uses 24,000 Scorpion Tail, 28,000 Peco Feather, 24,000 Decayed Nail. **Scholar** (+4 ATK/+20 MATK/+8 DEF) uses 26,000 Skel-Bone, 26,000 Insect Feeler, 24,000 Rat Tail. Desert/scholar values are unmeasured extrapolations, not validated completion times. The Forge ingredient tooltip lists maps with normal species dropping each ingredient; equipping, legacy refinement/socketing, save migration, and atomic crafting are covered by tests. This is a starter selection, **not** insignia coverage across all maps. Prior stockpiles and Gathering assignment can shorten completion substantially.
- Existing Baphomet / Phreeoni / Thanatos / Eremes use the owner-selected test HP and strong-trial ATK, respectively 400,000/111, 650,000/150, 1,750,000/351, 2,500,000/403. Relative to the old live bosses **both** HP and ATK changed; "HP only" means double HP from the prior strong-trial table, keeping that trial's ATK. Versioned v1 migration scales living old boss health proportionally once and keeps cleared encounters cleared. No additional field MVPs or new owner-based cooldown/reward system are implemented. These baseline numbers are not claimed tuned or final.
- `v4-production-boss-probe.jsonl` records 8 synthetic production-value fights (one seed, 3/5 constructed members, +4 gear, healer, no manual commands or dodging, 600s cap). All eight won without deaths, in 158–330s elapsed; this confirms integration, **not adequate difficulty**. `v4-bosses.mjs` reproduces the runs; real player builds, varied seeds, cooldowns, wipes, manual play and meaningful counterplay remain necessary. `v4-insignia-probe.jsonl` records five short, fixed-Lv150 +4 Ranger 10-minute probes; results match the previous exploratory ranges, not a real four-hour/offline or progression test. Old v2 "current" snapshots represent old code and are not reproduced by running that mode after production boss values changed.
- Verification after this increment: `npm test` **347/347**; focused Playwright **13/13** (forge, token exchange, hunt UI, revival, roster, map navigation), `npm run check`, `npm run build`, and `npm run assets:verify` passed. Full Playwright suite, owner manual play, 21-day progression and live multiplayer were not tested.

**Still outstanding:** 168-hour progression/job EXP curve; contribution-aware 20-level sharing and monster-gap EXP rules without material penalties; authored individual normal/elite/miniboss balance; learnable Acolyte auto revival and authentic lying sprites; additional live-only field MVP lifecycle and personal reward rolls/cooldowns/tokens; broader insignia content that revisits all maps; extended balance/economy and owner manual tests.
