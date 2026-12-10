# Why combat doesn't feel impactful — diagnosis and proposed direction

Measurement notes, not a balance patch. Every number below was read out of the
live simulation (`src/sim.js`) at the commit this branch is based on, using a
character in the **armory weapon of its own level band** and the field of the
same band. The scripts are throwaway (`/tmp/*.mjs`); the numbers in the tables
are what they printed.

---

## 1. The three things a player actually feels

"My damage numbers are small" is a symptom with three separate causes. In this
codebase they stack, and that is why it feels worse than any one of them.

| Player perception | What is really happening |
|---|---|
| "Damage numbers are small" | A normal swing at Lv. 100 is **1.0%** of a same-band monster's HP bar. At Lv. 20 it is 9%. |
| "It feels slow" | The enemy health bar barely moves, so the *fight* feels slow even though the swing itself is not. |
| "It doesn't feel impactful" | Nothing the presentation layer does can rescue a hit that removes 1% of a bar: no sound, shake or number size survives that ratio. |

The swing rate is not the problem. It is 57 swings a minute at every level, and
154 with AGI investment. The problem is what each of those swings is worth.

---

## 2. Cause one: monster HP outgrows player attack by an order of magnitude

This is the big one, and it is the whole story.

Best armory weapon for the level, normal swing, median ordinary monster in the
same level band:

| Level | ATK bare | ATK with armory weapon | Median mob HP | Swings to kill | **Damage as % of the mob's bar** |
|---|---|---|---|---|---|
| 20 | 63 | 103 | 1,133 | 11 | **9.1%** |
| 40 | 103 | 161 | 4,600 | 29 | 3.5% |
| 60 | 143 | 227 | 9,320 | 41 | 2.4% |
| 80 | 192 | 314 | 17,550 | 56 | 1.8% |
| 100 | 232 | 409 | 42,900 | 105 | **1.0%** |
| 120 | 263 | 520 | 42,900 | 83 | 1.2% |
| 140 | 303 | 676 | 84,700 | 125 | **0.8%** |
| 150 | 323 | 863 | 84,700 | 98 | 1.0% |

Read the two end columns together:

- monster HP grows **75×** from Lv. 20 to Lv. 140 (1,133 → 84,700);
- player attack grows **6.6×** (103 → 676).

The gap is filled by `PLAYER_DAMAGE_SCALE = 3` and the `healthUnitAtLevel`
multiplier (1 → 40 between Lv. 60 and 150), both of which raise *target* HP, not
*player* output. `worldDamageUnitAtLevel` is supposed to compensate — it tops out
at 5 at Lv. 150 — so late game the target has 40× HP against a 5× damage unit.

**One number to fix this.** If a normal swing at every level removed ~4% of a
same-band bar, a fight would be ~25 swings: long enough to use a rotation, short
enough to feel like you are doing something. That requires the Lv. 150 player to
be roughly **4× stronger relative to the mob than today**, and the Lv. 60–100
band roughly **2–3×**.

---

## 3. Cause two: the skill rotation is nearly invisible

A skill is worth its cooldown, and the cooldowns are long:

| | Value |
|---|---|
| Attack skills | 240 |
| Cooldown, median | **8 s** |
| Cooldown, 75th percentile | 9 s |
| Skills on a 12 s+ cooldown | 37 |
| Skills with one hit only | **215 of 240** (90%) |
| Power at max rank, median | 3.00× ATK |

So the median fight against an ordinary mob is: 25–100 normal swings, and one
skill every 8 seconds that does about three swings' worth of damage. The skill
is 3–12% of the fight's total damage. **Skilling does not read as an event**,
because it isn't one — it is a slightly bigger swing on a long timer.

And 90% of skills are single packets, so they produce one number. RO's feel comes
from volleys — Double Strafe's two arrows, Sonic Blow's eight slashes, Arrow
Vulcan's five hits. This game normalises those into a single coefficient
(`packet=power/Math.sqrt(hits)`), so the *damage* is right but the *beat* is gone.

---

## 4. Cause three: the feedback budget is spent on the wrong moments

The renderer only shakes the camera for effects in `EMPHASIZED_HITS` and
explicitly **excludes `skill-hit`**:

```js
const impact = s.effects.findLast(e => ... EMPHASIZED_HITS.has(e.kind) && e.kind !== 'skill-hit');
const strength = impact?.kind === 'boss-hit' ? 5 : 2.5;
```

That means the one moment a player wants the world to react — their skill
landing — is the moment deliberately excluded from camera shake. The damage
float does have a punch (`1 + .375 * max(0, 1 - t/.2)`), which is good, but the
number it is punching is 1% of a bar.

There is no hit-stop anywhere in the codebase. Nothing pauses for 40–60 ms on a
landed skill, so the eye never gets the "impact frame" that sells weight.

---

## 5. Two outliers that make the problem worse than the average suggests

| Map | Level | Ordinary monster HP |
|---|---|---|
| `arena` / `lair` | 25 / 30 | **1,550,000 / 1,650,000** (Baphomet / Phreeoni as field mobs) |
| `biolabs-3f` | 150 | **250,000,000** (Eremes) |

A Lv. 25 player with 103 ATK meeting a 1.55M-HP monster is not a difficulty
curve, it is a wall — 15,000 swings. These read as data mistakes rather than
design, and they will dominate any "this is impossible" feedback regardless of
what the average curve does.

Also worth noting: `WORLD_DAMAGE_CURVE` in `src/combat-vitality-rollout.js`
duplicates the intent of the armory ladder. Two systems both trying to make late
game monsters tankier is how the 75× / 6.6× gap opened up.

---

## 6. Proposed direction

The goal is not "bigger numbers". It is **a normal swing worth ~4% of a bar, a
skill worth a visible chunk, and a screen that reacts when it lands.** Concretely,
in the order I would do it:

### Step 1 — Retune the HP budget (the actual fix, ~1 day)

Pick the target: **~25 normal swings to kill a same-band ordinary monster**, i.e.
4% per swing. Then:

- Collapse `PLAYER_DAMAGE_SCALE` and `healthUnitAtLevel` into **one** curve, so
  the two multipliers stop compounding. Keep `worldDamageUnitAtLevel` as the only
  place late-game targets get tougher.
- Hold the armory ladder's attack growth as the reference and solve the HP curve
  against it, band by band. The numbers above are the target table.
- Expected result: Lv. 100 swing goes from 1.0% → ~4%, Lv. 140 from 0.8% → ~4%.
  Nothing about player ATK changes; only the HP side comes down.

This is the change that makes damage numbers read as impactful, because the
number stays the same and the bar moves four times as far.

### Step 2 — Fix the two outliers (an hour)

`arena`, `lair` and `biolabs-3f` need their ordinary spawns re-pointed at the
band's ordinary species. Baphomet as a Lv. 25 field mob is not a fight, it is a
typo. This is independent of Step 1 and should ship with it.

### Step 3 — Make skills events, not bigger swings (~2 days)

Two changes that cost almost nothing mechanically:

- **Multi-packet skills.** For the ~40 skills whose RO original is a volley
  (Double Strafe, Sonic Blow, Arrow Vulcan, Grimtooth, Shield Boomerang, Cold
  Bolt), emit the packets the original has. The *sum* stays the same, so balance
  does not move; only the beat changes. Themed numbers (5 hits of 1/5) read far
  better than 1 hit of 1×.
- **Cooldown floor by role.** Bring the median attack cooldown from 8 s down to
  ~5 s for bread-and-butter skills and leave the 20 s+ ultimate tier alone. A
  rotation that fires every 5 s with a 20 s finisher is legible; one that fires
  every 8 s with a 54 s finisher is not.

### Step 4 — Spend the feedback budget on the player's hits (~1 day)

- Add `skill-hit` to the shake set, at half the normal strength, so a landed
  skill visibly registers.
- Add a **40–60 ms hit-stop** on skill impact only (freeze the simulation clock,
  not the render clock). This is the single highest-value change per line of
  code for "feels impactful".
- Scale the damage float's punch and size with *percentage of the target's bar*
  rather than absolute damage, so a 4% hit feels like a 4% hit at every level.

### What I would deliberately not do

- **Not** inflate player ATK. That is the same fix as Step 1 with worse side
  effects: it re-breaks every existing balance sheet and every gear comparison,
  and it makes the numbers *larger* without making the bar move further.
- **Not** touch the range work in PR #243. It is orthogonal and already correct.
- **Not** add screen-shake everywhere. The current restraint is right; the bug is
  that it excludes the one moment that matters.

---

## 7. If you want one change only

Do **Step 1 alone**. It is the difference between "my hits do 1% of a bar" and
"my hits do 4% of a bar", which is the entire difference between the game
feeling like it is made of paper and feeling like it has weight. Steps 2–4 make
it *good*; Step 1 makes it *work*.

## Appendix: how the measurements were taken

- `createGame(seed)` → set `job`/`level` → `command({type:'deploy'})` → equip the
  highest-ATK armory weapon whose `equipLevel` the character meets.
- `stats(c)` for ATK, `interval`, `aspd`; `monsterMaxHp(m)` for target HP.
- Kill-loop measurements hook `tick(s, STEP)` for 3 simulated minutes and count
  `attackSwing` changes, `milestones.enemiesDefeated` and per-monster HP drops.
- Skill population: 240 rows with `shape` in `strike`/`area`/`ground`; cooldown
  from `def.cooldown`, hits from `def.hits ?? 1`, power from
  `def.power + def.powerPer * def.maxRank`.
