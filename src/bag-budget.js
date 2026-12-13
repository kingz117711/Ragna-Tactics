import { GEAR_ITEMS, GEAR_SLOTS, OFFHAND_DAGGER_SLOT } from './data.js';
import {saveEnvelopeBytes} from './save-envelope.js';
export const EQUIPMENT_COUNT_LIMIT=2500;
// The normal acquisition cap is lower. A legitimate older save may retain a
// larger bag, including up to five recovered shields/bows after migration.
export const LEGACY_SAVE_BAG_LIMIT=10_000;
export const RETURNED_HAND_GEAR_ALLOWANCE=5;
export const isReturnedHandGear=id=>GEAR_ITEMS[id]?.kind==='Bow'||GEAR_ITEMS[id]?.slot==='shield';
export const savedBagItemLimit=id=>LEGACY_SAVE_BAG_LIMIT+(isReturnedHandGear(id)?RETURNED_HAND_GEAR_ALLOWANCE:0);
export function fitsSavedGearBag(existing,returned){
  const total=existing.length+returned.length;
  if(total<=LEGACY_SAVE_BAG_LIMIT)return true;
  if(total>LEGACY_SAVE_BAG_LIMIT+RETURNED_HAND_GEAR_ALLOWANCE)return false;
  const all=[...existing,...returned], counts=new Map();
  let ordinary=0;
  for(const row of all){
    const id=typeof row==='string'?row:row.itemId;
    if(!isReturnedHandGear(id)&&++ordinary>LEGACY_SAVE_BAG_LIMIT)return false;
    const count=(counts.get(id)||0)+1;
    if(count>savedBagItemLimit(id))return false;
    counts.set(id,count);
  }
  return true;
}

export const BAG_SAVE_SOFT_BYTES=1_750_000;
const BYTES_PER_NEW_GEAR=512, RECHECK_HEADROOM=220_000, MAX_KILLS_BETWEEN_CHECKS=24, MAX_SECONDS_BETWEEN_CHECKS=15;
const measurements=new WeakMap();
export const BAG_CAPACITY_MESSAGE='Equipment storage needs space. Sell unwanted gear at Merchant → Trade-in desk to make room. Existing gear is safe.';
const wearableSlots=[...Object.keys(GEAR_SLOTS),OFFHAND_DAGGER_SLOT];
export function ownedEquipmentCount(state) {
  let count=state.inventory?.gearItems?.length??0;
  for(const c of [...(state.characters??[]), ...(state.tavern?.guests??[])]) if(c.gear)
    for(const slot of wearableSlots) if(c.gear[slot])count++;
  return count;
}
export function bagPickupLimitReason(state) {
  const known=measurements.get(state),loose=state.inventory?.gearItems?.length??0;
  // Far below capacity, even a fully equipped roster has room. Avoid needless slot checks for the HUD.
  if(!known?.blocked&&loose+((state.characters?.length??0)+(state.tavern?.guests?.length??0))*wearableSlots.length+1<=EQUIPMENT_COUNT_LIMIT)
    return null;
  const count=ownedEquipmentCount(state);
  if(count>=EQUIPMENT_COUNT_LIMIT)return 'count';
  return known?.blocked && count>=known.count ? 'bytes' : null;
}
// Purchases/jobs use an exact check. Drop checks reuse a bounded measurement
// only far below the save ceiling; each near-limit attempt measures again.
export function canAcquireGear(state,{version,areaMobDefaults,maxNewGear=1,exact=false}={}) {
  const count=ownedEquipmentCount(state);
  if(count+maxNewGear>EQUIPMENT_COUNT_LIMIT)return false;
  const known=measurements.get(state),reserve=maxNewGear*BYTES_PER_NEW_GEAR;
  if(!exact&&known&&!known.blocked&&known.bytes+RECHECK_HEADROOM+reserve<=BAG_SAVE_SOFT_BYTES&&
    known.calls<MAX_KILLS_BETWEEN_CHECKS&&state.time-known.time<MAX_SECONDS_BETWEEN_CHECKS&&count>=known.count){
    known.calls++;return true;
  }
  const bytes=saveEnvelopeBytes(state,Date.now(),version,areaMobDefaults);
  const blocked=bytes+reserve>BAG_SAVE_SOFT_BYTES;
  measurements.set(state,{time:state.time,count,bytes,calls:0,blocked});
  return !blocked;
}
