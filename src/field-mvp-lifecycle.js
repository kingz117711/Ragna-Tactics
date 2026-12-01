// Field MVP encounter lifecycle.
//
// A pure state machine. These functions never mutate their arguments, never
// touch Math.random or Date, and never award anything, so every transition in
// the roadmap (spawn, reset, wipe, retreat, reconnect, save/reload, respawn,
// offline) can be exercised without a running simulation.
//
// Every transition returns a PATCH: an object using the same field names as a
// monster instance (`mvpPhase`, `mvpParticipants`, `targetId`, `respawn`), plus
// optional `*Del` booleans saying what must be deleted and `applyFieldMvpPatch`
// can feed it straight back onto a live monster. Patches are also valid input to
// the next transition, so sequences can be composed and tested in isolation.
//
// Suspended  -> offline, hidden tab, or reload catch-up. The fight is put down
//               before any character tick runs and the MVP is restored whole.
// Roaming   -> the MVP walks its field and takes no interest in anyone.
// Engaged   -> at least one character deliberately joined the encounter.
// Reengaging-> the roster is returning home; the MVP walks back to its spawn
//             point instead of staying camped on a corpse.
// Cooldown  -> defeated. The respawn timer is the only thing running.

export const FIELD_MVP_PHASES = Object.freeze([
  'suspended', 'roaming', 'engaged', 'reengaging', 'cooldown',
]);

// Which phases permit the MVP to act on its own (move, acquire a joined target,
// cast, telegraph). Suspended and cooldown are inert by construction.
export const FIELD_MVP_ACTIVE_PHASES = Object.freeze(['roaming', 'engaged', 'reengaging']);

export const fieldMvpParticipants = m => m?.mvpParticipants ?? m?.participants ?? [];

export const fieldMvpPhase = m => {
  if (!m?.isFieldMvp) return null;
  // Prefer the recorded phase, but derive correctly when a caller has not
  // written one: a timer means cooldown, a roster means engaged. Deriving from
  // `respawn` alone would report a live, fought-over MVP as merely roaming.
  // A running timer always means cooldown; it must win over a stored label so a
  // stale 'cooldown' can never outlive the window and mask a live encounter.
  if (m.respawn > 0) return 'cooldown';
  if (m.mvpPhase === 'cooldown') return fieldMvpParticipants(m).length ? 'engaged' : 'roaming';
  if (m.mvpPhase) return m.mvpPhase;
  return fieldMvpParticipants(m).length ? 'engaged' : 'roaming';
};

export const fieldMvpMayAct = m => {
  const phase = fieldMvpPhase(m);
  return phase !== null && FIELD_MVP_ACTIVE_PHASES.includes(phase);
};

// `m` may be a monster or an earlier patch; both use the same field names.
function patch(m) {
  return {
    isFieldMvp: true,
    mvpPhase: fieldMvpPhase({ ...m, isFieldMvp: true }),
    mvpParticipants: [...fieldMvpParticipants(m)],
    targetId: m?.targetId ?? null,
    respawn: m?.respawn ?? 0,
  };
}

// Apply a transition patch to `into` (usually a live monster) and return a new
// object. Deletions are explicit because `undefined` must not survive a save.
export function applyFieldMvpPatch(into, p) {
  const next = { ...into };
  for (const key of ['mvpPhase', 'mvpParticipants', 'targetId', 'respawn']) {
    if (p[key] !== undefined) next[key] = p[key];
  }
  if (p.hp !== undefined) next.hp = p.hp;
  if (p.statuses !== undefined) next.statuses = p.statuses;
  if (p.attackFlash !== undefined) next.attackFlash = p.attackFlash;
  if (p.stance !== undefined) next.stance = p.stance;
  for (const key of ['contributors', 'threatLock']) if (p[`clear${key[0].toUpperCase()}${key.slice(1)}`]) delete next[key];
  return next;
}

// Deliberate participation. Adding an already-joined character is a no-op, so
// repeated focus commands and reconnect replays cannot grow the roster.
export function fieldMvpJoin(m, characterId) {
  const next = patch(m);
  if (!next.mvpParticipants.includes(characterId)) next.mvpParticipants.push(characterId);
  if (next.mvpPhase === 'cooldown' || next.mvpPhase === 'suspended') next.mvpPhase = 'roaming';
  else next.mvpPhase = 'engaged';
  return next;
}

// A character left the field, was recalled, or disconnected for good. The last
// departure hands the encounter back to the field.
export function fieldMvpLeave(m, characterId) {
  const next = patch(m);
  const at = next.mvpParticipants.indexOf(characterId);
  if (at < 0) return next;
  next.mvpParticipants.splice(at, 1);
  if (!next.mvpParticipants.length) {
    next.mvpPhase = 'reengaging';
    next.targetId = null;
    next.returnHome = true;
  } else if (next.mvpPhase !== 'engaged') {
    next.mvpPhase = 'engaged';
  }
  return next;
}

// Everyone engaged is down but still on the field. Keep the roster so a manual
// revive resumes the same fight and each character keeps its own revive
// cooldown; the MVP walks home and heals while nobody is standing.
export function fieldMvpWipe(m) {
  const next = patch(m);
  next.mvpPhase = 'reengaging';
  next.targetId = null;
  next.returnHome = true;
  return next;
}

// Offline settlement, hidden-tab catch-up, save reload, or a party that has
// physically departed. Restores the MVP whole, drops threat, telegraphs,
// statuses and every stale character-side pointer, and clears the roster. The
// defeated state is the one thing preserved: a kill must not be un-happened by
// tabbing away, and the respawn timer keeps running on its own clock.
export function fieldMvpSuspend(m, { defeated = false } = {}) {
  const next = patch(m);
  next.mvpPhase = defeated ? 'cooldown' : 'suspended';
  next.mvpParticipants = [];
  next.targetId = null;
  next.statuses = {};
  next.attackFlash = 0;
  next.stance = 'idle';
  next.restoreHp = !defeated;
  next.clearContributors = true;
  next.clearThreatLock = true;
  next.clearCastsOn = true;
  next.returnHome = !defeated;
  if (!defeated) next.respawn = 0;
  return next;
}

// A reload or reconnect brings the field back, not the fight: suspension has
// already released the roster (that is what keeps offline settlement from paying
// anyone), so the MVP resumes as an ordinary roaming encounter and a deliberate
// focus is required to re-engage it.
export function fieldMvpResume(m) {
  const next = patch(m);
  if (next.mvpPhase !== 'suspended') return next;
  next.mvpPhase = 'roaming';
  next.restoreHp = false;
  next.clearCastsOn = false;
  next.returnHome = false;
  return next;
}

// Defeat. The respawn timer is the only path back to Roaming, so a reload or a
// reconnect can never produce a second kill of the same instance.
export function fieldMvpDefeat(m, respawnSeconds) {
  const next = patch(m);
  next.mvpPhase = 'cooldown';
  next.respawn = respawnSeconds;
  next.mvpParticipants = [];
  next.targetId = null;
  next.statuses = {};
  next.hp = 0;
  next.clearContributors = true;
  next.clearThreatLock = true;
  return next;
}

export function fieldMvpRespawnElapsed(m) {
  const next = patch(m);
  next.mvpPhase = 'roaming';
  next.respawn = 0;
  next.restoreHp = true;
  next.returnHome = true;
  next.clearCastsOn = false;
  return next;
}

export const fieldMvpIsClaimable = m => {
  if (!m?.isFieldMvp) return false;
  const phase = fieldMvpPhase(m);
  return phase === 'engaged' || phase === 'roaming';
};

// A save is only coherent if the phase is known, an unengaged MVP has no
// victims, and a defeated MVP is actually on a timer.
export function fieldMvpPhaseIsCoherent(m) {
  const phase = fieldMvpPhase(m);
  if (phase === null) return true;
  if (!FIELD_MVP_PHASES.includes(phase)) return false;
  const count = fieldMvpParticipants(m).length;
  if (phase === 'cooldown') return m.respawn > 0;
  if (phase === 'engaged') return m.respawn === 0 && count > 0;
  if (phase === 'reengaging') return m.respawn === 0;
  // suspended and roaming must hold nobody.
  return m.respawn === 0 && count === 0;
}
