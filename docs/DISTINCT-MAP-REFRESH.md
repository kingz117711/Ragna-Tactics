# Six distinct map refreshes

The six destinations had previously been sized up but still used their old
art. They now have map-specific paving, scenery, landmarks, and atlas cards.
They are authored updates, not duplicate native floors.

| Destination | Visual update |
| --- | --- |
| Labyrinth Forest | Jade Moon Shrine: stone processional rings and a dark, rooted shrine |
| Ant Hell Royal Hive | Amber Broodcomb: honeycomb floor markings and raised brood mounds |
| Orc Warlord’s Forge | Ember Anvil Works: brick hearth strips, ore hoist, and skull gate |
| Biolabs Arcane Sector | Arcane Coolant Laboratory: coolant aisles and culture tanks |
| Biolabs Vanguard Hall | Vanguard Armored Foundry: blast door and pressure-plate floors |
| Biolabs Crucible Ring | Twin-Edge Proving Ring: concentric trial rings and calibration spire |

Existing collision grids, hunting pockets, routes, entrances, enemies, levels
and rewards are retained. The art generator accepts repeated `--map` arguments
to rebuild these six without touching the destination catalog or navigation.

## Juno and Prontera

Kiel Highland Plateau is about 21% larger than the previous preview, and both
Nogg Road floors are 16% larger. El Mes Sky Gorge keeps its tested walk distances
and increases scenery size instead. Saves from the previous preview migrate
only the resulting changes, once. Combat ranges and actor sizes do not change.

South and East Prontera keep their landmarks and edge groves but lose selected
trees near paths and hunting areas. Foreground art fades over monsters as well
as characters across the three Prontera fields when it obstructs the fight.

## Orc Village comparison

`node scripts/audit-map-proportions.mjs` screens all 81 maps against the approved
Orc Village build. Its height values describe tall scenery sprites, not walls
already baked into the ground mesh. The clearance values flag tight spots for
visual review. Use a fixed camera and the same actor when checking the flagged
scenes; this is not a reason to enlarge every corridor to the size of a village.
