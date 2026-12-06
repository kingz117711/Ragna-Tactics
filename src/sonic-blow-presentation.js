// Visual beats of the approved Sonic Blow slash volley. No combat ticks,
// RNG, hit events or actor state are changed by this presentation clock.
export const SONIC_BEATS=Object.freeze([.095,.18,.265,.35,.435,.52,.605,.69]);
const PHASE=.085;
export function sonicBlowFieldPose(cue,remainder,swingMs,reduced=false){
  if(cue?.pronteraFxId!=='sonic_blow'||reduced||!(cue.life>0))return null;
  const elapsed=(cue.life0??3.1)-cue.life+remainder;
  const beat=SONIC_BEATS.findLastIndex(t=>t<=elapsed+1e-7);
  if(beat<0||elapsed>=SONIC_BEATS.at(-1)+PHASE||!Number.isFinite(swingMs))return null;
  const phase=Math.max(0,Math.min(1,(elapsed-SONIC_BEATS[beat])/PHASE));
  // Reach the middle attack frames quickly rather than replaying the slow
  // windup eight times. Sample recovery before the next distinct strike.
  return {beat,clockMs:swingMs*(.16+.76*phase)};
}
export function drawSonicBlowFallback(ctx,point,age,zoom,reduced=false){
  if(age<0||age>.86)return false;
  const scale=Math.max(.55,Math.min(1.24,zoom/.55));
  ctx.save();
  ctx.translate(point.x,point.y-24*scale);
  ctx.scale(scale,scale);
  let painted=false;
  SONIC_BEATS.forEach((start,i)=>{
    const t=reduced?.47:(age-start)/.16;
    if(t<0||t>1||reduced&&i!==1&&i!==3&&i!==5)return;
    const angle=(i%2?1:-1)*(.33+(i%4)*.35);
    ctx.save();
    ctx.translate((i%3-1)*7,(i%4-1.5)*5);
    ctx.rotate(angle);
    ctx.globalAlpha*=Math.min(1,t*8)*(1-t)*.94;
    ctx.lineCap='round';
    const trace=()=>{ctx.beginPath();ctx.moveTo(-24+14*t,7);ctx.quadraticCurveTo(1,-8,30-4*t,-7);};
    trace();ctx.strokeStyle='#983c58';ctx.lineWidth=7;ctx.stroke();
    trace();ctx.strokeStyle='#fff1c4';ctx.lineWidth=2.6;ctx.stroke();
    ctx.restore();
    painted=true;
  });
  ctx.restore();
  return painted;
}
