# Archer, Frost Nova, and Judex effects

This preview uses original source components projected into the Ragna Tactics renderer.
It does not change damage, range, status application, or any learned skill list.

- **Charge Arrow / Arrow Repel:** the pinned [Charge Arrow skill binding](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L282-L284) uses caster EF16 and target EF0, not a projectile. The two flashes use the original alpha textures and hit particles; see their exact asset digests in the manifest.
- **Frost Nova:** [EF28](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L1502-L1528) uses the original ice texture in eight ground shards around the caster. The effect shares the verified texture with Frost Diver, not its movement path.
- **Judex:** the primary [EF718 rings](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L13181-L13218) play with the secondary holy-hit layer. The rings are projected cylinders, not a pasted square image.

Use `/src/skill-review.html` → **Quick review** for these casts. The FX are source-backed adaptations, not a claim of identical client rendering.
