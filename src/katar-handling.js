// In Tactics a katar uses one weapon slot. The physical ATK perk makes this
// competitive without reintroducing weapon-size rules or double-dagger buffs.
export function katarHandlingPercent(item, rank = 0) {
  if (item?.kind !== 'Katar') return 0;
  const refine = Math.max(0, Math.min(20, Math.floor(Number(rank) || 0)));
  return 8 + Math.max(0, refine - 10) * 2.4;
}
