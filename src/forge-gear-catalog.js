// These additions need the cumulative v7 save reader, even without a paid roll.
// The armory Forge trinkets plus the first pass's saved pairs. Both need the
// cumulative v7 reader, so both stay behind the same gate.
const newPair = /^(armory_trinket_(100|120|140)_forge\d|progression_(90|115|140)_(ironward|mercywell)_(ring|pendant))$/;
export const FORGE_SOCKET_ITEM='jormungand_2020';
export const needsForgeGearId=id=>typeof id==='string'&&newPair.test(id);
const needsGearInstance=entry=>needsForgeGearId(typeof entry==='string'?entry:entry?.itemId)||
  (entry?.itemId===FORGE_SOCKET_ITEM&&Array.isArray(entry.cards)&&entry.cards.length>0);
export function needsForgeGearReader(state){
  const bag=state?.inventory;
  return Object.keys(bag?.gear||{}).some(needsForgeGearId)||
    Object.keys(state?.collection?.items||{}).some(needsForgeGearId)||
    (Array.isArray(bag?.gearItems)&&bag.gearItems.some(needsGearInstance))||
    (Array.isArray(state?.characters)&&state.characters.some(c=>Object.values(c?.gear||{}).some(needsGearInstance)));
}
let admit=()=>false;
export function setForgeGearAdmission(value){admit=typeof value==='function'?value:()=>value===true;}
export const forgeGearAdmitted=()=>admit()===true;

// Separate from paid Forge rolls; do not admit new loot by enabling the reader.
export function forgePilotOwner(env,owner){
  const id=String(owner?.id??'');
  if(!/^[1-9][0-9]*$/.test(id))return false;
  const pinned=env.GEAR_ENCHANT_PILOT_USER_ID;
  if(pinned!==undefined&&pinned!=='')return pinned===id;
  // The optional name is a second check against the already-pinned GM owner,
  // not a substitute for identity or a way to admit a newly registered name.
  const username=env.GEAR_ENCHANT_PILOT_OWNER_USERNAME;
  return env.GM_OWNER_MONITOR_ID===id&&typeof username==='string'&&
    /^[a-zA-Z0-9_]{3,32}$/.test(username)&&
    typeof owner.username==='string'&&owner.username.toLowerCase()===username.toLowerCase();
}
export const forgeGearCatalogEnabled=(env,owner)=>env.GEAR_CATALOG_V7==='1'&&forgePilotOwner(env,owner);

// A tab may have loaded before the server paused acquisition. Existing items
// can move, be sold, or be unsocketed, but not gain a new copy or insertion.
function gearFootprint(state){
  const inventory=state?.inventory;
  const worn=Array.isArray(state?.characters)?state.characters.flatMap(c=>Object.values(c?.gear||{})):[];
  const bag=Array.isArray(inventory?.gearItems)?inventory.gearItems:[];
  const idOf=entry=>typeof entry==='string'?entry:entry?.itemId;
  const copies=new Map(), wornCounts=new Map(), totalCounts=new Map(), sockets=new Set();
  for(const entry of worn){
    const id=idOf(entry);
    if(needsForgeGearId(id))wornCounts.set(id,(wornCounts.get(id)||0)+1);
  }
  for(const entry of [...bag,...worn]){
    const id=idOf(entry);
    if(needsForgeGearId(id)){
      if(entry?.uid)copies.set(entry.uid,id);
      totalCounts.set(id,(totalCounts.get(id)||0)+1);
    }
    if(id===FORGE_SOCKET_ITEM&&Array.isArray(entry.cards))for(const [i,card] of entry.cards.entries())
      sockets.add(JSON.stringify([entry.uid,card,entry.cardStars?.[i]??0]));
  }
  for(const [id,count] of Object.entries(inventory?.gear||{})){
    if(needsForgeGearId(id)&&Number.isSafeInteger(count)&&count>0)
      totalCounts.set(id,Math.max(totalCounts.get(id)||0,count+(wornCounts.get(id)||0)));
  }
  return {copies,totalCounts,sockets,discovered:Object.keys(state?.collection?.items||{}).filter(needsForgeGearId)};
}
export function preservesPausedForgeGear(before,after){
  const old=gearFootprint(before),next=gearFootprint(after);
  return [...next.copies].every(([uid,id])=>old.copies.get(uid)===id)&&
    [...next.totalCounts].every(([id,count])=>count<=(old.totalCounts.get(id)||0))&&
    [...next.sockets].every(key=>old.sockets.has(key))&&
    next.discovered.every(id=>old.discovered.includes(id));
}
