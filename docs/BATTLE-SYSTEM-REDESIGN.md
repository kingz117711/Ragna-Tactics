# Battle System Redesign — Proposal & Research

> Owner brief (2026-11-30): the world-chat UI regressed after a previous update;
> combat feels "sloppy and slow" with no skill name, no Ragnarok-style damage or
> critical pop-ups; the whole control system (move / hunt area / hold / farm /
> skill / retreat / recovery / deploy) feels heavy; and the goal is a
> Ragnarok Online / Ragnarok Origin-style experience with mobile auto-controls
> where one player runs several characters that form a party and fight together.
>
> This document is the requested **deep-research + proposal**. Concrete, shipped
> work so far is noted in §0. The rest is a plan for review before implementation.

---

## 0. What is already done in this branch

- **Ragnarok-style floating combat text (shipped).** The simulation already
  emitted skill names, damage, crits, misses and heals — the gap was purely
  presentation. `src/renderer.js › drawCombatFeedback` was reworked and
  `EFFECT_STYLES`/`EFFECT_EXTRA` added so that:
  - **Skill name banner** appears centred above the caster when a skill fires
    (cyan/white, glow halo) — answers "no skill name when a skill is used".
  - **Normal damage** = white numbers with a dark halo (RO style).
  - **Critical** = large gold number with a punchy scale-pop and a small red
    **`CRIT`** flag above it.
  - **Skill damage** = cyan/blue; **boss hits** = orange; **heal** = green
    `+N`; **Miss** = grey (promoted from the blue `status` style to its own
    `miss` effect kind in `sim.js`).
  - Impact rings, rise-and-fade motion and per-kind weights are tuned to read
    like classic RO / Prontera-Grind feedback.
- **World chat:** the chat markup, CSS and `renderChat` in the current tree are
  intact and the `chatUi` init is guarded by try/catch → safe fallback, so a
  stale `localStorage` value cannot break it. See §5 for the open question.

- **World chat minimized state (fixed).** Minimise now **closes the chat panel
  completely** — no leftover 224 px strip clashing with the dock — and leaves a
  single rounded **"▴ Chat"** restore pill (bottom-left on desktop, floating
  pill on phones). Clicking it (or the old `−/＋` tool) reopens with the open
  animation. A **Reset chat layout** button in Settings → Chat layout also
  clears saved prefs and re-renders.
- **Phase B shipped — attack swings compressed into the sim window.** The
  sprite's full swing now plays at an accelerated rate fitted to the
  simulation's attack window (`attackFlash` ≈ 0.4–0.5 s, floor 260 ms) instead
  of over-holding the attack pose across later sim decisions — units resume
  walking/retargeting the moment the sim does, and fast attackers visibly chain
  swings. Walk interpolation was already sub-step smooth.
- **Phase C shipped — render-path cost cuts.** Nameplate glow switched from
  per-unit per-frame `ctx.shadowBlur` to a cheap double-stroke outline; combat
  text is now density-capped to the newest 24 text effects per frame
  (flourishes always play; the `combatText` display filter is unchanged).
  Terrain was audited and is **already GPU-accelerated WebGL2 with frame-skip
  caching** (`terrain-mesh.js › lastKey`), so no terrain cache was needed.
- **Phase D/E shipped — battle deck redesigned.** The Orders pane is now:
  **Auto-battle toggle** (`O`, reflects selection state, drives
  `tactic-config autoSkill`) + **tactic preset chips** (Safe / Balanced / Aggro
  / Farmer / Boss — three new presets added to `TACTICS` + `TACTIC_PRESETS`)
  + the four battle overrides (Move `M`, Hold `H`, Skill `Q`, Retreat `T`) +
  Deploy. **Hunt area, Farm and Recover at camp moved to Party & Tactics →
  Field assignments.** A footnote reminds: steering one member carries the
  whole party.
- **Phase F shipped (mostly pre-existing, now surfaced).** The sim already
  expands orders to the whole party (`expandSelection`) — the deck footnote and
  Move tooltip now say so; deploying a party now auto-binds the **follow camera
  to the party leader** and preselects the squad.
- **Phase G shipped (mobile).** New deck rows have phone breakpoints (compact
  chips, hidden footnote); the mobile minimized chat uses the same restore
  pill; new characters already default to `autoSkill: true` via the `safe`
  preset, i.e. **auto-battle on by default**.

All unit tests pass after each change (`npm test`).

---

## 1. Why battle *feels* slow and sloppy (root-cause, grounded in the code)

The rules engine is sound; the perception problem is in the **timing and
render path**, not the numbers.

### 1.1 Simulation and animation are locked to the same 10 Hz clock
- `src/data.js › STEP = 0.1` (10 ticks/sec). `src/app.js › frame()` accumulates
  real time and calls `tick(state)` in 0.1 s chunks, then `renderer.draw(...)`
  every animation frame.
- Every *decision* (target acquisition, attack commit, FX emission, status
  ticks) therefore lands on a 10 Hz grid. Walks are interpolated with
  `alpha = frameRemainder / STEP`, so position is smooth, but **attack cadence,
  threat flips and effect spawns quantise to 100 ms** — which reads as "laggy".

### 1.2 The attack animation over-holds the unit
- `src/renderer.js › draw()`: `swingMs = hero ? this.sprites.attackMs(c) : 900`.
  The comment is explicit: *"Once a unit swings, the whole attack action plays
  out — including the recovery frames after the simulation's 0.4 s attack flash
  ends."* So a hero is visually pinned in `attack` stance for the **full sprite
  swing** even though the sim resolved damage at the 0.4 s flash. With long
  class swing frames this is exactly the "sloppy / can't move" feel.

### 1.3 The render path redraws everything, every frame, on the main thread
Per `draw()` call the engine:
- re-renders the terrain mesh + props + foreground,
- sorts **all** entities by `x + y`,
- draws a **nameplate per unit with `ctx.shadowBlur = 5`** (`renderer.js` ~L620)
  — `shadowBlur` is the single most expensive canvas op and it runs per unit,
  per frame,
- scans **up to 70 live effects** (`s.effects` capped at 70 in `sim.js`) and for
  each does a `strokeText` **and** `fillText` with per-effect `font`/`lineWidth`/
  `strokeStyle` changes — each state change flushes the 2D pipeline.

During a party-vs-boss fight (5 heroes + retinue + boss + FX), that is the
"whole system is slow" spike. It is **not** the sim; it is immediate-mode
redraw cost.

### 1.4 Camera + follow coupling
- `renderer.followId` smoothly chases the followed unit every frame
  (`blend = 1 - exp(-5·elapsed)`). Good, but combined with §1.3 the per-frame
  work makes the camera feel like it stutters during heavy fights.

### 1.5 TL;DR root causes
| Symptom | Cause | Fix location |
|---|---|---|
| Steppy / laggy inputs | 10 Hz decision grid | client-side animation clock (§2) |
| "Can't move during attack" | full swing over-hold | cancel recovery lock, anim-only (§2) |
| Whole system slow in fights | full redraw + `shadowBlur` + 70× text/frame | cache + batch + glyph atlas (§2) |
| Sluggish walk | low `st.speed` vs map scale | re-tune move speed (§3) |

---

## 2. Combat-feel fix plan (builds on §0)

### 2.1 Decouple animation from the fixed sim step (keep determinism)
- Keep `STEP = 0.1` for **rules** (required for offline/live parity — a
  non-negotiable). Add a **client presentation clock** that drives:
  - walk interpolation (already partially there via `alpha`),
  - attack/skill swing arcs (eased, cancelable),
  - effect lifetimes measured in **wall-clock seconds**, not sim ticks.
- Net effect: same maths, but motion and FX feel 60 fps-smooth and snappy.

### 2.2 Stop over-holding the attacker
- Render the swing as a purely visual eased curve keyed off `attackSwing`/
  `attackFlash`, but **do not gate movement or the next decision on the full
  swing**. Allow cancelling recovery into a move/retreat (RO-style
  "cancel attack into skill").

### 2.3 Make the render path cheap
- **Kill `shadowBlur`** on nameplates; replace with a pre-baked label sprite or
  a cheap double-stroke (the flourish code already uses the double-stroke glow
  trick — reuse it for labels).
- **Cache the static terrain** to an offscreen canvas; only redraw dynamic
  layers (entities, FX, labels) on top.
- **Batch combat text**: cap visible effects to the newest ~24, elide off-screen
  ones earlier, and pre-render digit/letter glyphs into a tiny atlas so we blit
  instead of `fillText` 70×/frame. (The new `EFFECT_EXTRA` table in §0 is the
  per-kind hook this batches against.)
- Keep the existing `combatText` filter (`all` / `highlights` / `hidden`) so
  players can dial density.

### 2.4 Re-tune pace
- Revisit `move()` / `st.speed` so a battle walk is brisk but readable; RO/RO
  Origin keep characters moving almost continuously between engagements. Tie
  leash/regroup distances to the (now snappier) move speed.

These are **renderer/sim-timing only** — no change to `src/sim.js` rules
semantics, preserving offline parity and the DOM-free boundary.

---

## 3. Control-system simplification (the "I don't see the point" problem)

The current deck exposes eight manual orders plus a tactics panel. For an
RO/RO-Origin feel that is too much. **Keep the management powers, move them out
of the battle deck, and lead with Auto-battle + Tactics.**

### 3.1 What already exists (reuse, don't rebuild)
- `TACTIC_PRESETS` + `effectiveTactics(c)` + per-character `c.tactic`
  (`src/data.js`, `src/sim.js`) already define safe/aggressive presets.
- `useAutoSkill` / `tryAutoBuffs` already fire skills and buffs
  automatically when allowed.
- `command(state, { type: 'tactic', tactic })` already re-points a character's
  tactics.

So the **auto-battle brain is 80 % there**. The missing 20 % is UX and a couple
of AI gaps (see §4).

### 3.2 Proposed battle command deck
Replace the eight orders with a compact, mobile-first deck:

1. **Auto-battle toggle** (big, persistent). On = every selected character
   runs its tactic autonomously (seek → attack → skill-on-CD → potion-at-%
   → retreat-at-crit → regroup). Off = manual.
2. **Tactic preset** chip row: `Safe · Balanced · Aggressive · Farmer · Boss`.
   One tap re-points the whole selection via the existing `tactic` command.
3. **Manual overrides** that *temporarily* interrupt auto (RO Origin style):
   - tap enemy → focus target (clears when dead),
   - tap ground → move leader (party follows),
   - tap hotbar skill → cast now (consumes CD),
   - hold/swipe → hold position / leash.
4. **Party & Tactics** tab (already in the DOM as `pane-party`) becomes the
   place to form parties and assign tactics — not individual move orders.

### 3.3 Relocate the management powers
`move` (to a map), `hunt area`, `farm`, `deploy`, `recovery` are **guild
management**, not battle control. Move them to a **Deploy / Guild** screen
(already implied by `src/app.js` hub groups). The battle deck stays purely
"fight now". This directly answers the owner's "I don't see the point having
the whole control system".

---

## 4. Multi-character party auto-battle (the RO Origin goal)

### 4.1 Model: one lead, a party that follows
- A **party** = a named group of 2–5 characters (the project already caps at 5
  and starts with 2 Novices — keep that).
- One character is the **lead** (player-controlled or AI-piloted). The rest
  adopt the **party tactic** and **follow/formation** behaviour.
- This lets **one player run several characters** exactly like RO Origin's auto
  party, while still allowing direct control of the lead.

### 4.2 Party AI (extends `useAutoSkill` flow)
For each non-lead party member each tick:
- if no order override → adopt `effectiveTactics(lead)` merged with own job role
  (`JOB_ROLES`),
- engage nearest target within leash of the lead (front-liners push, supports
  hang back — already hinted by `role !== 'frontline'` logic in `sim.js`),
- use skills/buffs off CD (already coded),
- potion at `tactics.healAt` (exists), retreat at crit-HP (exists),
- regroup to lead when idle (`distance(c, leader) > 5.5` logic already present).

### 4.3 Mobile auto-controls
- **Auto-battle on by default** for the party; the player mostly taps to set
  *where* to fight and *which* tactic, not *how* to swing.
- **Follow cam** already implemented (`renderer.followId`); bind it to the
  party lead.
- **One-thumb UX**: tap-to-focus / tap-to-move / swipe-to-hold, with the skill
  hotbar (`field-hotbar`) as the only manual layer. This matches RO Origin's
  left-thumb movement + right-thumb skill ring.

### 4.4 Preserve the non-negotiables
- Sim stays **DOM-free**; party AI lives in `sim.js` like the current tactics.
- **Offline parity**: the same auto-battle brain runs in the offline worker
  (`offline-worker.js`) — no separate rules. Bosses stay live-only per the
  foundation.
- **Multi-map independence** preserved: a party fights on one map; other
  deployed characters keep farming their own maps.

---

## 5. World-chat UI — resolved

Owner confirmed (2026-11-30) the chat itself works; the actual breakage was the
**minimised state**: it kept a 224 px strip (header + tabs) inside the bottom
dock and clashed with the command deck. Fixed per §0 — minimise now closes the
panel entirely and leaves a single restore pill. A **Reset chat layout** button
in Settings → Chat layout remains as a recovery path for stale
`localStorage['ragna-tactics:chat-ui']`.

---

## 6. Phased roadmap (suggested)

| Phase | Scope | Risk | Files |
|---|---|---|---|
| **A (done)** | RO floating combat text | low | `renderer.js`, `sim.js` |
| **B (done)** | Swing compressed into the sim attack window; no over-hold | med | `renderer.js` |
| **C (done)** | Kill nameplate `shadowBlur`; cap combat text; terrain audited (already cached) | med | `renderer.js` |
| **D (done)** | Battle deck → Auto-battle toggle + Tactic chips + 4 battle overrides | med | `index.html`, `hud.css`, `responsive.css`, `app.js`, `data.js` |
| **E (done)** | Hunt/Farm/Recover relocated to Party & Tactics → Field assignments | med | `index.html`, `hud.css` |
| **F (done)** | Party order expansion (pre-existing) surfaced; follow-cam bound to leader on deploy | med | `app.js` |
| **G (done)** | Mobile breakpoints for the new deck; restore pill; auto-on default (pre-existing) | low | `responsive.css`, `app.js` |

Remaining follow-ups (optional, behind review): a glyph-atlas for combat text,
an explicit Deploy/Guild modal that absorbs multi-map assignment management,
and party-wide tactic adoption for newly joined members.

---

## 7. References
- Ragnarok-Online feedback conventions mirrored from the owner's reference:
  <https://github.com/KzeR7/Prontera-Grind> (skill-name banners, white damage,
  gold crits, cyan skill damage, rise-and-fade).
- Project guardrails: `AGENTS.md` (sim DOM-free, offline parity, 2–5 Novices,
  multi-map independence, asset/spirit rules).
- Existing hooks to reuse: `TACTIC_PRESETS`, `effectiveTactics`, `useAutoSkill`,
  `tryAutoBuffs`, `command({type:'tactic'})`, `renderer.followId`, selection set.
