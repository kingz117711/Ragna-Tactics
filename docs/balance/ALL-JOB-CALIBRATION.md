# All-job combat calibration

Baseline: production source `7139ac62d663ab5cfa28144785d4d5acb8da415c`
(#92). That build already doubles real damage and effective monster HP
without doubling enemy danger. For the next balance revision, protect
kill tempo and distinct jobs rather than raising all numbers a second time.

## Reproduce

```sh
SEEDS=23 SECONDS=30 node --expose-gc tools/balance-research/all-job-calibration.mjs > quick.jsonl
JOBS=royalGuard,warlock,ranger,sorcerer,mechanic,genetic,archBishop,rebellion \
  SEEDS=23,77,95 FARM_SECONDS=90 MVP_SECONDS=150 \
  node --expose-gc tools/balance-research/all-job-calibration.mjs > endgame.jsonl
```

The quick pass covers all 59 jobs and 85 job/build combinations, one real
field and one real Field MVP per combination (170 cases for one seed).
Select `ALL_BUILDS=1` to include other builds in the harness's catalog, or
filter `JOBS`, `BUILDS` and `SCENARIOS=farm,mvp`. Re-run the same
settings after new equipment is integrated; never use a different gear
policy between comparisons without documenting it.

This boots fresh synthetic characters at the target tier for each job.
Skills are trained at camp through the real learn command, including
prerequisites and point costs. The harness uses ordinary starter, Eden
or basic expanded weapons, without refines, cards or potions. It uses
normal field AI and actual party/field commands. Healing and support
builds have a teammate. Every MVP case has the same legal Priest kit
and the same reaction policy for warnings; this is **not** a solo boss
benchmark. Some starter classes are intentionally under-level for the
lowest MVP. A 30-second check is about ability to engage and begin a
rotation, not about winning an endgame encounter.

Output gives the actual learned ranks/slots, skills committed by the
primary character, sampled HP and ATK, minimum hero HP/SP, party kills,
net loot counts, and boss HP removed. Solo damage events are counted
separately; their largest displayed hit is not a DPS or damage-taken
metric. Loot includes real drops (account inventory delta), is
seed-dependent, and isn't a drop-rate estimator from one quick run.

## Changes in this batch

- Grand Cross previously required Holy Light, which no Crusader-line job
  can train. Its fix uses Faith 10 and Smite 6; Smite is Tactics' existing
  single-target Holy strike. The [publisher's Crusader guide](https://www.playragnarok.com/gameguide/classes_skill.aspx?c=14)
  specifies Faith 10 and Holy Cross 6 in the original. This correction is
  an adaptation of learning requirements only, not a damage or FX rewrite.
- The player guide resolves legacy display names against the selected job,
  separates spending priorities from Auto-Buff, lists passives separately,
  and labels overflow as swap-ins. It uses the same page accessible in
  Skills while preserving a read-only guide preview.
- The 55-second Abyss Lake probe (seed 23, corrected weapon/Auto-Buff
  fixtures) recorded 10 kills with Frost Control, seven with Elemental
  Vortex (four actual Tetra casts after summoning all four orbs) and four
  with Comet Fall before the targeting fix below. Sorcerer Spell Fist killed 13 with known
  bolts and short-range weapon, Poison Burst eight and Diamond Dust six.
  This does not count control contribution or turn support into a pure DPS
  competition.
- Global mob HP, ATK, drop rates, respawn, EXP, and live event gates are
  unchanged. Do multi-seed gear-paired runs and repeatable MVP/loot
  validation before retuning long-horizon progression.

## Targeted Warlock correction

Both Comet and Chain Lightning were using the caster-centered AOE fallback.
In the common ranged position (~4.6 units away), Chain Lightning's 4-unit
circle couldn't reach the locked target. Separately, the legacy class fallback
could show another "Comet" while the real Comet timer was still active, because
it used the first slotted spell's label. The refined rotation anchors both
spells to the target and uses their real timers. Nothing changes their rank
multipliers, SP costs, cooldowns, elemental types, or reach checks.

Matched Lv120 Warlock, no cards/refines/potions, same seeds 23/77/95:
- Abyss Lake, 90 seconds: 7/8/7 to **13/11/13 kills**, confirmed skill hit
  events 10/12/11 to **24/21/24**; largest hit effectively stayed 7.1k.
- Orc Lord, 150 seconds, fixed Priest partner and warning reactions:
  **45/47/47% → 51/59/55%** boss HP removed. No downs or false clears.
- All candidate samples cast real Comet and Chain Lightning. In the
  regression scenario, both damage the locked pack (not an unrelated
  enemy just behind the caster), and neither timer can be bypassed with
  a legacy fallback under the same name.
