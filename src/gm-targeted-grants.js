import {armoryAdmitted,isArmoryId} from './armory-save-admission.js';
import {needsForgeGearId,forgeGearAdmitted} from './forge-gear-catalog.js';
import {CARDS,GEAR_ITEMS,ITEMS,MONSTERS} from './data.js';
import {addGearToBag,log} from './sim.js';
import {addLooseCard,looseCardCount} from './card-stars.js';
import {ownedEquipmentCount,EQUIPMENT_COUNT_LIMIT,BAG_SAVE_SOFT_BYTES} from './bag-budget.js';
import {SUPPLY_CATALOG,SUPPLY_STOCK_LIMIT,supplyStock,setSupplyStock} from './travel-supplies.js';
import {encodeSave,decodeSave} from './persistence.js';

const materials=new Set(Object.values(MONSTERS).map(m=>m.material).filter(Boolean));
export const GM_GRANT_TYPES=Object.freeze([
  ['gear','Equipment'],['card','Card (0★)'],['material','Monster material'],['supply','Potion or converter'],['ore','Refine ore'],['zeny','Zeny'],
]);
const names=Object.freeze({
  gear:id=>Object.hasOwn(GEAR_ITEMS,id)?GEAR_ITEMS[id].name:null,
  card:id=>Object.hasOwn(CARDS,id)&&!CARDS[id].staged?CARDS[id].name:null,
  material:id=>materials.has(id)?id:null,
  supply:id=>Object.hasOwn(SUPPLY_CATALOG,id)?SUPPLY_CATALOG[id].name:null,
  ore:id=>Object.hasOwn(ITEMS,id)&&!Object.hasOwn(SUPPLY_CATALOG,id)?ITEMS[id].name:null,
  zeny:id=>id===''?'Zeny':null,
});
const catalogs={gear:Object.keys(GEAR_ITEMS),card:Object.keys(CARDS).filter(id=>names.card(id)),material:[...materials],
  supply:Object.keys(SUPPLY_CATALOG),ore:Object.keys(ITEMS).filter(id=>names.ore(id)),zeny:[]};
const caps={gear:1,card:20,material:100000,supply:1000,ore:1000,zeny:100000000};
export function gmGrantSearch(kind,input){
 if(!Object.hasOwn(catalogs,kind)||typeof input!=='string'||input.length>80)return [];
 const words=input.toLowerCase().trim().split(/\s+/).filter(Boolean);
 if(!words.length&&(kind==='gear'||kind==='card'))return [];
 return catalogs[kind].filter(id=>kind!=='gear'||!isArmoryId(id)||armoryAdmitted()).map(id=>({id,name:names[kind](id)}))
   .filter(({id,name})=>words.every(w=>(name+' '+id).toLowerCase().includes(w)))
   .sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).slice(0,40);
}
export function gmGrantQuote(state,{kind,id='',amount}={}){
 if(!Object.hasOwn(names,kind)||typeof id!=='string'||id.length>160||!Number.isSafeInteger(amount)||amount<1||amount>caps[kind])
   throw Error('Choose a valid item and quantity.');
 const name=names[kind](id);if(!name)throw Error('Choose a valid item.');
 if(kind==='gear'&&isArmoryId(id)&&!armoryAdmitted())throw Error('Armory acquisition is paused.');
 const inv=state.inventory;
 let before,limit;
 switch(kind){
 case 'gear': before=ownedEquipmentCount(state);limit=EQUIPMENT_COUNT_LIMIT;break;
 case 'card': before=looseCardCount(inv,id,0);limit=10000;break;
 case 'material': before=inv.materials[id]||0;limit=1e6;break;
 case 'supply': before=supplyStock(inv,id);limit=SUPPLY_STOCK_LIMIT;break;
 case 'ore': before=inv.items[id]||0;limit=10000;break;
 case 'zeny': before=inv.zeny;limit=1e12;break;
 }
 if(!Number.isSafeInteger(before)||before<0||before+amount>limit)throw Error('Not enough room for that grant.');
 return Object.freeze({kind,id,name,amount});
}
// The authenticated UI previews and confirms before passing the request here.
// Trial mutation and normal save validation finish before live state is replaced.
export function stageGmGrant(state,request,now){
 const quote=gmGrantQuote(state,request);
 const staged=structuredClone(state),inv=staged.inventory;
 const {kind,id,amount,name}=quote;
 switch(kind){
 case 'gear':
  if(needsForgeGearId(id)&&!forgeGearAdmitted())throw Error('This equipment needs a compatible cloud save.');
  if(!addGearToBag(staged,id))throw Error('Could not add the equipment.');break;
 case 'card': addLooseCard(inv,id,0,amount);break;
 case 'material': inv.materials[id]=(inv.materials[id]||0)+amount;break;
 case 'supply': setSupplyStock(inv,id,supplyStock(inv,id)+amount);break;
 case 'ore': inv.items[id]=(inv.items[id]||0)+amount;break;
 case 'zeny': inv.zeny+=amount;break;
 }
 log(staged,`GM tools: added ${amount.toLocaleString('en-US')} × ${name}.`);
 const raw=encodeSave(staged,now);
 if(new TextEncoder().encode(raw).byteLength>BAG_SAVE_SOFT_BYTES)throw Error('The save is near capacity. Free space before granting more.');
 decodeSave(raw,now);
 return staged;
}
