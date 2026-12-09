// Read-only battlefield adapter for the approved original Renewal effects.
// Never creates gameplay hits, changes an attack or plays sounds.
import {RENEWAL_BLENDER_FX,loadRenewalBlenderFx,drawRenewalBlenderFx} from './renewal-blender-fx.js';
import {renewalImpactLead,paintRenewalImpact} from './renewal-impact-router.js';
import {HELL_GROUND_ID,nativeHellGroundReady,paintNativeHellGround} from './hell-inferno-native-ground.js';

const sheets=new Map();
const RETRY_ATLAS_MS=2500;
const TRACER_SECONDS=.11;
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
  // Unlike the gallery, the field only sees a committed cast. Don't start a
  // travelling projectile after it already did damage. Draw arrival in the
  // same frame as damage and let only the terminal trail linger behind it.
  return {id,source,path,scale,clock:age,lead,seconds:cue.seconds,reduced};
}

function fieldAtlas(id,load,now){
  let entry=sheets.get(id);
  if(!entry){entry={image:null,pending:false,retryAt:0};sheets.set(id,entry);}
  if(!entry.image&&!entry.pending&&now>=entry.retryAt){
    entry.pending=true;
    Promise.resolve().then(()=>load(id)).then(image=>{
      entry.image=image||null;
    },()=>{}).finally(()=>{
      entry.pending=false;
      if(!entry.image)entry.retryAt=now+RETRY_ATLAS_MS;
    });
  }
  return entry.image;
}
export function drawFieldRenewalFx(ctx,frame,load=loadRenewalBlenderFx,now=performance.now()){
  if(!frame)return false;
  const {id,source,path,scale,clock,lead,seconds,reduced}=frame;
  if(clock>=Math.max(seconds,.98))return true;
  const image=fieldAtlas(id,load,now);
  ctx.save();
  try{
    ctx.translate(source.x,source.y);
    ctx.scale(scale,scale);
    if(id===HELL_GROUND_ID)paintNativeHellGround(ctx,nativeHellGroundReady(now),path.point,clock,reduced);
    const sheet=drawRenewalBlenderFx(ctx,id,image,path.point,clock,reduced,path);
    if(lead&&!reduced&&clock<TRACER_SECONDS){
      ctx.save();
      try{
        ctx.globalAlpha*=.55*(1-clock/TRACER_SECONDS);
        paintRenewalImpact(ctx,id,{...path,age:-lead*.045,reduced:false});
      }finally{ctx.restore();}
    }
    const accent=paintRenewalImpact(ctx,id,{...path,age:clock,reduced});
    // Keep ordinary art if the image has not loaded and there is no accent
    // yet, but never paint two full flourishes over the same committed cast.
    return !!sheet||!!accent;
  }finally{ctx.restore();}
}
