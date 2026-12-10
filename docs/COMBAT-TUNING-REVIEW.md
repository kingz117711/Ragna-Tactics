# Combat tuning: one review build, not a production release

Base: the verified #243 production tree, commit
`1fccbfb36ede74ffd9e6f16f404711c5b6dd64e9`. Keep this review isolated. Use a
fresh local test slot or an exported fixture; do not sign Demonz into a preview.

## What changed

- Real damage uses a stable encounter unit, shared by applied outgoing damage and
  target HP. This makes the absolute numbers grow without making gear level,
  party size, or a player's current output secretly change enemy HP. Ability
  damage is independently shaped by skill role, training rank, and equipped
  weapon tier and refine; native cards, enchantments, conditions, elemental
  matchups and crit still apply.
- Publisher percentages are reference inputs, not direct imports. The two
  games have different stat systems. Explicit Global Origin sources are
  recorded per compatible skill in `src/combat-origin-reference.json`; for
  the remaining skills the role ledger labels the Tactics adaptation by shape
  and role. Aimed Bolt is not labeled as an exact Origin skill counterpart.
  Utility, setup, healing and passives retain their native effects except for
  the listed healing-policy and selective buff changes. No universal damage
  floor, fake popup multiplier, or 1m shortcut.
- Ordinary HP and attack share one per-species map table based on resolved
  cast probes and incoming pressure. Preserve forgiving levels below 30.
  Weapon upgrades increase player output; the target has the same stats for
  both the older and upgraded weapon. An armored character may need materially
  fewer HP potions even when kills per minute barely changes.
- Auto Heal uses the configured HP threshold on both selection and resolution.
  Manual Heal stays available below full health. No global SP-stat change;
  short controlled runs distinguish start SP, minimum SP, casts, and potions.
- Bosses keep their existing encounter scripts and encounter-specific incoming
  pressure. The relative HP budget is separate from field monsters, and built
  from fixed encounter tiers. Field MVPs and minibosses are excluded from the
  ordinary overwrite. Damage packets and multi-hit totals are unchanged as a
  presentation protocol; the final receipt or a finishing hit can add a short
  camera impulse when shake and motion settings allow it. No hit-stop, render
  code in the simulation, new audio mapping, or frame-pacing changes.

## Reproduce in a separate checkout

1. In a new branch or worktree from #243, `git apply combat-tuning-review.patch`.
2. `npm ci`, then `node scripts/offline-worker-compat.mjs`.
3. `node --test tests/combat-tuning-bundle.test.js`, `npm run build`, and
   `npm run test:build` (Playwright Chromium is required for the last check).
4. Start a local review with `npm start`; do not connect the production account.

Use the paired CSVs rather than raw stat-sheet ATK. Cast measures are isolated
real simulation HP reductions under the named fixture, not a maximum possible
kill or damage promise. The 35-second all-map runs are navigation/combat smoke
checks; the 75-second matched runs span curated routes and three equipment
stages. Long endgame rows have right-censored results: a blank first-upgrade
value means no strictly higher wearable Armory tier for that slot/kind was seen
within 600 seconds. It does not mean the route has no useful rewards. Treat the
small observed drop counts as directional evidence, not a new drop-rate target.
An unmodified healer/support loadout is not expected to match a dedicated DPS
loadout, and resistance, miss rates, and damage-over-time create documented
cast outliers. The review does not claim an exact Origin replica.

Origin references: [Global balance notes](https://roglobal.com/news/1221),
[Global skill notes](https://roglobal.com/news/1183), and
[Origin stats and SP guide](https://roo-global.gitbook.io/guide/game-wiki/stats).

## Pass 2: Crucible and weapon fairness

Crucible ordinary attack bases are 610 / 593 / 690 for Kathryne / Cecil /
Seyren; the first review used 813 / 791 / 908. We did not change their HP,
the mob tables of other maps, drop rolls, or any boss script in this pass.
The skill progression increment uses a valid weapon's tier, falling back
to its equip level. The item still keeps its native base stats, legal
refinement, sockets, and set effects. Forge produces insignias, not matching
endgame main-hand weapons in the current catalog; the Laboratory insignia
test actually crafts and equips the available supporting piece.

- Seeded paired farming: `scripts/review-crucible-farming.mjs`. Reproduce
  the 15-minute comparisons with `RT_COMPARE_BASE` pointing at an absolute
  checkout of #243, first review or this review (defaults to this review).
  Six seeds are the paired set, and four more were held out. The assay
  tracks deaths, time of depletion, material/card counts, first strictly
  higher wearable Armory tier, raw purse changes minus potion replacement,
  and hypothetical resale separately. A missing potion stack means zero
  potions carried, not missing data or zero consumption. Lv. 150 on-tier
  gear cannot roll a strictly higher tier under that definition.
- Weapon probes: `scripts/review-endgame-weapons.mjs`, same level,
  target, legal weapon class, skill, and refine where applicable.
- Native MVP smoke: `scripts/review-mvp-native.mjs`, same save fixture and
  seed for live and candidate, second-by-second scripted manual controls.
  The synthetic Drake fixture is a mechanics smoke, not an on-level
  fight-length claim. The pass-two tuning failed the Thanatos replay. Pass three restores the
  proven relative boss HP and proactive healing only for Thanatos; the bigger actual
  damage numbers and field healing correction remain. Deployment is not part of the review.

Export includes CSV measurements for this pass. It does not replace the
full-map calibration archive from the first review.

## Pass 3: Boss isolation and extended validation

Two dedicated encounters have scoped compatibility rules. Thanatos keeps its
previous encounter-relative HP and proactive healing. Eremes keeps its prior
relative HP, healing and player damage budget in that boss fight. Both retain
the real shared high-number unit. Normal fields still use the Auto-Heal
threshold and the new skill/gear progression. Seal timers, rewards, raid
geometry, and victory conditions are unchanged.

The validation runs as one batch: matched native boss versions, 32-minute
farming on adjacent routes, a four-hour catch-up parity check, and ordinary
regression tests. It uses synthetic, disposable fixtures only. It does not
use any live slot, Cloudflare data, or production settings.

### Reproducing the extended evidence

- Farming: `scripts/review-extended-farming.mjs`; default seeds are 337
  and 733. On-tier and previous-tier setups carry the same legal
  500 Red and 500 Blue starting stock. It separately logs when a run reaches
  120 HP potions used so the results also show the lighter-loadout pressure.
  Base/job EXP deltas are raw checkpoint balances, not cumulative EXP
  across level-ups; use the recorded level gains as the progression signal.
  Gear resale is hypothetical and counted separately from pocket Zeny.
- Bosses: `scripts/review-mvp-matrix.mjs`. The fixture module gained
  optional level and lineup overrides for the matrix. Apply those same
  fixture-only changes to a clean #243 comparison checkout, or use the
  packaged results. Native controls handle movement, warnings, retreats and
  seal assignments, not edited monster or player HP.
- For live-source comparisons set `RT_COMPARE_BASE` to the comparison
  checkout. For parallel jobs, use `RT_GROUPS`/`RT_GROUP` for farm and
  `RT_BOSS_GROUPS`/`RT_BOSS_GROUP` for bosses (zero-based group indices).
- Four-hour catch-up: generate compat modules first with
  `node scripts/offline-worker-compat.mjs`, then run
  `node scripts/review-four-hour-offline.mjs`. This is simulation and
  checkpoint parity, not a timed real-account Safari login.
