// Server-only policy inputs. Call this from settlement AFTER the authoritative
// battle has reached a clear. A browser's personal-best or claimed kill is not proof.
import {planFloor} from '../../src/challenger-tower/plan.js';
import {soloSources} from '../solo-mvp/sources.js';

const sourcesByKind=new Map();
for(const [sourceId,source] of Object.entries(soloSources)){
  if(sourcesByKind.has(source.kind))throw Error('Ambiguous Tower boss reward source: '+source.kind);
  sourcesByKind.set(source.kind,Object.freeze({sourceId,...source}));
}

export function towerRewardPlan({mode,week,floor,entitled}){
  const p=planFloor(floor,mode,week);
  if(typeof entitled!=='boolean')throw TypeError('Missing server reward eligibility');
  if(mode==='regular'){
    if(p.rank!=='mvp')return Object.freeze({type:'none',reason:'not-an-mvp'});
    if(!entitled)return Object.freeze({type:'none',reason:'already-paid'});
    const source=sourcesByKind.get(p.boss);
    if(!source)throw Error('Missing normal MVP table for '+p.boss);
    // Reuse repeat-clear odds and drop definitions. No second first-clear
    // bonus, live boss cooldown, map milestones, or field spawn mutation.
    return Object.freeze({type:'field-mvp-repeat-table',week,floor,source});
  }
  if(!entitled)return Object.freeze({type:'none',reason:'unpaid-position'});
  // Amounts are from the existing design pending economy pacing validation.
  // Never take the old generic plan's ore, Zeny, or drops from an MVP table.
  return Object.freeze({type:'enchant-dust',amount:p.reward.dust});
}
