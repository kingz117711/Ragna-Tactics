# Field combat tempo preview

Direct player attacks gain 6% post-defense damage and skills gain 10% against regular mobs only. A successful damaging catalog cast into a regular pack recharges up to 14% faster (0.9 seconds maximum) and has a 0.7-second shared delay instead of 0.8. Hard-control, healing, buff, taunt, summon, boss, elite and miniboss timings stay unchanged. No change to SP, spawn intervals, player attack speed or EXP tables. Hard-control skill hits can still deal the ordinary-target damage bonus.

Fixed test: rank 5 Bash 516 to 568 damage, 3.5s to 3.0s, same 10 SP; elite and miniboss retain 516 and 3.5s. Two seeds at each of nine shipped progression bands over 15 simulated minutes each, with matched baseline and preview, had no downs. Weighted party projection was about 166 hours (baseline 171, target 168), not a full playthrough. The level-40 Pyramid trial was the main outlier at about 13% slower EXP, and merits a human check before release.

This does not switch on Field MVPs. See FIELD-MVP-POLISH.md for separate gate and Golden Thief Bug fixture notes; see CARD-SIGNATURES-PILOT.md for the five card effects.

## Recheck on the released cards baseline

The draft now starts from foundation `1dfb8cbc10b34366dad879e1113e411724995db1`. The previous combat modifiers are unchanged. The separate live card release stays intact: 2% ordinary mobs, 1.5% elites, 1% minibosses and MVPs including Phreeoni. No card files or artwork are part of this draft update.

Before the timer repair below, the matched Pyramid 3F check used level-40 Knight/Priest parties, identical starting gear and attributes, and eight matched seeds per rotation for 15 minutes each. No party member went down or left the map. Use `node tools/balance-research/field-tempo-pyramid.mjs /path/to/checkout label` on each checkout.

| Rotation | Live total party EXP | Draft total party EXP | Change | Live → draft kills |
| --- | ---: | ---: | ---: | ---: |
| Default skills | 1,222,293 | 1,215,123 | −0.6% | 1,895 → 1,902 |
| Bash/Pierce + Heal/Holy Light (rank 5) | 1,277,477 | 1,141,615 | −10.6% | 1,953 → 1,866 |

## Catalog cooldown repair and isolated comparison

The pre-existing catalog timer stored remaining seconds after a cast but had no decrement in the character tick. The shared lock and legacy technique timers already ticked separately. This draft restores the catalog countdown, so repeat casts and the proposed shorter cooldowns can actually take effect. The regression checks Bash is still cooling down at 2.5 seconds and can land again at 3 seconds.

An instrumented repeat of the same eight trained runs separated the countdown repair from the damage/tempo pilot:

| Same trained rotation | Party EXP | Kills | Bash + Pierce casts | Downs |
| --- | ---: | ---: | ---: | ---: |
| Live foundation, existing timers | 1,277,477 | 1,953 | 16 | 0 |
| Live foundation plus countdown repair only | 1,160,631 | 1,856 | 239 | 0 |
| Reconciled draft with countdown and tempo | 1,154,142 | 1,875 | 256 | 0 |

The tempo pilot is about 0.6% slower for EXP against the timer-repaired control, and the repaired draft remains about 9.7% slower than the shipped baseline for this particular party and route. The revised fight picked up fewer Mummy kills (1,074 vs 1,266 on live) and more Zombies (221 vs 92); the XP table did not change. This is an internal playtest, not proof of a 168-hour game or a reason to tune global experience. Keep the combat pilot in draft until the trained route and additional bands have been reviewed.
