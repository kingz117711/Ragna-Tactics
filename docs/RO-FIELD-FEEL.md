# Field feel: research and implementation

This is a tactical guild-management game, not a full Ragnarok Online or Ragnarok
Origin server. The following references informed this pass; they do not establish
an exact reproduction of either game's balancing or timings.

- [iRO Wiki Classic: ASPD](https://irowiki.org/classic/ASPD): attack interval is
  `(200 - ASPD) / 50` seconds, and weapon, AGI and DEX affect attack speed. The
  existing stat model already uses this interval (with its own class/weapon and
  stat tuning and a 192 cap); we retained it rather than inventing a second clock.
- [rAthena monster configuration](https://github.com/rathena/rathena/blob/master/conf/battle/monster.conf):
  monsters normally remain inactive during their attack motion and can random-walk
  even after players leave their vicinity. Automated fighters now stop for their
  attack motion; manual movement explicitly interrupts it. Idle monsters roam
  deterministically within a small home area, including empty fields in live play.
- [rAthena permanent spawns](https://github.com/rathena/rathena/wiki/Permanent_Monster_Spawn):
  persistent spawns have counts, respawn timers and optional fixed areas. This game
  deliberately groups normal monsters into small packs with local respawns so a
  farming party can hold an area; it is not a claim about official spawn tables.
- [rAthena Renewal monster database](https://github.com/rathena/rathena/blob/master/db/re/mob_db.yml):
  levels for the original hand-authored monsters use blob
  `22f407219321b98d6632ad00264a54f50a4dfaa4`. The destination's recommended
  level and actual monster levels are different concepts and are shown separately.

Implementation details: the first three packs use authored zone anchors; remaining
packs use seeded walkable anchors. Existing v1 saves are topped up without replacing
monsters, changing combat RNG, HP, targets or inventory. Existing positions become
respawn anchors. Boss encounter populations are unchanged. Bulk simulation skips
untouched empty maps; live ticks stagger their ambient movement across a second.
Monster wander consumes no combat RNG. Characters move 30% faster in this game's
world units. Damage continues to resolve on the simulation attack tick; sprite
idle/walk clocks no longer stop after an attack-duration-sized interval. The camera
minimum is 20%, including fit and manual zoom. These are game-specific tuning
choices; they should be revisited with playtesting, especially dense aggressive
packs, four-hour offline throughput, and very small screens.

## Native animation follow-up

The earlier compressed attack presentation has been removed. Native frame delays
are used without changing combat damage or ASPD. Stationary swing visuals may
finish after the simulation flash, but a walk or explicit move ends the visual.
The expanded importer had repeated a static idle body while advancing the head:
the renderer uses its aligned first idle pose, and the importer now builds future
idle repeats with the same head frame. Prontera-Grind's
`assets/wardrobe.js` likewise indexes the original body and head by the same pose.
Its native-wardrobe documentation and our class assets provide weapons on attack
motions only. The expanded pack loads a class-appropriate training overlay or a
compatible equipped/fallback overlay; original wardrobe bodies retain their
fixed native attack weapon. No standing/walking weapon layer is fabricated.
