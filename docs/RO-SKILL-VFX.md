# Ragnarok skill FX preview

Ragna Tactics previously mapped skill names to generic Canvas strokes.
This pass plays original Ragnarok Online artwork on 20 specific skills
using 19 asset-backed sheets, keyed by skill ID rather than by the shared
generic visual name. Matched skills play their art once when the cast
lands or applies, at the target or caster as appropriate. Casting notices
and combat text are separate from the native art.

- Copied from [Prontera Grind](https://github.com/KzeR7/Prontera-Grind/tree/f47bf27e3092c385ba050da1cdb2fde4176f5183/assets/ro-fx):
  Asura Strike calligraphy, Investigate, Grand Cross, Shield Charge,
  Demonstration, Desperado, Rapid Shower, Tracking, tarot cards, and the
  Strip Weapon component used for Strip Armor and Full Strip.
- Converted from original STR files plus their matching texture layers:
  Provoke, Angelus, Kyrie Eleison, Sanctuary, Fire Wall, Sonic Blow, Cart
  Revolution, Storm Gust, and Arrow Storm.
- Asura, Tarot and Strip are original components, not full client
  sequences. Converted sheets use the source colours and baked cadence;
  the browser framing and scale are adapted to Ragna Tactics. Skills
  without a verified match still use their previous presentation.

Basic crits use the red/gold jagged burst and separate cyan
`skill-critical` records use the matching navy/cyan burst, based on the
[shipped Prontera Grind renderer](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L17006-L17042).
There is no “CRIT” chip. Cyan is used for direct skill crits; the
FX gallery still offers sample numbers for testing without combat.

## Early-class effects and SFX (second batch)

- **Lightning Bolt** uses the original Lightning STR at the target.
- **Fire Bolt** uses the six original flame textures and three native
  fire-hit sheets, with smaller bolts pointed straight down as they fall
  and one visual impact per resolved hit, staggered at 200 ms.
  The original flight and impact sounds play as a bounded pair per cast.
- **Heal** layers the original white ring texture and sparkle sheets at
  each recipient. **Blessing** combines its original sprite animation
  with original sparkles, also at the recipient.
- **Thunderstorm** is a guest sample only, using the original STR and WAV:
  it is not currently a learnable skill in Ragna Tactics.

Normal hits/criticals use an original sword swing and strike pair. The
batch also uses original Heal, Blessing and Lightning Bolt impact sounds.
The test selector plays each matching sample and includes a normal-attack
button. Live audio is local to the currently viewed field, starts after
a browser gesture, and has independent volume and mute controls in
Settings. No hit chance, skill unlock, cooldown, EXP, or damage changed.
See [client skill routing](https://github.com/MrAntares/roBrowserLegacy/blob/master/src/DB/Skills/SkillEffect.js#L2390-L2434)
for the effect and sound reference.

Open the test build with `?skip-login=1&fx-preview=1` in a fresh guest
session to choose a skill or compare both crits. Visual samples don't do
damage, add rewards, or turn on GM permissions. The sampler does not
appear during ordinary play. Existing reduced-motion preferences apply
to both effect sheets and damage bursts.

Unit tests hash every WebP, exercise the frame timing and cast origins,
and verify an actual Shield Charge emits a native record without
changing damage rules. Chromium tests render multiple Grand Cross
frames and distinguish warm and cyan crit pixels.

## Broader skill pass (third batch)

The preview now covers **71 of 196 non-passive skills**, plus the
Thunderstorm sample. It adds 45 playable routes for novice, sword, mage,
priest, merchant, thief, hunter and ninja families. Some examples:

- **Cold Bolt** uses the original `icearrow` and `ring_blue` textures,
  adapted to fall on the target and show one ring per hit.
- **Fire Ball** uses the original client animation travelling from the
  caster and ends with an original fire impact.
- **Meteor Storm**, **Lord of Vermilion**, **Chain Lightning**, **Magnus
  Exorcismus**, **Gloria**, **Assumptio** and **Resurrection** use their
  source-derived animations. Resurrection now renders at the revived ally.
- **Bash**, **Napalm Beat**, **Magnum Break**, **First Aid**, and several
  other skills use the matching client textures. These are adaptations of
  the original effects, not a claim of matching every client layer.

Assets are loaded when selected rather than loading all flipbooks together
on a phone. The preview's code files revalidate on reload so they don't
keep showing an older VFX script. Audio coverage from batch two is
unchanged; stats, skills, damage, controls, and rewards are unchanged.

The [coverage list](RO-SKILL-FX-COVERAGE.md) identifies skills still using
existing presentation. It is not a list of verified original matches.
Some Ragna Tactics skills are adaptations without a one-to-one RO client
skill; unmatched visuals should not be relabeled as original Ragnarok FX.

References: [skill-to-effect mapping][routes], [client effect
definitions][effects], and [Cold Bolt flight and ring reference][bolts].

[routes]: https://github.com/MrAntares/roBrowserLegacy/blob/master/src/DB/Skills/SkillEffect.js
[effects]: https://github.com/MrAntares/roBrowserLegacy/blob/master/src/DB/Effects/EffectTable.js
[bolts]: https://github.com/MrAntares/roBrowserLegacy/blob/master/src/Renderer/Effects/BoltRainSim.js

## Projectile and advanced heal pass (fourth batch)

**85 of 196 non-passive skills** now have a verified original-art route.
Double Strafe, Arrow Shower, Arrow Repel, Focused Arrow Strike, Triangle
Shot and Arrow Vulcan use the original flying-arrow sprite. Paths follow
the caster and target; Arrow Shower fans across nearby cells and the
other attacks retain their own projectile counts and timing. Soul Strike
uses the original particle sprite, with one visual trail per resolved
hit, capped for display only. Judex now uses the original Holy Hit
component. The two advanced Heal variants use larger original healing
ring layers on each healed character. None of these visual paths change
who is hit, healing amounts or combat timing.

References: [arrow projectile routing][projectile], [Soul Strike
texture and trail][soul], and [advanced Heal definitions][routes].

[projectile]: https://github.com/MrAntares/roBrowserLegacy/blob/master/src/DB/Effects/EffectTable.js
[soul]: https://github.com/MrAntares/roBrowserLegacy/blob/master/src/DB/Effects/SoulStrikeEffect.js

## Impact and multi-hit feedback

- Lord of Vermilion retains the original 27 frames, but the original
  near-black square edges no longer appear over the field. The layer uses
  additive composition like the source effect, with transparent frame edges.
- Meteor Storm now schedules **five staggered local impacts**. Damage
  is determined when each meteor reaches its landing point, including
  whether an enemy is still inside that local radius and on connected
  floor. All five overlapping strikes together preserve the previous full
  per-target damage budget; uncovered strikes do not transfer damage.
- Sonic Blow shows eight classic-style visual slashes and a running gold total. The last slash turns that running number into the final total without a label.
  Those numbers add up to actual HP lost. The final number is display-only
  and does not apply damage or rewards again.

Both examples are selectable in the guest FX panel with sample numbers.
Actual Meteor Storm behavior also runs through the combat engine and
survives a valid save/load during the cast.

This pass also routes Envenom, Enchant Poison, and Detoxify to their
original client particle texture and distinct poison/cleansing tints.
Sonic Blow's cumulative display follows the client implementation:
[per-hit damage and final combo digit](https://github.com/MrAntares/roBrowserLegacy/blob/master/src/Engine/MapEngine/Entity.js#L1677-L1716).
Meteor Storm retains separate landed strikes, not a cast-wide combo.

### Damage-number glyphs

Damage numerals use the ten glyphs from the client’s
[pinned number sprite](https://raw.githubusercontent.com/linhan85/rAthenaCN_LeeClient/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data/sprite/%E6%8D%9E%E8%92%B2%E9%A3%98/%E7%AE%AD%E7%A3%8A.spr),
the same sprite referenced by [roBrowserLegacy](https://github.com/MrAntares/roBrowserLegacy/blob/master/src/Renderer/Effects/Damage.js).
The source SPR hash is `23f0ebf10e990ff4d4201be8ec9db99f78a2c65aaae94d4af41a793fbba370e3`.
The sprite is decoded to a small atlas with tints for our existing damage
categories; the black outline and digit shapes are preserved. Plain
canvas text remains a fallback for an unavailable atlas and non-numeric
values. This changes neither damage values nor combo timing.

### Critical hits on damage-dealing skills

A successful direct skill hit can roll against the attacker's existing
crit stat. The same 1.5× pre-defense attack-power multiplier used for
normal crits applies. This does not give periodic status ticks, heals,
or independent summoned-companion attacks an extra crit roll.
Sonic Blow checks its actual damage hits, never the subdivided display
numbers. A critical hit's slices are cyan and the running total becomes
cyan once it includes a crit. Meteor Storm rolls per real target hit at
the impact, using that impact's damage share. No extra hit is generated
by the display and Meteor Storm still has no cast-wide total.

## Native client archive sequences

Severe Rainstorm, Feint Bomb, Earth Drive and Aqua Benedicta use original client animation data and textures from the [RagAssets client archive](https://github.com/adsonpleal/ragassets). The manifest records source and atlas hashes. Rainstorm plays the native cast plus repeats the original falling-arrow and burst across the visible area, without changing damage.
