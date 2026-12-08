# Guillotine Cross: a second dagger

In equipment or in the Personal Bag at camp, a Guillotine Cross with a
main-hand dagger and no shield can equip a second dagger. It is an independent
item, with its own refine level, sockets and identity. Its base weapon ATK,
refined ATK and ATK affix add half of their normal combined value, rounded
down, before the normal character damage formulas. Other item bonuses and
cards follow the ordinary equipment rules. There is no separate damage
packet, proc or change to SP, animation timing or critical chance rules.
Katar-restricted skills still require a katar in the main hand; the dagger
pair does not satisfy that requirement.

Equipping a shield, replacing/removing the primary dagger, or breaking it at
the forge returns the second dagger intact to the bag. Existing single-hand
and katar saves retain their original slot layout and stats. A pair only
validates when both item instances are distinct, compatible and available to
its owner. Both models use the paired attack, separately from the single dagger and
katar. Dagger layers pass behind the body when the far hand is occluded.
The alternate atlas loads only for Guillotine Cross using an equipped pair.

## Refine-fee baseline (candidate branch, no balance change)

Run `node scripts/bench-gx-refine-options.mjs`. Six seeds per configuration,
30 seconds each, same Lv. 150 character with the game's stat allocation,
same durable Orc Warrior position, no armor/cards/potions, and separate
basic-only and real automatic rotations. The comparison includes the
expected fee to recover lost ranks after failures. Each dagger pair is the
highest attack-stat pair under the katar's raw refining-fee ceiling. Ore is
reported separately; gear acquisition and cards are not priced. Discrete
ranks leave some fees unspent, so these are same-ceiling comparisons, not
claims of equal total cost.

| Katar | Dagger ranks | Dagger fee used | Basic DPS (katar / daggers) | Rotation DPS (katar / daggers) |
|---:|:---|---:|---:|---:|
| +10 | +9 / +9 | 23.42% | 227,823 / 229,476 | 201,338 / 207,605 |
| +14 | +13 / +9 | 69.45% | 267,639 / 246,327 | 236,416 / 222,792 |
| +17 | +16 / +9 | 75.13% | 311,352 / 267,015 | 274,925 / 241,443 |

The build's tested rotations lag basic-only output in both lanes here.
Don't tune to the ranking alone: the used fee share differs, the fixture has
one easy-to-hit target, and high-rank two-weapon card and gear investment is
missing. Next: add the missing final-job mechanics, then repeat on packs and a
survivable MVP test with matched full investment and refills before changing
coefficients. No deployment.

Started the final-job skill expansion with Weapon Blocking and Counter Slash,
available to either weapon family. A successful close block opens the counter
against that attacker only; ranged hits and warnings cannot start it. This is
a real combat addition, not a damage-coefficient change. The
[official Guillotine Cross kit](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=43)
informed this combo. Full GX training paths and the pack/MVP comparison are
still pending.

Follow-up kit: Poisoning Weapon and aimed Poisonous Smoke share a finite
charge supply, avoid refreshing existing poison and do not affect elites or
bosses. The katar, dual-dagger and counter paths now exhaust the tested rank
budgets, with existing preset IDs retained. This does not settle the damage
comparison: the baseline above intentionally excludes the new skills,
cards, and full acquisition spend. Run a new comparison once both complete
rotations and equal total gear assumptions are ready.

### Card sensitivity at the same refine-fee budgets

Run `RT_GX_COMPARE_CARDS=1 node scripts/bench-gx-refine-options.mjs`.
These six-seed means use the same durable target, rotation and stat
allocation; Mobster and Sedora have no stars in the fixture. The second
dagger and extra cards are not free: both require acquisition. The
numbers below are damage per second, not a field or MVP clear rate.

| Refines (katar vs daggers) | Katar, two cards | Daggers, same two cards | Daggers, four cards |
|---|---:|---:|---:|
| +10 vs +9/+9 | 219,897 | 225,460 | 245,959 |
| +14 vs +13/+9 | 258,201 | 241,951 | 263,946 |
| +17 vs +16/+9 | 300,251 | 262,202 | 286,035 |

Putting the same two cards on the main dagger versus one in each gave the
same result in this test. The extra sockets close some of the gap, but
did not overturn the katar at the highest fee budget. Do not set damage
coefficients from this alone; the next comparison needs realistic field
packs and a boss with distinct weapon and card matchups.

### Actual Vanguard field, same two cards

Run `RT_COMPARE_GX=1 RT_COMBAT_SECONDS=180 node scripts/bench-footwear-field.mjs`.
Two Lv. 150 seeds compare the katar +14 Ripper build and dual-dagger
+13/+9 Sustain on the same Vanguard zone, solo or swapping only the GX
build within the same five-role roster. Both have Mobster and Sedora
slotted on the main weapon. The builds use their own stats and skill
rotations. Potions are measured for the whole crew, not only the GX.

| Crew | Katar kills / potions | Dual daggers kills / potions |
|---|---|---|
| Solo | 82–84 / 20 | 89–90 / 13–14 |
| Five | 173–181 / 7–16 | 186–200 / 9–12 |

Nobody fell. The first pass left Dark Claw out due to an incorrect
skill ID. The corrected paired runs above show more dagger kills in all
four comparisons, less solo potion use, and mixed five-crew potion use
(16→12 and 7→9). Two seeds are not enough for a balance change.

### Actual Solo MVP replays

Run `node scripts/bench-gx-solo-mvp.mjs`. The harness loads disposable,
validated Lv. 150 saves into the Solo MVP engine with the deployed
encounter behavior. Each paired comparison swaps only the projected GX
loadout: +14 Katar Ripper versus +13/+9 Dual Daggers, with the same
two equipped cards and the same four allies, armor, consumable stocks, and
controller. Build-specific stats and rotations are intentionally different.
The 20-minute observation cap is for the harness, not an in-game timer.

| Boss / main-hand cards | Katar | Dual daggers |
|---|---|---|
| Baphomet / Mobster + Sedora | 2/2, 2.4–2.5 s | 2/2, 1.8–1.9 s |
| Baphomet / two Abysmal Knight | 2/2, 1.9–2.0 s | 2/2, 1.8 s |
| Thanatos / Mobster + Sedora | 0/2; 31.8% and 50% HP left | 2/2, 699–893 s |
| Thanatos / two Abysmal Knight | 1/2, 654 s; other run 50% HP left | 2/2, 592–655 s |

Baphomet is an overgeared safety check here, not a difficulty read. At two
Thanatos losses the boss stopped on its 50% Soul Seal threshold. The
comparison measures team performance under mechanics, not a direct DPS
multiplier; more damage does not necessarily get a party through the
shield. The original well-geared reference teams still cleared all six in
the existing release regression, including Thanatos at 619 s. No weapon
coefficients, drop tables or progression rates were changed.

An independent Eremes replay (`RT_GX_MVPS=eremesMvp`) checked whether the
difference is only a Soul Seal issue. All eight Eremes runs cleared.
The dagger party cleared more quickly and used fewer potions in every
paired seed with both card profiles. This supports retaining the stronger
dual-dagger endgame when both weapons are acquired, not globally buffing
or nerfing either weapon. For Thanatos, the repeat with seal diagnostics
confirmed two different outcomes: +14 katar general cards broke the
shield at 392 s but was still alive with the boss at 31.8% at the cap;
the boss-card run did not break the shield. Investigate tactics/sustain
before changing boss HP or katar damage to compensate.

### Thanatos: retrying a stalled seal assignment

Run `RT_GX_RETRY_SEALS=1 RT_GX_MVPS=thanatos node scripts/bench-gx-solo-mvp.mjs`.
The optional test driver retains the normal seal assignment trigger and
adds a retry only after 10 seconds without progress, with four standing
teammates and no active telegraph. It never bypasses the shield or changes
combat. Across eight paired scenarios the retry did not change a single
clear, remaining-HP value, or clear time. Katar still cleared 1/4; dual
daggers cleared 4/4. The two failed katar runs at 50% did not recover.
This rules out a simple missing retry in the driver as the fix, not every
possible tactic. Keep the live balance unchanged: vary who holds seals
and when the team recovers in a separate trial before doing any damage
retune. The existing six-boss release scenario still passes.
