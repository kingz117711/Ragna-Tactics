# Six RagnaGo terrain and scenery replacements

These destinations now render the shipped RagnaGo terrain triangles and the
original baked source model sprites. The earlier authored art stays in the
repository as a fallback, not the scene used by these six destinations.

| Destination | Verified export | Playable source section |
| --- | --- | --- |
| Labyrinth Forest | `prt_maze03` | One connected clearing, 692 cells, no teleport maze |
| Ant Hell Royal Hive | `anthell02` | Northeast native section, 5,262 cells |
| Orc Warlord’s Forge | `orcsdun02` | Western native section, 4,721 cells |
| Biolabs Arcane Sector 2F | `lhz_dun02` | Northeast native section, 8,820 cells |
| Biolabs 3F Vanguard Hall | `lhz_dun03` | North native section, 10,190 cells |
| Biolabs 3F Crucible Ring | `lhz_dun03` | South native section, 9,752 cells |

The five variant names are game destination names, not separate RagnaGo map
IDs. North and South Biolabs sections are disjoint. All six have a different
walkable grid. Source archives, verified hashes and original component counts
are pinned in the four `tools/imported-maps/*-sections.json` configs.

Labyrinth is intentionally compact, with straightforward access to its three
landmarks and Baphomet. The import does not introduce any bridges or portals,
resize actors, replace monsters, alter spawn rates, or change combat rewards.
Old saves transfer positions near the matching entrance or hunt anchor to
the nearest valid source floor and keep mob HP, timers, inventories and progress.

The decoration is what exists in the source section, not a claim that the
themed variant labels correspond to an exact native model or landmark.
