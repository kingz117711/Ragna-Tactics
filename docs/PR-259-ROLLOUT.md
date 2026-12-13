# Equipment balance rollout
- Kronos and Staff of Destruction retain their existing catalog IDs, base MATK
  and weapon levels. They are hunt gear, not stock the merchant can sell. Dea
  Staff (Lv. 50) and Soul Staff (Lv. 80) fill the shop slots using separate
  progression IDs. An existing unslotted Kronos retains zero slots (including
  when the stored instance contains an empty cards array).
- Normal enchanting rolls three distinct lines from the new combined pool of
  attributes and flat combat values; percentage specialties stay on line four.
  Existing applied rolls are not rewritten. Pay to preview a reroll, then Apply
  to replace the current enchant or Keep current to discard the preview without
  changing the current enchant. A previously paid preview remains settleable.
- Deploy the reader-compatible Worker, then the Pages build. Enable
  GEAR_ENCHANT_MIXED_V1=1 on that Worker to use the new pool for fresh rerolls.
  Retain the existing pilot/admission settings. This needs no player-save
  migration and no bulk replacement. To pause fresh mixed rolls, disable the
  flag without removing the compatible reader. Fresh rolls use the previous
  slot-specific pool even on updated Pages; accepted and pending primary or
  mixed rolls still open and settle as paid. Do not roll back to a Worker that cannot read mixed rolls after
  the flag has been enabled.


## Local compatibility checks
- Baseline: 956900aee13671d2bcad34afaf5203c72ca3ac2d (Hearth Hall selected pose).
  Do not change the separate Earlier Job rollout flag during this balance release.
- A mixed roll remains protected on a resting Tavern guest. A client without the
  mixed reader can neither read, overwrite nor delete the affected checkpoint.
  Updated readers can still recall the guest and settle paid previews while
  issuance is paused.
- Verify the bundled Worker locally: set `RT_SOLO_WORKER_BUNDLE` to the
  esbuild-produced ESM of `cloudflare/entry.js`, make Miniflare available (or set
  `RT_CARRY_MINIFLARE` to its entry), and run
  `node --test tests/tavern-mixed-enchant-workerd.test.mjs`.
  Separately exercise the Tavern and Thanatos browser smoke tests.
