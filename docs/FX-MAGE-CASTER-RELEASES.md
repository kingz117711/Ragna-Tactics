# Comet, Diamond Dust and Psychic Wave: caster-release adaptations

The existing target-side artwork is unchanged. The new source-side art is
drawn by Canvas with code-defined paths and gradients; no reference texture,
keyframe file, or new recording is distributed. Color/glow/geometry are our
design rather than a one-for-one copy.

The pinned client implementation binds these three effects through
`effectIdOnCaster` separately from their target-side effect IDs:
[Comet skill binding](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L793-L795),
[Diamond Dust and Psychic Wave skill bindings](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L1038-L1046).
This is a caster release companion, not a pre-cast delay or windup.

- **Comet, 47/60 s:** warm floor circle and a separate rising release glow.
  The [reference effect table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L23316-L23330)
  defines separate upper and before-entities floor components. Ragna Tactics
  draws the new floor circle before the entities too.
- **Diamond Dust, 40/60 s:** ice-colored release glow and bright crystal
  fragments on the caster. The [reference effect table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L24004-L24012)
  defines one caster-release book.
- **Psychic Wave, 140/60 s:** violet, rising, overlapping wave rings and a
  quiet central glow on the caster. The [reference effect table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L24037-L24045)
  defines a separate caster-release book.

The durations use the previously inspected release descriptor lengths as guides,
not as a claim of reproduced native keyframes. Reduced motion uses still,
simplified geometry and keeps the same caster anchor. The three gallery entries
default to a real combat replay and retain the isolated asset-sample toggle.
Combat resolution, damage, target placement, cast timing, and SFX are unchanged.
