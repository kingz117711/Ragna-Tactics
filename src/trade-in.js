// Merchant safety rules shared by the gear desk and the simulation command.
import { ALL_GEAR_SETS, RECOGNIZED_GEAR_SETS, GEAR_ITEMS, gearSetPieceId, gearSetsFor } from './data.js';

export const MAX_BULK_GEAR = 10_000;
export const MAX_TRADE_BALANCE = 1_000_000_000_000;
export const equippedGearIds = state => new Set([...(state.characters||[]), ...(state.tavern?.guests||[])].flatMap(c =>
  Object.values(c.gear || {}).map(i => i?.uid).filter(Boolean)));
export const gearSaleLocked = item => item?.saleLocked === true;
const protectedBossPieces=new Set(ALL_GEAR_SETS.flatMap(s=>s.items).map(String));
export const isBossSetGear=item=>Boolean(item&&protectedBossPieces.has(String(gearSetPieceId(item))));
export function bossSetProtectionNote(item){
  if(!isBossSetGear(item))return '';
  const sets=gearSetsFor(gearSetPieceId(item)).filter(set=>set.boss);
  if(!sets.length)return '';
  return `Part of ${sets.map(set=>set.name).join(' / ')}. Every copy is protected because it is a boss set piece, regardless of where it was found or bought.`;
}

export const hasInactiveGearRoll=item=>Boolean(item?.affixes?.length);
export const saleHistoryMatches=(item,filter)=>filter==='rolled'?hasInactiveGearRoll(item):filter==='plain'?Array.isArray(item?.affixes)&&!hasInactiveGearRoll(item)&&!item.enchant:true;

export function bulkGearProtection(item, equippedIds) {
  if (equippedIds.has(item.uid)) return 'Equipped';
  if (item?.enchant) return 'Forge enchant';
  if (gearSaleLocked(item)) return 'Locked';
  if (item.refine > 0) return 'Refined';
  if (item.cards?.some(Boolean)) return 'Card slotted';
  if (isBossSetGear(GEAR_ITEMS[item.itemId])) return 'Boss set';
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

// Explicit launch allowlist. Anything not deliberately listed is protected.
export const AUTO_SALE_IDS = Object.freeze(['knife','cotton_shirt','hood','sandal','mace','adventurer_suit','rod','boots','muffler','cap','buckler','silk_robe','circlet','glove']);
const protectedPieces = new Set(RECOGNIZED_GEAR_SETS.flatMap(s=>s.items).map(String));
export const isCuratedSetGear=item=>protectedPieces.has(String(gearSetPieceId(item)));
export function isAutoSaleItem(id) {
  return AUTO_SALE_IDS.includes(id) && Object.hasOwn(GEAR_ITEMS,id) &&
    !protectedPieces.has(gearSetPieceId(GEAR_ITEMS[id])) && !GEAR_ITEMS[id].progressionPrice;
}
export function sanitizedAutoSale(rule) {
  if (!rule || ![0,1,3].includes(rule.maxAffixes) || !Array.isArray(rule.entries) ||
      !rule.entries.length || rule.entries.length>AUTO_SALE_IDS.length) return null;
  const seen=new Set();
  for (const entry of rule.entries) {
    if (!Array.isArray(entry)||entry.length!==2) return null;
    const [id,price]=entry;
    if (!isAutoSaleItem(id)||seen.has(id)||!Number.isSafeInteger(price)||price<=0||price>MAX_TRADE_BALANCE) return null;
    seen.add(id);
  }
  return {maxAffixes:rule.maxAffixes,entries:rule.entries.map(([id,price])=>[id,price])};
}

export function quoteAutoSaleDrop(state,item,priceOf) {
  const rule=sanitizedAutoSale(state.inventory.autoSale);
  if (!rule || !saleHistoryMatches(item,'plain') ||
      bulkGearProtection(item,equippedGearIds(state)) || state.inventory.gearItems.some(i=>i.uid===item.uid)) return 0;
  // Old maxAffixes values remain valid for existing readers, but no saved
  // preference is permission to sell an item that still carries old rolls.
  const quoted=rule.entries.find(([id])=>id===item.itemId)?.[1];
  const price=priceOf(item.itemId);
  return Number.isSafeInteger(price)&&price>0&&price===quoted&&state.inventory.zeny+price<=MAX_TRADE_BALANCE ? price : 0;
}
