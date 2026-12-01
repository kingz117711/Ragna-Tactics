> **Superseded:** The owner rejected the 27-hour target and the early MVP/roster assumptions. See [the revised proposal](V2-PROPOSAL.md). This file is retained only as historical research.

# Ragna Tactics: monster, progression and boss balance proposal

**Status: research/design draft, 30 November 2026. No live gameplay values changed.** Numbers below are proposed starting points, not a claim of completed balance testing. The decision is whether to target roughly **27 credited farming hours for one active character to reach Base 150**; if that is too fast or slow, scale every proposed Base EXP requirement by the desired-hours / 26.86 before testing.

## Executive recommendation

1. Tune around a *solo owner controlling a party*, not around a single character or five separate humans. Keep four-hour concurrent offline field farming; bosses stay real-time and optional for the Base 150 journey.
2. Rebuild the Base EXP curve and the rewards together: current 325,001 cumulative Base EXP is much too small relative to the current high-level monster rewards. Target 7,700,280 under the model below. This is not a 23.7× longer game: monster reward changes and actual kill rate determine the outcome.
3. Normal monsters teach positioning and sustain; elites are occasional checks; minibosses test a mechanic; four MVPs have distinct avoidable mechanics and independent repeatable rewards. First Baphomet must work for **two first-job characters** because it unlocks the third roster slot; the 35 Payon Forest kills can unlock another slot. Three Baphomet kills unlock the fifth.
4. Improve the reward for cooperating within one roster, then support other owners as an additional opportunity, not an additional requirement. Give eligible owners personal loot; never multiply rewards merely because they bring more alts.
5. Measure effective damage, uptime and encounter outcomes before applying proposed HP/ATK values. High-level ASPD/skills, damage flooring, pathing, gear and heals make raw ATK misleading. Avoid simply increasing raw monster ATK: current ordinary attack damage is `max(1, ATK − DEF)` before other attack modifiers, whereas several boss telegraphs apply fixed direct damage.

## Evidence: what the current game actually does

- Base cap 150. Levels 1→150 currently require **325,001 Base EXP**; levels 1→99 require 89,670. Job requirement is `8 + 3 × current Job level`, with caps varying by job. Promotion resets Job level/EXP and needs a camp visit; tier requirements are 10 novice, 40 first, 50 second, and 50 transcendent (plus Base 99 for transcendent → third). Some expanded jobs differ. Excess at a Job cap is limited and reset at promotion.
- In `kill()`, party reward is 112% total, split equally between eligible active party members within distance <18 of the killer on the same map: two receive 56% each; five receive 22.4% each. Solo gets 100%. Experience assignment adds 15% Base only; materials assignment doubles the killer's guaranteed material. **No monster/player level-gap penalty** in that path. Field zeny and materials go to shared inventory.
- Normal respawn: 6–10 seconds; miniboss: 22–30 seconds. Current elites have 2.2× HP, 1.35× ATK and 3× EXP/zeny; their random-drop rolls are 3×. Generated miniboss stats/rewards are already scaled roughly 2.35× HP, 1.28× ATK, 2.8× EXP, with 2.5× random-drop rolls. Do not multiply miniboss EXP twice.
- Four-hour cap is **elapsed time shared concurrently by deployed maps**, not four hours per character added together. Boss parties return before offline settlement and receive no offline boss rewards. Boss maps reset when a new expedition enters an empty arena; repeatedly leaving and redeploying can repeat rewards. `bossKills` specifically counts Baphomet for roster unlocks.
- Current MVP stats:

| Boss | Map label | HP | ATK | Base / Job EXP | Combat identity already in code |
|---|---:|---:|---:|---:|---|
| Baphomet | 18–25 | 2,400 | 19 | 220 / 100 | targeted circle, low-HP ring, adds |
| Phreeoni | 22–30 | 5,100 | 33 | 550 / 300 | alternating spread and shared marked hit |
| Thanatos Phantom | 129–139 | 11,990 | 150 | 27,170 / 13,686 | ring |
| Eremes Guile, Containment Commander | 142–150 | 14,250 | 167 | 32,764 / 16,246 | targeted burst; stun can interrupt cast |

### Small measured baseline probes, not a playthrough

Run `node tools/balance-research/baseline-fields.mjs` and `node tools/balance-research/baseline-bosses.mjs`; captured results are in `baseline-fields.jsonl` and `baseline-bosses.jsonl`. Three seeds each. Probes create level/job snapshots directly, auto-allocate stats, use default gear, disable auto skills and potion use, and run deterministic `advance()`. These characters do **not** represent valid earned progression; they receive ordinary level-up HP/SP restores, can find potions but do not use them, and no gear, build, tactical orders, offline behavior or player skill is modeled. Boss time is deployment to death, including travel and any incidental fighting; no manual dodges. A full clear can end with adds forcibly removed, so this is **boss death**, not proof of a full-add clear.

| Probe | Three outcomes |
|---|---|
| Lv 1 Novice, South Prontera, 5 minutes | 86–94 kills; 1,061–1,230 Base EXP; reached Lv 10–11 |
| Lv 50 Knight, Pyramid 3F, 5 minutes | 75–78 kills; 45,682–48,842 EXP; reached Lv 86–88 |
| Lv 100 Rune Knight, Kiel Highland, 5 minutes | 52–66 kills; 111,927–146,029 EXP; reached Lv 133–138 |
| Lv 125 Rune Knight, Abyss 3F, 5 minutes | 50 kills; 156,924–162,736 EXP; reached Lv 149–150 |
| 2 at Lv 20, Baphomet | boss dead in 9 s in each seed |
| 2 at Lv 26, Phreeoni | boss dead in 16–17 s |
| 2 at Lv 134, Thanatos | boss dead in 35 s |
| 2 at Lv 146, Eremes | boss dead in 35–36 s |

The level 150 field probe can discard XP at the cap, so it is not an uncapped rate. `advance()` is not identical to live `tick()` for empty-field wandering. Bosses have an initial 8-second cast timer, and regional boss maps start farther away and focus the boss; therefore deployment time isn't direct boss TTK. Still, the high-level bosses dying with two plain auto-attackers warrants a controlled full-party, optimized-gear, class and telegraph audit before shipping any target HP.

## A concrete progression model

**Design target, not simulated.** One representative character farms an appropriate field solo, balanced assignment, earning the equivalent of **8 normal kills/minute** net of travel, elites, downtime and survival; no separate EXP from bounties, boss kills, items, boosts or manual play is included. For this calculation, elite/miniboss extra rewards are already included in that normal-kill-equivalent rate, not added again. Progression can be live or offline field farming, and excludes camp trips and boss attempts. Reference monster EXP is a *weighted average at the character's relevant level*, not automatically the reward of every species on a map. Level bands are a simple initial test curve, not a final smooth production curve.

| Current Base levels | Reference normal Base EXP | Requirement per level | Target minutes per level | Cumulative time at end of band |
|---|---:|---:|---:|---:|
| 1–9 | 20 | 120 | 0.75 | 0h 06m 45s (Lv 10) |
| 10–19 | 40 | 480 | 1.5 | 0h 21m 45s (Lv 20) |
| 20–39 | 70 | 1,680 | 3 | 1h 21m 45s (Lv 40) |
| 40–59 | 120 | 4,800 | 5 | 3h 01m 45s (Lv 60) |
| 60–79 | 190 | 10,640 | 7 | 5h 21m 45s (Lv 80) |
| 80–99 | 300 | 24,000 | 10 | 8h 41m 45s (Lv 100) |
| 100–119 | 480 | 57,600 | 15 | 13h 41m 45s (Lv 120) |
| 120–139 | 750 | 132,000 | 22 | 21h 01m 45s (Lv 140) |
| 140–149 | 1,100 | 308,000 | 35 | 26h 51m 45s (Lv 150) |

At Lv 120, the next level costs 132,000; `8 × 750 = 6,000 EXP/min`, so 22 minutes. The final ten levels take 5h 50m in the model. `level-projection.csv` lists every level, both current and proposed cumulative EXP and the next-level requirement; regenerate with `node tools/balance-research/progression.mjs > docs/balance/level-projection.csv`. The step jumps at level-band boundaries are a known roughness: before implementation, fit a monotone smooth curve that preserves each milestone's cumulative target within 5%, and rederive EXP/min from the same fitted curve. Use integer rounding and regression tests. A universal `baseNeed(L)` means bands are not dependent on the map the player chooses.

**Clock time examples:** with exactly 4h credited field time per day (one 4h continuous offline settlement, or equivalent live/settled time), 26.86 credited hours takes 6.72 days; with 2h/day, 13.43 days. With one login every 24h and no live farming, only 4h can be settled per login: the seventh daily settlement crosses 150, at about **7 days since deployment**, not 6.72 days. These are idealized upper bounds on credited time, not guarantees; resets, losses, manual promotions, fights and real farming rate add time. Five simultaneous characters earn **26.86 elapsed credited hours each**, not 5 × 26.86 sequential hours. Newly unlocked or slower-deployed characters lag; shared farm populations, splits and gear contention make equal progress an assumption, not guaranteed.

**Sensitivity:** if net rate is 6 rather than 8 equivalent kills/min, 150 takes 35.82 credited hours; at 10/min it takes 21.49. At 80% effective uptime on top of the nominal model, 26.86/0.8 = 33.58 hours. Do not apply uptime twice if the measured kill rate already includes it. Additional assignments/quests should fit a published EXP budget; if the 15% experience assignment is retained, choosing it would ideally reduce 26.86 to 23.36 hours if all else is unchanged. Assess this with actual rates, not as guaranteed.

### Job EXP and promotions

The existing totals are Novice 1→10: 207 Job EXP, first job 1→40: 2,652, second/trans 1→50: 4,067, third 1→70: 7,797. A flat 60% Job/Base ratio with the proposed monster rewards makes many promotions nearly instantaneous unless Job requirements are also redesigned. Suggest reference Job EXP = **0.6 × Base EXP**, with job-rich species 0.8 and base-rich species 0.45 at comparable total value. Set per-tier cumulative requirements from measured rate × intended duration, retaining the Base 99 gate and promotion reset:

| Tier / goal | Design target after promotion | Starting calibration, not final requirement |
|---|---:|---|
| Novice → Job 10 | 2–5 min | 207 at 96 Job EXP/min implies 2.16 min |
| First → Job 40 | 1–2 credited hours | at 336 Job EXP/min, 20,160–40,320 total; current 2,652 is far too low |
| Second → Job 50 | 3–5 credited hours | use representative real rates at intended maps, then integrate Job requirements |
| Transcendent → Job 50 | 4–6 credited hours and Base 99 | distinguish time waiting for Base 99 from Job XP earning |
| Third → Job 70 | 8–12 credited hours | no requirement to finish Job 70 to reach Base 150 |

These tiers are sequential and their windows overlap Base progression rather than adding fixed hours to the 26.86h. Some players hit a cap before they can promote; include return-to-camp latency and Base 99 gating in playtests. Protect accrued Job progress on deployment of any new curve.

## Proposed field tuning

The following **absolute values are initial tuning candidates**, not validated replacements. Each row describes a normal reference monster at that level, using the corresponding reward band above. Interpolate HP and ATK between anchors; preserve each monster's attack interval, movement, range, element and identity. Actual effective ATK must be tested against representative DEF and all gear; don't scale DEF and ATK at the same time blindly. Base EXP is the band's reference reward; job EXP = 0.6 × Base. Tune local map species and density so the weighted encounter mix fits 8 equivalent kills/min, not by assigning all monsters the same stats.

| Representative Lv | HP | ATK | Base / Job EXP | Normal goal, at-level baseline |
|---:|---:|---:|---:|---|
| 1 | 45 | 5 | 20 / 12 | safe opening; 2–4 s fighting |
| 10 | 180 | 17 | 40 / 24 | 3–6 s |
| 20 | 450 | 32 | 70 / 42 | 4–7 s |
| 40 | 1,000 | 60 | 120 / 72 | 4–8 s |
| 60 | 1,800 | 90 | 190 / 114 | 4–8 s |
| 80 | 2,800 | 120 | 300 / 180 | 4–8 s |
| 100 | 4,000 | 160 | 480 / 288 | 4–9 s |
| 120 | 5,500 | 205 | 750 / 450 | 4–9 s |
| 140–149 | 7,500 | 260 | 1,100 / 660 | 5–10 s |

These TTK goals are hypotheses and may not match the values, particularly for very fast high-level ranged characters. One Lv 134 Ranger snapshot has a 0.16 s displayed attack interval and ~4,300 raw ATK/interval before hit chance, defense and gear; this can trivialize the suggested 5,500 HP. A warlock's magic is not represented by its physical attack. First establish actual median and p90 **effective** DPS, survivability and uptime by class/job/build, then set HP = measured effective DPS × desired TTK and adjust reference values. For a group sharing a field, jointly calibrate kill rate and XP; don't assume more bodies = linear extra throughput. Target a fair amount of damage per hit (e.g. 3–6% of a baseline frontline character's max HP before healing) instead of trusting ATK alone. Test weak and strong builds with matching gear. Retune outlier skills/ASPD separately rather than setting every mob HP for the single fastest class.

| Variant | HP vs local normal | ATK vs normal | Base & Job EXP | Spawn / encounter target |
|---|---:|---:|---:|---|
| Elite | 2.0× | 1.25× | 2.4× | current one/map; target 10–20 s; one recognizable affix/telegraph |
| Miniboss | 4.0× | 1.4× | 4.5× | target 25–45 s plus one readable mechanic; 90–150 s respawn starting test |
| MVP | boss-specific | boss-specific | fixed personal pool below | real-time only, separate arena and tactical mechanics |

Apply multipliers once, to a known unscaled reference—not on top of generated miniboss stats or `monsterMaxHp` elite multipliers. With 750 Base EXP, the elite is 1,800 and miniboss 3,375. For gear, start with the current normal per-kill gear-roll rate of 3.5%, elite 7% and miniboss 12%; probabilities are not guarantees and separate staged `gearDrop` rolls must be audited or folded into one defined budget. Have one guaranteed ordinary material per kill; do not infer that a generic material is currently a crafting ingredient. Consider miniboss token 1 guaranteed per kill, with a deterministic 20-token catch-up purchase of a non-exclusive map item if a shop is added; this token and shop are proposed features, not existing content. At the proposed 90–150 s respawn, test 20-token acquisition as a long-term goal, not a promise of 20 consecutive uncontested kills. Include all encounter contributions in the 8-equivalent-kill rate, and cap probabilities at 100%.

Avoid harsh level penalties. Give full XP for within −15 to +10 monster levels; outside that range, linearly decline to a **50% floor** by −35 or +25, relative to the player's level. This is a proposal and needs individual monster level metadata; the current game doesn't apply it. Prevent low-level carries and AFK leeches through eligibility, not by zeroing rewards or blocking a player who prefers a familiar map. Consider dropping this penalty altogether if varied routes remain healthy.

## Farm and equipment route: real current resources vs proposed uses

Map bands below are current atlas labels, not proof the proposal's numbers make them balanced. All resources and forge recipes mentioned explicitly are current; EXP progression is only the modeled target. Loot pools are random and class/level restrictions apply. You may revisit older maps concurrently with a higher-level hunter.

| Character stage | Current maps / farm | Practical use / next step |
|---|---|---|
| 1–10 | South Prontera (1–4): Jellopy, Fluff; Payon Forest (4–8): Resin | Iron armament costs 12 Jellopy + 3 Resin + 75z; Guard insignia costs 6 Fluff + 4 Resin + 60z. Get 35 Forest kills for one roster slot. |
| 8–20 | Sograt Desert (8–14): Scorpion Tail, Peco Feather; Payon Cave (12–17): Decayed Nail, Skel-Bone | Caravan brooch: 8 Tail + 5 Feather + 4 Resin + 180z. Payon reliquary: 8 Nail + 5 Bone + 4 Feather + 240z. Both compete for feathers; farm accordingly. |
| 18–35 | Outer Labyrinth (12–18), Byalan (20–35), Ant Hell (28–35) | Promote two non-Novices and try Baphomet for the roster unlock. Byalan equipment drops and Ant Hell Insect Feelers are current; an Insect Feeler forge recipe is **not** assumed. |
| 32–60 | Mjolnir Dead Pit (32–39), Pyramid 3F (42–49), Sphinx Temple 4F (53–60) | Payon Cave and Mjolnir Dead Pit give a 9% lower-case ore roll per kill for new gear: elunium 4.95%, oridecon 2.025%, emveretarcon 2.025%, assuming independent kills. On average ~20.2, 49.4 and 49.4 kills per respective ore; randomness can be much worse. |
| 60–99 | Orc Stronghold (60–67), Clock Tower 3F (76–83), Glast Heim Chivalry (91–98), Kiel Highland (91–98) | Regional loot pools include, respectively, map-appropriate gear; check class and equip level in game before committing. Raydric has a guaranteed named **legacy** `Elunium` material, not the new-gear `elunium` inventory item. |
| 99–128 | Nogg Caldera (104–111), Rachel Sanctuary Cloister (113–122), Abyss Dragon Hoard (120–128) | Farm gear pools and materials such as Burning Heart, Black Feather and Dragon Scale; no current use as a particular recipe is assumed. Prepare for Thanatos. |
| 129–150 | Thanatos Angelic Spire (126–135), Biolabs Arcane Sector (132–142), Vanguard (136–144), Crucible (140–148) | Improve eligible gear and refine, then tackle Thanatos and Eremes as real-time encounters. Base 150 does not require either boss. |

Legacy refinement uses capitalized ore in `inventory.materials`; newer item refinement uses lowercase inventory items (weapon level 1 `phracon`, level 2 `emveretarcon`, higher levels `oridecon`, armor `elunium`; prices and success/safe limits vary). Payon also rolls legacy ores separately. Do not promise ore or gear interchangeability. If 9% supply is too thin, add documented ore sources or an explicit conversion in a later implementation, with expected costs and economy tests. Do not require unsafe refinement for MVP entry.

## Boss proposal: solo-owner party first, cooperative second

Target live combat time is **from first damaging hit to boss death**, not travel or pre-pulls. Proposed absolute values below are starting hypotheses under existing stats, **not tested or calibrated**. Each encounter needs an iterative measurement with real 2–5 character parties and representative equipment; large high-level HP values are deliberate responses to current fast attacks, but may still be wrong by multiples. Raw ATK is not damage and must be checked against frontline DEF. The EXP below is the **total award for an owner**, distributed by the party reward policy below, not an award to every character. Bounties and first-clear bonuses are separate and must be included in the economy budget.

| Encounter | Baseline roster | Trial HP / ATK | Trial owner Base / Job EXP | First-hit-to-kill target | Mechanics and solo-owner plan |
|---|---|---:|---:|---:|---|
| Baphomet | 2 first-job characters, Lv 20–25 | 12,000 / 35 | 1,000 / 600 | 45–90 s | frontline + archer or support. Clear adds, leave the targeted circle and move inside the ring's inner safe area or outside its outer radius. Reserve heal/potions. Test without the third slot or advanced gear. |
| Phreeoni | 2–3 first jobs, Lv 26–32 | 18,000 / 50 | 1,500 / 900 | 60–120 s | spread from unmarked circle; stack inside the moving marked circle to share 180 damage, or let a healthy unit absorb it. Healer recovers afterward. Don't assume blind or status mechanics are implemented. |
| Thanatos Phantom | 3–5 characters, Lv 132–139 | 250,000 / 240 | 7,500 / 4,500 | 120–180 s | frontline holds; healer sustains; ranged attacks; all move inside ring's inner radius or beyond outer radius. Present a clear approach route for melee. Current ring is 3–8 units, 3 s warning, not a safe fixed-coordinate circle. |
| Eremes Containment Commander | 3–5 characters, Lv 145–150 | 350,000 / 300 | 11,000 / 6,600 | 150–210 s | focus boss, avoid the 2.5 s targeted burst, and use an available stun to interrupt a cast; don't assume every build has access to stun. Provide a no-stun dodge/sustain route. |

Current targeted/ring telegraphs and Phreeoni's marked/spread circle are available; player orders must actually be usable during cast windows. AI doesn't currently promise smart dodge/stack, so test manual group movement, pathfinding and high-latency accessibility. If manual micro is unmanageable for one owner, propose an explicit per-party `avoid` / `stack` tactic or clearly readable safe zones **as future work**, not a claim this already exists. Eremes stun cancellation already exists but boss immunities, cooldowns, telegraph timing and exploit-resistant stun lock need design. All proposed bosses should have visible cast warnings, readable safe spots and recovery windows; target ordinary hits ~5–8% frontline max HP and failed avoidable mechanics ~20–35% of an intended-level squishy's max HP, survivable at full HP, with at least 3 seconds of clear warning for party micro. Calibrate damage separately from ATK; Phreeoni's shared 180 is divided by participants, unlike the other fixed direct hits. Do not add unavoidable one-shots. Show attack timings and teach once before mixing mechanics.

These boss EXP awards are deliberately below an efficient long farming session. First clears should guarantee an account milestone and a useful, class-eligible reward or token, with repeat drops including optional build items—not unique mandatory power. Existing Baphomet grants Sanctuary relic and Phreeoni guarantees its MVP card; preserve already-owned items and communicate any changes. Proposed cooldown: one **rewarded** kill per owner per boss every 10 minutes, with unlimited unrewarded retries; 1 token per rewarded clear, first clear 3 bonus tokens, 10 tokens for a deterministic choice from that boss's non-exclusive pool. On cooldown, still count the Baphomet roster milestone only for a legitimately completed fight; however, cap milestone count to one per 10-minute window too to prevent instant reset farming while keeping the three-kill requirement. This is a policy choice; give existing eligible progress full credit and never revoke unlocked roster slots. Each reward and token system requires implementation and economic testing. At 10-minute cadence, Baphomet's three legitimate milestone clears take at least 20 minutes between first and third kills, excluding fight time.

## Party and future multiplayer policy

**Current local mechanics are not a secure multiplayer server.** Separate owner, character, and combat participant explicitly; one owner with five characters remains a solo player. Suggested field personal XP per eligible character = monster Base EXP × `max(0.60, 1.00 − 0.10 × (n − 1))`, where `n` is that owner's eligible characters sharing this kill, maximum 5. Thus 1/2/3/4/5 characters receive 100/90/80/70/60% each. Job uses the same factor; apply existing assignment bonus only after it if retained. Two characters dealing 1.5× solo kill rate each get 1.35× solo XP/min, not guaranteed: if the group only gets 1.1× kills, each gets 0.99×. Five characters on a spawn-limited field can still be slower individually; increase field capacity or distribute teams across maps rather than assume free speed. Compared with current 56% for two, this deliberately increases total character EXP and must be economy-tested. The 26.86h forecast is for n=1 only; do not extrapolate it to parties without measured group throughput.

For boss rewards, instead divide the listed **owner award** equally among eligible characters of that owner; each additional owner meeting eligibility receives their own same-sized award and their own token/loot roll. For field kills by multiple owners, apply the per-owner character formula to each qualifying owner, but assign field drops per owner with one material pool/roll per encounter event, never per character. Define meaningful participation as a server-verified damage, healing, tanking/mitigation or objective contribution within the encounter plus presence for a minimum duration (e.g. ≥30% of its active duration); support and disconnected players need a grace period, and no exact thresholds should ship without testing. Exclude spectators and trivial tags; don't penalize legitimate support. Use proximity appropriate to each arena rather than blindly using the existing <18 check.

Suggested co-op boss scaling for **1, 2, 3 owners** with each owner bringing at most five characters: boss HP **1.0× / 1.7× / 2.3×**, capped at 3 owners for this first design; base ATK **1.0× / 1.05× / 1.10×**, not per character. Lock owner count and scaling at first engagement, or reset encounter before admitting late joiners; disconnects retain scaling for a bounded grace period and allow a clean reset to avoid trapping a party. Do not rescale mid-hit. Mechanics target distinct owners where possible, not 15 simultaneous overlapping circles. Start with manageable telegraph counts, cap add pressure, and explicitly test tank, healer and DPS roles. More owners should ease coordination and permit recovery, but scale HP enough that time/reward does not encourage alt-account farming. If the audience would rather co-op be dramatically faster, choose a lower HP factor after measuring.

Example: a 12,000-HP Baphomet becomes 20,400 HP for 2 owners; at 300 effective team DPS per owner with both equally contributing, theoretical time is 34 seconds before travel/mechanics versus 40 seconds for one, a 15% reduction. This arithmetic is illustrative; effective DPS is not measured here. Each eligible owner receives 1,000 Base XP total split across their eligible boss characters, plus personal reward eligibility; a two-character owner's two members receive 500 each. Owner duplication/alt exploits need server identity and account policy; client-only checking cannot provide security.

## Testing, rollout and safety gates

1. Capture 100+ seeded trials per representative level/map and each of several class/gear percentiles, including valid, naturally earned promotions and resources. Include solo character farming, 2–5 character single-owner parties, cooperative owners, offline/live comparison, respawn caps, elite/miniboss frequency, pathing and automatic retreat. Measure kills/min, XP/hour, death/retreat, consumables, gear gains, p50/p90 TTK and job-cap idle time. Publish seeds and scripts. `advance()` and live `tick()` must also be compared with ambient world behavior; snapshots are diagnostic only.
2. Boss trials: test 2–3 first jobs for Baphomet and 3–5 for late MVPs, valid gear and attainable builds, support-heavy and no-healer parties, manual dodge/stack, accessibility, optimized ranger/skill builds, repeated resets. Instrument first hit, cast, player response, deaths, result, and completion time. Aim for 70–85% clear rate for a prepared at-level party with reasonable correct actions; unprepared/mistake-heavy attempts should be less reliable, not impossible. Targets are hypotheses; compare by class and gear before adjusting. A manual-play study is needed to test whether one owner can actually control the team.
3. Check an entire cohort's economic paths: each roster slot unlock, required forge mats, gear equip restrictions, refine ore/zeny and drop percentiles. Bosses cannot be required for max level, but Baphomet remains a roster unlock. Prevent boss reset, disconnected recipient, simultaneous kill and multi-owner double-award exploits via server-authoritative, atomic event IDs, per-owner reward ledger and cooldown timestamps. Treat client commands, save data and clocks as untrusted; reconcile disconnects and retries idempotently. This is a future architecture, not security currently delivered.
4. Version the balance rules and migrations. For existing Base/Job levels, preserve earned level and proportion of progress within the current level (cap safely); never de-level or remove earned skills, gear, cards, materials, boss progress or roster slots. Preserve active team/map orders and boss/offline exclusion. Consider preserving the old curve for existing characters until their next level if proportional conversion feels unfair; pick and test one policy before rollout. Make migration one-time, validate old saves/backup, support interrupted settlement and rollback, and handle promotions and capped XP explicitly. Relative progress will not preserve absolute unspent EXP; clearly explain the trade-off to players.
5. Implement behind a balance version/feature flag on a future branch; deterministic tests cover formula boundaries, probabilities, rounding, concurrent offline cap, boss reset/reward cooldown, migration, multiplayer eligibility and sync. Roll out after telemetry/simulation and player feedback, not solely from these estimates.

## Research notes and sources

RO has many historical and Renewal variants; it supplies design inspiration, **not** numbers to copy directly into a five-character idle game. iRO's documentation describes level-difference experience adjustment and equal-share party bonus ([iRO Wiki: Experience](https://irowiki.org/wiki/Experience)); another official-server ruleset removed level-based penalties ([iRO Wiki: RE:Start](https://irowiki.org/wiki/RE:Start)). Renewal and pre-Renewal EXP tables differ ([RateMyServer EXP tables](https://ratemyserver.net/index.php?page=misc_table_exp&op=23)). Its [Baphomet](https://ratemyserver.net/index.php?page=re_mob_db&mob_id=1039) and [Phreeoni](https://ratemyserver.net/index.php?mob_id=1159&page=re_mob_db) database entries illustrate distinctive health, reward and ability profiles at RO's much larger scale. Community encounter advice illustrates positioning, resists and party roles ([Endless Tower guide](https://roggh.com/endless-tower-guide/)); these are ideas, not claims that corresponding mechanics exist here. Numerical targets and multiplayer formulas above are original proposals for this project, not values established by those sources.
