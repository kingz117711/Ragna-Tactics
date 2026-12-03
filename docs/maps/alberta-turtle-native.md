# Native Alberta and Turtle Island maps

Sunken Quay and the three Turtle Island destinations now use the checked native
terrain and scenery at 150% of the normalized world scale. Hero and monster
sizes, current species and boss/miniboss behavior, levels, motion, hunt radii,
and rewards are unchanged. The original connected floor remains playable.
Disconnected border cells remain in the source package and are excluded from
play. Foreground scenery fades over adventurers on these four maps.

The quay has a large ship model that exceeds the texture atlas tile size at its
natural bake resolution. The converter limits the raster resolution, not the
model's displayed world dimensions, and records the count in provenance. No
source model is cropped, removed, or rescaled individually.

Sunken Ship and Sunken Captain remain on their authored maps. The release
contains separate native rooms but no transition links. The [rAthena server map
reference](https://github.com/rathena/rathena/blob/master/npc/warps/dungeons/treasure.txt)
is useful for the follow-up: the explicit same-map doors align with almost all
exported walk cells. Some endpoints still need review and both maps need
portal-aware traversal before they can be shipped in native form.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-alberta-islands.zip tools/imported-maps/alberta-islands.json
python3 scripts/verify_imported_maps.py
node --test tests/imported-maps.test.js tests/native-region.test.js tests/map-geometry.test.js tests/field-minibosses.test.js
```
