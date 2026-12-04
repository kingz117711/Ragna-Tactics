# Assassin visual cues

The textures below are original client components; the Canvas projection and
timing adaptation are not a claim of exact client rendering. No skill targeting,
damage, cooldown, facing logic, or sound changes are made here.

- **Grimtooth**: [AS_GRIMTOOTH](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L252)
  binds release [EF 123](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L3659-L3701)
  and impact [EF 132](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L3768-L3825).
  Original stone texture on Canvas-projected horns, laid out from caster to
  victim in 50 ms steps with a short overshoot. The three larger impact
  horns lean inward into a readable closing bite, an adaptation of the
  reference's three separate horns rather than an extra damage event.
- **Meteor Assault (Assassin Cross)**: [ASC_METEORASSAULT](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L558)
  binds [EF 409](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L9305-L9435)
  to the caster. Eight original purple crescents expand, rotate into their
  radial headings and fade on the same 500 ms beat. The base Assassin
  flying-knee move has the same display name but is a separate custom visual.
- **Soul Destroyer**: [ASC_BREAKER](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L513)
  binds [EF 361](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L8356-L8377):
  the original facing-aware purple crescent. We rotate it to the projected
  cast-to-victim vector and explicitly move it along the line before a short
  target hold/fade. The damage number waits for arrival; damage itself does not.
  No exact native travel speed is claimed.

[Original client texture tree](https://github.com/linhan85/rAthenaCN_LeeClient/tree/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data/texture/effect):
`stone.bmp` SHA-256 `5b7dca8f98e24fdf86fef59e75719eb4bb9e99181fd1195b441c5b6a8d50c8fb`;
`purpleslash.tga` SHA-256 `a21cb15eb77b5fc6873afa2350effc756ca5120b8372c80a5be46ceed4ad9ac1`.
Both files are converted directly to lossless WebP; output hashes are in the
book manifest. Reduced motion omits the Grimtooth path and Soul Destroyer
travel and reduces the Cross effect to four fixed slashes.
