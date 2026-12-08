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


// A travel pack plus legacy per-type carry needs the cumulative cloud
// reader. Project only the selected carry fields; never spend or mutate here.
export function restockNeedsCombinedReader(characters, owner, quote, perType) {
  const projected=characters.map(c=>{
    if(c.id!==owner.id)return c;
    const copy={...c,supplies:c.supplies&&{...c.supplies},travelPack:c.travelPack&&{...c.travelPack}};
    setCarriedSupply(copy,quote.item,quote.final,{expanded:true});
    return copy;
  });
  if(!projected.some(c=>c.travelPack!==undefined))return false;
  // The server's legacy carry marker can survive consumption or reload,
  // even when the current counts fit inside the old limit. When the session
  // negotiated per-type carry, do not assume that marker is absent.
  if(perType)return true;
  return potionCarryShape({characters:projected}).needsUpgrade;
}
