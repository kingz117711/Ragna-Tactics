// The origin is the contact, 23 local pixels above the ground. The field
// paints the back of each cloud beneath the units before invoking this pass.
import {glow,cut,spark,spray} from './assassin-light.js';

const {cos,sin,PI}=Math;
const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-unit(x))**3;
const gold=['#24112e','#a44931','#ffa943','#fff2ac'];
const white='#fffaff';

function shape(c,paint,...p){
  c.fillStyle=paint;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fill();
}
function ramp(c,top,bottom,a,b,d){
  const g=c.createLinearGradient(0,top,0,bottom);
  g.addColorStop(0,a);g.addColorStop(.52,b);g.addColorStop(1,d);return g;
}
function ring(c,x,y,r,h,ink,weight=1,start=0,end=2*PI){
  c.beginPath();c.ellipse(x,y,r,h,0,start,end);
  c.strokeStyle=ink;c.lineWidth=weight;c.stroke();
}
function mirror(c,paint){
  for(const side of [-1,1]){
    c.save();c.scale(side,1);paint(side);c.restore();
  }
}

// Four hooked talons strike in succession. A jagged dark channel remains
// between incandescent edges, then crumbles from the shoulders to the tip.
function claw(c,t,ink,small){
  c.rotate(.55);
  const fade=unit((t-.59)*2.5);
  glow(c,0,0,92,103,ink[0],.8);
  for(let i=0;i<4;i++){
    const u=unit((t-i*.043)*4.8);
    if(!u)continue;
    const p=ease(u),x=(i-1.5)*23;
    const len=i===1?108:i===2?99:i===0?84:70;
    const tip=-(len*.93)+len*1.87*p;
    c.save();c.translate(x,0);c.rotate((i-1.5)*.087);
    c.beginPath();c.rect(-52,-len+fade*len*1.8,104,Math.max(.1,tip+len-fade*len*1.8));c.clip();
    const curve=(width,color)=>{
      c.beginPath();c.moveTo(-24,-len);
      c.bezierCurveTo(10+width,-len*.66,width,-14,12+width,8);
      c.lineTo(7+width,15);c.quadraticCurveTo(19+width,len*.42,-14,len);
      c.bezierCurveTo(4-width,len*.36,-8-width,12,-width,-9);
      c.quadraticCurveTo(-3-width,-len*.68,-24,-len);
      c.fillStyle=color;c.fill();
    };
    curve(15,ink[2]+'2b');curve(11,ink[1]+'70');curve(7,ink[2]);curve(4.5,ink[3]);curve(2.2,'#260521');
    c.restore();
    spark(c,x+8,tip,22*(1-u)+5*(1-fade),.32,ink);
  }
  if(!small)spray(c,unit((t-.07)*1.36),ink,false);
  spark(c,0,3,43*unit(1-Math.abs(t-.21)*6),-.48,ink);
}

// Keep self-buff emblems near the chest. Draw them back into the actor
// after the opening flash to make room for the next attack.
function seal(c,t,scale){
  const focus=ease((t-.44)*1.85);
  const size=scale*(1-.51*focus);
  c.scale(size,size);
  c.globalAlpha*=.88-.39*focus;
}

// A split crest closes around a bright centre, then the gold vanes unfold.
function parry(c,t,ink,small){
  const lock=ease(t*5),open=ease((t-.1)*3.1);
  c.translate(0,2-9*t);
  seal(c,t,.71);
  glow(c,0,0,104,75,ink[0],.94);
  const alloy=ramp(c,-44,42,white,gold[2],gold[3]);
  const enamel=ramp(c,-41,34,ink[2],ink[0],ink[1]);
  c.save();c.scale(1, .91);c.rotate(.38*(1-open));
  for(let j=0;j<4;j++){
    c.rotate(PI*.5);
    ring(c,0,0,56,56,ink[2]+'98',2,.13,1.44);
    shape(c,gold[3],-3,-56,0,-63,3,-56,0,-52);
  }
  c.restore();
  mirror(c,()=>{
    c.translate(43*(1-lock),0);
    for(let j=0;j<(small?2:3);j++){
      const x=36+(67-j*14)*open,y=-49+j*21;
      shape(c,ink[0],19,-12+j*8,x+4,y-4,x-17,y+21,19,11+j*8);
      shape(c,alloy,19,-12+j*8,x,y,x-18,y+18,21,8+j*8);
      shape(c,enamel,20,-7+j*8,x-12,y+8,x-21,y+16,22,5+j*8);
      spark(c,x,y,9*open,.1,gold);
    }
    shape(c,alloy,0,-48,14,-26,37,-34,28,9,0,48);
    shape(c,enamel,0,-40,13,-21,32,-28,23,8,0,40);
    shape(c,alloy,0,16,24,-10,19,7,0,31);
    shape(c,ink[3],0,-18,13,-8,0,9);
    shape(c,ink[1],0,-13,8,-8,0,4);
  });
  spark(c,0,-7,6+34*unit(1-Math.abs(t-.2)*7),.05,gold);
  if(!small&&t>.18)spray(c,unit((t-.18)*2),gold,false);
}

function skull(c,t,ink){
  const rise=ease(t*3.7);
  c.translate(0,6-10*rise-6*t);
  seal(c,t,.74);
  const s=.38+.62*rise+.08*sin(PI*t);
  c.scale(s,s);
  glow(c,0,0,76,71,ink[0],.95);
  glow(c,0,0,63,57,ink[2],.64);
  const bone=ramp(c,-35,31,white,'#ff7c99','#af0146');
  mirror(c,()=>{
    shape(c,ink[1],13,-19,38,-36,48,-55,45,-22,22,4);
    shape(c,ink[3],19,-14,39,-30,48,-55,43,-24,25,-4);
    shape(c,ink[0],0,-35,20,-29,33,-14,29,12,18,18,9,44,0,26);
    shape(c,bone,0,-32,17,-27,30,-13,26,10,17,14,10,38,8,13,0,8);
    shape(c,ink[0],3,-2,25,-14,20,2,9,6);
    shape(c,ink[0],0,3,5,10,0,9);
    shape(c,bone,1,12,6,14,4,23,1,20);
    shape(c,ink[2],12,-21,6,-27,8,-18,4,-13);
    spark(c,14,-3,7+3*sin(t*9),-.26,ink);
    for(let j=0;j<4;j++){
      const x=35+sin(j*13+4*t)*13,y=24-(76*t+16*j)%77;
      shape(c,ink[2],x-3,y,x+3,y-14,x+2,y+5);
    }
  });
  spark(c,0,-18,19*unit(1-t*2),.8,ink);
}

// Venom travels upward on the buff and falls away from the explosion.
function drop(c,x,y,r,ink){
  glow(c,x,y,2.5*r,2.6*r,ink[2],.52);
  c.beginPath();c.moveTo(x,y-r*1.92);
  c.bezierCurveTo(x+r*.38,y-r*.6,x+r*1.38,y-r*.26,x+r*.68,y+r*.57);
  c.bezierCurveTo(x-r*.6,y+r*2,x-r*1.74,y,x,y-r*1.92);
  c.fillStyle=ramp(c,y-2*r,y+r,ink[3],ink[2],ink[1]);c.fill();
  glow(c,x-r*.23,y-r*.1,r*.38,r*.5,white,1);
}
function cobra(c,t,ink){
  const flare=ease(t*4);
  c.translate(0,7-10*flare);
  seal(c,t,.8);
  glow(c,0,0,70,72,ink[0],.92);
  const skin=ramp(c,-45,36,ink[3],ink[2],ink[1]);
  mirror(c,()=>{
    c.scale(.32+.68*flare,1);
    shape(c,skin,0,-40,19,-37,44,-14,40,11,14,37,26,5,0,-4);
    shape(c,ink[0],2,-36,17,-33,40,-13,37,9,23,25,29,4,6,-7);
    for(let i=0;i<3;i++)shape(c,ink[2],19,-15+i*7,39,-8+i*7,25,-8+i*7);
    shape(c,skin,0,-31,25,-20,15,4,0,12);
    shape(c,ink[0],3,-9,21,-17,13,-5,6,-4);
    spark(c,13,-10,5,.14,ink);
    shape(c,white,9,4,17,1,10,27);
  });
  const y=18+10*sin(16*t);
  shape(c,ink[2],-1,10,2,10,1,y,6,y+8,0,y+4,-6,y+8,-1,y);
  drop(c,10,27+60*t*t,3,ink);
}

function fumes(c,t,ink,small,kind){
  const splash=kind==='toxin',infuse=kind==='infuse';
  const n=small?7:splash?22:14;
  for(let i=0;i<n;i++){
    const a=i*2.4;
    if(splash){
      const u=unit((t-i%4*.027)*1.16);
      const d=(65+79*sin(5*i)**2)*ease(u);
      const x=d*cos(a),y=16+.37*d*sin(a)-(26+i%5*17)*4*u*(1-u);
      c.save();c.translate(x,y);c.rotate(Math.atan2(x,45-97*u));
      drop(c,0,0,1.4+(1-u)*(2+i%5),ink);c.restore();
      if(u>.8)ring(c,x,y,5+28*(u-.8),3,ink[3],1);
    }else if(infuse){
      const u=unit((t-(i%5)*.05)*1.27);
      const r=69*(1-u);
      drop(c,r*cos(a+t*2),15+.4*r*sin(a+t*2)-u*18,2+3*sin(PI*u),ink);
    }else{
      const u=(t*.87+i*.37)%1,r=54+48*sin(i*6.8)**2;
      const x=r*cos(a)+6*sin(a+u*9),y=13+r*.38*sin(a)-52*u;
      const w=1+sin(PI*u)*(3+i%7);
      glow(c,x,y,w*2,w*2,ink[2],.55);
      ring(c,x,y,w,w,ink[2],1.4);ring(c,x,y,w*.73,w*.73,ink[3],1.3,3.63,4.71);
      if(u>.8)spark(c,x,y,6,.4,ink);
    }
  }
  if(infuse){
    seal(c,t,.86);
    drop(c,0,-3,5+13*ease(t*2),ink);
    spark(c,-5,-11,14*unit(1-Math.abs(t-.57)*4),.22,ink);
  }
  if(splash)spark(c,0,-2,62*unit(1-t*2.3),.23,ink);
  if(!infuse){
    const r=17+93*ease(t*2);
    ring(c,0,18,r,.41*r,ink[2]+'a3',2);
    ring(c,0,18,r*.96,.39*r,ink[3]+'a5',1);
  }
}

function tooth(c,x,y,h,w,tilt,ink){
  c.save();c.translate(x,y);c.rotate(tilt);
  const edge=ramp(c,-h,0,white,ink[2],ink[0]+'20');
  for(const [size,color] of [[1.46,ink[2]+'33'],[1,edge],[.56,ramp(c,-h,0,ink[1],ink[0],ink[0]+'33')]]){
    c.fillStyle=color;c.beginPath();c.moveTo(-w*size,0);
    c.quadraticCurveTo(-w*size,-h*.78,w*1.23,-h);
    c.quadraticCurveTo(w*.11,-h*.55,w*size,-1);c.fill();
  }
  spark(c,w*1.23,-h,5,.4,ink);c.restore();
}
function fangs(c,t,ink,small,bite){
  if(bite){
    const gap=36*(1-ease(t*3));
    mirror(c,()=>{
      tooth(c,19,-40-gap,-48*ease(t*4),8,.33,ink);
      drop(c,12,6+t*t*38,4,ink);
    });
    spark(c,0,0,25*unit(1-Math.abs(t-.32)*4),.3,ink);
    return;
  }
  for(let i=0;i<(small?3:5);i++){
    const u=unit((t-i*.054)*1.34);
    if(!u)continue;
    const x=i*(small?35:26),h=(81-8*i-12*(i%2))*ease(u*5)*ease((1-u)*2.2);
    for(const sign of i?[-1,1]:[1]){
      const y=27-i*4;
      glow(c,x*sign,y,35,12,ink[0],.92);
      tooth(c,x*sign,y,h,10,sign*i*.072,ink);
      spark(c,x*sign,y,18*unit(1-3*u),-.3,ink);
    }
  }
}

// One front, sampled along its length. The hard rim, dark interior and
// torn inner edge share the exact same tips and move as a single object.
function soulWave(c,t,ink,aim,distance,small){
  const travel=unit(t/.72),land=unit((t-.72)/.28);
  const offset=(travel-1)*distance;
  c.translate(offset*cos(aim),offset*sin(aim));
  c.rotate(aim);
  const h=31+45*ease(travel)+10*land;
  const bow=h*(.53-.18*land);
  const width=(.68+.32*ease(travel*3))*(1-.88*land);
  c.globalAlpha*=unit(t*18)*(1-land);
  const x=u=>-bow*u*u*(1-.17*u);
  const w=u=>width*(1-u*u)*(1+.23*u);
  const n=small?24:52;
  const rim=ramp(c,-h,h,'#73efff','#fffaff','#ff70f4');
  const core=ramp(c,-h,h,'#6534ed','#110422','#aa1289');
  const notch=u=>Math.max(0,sin(22*u+t*8)+.34*sin(47*u-t*12))**5;
  function ribbon(front,back,paint,ragged=0){
    c.beginPath();c.moveTo(x(-1),-h);
    for(let i=1;i<=n;i++){
      const u=2*i/n-1;
      c.lineTo(x(u)-front*w(u),u*h);
    }
    for(let i=n-1;i>=0;i--){
      const u=2*i/n-1;
      c.lineTo(x(u)-(back+(ragged?ragged*notch(u):0))*w(u),u*h);
    }
    c.fillStyle=paint;c.fill();
  }
  ribbon(-5,19,'#6727ff43',1.2);
  ribbon(-1.7,14,'#c137ff',1.2);
  ribbon(-.5,12.5,core,1.2);
  ribbon(0,5.4,'#835bff');
  ribbon(0,3.3,rim);
  ribbon(0,1.6,white);
  // Thin streaks run lengthwise inside the dark part of the wave.
  if(!small)for(let i=0;i<8;i++){
    const u=(i*.23+t*.91)%1.76-.88;
    const v=u+.11,d=6+i%5;
    shape(c,i%2?'#ffa5ff':'#b994ff',x(u)-w(u)*d,u*h,
      x(v)-w(v)*(d+.75),v*h,x(v)-w(v)*(d-1),v*h);
  }
  c.save();c.globalCompositeOperation='lighter';
  for(let i=-4;i<=4;i++){
    const u=i*.2;
    glow(c,x(u)-2,u*h,10,19,ink[2],.23*w(u));
  }
  for(const side of [-1,1]){
    const u=side*(.12+.83*travel);
    spark(c,x(u)-2,u*h,4+6*sin(PI*travel),side*.52,ink);
  }
  c.restore();
  if(land>0)spark(c,0,0,30*sin(PI*land),-.17,ink);
}

function flock(c,t,ink,small,blink){
  for(let i=0;i<(small?5:11);i++){
    const a=i*2.4,p=unit((t-i*.023)*1.32);
    const d=ease(p)*(blink?93:77+37*sin(i)**2);
    const x=d*cos(a),y=.55*d*sin(a)-p*p*79;
    const wing=sin(p*18+i)*10;
    c.save();c.translate(x,y);c.rotate(.42*cos(a));
    const s=(.45+(i%3)*.24)*unit(p*9)*unit((1-p)*5);
    c.scale(s,s);glow(c,0,0,30,17,ink[2],.62);
    mirror(c,()=>{
      c.beginPath();c.moveTo(0,-3);
      c.quadraticCurveTo(7,-9+wing,22,-11+wing);
      c.quadraticCurveTo(16,-4+wing,16,3+wing*.4);
      c.quadraticCurveTo(10,-1,8,7);
      c.quadraticCurveTo(5,3,0,10);
      c.fillStyle=ink[0];c.fill();
      shape(c,ink[2],3,-4,22,-11+wing,10,-4+wing*.5);
      shape(c,ink[0],0,3,4,-8,4,3);
    });
    c.restore();
  }
  if(blink){
    const u=unit((t-.15)*1.8);
    cut(c,0,0,-1.19,126,0,15*sin(PI*u),ink,sin(PI*u));
    spark(c,0,0,32*sin(PI*u),.3,ink);
  }
}

function eye(c,t,ink){
  const open=unit(sin(PI*t)*1.45);
  c.translate(0,11-12*ease(t*3));
  seal(c,t,.82);
  glow(c,0,0,97,47,ink[0],.94);
  c.scale(1,open);
  for(const [w,h,col] of [[84,53,ink[2]],[75,48,ink[3]],[68,42,ink[0]]]){
    c.beginPath();c.moveTo(-w,0);c.quadraticCurveTo(0,-h,w,0);
    c.quadraticCurveTo(0,h,-w,0);c.fillStyle=col;c.fill();
  }
  c.translate(sin(PI*2*t)*16,0);
  glow(c,0,0,28,28,ink[2],1);
  ring(c,0,0,17,17,ink[3],2);
  shape(c,white,0,-18,8,0,0,18,-8,0);
  shape(c,ink[0],0,-14,4,0,0,14,-4,0);
  spark(c,-9,-9,6,0,ink);
}

function sink(c,t,ink,small){
  c.translate(0,23);
  const r=13+54*sin(PI*t);
  c.fillStyle=ink[0]+'d0';c.beginPath();c.ellipse(0,0,r,r*.36,0,0,2*PI);c.fill();
  ring(c,0,0,r,r*.36,ink[2],2);
  for(let i=0;i<(small?4:9);i++){
    const a=i*2.4+5*t,x=cos(a)*r*.84,y=sin(a)*r*.29;
    const h=(1-t)*(46+47*sin(i)**2);
    c.fillStyle=ramp(c,y-h,y,ink[2]+'00',ink[1]+'9c',ink[0]);
    c.beginPath();c.moveTo(x-14,y);c.quadraticCurveTo(x-21,y-h*.46,x+13,y-h);
    c.quadraticCurveTo(x+3,y-h*.4,x+9,y);c.fill();
  }
}

function ripper(c,t,ink,aim,distance,small){
  const d=distance*(ease(t*2.6)-1);
  c.translate(d*cos(aim),d*sin(aim));
  c.rotate(11*t);
  const size=.38+.71*ease(t*2.8);
  c.scale(size,size);
  glow(c,0,0,115,115,ink[0],.64);
  for(let i=0;i<3;i++){
    c.rotate(2*PI/3);
    // All three crescents share a hub. Each ribbon tapers at both ends.
    for(const [w,color] of [[31,ink[1]+'4a'],[20,ink[0]+'cf'],[14,ink[2]],[7,ink[3]],[3,white]]){
      c.fillStyle=color;c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(43,-5-w,85-w,-37,70,-92);
      c.bezierCurveTo(85+w,-37,43,-5+w,0,0);c.fill();
    }
    ring(c,0,0,114,114,ink[2]+'a3',1.7,-2.54,-.92);
    if(!small)ring(c,0,0,107,107,ink[3],1.1,-1.73,-.93);
    spark(c,70,-92,12,0,ink);
  }
  spark(c,0,0,24,.4,ink);
  if(t>.45)spray(c,(t-.45)/.55,ink,small);
}

export function paintSignature(c,kind,t,ink,aim,distance,small){
  switch(kind){
    case 'claw':return claw(c,t,ink,small);
    case 'parry':return parry(c,t,ink,small);
    case 'skull':return skull(c,t,ink);
    case 'cobra':return cobra(c,t,ink);
    case 'infuse':case 'mist':case 'toxin':return fumes(c,t,ink,small,kind);
    case 'fangs':case 'bite':return fangs(c,t,ink,small,kind==='bite');
    case 'wave':return soulWave(c,t,ink,aim,distance,small);
    case 'flock':case 'blink':return flock(c,t,ink,small,kind==='blink');
    case 'phantom':return eye(c,t,ink);
    case 'sink':return sink(c,t,ink,small);
    case 'ripper':return ripper(c,t,ink,aim,distance,small);
    default:throw Error('Unknown Assassin animation '+kind);
  }
}
