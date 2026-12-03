# Culvert Deep Drain 4F

This conversion replaces the authored 4F geometry, not Culvert Floodgate 2F. The
map still serves levels 10–15 with Cramps, Ambernites, Thief Bugs and Vagabond
Wolf. The Golden Thief Bug encounter registry is unchanged.

- Source: Rag-Map `map-sources-v2`, Prontera archive, `prt_sewb4`. The builder
  verifies the archive SHA-256 and all 12 source payloads.
- The playable grid uses the intact native component of 14,152 cells. The
  disconnected 399-cell outer boundary is not playable. No corridor or bridge
  cells have been added.
- Map width, depth, relief, and props are 150% of normalized scale. Hero and mob
  sprites, hunt radii, movement and combat tuning are unchanged.
- The entry is in the southwest chamber at source cell (43,152), with room to dodge. The Lower
  Spillway, Valve Rotunda and Deep Sump hunt areas use (47,143), (150,150) and
  (96,106). The visual route lines follow the original floor in both directions.
- Old saves are floor-snapped on 4F without relocating characters on other maps.
- Native assets use the existing WebGL renderer. This change does not address the
  separate Canvas2D dungeon scenery fallback.

Rebuild from the verified archive and run the scoped checks:

```sh
python3 tools/imported-maps/build-culvert-deep-drain.py /path/to/Ragna-Tactics-prontera.zip
python3 scripts/verify_imported_maps.py
node --test tests/culvert-deep-drain.test.js tests/map-geometry.test.js
```
