export const ORE_EXCHANGE_PAIRS = Object.freeze({oridecon:'bradium',elunium:'carnium'});
export const ORE_EXCHANGE_COST = Object.freeze({items:3,zeny:50_000});
export const ORE_EXCHANGE_STOCK_LIMIT = 10_000;
const names = {oridecon:'Oridecon',elunium:'Elunium'};
const atCamp = c => Boolean(c&&!c.mapId&&c.hp>0&&c.status!=='down');

// Ores and Zeny are shared. Prefer the current adventurer when available;
// a teammate already in camp can make the exchange without recalling anyone.
export function findOreExchanger(characters, preferred) {
  return atCamp(preferred)?preferred:characters.find(atCamp);
}

export function oreExchangeMax(inventory, adventurer, from, to) {
  if (!atCamp(adventurer)||!Object.hasOwn(ORE_EXCHANGE_PAIRS,from)||ORE_EXCHANGE_PAIRS[from]!==to) return 0;
  return Math.max(0,Math.min(
    Math.floor((inventory.items?.[from]||0)/ORE_EXCHANGE_COST.items),
    Math.floor(inventory.zeny/ORE_EXCHANGE_COST.zeny),
    ORE_EXCHANGE_STOCK_LIMIT-(inventory.items?.[to]||0)));
}

export function oreExchangeBlock(inventory, adventurer, from, to, quantity=1) {
  if (!Object.hasOwn(ORE_EXCHANGE_PAIRS,from)||ORE_EXCHANGE_PAIRS[from]!==to) return 'Choose a valid ore exchange.';
  if (!atCamp(adventurer)) return 'Bring a living adventurer to camp to exchange ores.';
  if (!Number.isSafeInteger(quantity)||quantity<1) return 'Enter a whole number of advanced ores.';
  const room=ORE_EXCHANGE_STOCK_LIMIT-(inventory.items?.[to]||0);
  if(quantity>room) return room>0?`Only ${room.toLocaleString('en-US')} more can fit in your bag.`:'Your bag is full for this ore.';
  const missingOre=Math.max(0,ORE_EXCHANGE_COST.items*quantity-(inventory.items?.[from]||0));
  const missingZeny=Math.max(0,ORE_EXCHANGE_COST.zeny*quantity-inventory.zeny);
  if (!missingOre&&!missingZeny) return '';
  return 'Need '+[missingOre?`${missingOre.toLocaleString('en-US')} more ${names[from]}`:'',missingZeny?`${missingZeny.toLocaleString('en-US')} more Zeny`:''].filter(Boolean).join(' and ')+'.';
}
