# Native Rachel and Lighthalzen maps

Nine distinct native destinations use verified terrain and scenery at the
larger environment scale: Audhumbla Tundra, Ice Dungeon and Ice Sanctum,
Rachel Nave, Sanctuary and Inner Sanctuary, and Biolabs 1F–3F. Actor size,
movement speed, encounters, rosters, levels, and balance remain unchanged.

Biolabs 3F retains the original Eremes expedition and its interruptible
Containment Burst, seated on playable terrain. Gloom Under Night remains
a gated field MVP. Biolabs Arcane, Vanguard and Crucible retain their
distinct authored layouts because each points to an already used native
source. They are not replaced by duplicate floors.

The Ice Dungeon source has separate three-cell and one-cell specks off
the main route. These and isolated exterior borders remain nonplayable.

```sh
python3 tools/imported-maps/build-native-region.py /path/to/Ragna-Tactics-rachel-lighthalzen.zip tools/imported-maps/rachel-lighthalzen.json
node --test tests/rachel-lighthalzen.test.js tests/native-region.test.js tests/map-geometry.test.js
```
