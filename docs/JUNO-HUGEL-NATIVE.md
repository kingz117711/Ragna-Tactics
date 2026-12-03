# Native Juno and Hugel maps

Twelve destinations use verified native terrain and scenery. They start at
225% of the normalized world dimensions, with character and monster size,
movement speed, combat reach, roster, encounter gates and resource tuning
unchanged. Larger scale still needs review in each region; this batch does
not claim the separate double-size Orc tuning is applied everywhere.

Abyss Shore retains both native landmasses. The marked two-way ferry is an
authored same-map connection. Its island arrival matches the
[rAthena Abyss return coordinate](https://github.com/rathena/rathena/blob/master/npc/warps/dungeons/abyss.txt);
the original warp was cross-map, not a native ferry. Three isolated single
floor pixels and the exterior border strip are excluded from play.

Thor Volcano retains the 34,509-cell main playable floor. The 599-cell border
and a disconnected 300-cell edge strip at x=1–3 have no playable entrance
from the maintained floor. The two unreachable isolated cells remain in the
source package rather than becoming tiny playable islands.

The dedicated Thanatos battle still has its Memory Seal telegraph and
original roster, with the dais relocated onto native floor. Ifrit and
Detardeurus retain their default-off field encounter gates.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-juno-hugel.zip tools/imported-maps/juno-hugel.json
node --test tests/juno-hugel.test.js tests/native-region.test.js tests/map-geometry.test.js
```
