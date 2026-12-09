# Public field cards, Forge recipe pacing and Praefatio
## Field cards
- Red Ferus and Uzhas are eligible for any supported, signed-in main slot, not
  just the old pilot account. Guests, prior clients, other slots and accounts
  without confirmed cloud checkpoints do not roll in the new pool.
- Rates stay at the tested ordinary/elite values, 0.1% and 1.5% per eligible
  defeat. The check is made on the existing save cadence: the browser queues
  ordinary field combat counts and the server rolls, records and returns
  the outcome under the prior checkpoint. The server does not independently
  replay offline combat; this is the existing trust model, with a time and
  total-defeat bound, not a new anti-cheat guarantee.
- With the feature active, the Field Guide and item/card Index show the
  source maps. The new cards stay out of GM grants. Woodie and Vanilmirth
  are not included.
- Verify production prerequisites and deploy the cumulative reader before
  the new frontend. Ship with `FIELD_CARD_READER_V1=1`, but do **not** turn on
  `FIELD_CARD_PUBLIC_DROPS` until the exact compatible frontend is live.
  The public switch additionally requires the existing catalog, carry,
  skill-rank and Solo MVP compatibility flags. No changes to these settings
  were made while preparing this bundle.
- To pause new awards, turn off public awards and leave the reader available.
  Confirmed new cards must stay readable, writable, socketable and visible in
  the Bag. An unconfirmed local claim may need a fresh cloud read; never
  overwrite or clear the device copy to force the rollout. Do not revert to
  an older reader after a new row was written.

## Forge
| Recipe | Previously live | Proposed |
| --- | ---: | ---: |
| Volcanic | 205,000 Flame Mane | 201,000 Flame Mane |
| Dragonward | 450,000 Dragon Canine | 430,000 Dragon Canine |

No other ingredient, reward, existing insignia, or map drop rate changes.
The 12 measured rates from #229 give about 126.5–127.3 farming hours for
Volcanic and 125.2–128.6 for Dragonward at the revised amounts. These are
projections for the tested geared duo, not caps or timers.

## Praefatio
Keep the approved Prontera Grind cast effect. The field roster gives the
shield its own top-priority buff icon on each protected adventurer, with
remaining time and an upper bound on hits left (a heavy hit can exhaust
absorption earlier). The indicator disappears when the shield is spent,
expired, or left behind on another map. No change to damage, skill timing,
shield strength, range, audio, or combat visuals.
