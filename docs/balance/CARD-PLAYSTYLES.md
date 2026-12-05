# Ragnarok-inspired card revamp

Catalog baseline: rAthena Renewal at `1c3305835acb7387463b9e1395c2b58082bc8a1b`.
Original effect reference: [item_db_etc.yml](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/item_db_etc.yml).
Matched race and size labels: [mob_db.yml](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/mob_db.yml).

All 154 existing preview cards have Ragnarok-based combat or utility effects:
14 MVP, and 140 regular/elite entries (137 obtainable). The Codex separates the
actual Tactics effect from the source reference. Four custom/ambiguous monsters
use the existing Tactics element and have no inferred native race or size.
Native sizes can scope card bonuses only; Tactics does not acquire RO weapon
size penalties.

## Examples and limits

- Drake removes weapon-size penalties in Ragnarok. Tactics substitutes +12%
  physical damage, including skills; no doubling and no bonus to magic.
- Pharaoh keeps -30% catalog SP cost. GTB turns full magic immunity into 40%
  mitigation for tagged magical MVP patterns and retains a scaled SP downside.
- Osiris restores both bars on a normal revive. Baphomet splashes normal
  attacks with an accuracy penalty; Orc Lord reflects ordinary melee strikes.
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
