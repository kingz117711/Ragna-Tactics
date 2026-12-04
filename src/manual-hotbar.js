// A saved manual loadout is separate from the automatic combo and buff lists.
import {canLearnSkill, isActiveSkill, learnedRank, signatureSkillId} from './data.js';

export const MANUAL_HOTBAR_KEYS=Object.freeze(['1','2','3','4','F1','F2','F3','F4']);
const eligible=(c,id)=>typeof id==='string'&&isActiveSkill(id)&&canLearnSkill(c.job,id)&&learnedRank(c,id)>0;

export function manualHotbarSlots(c){
  const ids=Array(MANUAL_HOTBAR_KEYS.length).fill(null);
  if(!c)return ids;
  const supplied=Array.isArray(c.manualHotbar);
  const src=supplied?c.manualHotbar:[signatureSkillId(c.job),...Object.keys(c.skills||{})];
  const seen=new Set();
  let next=0;
  for(let i=0;i<(supplied?Math.min(src.length,ids.length):src.length);i++){
    const id=src[i];
    if(!eligible(c,id)||seen.has(id))continue;
    seen.add(id);
    ids[supplied?i:next++]=id;
    if(!supplied&&next===4)break;
  }
  return ids;
}

export function manualHotbarIndex(key){
  return MANUAL_HOTBAR_KEYS.indexOf(key.length>1?key.toUpperCase():key);
}
