// Storage keeps unranked drops in the original stock. Only nonzero ranks add save fields.
export const CARD_STAR_MULTIPLIERS = Object.freeze([0.85, 0.95, 1.10, 1.25]);
export const CARD_STAR_COSTS = Object.freeze([1, 2, 3]); // Extra copies of the same 0★ card.
export const MAX_CARD_STARS = CARD_STAR_MULTIPLIERS.length - 1;
export const validCardStars = stars => Number.isInteger(stars) && stars >= 0 && stars <= MAX_CARD_STARS;
export const cardStarMultiplier = (stars = 0) => CARD_STAR_MULTIPLIERS[validCardStars(stars) ? stars : 0];
export const scaledCardEffect = (value, stars) => Math.round((value || 0) * cardStarMultiplier(stars) * 1e6) / 1e6;
export const cardStarLabel = (stars = 0) => `${stars}★`;

export function looseCardCount(inventory, id, stars = 0) {
  return (stars === 0 ? inventory.cards?.[id] : inventory.rankedCards?.[id]?.[stars]) || 0;
}

export function looseCardStacks(inventory, id) {
  const stacks = [];
  for (let stars = 0; stars <= MAX_CARD_STARS; stars++) {
    const count = looseCardCount(inventory,id,stars);
    if (count > 0) stacks.push({stars,count});
  }
  return stacks;
}

export function addLooseCard(inventory, id, stars = 0, change = 1) {
  const count = looseCardCount(inventory,id,stars) + change;
  if (!stars) { (inventory.cards ||= {})[id] = count; return; }
  if (count > 0) ((inventory.rankedCards ||= {})[id] ||= {})[stars] = count;
  else if (inventory.rankedCards?.[id]) {
    delete inventory.rankedCards[id][stars];
    if (!Object.keys(inventory.rankedCards[id]).length) delete inventory.rankedCards[id];
    if (!Object.keys(inventory.rankedCards).length) delete inventory.rankedCards;
  }
}

export function cardUpgradeQuote(inventory, id, stars) {
  if (!validCardStars(stars) || stars === MAX_CARD_STARS) return null;
  const cost = CARD_STAR_COSTS[stars];
  const owned = looseCardCount(inventory,id,stars);
  const available = looseCardCount(inventory,id,0) - (stars === 0 && owned > 0 ? 1 : 0);
  return {cost, available, ready: owned > 0 && available >= cost, next: stars + 1};
}
