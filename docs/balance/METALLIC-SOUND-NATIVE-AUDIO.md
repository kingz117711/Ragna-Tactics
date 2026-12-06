# Metallic Sound: original client cast sample

- Ragna Tactics `metallic_sound`, client skill `WM_METALICSOUND` (2413).
- [Pinned skill mapping](https://github.com/MrAntares/roBrowserLegacy/blob/27d52f6e8b85d5a6aaac54ae2bd8e12f4ba65281/src/DB/Skills/SkillEffect.js#L1000-L1004) binds that exact skill to the client effect `ef_metalicsound`. [The same pinned effect table](https://github.com/MrAntares/roBrowserLegacy/blob/27d52f6e8b85d5a6aaac54ae2bd8e12f4ba65281/src/DB/Effects/EffectTable.js#L18106-L18111) binds `ef_metalicsound` to `effect/metalic`.
- [Original unmodified archive WAV](https://assets.latam-tools.com.br/effect/sound?file=effect%2Fmetalic) is 16-bit 22050 Hz mono PCM. Verify SHA-256 `2a6d4fe6abffdc99cfac9b4b32e070ad9c9c5596035016cc2852c30134c6195b`.
- One sample starts on committed cast, not twice for its two damage strikes. Existing offensive-cast attribution and mute rules continue to apply. No changes to timing, damage, other sounds or visual effects.
