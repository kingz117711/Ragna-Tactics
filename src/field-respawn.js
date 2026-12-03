// Field MVPs and dedicated arena bosses own separate respawn policies.
export const REGULAR_RESPAWN_MIN = 3;
export const REGULAR_RESPAWN_MAX = 6;
export const MINIBOSS_RESPAWN_SECONDS = 300;
export function fieldRespawnDelay(monster, roll) {
  return monster.isMiniBoss ? MINIBOSS_RESPAWN_SECONDS :
    REGULAR_RESPAWN_MIN + roll * (REGULAR_RESPAWN_MAX - REGULAR_RESPAWN_MIN);
}
