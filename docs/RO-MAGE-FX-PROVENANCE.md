# Mage skill visuals

The four effects below reuse Ragnarok Online client imagery. Motion is adapted to Ragna Tactics’ isometric Canvas view from the pinned [roBrowserLegacy effect bindings](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L107-L128). This pass changes presentation only.

- **Sight — EF 22:** original `sight.spr` / `sight.act` flame and `shadow.spr` / `shadow.act`; the twelve-second flame orbit follows the local caster. The original sprite folder appears as `捞蒲飘` in the archived mirror.
- **Frost Diver — EF 27/28:** original `ice.tga` on reconstructed rising spike geometry. A trail travels from the caster to the victim, then eight wider shards appear around the point of impact. Cold Bolt remains separate and still uses `icearrow.tga`.
- **Soul Strike — EF 15/0/1:** original `particle1` soul sprite, `pok3.tga` hit spark, and `lens1.tga` / `lens2.tga` rays. Curved staggered flights use twelve visual samples per trail; the first hit gets the rays, and every landed hit gets sparks.
- **Fire Ball — EF 24/49/1:** the original fireball sprite leads three warm-tinted copies. Impact uses the original Fire Hit variants (2 and 3 share identical archive bytes) and lens rays. Visual timing follows the reference spacing, offset to start with the Ragna Tactics cast cue.

Each new atlas pins both final asset SHA-256 and client dependencies in `src/ro-skill-vfx.json`. Client source: [Ragnarok mirror](https://github.com/linhan85/rAthenaCN_LeeClient/tree/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data). These are original assets plus a Canvas adaptation, not a claim of exact client output at every camera angle.
