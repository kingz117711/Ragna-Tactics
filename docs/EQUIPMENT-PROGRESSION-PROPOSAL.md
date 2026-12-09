# Equipment progression overhaul

Status: implemented. The sections below preserve the approved design and the
pre-implementation audit; the implementation snapshot records the shipped
behavior.

## Implementation snapshot

- Added 1,000 deterministic generated progression items: 578 weapon records and
  622 armor/accessory records in the progression registries, using existing RO
  equipment icons and explicit tier, grade, source, map and socket metadata.
- Curated 278 merchant entries at exactly Levels 1/10/30/50/80. Every reachable
  weapon-using preset has a legal basic option at each merchant step; unarmed
  routes remain explicit exceptions.
- Added field tiers 10/30/50/80/100/120/140/150. Upper-level thresholds are
  5/25/45/75/95/115/130/150; Crucible Ring and Biolabs 3F explicitly use tier 150.
  Legacy non-set Level 90/115 items map to tiers 100/120, while generated
  tier-140 items remain tier 140.
- Wired all 44 sets and 100 unique set pieces into same-tier farming sources.
  Set pieces are merchant-excluded and receive deterministic weight 3, rising
  to 5 when another piece from that set is missing from the bag/party. Duplicate
  pieces are never consumed.
- Rebalanced weak RT role, accessory and imported/boss set effects. Automated
  derived-stat checks keep three-piece role sets in the approved 20–30%
  effective-performance band and Spellscale in the 15–20% boss-set band.
- Fixed Auto Gear's complete-set evaluation so it can replace isolated Elite
  sidegrades with a complete farmed set while preserving active sets and card
  combinations.
- Added tier/grade/source/set bag filters, farm-only labels for legacy set gear,
  missing-piece/source tracking, and an obtainable-only Codex completion
  denominator. Legacy discoveries remain searchable and are counted separately.
- Existing save IDs, UIDs, refinements, affixes and cards are unchanged. Imported
  records with missing socket metadata now resolve to their authored core socket
  count or the runtime's existing zero-socket default; no save migration or
  instance reroll was introduced.

### Review map

- `scripts/build_progression_gear.mjs` deterministically authors the 1,000-item
  catalog. It imports the generator-safe `progression-*-legacy.js` definitions,
  so regeneration also works when `src/progression-gear.json` is absent.
- `src/progression-loot.js`, `src/field-loot-policy.js`, `src/gear-set-loot.js`
  and `src/sim.js` own tier selection, regional/set weighting, owned-item
  lookups and the native Field MVP payout handoff.
- `src/data.js` merges generated content, curates exact merchant levels,
  normalizes set metadata/sockets and keeps runtime records separate from the
  immutable authored progression registries.
- `src/auto-gear.js`, `src/app.js`, `src/codex-index.js` and
  `src/player-help.js` expose complete-set planning, Bag filters, farm sources
  and active-versus-legacy Codex completion.
- `tests/progression-loot.test.js`, `tests/progression-weapons.test.js`,
  `tests/progression-sets.test.js` and `tests/browser/progression-gear.spec.js`
  cover the generated catalog, class routes, all 44 sets, merchant policy,
  Auto Gear, responsive Bag behavior and Codex acquisition metadata.

## Goal

Turn the current mixed RO catalog into one readable equipment ladder while
preserving the game's existing classes, maps, sets, item instances and saves.

The proposed structure is:

- RO-style **per-item socket variation**, not one universal socket count.
- Basic merchant loadouts at **10 / 30 / 50 / 80** for every modeled class.
- Field-grade equipment at **10 / 30 / 50 / 80 / 100 / 120 / 140 / 150**.
- Existing sets remain the prestige target and are completed from farming.
- Every new item uses existing genuine Ragnarok Online icon/sprite art.
- New progression stats are authored for Ragna Tactics; imported RO statistics
  are reference/legacy data, not the balance source for the new ladder.

Socket counts are intentional item design choices. A weaker Mace may have four
sockets while a stronger Mace has three; Daggers vary in the same way. Headgear
and Footwear can reach two sockets, and Accessories use one or two. The generator
validates the allowed range for each item category without forcing every item in
a family to share one value.

## Pre-implementation audit

| Area | Current count |
| --- | ---: |
| Equipment records in `GEAR_ITEMS` | 745 |
| Merchant entries | 132 |
| Modeled jobs | 57 |
| Maps | 81 |
| Equipment sets | 44 |
| Progression weapons | 98 |
| Progression armor/accessory entries | 102 |
| Existing RO equipment icon PNGs | 526 |

### Key findings

1. **Socket variation exists, but it is not yet intentionally curated.**
   - Bow: 0, 1, 2, 3 and 4 sockets.
   - Rod: 0, 1, 2, 3 and 4 sockets.
   - Dagger, Mace, One-Handed Sword, Spear, Katar and several other families
     also mix 0–3 sockets.
   - Armor pieces mix 0 and 1 sockets.
   - This variation is valid RO-style design, not a problem by itself. The issue
     is that it is inherited from mixed source data rather than authored per item,
     and missing level metadata can place high-socket gear in the wrong tier.

2. **Missing RO equip levels become Level 1.**
   - 202 records have no explicit minimum level and are therefore treated as
     Level 1 by the runtime.
   - 44 of those are in the merchant.
   - Examples include high-stat modern gear such as Unity Two-Handed Staff
     (95 ATK / 135 MATK for 20 Zeny), Unity Katar (123 ATK for 20 Zeny), Bone
     Plate and Recuperative Armor.
   - This is the main reason the merchant can look random rather than curated.

3. **The catalog is larger than the obtainable game.**
   - Only **359 of 745** records currently have an acquisition path from starter
     gear, merchant stock, regional drops, species drops, Field MVP pools or
     progression loot.
   - **386 records have no current source.** Many still appear in the Codex
     denominator, which makes equipment completion look impossible.

4. **The merchant cap exists, but the tiers are not discrete.**
   - `MERCHANT_EQUIP_MAX = 80` is already enforced by `gear-buy`.
   - Stock is grouped into 1–15 / 16–40 / 41–70 / 71–80 rather than the requested
     10 / 30 / 50 / 80 steps.
   - There is only one exact Level 80 merchant item, so there is no guaranteed
     Level 80 basic loadout for each class.

5. **The late field ladder skips requested tiers.**
   - Current progression field tiers are only **90 / 115 / 140**.
   - Challenge 100 still draws the 90 pool, challenge 120 still draws the 115
     pool, and challenge 150 still draws the 140 pool.
   - There are no dedicated 100, 120 or 150 field equipment tiers.

6. **Class coverage exists, but it is incidental rather than guaranteed.**
   - Most jobs can find some usable lower-level merchant gear at Level 80.
   - Coverage is not guaranteed for every applicable slot at each requested
     tier, especially for instruments, whips, books, Huuma and firearms.
   - Taekwon and Star Emperor have intentionally unarmed routes. Star Gladiator
     currently has no book route until Level 30.

7. **Set acquisition and merchant exclusion are incomplete.**
   - Seven of the eight imported RO sets are missing at least one obtainable
     piece.
   - Some boss-set pieces are still merchant stock because shop exclusion only
     checks the imported set file, not the progression and boss-set registries.
   - Some sets have mismatched piece levels, for example Spellscale combines a
     Level 90 weapon with a Level 48 garment.

8. **The final ordinary field does not reach Level 150.**
   - The highest ordinary map, Biolabs Crucible Ring, is Level 140–148.
   - The final dedicated boss map, Biolabs 3F, is Level 142–150.
   - A Level 150 drop pool therefore needs an explicit endgame map-tier rule;
     requiring `monsterLevel >= 150` would leave ordinary Crucible mobs unable
     to drop it.

## Proposed equipment structure

### 1. Explicit tiers and grades

Every active item receives explicit metadata instead of relying on RO defaults:

- `family`: sword, dagger, bow, rod, guard armor, arcane armor, etc.
- `tier`: 1, 10, 30, 50, 80, 100, 120, 140 or 150.
- `grade`: `standard`, `elite` or `set`.
- `sources`: one or more of `merchant`, `field`, `miniboss`, `mvp`, `boss` or
  `set`. Standard items at Level 80 or below can be both merchant and field gear.
- `slot`, `kind`, `classes`, `iconRoId`, `slots`, `equipLevel` and the existing
  flat stat fields.

The existing flat item format stays intact. This is metadata and curation, not a
new equipment engine.

### 2. RO-style per-item socket policy

Sockets are authored per item, with category limits rather than a universal
value:

| Category | Allowed sockets |
| --- | --- |
| Weapons | 0–4, varying by item |
| Armor / Shield / Garment | 0–1 unless a specific design calls for more |
| Headgear | 0–2 |
| Footwear | 0–2 |
| Accessories | 1–2 |

Rules for the new ladder:

- A weapon family may contain both high-socket and low-socket items.
- Lower-base-power items can carry more sockets; stronger items often carry
  fewer, matching the RO examples you gave.
- This is a design tendency, not a forced inverse formula—individual items can
  break the pattern when their overall budget is adjusted.
- Headgear and Footwear templates explicitly include two-socket options.
- Every Accessory has at least one socket, with two-socket rare/elite options.
- The generator rejects out-of-range values but does not reject legitimate
  variation inside a family.

Existing socket counts are preserved. There is no socket-normalization migration.

### 3. Content matrix

Use two variants per weapon family per tier:

- **Standard**: the balanced option; sold by the merchant at 10/30/50/80 and
  also dropped by field mobs at every tier.
- **Elite**: a field-only specialization; available at every tier, with a
  trade-off such as lower secondary stats, utility or affordability.

That gives 24 weapon families × 2 variants × 8 tiers = **384 weapon entries**.
The unarmed Taekwon/Star Emperor route remains unarmed; it receives the same
armor and accessory progression instead of a dummy weapon.

For non-weapon gear, reuse the game's existing role language:

- Physical / Strike
- Critical
- Ranged
- Arcane / Magic
- Guard / Tank
- Support

Normal field and merchant items use simplified role budgets. Existing set pieces
keep their current identities and bonuses. This creates variety without inventing
new set mechanics.

The first pass should reuse the existing 200 progression entries where possible.
The expected active progression catalog is roughly **500–700 generated items**
across all tiers, rather than hand-authoring hundreds of unrelated records.

### 4. Naming and sprites

- Names may be RO names or original Ragna Tactics names.
- Use a consistent tier title plus family/variant name, for example
  `Initiate Rune Edge`, `Champion Rune Edge`, `Ascendant Rune Edge`.
- Every item must resolve to an existing
  `/assets/equipment-icons/<roId>.png`.
- Prefer a different existing icon for each tier/variant when the family has
  enough genuine icons. Reuse the family icon when necessary; never recolor,
  generate or substitute art.
- The existing held-weapon attack overlays remain unchanged. This proposal uses
  RO item art for equipment icons; it does not pretend the game has per-item
  held-weapon animation sets.

## Merchant and field acquisition

### Merchant: Level 1 starter kit + 10 / 30 / 50 / 80

The merchant would sell only `standard`-grade items up to Level 80.

For every modeled job and every applicable slot, each merchant tier must provide
at least one legal option:

- Level 1: existing starter kit, preserved.
- Level 10: first-job beginner loadout.
- Level 30: upgraded first-job loadout.
- Level 50: second-job/transcendent-ready loadout.
- Level 80: full pre-endgame loadout.

Class-specific weapon families are generated from the existing job and preset
mapping in `progression-weapons.js`. Armor remains class-neutral where it is
class-neutral today, so one role lineup serves all jobs.

No set piece appears in merchant stock, regardless of its level.

### Field: 10 / 30 / 50 / 80 / 100 / 120 / 140 / 150

All eight tiers are obtainable from farming:

- Levels 10/30/50/80: field Standard and Elite upgrades alongside the merchant
  Standard items.
- Levels 100/120/140/150: field-only Standard and Elite equipment.

Representative map assignments using the current atlas:

| Drop tier | Current map candidates |
| --- | --- |
| 10 | Prontera Culvert 4F, Morroc Mesa |
| 30 | Byalan Abyss, Mjolnir Shaft, Ant Hell |
| 50 | Pyramid Royal Crypt, Geffen Necropolis, Sphinx Hypostyle |
| 80 | Clock Tower 3F Gearworks, Clock Tower Basement |
| 100 | Odin Shrine Approach, Nogg Road 1F, Audhumbla Glacial Steppe |
| 120 | Abyss Cavern 2F, Abyss Dragon Hoard, Rachel Sanctuary |
| 140 | Biolabs Arcane Sector, Vanguard Hall, Crucible Ring |
| 150 | Crucible Ring endgame pool + Biolabs 3F boss pool |

The Level 150 row is the important exception: Crucible would explicitly be an
endgame tier-150 drop map even though its recommended range ends at 148. This is
a map-tier rule, not a claim that its ordinary monsters are Level 150.

### Drop-roll design

Reuse the existing equipment roll positions instead of adding another random
roll to every kill:

- The existing regional equipment roll selects a **field Standard** item from
  the map's normalized tier pool.
- The existing progression roll selects an **Elite** item or an eligible set
  piece, with the current normal/elite/miniboss/boss rank structure.
- Field MVP first-clear and repeat guarantees remain intact.
- Slot selection happens before item selection, so weapons do not dominate the
  pool and headgear/shields/accessories appear at a controlled rate.
- Compatible-item filtering continues to use `canEquipGear`; duplicate preference
  remains, so the game favors unowned usable items.

This preserves live/offline parity and avoids changing unrelated seeded reward
draws more than necessary.

## Set rules and power ceilings

The 44 existing set IDs, memberships and save identities are preserved. Set
pieces are never deleted or renamed. However, **set bonuses are not frozen**:
weak imported sets must be strengthened when their current effect does not make
the complete set worth farming.

This distinction matters because the current bonuses are inconsistent. For
example, the imported Survivor's Rod sets grant only +5% MATK and the Rider
Insignia sets grant +10 Flee, while high-tier progression sets already grant
effects such as +30% critical damage or +14% ATK with +10 Crit. Keeping every
current number unchanged would leave some prestige sets weaker than ordinary
Elite gear.

### Set acquisition

- All set pieces are removed from merchant stock.
- Every active set must be completable from field/miniboss/MVP/boss sources.
- Missing imported pieces are wired into appropriate existing pools, for example:
  - Rider Insignia and the missing Black Leather Boots variant → Orc-era fields
    and MVPs.
  - Survivor's Rod / Cloak of Survival pieces → Geffen/Survivor-era fields and
    minibosses.
  - Tidal Shoes + Wool Scarf keeps its current ice/Abyss sources.
- Existing boss-set pieces keep their boss identity but are no longer sold by
  the merchant.

### Power budget

Create a build-time `powerBudget[tier][slot][role]` table anchored to the existing
set pieces. New normal gear is generated against that budget.

Recommended starting ratios for **base item power only**:

| Grade | Base budget relative to equivalent set-piece base stats |
| --- | ---: |
| Merchant Standard | 60–70% |
| Field Standard | 80–85% |
| Field Elite | 85–90% |
| Complete set | Full set-piece base stats + strengthened set effect |

The comparison deliberately excludes the set effect. It uses the game's actual
derived combat stats from the item's base values, not a raw `ATK + MATK + DEF`
sum. The 10–15% difference between Elite and set-piece **base stats** is only the
item-layer difference; it is not the intended total reward gap.

### Complete-set relevance target

A complete set should be meaningfully stronger than an equivalent same-tier
Elite loadout in its intended role. The target is **effective performance**, not
a raw sum of every stat:

| Set type | Target advantage over equivalent Elite loadout |
| --- | ---: |
| Three-piece role set | 20–30% |
| Two-piece boss or imported set | 15–20% |
| Two-piece accessory set | 10–15% |
| Niche or situational set | 10–15% in its niche; not necessarily general best-in-slot |

The bonus is applied through the existing supported set-effect fields. Examples
include physical sets gaining ATK/critical effects, caster sets gaining MATK or
magic-damage effects, tank sets gaining HP/DEF, and support sets gaining healing
or regeneration. If a current set misses its target, increase its existing
effect or add one role-appropriate effect; do not solve the problem by inflating
all of its base stats.

A simplified example shows why the set effect matters: if set pieces have a base
score of 100, equivalent Elite pieces have 90, and the complete set grants a 20%
role-relevant bonus, the set is roughly 115 versus 90 before secondary effects.
That is approximately a 28% effective advantage, not merely 10%.

Partial sets are allowed to be sidegrades or situational choices. The reward
peak occurs at completion. Auto Gear must compare the projected complete-set
loadout rather than judging each set piece only as an individual item, and the
UI should show the missing pieces plus the complete bonus before a player decides
whether to keep farming.

### Farming effort and bad-luck protection

A stronger bonus should be paired with a readable acquisition path:

- Every set piece shows its actual field/miniboss/MVP/boss source.
- The set tracker highlights missing pieces and whether they are currently
  obtainable in the selected field.
- Set pieces receive bad-luck protection, such as increased weight while a
  needed piece is missing or a deterministic exchange after repeated clears.
  Exact values are tuned during implementation, but the system must prevent
  long unlucky streaks from making the complete-set target irrelevant.
- Duplicates remain useful for other adventurers; they are not consumed silently.

Across tiers:

- Field gear's **base item power** may exceed a set that is **20 or more Base
  Levels lower**.
- Field gear's base item power may not exceed a set within 19 levels.
- The older set still keeps its set effect in this comparison.
- Example: Level 120 field gear may outclass the base pieces of a Level 90 set,
  but not a Level 115 set. Level 150 field gear may outclass the base pieces of a
  Level 115 set, but not a Level 140 set.

Existing mismatched-level sets should be normalized to one equip tier as a
separate balance pass, preserving their IDs and membership while allowing bonus
rebalancing. Recommended alignment is Orc-era → 80, Dark Lord-era → 90, and
Detardeurus-era → 115, but this should be reviewed with the socket/power numbers
before implementation.

## How this fits the current code

No combat rewrite is needed.

### Content/data changes

1. Add a single progression content source, preferably
   `src/progression-gear.json`, generated by a new
   `scripts/build_progression_gear.mjs`.
2. Keep compatibility exports for `PROGRESSION_WEAPONS`,
   `PROGRESSION_ARMOR_ITEMS` and `PROGRESSION_SETS` while moving their generated
   content into the new source of truth.
3. Treat `src/gear-catalog.json` as pinned RO art/legacy reference. Do not use its
   raw level/stat defaults to place new items into the merchant.
4. Generate `src/gear-shop.json` from the normalized merchant tiers.
5. Generate field drop tables from `MAPS` / `mapLevels` plus explicit endgame
   overrides.
6. Use one combined set-piece registry for merchant exclusion and acquisition
   checks instead of checking only `gear-sets.json`.
7. Rebalance weak set bonuses against the complete-set relevance targets while
   preserving set IDs, membership and save identity.

### Runtime changes

- `GEAR_ITEMS` gains explicit tier/grade/sources/family metadata.
- `GEAR_SHOP` is generated only from the 1/10/30/50/80 merchant tables.
- `progressionLootPool` moves from the current 85/110/135 thresholds to the
  explicit eight-tier drop tables.
- `awardProgressionLoot` keeps its existing call sites and deterministic draw
  helper, but selects from the new map-tier pools.
- `gear-buy` keeps the existing Level 80 guard.
- Auto Gear, comparison, resale and set displays consume the new metadata.
- Auto Gear values an active or realistically completable set as a loadout,
  not only as independent item upgrades.
- Set tracking exposes missing pieces, sources and bad-luck protection.

### Retiring catalog clutter safely

The 386 currently unobtainable records are not deleted. Each is either:

- assigned to a real merchant/field/set source, or
- marked `legacy` / inactive for new acquisition.

Legacy records remain readable for old saves and past discoveries, but do not
inflate the active Codex completion total.

## Execution and verification

Commands run from the repository root:

- `node scripts/build_progression_gear.mjs --check` — 1,000 generated items are
  current. A clean-output bootstrap regeneration produced byte-identical JSON.
- `python3 scripts/build_gear_catalog.py --check` — 524 catalog items are current.
- `npm run check` — syntax/import validation passed for 199 modules.
- `PATH="$PWD/.venv/bin:$PATH" npm run assets:verify` — all asset, catalog, set,
  roster, map and icon checks passed. Pillow is installed in the ignored `.venv`.
- `npm run build` — production `dist/` build passed.
- `npm run test:build` — the exported build booted with two Novices, local
  assets and no failed requests or runtime errors.
- `BASE=http://127.0.0.1:5173 npm run smoke` — app boot, skill art and merchant
  smoke checks passed against the running dev server.
- Targeted Node suites — 56/56 affected balance, loot, merchant, set, Auto Gear,
  handbook and forge tests passed; `progression-loot` separately passed 11/11,
  and the Thor Volcano regression subset passed 2/2.
- Playwright Chromium — the progression Gear, merchant QoL and Codex browser
  suites passed 7/7 across 390px and 1440px viewports.

- Full `npm test -- --test-reporter=spec` — 1,415/1,421 passed. The six
  failures are pre-existing card/simulation/wardrobe tests that were rerun on
  base commit `8a8d395` and failed there identically: socketed duplicate card
  scaling (two tests), Dunes card hunting, Sand Pact sharing (two tests), and
  expanded native wardrobe coverage. No new full-suite failures were introduced.

## Save migration

Existing item IDs, instance UIDs, quantities, refinement, affixes, cards and set
identity are preserved.

- Do not rename or regenerate existing item IDs.
- Do not reroll existing gear instances.
- Existing set IDs and `setPieceId` values stay unchanged.
- New items use new stable IDs.
- Old items keep working even if their source is retired.

Socket counts are not normalized. Existing items keep their current socket
counts and socketed cards exactly as they are. New items receive the intentional
per-item socket values defined in their content template.

## UI and Codex improvements

- Merchant groups become **Lv. 1 / 10 / 30 / 50 / 80**.
- Show `Merchant`, `Field`, `Elite` and `Set` badges.
- Show sources and recommended fields for field-only items.
- Keep the existing “Only gear my party can equip” filter.
- Gear bag filters gain tier, grade, sources and set filters.
- Codex equipment completion counts active obtainable items; legacy entries are
  shown separately.
- Item inspection continues to show real RO icons, stats, sockets and set lines.

## Validation and acceptance criteria

The implementation is complete only when all of these pass:

1. Every active item has an explicit tier, grade, slot, sources and valid icon.
2. Every item's socket count is inside its category range, and weapon families
   retain intentional per-item variation rather than a forced universal value.
3. `GEAR_SHOP` contains only Standard items at Levels 1/10/30/50/80.
4. No set piece from any registry appears in `GEAR_SHOP`.
5. Every modeled job has a legal basic option in every applicable slot at
   10/30/50/80. Unarmed routes are explicit exceptions, not missing data.
6. Every field tier has all equipment slots and all 24 weapon families.
7. Every active set is completable from farming and has visible source and
   missing-piece tracking.
8. Field Standard/Elite base stats respect the 80–90% set-piece base budget and
   the 20-level separation rule.
9. Every complete set meets its role-specific relevance target against an
   equivalent Elite loadout, or has a documented situational exception.
10. Set bad-luck protection is deterministic and testable.
11. Level 150 gear has a real Crucible/Biolabs 3F source.
12. Live and offline loot use the same deterministic tables and roll order.
13. Old saves round-trip with identical IDs, UIDs, cards, socket counts,
    refinement and set progress.
14. `npm run check`, `npm test`, `npm run assets:verify`, `npm run build` and the
    affected merchant/gear browser tests pass.

## Implementation order

1. **Data audit + generators**: explicit metadata, icon pins, per-item socket
   validation, active/legacy source audit.
2. **Save compatibility**: preserve existing IDs, instances, cards and socket
   counts while adding the new content tables.
3. **Merchant ladder**: Level 1/10/30/50/80 stock and class-coverage tests.
4. **Field ladder**: eight drop tiers, map assignments, Level 150 override and
   slot-weighted pools.
5. **Set integration**: unified merchant exclusion, missing-piece sources,
   bad-luck protection, set-aware Auto Gear and power-budget tests.
6. **UI/Codex/guides**: tier/grade/sources filters, set tracking and corrected
   completion data.
7. **Balance verification**: derived-stat comparisons across roles, tiers and
   complete sets against the relevance targets.

## Approval defaults

Unless changed, I would implement with:

- RO-style per-item sockets: Weapons 0–4, Headgear/Footwear 0–2, Accessories
  1–2, with intentional variation inside each family.
- Field drops at all eight requested tiers, including 10/30/50/80.
- Existing set IDs and memberships preserved; all set pieces are farm-only.
- Field base stats capped at 80–90% of equivalent set-piece base stats.
- Weak set bonuses strengthened so complete sets target 20–30% effective
  advantage for three-piece role sets, 15–20% for two-piece boss/imported sets,
  and 10–15% for accessory pairs over equivalent Elite loadouts.
- Set pieces have visible sources, missing-piece tracking and deterministic
  bad-luck protection.
- Existing socket counts and socketed cards preserved without normalization.
- Level 150 pool on Crucible ordinary/elite mobs and the Biolabs 3F boss.
- No new generated art; set bonuses may be rebalanced, but set IDs and
  memberships do not change.
