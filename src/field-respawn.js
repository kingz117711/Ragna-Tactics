// Field MVPs and dedicated arena bosses own separate respawn policies.
export const REGULAR_RESPAWN_MIN = 3;
export const REGULAR_RESPAWN_MAX = 8;
export const MINIBOSS_RESPAWN_SECONDS = 300;
export const ELITE_RESPAWN_MIN = 60;
export const ELITE_RESPAWN_MAX = 90;
export const roamingEliteSlot=map=>!map.boss&&map.count>=6 ?
  map.count-(map.miniBoss&&map.count>=4?2:1):-1;
export function fieldRespawnDelay(monster, roll) {
  if(monster.isMiniBoss)return MINIBOSS_RESPAWN_SECONDS;
  if(monster.isElite)return ELITE_RESPAWN_MIN+roll*(ELITE_RESPAWN_MAX-ELITE_RESPAWN_MIN);
  return REGULAR_RESPAWN_MIN + roll * (REGULAR_RESPAWN_MAX - REGULAR_RESPAWN_MIN);
}
