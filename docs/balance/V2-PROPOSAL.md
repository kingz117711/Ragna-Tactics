> **Superseded in part:** The owner approved a 20-level character sharing gap, on-map live-only MVPs, free in-place revival, and double the latest tested MVP HP only. See [the current decision and test handoff](HANDOFF-V3.md). This document retains the previous proposal and measurements for history.

# Ragna Tactics: revised long-term balance proposal

**Research and test draft, 30 November 2026. Not implemented.** Supersedes the 27-hour proposal. Confirmed owner direction: target roughly three weeks for one independently farming character, based on 4h offline plus 4h active field farming per day; parties must resist high-level carrying; stronger RO-inspired monster identities, especially from mid-game; MVPs are difficult mid/end-game content and no longer unlock characters; tokens for minibosses; old-map insignia recipes should take several days to a week for a developed roster; the true endgame is insignia, +20 refinement, MVP cards, equipment/affixes and eventual tower/co-op bosses. Owner approved personal boss rewards and repeat-reward cooldown concept, and wants tests before implementation.

**Recommendation:** adopt the progression *targets and principles*, but **do not ship the numerical field or boss stress-test variants yet**. The simulated field candidate killed less-equipped melee and casters, while very highly refined/ranged builds remained comfortable; even the harder boss candidate was beaten automatically by all the tested teams. Those are useful failures, not validated balance.

## 1. Three-week progression: what it means

Target **168 credited field hours** for one representative character: 21 days × (4 offline + 4 active hours/day). For the arithmetic here, all eight hours are productive field time, rather than including town, boss attempts, manual play or downtime. The game only caps an individual offline settlement at four elapsed hours; it does **not** cap daily farming. The character must be deployed during both periods, and settlement applies to deployed maps concurrently. Promotions or boss time add calendar time unless other field teams continue farming.

A player with 4 offline hours and 2 active hours of field farming instead takes about 28 days at the same efficiency; one who earns 12 credited hours/day takes about 14 days. More frequent logins or leaving the game running can exceed eight credited hours/day. Hitting exactly 21 calendar days for all play styles would require an explicit daily progression restriction, which is **not** proposed or approved. A 15% experience assignment would reduce 168 to about 146.1h if all other conditions were unchanged; account for it in the final tuning.

### Analytical level projection

The illustrative curve uses 8 **normal-equivalent kills per minute**, inclusive of normal/elite/miniboss rewards, travel and combat uptime; no separate quests, bounties, assignment bonuses or boss EXP. The reference monster reward at level `L` is `max(10, round(L^1.66))` Base EXP. Each real species has its own EXP; this is a weighted calibration index, not fixed EXP by level. Reference minutes to the next level linearly interpolate raw anchors `(1,0.5), (10,2), (20,6), (40,18), (60,35), (80,60), (100,100), (120,150), (140,220), (149,260)`, then multiply by `168×60 / sum(rawMinutes(1..149))`. `EXP_to_next = round(8 × reference_EXP × minutes_to_next)`; summing gives 214,350,166 EXP. The calculations are reproducible with `node tools/balance-research/v2-progression.mjs`; `v2-level-projection.csv` contains all 150 levels. Both requirements and monster EXP must be rebalanced together.

| Level | Credited field hours | Day at 8 h/day | Cumulative Base EXP |
|---:|---:|---:|---:|
| 10 | 0.15 | 0.02 | 1,588 |
| 20 | 0.69 | 0.09 | 26,146 |
| 30 | 1.92 | 0.24 | 151,374 |
| 40 | 4.00 | 0.50 | 515,432 |
| 50 | 7.09 | 0.89 | 1,335,556 |
| 60 | 11.39 | 1.42 | 2,921,521 |
| 70 | 17.14 | 2.14 | 5,729,177 |
| 80 | 24.67 | 3.08 | 10,381,919 |
| 90 | 34.44 | 4.30 | 17,832,153 |
| 99 | 45.66 | 5.71 | 28,014,214 |
| 100 | 47.04 | 5.88 | 29,383,357 |
| 110 | 62.80 | 7.85 | 46,440,316 |
| 120 | 82.10 | 10.26 | 70,731,812 |
| 130 | 105.57 | 13.20 | 104,692,472 |
| 140 | 134.01 | 16.75 | 151,423,795 |
| 150 | **168.00** | **21.00** | **214,350,166** |

This is **not a playthrough forecast**: it assumes the untested 8-equivalent-kill rate at every level. Field trials below show that actual rates vary so much by class and gear that this curve is not yet calibrated. For example, at a constant 6 instead of 8 equivalent kills/minute it would be 224h; at 10 it would be 134.4h. These alternatives assume identical weighted rewards and no other changes; measured trials have heterogeneous monsters and are not direct inputs to the estimate. Baseline current cumulative Base EXP is only 325,001, so a migration is essential. Do not imply that simply multiplying existing requirements by 659.5 makes the revised game last 21 days.

### Job progression

Promotions remain available independent of MVPs, with current tier gates (including Base 99 for transcendent→third). Proposed goals: Novice Job 10 in 5–15 minutes; first-job 40 by around Base 25–35; second-job 50 around Base 60–80; transcendent job 50 earned by Base 95–110 subject to Base 99; third-job 70 over the following 30–60 credited hours. These are overlapping outcomes, not added hours. `jobNeed = 8+3L` and the current job reset/cap system cannot be left unchanged when monster rewards change. Build a separate per-tier Job EXP curve and reward budget; e.g. at a hypothetical 1,000 Job EXP/min, an intended 8h first-job window requires 480,000 cumulative Job EXP from 1→40, versus today's 2,652. The 1,000/min is an example, not measured throughput. Use actual rate by stage, test Job cap waiting and respec/late promotion; do not award offline boss XP.

## 2. Research: RO and Origin EXP sharing

- [RO official guide](https://www.playragnarok.com/gameguide/howtoplay_basicsystem05.aspx) describes even share within 10 levels for that guide and an additional-attacker bonus. [iRO Wiki](https://irowiki.org/wiki/Experience) describes a 15-level share range and +20% total party EXP per extra member in its documented ruleset, e.g. 2 people 60% each, 5 people 36% each. Versions differ; these aren't one universal RO formula.
- A [Ragnarok Origin community calculator](https://gamingph.com/2023/04/all-monsters-and-calculator-exp-tool-for-ragnarok-origin-roo-guide/) reports a total pool of 120%/130%/140%/150% for 2/3/4/5 party members, respectively, then divides it. It explicitly calls its calculator imperfect and says some higher-level EXP was estimated; treat this as version-specific community evidence, not verified official code. The [ROO Global field guide](https://roo-global.gitbook.io/guide/daily-commissions/field-battle) describes level-sensitive hunting and a finite daily benefit duration for that version. Ragna Tactics should **not** silently inherit Origin's fatigue cap.
- Existing Ragna Tactics uses 112% total split among eligible nearby same-map party members and has no level-gap adjustment in `kill()`; one person farming alone receives 100%. Copying an MMO's per-character formula directly would misunderstand that several Ragna characters can belong to one player.

### Proposed field EXP and anti-carry algorithm

This is an implementation proposal, **not existing behavior**. Definitions must be the same during live and offline simulation, including DOTs, pets, support and areas of effect.

1. Record the whole encounter's meaningful contributors, including damage, damage taken/tanking, and effective healing/buffs to contributing allies. Record their levels even if they are not party members. Lock an encounter to mutually consenting participants/owners, or reject unsolicited interference; otherwise a high-level stranger could deliberately tag a monster and deny others EXP. Server authority is future work.
2. Find the highest contributor's Base level. A recipient must be alive, active, in the eligible party and nearby on the same map, and no more than **15 levels below the highest contributor**. Only recipients also eligible under the monster-level rule below count toward the pool and divisor. Nearby party support need not damage each mob, but must have meaningful recent healing/buff/defense participation during the fight; test against slow support rotations and solo-owner automation.
3. Calculate total pool = `monster EXP × (1 + 0.20 × (eligibleCount − 1))`. Each eligible recipient's pre-adjustment share is pool / eligibleCount. This is iRO-inspired and a first test candidate, not verified Origin's exact bonus. Applies separately to Base and Job.
4. Apply a modifier individually based on `monsterLevel − recipientLevel`:

| Difference | EXP received from calculated share |
|---|---:|
| Monster 0–10 levels above, or 0–5 below | 100% |
| Monster 11–15 above | 50% |
| Monster 16+ above | **0%** |
| Monster 6–15 below | 75% |
| Monster 16–30 below | 35% |
| Monster 31+ below | 10% |

No increase for killing a higher-level monster until carry scenarios are measured. Revisit/insignia materials and equipment drops **do not** receive this EXP penalty. The nearby high-level helper rule applies whether or not they are in the recipient's party. A monster spawned in an MVP arena is not automatically an MVP; boss rewards need their own rule below.

Example: a 1,000-EXP monster with two eligible, equally leveled characters yields a 1,200 pool, **600 each**. At player levels 65 and 50 fighting a Lv 60 monster, both receive **600**: the monster is only 10 levels above the low recipient and 5 below the high recipient. If the same two fight a Lv 65 monster, the high character receives **600** and the low character **300** due to the monster-level modifier. At levels 66 and 50 the low character gets **0** due to the 16-level contributor gap; the high character gets **750** because that monster is 6 levels below them. A Lv 100 character assisting a Lv 20 character, even outside their party, gives the low character **0 EXP** from that fight. At 15 levels gap, powerful gear can still carry someone within the allowed band; the range rule alone is not a guaranteed time-to-level cap.

**Optional rate safeguard for testing, not yet an approved production limit:** cap a character's total Base field XP to 1.5× their reference at-level XP/minute using a continuously refilling token bucket with a three-minute burst; apply after assignment and gap modifiers, refill by elapsed credited simulation time, persist across sessions, and test rounding/offline settlement. Do the same independently for Job. The limiter applies to solo and party alike, so optimized builds would be limited too. It bounds earnings rate but not time to level from arbitrary stored burst, quests, or boss awards. Decide whether that tradeoff feels right after testing; boss/quest EXP need their own budgets and caps, never an unrestricted loophole. For the sample Lv 120 reference, `8 × 2,828 = 22,624 Base EXP/min`; a 1.5× limiter refills at 33,936/min, burst 101,808. Existing `experience` assignment is included *inside* that cap. `v2-party-model.mjs` and `v2-party-examples.csv` verify threshold/share arithmetic only; they do not prove an empirical leveling rate or simulate hostile exploits.

For MVPs, preserve approved **per-owner** award and personal drops/tokens. Divide that owner award equally among their participating characters before the gap check, then apply the same 15-level contributor gap and monster/challenge-level protection to each share; ineligible portions are forfeited, not reallocated. Give each boss an authored challenge level rather than blindly relying on its legacy low map label. Test very-low-level accounts participating with another owner; no server authority exists yet.

## 3. RO-inspired monster identity, not fixed stats by level

The earlier flat reference table was not the desired design. Retain individual species/element/range/attack interval, HP, damage and Base/Job reward identity. Research examples from Renewal RO: [Mummy 1,899 HP vs Isis 2,252 HP](https://ratemyserver.net/index.php?map=moc_pryd02&page=npc_shop_warp&re_mob=1); [Clock 4,505 HP](https://ratemyserver.net/index.php?page=re_mob_db&mob_id=1269); [Raydric 21,981 HP](https://ratemyserver.net/index.php?f=1&mob_name=raydric&mob_search=Search&page=re_mob_db); [Acidus 40,950 HP](https://ratemyserver.net/index.php?page=re_mob_db&mob_id=1713); and [Biolabs enemies around 200k HP](https://ratemyserver.net/index.php?map=lhz_dun03&page=npc_shop_warp&re_mob=1). RO eras and map placements differ. These are inspiration and relative identity references—not stats safe to copy directly into a game with different attack, defense, ASPD, skills, gear, +20 and multiple concurrent characters.

For an audit prototype only, keep each current species' unique existing base values and raise mid/late monsters: Lv 40–79 HP ×3 / ATK ×1.5; Lv 80–119 HP ×4 / ATK ×2; Lv 120+ HP ×5 / ATK ×2.2. Below 40 unchanged. Apply to individual base species once, not separately again to an already-generated miniboss; current elite runtime multiplier remains during the experiment. These multipliers are **stress-test inputs, rejected as a final proposal**, not a uniform species template and not a claim every value is above RO's raw value. `v2-species-prototype.csv` audits 165 currently placed or map-associated species with current and prototype values and map references. Some map-associated species can be boss retinues; not all are ordinary field spawns. Full species-specific values, identities, live placement and plausible RO comparisons require individual review before shipping.

| Species | Game Lv | Current HP / ATK | Test HP / ATK | Identity to retain |
|---|---:|---:|---:|---|
| Poring | 1 | 35 / 5 | 35 / 5 | accessible starting monster |
| Zombie | 17 | 320 / 31 | 320 / 31 | early undead |
| Mummy | 44 | 904 / 55 | 2,712 / 83 | mid-level undead |
| Isis | 49 | 1,025 / 60 | 3,075 / 90 | tougher than nearby Mummy |
| Clock | 80 | 1,908 / 93 | 7,632 / 186 | durable, elemental Clock Tower monster |
| Raydric | 94 | 2,451 / 106 | 9,804 / 212 | armored shadow knight |
| Acidus | 122 | 3,472 / 137 | 17,360 / 301 | higher-risk dragon |
| Cecil Damon | 130 | 3,967 / 144 | 19,835 / 317 | ranged Biolabs pressure |
| Seyren Windsor | 134 | 4,156 / 148 | 20,780 / 326 | front-line Biolabs threat |

**Mapping problem to fix before any level penalty:** the current atlas and species levels sometimes conflict. Pyramid 3F (42–49) includes Zombie Lv 17; Clock Tower 3F (76–83) includes Arclouse Lv 37; Abyss 3F (120–128) includes Deleter Lv 40. A naive gap penalty would punish an appropriately leveled character for ordinary map spawns. Keep the original species/old maps intact and author explicit map-specific high-level variants, rebalance encounter placements, or exclude inappropriate species before turning on the penalty. Variant stable IDs, sprites, drops and save migration must be reviewed. Some legacy definitions needed assigned levels too. The associated prototype CSV deliberately doesn't conceal these cases.

### Field stress tests actually run

`node tools/balance-research/v2-fields.mjs` runs **360 deterministic 120-second snapshots**: five levels/maps × three jobs × three gear profiles × four seeds × current/test monster rules. EXP was set to zero in memory so the character couldn't level and restore HP; this also means these trials do **not** measure the new leveling curve. Each has auto-allocated attributes and only default rank-1 job signature skills, 10 initial potions, no automatic retreat, and no manual intervention. Profiles: starter equipment +0; mixed weapon/basic armor +4; or deliberately strong weapons/basic armor +20 with an artificially sustained +30% ATK buff. The +20 buff is a **stress assumption**, not proof of attainable permanent self-buff or representative equipment. No cards, set-combo builds or fully trained rotations. Four seeds and two minutes are not enough to predict long-term survival, realistic gear acquisition or 168h progression.

| Test monster rules | Snapshot | Avg kills/min across four seeds | Deaths / 4 |
|---|---|---:|---:|
| Current | Lv 50 Knight, +4 | 24.50 | 0 |
| Prototype | Lv 50 Knight, +4 | 12.50 | 0 |
| Current | Lv 50 Wizard, +4 | 5.00 | 0 |
| Prototype | Lv 50 Wizard, +4 | 2.13 | 0 |
| Current | Lv 80 Knight, +4 | 22.88 | 0 |
| Prototype | Lv 80 Knight, +4 | 7.88 | 4 |
| Prototype | Lv 100 Rune Knight, +4 | 3.25 | 4 |
| Prototype | Lv 100 Ranger, +4 | 6.75 | 0 |
| Prototype | Lv 125 Warlock, +4 | 0.00 | 4 |
| Prototype | Lv 125 Ranger, +20 + synthetic buff | 8.25 | 0 |
| Prototype | Lv 145 Rune Knight, +20 + synthetic buff | 6.25 | 0 |
| Prototype | Lv 145 Warlock, +4 | 0.13 | 4 |

A second pass ran **108 ten-minute snapshots** (levels 50, 100, 125; three jobs; +4 and +20 stress; current and prototype; three seeds): `LEVELS=50,100,125 PROFILES=mid+4,stress+20 SECONDS=600 SEEDS=3 node tools/balance-research/v2-fields.mjs`. At Lv 50, the prototype +4 Knight died in 2/3 runs despite surviving all four short trials; at Lv 100 the prototype +4 Rune Knight and Warlock each died in 3/3. At Lv 125 the prototype +20 Warlock died in 2/3 even with the synthetic buff, while the +20 Ranger survived all three at 7.80 kills/min on average. On current rules, the +4 Lv 125 Warlock died in 2/3 ten-minute runs. These trials strengthen the case against the candidate but still are not full builds, 4h offline sessions or a progression simulation.

The high kills/min for some current builds include species and occasional elite/miniboss kills and may be influenced by map composition and pathing. Do not extrapolate these as long-run rates; dead characters stop farming. Nevertheless, this is enough to **reject blanket multipliers** as a ship-ready answer. We need class/build/gear curves, longer survival runs, true active skill rotations, valid equipment and +20 outlier tests, then individual species tuning. A strong late-game party can outperform a starter-geared solo without making every new mid-game character helpless. Choose monsters by measured damage received, survivability and time-to-kill—not raw ATK alone. Target +0/+4 ordinary-geared at-level survival with sensible tactics; +20 builds should still benefit but not trivialize elite/MVP mechanics.

## 4. Elites, minibosses and roster unlocks

Provisional approach pending corrected field baseline: elite **2–2.5× its own species' normal HP**, ~1.15–1.3× effective attack pressure, 2.5–3× EXP; miniboss **4–6× a same-map normal benchmark**, 1.25–1.5× pressure and 4–6× EXP. Generated minibosses are already scaled, so replace/author their final values rather than stacking another multiplier over current multipliers. Use unique mechanic identities: an obvious heavy cast, adds or movement check, with clear avoidance. Individually test not to trap an auto-farmer in constant deaths. Suggested miniboss respawn 90–150s only after measuring capacity, loot and token farm.

**Approved direction:** miniboss tokens exchangeable for non-exclusive map gear or new items. Candidate: one token per legitimate miniboss kill per owner; 20 tokens for a selected map-pool item or blueprint; each owner gets a personal award in future co-op. Price, stock and time are not balanced yet. Guarantee no mandatory exclusive power; account for solo vs multi-owner farming, spawn competition, ownership and repeat reset exploits.

**Replace roster MVP gates:** current roster starts with two characters; existing milestones award slots at 35 Payon Forest kills, 1 Baphomet kill and 3 Baphomet kills. Suggested replacement is slot 3 at 35 Forest kills; slot 4 after 5 miniboss kills; slot 5 after 15 miniboss kills across at least 3 non-boss maps. They can count actual marked miniboss kills rather than normal elites, with every recruit still starting as a Novice. All thresholds are proposed, not measured. Unlocks should be achievable while farming early maps and before an MVP. Preserve every already-unlocked slot and existing characters in saves; backfill relevant progress only when reliable and never re-lock characters. Require a new persisted per-map miniboss ledger to enforce map diversity. Test that no early route needs an MVP and that respawns do not make recruiting a chore.

## 5. MVPs: difficult mid/end-game, solo-owner clearable

Rethink the old labels: Labyrinth and Sograt can remain visually accessible but show a boss **challenge recommendation**, distinct from map level, because Baphomet and Phreeoni become mid-game boss hunts. First trial challenge levels: Baphomet Lv 60, Phreeoni Lv 75, Thanatos Lv 145, Eremes Lv 150. This does not mean force-entry level gates; entry, XP eligibility, and boss difficulty labels need separate design. No boss is a roster unlock or mandatory to reach 150. A solo owner should eventually win with a prepared party and appropriate management; multiple owners help, but no boss is multiplayer-only.

### MVP tests

`node tools/balance-research/v2-bosses.mjs` ran current and candidate boss stats with 3 and 5 characters, three seeds each, full party, +4 gear, rank-1 class skills and a priest/archbishop with Heal 5 and Blessing 5. The characters and equipment are constructed snapshots, not earned cohorts; they auto-fight without manual dodge, kill EXP is set to 0, adds retain current stats, and ability damage/AI remain **current**. Time starts at first observed damage, sampled once per second. `MODES=candidate HP_SCALE=2.5 ATK_SCALE=1.3 node tools/balance-research/v2-bosses.mjs` ran the harder candidate.

| Boss / 3 characters | Current HP / ATK; combat time | Hard test HP / ATK; combat time | Hard-test outcome |
|---|---|---|---|
| Baphomet, Lv 60 party | 2,400 / 19; 1 sec | 200,000 / 111; 105–107 sec | 3/3 wins, nobody down |
| Phreeoni, Lv 75 party | 5,100 / 33; 2 sec | 325,000 / 150; 131–134 sec | 3/3 wins, nobody down |
| Thanatos, Lv 145 party | 11,990 / 150; 3 sec | 875,000 / 351; 105–110 sec | 3/3 wins, nobody down |
| Eremes, Lv 150 party | 14,250 / 167; 4 sec | 1,250,000 / 403; 150–152 sec | 3/3 wins, nobody down |

Five-character trials also won 3/3 without deaths; hard-test combat times were 76–78, 100–101, 91–93 and 133–135 seconds respectively. Those numbers are **measured for the constructed automatic trials only**, not a pass on intended difficulty. Larger HP achieved longer combat, but it did **not** make these parties work tactically or demonstrate hard fights. In particular, the existing Baphomet telegraphs deal fixed 50/75 damage and Phreeoni fixed 110 / shared 180, so raising boss ATK does not meaningfully increase those casts. Regional telegraphs use 1.45× boss ATK. New challenge needs separately tuned telegraph damage, add pressure, recovery and mechanics, not just enormous HP.

Candidate interactive design: Baphomet teaches circles, rings and adds; Phreeoni alternates spread and stack; Thanatos uses a ring and pressure windows; Eremes uses a targeted burst, with optional stun interrupt and a no-stun route. Start by testing readable **3-second or longer** warnings, failed avoidable hits roughly 20–35% of an intended-level squishy's maximum HP, healing/counterplay, and no unavoidable one-shots. Measure actual character HP and whether manual one-owner party controls can perform these maneuvers; add automated avoid/stack tactics if necessary. Balance current retinue levels too. These percentages are hypotheses, not observed outcomes, and should be absolute encounter damage values at a chosen benchmark, not secretly scale with target HP without design review.

**Trial EXP budget:** start an owner award at 20 × the reference normal Base EXP at the boss challenge level, with Job EXP at 60% of Base; validate against actual boss cadence, Job curve and farming income. This gives Baphomet **17,900 / 10,740**, Phreeoni **25,920 / 15,552**, Thanatos **77,420 / 46,452** and Eremes **81,920 / 49,152** Base/Job EXP per owner, before splitting and eligibility. At the assumed 8 reference kills/min this is 2.5 minutes of solo-equivalent Base EXP per owner per rewarded kill, not a measured economy. It must not bypass the anti-carry rules or distort the 168h target.

**Approved reward model:** each eligible owner gets an independent drop roll and tokens, and their own listed EXP award is split among their participating characters, with eligibility applied per character. Suggested per-owner rewarded-clear cooldown: 10 minutes per boss; unlimited unrewarded attempts. First clear gets a bonus token package; 1 per repeat and 10 for a deterministic choice of non-exclusive boss gear are initial prices to test. Preserve owned Baphomet relics and Phreeoni cards. Existing guaranteed card behavior must be deliberately revisited before hard-MVP card rarity can be designed; never remove previously earned cards. Separate account-level first-clear rewards, repeat loot, boss EXP and anti-leech protections. Account/owner eligibility and cooldown must be server-authoritative and idempotent in a future multiplayer implementation. No offline MVP fights or rewards.

Potential co-op HP scaling by owner count remains 1×/1.7×/2.3× for one/two/three owners; ATK 1×/1.05×/1.10×. These are untested hypotheses, not a server or a promise of co-op victory. Limit simultaneous markers, preserve solo mechanics, lock participant scaling at engagement and handle disconnects/retries fairly.

## 6. Insignia: meaningful reasons to revisit old maps

Design a separate long-term, cross-region insignia system instead of treating old maps as obsolete. Recipes should use several region materials and optional miniboss tokens; legacy maps stay productive for drops even when EXP is penalized. Start with 3–7 days for a **developed whole roster** under the 8-field-hours/day reference, not a single character doing all work sequentially. Insignia effects, crafting inventory, slots, progression, exact recipes and future set interactions need separate design/approval; current legacy Guard insignia already exists but is not this new system. Avoid overlap or unsourced set bonuses conflicting with the rAthena combination policy.

### Example throughput experiment, not a final recipe

`node tools/balance-research/v2-insignia.mjs`: five constructed Lv 150 Rangers, +4 bow, zero EXP to freeze levels, auto skills, balanced assignment, 10 minutes per seed. Two independently target Poring in South Prontera, two Willow in Payon Forest, one Mummy in Pyramid 3F. They share each map's existing spawn population; other kills can occur through skills. Five seeds yielded mean **150.6 Jellopy, 174.8 Resin, 132.2 Rotten Bandage per 10 minutes** in shared storage. This includes RNG and current map/pathing; it is not yet a test of revised mob stats, long-term farming, different characters, offline settlement or a complete economic path.

Illustrative recipe using **existing named materials**: 28,800 Jellopy + 33,600 Resin + 25,000 Rotten Bandage, no other material cost. Extrapolating those short current-sim means to exactly 8h/day yields approximately 7,229 / 8,390 / 6,346 of the three materials per day, respectively; with all five deployed concurrently, the slowest component takes about **4.0 days**, excluding travel, other farming and crafting cost. This does not prove the 4-day target: materials assignment doubles guaranteed killer materials, other roster compositions and map capacities differ, early stockpiles may already exist, and future mob retuning changes rates. Large numbers may feel unwieldy; an alternative is an explicit lower-rate map-specific insignia component with smaller recipe counts, but it must be newly implemented and tested. Give each map distinct uses across multiple recipes and respect the user's 3–7 day roster-level target. Plan consumable/refine/zeny bottlenecks alongside this, not as an unmeasured hidden extra week.

True endgame continues after Lv 150: insignia collection/upgrades, eligible +20 equipment and refinement resources, MVP cards, equipment affixes (some affixes already exist; planned expansion is future work), and later dungeon tower/co-op encounters. None of those future systems or features is assumed implemented by this proposal.

## 7. Safety, remaining testing, and rollout

- Existing save migration: keep every Base/Job level, unspent fraction within the current level, items, refine rank, skills, cards, parties and unlocked roster slots. XP-curve migration is one-time and versioned; preserve within-level fraction instead of raw XP and explain this tradeoff. Persist any new anti-carry ledger and limiter state, handle malformed saves and offline settlement safely, and never delete progress. Boss roster milestone changes must not remove slots.
- No production logic has changed. Scripts modify imported monster objects **in their own process only**; all reports are diagnostic files. `npm test`: 334/334 passed; `npm run check`: passed. These are baseline regression checks, not proof that a proposed system works.
- Before implementation approval: run long-duration live/offline matched trials with several attainable gear/skill profiles, potions, deaths, valid job advancement and spawn competition. Record encounter damage, TTK, hazards avoided, EXP and materials/hour. Test simultaneous field maps, solo/support parties, 15/16-level boundaries, higher-level off-party helpers, AoE/pet/support tags, monster level gaps, boss personal rewards and anti-grief. Include real human trials for tactical boss controls and a real end-to-end simulated cohort with promotions and map changes. Expand seeds well beyond 3–5 and include class/gear percentiles.
- Test a 21-day activity schedule and faster, slower, optimized and catch-up paths; include bounty/quest/assignment budgets, +20 farming, healthy roster unlock cadence, recipe completion percentile and optional multiplayer economics. Only then fit species values and the progression curve against measured rates. Publish every assumption and failure, not just a target curve.
- Add future multiplayer only behind a validated server command boundary with authoritative contributor tracking, combat, timers, rewards and owner identity. The current offline-capable local save and deterministic sim do not provide anti-cheat security.
