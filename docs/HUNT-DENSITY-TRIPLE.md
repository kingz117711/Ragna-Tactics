# Triple-density preview

This playtest raises West Prontera and Orc Village from 66 to **198 monsters
each**. It adds 15 groups of four and 72 individual roamers per map, mixed
across the roads and open ground rather than piled into the same hunts.
New homes are on the connected native floor at least 26 units from the
deployment gate. The 66 existing slots, bosses, drop rates, respawn timers,
and all other map populations stay unchanged. The gate regression checks two
minutes with parties holding at deployment on both maps.

This build is a preview only. To play it without touching cloud saves, use the
preview link with `?skip-login=1` in a fresh browser session and do not sign
in. Older builds cannot read the larger rosters: do not import a save from
this trial into them. Both 66-mob fields upgrade on load without resetting
HP, timers, IDs or inventory.

## Comparison with the 66-mob preview

Run `node scripts/measure-density-trial.mjs` on both revisions using the same
script. Route coverage counts the positions along the three walks between hunt
pockets with at least one visible monster within 12 world units at spawn
(seed 41; not a real-time map-wide average).

| Map | Covered route points | Mean nearby on routes | Base XP per 3 min | Zeny per 3 min |
| --- | ---: | ---: | ---: | ---: |
| West Prontera | 49% → 95% | 0.81 → 2.15 | 736 → 736 | 397 → 397 |
| Orc Village | 71% → 99% | 1.06 → 2.46 | 42,809 → 43,069 | 5,980 → 6,008 |

Both adventurers survived all nine three-minute runs per map. The parties
started at deployment and two selected hunts, at Lv 4 and Lv 61 respectively.
This does not establish long-term loot or high-level farming balance. One
cloud machine measured the slowest per-run 95th-percentile simulation tick at
about 10 ms (100 ms simulation interval); this is not a phone FPS benchmark.
The two native scenes, save upgrade, and reload were also exercised in
Chromium at a 390×844 viewport.
