// Merchant safety rules shared by the gear desk and the simulation command.
import { GEAR_ITEMS } from './data.js';

export const MAX_BULK_GEAR = 10_000;
export const MAX_TRADE_BALANCE = 1_000_000_000_000;
export const equippedGearIds = state => new Set((state.characters || []).flatMap(c =>
  Object.values(c.gear || {}).map(i => i?.uid).filter(Boolean)));
export const gearSaleLocked = item => item?.saleLocked === true;

export function bulkGearProtection(item, equippedIds) {
  if (equippedIds.has(item.uid)) return 'Equipped';
  if (gearSaleLocked(item)) return 'Locked';
  if (item.refine > 0) return 'Refined';
  if (item.cards?.some(Boolean)) return 'Card slotted';
  return '';
}

// Validate the entire requested set and quote before mutating any instance.
export function quoteBulkGearSale(state, uids, priceOf) {
  if (!Array.isArray(uids) || !uids.length || uids.length > MAX_BULK_GEAR ||
    uids.some(uid => typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(uid))) {
    return { error:'Choose equipment to sell.' };
  }
  const requested = new Set(uids);
  if (requested.size !== uids.length) return { error:'A selected item is duplicated. Review the sale again.' };
  const worn = equippedGearIds(state);
  const seen = new Set();
  let total = 0;
  for (const item of state.inventory.gearItems || []) {
    if (!requested.has(item.uid)) continue;
    if (seen.has(item.uid)) return { error:'A selected item is duplicated. Nothing was sold.' };
    seen.add(item.uid);
    const reason = bulkGearProtection(item, worn);
    if (reason) return { error:reason+' gear cannot be sold in bulk. Nothing was sold.' };
    const price = Object.hasOwn(GEAR_ITEMS,item.itemId) ? priceOf(item.itemId) : NaN;
    if (!Number.isSafeInteger(price) || price < 0) return { error:'The merchant could not price a selected item. Nothing was sold.' };
    total += price;
  }
  if (seen.size !== requested.size) return { error:'Some selected gear is no longer in your bag. Nothing was sold.' };
  if (!Number.isSafeInteger(total) || state.inventory.zeny + total > MAX_TRADE_BALANCE) {
    return { error:'That sale would exceed the Zeny limit. Nothing was sold.' };
  }
  return { count:seen.size, total, requested };
}
