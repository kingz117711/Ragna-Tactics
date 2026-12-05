# Equipment progression through Base Lv. 150

## Camp upgrades

- Weapon families get Vanguard (Lv. 90), Veteran (Lv. 115), and Exalted (Lv. 140)
  options for 9,000 / 17,000 / 30,000 Zeny. Earlier weapons bridge sparse paths
  such as knuckles, lutes, whips, Huuma shuriken, and firearm subtypes.
- The Camp merchant sells these items directly without an MVP, drop roll, card,
  or refinement requirement. Existing loot and rare imported sets are unchanged.
- All 59 selectable jobs have progression coverage. The test walks 188 offered
  job/preset rows: 185 weapon rows at all three tiers and three intentionally
  unarmed Taekwon rows. Star classes can equip the martial book progression.
- A set costs 27,000 / 42,000 / 63,000 Zeny in total. The player can buy or replace
  each piece independently; there is no class restriction on the set's armor.
  Headgear, shields and single accessory upgrades remain available separately.

| Set family | Suggested role | Lv. 140 full-set bonus |
| --- | --- | --- |
| Ironwind | Physical melee | +14% ATK, +10 percentage points of crit chance |
| Fangstrike | Critical damage | +30% critical damage |
| Farstrider | Physical ranged | +6% ATK, −5% attack interval contribution |
| Spellweave | Magic damage | +7% MATK, +8% Max SP |
| Stoneward | Tank | +10% Max HP, +7% DEF |
| Dawnkeeper | Healing and sustain | +12% direct healing, +0.18 SP per second |

Ironwind full-set bonuses by tier (ATK, crit chance points): Lv. 90 (+5%, +3), Lv. 115 (+9%, +6), Lv. 140 (+14%, +10).
Fangstrike multiplies the existing basic-attack critical multiplier by 1.12, 1.20,
or 1.30 at Lv. 90, 115, or 140. That is 1.68×, 1.80×, or 1.95× before defense
instead of 1.50×. It does not grant crit chance or change regular hits. It also
improves critical skill hits if a Keenstrike pair enables them. All three pieces
must be from the same tier.

Equip all three same-tier pieces (armor, garment, footwear) to activate the bonus.
No weapon is part of a set: a build can change weapon family without breaking the
set. Dawnkeeper increases direct healing, not potions or timed resurrection.
The merchant details, Personal Bag, character sheet, and build guide explain
which pieces or role sets to look for.

## Camp accessory pairs

Find both pieces under **Accessories** at the Camp merchant. A matching ring and
pendant of the same tier are required. Either piece can go in either accessory
slot. Mixed tiers and duplicate rings or pendants do not activate the pair.
A pair costs 18,000 / 28,000 / 42,000 Zeny and can activate alongside an
armor set. Helmets and weapons are never required.

| Pair | Lv. 90 | Lv. 115 | Lv. 140 |
| --- | --- | --- | --- |
| Quickstep | 4% shorter attack interval contribution | 6% | 8% |
| Keenstrike | +4 points of basic and skill crit chance each, +8% critical damage | +6 points each, +12% critical damage | +8 points each, +18% critical damage |
| Spellburst | +6% magic damage | +9% | +13% |

Keenstrike rolls skill crit for landed damaging hits, physical or magical.
It does not make healing or periodic damage crit; skill critical numbers are cyan.
Fangstrike and Keenstrike critical damage bonuses add together before multiplying
the base critical hit damage. Spellburst boosts direct magic damage, not the
displayed MATK stat, heals, or status damage.

## Art and verification boundary

All new items display genuine Ragnarok Online client inventory icons, with
pinned references for the newly imported Lute and Whip images. The progression
item names, properties and bonuses are Ragna Tactics designs, not official gear.
Items route to the appropriate runtime weapon families. The existing renderer
loads held art by class, sex and weapon family, not by item ID. Wearable body
armor is not a separate layer today; inventory icons do not change the class
outfit. Exact held overlays remain a separate coverage check; never use an
unrelated weapon icon as an in-hand image.

The progression tests verify that shop items are level-legal, art loads,
pre-existing sets are unchanged, set bonuses switch on and off, and new items
and their worn sets survive a save round-trip. The 390 px browser scenario uses
the actual Camp and Personal Bag to buy and equip three Exalted Stoneward
pieces on a non-lead adventurer.

The first calibration was a single-seed smoke probe at Lv. 140, with 52 presets
across 12 representative jobs. The controlled target DPS rose by a median 42%
versus legacy merchant gear and inexpensive legacy armor; field kills rose from
a median 12 to 13 in a 42-second Ice Sanctum window, with no downs. This is not a
claim that classes are numerically even; ranged presets with standing-target
DPS but no field kills still point to the pre-existing kiting issue. The ranged
fix, enemy HP/ATK scaling, and final level curve tuning are separate changes.

Release boundary: do not switch a player who has bought progression gear back
to a build that does not know its item IDs. Keep the additive item definitions
in any rollback forward-fix so normal save validation still understands them.
