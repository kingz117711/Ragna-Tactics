# Endgame build and farming review

## What changed

- The Dual-Dagger GX guide now says no shield, half of the second dagger's weapon ATK, and one combined hit. The Katar Ripper guide explains when charges build and when the ranged strike spends them.
- The Warlock Tetra guide explains which four Auto-Buffs to use, that the cast consumes all four spheres, and that the high-level MVP bonus goes to the main hit rather than the splash.
- Tests train the class one promotion at a time and apply only this job's actual budget. Sura's existing SP-reserve guide remains unchanged. All 56 non-Novice jobs have at least two selectable builds.
- Oratio and Renovatio use verified RO client textures with field motion matched against original client captures. They attach to the actual afflicted monster or healing recipient. The skills, sound triggers, cast range, and timings of the gameplay effects are unchanged.

## Lv. 150 gear and material check

24 ten-minute simulations: two seeds (240, 586), three maps, two solo
classes and two accessory pairs per class. Each matched pair used the same
class, skills, field, 140-tier armor, +17 weapon/refine, initial stock,
setup, and Materials assignment. These are controlled comparisons, not
promised farming rates.

| Field | GX kills: Keenstrike / Quickstep | Warlock kills: Spellburst / Ironward |
| --- | ---: | ---: |
| Biolabs Arcane Sector 2F | 583 / 595 | 834 / 841 |
| Biolabs 3F Vanguard Hall | 524 / 514 | 474 / 431 |
| Nogg Caldera 2F | 1125 / 1084 | 870 / 870 |

GX reached 192 ASPD with either pair, so swapping to Quickstep didn't raise
attack speed in this specific loadout. Warlock used fewer white potions in
Arcane Sector with Ironward (91 vs 105), while Spellburst cleared about 10%
more mobs in Vanguard. Neither pair was the universal winner. All runs
finished without a downed character. Drops and Zeny varied with the run and
mob mix; this sample does not justify changing either rate. The live
Volcanic and Dragonward costs and the existing drops remain unchanged.

Reproduce with `node scripts/audit-endgame-field-loadouts.mjs`. The test uses
local synthetic characters and does not touch production accounts.
