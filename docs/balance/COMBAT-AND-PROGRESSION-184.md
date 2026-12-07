# Shared combat and Lv. 150 progression
Based on foundation #184. This bundle changes Pages only; no Worker, database, or new save fields. Normal released population remains in use.

## Behavior
- Outgoing damage scales by the attacker's build, attributes, gear and Base Lv. beginning at Lv. 61. The same calculation runs against field enemies and MVPs; explicit target modifiers such as Abysmal Knight, elements, and encounter shields still apply. Both basic and eligible skill crits ignore Flee and subtractive DEF. Crits cannot bypass shield, reach or participation checks. GX's off-hand retains its half-weighted contribution, not a second crit roll.
- All 57 jobs have role-aware HP/SP growth. Ordinary enemies gain durability and strike pressure, and MVPs use fixed HP and attack regardless of party size. The last three are tuned for prepared five-person teams, with no fight timer. Thanatos requires four simultaneous seal positions, not a fifth player.
- Lv. 1–60 **Base EXP award factor** stays at 1.0 (combat itself changes). Ordinary monsters and field elites blend smoothly to .91 at Lv. 80, .77 at Lv. 100 and .70 from Lv. 120. The same rule runs online and offline. Party XP sharing, level-gap penalties, the training assignment, Job EXP, MVP and mini-boss payouts, drops, and previously earned EXP are unchanged. A map's role and its relative EXP or loot advantages aren't flattened. Identical level thresholds and saved EXP units let older clients read the same progression state.

## Target and evidence
About **169 credited hours** to Lv. 150 in the reference model, not a timer or a promise for every party. Compared against approximately 127 hours using 5-minute matched checkpoints on the same combat build before EXP pacing (same route and training policies). Reference is a level-matched Knight-line + Priest-line duo on a recommended route at eligible gear; model uses 50% active and 50% away credited time. Two seeded engine samples at every checkpoint, and one-hour no-refill checks at Lv. 80, 119 and 140. Approximate sensitivity: **164 hours** using short-session rates only; **176 hours** using the measured away-only rate assumptions. These are projections across staged checkpoints and **not** a continuous fresh-account playthrough. They exclude time away beyond the away-credit limit; manual choices, map changes, supplies and build quality vary.

| Base levels | Estimated credited hours in band |
| --- | ---: |
| 1–60 | 19 |
| 60–100 | 31 |
| 100–130 | 54 |
| 130–150 | 64 |

All three one-hour off-line duo samples stayed active without a refill: Clock Basement (Lv. 80) 1,294 kills / 1.12M Base EXP each; Sanctuary Cloister (Lv. 119) 1,273 / 1.24M; Crucible Ring (Lv. 140) 1,046 / 1.86M. In these setups the Knight used all carried SP potions; XP per hour was generally lower than in the short stocked runs. The four-hour cap is unchanged. No production account involved in the calibration.

Separate solo and five-person route comparisons retain distinct choices. Clock Basement is a better measured EXP route for both tested roster sizes than Clock Tower, which gives different materials. In the tested Lv. 61 kits the Sphinx alternative was faster for solo but Orc Village won for five. Don't infer personal XP by dividing globally credited kills or assume one route wins for every player.

## Release checks
- Matched ordinary and MVP targets: GX, Warlock, and Asura damage parity; Warlock and Asura cooldown parity; explicit boss card still adds damage; ordinary misses and armor still work; skill crit and basic crit independently bypass both; the elemental and MVP shield gates still work.
- All 22 lower/mid MVP scenarios cleared. The six prepared +14 five-person final runs cleared in 6:24–9:47; six +4 five-person runs did not clear. A separate Keenstrike party wiped once on Gloom at about 4% boss HP and cleared the three other Gloom seeds in under 7:10. These are simulated team benchmarks, not a gear requirement.
- Disposable authenticated Worker/D1 round trips preserved wounded and downed states, HP/SP fractions, existing account EXP, and each of the 14 boss rewards/cooldowns without duplication. No production data was read or written by these tests. Five focused crit controls and three focus EXP controls are in the native test suite.

### Reference EXP route checkpoints

- Lv. 1–4: `meadow` (benchmark started at Lv. 1).
- Lv. 4–9: `forest` (benchmark started at Lv. 6).
- Lv. 9–15: `forest-ridge` (benchmark started at Lv. 11).
- Lv. 15–23: `labyrinth-2f` (benchmark started at Lv. 19).
- Lv. 23–32: `byalan-dungeon` (benchmark started at Lv. 27).
- Lv. 32–40: `mjolnir-dead-pit` (benchmark started at Lv. 36).
- Lv. 40–49: `pyramid-dungeon` (benchmark started at Lv. 43).
- Lv. 49–57: `sphinx-hall` (benchmark started at Lv. 49).
- Lv. 57–67: `orc-village` (benchmark started at Lv. 61).
- Lv. 67–76: `orc-altar` (benchmark started at Lv. 72).
- Lv. 76–85: `clock-basement` (benchmark started at Lv. 80).
- Lv. 85–96: `juno-gorge` (benchmark started at Lv. 91).
- Lv. 96–106: `magma-dungeon` (benchmark started at Lv. 100).
- Lv. 106–116: `rachel-nave` (benchmark started at Lv. 110).
- Lv. 116–126: `rachel-sanctuary` (benchmark started at Lv. 119).
- Lv. 126–136: `thanatos-choir` (benchmark started at Lv. 130).
- Lv. 136–150: `biolabs-crucible` (benchmark started at Lv. 140).
