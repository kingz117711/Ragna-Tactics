// Deliberate allowlist, separate from gear and auto-sell disabled by default.
import { FORGE, MONSTERS, ORE_INFO } from './data.js';
import { MAX_TRADE_BALANCE } from './trade-in.js';

export const AUTO_MATERIAL_IDS=Object.freeze(['Grasshopper Leg','Mushroom Spore','Snail_Shell','Claw of Rat','Yoyo Tail','Butterfly Wing Powder','Worm Peeling','Horn Shell','Bee Sting']);
export const AUTO_MATERIAL_DEFAULT_KEEP=100;
export const AUTO_MATERIAL_MAX_KEEP=1000000;
const craft=new Set(Object.values(FORGE).flatMap(r=>Object.keys(r.materials)));
const normal=new Set(Object.values(MONSTERS).filter(m=>!m.mvp).map(m=>m.material));
const boss=new Set(Object.values(MONSTERS).filter(m=>m.mvp).map(m=>m.material));

export function autoMaterialUnitPrice(id) {
  return AUTO_MATERIAL_IDS.includes(id)&&normal.has(id)&&!boss.has(id)&&!craft.has(id)&&!Object.hasOwn(ORE_INFO,id) ? 1 : 0;
}
export function sanitizedMaterialAutoSale(rule) {
  if (!rule || !Array.isArray(rule.entries) || !rule.entries.length || rule.entries.length>AUTO_MATERIAL_IDS.length) return null;
  const seen=new Set(), entries=[];
  for (const row of rule.entries) {
    if (!Array.isArray(row)||row.length!==3) return null;
    const [id,price,keep]=row;
    if(!autoMaterialUnitPrice(id)||price!==autoMaterialUnitPrice(id)||seen.has(id)||!Number.isInteger(keep)||keep<0||keep>AUTO_MATERIAL_MAX_KEEP) return null;
    seen.add(id); entries.push([id,price,keep]);
  }
  return {entries};
}
export function receiveFieldMaterial(state,id,count,isRegular) {
  const {inventory}=state;
  const existing=inventory.materials[id]||0;
  let sold=0;
  if(isRegular&&autoMaterialUnitPrice(id)&&inventory.materialAutoSale){
    const rule=sanitizedMaterialAutoSale(inventory.materialAutoSale);
    const match=rule?.entries.find(([key])=>key===id);
    if(match) {
      const [,price,keep]=match;
      const eligible=Math.min(count,Math.max(0,existing+count-keep));
      if(Number.isSafeInteger(inventory.zeny)&&inventory.zeny>=0&&inventory.zeny+eligible*price<=MAX_TRADE_BALANCE) {
        sold=eligible;
        inventory.zeny+=sold*price;
      }
    }
  }
  if(count>sold) inventory.materials[id]=existing+count-sold;
  return sold;
}
