import { BASE_STAT_CAP, MAX_ASPD } from './data.js';
export const ADVANCED_STAT_UNLOCK_LEVEL = 99;
export function baseStatCapForLevel(level) {
  return level >= ADVANCED_STAT_UNLOCK_LEVEL ? BASE_STAT_CAP : 99;
}
export function attributeCapForLevel(level) { return baseStatCapForLevel(level) - 1; }
export function aspdCapForLevel(level) {
  return level >= ADVANCED_STAT_UNLOCK_LEVEL ? MAX_ASPD : 190;
}
