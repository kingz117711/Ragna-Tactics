# Active and offline field route baselines

Run `RT_COMPARE_ROUTES=1 RT_COMBAT_SECONDS=120 node scripts/bench-footwear-field.mjs`.
This is a local engine benchmark, not a change to drop rates or an hour-by-hour
progression simulation. Two deterministic seeds compare a solo lead and an
otherwise fixed five-role roster. Each route starts in its first reachable hunt
zone after measuring travel separately. The active and offline simulations start
from equivalent fixtures; the offline path calls the real settlement function.

Across 24 matched pairs, kills, potion use, Base EXP per character, material count,
card count, raw Zeny, equipment and ore match exactly. Below are two-seed means
for the same 120-second combat period. Each cell reads **EXP per character /
materials per group / raw Zeny per group**. Gear selling is not included.

| Level | Field | Solo | Five characters |
|---:|---|---|---|
| 50 | Pyramid Royal Crypt | 21,193 / 29.5 / 3,450 | 14,955 / 62 / 7,477 |
| 50 | Sphinx Hypostyle | 11,765 / 26.5 / 2,400 | 6,696 / 47.5 / 3,814 |
| 50 | Geffen Necropolis | 22,596 / 45 / 4,364 | 13,132 / 96 / 8,252 |
| 125 | Sanctuary Inner Chancel | 38,508 / 24 / 6,208 | 24,033 / 38 / 10,667 |
| 125 | Thanatos Lower Gallery | 71,711 / 34 / 9,328 | 66,883 / 80 / 24,275 |
| 125 | Somatology Intake 1F | 86,213 / 33 / 10,996 | 63,007 / 68 / 23,079 |

At Lv. 50, Geffen leads solo EXP and materials, Pyramid leads five-character
EXP. Sphinx averaged 3 potions solo and 2 across the group in two minutes. At Lv. 125,
Somatology leads solo EXP and Thanatos leads group EXP and materials.
Sanctuary averaged 6.5 potions solo and 0 for the group.
There is no single winner across all profiles. Don't flatten the rates
to make the numbers match. Two minutes and two seeds cannot rank rare
card/ore drops or verify the 168-hour leveling target.

Next measure longer paired windows with the actual chase monsters and
refine-material routes, then compare progression at representative level
buckets with refill time and gear sales recorded separately.

## Ten-minute refine-ore check

Run `RT_COMPARE_ROUTES=refine RT_COMBAT_SECONDS=600 node scripts/bench-footwear-field.mjs`.
The Lv. 108 fixtures use ordinary kills and real retreat/potion rules, not
merchant purchases or boss rewards. Results are totals per roster per
10 minutes. Both active and offline matched in all eight pairs.

| Route | Crew | Kills (two seeds) | Oridecon | Potions |
|---|---:|---:|---:|---:|
| Nogg 1F, Basalt Arch | 1 | 154–161 | 0 | 73–75 |
| Nogg 1F, Basalt Arch | 5 | 435–443 | 0 | 117–118 |
| Nogg 2F, Flame Vent | 1 | 133–136 | 4–5 | 69–73 |
| Nogg 2F, Flame Vent | 5 | 246–250 | 8–10 | 94–96 |

The modeled 3.5% rule is consistent with the observed 27 Oridecon across
765 2F kills (expected 26.8 if all kills qualify). This small sample is not
a new estimate of the configured probability. Keep 2F as the ore route
and 1F as a faster-kill alternative in these fixtures. Refill costs and
the specific ore needed at different refine ranks still matter.

## Chase-card opportunity check

Run `RT_COMPARE_ROUTES=cards RT_COMBAT_SECONDS=180 node scripts/bench-footwear-field.mjs`.
The engine counts actual normal and elite chase-monster defeats, not
total kills. Each sample reports the published odds multiplied by each
kind's opportunities. This is a modeling check, not a promise of drops;
an empty short run is normal. Illustrative five-character counts:

| Route | Card | Normal per 3 min | Elite per 3 min |
|---|---|---:|---:|
| Glast Heim, Chivalry Nave | Raydric | 42–44 | 4–8 |
| Glast Heim, Chivalry Nave | Abysmal Knight | 20–25 | 4–7 |
| Thor Volcano, Salamander Crucible | Salamander | 42–43 | 4–5 |
| Biolabs Arcane, Sniper Catwalk | Cecil | 35 | 5–9 |
| Biolabs Arcane, Sniper Catwalk | Kathryne | 29–35 | 4 |

Only elite and normal opportunities enter this calculation. These results
preserve the existing chase, build, general and boss rates. Extending the
route catalog and measuring refill-heavy progression sessions comes before
any rate adjustment.

## Refill measurement

The original field harness counted Blue Potions correctly but missed Red
Potions, which occupy a legacy field on the character. It now reads every
potion through the inventory accessor and checks away-report usage against
actual deductions. This was a benchmark reporting error, not a change
to the game or to the EXP, kills, and drops recorded above.

Run `RT_COMPARE_ROUTES=supplies RT_COMBAT_SECONDS=1800 node scripts/bench-footwear-field.mjs`
to test stocked crews without refilling. Each character starts with 100
Red and 100 Blue Potions; there are no other recovery potions. This measures
baseline Red/Blue depletion, not stronger supply variants or purchase time.

The Lv. 50 Geffen solo Knight exhausted all 100 Blue Potions in **16:32
and 17:13**. It used 80–84 Red Potions, survived and kept fighting for the
full 30 minutes (605–611 kills), with lowest HP at 45% and SP reaching zero.
Both matched away sessions ended with the same kills, EXP, drops and
individual potion-type deductions. The short trials were not evidence that
this build could farm at full skill capacity without refilling.

In the same Geffen fixture with five characters, the first character to
run out of Blue Potions did so at 21:15–22:06 across the two active
simulations. The group consumed 267–312 Blue Potions and no Red Potions.
It logged 1,499–1,741 kills, with lowest HP at 82–88% and no knockdowns.
This records the first member to run out, not the whole party.

The Lv. 125 Thanatos Lower Gallery solo Rune Knight depleted Blue at
12:59–13:04 and Red at 17:21–17:47. Both seeds had two knockdowns in
30 minutes. The matched away runs agreed on 286–295 kills and the
full use of both 100-count stacks. This route is not an unattended solo
default for that gear and skill setup. No drop odds were changed.

For a like-for-like comparison at the same carry count, add
`RT_SUPPLY_KIT=strong` to equip White and Concentrated SP Potions instead.
A fresh full standard kit from the merchant would cost 12,000 Zeny per
character; the stronger pair would cost 51,000. Compare the actual cost of
consumed supplies and raw income before recommending the stronger pair.

The stronger kit kept the Lv. 50 solo Knight at or above 28% SP in both
Geffen seeds and raised 30-minute kills from 605–611 to 686–708. It
did not empty either stack. The gain was not free: raw Zeny less the
merchant value of consumed recovery supplies fell from 43,951–45,524
to 31,136–37,752, excluding loot sales. The two matching offline replays
confirm the early solo tally. For that build, the stronger kit is an
EXP/uptime option, not a direct Zeny upgrade.

With five characters in Thanatos Lower Gallery, the first Blue stack
emptied in 17:24–18:27, but neither seed had a knockdown. The team used
280–289 Blue Potions, no Reds, and finished 1,170–1,175 kills per
30 minutes. This supports treating Lower Gallery as a party route with
significant SP demand. All eight standard-kit 30-minute pairs and all
32 short/refine pairs matched between active play and away settlement,
including each potion type, EXP, drops and raw Zeny.

In the five-character Geffen trials the stronger kit also avoided all
stockouts, but kills rose by only 38–70 and Base EXP did not improve for
every party member. Raw Zeny after valuing actual potion use at merchant
price fell by 6,734–9,548 across the two paired seeds. Select stronger
supplies for sustained casting, not as the everyday Zeny farming default.

For the solo Lv. 125 Rune Knight in Lower Gallery, the stronger kit
was worth its cost in both active trials. No knockdowns (versus two per
standard trial), Concentrated SP lasted about 28 minutes, and kills
rose from 286–295 to 481–488. After valuing consumed potions at shop
prices and excluding gear sales, raw Zeny rose from 66,484–72,810 to
108,351–116,910. This is a case for stronger supplies on a demanding
route, not for changing the world-wide loot rate or making every
leveling route equally hard.

The five-character Lower Gallery teams saw no stockouts with the
stronger kit, but neither kit had a knockdown. Kills changed by only
−6 and +9, while after-potion Zeny fell by 21,712–23,897. The extra
supply spend paid off for the tested solo build, not the supported group.
All eight stronger-kit pairs matched, bringing the full benchmark to
48 paired active and away checks with no mismatch.

### Next leveling benchmark

Use the same active/away parity check across representative level bands,
then compare route switches at the point where the next band unlocks.
Report progress per character, not party-wide EXP divided by the roster.
Separate travel, the confirmed two-second retreat, resuming the hunt, and
time spent out of supplies from in-combat time. Account for the purchase
price of consumed potions separately from inventory sales. A model based
on these measurements must still label untested stretches; the 168-hour
target is not verified by the route comparisons above.
