# Travel-pack and skill-rank save integration

Production #196 uses a protected v5 row for the 500/50/100 travel-pack format. The new rank-aware route negotiates travel, carry and rank support together and writes a v6 row. It must never store a combination in v5. Old v2 travel readers can continue to use existing v5 slots, but cannot read, overwrite or delete v6. The upgraded marker stays even after removing the last expanded rank or packed item, and the compatible reader remains available to existing v6 slots when new admission pauses. Solo MVP settlement retains the exact marker.

Local evidence before release review:
- All 57 jobs / 186 entries passed the current-stage capacity audit.
- 241 focused engine, persistence, restock and training tests passed.
- Isolated Workerd/D1 migrated an actual v5 fixture to v6, kept travel pack values 500/50/100, read new Professor ranks and rejected stale v2 overwrites/deletes.
- The disposable native Solo MVP encounter settled with both capability types, rejected an oversized pack and duplicate settlement stayed idempotent.
- Chromium at 1440 px and 390 px trained a skill, used Save & Leave and signed back in, with the new rank and exact original travel pack values retained.
- Local Pages build succeeded after materializing the tracked public headers/music metadata and asset set.

No real account, live database, deployment or promotion gate changed. Rollout still needs independent review, the complete-suite comparison, and separate approval. Worker-first activation is required.

Independent review found a native MVP stale-supply overwrite: changes in a second tab to packed speed items or element converters were not part of the original encounter comparison. The updated restart and settlement checks compare all carried supply types for both v5 and v6. The v5 and v6 native tests change a converter after the fight and verify settlement cannot overwrite it, then settle against the matching save. A disposable rollback test loads the exact #196 Worker code against the same test database and verifies it fails closed on v6 reads, writes and deletes, then restoring the new reader returns the identical checkpoint and envelope.

The follow-up now compares active supply effects as well as counts; the regression keeps the same counts but changes the haste duration and proves the newer effect is preserved. Both v5 and v6 fixtures reject mutation and then settle normally after restoring the matching snapshot. The live-catalog comparison checked all 152 skills whose maximum rank or availability expanded: all are gated above the prior live cap. The new skill entries use existing genuine-client icon routes where exact new art is unavailable, and all catalog flourishes resolve to implemented effects.

Exported Pages build booted in Chromium with two Novices, with no failed requests or client errors. Both widths also passed the existing 500/50/100 travel-pack test. Seven additional browser checks covered field restock, skill training and filtering, and the separate Warlock active/buff bars. These are local passes. The broad suite was not universally green: the comparison with #196 should distinguish inherited test failures from new regressions before recommending release. Missing checkout assets and tools affected the first broad run; the targeted reruns hydrate tracked fixtures before comparison.

A complete side-by-side run of 510 tests on the integrated candidate
(66a57ec, with docs-only 0494ceb) and the equivalent deployed #196 tree
gave 462 passes / 48 failures in the candidate versus 461 / 49 on #196.
Every candidate failure name also occurred on #196 in this comparison;
the skill-row explanation/gate-state test passed only in the candidate.
This is a comparative gate, not a clean whole-project suite. The class
audit was also rerun: all 57 classes had enough legal ranks and no
sampled preset left points unspent at its checked checkpoints.

## Production sequence after owner approval

1. Reconfirm the production branch/Worker, exact diff, and the deployed
   environment's existing binding names and flags. No D1 schema migration
   or manual edits to accounts or saves are required.
2. Deploy the compatible Worker with admission to *new* expanded carry
   and rank rows off. Leave the existing v5 travel, card and MVP settings
   untouched. Verify public health and the live Pages entry point. If an
   authorized disposable production slot is available, check the old
   Pages protocol against it before enabling admission. Otherwise use
   the exact code rehearsal and report production write verification as
   unverified; do not use the owner's slot for a test.
3. Release the reviewed Pages revision, verify its public build marker and
   asset loading, and then enable negotiated rank/carry admission. Verify
   the authorized signed-in readback if available. Keep strict promotion
   blocking off. No planned reward tuning belongs in this change.
4. If an issue appears after any v6 writes, pause admission for new rows
   while keeping the v6-aware Worker and Pages reader available. Do not
   put the pre-v6 Worker back in front of upgraded saves, and do not roll
   the client back to a version that cannot open them.
