# Origin-guided progression: approved build queue
Owner requirements, 7 Dec 2026. Ragnarok Origin is the reference for distinct builds,
conditional auto-casting and clear upgrade options; the numeric limits below are Tactics rules.
No production release without review and approval.

1. **Skills and promotion.** Every earned point must have a legal, meaningful spend
   before promotion. Give each class and promotion stage sufficient options and spending
   capacity, with 2–3 distinct, playable paths through each tree. Each guide allocates
   the whole budget using skills legal for the current stage; don't bank points for
   future jobs or skip the current stage's identity. No promote-anyway path. Keep
   learned ranks, choices and custom cast bars on existing saves. Enforce the gate in
   the actual promotion command only after guides and tests show it cannot strand players.
   Audit Novice explicitly without adding back removed skills.
2. **Restock and item comparison.** 100 of each carryable potion type per character,
   not 100 combined. A character can carry 100 Red and 100 Blue together. Voluntary
   retreat takes two seconds; don't change death, revive, or boss cooldowns. In the
   restock quote, use shared stock first and disclose the shortage and Zeny cost.
   Cancelled retreat never charges, reconnect cannot double-charge. Test older saves,
   every potion variant, offline use, party independence, and phone/desktop behavior.
   Separate base stats, random rolls, refining, cards and set effects in comparisons.
3. **Class paths.** Start with Gypsy, Clown and Assassin Cross as proposed; establish
   a legal opener, rotation, resource condition and fallback before adding skills.
   Validate builds across promotion with same-budget comparisons. Keep class strengths,
   including sustained GX and Sura burst; compare GX weapons at equal total investment.
4. **Movement and combat.** Prototype larger built-in footwear walking bonuses and
   rolled walking bonuses within a combined +50% footwear-only ceiling. Keep ASPD,
   attacks, pause/retreat timing and roots separate. Measure stacking, melee/ranged
   reach, party spacing and active/offline kills per hour before choosing tier values.
   Retest responsive attacks, potion use and levels 1–150 without flattening map roles.
5. **Loot last.** Preserve existing rolls, cards, refinements and locks. Compare
   equipment, material, card and sale-Zeny gains per hour after movement/combat settles.
   Consider tiered flat rolls and a limited progression-gear pilot only after results.

## Release gates
- Re-run the live-baseline audit at earliest promotion and job cap; cover terminal
  classes and the Novice starter. Compare guide output and actual legal capacity,
  including manual and mixed allocations, not just available points on an empty build.
- Test saves and existing characters. Never apply promotion requirements retroactively.
- Get Astra review of implementation and the evidence against this queue, then seek
  approval for a tested bundle. Verify public production after release.

## Initial baseline findings (production commit 0302be6)
Run `node scripts/audit-promotion-spending.mjs`; add `--spent-ancestors` for a
stress case that spends all possible ancestor points using real training actions,
prioritizing current-stage ranks after the authored guide. Use `--full` for
per-preset evidence. The stress path is deterministic, not exhaustive or live
player telemetry. The table below counts only stages with a next promotion.

| Fixture | Promotable preset cases per checkpoint | Short at earliest | Short at job cap |
| --- | ---: | ---: | ---: |
| Existing ancestor auto-training only | 103 | 4 | 11 |
| Train available ancestor ranks to stress the future gate | 103 | 33 | 53 |

The Novice starter used all nine unspent points with existing Basic Skill ranks
and already-known First Aid. With the existing ancestor guide, Star Gladiator
can spend only 46 of 49 available points even across its entire lineage at
promotion. Acolyte, Merchant and Taekwon can also run out of legal training at
the job cap. Therefore the new promotion requirement is not active in this
patch. Next: fix practical stage paths and their reachable ranks before adding
the enforcement.

## Save compatibility for the per-type potion limit
The last client validates each carried non-Red stack individually but also
rejects a save when all non-Red stacks together exceed 100. A newer client
allowing 100 Blue plus 100 Orange will cross that old reader's boundary.
Test a save containing all six full recovery stacks against the exact Worker
and a stale client. Preserve old Red totals accepted by the old reader; don't
silently truncate stock during migration. Don't enable the larger carry limit
until the stale-client write/read behavior is safe. Field utility boosts still
use shared stock and are not silently converted into carried recovery potions.

Astra reviewed the baseline audit and first retreat implementation. The audit
now reports missing presets and ancestor remainders, and supports a late target
after early ancestors with `--early-ancestors`. In the mixed stress sample,
33/103 earliest and 40/103 job-cap promotable cases lack sufficient reachable
ranks. Reports are evidence of current gaps, not a proof of every future route.
The retreat change is a two-second **base** for manual returns; existing card
modifiers still apply, and automatic emergency retreat keeps its three-second base.

## Usability worklist
Make frequent actions reachable from the screen that shows the problem, not
from a separate menu players have to remember. Keep the existing HUD, Quick
Skill and Party & Tactics layout unless a separate change is approved.

- Field Supply shows a named potion and its carried count, with Restock next
  to it. Travel Supplies offers the same action. Show carried, packed from
  shared stock, bought, exact Zeny, and resulting carry before confirming.
- Keep field returns deliberate and interruptible. Only buy after the same
  authorized cast completes; no charge on cancellation, bad quote, or tab
  restart. A follow-up must add explicit Resume this hunt and party restock
  without changing targets or accidentally issuing an MVP start.
- Gear: from a drop or inventory row, compare against the selected character
  before equipping; label base, bonuses, refine, sockets and set effects.
- Other follow-ups: full bag → protected selling preview; refine ore → Atlas
  source; discovered card → eligible equipment or Album; completed bounty →
  exact claim; learned rank → optional combo preview without replacing slots.
- Test the actual in-game journey at desktop and phone widths. Count clicks
  and check keyboard focus, text wrapping and error recovery. No release of
  the preliminary combined-cap restock slice as though it were the requested
  independent 100-per-type feature.

### Expanded carry checkpoint draft
Ship a capable Worker and matching reader with `POTION_CARRY_V1` off,
then enable the admission flag only after review and approval. V3-marked
saves require explicit carry negotiation on the existing V2 endpoint.
A newly negotiated save with more than 100 combined potions keeps that
marker even after consumption brings it below the limit. The ordinary
legacy shape remains readable when no migration is needed. Test old-client
reads, writes and deletes, new-client readback, and a Solo MVP clear with
full carry and a card win. Do not remove the protected marker or roll back
to a Worker that cannot read it after admission begins: pause new upgrades
with `POTION_CARRY_V1` only and keep the catalog reader available.

The isolated Worker tests confirm old V2 clients cannot read, overwrite or
delete expanded checkpoints, the new client reads all six full stacks back,
and disabling new upgrades does not remove existing access. A native
Drake win retained the marker and confirmed the new card. A separate
Baphomet attempt verified that changing carried supplies before restarting
does not reuse the obsolete pinned loadout. Astra identified the V3
catalog metadata hazard; the exact winning test covers the fix.

### Latest tested slices
- Signed-in desktop (1440px) and phone (390px) UI flows against disposable
  Worker/D1, with art stubbed: 100 Red and 100 Orange carried, restock 100
  Blue from the field, resume the same hunt area, Save & Leave, read the
  exact Zeny and three stacks back, and sign in again.
- The signed-in test exposed an existing normal-sync v1 fallback when an
  account had negotiated a protected v2 checkpoint. Use the same negotiated
  options as the other checkpoint paths. No production change yet.
- Resume is explicit and only for the restocked adventurer’s prior ordinary
  farming assignment. Active field MVP participants, boss missions, manual
  Hold, cancelled/copy casts and unrelated party members are excluded.
- Clown, Gypsy, Assassin Cross and Star Gladiator: eight existing build IDs
  have stage-appropriate guides, authored rank priorities and suggested
  rotations. This is guidance progress, not the full-balance or full-spend
  gate. Continue actual point capacity with skill and build playtests.

### First complete-budget pilots
Acolyte (healer/striker), Merchant (cart brawler/support) and Taekwon
(party/single-target/packs) now have seven tested draft paths that spend all
currently earned points at earliest promotion and at the job cap, including
a manual rank mixed into the plan. Angelus is a physical DEF buff, extra
Pushcart ranks strengthen Cart Revolution, and Kihop has a deliberately small
same-map party attack bonus. The character guide and planner use the same ranks.
No automatic promotion or global promotion lock has been added.

Ragnarok references: [RO Angelus](https://ro.gnjoy.asia/news/detail.php?id=663)
and [RO Taekwon Kihop](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=34).
The durations and multipliers are Tactics tuning, not copied Origin values.
The untouched production reader rejects all three example expanded skill
saves. Do not ship higher ranks until the cloud Worker blocks incompatible
reads/writes/deletes, the latest reader is verified, and MVP settlement keeps
the upgraded save marker. The rank compatibility helper and tests are the
next integration slice; V4 is reserved for this rather than overloading the
potion-only V3 reader. The skill and promotion changes remain unshipped.

### Expanded skill ranks: protected save candidate
Expanded skill ranks use a new versioned endpoint and retain an irreversible
marker on the existing account slot; there is no second save or migration write
on login. A stale endpoint cannot rewrite or remove it, and deliberate reset
of skills does not downgrade the marker. The server validates the changed rank
fields before a write. Expanded training (including offline auto-training)
requires a writable negotiated cloud session. Deploy the compatible Worker
before Pages, and pause new admissions without removing the compatible reader.
Keep both carry and catalog compatibility available with the skill protocol.

### Star Gladiator pilot
Two distinct paths cover the four legacy preset IDs without invalidating saved
build choices. Solar emphasizes pack damage; Stellar emphasizes priority-target
damage. Lunar Comfort brings a separate defensive investment. All four preset
IDs exhaust the budget at earliest promotion and at job cap with mixed manual
training. Real-cast checks isolate the pack, single-target and defence effects.
The expanded ranks must ship in the **first** compatible rank-catalog rollout;
if an earlier expanded catalog ever ships, use a new protected generation.
[Gravity's Taekwon Master overview](https://renewal.playragnarok.com/gameguide/classes_introduction.aspx?c=37)
informed the celestial identity, while the [Star Emperor stance kit](https://renewal.playragnarok.com/news/updatedetail.aspx?id=342&p=1)
stays with the later job. Tactics does not copy date, map or monster locking.

The latest stress sample has 18 hard-short promotable presets (seven jobs)
at the earliest threshold and cap, down from 22 before this pilot. This is not
a full coverage or balance sign-off. The Star Emperor Stellar follow-up test
also fails on unchanged production 0302be6 and is outside this Star Gladiator
slice. Global promotion gating remains off.

### Paladin pilot in progress
Tested Rapid Smiting with a required shield and tested Gloria Domini as
single-target Holy MATK damage. Both early Paladin guides keep their existing
preset IDs and list the skills the job can use now. The
[official class skills](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=27)
and [Renewal changes](https://renewal.playragnarok.com/news/updatedetail.aspx?id=320)
inform those roles; costs, ranges and output are Tactics tuning. Do not
ship this as a completed full-point Paladin kit: the support behavior and
remaining training capacity still need work.

A signed-in desktop and phone test trained Kihop, saved, logged out, and
confirmed the same rank after signing back in. A disposable winning Drake
fight preserved the expanded skill rank and supplies, awarded its one card,
and still allowed the compatible reader with new upgrades paused. No test
touched production or anyone's account. Repeat the same acceptance path for
any new catalog generation.

Paladin review follow-up: Devotion is not in either training plan until its
damage transfer is real. Shield Guardian's test checks all five hit events.
Holy Vanguard's automatic allocation favors INT/Dex, and Auto Gear chooses
the MATK Crusader sword rather than the inherited spear choice.

Paladin follow-up: Devotion now transfers only one share of a direct hit to
the nearby guardian; it respects cast-interruption protection, can down the
guardian, leaves unpaid damage on the original target, and does not absorb
the MVP's pressure pulse. Martyr’s Reckoning pays 6% max HP to land a
physical hit and refuses a self-KO. Both Paladin routes pass full-budget tests
with mixed manual training. The guide distinguishes suggested priorities from
the exact character-specific allocation and marks the optional shield attack.
The current strict mixed-ancestor audit still shorts 16 promotable preset
cases, across Clown, Gypsy, Champion, Whitesmith, Creator and Stalker. Continue
with Clown/Gypsy; do not enable the promotion gate. Nothing has shipped.

### Performer build in progress
Added shared Marionette Control, Gypsy's whip-only Arrow Vulcan and Gypsy
Tarot as playable skills, not filler ranks. The
[official performer skill list](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=30)
supplies the identities; the party DEX and predictable curse are Tactics
adaptations, not the official formulas. Focused coverage checks DEX transfer,
no self or weaker stacking, inherited skill persistence, three whip hits,
and target-centered Tarot curse. This is not yet a full performer build.
In the spent-ancestor sample at promotion both have 49 points available:
Clown has 40 legal lineage ranks (24 current-stage ranks); Gypsy has 50
lineage ranks (34 current-stage ranks). Their guides still leave points.
Next: more real class-stage choices, then budget and rotation tests. Do not
ship or enable the strict promotion gate before review.

### Expanded scope: every playable class
The owner confirmed the thin-kit standard applies to all 57 playable jobs,
including terminal jobs. See the reproducible [class-by-class coverage
audit](ALL-CLASS-SKILL-COVERAGE.md). Consider a job short when real playstyles
lack tools, even if inherited skills technically fill its point budget.
Novice still keeps First Aid and Basic Skill. Do not treat sufficient rank
capacity or a high count of presets as evidence of viable builds.

Clown's new Magic Strings rewards a musical-instrument support build without
shortening cooldowns or fixed windups. Native aimed-cast and derived-stat
tests verify the difference. This follows the casting-time role in the
[official Bard reference](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=16)
without importing its skill-delay reduction. It clears Clown's sampled hard
rank shortage, not its full build or guide requirements. Champion, Creator,
Stalker and Whitesmith have the largest remaining promotion-stage shortages;
terminal classes remain in scope and no strict gate is enabled.

### Champion candidate
Added Glacier Fist into a one-use, same-target Chain Crush Combo, Raging
Palm Strike with a normal-monster push, and Zen charges exclusive to Raging
Palm (not Sura's sphere pool). Kept Asura's existing calculation and tuning.
The two curated combat paths exhaust their budgets in focused tests across
all five old preset IDs, including mixed manual training. The combative
skills are adapted from the [official Champion skill guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=33);
Tactics controls, durations and numbers are not copied. No rollout.

### Creator candidate
The Field Chemist and Acid Specialist both spend their full sampled point
budgets. Acid Demonstration primes a targeted Corrosive Flask. Slim Potion
Pitcher heals nearby allies using SP, separately from carried supplies.
Cultivate Plant leaves a grounded heal patch without resurrection, and
Full Chemical Protection wards ordinary ranged hits rather than claiming
nonexistent gear breakage protection. Tests capture all four effects.
These are Tactics adaptations of the
[official Biochemist kit](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=31).
No production change.

### Stalker, Whitesmith and Shadow Chaser candidates
Stalker has dagger Ambush after Chase Walk, a finite melee parry and a
bow-only Triangle Shot. Guides distinguish the equipped weapon and the
alternate training choices. Full Strip exposes ordinary targets. Whitesmith
has moving Cart Momentum for one Cart Termination cast, and personal Maximum
Power Thrust for landed melee basics only. Existing skills keep their IDs.
[Stalker reference](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=32)
and [Mastersmith reference](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=24).

Shadow Chaser adds Chaos Panic, capped poison spread that cannot extend an
existing poison, a bounded dagger melee-triggered Ghost echo, and a manual
blink that cannot cross a wall. [Official Shadow Chaser skill list](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=50)
informed the identities. The dagger, bow, and control plans pass full
spending tests, as do the latest Clown and Gypsy plans. Those plans prioritize
the current job and have an explicit legal inherited fallback for excess points.

The fresh all-class audit found no hard promotion-stage rank shortage in its
sample. Thirteen terminal jobs still have a shortage and 32 other jobs still
need guide fixes; the test is not proof across every manual build or playstyle.
The next large gaps are Minstrel, Guillotine Cross, and Wanderer. The
promotion gate is still off, production is untouched, and any protected skill
changes belong in the first compatible catalog rollout.

### Minstrel and Wanderer candidates
Two full-budget roles per class passed at job cap with mixed training. Windmill
Rush strengthens physical basic hits; Moonlight Serenade boosts MATK; Lover
Symphony reduces magical field-MVP warnings and never auto-spends SP on
ordinary or physical encounters. Song of Mana aids SP recovery without free
refills; Echo Song cannot stack with Angelus, and manual Lullaby pauses up to
three ordinary enemies until they take damage. Mechanical tests and the
[official performer skill guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=48)
inform the Tactics versions. The latest all-class audit leaves eleven final
jobs with a tested rank shortage. Guillotine Cross has the largest remaining
gap, alongside the need for an equal-investment katar/dual-dagger comparison.

### Latest continuation
All three GX paths now exhaust the tested budgets. Weapon Blocking/Counter
Slash separates reactive play from sustained poison and katar charge
spending. The [GX refine-fee benchmark](GX-DUAL-DAGGERS.md) is not a full
build cost comparison and does not justify damage changes yet. Roles and
new protected ranks remain unshipped.

Started Soul Reaper with Esha, a one-soul attack that checks ordinary-only
slowing and leaves the existing Espa/Eswhoo chain intact. The
[official Soul Reaper update](https://renewal.playragnarok.com/news/updatedetail.aspx?id=342)
informs the identity; the stage still needs more distinct skills and complete
paths. Next: curse/utility paths and the remaining terminal-job rank gaps.
The 186-check regression passed through GX, four browser save/restock
scenarios passed, and the incremental Esha regression passed 50 checks.

### Soul Reaper and Super Novice continuation
Soul Reaper now has a same-target Soul Curse → Curse Explosion alternative to
Espa → Eswhoo. Neither chain opens the other. Curse openings expire, stay
caster-owned, and aren't persisted; new learned ranks are protected. Two
roles (Spirit Burst and Curse Support) use exact rotations through all four
existing preset IDs.

Super Novice has three distinct tested presets: melee weapon, elemental,
and party support. Bash requires a one-handed sword or dagger. Cold Bolt
slows ordinary targets; Blessing has an independent timer and never prolongs
a stronger attack buff. Guided presets keep alternate skills out of the
equipped rotation. Basic Novice is unchanged. These first-job-inspired
choices follow [the official Super Novice overview](https://renewal.playragnarok.com/gameguide/classes_supernovice.aspx);
the exact effects are Tactics adaptations.

The audit now shows eight terminal jobs with an observed rank shortage and
32 guide-only gaps. No promotion gate or live change. Falling Stars coverage
needed a durable target after damage tuning; the prior fixture killed its
target during the negative ownership check.

### Sura continuation
Dragon Combo opens Fallen Empire once on the same living target. Earth Shaker
slows ordinary targets without spending spheres or interrupting bosses.
The existing Asura coefficients and sphere attacks are unchanged. The
inherited Monk Asura preset now uses the current Sura Finisher's SP reserve
and damage, keeping its save ID. All eight selectable IDs are covered by
full-budget routes. The skill identities follow the
[official Sura skill guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=51).
Seven terminal rank gaps now remain; the next is Sorcerer.

### Sorcerer continuation
Warmer is a manual, floor-bound heal for living allies. Striking selects
one living ally and uses an independent ATK bonus rather than stacking or
extending other buffs. Vacuum Extreme is a manual cap-three ordinary-only
root, not another pack damage attack. Elemental Control, Party Enchanter,
Poison Burst and Spell Fist all pass full-budget tests; manual utility doesn't
fill Auto Skill slots. Skills are adaptations of the
[official Sorcerer skill guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=46).
The roster audit leaves six terminal-job shortages; no production changes.

### Star Emperor continuation
Three full-budget paths now have separate Solar burst, Stellar
basic-attack procs, and Lunar control rotations. Lunar stance replaces the
other stances, improves soft DEF, and uses New Moon → Full Moon to blind
ordinary packs. Light of the Moon improves only that blind. Auto Buffs
select the first configured stance without cycling; manual selection
persists until the configured auto stance changes. Career-path unit tests
include each inherited preset and mixed skill spending. No new gate or
production change.

### Genetic continuation
Plant Alchemy, Cart Cannon and Field Support cover all five selectable
preset IDs and pass full-budget tests. Blood Sucker only heals on landed
ordinary hits and cannot heal for overkill. When automated, the skill is
reserved for injured casters. Manual Illusion Doping blinds up to three
ordinary enemies without causing damage. Cart and potion behavior remain
unchanged. See the [official Genetic skill guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=49)
for the skill identities. Four terminal jobs still have a sampled rank gap.

### Rebellion continuation
Round Trip adds a real Gatling Gun rotation and pushes ordinary enemies only
on reachable floor. Crimson Marker → Dragon Tail is a distinct Grenade Launcher
path: the mark is caster-owned, tied to the same living target and consumed
once. The Rifleman and Revolver paths still use their existing skills.
Five preset IDs cover four roles and pass legal-spending tests. Three
terminal rank shortages remain in the roster audit.

### Ranger continuation
Detonator manually fires one owned, armed, reachable Cluster Bomb and reuses
the existing damage and terrain rules. Warg Dash requires an active Warg
and clear ground, moves only the Ranger, and deals no damage. Arrow Storm,
Warg Partner and Cluster Trapper paths pass through all six existing preset
IDs. Skill identities follow the
[official Ranger guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=41).
Royal Guard and Arch Bishop are the last two sampled rank shortages.

### Royal Guard and Arch Bishop continuation
Piety is a manual shield ward for magical field-MVP warnings; it shares a
strongest-only cap with Lover Symphony and does not alter physical warnings.
Renovatio adds a moderate heal over time to one living ally while the
caster remains on its field. The Royal Guard lance and shield routes and
Arch Bishop healer, mace and Holy-spell routes all pass the exact spending
checks for their existing presets.

All 57 jobs now have enough legal ranks in the sampled audit; 32 jobs still
have at least one incomplete guide. This is not evidence of combat viability
for every build and does not enable the spending gate or ship any changes.

### Guide-only follow-through
Four more jobs use complete spending priorities without adding ranks or
changing combat: Swordsman, Thief, Archer, and Priest. The Archer's spacing
guide no longer offers skills from Hunter as its own. Basic Novice remains
unchanged. Native Drake and Golden Thief Bug warning fixtures verify Piety
and Lover Symphony don't stack; Renovatio has a caster-departure test.
There are now 28 guide-only gaps and no sampled legal-rank shortage.

### Second guide-only follow-through
Knight, Assassin, Hunter, and Alchemist now have stage-correct guides. Knight
uses real spear or Bowling Bash kits instead of listing Dragon Breath early.
An inherited-preset stress test consumed more Merchant/Alchemist ranks than
the default-path audit. Potion Pitcher mastery and Genetic's fire flask
provide actual HP recovery and ordinary pack damage respectively, without
weakening existing heals or affecting the old save reader.

### Early magic paths
Mage's bolt and frost-control paths, Wizard's elemental storm and
frost/lightning paths, and both High Wizard paths now spend correctly.
Mystical Amplification previously fell through to a generic party ATK
buff. It now improves only the caster's MATK for a bounded duration and
does not stack with Moonlight Serenade. No live change.

### Inherited-build stress follow-through
Blacksmith, Lord Knight and High Priest now have current-job plans. Their
promotion tests also cover earlier jobs consuming their full budgets before
the later job starts: Whitesmith earns extra Maximize Power ranks with an
independent, strongest-only attack bonus; Arch Bishop gains manual Oratio
for an ordinary-target Holy weakness instead of extra generic power.

The all-roster audit now has `--follow-preset-history` to use the selected
build during earlier jobs where that same preset ID exists. Both audit
paths have no observed rank shortages across 57 jobs and 17 remaining
guide-only gaps. The final combined suite passed 233 tests, including
protected Worker round-trips, solo warning behavior, field training and
class routes. Desktop and mobile signed-in restock, expanded-rank saving,
and reload passed with disposable test accounts and artwork stubs. No
production release or promotion gate was applied.

Continue the 17 guide-only jobs from the coverage table. Review meaningful
roles before adding more skills; sufficient ranks must not be mistaken
for viability. Then continue with gear and measured movement/combat
before changing loot. Bundle related tested work for approval rather
than sending one release prompt per class.

### Complete roster guide coverage
Finished all 17 remaining class guides. The audit now checks fully spent
early and cap ancestors while following the selected preset where it exists
in the earlier jobs. The sampled 57 jobs have no unspendable or unguided
points. Fixes honor earlier class availability: current Monk tools include
ranged Finger Offensive, ranged Rogue builds use an actual bow skill, and
Warlock prioritizes the three core spells and one of each sphere before
optional ranks. The field exercise also casts the real Tetra and Sura
rotations. New ranks stay in the protected catalog generation. This is
not a claim that all builds are equally strong or ready to ship.

### Equipment routes through Lv. 150
The shared resolver uses the current job's weapon requirement even when
a preset carries forward. It fixes the lance's catalogue name and prevents
inherited presets from ranking the old weapon family as preferred. The
Guide, picker and Auto Gear use the same resolution. The audit covers 57 jobs
and 186 selections including Novice; it found a legal Lv. 90/115/140
weapon for each weapon-using route. Nine, twelve, and five ordinary
fields feed the three progression pools; all 27 armor sets/pairs are in
their pool. Equipment tables, affix odds, and drop rates are unchanged.

A separate GX acquisition model found that the unowned-first progression
picker can penalize a second matching dagger. Keeping every usable drop
from an empty collection, the solo GX pool is 32 IDs. The first specific
weapon averages 16.5 successful progression gear events; the second
matching dagger averages 64. In a five-class pool of 40, the same numbers
are 20.5 and 80. These are successful gear rolls, not kills or hours.
Keep these acquisition costs separate from the refine-fee benchmark and
don't alter loot until the movement/combat pass.

### Promotion warning and legacy capacity

The guide now distinguishes unspent trainable points from a save whose
available catalog cannot spend them all. An actual legacy Job Lv. 50
Acolyte still has seven points after every permitted rank is exhausted
and after saving/reloading. With compatible expanded training available,
the same character can spend all seven before promoting. The check uses
the actual rank and prerequisite rules on a copy; it never spends points.
No strict promotion block is enabled yet. Keep authorization and save
compatibility separate from the gameplay requirement so legacy players
are not stranded.

The manual-spending stress matrix used actual promotions and reversed
legal training order for each ancestor, without following a preset.
At both the earliest and cap checkpoints, 0 of 206 promotable fixtures
had a genuine capacity shortage with expanded training available.
With it disabled, 86 of 206 had a shortage. Keep the legacy rules intact
until the compatible Worker and reader are verified. Reproduce with
`--spent-ancestors --manual-first` and add `--legacy-catalog` for the old
reader comparison.

### Candidate preflight

The complete tracked art pack was restored before the local static build.
The exported site booted in Chromium with its two starting characters,
without runtime errors or failed asset requests. The isolated Worker
matrix passed, including stale readers unable to overwrite or delete a
protected row, retained access after new admission is paused, and Solo
settlement preserving existing Fleet equipment. Desktop and phone
passed on promotion guidance, footwear, restock, and signed-in Save &
Leave followed by cloud readback and relogin. Astra checked the combined
class/footwear save paths and the later non-blocking promotion wording.

No publish, feature activation, or database operation occurred. The
compatible Worker must precede any Pages release that can issue protected
values; verify both sides before enabling new protected saves and keep the
reader available on rollback. The strict promotion rule is still pending.
Broader regression comparison reproduced old native body and Eremes map
fixture failures on the production baseline. The older byte-identity,
critical-feedback and broken-item assertions also failed there. Updated
these three tests to check canonical current compact saves, deterministic
critical and missed attacks, and preservation of ranked cards on a failed
refine. No save encoding, combat or refine behavior was altered by those
test changes. Do not report the whole suite as clean.

The integrated test caught blank icons and unknown renderer effect names
on the new skills. They now route to shipped Ragnarok UI icons and known
effects. All 386 registered skills resolve to a real 24×24 icon and known
effect. 151 icons are explicitly marked as reused (including older
Renewal fallbacks); these are not represented as exact icons for the
corresponding skill. No exact new audiovisual assets were sourced in
this pass. Exact icon replacement remains a separate art task.

A narrower comparison reran all ten initially failing simulation cases
on the candidate and the production source. All ten failed on both;
these included old skill-budget, card transfer, and telegraph fixtures.
The older costume metadata, GM-tool save, and seeded auto-sell assertions
also reproduced on the production source. A new hydrated full run remains
the reference for finding failures after the actual skill-art fix.

The nine supply-carry and restock regression cases are now included in
the default test command. All nine passed separately; they cover the
carry compatibility and the cost, cancellation, and resume behavior.

The hydrated broad run completed with 1,216 passes and 49 failures.
All 49 failing test names also failed against the production source
when checked in the broad comparison or targeted reproductions. That
is not an all-green baseline. The latest targeted skill-row assertions
now explicitly pass for the requested Lv. label, accessible plus button,
and the actual stage prerequisites. Do not use these results on their
own as deployment approval or as a replacement for the compatibility
rollout checklist above.

### Production travel packs are a newer compatibility baseline

The separately authorized travel-pack release (#196) reserves
`rt-card-v5:` for the live 500/50/100 per-item packs. This
candidate's earlier 100-per-item prototype and v3/v4 readers are
not the next production baseline. Do not deploy this checkout's
Worker or Pages bundle unchanged: rebase on #196, retain the v5
reader and Solo MVP final-settlement protection, and negotiate
any next advertised save generation without reusing v5 for a
different shape. Re-run the disposable Workerd trace for a packed
v5 slot through skill-training adoption, walking-speed gear, live
away recovery and Solo start/end. Prove stale writes and fallback
readers still fail closed, and verify the preserved quantity of
every recovery potion, speed potion and element converter.

### Real rotations for Codex's priority promotion jobs

A focused 90-second rotation check now trains each character
through actual promotions and stage-specific recommendations,
equips the weapon family from the guide, then lets the live
combat simulator cast the chosen rotation. In two seeds per
preset, all 36 windows across Gypsy, Clown, Assassin Cross,
Professor, Champion, Creator, Stalker and Whitesmith used a
current-job action and ended without a knockout. This is a
single-map smoke check for 18 presets, not balance validation
for all 57 jobs.

In particular, Gypsy used her real whip Arrow Vulcan and her
Tarot/Marionette path, Clown used Magic Strings in the instrument
path, and Assassin Cross used its katar Meteor Assault or dagger
Venom Splasher/Soul Destroyer rotations. Champion's old tank
preset duplicated the Asura rotation. Its candidate now uses
Heal, Zen, Raging Palm Strike and Glacier Fist instead, without
auto-slotting Asura or adding skills. Two intentionally injured
runs cast Heal nine times each and stayed standing. The stage
suite passed 114 tests and the all-roster audit still spends
every sampled legal point. Next: test Professor's elemental and
SP-support roles in separate situations, then continue through
the remaining classes with the same actual-promotion exercise.

Reproduce with `node tools/balance-research/current-stage-rotation.mjs`;
override `JOBS`, `BUILD`, `SEEDS` or `START_HP` as needed.
These are candidate-only changes. Preserve preset IDs and manual
bars; do not push the older save readers as part of a class release.

A matching low-SP duo test compared both Professor presets in two
seeds. Both cast Endow Blade five times; the elemental build
finished with 46–49 party kills and the Enchanter with 48–49.
The Enchanter did not improve the frontline partner's SP or
attack in the end snapshot (66 SP versus 86–96 with Elemental,
951 attack in both). The current Tactics Soul Change is a Ghost
attack, not an ally SP transfer. Keep that elemental path intact;
the next candidate should test a distinct, bounded ally-SP or
spell-sequence payoff and be judged by uptime, not only kills.
Use `JOBS=professor SUPPORT_PAIR=1` to reproduce.

### Rotation follow-through (Dec 8)

On the post-#197 baseline, Bard, Dancer, High Priest, High Wizard, Monk,
Sage and Rogue completed 36 short combat windows (18 selectable presets,
two seeds). All cast a current-job action and had no knockout. This is
a rotation smoke test, not proof of full balance. Some legacy selectable
IDs intentionally share an early-job route and diverge at promotion.

The Professor low-SP party case was repeated against the current code.
Spirit Transfer is now present in Enchanter, separate from the offensive
Ghost spell Soul Change. The Enchanter used it five times in each seed;
the ally finished at 336 SP instead of 66–76 with the Elemental preset.
The caster pays the transferred SP and the two settings differ in
equipment; these are build-to-build results, not a controlled damage buff.

The baseline Dancer presets used the same default skills. The local fix
makes Party Rhythm use Focus Deadly for basic attack crit chance, Dance
of Vigour for ATK, and Ugly Dance for nearby control. The Whip Harrier
keeps Slinging Arrow for priority enemies; Focus Deadly is still
learnable and manually slottable. The two preset IDs and existing
manually selected slots are unchanged. Focus Deadly now matches its own
description instead of granting generic ATK, caps at +11.4 percentage
points at rank 10, and does not increase skill crit, ATK or crit damage.
A stronger existing performance cannot be overwritten by a weaker one.

The matched 90-second duo replay used Focus Deadly six times per seed
on Party Rhythm and Slinging Arrow 13–14 times on Harrier. Both builds
spent all points and survived. The class stage, training budget and
support behavior suite passed 215 checks. Candidate only; no deployment.

### Additional rotations and a Wizard fallback

102 two-seed combat windows across 15 jobs finished without a knockout
and used at least one current-job action in Clock Belfry: Knight,
Crusader, Priest, Blacksmith, Alchemist, Assassin, Hunter, Wizard, Arch
Bishop, Royal Guard, Rebellion, Kagerou, Oboro, Star Emperor and Soul
Reaper. The wounded-ally arm showed healing and support casts; the
other fixtures cannot establish party usefulness by themselves. Hunter
future-role IDs still map to their marksman, falcon and trap families
until promotion. This is not a claim that every role has equal DPS.

On the separate Lv. 99 Wizard solo probe, Elemental Storm ran out of
useful actions between long-cooldown storms. In two 120-second Magma
Dungeon runs without potions, the old preset knocked out both times
(14–18 kills); the Frost and Lightning control preset survived both
(22–23 kills). Adding the already-trained Jupitel Thunder **after**
the three storms let Elemental Storm survive both (24–25 kills). On
Glast Heim it improved from 12–14 to 19 kills in both seeds, also
without knockouts. No spell damage, cooldown, skills, preset IDs,
training goals or manually arranged bars changed. High Wizard stayed
unchanged; its storm branch already survived these two maps. The local
stage, budget and support regression suite passed 216 checks.

Reproduce with `JOBS=wizard FIELD_MAP=magma-dungeon SEEDS=23,77 SECONDS=120 node tools/balance-research/current-stage-rotation.mjs`.
