# Companion Sanctuary: live rules and next gameplay options

The panel changes how the existing system is explained, not how it plays.

## What already exists

Seven hatchable native monster sprites: Poring (1002), Fabre (1007), Willow (1010), Scorpion (1001), Peco Peco (1019), Zombie (1015), and Archer Skeleton (1016). The existing monster asset index and sprite renderer already supply their portraits. Pet species is presently cosmetic. A bonded pet supplies these flat bonuses to its own adventurer:

| Grade | ATK | DEF | HP |
| --- | ---: | ---: | ---: |
| Common | +2 | +1 | +20 |
| Rare | +5 | +2 | +60 |
| Epic | +10 | +4 | +140 |
| Legendary | +20 | +8 | +300 |

Hatches show the live grade odds from `EGG_HATCH`. Field kills and MVP kills use the existing egg drop tables. Any stored egg can be hatched in the panel; bonding and swapping require the owner to be at camp. An old pet goes safely back to the kennel. Fusion consumes the first three unbonded pets of the chosen grade in kennel order and returns a random species of the next grade. Legendary has no next grade. Neither an equipped pet's name nor a monster's wild stats change the bonus.

## Three gameplay options

1. **Visible companions and a species journal — recommended first.** Make the existing sprite visibly accompany the adventurer without acting as a separate combat unit. Reuse idle/move frames, offset near the owner's path, hide/reposition when behind terrain or upon a map transition, and cap this at one actor per equipped owner. A seven-species journal can track discoveries and award cosmetic names or portrait frames. Leave current bonuses, drops, and auto-combat unchanged. It would make collecting a Poring feel different from collecting a Willow immediately, without invalidating the latest combat/XP work.
2. **Choose the species that survives fusion.** Keep the existing three-pet same-grade cost and next-grade result. Let the player pick one of the three as the keepsake; that species remains after fusion. This makes raising a favorite more satisfying without creating more high-grade pets. This would require a new explicit UID-based server/sim command and stale-selection checks, not a front-end-only change.
3. **Simple pet roles after a balance pass.** Give species one of three stat profiles at a fixed rarity budget, e.g. Striker (more ATK), Guardian (more DEF/HP), and Balanced (today's spread). Start by measuring the existing grade bonuses against solo and party clear rates before splitting stats, then compare for low-level Novices and high-level maps. Keep species cosmetic until that work is approved; don't unlock independent attacks or add feeding at the same time.

Recommendation: ship the sanctuary clarity first, then make pets visibly follow in the field. If players want more choice after that, make fusion preserve a favorite before adding role-based power.
