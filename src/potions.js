// Account stock is inventory.items; carry limits apply across all tiers of each resource.
export const POTION_CARRY_CAP = 100;
export const POTION_BANK_CAP = 1000000;
export const POTION_ORDER_CAP = 5000;

const entry = (name,effect,level,amount,fraction,price,roId) =>
  Object.freeze({ name,effect,level,amount,fraction,price,roId,type:'consumable',description:'Restores '+effect.toUpperCase()+' automatically at the configured threshold.' });
export const POTIONS = Object.freeze({
  red_potion:entry('Red Potion','hp',1,65,.18,20,501),
  orange_potion:entry('Orange Potion','hp',35,120,.23,50,502),
  yellow_potion:entry('Yellow Potion','hp',70,240,.28,120,503),
  white_potion:entry('White Potion','hp',110,420,.34,260,504),
  royal_hp_potion:entry('Royal HP Potion','hp',140,700,.4,550,504),
  blue_potion:entry('Blue Potion','sp',1,45,0,100,505),
  azure_potion:entry('Azure SP Potion','sp',35,85,.13,160,505),
  cobalt_potion:entry('Cobalt SP Potion','sp',70,145,.18,260,505),
  sapphire_potion:entry('Sapphire SP Potion','sp',110,230,.23,430,505),
  royal_sp_potion:entry('Royal SP Potion','sp',140,350,.28,690,505),
});
export function carriedPotion(c,id) { return (id === 'red_potion' ? c.potions : c.potionStock?.[id]) || 0; }
export function potionCarry(c,resource) {
  return Object.keys(POTIONS).reduce((n,id)=>n+(POTIONS[id].effect===resource?carriedPotion(c,id):0),0);
}
function setCarried(c,id,count) {
  if (id === 'red_potion') c.potions = count;
  else { c.potionStock ||= {}; if (count) c.potionStock[id]=count; else delete c.potionStock[id]; }
}
export function potionRestore(id,max) {
  const p=POTIONS[id];
  return p ? Math.max(p.amount,Math.round(max*p.fraction)) : 0;
}
export function takePotion(c,resource,max,current) {
  const choices=Object.entries(POTIONS).filter(([id,p])=>
    p.effect===resource && c.level>=p.level && carriedPotion(c,id)>0);
  const id=(choices.find(([id])=>potionRestore(id,max)>=max-current) || choices.at(-1))?.[0];
  if (!id) return null;
  setCarried(c,id,carriedPotion(c,id)-1);
  return {id,amount:potionRestore(id,max)};
}
export function potionOrder(state,{type,potion,quantity,owner,direction}) {
  if (!Object.hasOwn(POTIONS,potion)) return 'Choose a potion from the supply list.';
  const p=POTIONS[potion], buying=type==='buy-potion-stock';
  const limit=buying?POTION_ORDER_CAP:POTION_CARRY_CAP;
  if (!Number.isSafeInteger(quantity) || quantity<1 || quantity>limit) return 'Choose a whole quantity from 1 to '+limit+'.';
  const inv=state.inventory.items, bank=inv[potion]||0;
  if(buying) {
    const cost=p.price*quantity;
    if(bank+quantity>POTION_BANK_CAP) return 'Shared potion storage is full.';
    if(state.inventory.zeny<cost) return 'Not enough Zeny for this order.';
    state.inventory.zeny-=cost; inv[potion]=bank+quantity; return null;
  }
  const c=state.characters.find(x=>x.id===owner);
  if(!c || c.mapId || c.status==='down') return 'Choose a recovered adventurer at camp.';
  const carried=carriedPotion(c,potion);
  if(direction==='return') {
    if(quantity>carried) return 'This adventurer is not carrying that many.';
    if(bank+quantity>POTION_BANK_CAP) return 'Shared potion storage is full.';
    inv[potion]=bank+quantity; setCarried(c,potion,carried-quantity); return null;
  }
  if(direction!=='carry') return 'Choose whether to carry or return stock.';
  if(c.level<p.level) return 'This potion requires Base Lv. '+p.level+'.';
  if(quantity>bank) return 'Not enough of that potion in shared storage.';
  if(potionCarry(c,p.effect)+quantity>POTION_CARRY_CAP) return 'Each adventurer can carry up to 100 '+p.effect.toUpperCase()+' potions across all tiers.';
  inv[potion]=bank-quantity; setCarried(c,potion,carried+quantity); return null;
}
// Legacy files could hold more than the new carry limit. Move the overflow,
// never delete it or put shared Blue Potion stock onto a random adventurer.
export function migratePotionCarry(state) {
  for(const c of state.characters) {
    if(c.potions>POTION_CARRY_CAP) {
      state.inventory.items.red_potion=(state.inventory.items.red_potion||0)+c.potions-POTION_CARRY_CAP;
      c.potions=POTION_CARRY_CAP;
    }
  }
}
