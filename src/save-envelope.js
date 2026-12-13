import {hasTavernState} from './tavern-save-protocol.js';
import {hasJobCatchUp,CATCH_UP_ENVELOPE_VERSION} from './job-catch-up-protocol.js';
import {mvpTierProfile} from './field-mvp-tier-tuning.js';
import {isThanatosPilot,vitalityScale} from './combat-vitality-rollout.js';
import {checkpointJobNeed,jobNeed,COMBAT_NUMBER_REVISION,PLAYER_DAMAGE_SCALE,baselineMonsterMaxHp,monsterMaxHp,isGloomMvp,usesFieldCombatWireHp} from './data.js';
// The additional area mobs would nearly double the checkpoint. Keep their
// order and IDs, storing only state which differs from their spawn defaults.
function packAreaMob(mob, areaMobDefaults){
  if(mob.areaMob!==true)return mob;
  const defaults=areaMobDefaults(mob.mapId,mob.huntPackSlot,mob.id);
  if(!defaults)return mob;
  if (usesFieldCombatWireHp(defaults)) defaults.hp=baselineMonsterMaxHp(defaults)*PLAYER_DAMAGE_SCALE;
  const delta=Object.fromEntries(Object.entries(mob).filter(([k,v])=>
    v!==defaults[k] && (typeof v!=='object'||JSON.stringify(v)!==JSON.stringify(defaults[k]))));
  const id=Number(mob.id.slice(1));
  return Object.keys(delta).length?[id,mob.huntPackSlot,delta]:[id,mob.huntPackSlot];
}
export function encodeSaveEnvelope(state, now, version, areaMobDefaults, wireVitals = null) {
  const maps=Object.fromEntries(Object.entries(state.maps).map(([id,m])=>
    [id,{...m,...(m.telegraph?.cleaveTarget?{telegraph:null}:{}),monsters:m.monsters.map(mob=>{
      if(state.combatNumberRevision===COMBAT_NUMBER_REVISION && mob.hp>0 && (isGloomMvp(mob)||isThanatosPilot(mob)||mvpTierProfile(mob))){
        const wireMax=baselineMonsterMaxHp(mob)*PLAYER_DAMAGE_SCALE;
        return {...mob,hp:Math.min(1,mob.hp/monsterMaxHp(mob))*wireMax};
      }
      if(state.combatNumberRevision===COMBAT_NUMBER_REVISION && mob.hp>0 && usesFieldCombatWireHp(mob)){
        const wireMax=baselineMonsterMaxHp(mob)*PLAYER_DAMAGE_SCALE;
        const f=Math.min(1,mob.hp/monsterMaxHp(mob));
        return packAreaMob({...mob,hp:f*wireMax},areaMobDefaults);
      }
      return packAreaMob(mob,areaMobDefaults);
    })}]));
  // Preserve the checkpoint's existing fraction units. The previous client can
  // open the same save without interpreting a larger threshold as earned levels.
  const checkpointCharacter=c=>{
    const from=jobNeed(c.jobLevel,c.job),to=checkpointJobNeed(c.jobLevel,c.job);
    const scale=vitalityScale(c), vitals=wireVitals?.(c);
    return from===to&&scale===1&&!vitals?c:{...c,hp:c.hp/scale,...vitals,jobExp:from===to?c.jobExp:c.jobExp*to/from};
  };
  const characters=state.characters.map(checkpointCharacter);
  const guestRoster=hasTavernState(state)
    ? {tavern:{...state.tavern,guests:state.tavern.guests.map(checkpointCharacter)}} : {};
  // Older deployed/rollback readers require numbers for both legacy relic IDs.
  // Keep zero-only wire placeholders; the current reader removes them before UI
  // and simulation, so they are never player-owned copies or selectable items.
  const inventory={...state.inventory,equipment:{...state.inventory.equipment,iron:0,guard:0}};
  return JSON.stringify({ format:'ragna-tactics', version:hasJobCatchUp(state)?CATCH_UP_ENVELOPE_VERSION:version, savedAt:now, state:{...state,inventory,characters,...guestRoster,maps,effects:[]} });
}

// Measure actual UTF-8 bytes, not UTF-16 code units or a stringified runtime map.
export function saveEnvelopeBytes(state, now, version, areaMobDefaults, wireVitals = null) {
  return new TextEncoder().encode(encodeSaveEnvelope(state, now, version, areaMobDefaults, wireVitals)).byteLength;
}
