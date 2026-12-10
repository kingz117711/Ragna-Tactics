import {isDoubleStrafe} from './multi-hit-presentation.js';
// The skill gallery's explicit “Keep Tactics” picks with a reviewed atlas.
// The other picks retain their existing custom/companion/state presentations.
import {SELECTED_FX} from './skill-review-preset.js';
import {RENEWAL_FX_PICKS} from './skill-review-renewal-picks.js';
import {nativeSkill,nativeFxCue} from './ro-skill-vfx.js';
import {customSkillFx,drawCustomSkillFx} from './custom-skill-fx.js';

const reused=Object.freeze({cross_ripper_slasher:'soul_destroyer'});
const picks={...SELECTED_FX,...RENEWAL_FX_PICKS};
export const APPROVED_FIELD_NATIVE_FX=Object.freeze(Object.fromEntries(
  Object.entries(picks).flatMap(([id,pick])=>{
    const art=Object.hasOwn(reused,id)?reused[id]:id;
    return pick==='ragna'&&nativeSkill(art)?[[id,art]]:[];
  }),
));
export function approvedFieldNativeCue(id,caster,target,hits){
  if(isDoubleStrafe(id))return {...nativeFxCue('double_strafe',caster,target,hits),hits};
  if(Object.hasOwn(APPROVED_FIELD_NATIVE_FX,id))return nativeFxCue(APPROVED_FIELD_NATIVE_FX[id],caster,target,hits);
  const custom=Object.hasOwn(picks,id)&&picks[id]==='ragna'?customSkillFx(id):null;
  if(!custom)return null;
  const point=custom.anchor==='target'?target:caster;
  return {id,x:point.x,y:point.y,from:{x:caster.x,y:caster.y},duration:custom.duration,custom:true};
}

export function drawApprovedFieldNativeFx(ctx,adapter,cue,project,age,zoom,reduced,eventId){
  if(!cue)return false;
  // If the atlas timeline already finished, don't resurrect a generic flash.
  if(age>=cue.duration)return true;
  const point=project(cue),from=cue.from?project(cue.from):null;
  if(cue.custom)return drawCustomSkillFx(ctx,cue.id,{...point,from,elapsed:age,camera:zoom,reduced});
  return adapter.draw(ctx,cue.id,point,age,zoom,reduced,eventId,cue.hits,from);
}
