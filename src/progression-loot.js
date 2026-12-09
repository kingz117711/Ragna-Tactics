// Deterministic field-equipment progression. The regional roll draws Field
// Standard gear; this separate roll draws Elite and set gear. Live and offline
// farming share the same hash-based selection and slot-first distribution.
import {needsForgeGearId} from './forge-gear-catalog.js';
import {PROGRESSION_ARMOR_ITEMS} from './progression-sets.js';
import {PROGRESSION_WEAPONS} from './progression-weapons.js';
import {SET_LOOT_PIECES,SET_LOOT_SETS,setLootWeight} from './gear-set-loot.js';
import PROGRESSION_GEAR from './progression-gear.json' with {type:'json'};
import GEAR_CATALOG from './gear-catalog.json' with {type:'json'};

export const MERCHANT_EQUIP_MAX=80;
export const PROGRESSION_DROP_CHANCE=Object.freeze({normal:.001,elite:.05,miniboss:.07,boss:.12});
export const FIELD_TIERS=Object.freeze(PROGRESSION_GEAR.tiers.map(row=>row.level));
export const FIELD_TIER_MAPS=Object.freeze(Object.fromEntries(PROGRESSION_GEAR.tiers.map(row=>[row.level,Object.freeze([...row.maps])])));
// A field's upper level band selects its advertised tier. The thresholds are
// disjoint: Lv.130–149 fields are Lv.140 fields, while Lv.150 is the final tier.
// Crucible Ring is the explicit endgame exception: its ordinary monsters remain
// Lv.132, but the map is a Lv.150 drop map as approved in the progression design.
const TIER_THRESHOLDS=Object.freeze([[10,5],[30,25],[50,45],[80,75],[100,95],[120,115],[140,130],[150,150]]);
export const FIELD_TIER_MAP_OVERRIDES=Object.freeze({'biolabs-crucible':150,'biolabs-3f':150});
export function fieldTierForChallenge(challenge){
  let tier=0;
  for(const [level,threshold] of TIER_THRESHOLDS)if(challenge>=threshold)tier=level;
  return tier;
}
export function progressionFieldTierForMap(mapId,upperLevel){
  return FIELD_TIER_MAP_OVERRIDES[mapId]??fieldTierForChallenge(upperLevel);
}
function tierForLevel(level){
  if(level<=10)return 10;
  if(level<=30)return 30;
  if(level<=50)return 50;
  if(level<=80)return 80;
  if(level<=100)return 100;
  if(level<=120)return 120;
  if(level<=140)return 140;
  return 150;
}
const importedItems=Object.fromEntries(Object.entries(GEAR_CATALOG).map(([roId,item])=>{
  const key=item.key||`ro_${roId}`;
  return [key,{...item,roId:Number(roId)}];
}));
const items={...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS,...importedItems};
const poolItems={};
for(const [id,item] of Object.entries(items)){
  if(!SET_LOOT_PIECES[id]&&(item.equipLevel||1)<=80&&!item.tier)continue;
  let tier=item.tier||SET_LOOT_PIECES[id]?.tier||tierForLevel(item.equipLevel||1);
  if(!item.tier&&!SET_LOOT_PIECES[id]&&[90,115].includes(tier))tier+=10;
  // Legacy set pieces retain their original identity and level; their source
  // maps and tier are pinned independently in gear-set-loot.js.
  const grade=SET_LOOT_PIECES[id]?'set':item.grade||'elite';
  (poolItems[tier]??=[]).push({id,item,grade});
}
for(const [id,entry] of Object.entries(SET_LOOT_PIECES)){
  const item=items[id];
  if(!item)continue;
  const existing=poolItems[entry.tier]?.find(row=>row.id===id);
  if(existing){existing.grade='set';continue;}
  (poolItems[entry.tier]??=[]).push({id,item,grade:'set'});
}
const pools=Object.fromEntries(FIELD_TIERS.map(tier=>[tier,Object.freeze((poolItems[tier]||[]).map(row=>row.id))]));
const grades=Object.fromEntries(FIELD_TIERS.map(tier=>[tier,Object.freeze(Object.fromEntries((poolItems[tier]||[]).map(row=>[row.id,row.grade])))]));
const isStandard=grade=>grade==='standard'||grade==='field';
const RANK_GRADES=Object.freeze({
  normal:new Set(['standard','field']),
  elite:new Set(['standard','field','elite','set']),
  miniboss:new Set(['elite','set']),
  boss:new Set(['elite','set']),
});

export function progressionLootPool(challenge,{grade}={}){
  const tier=fieldTierForChallenge(challenge);
  const pool=pools[tier]||[];
  if(!grade)return pool;
  if(grade==='standard')return Object.freeze(pool.filter(id=>isStandard(grades[tier][id])));
  return Object.freeze(pool.filter(id=>grades[tier][id]===grade));
}
export function lootDraw(key) {
  let h=0x811c9dc5;
  for(const ch of key)h=Math.imul(h^ch.charCodeAt(0),0x01000193);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/0x100000000;
}
function weightedPick(pool,roll,owned,weighted){
  if(!weighted)return pool[Math.min(pool.length-1,Math.floor(roll*pool.length))];
  const entries=pool.map(id=>({id,weight:setLootWeight(id,owned)}));
  const total=entries.reduce((sum,entry)=>sum+entry.weight,0);
  let cursor=Math.min(total-1e-9,Math.max(0,roll*total));
  for(const entry of entries){cursor-=entry.weight;if(cursor<0)return entry.id;}
  return entries.at(-1)?.id||null;
}
// Slot-first selection keeps weapons from dominating a tier pool. The caller
// supplies the already-drawn roll, so this adds no simulation RNG calls.
export function selectGearFromPool(pool,roll,compatible=()=>true,owned=new Set(),{weighted=false}={}){
  const usable=pool.filter(id=>compatible(id));
  if(!usable.length)return null;
  const inventory=typeof owned==='function'?owned():owned;
  const preferred=usable.filter(id=>!inventory.has(id));
  const candidates=preferred.length?preferred:usable;
  const slots=[...new Set(candidates.map(id=>items[id]?.slot||SET_LOOT_PIECES[id]?.slot||'weapon'))];
  const slot=slots[Math.min(slots.length-1,Math.floor(roll*slots.length))];
  const inSlot=candidates.filter(id=>(items[id]?.slot||SET_LOOT_PIECES[id]?.slot||'weapon')===slot);
  return weightedPick(inSlot,roll,inventory,weighted);
}
export function progressionLootItem({challenge,rank,first=false,key,mapId,compatible=()=>true,owned=()=>new Set(),forgeGear=false}) {
  const tier=fieldTierForChallenge(challenge),allowed=RANK_GRADES[rank];
  const all=(pools[tier]||[]).filter(id=>allowed.has(grades[tier][id])&&(forgeGear||!needsForgeGearId(id))
    &&(!mapId||!SET_LOOT_PIECES[id]||SET_LOOT_PIECES[id].setIds.some(setId=>SET_LOOT_SETS[setId]?.maps.includes(mapId))));
  const chance=first&&rank==='boss'?1:PROGRESSION_DROP_CHANCE[rank]||0;
  if(!all.length||lootDraw(key+':chance')>=chance)return null;
  const inventory=typeof owned==='function'?owned():owned;
  const usable=all.filter(compatible);
  if(!usable.length)return null;
  const preferred=usable.filter(id=>!inventory.has(id));
  const candidates=preferred.length?preferred:usable;
  const slots=[...new Set(candidates.map(id=>items[id]?.slot||'weapon'))];
  const slot=slots[Math.min(slots.length-1,Math.floor(lootDraw(key+':slot')*slots.length))];
  const inSlot=candidates.filter(id=>(items[id]?.slot||'weapon')===slot);
  return weightedPick(inSlot,lootDraw(key+':item'),inventory,true);
}
