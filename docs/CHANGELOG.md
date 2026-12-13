# Changelog

- Challenger Tower no-reward practice is accessible from Expeditions with a detached copy of selected guild members. It does not alter field assignments, save progress, charge supplies or grant rewards. This is not yet persistent Tower integration.

## Challenger Tower integration (in progress)

- Import the reviewed tower design and register its five world-space masks with dungeon navigation.
- Add an isolated, deterministic no-reward encounter lifecycle with encounter-wide HP budgets, checkpoints, wave warnings and clear handling. It is not yet wired into live combat or saves.
- Add a detached combat harness that runs native simulation against Tower waves without mutating the source guild or granting field rewards. Tower-specific attack tuning and boss mechanics remain outstanding.
- Add provisional MVP warning shapes, shared-stack handling and a phased Thanatos sequence to the detached test harness. These are not balanced or a complete implementation of every boss mechanic.
- Add a separate combat lab for the detached harness. It uses a temporary test party, never reads or writes guild saves, and is not the live pilot.
- Add an active-time MVP soft enrage to the detached harness; it does not affect field monsters.
- Record the owner’s Regular MVP drop and Endless Dust direction; add isolated, MVP-only balance controls and comparative level-43 probes. Payouts remain disabled.
- Document the proposed drops and a reproducible 30-seed early-floor combat diagnostic. Rates remain unapproved and no rewards are enabled.
- The no-reward pilot is not yet playable: encounter simulation, party lifecycle, rendering, progression and lobby integration remain. No Tower payouts are enabled.

## Hearth Hall and Tavern roster

- Hearth Hall replaces the older room; up to five active and ten resting adventurers share the scene. Characters can walk through one another without bypassing furniture or claiming occupied seats.
- Rest, Rejoin, and free hiring use the active roster’s unlocked slots. Rest preserves level, Job EXP, skills, gear, carried supplies and appearance. Older clients refuse protected Tavern saves rather than silently dropping resting heroes.
- Auto-attack can leave a distant lock for a reachable, clearly nearer mob even during cooldown. A small hysteresis avoids close-tie switching; focus orders, party assist and lowest-HP boss hunts keep their own rules.

## Manual field targeting

- Restore direct single-adventurer focus and floor movement, plus original Ragnarok cursor and placement art. Existing group commands stay unchanged.
- Show different native previews for destinations, hostile areas and ally support, and reject invalid targets before spending SP. Frost Nova and Rolling Cutter cast around the adventurer without a mob click.
- Keep Double Strafe hit labels separate from the total when a slow frame skips over a beat; retain original sound and damage.

## Wardrobe coverage and release safety

- Restore all four cosmetic slots across the 57 selectable jobs, preserving original asset pixels and saved accessory IDs.
- Start the field canvas at the correct size even when the browser delays its resize observer.
- Test the exported game in Chromium and WebKit, and test actual Bag, World Atlas, Wardrobe, and Save & Leave routes.

## Field water, restock basket

- Fix field water being painted on maps that never declared any. `artFor`
  falls back to the meadow recipe for maps without an authored one, and that
  fallback carried the meadow's river polyline with it, so **75 of 81 maps**
  were painted with the Prontera river - through dungeon floors and through
  walls. Clock Tower Basement 4F read as flooded. Unauthored maps now keep the
  borrowed landmark and grove density but declare no water and no pools.
- The restock basket now covers every consumable supply instead of only HP and
  SP. Movement Speed Potion, Attack Speed Potion and the four elemental
  Converters could not be carried through the restock flow at all. There is now
  one slot per effect (`hp`, `sp`, `move`, `haste`, `weapon`); converters share
  a slot, and a slot left on "Keep as is" costs nothing.
- New: `docs/COMBAT-STATS-REVIEW.md` - measured answers on the impact diagnosis,
  offline catch-up cost, ASPD/CRIT/FLEE ceilings, and why damage numbers read
  wrong against RO.
- New: `tests/terrain-water.test.js`, `tests/restock-basket.test.js`.

## Auto battle: skills fire from where you stand, and nobody walks away mid-fight

- Auto-battle skill openers now use the reach the skill actually has. The gate
  only recognised skills carrying a `reach` field, but the compiled range
  registry writes `range`, so 147 of 240 attack skills could never open a fight
  and had to be walked into dagger range first. Bash, Fire Bolt and Double
  Strafe now fire at their own range.
- Ranged classes no longer kite. Movement priority is chasing: a ranged unit
  fights from anywhere inside its own reach, and between pulls it closes on the
  next target. The only reposition left is a single step out when a monster is
  close enough to touch (under 2.4 units), which is what keeps a bow out of
  point blank without re-creating the shoot-step-back loop. Measured on a live
  field: zero reversals against a stationary target, and an archer that closes
  from 26 units away back to 3.6.
- Fixed a freeze introduced by the previous pass: the hold-ground rule latched on
  permanently, so a unit that had attacked once could never move again and stood
  firing at nothing after its target left. A Ranger moved 2 frames in 1800.
- Retreat is no longer measured against an ideal distance. The old rule compared
  against 0.78 x weapon range, so a bow at range 13 treated anything closer than
  10 units as "too close" and walked away instead of firing.
- A rotation skill that is off cooldown but out of reach is no longer treated as
  ready. Previously the cast was accepted and the hit silently dropped, and the
  character never closed the gap: a Warlock on Rachel Sanctuary parked at 2.1
  units from a 6-unit spell and dealt zero damage for 30 s.
- Kills per minute with Auto Skill on versus off: Lord Knight 18 vs 6, Sniper 18
  vs 11, Archbishop 4 vs 1.
- New: `tests/auto-battle.test.js` (10 tests).

## Skill ranges: every class casts from the real RO distance

- Compile every attack skill's reach from rAthena's `db/re/skill_db.yml` (the
  pinned commit). All 241 `strike`/`area`/`ground`/`taunt` rows now carry a
  documented RO cell range, their RO Aegis name and a per-rank ladder where RO
  scales one.
- Fix Assassin Cross *Soul Destroyer*: it is a 4-cell ranged physical hit, not a
  melee strike. Fire Bolt, Holy Light, Acid Demonstration, Arrow Vulcan, Sharp
  Shooting and ~60 other ranged skills stop inheriting the character's basic
  attack range.
- Self-centred RO sweeps (Magnum Break, Frost Nova, Meteor Assault, Rolling
  Cutter) always centre on the caster, so they cannot leak through the caster's
  wall line via a chosen victim.
- A skill never reaches shorter than its own caster's basic attack + 0.5, so a
  Warlock's short skills still clear his staff bolt. Dash skills (Dimension
  Door, Warg Dash, Detonator) keep their tuned travel reach.
- `damage()` re-checks reach against the skill's own compiled reach rather than
  the caller's value, so a ranged skill can no longer land past its range.
- 76 rows where RO's cast range is shorter than the reach the skill already
  played at keep the played reach and are listed for review in
  `docs/SKILL-RANGES.md`.
- New: `scripts/build_skill_ranges.py`, `src/skill-ranges.json`,
  `tests/skill-ranges.test.js`, `docs/SKILL-RANGES.md`.

## Armory: real-item equipment ladder to Lv. 150

- Replace the first progression pass with the armory: 398 real Ragnarok Online
  items generated from the pinned rAthena database, each with its own client ID,
  name and 24×24 inventory icon. No repeated sprite and no repeated name.
- Eight rungs (10/30/50/80/100/120/140/150) at a +45% weapon-power step, so a new
  rung is worth re-farming. The old flat 100→120 step is gone.
- Twenty-four real weapon families cover every selectable job and preset; the
  three Taekwon-family presets stay intentionally unarmed.
- Six role sets per rung (48 sets), shared across the classes that play the role,
  farm-only, ~36% above same-slot field gear plus a growing set bonus — roughly
  +30% over same-tier field gear.
- Plain field armour in every body slot per rung, plus head and shield, so sets
  have real same-tier competition and every build has a legal upgrade.
- Universal trinket pairs, either accessory slot, growing every rung, with basic
  CRIT, skill CRIT and ATK/MATK. Six Forge trinkets stay behind the v7 save gate.
- Merchant stock stops at Lv. 80; higher rungs drop from the field of their own
  band, 1.2% ordinary / 16% Elite / 22% Mini-Boss / 32% boss, guaranteed on a
  first boss clear. Crucible Ring and Biolabs 3F are the two approved Lv. 150
  overrides.
- The first pass's Lv. 90/115 items stay as equip-only legacy records for
  existing saves; nothing is auto-migrated.
- Fix a legacy-gear merge that turned the frozen registries into dicts keyed by
  field name, which broke the codex index and every card-coverage suite.

## Account social tools and smaller saves (disabled until enabled)

- Add player guilds and membership-only Guild Chat without replacing the local roster.
- Build account-based friend requests, blocking, and private friend-to-friend Whisper.
- Test compact saves on disposable accounts before offering an explicit public rollout.

## Shared World Chat (off until enabled)

- Connect the existing World tab to a signed-in shared feed. Keep local notes, Guild, Whisper, and existing saves separate.

## Sign-in, save protection and updates

- Fresh game tabs sign in separately without clearing character saves.
- Warn before closing a cloud game with progress that hasn't synced; keep the local checkpoint and minute save schedule.
- Show a non-blocking update prompt. Save & reload checkpoints the game and confirms cloud saves before switching builds.


## Expedition UI and field combat update

- Install the redesigned Atlas, World menu, Camp, Codex and character sheets, with Charcoal Glass and Clear Glass. Existing account, guild, potion, and save behavior stays in place.
- Improve ordinary field damage and eligible skill recharge. Retain the live hotbar, targeting, and background farming; learned cooldowns tick only once and card odds are unchanged.
- Fix Field MVP behavior and reward handling without enabling field MVPs. In matched level-40 Pyramid tests, trained party EXP rose 2.6%; starter party EXP fell 1.1%. Neither party went down.


## Manual combat controls playtest

- Four active-character shortcuts (1–4) and a second row that expands upward (F1–F4). Learned skills can be bound separately from Auto-Combo, with a saved loadout per adventurer.
- Click a monster to lock it, or arm a skill and aim. Enemy and ally skills use the exact target; ground skills use the marked point; self skills cast directly. Esc cancels aim or a manual windup. Shortcuts do not trigger while typing.
- Use visible sprite pixels and consistent tie-breaking for clustered actors. A target lock no longer interrupts an explicit Move order. Manual walking smooths unnecessary turns and shows its floor-checked route.

## Faster regular respawns and longer miniboss cooldowns

- Regular mobs and elites respawn in 3–6 seconds; field minibosses respawn after five minutes. MVP and dedicated boss rules are unchanged. Old saves keep any cooldown already in progress.

## Size-based hunt rollout and smoother map switching

- Scale field populations to walkable space, stabilize foreground fades near animated actors, and cover stale terrain while the selected map loads. See the [area-hunt playtest](AREA-HUNT-ROLLOUT.md).

## Triple-density two-map preview

- Try 198 mobs in West Prontera and Orc Village with better road coverage. See the [playtest results](HUNT-DENSITY-TRIPLE.md).

## West Prontera and Orc Village density trial

- Build busier paths and larger hunt packs on two maps. See the [density trial results](HUNT-DENSITY-TRIAL.md).

## First larger-map spawn tuning

- Add small packs to five quiet maps without changing respawn timers, levels, or loot tables. See [hunt density review](HUNT-DENSITY-FIRST-PASS.md).

## Native Culvert Floodgate 2F

- Import the connected RagnaGo sewer section with clear hunt sightlines, original models, and readable shallow water. See [native Culvert 2F](NATIVE-CULVERT-2F.md).

## Verified RagnaGo replacements

- Replace six authored scenes with terrain and model sprites from the verified RagnaGo release. Keep Labyrinth Forest compact and retain existing encounters. See [native sections](RAGNAGO-NATIVE-SECTIONS.md).

## 2026-12-03 — Culvert Floodgate 2F: floodgate off the hunt pocket

- `prontera-culvert-2f` keeps its authored package, floor, routes, anchors, species,
  population and balance. The Iron Floodgate no longer stands on the walkable floor
  inside the Valve Gallery hunt pocket, where its drawn footprint covered 5.7 units
  of a 12-unit combat pocket; it now stands on the built-up shoulder just outside.
- The landmark placement rule in the shared world generator accepted any anchor where
  `is_walk()` was false, including the notch between two lobes of a floor. For
  destinations listed in `LANDMARK_CLEAR_OF_HUNTS` it now also rejects anchors that
  fall inside a hunt pocket. Only this destination is listed, so the other 80
  generated packages are unchanged.
- Two regression tests cover reviewed landmarks against their pockets, including the
  drawn sprite footprint.
- Review of the source package is incomplete: release archive `Ragna-Tactics-prontera.zip`
  could not be downloaded in this environment, so `prt_sewb2` was not verified,
  imported or visually matched. Nothing is claimed as a completed native import.
- Flagged, not changed: the Canvas2D fallback paints the legacy meadow recipe on all
  75 authored destinations, so non-WebGL 2 browsers show meadow scenery on this
  brick culvert. That is a shared-renderer decision. See
  [world-art/CULVERT-2F.md](world-art/CULVERT-2F.md).

## Six authored map refreshes and field readability

- Refresh six distinct maps, retune Juno and Nogg proportions, and open up Prontera hunt sightlines. See [map refresh details](DISTINCT-MAP-REFRESH.md).

## Environment proportions

- Enlarge earlier native maps by region without resizing actors. Preserve walk cells, doors, combat reach and existing saves. See [map proportions](MAP-PROPORTIONS.md).

## Remaining destination layouts

- Import native West Prontera. Enlarge the other seven remaining destinations while preserving the authored routes, separate encounters, and Culvert gate work. See [remaining map notes](REMAINING-DESTINATIONS.md).

## Native Rachel and Lighthalzen maps

- Import nine distinct source layouts at the larger environment scale, including the Eremes expedition. See [Rachel and Lighthalzen notes](RACHEL-LIGHTHALZEN-NATIVE.md).

## Native Juno and Hugel maps

- Import twelve maps at the larger environment scale, including both banks of Abyss Shore and the original Thanatos encounter. See [Juno and Hugel notes](JUNO-HUGEL-NATIVE.md).

## Native Al De Baran and Glast Heim maps

- Import six maps at the reviewed environment scale. Two marked doorways link the full native Clock Tower balcony to the main floor. See [Clock Tower and Glast Heim notes](ALDEBARAN-GLAST-NATIVE.md).

## Native Geffen and Orc Valley maps

- Import eight maps at the reviewed environment scale without changing actor sizes or progression. Orc Lord stays opt-in, and Orc Altar retains its distinct authored layout. See [Geffen and Orc Valley notes](GEFFEN-ORC-NATIVE.md).

## Native Ant Hell, Pyramid and Sphinx maps

- Import eight dungeon floors at the reviewed map scale, preserving actors and combat tuning. Sphinx Sanctum keeps both side corridors through four documented door arrows. The distinct authored Ant Hell Hive is unchanged. See [native dungeon notes](ANT-HELL-PYRAMID-NATIVE.md).

## 2026-12-02 — Login, guild slots, GM console, minute saves, Cloudflare setup

- Added a Prontera-Grind style login flow (account → guild slot → game): cloud accounts against a new Cloudflare Worker + D1 API (`cloudflare/`). The game is fully cloud — everyone registers a real account; there are no guest or device-local accounts. Each account has three guild slots with independent saves; old saves migrate without loss. See `docs/CLOUDFLARE.md` for Pages + Worker deployment.
- Added a GM command console (top-bar GM button or `` ` ``) on top of the existing GM panel. Every console command maps to the same validated GM actions, so saves stay valid. GM tools are server-gated: the console, panel, shortcut and settings entry appear only for accounts flagged `is_gm` in D1 — no client-side `?gm=1` opt-in, and nothing GM-related is offered on the login screen.
- Autosave is now every minute with a visible countdown, while safety saves on every order, on hide/close, and when a unit changes maps (retreat arrival, expedition, farm switch) are kept. Cloud saves sync on the minute tick, on Save now, and on logout; a failed sync stays local and retries next minute.
- Added Pages `_headers` (security + cache) copied into `dist/` by the build. Cloud saves are per-account storage, not authoritative anti-cheat — see the limits in `docs/CLOUDFLARE.md`.
- The dev server (`npm start`) now serves a same-origin in-memory `/api` account server so the cloud-only login flow can be exercised without a deployed Worker, including a dev-only seeded GM account (`gmtest`).
- The Worker URL is now baked into the game (`window.__RAGNA_API__` in `index.html`) so the login screen auto-connects and players never type a backend address; the dev server overrides it to `/api` locally. A "Skip to game (test)" button on the login screen boots straight into the game with the synthetic test session — a testing convenience to be removed before shipping.

## 2026-12-02 — Field MVPs roam, wipe, and pay an owner reward

- Field MVPs now roam their whole encounter territory instead of a nine-unit ring. The leash is replaced by a derived territory (the field's own hunting zones plus a fixed margin), so the boss visibly patrols the map and can be seen and avoided, while still being unable to be dragged into a farming lane and used as a free AoE magnet. Roaming destinations are deterministic in the roam phase and are clamped back onto the territory, so a destination can never be unreachable.
- A full wipe is now handled in the live simulation: the encounter keeps its consented roster (so a manual revive resumes the same fight and each character keeps its own revive cooldown), the boss stops chasing corpses, walks back to its spawn point, and does **not** heal — retreating and returning is not a free reset.
- The owner reward policy is wired into the kill path. A defeated field MVP resolves through `resolveMvpPayout`/`commitMvpPayout` and pays exactly once per owner window, with a one-time first-clear bonus, EXP split among eligible contributors under the existing 20-level guard, and one loot/token roll per owner rather than per character. Eddga's kill now grants `forest-ridge`'s map token, restoring the field's only token source after its stand-in miniboss was retired. Bystanders are never paid: eligibility is limited to characters that were deliberately engaged and actually contributed.
- The reward ledger is bounded by encounters, validated on load, and created empty for older saves, so an old file gains no retroactive first clear. A malformed ledger is rejected rather than repaired. New `mvpKills`/`mvpMaps` milestones are validated the same way as the existing miniboss counters.
- Added `FIELD_MVP_SPAWN_GATE` (default **closed**) and `populateFieldMvps`, so an encounter can be spawned in a real save for research without enabling it for players. A blocked encounter cannot be enabled by naming it: authentic art remains a hard gate.
- The Forge & Vault screen now lists all ten encounters with rewarded clears, recorded attempts, first-clear state and the remaining cooldown, so the ledger is readable in-game.

Encounters are still **not enabled in normal play**. Production spawning, authored MVP stats, authentic art for the five blocked placements, counterplay telegraphs and balance evidence remain open.

## 2026-12-01 — Eddga reclaims forest-ridge

- The field MVP now owns Payon Tiger Foothills, so Foothill Bigfoot is retired from placement there rather than coexisting with the boss it was only standing in for. Retirement keeps the species registered (old living instances, collection records, cards and trophy counts still validate) while keeping it out of the attainable-species list so the master collector achievement cannot become impossible; a stale auto-target naming it falls back to unfiltered instead of invalidating the save. Earned `forest-ridge` tokens and milestones are preserved and still load. **Until field MVP encounters are enabled, forest-ridge has no token source** — the encounter registry records the intended inheritance so the MVP kill can award that map's token.

## 2026-12-01 — Field MVP registry, lifecycle and reward policy (still not activated)

- Expanded the field MVP registry from five test prototypes to all ten approved placements, each recording its own map, source RO map code and whether that match is exact, varies or an adaptation. Five reuse authentic native art; the other five (Golden Thief Bug, Osiris, Pharaoh, Orc Lord, Detardeurus) have no roster entry, sprite or provenance, so they are declared but **cannot be instantiated** rather than borrowing another monster's art. Eddga reclaims forest-ridge, the one field whose miniboss was only a stand-in for it; every other field keeps a distinct replacement miniboss and no map hosts a species twice.
- Added a pure lifecycle state machine for field MVP encounters (suspended, roaming, engaged, reengaging, cooldown) covering deliberate focus, departure, wipe, suspend, resume, defeat and respawn. Transitions never mutate their input, compose with each other, and can be applied to a live monster as a patch, so spawn/reset/wipe/retreat/reconnect/save-respawn behaviour is tested without a running simulation. Save validation now follows the whole ten-map registry and checks recorded phases.
- Offline and hidden-tab suspension now covers all ten registered maps rather than only the five prototypes. Suspension leaves a defeated MVP's corpse and respawn timer alone, so offline processing can never shorten or restart a cooldown.
- Fixed a stale-phase defect introduced with the recorded `mvpPhase`: a respawned MVP kept its `cooldown` label with no timer behind it, so a later suspension could freeze a live encounter and the field could only recover by being left and revisited. The timer is now the authority for cooldown, the label is cleared when the MVP returns, and suspension never invents a cooldown label for a corpse without a timer.
- Added the owner reward policy as pure, tested functions: an inclusive ten-minute rewarded-clear window per owner and per boss, unlimited counted attempts, a one-time first-clear bonus, one loot/token roll per owner, and a shared EXP pool split among eligible participants under the 20-level guard, with a bounded monotonic ledger that duplicate kills, reloads, denied attempts and rewinds cannot inflate. **No payout is wired to it** — a defeated field MVP still awards nothing, and field MVPs still do not spawn in a normal game.
- Tests: 409 unit tests (was 393). `npm run check`, `npm run build` and `npm run assets:verify` pass. Browser suite not rerun in this environment (no Playwright browser available); the existing field MVP browser spec is unchanged.

## 2026-11-30 — Field MVP safety foundation (not activated)

- Added explicit participant consent for test-injected field MVPs, safeguards against automatic farming and collateral pulls, field MVP revival cooldown, save validation and offline/hidden-tab suspension. Added prototype visuals and click-to-focus coverage. No field MVPs spawn in normal games and prototype defeats intentionally pay no rewards. Remaining art, true free roaming, encounter design and owner payouts are required before activation.

## 2026-11-30 — Replacement field minibosses

- Replaced five MVP-named minibosses with distinct regional variants in preparation for roaming MVPs. Existing native monster art is reused for the new variants. They retain map-specific tokens and the old trophy materials; old saves migrate HP, respawn and progress once. Previously earned retired cards and collection records remain visible and usable. Additional roaming MVPs and owner rewards remain unimplemented. See `docs/balance/BUILD-ROADMAP.md`.

## 2026-11-30 — Existing boss telegraph scaling trial

- Baphomet's blast/ring and Phreeoni's shared/area damage now track boss ATK. HP/ATK baselines remain unchanged. This is a provisional test only; synthetic groups still won without deaths, including without healing, so challenge remains unproven. New roaming field MVPs and owner rewards are not yet implemented.

## 2026-11-30 — Initial individually tuned field monsters

- Added explicit provisional HP, ATK, DEF, Base EXP and Job EXP values for 20 starter-region species, retaining individual movement, range, element and materials. Old encounters migrate their remaining HP fraction once. Further regions and elite/miniboss values still need tuning.

## 2026-11-30 — Native fallen sprites

- Added the actual eight-direction Ragnarok player death poses for every shipped class and sex, from pinned SPR/ACT sources. The renderer lazy-loads each outfit and preserves field selection and revival.

## 2026-11-30 — Provisional progression and monster EXP

- Added the 168-hour analytical Base curve and provisional separate Job-tier budgets; existing saves preserve current levels and progress fractions. Real playtime has not been validated.
- Added the agreed per-recipient monster-level Base/Job EXP modifiers without reducing material or other ordinary rewards. Reused monsters use their level clamped to their field's level band for EXP eligibility; their combat stats and rewards are not yet individually tuned.

## 2026-11-30 — Regional insignia sources

- Added 19 experimental long-term insignia recipes, for 22 total. Ordinary monsters on every non-boss farming map drop at least one ingredient; shared sources mean this does not require visiting every map. Old saves gain zero stock of new items.
- Recipe costs and stats remain provisional; short synthetic probes do not validate multi-day completion times.

## 2026-11-30 — Priest Resurrection and party EXP

- Corrected Resurrection to the Priest branch; saves with invalid Acolyte/Monk ranks refund the points.
- Added provisional contributor-aware party EXP: a 20-level inclusive range and a 20% pool bonus per additional eligible member. Monster-level EXP penalties and the progression curve are not yet implemented.

## 2026-11-30 — Learnable Resurrection (original implementation, class placement corrected above)

- Added trainable Resurrection (subsequently corrected to the Priest branch), with a genuine client icon. Auto-Cast prioritizes reachable fallen party members, conserves SP when ready, and works with saved cooldowns and offline field settlement.
- The instant cast's 40 SP, 45-second cooldown and 30% HP are provisional. The fallen marker still needs an authentic native lying action.

## 2026-11-30 — Hunt progression and experimental endgame baseline

- Replaced boss-based roster gates with forest and field-miniboss hunt milestones; migrated previously unlocked slots and added field-specific miniboss tokens exchangeable for existing non-exclusive gear.
- Added three experimental long-term insignias, including the approved Frontier material baseline; displayed actual field sources and added MATK support for insignias. Further map coverage and economy tuning are pending.
- Applied the owner-selected doubled-HP strong-trial values to four existing MVPs, with old boss HP migrated proportionally. Short synthetic fights still do not demonstrate the desired difficulty; expanded MVP encounters and rewards remain outstanding.

## 2026-11-30 — In-place manual revival (first increment)

- Fallen field adventurers stay at their location and can be selected and revived for free; old down-at-camp saves still recover there. Boss fields remain excluded from offline fights.
- Added a provisional 30% HP recovery and 60-second per-character manual cooldown on existing active MVP maps, with saved deadlines. At that increment the temporary selectable fallen marker was not an authentic lying sprite and automatic revival was not yet implemented.

## 2026-11-30 — Balance research and implementation handoff

- Recorded the owner-approved 168-hour reference, 20-level party gap, free field revival, active-only on-map MVP direction, doubled test HP and long-term insignia goals.
- Added reproducible analytical projections, isolated policy prototypes, stress tests, four-hour offline probe, MVP tests and manual-test plan. No gameplay implementation or production balance changes were made.

## 2026-11-30 — Faster map discovery

- Rebuilt deployment around a compact searchable map gallery, defaulting to the viewed field and keeping confirmation visible.
- Split navigation into ten illustrated geographic categories with an animated direct map popover. Simplified the world atlas to direct map cards, search and region chips.
- Reused the project’s actual map previews for background scenery after reviewing online Ragnarok map references; no new externally sourced art was imported.

## 2026-11-30 — Moving hunt range and return cast

- The auto-battle search circle follows each adventurer, updates live with the slider, and supports a radius up to 192. Marked hunts and support still impose separate boundaries.
- Removed Hold and Skill from the Orders row. Retreat now takes a three-second Butterfly Wing-inspired cast, cancellable by orders; damage can defeat the caster but does not interrupt the cast. Legacy safety retreat uses the same rule.
- Return casts and expanded ranges survive v1 saves; offline farming uses the same timing. Boss fields still disconnect immediately on offline settlement to prevent offline boss rewards.

## 2026-11-30 — Regional field navigation, World Gate and immediate retreat

- Replaced the flat 81-map rail with six region controls and a scrollable destination branch to the right, including level range, field/dungeon/boss type and live roster presence.
- Added a South Prontera World Gate with a canvas hit target, continuous teal portal animation and an expanding activation pulse; both the button and field interaction open Prontera destinations.
- Manual Retreat and automatic HP-safety retreat now recall immediately to camp, clear live orders and leave a map-scoped return effect. Updated button/tactics copy, tests and direction/architecture docs.
- Completed six-map Fit/72% gameplay captures, the requested 11–24% map views, 72% combat crop, phone sheet and gate pulse under ignored `artifacts/visual-review/`; documented a direct visual comparison with Origin and RO3 reference stills in `MAP-VISUAL-PASS.md`.
- The sweep exposed expanded map themes without a renderable fog palette. Added explicit palette aliases and a regression over all 81 maps; the South Prontera first-expedition coach now stays on its labeled start map.
- Verification: `npm test` (303), `npm run check` (27 modules), asset verification, `npm run build`, build-browser smoke, and the full Playwright suite (61/61).

## 2026-11-29 — Textured field platform

- Replaced the painted gameplay terrain with culled height-mesh chunks, blended ground materials, animated shallows, underwater caustics and wind-driven ground cover.
- Authored 27 surface packages. Added scanned scenery, camp dressing, raised canal walls, stone arches, mine supports, tracks, interior columns and desert ridges.
- Derived all 27 atlas cards and the minimap from the runtime scene.

## 2026-11-29 — Three playable regional dungeons

- Opened Prontera Culvert, Byalan Dungeon and Mjolnir Dead Pit with six native animated enemies, contracts, materials, gear drops, and routes between two hunt pockets apiece.
- Enlarged battlefield sprites, registered picking to the drawn frames, and added walkable boundaries to the expanded dungeon minimap.
- Restored stat drafting for adventurers without allocated attributes and migrated supported short technique IDs in older guild saves.
## 2026-11-29 — Rebuild staged monster roster and finish carry-over wiring

- Reconstructed 42 unplaced monsters/cards from the session transcript with
  generator-owned JSON/docs, provisional stats/rewards, affinities, per-mob card
  chances and basic-only gear pools. Candidate lists cover all 21 unplaced atlas
  destinations; flagged habitat/art/level fallbacks are not approved live spawns.
- Imported 42 pinned native monster textures and 42 genuine card illustrations;
  recorded hashes and native PNG/WebP routing. No maps enabled. Shared placement
  data keeps the nine live species / four live cards distinct from staging and
  loads only placed monster textures at startup.
- Finished Party-tab overview/actions, camp-card merchant removal, uniform shop
  columns, and ally-heal gating / First Aid self-only behavior. Kept pets/eggs and
  the intentional five-potion party readiness milestone.
- Fixed missing character-modal pages and chat-preference persistence; phone
  chat starts collapsed without covering the command deck. Smoke helper now uses
  current Gear navigation / basic-only merchant rules; jsdom is a dev dependency.
- Verification: check, 144 unit tests, assets verification, build, 18 smoke checks,
  build-browser boot, and eight focused desktop/phone/feature browser tests pass.
  Full browser acceptance still fails; see HANDOFF for exact failures and limits.


## 2026-11-29 — Recover interrupted party and guild feature branch

- Integrated the seven saved PR #14 commits onto the current foundation: named
  parties, command-deck monitor, potion purchasing/drops, basics-only merchant,
  sell-back, collection/achievements, pets/eggs, local chat/friends, three guild
  contracts, guild profile/quests, and card combos.
- Resolved conflicts without reverting the newer Renewal statistics, genuine RO
  art, active-only skills, or unified gear/bag interface.
- The later uncommitted monster-roster patch shown in the owner's screenshot was
  not available in this checkout or the remote branch and is **not recovered**.
- Validation: syntax, 138 unit tests, asset verification, and build pass. Browser
  tests and smoke are not passing; see the recovery section in `HANDOFF.md`.


## 2026-11-28 — Authentic RO skill icons, 300×400 card illustrations, Lv. 150 Renewal stats & instant cast, active-only combo priority, and unified Gear/Bag UX

- **100% genuine Ragnarok Online skill icons (`229/229` skills)**: Expanded
  `scripts/skillicon_map.json` and `scripts/import_skill_icons.py` across all
  Transcendent, 3rd/4th-job, Expanded, and Doram skills (`225` SHA-verified
  `24×24` RGBA PNGs in `public/assets/skill-icons/`), emitted `src/skill-icons.json`
  for immediate synchronous icon resolution, and removed the procedural CSS
  `.skill-icon::before`/`::after` rune placeholder rules from `src/style.css`.
- **Genuine RO `300×400` card illustrations & `24×24` supply icons**: Added
  `scripts/import_card_art.py` + `public/assets/card-art/` (`peco.png`,
  `scorpion.png`, `skeleton.png`, `phreeoni.png` at `300×400`, `card-icon.png`
  at `24×24`) and `public/assets/item-icons/` (`17` `24×24` potion, refinement
  ore, and monster loot icons) with SHA-256 provenance, wired into `CARDS`,
  `ITEMS`, `MATERIAL_RO_IDS`, and `supplyIconPath()`.
- **RO Renewal Base Lv. 150, sub-stats, ASPD cap 192, and DEX/INT instant cast**:
  Raised `MAX_BASE_LEVEL` to `150` (`BASE_STAT_CAP = 120`, `MAX_ASPD = 192`) with
  progressive Renewal status-point gains and raise costs; upgraded `stats(c)` to
  compute `statusAtk + equipAtk`, `statusMatk + equipMatk`, `softDef + hardDef`,
  `softMdef + hardMdef`, `hitScore`, `fleeScore + perfectDodge`, `crit`, `aspd`
  (capped at `192`), and DEX/INT variable cast-time reduction reaching `0.00s`
  instant cast (`instantCast: true`, resolving immediately on the cast tick
  without a channel bar) at `150` total DEX or `2×DEX + INT >= 360`.
- **Active-only Auto-Skill & Combo Priority (`1 → 4`)**: Excluded `passive`
  skills from active cast slots, promotions, and legacy save arrays (`isActiveSkill`),
  added `skill-reorder` and `skill-preset` simulation commands, and built an
  interactive `comboPlanner(c)` queue in `src/skills-ui.js` / `src/app.js`.
- **Unified Character Gear & Guild Bag UX**: Added genuine `24×24` item icons to
  all 8 paperdoll slots, inline base stats + live `.gear-delta` comparisons,
  inline refinement, `300×400` RO card socketing frames, and Guild Bag slot
  filters + character switcher + direct equipping (`tests/ro-overhaul.test.js`).

## 2026-11-29 — Authored world art and camera registration

Prepared 27 individual fixed-angle environment packages and atlas previews. Integrated the six current fields, image-backed minimaps, relief-aware pointer targeting and ground-contact drawing. Fixed the early camera transform restore that separated trees and actors from their field. Added a browser regression and a sandbox-ready map authoring handoff.

## 2026-11-28 — Card combos

- Four hand-picked card combos (`CARD_COMBOS` in `src/data.js`), original designs
  rather than imports. A combo is active while every listed card is worn anywhere
  on the adventurer (socketed gear or the legacy card slot): Desert Hunt
  (Scorpion + Archer Skeleton, +12 ATK), Stone Guard (Peco + Phreeoni, +10 DEF),
  Pack Rider (Peco + Scorpion, +6 DEF, +80 Max HP), MVP Banner (all three of
  Phreeoni, Scorpion, Archer Skeleton, +20 ATK, +200 Max HP).
- Active combos apply inside `stats()` and show on the character sheet.
- Tests: combo activation across gear pieces and the exact ATK delta.

## 2026-11-28 — Guild profile and guild quests

- **Guild** button in the field notes: rename the guild (1–24 characters), pick
  one of twelve logo slots, see members, and track the guild quest.
- Logo slots are empty frames for now; artwork is added later. Saves store the
  slot id only (`slot-1` … `slot-12`).
- Guild quests run in order and count progress from the stage start:
  Clear the fields (100 kills, 500 Zeny), Keep your word (3 contracts claimed,
  800 Zeny), Sanctuary breaker (Baphomet, 1500 Zeny).
- Tests: rename validation, logo slot validation, quest gating and stage advance,
  and a browser flow.

## 2026-11-28 — Guild contracts: three at once, four new hunts

- The guild can hold up to three hunting contracts (`MAX_CONTRACTS`). Each one
  counts its own kills, offline included. Abandon a contract to free a slot.
- Four new contracts: Clear the graves (Payon zombies), Poring cull (Meadow),
  Stray Peco herd (Morroc), Willow grove (Forest). The board shows progress per row.
- Older saves that held one contract (`s.bounty`) move into `s.bounties` on load.
- Top-bar button reads "Contracts · n/3", or "Claim n contracts" when any are ready.
- Tests: three-contract limit, per-contract kill counting, and save migration.

## 2026-11-28 — World chat

- Chat box docked bottom-right with World, Whisper, Guild and Friends tabs.
  World shows every channel and can hide drop logs, whispers, guild, friends,
  system and trade lines. Drop and system lines come from the field journal, so
  combat code is unchanged.
- Minimise with the − button; cycle S/M/L sizes with the Size button.
- Messages are stored in the save (`s.chat`, capped at 200). Friends are
  unique names, capped at 30. Chat is local until multiplayer exists.
- Layout and filters are per device (`ragna-tactics:chat-ui`).
- Tests: send validation and caps, friend rules, and a browser flow.

## 2026-11-28 — Pets and eggs

- Eggs in four grades (Common, Rare, Epic, Legendary) drop from field kills and
  bosses (`EGG_DROPS` in `src/pets.js`). Field drops are rare: 1.2% common and
  0.1% rare per kill. Baphomet drops rare and epic eggs; Phreeoni drops epic and
  legendary eggs.
- Hatching at camp rolls the pet grade from the egg table (`EGG_HATCH`). Pets
  are tamed field monsters, so they use native monster sprites.
- Pets equip to one adventurer at camp and add flat ATK, DEF and HP while equipped.
- Merge: three pets of one grade become one pet of the next grade. Legendary
  pets cannot merge.
- New **Pets & eggs** button in the field notes. The character sheet shows the
  equipped pet.
- Tests: hatch table and egg counts, equip bonus through `stats()`, merge rules,
  and a browser flow from hatch to equip.

## 2026-11-28 — Merchant sell-back, achievements, and collection book

- Merchant sell-back: unworn equipment in shared storage sells for 50% of the
  merchant's buy price (`sellPrice`, `SELL_RATE`). Set pieces follow the same rule.
- Achievements (9): first hunt, 50 and 250 kills, contract kept, Baphomet,
  Phreeoni, five and all monster kinds recorded, first card. Each pays Zeny once.
  Claimed from the new **Collection book** button in the field notes.
- Collection book: monsters (name and kill count, unknown entries show `???`),
  cards, and a count of equipment types found. Records are created lazily, so
  older saves still load; `validateState` checks the new fields.
- Bounty claims now count toward the contract achievement (`milestones.bountiesClaimed`).
- Tests: sell-back, achievement gating, book records and bounty count (sim);
  browser test for claiming and selling.

## 2026-11-28 — Named parties, merchant rules, and potion economy

- Parties are named and persistent: form one from the roster with **New party**
  (2–5 members, first checked leads, max 5 parties). The name, members and leader
  stay visible in the roster until the party is disbanded. Deploy sends a whole
  party from the Deploy dialog; `disband` is refused while a party is in combat.
- Command deck gains **Orders** and **Party monitor** tabs. The monitor shows the
  focused party's members and the selected adventurer's details; the top-bar
  **Character** button is removed. Right-click a portrait to open the character
  sheet (Overview, Gear, Skills, Stats, Job).
- The character sheet's Overview tab holds level, job progression, HP/SP/ATK/DEF,
  potions, role, location and party. Tactics and farming orders stay in the
  party monitor.
- Camp merchant: sells only basic equipment up to Base Lv. 80
  (`scripts/build_gear_catalog.py` `shop_sellable`; `src/gear-shop.json`
  regenerated, 102 entries). Set pieces and higher-level gear are farmed.
  Merchant tiles share one size and a two-column grid.
- Potions: no refill. Buy them at the merchant (20 Zeny each, up to 10 per
  adventurer, camp only), or find them: 8% chance per kill for the killer.
- Camp management tab is removed. **Recover** is a command-deck button. The
  merchant opens from the camp card and the ⌂ icon, not from the camp modal.
- "Heal allies below" is hidden for classes without an ally-heal skill
  (Assassin); self-only healers see "Heal yourself below" (`canHeal`/`canHealAllies`).
- Tests: sets (merchant rule, Lv 80 cap, set pieces absent), sim (party,
  disband, party-join, deploy-by-party, potion-buy, heal capability),
  persistence (empty party round-trip), browser spec updated for the new
  selectors plus a merchant/party monitor test.


## 2026-11-28 — Camera fit, chunk-budgeted terrain, and apron culling

- Ported the terrain visual pass onto this branch (`src/terrain.js`, 24 tiles,
  34 props, `docs/MAP-VISUAL-PASS.md`) and rebuilt the renderer's ground
  pipeline around chunk canvases with a two-tier overview: a cheap tier-0 sheet
  covers wide zoom on the first frame, and the belt alone is upgraded to a
  tier-1 sheet in ≤6 ms slices.
- Camera: shared zoom clamps (0.08–1.8), fit-zoom ×1.24 with panel-aware
  margins, resize keeps the player's camera, zooming clears unit follow, and
  pointer gestures are hardened (setPointerCapture with cancel handling, minimap
  slop so a click still recentres, centre-anchored wheel zoom).
- Chunk budgeting: visible chunks build proximity-first under per-frame budgets
  with eviction protection; `window.__ragnaDebug.renderer.probe` exposes
  chunksBuilt/Evicted, overview tiles/upgrades and longestBuildMs.
- Terrain painters are rect-culled (streams, pools and bridges by flow bounding
  box, edge-band apron cells one at a time, rim dashes, road clods, scatter
  points), and `paintRim`'s early-return was unsatisfiable before (sign error)
  so every chunk paid for rim dashes. Apron chunks went from ~87–110 ms to
  ~10–25 ms; belt chunks stay ~3 ms. Output is pixel-faithful to the unculled
  painter across 11 probe chunks (identical diff counts before/after culling).
- New `tools/profile-terrain.mjs` before/after profiler
  (`artifacts/profile-before.json` / `profile-after.json`): fit-pan p95 went
  400–620 ms → 17 ms, longest idle task 1.2 s → 175–210 ms (first ring), and
  panning after idle builds with no long tasks; zero chunk evictions.
- 8 new Playwright regression specs cover fit clamps, zoom limits, resize
  keeping the camera, chunk budgeting, idle rebuild quiescence, the two-tier
  overview upgrade, phone camera controls and the minimap outline.
## 2026-11-28 — Gear sets from rAthena's item combinations

- **Eight real Ragnarok Online gear sets**, derived from rAthena's
  `db/re/item_combos.yml` at the pinned commit by the new
  `scripts/build_gear_sets.py`: four Black Leather Boots + Rider Insignia pairings
  (+10 Flee), the three Survivor's Rod + Cloak Of Survival pairings (+5% MATK, plus a
  Neutral resistance this game does not model and which the set therefore records as
  skipped), and Tidal Shoes + Wool Scarf (+10% Max HP, +5 HP recovery). The generator keeps only combinations
  whose *every* piece is in this game's catalog, drops any where two pieces share a
  slot, and translates only the `bonus` clauses the stat model can honour — a bonus it
  could not express is dropped, never approximated, and the set records which clauses
  were skipped.
- The combo reader had been dropping the last line of every upstream script (it matched
  `.*\n`, and an entry's final line has no trailing newline), which silently halved the
  Tidal Shoes bonus to `+5 HP recovery` and hid four Rider combinations entirely. It now
  reads the indented block to its end, so a set's bonus is the whole upstream script.
- Two more things were wrong in the same reader and are now right: `bFlee2` had been
  mapped to a "flee rate", but it is *perfect dodge*, a different stat — that is why
  Excelion Suit + Excelion Wing is not shipped (its only other clause is a cast-delay
  penalty, which this game has no model for); and a `BaseLevel > N ? A : B` clause had
  been collapsed to branch A plus a gate, which would have understated the bonus at
  level 99. Level-dependent *values* are not gates, so the set is now dropped instead.
- **`src/sim.js` applies them.** `activeGearSets(c)` completes a set only while every
  piece is worn and any refinement/base-level gate the upstream script carried is met
  (a `Refine ≥ 9` clause is not a bonus at +8); `stats()` folds the flat stats in and
  scales the `*Pct` values, so ATK/DEF/MATK/Max HP/SP/Flee/ASPD all respond.
- **Sets are visible where they matter.** The merchant marks each set piece with the
  pieces it still needs and the bonus it unlocks, and the equipment sheet lists the
  sets an adventurer has active or is partway through.
- **The merchant stocks every set piece**, so a set is always completable: curation in
  `scripts/build_gear_catalog.py` now orders them into `gear-shop.json` (117 keys) and
  relaxes the shop-value filter for a token-priced piece while still refusing unpriced
  or admin-scale gear.
- Guards: `tests/sets.test.js` (6 tests — catalog/shop membership, slot uniqueness,
  lookup by piece and by combination, the bonus reaching `stats()` only when complete,
  a refinement gate, and a buy → equip → unequip run through the real command boundary)
  and three more jsdom smoke checks (18/18). `npm run assets:verify` now also checks
  `gear-sets.json` is current. `npm test` 112/0.

## 2026-11-28 — Per-class weapon visuals

- **Every class now shows the weapon it actually holds.** The client stores one weapon
  sprite per class per weapon type and draws it *only* during an attack motion, so the pack
  exports attack-only overlays (`weapon-<job>-<sex>-<family>` in `index.json`) instead of
  baking one weapon into each body. 182 weapon sets, pinned by blob id and SHA-256 in
  `scripts/class-weapon-pins.json`: melee, spear, axe, mace, dagger, rod, staff, book, bow,
  whip, knuckle, revolver/rifle and shuriken, for both genders.
- **The equipped item decides what is drawn.** `src/sprites.js` maps the item's real
  rAthena `kind` (`One-Handed Sword`, `Two-Handed Rod`, `Grenade Launcher`, …) to a family,
  picks the class's overlay for it and swings on that weapon's own motion. Classes with no
  art for the exact type follow the client's fallbacks (two-hander → sword, katar → dagger),
  and transcendent/third jobs borrow their second job's kit, exactly as the client does.
- **Bodies bake the swing motions too** (`fist`, `thrust`, `swing`, `aimed` route sets), so
  a bow, a gun or a two-handed staff uses the client's aimed pose while a sword uses the
  swing — the pose is no longer fixed at import time.
- The five legacy core weapons now carry their real `kind` (from the pinned rAthena item
  database) so every weapon resolves to a family; `artifacts/weapon-overlays.png` is the QA
  sheet of ten families on both genders.
- Guards: `tests/assets.test.js` gained a weapon-overlay test (every real family present,
  overlays hold attack-motion routes only, all files on disk);
  `scripts/import_class_sprites.py --verify` now checks each class has an overlay for every
  weapon family it was imported with. `npm test` 106/0, `assets:verify`, `smoke` 11/11.

## 2026-11-28 — Real RO class sprites, skill icons, and a full equipment catalog

- **Every one of the 59 jobs now renders its own native Ragnarok Online body.**
  `scripts/import_class_sprites.py` decodes the client's `.spr` / `.act` files
  (`devilm/costume-ro`, plus the client weapon sprites Prontera-Grind already pins)
  and composites them like the client: body at the ACT origin, head at
  `body attach - head attach`, held weapon shifted the same way. 40 classes ×
  two genders = 80 outfits in `public/assets/wardrobe/classes/` (146 files, 6.6 MiB),
  listed in the derived `index.json` key `classWardrobe`. Idle, walk and attack in
  eight directions with the client's own delays. Nothing is redrawn or recoloured.
- **Genuine RO skill icons** (161) and **item icons** (524), imported from the
  client texture set and `nadesh52/ragnarok-asset`; the procedural placeholders are gone.
- **Equipment catalog rebuilt from rAthena** (`db/re/item_db_equip.yml`, fetched on
  demand and hash-pinned): 524 icon-backed weapons/armour with real stats, class
  restrictions and shop values.
- **Guild-camp merchant**: a `shop` modal with slot tabs, level-band groups, real
  item icons, who-can-equip-it hints and a live purse; `gear-buy` runs through the
  normal command boundary and lands the instance in shared storage.
- New guards: `tests/assets.test.js` (every job has both genders on disk, the class
  pack indexes exactly the missing outfits, every shop row has a genuine icon and a
  price) and `tools/smoke-assets.mjs` (`npm run smoke`, jsdom, 11 checks) booting the
  real app to prove icons, sprites and the merchant resolve to files.
- `npm run assets:verify` now also verifies the class pack, both icon sets and that
  the gear catalog is up to date.

## 2026-11-28 — GM tools

- Added an opt-in GM playground (`src/gm.js`) with a `GM` tab in the top bar:
  max level (Base 99 + 196 attribute points + full HP/SP), manual level entry, a
  class-change dropdown covering all 59 jobs, learn-every-skill / reset, guild-wide
  ops (max party, +Zeny, all materials, every gear piece, five of every card, 100
  potions each, unlock milestones, fill the roster), field controls (repopulate,
  clear, boss clear, party heal, retreat, respawn) and a full skill-FX gallery that
  plays all 176 flourishes on the current field.
- Every GM action runs through the normal `command()` boundary, so it is
  journaled, persisted and still passes the save validator — no debug back door
  into the state.
- The tab is off by default: `?gm=1` enables it on that device and remembers the
  choice, `?gm=0` (or the panel's Hide button) turns it off again. Settings also
  offers an Enable GM tools button and the exact recovery link.

## 2026-11-28 — Class skill trees, RO skill FX, and complete attack swings

- Rebuilt the skill system around a 229-skill catalog covering all 59 jobs, each
  with its own job-level-gated tree, prerequisites, icon family and SP/cooldown
  economy (`src/skills-catalog.js`, `src/skillcore.js`, `src/skills.js`).
- Added multiple named builds per class family (`SKILL_BUILDS`) — Sniper keeps its
  three archetypes (Trap Master / Auto-Attack / Falcon) and every other family has
  two or more presets that show up as cards in the Skills workspace.
- Moved all skill flourishes into `src/fx.js`: 176 FX ids mapped onto 14
  archetypes and 18 colour families, drawn with a glow underlay, hot-core flash
  and radius-scaled line weights. `tools/fx-preview.mjs` renders every id to a
  contact sheet (`--all`).
- Finished the attack animation for every class: attack actions resolve to their
  final pose instead of looping, the simulation stamps `attackSwing` on each
  basic attack, monster attack and offensive cast, and the renderer holds the full
  swing even after the 0.4 s attack flash expires.
- Fixed the FX preview rasteriser, which drew at 1× into a 2× buffer (halving
  every flourish and aliasing it into dashes).
- Validation: 15-module check, 100 tests, static build, and FX contact sheets for
  all 176 flourishes.

## 2026-11-27 — Playable foundation 0.1

- Established the owner-confirmed direction and a root AGENTS.md for continuation.
- Added the independent ES-module simulation, local persistence, offline worker,
  original native sprites, responsive tactical interface, and first playable loop.
- Added two fields, six first jobs, party/solo commands, equipment/storage, and
  a real-time boss that unlocks further Novice recruitment.
- Added pinned asset provenance, offline verification, static build, tests, and a
  CI workflow template. GitHub rejected publishing an active workflow because the
  connected OAuth app lacks the workflow scope; enable the template later using
  a connection with workflow access. Game source delivery does not require it.
- Validation: syntax/import checks, 30 simulation/persistence tests, eight Chromium
  scenarios, and all 38 imported original files verified. Desktop/boss/mobile-width
  screenshots inspected. Static build checked. No multiplayer or production
  hosting is configured.

## 2026-11-27 — Expedition controls

- Added animated button presses, ground-order feedback, and dialog transitions.
  Map and job cards use native monster and class portraits.
- Added hunting areas, automatic party spacing, a persistent job-ready notice,
  and a second real-time boss cast with a safe centre and countdown.
- Offline reports now list equipment and material drops and count each shared kill
  once. Older version-one saves load with unrestricted field assignments.
- Seeded starter parties cleared Baphomet after five simulated minutes of training
  as Swordsman/Acolyte, Archer/Mage, and Thief/Merchant. The new tests exercise
  hunt orders, touch and reduced motion, job selection, ring damage, and reporting.

## 2026-11-27 — Combat reliability, expedition goals, and browser QA

- Prevented remote basic-attack/skill damage by validating map identity and actual
  reach at resolution; tightened Hold/focus/farm leashes and made leader assist
  override stale follower target locks only within the follower's boundary.
- Clamped combat repositioning to the battlefield and clarified manual move versus
  safety-retreat priority and party behavior after retreat/leader defeat.
- Added a six-step first-expedition goals panel with progress and next actions, plus
  backward-compatible save behavior, attention cues, tactical-order feedback, and
  clearer boss/job/recruitment feedback. Retreat threshold controls now represent
  preset values at 1% increments.
- Added simulation, persistence, and browser regressions. Verified 45 unit tests,
  14/14 Chromium scenarios, all 38 original assets, static build, and built-output
  smoke test. Refreshed desktop/mobile-width/boss/world/job screenshots were inspected.
- Remaining coverage limit: no physical-device or full multi-browser verification;
  manual unscripted balance playthrough remains follow-up.

## 2026-11-27 — Party tactics and world management

- Added role-aware positioning, bounded per-character skill/healing/potion/retreat
  thresholds, target preferences, leader assist/failover, and save defaults for
  existing version-one saves. Manual movement remains an explicit override; Farm
  resumes each character's assigned hunting area.
- Added a party roster summary and leader handoff, plus a world overview of map,
  activity, assignment, HP/supplies, direct navigation, and attention events.
- Added sim/persistence/browser regression coverage and updated game/architecture/
  testing/handoff/roadmap guidance. Preview server now binds to all interfaces.
- Verified `npm run check`, `npm test` (39 pass), `npm run assets:verify` (38 files),
  and `npm run build`. Browser tests and screenshots could not run: Playwright's
  Chromium binary is missing and download from `cdn.playwright.dev` was blocked;
  `npm run test:build` is likewise pending a browser-enabled environment.

## 2026-11-27 - Adjustable hunting areas

- Added three hunting radii, a placement preview and a keyboard-accessible centre-on-unit action. Existing marked areas retain their radius after loading.
- Browser tests launch this checkout on a dedicated port. Added party, save, invalid-order and touch/keyboard coverage for the editor.

## Second jobs and Prontera forging

Six second jobs with native sprites and signature skills now unlock at first Job Lv. 40. Added material recipes and a camp Blacksmith discount.

## Morroc Dunes and monster cards

Added a concurrent desert field, native Scorpion and Peco Peco sprites, two collectible cards, camp socketing and card-aware equipment storage. Offline reports include card drops.

## Sandsea Hollow

Added Phreeoni, a new live MVP arena, alternating gather/scatter mechanics, and a guaranteed socketable MVP card.

## Character builds

Added six trainable attributes with previews and permanent stat allocation. Old characters receive their full earned point budget.

## Bounty board

Added three repeatable hunting contracts, shared live and offline guild progress, and explicit reward claims.

## Spells and the monster field guide

Added eight elemental spell loadouts across Mage and Wizard, affinity-based skill damage, native monster portraits, weaknesses and map shortcuts.

Added the Caravan brooch recipe, a cross-region reward for desert and forest materials.

## Payon Cave

Added two native undead monsters, Holy offensive loadouts for support jobs, a repeatable bounty, Archer Skeleton Cards and the Payon reliquary.

## Payon equipment refinement

Added ore drops, three guaranteed refinement ranks, and independent storage of refined and carded gear.

## Transcendent progression

Added six camp promotions with native wardrobes, upgraded combat specialties and preserved caster loadouts.

## 2026-11-27 — Larger South Prontera and single-screen interface

- South Prontera is now a larger field with a camp exit, branching roads, the Poring
  Meadow, and a separate Fabre Thicket. Each map has its own bounds, and hunting
  radius now decides where a character farms.
- Added pan, zoom, Find (cycles through and follows adventurers), a compact minimap
  with party markers, the visible camera area, and click-to-navigate.
- Rebuilt the layout as one screen: the battlefield is largest, the roster, map
  switcher and command bar stay visible on desktop, and equipment, jobs, stats,
  storage, bounties and the field guide open in on-demand panels. Phones use roster
  portraits and bottom sheets. No page scrolling during ordinary play.
- Imported 11 original terrain images (3 tiles, 8 props) and their upstream anchor
  file from the pinned Prontera-Grind commit (103 original files total), with native
  anchors and provenance. See ASSET-CREDITS.md
  for the gaps.
- Rendering: terrain is drawn in cached chunks with a small margin. The cache is a
  bounded LRU of 96 chunks, which covers the whole largest map. Measured on the
  sandbox's headless Chromium: static frame draw 0.4 ms median (141.6 ms before the
  cache fix), and a real mouse pan at 1366×768 held 16.7 ms median, 16.8 ms p99, with
  no frames over 33 ms. Camera movement does not touch the simulation.
- Fixed: the minimap canvas inherited `left/top:0` and sat in the top-left corner.
- Redeploying starts a fresh expedition and clears the previous hunting area.
- Saves from earlier versions still load. Validation is bounds-aware per map.
- Validation: syntax/import checks (8 modules), 61/61 simulation and persistence
  tests, 27 browser scenarios (including a two-area South Prontera playthrough that
  reloads the guild and checks areas, radii, maps and kills), 103 asset files verified,
  static build, and built-site browser check. Screenshots at 1366×768, 1440×900 and
  390×844 were inspected.

## Character management and live monitoring

Added a character sheet, field/roster/alert monitoring, expandable minimap with roster jumps, and the larger-map implementation brief.

## Independent adventurer play

Added a non-modal Character workspace, paper doll with gear deltas and card socketing, stat previews and job advancement. Added individual field orders and a three-slot hotbar with two rankable techniques for each core job family.

## 2026-11-28 — World atlas and combat motion

- Added 27 destinations across six regional groups, with recommended level
  filters through Lv. 150 and a playable-only filter. Destination names reference
  Ragnarok Online locations. Six live destinations
  link to the field viewer and the deployment picker.
- Interpolated unit positions and camera tracking across simulation steps.
  Walking animation keeps its phase through directional changes. The map overview
  renders from first view and detailed terrain chunks load in bounded batches.
- Added attack, skill, critical, incoming and boss damage treatments, a cast
  progress bar and impact accents. Automatic casts hold the unit in place and
  resolve before the next attack. Combat text and optional impact shake are
  display preferences, with reduced motion respected.

## 2026-11-28 — Learnable skills and skill FX

- Added `SKILLS`: a learnable catalog for every class family (Novice through
  Rune Knight, Arch Bishop and the expanded lines). Each skill has multiple
  ranks, a job-level unlock per rank, its own SP cost, cooldown, range, element,
  status and an `fx` flourish id.
- New commands: `skill-learn` (one rank at a time, camp only, job-level gated)
  and `skill-active` (choose which learned skill is cast). Promotion resets
  training and hands over the new line's rank-1 signature skill.
- Learned skills now drive the cast: strikes hit one target, area skills sweep
  at most three and stagger them, heals pick the most wounded allies, buffs
  refresh instead of re-firing. Learned ranks add power to the trained skill
  only, so existing build maths is unchanged.
- Skill FX layer in the renderer: 13 flourishes (arc slash, thrust, blast ring,
  bolt, holy sigil, mending motes, shockwave, wind spiral, venom, frost, spark,
  ward and aura) drawn on the angled ground plane from `effect.fx`, with reduced
  motion respected.
- Skills are now a first-class Character panel page: rank grid with next-rank
  gates, power preview, flourish label and a "cast this" control, shared by the
  Skills modal. `tests/fx.test.js` covers the catalog, the flourish record and
  the markup helpers with a headless canvas recorder.
- Minimap roster jump (carried over from the terrain PR, map art excluded):
  clicking a party marker on the minimap or the expanded overview now selects and
  follows that adventurer; clicking empty ground still moves the camera.
- Save validation: `skills`/`activeSkill` migrate for pre-skill v1 saves, rank
  caps and unknown ids are rejected, and stale ranks from a previous job line are
  dropped rather than failing the whole save.
- Validation: `npm run check` ✅, `npm test` ✅ 95/95, `npm run assets:verify` ✅
  103 files, `npm run build` ✅. Browser verification was added for the Skills
  page flow but could not run here: Playwright's Chromium download is blocked in
  this sandbox.

## PR 25 map completion

Doubled all 81 playable dimensions, replaced the ring/grid templates with regional route networks, enlarged named architecture, grouped navigation into threes, added arrival portals and a dedicated recall flourish, and migrated older coordinates onto connected ground. See docs/PR25-COMPLETION.md for the audit, source files and deferred native teleport art.

### Field navigation and combat feel

- Made the regional destination browser more compact and readable, with explicit
  area groups, recommended map levels, and monster names and levels.
- Increased non-boss populations and placed normal enemies in small hunting packs
  with local respawns. Existing saves retain their encounters and are topped up.
- Fixed the idle/walk animation clock, added deterministic ambient monster
  wandering, stopped automated attacks from sliding during their motion, and
  increased adventurer movement speed. Manual movement interrupts attack motion.
- Limited camera zoom-out to 20%. See [field feel research](RO-FIELD-FEEL.md)
  for sources, gameplay adaptations, and remaining tuning considerations.

### Native combat sprite corrections

- Restore native attack-frame delays for adventurers and monsters instead of
  squeezing whole actions into the short simulation attack flash. A stationary
  actor can finish the visible action; movement interrupts the visual swing.
- Keep expanded-class idle heads on the matching body frame, and synchronize
  the original wardrobe's head and weapon layers with the body pose.
- Load matching or fallback native attack weapon overlays, including a
  class-appropriate training weapon when an expanded class has no gear equipped.
  The original wardrobe has its own fixed weapon attack art. Native weapon
  overlays do not contain standing or walking poses; unsupported families and
  genuinely unarmed classes do not acquire invented weapon art.

### Streamlined party tactics and auto-battle

- Removed tactic preset chips, preset/objective selectors, and the detailed
  healing, target-preference, and automatic-retreat controls from the UI.
  Existing assignment bonuses and other saved tactic preferences remain intact.
  The retired automatic-retreat threshold is disabled for newly created and
  migrated characters; explicit Retreat remains available.
- Auto potions now exposes HP and SP percentage sliders (0% disables). HP uses
  carried Red Potions; SP uses the guild's shared Blue Potions. The merchant sells
  Blue Potions at 100 Zeny, restoring 45 SP each; no potion is created for free.
- Auto-battle opens a target list and range control, including whole-map farming.
  Its on/off state controls automatic target acquisition, not auto-skill casting;
  manual Focus remains available, and Hold/support retain their own leashes.
  Multi-selection applies the displayed settings to each selected adventurer.
  Marking a Hunt area also sets the auto-battle range. Settings persist in v1.
- Replaced the three field skill boxes with a shortcut to the existing Auto-Cast
  skill configuration; manual Skill (Q) remains available.

### Compact auto-battle controls

- Auto-battle settings now expand above the button without obscuring the entire
  field. Elite variants have their own target choice, while MVP and mini-boss
  names carry distinct coloured labels.
- A live ground overlay previews the actual search area as the range changes;
  whole-map selection outlines the field. Unmarked farms re-centre at the
  adventurer when settings are applied; marked areas retain their centre.
- Added a saved Stand still mode. Automatic targeting stays within weapon range
  and line of sight without chasing, kiting, or returning to a farm centre.
  Explicit Move and Focus orders can still override it.
- Resized the command dock's rows so deployed-character controls fit within the
  bottom bar. Opening the character sheet from Party & Tactics closes that drawer.
# 2026-12-02 — imported three-map pilot

- Replace the live South Prontera, Payon Forest and Prontera Culvert surfaces with verified owner-exported geometry and portable textures; correct ground/model atlas orientation and apply source ground lighting/color.
- Bake source scenery triangles for the fixed-camera actor depth queue, and register height, picking, source-floor navigation, minimaps and atlas cards on the same surface.
- Preserve stable map IDs and gameplay tuning; migrate old imported-map positions once without resetting progress or items. Retain authored maps elsewhere.
- Add deterministic native-resolution routing, source/derived asset verification, migration and parity tests, and desktop/phone visual capture tooling.
- Static water planes are included; original client shaders, water animation and animated models remain outside this pilot. See [IMPORTED-MAP-PILOT.md](IMPORTED-MAP-PILOT.md).

Imported map input preserves the pressed floor through panel changes and resolves
nearby visible floor cells at steep cliffs, keeping fine-grid hunt placement usable.

## 2026-12-12 — Earlier-job training follow-up

- Fit the six Gunslinger and five Rebellion presets to their stage budgets and preserve rifle training preferences at promotion.
- Compare final goal ranks across cap promotion and immediate earlier-job catch-up with the full-route diagnostic.

## 2026-12-12 — Full-route preset budgets

- Fit the remaining 31 presets to available ranks, preserving elemental and role-specific priorities and Warlock prerequisites.
- Check all 185 presets for unmet final targets, missing rotation skills and unspent points, including early promotion with and without catch-up.

## 2026-12-12 — Earlier-job save safety

- Protect catch-up checkpoints and local recovery copies against pre-feature readers. Preserve the appropriate rank, Forge or field generation across writes.
- Check live Solo MVP settlement against a newer training checkpoint, including stale revisions and duplicate receipts.
- Add a pinned Renewal cap comparison covering every local skill ID without changing learnable ranks.

## Field skill visuals

- Apply the reviewed effects: 57 current visuals retained, 17 combined, and 274 using the PR visuals.
- Correct 30 effect placements, including self-area effects, marked ground, allies, and attacks with movement or knockback.
- Enlarge the new Sonic Blow flurry without changing its timing. Keep the tiger logo above Tiger Cannon's flames at the hit location.
- Keep skill damage, targeting, cooldowns, audio, and save compatibility unchanged.

## Hearth Hall Tavern

- Seat the first five adventurers together in a firelit timber hall with an innkeeper, leaded windows and a stocked bar.
- Tap an adventurer for Wardrobe, choose a lower close-up camera or turn their standing outfit through eight directions.
- Clear field panels while resting, restore them on exit and keep Classic available from the room controls.

## Expanded Hearth Hall

- Pull the resting camera back and widen the room to 25 seats, including one open bar stool. Add games and chart tables, a woven aisle runner, pendant lamps and flower vases.
- Drag to pan on touch screens and desktops. Tap Hall to return to the opening view. Preserve close-up and outfit camera scales.
- Smooth the room edges separately from native character art and refresh ambient effects up to 20 times per second.

## 2026-12-13 — Equipment, Forge and field balance

- Keep Kronos and Staff of Destruction as hunt rewards with their existing base MATK, upgrades and card slots. Separate their merchant alternatives and show actual sources in the Index.
- Add equipment specialties and distinct accessory roles, and include their effects in gear comparisons and Auto Gear.
- Roll three different normal lines from a mix of attributes and flat combat stats. Percentage specialties remain on the advanced fourth line. Keep prior rolls and paid previews readable.
- Apply a small ordinary-monster HP increase in the mid and late game. Leave starter areas, Clock Tower, Arcane, elites and bosses unchanged.
- Variable instant cast now requires 155 total DEX or 2×DEX + INT at least 380. Skill-specific windups are unchanged.
