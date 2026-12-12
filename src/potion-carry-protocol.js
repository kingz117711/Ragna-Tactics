import {CARRY_LIMIT,POTION_IDS} from './travel-supplies.js';
import {TAVERN_ROW_PREFIX} from './tavern-save-protocol.js';

// v3 is a protected storage generation, not a new save-envelope version.
// Previous Workers already refuse unknown rt-card-v* rows.
export const POTION_CARRY_PROTOCOL=1;
export const POTION_CARRY_PREFIX='rt-card-v3:';
const PACKED_IDS=new Set(POTION_IDS.filter(id=>id!=='red_potion'));

export function potionCarryShape(state){
  if(!Array.isArray(state?.characters))return {valid:false,needsUpgrade:false};
  let needsUpgrade=false,exceedsCombined=false;
  for(const c of state.characters){
    if(!c || typeof c!=='object')return {valid:false,needsUpgrade:false};
    const items=c.supplies;
    if(items===undefined)continue;
    if(!items || typeof items!=='object' || Array.isArray(items))return {valid:false,needsUpgrade:false};
    let nonRed=0;
    for(const [id,count] of Object.entries(items)){
      if(!PACKED_IDS.has(id)||!Number.isSafeInteger(count)||count<1||count>CARRY_LIMIT)
        return {valid:false,needsUpgrade:false};
      nonRed+=count;
    }
    if(nonRed>CARRY_LIMIT)needsUpgrade=true;
    if(nonRed+(Number.isSafeInteger(c.potions)?c.potions:0)>CARRY_LIMIT)exceedsCombined=true;
  }
  return {valid:true,needsUpgrade,exceedsCombined};
}

export function hasPotionCarryPrefix(raw){
  return typeof raw==='string'&&(raw.startsWith(POTION_CARRY_PREFIX)||raw.startsWith(TAVERN_ROW_PREFIX));
}
