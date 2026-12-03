# First larger-map spawn tuning

This pass adds ordinary monsters to five measured quiet maps. It does not move
or replace existing monsters, increase the existing respawn rate, or change
monster levels, loot tables, elite counts, or boss rules.

| Destination | Added ordinary monsters |
| --- | ---: |
| West Prontera Cloverfield | 4 |
| Payon Forest | 4 |
| Orc Village Kraal | 2 |
| Orc Warlord’s Forge | 4 |
| Kiel Highland Plateau | 2 |

Each additional group is two enemies from the existing roster. Groups are
placed on walkable floor, with a clear route from the nearby hunt pocket, and
not on the arrival portal. Existing saves receive the added groups once,
without rerolling existing enemies or resetting their health or timers.

The first review compared three deterministic three-minute runs at each map’s
recommended midpoint level. The measurement script is
`node scripts/measure-hunt-density.mjs`. The output describes those test
parties, not analytics on live players. Maps with already steady fights were
kept unchanged. The Culvert was also left unchanged after a test pack increased
kill throughput disproportionately.
