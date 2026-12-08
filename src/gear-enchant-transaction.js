// Candidate transaction over validated, owner-scoped save data. The caller must
// load the authoritative state, supply server-owned cost and random draws, and
// commit the returned snapshot by revision before revealing the preview.
import { ENCHANT_MATERIAL, beginPaidEnchant, settlePaidEnchant } from './gear-enchant-rules.js';

import {GEAR_ENCHANT_SAVE_VERSION,validGearEnchantSave} from './gear-enchant-save.js';

const EMPTY={version:GEAR_ENCHANT_SAVE_VERSION,misses:0,sequence:0,applied:null,pending:null};
const validUid=uid=>typeof uid==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(uid);

function lookup(save,uid,items){
  if(!validUid(uid)||!Array.isArray(save?.inventory?.gearItems)||
    !Array.isArray(save.characters)||!save.inventory.materials)return null;
  const matches=[];
  save.inventory.gearItems.forEach((instance,index)=>{
    if(instance?.uid===uid)matches.push({instance,index});
  });
  save.characters.forEach((character,index)=>{
    for(const [slot,instance] of Object.entries(character.gear||{})){
      if(instance?.uid===uid)matches.push({instance,index,slot});
    }
  });
  if(matches.length!==1)return null;
  const match=matches[0];
  const {instance}=match;
  if(!Object.hasOwn(items,instance.itemId)||!Array.isArray(instance.affixes)||instance.affixes.length)return null;
  return {...match,item:items[instance.itemId]};
}

export function transactGearEnchant(save,items,{uid,itemId,expectedSequence,action,accept}={},authority={}){
  const target=lookup(save,uid,items);
  if(!target||target.instance.itemId!==itemId)return null;
  const {instance,item,index,slot}=target;
  if(Object.hasOwn(instance,'enchant')&&!validGearEnchantSave(item,instance.enchant))return null;
  const dust=save.inventory.materials[ENCHANT_MATERIAL]??0;
  const state={...(instance.enchant??EMPTY),dust};
  const result=action==='roll'
    ?beginPaidEnchant(item,state,{expectedSequence,cost:authority.cost,draws:authority.draws})
    :action==='settle'?settlePaidEnchant(item,state,{expectedSequence,accept}):null;
  if(!result)return null;
  const {dust:remaining,...enchant}=result;
  if(!validGearEnchantSave(item,enchant))return null;
  const updated={...instance,enchant};
  let {inventory,characters}=save;
  if(remaining!==dust)inventory={...inventory,materials:{...inventory.materials,[ENCHANT_MATERIAL]:remaining}};
  if(slot!==undefined){
    const character=characters[index];
    characters=characters.slice();
    characters[index]={...character,gear:{...character.gear,[slot]:updated}};
  }else{
    const gearItems=inventory.gearItems.slice();
    gearItems[index]=updated;
    inventory={...inventory,gearItems};
  }
  return {...save,inventory,characters};
}
