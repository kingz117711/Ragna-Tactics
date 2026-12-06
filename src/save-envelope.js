import {checkpointJobNeed,jobNeed,COMBAT_NUMBER_REVISION,PLAYER_DAMAGE_SCALE,baselineMonsterMaxHp,monsterMaxHp,isGloomMvp} from './data.js';
// The additional area mobs would nearly double the checkpoint. Keep their
// order and IDs, storing only state which differs from their spawn defaults.
function packAreaMob(mob, areaMobDefaults){
  if(mob.areaMob!==true)return mob;
  const defaults=areaMobDefaults(mob.mapId,mob.huntPackSlot,mob.id);
  if(!defaults)return mob;
  const delta=Object.fromEntries(Object.entries(mob).filter(([k,v])=>
    v!==defaults[k] && (typeof v!=='object'||JSON.stringify(v)!==JSON.stringify(defaults[k]))));
  const id=Number(mob.id.slice(1));
  return Object.keys(delta).length?[id,mob.huntPackSlot,delta]:[id,mob.huntPackSlot];
}
export function encodeSaveEnvelope(state, now, version, areaMobDefaults) {
  const maps=Object.fromEntries(Object.entries(state.maps).map(([id,m])=>
    [id,{...m,monsters:m.monsters.map(mob=>{
      if(state.combatNumberRevision===COMBAT_NUMBER_REVISION && mob.hp>0 && isGloomMvp(mob)){
        const wireMax=baselineMonsterMaxHp(mob)*PLAYER_DAMAGE_SCALE;
        return {...mob,hp:Math.min(1,mob.hp/monsterMaxHp(mob))*wireMax};
      }
      return packAreaMob(mob,areaMobDefaults);
    })}]));
  // Preserve the checkpoint's existing fraction units. The previous client can
  // open the same save without interpreting a larger threshold as earned levels.
  const characters=state.characters.map(c=>{
    const from=jobNeed(c.jobLevel,c.job),to=checkpointJobNeed(c.jobLevel,c.job);
    return from===to?c:{...c,jobExp:c.jobExp*to/from};
  });
  return JSON.stringify({ format:'ragna-tactics', version, savedAt:now, state:{...state,characters,maps,effects:[]} });
}

// Measure actual UTF-8 bytes, not UTF-16 code units or a stringified runtime map.
export function saveEnvelopeBytes(state, now, version, areaMobDefaults) {
  return new TextEncoder().encode(encodeSaveEnvelope(state, now, version, areaMobDefaults)).byteLength;
}
