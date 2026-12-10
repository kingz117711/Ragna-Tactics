# Ranger damage: Ragnarok Origin Global versus Ragna Tactics

Historical snapshot of the #240 build, before the [#244 combat tuning](https://github.com/kingz117711/Ragna-Tactics/pull/244). The numbers below are not the current live damage model.
## Bottom line

An 18k Ranger hit at level 100 does not turn into one million just by reaching level 150. In Tactics the outgoing level multiplier goes from 1.3167 to 5, on top of the common ×3 damage scale. Keeping the hit, equipment, buffs and target fixed gives 18,000 × 5 / 1.3167 ≈ **68,354**. Going from 18k to 1m is a total jump of 55.6×; level scaling accounts for only 3.80× of that. Weapon upgrades and buffs help, but the current Ranger has no burst modifier comparable to Asura.

## What Origin does differently

- Origin separates attack, percentage physical damage, and defense penetration. Its [Global notes](https://www.roglobal.com/news/1088?tab=0) and [card guide](https://roglobal.com/news/623?tab=0) document upgrades adding stats in separate groups, including equipment and card systems. The [community stats reference hosted on the Origin guide](https://roo-global.gitbook.io/guide/game-wiki/stats) describes DEX as both flat ranged ATK and percentage ranged weapon ATK; treat these as guide values rather than a current server formula.
- [Origin Global's Ranger balance notes](https://roglobal.com/news/1221) list Arrow Storm at 700%, Sniping Shot at 2,200%, and Windfury Shot at 2,800% in PvE versus 2,300% in PvP in that patch. The same update documents a physical damage bonus from Target Practice and ammunition applying to more than the basic shot. [Nexus notes](https://www.roglobal.com/news/361) give skill-specific progression modifiers. These percentages are published coefficients, not direct multipliers to apply to a Tactics displayed hit.
- No verified public formula reconstructs every Origin layer or the final order of operations across builds and modes. The official material reviewed does not establish a universal 9.999m rule. A damage number on screen is not enough to infer whether it is one hit, a multi-hit total, a dummy setup, or a mode cap.

## What the current Tactics engine actually did

Tactics builds status ATK from level, job, and stats: ranged DEX adds two per point and gains a squared step each ten points, rather than multiplying bow ATK by a percentage. Gear/refine and applicable effects then feed into ATK. Per hit, the engine applies the skill coefficient, bonuses such as No Limits, elemental/target effects, crit and card rules, and defense, then applies the damage scale. Arrow Storm's rank-5 base coefficient is 2.4×. Aimed Bolt's rank-5 coefficient is 1.955× before its multi-packet split; its displayed cast total is not one arrow.

Sample maximums across eight seeded rolls against a neutral, high-HP large target, using real engine casts on the #240 build:

| Setup, with No Limits | Normal hit | Arrow Storm, one target | Aimed Bolt, cast total |
| --- | ---: | ---: | ---: |
| Lv. 100, +10 Ballista / 100 allocated DEX | 5.0k | 12.4k | 19.8k |
| Lv. 150, same +10 Ballista / 100 allocated DEX | 21.3k | 52.1k | 83.8k |
| Lv. 150, +20 Superbia / 120 allocated DEX, strong Farshot enchants and weapon force | 52.1k | 121.2k | 199.6k |
| Same Lv. 150 endgame kit and capped boss-card bonus, miniboss fixture | 70.5k | 163.7k | 270k |

The 270k cast split into roughly 67.5k per arrow. This is controlled test evidence, not a cap or an inspection of the user's Ranger. As a control, full-SP Lv. 150 Sura with the Asura preset and a +10 endgame knuckle reached **1.30m in one hit**. The special scaling and full-SP benefit are not universal.

## Recommendation

Leave Lv. 100, normal arrows and AoE farming unchanged. If Ranger should show up in the million club, design a prepared, single-target Lv. 140–150 burst with a distinct cast-total/packet target, then test on ordinary fields and endgame MVPs. On the 270k boss fixture, reaching 1m needs ~3.7× more cast damage; reaching 1m on each of four arrows needs ~14.8× per arrow. Avoid raising every class or buffing every mob to offset a display target. No balance settings were changed in this work.
