# Endgame build and farming review

> Historical balance snapshot: GX Rolling Cutter/Ripper behavior has since changed. See `docs/SKILL-FIDELITY-PLAYBOOK.md` for current behavior.

## What changed

- The Dual-Dagger GX guide now says no shield, half of the second dagger's weapon ATK, and one combined hit. The Katar Ripper guide explains when charges build and when the ranged strike spends them.
- The Warlock Tetra guide explains which four Auto-Buffs to use, that the cast consumes all four spheres, and that the high-level MVP bonus goes to the main hit rather than the splash.
- Tests train the class one promotion at a time and apply only this job's actual budget. Sura's existing SP-reserve guide remains unchanged. All 56 non-Novice jobs have at least two selectable builds.
- Oratio and Renovatio use verified RO client textures with field motion matched against original client captures. They attach to the actual afflicted monster or healing recipient. The skills, sound triggers, cast range, and timings of the gameplay effects are unchanged.

## Lv. 150 gear and material check

12 ten-minute simulations: two seeds (240, 586), three maps, two solo
classes. Each run wears the Lv. 150 armory rung — the Mythic weapon, the
role set for its build and the universal Mythic trinket pair — with a +17
weapon / +10 armour refine, initial stock, setup, and Materials assignment.
These are controlled comparisons, not promised farming rates.

| Field | GX kills (seed 240 / 586) | Warlock kills (seed 240 / 586) |
| --- | ---: | ---: |
| Biolabs Arcane Sector 2F | 307 / — | 444 / — |
| Biolabs 3F Vanguard Hall | — / 270 | — / 252 |
| Nogg Caldera 2F | 564 / 533 | 451 / 452 |

GX held 190 ASPD and 8% skill crit from the trinket pair; Warlock held
134 ASPD, 8% skill crit and 2,497 MATK. Neither class was downed, and both
stayed inside their carried potion stock. Drops and Zeny varied with the run
and mob mix; this sample does not justify changing either rate. The live
Volcanic and Dragonward costs and the existing drops remain unchanged.

Reproduce with `node scripts/audit-endgame-field-loadouts.mjs`. The test uses
local synthetic characters and does not touch production accounts.
