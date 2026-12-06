// Keep historical Red/Blue storage keys intact. New stock uses a separate
// optional namespace that earlier clients can round-trip without rejecting it.
export const CARRY_LIMIT=100;
export const SUPPLY_STOCK_LIMIT=10000;
export const SUPPLY_CATALOG=Object.freeze({
  red_potion:{name:'Red Potion',effect:'hp',amount:65,fraction:.18,price:20,color:'red',roId:501},
  orange_potion:{name:'Orange Potion',effect:'hp',amount:140,fraction:.27,price:80,roIconId:502},
  white_potion:{name:'White Potion',effect:'hp',amount:350,fraction:.40,price:250,roIconId:504},
  blue_potion:{name:'Blue Potion',effect:'sp',amount:45,price:100,color:'blue',roId:505},
  concentrated_sp:{name:'Concentrated SP Potion',effect:'sp',amount:100,fraction:.18,price:260,roIconId:11624},
  greater_sp:{name:'Greater SP Potion',effect:'sp',amount:220,fraction:.30,price:580,roIconId:1100004},
  windstep:{name:'Movement Speed Potion',effect:'move',seconds:300,price:650,roIconId:12016},
  quickstrike:{name:'Attack Speed Potion',effect:'haste',seconds:300,price:800,roIconId:656},
  fire_converter:{name:'Fire Converter',effect:'weapon',element:'fire',seconds:180,price:500,roIconId:12114},
  water_converter:{name:'Water Converter',effect:'weapon',element:'water',seconds:180,price:500,roIconId:12115},
  wind_converter:{name:'Wind Converter',effect:'weapon',element:'wind',seconds:180,price:500,roIconId:12117},
  earth_converter:{name:'Earth Converter',effect:'weapon',element:'earth',seconds:180,price:500,roIconId:12116},
});
export const POTION_IDS=Object.keys(SUPPLY_CATALOG).filter(id=>['hp','sp'].includes(SUPPLY_CATALOG[id].effect));
export function validPotionPriority(type,id) {
  return (type==='hp'||type==='sp') && typeof id==='string' && Object.hasOwn(SUPPLY_CATALOG,id) && SUPPLY_CATALOG[id].effect===type;
}
export function cleanPotionPriority(value) {
  return Object.fromEntries(['hp','sp'].filter(type=>validPotionPriority(type,value?.[type])).map(type=>[type,value[type]]));
}
export function supplyStock(inv,id) { return (SUPPLY_CATALOG[id]?.roId ? inv.items?.[id] : inv.supplyStock?.[id]) || 0; }
export function setSupplyStock(inv,id,count) {
  if(SUPPLY_CATALOG[id]?.roId) (inv.items??={})[id]=count;
  else if(count) (inv.supplyStock??={})[id]=count;
  else if(inv.supplyStock) {
    delete inv.supplyStock[id];
    if(!Object.keys(inv.supplyStock).length)delete inv.supplyStock;
  }
}
export function carriedSupply(c,id) { return (id==='red_potion' ? c.potions : c.supplies?.[id]) || 0; }
export function carriedCount(c,effect) {
  return POTION_IDS.reduce((n,id)=>n+(!effect||SUPPLY_CATALOG[id].effect===effect?carriedSupply(c,id):0),0);
}
export function setCarriedSupply(c,id,count) {
  if(id==='red_potion')c.potions=count;
  else if(count)(c.supplies??={})[id]=count;
  else if(c.supplies) delete c.supplies[id];
}
export function potionRecovery(id,max) {
  const p=SUPPLY_CATALOG[id];return Math.max(p.amount,Math.round(max*(p.fraction||0)));
}
export function selectCarriedPotion(c,effect,gap,max,factor=()=>1) {
  let enough=null, largest=null;
  for(const id of POTION_IDS) {
    if(SUPPLY_CATALOG[id].effect!==effect||!carriedSupply(c,id))continue;
    const amount=Math.max(1,Math.round(potionRecovery(id,max)*factor(id)));
    if (c.potionPriority?.[effect]===id) return {id,amount};
    if(!largest||amount>largest.amount)largest={id,amount};
    if(amount>=gap&&(!enough||amount<enough.amount))enough={id,amount};
  }
  return enough||largest;
}
export function supplyBuff(c,effect) {
  const record=c.supplyBuffs?.[effect];
  return record?.remaining>0?SUPPLY_CATALOG[record.item]:null;
}
export function tickSupplyBuffs(c,dt) {
  if(!c.supplyBuffs)return;
  for(const [effect,buff] of Object.entries(c.supplyBuffs)) {
    buff.remaining-=dt;
    if(buff.remaining<=1e-6)delete c.supplyBuffs[effect];
  }
  if(!Object.keys(c.supplyBuffs).length)delete c.supplyBuffs;
}
