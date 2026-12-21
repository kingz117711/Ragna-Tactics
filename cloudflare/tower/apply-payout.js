// Trusted save adapter core. The caller still checks negotiated row formats,
// encodes the result and commits it through the once-only D1 receipt.
import {CARDS,GEAR_ITEMS} from '../../src/data.js';
import {addGearToBag,refreshBagCapacity,FIELD_AUTO_REVIVE_DELAY} from '../../src/sim.js';
import {SUPPLY_CATALOG,carriedSupply,setCarriedSupply} from '../../src/travel-supplies.js';
import {MAX_TRADE_BALANCE} from '../../src/trade-in.js';
import {towerLoadoutKey} from './battle-authority.js';

const kinds={card:'cards',material:'materials',item:'items','miniboss-token':'minibossTokens'};
const supplyIds=Object.keys(SUPPLY_CATALOG);
const integer=(n,min=0,max=1e12)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const vital=(n)=>Number.isFinite(n)&&n>=0;

export function applyTowerPayout(state,proof,grants){
  if(!state?.inventory||!Array.isArray(state.characters)||!Array.isArray(proof?.crew)||!proof.crew.length||
    !Array.isArray(grants)||grants.length>20)return null;
  const work=structuredClone(state),seen=new Set(),delivered=[],pending=[];
  for(const {before,after,loadout} of proof.crew){
    const c=work.characters.find(u=>u.id===before?.id);
    if(!c||seen.has(c.id)||c.id!==after?.id||towerLoadoutKey(c)!==loadout||
      !vital(after.hp)||!vital(after.sp)||!vital(c.hp)||!vital(c.sp))return null;
    seen.add(c.id);
    for(const id of supplyIds){
      const start=before.supplies?.[id],end=after.supplies?.[id],stock=carriedSupply(c,id);
      if(!integer(start)||!integer(end)||end>start||stock!==start)return null;
      if(stock!==end)setCarriedSupply(c,id,end);
    }
    // Instance-only healing/revival can never mint field health or SP.
    c.hp=Math.min(c.hp,after.hp);c.sp=Math.min(c.sp,after.sp);
    if(!c.hp){
      c.status='down';c.cast=null;c.targetId=null;c.destination=null;
      if(c.mapId&&!Number.isFinite(c.autoReviveAt))c.autoReviveAt=work.time+FIELD_AUTO_REVIVE_DELAY;
    }
  }
  for(const grant of grants){
    const {type,id,count}=grant??{};
    if(type==='gear'){
      if(!Object.hasOwn(GEAR_ITEMS,grant.itemId)||GEAR_ITEMS[grant.itemId].gmOnly||
         !Array.isArray(grant.affixes))return null;
      if(!refreshBagCapacity(work)){pending.push(structuredClone(grant));continue;}
      const item=addGearToBag(work,grant.itemId,grant.affixes);
      if(!item)return null;
      delivered.push({...grant,uid:item.uid});continue;
    }
    if(!integer(count,1))return null;
    if(type==='zeny'){
      if(!integer(work.inventory.zeny)||work.inventory.zeny+count>MAX_TRADE_BALANCE)return null;
      work.inventory.zeny+=count;delivered.push(grant);continue;
    }
    if(!Object.hasOwn(kinds,type)||typeof id!=='string'||!id||id.length>160||
       ['__proto__','constructor','prototype'].includes(id)||(type==='card'&&!Object.hasOwn(CARDS,id)))return null;
    const bag=work.inventory[kinds[type]]??={};
    const amount=Object.hasOwn(bag,id)?bag[id]:0;
    if(!integer(amount)||!integer(amount+count))return null;
    bag[id]=amount+count;
    if(type==='card'){(work.collection??={}).cards??={};work.collection.cards[id]=true;}
    delivered.push(grant);
  }
  return {state:work,delivered,pending};
}
