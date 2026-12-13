import {ownedRoster} from './tavern-save-protocol.js';
// The reader can be deployed and tested with acquisition disabled. Old
// clients cannot overwrite saves with items they cannot deserialize.
export const ARMORY_READER_PARAM='armoryReader';
export const ARMORY_RELOAD='Reload with the latest game before opening or syncing Armory equipment.';
export const isArmoryId=id=>typeof id==='string'&&id.startsWith('armory_');
export const armoryAcquisitionEnabled=env=>env.ARMORY_ACQUISITION_V1==='1';
let admit=()=>true; // Pure-engine fixtures opt in; app and offline worker set their own permit.
export function setArmoryAdmission(value){admit=typeof value==='function'?value:()=>value===true;}
export const armoryAdmitted=()=>admit()===true;
function footprint(state){
 const inv=state?.inventory??{},bag=Array.isArray(inv.gearItems)?inv.gearItems:[],units=ownedRoster(state);
 const worn=units.flatMap(c=>Object.values(c?.gear??{}));
 const asId=item=>typeof item==='string'?item:item?.itemId;
 const items=new Map(),counts=new Map(),catalog=new Set(),wornCounts=new Map();
 for(const item of worn){const id=asId(item);if(isArmoryId(id))wornCounts.set(id,(wornCounts.get(id)??0)+1);}
 for(const item of [...bag,...worn]){
  const id=asId(item);if(!isArmoryId(id))continue;
  if(item.uid)items.set(item.uid,id);
  counts.set(id,(counts.get(id)??0)+1);catalog.add(id);
 }
 for(const [id,count] of Object.entries(inv.gear??{}))if(isArmoryId(id)){
  catalog.add(id);
  if(Number.isSafeInteger(count)&&count>0)counts.set(id,Math.max(counts.get(id)??0,count+(wornCounts.get(id)??0)));
 }
 for(const id of Object.keys(state?.collection?.items??{}))if(isArmoryId(id))catalog.add(id);
 return {items,counts,catalog};
}
export const needsArmoryReader=state=>footprint(state).catalog.size>0;
export const validArmoryIds=(state,items)=>[...footprint(state).catalog].every(id=>Object.hasOwn(items,id));
export function preservesPausedArmory(before,after){
 const old=footprint(before),next=footprint(after);
 return [...next.catalog].every(id=>old.catalog.has(id))&&
        [...next.items].every(([uid,id])=>old.items.get(uid)===id)&&
        [...next.counts].every(([id,count])=>count<=(old.counts.get(id)??0));
}
