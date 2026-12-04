# Focused Arrow Strike and Counter Kick form studies

Both changes are Ragna Tactics presentation adaptations. There are no new
third-party textures, audio files, animation keyframe files, or binary assets
in this patch. Combat outcomes, SP, cooldowns, control, cast eligibility, and
skill damage are unchanged.

## Focused Arrow Strike

In the [pinned archer skill table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L517-L521),
the caster prepares with a separate MagicRing before the projectile; the
[MagicRing binding](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L10719-L10726)
has a violet ring component. We draw a fresh violet floor ring and rising
strokes at the caster, not at the victim. It appears for the 180 ms display
lead used for this game's instant cast, not a claimed fixed original-client
cast time. The **existing** native arrow then travels toward the victim; its
existing contact art and delayed damage number appear at arrival. Reduced
motion keeps the cast ring and synchronized target impact, but skips the
flying arrow.

## Counter Kick

The [pinned skill binding](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L570-L574)
and [effect table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L23144-L23158)
specify two different stages, upper strike and under-entity floor. We use a
new floor flare beneath the target (17 ticks at 60 fps) and two newly drawn
heel-slash crescents at separate heights over it (25 ticks at 60 fps), with
three staggered spark groups. These stage lifetimes follow the inspected
client timelines. The shape, palette, and screen projection are original
Ragna Tactics artwork, not the client's frames. Reduced motion holds the
shape and removes moving sparks. The attack remains a single ordinary cast.

Both class-review entries replay actual simulation casts rather than only
showing static source samples. The viewer describes the Focused Arrow ring
and Counter Kick art as procedural adaptations.
