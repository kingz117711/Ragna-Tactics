# Prontera Grind visual comparison
This preview changes neither game's runtime combat, skills, damage, saves, or production setup. The existing Ragna Tactics review continues to use its original asset/combat replays. The B panel uses the actual Prontera Grind visual dispatcher (including its Three.js effects, shared Afterglow timing, approved overrides and signature layers) against an isolated flat stage. It does not recreate Prontera Grind's combat simulation, sounds or character pose; both sides share the review-stage character for comparison. Effects are lazy-loaded. The camera and effect speed are unchanged by the reviewer's choices.

Source from [Prontera Grind f47bf27](https://github.com/KzeR7/Prontera-Grind/tree/f47bf27e3092c385ba050da1cdb2fde4176f5183): runtime sections from index.html (roster and dispatcher) plus its Afterglow, Overdrive, review override, materials, signature and source-pack catalog modules; same Three.js r128 version, MIT notice retained. Source-packed flipbooks resolve against this immutable commit; the loader fetches only those textures without credentials and uses short-lived blob image URLs so it can run under the gallery's existing content policy. On cold cache a signature's upstream fallback painter may appear on the first cast; replay after the shared layer loads.

77 confirmed identity pairs across second, transcendent, third and relevant expanded classes. Different source job and alternative spell labels are disclosed. Titles are not assumed to be equivalents where the source changed the skill (e.g. Spiral Slash vs Spiral Pierce, Tiger Cannon vs Tiger Knuckle Fist). 59 selected Ragna skills lack a confirmed match; a separate dropdown previews 112 more Prontera Grind effects without creating a fake comparison. The matches and source-only skills represent a pinned snapshot and do not follow the live Prontera Grind site automatically.

Picks are local to the review browser. Copy exports only explicit choices as plain text. A choice is not a game update.

WebGL renders the layered reference where supported. A Canvas compatibility mode still uses the source 2D routines and projects the source's 3D materials, sprite sheets and geometry without requiring hardware WebGL; perspective can differ slightly.

## Submitted choices preset

Open `/src/skill-review.html?preset=selected` (or **Review my 74 choices** in the gallery). The preset is pinned by skill ID: 46 Prontera Grind visuals and 28 unchanged Ragna Tactics visuals. It shows one chosen stage, with class and search filters. **Include sound with effect** still uses the existing Ragna Tactics audio route on either stage. **Full A/B comparison** preserves the earlier tools and the browser's separate local choices.

This mode does not modify live combat, skills, damage, sounds, unselected effects, or account data. Classical Meteor Assault is the Assassin Cross match, not the separate custom knee.
