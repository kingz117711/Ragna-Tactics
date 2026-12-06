// Account-level inventory pacing for 24-hour idle play. These rates cover
// ordinary field drops only, not curated progression, elite, or boss loot.
export const IDLE_ORDINARY_GEAR_CHANCE = Object.freeze({
  regional: .01, starterRelic: .004, species: .012,
});

export function ordinaryGearChance(source, originalChance) {
  return Math.min(originalChance, IDLE_ORDINARY_GEAR_CHANCE[source]);
}
