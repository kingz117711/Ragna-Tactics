// Asset-backed Mage effects. Originally authored motions are based on the
// pinned roBrowserLegacy client reconstruction; all pictured textures and
// sprite frames are Ragnarok client materials. Game timing/damage is untouched.
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const TICK=1/60, TAU=Math.PI*2;
export const SOUL_START=6*TICK;
export const SOUL_GAP=11*TICK;
export const SOUL_FLIGHT=40*TICK;
export const SOUL_TAIL=.30;
const SOUL_BOW=[0,1,180,90,60,45,30,25];
const FIRE_FLIGHT=20*TICK, FIRE_GAP=4*TICK;
const FIRE_HIT=.50;
const FIRE_ALPHA=[1,180/255,130/255,80/255];
const pathStart=(from,x,y,camera)=>from&&Math.hypot(from.x-x,from.y-y)>2?from:{x:x-64*camera,y:y+15*camera};
export function soulFxDuration(hits){
  return SOUL_START+(clamp(Math.floor(hits)||1,1,7)-1)*SOUL_GAP+SOUL_FLIGHT+SOUL_TAIL;
}
export function frostPlan(distance,camera){
  const unit=2.2*camera, count=clamp(Math.floor(distance/(2*unit)),2,26);
  return {count, impact:Math.min(.40,count*TICK)+.07};
}
function smooth(p){p=clamp(p);return p*p*(3-2*p);}
function fire({route,ctx,books,layer,x,y,t,camera,reduced,eventId,from}){
  const start=pathStart(from,x,y,camera), angle=Math.atan2(y-start.y,x-start.x);
  if(!reduced)for(let i=3;i>=0;i--){
    const age=t-i*FIRE_GAP;
    if(age<0||age>=FIRE_FLIGHT)continue;
    const p=age/FIRE_FLIGHT, key=i===0?route.book:route.layers[2], b=books[key];
    layer(key,Math.min(b.n-1,Math.floor(age*b.fps)),start.x+(x-start.x)*p,
      start.y+(y-start.y)*p-17*camera,29,camera,FIRE_ALPHA[i],1,angle-Math.PI/2);
  }
  const impact=t-(reduced?.10:FIRE_HIT);
  if(impact<0)return;
  const variant=Math.abs(Number(eventId)||0)%3===0?route.layers[0]:route.layers[1], bk=books[variant];
  if(impact<bk.n/bk.fps)
    layer(variant,reduced?Math.min(2,bk.n-1):Math.floor(impact*bk.fps),x,y-6*camera,79,camera,reduced?.8:1);
  if(impact<.19){
    ctx.globalCompositeOperation='lighter';
    rays(layer,route.layers[3],route.layers[4],x,y-12*camera,camera,impact,reduced?.52:.72,reduced?4:8);
  }
}
function rays(layer,lens1,lens2,x,y,camera,age,alpha,count){
  const p=clamp(age/.23), range=(8+23*p)*camera;
  for(let j=0;j<count;j++){
    const q=j*TAU/count;
    layer(j%2?lens2:lens1,0,x+Math.cos(q)*range,y+Math.sin(q)*range,
      9+35*p,camera,alpha*(1-p),.36,q+Math.PI/2);
  }
}
function soul({route,ctx,layer,x,y,t,camera,reduced,hits,from}){
  const start=pathStart(from,x,y,camera),dx=x-start.x,dy=y-start.y,d=Math.max(1,Math.hypot(dx,dy));
  const count=clamp(Math.floor(hits)||1,1,7), unit=2*camera;
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++){
    const age=t-SOUL_START-i*SOUL_GAP;
    if(age<0)continue;
    const deg=(count===1?1:(i+1)*SOUL_BOW[count]-90)*Math.PI/180;
    if(!reduced&&age<SOUL_FLIGHT){
      for(let j=11;j>=0;j--){
        const n=Math.floor((age-j*TICK)/TICK);
        if(n<0||n>=40)continue;
        // RO bows around the flight axis and initially retreats before accelerating.
        const along=n*d/40-(3.5*n-.175*n*(n+1)/2)*unit;
        const bow=(-2*n+.10*n*(n-1)/2)*unit;
        const sx=start.x+along*dx/d+bow*Math.sin(deg)*dy/d;
        const sy=start.y+along*dy/d-bow*Math.sin(deg)*dx/d-14*camera+bow*Math.cos(deg);
        layer(route.book,0,sx,sy,23-j*.92,camera,.89*(1-j/12));
      }
    }
    const impact=age-(reduced?.19:SOUL_FLIGHT);
    if(impact>=0&&impact<.24){
      const p=impact/.24, density=reduced?2:4;
      for(let j=0;j<density;j++){
        const q=j*TAU/density+i*1.1, r=(3+16*p)*camera;
        layer(route.layers[1],0,x+Math.cos(q)*r,y-13*camera+Math.sin(q)*r*.65,
          16+10*p,camera,.88*(1-p));
      }
      if(i===0)rays(layer,route.layers[0],route.layers[2],x,y-14*camera,camera,impact,.75,reduced?4:8);
    }
  }
}
function sight({route,ctx,books,layer,x,y,t,camera,reduced}){
  const b=books[route.book], phase=t*TAU*(10/12.2);
  const length=reduced?1:10, radius=reduced?27:33;
  const fade=clamp(t/.10)*clamp((route.seconds-t)/.34);
  for(let j=length-1;j>=0;j--){
    const offset=reduced?.7:phase-j*.091, dx=Math.cos(offset)*radius*camera, dy=Math.sin(offset)*radius*.32*camera;
    const vis=fade*(j===0?.92:.32*(1-j/10)), scale=1-j*.043;
    ctx.globalCompositeOperation='source-over';
    if(j===0)layer(route.layers[0],0,x+dx,y+dy,10,camera,vis*.46,1.56);
    const frame=Math.floor(t*b.fps+j*.12)%b.n;
    ctx.globalCompositeOperation='lighter';
    layer(route.book,frame,x+dx,y+dy-26*camera,(reduced?22:29)*scale,camera,vis);
  }
}
function texturedFace(ctx,img,tip,a,b,slice,alpha){
  const dx=b[0]-a[0],dy=b[1]-a[1],ux=a[0]-tip[0],uy=a[1]-tip[1];
  if(Math.abs(dx*uy-dy*ux)<.2)return false;
  ctx.save();ctx.beginPath();ctx.moveTo(...tip);ctx.lineTo(...a);ctx.lineTo(...b);ctx.closePath();ctx.clip();
  ctx.transform(dx,dy,ux,uy,tip[0],tip[1]);
  ctx.globalAlpha=alpha;
  ctx.drawImage(img,img.naturalWidth*slice/4,0,img.naturalWidth/4,img.naturalHeight,0,0,1,1);
  ctx.restore();
  return true;
}
function spike(ctx,img,x,y,age,index,camera,wide,reduced,eventId){
  if(age<0||age>=40*TICK)return false;
  const ticks=age/TICK, rise=smooth(ticks/20), fade=clamp((40-ticks)/10);
  const salt=(Math.abs(Number(eventId)||0)%8192),i=index+salt%17;
  const width=(wide?10+i%5:3+i%2)*camera*rise;
  // The native spike starts below the floor; clip its visible rise at grade.
  const height=(wide?25+i%7*3:14+i%4*2)*camera*rise;
  const lean=Math.sin(i*2.39)*width*.69, tip=[x+lean,y-height];
  const center=[x,y],left=[x-width,y-width*.24],right=[x+width,y-width*.24];
  const intensity=(wide?.92:.82)*fade*(reduced?.85:1);
  const first=texturedFace(ctx,img,tip,left,center,i%4,intensity*.77);
  return texturedFace(ctx,img,tip,center,right,(i+1)%4,intensity)||first;
}
function frost({route,ctx,mark,load,x,y,t,camera,reduced,eventId,from}){
  const img=load(route.book);
  if(!img?.complete||!img.naturalWidth)return;
  const start=pathStart(from,x,y,camera), dx=x-start.x,dy=y-start.y;
  const {count,impact}=frostPlan(Math.hypot(dx,dy),camera);
  ctx.globalCompositeOperation='source-over';
  if(!reduced)for(let i=0;i<count;i++){
    const p=(i+1)/(count+1), sway=Math.sin(i*5.4)*2*camera;
    mark(spike(ctx,img,start.x+dx*p+sway,start.y+dy*p,t-i*TICK,i,camera,false,false,eventId));
  }
  const age=t-(reduced?.08:impact);
  for(let j=0;j<(reduced?4:8);j++){
    const a=j*2.399, r=(4+j%3*5)*camera;
    const k=age-(j%2)*.019;
    mark(spike(ctx,img,x+Math.cos(a)*r,y+Math.sin(a)*r*.37,k,j,camera,true,reduced,eventId));
  }
}
function frostNova({route,ctx,mark,load,x,y,t,camera,reduced,eventId}){
  const img=load(route.book);
  if(!img?.complete||!img.naturalWidth)return;
  // WZ_FROSTNOVA invokes EF 28 on the caster: eight broad shards burst
  // from the floor together, with no EF 27 travel line or Cold Bolt sprites.
  ctx.globalCompositeOperation='source-over';
  const count=reduced?4:8;
  const shards=Array.from({length:count},(_,i)=>{
    const a=i*TAU/count+(eventId|0)*.73,r=(5+(i%3)*3)*camera;
    return {x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*.46,i};
  }).sort((a,b)=>a.y-b.y);
  for(const shard of shards)mark(spike(ctx,img,shard.x,shard.y,t,shard.i,camera,true,reduced,eventId));
}
const VISUAL={fireball:fire,'soul-strike':soul,'sight-orbit':sight,'frost-diver':frost,'frost-nova':frostNova};
export const isMageFxMode=mode=>Object.hasOwn(VISUAL,mode);
export function drawMageFx(args){
  if(!isMageFxMode(args.route.mode))return false;
  if(args.t<0||args.t>=args.route.seconds)return false;
  VISUAL[args.route.mode](args);
  return true;
}
