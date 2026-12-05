# Ragnarok-inspired card revamp

Catalog baseline: rAthena Renewal at `1c3305835acb7387463b9e1395c2b58082bc8a1b`.
Original effect reference: [item_db_etc.yml](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/item_db_etc.yml).
Matched race and size labels: [mob_db.yml](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/mob_db.yml).

All 148 existing card IDs have Ragnarok-based combat or utility effects:
eight MVP signatures and 140 regular/elite entries (137 obtainable). Six future
MVP reward cards remain unavailable; this release does not add their item IDs. The Codex shows the actual Tactics effect only; original references stay here. Four custom/ambiguous monsters
use the existing Tactics element and have no inferred native race or size.
Native sizes can scope card bonuses only; Tactics does not acquire RO weapon
size penalties.

## Examples and limits

- Pharaoh keeps -30% catalog SP cost. GTB turns full magic immunity into 40%
  mitigation for tagged magical MVP patterns and retains a scaled SP downside.
- Osiris restores both bars on a normal revive. Orc Lord reflects ordinary
  melee strikes; Eddga reuses its existing card ID for the field encounter.
- Archer Skeleton is ranged physical damage, Scorpion targets Plant monsters,
  and refine-based cards read the actual item refinement.
- Grants for skills unavailable as covenants in Tactics use explicit themed
  alternatives such as a proc or safer movement; the original granted spell
  is referenced but is not taught. Existing Tactics supplies stand in for
  unsupported monster-only consumables. Untranslated secondary clauses
  (such as status resistances the player combat model lacks) are not applied.
- Existing IDs, card sockets, native art, save format, and card drop rates stay
  unchanged. Applying more than one copy of an MVP does not stack its special
  effect. Define no new PvP or real-world systems.
