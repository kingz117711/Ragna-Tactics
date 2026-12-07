# Field card rarity pass
Candidate based on production release #185 (combat + leveling). This changes only the card roll for the sixteen listed normal/elite field drops. No card stats, saved items, crafting, stars, loot tables, gear prices, EXP or boss card odds change. Aliased monster IDs resolve to their real card before applying the rate. The Field Guide displays the actual per-defeat chance rather than rounding it to zero.

| Tier | Normal enemy | Elite enemy | Scope |
|---|---:|---:|---|
| Chase | 0.004% (1 per 25,000 on average) | 0.05% (1 per 2,000 on average) | Abysmal Knight, Raydric, Cecil Damon, Kathryne Keyron, Green Maiden, Sedora, Sidewinder, Salamander |
| Build staple | 0.05% (1 per 2,000 on average) | 0.60% | Peco Peco, Archer Skeleton, Sohee, Obeaune, Harpy, Phendark, Imp, Siroma |
| Other | 0.10% | 1.50% | Includes first-field cards; unchanged |
| Mini-boss/MVP | 1.00% where eligible | — | No changes and no new MVP rewards enabled |

## Priority cards to hunt
- **Physical boss damage:** Abysmal Knight, Glast Heim Chivalry. A 0★ card gives approximately +21% physical damage against MVPs/minis at the existing +35% ordinary-card damage cap.
- **Defense:** Raydric, Chivalry (+17% Neutral resistance at 0★). Harpy in Juno/Hugel is a more accessible substitute (+13% Neutral). Peco Peco in Morroc gives Max HP.
- **Crit / auto-attack:** Sedora in Captain's Quarters for crit damage; Green Maiden in Turtle Palace for crit chance with refined gear; Cecil Damon in Biolabs Arcane/Crucible for ASPD at the cost of HIT; Sidewinder in Sphinx Hypostyle and Lair Badlands for a chance at an extra basic hit.
- **Magic:** Kathryne in Arcane/Crucible for casting time on refined gear, Salamander in Thor for Meteor Storm/Fire Pillar damage, and Imp (Nogg Road/Thor) and Siroma (Audhumbla/Rachel Ice Cave) for the relevant Bolt builds.
- **Ranged, support and sustain:** Archer Skeleton in Payon/Pyramid 1F, Obeaune in Byalan for ally healing, Sohee in Payon Sanctum/Shrine for Max SP and recovery, Phendark in Glast Underprison for SP on Human kills.

## Production-rules test and revised build
One four-hour native offline duo fixture per map, not a read of any player account. Kill counts are group totals, and cards are shared inventory counts.
- **Clock Basement:** 4,882 eligible defeats, 10 cards on both builds. Only 394 were elites (8.1% of kills), but they contributed 5.91 of 10.40 expected cards. All actual drops were Clock, Myst Case and Ogretooth, which are not chase cards. A blanket change would be a separate decision.
- **Crucible Ring:** 3,899 eligible defeats, **12 → 0** cards in the measured-roll replay. Live-rules sample was 10 Cecil Damon + 2 Kathryne; none of those rolls is below the final thresholds. Expected drops **12.82 → 0.45** per four hours at that kill mix. At the same pace, 12 hours gives approximately **50% for Cecil**, **48% for Kathryne**, or **74% for either**. These are estimates for one route, not guarantees.
- **Glast Chivalry:** baseline 3,708 kills, four Raydric + two Khalitzburg. Reusing those rolls with the new thresholds gives zero Raydric + two Khalitzburg. This is a replay estimate for this map, not a second live session.
- On 2,000 normal kills **of one target**, the chance of at least one card is approximately 86% at standard rates, 63% at build-staple rates and 8% at chase rates. Actual mixed routes do not kill 2,000 of every species and may include elites. Cards with no elite source will usually take substantially longer than the quoted Crucible estimate.

## Loot audit, separate from the card change
The live-rules four-hour duo earned about 2.29M Zeny net in Clock Basement and 2.79M in Crucible **if all dropped equipment were sold**, after replacing consumed potions. Potential gear resale contributed 1.34M and 1.35M respectively before potion costs; card/material sales are not counted. Both duos exhausted their starting SP stock without a mid-run refill. These results are examples, not fixed hourly rates.
In separate 15-minute solo/five tests, Sanctuary Cloister gave more Fabric and EXP than Inner Chancel; Arcane Sector favored the five-character team while Crucible remained competitive for solo resale and gave Cursed Arrowhead instead of Saintly Relic. Clock Basement was an EXP route, but Clock Tower beat it on that particular solo gear-resale sample. This patch intentionally does not flatten those routes or touch the economy.
