# Regular field difficulty playtest

Ragnarok reference: use tier and species contrast, not a literal import of
numbers. [rAthena Renewal][re] lists Poring (Lv1, 55 HP), Orc Warrior (Lv44,
1,047 HP), Anubis (Lv105, 38,826 HP), and Seyren (Lv142, 204,962 HP).
[rAthena Pre-Renewal][pre] lists the same Orc Warrior at Lv24, 1,400 HP and
104–126 ATK. The [database format][format] distinguishes the two attack
models; Renewal's ATK fields aren't a min–max hit range. These are open
server-reference tables, not measurements of a current official server.

Ragna Tactics already has its own player stats, passives, auto buffs and
softened field ATK. Increasing raw ATK alone still left a lot of hits dealing
one damage after flat DEF. The playtest makes regular mobs last longer and
keeps a small post-DEF damage share from midgame onward. Tank guard and
status mitigation still apply. Starter maps keep the previous damage floor.
Special encounters (including elites, mini-bosses, and MVPs) are unchanged.
No nerf to passives, no bounty or EXP changes, no spawn or respawn edits.

| Effective mob level | HP | ATK | Minimum damage before guard/status |
| --- | ---: | ---: | ---: |
| 1 | +8% | +0% | 0% of ATK, previous 1 HP minimum |
| 10 | +14% | +8% | 0% of ATK, previous 1 HP minimum |
| 40 | +24% | +22% | 12% of ATK |
| 80 | +31% | +38% | 16% of ATK |
| 149+ | +35% | +60% | 18% of ATK |

Linear interpolation between anchors, rounded per mob. Where the same
species appears in another level band, its local variant uses that band.
Existing saves preserve living mobs' HP fraction, including compact area
mobs; dead mobs and their remaining respawn time stay as-is.

## Playtest evidence

Run `node tools/balance-research/regular-mob-pressure.mjs` from the repo
root. To compare against the current production baseline, copy that script
outside the checkout and run it from the baseline checkout. The probe uses
the real simulation with trained passives, automatic skills/buffs,
level-appropriate equipment, and fighter solo or fighter plus healer.
It samples 10 maps spanning Lv4–145, two seeds per map, two minutes per
loadout. This is a targeted balance probe, not an all-class or overnight
idle benchmark.

| Map | Average kills / 2 min, across the test runs | Lowest HP sampled |
| --- | ---: | ---: |
| Orc Village | 45.5 → 41.2 | 96.1% → 75.4% |
| Clock Belfry | 35.5 → 31.5 | 97.6% → 77.9% |
| Juno Field | 42.5 → 36.0 | 97.9% → 74.2% |
| Abyss Lake | 32.5 → 28.8 | 98.9% → 81.7% |

1,563 → 1,431 kills total (-8.4%); no knockouts or potion use in the
standard-loadout trial. The lower kill rate can still lower EXP per hour.
Recheck the 168-hour progression target before shipping both changes.

[re]: https://github.com/rathena/rathena/blob/master/db/re/mob_db.yml
[pre]: https://github.com/rathena/rathena/blob/master/db/pre-re/mob_db.yml
[format]: https://github.com/rathena/rathena/blob/master/doc/mob_db.txt
