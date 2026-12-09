// Runtime progression armor registry: authored legacy sets plus generated gear.
import GENERATED_PROGRESSION_GEAR from './progression-gear.json' with {type:'json'};
import {PROGRESSION_ARMOR_ITEMS as LEGACY_ARMOR_ITEMS,PROGRESSION_ARMOR_SHOP as LEGACY_ARMOR_SHOP} from './progression-armor-legacy.js';
export {roles,accessoryRoles,footwearWalk,PROGRESSION_SETS,PROGRESSION_ACCESSORY_SETS} from './progression-armor-legacy.js';

const generatedArmorItems=Object.fromEntries(Object.entries(GENERATED_PROGRESSION_GEAR.items)
  .filter(([,item])=>item.slot!=='weapon'));
export const PROGRESSION_ARMOR_ITEMS={...generatedArmorItems,...LEGACY_ARMOR_ITEMS};
export const PROGRESSION_ARMOR_SHOP=[...LEGACY_ARMOR_SHOP,...Object.keys(generatedArmorItems).filter(id=>{
  const item=generatedArmorItems[id];
  return item.equipLevel<=80&&(!item.grade||item.grade==='standard');
})];
