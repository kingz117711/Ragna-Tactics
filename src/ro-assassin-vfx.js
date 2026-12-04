// Original RO stone.bmp and purpleslash.tga over Ragna Tactics' projection.
const PI=Math.PI, TAU=PI*2;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const lerp=(a,b,p)=>a+(b-a)*p;
const ease=p=>clamp(p)**2*(3-2*clamp(p));
export const SOUL_DESTROYER_TRAVEL=.33;
const MODES=new Set(['grimtooth-trail','meteor-cross-radial','soul-destroyer-wave']);
export const isAssassinFxMode=mode=>MODES.has(mode);
export const assassinFxTravels=mode=>mode==='grimtooth-trail'||mode==='soul-destroyer-wave';

function pathFor(from,x,y){
  const dx=x-(from?.x??x),dy=y-(from?.y??y),distance=Math.hypot(dx,dy);
  return {start:from??{x,y},distance,ux:distance?dx/distance:1,uy:distance?dy/distance:0,
    angle:distance?Math.atan2(dy,dx):0};
}

function slash({route,ctx,layer,x,y,t,camera,reduced,from}){
  const p=t/route.seconds;
  ctx.globalCompositeOperation=reduced?'source-over':'lighter';
  if(route.mode==='meteor-cross-radial'){
    // EF 409: eight equal 45° slices grow and radiate outward together.
    for(let i=0;i<8;i+=reduced?2:1){
      const theta=i*TAU/8;
      const radius=lerp(16,61,reduced?.42:p)*camera;
      layer(route.book,0,x+radius*Math.cos(theta),y-12*camera+radius*.74*Math.sin(theta),
        lerp(44,88,reduced?.42:p),camera,.6*(1-p),1,theta-PI);
    }
    return;
  }
  // EF 361 supplies the crescent art and target facing; the explicit travel
  // and landing hold adapt that pre-hit cue to this game's planar battlefield.
  const {start,angle}=pathFor(from,x,y);
  const travel=clamp(t/SOUL_DESTROYER_TRAVEL),position=reduced?1:travel;
  const alpha=reduced?.53*(1-p):.64*clamp(.28+t/.075)*clamp((.5-t)/.17);
  layer(route.book,0,lerp(start.x,x,position),lerp(start.y,y,position)-17*camera,
    lerp(53,101,reduced?.64:p),camera,alpha,1,angle-PI);
}

function stoneFace(ctx,img,tip,left,right,index,alpha){
  const dx=right[0]-left[0],dy=right[1]-left[1], ux=left[0]-tip[0],uy=left[1]-tip[1];
  if(Math.abs(dx*uy-dy*ux)<.5)return false;
  ctx.save();
  ctx.beginPath();ctx.moveTo(...tip);ctx.lineTo(...left);ctx.lineTo(...right);ctx.closePath();ctx.clip();
  ctx.transform(dx,dy,ux,uy,tip[0],tip[1]);
  ctx.globalAlpha=alpha;
  ctx.drawImage(img,img.naturalWidth*(index%4)/4,0,img.naturalWidth/4,img.naturalHeight,0,0,1,1);
  ctx.restore();
  return true;
}

function tooth(ctx,img,x,y,{height,width,tilt=0,index,alpha}){
  const tip=[x+tilt,y-height], ridge=[x+width*.15,y+width*.17];
  const left=stoneFace(ctx,img,tip,[x-width,y],ridge,index,alpha);
  const right=stoneFace(ctx,img,tip,ridge,[x+width,y],index+1,alpha*.75);
  return left||right;
}

function grimtooth({route,ctx,load,x,y,t,camera,reduced,from,eventId,mark}){
  const img=load(route.book);
  if(!img?.complete||!img.naturalWidth)return;
  const {start,distance,ux,uy}=pathFor(from,x,y);
  const count=distance<3*camera?0:clamp(Math.ceil(distance/(18*camera)),3,10);
  const salt=Math.abs(eventId|0)%128;
  const gap=.05, arrival=count*gap;
  ctx.globalCompositeOperation='source-over';
  // EF 123: low stone spikes move floor-to-floor in 50 ms steps. One muted
  // overshooting tooth reads as part of the trail, never as an extra hit.
  if(!reduced&&count)for(let i=0;i<=count;i++){
    const age=t-i*gap;
    if(age<0||age>=.67)continue;
    const phase=i===count?1+Math.min(13*camera/distance,.24):i/count;
    const out=ease(age/.17), alpha=clamp((.67-age)/.17)*(i===count?.61:.95);
    const tx=lerp(start.x,x,phase),ty=lerp(start.y,y,phase);
    mark(tooth(ctx,img,tx,ty,{height:(19+(i+salt)%3*4)*camera*out,
      width:4.8*camera*out,tilt:(4*ux+((i+salt)%2?-2:2))*camera*out,index:salt+i,alpha}));
  }
  // EF 132: three taller teeth. They lean inward to make the requested
  // closing bite legible, then withdraw. The bite is visual only.
  const age=t-(reduced?0:arrival);
  if(age<0||age>=.68)return;
  const rise=reduced?1:ease(age/.105), retract=reduced?1:1-ease((age-.46)/.22);
  const close=reduced?1:ease((age-.085)/.15);
  const alpha=clamp((.68-age)/(reduced?.33:.14));
  const jaws=[[-1,1,1],[1,-1,.96],[0,.57,1.13]];
  jaws.sort((a,b)=>(a[0]-b[0])*ux+(a[1]-b[1])*uy);
  for(const [i,[across,along,scale]] of jaws.entries()){
    const ox=(-uy*across*16+ux*along*9)*camera,oy=(ux*across*9+uy*along*7)*camera;
    mark(tooth(ctx,img,x+ox,y+oy,{height:48*camera*scale*rise*retract,
      width:7.5*camera*rise,tilt:-ox*(.20+.51*close),index:i+salt,alpha}));
  }
}

export function drawAssassinFx(args){
  if(args.t<0||args.t>=args.route.seconds)return;
  if(args.route.mode==='grimtooth-trail')grimtooth(args);
  else slash(args);
}
