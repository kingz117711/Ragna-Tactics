# Equipment research: Ragnarok Online, Ragnarok Origin and Ragna Tactics

Status: research and design comparison. The approved implementation and its
verification results are recorded in
[the progression proposal](EQUIPMENT-PROGRESSION-PROPOSAL.md).

## Scope and source caution

This report compares three different products:

- **Ragnarok Online (RO)**: the long-running PC MMO. iRO Wiki is used for the
  current global-style feature set; rAthena is used for the item-data model.
- **Ragnarok Origin (Origin)**: Gravity's mobile adaptation. Origin guides are
  partly community-maintained and can vary by region and patch, so those details
  are labelled as guide-reported rather than treated as universal constants.
- **Ragna Tactics (RT)**: this repository's current implementation and the revised
  equipment proposal.

The goal is not to copy either game wholesale. It is to identify which RO/Origin
principles fit RT's guild-management and automated-farming design.

## Executive summary

The research supports the revised direction:

1. **Per-item socket variation is RO-authentic.** RO explicitly has variants such
   as store-bought `Blade [3]` and monster-dropped `Blade [4]`; sockets are an item
   property, not a category-wide constant.
2. **Set bonuses are a separate power layer.** RO and Origin both award set
   effects only through specific combinations. A complete set can be much stronger
   than ordinary field gear even when the individual base stats are comparable.
3. **Origin is more structured than classic RO about equipment sources and
   progression.** It organizes forge items by level, uses equipment blueprints,
   adds quality/trait systems and exposes an equipment book.
4. **RT already has the right foundation.** It uses genuine RO art, a pinned
   rAthena-derived catalog, refinement, cards, set bonuses and deterministic field
   loot. The main work is curation, explicit metadata and readable progression—not
   a new combat or item engine.
5. **RT should keep its quality-of-life advantages.** RO can destroy gear and
   cards on failed refining; Origin uses premium socket resources and random
   socket stats. RT's non-destructive refining and removable cards are better for
   an automated management game and should not be copied away.

## 1. Ragnarok Online

### Equipment structure

RO equipment is defined per item by level requirement, class requirement, weapon
or armor type, base stats, refineability, card slots and equip location. rAthena's
item database documents `Slots` as the number of card slots on that specific item,
and `Locations` as the equipment placement. See
[rAthena's item structure documentation](https://github.com/rathena/rathena/wiki/Custom-Items).

RO has more paperdoll slots than RT: three headgear slots, two accessories, weapon,
shield, armor, garment, footwear and class-dependent ammunition/off-hand options.
RT currently uses eight main gear slots plus the Guillotine Cross off-hand dagger
slot.

### Sockets are intentionally per item

The current iRO Wiki summarizes the common pattern as up to four slots on weapons
and one on footwear, garments, accessories, armor, shields and headgear. It also
explicitly notes that many weapons have multiple variants with different socket
counts: `Blade [3]` is store-bought while `Blade [4]` is monster-dropped. See
[iRO Wiki — Card System](https://irowiki.org/wiki/Card_System).

That is direct evidence for the revised RT rule:

- A weaker Mace can have four sockets while a stronger Mace has three.
- Daggers can vary inside the same family.
- A shop variant and a field variant of the same weapon can have different
  sockets.

RO also has a separate **Socket Enchant** service for selected items. It is not a
universal socket adder; only listed items can be converted, costs materials and
Zeny, and failure can destroy the item. See
[iRO Wiki — Socket Enchant](https://irowiki.org/wiki/Socket_Enchant).

**Design implication for RT:** author `slots` per item. Validate category limits,
but do not generate one category-wide value. The proposed RT ranges—Weapons 0–4,
Headgear/Footwear 0–2, Accessories 1–2—are a deliberate RT balance choice rather
than a claim that every classic RO item follows those exact ranges.

### Acquisition

RO mixes several sources:

- NPC shops sell basic weapons and armor.
- Monsters drop less common equipment and cards.
- Players trade through vending shops and the market.
- Quests, events and crafting provide additional gear.

The iRO Equipment guide specifically recommends Eden quest gear for new characters,
then moving to hunted or player-traded equipment; it also notes that non-NPC
weapons can be bought from other players or hunted from their monsters. See
[iRO Wiki — Equipment](https://irowiki.org/wiki/Equipment).

**Design implication for RT:** keep the merchant as the reliable basic-gear source,
but make field sources explicit and readable. RT does not have a player market, so
it should not depend on player trading to fill progression gaps.

### Refinement

RO refinement reaches **+20**. Weapon level affects the required ore and the ATK
gain per upgrade; armor uses Elunium. Safety levels reduce risk, but failures above
the safe range can break equipment and its cards. Protection items and enriched/HD
ores can change the failure outcome. See
[iRO Wiki — Refinement System](https://irowiki.org/wiki/Refinement_System).

RT already has a +20 refine curve, weapon-level-based gains, safe limits and ore
costs. RT is more forgiving because a failed refine does not destroy the item or
its cards.

**Design implication for RT:** keep the current non-destructive refinement. It is a
better fit for offline farming and shared inventory than RO's destructive economy.

### Sets

RO set bonuses activate only when the required combination is equipped. The bonus
is applied once, even if the player owns multiple copies. Some sets are
build-defining; others are weak or aimed at lower-level characters. See
[iRO Wiki — Equipment Sets](https://irowiki.org/wiki/Equipment_Sets).

RO does **not** impose a universal rule that every set must be stronger than every
normal item. Set value depends on the specific bonus and the rest of the build.

**Design implication for RT:** the proposed “field base stats at 80–90% of set-piece
base stats, then full set effect on top” is an RT-specific guardrail. It is
consistent with the owner's goal, but it is stricter than RO's organic item balance.

## 2. Ragnarok Origin

### Equipment sources and level organization

Origin's forge interface lists weapons appropriate to the player's level and can
filter by recommended build. Armor is similarly organized by level. Advanced
equipment uses blueprints, while the trade market and monster sources provide
other acquisition routes. See
[PinoyGamer — Origin forge and market guide](https://pinoygamer.ph/articles/ragnarok-origin-guide-kafra-service-market-and-trade-forge-and-card.21691/).

At higher levels, Origin adds **Divine Armament** at Base Level 90. These items come
from Nightmare Temple, use quality tiers from Green through Red, carry random
Divine Traits and can be modified through infusion. The guide also describes a
Build feature for selecting equipment and set effects. See
[ROO Guides — Divine Armament](https://roo-global.gitbook.io/guide/game-wiki/divine-armament).

**Design implication for RT:** borrow the readability, not the randomness. Explicit
tier, grade, source, family and recommended-field metadata will make RT's catalog
easier to understand than a flat list of RO imports.

### Sockets and cards

Origin unlocks the card system around Base Level 23 through Izlude's Challenge.
Players spend diamonds and Eden Coins to add sockets. Each socket receives a random
stat that can be reforged. Inserting a card overwrites the socket's intrinsic stat;
removing the card restores the socket stat and returns the card to the bag. See
[Origin's official card guide](https://ragnarok-origin.com/GameIntro/GameGuideDetail/18)
and [ROO Guides — Card](https://roo-global.gitbook.io/guide/game-wiki/card).

A community basic guide reports a maximum of two sockets per equipment, refinement
unlocking at Level 35, enchantment at Level 75 and equipment presets at Level 55.
Those exact unlocks should be treated as region/patch-sensitive. See
[Origin basic guide](https://findurthing.com/ragnarok-origin-basic-guide/).

**Design implication for RT:**

- Keep RT's simpler, readable socket counts on the item itself.
- Do not add premium socket currency or random socket stats to this overhaul.
- RT's removable cards are already closer to Origin than to classic RO's permanent
  card compounding.
- Two-socket headgear, footwear and accessories are reasonable RT choices even
  though classic RO's common non-weapon pattern is one socket.

### Refinement, transfer and enchantment

Community guides report that Origin refinement can transfer between items of the
same category, and that enchantment is character-bound and transfers when equipment
changes. The enchantment guide also describes a pity system and resonance bonuses
for matching high-level enchants. See
[ROO Guides — Enchanting](https://roo-global.gitbook.io/guide/game-wiki/enchanting).

**Design implication for RT:** refinement transfer and character-bound enchantments
are possible future quality-of-life features, but they are not required for the
equipment-range overhaul. Adding them now would expand scope into save migration
and economy changes.

### Sets

Origin uses set effects as build choices. The ROO Blacksmith guide describes, for
example, a Mountain Ranger set with a Wool Scarf + Tidal Shoes interaction, and a
Tyr's Blessing set whose complete bonus converts Strength into additional attack.
See [ROO Guides — Blacksmith/Mastersmith](https://roo-global.gitbook.io/guide/job-guide/merchant/blacksmith-mastersmith-lv70+).

**Design implication for RT:** preserve the existing 44 set IDs and memberships
and make their acquisition complete. Normal field gear should not invalidate a
set by having stronger base stats at a similar level. Weak set bonuses should be
strengthened so completing a set is worth the extra farming effort.

## 3. Side-by-side comparison

| Area | Ragnarok Online | Ragnarok Origin | Ragna Tactics today | Revised RT proposal |
| --- | --- | --- | --- | --- |
| Equipment slots | Large paperdoll: 3 head slots, 2 accessories, weapon/shield/armor/garment/shoes, ammo/off-hand by class | Mobile-oriented equipment categories plus fashion/accessory systems | 8 main slots + GX off-hand dagger | Keep current slots |
| Card sockets | Per item; common pattern 0–4 weapon / 0–1 non-weapon, with variants and selected Socket Enchant upgrades | Sockets added through progression resources; guide-reported max 2; socket stat can be reforged | Imported per-item variation, but new progression items are not governed by a clear category policy | Per-item authored sockets: Weapons 0–4, Head/Foot 0–2, Accessories 1–2 |
| Card removal | Classic compounding is permanent; desocketing is a separate service | Cards are removable; socket stat returns after removal | Removable at camp | Keep removable cards |
| Basic acquisition | NPC shops, quests, player market, vending | Forge/shop, blueprints, market, dungeon sources | One camp merchant capped at 80 | Merchant 1/10/30/50/80 with guaranteed class coverage |
| Field acquisition | Monster-specific drop tables | Dungeons, Nightmare Temple, quality/trait loot | Regional/species/MVP pools plus 90/115/140 progression pools | Explicit 10/30/50/80/100/120/140/150 field tiers |
| Level structure | Individual item requirements; no single fixed ladder | Forge organized by level; blueprints and endgame armament tiers | Mixed imported levels plus sparse custom tiers | Eight readable tiers with explicit metadata |
| Refinement | +20, weapon level matters, failure can destroy gear/cards | Refine, safe options, transfer and enchant layers | +20, safe limits, non-destructive, cards preserved | Keep current RT refinement |
| Sets | Specific combinations; bonus applied once; power varies by set | Build-defining set effects and selectable equipment effects | 44 sets: imported, progression and boss sets | Preserve IDs/membership, complete acquisition, farm-only, strengthen weak bonuses |
| Set-vs-field balance | Organic item design; no universal percentage rule | Sets can be build-defining | No unified base-power guardrail | Field Standard 80–85%, Elite 85–90% of set-piece base stats; set effect added on top |
| Item art | RO client sprites and paperdoll | Origin's own mobile presentation | Genuine RO item icons and existing class weapon overlays | Reuse existing 526 RO equipment icons; no generated art |
| Data model | rAthena item DB: per-item stats, slots, jobs, locations, scripts | Blueprints, quality, traits and equipment book | Already imports pinned rAthena data and saves stable item IDs | Keep flat RT item model; add tier/grade/sources/family metadata |

## 4. What RT should copy

### Copy these principles

1. **Per-item sockets.** This is the most RO-authentic part of the revised proposal.
2. **Separate base item power from set power.** A set should be evaluated as base
   pieces plus its set effect.
3. **Explicit acquisition metadata.** Origin's equipment-book approach is a good
   model for RT's Codex: show where an item comes from and whether it is active.
4. **Readable level organization.** Origin's level-filtered forge is a better UX
   reference than RT's current broad 1–15 / 16–40 / 41–70 / 71–80 groups.
5. **Set identity stability.** Preserve existing RT set IDs and memberships while
   making every active set completable and strengthening weak bonuses.

### Do not copy these parts

1. **Destructive refinement.** RT's offline and shared-storage design should not
   delete player gear or cards on a failed upgrade.
2. **Premium socket currency.** It would conflict with RT's deterministic farming
   and merchant economy.
3. **Random socket stats or Divine Traits in this pass.** They add RNG, inventory
   complexity and save surface without solving the current catalog mess.
4. **A player market dependency.** RT has no player market; basic and field
   progression must be complete without trading.
5. **A flat “all sets are always best” rule.** RO itself proves that set value is
   contextual. RT's 80–90% base budget is a deliberate guardrail for this game,
   not a universal RO law.

## 5. Recommended RT interpretation after research

The revised proposal should remain structurally unchanged, with these research-led
clarifications:

- Socket variation is intentional and RO-style. Validate ranges, not uniformity.
- Headgear, footwear and accessory two-socket options are RT design choices that
  go beyond classic RO's common one-socket non-weapon pattern.
- Set protection compares **base item stats only**. The complete set then receives
  its full strengthened set effect, targeting a meaningful advantage over Elite
  field gear rather than only a 10% base-stat difference.
- The eight RT tiers are an RT management-layer abstraction. RO and Origin do not
  use exactly this 10/30/50/80/100/120/140/150 ladder.
- RT should copy the clarity of Origin's equipment book and forge filters, not its
  premium/random upgrade economy.

## Sources

- [iRO Wiki — Equipment](https://irowiki.org/wiki/Equipment)
- [iRO Wiki — Card System](https://irowiki.org/wiki/Card_System)
- [iRO Wiki — Socket Enchant](https://irowiki.org/wiki/Socket_Enchant)
- [iRO Wiki — Refinement System](https://irowiki.org/wiki/Refinement_System)
- [iRO Wiki — Equipment Sets](https://irowiki.org/wiki/Equipment_Sets)
- [rAthena — Custom Items / item database structure](https://github.com/rathena/rathena/wiki/Custom-Items)
- [Ragnarok Origin official — Equipment Card guide](https://ragnarok-origin.com/GameIntro/GameGuideDetail/18)
- [ROO Guides — Card](https://roo-global.gitbook.io/guide/game-wiki/card)
- [ROO Guides — Enchanting](https://roo-global.gitbook.io/guide/game-wiki/enchanting)
- [ROO Guides — Divine Armament](https://roo-global.gitbook.io/guide/game-wiki/divine-armament)
- [ROO Guides — Blacksmith/Mastersmith](https://roo-global.gitbook.io/guide/job-guide/merchant/blacksmith-mastersmith-lv70+)
- [PinoyGamer — Ragnarok Origin forge, market and card guide](https://pinoygamer.ph/articles/ragnarok-origin-guide-kafra-service-market-and-trade-forge-and-card.21691/)
- [Origin basic guide — community reference](https://findurthing.com/ragnarok-origin-basic-guide/)
