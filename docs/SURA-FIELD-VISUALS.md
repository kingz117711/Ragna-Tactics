# Monk-family Spirit Spheres and Asura field animation

Monk, Champion, and Sura have five permanent cosmetic blue spheres while
alive on the battlefield. The ring has front and back layers; reduced motion
uses a stationary ring. It is not the class resource indicator. Defeat,
leaving the field, or changing job removes it. No class unlock was changed:
Asura remains the existing Champion skill inherited by Sura.

Asura retains the existing sound. A landed hit uses the classic, compact
calligraphy atlas instead of the larger field preview overlay, so the fist
pose remains visible. On a landed hit, the
character visually leaps toward the committed target, plays the imported
directional closed-fist action, strikes with a native dust effect at ground
level, and settles back to the unchanged gameplay position. A manual move,
fall, or field change cancels the body overlay. Reduced motion keeps the
contact action without the leap. This is a new Tactics choreography, not a
claim of a recovered dedicated Ragnarok Origin fist-plant frame. The actual
hit timing, range, movement, SP, damage, saves, and cooldowns are unchanged.

## Art provenance

- Orb: original RO [thunder_center.bmp](https://github.com/linhan85/rAthenaCN_LeeClient/blob/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data/texture/effect/thunder_center.bmp), blob d0c4efb50756f9fadfdb6ee6f41c7b31e50ac8da, source SHA-256 1fcfc7ad3a49b381b9da39818569ad1212a4ec7caf48fc0f3a9578654deaf904. Pixel color is preserved on additive blending; black source pixels are transparent in the lossless WebP. This is also the primary texture used by Tactics' existing Jupitel orb sheet; no use of the surrounding lightning effects.
- Impact: existing original RO earthhit.str six-frame earth-hit.webp, reused as a ground accent, not an official Asura pose. Existing native Monk 15, Champion 4016, and Sura 4066 direction-specific body tracks are unchanged.
- Asura calligraphy: [existing Prontera Grind atlas](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/assets/ro-fx/asura.webp); the existing sound remains; the compact glyphs are drawn after ground contact.
