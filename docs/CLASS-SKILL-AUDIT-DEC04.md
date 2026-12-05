# Class skill audit: December 4

## What changed after the audit

- The preview now has 230 trainable definitions across 59 class IDs. This pass
  tested every skill's maximum rank through the camp training command in an
  individual class fixture, validated each preset, and checked all 59 gallery
  rosters against their in-game trees. This does not mean every reference move
  is implemented or every combat animation independently matches iRO.
- Hunter/Sniper/Ranger keep Falconry Mastery companions while deployed.
  Ranger Warg Mastery adds the Warg permanently; both can stand beside the
  Ranger independently. Earlier Warg Strike owners keep their existing
  access and points. Companions do not add unattended damage.
- The new Cross Ripper Slasher spends actual Rolling Cutter charges with a
  katar equipped. Charges last 30 seconds, cap at 10, and expire across save
  reloads. The preview uses shared slash art and does not claim native FX.
  Cross Impact and Rolling Cutter now require Sonic Blow 10 for new training.
- Ranger gains Aimed Bolt, which deals bonus damage to immobilized enemies.
  The trainable route is Ankle Snare 5 → Aimed Bolt 5 → Arrow Storm.
  Old Arrow Storm owners keep their skills.
- The existing Crusader Smite was already mapped to the official Holy Cross
  icon. It is now named Holy Cross while retaining its old save ID and damage.
  Grand Cross takes Holy Cross 6 and Faith 10 rather than an impossible
  Acolyte prerequisite. Whitesmith can reach all ten ranks of Cart Termination
  and Melt Down within Job Lv. 50.
- Paid-for ranks carry across promotion without consuming the next tier's
  point budget. Newly purchased inherited ranks still cost points. Unmet
  prerequisites no longer auto-grant advanced moves on fresh promotion.
  Earlier saves without a points record credit their inherited ranks once.
- Archer's Owl's Eye passive now contributes its actual DEX. The existing
  early Archer strike is called Steady Shot, not the Sniper's Sharp Shooting;
  previously trained ranks keep the same ID. Nine build-preset entries no
  longer suggest unreachable skills. The legacy technique trainer cannot
  write a class-only rank into a field-technique save record.

## Remaining work

The audit found major content gaps, especially in advanced/expanded jobs.
Priorities: Genetic's Cart Remodeling and Cart Tornado branch; Minstrel and
Wanderer support/dance branches; proper Mado/axe routes for Mechanic; and
additional Guard, Warlock, Sorcerer and Sura routes. GX still needs distinct
mobility, poison and counter moves. Triangle Shot and shared performer skills
need save-compatible ownership changes. Several named buffs or attacks still
use simplified local mechanics; an icon or playable FX preview is not proof
of native gameplay. Do not copy every utility/quest/PvP row or apply all
prerequisite differences wholesale.

## Baseline comparison before these changes

Draft `60d48a44`: 227 definitions across 59 jobs. Among them, 201 map to
recognizable reference identities and 26 are ambiguous or local. References:
[the pinned rAthena Renewal tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml),
[the pinned skill definitions](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml),
[official GX guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=43)
and [official Ranger guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=41).
rAthena is a reference implementation, not the live iRO service. The final
column includes some utility and quest moves intentionally outside this
game's scope; the differences are not a tally of confirmed defects.

| Job | Shipped own | In game lineage | Recognized native direct | Native direct |
|---|---:|---:|---:|---:|
| novice | 2 | 2 | 2 | 4 |
| swordsman | 6 | 8 | 5 | 10 |
| mage | 11 | 13 | 10 | 14 |
| archer | 7 | 9 | 6 | 7 |
| acolyte | 7 | 9 | 7 | 15 |
| merchant | 6 | 8 | 6 | 12 |
| thief | 7 | 9 | 7 | 10 |
| knight | 8 | 16 | 8 | 12 |
| priest | 10 | 19 | 8 | 19 |
| wizard | 6 | 19 | 6 | 14 |
| blacksmith | 6 | 14 | 5 | 24 |
| hunter | 9 | 18 | 8 | 19 |
| assassin | 6 | 15 | 5 | 12 |
| lordKnight | 6 | 22 | 6 | 8 |
| highPriest | 3 | 22 | 2 | 5 |
| highWizard | 3 | 22 | 2 | 6 |
| whitesmith | 3 | 17 | 2 | 5 |
| sniper | 4 | 22 | 4 | 4 |
| assassinCross | 3 | 18 | 3 | 5 |
| crusader | 6 | 14 | 5 | 19 |
| sage | 6 | 19 | 6 | 25 |
| bard | 5 | 14 | 3 | 19 |
| dancer | 5 | 14 | 3 | 19 |
| monk | 5 | 14 | 5 | 17 |
| alchemist | 5 | 13 | 5 | 20 |
| rogue | 5 | 14 | 5 | 21 |
| paladin | 3 | 17 | 2 | 4 |
| professor | 2 | 21 | 2 | 8 |
| clown | 2 | 16 | 2 | 6 |
| gypsy | 1 | 15 | 0 | 6 |
| champion | 2 | 16 | 0 | 4 |
| creator | 2 | 15 | 2 | 3 |
| stalker | 2 | 16 | 1 | 4 |
| runeKnight | 5 | 27 | 5 | 13 |
| royalGuard | 2 | 19 | 2 | 21 |
| warlock | 2 | 24 | 2 | 25 |
| sorcerer | 2 | 23 | 2 | 28 |
| ranger | 2 | 24 | 2 | 24 |
| minstrel | 1 | 17 | 1 | 25 |
| wanderer | 1 | 16 | 0 | 25 |
| mechanic | 2 | 19 | 2 | 31 |
| genetic | 1 | 16 | 1 | 19 |
| guillotineCross | 2 | 20 | 2 | 19 |
| shadowChaser | 2 | 18 | 3 | 23 |
| archBishop | 3 | 25 | 2 | 22 |
| sura | 2 | 18 | 1 | 24 |
| superNovice | 3 | 5 | 0 | 51 |
| gunslinger | 5 | 7 | 5 | 22 |
| ninja | 5 | 7 | 5 | 23 |
| taekwon | 5 | 7 | 4 | 17 |
| starGladiator | 3 | 10 | 0 | 18 |
| soulLinker | 3 | 10 | 2 | 27 |
| kagerou | 2 | 9 | 0 | 25 |
| oboro | 1 | 8 | 0 | 25 |
| rebellion | 1 | 8 | 0 | 20 |
| starEmperor | 1 | 11 | 0 | 20 |
| soulReaper | 1 | 11 | 1 | 17 |
| doram | 4 | 6 | 2 | 36 |
| spiritHandler | 2 | 8 | 0 | 18 |
