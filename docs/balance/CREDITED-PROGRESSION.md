# Base progression: the 168 credited-hour target

Measured after the #84 combat scale and #85 drop review. Keep Lv. 1–79
exactly as it was. Gradually reduce **required Base EXP** at Lv. 80–99,
reaching **23.6% less** per level from Lv. 99 onwards. Per-kill EXP, Job EXP,
party sharing, contributor limits, drop probabilities and the four-hour
offline cap do not change.

A previous save keeps its level, Job EXP, inventory, and its fraction of the
way to its next Base level. The adjustment is applied once. Capped characters'
stored Base EXP is not rewritten.

## Evidence and reproduction

A trained Knight/Priest-line duo at nine starting-level anchors, both
characters in range and level-matched, with two seeds per map. Each run begins
from the same seed and field setup and goes for ten minutes of real simulator
time. The offline arm runs through the actual settlement path. The table
reports per-character credits, extrapolated to hourly units, not a monitored
full playthrough.

| Starting level | Reference map | Base XP/hour per character |
| ---: | --- | ---: |
| 4 | South Prontera | 13,016 |
| 10 | Culvert 2F | 62,879 |
| 23 | Payon Sanctum | 108,326 |
| 42 | Pyramid 3F | 294,446 |
| 61 | Orc Village | 732,222 |
| 76 | Clock Belfry | 899,390 |
| 95 | Juno Field | 1,339,011 |
| 120 | Abyss Lake | 1,702,724 |
| 145 | Biolabs Crucible | 2,262,834 |

All 36 short samples completed without a KO. Both modes agreed on these
ordinary farms; there are no offline MVP gains in the route. One separate
four-hour Biolabs Crucible settlement ended at **2.295M Base XP per
character per hour** (about 1.4% above its short-sample estimate), with both
characters surviving. That is a check of the late offline assumption, not
proof of four-hour survival in every map.

Projection: give active and offline farming equal credited time (e.g.
four hours each), interpolate the measured hourly rates between anchor
levels on a log scale, and sum each level's required XP divided by the
local rate. The old curve projects **208.0 hours** and the new curve
**168.1 hours** on this route. This is a model, not a promise for every
build, route, party or amount of downtime. It excludes manual boss runs,
quest injections, side trips, losses, and equipment-search time.
Pyramid 1F's low-reward roster remains a separate issue; 3F is the
level-appropriate route used here. Faster builds can still level faster.

Copy `tools/balance-research/credited-progression.mjs` to a checkout of #85.
Run the two measurement commands from that checkout, leaving the old
thresholds in place. Then run the projection command from **this** checkout,
passing the JSONL file written by the first command:

```sh
# #85 checkout
SECONDS_TOTAL=600 SEEDS=41,5095 node tools/balance-research/credited-progression.mjs > /tmp/ragna-reference-rates.jsonl
OFFLINE_ONLY=1 SECONDS_TOTAL=14400 SEEDS=41 MAPS=biolabs-crucible node tools/balance-research/credited-progression.mjs

# This checkout
SECONDS_TOTAL=600 node tools/balance-research/project-credited-hours.mjs /tmp/ragna-reference-rates.jsonl
```

This is a draft, not a production release.

## Origin-guided candidate: legal training and real restocking

For the current candidate, use the optional guided probe from the repo root.
It calls the real promotion and guide commands at each stage, requires the
whole skill budget to be spent legally in its fixtures, and measures the
two members separately. The Base level, Job level and gear tier at each
anchor are still seeded, not earned across a continuous campaign.

```sh
GUIDED=1 SECONDS_TOTAL=120 SEEDS=41,5095 node tools/balance-research/credited-progression.mjs > /tmp/ragna-candidate-anchors.jsonl
node tools/balance-research/project-credited-hours.mjs /tmp/ragna-candidate-anchors.jsonl
GUIDED=1 REFILL=1 SECONDS_TOTAL=1200 SEEDS=41,5095 MATCHED_LEVEL=50 MAPS=geffen-dungeon,pyramid-crypt node tools/balance-research/credited-progression.mjs
node --test tools/balance-research/project-credited-hours.test.mjs
```

The 18 two-minute anchor pairs matched for active/away kills, individual
Base EXP and per-type potion deductions. Interpolating the two tested
seeds separately gives roughly **180–194 hours** for both members with
the stated gear and route; no two-minute sample ran long enough to
exercise a refill. That does **not** verify the 168-hour goal or justify a
world-wide EXP change. This is not directly comparable to the older
168.1-hour model because the gear, skills and measured windows differ.

In the two 20-minute Lv. 50 Geffen samples with a single allowed recall
per character, the first empty Blue stack triggered a successful
two-second recall, a priced restock and resume. Active runs finished at
544 kills each, versus 481–482 when away without a refill. The slower
member received about 150–154k Base EXP active versus 141–143k away.
That difference is a result of the tested policy, not an active-mode EXP
bonus. In a deliberate three-potion smoke test both characters could buy
and resume separately, for four character-seconds recalling in total.

The Pyramid Crypt comparison also resumed successfully in both seeds:
364–377 kills with a refill versus 319–350 without, and 178–196k versus
155–188k Base EXP for the slower member. Each of the four active runs
started with 100 of each potion per character and paid 10,000 Zeny
for one 100-Blue restock. The purchase and the shop value of the
potions actually used are tracked separately; leftover potions are not
charged as consumption.

The bot in the probe responds immediately on stockout and pays the
existing merchant quote. It does not model time spent using the UI or
acquiring initial stock and equipment. Recorded recall time is in-engine
character-seconds, not cumulative real-player downtime; the actual
resumed return travel and fighting play out inside the timed active run.
Before choosing a leveling-curve change, run longer realistic-kit
windows at all nine anchors, compare alternative routes by level, and
include a slower restock response and acquisition time.

### Follow-up: 25-minute anchors

The same nine legal build anchors completed at 25 minutes for two
seeds, with one possible active recall per character and no away refill.
Seven of the nine anchors needed at least one refill in both seeds,
and all 18 modeled recalls and their priced restocks completed without
a refusal. The Lv. 4 and 10 anchors did not run out. In-engine recall
was 2–4 total character-seconds in the windows that needed it.

| Share of time played actively | Interpolated hours for both members |
|---:|---:|
| 0% | 185.1–186.2 |
| 50% | 180.4 in both seeds |
| 100% | 175.1–176.0 |

Reproduce with `GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 SEEDS=41,5095`
on the guided probe, then pass that JSONL to the projector. These are
estimates for the selected route and fixtures, not an end-to-end clock
or a 168-hour verification. The longer test narrows the comparison and
shows that a flat increase is premature; test alternatives in the slow
level bands and capture actual gear-acquisition and travel decisions.

### Follow-up: put restock delays and late route choices into the model

The nine-anchor half-active model puts about 95 of 180 hours at
Lv. 120–149. Compare ordinary maps at the same starting level and
with the same two legal builds, gear, seed, time and policy; do not
compare maps by their highest monster level alone. The Lv. 145
Biolabs 3F expedition is not an ordinary EXP alternative: the test
duo earned no EXP and both fell in both active runs. Exclude it
from a repeatable field-leveling projection.

The active probe now accepts a modeled response delay after running dry
and a separate time spent shopping after the return cast. Neither
changes the two-second cast in the game. With a 30-second response and
15 seconds shopping, the tested Lv. 120 Abyss Cavern and Lv. 145
Crucible duos still bought and resumed in all four runs. Active EXP
per hour fell 1.4–2.7% at Abyss and 1.2–6.8% at Crucible; the
unattended controls reproduced exactly. The four affected characters
were out of field 17 seconds each including the cast, not 47;
during the initial reaction delay they were still fighting, but
without the depleted potion. Values are modeled, not observed
human UI latencies. A deliberate three-potion Geffen run also
passed the quote and resume path under these delays.

```sh
GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 MATCHED_LEVEL=120 MAPS=abyss-lake,abyss-sanctum,rachel-inner node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 MATCHED_LEVEL=132 MAPS=thanatos-choir,biolabs-2f,biolabs-arcane node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 MATCHED_LEVEL=142 MAPS=biolabs-vanguard,biolabs-crucible node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 MATCHED_LEVEL=145 MAPS=biolabs-crucible,biolabs-3f node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=1500 MATCHED_LEVEL=120 MAPS=abyss-lake node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=1500 MATCHED_LEVEL=145 MAPS=biolabs-crucible node tools/balance-research/credited-progression.mjs
```

The projector can include additional unique measured levels, but
rejects mixed restocking delays or two competing maps at the same
level; choose a route based on the matched results first. The probe's
potion quantities and equivalent value are **net carried stock changes
after restocks and field pickups**, not a gross drink count. The Blue
stockout timestamps and actual purchase receipts are independent
of this net count.

At Lv. 120, switching from Abyss Cavern 2F to Abyss Dragon Hoard 3F
raised half-active modeled EXP from 1.42–1.47M/h to 2.08–2.10M/h in
the first two seeds, with no active knockouts. Inserting Thanatos
Angelic Spire at Lv. 132 used measured rates of 2.38–2.57M/h rather
than interpolating straight between the Lv. 120 and 145 anchors.
Replacing only the Lv. 120 anchor lowered the estimated half-active
total from 180.4h to 160.1–161.5h. Replacing that anchor **and** adding
the Lv. 132 anchor lowered it to 155.4–156.4h. This is a route-selection
effect, not a balance change or an observed time-to-cap. When using
the projector, keep the original nine runs plus the selected newer
anchors, remove the superseded Lv. 120 Cavern entry, and do not
substitute winners separately by seed or play mode.

The extra headroom versus 168 hours can be used up by actual gear
acquisition, moving between maps, stocking decisions and extended
away windows. Do not lower or raise EXP globally from these seeded
25-minute windows. Test the faster routes against fresh seeds, longer
play windows and earned-gear availability before setting a pace.

Across the matched ordinary fields, the selected routes were not
merely ahead of the older anchor. At Lv. 120 the two-seed half-active
rates (million Base EXP/hour) were Dragon Hoard 2.08–2.10, Cavern
1.42–1.47, Sanctuary Inner Chancel 0.72–0.81; at Lv. 132 they were
Angelic Spire 2.38–2.57, Arcane Sector 1.93–2.02, Specimen Wing
1.03–1.12. At Lv. 142, Crucible Ring was 2.01–2.14 vs Vanguard
Hall 1.62–1.66. This comparison only measures Base EXP; it does
not make any of the other routes worse for their specific drops.

At Lv. 132, the 30/15-second wait left Angelic Spire at 2.36–2.53M/h
half-active, with both restocks and no active knockouts. Use
`WEAPON_TIER_BEHIND=1` only for matched Lv. 90+ sensitivity checks:
it holds the Knight weapon one tier behind without changing the
Priest, refine, or skill allocation. It tests the consequence of a
delayed gear upgrade, not the time required to loot the upgrade.

The guided benchmark now validates every piece with the actual
equipment rules. The earlier Lv. 42 fixture named a nonexistent
generic spear; it was effectively missing a weapon, which biases
the early section but does not change any matched Lv. 120+ result.
The revised Lv. 42 fixture wears a legal sword until its next
spear is available. All other original anchors pass the legality
check unchanged.

The two fresh Lv. 120 seeds (113 and 871), both with the modeled
30/15-second waits, still favored Dragon Hoard: 2.09M/h in both
over Cavern's 1.38–1.44M/h. With the lower Lv. 90 spear instead
of Lv. 115, the separate 20-minute matched exercise still
favored Dragon Hoard: 2.05–2.07M/h versus 1.36–1.38M/h. Neither
of these comparisons required a flat EXP adjustment or had an
active knockout. The lagged weapon run is not pooled into the
campaign projection.

Reprojecting with the legal Lv. 42 sword fixture on both sides and
the added Lv. 142 Crucible anchor on the selected route, the
half-active estimate is **180.0–180.2h old route vs 156.4–157.1h
selected route**. At 100% away the selected route models
161.0–161.8h; at 100% active it models 151.5–153.4h. These are
still route-sample estimates with one refill per character in a
window, not a completed campaign. Next test a longer uninterrupted
selected-route session with earned gear rather than injection,
and price the acquisition of the Lv. 115/140 spear when it
doesn't drop early. An earlier merchant alternative to the
Lv. 55 spear is available (Gungnir, 8,655 Zeny on this source);
test it as a separate Lv. 42 sensitivity, not a guaranteed item.

Gear access is a separate clock. In the empty eligible pool for
this particular Rune Knight/Arch Bishop roster, each Lv. 115/140
tier has 54 pieces, 37 wearable by someone in the roster. A first
ordinary defeat with the matching tier has a 0.1% chance to roll
the pool, so its initial chance for the exact spear is about
0.0027% (one in 37,000 such defeats). A 5% elite pool roll is
about 0.135% for the exact spear (one in 740 elite defeats);
guaranteed first clear means a pool roll, not a guaranteed spear.
Ownership narrows the preferred pool, so those initial odds
are not actual time-to-acquire estimates. Prioritize a matched
earned-gear, ordinary-plus-elite route over assuming the exact
piece appears at the listed equip level.

The Lv. 42 merchant sensitivity confirmed the actual purchase
rejects 8,654 Zeny and succeeds for 8,655 Zeny. In the 25-minute
Pyramid exercise the seeded Gungnir loadout raised half-active
Base EXP from 291–304k/h to 364–367k/h (+21–25%), with no active
knockouts. That clock excludes earning the 8,655 Zeny; keep the
legal sword as the conservative baseline until the spend is
supported by a continuous campaign. Reproduce with
`EARLY_SPEAR=1 GUIDED=1 REFILL=1 SECONDS_TOTAL=1500 MATCHED_LEVEL=42 MAPS=pyramid-dungeon`.

### Longer earned-weapon diagnostic

For this test the Lv. 120 and Lv. 145 builds start one spear tier
behind. No target spear, cash from its sale, higher-tier armor,
or synthetic drop is injected into either run. Existing skills,
starting gear stock and starting Zeny are still snapshots, so this
tests **earning the next weapon during play**, not all of Lv. 1–150.
The active character only equips a newly acquired exact weapon
on an ordinary already-planned restock visit; the unattended
character can find it but will not equip it while away. This is
not a new behavior or recommendation enabled in the game.

```sh
GUIDED=1 REFILL=1 MAX_REFILLS=4 EARNED_WEAPON=1 WEAPON_TIER_BEHIND=1 REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=3600 MATCHED_LEVEL=120 MAPS=abyss-sanctum node tools/balance-research/credited-progression.mjs
GUIDED=1 REFILL=1 MAX_REFILLS=4 EARNED_WEAPON=1 WEAPON_TIER_BEHIND=1 REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=3600 MATCHED_LEVEL=145 MAPS=biolabs-crucible node tools/balance-research/credited-progression.mjs
```

The gameplay regression test uses an explicit bag fixture to
prove that the precise item can be equipped while paused at
camp, returning the previous weapon to the bag once and
preserving the same hunt on resume. That fixture is **not**
a natural-drop run. A deliberately small potion load also
completed three paid restocks without error. The projection
rejects the lower-weapon scenario and comparisons that mix
restock limits. No product setting or rates were changed.

In the first 20-minute tracked Dragon Hoard window, the active
duo cleared 409 regular monsters and 55 elites, no miniboss.
Both the active and unattended runs earned six progression
pieces, but neither found the exact weapon. The active rank
count matches the 464 paid defeats; no offline rank split is
inferred from final mob state.

The eight one-hour earned-weapon windows completed. Dragon Hoard
at Lv. 120 yielded 6–11 progression pieces active and 9–10 away.
The exact spear appeared at 25:21 in one active seed and was
equipped naturally on the next supply trip at 30:07; the other
three windows did not find it. At Lv. 145, Crucible yielded 10–14
pieces active and 7 in each away seed. The exact spear appeared
at 59:32 in one active seed, too late for another supply trip;
the other three windows did not find it. Worn starting gear
returned to the bag is excluded from totals. Four active
windows had no knockouts or refused restocks; the away party
finished alive in each window.

In the matched seed-41 comparisons, the slower member at Lv. 120
earned 2.01M active and 1.86M away with delayed/self-found gear,
versus 2.12M and 1.93M with the target spear already in hand.
At Lv. 145 the values were 2.03M and 1.96M versus 1.99M and
1.97M, respectively. One seed can vary as combat timing shifts;
this is evidence against treating exact-tier loot as a prerequisite
for either route, not proof that a weaker spear is better.
This pair can continue farming while waiting for the exact drop.
The fixed-route hour projection still does not include a whole
campaign, earned starting gear or practiced human input.

An optional miniboss-only control uses the actual whole-map
Auto Battle filter: add `BENCH_HUNT=miniboss SEEDS=41` to either
command and use `SECONDS_TOTAL=600`. Both the active and away
party cleared Storm Knight twice at Dragon Hoard and Naght
Sieger twice at Crucible; no one fell, and none of the four
tiny windows had a gear award. The miniboss-only mode waited
between respawns and earned far less EXP than regular farming;
do not use it as the leveling default. The useful next gear-route
comparison is a mixed short miniboss diversion with regular
farming between respawns, not an increase to the global drop rate.

### Mixed route miniboss diversion

`BENCH_HUNT=mixed` is an active-play diagnostic policy, not an
Auto Battle option added to the game. With the duo deployed and
each adventurer above 60% HP, it puts the existing whole-map
species filter on the map's miniboss; once defeated it returns
to the original ordinary farming setting. It makes at most one
attempt per spawn and returns to ordinary farming after 75
seconds or a party interruption. The 75 seconds caps how long
the hypothetical player spends on a detour; it is not a boss
timer. The unattended branch ignores this policy. The matched
ordinary control keeps the default target selection. Both tests
start one weapon tier behind and use the same starting stock,
restock limits, timing and seeds.

```sh
ACTIVE_ONLY=1 GUIDED=1 REFILL=1 MAX_REFILLS=4 EARNED_WEAPON=1 WEAPON_TIER_BEHIND=1 BENCH_HUNT=mixed REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=1800 MATCHED_LEVEL=120 MAPS=abyss-sanctum node tools/balance-research/credited-progression.mjs
```

Repeat with `BENCH_HUNT=` for the regular control, or
`MATCHED_LEVEL=145 MAPS=biolabs-crucible` for the second route.
This diagnoses the cost of diverting and taking actual kills,
not the full time needed to find the exact spear.

In four matched 30-minute seeds/map pairs, ordinary farming
alone did not naturally kill either miniboss. The mixed run
killed six in every window, with no knockout and no refused
restock. The effect was map-specific:

| Lv. and route | EXP effect of mixed route | Total time focused | Progression pieces, regular → mixed |
| --- | --- | --- | --- |
| 120 Dragon Hoard | −0.4% to −5.1% | 76–77 seconds | 9 → 5, 2 → 13 |
| 145 Crucible | −39.0% to −39.6% | 145–146 seconds | 3 → 3, 5 → 7 |

The exact spear dropped once per policy at Dragon Hoard
(different seeds); at Crucible it dropped once in the mixed
windows and not in either ordinary control. These few drops
are RNG observations, not evidence for a drop-rate change.
On these builds, Dragon Hoard was a plausible mixed run;
Crucible was a gear detour with a large measured EXP cost,
not an everyday leveling default. Neither result suggests
overriding the player's target selection. A capped single
detour at Crucible will help separate route disruption from
the cost of chasing the miniboss every respawn.

One Crucible detour did **not** solve the leveling cost. Both
seeds chased for about 55 seconds and moved roughly 160 tiles
from the entry spot. Over 30 minutes the Rune Knight received
1.11–1.16M EXP (up from 1.04–1.05M without the detour), but the
Arch Bishop received only 0.54–0.56M (down 47–48%). Four and
six progression pieces still dropped, but not the spear. The
party's lower total is not primarily the direct time spent
targeting the miniboss; the two adventurers' EXP diverged after
the change in their route. Reproduce the one-attempt comparison
with `MIXED_MAX_DIVERTS=1`. This is a local result, not yet a
claim about the main cause or every party.

A 15-minute instrumented control (before the first restock)
measured both characters within the 18-tile sharing range the
entire time in both policies. Crucible's single detour had
191 defeats versus 282, and **both** received 364k versus
517k. Time loss is already present before returning to camp;
the unequal XP later in the 30-minute case is a separate
effect. The single-detour sample's first restock finished at
18:15, so longer telemetry must cover the re-entry before
attributing the difference to party separation.

At 20 minutes that same seed confirmed the split after restock:
the Knight returned at 18:15, and the pair was outside the
18-tile sharing range for the remaining 104.7 seconds while
both were deployed. Credited EXP was 541k for the Knight and
471k for the Arch Bishop. The cast/restock itself succeeded
with no refusals. The next actionable check is a player-level
regroup using the existing field controls on resume, against
this same seed and one fresh seed. Do not extend XP sharing
range, teleport the partner, or turn this probe policy into a
product feature based on this check.

### Regroup after Crucible restock

In two matched 30-minute single-detour cases (seed 41 and fresh
seed 113), the Knight returned 178–191 tiles from the Arch Bishop.
The experiment used only regular field controls: issue Move to
both at the return point if they are still out of share range,
then Resume once within eight tiles. No party member teleported
and the game kept the ordinary XP share rule. The 90-second cutoff
was for the experiment only; both regrouped within 61–73 seconds.

| Seed | Co-deployed outside sharing range, no regroup → regroup | EXP of slower member, no regroup → regroup |
| --- | --- | --- |
| 41 | 705s → 58s | 543k → 834k (+54%) |
| 113 | 767s → 70s | 500k → 829k (+66%) |

No knockout or refused action in either arm. The Knight earned
less while waiting and the duo killed fewer total monsters, but
more of those kills credited both members. Ordinary farming
without the detour is still the better leveling default for
the comparable seed. This checks an existing player workaround,
not an automatic regroup feature or an EXP adjustment. Next
compare a nearer meeting point or reusing a visible hunt marker
so regrouping doesn't make the support walk all the way back to
entry; keep the player in control.

```sh
ACTIVE_ONLY=1 GUIDED=1 REFILL=1 MAX_REFILLS=4 EARNED_WEAPON=1 WEAPON_TIER_BEHIND=1 BENCH_HUNT=mixed BENCH_REGROUP=1 MIXED_MAX_DIVERTS=1 REFILL_REACT_SECONDS=30 REFILL_SHOP_SECONDS=15 SECONDS_TOTAL=1800 SEEDS=41,113 MATCHED_LEVEL=145 MAPS=biolabs-crucible node tools/balance-research/credited-progression.mjs
```

Use `BENCH_REGROUP=0` for the comparison.

A midpoint rendezvous reduced separation, but did not reliably
improve leveling. Using the same two Crucible seeds and regular
Move/Resume controls, `BENCH_REGROUP=midpoint` chose traversable
floor near the midpoint between the two deployed adventurers.
They regrouped in 43 and 51 seconds instead of 61 and 73. The
slower member earned 643k and 868k EXP, versus 834k and 829k
when meeting at the entrance. Both finished alive with no
refused action. A faster meeting is not a substitute for a
productive return route. Keep the entrance as the reproducible
fallback; the next comparison is an explicit, reachable
farming marker with good nearby packs instead of an arbitrary midpoint.

The authored central Crucible roam point (4.114, 5.76) performed
better in both matched seeds. With `BENCH_REGROUP=marker`, the
duo regrouped in 37 and 48 seconds, about 24 seconds faster than
meeting at the entry. Slower-member EXP held at 834k and 843k
versus 834k and 829k at the entry, with zero knockouts or
refusals. Compared with staying split, the gain remained 54–69%.
It is a promising manual meetup for this field, not evidence for
automatically moving or teleporting the party or changing XP
rates. Verify the visible path and marker in the browser before
adding it to any player guide.

## Integrated class paths and live-size travel packs

`GUIDED=1 TRAVEL_PACK=1` now benchmarks the same caps and priced refill
commands as the travel-enabled game. The legacy option stays at 100.
The output includes initial and remaining stock, not just net use.

On the integrated candidate, the Lv. 50 Knight/Priest duo with a
compatible Gungnir and 500 Red/Blue Potions per character completed
both 10-minute routes without a knockout or needing a refill. Active
and offline kills, per-character EXP, and net potion deductions matched
exactly: Geffen 298 kills / 84,824 EXP each / 93 Blue Potions used across
the duo; Pyramid Crypt 208 / 99,049 / 79. Neither used Red Potions.
On this seed Geffen had more kills while Pyramid earned more EXP.
This is a short measurement of two routes, not proof of the 168-hour
campaign target, four-hour potion endurance, or a reason to change loot.

```sh
GUIDED=1 EARLY_SPEAR=1 TRAVEL_PACK=1 STOCK_COUNT=500 REFILL=1 \
  SECONDS_TOTAL=600 MATCHED_LEVEL=50 MAPS=geffen-dungeon,pyramid-crypt \
  SEEDS=41 node tools/balance-research/credited-progression.mjs
```

A 20-minute Geffen follow-up compared 100 and 500 of each potion per
character on the same seed and gear, with no refills. In the 100 pack
the first Blue stack emptied at 12:13. The duo got 547 kills and 157,318
Base EXP per character. The 500 pack stayed stocked and got 610 kills
and 176,118 EXP each (about 12% more EXP). Neither setup had a knockout.
Active and offline again matched the exact EXP, kills and potion use
within each pack size. This does not establish the same gain on other
builds or that 500 lasts a full offline window.

```sh
for stock in 100 500; do
  GUIDED=1 EARLY_SPEAR=1 TRAVEL_PACK=1 STOCK_COUNT=$stock \
    SECONDS_TOTAL=1200 MATCHED_LEVEL=50 MAPS=geffen-dungeon SEEDS=41 \
    node tools/balance-research/credited-progression.mjs
done
```

### Dec 8 field progression checkpoint

The current #197-derived build was rerun at all nine guided anchors using
500 carried red/blue potions per character, the live promotion and guide
commands, and a one-refill policy (10-second reaction and 3-second shop
delay). Two seeds at five minutes per mode produced 18 matching active
and offline pairs, with zero recorded knockouts. The projection for both
members reaching cap was **174.4–175.4 credited hours** in these short
samples, about 4% above the 168-hour target. No refills triggered in the
five-minute windows, so this does not establish parity over full offline
sessions or the value of refilling. Do not retune the whole curve from
this alone. Check viable late alternatives, actual refill cadence and
gear-acquisition delays before proposing a target correction.

Reproduce with `GUIDED=1 TRAVEL_PACK=1 STOCK_COUNT=500 REFILL=1 REFILL_REACT_SECONDS=10 REFILL_SHOP_SECONDS=3 SECONDS_TOTAL=300 SEEDS=41,5095 node tools/balance-research/credited-progression.mjs`
and pass the resulting JSONL to `project-credited-hours.mjs`.

Matched Lv. 120 alternate-route check, same duo, carry and two seeds:
Abyss Lake earned **1.52–1.53M EXP per character per hour** by projection.
Thanatos Gallery earned **1.45–1.51M**; Rachel Inner **0.68–0.69M**.
All twelve active/offline windows matched their paired rates, with no
knockouts and no refills. Keep Abyss Lake as the EXP reference at this
level; do not use these numbers to flatten rewards across maps.

### Longer refill and offline follow-through (Dec 8)

Seeded legal Knight/Priest-line duos, 45 minutes, two seeds per map and
mode. Both characters started with 100 Red/Blue each. Active builds used
real Return & Restock, bought 100 Blue at 10,000 Zeny per transaction
when empty, and returned to their hunt, with 10 seconds to react and
3 seconds to shop. Offline had no refills. Zero knockouts and zero
refill refusals in these eight runs.

| Map | Active EXP/hour per character | Offline EXP/hour per character | Active blue refill trips |
|---|---:|---:|---:|
| Abyss Lake, Lv. 120 | 1.479–1.508M | 1.330–1.356M | 3 |
| Biolabs Crucible, Lv. 145 | 2.100–2.127M | 1.997–2.035M | 2 |

A separate full four-hour Lv. 145 Crucible settlement used the current
500-per-type carry, starting 1,000 Blue across the duo. It ended at
**4,444 kills, 8.094M credited Base EXP per character**, with neither
character down and 500 Blue unused. These are particular route/build
fixtures, not a full leveling campaign. Leave the EXP curve unchanged:
the five-minute 174–175-hour estimate is within the original 164–176
playstyle range, and the 45-minute trials show why restocking behavior
should be modeled rather than offset with a blanket EXP change.

With the same Lv. 120 duo, seed 41 and 45-minute restock policy,
Rachel Sanctuary Cloister earned 1.262M active and 1.128M offline EXP
per character per hour. Abyss Lake earned 1.508M active and 1.356M
offline, about 19–20% more relative to Cloister, while both active routes
made three Blue refills and had no knockouts. Cloister had more kills,
so kill speed alone was not a good choice of EXP route. This one
seed supports keeping Abyss Lake as an EXP reference, not nerfing either map.
