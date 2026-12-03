# Two-map hunt density trial

This is a preview, not a rollout. The first small spawn pass is the baseline.
West Prontera goes from 40 to 66 total monsters (64 ordinary); Orc Village
from 38 to 66 (65 ordinary). Each trial map gets a four-monster group near
each of its three hunt pockets. The rest are individual roamers distributed
along the walkable routes between pockets. The new spawn homes start at
least 25 units from deployment. Existing enemies, bosses, per-kill rewards,
respawn times, maps, and rules for all other areas are unchanged.

The save reader permits the larger roster only on these two maps. New slots
are added once without replacing the old roster or changing inventory.
Do not export a trial save to builds from before the trial: their save
validator only accepts the earlier population limits.

## Repeatable checks

Run `node scripts/measure-density-trial.mjs` on the trial and on its parent
using the same script. Coverage is the share of sampled points on all three
roads between the three hunt pockets with a living monster within 12 world
units and an unobstructed floor line, at spawn in seed 41. It is a route test,
not a claim that the entire map has this density at all times.

| Map | Route coverage | Mean base XP / 3 min | Mean Zeny / 3 min | Mean material units / 3 min |
| --- | ---: | ---: | ---: | ---: |
| West Prontera | 7% → 49% | 736 → 736 | 397 → 397 | 29 → 29 |
| Orc Village | 15% → 71% | 33,674 → 42,809 | 4,727 → 5,980 | 29 → 39 |

Trials used two adventurers at the recommended level midpoint: Lv 4 West
Prontera and Lv 61 Orc Village. Each map had nine three-minute runs (three
seeds at deployment and at each of two remote hunting spots). Both
adventurers survived each run without leaving the walkable floor. Rare card
drops are too sparse here to draw a reliable conclusion. Orc Village's
combined test XP rose about 27%, and Zeny about 26%; the Archer Berm showed
the largest change. Confirm that gain is acceptable before enabling the
trial outside the preview.
