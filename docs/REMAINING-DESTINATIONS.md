# Remaining destination layouts

West Prontera now uses verified native `prt_fild07` terrain and scenery at
the reviewed Orc Village reference scale, without resizing actors. The
original connected walk area remains intact; only the exported border and
two isolated one-cell specks are excluded.

The remaining seven destinations deliberately keep their authored routes:

- Royal Hive, Orc Altar, and Biolabs Arcane/Vanguard/Crucible share source
  references with other destinations, so replacing them with those native
  floors would duplicate playable maps.
- Labyrinth Shrine's current Baphomet encounter is a distinct arena. The
  source maze has 25 disconnected interior rooms, not the authored arena.
- Culvert 2F retains the current user's authored route and gate fix. Its
  original native floor has three disconnected interior regions. No
  native replacement or change to the valve-gallery encounter is claimed.

Each authored layout is enlarged in world space. Floor grids, height meshes,
route coordinates, props and minimaps scale together; unit sizes, speeds,
combat radii, encounter rules and material rewards do not. A versioned save
migration preserves the relative locations of existing actors, home and
hunt markers without changing gear or progress. The source art packages
are unchanged and still reproducible.

The authored maps use separate size factors, because an existing structure
may already be tall even where the floor needs more space. This is not a
blanket assertion that all earlier native maps now use the Orc scale.
