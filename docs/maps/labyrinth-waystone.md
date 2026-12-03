# Labyrinth Waystone Crossing
Destination: `labyrinth-2f`; source: `prt_maze02` from the verified Prontera archive.
The native wooden suspension bridge connects the two playable islands.
The full source is retained. Only its 9,504-cell connected floor is playable;
the isolated 400-cell peripheral bank and 399-cell boundary strip are excluded.
The source crossing and all main-island obstacles are unchanged in grid coordinates.

Terrain, props, relief, and navigation use the same 150% world scale as Outer Hedge.
Existing actor sprites, movement and combat parameters, levels, and species are unchanged.
The landing route is the native crossing, not a reproduction of any claimed warp.
Arrival and hunt anchors were selected on the native floor. No staged mobs were enabled.

Regenerate with `python3 tools/imported-maps/build-labyrinth-waystone.py /path/to/Ragna-Tactics-prontera.zip`.
Verify with `python3 scripts/verify_imported_maps.py` and `npm test`.
