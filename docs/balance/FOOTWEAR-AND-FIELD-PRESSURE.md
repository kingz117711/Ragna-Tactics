# Footwear and ordinary combat: candidate evidence

This is a local candidate, not a live balance change. No XP, drop-rate, or
monster damage changes are included in this slice.

## What changed

- Lv. 90/115/140 role footwear has built-in walk speed. Farstrider has
  20%/32%/45%; other sets trade part of that speed for their existing role stats.
- Fleet rolls add 2–6%, 3–9%, or 5–14% on the same tiers, capped at +50%
  from footwear. The roll is separate from ASPD or a movement potion.
  It uses an independent draw when eligible progression footwear is awarded.
- Current clients must negotiate the protected save reader before generating
  the roll. Legacy Worker routes cannot read or write a Fleet checkpoint.
  The authoritative Solo MVP path preserves existing rolls but never
  creates one. Old-client settlement fails closed at the output marker if new
  data somehow appears in a legacy row.

## Three-minute paired field test

Run `RT_COMBAT_SECONDS=180 node scripts/bench-footwear-field.mjs`. Gear and
stats are identical except for Fleet on the same Farstrider footwear.
Each cell covers two deterministic seeds. The script times actual travel
to a named zone before starting ordinary combat; all participants instead
start at the same zone for the measured fighting. Builds are isolated
test fixtures, not accounts or a claim about exhaustive leveling pace.

| Field | Level | Crew | Travel before → after Fleet | 180s kills before → after | HP + SP potions before → after |
|---|---:|---:|---|---|---|
| Glast Heim | 99 | 1 | 28.8 → 27.6 s | 56–59 → 53–56 | 23–26 → 23 |
| Glast Heim | 99 | 5 | 28.8 → 27.6 s | 86–92 → 91–95 | 8–9 → 9–15 |
| Rachel Inner | 125 | 1 | 12.7 → 11.9 s | 34–35 → 34–37 | 11–13 → 10–13 |
| Rachel Inner | 125 | 5 | 12.7 → 11.9 s | 57–58 → 59–73 | 0–1 → 0–4 |
| Biolabs Vanguard | 150 | 1 | 17.7 → 17.1 s | 56–60 → 58–73 | 12–13 → 13–18 |
| Biolabs Vanguard | 150 | 5 | 17.7 → 17.1 s | 119–180 → 109–226 | 2–17 → 0–26 |

No adventurer fell. The lowest solo health was 47%; the best-supported groups
rarely dipped. Travel improved consistently, but kills and supply pressure
varied by seed and party. Do not translate the speed bonus into a blanket
expected farming increase or compensate by cutting rewards.

## Early and middle field baseline

Run `RT_COMBAT_PHASE=early RT_COMBAT_SECONDS=180 node scripts/bench-footwear-field.mjs`.
These six pairs use starter gear at Lv. 25 and 50, ordinary progression
weapons where eligible at Lv. 75, and no footwear rolls. The solo lead is
a Swordsman or Knight; the five-character roster includes a healer.

| Field | Level | Crew | 180s kills | HP + SP potions used | Lowest HP |
|---|---:|---:|---|---|---|
| Payon Sanctum | 25 | 1 | 52–54 | 10–13 | 74–77% |
| Payon Sanctum | 25 | 5 | 126–130 | 12–15 | 76–83% |
| Pyramid Crypt | 50 | 1 | 43–44 | 15–18 | 47–49% |
| Pyramid Crypt | 50 | 5 | 96–98 | 15 | 96–97% |
| Clock Belfry | 75 | 1 | 41–47 | 14–20 | 47% |
| Clock Belfry | 75 | 5 | 129 | 20–23 | 54–90% |

Nobody fell in these samples. Pyramid Crypt is a strong candidate for the
next controlled comparison: the Knight solo finished a first kill in 3.3
seconds, and the supported group barely lost health. This is not a reason
to raise all mob damage: the same map already pushed the solo build below
half strength. Compare the same parties with and without healing, and
measure time to kill, SP and consumable demand separately.

## Five-character healing sensitivity

Add `RT_COMPARE_HEALING=1` to compare each team against the identical
roster with healing actions unslotted; offensive actions stay available.
At Lv. 50, the weakest party member reached 96–97% HP with healing versus
83–85% without. Kills moved from 96–98 to 105–107 per three minutes, and
potion use went from 15 to 16–18. No one fell. The extra kills are relative
to this fixture, not evidence that dropping a healer improves every route.
At Lv. 75, party lows were 54–90% with healing and 47–82% without, which is
too much seed variation to justify changing the entire map tier. At Lv.
99–150, each paired seed produced identical kill and potion counts with
and without healing; some characters reached lower minimum HP without
healing, but no one fell. This is a field baseline, not an MVP test.

## Follow-through

1. Early and middle baselines are recorded above. Test controlled contact
   and multi-enemy packs to separate mob damage from
   pathing/target acquisition.
2. Match roles and item investment, including the extra dagger's progression
   drop hurdle; the refine-fee-only benchmark is not a full fair comparison.
3. Once time-to-kill and incoming pressure are judged, retest active and AFK
   EXP, material, and card routes separately. No automatic rate edits based
   only on this small movement test.

### Integrated skill/save checkpoint

Repeated both 180-second routes on the integrated candidate after the
all-class skill work. The 12 early runs reproduced the original kill
ranges and their lowest HP values, with no knockouts. Later matched
trips still took 28.8 → 27.6 seconds at Lv. 99, 12.7 → 11.9 at Lv. 125,
and 17.7 → 17.1 at Lv. 150. None of the 24 later runs had a knockout.
Late kills varied with seed and team composition; do not use movement
time savings as a direct multiplier for drop or EXP rates. No rewards
were changed in this verification.
