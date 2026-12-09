// Runtime progression weapon registry: authored legacy families plus generated gear.
import GENERATED_PROGRESSION_GEAR from './progression-gear.json' with {type:'json'};
import {PROGRESSION_WEAPONS as LEGACY_WEAPONS,PROGRESSION_WEAPON_SHOP as LEGACY_WEAPON_SHOP} from './progression-weapons-legacy.js';
export {STAGES,families,weights,PROGRESSION_WEAPON_PRESET_FAMILIES,progressionWeaponPreference,progressionWeaponFamilyFor} from './progression-weapons-legacy.js';

const generatedWeapons=Object.fromEntries(Object.entries(GENERATED_PROGRESSION_GEAR.items)
  .filter(([,item])=>item.slot==='weapon'));
export const PROGRESSION_WEAPONS={...LEGACY_WEAPONS,...generatedWeapons};
export const PROGRESSION_WEAPON_SHOP=[...LEGACY_WEAPON_SHOP,...Object.keys(generatedWeapons).filter(id=>{
  const item=generatedWeapons[id];
  return item.equipLevel<=80&&(!item.grade||item.grade==='standard');
})];
