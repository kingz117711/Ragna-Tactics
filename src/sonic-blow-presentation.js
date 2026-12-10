// Visual beats of the approved Sonic Blow slash volley. No combat ticks,
// RNG, hit events or actor state are changed by this presentation clock.
export const SONIC_BEATS=Object.freeze([.095,.18,.265,.35,.435,.52,.605,.69]);
const PHASE=.085;
const SLICE_LIFE=.29;
const TOTAL_LIFE=.98;
const SONIC_TOTAL_AT=SONIC_BEATS.at(-1)+.16;
const LANES=[-1.8,1.8,0,-1.8,1.8,0,-1.8,1.8];

// Expand one real cast cue into renderer-only floats with the same clock as
// the strike art. Their integer parts always add back to the actual HP lost.
// Shares below one are omitted instead of painting a misleading zero hit.
export function sonicBlowDamageFloats(cue){
  const volley=cue?.sonicDamage;
  if(!(cue?.life>0)||!Number.isSafeInteger(volley?.total)||volley.total<=0)return [];
  const elapsed=(cue.life0??3.1)-cue.life;
  const make=(kind,i,text,delay,lifetime,lane)=>{
    const life=delay+lifetime-elapsed;
    return {id:`sonic:${cue.id}:${i}`,kind,mapId:cue.mapId,x:volley.x,y:volley.y,text:String(text),delay,life,life0:delay+lifetime,lane};
  };
  const count=SONIC_BEATS.length;
  const base=Math.floor(volley.total/count), extra=volley.total%count;
  const slice=n=>Math.floor(extra*n/count);
  const floats=SONIC_BEATS.flatMap((delay,i)=>{
    const part=base+slice(i+1)-slice(i);
    return part>0?[make('skill-slice',i,part,delay,SLICE_LIFE,LANES[i])]:[];
  });
  return [...floats,make('skill-total',count,volley.total,SONIC_TOTAL_AT,TOTAL_LIFE)].filter(e=>e.life>0);
}

export function expandSonicBlowDamage(effects){
  return effects.some(e=>e.sonicDamage)?effects.flatMap(e=>[e,...sonicBlowDamageFloats(e)]):effects;
}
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
