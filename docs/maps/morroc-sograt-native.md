# Native Morroc and Sograt maps

The six destinations retain their current IDs, level bands, species, rewards
and actor sizes. The checked native terrain and props use 150% of the normalized
world dimensions. All interior source walk cells are retained; detached border
strips are excluded. Arrival and hunt anchors use reviewed native ground, and
foreground scenery uses the same fade as prior regions.

The dedicated Phreeoni arena keeps its original boss and retinue, center spawn,
telegraph, reward and reset behavior. It does not become an offline farming
field. The native conversion preserves its boss-specific encounter path rather
than replacing it with regional miniboss logic.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-morroc.zip tools/imported-maps/morroc.json
python3 scripts/verify_imported_maps.py
node --test tests/morroc-lair.test.js tests/native-region.test.js tests/map-geometry.test.js
```
