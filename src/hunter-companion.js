// Presentation only: authentic class-specific birds and Ranger Warg actors.
// The simulation still resolves existing skill damage, costs and sound.
import {learnedRank} from './data.js';
import atlas from './hunter-falcon-atlas.json' with {type:'json'};

export const FALCON_FLIGHT_ID='hunter-falcon-flight';
export const WARG_FLIGHT_ID='ranger-warg-strike';
export const isCompanionCue=id=>id===FALCON_FLIGHT_ID||id===WARG_FLIGHT_ID;
const variants={hunter:'hunter',sniper:'sniper',ranger:'ranger'};
const moves=new Set(['blitz_beat','falcon_assault']);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const eased=t=>t*t*(3-2*t);
const direction=(dx,dy,fallback=0)=>Math.hypot(dx,dy)>0.01 ? (Math.round(Math.atan2(-dx,dy)/(Math.PI/4))+8)%8 : (fallback||0);
const worldXY=p=>({x:p.x,y:p.y});

export function falconMastered(hero) {
  return Object.hasOwn(variants,hero?.job) && learnedRank(hero,'falconry_mastery')>0;
}

// Travel reserves a short visible launch even for adjacent tiles. The native
// walk speed is 35ms per tile; the extra beat after overshoot is its 432ms hold.
export function falconCastCue(skill,caster,target) {
  if (!moves.has(skill)||!target||!falconMastered(caster)) return null;
  const span=Math.hypot(target.x-caster.x,target.y-caster.y);
  const impact=clamp(span*.035,.15,.34);
  const overshoot=impact+.14;
  const returning=overshoot+.432;
  return {id:FALCON_FLIGHT_ID,casterId:caster.id,variant:variants[caster.job],
    x:target.x,y:target.y,from:worldXY(caster),facing:caster.direction||0,impact,overshoot,returning,
    duration:returning+.31};
}

export function wargMastered(hero){
  // Before Warg Mastery existed, learning Warg Strike already granted the
  // companion. Honor those saved ranks without charging a skill point.
  return hero?.job==='ranger'&&(learnedRank(hero,'warg_mastery')>0||learnedRank(hero,'warg_strike')>0);
}

export function wargCastCue(skill,caster,target) {
  if(skill!=='warg_strike'||!target||!wargMastered(caster)||learnedRank(caster,'warg_strike')<=0)return null;
  const dx=target.x-caster.x,dy=target.y-caster.y,span=Math.hypot(dx,dy);
  // A Warg runs to one tile short and bites; unlike a falcon it does not fly past.
  const scale=span>1?1/span:0;
  const impact=clamp(Math.max(0,span-1)*.035,.15,.36),returning=impact+.432;
  return {id:WARG_FLIGHT_ID,casterId:caster.id,variant:'ranger-warg',
    x:target.x,y:target.y,approach:span>1?{x:target.x-dx*scale,y:target.y-dy*scale}:worldXY(caster),
    from:worldXY(caster),facing:caster.direction||0,impact,returning,duration:returning+.32};
}

export function companionCastCue(skill,caster,target){
  return wargCastCue(skill,caster,target)||falconCastCue(skill,caster,target);
}

// Each learned mastery has an independent actor. Neither a selected build nor
// casting one companion's skill may hide the other trained companion.
export function companionVariants(hero){
  const trained=[];
  if(falconMastered(hero))trained.push({id:FALCON_FLIGHT_ID,variant:variants[hero.job]});
  if(wargMastered(hero))trained.push({id:WARG_FLIGHT_ID,variant:'ranger-warg'});
  return trained;
}

function wargRest(owner,facing,zoom){
  const a=facing*Math.PI/4;
  const side=facing>=1&&facing<=3?-1:1; // opposite the bird's shoulder
  return {x:owner.x+(side*62+Math.sin(a)*14)*zoom,
    y:owner.y+(-Math.cos(a)*19+13)*zoom};
}

export function wargPose(cue,age,owner,facing,screen,zoom,reduced=false,walking=false){
  const rest=wargRest(owner,facing,zoom);
  const standby={...rest,action:walking&&!reduced?'walk':'idle',direction:facing};
  if(!cue||age<0||age>=cue.duration)return standby;
  const from=wargRest(screen(cue.from),cue.facing,zoom),contact=screen(cue.approach),target=screen(cue);
  const aim=direction(target.x-contact.x,target.y-contact.y,facing);
  if(reduced)return age>=cue.impact&&age<cue.returning
    ? {...contact,action:'attack',direction:aim,elapsed:age-cue.impact}:standby;
  if(age<cue.impact){
    const t=eased(age/cue.impact);
    return {x:lerp(from.x,contact.x,t),y:lerp(from.y,contact.y,t),action:'walk',
      direction:direction(contact.x-from.x,contact.y-from.y,facing)};
  }
  if(age<cue.returning)return {...contact,action:'attack',direction:aim,elapsed:age-cue.impact};
  const t=eased((age-cue.returning)/(cue.duration-cue.returning));
  return {x:lerp(contact.x,rest.x,t),y:lerp(contact.y,rest.y,t),action:'walk',
    direction:direction(rest.x-contact.x,rest.y-contact.y,facing)};
}

function shoulder(p,facing,zoom) {
  return {x:p.x+(facing>=1&&facing<=3?35:-35)*zoom,y:p.y-104*zoom};
}

// All points are in the existing canvas screen coordinate space, immediately
// before damage text. A single bird replaces its perch during the whole flight.
export function falconPose(cue,age,owner,facing,screen,zoom,reduced=false) {
  const rest=shoulder(owner,facing,zoom);
  if (!cue||age<0||age>=cue.duration) return {...rest,action:'idle',direction:facing};
  const from=shoulder(screen(cue.from),cue.facing,zoom);
  const at=screen(cue), hit={x:at.x,y:at.y-29*zoom};
  const dx=hit.x-from.x,dy=hit.y-from.y;
  const facingHit=direction(dx,dy,facing);
  if (reduced) return age>=cue.impact&&age<cue.impact+.12
    ? {...hit,action:'glide',direction:facingHit} : {...rest,action:'idle',direction:facing};
  if (age<=cue.impact){
    const t=age/cue.impact;
    return {x:lerp(from.x,hit.x,t),y:lerp(from.y,hit.y,t)-13*zoom*Math.sin(Math.PI*t),
      action:'glide',direction:facingHit};
  }
  const horizontal=Math.hypot(at.x-from.x,at.y-from.y);
  const over=horizontal>0.01
    ? {x:at.x+(at.x-from.x)/horizontal*35*zoom,y:at.y+(at.y-from.y)/horizontal*35*zoom-87*zoom}
    : {x:at.x+26*zoom,y:at.y-87*zoom};
  if (age<cue.overshoot){
    const t=eased((age-cue.impact)/(cue.overshoot-cue.impact));
    return {x:lerp(hit.x,over.x,t),y:lerp(hit.y,over.y,t),action:'glide',direction:direction(over.x-hit.x,over.y-hit.y,facingHit)};
  }
  const homeDirection=direction(rest.x-over.x,rest.y-over.y,facing);
  if (age<cue.returning) return {...over,action:'idle',direction:homeDirection};
  const t=eased((age-cue.returning)/(cue.duration-cue.returning));
  return {x:lerp(over.x,rest.x,t),y:lerp(over.y,rest.y,t),action:'idle',direction:homeDirection};
}

// The gallery and battlefield share the native atlas, but each keeps
// its own travel/contact clock. Never alter combat timing to fit a sprite.
function nativeWargFrame(descriptor,action,direction,{time=0,elapsed=0,reduced=false,attackWindow=.432}={}){
  const motion=descriptor.motions[action];
  const phase=action==='attack'?(reduced?.54:clamp(elapsed/attackWindow,0,1)):null;
  const index=phase!==null?Math.min(motion.frames-1,Math.floor(phase*motion.frames)):reduced?0:
    Math.floor(time*1000/motion.frameDelayMs[direction])%motion.frames;
  return motion.row+index;
}

export class HunterCompanions {
  constructor(ImageType=globalThis.Image){ this.ImageType=ImageType; this.images=new Map(); }
  imageFor(variant,descriptor){
    let image=this.images.get(variant);
    if(!image&&this.ImageType){image=new this.ImageType();image.src=descriptor.path;this.images.set(variant,image);}
    return image?.complete&&image.naturalWidth?image:null;
  }
  drawFieldWarg(context,pose,direction,time,reduced){
    const variant='ranger-warg', descriptor=atlas.jobs[variant],image=this.imageFor(variant,descriptor);
    if(!image)return false;
    const [w,h]=descriptor.cell,[ox,oy]=descriptor.origin,scale=.9;
    const row=nativeWargFrame(descriptor,pose.stance,direction,{time,elapsed:pose.elapsed,reduced,attackWindow:.20});
    context.save();
    context.imageSmoothingEnabled=false;
    context.drawImage(image,direction*w,row*h,w,h,-ox*scale,-oy*scale,w*scale,h*scale);
    context.restore();
    return true;
  }
  draw(context,entities,effects,{mapId,screen,zoom,time,frameRemainder=0,reduced=false,falconOnly=false}){
    const owners=entities.filter(entry=>entry.hero&&entry.unit.hp>0&&entry.unit.mapId===mapId);
    if(!owners.length)return;
    const flights=new Map();
    for(const effect of effects){
      const cue=effect.customFx;
      if(effect.mapId!==mapId||!isCompanionCue(cue?.id))continue;
      const age=(effect.life0??cue.duration)-effect.life+frameRemainder-(effect.delay??0);
      if(age>=0&&age<cue.duration){
        const byType=flights.get(cue.casterId)||new Map();
        byType.set(cue.id,{cue,age});
        flights.set(cue.casterId,byType);
      }
    }
    for(const {unit,position} of owners)for(const {id,variant} of companionVariants(unit)){
      if(falconOnly&&id!==FALCON_FLIGHT_ID)continue;
      const {cue,age}=flights.get(unit.id)?.get(id)||{};
      const descriptor=atlas.jobs[variant];
      if(!descriptor)continue;
      const image=this.imageFor(variant,descriptor);
      if(!image)continue;
      const isWarg=variant==='ranger-warg';
      const owner=screen(position),facing=unit.direction||0;
      const pose=isWarg?wargPose(cue,age,owner,facing,screen,zoom,reduced,unit.stance==='walk'):
        falconPose(cue,age,owner,facing,screen,zoom,reduced);
      let frame;
      if(isWarg)frame=nativeWargFrame(descriptor,pose.action,pose.direction,{time,elapsed:pose.elapsed,reduced});
      else frame=pose.action==='glide'?descriptor.glideRow:reduced?0:
        Math.floor(time*1000/descriptor.idleFrameDelayMs[pose.direction])%descriptor.idleFrames;
      const [w,h]=descriptor.cell??[atlas.cell,atlas.cell],origin=descriptor.origin??atlas.origin;
      context.save();
      context.imageSmoothingEnabled=false;
      context.drawImage(image,pose.direction*w,frame*h,w,h,
        pose.x-origin[0]*zoom,pose.y-origin[1]*zoom,w*zoom,h*zoom);
      context.restore();
    }
  }
}
