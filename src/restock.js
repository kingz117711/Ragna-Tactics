import {CARRY_LIMIT, POTION_IDS, SUPPLY_CATALOG, supplyCarryLimit, potionCarryRoom, carriedSupply, supplyStock} from './travel-supplies.js';

// Shared by the preview and command. Expanded carrying is negotiated.
export function restockQuote(inventory, character, item, target, perType=false, travelPack=false) {
  const maxTarget=travelPack?supplyCarryLimit(item):CARRY_LIMIT;
  if(!character || !POTION_IDS.includes(item) || !Number.isSafeInteger(target) || target<1 || target>maxTarget)return null;
  const held=carriedSupply(character,item), stock=supplyStock(inventory,item);
  const room=travelPack?Math.max(0,maxTarget-held):potionCarryRoom(character,item,perType);
  const quantity=Math.max(0,Math.min(target-held,room));
  const fromStock=Math.min(stock,quantity), buy=quantity-fromStock, cost=buy*SUPPLY_CATALOG[item].price;
  const final=held+quantity;
  return {item,target,maxTarget,held,fromStock,buy,cost,final,limited:final<target,affordable:inventory.zeny>=cost,
    key:JSON.stringify([character.id,item,target,held,fromStock,buy,cost,final])};
}
