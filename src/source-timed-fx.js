// New Canvas artwork based on pinned client stage structure. There are no
// copied textures, animation keyframes, or third-party bytes in this module.
export const FOCUSED_ARROW_PREP=.18;
export const FOCUSED_ARROW_TRAVEL=.19;
export const COUNTER_KICK_FX='counterKickAdapted';
export const COUNTER_KICK_FLOOR=17/60;
export const COUNTER_KICK_UPPER=25/60;
const TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));

export function drawFocusedArrowPrep(ctx,p,age,scale,reduced=false){
  if(!p||age<0||age>=FOCUSED_ARROW_PREP)return false;
  const t=clamp(age/FOCUSED_ARROW_PREP),progress=reduced?.6:t;
  const a=.82*clamp(t*7)*clamp((1-t)*9);
  if(!a)return false;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale);
  ctx.globalAlpha=a;
  const r=22+9*progress, y=-6-4*progress;
  const halo=ctx.createRadialGradient(0,0,r*.5,0,0,r);
  halo.addColorStop(0,'#45005200');
  halo.addColorStop(.68,'#5a1d9b00');
  halo.addColorStop(.84,'#8c53dc99');
  halo.addColorStop(.92,'#ebcbffe0');
  halo.addColorStop(1,'#935be600');
  ctx.save();ctx.translate(0,y);ctx.scale(1,.35);
  ctx.fillStyle=halo;ctx.fillRect(-r,-r,2*r,2*r);
  ctx.strokeStyle='#e6c0ff';ctx.lineWidth=1.35;
  ctx.beginPath();ctx.ellipse(0,0,r*.90,r*.90,0,0,TAU);ctx.stroke();
  ctx.strokeStyle='#aa7bdb';ctx.lineWidth=.85;
  for(let i=0;i<4;i++){
    const angle=i*TAU/4+(reduced?.18:progress*.38);
    ctx.beginPath();ctx.arc(0,0,r*.73,angle,angle+.65);ctx.stroke();
  }
  ctx.restore();
  if(!reduced){
    for(let i=0;i<6;i++){
      const angle=i*TAU/6+progress*.47;
      const x=Math.cos(angle)*r*.88, foot=y+Math.sin(angle)*r*.28;
      const grad=ctx.createLinearGradient(x,foot-19,x,foot);
      grad.addColorStop(0,'#d7b4ff00');grad.addColorStop(.65,'#d3a6ff99');grad.addColorStop(1,'#ede0ff');
      ctx.strokeStyle=grad;ctx.lineWidth=1+progress;
      ctx.beginPath();ctx.moveTo(x,foot-18);ctx.lineTo(x,foot);ctx.stroke();
    }
  }
  ctx.restore();
  return true;
}

export function drawCounterKickFloor(ctx,p,age,scale,reduced=false){
  if(age<0||age>=COUNTER_KICK_FLOOR)return false;
  const t=age/COUNTER_KICK_FLOOR,phase=reduced?.55:t;
  const opacity=.74*clamp((age+.02)*22)*clamp((1-t)*2);
  ctx.save();ctx.translate(p.x,p.y-3*scale);ctx.scale(scale,scale*.42);
  ctx.globalAlpha=opacity;
  const r=16+34*phase;
  const glow=ctx.createRadialGradient(0,0,2,0,0,r);
  glow.addColorStop(0,'#fff2cf77');glow.addColorStop(.44,'#ffbba053');glow.addColorStop(1,'#ff848f00');
  ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);
  for(let j=0;j<2;j++){
    ctx.lineWidth=1.5-j*.35;ctx.strokeStyle=j?'#ebb08b':'#ffc8b8';
    const rr=r*(j?.69:.91), theta=(reduced?0:phase*.65)+j*.36;
    ctx.beginPath();ctx.ellipse(0,0,rr,rr,theta,.2,2.59);ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,0,rr,rr,theta+Math.PI,.2,2.59);ctx.stroke();
  }
  ctx.restore();return true;
}

function crescent(ctx,r,turn,wide){
  ctx.save();ctx.rotate(turn);
  ctx.beginPath();ctx.moveTo(-r,-3);
  ctx.bezierCurveTo(-r*.62,-r*.57,r*.38,-r*.55,r,1);
  ctx.bezierCurveTo(r*.40,-r*.26,-r*.53,-r*.39+wide,-r,-3);
  ctx.closePath();
  const fill=ctx.createLinearGradient(-r,0,r,0);
  fill.addColorStop(0,'#ff8b7000');fill.addColorStop(.29,'#ff937ca6');
  fill.addColorStop(.64,'#fff6e8');fill.addColorStop(.89,'#ffd0b2');fill.addColorStop(1,'#ffb78733');
  ctx.fillStyle=fill;ctx.fill();
  ctx.restore();
}

export function drawCounterKickUpper(ctx,p,age,scale,reduced=false){
  if(age<0||age>=COUNTER_KICK_UPPER)return false;
  const t=age/COUNTER_KICK_UPPER,phase=reduced?.50:t;
  const fade=.96*clamp((age+.015)*22)*clamp((1-t)*3.3);
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale);
  if(!reduced)ctx.globalCompositeOperation='lighter';
  // Two simultaneous crescents at different heights, as in the strike stage.
  for(const [i,level] of [38,23].entries()){
    const r=27+phase*16-i*4;
    ctx.save();ctx.translate(0,-level-phase*(5-i*2));
    ctx.globalAlpha=fade*(i?.66:.91);
    crescent(ctx,r,-.41+phase*.23+i*.30,6-i);
    ctx.restore();
  }
  if(!reduced){
    // Eight independently drawn sparks, with early, middle and late groups.
    for(let j=0;j<8;j++){
      const born=(j<2?0:j<5?2:4)/60, p=(age-born)/.24;
      if(p<0||p>=1)continue;
      const heading=Math.PI*(1.04+j*.11), d=13+p*(27+j*2),x=Math.cos(heading)*d,y=-24+Math.sin(heading)*d*.58;
      ctx.globalAlpha=(1-p)*.8;ctx.strokeStyle=j%3===0?'#ffae91':'#ffe1bd';ctx.lineWidth=1.1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(heading)*(7-p*4),y+Math.sin(heading)*(7-p*4));ctx.stroke();
    }
  }
  ctx.restore();return true;
}
