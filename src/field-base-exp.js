// Base EXP earned from ordinary field farming only. This does not change
// already-earned EXP, level thresholds, Job EXP, encounter payouts or loot.
// Smoothly enter the late-game pace without slowing the first 60 levels.
export const FIELD_BASE_EXP_ANCHORS = Object.freeze([
  [60, 1], [80, .91], [100, .77], [120, .70], [149, .70]
].map(Object.freeze));

export function fieldBaseExpFactor(level) {
  const first = FIELD_BASE_EXP_ANCHORS[0];
  if (!Number.isFinite(level) || level <= first[0]) return first[1];
  for (let i = 1; i < FIELD_BASE_EXP_ANCHORS.length; i++) {
    const [end, factor] = FIELD_BASE_EXP_ANCHORS[i];
    if (level <= end) {
      const [start, previous] = FIELD_BASE_EXP_ANCHORS[i - 1];
      return previous + (factor - previous) * (level - start) / (end - start);
    }
  }
  return FIELD_BASE_EXP_ANCHORS.at(-1)[1];
}
