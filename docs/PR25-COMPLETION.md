# PR 25 completion record

## Audit of the pushed starting point

At d02473c, PR 25 included six region buttons with a long destination branch, immediate manual/safety recall, mob aggression and pack behavior, ranged spacing, leashes and home-point migration. PR 24 supplied 81 map packages and the expanded mob assets. The pushed map generator still reused ring, grid and rotunda templates. Building dimensions were small, the atlas and deployment modal listed all destinations, and recall used the generic Wind Walk flourish. The later uncommitted map edits described in the supplied transcript were absent from this checkout.

## Implemented continuation

- All 81 maps have twice their previous width and height, measured against tools/world-art/pr25-map-baseline.json. This expands their bounding area fourfold.
- tools/world-art/regional-topology.py defines a regional network for each of the 27 themes. Floors vary in their branch alignment. Mines use branching seams, culverts use drainage galleries, shipwrecks use offset decks, and temples use processional wings. Hunt zones use their ground materials without circular painted plazas.
- Every floor is connected from its arrival portal to its hunting districts. The same generated coordinates drive movement, terrain, sprite roots and minimap registration. All original six fields also use generated geometry.
- Gates, houses, sanctuaries, mines and bridges have explicit size multipliers. Buildings occupy named landmark sites. Perimeter placement uses biome vegetation or small rubble rather than repeating buildings.
- The six side region buttons open theme groups of three destinations. Atlas region and theme controls show three cards at a time. Deployment groups destinations into collapsible threes. World overview shows the viewed and occupied maps plus town, so empty destinations do not bury active parties.
- All maps have an arrival portal. Manual and safety retreat immediately return each character to town from their current position. A dedicated Butterfly Wing-style effect replaces Wind Walk.
- Saves without geometry version 2 snap positions, home points and pending destinations onto connected ground once. Item stock, progression and combat RNG are preserved.

The exact native RO teleport animation was deferred by the owner during this continuation. The shipped flourish is a custom presentation and does not claim to reproduce the native client frames.

## Reference findings

The official RO3 and Origin sites supply visual references for architecture, environmental scale and regional identity. The proposed regional layouts remain authored game layouts. Ragnarok location names and map codes do not establish a one-to-one reproduction of original client terrain. Native effects also need their own animation assets and renderer, beyond an effect identifier.

- [Ragnarok Online 3 official site](https://ro3global.com/)
- [Ragnarok Origin official site](https://roglobal.com/)
- [rAthena client effect identifiers](https://github.com/rathena/rathena/blob/master/doc/effect_list.md)
- [RO client STR renderer](https://github.com/vthibault/roBrowser/blob/master/src/Renderer/Effects/StrEffect.js)

Modern reference quality depends on coherent material transitions, slopes, usable prop silhouettes, architecture scale, light and shadow, and composition at combat zoom. Check the running terrain, including its edges and crossings. Exported menu thumbnails alone cannot establish that quality. This continuation preserves the existing sprite and texture sources and improves their world placement and proportions.

## Review evidence

Review captures under docs/world-art/pr25 show South Prontera, Mjolnir and Byalan at overview and gameplay zoom, plus the phone navigation. Run the live game to compare actors, buildings and portals. Inspect all 81 atlas thumbnails for silhouette and topology differences.

## Reproduction

Use Python with NumPy and Pillow to run tools/world-art/build-overhaul-worlds.py. Then run node scripts/build-dungeon-fields.mjs --check. Against npm start, run node tools/world-art/render-atlas.mjs to refresh thumbnails. The runtime needs the committed exports. Blender is optional for future source model work.
