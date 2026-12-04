# Guillotine Cross: Venom Ambush

Venom Ambush is an optional camp build and learned-skill combo; it does not
change Cross Impact or Katar Storm.

- **Dark Illusion**: reaches 3–7 tiles by rank. Moves only along a clear
  floor line, stops in melee range, then rolls a single weapon hit. The caster
  cannot dash through blocked cells or room portals. Invalid casts spend
  nothing; a completed dash spends SP even on a miss. Auto Skill can use it
  before ordinary pursuit when equipped and not holding/standing. An extra
  Cross Impact proc is not included in this first pass.
- **Venom Impression**: marks one foe for 8–16 seconds with 10–30% more
  poison damage. It contributes no direct damage, damage over time, stagger,
  or bonus to neutral hits, bleeding, or burning. It benefits the existing
  poison ticks from Envenom or another source. Marks refresh, not stack.

The gameplay direction follows [Gravity's official Guillotine Cross guide](https://ro.gnjoy.asia/thirdclass/index.php?idchar=10);
the potency and duration are local conservative adaptations. In the [pinned
browser reference client](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L814-L816),
Dark Illusion has no separate effect binding and Venom Impression's [green-skull
entry is not implemented](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L14476-L14482).
Both use existing fallback flourishes in Ragna Tactics; the replay exercises
actual movement and poison vulnerability without labeling the art original.
