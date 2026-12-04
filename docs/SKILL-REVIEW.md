# All-class skill review

Open `/src/skill-review.html` on the isolated frontend preview. It never signs
in, calls the account API, nor changes saves or combat state. Use
`?job=mage&skill=fire_bolt` for a direct link. The class and skill lists come
from the runtime catalog; inherited skills and coverage gaps are optional.

Original badges are wired original-client routes. Custom badges are dedicated
routes created for Ragna Tactics. A fallback is a live game drawing without
dedicated art; Missing has no routed effect/sound; Passive has no standalone
cast. The controlled caster/target stage uses the runtime visual and sound
paths, not the full combat simulation. Use Play sound or opt in before playing
an effect to hear its samples.

Run `node --test tests/skill-review-data.test.js` and
`npm run test:browser -- tests/browser/skill-review.spec.js`.

Custom presentation is an explicit allowlist limited to Ragna Tactics-only
skills and redesigns with a distinct identity. The complete coverage audit
is generated from runtime routes: `node scripts/audit-skill-presentation.mjs --write`.
Unknown original cues stay marked as unavailable. No placeholder audio is
silently attached. Only the selected class outfit is loaded in the viewer.
