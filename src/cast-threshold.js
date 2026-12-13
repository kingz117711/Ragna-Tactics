// This threshold applies only to the stat-based part of a cast. Authored
// skill cast times and cooldowns are intentionally handled independently.
export const INSTANT_CAST_DEX = 155;
export const INSTANT_CAST_SCORE = 380;

export function variableCastProgress(dex, int) {
  return Math.max((dex - 1) / (INSTANT_CAST_DEX - 1),
    (2 * dex + int - 3) / (INSTANT_CAST_SCORE - 3));
}

export function variableCastReadout(st) {
  const dex = st.roAttributes.dex.total, int = st.roAttributes.int.total;
  const score = dex * 2 + int;
  const target = `DEX ${dex}/${INSTANT_CAST_DEX} or 2×DEX+INT ${score}/${INSTANT_CAST_SCORE}`;
  if (st.instantCast) {
    return { badge: '⚡ Instant VCT (0.00s)', detail: `Stat-based cast removed · ${target} · skill cast times still apply`, instant: true };
  }
  return st.baseCastTime > 0
    ? { badge: `${st.castTime.toFixed(2)}s (-${st.castReductionPct}%)`,
        detail: `Base ${st.baseCastTime.toFixed(2)}s · Instant variable cast at ${target}`, instant: false }
    : { badge: 'No variable cast', detail: 'This build has no stat-based cast. Individual skill cast times still apply.', instant: false };
}
