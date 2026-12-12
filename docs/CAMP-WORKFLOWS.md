# Camp workflow pass

- On desktop the Charcoal exterior uses the Journal/Camp material family. The map canvas, mobile frame and Light theme are unchanged.
- The Merchant Supply Counter retains the existing carried Red Potion and shared Blue Potion purchases. Personal Bag → Travel Supplies explains current carry and shows shared Blue Potion stock.
- The Merchant Sell tab searches exact unworn copies. Refined, socketed or affixed gear requires confirmation before a sale; equipped items cannot be sold. Sale destroys socketed cards, while refinement breakage follows the existing rule that returns them to storage.
- Personal Bag lets the player select an item first and then choose who equips it without changing the roster selection. Travel Supplies provides a shortcut back to the Supply Counter.
- Refining uses a separate equipment selector, compact materials, and an original anvil animation and sound. The reference was [Prontera Grind's refinement theater](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L8519-L8605) and its [item and cost summary](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L10742). No reference assets or source logic were copied. Odds, costs, and outcomes remain owned by the same game command. Sound can be switched off at the forge; reduced motion disables movement in the theater.
- Forge & Vault distinguishes crafting and stored gear, and jumps directly to Forge, Vault or Rewards. Pet eggs have different silhouettes/patterns alongside their written grades.

## Follow-up: roll comparison and reference forge assets

Each equipment copy now shows its refine rank, all rolled affix values, and
filled sockets/card names in both Bag and Refining. The Forge picker searches
those fields and selects exact item instances. Advanced ore exchange and field
materials are visible without expanding sections. The requested original
Prontera Grind hammer, anvil and sounds replace the first-pass approximations;
the chosen item's own icon remains on the anvil. Icon and audio byte sources
are in the asset manifest. All 23 insignias have individual art and the
Forge/Vault/Rewards jump row scrolls away with the content.

## Equipment specialties and enchant rolls

Search Gear or the Forge by skill name. For example, search for Sonic Blow to find the Katars that strengthen it. Weapon specialties work in the main hand only. A dagger in the other hand retains its usual attack, refinement, card and enchant rules. Two weapons with identical ATK can now favor different rotations.

At Base Lv. 150 the role pieces have these individual bonuses. Wear any combination. No matching set is required.

| Role | Armor | Garment | Boots |
| --- | --- | --- | --- |
| Strike | Strike skills +6% | Area skills +4% | Basic attacks +4% |
| Critical | Critical damage +10% | Flee +14 | Attack interval reduction +3% |
| Ranged | Ranged physical damage +5% | Boss damage +3% | Flee +10 |
| Arcane | Magic damage +5% | Cast time reduction +5% | SP recovery +9% |
| Guard | Max HP +6% | DEF +4% | Healing received +6% |
| Support | Direct healing +8% | SP recovery +12% | Cast time reduction +4% |

A ground or area skill still qualifies against one target. A strike is determined by the skill definition, even for multiple hits. The named weapon, boss and skill category bonuses add together on the matching direct attack. Summons and secondary card hits skip that bonus. Cast time reduction from equipment is capped at 40%. Existing attack speed limits apply.

In Camp → Enchant, select an equipment copy and press **Roll enchant**. The Forge draws three different stats from STR, AGI, VIT, INT, DEX and LUK. Each of the 20 combinations is equally likely. The item's required level sets the range for each line. Bonuses count toward combat without spending points or changing allocation caps.

| Equipment level | Primary stat per line |
| --- | --- |
| 1–49 | +2 to +4 |
| 50–89 | +3 to +6 |
| 90–114 | +4 to +7 |
| 115–139 | +5 to +9 |
| 140–150 | +6 to +10 |

Only the advanced fourth line can roll percentage effects such as Farshot’s ranged damage or Quickspell’s cast reduction. The equipment family determines which advanced effects are possible. Open **Possible enchants & guarantee** to see the effects and bonuses per rank.

A paid attempt has a 5% chance of a rank 1–4 advanced line. After 49 misses on the same item, the next attempt guarantees one. Seeing an advanced line resets the counter even if you decline it. Applying replaces the entire previous roll. Keeping preserves the old result and consumes the same Dust. Earlier saved and pending results retain their original values.

### Design references

- [Ragnarok Online item reform](https://renewal.playragnarok.com/news/eventdetail.aspx?id=1700&p=1) ties weapon bonuses to named skills, including Cross Impact and Rolling Cutter.
- [Malangdo enchanting](https://irowiki.org/wiki/Malangdo_Enchants) separates physical, ranged and magic options.
- [Ragnarok Origin enchanting guide](https://roo-global.gitbook.io/guide/game-wiki/enchanting) shows possible attributes and special ranks. [Online Station's Origin guide](https://www.online-station.net/mobile-game/659193) describes options such as shorter casts and melee bonuses.

The numbers here are tuned for Ragna Tactics. Origin's separate enchantment level progression is outside this change.


### Hunt gear and weapon progression

The required equipment level sets the progression tier. Weapon families also set the base ATK and MATK. At Lv. 150, daggers have 486 ATK, Katars 502, bows 518, swords 540, greatswords 621 and two-handed axes 648. Dual daggers favor basic attacks. Katars retain their refinement scaling and have a stronger Sonic Blow, Rolling Cutter and Cross Impact specialty. Two-handed weapons share one shield rule in manual equip and Auto Gear. Switching to a two-handed weapon returns the exact shield to the Bag.

Named MVP gear comes from the encounters shown in the Codex. Baphomet's pool includes Keris, which many early classes can equip. Expedition retinue cannot drop their boss's named gear. Miniboss specialties have a 35% chance to replace a successful Armory equipment roll in supported bands. They use existing gear IDs and card slots.

Kronos and Staff of Destruction use the refinement class of their most comparable Armory staff. This reduces the high-refine advantage of older boss staves. Existing equipment stays on its original item ID, including its refinement rank, cards, enchant lines and sale lock.
