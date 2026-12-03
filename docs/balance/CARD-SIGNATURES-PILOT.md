# Card signatures: first gameplay pass

## What Ragnarok contributed

Reference snapshot: [rAthena Renewal monster drops](https://github.com/rathena/rathena/blob/e4bde2b65e52099696e8526f3fd5043896b7ab0b/db/re/mob_db.yml), [card scripts and equipment locations](https://github.com/rathena/rathena/blob/e4bde2b65e52099696e8526f3fd5043896b7ab0b/db/re/item_db_etc.yml), and [card-specific drop multipliers](https://github.com/rathena/rathena/blob/e4bde2b65e52099696e8526f3fd5043896b7ab0b/conf/battle/drops.conf). This is a pinned emulator reference, not a claim about all Ragnarok servers. The audited mob rows for Pupa, Peco Peco, Mantis, Archer Skeleton, Mummy, Scorpion and Phreeoni each list their own card at rate 1 per 10,000 at unchanged 100% multipliers (0.01%). Hornet is an exception at rate 20 (0.20%) in this snapshot; it is unplaced in the Tactics foundation.

Ragnarok gives distinct card effects and restricts socket types in its data (e.g., Pupa/Peco armor, Mantis accessory, Archer Skeleton/Mummy weapon). Tactics already keeps cards as owner inventory items and consumes one per empty equipped socket, removes them reversibly at camp, returns cards on destructive refinement failure, and recognizes four designed combos once from unique worn card IDs. Historical slot labels are descriptive; we do **not** add equipment restrictions or invalidate old configurations. Duplicate copies still stack the existing base ATK/DEF. The new signature alone is applied once per card ID across modern sockets and the legacy card slot.

## Bounded in-game tuning

| Placed card | Pinned Ragnarok motif | Old Tactics effects kept | Added once per adventurer |
|---|---|---|---|
| Pupa | Flat Max HP | +1 ATK, +1 DEF | +24 flat Max HP |
| Peco Peco | Percentage Max HP | +4 DEF | +36 flat Max HP, no new multiplier |
| Mantis | STR in an accessory | +2 ATK, +1 DEF | +2 flat ATK |
| Archer Skeleton | Long-range physical damage | +8 ATK | +3 flat ATK when using the existing ranged attack model |
| Mummy | HIT | +2 ATK, +1 DEF | +5 displayed HIT score and up to +1 percentage point hit chance before the existing cap |

The full signature pool is bounded at +60 flat input HP, +5 flat input ATK on ranged builds (+2 melee), and +1 percentage point accuracy before existing clamps, even with duplicate socket copies. Normal build modifiers still apply afterwards. The score/chance translation is an original playtest value, not a literal import. Scorpion's Plant-race motif and Phreeoni's large HIT effect are deliberately not copied: there is no mature race-tag model here, and this pass does not retune MVP drops or their effects. No new save fields.

Direct before/after fixtures: a level-1 unscaled character with Pupa goes from 100 to 124 HP, with Peco from 100 to 136 HP, with Mummy from 94% to 95% base hit and 177 to 182 HIT score. A bow's first Archer Skeleton copy contributes 8 → 11 ATK; two copies contribute 16 → 19. The same card in a dagger remains +8 per copy. At the 99% existing base-hit cap, Mummy adds no further accuracy.

## Tactics drop audit (before = after)

Grouped exhaustive lists for the 51 catalog records; 39 are currently placed with card art. Normal/miniboss/elite figures are per eligible non-MVP kill of the same species, if that variant exists, using the present 2.5× / 3× modifiers.

- **2% / 5% / 6%:** Pupa, Obeaune, Familiar, Stalactic Golem, Skeleton, Whisper, Crab, Sea Otter, Horn, Mantis, Mummy, Isis, Minorous, Anubis, Marionette, Evil Druid, Orc Warrior, Orc Archer, Zenorc, Ghoul, Ogretooth (Tirfing), Wraith, Abysmal Knight, Lunatic, Chonchon, Pasana, Earth Petite, Merman, Nine Tail, Wolf, Snowier, Kapha, Jing Guai, Anacondaq, and Savage. Around one card per 50 normal kills in the long run (median first card 35 kills), before kill-rate differences.
- **6% / 15% / 18%:** Archer Skeleton, Scorpion, Peco Peco. Around one card per 16.7 normal kills (median first card 12 kills).
- **Scripted legacy Phreeoni:** guaranteed on its normal legacy expedition reward path; never included in the generic comparison with an RO MVP. Modern field-MVP payouts take their separate owner/cooldown/token path rather than the normal card roll.
- **Unplaced 2% profiles:** Hornet, Deviace, Marine Sphere, Metaller, Stapo. Not available as normal placed drops in this foundation.
- **Unplaced 10% boss profiles:** Dark Lord, Eddga, Golden Thief Bug, Osiris, Pharaoh, Orc Lord, Detardeurus. Data values alone do not activate those rolls in the dedicated field-MVP payout. They are not usable as live field-card odds.
- Normal mobs without a matching card record, e.g. Poring/Fabre, have no card roll. This pilot does not add new collectables or change tables, EXP, spawn rates, set/refine safeguards, loot ownership, tokens, or boss payouts.

Test this pilot in early/mid-zone farming before adding conditional race/element, soft-cap, or active effects. Adjust rarity by observed real-time kill rates rather than layering a global drop buff onto these existing rates.
