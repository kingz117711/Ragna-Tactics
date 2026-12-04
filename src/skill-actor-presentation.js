// Presentation-only: these are motion slots documented in the client, not
// new actions or timings in the damage engine.
const motions={th_throw_stone:'fist',sand_attack:'fist',envenom:'swing',edp:'poison-flicker',swing_dance:'dance-soft-pulse'};
export const skillActorCue=(id,actorId)=>motions[id]?{id:actorId,motion:motions[id]}:null;
export function actorPoseForFx(effects,id,mapId,remainder=0,reduced=false){
  let alpha=1,motion=null;
  for(const e of effects){
    if(e.mapId!==mapId||!(e.life>0))continue;
    if(e.hideActor===id)alpha=Math.min(alpha,.62);
    if(e.actorFx?.id!==id)continue;
    const time=(e.life0??1.1)-e.life+remainder-(e.delay??0);
    if(time<0||time>=.5)continue;
    if(e.actorFx.motion==='poison-flicker'||e.actorFx.motion==='dance-soft-pulse'){
      // A single soft pulse stands in for the client blink, not an attack pose.
      if(!reduced)alpha=Math.min(alpha,1-.27*Math.sin(Math.PI*time/.5)**2);
    }else motion=e.actorFx.motion;
  }
  return {alpha,motion};
}
