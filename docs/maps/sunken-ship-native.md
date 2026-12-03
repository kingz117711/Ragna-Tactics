# Native Sunken Ship interiors

The two decks retain all 11 and six native interior floor components. Rooms
remain separate, with directed same-map door transitions rather than invented
walkable bridges. The export has no transition metadata: the references are
the [rAthena treasure map scripts](https://github.com/rathena/rathena/blob/master/npc/warps/dungeons/treasure.txt).
One 1F entrance center is blocked in this exported build; its adjacent
walkable cell lies within the reference door's trigger footprint. All other
same-map transitions align directly. Cross-map travel is still through the
existing map selector and World Gate.

The terrain is 150% of the normalized map dimensions. Actors, speed, species,
loot and encounter placement rules are not resized or retuned. Arrival markers
and hunt pockets are anchored to native rooms. Door symbols identify crossings;
ordering an adventurer into another room uses the route through those doors.
Monsters stay in their rooms and cannot attack through the transitions. Water is
translucent on these decks so it does not hide the source floors.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-alberta-islands.zip tools/imported-maps/sunken-ship.json
python3 scripts/verify_imported_maps.py
node --test tests/sunken-ship.test.js tests/imported-maps.test.js
```
