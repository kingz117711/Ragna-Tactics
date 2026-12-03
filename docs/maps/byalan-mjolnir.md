# Byalan and Mt. Mjolnir native maps

This batch keeps each Ragna-Tactics destination and replaces its authored terrain
with checked native geometry. Start at 150% of the normalized map dimensions,
without scaling the actor sprites, hunt radii, movement, combat or rewards.

| Destination | Source | Playable cells | Excluded border cells |
|---|---|---:|---:|
| Byalan Tidal Cavern | `iz_dun01` | 26,901 | 1,196 |
| Byalan Dungeon | `iz_dun02` | 37,129 | 799 |
| Byalan Undersea Temple | `iz_dun04` | 38,028 | 579 |
| Mjolnir Timber Adit | `mjo_dun01` | 23,510 | 619 |
| Mjolnir Dead Pit | `mjo_dun02` | 37,843 | 799 |
| Mjolnir Deep Smelter | `mjo_dun03` | 29,263 | 0 |

The full original grids remain in the source archive. Detached boundary cells are
not playable; no new floor, corridors or crossings were drawn. Review arrival
and hunting areas in the source cell grid; the per-map coordinates are recorded
in the region config and provenance. Illustrated routes preview where the party
can walk, not instructions that override the live pathfinder. Loading old saves
moves out-of-floor anchors to valid cells on the converted map only.

The current game roster takes precedence over older briefs. In particular, the
Dead Pit keeps Sky Deleter so Dragon Tooth remains obtainable. No new mobs or
rewards are added. The existing foreground fade also applies on these six maps, so nearby scenery does not completely hide party members. Authored fallback renderer art and the original animated water shader are outside this batch.

## Reproduce

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-byalan-mjolnir.zip tools/imported-maps/byalan-mjolnir.json
python3 scripts/verify_imported_maps.py
node --test tests/native-region.test.js tests/map-geometry.test.js
```

The converter validates the pinned archive, each normalized file, and each
original payload before rendering. It stages all selected outputs before
installing them, modifies only the selected destination art, and refreshes the
asset verification manifest. To regenerate a single map, add
`--map byalan-grotto`.
