# All-class skill coverage

Reproduce: `node scripts/audit-promotion-spending.mjs --spent-ancestors --early-ancestors --roster-markdown --follow-preset-history --require-own-budget`.

57 jobs checked: 0 have a legal-rank shortage in at least one sampled loadout (0 promotion stages and 0 terminal jobs). 0 have sufficient legal capacity in the sample but at least one incomplete guide. 57 had no lineage-wide budget gap in the sample.

Test fixtures use the real training command, earliest promotion and job cap, and an early-ancestor spending stress case. The shortages below are the largest observed for a preset, not guarantees over all manual builds. Terminal jobs are checked at their cap in both passes. A preset count is not evidence that those paths are all viable. Stage skill counts show ownership, not whether two skills feel different in battle. No changes to existing ranks or promotion rules are made by this audit.

0 of 372 checkpoint/preset fixtures still had unspent points in an ancestor under the stress pass. These later-stage fixtures follow the current permissive promotion rules, not a proposed strict gate.

Work order: fill hard capacity gaps with distinct playable skills before rewriting the guides. Check thin or duplicate kits even when inherited ranks already hide the shortage. Verify two or three genuine builds across each class tree, preserving Novice’s two starter skills as the explicit exception.

At cap, 0/186 fixtures lack enough current-stage ranks and 22 guides actually spend at least one point on an earlier-stage skill. Earlier-stage prerequisites are counted separately from a true inability to spend all points.

| Job | Stage | Presets | Own skills (attack/support/passive/other) | Own ranks missing (early/cap) | Lineage ranks missing (early/cap) | Guide points left (early/cap) |
|---|---|---:|---:|---:|---:|---:|
| Acolyte | Promotion | 2 | 7 (1/5/1/0) | 0/0 | 0/0 | 0/0 |
| Alchemist | Promotion | 2 | 7 (2/2/3/0) | 0/0 | 0/0 | 0/0 |
| Archer | Promotion | 2 | 7 (4/1/2/0) | 0/0 | 0/0 | 0/0 |
| Assassin | Promotion | 2 | 6 (3/2/1/0) | 0/0 | 0/0 | 0/0 |
| Assassin Cross | Promotion | 2 | 7 (4/1/2/0) | 0/0 | 0/0 | 0/0 |
| Bard | Promotion | 2 | 5 (2/2/1/0) | 0/0 | 0/0 | 0/0 |
| Blacksmith | Promotion | 2 | 6 (2/3/1/0) | 0/0 | 0/0 | 0/0 |
| Champion | Promotion | 5 | 8 (4/2/2/0) | 0/0 | 0/0 | 0/0 |
| Clown | Promotion | 2 | 6 (2/3/1/0) | 0/0 | 0/0 | 0/0 |
| Creator | Promotion | 2 | 5 (3/2/0/0) | 0/0 | 0/0 | 0/0 |
| Crusader | Promotion | 2 | 6 (3/2/1/0) | 0/0 | 0/0 | 0/0 |
| Dancer | Promotion | 2 | 5 (2/2/1/0) | 0/0 | 0/0 | 0/0 |
| Gunslinger | Promotion | 6 | 9 (7/0/2/0) | 0/0 | 0/0 | 0/0 |
| Gypsy | Promotion | 2 | 6 (3/2/1/0) | 0/0 | 0/0 | 0/0 |
| High Priest | Promotion | 2 | 6 (1/3/2/0) | 0/0 | 0/0 | 0/0 |
| High Wizard | Promotion | 2 | 6 (3/1/2/0) | 0/0 | 0/0 | 0/0 |
| Hunter | Promotion | 6 | 9 (6/0/3/0) | 0/0 | 0/0 | 0/0 |
| Knight | Promotion | 2 | 8 (4/1/3/0) | 0/0 | 0/0 | 0/0 |
| Lord Knight | Promotion | 2 | 8 (3/2/3/0) | 0/0 | 0/0 | 0/0 |
| Mage | Promotion | 2 | 11 (9/1/1/0) | 0/0 | 0/0 | 0/0 |
| Merchant | Promotion | 2 | 6 (2/2/2/0) | 0/0 | 0/0 | 0/0 |
| Monk | Promotion | 5 | 6 (4/0/2/0) | 0/0 | 0/0 | 0/0 |
| Ninja | Promotion | 4 | 10 (7/1/2/0) | 0/0 | 0/0 | 0/0 |
| Novice | Promotion | 1 | 2 (0/1/1/0) | 0/0 | 0/0 | 0/0 |
| Paladin | Promotion | 2 | 8 (4/2/2/0) | 0/0 | 0/0 | 0/0 |
| Priest | Promotion | 3 | 10 (2/7/1/0) | 0/0 | 0/0 | 0/0 |
| Professor | Promotion | 2 | 6 (2/2/2/0) | 0/0 | 0/0 | 0/0 |
| Rogue | Promotion | 3 | 8 (5/0/3/0) | 0/0 | 0/0 | 0/0 |
| Sage | Promotion | 2 | 7 (3/2/2/0) | 0/0 | 0/0 | 0/0 |
| Sniper | Promotion | 6 | 6 (3/2/1/0) | 0/0 | 0/0 | 0/0 |
| Soul Linker | Promotion | 4 | 8 (3/3/2/0) | 0/0 | 0/0 | 0/0 |
| Stalker | Promotion | 3 | 5 (3/2/0/0) | 0/0 | 0/0 | 0/0 |
| Star Gladiator | Promotion | 4 | 6 (3/0/3/0) | 0/0 | 0/0 | 0/0 |
| Swordsman | Promotion | 2 | 6 (3/2/1/0) | 0/0 | 0/0 | 0/0 |
| Taekwon | Promotion | 3 | 6 (5/0/1/0) | 0/0 | 0/0 | 0/0 |
| Thief | Promotion | 2 | 7 (3/2/2/0) | 0/0 | 0/0 | 0/0 |
| Whitesmith | Promotion | 2 | 5 (2/3/0/0) | 0/0 | 0/0 | 0/0 |
| Wizard | Promotion | 2 | 6 (5/0/1/0) | 0/0 | 0/0 | 0/0 |
| Arch Bishop | Terminal | 5 | 10 (4/6/0/0) | 0/0 | 0/0 | 0/0 |
| Genetic | Terminal | 5 | 10 (7/1/2/0) | 0/0 | 0/0 | 0/0 |
| Guillotine Cross | Terminal | 5 | 10 (7/3/0/0) | 0/0 | 0/0 | 0/0 |
| Kagerou | Terminal | 4 | 9 (6/1/2/0) | 0/0 | 0/0 | 0/0 |
| Mechanic | Terminal | 4 | 12 (9/1/2/0) | 0/0 | 0/0 | 0/0 |
| Minstrel | Terminal | 3 | 9 (6/3/0/0) | 0/0 | 0/0 | 0/0 |
| Oboro | Terminal | 4 | 8 (5/1/2/0) | 0/0 | 0/0 | 0/0 |
| Ranger | Terminal | 6 | 11 (7/2/2/0) | 0/0 | 0/0 | 0/0 |
| Rebellion | Terminal | 5 | 8 (6/0/2/0) | 0/0 | 0/0 | 0/0 |
| Royal Guard | Terminal | 4 | 11 (7/2/2/0) | 0/0 | 0/0 | 0/0 |
| Rune Knight | Terminal | 3 | 8 (6/1/1/0) | 0/0 | 0/0 | 0/0 |
| Shadow Chaser | Terminal | 5 | 7 (6/1/0/0) | 0/0 | 0/0 | 0/0 |
| Sorcerer | Terminal | 4 | 10 (8/2/0/0) | 0/0 | 0/0 | 0/0 |
| Soul Reaper | Terminal | 4 | 9 (6/2/1/0) | 0/0 | 0/0 | 0/0 |
| Star Emperor | Terminal | 4 | 11 (6/4/1/0) | 0/0 | 0/0 | 0/0 |
| Super Novice | Terminal | 3 | 6 (4/2/0/0) | 0/0 | 0/0 | 0/0 |
| Sura | Terminal | 8 | 9 (8/1/0/0) | 0/0 | 0/0 | 0/0 |
| Wanderer | Terminal | 3 | 10 (6/4/0/0) | 0/0 | 0/0 | 0/0 |
| Warlock | Terminal | 4 | 13 (9/4/0/0) | 0/0 | 0/0 | 0/0 |

### Champion: keep Asura, specialize the build

Local candidate only. Asura Strike stays at rank 5 in the three Champion presets. Steel Body grants 3% max HP per rank; Asura Mastery grants 3% to Asura's damage calculation per rank regardless of target type. The recommended splits are Guard 10/0, Chain Fighter 6/6, Spirit Striker 0/10. Taking both to 10 requires 56 Champion ranks including prerequisites; Champion has 50 points. No existing skill ranks are removed, and the two specializations do not affect Sura combat. These ranks are protected by the expanded save-reader admission and this candidate must not ship before the travel-save integration.

115 class-stage tests passed. Ten 90-second runs (all five preset entries, two seeds) on Clock Belfry at Base Lv. 99, starting at half HP, used Asura and survived. The two Guard runs each cast Asura twice and Heal eight times. These are field checks, not MVP tank tuning or cloud-save verification.

### Follow-up: meaningful current-stage spending

The target is not equal skill counts. At each promotion and job cap, verify a player can spend the full budget with useful current-stage ranks, and verify 2–3 builds with distinct combat behavior. Keep necessary earlier prerequisites separate from optional earlier ranks and from old-rank filler. Do not change the promotion gate or strip ranks from existing characters.

First address the large promotion-stage gaps: Professor (now 25), High Wizard and High Priest (30 each), then Assassin Cross (17) and Lord Knight (14). Terminal shortages include Oboro (58), Kagerou (53) and Warlock (29); their cap is tested even without a promotion gate. Acolyte can spend on its own tree in the expanded build and the old-save regression actually trains and reloads all seven previously stuck points.

Professor's new Spirit Transfer spends 50 of the caster's SP to give up to 32–50 SP to a nearby eligible ally, never increasing combined SP. The existing Ghost attack is unchanged. In two matched 90-second low-SP duos, the Enchanter finished with 326/296 ally SP versus 66/66 before; ally attack remained 951, kills changed from 48/49 to 45/46, and no one went down. The Elemental reference is unchanged (96/86 ally SP, 49/46 kills). Spirit Transfer adds ten legal Professor ranks but does not yet close its full local-stage budget gap. Local tests confirmed that the cast cannot target the caster, a full-SP ally, an out-of-range ally, or start without enough caster SP. This needs the expanded save-reader review before going live.

Next baselines: High Wizard and High Priest at Base Lv. 99, each with two presets and seeds 23/77 in low-SP Clock Belfry duos. All eight runs survived. High Wizard's storm build cast no native-stage attack (only Mystical Amplification was native); the Ghost build cast Napalm Vulcan 7/4 times. Both High Priest builds relied on High Sanctuary as their only native-stage cast (healer 9/8, exorcist 8/8). These are useful baselines, not reasons to remove inherited signature skills. Give High Wizard meaningful storm/control investments and High Priest healing/protection versus Holy offense before re-running the same fixtures. Add an injured or downed ally fixture for High Priest to test recovery rather than judging by kill count alone.

### High Wizard, High Priest, and Assassin Cross

All three now have enough ranks in their own trees to spend their full budget in both sampled routes. High Wizard has a Gravity Field/Stormcraft path or a focused Stave Crasher/Napalm path. The Napalm hit-count curve stays the same at ranks 1–5. High Priest has Benediction and Vow of Mercy for healing, or Holy Judgement for offense. Assumptio now raises defense instead of applying an unrelated attack bonus. High Sanctuary’s tooltip no longer promises SP healing it did not actually provide.

In matched 90-second field tests, Storm used Gravity Field 7 times each run; Ghost used Stave Crasher 13 times each run. Two wounded-ally runs confirmed Benediction activated and the ally finished at full health. The exorcist used Holy Judgement 12–13 times under the same setup.

Assassin Cross’s two weapon techniques boost only their listed attacks and only with the right weapon. Venom Edge lets the dagger path poison its own target before Splasher. Both dagger and both katar field runs survived. Dagger used Venom Edge 13–15 times; Splasher triggered once against the ordinary packs and was verified separately against a durable poisoned target. This batch does not change dual-dagger rules.

Release remains gated on the compatible cloud-save reader and review. Lord Knight's spear and blade rotation baselines are recorded in the working tests; it remains a 14-rank gap and is the next frontline class to address.

### Lord Knight: spear pressure vs. two-handed sword defense

Local candidate: the 14-rank stage shortage is closed. Spiral Pierce, Head Crush and Concentration each offer five more ranks; both weapon paths now spend 50 points, with ten in their own specialization and none in the other. Spiral Form boosts Spiral Pierce and Brandish Spear only while actually wielding a spear. Iron Guard adds base physical defense only with an equipped two-handed sword; it does not add attack. The tested guides retain inherited Brandish Spear and Bowling Bash on their bars.

Both 90-second low-SP Clock Belfry duo seeds survived per build. Spear used Spiral Pierce eight times each (54/51 kills vs. baseline 52/47); Blade used Head Crush eleven times each (47/46 kills vs. 45/44). There were 202 passing focused tests, including matching/opposite weapon checks and save reader admission for each new rank or skill. No production change. Twenty-two jobs still have current-stage rank gaps in at least one sampled path; among promotion stages, finish the remaining Professor deficit or verify one of the ten-rank Wizard/Sage/Sniper gaps next.

### Promotion build coverage: nine more jobs

Wizard, Sage, Sniper, Rogue, Alchemist, Clown, Gypsy, Paladin and Soul Linker now have enough legal ranks in their current stage in every sampled path. Wizard needed its earlier Mage prerequisites authored, not new spells. The other routes now have narrower offensive or utility investments (trap vs. direct shots, bow vs. dagger, restorative vs. acid, music efficiency vs. Tarot, guard vs. Holy casts, Kaahi vs. spirit damage). Earlier-stage prerequisite ranks for Creator and Stalker are preserved in the updated routes. No strict promotion gate added.

Of 38 duo runs begun with an injured frontline, one Rogue disruptor ally was downed; all 20 standard Alchemist/Rogue/Creator/Stalker runs and all 12 standard Soul Linker/Paladin runs had no knockouts. These are 90-second field checks, not MVP viability. Direct tests verified Sage control damage, trap-only damage, performer SP and Alchemist healing, plus the Devotion duration and Estun differences. Full stage audit now shows 56 of 186 cases with insufficient current-stage ranks on 13 jobs; Professor is the remaining promotion-stage capacity gap. The other 12 are terminal jobs. This says nothing about production enablement: the compatible cloud-save release check remains.

### Professor closes the last sampled promotion-stage capacity gap

Elemental Study strengthens the bolt kit and Soul Change. Spirit Ward offers a personal, non-stacking defense buff. Spirit Reach extends Spirit Transfer reach without increasing healing, reducing the payment, or bypassing pathing. All four 90-second duo runs survived. Enchanter used Spirit Transfer five times per run and finished with its ally at 336 SP both times; Elemental finished with 76/86 ally SP. Focused tests verified old-save admission and equal SP payment for the short and extended transfers. The older generic Double Casting behavior was not changed in this pass.

All sampled promotion-stage paths now have sufficient own-stage rank capacity; the 54 still-short fixtures fall across 12 terminal jobs. This is a budget result, not an all-build combat or production release claim. Next: close the remaining terminal-stage gaps; keep live release behind compatible cloud-save integration and separate approval.

### First terminal stage pass

Rune Knight, Mechanic, Shadow Chaser, Star Emperor and Sura meet the own-stage capacity target in all sampled paths after extending relevant existing skills (Hundred Spears, Madogear License, Manhole, Light of the Moon and Gate of Hell). Royal Guard's spear and shield investments now have separate, gear-bound effects. Priest guidance teaches Arch Bishop's older prerequisite ranks before promotion; Arch Bishop can then spend more in Judex or in group/emergency heals.

The focused test suite passed 211 checks. The native battle harness verified 42 windows for these seven jobs with zero leftover points. A shield is now equipped in the shield presets so the checks can actually exercise the advertised skills. The five remaining own-stage gaps are Warlock, Sorcerer, Rebellion, Kagerou and Oboro.

### Whole-roster budget gate passes

All 57 jobs, all 186 preset entries, and both sampled promotion/cap checkpoints passed the own-stage-capacity gate. All guides spend the full budget in these samples. 22 guides also invest in older skills (including prerequisites or named options); this does not indicate a remaining current-stage shortage. These results do not prove every handcrafted manual allocation or combat scenario. The gate was added as a reproducible `--require-own-budget` audit; live promotion behavior remains untouched.

The final five paths were Warlock and Sorcerer (Mage prerequisites plus meaningful spell ranks), Rebellion (firearm offense/defense training and rifle ranks), and Kagerou and Oboro (retained distinct Frost Weave/Veil Dance, throwing and spell forms, shared Ghost control). The final group passed 25 sampled party battle windows with no knockouts and no unspent points. The local build compiled and 213 focused tests passed. Compatible current-production cloud-save integration and release review remain separate.

Post-Forge integration regression (Dec 8): rechecked 57 jobs across 186
earliest and 186 capped preset fixtures with early ancestor promotion and
spent ancestors; zero fixtures had a rank-capacity shortage or unspent
guide points. The class-stage, skill-budget, and promotion-readiness
regression suite passed 121 tests. This is a training check, not evidence
that each individual build has a distinct effective combat rotation.
