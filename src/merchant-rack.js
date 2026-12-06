import { characterGearSlots, gearFitsSlot, gearItemFor, GEAR_ITEMS, isDaggerGear, OFFHAND_DAGGER_SLOT } from './data.js';
import { canEquipGear, stats } from './sim.js';

const extras = [['str','STR'],['agi','AGI'],['vit','VIT'],['int','INT'],['dex','DEX'],['luk','LUK'],['hp','HP'],['sp','SP']];
export function merchantBaseStats(item, compact = false) {
  if (!item) return [];
  const stats = item.slot === 'weapon'
    ? [`ATK ${item.atk || 0}`, item.matk ? `MATK ${item.matk}` : '']
    : [`DEF ${item.def || 0}`, item.mdef ? `MDEF ${item.mdef}` : ''];
  const bonuses = extras.filter(([key]) => item[key]).map(([key, label]) => `${label} ${item[key] > 0 ? '+' : ''}${item[key]}`);
  if (compact) return [...stats.filter(Boolean), ...bonuses].slice(0, 3);
  return [...stats, ...bonuses,
    Number.isFinite(item.weaponLevel) ? `Weapon Lv. ${item.weaponLevel}` : '',
    Number.isFinite(item.armorLevel) ? `Armor Lv. ${item.armorLevel}` : '',
    item.slot === 'weapon' && Number.isFinite(item.range) ? `Range ${item.range}` : '',
    `${item.slots || 0} card socket${item.slots === 1 ? '' : 's'}`,
    Number.isFinite(item.weight) ? `Weight ${item.weight}` : '',
    item.equipLevel ? `Base Lv. ${item.equipLevel}+` : '',
    item.blindRes ? `Blind Resist ${item.blindRes}%` : '',
  ].filter(Boolean);
}

export function merchantComparison(adventurer, itemId, preferredSlot) {
  const item = GEAR_ITEMS[itemId];
  if (!item || !adventurer) return null;
  const worn = adventurer.gear || {};
  const slots = Object.keys(characterGearSlots(adventurer.job))
    .filter(slot => gearFitsSlot(item, slot) &&
      (slot !== OFFHAND_DAGGER_SLOT || (!worn.shield && isDaggerGear(gearItemFor(worn.weapon)))));
  const slot = slots.includes(preferredSlot) ? preferredSlot : slots[0];
  if (!slot) return { error: 'This adventurer has no compatible equipment slot.' };
  if ((item.equipLevel || 0) > adventurer.level) return { error: `Requires Base Lv. ${item.equipLevel}.` };
  if (!canEquipGear(adventurer.job, itemId, adventurer.level)) return { error: 'This job cannot equip this item.' };
  const current = worn[slot] || null;
  // The shop sells plain, unrefined instances. Compare the entire loadout so
  // the shown totals reflect actual rolls, cards, refinements and set changes.
  const gear = { ...worn, [slot]: { itemId, refine: 0, cards: [], affixes: [] } };
  if (slot === 'shield' || (slot === 'weapon' && !isDaggerGear(item))) delete gear[OFFHAND_DAGGER_SLOT];
  return {
    slot, slots, current, currentItem: gearItemFor(current), before: stats(adventurer),
    after: stats({...adventurer, gear}),
    removedOffhand: Boolean(worn[OFFHAND_DAGGER_SLOT] && !gear[OFFHAND_DAGGER_SLOT]),
  };
}
