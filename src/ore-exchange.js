export const ORE_EXCHANGE_PAIRS = Object.freeze({oridecon:'bradium',elunium:'carnium'});
export const ORE_EXCHANGE_COST = Object.freeze({items:3,zeny:50_000});
const names = {oridecon:'Oridecon',elunium:'Elunium'};
const atCamp = c => Boolean(c&&!c.mapId&&c.hp>0&&c.status!=='down');

// Ores and Zeny are shared. Prefer the current adventurer when available;
// a teammate already in camp can make the exchange without recalling anyone.
export function findOreExchanger(characters, preferred) {
  return atCamp(preferred)?preferred:characters.find(atCamp);
}

export function oreExchangeBlock(inventory, adventurer, from, to) {
  if (!Object.hasOwn(ORE_EXCHANGE_PAIRS,from)||ORE_EXCHANGE_PAIRS[from]!==to) return 'Choose a valid ore exchange.';
  if (!atCamp(adventurer)) return 'Bring a living adventurer to camp to exchange ores.';
  const missingOre=Math.max(0,ORE_EXCHANGE_COST.items-(inventory.items?.[from]||0));
  const missingZeny=Math.max(0,ORE_EXCHANGE_COST.zeny-inventory.zeny);
  if (!missingOre&&!missingZeny) return '';
  return 'Need '+[missingOre?`${missingOre} more ${names[from]}`:'',missingZeny?`${missingZeny.toLocaleString('en-US')} more Zeny`:''].filter(Boolean).join(' and ')+'.';
}
