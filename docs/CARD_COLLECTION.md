# Card collection

Existing and newly dropped copies start at **0★**. A carried 0★ card uses 85%
of the former quantitative effect; 1★, 2★ and 3★ use 95%, 110% and 125%.
In Personal Bag → Cards, review the change and consume one, two or three
extra **0★** copies of the same card for the next rank. Contents remain
separate by rank when equipped, stored and recovered. An upgrade never
consumes the copies already equipped, deposited or assigned to a deck.

Ranked numeric ordinary bonuses add per matching socket before applying
the existing damage and resistance caps (35% and 55% respectively). Unique
MVP effects use the highest ranked copy rather than stack. Active qualitative
effects, set/combination bonuses, hard damage caps, the cooldown rules,
and encounter or material drop chances retain their existing behavior.
Immunity/element selection is not multiplied. Some downsides, such as
Eddga's max-HP cost or Detale's MDEF penalty, are fixed. Both normal and boss
cards stay in the existing drop and item registry.

Codex → Card Album contains **Deposits** and **Decks**:

- A deposit holds one actual card; the exact copy and rank return on
  withdrawal. Deposits apply roster-wide. ATK, MATK, DEF/MDEF each cap at
  +12 from deposits alone.
- A deck holds three separately obtained cards. The lowest inserted rank
  determines the tier. One complete deck can be active per party, and each
  physical deck goes to only one party. The deck bonus is separate from
  the deposit cap and has its own tier maximum: Attack Speed +9%,
  Magic Damage +9%, DEF/MDEF +13, or Healing +14%. Changing assignments
  never duplicates an escrowed copy.

## Save rollout

Deploy the Worker route upgrade before enabling this frontend. Only an
authenticated profile advertising the checkpoint, card and route protocols
allows card changes, and then only after browser namespace activation.
Normal legacy accounts continue ordinary play without Card Album changes
when this authenticated capability is absent. Protected accounts may
continue from a verified browser checkpoint without changing cards while
the cloud is unavailable; no legacy browser save is selected or overwritten.

Protected primary/backup and overflow keys use the card version namespace.
The primary seed is validated and read back byte-for-byte under the exact
same account/slot browser writer lock the old frontend uses. No copy is
written back to the legacy namespace. Once a protected primary or backup
exists, it owns that slot even if unreadable. A full or unavailable browser
that cannot seed or verify it cannot enable card mutations. No existing
browser history is deleted to make room.

Rank, deposits and deck mutations are staged and committed only after a
CAS write to the versioned Worker route and matching readback. The game
does not publish the staged state or allow a pagehide save from the stale
snapshot while the action is pending.

The browser stores only the expected checkpoint, digest and action nonce.
After an interrupted response, reload compares the server digest and
checkpoint without replaying the action. A verified matching change opens
normally; an unchanged cloud checkpoint means the action was not applied.
An unrelated newer checkpoint stays unresolved and neither save version
is overwritten. The title screen allows export of the protected device copy
while recovery is pending. There is no older endpoint fallback or null-version
recreation of a previously protected slot. Normal autosaves remain unchanged.

The Worker protection stays in the same database envelope. After a protected
write, roll forward only. This release does not add any new card IDs,
increase drop rates, or change Cloudflare database configuration.
