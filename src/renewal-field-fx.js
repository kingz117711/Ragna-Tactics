// Read-only battlefield adapter for the approved original Renewal effects.
// Never creates gameplay hits, changes an attack or plays sounds.
import {RENEWAL_BLENDER_FX,loadRenewalBlenderFx,drawRenewalBlenderFx} from './renewal-blender-fx.js';
import {renewalImpactLead,paintRenewalImpact} from './renewal-impact-router.js';

const sheets=new Map();
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function fieldRenewalFrame(effect,project,zoom,age,reduced=false){
  const id=effect?.renewalFxId;
  if(!id||!Object.hasOwn(RENEWAL_BLENDER_FX,id)||!finitePoint(effect.castName)||
    !finitePoint(effect.renewalTarget)||!Number.isFinite(age)||age<0)return null;
  const source=project(effect.castName),target=project(effect.renewalTarget);
  if(!finitePoint(source)||!finitePoint(target))return null;
  const cue=RENEWAL_BLENDER_FX[id],scale=Math.min(1.45,Math.max(.46,zoom/.64));
  const from={x:0,y:0};
  const to={x:(target.x-source.x)/scale,y:(target.y-source.y)/scale};
  const point=cue.stage==='caster'?from:to;
  const path={from,to,point};
  const lead=reduced?0:Math.min(.25,renewalImpactLead(id,path));
  return {id,source,path,scale,clock:age-lead,seconds:cue.seconds,reduced};
}

export function drawFieldRenewalFx(ctx,frame,load=loadRenewalBlenderFx){
  if(!frame)return false;
  const {id,source,path,scale,clock,seconds,reduced}=frame;
  if(clock>=Math.max(seconds,.98))return true;
  if(!sheets.has(id)){
    const entry={image:null};
    sheets.set(id,entry);
    Promise.resolve(load(id)).then(image=>{entry.image=image;},()=>{});
  }
  ctx.save();
  try{
    ctx.translate(source.x,source.y);
    ctx.scale(scale,scale);
    const sheet=drawRenewalBlenderFx(ctx,id,sheets.get(id)?.image,path.point,clock,reduced,path);
    const accent=paintRenewalImpact(ctx,id,{...path,age:clock,reduced});
    // Keep ordinary art if the image has not loaded and there is no accent
    // yet, but never paint two full flourishes over the same committed cast.
    return !!sheet||!!accent;
  }finally{ctx.restore();}
}
