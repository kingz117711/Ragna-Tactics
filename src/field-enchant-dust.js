import {ENCHANT_MATERIAL,enchantMaterialYield} from './gear-enchant-rules.js';

const ranks=['normal','elite','miniboss'];
const zero=()=>({normal:0,elite:0,miniboss:0});
const validCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
function tally(raw){
  if(raw===undefined)return zero();
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==ranks.length||
     !ranks.every(rank=>Object.hasOwn(raw,rank)&&validCount(raw[rank])))return null;
  return Object.fromEntries(ranks.map(rank=>[rank,raw[rank]]));
}
const total=counts=>ranks.reduce((sum,rank)=>sum+counts[rank],0);
export function fieldEnchantLedger(state){
  const earned=tally(state?.milestones?.fieldEnchantKills), consumed=tally(state?.inventory?.fieldEnchantClaimed);
  if(!earned||!consumed||ranks.some(rank=>consumed[rank]>earned[rank])||
    total(earned)>(state?.milestones?.enemiesDefeated??0)||earned.miniboss>(state?.milestones?.miniBossKills??0))return null;
  return {earned,consumed,pending:Object.fromEntries(ranks.map(rank=>[rank,earned[rank]-consumed[rank]]))};
}

// Active play and catch-up share the same lethal path. No Dust is created by
// the client; only this compact set of ordinary progression counters changes.
let enabled=()=>false,plainEnabled=()=>false;
export function setPlainEnchantDropsAdmission(check){plainEnabled=typeof check==='function'?check:()=>!!check;}
export const plainEnchantDropsAdmitted=()=>plainEnabled();
export function setFieldEnchantAdmission(check){enabled=typeof check==='function'?check:()=>!!check;}
export function fieldEnchantDraw(seed,id,salt){
  let h=(seed^salt)>>>0;
  const key=String(id);
  for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x85ebca6b);
  h=Math.imul(h^(h>>>13),0xc2b2ae35);
  return ((h^(h>>>16))>>>0)/0x100000000;
}
export function eligibleFieldEnchantKill(creditLevel,mapMax,draw){
  // Late teams can still earn Dust in older fields, but should not have to
  // camp the starter map to get the fastest Forge progression.
  return !Number.isFinite(mapMax)||creditLevel<=mapMax+30||draw<.25;
}
export function trackFieldEnchantKill(state,monster,creditLevel,mapMax){
  if(!enabled()||!eligibleFieldEnchantKill(creditLevel,mapMax,fieldEnchantDraw(state.seed,monster.id,0x38e8c54d)))return;
  const counts=state.milestones.fieldEnchantKills??=zero();
  const rank=monster.isMiniBoss?'miniboss':monster.isElite?'elite':'normal';
  counts[rank]++;
}

export function preservesFieldEnchantLedger(before,after,{allowProgress=false}={}){
  const a=fieldEnchantLedger(before),b=fieldEnchantLedger(after);
  if(!a||!b||ranks.some(rank=>a.consumed[rank]!==b.consumed[rank]||a.earned[rank]>b.earned[rank]))return false;
  const delta=total(b.earned)-total(a.earned);
  if(!delta)return true;
  const seconds=(after?.time??0)-(before?.time??0);
  // This is a generous sanity ceiling, not proof of combat on a client-
  // simulated map. It allows multi-hour catch-up and mass AoE in one tick.
  return allowProgress&&Number.isFinite(seconds)&&seconds>=0&&delta<=300+Math.ceil(seconds*80)&&
    delta<=(after?.milestones?.enemiesDefeated??0)-(before?.milestones?.enemiesDefeated??0)&&
    b.earned.miniboss-a.earned.miniboss<=(after?.milestones?.miniBossKills??0)-(before?.milestones?.miniBossKills??0);
}
export function pendingFieldEnchantKills(state){
  const pending=fieldEnchantLedger(state)?.pending;
  return pending?total(pending):0;
}
export const canClaimFieldEnchantDust=state=>pendingFieldEnchantKills(state)>0;

export function claimFieldEnchantDust(state,draw){
  const ledger=fieldEnchantLedger(state);
  if(!ledger||!total(ledger.pending)||typeof draw!=='function')return null;
  const limit=20_000; // Bound Worker time, retaining any unprocessed kills.
  const next={...ledger.consumed};
  let dust=0,remaining=limit;
  // Process rare drops first while retaining the remainder for the next claim.
  for(const rank of [...ranks].reverse()){
    const n=Math.min(remaining,ledger.pending[rank]);
    for(let i=0;i<n;i++)dust+=enchantMaterialYield(rank,draw());
    next[rank]+=n;remaining-=n;
  }
  const balance=state.inventory.materials?.[ENCHANT_MATERIAL]??0;
  if(!validCount(balance)||!validCount(balance+dust))return null;
  return {dust,processed:limit-remaining,state:{...state,inventory:{...state.inventory,
    fieldEnchantClaimed:next,materials:{...state.inventory.materials,[ENCHANT_MATERIAL]:balance+dust}}}};
}
