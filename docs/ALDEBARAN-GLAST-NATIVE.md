# Native Al De Baran and Glast Heim maps

Clock Belfry, Clock Tower, Clock Basement, Glast Prison, Churchyard and
Glast Heim Depths use verified native geometry, textures and scenery at 150%
environment scale. No actor, spawn table, level, reward or resource tuning
was changed. Detached borders are excluded; all interior source cells remain.

The Clock Tower's 816-cell balcony has two deliberately adapted same-map
portals connected to the original main floor. Both trigger positions and
both landing cells come from the
[rAthena Clock Tower warp reference](https://github.com/rathena/rathena/blob/master/npc/warps/dungeons/c_tower.txt).
The original scripts randomized the exit and could send players to other maps.
Here, each verified trigger links to the verified landing on the other side.
Cross-map travel still uses the World Gate.

Dark Lord remains an opt-in Churchyard field MVP and is not enabled in ordinary saves.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-aldebaran-glast.zip tools/imported-maps/aldebaran-glast.json
python3 scripts/verify_imported_maps.py
node --test tests/aldebaran-glast.test.js tests/native-region.test.js tests/map-geometry.test.js
```
