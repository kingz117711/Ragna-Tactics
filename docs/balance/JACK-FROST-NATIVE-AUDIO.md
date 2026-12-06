# Jack Frost: native cast sound

The Warlock skill `wl_jack_frost` uses the existing repository clip
`public/assets/ro-combat-audio/wl_jackfrost.wav`, Git blob
`33fba9791cc164c26ef549080877f69dfd916144`. No audio binary or artwork changes.

At pinned roBrowserLegacy revision
`27d52f6e8b85d5a6aaac54ae2bd8e12f4ba65281`,
[`WL_JACKFROST`](https://github.com/MrAntares/roBrowserLegacy/blob/27d52f6e8b85d5a6aaac54ae2bd8e12f4ba65281/src/DB/Skills/SkillEffect.js#L778)
uses `ef_jackfrost` on the successful caster;
[that effect](https://github.com/MrAntares/roBrowserLegacy/blob/27d52f6e8b85d5a6aaac54ae2bd8e12f4ba65281/src/DB/Effects/EffectTable.js#L18796-L18800)
plays `effect/wl_jackfrost`. Ragna Tactics plays it once per committed cast,
independent of the selected visual, and keeps the offending caster's audio mute
and the map/preview sound gating.

This does not claim exact WAVs for Fire Dance, Earth Grave or Soul Expansion.
