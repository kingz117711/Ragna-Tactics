// Presentation only. The pinned client moves the active falcon to and past
// the target for Blitz Beat / Falcon Assault, then returns it to its owner.
// The simulation still resolves the existing skill and sound unchanged.
import {learnedRank} from './data.js';
import atlas from './hunter-falcon-atlas.json' with {type:'json'};

export const FALCON_FLIGHT_ID='hunter-falcon-flight';
const variants=new Set(Object.keys(atlas.jobs));
const moves=new Set(['blitz_beat','falcon_assault']);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const eased=t=>t*t*(3-2*t);
const direction=(dx,dy,fallback=0)=>Math.hypot(dx,dy)>0.01 ? (Math.round(Math.atan2(-dx,dy)/(Math.PI/4))+8)%8 : (fallback||0);
const worldXY=p=>({x:p.x,y:p.y});

export function falconMastered(hero) {
  return variants.has(hero?.job) && learnedRank(hero,'falconry_mastery')>0;
}

// Travel reserves a short visible launch even for adjacent tiles. The native
// walk speed is 35ms per tile; the extra beat after overshoot is its 432ms hold.
export function falconCastCue(skill,caster,target) {
  if (!moves.has(skill)||!target||!falconMastered(caster)) return null;
  const span=Math.hypot(target.x-caster.x,target.y-caster.y);
  const impact=clamp(span*.035,.15,.34);
  const overshoot=impact+.14;
  const returning=overshoot+.432;
  return {id:FALCON_FLIGHT_ID,casterId:caster.id,variant:caster.job,
    x:target.x,y:target.y,from:worldXY(caster),facing:caster.direction||0,impact,overshoot,returning,
    duration:returning+.31};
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

export class HunterCompanions {
  constructor(){ this.images=new Map(); }
  draw(context,entities,effects,{mapId,screen,zoom,time,frameRemainder=0,reduced=false}){
    const owners=entities.filter(entry=>entry.hero&&entry.unit.hp>0&&entry.unit.mapId===mapId&&falconMastered(entry.unit));
    if(!owners.length)return;
    const flights = new Map();
    for(const effect of effects){
      const cue=effect.customFx;
      if (effect.mapId!==mapId||cue?.id!==FALCON_FLIGHT_ID) continue;
      const age=(effect.life0??cue.duration)-effect.life+frameRemainder-(effect.delay??0);
      if(age>=0&&age<cue.duration) flights.set(cue.casterId,{cue,age});
    }
    for(const {unit,position} of owners){
      const {cue,age}=flights.get(unit.id)||{};
      const descriptor=atlas.jobs[unit.job];
      let image=this.images.get(unit.job);
      if(!image){image=new Image();image.src=descriptor.path;this.images.set(unit.job,image);}
      if(!image.complete||!image.naturalWidth)continue;
      const pose=falconPose(cue,age,screen(position),unit.direction||0,screen,zoom,reduced);
      const frame=pose.action==='glide'? descriptor.glideRow : reduced?0:
        Math.floor((time*1000)/descriptor.idleFrameDelayMs[pose.direction])%descriptor.idleFrames;
      const scale=zoom; // native pixels, the same world projection as the adventurer
      const size=atlas.cell*scale;
      context.save();
      context.imageSmoothingEnabled=false;
      context.drawImage(image,pose.direction*atlas.cell,frame*atlas.cell,atlas.cell,atlas.cell,
        pose.x-atlas.origin[0]*scale,pose.y-atlas.origin[1]*scale,size,size);
      context.restore();
    }
  }
}
