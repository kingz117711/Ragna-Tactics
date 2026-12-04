# Base progression: the 168 credited-hour target

Measured after the #84 combat scale and #85 drop review. Keep Lv. 1–79
exactly as it was. Gradually reduce **required Base EXP** at Lv. 80–99,
reaching **23.6% less** per level from Lv. 99 onwards. Per-kill EXP, Job EXP,
party sharing, contributor limits, drop probabilities and the four-hour
offline cap do not change.

A previous save keeps its level, Job EXP, inventory, and its fraction of the
way to its next Base level. The adjustment is applied once. Capped characters'
stored Base EXP is not rewritten.

## Evidence and reproduction

A trained Knight/Priest-line duo at nine starting-level anchors, both
characters in range and level-matched, with two seeds per map. Each run begins
from the same seed and field setup and goes for ten minutes of real simulator
time. The offline arm runs through the actual settlement path. The table
reports per-character credits, extrapolated to hourly units, not a monitored
full playthrough.

| Starting level | Reference map | Base XP/hour per character |
| ---: | --- | ---: |
| 4 | South Prontera | 13,016 |
| 10 | Culvert 2F | 62,879 |
| 23 | Payon Sanctum | 108,326 |
| 42 | Pyramid 3F | 294,446 |
| 61 | Orc Village | 732,222 |
| 76 | Clock Belfry | 899,390 |
| 95 | Juno Field | 1,339,011 |
| 120 | Abyss Lake | 1,702,724 |
| 145 | Biolabs Crucible | 2,262,834 |

All 36 short samples completed without a KO. Both modes agreed on these
ordinary farms; there are no offline MVP gains in the route. One separate
four-hour Biolabs Crucible settlement ended at **2.295M Base XP per
character per hour** (about 1.4% above its short-sample estimate), with both
characters surviving. That is a check of the late offline assumption, not
proof of four-hour survival in every map.

Projection: give active and offline farming equal credited time (e.g.
four hours each), interpolate the measured hourly rates between anchor
levels on a log scale, and sum each level's required XP divided by the
local rate. The old curve projects **208.0 hours** and the new curve
**168.1 hours** on this route. This is a model, not a promise for every
build, route, party or amount of downtime. It excludes manual boss runs,
quest injections, side trips, losses, and equipment-search time.
Pyramid 1F's low-reward roster remains a separate issue; 3F is the
level-appropriate route used here. Faster builds can still level faster.

Copy `tools/balance-research/credited-progression.mjs` to a checkout of #85.
Run the two measurement commands from that checkout, leaving the old
thresholds in place. Then run the projection command from **this** checkout,
passing the JSONL file written by the first command:

```sh
# #85 checkout
SECONDS_TOTAL=600 SEEDS=41,5095 node tools/balance-research/credited-progression.mjs > /tmp/ragna-reference-rates.jsonl
OFFLINE_ONLY=1 SECONDS_TOTAL=14400 SEEDS=41 MAPS=biolabs-crucible node tools/balance-research/credited-progression.mjs

# This checkout
SECONDS_TOTAL=600 node tools/balance-research/project-credited-hours.mjs /tmp/ragna-reference-rates.jsonl
```

This is a draft, not a production release.
