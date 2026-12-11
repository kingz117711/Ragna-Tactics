# Combat, stats and quality-of-life review

Six questions, answered with measurements read out of the live simulation at
`d576033`. Where a number appears it was printed by a script, not estimated.
Two of the six are fixed in this change; the other four need a decision from you
before anyone touches them, because each one changes how the game plays.

---

## 1. Comments on the impact diagnosis

The diagnosis in `docs/IMPACT-DIAGNOSIS.md` is **directionally right and its core
measurement is confirmed**. It is also **stale by about one month of tuning**, so
its headline percentage no longer matches the build.

I re-ran the measurement at the current commit, with the best weapon the
character can equip at its own level:

| Level | ATK | Mob HP (median, same band) | Swings to kill | **Swing as % of bar** |
|---|---|---|---|---|
| 20 | 485 | 1,679 | 1 | 86.7% |
| 40 | 600 | 9,108 | 5 | 19.8% |
| 60 | 775 | 19,755 | 8 | 11.8% |
| 80 | 815 | 79,973 | 33 | 3.1% |
| 100 | 1,080 | 135,663 | 42 | 2.4% |
| 120 | 1,120 | 308,673 | 92 | 1.1% |
| 140 | 1,160 | 805,001 | 231 | **0.43%** |
| 150 | 1,270 | 159,758 | 42 | 2.4% |

**What still holds.** The curve is still broken, and it is still the HP side that
is wrong, not the ATK side. From Lv. 20 to Lv. 140 a swing goes from 87% of a bar
to 0.43% — a 200× collapse — while ATK only grows 2.4×. A same-band fight at
Lv. 140 is 231 swings. The proposal to lower target HP rather than inflate ATK is
correct: inflating ATK would preserve the *feel* of small numbers because the bar
would still barely move.

**What is out of date.**

- The doc says 1.0% at Lv. 100; it is now **2.4%**. The other agent's tuning
  roughly halved the problem in that band, so the doc understates the current
  state there.
- The doc's premise "swing rate is not the problem" no longer holds cleanly —
  see §5, where attack speed itself is capped per job in a way the doc assumed it
  was not.
- The doc's Step 3 and Step 4 (multi-packet skills, hit-stop) are untouched and
  still worth doing. Step 1 is still the one that matters.

**One thing the doc misses, and it is a real bug:** `angra_manyu_1599` ("Angra
Manyu", a GM weapon) has **5,000 ATK and no `equipLevel`**, so it is eligible
from level 1 and wins every "best weapon" query. Any player-visible gear list
that sorts by ATK leaks it. It is also why a naive measurement reports 5,365 ATK
at Lv. 20. Recommend excluding it (and any other `equipLevel == null` row) from
normal acquisition.

**Verdict:** ship Step 1 (HP retune) with the numbers above as the target, and
Step 2 (the Baphomet/Phreeoni/Eremes outliers). Do not re-derive the doc's
percentages — measure again after the HP change lands.

---

## 2. Clock Tower basement water — FIXED

The water was not misaligned. It was the **wrong water**.

`artFor(mapId)` fell back to `ART.meadow` for any map without its own authored
recipe. `ART` has only six keys (`meadow`, `forest`, `payon`, `morroc`, `arena`,
`lair`). Every other map — **75 of 81** — therefore inherited the Prontera meadow
river, including its exact flow polyline and 7-unit width, painted straight
across dungeon floor and through walls.

Clock Tower Basement 4F was simply where you noticed it.

Fixed: a map that borrows the meadow's landmark distribution now gets
`water: []` and `pools: []`. Maps that author their own recipe keep their water.
Verified: 0 maps inherit the meadow river; `meadow` still has its own; borrowed
landmarks (8 on `clock-basement`) are unchanged.

**Follow-up worth considering:** most maps now have no water at all, which is
correct but flat. If you want waterways on specific maps (Rachel's mirrored
courts, Byalan), they need authored `water` entries — that is content work, not a
bug fix.

---

## 3. Offline / tab-away catch-up is slow — measured, with options

Measured on this machine, one Lv. 60 character farming `orc-village`:

| Offline time | Catch-up time | Throughput |
|---|---|---|
| 60 s | 0.9 s | 65 sim-s per real-s |
| 10 min | 5.8 s | 103 sim-s per real-s |
| 1 hour | 32 s | 112 sim-s per real-s |
| **4 hours (the cap)** | **137 s** | 105 sim-s per real-s |

It scales linearly, because catch-up simulates **every 0.1 s tick**: 4 hours is
144,000 ticks at ~0.95 ms each.

**Where the time goes.** Not in per-tick bookkeeping — 80 of 81 maps are already
skipped. It is the number of monsters on the one active map: `orc-village` has
**198 monsters**, and the tick visits each one every 0.1 s. Measured 1.56 ms per
tick with 198 live monsters.

**Options, cheapest first:**

1. **Free — already done, worth knowing:** the idle-map skip is working and buys
   2.7× (4,281 µs → 1,557 µs per tick). Nothing to do.
2. **Coarse step — rejected on evidence.** Running at `dt = 0.5 s` is 8.4× faster
   but the outcome diverges badly: 93 kills at `dt = 0.1` versus 70–79 at coarser
   steps, and Zeny swung from 12k to 27k. The simulation is not step-invariant.
   Do **not** ship this without making the tick step-invariant first.
3. **Reduce mob simulation cost (best real win).** Most of those 198 monsters are
   idle. A "dormant" band that only ticks monsters within aggro range of a
   player, plus a periodic wake-up for the rest, would cut the inner loop by
   roughly the ratio of nearby to total mobs. This preserves per-monster
   behaviour and is testable against the current output.
4. **Lower `OFFLINE_CAP`.** It is 4 hours. At 3 hours you save 25 s; at 2 hours
   you save more than half. Crude but honest, and it is a one-line change.
5. **Show progress, don't hide it.** The worker already posts `onProgress` at 20
   steps. If the 137 s is spent behind a spinner, most of the pain is the silence
   rather than the duration. Cheapest perceived improvement available.

My recommendation is **3 + 5 together**: fix the inner loop, and make the wait
legible while it happens.

---

## 4. Bag supplies / restock UI — partly FIXED

**Fixed:** the restock basket hardcoded `['hp','sp']`, so Movement Speed Potion,
Attack Speed Potion and the four Converters could never be carried by restock at
all. They were not "not auto-used" — they were **not purchasable through this
UI**. The basket now has one slot per effect (`hp`, `sp`, `move`, `haste`,
`weapon`), and converters share a slot so you pick an element. Slots you do not
want stay on "Keep as is" and cost nothing.

**Proposals I have not implemented, because they are opinionated UX:**

1. **Drop the popup.** The complaint about "a new UI pops up" is structural: the
   flow is `roster → Restock… → modal → choose → quote → Return & restock →
   waiting → arrive → sync`. Every step re-renders the sheet. A better shape is
   an **inline row in the supplies list**: current/detail plus a compact
   `– 10 +` stepper and a single "Restock all" action. Popups are for decisions;
   this is arithmetic.
2. **"Restock all to cap" as the default action.** Most players want every supply
   topped to carry limit. One button, one quote, done. The per-item editor should
   be the exception, not the entry point.
3. **Presets.** "Farming", "Boss", "PvP" bundles that set five slots at once.
   Pairs naturally with the per-character `supplyPriority` I added for the new
   slots.
4. **Fix the auto-use half separately.** Carrying an Attack Speed Potion is not
   the same as using it. `supplyBuff(c,'haste')` exists; the ask is an explicit
   per-supply "use automatically" toggle, defaulting on for move/haste and off
   for converters (element choice is situational).
5. **Kill the "return to camp" step for potions.** It is the clunkiest part:
   restocking forces a retreat, a wait, and a re-deploy. If travel packs are meant
   to be the answer, make the restock apply *at the moment of arrival* with no
   second confirmation.

---

## 5. Stats system: ASPD, CRIT, FLEE — measured

All numbers below are `stats(c)` at Lv. 150 with attributes at the Lv. 99+ cap
(119).

### ASPD: the 192 target is reachable, but only by some jobs

`aspd = base + AGI·0.28 + DEX·0.07`, then a speed-percentage multiplier, capped at
192 above Lv. 99. `base = 200 − job.interval·50`, and `job.interval` is per job:

| Job family | `interval` | base | Max AGI+DEX | **Ceiling** |
|---|---|---|---|---|
| Assassin / Thief | 0.75 | 162.5 | 192.0 | **192** |
| Archer / Monk / Rogue | 0.90 | 155.0 | 192.0 | **192** |
| Bard / Dancer | 1.00 | 150.0 | 191.7 | 191 |
| Swordsman / Knight / Ninja | 1.05 | 147.5 | 189.2 | **189** |
| Acolyte / Priest / Merchant | 1.10 | 145.0 | 186.7 | **187** |
| Crusader / Paladin | 1.15 | 142.5 | 184.2 | 184 |
| Alchemist | 1.20 | 140.0 | 181.7 | 182 |
| Sage | 1.40 | 130.0 | 171.7 | 172 |
| Mage / Wizard / Warlock | 1.50 | 125.0 | 166.7 | **167** |

So "attack speed seems slow" is **correct and class-dependent**. A Warlock can
never exceed 167 no matter what you allocate, and a Lord Knight tops out at 189.
Only archers and thieves reach the 192 you are aiming for.

This is faithful to RO, where ASPD is weapon-and-job based — a mage is not
supposed to match a Sin. But if the *goal* is "high level characters reach 192",
the current job table makes that unreachable for two thirds of the roster. Two
honest options:

- **Keep job identity, raise the floor.** Add an endgame ASPD source (gear set
  bonus, a consumable, or a Lv. 150 unlock) worth ~+5 ASPD. Swordsmen reach 192,
  mages ~172. Everyone moves, nobody is flattened.
- **Flatten the top.** Compress `job.interval` toward 0.9 for all advanced jobs.
  Simple, but it deletes a real class distinction.

I would take the first.

Also note the speed term: `Math.max(0.25, 1 - speedPct)` means the multiplier can
never go below 0.25, so a huge speed% stops helping. That is a sane guard; just be
aware stacking speed gear has a hard knee.

### CRIT: needs LUK investment, and lands short of "high crit"

`crit = (1 + LUK·0.3)/100` plus gear/passive. At LUK 119 that is **36.7%**.

| LUK | Crit |
|---|---|
| 1 | 1.3% |
| 40 | 13.0% |
| 80 | 25.0% |
| 119 | 36.7% |

For a "critical build" claiming to be crit-focused, 37% at maximum possible LUK is
low — and note it is **linear in LUK only**, so there is no multiplier lever to
make a crit build feel different from a generic one. If you want crit builds to
exist, the shape needs a second term (e.g. crit rate scaling with LUK *and* a
crit-damage multiplier from gear), not just a higher coefficient.

### FLEE: structurally capped at 45% dodge — this is why it "doesn't work"

Two independent clamps collide:

```js
flee = clamp(0.02, 0.65, ...)                                    // flee maxes at 0.65
hitChance = clamp(0.55, 0.99, 0.95 + mobAtk*0.001 - flee)        // hit floors at 0.55
```

So the **best possible dodge is 45%**, even with flee at its 65% cap. Below
~Lv. 80 the mob's ATK term is small enough that flee cannot even reach the floor:

| AGI | flee | vs. mob ATK 67 (Harpy) | dodge |
|---|---|---|---|
| 5 | 5% | 96.3% hit | 3.7% |
| 60 | 30% | 72.6% hit | 27.4% |
| 119 | 57% | 55.0% hit (floored) | 45.0% |

In RO, dodge is `100 + hit − flee` with **no fixed 55% floor**, and a dedicated
AGI build dodges 70–90%. The 0.55 floor exists to stop players becoming
invulnerable, which is a legitimate design worry — but it also makes every point
of AGI above ~60 worthless against low-ATK mobs.

**Recommended:** replace the flat floor with a **decaying** one — floor at 0.35
but only against mobs above your level, or make the floor fall with your flee
advantage (`floor = 0.55 − 0.002·(flee − mobHitScore)`). That keeps a ceiling
without making the stat dead.

**Checked, and it is a gap rather than a bug:** no gear item in `GEAR_ITEMS` or
`ARMORY` carries a `flee` or `fleePct` field at all (0 of 458 weapons and their
armour). The `setBonus('flee')` term is therefore only ever fed by rAthena gear
set combinations, not by individual items. So flee cannot be built through gear
the way ATK, CRIT and the primary stats can — it is effectively an AGI-only
stat. If flee is meant to be a build axis, items need to be able to grant it.

---

## 6. Damage numbers vs. RO / RO Origin

The complaint is hard to pin down because three different things read as "off".
Separating them:

**a) The number is inflated relative to the bar — and that is the real problem.**
A Lv. 100 swing prints ~3,240 damage against a 135,663 HP mob. In RO a Lv. 100
normal swing prints ~200–400 against a ~20k mob. So Tactics shows **numbers an
order of magnitude larger** while removing a *smaller* fraction of the bar. That
inverse relationship is exactly why it feels wrong: big number, tiny effect.
RO numbers are small and the bar still moves; ours are large and it doesn't.

This is fixed by §1 (lower target HP), not by rescaling the printed number. If
you rescale the number down without fixing HP, it will feel worse, not better.

**b) Damage is a single packet where RO shows a volley.** 215 of 240 attack
skills are one hit. RO's feel comes from Double Strafe's two arrows and Sonic
Blow's eight slashes. The total is normalised (`power / sqrt(hits)`) so balance is
right, but the *rhythm* is gone. This is the doc's Step 3 and I agree with it:
emit the packets the original has, keep the sum.

**c) There is no impact beat.** The renderer excludes `skill-hit` from camera
shake, and there is no hit-stop anywhere. RO/ROO both hitch for a few frames on a
big skill. This is the cheapest perceived-quality win in the list — the doc's
Step 4.

**What I would not do:** paste RO's actual damage formulas in. Tactics has its own
ATK composition (status ATK + equip ATK + the `reviewBossRelativeHp` tuning
layer), and the curves are already entangled — the doc correctly identifies
`PLAYER_DAMAGE_SCALE` and `healthUnitAtLevel` compounding. Adding a third
formula on top would make the 75× / 6.6× gap harder to reason about, not easier.

---

## Recommendation

In order of value per unit of risk:

1. **HP retune (§1)** — the single change that makes damage read correctly.
   Ship with the outlier fix (Baphomet/Phreeoni/Eremes).
2. **Flee floor (§5)** — a few lines; it is the difference between AGI being a
   stat and being a suggeston.
3. **Mob dormancy for catch-up (§3)** — real engineering, real payoff.
4. **Hit-stop + skill-hit shake (§6c)** — small, and it is what people describe
   as "impactful".
5. **ASPD endgame source (§5)** — decide whether 192 is a class privilege or a
   goal; the table above is the whole argument.
6. **Restock UX redesign (§4)** — worth doing, but it is a design conversation,
   not a fix.
