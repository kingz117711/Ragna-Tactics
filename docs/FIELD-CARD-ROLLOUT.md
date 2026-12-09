# Rare field-card update: release review
Applies to Red Ferus and Uzhas. This review does not authorize enabling drops.

## Two separate decisions
1. **Ship compatibility only.** The new frontend and Worker understand the saved-card format and can recover interrupted writes. Keep the field award proof switch and account selection unset. No player receives either new drop in this phase. Existing drop rates, loot, Forge and Solo MVP behavior do not change. A separate compatible reader remains installed.
2. **Consider an isolated pilot afterwards.** Decide scope and account separately. Confirm the two cards' effects, ordinary/elite odds and messaging before giving an account eligibility. The test draw is injected in the isolated test fixture only; never use it in a deployable artifact. Do not treat this checklist as approval to enroll a production account.

The proof awards use the simulation's bounded kill counters. They are not a server-authoritative replay of combat.

## Compatibility checks
- Before shipping, verify the deployed worker and browser are from the same reviewed source; no database schema changes are required for these card saves.
- Check the current deployment configuration explicitly. The Worker keeps existing deployed variables, so the absence of rollout variables in source alone doesn't prove they are off.
- With rollout off, validate ordinary sign-in, an ordinary save/load through the current route, a Field encounter during both active and offline play, and unchanged rewards.
- Locally rehearse an upgrade and rollback with a seeded ordinary account. Then repeat with an earned marked save. Confirm the older reader cannot overwrite or delete it, and the current reader restores read access without awarding another card.
- Exercise lost responses, a second device saving later, late Save & Leave completion, and repeat recovery with the prior device backup retained.
- Verify with disposable accounts and isolated databases. Do not use an actual player's save as the rehearsal fixture.

## If a pilot needs to stop
- Pause awards while leaving the compatible reader installed. Previously earned cards and newer saves remain readable.
- After the first new-format save, do not revert to a reader that cannot open it. A full reader rollback protects the bytes by rejecting old reads and writes, but the affected account cannot play until the compatible reader is restored.
- Keep the browser's dedicated recovery backup when a player explicitly opts to open the cloud copy. Do not substitute a rotating autosave backup for it.

## Local rollout rehearsal
Save the previous release as a separate checkout, with its root in `RT_DORMANT_CARD_BASE`.
With the existing Workerd/Miniflare test dependency available, run:
```sh
RT_DORMANT_CARD_BASE=/path/to/previous-release node --test tests/field-card-rollout-off.test.mjs
```
The test runs separate versions against one disposable local database, clears trial settings, and verifies format, award and checkpoint behavior across the handoff.
