// Weapon families and damage hooks for the expanded Renewal skill lines.
// A carried weapon does not count: use the worn equipment instance only.
export const expandedWeaponKinds = (c, gear) => {
  const id=typeof c.gear?.weapon==='string'?c.gear.weapon:c.gear?.weapon?.itemId;
  return gear[id]?.kind || '';
};
export function expandedWeaponReady(def, wornKind) {
  return !def.weapons?.length || def.weapons.includes(wornKind);
}
export function expandedDamageScale(id, rank, trained, mob) {
  if(['ninja_shuriken','ninja_kunai','nj_huuma'].includes(id))return 1+.02*trained('nj_shuriken_training');
  if(id==='rl_fire_dance')return 1+.025*trained('gunslinger_rapid');
  if(id==='rl_mass_spiral')return 1+Math.min(.75,(mob.def||0)*(.012+rank*.002));
  return 1;
}
