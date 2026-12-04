// Caster-release companions to the existing impact books. New vector art,
// informed by the client stage separation; no third-party asset bytes.
export const MAGE_RELEASE_SECONDS=Object.freeze({comet:47/60,diamond_dust:40/60,psychic_wave:140/60});
const TAU=Math.PI*2;
const clamp=x=>Math.min(1,Math.max(0,x));

function light(ctx,x,y,r,palette){
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,palette[0]);gradient.addColorStop(.43,palette[1]);gradient.addColorStop(1,palette[2]);
  ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function orbit(ctx,r,x,y,h,start,length,color,width){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  ctx.ellipse(x,y,r,r*h,0,start,start+length);ctx.stroke();
}
function ageAt(id,p,t){
  const duration=Object.hasOwn(MAGE_RELEASE_SECONDS,id)?MAGE_RELEASE_SECONDS[id]:0;
  return p&&t>=0&&t<duration?t/duration:-1;
}

export function drawCometReleaseFloor(ctx,p,t,scale,reduced=false){
  const age=ageAt('comet',p,t);
  if(age<0)return false;
  const u=reduced?.43:age,r=19+34*u;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale*.34);
  ctx.globalAlpha=.64*clamp(.15+age*8)*clamp((1-age)*2.1);
  light(ctx,0,0,r,['#ffe4a7b0','#e87b4a75','#cc3d1800']);
  orbit(ctx,r*.88,0,0,1,0,TAU,'#ffb666',1.8);
  if(!reduced)orbit(ctx,r*.70,0,0,1,u*2,Math.PI*1.45,'#ffe0a1',1.15);
  ctx.restore();return true;
}

export function drawMageRelease(ctx,id,p,t,scale,reduced=false){
  const age=ageAt(id,p,t);
  if(age<0)return false;
  const u=reduced?.43:age;
  const fade=clamp(.18+age*11)*clamp((1-age)*2.45);
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale);
  ctx.globalCompositeOperation=reduced?'source-over':'lighter';
  ctx.globalAlpha=fade*.84;
  if(id==='comet'){
    // Hot release plumes above the independently drawn ground circle.
    light(ctx,0,-24-13*u,23+12*u,['#fff4c4c9','#ff8b4e77','#f12e0a00']);
    for(let i=0;i<(reduced?3:7);i++){
      const a=i*TAU/7+u*1.4,x=Math.cos(a)*(11+u*21),y=-20-u*(28+i*3)+Math.sin(a)*8;
      orbit(ctx,11+i%3*2,x,y,.66,a,.74,'#ffc680',1.8);
    }
  }else if(id==='diamond_dust'){
    light(ctx,0,-25,33,['#dafaffab','#4dc6f273','#339dd400']);
    for(let i=0;i<(reduced?4:9);i++){
      const a=TAU*i/9+.9*u,r=14+u*(15+i%3*6),x=Math.cos(a)*r,y=-17-35*u+Math.sin(a)*r*.38;
      ctx.save();ctx.translate(x,y);ctx.rotate(reduced?.28:(i%2?.5:-.6)+u*.75);
      const h=5+i%3*2;
      ctx.fillStyle=i%2?'#c3f7ff':'#75daff';
      ctx.beginPath();ctx.moveTo(0,-h);ctx.lineTo(h*.45,0);ctx.lineTo(0,h);ctx.lineTo(-h*.4,0);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }else{
    light(ctx,0,-24,34+u*11,['#efe1ffa0','#a468e45a','#6639dd00']);
    const pulses=reduced?2:3;
    for(let i=0;i<pulses;i++){
      const q=reduced?.38+i*.22:(u*1.6+i*.33)%1,r=13+q*28;
      ctx.globalAlpha=fade*(1-q)*.81;
      orbit(ctx,r,0,-14-q*24,.51,u*TAU+i*.4,Math.PI*1.70,i%2?'#dabdff':'#a587ff',1.75);
    }
  }
  ctx.restore();return true;
}
