# Thanatos: Solo MVP entry and warnings

“Solo” refers to one account controlling the party. The new entry check applies
to the cloud-verified encounter, not sandbox fights or other bosses. A standing
leader needs at least four standing adventurers from the same party; adventurers
outside the destination, down, or retreating do not satisfy the cloud check.
The Deployment dialog explains the requirement before moving anyone. The Worker
checks the confirmed roster before pinning a new attempt or retiring an older
one. An older, unwinnable pin can be replaced after the party recovers. No
migration or flags are added. Release Worker before Pages.

The Solo HUD keeps the seal counter, hold timer, and assignment control while
showing cast warnings on their own lines. Soul Cleave names its target and shows
the countdown; Soul Resonance is identified as its party-wide follow-up. The
warning disappears when the cast is no longer active. None of this changes the
attack cadence, HP, damage, mitigation, revive rules, or rewards.

## Verification

- Run `node scripts/release-safety.mjs unit`; it includes the entry rule, native
  Thanatos patterns, and a death/Resurrection during the four-person hold.
- With local Miniflare available (or `RT_CARRY_MINIFLARE` pointing to its module),
  run `node --test tests/thanatos-solo-admission.test.mjs` and
  `npm run test:browser -- tests/browser/thanatos-solo-controls.spec.js`.
  These use throwaway Worker/D1 data; do not test on a player's account.
- A four-person clear is possible, but it has no spare seal-holder. Prefer five
  for ordinary play. The test does not assert that any four well-equipped
  adventurers will clear or that the shield is balanced for every composition.
