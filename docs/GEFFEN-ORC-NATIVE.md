# Native Geffen and Orc Valley maps

Geffen Cellar, Dungeon and Nightmare, Orc Outpost, Village and Stronghold,
and Orc Crypt and Dungeon now use verified native floors, textures and props.
The native map geometry and props use 150% scale, without changing units,
levels, monster tables, reward tuning, deployment or the offline cap.
All native interior walk cells are retained; only disconnected source borders
are excluded (plus the single origin corner speck in the Geffen Cellar).

Orc Lord retains the existing opt-in field MVP rules. His documented hunt
placement is now on native floor in the far village pocket. The ordinary
production spawn gate remains closed. Orc Altar keeps its original authored
layout rather than silently copying Orc Dungeon, since both catalog entries
share the same native source.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-geffen-aldebaran.zip tools/imported-maps/geffen-orc.json
python3 scripts/verify_imported_maps.py
node --test tests/geffen-orc.test.js tests/native-region.test.js tests/map-geometry.test.js
```
