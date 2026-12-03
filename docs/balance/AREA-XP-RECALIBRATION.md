# Base EXP after the map and respawn rollout

The design target is **168 credited farming hours for an independently
farming character** to reach Base Lv. 150. At four hours active and four
hours credited offline per day, that is about 21 days. It is neither a
daily cap nor a guarantee of a particular player's leveling time.

## Measurement and result

On development merge `7fb4590`, we sampled one level-appropriate farm
at each of 25 Base levels. Each 150-second sample used the production
simulation with auto-assigned stats, fixed modest gear, normal XP
assignment, and no boss payouts, rare item bonuses, or quests. Four
calibration seeds and two independent validation seeds were run both
as solo damage dealers and as damage-dealer/healer parties. Half the
seeds used active combat and half used the offline simulation path.
The 300 short runs are a projection, not a completed playthrough.

We measured per-character XP per hour, interpolated between anchor levels,
and smoothed the level-to-level requirements to keep the existing broad
timing shape. The benchmark calibrates the solo projection to 168 hours.
The unchanged duet model projects a longer route for that specific party
and playstyle; we did not change party shares to force the numbers to match.

| Reference | Previous curve | Revised curve | Revised held-out seeds |
| --- | ---: | ---: | ---: |
| Solo, Lv. 150 | 159.1 h | 168.0 h | 166.3 h |
| Two-person party, per character, Lv. 150 | 216.3 h | 226.7 h | 226.7 h |

| Base level | Solo projection, credited hours |
| --- | ---: |
| 10 | 0.15 |
| 40 | 3.93 |
| 80 | 24.18 |
| 120 | 81.34 |
| 140 | 133.71 |
| 150 | 168.00 |

Only Base EXP required per level changes. Per-kill EXP, level-gap rules,
party splits, Job EXP, drops, and gold do not change. Existing characters
keep their levels and the same fraction of progress toward the next Base
level. Long stays, different gear and map choices, boss bonuses, deaths,
and travel can change actual pacing.

Reproduce the inputs and projection:

```bash
node tools/balance-research/area-xp-sample.mjs > docs/balance/area-xp-calibration.jsonl
HOLDOUT=1 node tools/balance-research/area-xp-sample.mjs > docs/balance/area-xp-holdout.jsonl
node tools/balance-research/area-xp-project.mjs docs/balance/area-xp-calibration.jsonl docs/balance/area-xp-holdout.jsonl
```

The committed samples were taken before changing the Base curve, on the
merged map and respawn build referenced above. Use those files to
reproduce this particular calibration.
