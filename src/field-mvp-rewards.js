// Field MVP owner reward policy.
//
// The agreed direction (docs/balance/MVP-PLACEMENT-PROPOSAL.md): rewards are
// gated per owner and per boss by a rewarded-clear window, attempts are
// unlimited but only some are rewarded, the first clear carries a bonus, and
// the EXP pool splits among eligible participants with the 20-level
// protection. Loot and tokens are rolled per owner, not per character.
//
// This module is the policy only: pure, synchronous, no mutation, no RNG and no
// clock of its own. Nothing in src/sim.js pays out from it yet, because field
// MVPs do not spawn in a normal game and the encounter itself is unfinished.
// Wiring payouts before the fight, its art and its telegraphs exist would make
// an untested reward path live, which is exactly what the previous increment
// refused to do.

// Candidate window from the owner decision. Provisional, not a tuned value.
export const FIELD_MVP_REWARD_COOLDOWN = 600;
// One shared pool per encounter, then split; matches the party EXP rule.
export const FIELD_MVP_EXP_POOL = 1;
export const FIELD_MVP_EXP_LEVEL_GUARD = 20;
export const FIELD_MVP_FIRST_CLEAR_MULT = 2;

const clampInt = (n, floor) => {
  const v = Math.trunc(Number(n));
  if (!Number.isFinite(v)) return floor;
  return v < floor ? floor : v;
};

// Empty, well-formed ledger. Kept as a factory so migrations and tests build the
// same shape rather than inventing their own.
export function emptyMvpRewardLedger() {
  return { version: 1, bosses: {} };
}

export function mvpRewardLedger(ledger) {
  if (!ledger || typeof ledger !== 'object' || !ledger.bosses) return emptyMvpRewardLedger();
  return ledger;
}

// `attempts` is what the ledger already recorded. Resolve must not guess what
// commit will persist, or a denied attempt would be lost from the history.
function recordFor(ledger, encounterId) {
  return mvpRewardLedger(ledger).bosses[encounterId];
}

// Fractional or negative seconds would let a client bank partial cooldown and
// fire early, so the boundary is an inclusive integer countdown.
export function fieldMvpRewardCooldownRemaining(now, rewardedAt, cooldown = FIELD_MVP_REWARD_COOLDOWN) {
  const window = clampInt(cooldown, 0);
  const elapsed = clampInt(now, 0) - clampInt(rewardedAt, 0);
  return Math.max(0, window - elapsed);
}

// `participants` must already be the deliberately-engaged roster for this
// owner. Eligibility then applies the same 20-level protection used by party
// EXP, so an under-leveled joiner cannot be carried by the kill.
export function resolveMvpPayout({
  encounterId, participants = [], now = 0, ledger = null,
  cooldown = FIELD_MVP_REWARD_COOLDOWN, expPool = FIELD_MVP_EXP_POOL,
  levelGuard = FIELD_MVP_EXP_LEVEL_GUARD, firstClearMult = FIELD_MVP_FIRST_CLEAR_MULT,
} = {}) {
  const at = clampInt(now, 0);
  const record = recordFor(ledger, encounterId);
  const firstClearDone = Boolean(record?.firstClearDone);
  const rewardedAt = clampInt(record?.rewardedAt, 0);
  const attempts = clampInt(record?.attempts, 0);
  // What commit will persist. Resolve reports it; it never writes it.
  const nextAttempts = attempts + 1;
  const identity = c => c?.id ?? null;

  const seen = new Set();
  const present = [];
  for (const c of participants) {
    const id = identity(c);
    if (id === null || seen.has(id)) continue; // duplicate kill / replay guard
    seen.add(id);
    present.push(c);
  }

  const guard = clampInt(levelGuard, 0);
  const highest = present.reduce((max, c) => Math.max(max, clampInt(c.level, 1)), 0);
  const eligible = present.filter(c => Math.abs(highest - clampInt(c.level, 1)) <= guard);

  const denial = status => ({
    encounterId, status, rewarded: false, firstClear: false, attempts: nextAttempts,
    rewardedKills: clampInt(record?.rewardedKills, 0), firstClearDone, rewardedAt,
    eligibleIds: [], share: 0, exp: 0, pool: 0, sharePool: 0, rolls: 0,
    cooldownRemaining: 0, cooldownOpen: false,
  });

  // No eligible recipient means nothing to pay. Recorded as an attempt only, so
  // an unwinnable farm cannot mint a first clear.
  if (!eligible.length) return denial('no-eligible-recipients');

  const remaining = fieldMvpRewardCooldownRemaining(at, rewardedAt, cooldown);
  const open = remaining === 0;
  if (!open && firstClearDone) return { ...denial('cooldown'), cooldownRemaining: remaining };

  const firstClear = !firstClearDone;
  const base = clampInt(expPool, 0);
  const pool = base * (firstClear ? clampInt(firstClearMult, 1) : 1);
  // Same shape as the party EXP pool: 100% plus 20% per extra eligible member.
  const sharePool = pool * (1 + 0.2 * (eligible.length - 1));

  return {
    encounterId,
    status: firstClear ? 'first-clear' : 'rewarded',
    rewarded: true,
    firstClear,
    attempts: nextAttempts,
    cooldownRemaining: 0,
    eligibleIds: eligible.map(identity),
    // Per-owner rolls, so loot and tokens are counted once for the owner rather
    // than once per participating character.
    rolls: 1,
    pool,
    sharePool,
    // A first clear inside the window still pays its bonus; only the *next*
    // reward has to wait out a fresh window.
    share: sharePool / eligible.length,
    exp: sharePool / eligible.length,
    firstClearDone: true,
    rewardedAt: at,
    rewardedKills: clampInt(record?.rewardedKills, 0) + 1,
    cooldownOpen: open,
  };
}

// Returns a NEW ledger. Callers must feed the result back through save
// validation; the ledger is bounded by the number of encounters, never by the
// number of kills.
export function commitMvpPayout(ledger, result, now = 0) {
  const baseLedger = mvpRewardLedger(ledger);
  const previous = baseLedger.bosses[result.encounterId];
  const previousAttempts = clampInt(previous?.attempts, 0);
  const bosses = { ...baseLedger.bosses };
  // A denied attempt still counts, so the record cannot be dropped. Counters come
  // from what resolve already computed, which keeps the two steps from disagreeing
  // about what an attempt was worth. `attempts` only ever grows, so an attempt that
  // was never committed can never rewind the history.
  bosses[result.encounterId] = {
    firstClearDone: Boolean(result.firstClearDone),
    rewardedAt: clampInt(result.rewardedAt, 0),
    rewardedKills: clampInt(result.rewardedKills, 0),
    attempts: Math.max(previousAttempts + 1, clampInt(result.attempts, 0)),
    kills: clampInt(previous?.kills, 0) + 1,
  };
  if (result.rewarded) {
    // A within-window attempt that still pays (the first clear) refreshes the
    // window, so the next reward is a full cooldown away from this kill.
    bosses[result.encounterId].rewardedAt = clampInt(now, 0);
  }
  return { version: baseLedger.version, bosses };
}

// A save that has never seen an MVP must not gain a retroactive first clear.
export function migrateMvpRewardLedger(save) {
  if (!save || typeof save !== 'object') return save;
  if (save.mvpRewards) return save;
  return { ...save, mvpRewards: emptyMvpRewardLedger() };
}

export function fieldMvpLedgerIsSane(ledger, encounterIds) {
  const known = new Set(encounterIds);
  if (!ledger || typeof ledger !== 'object') return false;
  if (!ledger.bosses || typeof ledger.bosses !== 'object' || Array.isArray(ledger.bosses)) return false;
  for (const [id, record] of Object.entries(ledger.bosses)) {
    if (!known.has(id)) return false;
    if (!record || typeof record !== 'object' || Array.isArray(record)) return false;
    if (!Number.isSafeInteger(record.attempts) || record.attempts < 0) return false;
    if (!Number.isSafeInteger(record.rewardedKills) || record.rewardedKills < 0) return false;
    if (!Number.isSafeInteger(record.rewardedAt) || record.rewardedAt < 0) return false;
    if (typeof record.firstClearDone !== 'boolean') return false;
    if (record.rewardedKills > record.attempts) return false;
    if (record.kills !== undefined) {
      if (!Number.isSafeInteger(record.kills) || record.kills < record.attempts) return false;
    }
  }
  return true;
}
