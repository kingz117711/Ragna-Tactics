// Original Ragna Tactics V3 Canvas FX, an accent layer over the V2 Blender
// assets. All clocks are presentation-only seconds since actual release.
const TAU=2*Math.PI;
const clamp=(n)=>Math.min(1,Math.max(0,n));
const lerp=(a,b,n)=>a+(b-a)*n;
const ready=(p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const stops=(k,...pairs)=>{for(const [t,c] of pairs)k.addColorStop(t,c);return k;};
const shell=(ctx,x,y,r,ry,start,stop,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.ellipse(x,y,r,ry,0,start,stop);ctx.stroke();};
const stroke=(ctx,points,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
const disk=(ctx,x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();};
const cue=(ctx,x,y,r,pal)=>{const g=stops(ctx.createRadialGradient(x,y,0,x,y,r),[0,pal[0]],[.42,pal[1]],[1,pal[2]]);disk(ctx,x,y,r,g);};
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const star=(ctx,x,y,r,color,points=4,turn=0,fill=true,short=.32)=>{
  ctx.beginPath();
  for(let i=0;i<2*points;i++){
    const a=turn+i*Math.PI/points,rad=r*(i%2?short:1);
    const xx=x+rad*Math.cos(a),yy=y+rad*Math.sin(a);
    if(!i)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);
  }
  ctx.closePath();
  if(fill){ctx.fillStyle=color;ctx.fill();}else{ctx.strokeStyle=color;ctx.lineWidth=1.1;ctx.stroke();}
};
const diamond=(ctx,x,y,r,color)=>star(ctx,x,y,r,color,2,Math.PI/2,true,.70);
const teardrop=(ctx,x,y,r,color,heading=0)=>{
  ctx.save();ctx.translate(x,y);ctx.rotate(heading);
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(r,0);
  ctx.bezierCurveTo(.35*r,r*.63,-.6*r,r*.36,-1.7*r,0);
  ctx.bezierCurveTo(-.6*r,-r*.36,.35*r,-r*.63,r,0);ctx.fill();ctx.restore();
};

export const STAR_SOUL_ACCENT_IDS=Object.freeze([
  'se_solar_stance','se_blaze_kick','se_stellar_stance','se_flash_kick','se_falling_stars',
  'sl_estun','sl_esma','sl_kaahi','sre_soul_collection','sre_espa','sre_eswhoo','sre_kaute',
]);
// Base impact timelines stay aligned by subtracting this visual-only lead
// when a genuine from/to pair is available, not by changing damage/AI casts.
export const STAR_SOUL_DELIVERY=Object.freeze({sl_estun:.205,sl_esma:.27,sre_espa:.225,sre_eswhoo:.245,sre_kaute:.285});
const IMPACT=Object.freeze({
  se_solar_stance:.53,se_blaze_kick:.40,se_stellar_stance:.56,se_flash_kick:.49,se_falling_stars:.61,
  sl_estun:.40,sl_esma:.38,sl_kaahi:.53,sre_soul_collection:.67,sre_espa:.38,sre_eswhoo:.49,sre_kaute:.55,
});
const PERSONAL=new Set(['se_solar_stance','se_stellar_stance','se_falling_stars','sl_kaahi','sre_soul_collection']);
const GHOST=['#b7fbffba','#5acfbe62','#204e5600'];
const STAR=['#fff6d1a1','#ff99524a','#ff833200'];
const SOUL=['#ffd2ffb0','#db65d45c','#862b8a00'];

function orbitPath(from,to,q,lane=0){
  const d=Math.hypot(to.x-from.x,to.y-from.y)||1;
  const dx=(to.x-from.x)/d,dy=(to.y-from.y)/d,e=Math.sin(Math.PI*q);
  return [lerp(from.x,to.x,q)-dy*lane*e,lerp(from.y,to.y,q)+dx*lane*e-18-e*7];
}
function ribbon(ctx,from,to,t,lane,palette,shape,tail=.30){
  const [x,y]=orbitPath(from,to,t,lane);
  const [px,py]=orbitPath(from,to,Math.max(0,t-.065),lane);
  ctx.lineCap='round';
  for(let n=2;n>=0;n--){
    const pts=[];
    for(let j=0;j<=8;j++)pts.push(orbitPath(from,to,Math.max(0,t-(j/8)*tail),lane));
    // A gradient based on the segment trail rather than an opaque line.
    const [tx,ty]=pts[pts.length-1];
    const g=stops(ctx.createLinearGradient(tx===x?tx-.01:tx,ty,x,y),[0,palette[n].slice(0,7)+'00'],[1,palette[n]]);
    stroke(ctx,pts,g,n===2?9:n===1?4.2:1.7);
  }
  if(shape==='knot'){
    const a=Math.atan2(y-py,x-px);
    shell(ctx,x,y,9.0,6.0,a,a+TAU,palette[1],1.45);
    shell(ctx,x,y,5.6,3.6,-a,-a+TAU,palette[0],1);
  }else if(shape==='hook'){
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(y-py,x-px));
    stroke(ctx,[[-10,4],[-5,4],[.7,-3],[8,0],[.3,2],[-4,1]],palette[0],1.65);ctx.restore();
  }else if(shape==='soul')teardrop(ctx,x,y,7.5,palette[0],Math.atan2(y-py,x-px));
  else diamond(ctx,x,y,shape==='bead'?4:3,palette[0]);
}
function drawDelivery(ctx,id,from,to,t,reduced){
  const cyan=['#dcffff','#66e9df','#356d9d'];
  const violet=['#ffe3fc','#f58adb','#8b397e'];
  const astral=['#f6ddff','#a987ff','#5b37b0'];
  // Explicitly neutral in reduced motion: the readable end cue stays anchored;
  // no traveling lights or flashes are animated across the screen.
  if(reduced){
    const tint=id==='sre_kaute'?SOUL:id==='sl_estun'||id==='sl_esma'?GHOST:SOUL;
    ctx.globalAlpha=.36*clamp((1-t)*2);
    cue(ctx,from.x,from.y-20,9,tint);
    return;
  }
  ctx.globalAlpha=.84*clamp(.34+t*7);
  if(id==='sl_estun')ribbon(ctx,from,to,t,8,cyan,'knot');
  else if(id==='sl_esma'){
    for(let i=0;i<3;i++){
      const q=(t-i*.13)/.74;
      if(q<0||q>1)continue;
      ribbon(ctx,from,to,q,(i-1)*17,i===1?astral:cyan,'shard',.27);
    }
  }else if(id==='sre_espa')ribbon(ctx,from,to,t,4,violet,'hook',.40);
  else if(id==='sre_eswhoo'){
    for(const side of [-1,1])ribbon(ctx,from,to,t,side*24,side<0?violet:astral,'soul',.28);
  }else{
    if(t<.44){
      const a=clamp(t/.44);
      ctx.globalAlpha=.64*(1-a*.48);
      shell(ctx,from.x,from.y-11-a*8,12-a*6,4+a*2,0,TAU,'#df7fbd',1.2);
      for(let j=0;j<3;j++)diamond(ctx,from.x+(j-1)*7*(1-a*.55),from.y-18-a*12,3,'#f6addc');
    }
    ctx.globalAlpha=.82;
    for(let j=0;j<3;j++){
      const q=(t-.11-j*.095)/(.89-j*.095);
      if(q>=0&&q<=1)ribbon(ctx,from,to,q,(j-1)*13,q<.53?violet:cyan,'bead',.18);
    }
  }
}

function drawSolar(ctx,p,t,a,reduced){
  const r=9+22*t,h=r*.33;
  ctx.globalAlpha=a*.75;
  shell(ctx,p.x,p.y-2,r,h,0,TAU,'#ffaf61',1.2);
  shell(ctx,p.x,p.y-2,r*.69,h*.69,0,TAU,'#ffd5a0',.8);
  for(let i=0;i<6;i++){
    const rad=i*TAU/6+.2;
    stroke(ctx,[[p.x+Math.cos(rad)*r*.92,p.y-2+Math.sin(rad)*h*.92],
                [p.x+Math.cos(rad)*(r+6),p.y-2+Math.sin(rad)*(h+3)]],'#ffe7bf',1.2);
  }
  if(!reduced)cue(ctx,p.x,p.y-10-t*5,13,STAR);
}
function drawStellar(ctx,p,t,a,reduced){
  const r=11+14*t;
  ctx.globalAlpha=a*.80;
  for(let j=0;j<4;j++){
    const h=j*TAU/4+t*.66+.34, xx=p.x+Math.cos(h)*r,yy=p.y-2+Math.sin(h)*r*.39;
    shell(ctx,p.x,p.y-2,r,r*.39,h-.30,h+.26,'#9c86eb',1.3);
    star(ctx,xx,yy,3.7+(j%2)*1.0,j%2?'#e7d5ff':'#aabfff',4,.2,false);
    if(!reduced&&j%2===0)disk(ctx,xx+(j?.8:-.8),yy-4,1.0,'#f3e2ff');
  }
}
function heel(ctx,p,t,a,reduced,heading,blaze){
  // One directional swipe at the victim, not a caster displacement.
  const flip=Math.cos(heading)<0?-1:1,skew=Math.sin(heading)*4;
  ctx.save();ctx.translate(p.x,p.y-6+skew);ctx.scale(flip,1);ctx.rotate(skew*.065+(reduced?0:t*.24));
  const r=12+t*(blaze?24:15);
  ctx.globalAlpha=a*.87;
  ctx.beginPath();ctx.moveTo(-r,-3);
  ctx.quadraticCurveTo(-.25*r,-r*.66,r,-.15*r);
  ctx.quadraticCurveTo(.25*r,-r*.31,-r,-3);
  ctx.closePath();ctx.fillStyle=blaze?'#ff914a':'#b39af4';ctx.fill();
  ctx.globalAlpha=a*.97;
  stroke(ctx,[[-r*.81,-3],[-r*.3,-r*.28],[r*.31,-r*.35],[r*.83,-r*.18]],blaze?'#fff0bc':'#e8edff',1.0);
  ctx.restore();
  if(!blaze){
    ctx.globalAlpha=a*.86;
    star(ctx,p.x,p.y-29-5*t,5.0,'#f4e3ff',4,.30,false);
  }else if(!reduced){
    ctx.globalAlpha=a*.68;
    for(let j=0;j<4;j++)sparkAt(ctx,p.x+flip*((j-1)*8+t*8),p.y-9-12*t+(j%2)*3,j,'#ffac63');
  }
}
function sparkAt(ctx,x,y,i,color){stroke(ctx,[[x,y],[x+(i%2?3:-2),y-4-(i%3)]],color,1);}
function drawFallingEnable(ctx,p,t,a,reduced){
  // Stars lift and settle near the caster. Nothing falls or hits a victim.
  ctx.globalAlpha=a*.62;
  for(let j=0;j<3;j++){
    const phase=j*TAU/3+t*.66,r=12+j*3;
    shell(ctx,p.x,p.y-5-j*3,r,r*.34,phase-.41,phase+.57,'#ae9ce8',1.2);
    const x=p.x+Math.cos(phase)*r,y=p.y-12+Math.sin(phase)*r*.32-(reduced?5:12*t);
    star(ctx,x,y,3.2,'#e1d8ff',4,phase*.13,true);
  }
}
function drawEstun(ctx,p,t,a){
  const y=p.y-25;
  ctx.globalAlpha=a*.93;cue(ctx,p.x,y,26+11*t,GHOST);
  shell(ctx,p.x,y,13+15*t,7+8*t,.15,TAU+.15,'#8df2e5',2.7);
  shell(ctx,p.x,y-3,10+9*t,7+6*t,-.47,4.24,'#7ed4fc',1.6);
  shell(ctx,p.x,y-5,12+10*t,6+5*t,-.9,2.2,4.9,'#bafff8',1.7);
  for(let i=0;i<4;i++){
    const q=i*TAU/4+.4,r=12+12*t;
    const x=p.x+Math.cos(q)*r,z=y+Math.sin(q)*r*.72;
    star(ctx,x,z,3.8,'#befffb',4,q,true,.26);
  }
  disk(ctx,p.x,y,2.8,'#e2ffff');
}
function drawEsma(ctx,p,t,a,reduced){
  for(let j=0;j<3;j++){
    const q=(t-j*.14)/(.56+j*.06);
    if(q<0||q>1)continue;
    const x=p.x+(j-1)*(5+q*7),y=p.y-18-j*3+Math.sin(q*Math.PI)*3;
    ctx.globalAlpha=a*(1-q*.78)*.9;
    cue(ctx,x,y,12+13*q,GHOST);
    teardrop(ctx,x,y,5.9+q*3.2,j===1?'#d4caff':'#a5f3ec',-.32+j*.36);
    shell(ctx,x,y,6+13*q,4+5*q,(j-1)*.41,.20,3.7,j===1?'#bea8f5':'#68d9cf',1.9);
    star(ctx,x+(j-1)*9,y-4,3+2*q,'#f4fffa',4,.33,true);
    if(!reduced)stroke(ctx,[[x-4,y+3],[x-7,y+4],[x-8,y+6]],'#5fb8d3',.85);
  }
}
function drawKaahi(ctx,p,t,a,reduced){
  const r=12+t*11;
  for(let j=0;j<2;j++){
    ctx.globalAlpha=a*(j?.59:.76);
    shell(ctx,p.x,p.y-11-j*7,r-j*3,(3.4+j)*1.05,.46+t*(j?-1.2:2.0),5.30+t*(j?-1.2:2.0),'#86dfb2',1.20);
  }
  ctx.globalAlpha=a*.74;
  star(ctx,p.x,p.y-25,3.4,'#d0efd9',4,.25,false);
  if(!reduced)cue(ctx,p.x,p.y-15,12,['#a5edc792','#32965942','#32965900']);
}
function drawCollection(ctx,p,t,a,reduced){
  for(let j=0;j<3;j++){
    const delay=j*.11,rise=clamp((t-delay)*2.7);
    if(t<delay)continue;
    const ph=j*TAU/3+.75+(reduced?0:t*.97),r=11+j*2;
    ctx.globalAlpha=a*.72;
    shell(ctx,p.x,p.y-5-j*2-5*rise,r,r*.35,ph-.37,ph+.60,'#c777bb',1.2);
    const x=p.x+Math.cos(ph)*r,y=p.y-10-j*2-10*rise+Math.sin(ph)*r*.30;
    teardrop(ctx,x,y,3.55,'#f6afd9',ph);
  }
}
function drawEspa(ctx,p,t,a,heading){
  const sign=Math.cos(heading)<0?-1:1,x=p.x,y=p.y-20;
  ctx.globalAlpha=a*.75;
  cue(ctx,x,y,22+12*t,SOUL);
  stroke(ctx,[[x-16*sign,y+11],[x-13*sign,y+1],[x-4*sign,y+6],[x+8*sign,y-11],[x+18*sign,y-14]],'#e381b9',3.2);
  stroke(ctx,[[x-11*sign,y+10],[x-2*sign,y-2],[x+2*sign,y+1],[x+14*sign,y-10]],'#f4b9e9',1.8);
  ctx.globalAlpha=a*.63;
  shell(ctx,x,y,6+t*14,3+t*2,.35,3.35,'#a55db9',1.35);
  ctx.globalAlpha=a*.93;
  diamond(ctx,x+3*sign,y-1,2.5,'#ffe1f2');
}
function drawEswhoo(ctx,p,t,a,reduced){
  const r=17+30*t, y=p.y-12-4*(1-t);
  ctx.globalAlpha=a*.83;cue(ctx,p.x,y,34+10*t,SOUL);
  for(let i=0;i<5;i++){
    const q=i*TAU/5+.41;
    star(ctx,p.x+Math.cos(q)*r*.68,y+Math.sin(q)*r*.68,4+4*t,'#f3b0ea',4,q,true,.28);
  }
  ctx.globalAlpha=a*.78;
  for(const sign of [-1,1]){
    const offset=sign*Math.PI*.5-.75+t*.55;
    shell(ctx,p.x,y,19-5*t,11-3*t,offset,offset+1.86,sign<0?'#ec8ed6':'#ce9af5',2.0);
  }
  ctx.globalAlpha=a*.60;
  shell(ctx,p.x,p.y-2,r,r*.38,-.27,TAU-.27,'#b86abe',1.35);
  for(let j=0;j<5;j++){
    const q=j*TAU/5+t*.28;
    const xx=p.x+Math.cos(q)*r*.87,yy=p.y+Math.sin(q)*r*.32-2;
    if(!reduced)stroke(ctx,[[xx,yy],[xx+Math.cos(q)*3,yy-4]],'#eaaee8',1.0);
  }
}
function drawKaute(ctx,p,t,a,reduced){
  ctx.globalAlpha=a*.82;
  cue(ctx,p.x,p.y-18,21+8*t,GHOST);
  shell(ctx,p.x,p.y-3,10+15*t,4+6*t,0,TAU,'#92c8f9',1.17);
  for(let j=0;j<3;j++){
    const h=8+j*3,x=p.x+(j-1)*6,y=p.y-9-j*4-(reduced?6:t*16);
    ctx.globalAlpha=a*(j===1?.92:.67);
    stroke(ctx,[[x,y],[x,y-h]],j===1?'#b6f3ff':'#7da9e6',j===1?1.7:1.2);
    diamond(ctx,x,y-h-1,1.6,'#d8fdff');
  }
}

export function starSoulDeliverySeconds(id,{from,to,point}={}){
  const dest=ready(to)?to:point;
  return Object.hasOwn(STAR_SOUL_DELIVERY,id)&&ready(from)&&ready(dest)&&Math.hypot(dest.x-from.x,dest.y-from.y)>8
    ?STAR_SOUL_DELIVERY[id]:0;
}

export function drawStarSoulAccent(ctx,id,{point,from,to,age,reduced=false}={}){
  if(!Object.hasOwn(IMPACT,id)||!Number.isFinite(age))return null;
  const dest=ready(to)?to:point,src=ready(from)?from:point;
  const p=PERSONAL.has(id)?src:dest;
  if(!ready(p))return null;
  const elapsed=starSoulDeliverySeconds(id,{from,to,point});
  if(age<0&&(reduced||elapsed<=0||age < -elapsed))return null;
  const stage=age<0?'delivery':'impact';
  const n=age;
  if(stage==='impact'&&n>=IMPACT[id])return null;
  ctx.save();
  try{
    ctx.lineCap='round';ctx.lineJoin='round';
    if(stage==='delivery')drawDelivery(ctx,id,from,dest,clamp(1+age/elapsed),reduced);
    else{
      // Scale around the actual target or caster, not around the canvas. This
      // keeps the enlarged hit pinned on the same sprite/ground position.
      const personal=PERSONAL.has(id)||id==='sre_kaute',pivotY=p.y-(personal?12:18);
      const scale=reduced?1.24:personal?1.47:1.61;
      ctx.translate(p.x,pivotY);ctx.scale(scale,scale);ctx.translate(-p.x,-pivotY);
      const u=clamp(n/IMPACT[id]),phase=reduced?.42:u;
      const a=clamp(.33+n*12)*clamp((1-u)*2.35)*(reduced?.72:.9);
      const heading=ready(from)&&ready(dest)?angle(from,dest):0;
      switch(id){
        case 'se_solar_stance':drawSolar(ctx,p,phase,a,reduced);break;
        case 'se_stellar_stance':drawStellar(ctx,p,phase,a,reduced);break;
        case 'se_blaze_kick':heel(ctx,p,phase,a,reduced,heading,true);break;
        case 'se_flash_kick':heel(ctx,p,phase,a,reduced,heading,false);break;
        case 'se_falling_stars':drawFallingEnable(ctx,p,phase,a,reduced);break;
        case 'sl_estun':drawEstun(ctx,p,phase,a);break;
        case 'sl_esma':drawEsma(ctx,p,phase,a,reduced);break;
        case 'sl_kaahi':drawKaahi(ctx,p,phase,a,reduced);break;
        case 'sre_soul_collection':drawCollection(ctx,p,phase,a,reduced);break;
        case 'sre_espa':drawEspa(ctx,p,phase,a,heading);break;
        case 'sre_eswhoo':drawEswhoo(ctx,p,phase,a,reduced);break;
        case 'sre_kaute':drawKaute(ctx,p,phase,a,reduced);break;
      }
    }
  }finally{ctx.restore();}
  return stage;
}
