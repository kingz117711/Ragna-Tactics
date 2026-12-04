# Drop balance after the combat scale

This draft follows #84. No Base or Job EXP, monster stats, images, or
live spawn switches change here.

- Card rates stay as previously chosen: **2% normal, 1.5% elite, 1%
  miniboss and MVP**, per eligible roll. Materials, ore, eggs, potions,
  normal regional gear, and dedicated boss rewards are unchanged.
- The legacy Iron Sword/Guard roll is kept in starter fields (recommended
  minimum level through 30) and the existing dedicated boss maps. Above
  that it no longer pays a starter piece on top of the map's proper gear.
  Its old random draws are still consumed so cards, regional drops and
  seeded fight behavior are not reshuffled. Items already saved are untouched.
- Each Field MVP has its own existing-item pool matched to the boss's native
  level, not the field's recommended level. Eligible first clear guarantees
  **one** gear roll for the owner, not one per adventurer. Eligible repeats
  have a **25%** gear chance. The existing card roll, trophy, tokens, rewarded
  cooldown and first-clear ledger still apply. Offline, replay-blocked or
  ineligible kills grant no bonus gear.

## Matched farm check

`DROP_METRICS=1 SECONDS_TOTAL=180 SEEDS=41,5095 node tools/balance-research/regular-mob-pressure.mjs`
measured 40 matched three-minute samples across ten maps. Both versions
produced exactly **2,249 kills, 142 regional gear pieces, and 50 cards**.
Early generic gear stayed at **34** pieces, and mid/late generic starter gear
fell from **36 to zero**. These are sample receipts, not new drop percentages.

Tests exercised the first-clear award end to end, save/reload, denial of a
blocked second reward, encounter eligibility and the approved card rate table.
The Field MVP activation gate is unchanged. EXP tuning is the next pass.
