// Farm-only acquisition metadata for every active set. The imported RO set
// definitions stay pinned to rAthena; this module only decides where RT exposes
// their pieces as deterministic field/miniboss/MVP/boss rewards.
import GEAR_CATALOG from './gear-catalog.json' with {type:'json'};
import GEAR_SET_DATA from './gear-sets.json' with {type:'json'};
import PROGRESSION_GEAR from './progression-gear.json' with {type:'json'};
import {PROGRESSION_ARMOR_ITEMS,PROGRESSION_SETS} from './progression-sets.js';
import {PROGRESSION_WEAPONS} from './progression-weapons.js';
import {BOSS_GEAR_SETS} from './boss-gear-sets.js';

const byKey=new Map(Object.entries({...PROGRESSION_ARMOR_ITEMS,...PROGRESSION_WEAPONS}));
const byRo=new Map();
for(const [roId,item] of Object.entries(GEAR_CATALOG))byRo.set(String(roId),{key:item.key||`ro_${roId}`,item:{...item,roId:Number(roId)}});
for(const [key,item] of byKey)if(item.roId)byRo.set(String(item.roId),{key,item});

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
function resolvePiece(piece){
  if(byKey.has(piece))return {key:piece,item:byKey.get(piece)};
  const ro=byRo.get(String(piece));
  return ro?{key:ro.key,item:ro.item}:null;
}

// Source tiers are authored where imported equip-level metadata is missing or
// where a native boss lives above its weapon's original level. Every advertised
// map must actually select the same tier as the piece's loot pool.
const SET_LOOT_CONFIG={
  '2425+2529':{tier:50,maps:['orc-village']},'2425+2530':{tier:50,maps:['orc-village']},
  '2434+2529':{tier:50,maps:['orc-village']},'2434+2530':{tier:50,maps:['orc-village']},
  '1628+2535':{tier:50,maps:['geffen-dungeon','geffen-nightmare']},
  '1618+2535':{tier:50,maps:['geffen-dungeon','geffen-nightmare']},
  '1620+2535':{tier:50,maps:['geffen-dungeon','geffen-nightmare']},
  '2424+2528':{tier:100,maps:['ice-dungeon']},
  mvp_orclord_bulwark:{tier:50,maps:['orc-village']},
  mvp_darklord_deathguard:{tier:100,maps:['glast-heim']},
  mvp_detale_spellscale:{tier:120,maps:['abyss-lake']},
};
export const SET_LOOT_SETS={};
export const SET_LOOT_PIECES={};
const sets=[...GEAR_SET_DATA.sets,...PROGRESSION_SETS,...BOSS_GEAR_SETS];
for(const set of sets){
  const resolved=set.items.map(resolvePiece).filter(Boolean);
  if(resolved.length!==set.items.length)continue;
  const config=SET_LOOT_CONFIG[set.id];
  const tier=config?.tier||tierForLevel(Math.max(...resolved.map(({item})=>item.equipLevel||1)));
  const mapIds=config?.maps||PROGRESSION_GEAR.tiers.find(row=>row.level===tier)?.maps||[];
  const itemKeys=resolved.map(({key})=>key);
  SET_LOOT_SETS[set.id]={id:set.id,name:set.name,tier,items:itemKeys,maps:mapIds};
  for(const key of itemKeys){
    SET_LOOT_PIECES[key]??={setIds:[],tier};
    if(!SET_LOOT_PIECES[key].setIds.includes(set.id))SET_LOOT_PIECES[key].setIds.push(set.id);
    SET_LOOT_PIECES[key].tier=Math.max(SET_LOOT_PIECES[key].tier,tier);
  }
}

export function setLootWeight(itemId,owned){
  const entry=SET_LOOT_PIECES[itemId];
  if(!entry||owned.has(itemId))return 1;
  let weight=3;
  for(const setId of entry.setIds){
    const set=SET_LOOT_SETS[setId];
    if(set.items.some(other=>other!==itemId&&owned.has(other)))weight=Math.max(weight,5);
  }
  return weight;
}

export const SET_LOOT_TIERS=Object.freeze([...new Set(Object.values(SET_LOOT_SETS).map(set=>set.tier))].sort((a,b)=>a-b));
