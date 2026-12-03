# Native Payon map batch

Payon Bamboo Grove, Payon Tiger Foothills, Payon Cave, Payon Haunted Village 3F, and Payon Fox Sanctum 5F
now use their verified native terrain, model textures and walk grids. Their
world dimensions and scenery are at 150% of the normalized source. Heroes,
monsters, hunt radii and combat tuning do not change. Tall foreground props use
the existing fade when they cover an adventurer.

The existing native Payon Forest (`pay_fild01`) remains unchanged. These five
maps do not add any destinations or monsters. Tiger Foothills keeps the Eddga encounter rules and token placement. Detached source boundary cells are recorded in
provenance without being made walkable. The full layouts remain in the archive.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-payon-alberta.zip tools/imported-maps/payon.json
python3 scripts/verify_imported_maps.py
node --test tests/imported-maps.test.js tests/native-region.test.js tests/map-geometry.test.js
```
