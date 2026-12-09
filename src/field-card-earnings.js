import {encounterCardRate} from './field-card-expansion.js';

// A narrow prototype for the two still-staged ordinary cards. The tally is
// client-simulated progression, not independent proof of field combat.
const SPECIES = ['ferus', 'uzhas'];
const TIERS = ['normal', 'elite'];
const shape = () => Object.fromEntries(SPECIES.map(id => [id, {normal:0, elite:0}]));
const validCount = n => Number.isSafeInteger(n) && n >= 0 && n <= 1e12;
const each = fn => SPECIES.every(id => TIERS.every(tier => fn(id,tier)));
const sum = counts => SPECIES.reduce((acc,id) => acc+counts[id].normal+counts[id].elite,0);
function parse(raw) {
  if(raw===undefined)return shape();
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==SPECIES.length||
      !each((id,tier)=>Object.hasOwn(raw,id)&&raw[id]&&typeof raw[id]==='object'&&
        Object.keys(raw[id]).length===TIERS.length&&Object.hasOwn(raw[id],tier)&&validCount(raw[id][tier])))return null;
  return structuredClone(raw);
}
export function stagedFieldLedger(state) {
  const earned=parse(state?.milestones?.stagedFieldKills);
  const consumed=parse(state?.inventory?.stagedFieldClaimed);
  const kills=state?.milestones?.enemiesDefeated ?? 0;
  if(!earned||!consumed||!validCount(kills)||sum(earned)>kills||
      !each((id,tier)=>consumed[id][tier]<=earned[id][tier]))return null;
  return {earned,consumed};
}
let allowed=()=>false;
export function setStagedFieldTracking(check) { allowed=typeof check==='function'?check:()=>false; }
export function trackStagedFieldKill(state,monster) {
  if(!allowed(state)||!SPECIES.includes(monster?.kind)||monster.isMiniBoss||monster.isFieldMvp)return;
  const field=state.milestones.stagedFieldKills??=shape();
  field[monster.kind][monster.isElite?'elite':'normal']++;
}
export function pendingStagedFieldKills(state) {
  const ledger=stagedFieldLedger(state);
  return ledger?sum(ledger.earned)-sum(ledger.consumed):0;
}
export function preservesStagedFieldLedger(before,after,{allowProgress=false,observedSeconds=0}={}) {
  const a=stagedFieldLedger(before), b=stagedFieldLedger(after);
  if(!a||!b||!each((id,tier)=>a.consumed[id][tier]===b.consumed[id][tier]&&a.earned[id][tier]<=b.earned[id][tier]))return false;
  const delta=sum(b.earned)-sum(a.earned);
  if(!delta)return true;
  const elapsed=(after?.time??0)-(before?.time??0);
  const deltaKills=(after?.milestones?.enemiesDefeated??0)-(before?.milestones?.enemiesDefeated??0);
  // Same intentionally generous ceiling as Field Dust, and the account
  // server can pass its own wall-clock observation for this window.
  return allowProgress&&Number.isFinite(elapsed)&&elapsed>=0&&
    Number.isFinite(observedSeconds)&&observedSeconds>=0&&
    delta<=deltaKills&&delta<=300+Math.ceil(Math.min(elapsed,observedSeconds)*80);
}
export function claimStagedFieldCards(state,draw,{limit=10000}={}) {
  const ledger=stagedFieldLedger(state);
  if(!ledger||typeof draw!=='function'||!Number.isInteger(limit)||limit<1||limit>10000)return null;
  const next=ledger.consumed, awards={}; let remaining=limit;
  for(const id of SPECIES)for(const tier of TIERS){
    const count=Math.min(remaining,ledger.earned[id][tier]-next[id][tier]);
    if(count===0)continue;
    const rate=encounterCardRate({cardId:id,isElite:tier==='elite'});
    for(let i=0;i<count;i++){
      const value=draw();
      if(!Number.isFinite(value)||value<0||value>=1)return null;
      if(value<rate)awards[id]=(awards[id]??0)+1;
    }
    remaining-=count;
    next[id][tier]+=count;
  }
  if(remaining===limit)return null;
  const inventory={...state.inventory,stagedFieldClaimed:next,cards:{...state.inventory.cards}};
  const collection={...state.collection,cards:{...state.collection.cards}};
  for(const [id,count] of Object.entries(awards)){
    const previous=inventory.cards[id]??0;
    if(!validCount(previous)||!validCount(previous+count))return null;
    inventory.cards[id]=previous+count;
    collection.cards[id]=true;
  }
  return {state:{...state,inventory,collection},awards,processed:limit-remaining};
}
