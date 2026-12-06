import { GEAR_SLOTS, OFFHAND_DAGGER_SLOT } from './data.js';
import {saveEnvelopeBytes} from './save-envelope.js';
export const EQUIPMENT_COUNT_LIMIT=2500;
export const BAG_SAVE_SOFT_BYTES=1_750_000;
export const MAX_GEAR_PER_KILL=3;
const BYTES_PER_NEW_GEAR=512, RECHECK_HEADROOM=220_000, MAX_KILLS_BETWEEN_CHECKS=24, MAX_SECONDS_BETWEEN_CHECKS=15;
const measurements=new WeakMap();
export const BAG_CAPACITY_MESSAGE='Equipment storage needs space. Sell unwanted gear at Merchant → Trade-in desk to resume. No gear was discarded.';
const wearableSlots=[...Object.keys(GEAR_SLOTS),OFFHAND_DAGGER_SLOT];
export function ownedEquipmentCount(state) {
  let count=state.inventory?.gearItems?.length??0;
  for(const c of state.characters??[]) if(c.gear)
    for(const slot of wearableSlots) if(c.gear[slot])count++;
  return count;
}
export function bagPauseReason(state) {
  const known=measurements.get(state),loose=state.inventory?.gearItems?.length??0;
  // Far below capacity, even a fully equipped roster is safe. Do not walk
  // characters/slots (or allocate arrays) on every normal combat hit/tick.
  if(!known?.blocked&&loose+(state.characters?.length??0)*wearableSlots.length+MAX_GEAR_PER_KILL<=EQUIPMENT_COUNT_LIMIT)
    return null;
  const count=ownedEquipmentCount(state);
  if(count+MAX_GEAR_PER_KILL>EQUIPMENT_COUNT_LIMIT)return 'count';
  return known?.blocked && count>=known.count ? 'bytes' : null;
}
// Purchases/jobs use an exact check. Only reuse a bounded, well-below-limit
// measurement on hot combat paths; every near-limit attempt remeasures first.
export function canAcquireGear(state,{version,areaMobDefaults,maxNewGear=MAX_GEAR_PER_KILL,exact=false}={}) {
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
