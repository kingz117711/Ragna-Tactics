import { DOUBLE_STRAFE_TRAVEL as firstAt, DOUBLE_STRAFE_HIT_GAP } from './double-strafe-timing.js';
const secondAt=firstAt+DOUBLE_STRAFE_HIT_GAP;
const totalAt=secondAt+.18;
// Review-only rendering fallback: keep the two contact beats readable even
// when the browser crosses multiple authored times without painting a frame.
export function manualVolleyPaintEffects(effects, mapId, remainder, seen){
  const stillVisible=new Set();
  const out=effects.map(effect=>{
    const volley=effect.damageVolley;
    if(effect.mapId!==mapId || !(effect.life>0) ||
        !['double_strafe','rogue_double_strafe'].includes(volley?.skillId) ||
        volley.targets.length!==1) return effect;
    const packets=volley.targets[0].packets;
    if(packets.length!==2 || packets[0].index!==0 || packets[1].index!==1) return effect;
    stillVisible.add(effect.id);
    const life0=effect.life0??1.1,age=life0-effect.life+remainder;
    const step=seen.get(effect.id)??0;
    if(step===0 && age>=firstAt){
      seen.set(effect.id,1);
      if(age>=secondAt) return {...effect,life:life0-firstAt-.008+remainder};
    }else if(step===1 && age>=secondAt){
      seen.set(effect.id,2);
      if(age>=totalAt) return {...effect,life:life0-secondAt-.008+remainder};
    }
    return effect;
  });
  for(const id of seen.keys())if(!stillVisible.has(id))seen.delete(id);
  return out;
}
