// Being deployed does not prevent an adventurer from configuring their loadout.
export const canEditFieldLoadout = c => Boolean(c && c.status !== 'down' && !(c.hp <= 0));

export function fieldLoadoutError(c, { betweenCasts = false } = {}) {
  if (!canEditFieldLoadout(c)) return 'Revive this adventurer before changing their loadout.';
  if (betweenCasts && c.mapId) {
    if (c.cast?.kind === 'retreat' || c.status === 'retreating') return 'Finish returning before changing this loadout.';
    if (c.cast) return 'Wait for the current cast to finish, then try again.';
  }
  return null;
}
