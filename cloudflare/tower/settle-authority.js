// Orchestrates a clear from an in-memory authenticated server battle. A route
// must look up that battle by the signed-in owner; never deserialize it from
// request JSON. The injected save adapter must validate player/reader versions,
// reconcile only pinned crew costs, and preserve current field data.
import {rollNativeRepeatMvpDrops} from '../../src/sim.js';
import {MVP_SERVER_CARD_ROLL_SCALE} from '../../src/mvp-reward-catalog.js';
import {ENCHANT_MATERIAL} from '../../src/gear-enchant-rules.js';
import {towerRewardPlan} from './reward-plan.js';
import {settleTowerClear} from './receipt.js';

const encoder=new TextEncoder();
const MVP_CARD_ROLL_THRESHOLD=Math.floor(2**32/MVP_SERVER_CARD_ROLL_SCALE);
const amountEntries=(type,amounts)=>Object.entries(amounts).map(([id,count])=>({type,id,count}));

export async function rollTowerGrants({plan,state,proof,rewardSecret,forgeGear=false,armoryGear=false,plainDrops=false}){
  if(plan.type==='none')return [];
  if(plan.type==='enchant-dust')return [{type:'material',id:ENCHANT_MATERIAL,count:plan.amount}];
  if(plan.type!=='field-mvp-repeat-table'||typeof rewardSecret!=='string'||!rewardSecret)
    throw Error('Missing authoritative Tower loot key or reward plan');
  const key=await crypto.subtle.importKey('raw',encoder.encode(rewardSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const msg=['tower-drop-v1',proof.ownerId,proof.attemptId,proof.clearFloor,plan.source.sourceId];
  const digest=new DataView(await crypto.subtle.sign('HMAC',key,encoder.encode(JSON.stringify(msg))));
  const drops=rollNativeRepeatMvpDrops(state,{...plan.source,seed:digest.getUint32(0)||1,
    partyIds:proof.crew.map(x=>x.before.id),forgeGear,armoryGear,plainDrops});
  if(plan.source.newCard&&digest.getUint32(4)<MVP_CARD_ROLL_THRESHOLD)
    drops.cards[plan.source.sourceId]=1; // Native protected-card odds, different RNG namespace from field.
  return [
    ...drops.gear.map(item=>({type:'gear',...item})),
    ...amountEntries('card',drops.cards),...amountEntries('material',drops.materials),
    ...amountEntries('item',drops.items),...amountEntries('miniboss-token',drops.minibossTokens),
    ...(drops.zeny?[{type:'zeny',count:drops.zeny}]:[])
  ];
}

export async function settleProvenTowerFloor(db,{
  battle,authenticatedOwner,expectedCheckpoint,rewardSecret,readCompatibleSave,buildCompatibleSave
}){
  const proof=battle.clearProof();
  if(!proof||proof.ownerId!==authenticatedOwner)return {ok:false,status:409,reason:'no-owned-server-clear'};
  return settleTowerClear(db,{owner:authenticatedOwner,attemptId:proof.attemptId,floor:proof.clearFloor,
    clearId:'floor-'+proof.clearFloor,clearTimeMs:proof.clearAt,expectedCheckpoint,buildSave:async current=>{
      if(current.mode!==proof.mode||current.runWeek!==proof.rotationWeek||current.floor!==proof.clearFloor)return null;
      const plan=towerRewardPlan({mode:current.mode,week:current.runWeek,floor:current.floor,entitled:current.entitled});
      if(plan.type==='field-mvp-repeat-table'&&plan.source.kind!==proof.boss)return null;
      const decoded=await readCompatibleSave(current,proof);
      if(!decoded)return null;
      const {state,forgeGear,armoryGear,plainDrops}=decoded;
      const grants=await rollTowerGrants({plan,state,proof,rewardSecret,forgeGear,armoryGear,plainDrops});
      return buildCompatibleSave({current,proof,decoded,grants});
    }});
}
