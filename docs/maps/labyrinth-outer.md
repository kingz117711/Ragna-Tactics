# Labyrinth Outer Hedge
`labyrinth-outer` stays a level 12–18 field with the existing Smokie, Horn,
and Creamy roster. The native `prt_maze01` terrain and scenery replace the
authored field without scaling players, monsters, or other maps.

The original walk mask has 25 usable rooms and no contiguous routes between
them. This build preserves those rooms and adds 28 visible, walkable
boardwalk connections (a spanning network and four alternate links). These
are new game design, not reconstructed native warps. The perimeter strip
and one isolated cell are excluded. See the generated provenance for all
landings and source verification.

To regenerate, obtain `Ragna-Tactics-prontera.zip` from the pinned
`map-sources-v2` source release and run
`python3 tools/imported-maps/build-labyrinth-outer.py /path/to/Ragna-Tactics-prontera.zip`
with NumPy and Pillow installed. Do not commit the archive or extracted files.
Verify with `python3 scripts/verify_imported_maps.py` and `npm test`.

For playtesting, deploy a level-12 party, look for the first boardwalk from
the entrance, cross it and return, and check visibility behind tall hedges.
Repeat on a phone viewport. Load an older guild with a party assigned here
and confirm the party resumes on walkable terrain.

### Proportion and boardwalk pass

The imported Outer Hedge is rendered at 150% of its original tile spacing and scenery dimensions. Its walk grid, relief, routes and map anchors scale together; adventurers, mobs, movement speed, and combat ranges keep their existing sizes and values. Boardwalk deck corners meet the existing terrain surface where they touch the walkable rooms. Short aprons extend the deck finish onto the rooms; the renderer draws the decks over the bank they cross so a dark terrain face cannot hide the planks. The 28 connections and all native room footprints are unchanged in source-grid coordinates.
