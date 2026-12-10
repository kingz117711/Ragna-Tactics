# Three-line field-material enchanting pilot

All gear tiers have exactly three normal lines. A rare special enchant adds
a separate fourth line; it never uses up a normal line. On an accepted
reroll, all four results are replaced, so a miss removes the special.
Rejecting the whole preview keeps the old result; there is no automatic
carryover of just the rare line. Display that loss before confirmation.
The local paid-roll model uses a flat 5% chance and a guaranteed random
special on the 50th paid attempt after 49 misses on that item. Rate and
material affordability still need field testing before release. The
counter resets when a special is rolled, even if its preview is declined;
a rejected miss still counts and spent Dust is not refunded.

The [Origin Global enchant guide](https://roo-global.gitbook.io/guide/game-wiki/enchanting)
and its in-game option screenshots distinguish ordinary and powerful options.
The weapon screen shows Sharp (crit and crit damage), Fighting Spirit
(melee physical damage and ATK), Ranger (ranged damage and ATK), and Magic
Burst (magic damage and MATK). The armor preview includes Shining (maximum
HP and healing received), and the defensive preview includes Fortifier
(DEF and HP). The guide describes lock protection across rerolls and a
guaranteed random special at attempt 50 in that version. Those are references,
not live Tactics mechanics. Tactics uses field materials instead of Mora
Coins and separate equipment-level ranges. The Tactics options are Razor
Focus, Iron Force, Farshot, Aether Surge, Lifebloom and Stoneguard. No
lock is enabled in this prototype. Pity guarantees a special of a random
valid type and rank, not a named special or a maximum roll.

The draft weapon ATK ranges at levels 1, 50, 90, 115 and 140 are 3–8, 6–14,
10–22, 14–30 and 18–40. Only normal lines scale by equipment level. All gear levels roll the same
special ranks 1–4 with equal odds per rank once a special is rolled.
Show the name and rank together (for example, Razor Focus · Rank 4).
Higher ranks give stronger effects; pity does not change the rank odds.
Validate complete builds before wiring the combat effects. The existing
footwear cap, base stats, set effects and card sockets remain separate.

Use one field material. Ordinary kills have a chance; elite, miniboss,
and MVP rewards increase. The draft per 100 eligible kills is 2, 40, 400
and 1,200 expected Dust respectively, but actual time matters: an MVP is
not repeatable at an ordinary monster's cadence. Do not tune drop rates
before comparing Dust per hour on real solo and party routes. Keep
existing gear, card, ore, zeny, and XP rates untouched. Preserve verified
once-per-owner Solo MVP award semantics.

## Boss gear

The 10 curated Field MVP pools contain 24 distinct items: 16 with one
card socket and eight with none. This explains why removing free random
rolls without a replacement identity would reduce some boss rewards
to ordinary base gear. Give selected signature boss pieces stronger
base output, a role-relevant set effect, or an extra socket; do not widen
every item at once. First compare Dark Lord's Staff of Destruction
(currently one socket), Detardeurus's Jormungand (currently none), and
same-purpose progression weapons at equal refine, with and without
a second card. The enchant budget is shared by both sources; bosses
do not need exclusive stronger enchant ranges at the same tier.
Audit multi-hit, crit and boss-damage card caps before adding sockets.

## Integration and rollout gates

- Show all three lines at the Forge, the eligible bonuses and ranges for
  the selected item, material cost, and separate before/after stats.
  Show whether the reroll would lose the special. Allow rejecting the
  whole result, not mixing old and new lines. Define a bounded improvement
  or adjust material costs only after measuring the actual time-to-target.
- Keep existing random bonuses, cards, item identity, refine and locks
  intact. A legacy item's optional conversion must show which random
  lines it replaces and require confirmation; no layering legacy rolls
  and enchants. Built-in base and set bonuses never get replaced.
- Implement versioned save reads and writes for bag, equipped and MVP
  reward paths before turning on loot or enchant writes. Verify old
  client rejection, save/readback, and retry safety; no account or live
  loot changes in this rules-only branch. Only then switch new random
  bonus drops to plain loot, in the same release as the usable Forge.

### Save transaction checkpoint

The candidate transaction now resolves a unique equipment UID across the
bag and all characters, matches its catalog ID, and writes the pending roll,
pity counter, and shared Dust debit into one returned save snapshot. Moving
the item from bag to equipped between roll and accept retains the preview.
Legacy rolled items are rejected without spending anything until a separate
conversion flow is designed. Tests use the actual bag and character record
shape, but the game and server do not call this transaction yet.

Next: version and strictly validate the enchant fields and the Dust balance
in the production save schema, then commit these mutations through the
existing authoritative revision check. An item sequence alone does not
serialize concurrent requests against the same account balance; a stale
revision must fail without showing a new roll. Only then connect the Forge
screen and test save/reload and concurrent attempts against a local Worker.

### Origin cross-check and first boss set pass

The [Origin Global armor build example](https://roo-global.gitbook.io/guide/job-guide/archer/archer-lv1-70)
documents bonuses for wearing named matching pieces. The
[enchant guide](https://roo-global.gitbook.io/guide/game-wiki/enchanting)
has a distinct enchant-level progression and character-linked transfer.
Tactics deliberately keeps a universal rank pool and binds paid previews
to an item copy. It does not import Origin's enchant-level gates, transfer
or locking. Set bonuses are separate from all three normal lines and the
fourth special; rerolling does not touch them.

Initial local pairs use gear already in the corresponding Field MVP pools:
- Warlord’s Bulwark: Orc Lord’s Meteo Plate Armor and Valkyrja’s Shield;
  DEF +5%, Max HP +4%.
- Dreadguard: Dark Lord’s Shield of Death and Diabolus Armor;
  DEF +8%, Max HP +5%.
- Spellscale: Detardeurus’s Jormungand and Dragon Breath;
  MATK +6%, magic damage +4%.

The Forge preview shows the active state, required gear and set bonuses
separately from the current and proposed rolls. Existing sets, source pools,
sockets, refinement and equipment stats are unchanged. These three pairs
are an initial comparison, not a completed rebalance of all boss gear.
The preview does not expose a paid button before the Worker save path exists.

### Accessory pairs

Armory role sets use armor, garment and footwear. They are independent of the
two-trinket pair. The armory pair is universal — any class, either accessory
slot — and grows every rung: basic CRIT, skill CRIT, an ATK/MATK share and
attack interval, from +4 ATK/MATK, 3 crit and 4 skill crit at Lv. 10 to +9
ATK/MATK, 6 crit and 8 skill crit at Lv. 150. Duplicates and mixed tiers
cannot complete a pair; a pair runs alongside a body set. Six Forge trinkets
(two each at Lv. 100, 120 and 140) add extra stats and stay behind the
cumulative v7 save gate, so a save that has never seen one keeps the older
catalogue. The first pass's Quickstep, Keenstrike, Spellburst, Ironward and
Mercywell pieces remain only as equip-only legacy records.

The armory pieces enter that rung's loot pool, not Zeny shops above Lv. 80.
Overall per-kill gear roll rates are unchanged. No inscription system
or other extra upgrade currency is included.

### Protected save route checkpoint

The cumulative v4 account route reads a marked v7 save even after the
single-account paid pilot is paused. The paid endpoint is fail-closed and
must be enabled for the exact pilot account and a server-owned positive
Dust price. The server rolls and commits against the exact signed-in save
checkpoint; a concurrent or repeated request does not spend again or return
an uncommitted preview. Current-client ordinary saves preserve the paid
records and Dust, and an older client cannot read or overwrite a marked
save. Solo MVP settlement retains the marker. Browser transport negotiates
the new route when offered; no Forge payment button is active yet.

Tests with a local SQLite database exercise the actual Worker handler, save
encoder/decoder and browser transport. Source for Dust, production cost,
combat effect consumers, and Forge confirmation/recovery UI are still
release gates. The fixtures seed Dust directly; that is not a player
acquisition path.

Isolated Workerd/D1 also verified two competing requests charge exactly
once, a fresh read restores the pending preview, and switching off paid
admission keeps the saved slot readable. In the wider local regression
run, 96/98 passed; the two persistence failures reproduced unchanged on
the preceding commit (old boss HP migration and invalid job fixture).

### Forge controls, combat and Dust prototype

The signed-in Forge shows the exact Dust price and a paid preview with
**Apply new roll** or **Keep current roll**. A preview cannot confer stats.
The frontend confirms the existing save before charging and reads back the
exact resulting checkpoint before displaying the proposed or applied roll.
If a response is lost, reload recovers the cloud result without resending
the purchase. Pausing new purchases does not prevent settling a pending roll.
Until there is a separate sale transaction, gear with a paid history is
protected from both single and bulk sale.

Accepted lines feed normal and boss combat through the common stats path.
Melee/ranged percentages apply only to the appropriate physical portion of
an attack; Aether Surge scales spells. Lifebloom increases direct healing
received, not outgoing healing, passive recovery, or consumables. Existing
armor and accessory set effects remain independent.

The isolated native Solo MVP settlement paid 12 Dust on a verified Drake
clear, once. Replaying the settlement returned the same receipt and did
not grant any more Dust or advance the checkpoint. This pilot is inactive
by default and verifies the account and cumulative reader. It does not use
a new DB table or a separate write for Dust.

The field sampler counts real normal, elite and miniboss deaths without
mutating the save, inventory or combat/drop RNG. This is for measuring
draft yield only; it does not yet award spendable Dust. In an initial
one-hour Lv. 18 solo Meadow simulation, 1,260 normal, 78 elite and six
miniboss kills would have given 33, 32 and 24 Dust respectively. A poorly
equipped Lv. 55 solo Geffen run went down and would have earned 12 Dust.
Therefore the 3-Dust fixture price is not a balance recommendation.
Safe field award integration, longer route comparisons, retirement of
new random drop affixes and independent review remain release gates.

Verification: 41 focused tests passed (combat, economy protection, RNG and
paid roll rules); four additional Forge recovery/isolated Workerd tests
passed; isolated native Solo MVP replay passed. Chromium at 1440px applied
a roll from the real app; at 390px a deliberately dropped response recovered
the preview after reload and kept the current item without a second charge.
These used disposable accounts and local D1, not production.

Other one-hour solo samples, same seed 76 and basic attacks: Lv. 55 Geffen
with a +7 level-55 greatsword stayed up (1,155 normal and 117 elite kills,
67 projected Dust); Lv. 99 Magma 2F with a +7 level-90 greatsword went
down (33 normal kills, 0 projected Dust); Lv. 145 Biolabs Crucible with
a +14 level-140 katar stayed active (125 normal and 11 elite kills, 9
projected Dust). These intentionally simple solo fixtures show why a
single price based on the Meadow run is premature. They are not geared
five-character or offline route forecasts.

### Field Dust collection candidate

The field simulator counts normal, elite and miniboss kills in both active
play and offline catch-up. It stores three compact counters with the same
regular save already used for EXP and gear. At the Forge, **Collect field
Dust** rolls the existing draft rates on the Worker and commits the Dust and
the consumed totals in one checkpoint. It uses no per-kill writes, extra
database tables or event logs; concurrent claims and reloads cannot grant
the same kills twice. A missed roll is also consumed, so reloading cannot
reroll it. The initial pilot is tied to the authorized account.

Important trust boundary: ordinary field kills are simulated by the browser,
as they are for existing EXP and loot. Safe shape, monotonicity, ownership,
caps, previous checkpoint, time and consistency with existing kill milestones
are validated, and random draws and balances are server-owned. This is **not**
an authoritative proof of each kill like Solo MVP combat. Review that
distinction before broadening beyond the isolated pilot. Mass AoE and
multi-hour catch-up are permitted within a broad rate check.

A separate, default-off pilot switch makes future field and verified MVP
drops plain, never deleting existing affixes. It still consumes the old
random draws before dropping a plain item, so separate loot does not shift.
Legacy Fleet rolls remain on existing footwear; new footwear keeps innate
walk speed and can use the Forge. Set bonuses, native stats and card slots
remain independent of the drop switch. The three-Dust fixture price is
not the final price. At 5% with a guarantee on attempt 50, the average is
about 18.46 rolls per special (type and rank still random).

### Boss gear role check

At Lv. 90 in the same caster build (same attributes, +7 on refinable gear,
no cards or enchant rolls), the spell power index is 3,450 for the
Vanguard Staff with full Spellweave, 3,512 for Staff of Destruction with
full Spellweave, and 3,617 for Jormungand with full Spellscale after the
adjustment. The latter is roughly 5% ahead of Vanguard as a two-piece
option. It loses that lead without Dragon Breath. Jormungand gets 310
base MATK (was 280) and one card socket (was none), with the same item ID,
source and sprite. It is not sold for Zeny. This is a stat comparison,
not a DPS ranking across skills or all gear levels.

The two tank boss pairs already distinguish themselves from same-level
Stoneward: at the same attributes and +7 where possible, they offer
335 or 414 DEF versus 255, while Stoneward holds the highest HP in the
sample. Those two pairs retain the original candidate values.

### Local pricing recommendation: 25 Dust per roll

Use the explicit server price of **25 Dust**, independent of equipment level.
Keep the special at **5%**, with a guarantee on the 50th attempt after 49 misses.
That means about **462 Dust** on average for any special and no more than
**1,250 Dust**; it doesn't guarantee a specific effect or rank. Balance
the Dust yield rather than secretly changing the user's agreed special odds.

The final local Dust rates are 2% ×1 normal, 10% ×2 elite (down from the
20% draft), ×4 guaranteed miniboss, and ×12 guaranteed verified MVP.
A team over 30 levels above a field's listed maximum keeps about 25% of
ordinary field Dust checks; exactly 30 levels above is not penalized.
Ordinary loot, EXP and combat use their original RNG and are unchanged.

The [route evidence](FORGE-DUST-ROUTE-EVIDENCE.json) records 16 matched
active/offline pairs, each using 15 minutes of actual combat, two seeds,
four routes and solo/five-person rosters. The 15-minute combat logs used
the original trial rate; projected Dust below is recalculated from their
recorded kill classes at the candidate rate. None of those four fixtures
triggers the overlevel rule. The after-adjustment legacy-area test and the
four-hour soak ran the candidate rate directly.

| Route | Solo Dust/hour | Five-character Dust/hour | Solo minutes/roll | Five-character minutes/roll |
|---|---:|---:|---:|---:|
| Meadow (Lv.25) | 38–41 | 32–77 | 36–40 | 19–47 |
| Geffen (Lv.55) | 40–57 | 90–112 | 26–38 | 13–17 |
| Nogg 2F (Lv.108) | 34–35 | 194–203 | 43–44 | 7–8 |
| Vanguard Airlock (Lv.145) | 27–31 | 110–126 | 49–55 | 12–14 |

A Lv.108 five-character Nogg 2F squad ran four hours offline with no
refills. It recorded 15,594 kills and an expected **773 Dust**, or **30.9
rolls** at 25 each. It consumed 1,500 blue and 11 red potions from the
stocked team. Those are fixture numbers, not a guarantee every party can
sustain them. Three compact counters and reward processing under the
20,000-trial claim limit sufficed for this soak.

A Lv.145 team in Meadow produced **264 Dust/hour projected** before the
overlevel credit adjustment, and **57 Dust/hour projected** afterward in
the same ten-minute test. The total 1,188 kills, Zeny, EXP, ore, cards and
gear matched before and after. The rule doesn't remove starter-area Dust.

The Forge now shows pending kill checks and lets the player collect while
all adventurers are deployed; paying to enchant still requires the Forge's
camp character. The away report mentions new pending checks rather than
claiming a Dust amount before the server has rolled it. Forge writes
preserve an existing gzip checkpoint to avoid inflating compressed saves.

Release sequencing: keep the field, plain-drop and MVP Dust switches off
for the reader-first deployment; check the build privately and complete
independent review. Any pilot enable requires exact release approval and
explicit server account/price settings, including
`GEAR_ENCHANT_DUST_COST=25`. Disabling the switches must retain reading
marked saves and settling already-paid previews.

### Dec 8 pre-release checks

Verified the first-checkpoint guard: the app leaves ordinary loot alone
and only starts field Dust tracking after the server confirms a save.
Rechecked the Forge and cloud recovery at desktop and mobile sizes, and
the isolated Worker/D1 claim and native MVP reward tests passed.

The Dancer follow-up is a separate candidate based on the last verified
production commit. A combined candidate preserves both Crit inputs and
passed 257 targeted tests, plus a production-style static build check.
Repository and live service remain untouched beyond the local branches.

Review note: the cumulative reader can go out first, but the final
Worker also runs native MVP combat from shared gear/class data. Use a
reader-only build with the old combat effect configuration if separating
the Worker and Pages rollout, or verify a coordinated switch. Simply
turning off the Dust flags does not remove coded-in set bonuses. Do not
activate field/plain/MVP awards or modify any live save before approval.

**Forge copy check:** the preview now says pity is tracked on the selected
item, and it guarantees no specific type or rank. If applying a preview
would remove a special, the warning says to choose Keep to preserve the
fourth line. Browser regression at 390 px confirmed Keep retained a Rank 4
special, +7 refinement and the socketed card in the cloud save. Desktop
and mobile recovery passed; the odds, Dust price and Worker are unchanged.

### Release candidate: equipment and save overlap checks

- The catalog audit covers every selectable job and preset. Every weapon-using
  preset has a legal matched rung at all eight armory tiers, and an unowned
  rung is never auto-sold. The six role sets and the trinket pair for each rung
  sit in that rung's own field band (Lv. 5/25/45/75/95/115/130/145+), with
  Crucible Ring and Biolabs 3F as the two approved Lv. 150 overrides. This
  verifies availability, not time to complete a set.
- The routine suite now includes the native boss-pair equip/remove/reload
  regression and checks Spellscale's final 9% bonus and Jormungand socket.
- Isolated Workerd/D1 verifies that with Forge paused the live-version save
  API still reads and writes an existing v6 save without upgrading its format;
  reads do not write. The existing v7 test verifies the paid preview survives
  pausing and can still be settled. These do not verify a live deployment.
- The complete candidate's Pages build boots in Chromium; its Worker
  packages without deployment. Neither check establishes combat parity
  during a mixed-version rollout. Check that separately before switching
  live. No pilot flag, production save or live deployment was changed.

### Isolated Solo MVP rollout rehearsal

Using the live #197 source for the first Worker and foreground session
client, started and advanced Drake, then switched to the candidate Worker
on the same test D1 database with Forge off. The old client reopened the same
attempt at full boss HP; the old fight token could not advance the restarted
fight. The old client completed the restarted fight, got one confirmed
settlement, and reread its save. The separate candidate-mode check passed
with the Forge pilot on. The six baseline native replay fixtures also
cleared with identical duration on both revisions (4.3, 72.9, 168.9, 1.9,
507.2 and 619.3 seconds in the order printed by the replay test). These
are compatibility fixtures, not new balance goals or proof of identical
stats when wearing the new gear sets.

Reproduce with the local `tests/mvp-release-entry.test.mjs`, setting
`RT_SOLO_CLIENT_ROOT` to a checkout of #197, plus
`RT_SOLO_NATIVE_HANDOFF=1 RT_SOLO_EXPANDED_CARRY=1 RT_SOLO_EXPANDED_RANKS=1`.
Leave the Forge switches off through any live overlap; the verified restart
is the expected handling of unfinished Solo MVP fights if the Worker
discards its active in-memory fight. This did not deploy anything.

### Gear catalog compatibility fix

Live #197 cannot decode a save containing an Ironward/Mercywell piece or
a newly socketed Jormungand. Unconditionally adding these to combat made
a default-off Forge deploy unsafe during a mixed-version rollout. The new
catalog is now default-off behind `GEAR_CATALOG_V7` for the configured
pilot account. This flag is separate from paid rolls and field Dust;
do not enable it until the cumulative reader is deployed and verified.

Live and away rewards use the same old progression pool while paused;
authoritative native MVP settlement also requires the updated client
wire before using the new pool. Only a compatible, cloud-confirmed client
can add the new staff socket or grant the new gear. Removing an existing
card remains possible. A new piece (owned, equipped or discovered) or the
new socket forces the v7 save marker. Pausing acquisition does not
downgrade marked saves.

The old client's simulated MVP resumed and settled with the catalog off.
Isolated Workerd/D1 upgraded an existing checkpoint with the new equipment,
then paused the catalog. The current reader retained the ring and exact
socketed card, while the old-client route and old #197 Worker refused to
replace the upgraded checkpoint. No account, flag or rollout was changed
in production.

The second pause check covers a tab left open after opting in. A paused
catalog now accepts moving or selling owned pieces and removing an existing
card, but rejects additions even on a previously marked v7 save. An old
in-flight Solo MVP client also cannot settle against a newly marked save.
The updated client can still settle and read the same attempt once.

### Owner-only pilot admission on a restricted deployment credential

The optional `GEAR_ENCHANT_PILOT_OWNER_USERNAME` checks the authenticated
username against the already configured `GM_OWNER_MONITOR_ID`. Both must
match; this option cannot admit a new account just because it registered that
name. When a specific `GEAR_ENCHANT_PILOT_USER_ID` is configured it remains
authoritative and the username option is ignored. Neither identity check
enables the feature by itself. Native Solo MVP receives the authenticated
account name from the Worker, not from the browser request. The production
slot does not need to be read or written to configure this gate.

### Interrupted roll confirmation (Dec 8)

With a disposable signed-in save, the paid roll committed but the first
checkpoint read was interrupted. The released client reproduced the
reported symptom: a permanent safety pause until reload, with no roll
shown. The candidate retries the checkpoint read once after a transient
failure, within two six-second read windows, and still validates the
exact receipt and save digest. It never repeats the paid POST. Missing
write acknowledgments, rejected readers, and mismatched saves retain
the existing pause/reload protection. Desktop browser regression now
recovers the interrupted read and applies the roll with the original
number of paid calls; the phone still recovers through reload when the
write acknowledgment is deliberately lost. This is one confirmed way to
reproduce the symptom, not evidence of what happened in the live account.

Wai Kit later identified fast repeated clicks on **Apply new roll**. The
same candidate now locks all Forge actions immediately on the first
click, before the save can start. The winning button shows its in-flight
action, and repeated/conflicting clicks do not enqueue work or replace
the chosen action. The desktop browser test submits 15 repeated Apply
and Keep clicks against a slow settlement and interrupts the first
settlement readback; it must still record only one settlement.
