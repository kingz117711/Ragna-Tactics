// Source-informed Angular-Canvas Swing Dance adaptation, with own vector paths
// rather than the original ac_center2 texture. White/pink vertical bursts use
// the client effect's 0, 0.4 and 0.5-second starts, each fading over one second.
export const SWING_DANCE_FX_SECONDS=1.5;
export function drawSwingDance(ctx,point,age,zoom,reduced=false){
  if(age<0||age>=SWING_DANCE_FX_SECONDS)return false;
  const scale=Math.min(1.55,Math.max(.55,zoom/.42));
  const bursts=reduced?[[0,5,'#ffd6ec']]:[[0,10,'#fdf8ff'],[.4,3,'#fff8fc'],[.5,7,'#ff4c9b']];
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.scale(scale,scale);
  for(const [delay,count,color] of bursts){
    const t=age-delay;
    if(t<0||t>=1)continue;
    ctx.fillStyle=color;
    for(let i=0;i<count;i++){
      const offset=((i*73+Math.round(delay*170))%41)-20;
      const rise=reduced?27:16+43*t;
      const y=-rise+((i*31)%19)-8;
      const h=(reduced?8:9+((i*17)%21))*Math.max(.25,1-t*.43);
      ctx.globalAlpha=(1-t)*(.43+(i%4)*.13);
      ctx.beginPath();
      ctx.moveTo(offset,y-h);
      ctx.lineTo(offset+1.35,y-h*.16);
      ctx.lineTo(offset,y+3);
      ctx.lineTo(offset-1.35,y-h*.16);
      ctx.closePath();ctx.fill();
    }
  }
  ctx.restore();
  return true;
}
