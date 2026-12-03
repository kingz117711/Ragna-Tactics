# Culvert Floodgate 2F: native RagnaGo import

The live scene in this draft is built from verified `prt_sewb2` terrain,
original model sprites and native walk cells from the Prontera source package.
It uses the largest of the three separated interior sections (5,272 walkable
cells and 107 retained source props), not the legacy authored scenery.
All three hunt pockets are on one continuous route through original
crossings, with no added teleports.

The historical floodgate repair shifted a large authored prop out of Valve
Gallery so combat there stayed visible. This import does not bring that old
prop back. Native foreground models can fade over adventurers and monsters.
The source waterline is unchanged; shallow water is translucent so the
submerged walkways remain readable.

Mob counts, levels, combat and rewards are unchanged. Previous saves move
the floor's characters, anchors and existing monsters to the corresponding
native route once without resetting their HP, timers or inventory. Saves
already migrated to the other native sectors keep those positions unchanged.
The historic authored art and its floodgate regression are retained separately.
