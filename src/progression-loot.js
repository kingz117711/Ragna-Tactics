// Separate draw from the original battle/card/reward stream. Stable for
// live and offline ordinary farming, changes on each completed defeat.
import {needsForgeGearId} from './forge-gear-catalog.js';
import {PROGRESSION_ARMOR_ITEMS} from './progression-sets.js';
import {PROGRESSION_WEAPONS} from './progression-weapons.js';

export const MERCHANT_EQUIP_MAX=80;
export const PROGRESSION_DROP_CHANCE=Object.freeze({normal:.001,elite:.05,miniboss:.07,boss:.12});
const tiers=[140,115,90];
const items={...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS};
const pools=Object.fromEntries(tiers.map(t=>[t,Object.freeze(Object.keys(items).filter(id=>items[id].equipLevel===t))]));
export const progressionLootPool=(challenge)=>pools[tiers.find(t=>challenge>=t-5)]||[];
export function lootDraw(key) {
 let h=0x811c9dc5;
 for(const ch of key)h=Math.imul(h^ch.charCodeAt(0),0x01000193);
 h=Math.imul(h^(h>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/0x100000000;
}
export function progressionLootItem({challenge,rank,first=false,key,compatible,owned,forgeGear=false}) {
 const poolAtTier=progressionLootPool(challenge),all=forgeGear?poolAtTier:poolAtTier.filter(id=>!needsForgeGearId(id)),chance=first&&rank==='boss'?1:PROGRESSION_DROP_CHANCE[rank]||0;
 if(!all.length||lootDraw(key+':chance')>=chance)return null;
 const usable=all.filter(compatible);
 const inventory=owned();
 const preferred=usable.filter(id=>!inventory.has(id));
 const pool=preferred.length?preferred:usable.length?usable:all;
 return pool[Math.floor(lootDraw(key+':item')*pool.length)];
}
