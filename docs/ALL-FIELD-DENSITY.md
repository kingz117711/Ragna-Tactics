# Field density audit and respawns

Baseline is the initial #240 review build. Payon Forest has 28 residents in production, 48 in that review, and **84** here. The other counts are unchanged between production and the initial review. All 77 non-boss fields were checked. A similar issue means at least 30 valid samples along the main hunt routes but a walkable, visible ordinary mob within 20 world units on fewer than 75% of them. Four dedicated MVP arenas are excluded and unmodified.

The 14 additional fields flagged by that check receive new connected hunting points. This is not a blanket multiplier. New enemies are ordinary, at least 26 units from deployment, and use appended save slots without remapping prior placements, wounds, or cooldowns.

Ordinary spawns use 3–8 seconds. Field minibosses retain 300 seconds but select a different walkable point reachable from deployment, away from the previous point and entrance, like the roaming elites. Existing elite rank/cooldown logic and Field MVP lifecycles are unchanged.

The table reports main-route samples with a visible ordinary mob within 20 units. It is not a per-hour kill or MMO population target.

| Field ID | Residents before → after | Covered route samples before → after |
| --- | ---: | ---: |
| forest | 48 → 84 | 109/127 → 126/127 |
| prontera-culvert | 41 → 53 | 87/122 → 120/122 |
| mjolnir-dead-pit | 36 → 89 | 46/198 → 198/198 |
| meadow-east | 36 → 48 | 30/43 → 43/43 |
| byalan-abyss | 36 → 52 | 38/89 → 82/89 |
| mjolnir-shaft | 36 → 56 | 39/100 → 100/100 |
| payon-shrine | 36 → 75 | 83/205 → 205/205 |
| sunken-ship | 36 → 48 | 24/37 → 37/37 |
| orc-crypt | 37 → 49 | 50/70 → 70/70 |
| clock-basement | 36 → 57 | 55/122 → 122/122 |
| magma-dungeon | 41 → 64 | 68/143 → 143/143 |
| magma-2f | 36 → 48 | 47/78 → 78/78 |
| ice-dungeon | 40 → 61 | 44/108 → 107/108 |
| ice-sanctum | 38 → 50 | 33/71 → 70/71 |
| biolabs-arcane | 37 → 49 | 67/98 → 94/98 |

Run `node scripts/patch-sparse-field-density.mjs --check` to regenerate the deterministic audit of all 77 fields.
