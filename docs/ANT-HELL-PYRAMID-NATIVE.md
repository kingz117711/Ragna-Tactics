# Native Ant Hell, Pyramid and Sphinx maps

Eight destinations use verified owner-exported floors, textures and props.
Environment geometry and models use 150% scale; actors, levels, spawns, badges,
reward tables, map IDs and the existing offline rules are unchanged. Original
terrain holes and walls are not filled. Only detached source border strips
are excluded. The old authored Ant Hell Hive remains playable; its catalog
points to the same export as Ant Hell 2F, so it is not silently replaced with
a second copy of 2F.

Sphinx Sanctum keeps all three interior components (29,572 cells) and uses the
four verified room-changing door arrows from the
[rAthena Sphinx warp reference](https://github.com/rathena/rathena/blob/master/npc/warps/dungeons/in_sphinx.txt).
Source and destination cells match directly, without offset or Y reversal. The
four same-room shortcuts and the cross-floor door are not needed for connectivity
and are not enabled; the World Gate still handles travel between destinations.
These transitions reuse the Sunken Ship door routing and wall-aware combat.

Osiris still belongs to this game's Pyramid dungeon and Pharaoh to Sphinx
Sanctum. Their innermost native hunt pockets are valid placement locations
when the field MVP fixture gate is enabled. The normal spawn gate remains off.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-ant-hell-pyramid.zip tools/imported-maps/ant-hell-pyramid.json
python3 scripts/verify_imported_maps.py
node --test tests/ant-hell-pyramid.test.js tests/native-region.test.js tests/map-geometry.test.js
```
