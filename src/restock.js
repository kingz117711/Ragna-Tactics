import {CARRY_LIMIT, POTION_IDS, SUPPLY_CATALOG, supplyCarryLimit, potionCarryRoom, carriedSupply, supplyStock, setCarriedSupply} from './travel-supplies.js';

import {potionCarryShape} from './potion-carry-protocol.js';

// Shared by the preview and command. Expanded carrying is negotiated.
export function restockQuote(inventory, character, item, target, perType=false, travelPack=false) {
  const maxTarget=travelPack?supplyCarryLimit(item):CARRY_LIMIT;
  if(!character || !Object.hasOwn(SUPPLY_CATALOG,item) || (!travelPack&&!POTION_IDS.includes(item)) || !Number.isSafeInteger(target) || target<1 || target>maxTarget)return null;
  const held=carriedSupply(character,item), stock=supplyStock(inventory,item);
  const room=travelPack?Math.max(0,maxTarget-held):potionCarryRoom(character,item,perType);
  const quantity=Math.max(0,Math.min(target-held,room));
  const fromStock=Math.min(stock,quantity), buy=quantity-fromStock, cost=buy*SUPPLY_CATALOG[item].price;
  const final=held+quantity;
  const shortfall=Math.max(0,cost-inventory.zeny);
  const affordableTarget=held+Math.min(quantity,stock+Math.max(0,Math.floor(inventory.zeny/SUPPLY_CATALOG[item].price)));
  return {item,target,maxTarget,held,fromStock,buy,cost,final,shortfall,affordableTarget,limited:final<target,affordable:inventory.zeny>=cost,
    key:JSON.stringify([character.id,item,target,held,fromStock,buy,cost,final])};
}

// One quote for distinct types, in the order shown to the player. Projecting
// the carry fields lets legacy shared capacity constrain later rows correctly.
export function restockBatchQuote(inventory, character, requested, perType=false, travelPack=false) {
  if (!character || !Array.isArray(requested) || requested.length < 1 || requested.length > 12) return null;
  const projected={...character,supplies:character.supplies&&{...character.supplies},travelPack:character.travelPack&&{...character.travelPack}};
  const seen=new Set(), lines=[];
  let cost=0;
  for (const row of requested) {
    if (!row || typeof row.item!=='string' || seen.has(row.item)) return null;
    const shared = !travelPack && SUPPLY_CATALOG[row.item]?.seconds > 0;
    let q;
    if (shared) {
      // Legacy clients use these boosts directly from shared stock, not a pack.
      // Top that stock up atomically alongside the regular carried potions.
      const maxTarget=supplyCarryLimit(row.item);
      if (!Number.isSafeInteger(row.target) || row.target<1 || row.target>maxTarget) return null;
      const held=supplyStock(inventory,row.item), buy=Math.max(0,row.target-held);
      const final=held+buy, cost=buy*SUPPLY_CATALOG[row.item].price;
      q={item:row.item,target:row.target,maxTarget,held,fromStock:0,buy,cost,final,shared:true,
        key:JSON.stringify([character.id,row.item,row.target,held,buy,cost,final,'shared'])};
    } else q=restockQuote(inventory,projected,row.item,row.target,perType,travelPack);
    if (!q) return null;
    seen.add(q.item);
    lines.push(q);
    cost+=q.cost;
    if(!q.shared) setCarriedSupply(projected,q.item,q.final,{expanded:travelPack});
  }
  return {lines,cost,affordable:inventory.zeny>=cost,changed:lines.some(q=>q.final>q.held),
    key:JSON.stringify(lines.map(q=>q.key))};
}


// A travel pack plus legacy per-type carry needs the cumulative cloud
// reader. Project only the selected carry fields; never spend or mutate here.
export function restockNeedsCombinedReader(characters, owner, quote, perType) {
  const projected=characters.map(c=>{
    if(c.id!==owner.id)return c;
    const copy={...c,supplies:c.supplies&&{...c.supplies},travelPack:c.travelPack&&{...c.travelPack}};
    for (const row of quote.lines ?? [quote]) setCarriedSupply(copy,row.item,row.final,{expanded:true});
    return copy;
  });
  if(!projected.some(c=>c.travelPack!==undefined))return false;
  // The server's legacy carry marker can survive consumption or reload,
  // even when the current counts fit inside the old limit. When the session
  // negotiated per-type carry, do not assume that marker is absent.
  if(perType)return true;
  return potionCarryShape({characters:projected}).needsUpgrade;
}
