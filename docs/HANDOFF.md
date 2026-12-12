> **Map pilot (2026-12-02):** South Prontera, Payon Forest and Prontera Culvert now use owner-supplied source geometry, textures, heights and connected walkability. Read [IMPORTED-MAP-PILOT.md](IMPORTED-MAP-PILOT.md) for conversion, one-time save migration, checks and remaining fidelity limits. Other 78 maps and balance rules are unchanged. Delivery is an incremental Git bundle and playable build because GitHub writes were denied; no remote update is claimed.
>
> **Balance work and stop point:** see [`balance/BUILD-ROADMAP.md`](balance/BUILD-ROADMAP.md). The map pilot does not complete that separate roadmap.

# Tavern and targeting handoff — 2026-12-12

**Auto-attack retarget (done):** `src/sim.js` switch rules use an absolute
1.25-unit gap plus a mid-cooldown nearer-target pass; both guards are
`pref !== 'lowest'` so the default `safe`/`leader` tactic switches while
boss hunting and manual FOCUS stay untouched. `tests/auto-battle.test.js`
(18 tests) discriminates old vs new code.

**Tavern (done):** store / recall / dismiss / hire commands in `src/sim.js`,
save contract in `src/tavern-save-protocol.js`, validation and the combined
active+guest loop in `src/persistence.js` (min active 1, IDs `c1`-`c9999`,
state v2 ↔ `rt-card-vT:`), Worker gates + `TAVERN_ROW_SQL` in
`cloudflare/worker.js`, reader plumbing through `encounter.js`,
`roster.js`, `gear-enchant-commit.js` and the four row predicates, client
admission in `src/app.js`/`src/auth.js`, management panel in `src/tavern.js`.
Hire cost: first free, then `min(50000, 5000 × recruitsHired)`.

**Deploy order:** ship the Worker before (or with) the client - the client
blocks Tavern commands and sync until `/auth/me` advertises `tavernProtocol`.
`RT_PREVIOUS_ROOT` rollback coverage lives in `tests/tavern-cloud.test.js`.

**Verification:** full `npm test` = 1738 tests, 1682 pass, 56 fail - all 56
reproduce on the pre-change base (55 baseline + `direct-skill-refund`).

# Current balance/revival handoff — 2026-11-30

The latest owner-approved decisions, research scripts, test results, asset blocker
and outstanding implementation work are in [balance/HANDOFF-V3.md](balance/HANDOFF-V3.md).
Production now includes manual and learnable Priest-branch automatic revival with authentic native lying sprites, hunt-based roster slots and field miniboss tokens, 22 experimental insignias with at least one ingredient source on each normal farming map, the four existing MVPs’ playtest stat baseline, and provisional Base/Job progression and monster-level EXP rules. Further automatic revival testing, remaining individual monster tuning, actual 168-hour progression validation and further party EXP balance, additional on-map MVPs, owner-based rewards, and extended insignia economy validation remain outstanding. V2 and earlier drafts are historical where they conflict.

---

# Reconstructed roster and carry-over handoff — 2026-11-29

**The missing files have now been rebuilt from the owner's transcript.** This is
new implementation, not recovery of the byte-identical lost patch. It supersedes
the earlier recovery limitation at the top of the previous revision.

## Delivered

- `scripts/build_roster.py` is the editable source for 42 staged monsters and
  cards. It generates `src/roster.json` and the marked table in
  [MOB-ROSTER.md](MOB-ROSTER.md); `--check` runs in `npm run assets:verify`.
- All 21 unplaced atlas destinations have at least two **candidate** species.
  None of the six existing map rules were enabled/replaced; live species remain
  nine (51 definitions total). All 42 have Base/Job EXP, Zeny, a material,
  affinity, per-mob card chance, and a basic-only gear pool from existing gear.
- Native PNG/WebP textures are copied byte-for-byte at Prontera-Grind commit
  `f47bf27e3092c385ba050da1cdb2fde4176f5183`. Imports use authenticated GitHub
  API raw responses, reuse verified files, retain native extensions, and preserve
  independently imported index sections. Offline verification checks routes and hashes.
- All 46 cards (four existing plus 42 new) have genuine 300×400 illustrations;
  new mappings are in `scripts/roster-card-sources.json`. Card imports pin Data.grf
  commit `880119b4aeec95a814d62e98c7673a728eeee8bf`. Card effects are explicitly
  prototype balance rather than official effects.
- `PLACED_MONSTERS` derives from `MAPS.monster`, `alternateMonster`, and
  `zones[].kind`. Spawns, bestiary/achievement gating and startup texture loads
  use this source; the former alternate-spawn table moved out of the sim.
  `PLACED_CARDS` filters collection/card books and socket menus. Adding candidate
  data does not spawn monsters or fetch their textures. `sprites.loadMonster`
  supports deduplicated, explicit future loads and preserves PNG/WebP extensions.
- Party overview/actions moved from roster details into the command Party tab.
  Expedition goals remain in the roster. Camp card merchant removed; Recover at
  camp is in Orders. Merchant uses uniform two-column desktop / one-column phone
  tiles. Ally-heal controls require `canHealAllies`, sim heal paths also gate
  allies, and First Aid remains self-only. The 5-potion readiness milestone is
  intentionally retained (sim and persistence agree); buy/find potions to meet it.
- Pets/eggs are retained. Local chat remains local-only, not multiplayer. Fixed
  the missing `saveChatUi` helper, validated device preferences, and made phone
  chat initially collapsed so it does not block commands/roster. Restored the
  missing character-modal page list exposed by Gear-sheet smoke testing.

## Map-author instructions and limits

**After building a map, insert the staged content using the checklist in
[MOB-ROSTER.md](MOB-ROSTER.md). Do not auto-enable any candidate destination.**
Names inferred from sound sets need visual confirmation. Coverage is not an
approved canonical population plan: several destinations (notably laboratory,
clockwork and tower maps) have fallback candidates, explicitly flagged in the
table. Replace/approve those native species and tune levels before integrating;
there is no native lab-human or Thanatos boss in this selected source subset.
Boss data does not implement a boss-specific telegraph/AI or victory hook.

This reconstruction adds 37,629,179 bytes of monster textures (37.6 MB decimal),
not the lost patch's reported 23 MB, plus 3,326,596 bytes of card illustrations.
Largest: Abysmal Knight 3.89 MB, Snowier 3.77 MB, Eddga 3.25 MB,
Stalactic Golem 2.57 MB. They ship in the static build but do not load at startup.
No new maps, invented sprite art, new gear sets, runtime dependencies, or save
schema bump were added. jsdom is now a declared development-only dependency so
`npm ci` also installs the smoke test's requirements.

## Current verification

- PASS: `npm run check`, `npm test` (**144/144**), `npm run assets:verify`,
  `npm run build`, `npm run smoke` (**18/18**) and `npm run test:build`.
- PASS: focused desktop/phone roster browser checks (**3/3**), plus existing
  merchant/party-monitor, sell-back/collection, pet hatch/equip, local chat and
  guild profile flows (**5/5**). Desktop/phone screenshots were inspected.
- Full browser suite **not passing**: the last full run stopped at five failures
  (**13 passed, 36 not run**). Failures: field-art detail-tile wait; progressed
  job/storage/boss flow; party-member keyboard focus test; tactics settings flow;
  Merchant→Blacksmith flow. Several expectations still assume controls in the
  old tab/location (e.g. hidden party controls / novice ally-heal row); investigate
  rather than claim full acceptance. Later focused fixes do not constitute a
  rerun of that entire suite. Keep PR #18 draft until these gates are addressed.
- Browser validation used `/tmp/chromium` from a temporary npm Chromium package
  with NSS libraries in `LD_LIBRARY_PATH`; binaries are not committed. Pillow
  was installed in a local untracked virtualenv for asset scripts.

---

## Sell-back, achievements and collection book

- `gear-sell`, `achievement-claim` commands; `ACHIEVEMENTS` list in `sim.js`.
- Records: `s.collection` (`monsters`, `items`, `cards`) and `s.achievements.claimed`,
  both written through `discoverRecords` and `ensureRecords`.
- Pets: `src/pets.js` holds the tables. Pets live in `inventory.pets` until
  equipped, then on `character.pet`. Egg rolls happen last in `kill()`.
- Homunculi are not built: the repo has no native homunculus sprites, and
  AGENTS.md rules out placeholder art. The alchemist summon remains a timed skill.
- Chat: `chat-send` and `friend-add` commands; `s.chat` and `s.friends`. Drop and
  system lines are derived from `s.journal` in `classifyJournal`. Multiplayer will
  replace the local echo with server delivery.
- Contracts: `s.bounties` (max `MAX_CONTRACTS`=3). `kill()` loops the list. The
  persistence layer migrates `s.bounty` on load.
- Guild: `s.guild` = {name, logo, questStage, questBase}. `guildState` and `GUILD_QUESTS`
  live in `sim.js`. Quest progress reads existing milestones, so no new counters are needed.
- Card combos: `CARD_COMBOS` (data.js), `wornCards` / `activeCardCombos` (sim.js). Only
  four cards exist, so combos are limited to those. More combos need more cards.
- Open items after this round: homunculi (needs native sprites), a visual check of the
  chat box and command deck on phone and desktop, and a browser run of the suite.

# Milestone handoff — 2026-11-28

## Textured field platform

All 27 destinations use individual material masks, sampled terrain relief and placed scene objects. The GPU draws chunked terrain and shallow water. A second canvas draws the native combatants and depth-sorted scenery. Nine maps have live encounters. Start with [the field authoring guide](../tools/world-art/README.md), [the atlas contact sheet](world-art/terrain-atlas.webp) and [the continuation prompt](world-art/NEXT-AGENT.md). Atlas cards and minimaps are rendered from the geometry.

## Earlier procedural camera and terrain fallback

## Named parties, merchant rules, and potion economy

- Party model: `state.parties` = `{id, name, leaderId}`; members carry `partyId`.
  Commands `party`, `party-join`, `disband`, `split`; `deploy` with `partyId`.
  Empty parties persist with `leaderId: null`. Validation in `persistence.js`.
- Potions: `potion-buy` (camp only, 1–10, `POTION_PRICE`=20, `MAX_POTIONS`=10).
  Field find is in `kill()` (`POTION_FIND_CHANCE`=0.08). `resupply` is gone.
  The party readiness milestone still requires `potions >= 5` (sim + persistence);
  it is kept on purpose so players stock up at the merchant before expeditions.
- Merchant: `scripts/build_gear_catalog.py` `shop_sellable` excludes set pieces
  and Base Lv > 80. Regenerate `src/gear-shop.json` with that script; do not
  hand-edit it.
- Heal rows: `canHeal(c)` gates the Fine-tune heal row; `canHealAllies(c)` decides
  wording. Sim ally-heal only runs for heal-shape skills, so classes without one
  (Assassin) never reach it. Novice heals only itself.
- UI: right-click a roster portrait to open the character sheet. The Character
  button is removed. The command deck has Orders and Party monitor tabs.
- Unverified in this sandbox: the Playwright browser suite. The Chromium download
  is blocked here, so `tests/browser/game.spec.js` was updated but not run. Run
  `npx playwright install chromium && npm run test:browser` (or the repo's browser
  script) before relying on it.

## Camera and terrain chunk performance


The field renders from cached chunk canvases with a two-tier overview: a cheap
tier-0 ground sheet covers wide zoom on the first frame and the belt is upgraded
to a tier-1 sheet in ≤6 ms slices; detailed chunks build proximity-first under
per-frame budgets with eviction protection, and idle time finishes the ring
(counters on `window.__ragnaDebug.renderer.probe`). Terrain painters are
rect-culled (`docs/MAP-VISUAL-PASS.md`), cutting apron chunks from ~87–110 ms to
~10–25 ms. Fit zoom uses shared clamps (0.08–1.8) with panel-aware margins; a
window resize keeps the player's camera, and zooming clears unit follow.
`tools/profile-terrain.mjs` snapshots frame p50/p95, long tasks and chunk
builds for meadow+forest into `artifacts/profile-{before,after}.json`.

Next: the cave, desert, lair and arena apron chunks still cost 40–62 ms each
(dense decal passes) — apply the same per-cell culling to those painters if pan
profiling ever flags them. Three pre-existing browser-test failures (tactics
preset timeout, skill-rank row count, field-hotbar boot) reproduce on the base
branch and are unrelated to terrain.
## Art and the equipment economy

Every one of the 59 jobs now draws its own native client body in both genders:
the shipped wardrobe covers Novice → transcendent, and `public/assets/wardrobe/classes/`
(`scripts/import_class_sprites.py`, indexed as `classWardrobe`) covers the other 40,
including the 4th jobs and the Doram line. All 229 skills (`public/assets/skill-icons/`
+ `src/skill-icons.json`), all 524/545 equipment items (`public/assets/equipment-icons/`),
all 4 monster cards (`public/assets/card-art/`, `300×400` client `cardbmp` art), and
all 17 potions/ores/field materials (`public/assets/item-icons/`) use genuine client
art verified by `npm run assets:verify`, with zero procedural CSS skill placeholders.

Equipment is no longer a handful of prototypes: `src/gear-catalog.json` holds 524
icon-backed weapons and armour with real renewal stats, and the guild camp's merchant
sells a 122-key cross-section of it, grouped by level band. Buying runs through
`{type:'gear-buy', item:<key>}`; the price is `sim.shopPrice(key)`, derived from the
item's own shop value. `src/gear-catalog.json` and `src/gear-shop.json` are generated
by `scripts/build_gear_catalog.py` from rAthena's pinned item database (fetched on
demand, never committed) — edit the script's curation rules, never the JSON.

Each class also draws the weapon it actually holds. The client keeps a weapon sprite per
class per weapon type and only animates it during an attack motion, so
`public/assets/wardrobe/classes/` carries attack-only overlay atlases
(`weapon-<job>-<sex>-<family>`, 182 client sets pinned in
`scripts/class-weapon-pins.json`). `src/sprites.js` picks the overlay and the body's swing
motion from the equipped item's real `kind`, so a Crusader swings a sword, a Sage a book,
a Gunslinger a revolver, and a Monk punches. Classes without art for the exact type fall
back the way the client does (two-hander → sword, katar → dagger, …).

Gear sets work the same way: the eight sets in `src/gear-sets.json` are real RO item
combinations lifted from rAthena's `item_combos.yml` by `scripts/build_gear_sets.py`
(pinned commit + SHA-256, fetched into `db/` on demand). A set activates only while every
piece is worn and any refinement gate in the upstream script is met; `sim.activeGearSets()`
decides, `stats()` applies the bonus, the merchant marks the pieces and the equipment sheet
lists active and partial sets. The merchant now stocks every set piece, so each set is
completable. Only bonuses the stat model can honour are kept — the generator drops the rest
rather than approximating them, which is why the Fallen Angel and Rider combinations (their
only effects are resistances and recovery this game does not model) are absent.

Next: refine UX around the new catalog, and the merchant's restock/inflation curve.

## Character skills and skill FX

Skills are trained in the Character panel → **Skills** page. Each class family has
its own catalog (`SKILLS` in `src/data.js`); every skill has ranks that unlock at
job levels. Training is camp-only, one rank per command (`skill-learn`), and
active skills can be arranged into a `1 → 4` Auto-Cast Combo Priority queue via
`skill-slot`, `skill-reorder`, and `skill-preset` (`passive` skills apply
permanently and never occupy active combo slots). Base Level caps at `150`
(`MAX_BASE_LEVEL`), ASPD caps at `192` (`MAX_ASPD`), and DEX/INT reduce variable
cast time down to `0s` instant cast at `150` DEX or `2×DEX + INT >= 360`.

Rules to keep: strikes hit one target, area skills sweep at most three foes and
stagger them, heals take the most wounded allies, buffs refresh rather than spam.
Learned ranks add damage to the trained skill only (`stats(c).skillPower`) so the
existing build rotation maths stay stable. Skill presentation is `SKILLS[id].fx`
→ `Renderer.drawSkillFx`, and the simulation copies that id onto `effect.fx`;
`tests/fx.test.js` fails if a catalog entry names a flourish the renderer cannot
draw. Modal/page markup for skills lives in `src/skills-ui.js` so it can be
tested without a DOM.

Next: expand the catalogs for the expanded lines (taekwon, ninja, gunslinger,
doram) and add a monster-side skill FX set for boss casts.

## World atlas and combat presentation

Open **World atlas** above the playable quick links or from the deployment picker.
The atlas groups 27 destinations across six regions. Recommended level filtering
includes any destination whose range overlaps the chosen band. A playable map
opens the field view or preselects a deployment destination. Planned cards show
the biome, encounter type and design hook. The expedition still needs confirmation
to deploy. The implemented base-level cap is 99.

Use the stable destination IDs and [map pipeline](MAP-RESEARCH.md) for future
maps. Start with the existing South Prontera terrain pilot, then use Prontera
Culvert to exercise a new dungeon and verify the transition from planning to play.

Combat settings remember all hits, highlights, or hidden text in this browser.
Camera shake is optional, defaults off and observes reduced motion. Automatic
casts hold position until resolution or interruption. The renderer interpolates
positions between simulation ticks, caches a two-tier ground overview for wide
zoom and builds nearby detailed terrain chunks proximity-first under per-frame
budgets as the camera moves in.

## Independent adventurer controls

See ADVENTURER-WORKFLOW.md for the main-bar workspace, individual field orders,
per-character hotbar and cards on Renewal equipment instances.

## Character management and monitoring

Select one adventurer and use Character in the main bar. The sheet groups live
vitals, equipment, skill/build controls, attributes and job advancement.
The Skills page can toggle automatic skill use for this adventurer independently.
World Overview now has live field, adventurer and alert views, with actions
to locate or manage a unit. Expand the minimap for an overview and roster jumps.

The next map milestone is described in MAP-RESEARCH.md and NEXT-AGENT.md.
MMO-FEATURE-GAPS.md records the current comparison with Renewal and Origin.

## South Prontera expedition map and single-screen interface

Deploy adventurers to South Prontera. Its camp exit leads to the Poring Meadow and
the separate Fabre Thicket. Click the minimap or press Find to reach an adventurer.
Pan by dragging, zoom with the buttons or the wheel, and right-click ground to move.
Set a hunting area per character (Hunt area or Centre on unit). Choosing a map
or hunting area changes where the character farms, and the camera never pauses
or changes other teams' results.

Desktop keeps the roster, map switcher and command bar on screen. Equipment, jobs,
stats, storage, bounties and the field guide open as panels. Phones use roster
portraits, a horizontal map strip and bottom sheets. Panels keep selection and
camera position when they open and close. Reduced-motion users get no panel or
order animation.

Rules to keep: redeploying starts a fresh expedition and clears the old hunting area.
Redeploying or switching maps while in a fight is refused; invoke Retreat for a
three-second cast before returning to camp. Terrain is decorative and has no collision yet. Detailed chunks use a 160-entry
cache. The wide view uses a separate three-map overview cache.

Open gaps: the field packages are authored/procedurally assembled rather than
imported from official map files, and raised scenery does not add physical collision.
The region menu/atlas route among destinations; generated dungeon floor grids provide
walkable route checks inside applicable dungeons. The Eddga import is not present in
this workspace, and the Endless Tower task in NEXT-AGENT.md is now deferred.

## Transcendent jobs

At second Job Lv. 50, advance at camp to Lord Knight, High Priest, High Wizard,
Whitesmith, Sniper or Assassin Cross. This direct advancement keeps Base level,
personal attributes, prepared elements, gear, cards and refinement. Each line
has native male and female body art and an upgraded combat specialty.

## Equipment refinement

Open Equipment at camp with field gear equipped. Each successful refinement adds
2 attack and 1 defense, up to +3. Emveretarcon drops from Zombies and Archer
Skeletons. Stored gear keeps its rank when a card is added, removed or replaced.
The inventory groups identical item, card and rank combinations.

## Payon Cave

Hunt slow Zombies and ranged Archer Skeletons. Acolytes and Priests can prepare
Holy Light or Magnus Exorcismus at camp and return to their healing spell there.
The guild board offers a skeleton hunt. Skel-Bones, Decayed Nails and Peco
Feathers forge a socketable Payon reliquary. Archer Skeleton Cards grant +8 ATK.

## Elemental magic and field guide

Mages and Wizards prepare Fire, Water, Wind or Earth magic at camp using their
Spellbook. Each enemy hit uses its own affinity, including splash targets.
The Field guide lists habitats, weaknesses and drops and opens each map.

The Caravan brooch is a socketable forge recipe combining Scorpion Tails, Peco Feathers, and Willow Resin.

## Guild bounty board

Open Bounties under Field Notes. A guild can accept one repeatable hunt for
Porings, Willows or Scorpions. Matching kills count on and off camera and
offline. Claim the finished hunt at the board for Zeny and equipment.

## Character builds

Open Stats on one adventurer. Each earned Base level grants two points, including
levels in older saves. At camp, preview and train STR, AGI, VIT, INT, DEX and LUK.
The simulation uses the bonuses live and offline. Job changes preserve them.

## Sograt Desert · Phreeoni MVP

Deploy two first-job or higher adventurers for Phreeoni. During Sand Pact,
gather in the blue circle around the marked ally to divide damage. Leave
the red circle during Sinkhole. A live clear awards the Phreeoni Card.
Both boss expeditions recall their teams offline. Baphomet keeps its own
progression and roster unlocks.

## Sograt Desert and card builds

Scorpions and Peco Pecos drop attack and defense cards. A character can socket
one card into equipped non-training gear at camp. Unequipping stores the gear
with its card attached. Shared storage shows both species and their bonuses.
Old v1 guilds receive the new field and empty card storage on load.
Read NEXT-AGENT.md for the continuation prompt.

## Second jobs and forging

At first Job Lv. 40, use Job path at camp to become a Knight, Wizard, Hunter,
Priest, Blacksmith, or Assassin. Each has its native wardrobe and a combat skill.
Shared storage lists only the current Insignias recipes.
A living Blacksmith at camp halves the Zeny fee.

Next content milestone: build a new farming field with original monsters, a
collectible monster card, and a camp slotting interface.

## Hunt area controls

Open Hunt area on a farming field. Choose a radius of 3, 6, or 10 world units.
Hover to preview and tap/click to mark the centre, or activate Centre on unit
to use the first selected adventurer on this field. Farm resumes the saved
area after a manual order. The original default is 6. Browser tests now launch a
dedicated checkout-specific server to avoid picking up another worktree.

Additional playtest: play the first expedition through third recruitment using fresh
guilds, measure starter pair performance and fix the most consequential friction.
Use the manual gameplay gate in TESTING.md.

## Combat reliability, first expedition goals, and browser QA

Basic attack and skill damage now revalidates map identity and actual attack range at
resolution. Target locks, leader assistance, Hold/focus and farm-radius behavior respect
their intended hunting boundaries; valid leader targets take precedence over stale
follower locks while farming. Movement/ranged kiting is clamped to field bounds, manual
movement finishes before an immediate automatic safety return, and linked members
recover without chasing a returning leader. Regression cases exercise these rules.

The expedition panel now tracks six ordered goals: deploy the starting Novices, reach
Novice Job Lv. 10, choose both first jobs, prepare a party and supplies, defeat Baphomet,
and recruit the third Novice. Progress is derived from existing game state where
possible, advances monotonically, and remains backward compatible with v1 saves.

Feedback and controls include tactical-order pressed states, clearer party/leader and
selection cues, health/supply/defeat attention, boss cast/safe-area guidance, and job /
recruitment success feedback. The tactics editor preserves focus/state across live UI
refreshes; retreat thresholds can use 1% increments so saved presets are representable.

## Verification — executed 2026-11-27

- `npm run check` — passed (8 modules).
- `npm test` — passed (45/45 simulation and persistence tests).
- `npm run assets:verify` — passed (38 original asset files).
- `npm run test:browser` — passed (14/14 desktop Chromium scenarios, including narrow
  viewport, touch, reduced motion, keyboard, tactics/presets, party operations, tactical
  orders, world navigation, job advancement, recruitment, legacy saves, and offline flow).
- `npm run build` — passed.
- `npm run test:build` — passed: exported site boots with two Novices, local assets,
  and no failed requests/runtime errors.
- Refreshed desktop, mobile-width, boss, world-overview, and job-choice screenshots were
  visually inspected in `artifacts/`.

Browser Chromium used the temporary `/tmp/chromium` binary with the `AWS_LAMBDA_JS_RUNTIME`
and `LD_LIBRARY_PATH` environment settings; this did not change package manifests.

## Follow-up navigation and retreat pass — 2026-11-30

The left rail now renders ten illustrated atlas regions; opening one reveals a bounded,
scrollable direct destination list on the right (a phone sheet above the command dock).
South Prontera's World Gate is both a visible field object and a clickable canvas
hit target; its activation pulse and button route open the Prontera destinations.
Manual and legacy HP-safety retreats cast for three seconds before returning to camp and leaving a short field-side Butterfly Wing effect. Deployment remains blocked during combat
until the player chooses Retreat.

Visual captures include the requested South Prontera 11%, Payon Forest 14%, Sograt
13%, Byalan Dungeon 24%, combat 72%, phone destination sheet, gate pulse, and all
six representative maps at Fit and 72% gameplay zoom. They are under
`artifacts/visual-review/` (ignored by git); projected bounds, the direct Origin/RO3
reference comparison, and remaining visual gaps are in `MAP-VISUAL-PASS.md`.

Latest verification: `npm test` (303/303), `npm run check` (27 modules),
`npm run assets:verify`, `npm run build`, `npm run test:build`, and the full
Playwright suite (61/61) all pass. The palette-coverage regression includes all 81
atlas maps; the six-map browser capture completed with no page errors.

## Start and limitations

Read `AGENTS.md`, `docs/GAME-DIRECTION.md`, `docs/ARCHITECTURE.md`, and
`docs/TESTING.md`. Run `npm ci && npm start`; the local preview binds to
`0.0.0.0:5173` for Arena preview. This work is on `arena/3a3753fd-ragna-tactics`,
based on `fab47bd9752c6c334c4814f6053e996aaf34bf3a`; older PR #2 notes are historical.

The automated browser run is desktop Chromium with narrow-viewport and input-mode
scenarios, not physical-device or full multi-browser verification. A complete
unscripted playthrough and final balance tuning remain manual follow-up. There is no
collision/pathfinding system, multiplayer server, or authoritative online save model.
Keep original sprite pixels/metadata, versioned-save and inventory-count invariants,
concurrent farming, four-hour offline cap, and explicit owner/command boundaries intact.

## Map discovery follow-up — 2026-11-30

Deployment starts with the currently viewed field selected and first in a compact
gallery, with region and global text search and a persistent confirmation footer.
The atlas uses direct map cards, region chips and global name/monster search; the
left rail exposes the same ten geographic categories and direct map list. Category
art reuses the existing map-specific in-game preview assets rather than adding
third-party screenshots. Destination IDs, map rules and saves are unchanged.
