// Cosmetic only. These are not the spendable Spirit Spheres tracked in combat.
const SPIRIT_JOBS=new Set(['monk','champion','sura']);
const clamp01=n=>Math.max(0,Math.min(1,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const soft=t=>{const k=clamp01(t);return k*k*(3-2*k);};
const TAU=Math.PI*2;
export const ASURA_CONTACT=.24;
export const ASURA_MOTION=.49;

export function hasSpiritOrbit(c) {
  return !!c?.mapId&&c.hp>0&&c.status!=='down'&&SPIRIT_JOBS.has(c.job);
}
export function asuraFieldPose(c,cue,frameRemainder,reduced=false){
  const a=cue?.asuraImpact;
  if(!a||cue.mapId!==c.mapId||cue.castName?.casterId!==c.id||!hasSpiritOrbit(c)
     ||c.order==='move'||c.stance==='walk'||Math.hypot(c.x-a.from.x,c.y-a.from.y)>.45)return null;
  const age=Math.max(0,(cue.life0??1.1)-cue.life+frameRemainder);
  if(age>=ASURA_MOTION)return null;
  const dx=a.to.x-a.from.x,dy=a.to.y-a.from.y,dist=Math.hypot(dx,dy);
  const approach=dist?Math.max(0,1-Math.min(.58,dist*.55)/dist):0;
  const t=age/ASURA_CONTACT;
  const travel=reduced?0:approach*(t<1?soft(t):1-soft((age-.325)/.165));
  const facing=dist>.001?(Math.round(Math.atan2(-(dx-dy), (dx+dy)*.5)/(Math.PI/4))+8)%8:c.direction;
  return {x:lerp(a.from.x,a.to.x,travel),y:lerp(a.from.y,a.to.y,travel),age,facing,
    lift:reduced||t>=1?0:Math.sin(Math.PI*t)*29,
    fistFrame:age<.09?1:age<.19?2:age<.35?3:4};
}
export function spiritOrbit(time,reduced=false){
  return Array.from({length:5},(_,i)=>{
    const angle=TAU*i/5+(reduced?0:time*1.9),depth=Math.sin(angle);
    return {x:Math.cos(angle)*29,y:-46+depth*11,front:depth>=0,size:18+depth*2.2};
  });
}
function load(path){
  if(typeof Image!=='function')return null;
  const art=new Image();art.src='/assets/ro-skill-fx/'+path;return art;
}
export class SuraFieldVisuals {
  constructor(){
    this.spirit=load('sura-spirit-source.webp');
    this.earth=load('earth-hit.webp');
  }
  drawOrbit(ctx,points,front,lift=0){
    if(!this.spirit?.complete||!this.spirit.naturalWidth)return false;
    ctx.save();ctx.imageSmoothingEnabled=true;
    ctx.globalCompositeOperation='lighter';
    for(const p of points)if(p.front===front){
      ctx.globalAlpha=front ? .91 : .62;
      ctx.drawImage(this.spirit,p.x-p.size/2,p.y-lift-p.size/2,p.size,p.size);
    }
    ctx.restore();return true;
  }
  drawImpact(ctx,p,age,zoom,reduced=false){
    if(age<0||age>=.30||!this.earth?.complete||!this.earth.naturalWidth)return false;
    const scale=Math.min(1.28,Math.max(.56,zoom/.47)),i=reduced?2:Math.min(5,Math.floor(age*20));
    const w=87*scale,h=61*scale;
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.globalAlpha=clamp01((.30-age)/.14)*.92;
    ctx.drawImage(this.earth,(i%3)*150,Math.floor(i/3)*131,150,131,p.x-w*.481,p.y-h*.163,w,h);
    ctx.restore();return true;
  }
}
