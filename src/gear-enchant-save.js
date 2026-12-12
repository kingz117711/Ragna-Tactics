import {CATCH_UP_GEAR_PREFIX} from './job-catch-up-protocol.js';
import {TAVERN_ROW_PREFIX} from './tavern-save-protocol.js';
// Schema for the enchant payload, shared by future browser and Worker readers.
// This validates shape only; a server commit must also verify prior revision.
import { ENCHANT_MATERIAL, ENCHANT_STATS, SPECIAL_ENCHANT_PITY, specialEnchantEffects, validEnchantLines, validSpecialEnchant } from './gear-enchant-rules.js';
export const GEAR_ENCHANT_SAVE_VERSION=1;

const canonical=record=>JSON.stringify(record,(_key,value)=>
  value&&typeof value==='object'&&!Array.isArray(value)
    ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
const exactKeys=(record,keys)=>record&&typeof record==='object'&&!Array.isArray(record)&&
  Object.keys(record).length===keys.length&&keys.every(key=>Object.hasOwn(record,key));
const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const validRoll=(item,roll)=>exactKeys(roll,['normal','special'])&&validEnchantLines(item,roll.normal)&&
  roll.normal.every(line=>exactKeys(line,['id','value']))&&
  validSpecialEnchant(item,roll.special)&&(roll.special===null||exactKeys(roll.special,['id','rank']));

export function validGearEnchantSave(item,stored){
  if(!exactKeys(stored,['version','misses','sequence','applied','pending'])||
    stored.version!==GEAR_ENCHANT_SAVE_VERSION||
    !integer(stored.sequence,1,Number.MAX_SAFE_INTEGER)||
    !integer(stored.misses,0,Math.min(stored.sequence,SPECIAL_ENCHANT_PITY-1))||
    (stored.applied!==null&&!validRoll(item,stored.applied)))return false;
  const p=stored.pending;
  if(p===null)return true;
  if(!exactKeys(p,['sequence','guaranteed','result'])||p.sequence!==stored.sequence||
    typeof p.guaranteed!=='boolean'||!validRoll(item,p.result))return false;
  if(p.guaranteed&&(!p.result.special||stored.sequence<SPECIAL_ENCHANT_PITY))return false;
  return p.result.special?stored.misses===0:stored.misses>0;
}


// Only accepted lines on a valid, non-legacy item affect the wearer.
export function appliedEnchantStats(item,instance){
  const applied=instance?.enchant?.applied;
  if(!applied||!Array.isArray(instance.affixes)||instance.affixes.length||!validRoll(item,applied)||
    instance.enchant.version!==GEAR_ENCHANT_SAVE_VERSION)return {};
  const stats=specialEnchantEffects(item,applied.special);
  for(const {id,value} of applied.normal){
    const stat=ENCHANT_STATS[id];
    stats[stat]=(stats[stat]||0)+value;
  }
  return stats;
}

export const GEAR_ENCHANT_ROW_PREFIX='rt-card-v7:';
export const hasGearEnchantPrefix=raw=>typeof raw==='string'&&(raw.startsWith(GEAR_ENCHANT_ROW_PREFIX)||raw.startsWith(CATCH_UP_GEAR_PREFIX)||raw.startsWith(TAVERN_ROW_PREFIX));

// This index is independent from where an item is equipped, so an ordinary
// checkpoint can move it between bag and slots without altering paid rolls.
export function protectedGearEnchantState(state,items){
  const dust=state?.inventory?.materials?.[ENCHANT_MATERIAL]??0;
  if(!integer(dust,0,1e12))return null;
  const worn=Array.isArray(state?.characters)
    ?state.characters.flatMap(c=>Object.values(c?.gear||{})):[];
  const bag=Array.isArray(state?.inventory?.gearItems)?state.inventory.gearItems:[];
  const enc=new Map(),seen=new Set(),duplicate=new Set();
  for(const instance of [...bag,...worn]){
    if(!instance||typeof instance!=='object')continue;
    const uid=instance.uid;
    if(seen.has(uid))duplicate.add(uid);
    seen.add(uid);
    if(!Object.hasOwn(instance,'enchant'))continue;
    if(typeof uid!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(uid)||!Object.hasOwn(items,instance.itemId)||
      !Array.isArray(instance.affixes)||instance.affixes.length||!validGearEnchantSave(items[instance.itemId],instance.enchant))return null;
    enc.set(uid,canonical([instance.itemId,instance.enchant]));
  }
  if([...duplicate].some(uid=>enc.has(uid)))return null;
  return {dust,enc,protected:dust>0||enc.size>0};
}

export function sameProtectedGearEnchantState(before,after){
  return !!before&&!!after&&before.dust===after.dust&&before.enc.size===after.enc.size&&
    [...before.enc].every(([uid,record])=>after.enc.get(uid)===record);
}
