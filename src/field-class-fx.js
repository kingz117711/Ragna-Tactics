import {keepsCurrentFieldFx,combinesFieldFx} from './field-fx-review.js';
import {schoolOf} from './field-schools.js';
import {force} from './field-force.js';
import {elements} from './field-elements.js';
import {emblems} from './field-emblems.js';
import {nature} from './field-nature.js';
import {tones,unit,glow} from './field-ink.js';
import {ASURA_CONTACT} from './sura-field-visuals.js';

// These retain their authored status, companion, timed projectile or ground
// artwork. All other routed casts draw one replacement in the field only.
const layered=new Set(['asura_strike','first_aid','ab_oratio','ab_renovatio','blitz_beat',
  'falcon_assault','warg_mastery','warg_strike','wl_frost_misty','wl_jack_frost',
  'wl_hell_inferno','so_cloud_kill','double_strafe','rogue_double_strafe','fire_bolt','cold_bolt','soul_strike']);
// Spore Explosion has an existing separate detonation event. Only this
// event may draw the burst, even if the marked enemy moved or died.
const sporeBurst=e=>e.catalogAudioPhase==='detonation'&&e.sound==='spore_explosion';
const field=e=>e.kind==='skill'&&!keepsCurrentFieldFx(e.catalogSound??e.sound)&&(sporeBurst(e)?schoolOf(e.sound):e.castName&&schoolOf(e.catalogSound));
export const replacesFieldArt=e=>!!field(e)&&!layered.has(e.catalogSound)&&!combinesFieldFx(e.catalogSound);

export function drawClassField(r,effects,remainder,foregroundId=null){
  const {ctx:c,camera:{zoom},mapId,reducedMotion:{matches:reduced}}=r;
  let visible=0;
  for(const e of effects){
    if(e.mapId!==mapId||!(e.life>0)||!field(e))continue;
    if((e.life0??1.1)-e.life<.94&&++visible>=3)break;
  }
  const small=visible>=3;
  for(const e of effects){
    if(e.mapId!==mapId||!(e.life>0))continue;
    if(foregroundId===false&&e.catalogSound==='sr_tiger_cannon'||
       typeof foregroundId==='number'&&e.id!==foregroundId)continue;
    const spec=field(e);
    if(!spec)continue;
    const id=e.catalogSound;
    const duration=spec.form==='bolts'?.89:spec.form==='rain'?.85:.76;
    const lead=e.asuraImpact?ASURA_CONTACT:0;
    const elapsed=(e.life0??1.1)-e.life+remainder-(e.delay??0)-lead;
    if(elapsed<0||elapsed>=duration)continue;
    const source=r.screen(e.fxOrigin??e.castName??e);
    const to=r.screen(e.classTarget??e.renewalTarget??e.pronteraTarget??e.fieldNativeFx??e);
    const dx=to.x-source.x,dy=to.y-source.y;
    const combined=combinesFieldFx(id);
    const scale=Math.max(.45,Math.min(1.52,zoom/.78))*spec.size*(small?.74:1)*(combined&&id!=='sr_tiger_cannon'?.87:1);
    const pad=188*scale;
    if(Math.min(to.x,source.x)>r.width+pad||Math.max(to.x,source.x)<-pad||
      Math.min(to.y,source.y)>r.height+pad||Math.max(to.y,source.y)<-pad)continue;
    const age=reduced?duration*.26:elapsed,t=age/duration;
    const axis=e.fxAim?r.screen(e.fxAim):to;
    const ink=tones[spec.tone],aim=Math.atan2(axis.y-source.y,axis.x-source.x);
    const f={...spec,id,t,age,aim,ink,small,burst:sporeBurst(e),distance:Math.hypot(dx,dy)/scale};
    c.save();
    try{
      c.translate(to.x,to.y-22*zoom/.78);c.scale(scale,scale);
      c.globalAlpha=unit((1-elapsed/duration)*3.4)*(small?.74:1)*(reduced?.54:1)*(id==='sr_tiger_cannon'?.94:combined?.62:layered.has(id)?.72:1);
      glow(c,0,3,92,55,ink[0],.46*(1-t));
      if(!force(c,f)&&!elements(c,f)&&!emblems(c,f))nature(c,f);
    }finally{c.restore();}
  }
}
