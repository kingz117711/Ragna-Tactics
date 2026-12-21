# Challenger Tower

**Integration status:** The no-reward pilot is accessible from the Challenger Tower card above Tavern on desktop (and the main menu Tower button on phones). Weekly and Infinite runs use the actual guild and the main game's HUD, controls, fixed-step simulation and renderer. Selected characters temporarily leave their fields; other fields continue, and prior assignments are restored on exit. Damage and supplies spent carry back to the field; Tower-only healing and revival never improve the returned field state. Regular and Infinite bests are saved separately, and the weekly encounter rotation does not revoke earned Regular checkpoints. The five-floor checkpoints are available in the lobby. The main renderer uses the authored 3D chamber with an animated WebGL scene with a lower near-front default (6° yaw, 31° tilt) derived from #269’s perspective, sharing projection for scenery, actors, warnings and ground picking; the graphics rate adapts to rendering cost, reduced motion uses a still scene, and painted architecture is used when WebGL is unavailable. Sprites are composited over the chamber; the camera remains fixed in angle during play, with the usual pan and zoom. Desktop full screen adds vertical field space while keeping battle controls. Selected Tower crew can heal and revive each other without changing persistent field parties, and ordinary field safety retreat is disabled for Tower crew. Rewards remain disabled. The standalone lab is still detached. Weekly reset/progress are client-managed, not server-authoritative; balance, full boss mechanics, rollback compatibility, offline/crash behaviour and wider release QA remain unfinished. Do not enable payouts.

**Review evidence for this revision:** The isolated integration passed focused engine and browser checks, including a signed synthetic Cloud Compare conflict, desktop/mobile Tower entry, foreground floor clear, tab-away, save restore, and WebGL fallback. Balance is still provisional: in two weekly rotations a five-member built fixture cleared sampled floors 5, 10, 55, 95 and 100, while the basic fixture cleared only floor 5. The intended three-member early group cleared floors 5 and 10 six times each, with per-rotation medians of about 56 and 104 seconds. These fixed synthetic kits are not a general clear-rate promise; miniboss-specific mechanics and the final pace still need a balance pass. No reward path is enabled.

**Original design handoff, 13 December 2026:** The sections below describe the original 3D staging package and proposals. The integration status above supersedes historical statements about what the game lacks.

[All 100 floors](FLOORS.md) · [Encounter source](../../src/challenger-tower/plan.js) · [Geometry](../../src/challenger-tower/layout.js) · [Scene API](../../src/challenger-tower/scene.js)

Run `npm run dev` and open [the arena viewer](http://127.0.0.1:5173/src/challenger-tower/preview.html) on the dev server (substitute its printed port if different). Chamber tabs jump to showcase floors. On WebGL 2, drag the stage to orbit and tilt. The sliders also work by keyboard. Auto orbit sweeps the room for inspection. Reset view returns to the play angle. Reduced motion disables the automatic sweep and holds staged poses and environmental motion still. Change the floor or switch to Endless, choose a wave, inspect the empty chamber, light the gate, check the walkable overlay or zoom in. Direct links accept `?floor=99` and `?mode=endless&floor=101`. All actors are staged in idle poses using the game's sprite system.

## Reviewing the 3D revision

With WebGL 2, the camera looks down from a perspective projection. Try a slow sweep from −30° to +30° at 28° elevation. The foreground stairs should pass across the shaft, the two rows of columns should separate, and the party should stay planted. Inspect the central crest at 130% zoom, then choose Gate open to lift the portcullis. The original illustrated view remains as a compatibility path for browsers without a WebGL 2 context.

- [Chambers](../../src/challenger-tower/chambers.js) builds the architecture. The outlines and the party, guard and boss sockets still come from the floor plan. The undercroft, stairs, arches, balconies, lanterns and balustrades all occupy 3D coordinates.
- [Geometry](../../src/challenger-tower/geometry.js) assembles indexed surfaces with normals, material coordinates and optional rotation pivots. [Lighting](../../src/challenger-tower/lighting.js) supplies directional shadow sampling, local torch light, animated materials, depth shading and a highlight pass. The sunlight shadow map represents the static masonry and updates as the gate opens. Moving decorations do not cast per-frame moving shadows.
- [Renderer](../../src/challenger-tower/tower-gl.js) draws the room into a dedicated depth-tested WebGL 2 surface. The detail pass uses the project's own material textures. The shared indexed height mesh remains flat inside the gameplay boundary. Elevation changes start beyond its edge. The stage uses a 960×564 internal render on small screens and 1600×940 otherwise. These are render resolutions, not device frame-rate guarantees.
- Chamber-specific movement includes falling petals and water, moving gears and molten channels, nested armillary rings, waving banners, an orbiting eclipse ornament, rising sparks and a lifting gate. The gate opens on a visual input from the viewer. It does not grant progress.

## The climb

The first view from the south stair should tell a player where their party lands, where the danger starts and where they leave. Each chamber keeps the forward route clear. A five-person formation fits the entrance, grouped enemies can be pulled towards the medallion and a ranged party can rotate around either edge. The large central motifs are permanent floor inlays. Reserve moving, high-contrast ground markers for actual enemy warnings.

| Chamber | Visual identity | Combat use | Showcase |
|---|---|---|---|
| Vesper Basilica | Limestone, crimson carpet, gold rose window, fluted columns | Wide lateral staging along a long edge. The runner shows the centre line. | F10 · Golden Thief Bug |
| Rainfall Cloister | Celadon stone, blossom canopy, falling water, trailing plants | Rounded shoulders allow retreat around both sides of a lane. | F20 · Drake |
| Cinderworks | Riveted basalt, copper drive wheels, hot chimneys and chains | Long bevels narrow the corners. Diagonal brass strips orient the party for a stack. | F60 · Ifrit |
| Astral Archive | Indigo slate, tiers of books, a moving celestial dial | A continuous near-circle gives a ring attack an easy escape arc. | F80 · Gloom Under Night |
| Eclipse Throne | Dark marble, a chained dais and a black sun above the crown | The first hall's star returns under an eclipse. Two clear side pockets frame the last duel. | F100 · Thanatos Phantom |

The usable area is approximately 38–40 by 28–29 world units across the projected axes after the wall inset. Each footprint is convex. There are no internal blockers, hidden stairs, floor damage, fake doors or collision on ornamental objects. All five are used repeatedly. Within each ten, the home hall stages 1, 2, 6, 7, 9 and 10. A second hall stages 3, 4, 5 and 8. The home and second halls change by chapter. The same landmark always means the same thing.

## Player workflow

1. **Enter from World Atlas.** Offer Regular and Endless, personal best, the next payable floor, checkpoint picker and this week's claimed count. Show the next boss, suggested party level, material rewards and reset countdown before confirming. No entry fee or keys for the pilot.
2. **Choose one to five active characters.** Show jobs, carried potions, tactics and a warning that these characters leave their field assignments. Record their return locations. Do not recruit resting Tavern guests, duplicate characters, change equipment or interrupt other field teams.
3. **Start at 1 or an unlocked block.** Load the room before releasing enemies. Spawn the team facing north. Allow ready-up and a three-second formation countdown. Keep manual move, focus orders, skill targeting and existing auto tactics. Allow party changes only outside the instance.
4. **Clear every wave.** The north seal stays shut until every scheduled spawn is resolved and every enemy is dead, including guards. Give 1.5 seconds of warning at the next group's sockets. Defeating a boss early does not advance the floor. No field respawns. No reward on individual kills.
5. **Settle the floor.** The server validates completion and atomically records the clear, unlock and any payout. Show the confirmed materials or “Already collected this week”. Light the stair only after confirmation. A retried request returns the original receipt. Offer Next floor and Leave. Auto-advance may continue ordinary floors, with a stop before each mini or MVP.
6. **Recover between floors.** Proposed free 20% max HP/SP for living members, actual carried consumable costs and no free mid-fight revive. Use existing permitted resurrection skills. At each completed five-floor block restore the party for the next block. Preserve cooldowns within a block. No offline settlement, automatic field revive or concurrent field income for tower members.
7. **Wipe, leave or disconnect.** A wipe ends the attempt. A return starts at an unlocked block. Keep settled clears and spent supplies. A disconnect can recover a still-live server instance during a short grace period, otherwise use the last settled checkpoint. Restore validated prior assignments exactly once. Floor 100 awards completion and an optional cosmetic title, then returns to the lobby.

### Progress and reset contract

Keep the highest consecutively cleared floor and the weekly payout ledger separate. Within a run, Next means the cleared floor plus one. On a new entry the latest start is `1 + 5 × floor(highestClear / 5)`. F100 finishes Regular, with F96 the last selectable replay block. Never unlock or pay earlier floors by jumping.

| Highest clear | Latest re-entry | Behaviour |
|---:|---:|---|
| 4 | 1 | Replay 1–4 without a second weekly grant |
| 5 | 6 | First checkpoint |
| 26 | 26 | F26 is already paid. F27 is the next payable floor. |
| 27 | 26 | Replay 26–27. New rewards begin at 28. |
| 99 | 96 | Retry the final five |
| 100 | Complete | Regular replays remain open. Endless continues at 101 if its own F100 was cleared. |

**Recommended reset** is Monday 00:00 Malaysia time (Sunday 16:00 UTC), per account, at authoritative settlement time. Keep the best and unlocked checkpoints across weeks. Refresh entitlement only. Offer “Start at 1” to earn the full week again. Skipped floors stay unclaimed. A reconnect across reset must resolve the same clear ID to its original week before considering a new grant.

Use one authoritative attempt ID and an immutable receipt per (account, attempt, floor). Add a unique constraint for Regular grants on (account, server week, floor), independent of party or slot. Never take reward quantities, week, progression or clear verdicts from a browser. Reconcile concurrent tabs, delayed retries, old saves, full bags and abandoned sessions in the same settlement path. If items cannot fit, keep the exact grant pending under the receipt. Do not drop it on the floor or silently auto-sell it.

## Encounter direction

**80 normal floors, 10 mini bosses and 10 MVPs.** Every slot is authored in the [floor book](FLOORS.md), including exact species counts, waves, arena, target level, total HP, pressure and payout. Positions live in the plan. On floors ending 1–4 and 6–9 only normal species appear. Floor 5 of each chapter has one mini and two ordinary guards. Floor 10 has one MVP and two guards. A chapter opens with a screen, then splits, rear threats and a relief wave. After the mini, heavier escorts and two-wave formations lead to the MVP.

| Floors | Suggested team | Mini test | MVP test |
|---|---|---|---|
| 1–10 | 3, Lv30–43 | Mastering · separate the guards | Golden Thief Bug · step outside a short burst |
| 11–20 | 3–4, Lv45–58 | Strouf · keep the rear clear | Drake · sidestep a marked lane |
| 21–30 | 4, Lv60–73 | Anubis · interrupt a long cast | Osiris · cross a marked ring before detonation |
| 31–40 | 4, Lv75–88 | Mobster · break a flank | Orc Lord · bait a charge away from allies |
| 41–50 | 4–5, Lv90–101 | Dark Illusion · identify the caster | Dark Lord · space out falling meteors |
| 51–60 | 5, Lv103–113 | Volcano Salamander · sustain through burns | Ifrit · regroup for shared damage |
| 61–70 | 5, Lv115–124 | Hatii · escape a slow zone | Detardeurus · rotate out of the cone |
| 71–80 | 5, Lv126–135 | Time Holder · time a defensive skill | Gloom Under Night · alternate inside and outside |
| 81–90 | 5, Lv136–144 | Doppelganger · peel off a support | Eremes Guile · survive a marked pursuit |
| 91–100 | 5, Lv145–150 | Naght Sieger · conserve cooldowns | Thanatos Phantom · combine safe lanes, rings and a final stack |

These are proposed tower behaviours. Use the existing species, native sprites and supported telegraphs. Keep tower instances isolated from field tiers, spawners, quest counters, hunt lockouts and MVP loot. In particular the field encounter registry and dedicated MVP registry are both needed to resolve all fourteen bosses.

### Tuning prescription for the combat agent

- Start with the book's **encounter-wide** HP. On normal floors share it across all waves with weights 1 / 0.85 / 0.9 / 1.5 for screen, flank, specialist and heavy respectively. The chapter's four IDs are in that order. Give the mini 75% or MVP 90% of its budget and divide the remainder evenly between guards. Assign rounding residue once. Avoid double-applying field multipliers.
- Pressure is a tuning index, independent of the actual player's stats. Use a fixed reference tank at the listed level with level-appropriate unrefined gear. At index 100, target a post-mitigation basic hit of 3% of that fixture's max HP per two seconds. Multiply by index/100 and role weights 1 / 0.8 / 0.75 / 1.4 / 1.8 / 2.1 for screen through MVP. Convert to fixed tower attack values with the real damage pipeline. Retain elemental identity. Do not scale against the entering team or erase gains from gear.
- Target ordinary floors at 20–45 seconds, mini fights at 45–90 seconds and MVPs at 90–180 seconds for the intended party. Start a soft enrage at 180 seconds on MVPs, adding 10% outgoing damage every 15 seconds. Adjust HP for pace, outgoing damage for sustain and warning windows for tactics separately.
- **F100** starts with a 375 million total budget, including 337.5 million for Thanatos and two 18.75 million guards. A three-minute clear needs about 2.08 million effective party DPS. Begin with a single marked lane. At 70% boss HP alternate lanes and rings. Below 35% add a stack after the ring resolves. Leave at least 2 seconds to regroup. Never overlap contradictory orders. Keep safe destinations on the mask and make all warnings readable while zoomed out.
- Treat these as **unvalidated starting values**. For each milestone, run at least 30 fixed seeds per fixture with the real skill, potion and party code. Log time, incoming spike, death cause, consumables and manual interventions. Compare four fully geared Lv150, five Lv130 in ordinary gear, five Lv145–150 with level-appropriate complete sets, cards, enchants and +14 to +17 main pieces, and a +20 ceiling team. Target a 50–70% first-attempt clear for the prepared five at F100 with good orders, below 15% for the two weaker controls and above 85% for the ceiling team. Include magic, physical and mixed teams. If none can reach the DPS requirement, lower the budget before considering gear changes. This is a difficulty target, never a hard equipment check.

## Payout proposal

See the [economy review](ECONOMY-REVIEW.md) for an owner-facing recommendation, a 30-seed early-floor diagnostic and release gates.

Regular pays **once per floor per account per week**. Let the band be 1 through 5, increasing every 20 floors. Multiply each cell by the band. Choose Oridecon or Elunium before entering and pin that choice to the attempt. Use existing Enchanting Dust through a tower-specific grant, never by adding fake field kills.

| Clear | Dust | Chosen ore | Zeny |
|---|---:|---:|---:|
| Normal | 1 | 0 | 3,000 |
| Mini | 3 | 1 | 15,000 |
| MVP | 6 | 2 | 30,000 |

| Cleared from F1 | Dust | Ore | Zeny |
|---:|---:|---:|---:|
| 20 | 34 | 6 | 138,000 |
| 26 | 50 | 8 | 198,000 |
| 40 | 102 | 18 | 414,000 |
| 60 | 204 | 36 | 828,000 |
| 80 | 340 | 60 | 1,380,000 |
| 100 | 510 | 90 | 2,070,000 |

At the current 25 Dust design cost, F26 funds two rolls and a full week funds twenty with ten Dust left. This gives lower parties a reachable goal. Owner direction: Regular weekly MVP floor clears may also roll that MVP’s normal repeatable drop table at its existing rates, including any card or equipment drops actually present for that species. Do not reissue first-clear-only guarantees or field hunt credit by default. The roll and material grant should occur once per account and floor per week in the same authoritative receipt; this is a recommended implementation boundary, not yet implemented. Endless does not receive normal MVP drops. The material amounts are still proposals, not owner-approved rates. No extra kill Zeny or EXP in the initial pilot. Measure field income before approving payouts.

### Endless

A separate best, checkpoints and run ID. Start at 1 and continue through 101 and beyond. Reuse the 100-floor book. Every century shift the room rotation one place and raise the HP budget by 46M / 90M / 385M for normal / mini / MVP. Add 245 pressure points per century and hold the level reference at 150 after F100. Four slots per century (10, 40, 70, 100) rotate Baphomet, Pharaoh, Eddga and Phreeoni. Other slots preserve the Regular matchups. The first 100 Endless floors plus Regular use the full 14-MVP roster.

**Repeatable material route.** No normal MVP drop-table rolls in Endless. Enchanting Dust is desired in Endless. Candidate amounts: one Dust per normal, two per mini and five plus one chosen ore per MVP. That is 15 Dust and one ore per ten, with zero Zeny. No weekly lock. Let a party repeat a completed ten-floor segment. Keep a server cursor per active segment and pay a given position only once until all ten are complete. Resetting, wiping or changing parties cannot reopen the first easy floor for payment. A failed attempt can resume at the five-floor checkpoint without duplicating settled positions. Keep the highest unlock when replaying. Benchmark the easiest ten against equal-time field farming before release. Aim for 25–40% of the field's material value per active hour, using a server-side rolling cap if needed. Deeper clears confer prestige and a personal record, not uncapped payout multipliers.

## Integration order and acceptance

1. **Scene and navigation.** Resolve the plan's hall through `towerLayout(hall)`. Register its stable `challenger-*` ID in the instance's navigation resolver before any field lookup. It is already in runtime units. Use the 104×104 mask, half-unit step, origin [−26, −26], open dots and blocked hashes directly. Never rescale it as a source map. Anchors are world coordinates. Resolve the boss directly and other groups by socket. Project with the normal field transform. Do not move collision to the drawn stair outside the parapet.
2. **Renderer.** Await `createTowerScene(hall)` on room change and use [the staging viewer](../../src/challenger-tower/preview.js) as the reference. Pass a [tower camera](../../src/challenger-tower/camera.js) to `scene.draw(ctx, camera, seconds, gateLift, showWalkMask)` in a 1600×940 logical viewport before telegraphs and sprites. Interpolate gateLift from zero to one after a settled clear. For WebGL, use `camera.project(unit)` for feet, scale sprites by its `k`, sort by increasing `depth`, and use `camera.pick(x,y)` on viewport coordinates for ground commands. Use the same projection on each vertex of a warning area. The fixed-angle fallback uses the field transform as shown in the viewer. Keep only the active room, dispose replaced and stale scenes, and reuse `scene.minimap` with `layout.rect` for the stable north-up overview. The preview composites sprites over the completed environment. Verify actor visibility at the outer rail and all five room boundaries during gameplay integration.
3. **Simulation.** Add validated join, ready, next and leave commands to the DOM-free simulation. Use deterministic attempt seeds and the supplied socket sequences. Exclude tower members from normal, background and offline field settlement. Test full-party pathing, focus orders, edge knockback, simultaneous final deaths, wave gaps, retreat and a wipe on floor 27.
4. **Persistence and economy.** Implement server-side receipts, versioned account defaults and independent weekly and Endless ledgers before enabling any grant. Verify old saves, full inventory, a second tab, a lost response after commit, duplicate final hits and a retry spanning Monday midnight. Verify that old clients cannot overwrite the new progression.
5. **Lobby and QA.** Add the Atlas entry behind a rollout flag. Confirm a five-person team can reach all groups from the bottom stair at desktop and phone widths. Test all ten bosses with melee and ranged teams, F99 → F100 → completion and Endless F100 → F101. Verify the unchanged field and Tavern after leaving. Record balance results before turning on rewards.

Run `node --test tests/challenger-tower.test.js`, `node scripts/tower-atlas.mjs --check` and `npm run test:browser -- tests/browser/challenger-tower.spec.js`. Regenerate the floor book with `node scripts/tower-atlas.mjs` after changing the plan.

### Weekly roster and experimental tuning

The review lab rotates every floor's monsters weekly (chapter packs repeat after
10 weeks; the 14 MVPs repeat after 14; the combined rotation repeats after 70).
The chosen week is pinned for the entire attempt. The clock currently
uses Monday 00:00 Malaysia time (UTC+8); this is a **provisional product choice**,
not a server-authoritative reset. The generated `FLOORS.md` is the original
week-zero roster and authored budgets, not the currently active roster or the
lab's tuned HP. A production service must select and pin the week itself.

Provisional floor HP and MVP HP curves are enabled in the live pilot; the lab can switch them off independently. MVPs on a particular floor use a common HP,
attack, defense, level and basic AI template; their guards also use a common
combat template. Boss warning shapes remain species-specific, and ordinary
floor species retain their native combat traits. Equal displayed budgets do not
prove equal difficulty. Curves do not affect ordinary fields and are **not a
production balance or reward rollout**. The standalone lab uses a synthetic party; the in-game entry uses the live guild.


### Runtime and checkpoint safety

The main loop drives `live-session.js` on the same simulation state as field
farming. A save during an active run projects the selected members onto their
prior assignments on a copy, preserving used supplies and current vitals while
omitting the transient room. Reloading or a crash resumes from that safe field
checkpoint, not the middle of the run. A hidden tab ends the run before offline
settlement. Floor clears update client-side milestones, not authoritative
receipts. Rewards, including normal MVP drops and Infinite Dust, remain disabled.
More testing is required for cloud conflict/rollback, unusual interruption paths,
full 100-floor playthroughs, player gear combinations and all boss mechanics.

### Additional balance sampling

With the built synthetic five-character fixture, recommended floor levels, a
240-second cap, and two seeds per floor, weeks 2 and 7 both cleared sampled
floors 1, 5, 10, 20, 35, 50, 75, 90 and 100 (36/36). This is not a balance
approval: floor 75 ranged from 34.9–35.1 seconds in week 2 to 96.9–97.8 seconds
in week 7. Those isolated full-health runs did not model five-floor attrition,
different real parties, manual play or the long tail of weekly rosters. Avoid
retuning from this small sample alone; rewards remain disabled.

Five-floor block trials were then added to the diagnostic (`BLOCK=1`): one
seed for every checkpoint in weeks 0, 1, and 7, using the level recommended
for the start of each block. All 300 floor attempts cleared within 240 seconds
after applying a common floor template to rotating mini-bosses and their guards.
Before that fix, week 1 floor 95 timed out at 240 seconds; three additional
seeds cleared it in 56.4–57.4 seconds afterward. Across the 300 attempts,
mini-boss floors took 31.1–65.3 seconds and MVP floors 70.3–101.5 seconds,
with no party deaths in this fixture. These are synthetic trials, not a claim
that every roster or party is balanced. The previous base commit was also
checked to preserve both Tower progress fields through a save round trip.
