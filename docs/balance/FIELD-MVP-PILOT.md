# Field MVP pilot: Golden Thief Bug

This first pass builds on the released `5c14ee3` game rather than merging the
old stack. [#31](https://github.com/kingz117711/Ragna-Tactics/pull/31) records
the field registry, encounter lifecycle and per-owner reward policy.
[#32](https://github.com/kingz117711/Ragna-Tactics/pull/32) records why
dedicated boss expeditions suspend before offline or hidden-tab catch-up;
it merged into the #31 branch, not directly into production. The current
game already contains the equivalent safety logic, all ten art-ready
bosses, active combat behavior and reward handling.

## Candidate behavior

- The default production gate stays closed. No public encounter is enabled.
- If approved later, nominate Golden Thief Bug only. A fresh or existing save
  gains one passive encounter on its first live tick with a standing
  adventurer in Culvert 4F; loading the save or running catch-up does not
  introduce a new boss. Repeated ticks and reloads do not duplicate it.
- Legacy population migration counts ordinary monsters separately from an
  MVP. Neither the pilot nor a migration spends a regular mob slot on the boss.
- No change to dedicated expeditions, card policy, existing payouts,
  achievement progress, Cloudflare settings, or the Base EXP curve.
- Before public activation, smoke-test the actual browser controls and decide
  whether the first encounter should require more movement. The probe below
  is consistent with an accessible first boss, not proof that further MVPs
  are ready. Also test disabling an already-spawned pilot without losing
  recorded rewards; closing the gate only prevents new spawns.

## Current-build evidence

`node tools/balance-research/golden-thief-bug-pilot.mjs` uses the full
32,240 HP Golden Thief Bug on Culvert 4F with regular mobs left intact.
Four seeds each at Lv 40 and 50, with Knight/Priest, starter equipment,
rank-5 combat rotations. The reacting arm uses actual movement/focus
commands to respond to every telegraph; there is no position teleport.

| Level | No explicit dodge | Reacts to telegraph | KO |
| --- | --- | --- | --- |
| 40 | 4/4 clears, 78–81s, lowest party-member HP 59% | 4/4 clears, 97–101s, lowest 74% | 0 |
| 50 | 4/4 clears, 62–64s, lowest 61% | 4/4 clears, 79–81s, lowest 79% | 0 |

The ring is worth moving out of for safety, but this duo could safely trade
hits for speed. This probe is not solo validation or a full gear comparison.

### Pyramid and the 168-hour target

`node tools/balance-research/field-tempo-pyramid.mjs . live` measured
16 matched Lv 40 Knight/Priest runs on Pyramid 3F (eight seeds per rotation,
15 minutes each). Compare to the historical pre-combat reference in
[FIELD-COMBAT-TEMPO.md](FIELD-COMBAT-TEMPO.md):

| Rotation | Prior party EXP | Current party EXP | Change | Current kills |
| --- | ---: | ---: | ---: | ---: |
| Default | 1,222,293 | 1,335,828 | +9.3% | 1,986 |
| Rank 5 | 1,277,477 | 1,154,142 | −9.7% | 1,875 |

No one went down or left the map. The effect is rotation-dependent,
not a universal Pyramid penalty. No EXP values are changed. A fresh
multi-band comparison with realistic solo/duo builds and active/offline
times is still needed before changing the Lv 1–150 curve.

## Verification

The build and syntax check passed. All 54 focused MVP tests passed. Three
Chromium checks exercised manual focus, exclusion from automatic targeting,
the warning, a saved first clear, and the normal pilot spawn after restoring
a guest save. The final browser check changes only the frozen allowlist for
its own page; it verifies full HP, passive behavior and the same boss ID after
reload. The clear-reward browser test uses a short fixture; the separate
full-HP probe above provides the fight timing.

### Matched floor check and wider active-play screen

Run the same two seeds with the same Lv 42 equipment and rotations on each
floor. Figures below are hourly equivalents of five-minute samples: they
compare routes but are not sustained-hour forecasts. Both solo and duo arms
had zero downs.

```sh
PROGRESSION_XP=1 MATCHED_LEVEL=42 MAPS=pyramid-1f,pyramid-dungeon,pyramid-crypt,mjolnir-dead-pit SECONDS_TOTAL=300 SEEDS=41,5095 node tools/balance-research/regular-mob-pressure.mjs
```

| Map | Solo XP/h | Duo XP/h per character |
| --- | ---: | ---: |
| Pyramid Outer Maze 1F | 87,708 | 48,938 |
| Pyramid Sarcophagus 3F | 499,428 | 311,490 |
| Pyramid Royal Crypt 4F | 602,994 | 458,460 |
| Mjolnir Dead Pit | 298,248 | 248,796 |

Pyramid 3F delivered **6.4×** Pyramid 1F's duo EXP per character despite the
duo killing fewer monsters on 3F in both seeds. The maps have overlapping
Lv 42 eligibility. Pyramid 1F uses Familiar, Skeleton and Poporing with
32/72/54 raw XP; 3F uses Mummy, Isis and Zombie at 535/639/75. The level
display and eligibility adjustment does not rewrite species reward values.
Prefer investigating 1F's local mob/reward mix before raising global XP;
changing shared species would also affect their low-level maps.

The same short screen across ten maps (omit MATCHED_LEVEL and MAPS to run the
default set) had no downs, with a leading solo XP rate per character in all
ten maps under this one composition. That does not justify buffing parties
universally: the duo kills more and the output measures XP per character, not
the party's total or carry value. These short samples do not validate 168
credited hours or its active/offline split.
