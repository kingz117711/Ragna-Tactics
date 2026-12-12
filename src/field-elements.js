import {glow,cut,arc,spark,spray,PI,tau,sin,cos,ease,unit,poly,ring,line,ramp,ribbon,tones} from './field-ink.js';

function flame(c,x,y,h,w,t,p){
  const drift=sin(t*12+x)*w*1.45;
  c.save();c.translate(x,y);
  glow(c,0,-h*.33,w*2,h*.77,p[1],.74);
  for(const [k,color] of [[1,ramp(c,-h,0,p[1]+'15',p[1],p[2])],[.7,p[2]],[.4,p[3]]]){
    c.beginPath();c.moveTo(-w*k,0);
    c.bezierCurveTo(-w*k*1.5,-h*.27*k,drift+w*k,-h*.55*k,drift*.9,-h*k);
    c.quadraticCurveTo(drift+w*k*1.1,-h*.63*k,w*.6*k,-h*.32*k);
    c.lineTo(w*1.3*k,-h*.54*k);
    c.quadraticCurveTo(w*.9*k,-h*.23*k,w*k*.8,0);
    c.quadraticCurveTo(0,w*k,-w*k,0);
    c.fillStyle=color;c.fill();
  }
  c.restore();
}

function lightning(c,x,y,tx,ty,t,p){
  const pts=[x,y];
  const phase=Math.floor(t*15);
  for(let j=1;j<11;j++){
    const u=j/11,b=sin(j*17+phase*7+x)*sin(PI*u);
    pts.push(x+(tx-x)*u+19*b,y+(ty-y)*u+11*b);
  }
  pts.push(tx,ty);
  for(const [w,ink] of [[15,p[1]+'53'],[6,p[2]],[2.4,p[3]]])line(c,ink,w,...pts);
  for(const i of [6,14]){
    const a=pts[i],b=pts[i+1],s=i===6?1:-1;
    line(c,p[3],1,a,b,a+20*s,b+10,a+17*s,b+19,a+33*s,b+31);
  }
}

function orb(c,x,y,r,p){
  glow(c,x,y,r*2.6,r*2.6,p[2],.83);
  const g=c.createRadialGradient(x-r*.22,y-r*.28,0,x,y,r);
  g.addColorStop(0,'#fff');g.addColorStop(.34,p[3]);g.addColorStop(.83,p[1]);g.addColorStop(1,p[2]);
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=g;c.fill();
  ring(c,x,y,r,r,p[3],1.5,3.2,5.6);
}

export function elements(c,f){
  const {form,t,ink,aim,distance:d,small,count:n,id}=f;
  const k=ease(t*2.7),fade=1-t;
  switch(form){
    case 'breath':{
      c.rotate(aim);
      const length=Math.max(66,d);
      // A continuous jet with a jagged hot centre. The waves of heat advance
      // along the source-to-target axis, even on a very short cast.
      c.save();c.translate(-length,0);
      glow(c,length*.65,0,length,58,ink[1],.96);
      for(const [size,col] of [[1,ink[1]+'ab'],[.74,ink[2]],[.38,ink[3]]]){
        c.beginPath();c.moveTo(0,0);
        for(let i=0;i<=52;i++){
          const u=1-Math.abs(26-i)/26;
          const side=i<26?-1:1;
          const wave=sin(20*u-t*27+side)*.23+sin(41*u-t*30)*.11;
          const r=(5+31*u)*size*(1+wave);
          c.lineTo(u*(length+20),r*side*(1-u**16)+4*sin(u*8-t*13));
        }
        c.fillStyle=col;c.fill();
      }
      for(let i=0;i<(small?4:9);i++){
        const u=(t*1.9+i*.136)%1;
        const x=length*u,y=sin(i*13+u*3)*u*27;
        c.save();c.translate(x,y);c.rotate(1.2+.56*sin(i*4));
        flame(c,0,0,15+u*48,6+7*u,t+i,ink);c.restore();
      }
      if(id==='dragon_breath'){
        c.translate(5,0);c.scale(.68,.68);
        const skin=ramp(c,-41,21,ink[3],ink[2],ink[1]);
        poly(c,ink[0],-40,-48,0,-26,-6,-36,19,-15,43,-8,37,4,15,-1,-2,8,27,13,21,23,-15,19,-38,29,-29,4,-45,3,-25,-10);
        poly(c,skin,-36,-44,6,-18,0,-28,18,-12,40,-7,36,0,9,-6,-21,8,-14,-10);
        poly(c,ink[2],-25,9,0,14,23,14,19,20,-12,16,-31,23);
        poly(c,ink[3],13,-4,21,-3,16,6,25,-2,34,0,28,7,13,-2);
        poly(c,ink[0],-12,-20,13,-9,2,-8);
        spark(c,1,-12,8,0,ink);
      }
      c.restore();
      if(!small)spray(c,t,ink,false);
      spark(c,0,0,32*sin(PI*t),.18,ink);break;
    }
    case 'eruption':case 'wall':case 'nova':case 'rage':{
      const row=form==='wall',rage=form==='rage';
      const count=small?4:form==='eruption'?n:rage?5:8;
      for(let i=0;i<count;i++){
        const a=i*tau/count+1.3*t;
        const x=row?(i/(count-1)-.5)*173:cos(a)*(rage?37:88)*k;
        const y=row?18:19+sin(a)*(rage?12:30)*k;
        const h=(30+50*sin(i*2.2)**2)*k*(1-t*t);
        if(rage||form==='eruption'||row)flame(c,x,y,h,11+5*sin(i),t,ink);
        else cut(c,x,y,a,h*.86,9,11*fade,ink,fade);
      }
      if(!rage&&!row){
        spray(c,t,ink,small);
        for(let i=0;i<6;i++){
          const a=i*2.4+2*t;
          const x=cos(a)*81*k,y=19+sin(a)*29*k;
          ribbon(c,x,y,x+25,y-24,x+3,y-64*fade,7,ink);
        }
      }
      if(!rage&&!row)arc(c,98*k,6*t,5.1,.09,11,ink,fade);
      spark(c,0,0,42*fade**2,.18,ink);break;
    }
    case 'meteor':{
      for(let i=0;i<n;i++){
        const u=unit((t-i*.095)*(n===1?1.06:1.62));
        if(!u||u>=1)continue;
        const x=n===1?0:sin(i*4)*68,y=n===1?0:cos(i*4)*29;
        const fall=1-unit(u/.35),r=(n===1?24:14)*unit((1-u)*2.6);
        c.save();c.translate(x+fall*72,y-fall*118);c.rotate(.46);
        if(fall>0){
          flame(c,0,0,110,r,t,ink);
          orb(c,0,0,r,ink);
          poly(c,ink[0],-r*.85,0,-r*.4,-r*.9,r*.3,-r*.8,r*.9,.1*r,r*.25,r*.65,-r*.45,r*.72);
          line(c,ink[2],1.8,-r*.5,-r*.7,0,0,-r*.4,r*.37);
        }else{
          const v=(u-.35)/.65;
          if(n===1)for(let j=0;j<7;j++){
            const a=j*2.4;
            flame(c,cos(a)*65*ease(v*3),sin(a)*24*ease(v*3),49*(1-v),10,t,ink);
          }
          spark(c,0,0,36*(1-v),.36,ink);spray(c,v,ink,small||n>1);
          ring(c,0,0,77*ease(v),32*ease(v),ink[3],4*(1-v)+.1);
        }
        c.restore();
      }
      break;
    }
    case 'chain':case 'thunder':{
      for(let i=0;i<(small?1:n);i++){
        const u=unit((t-i*.096)*1.62);
        if(!u||u===1)continue;
        const x=i?sin(i*4)*69:0;
        c.save();c.globalAlpha*=1-u*u;
        if(form==='chain')lightning(c,-d*cos(aim),-d*sin(aim),x,i?cos(i)*40:0,u,ink);
        else lightning(c,x-28,-153,x,13,u,ink);
        spark(c,x,10,30*(1-u),.15,ink);
        c.restore();
      }
      break;
    }
    case 'frost':case 'snow':case 'blizzard':{
      if(form!=='snow')for(let i=0;i<(small?2:4);i++){
        c.save();c.translate(0,-19*i+20);
        arc(c,(77+12*i)*k,t*12+i*2,4,.12*sin(i),7,ink,fade);c.restore();
      }
      for(let j=0;j<(small?4:9);j++){
        const a=j*2.4+t*1.8,r=(29+61*sin(j)**2)*k;
        c.save();c.translate(r*cos(a),r*.57*sin(a)-45*t);c.rotate(a);
        const size=(5+j%4*3)*sin(PI*t);
        for(let i=0;i<6;i++){
          c.rotate(PI/3);
          line(c,ink[3],1.6,0,0,size,0);
          line(c,ink[2],1.4,size*.8,-size*.25,size*.55,0,size*.8,size*.25);
        }
        c.restore();
      }
      spark(c,0,2,29*fade,.14,ink);break;
    }
    case 'quake':{
      for(let i=0;i<(small?5:11);i++){
        const a=i*2.4,r=(35+62*sin(i*4)**2)*k;
        const x=r*cos(a),y=21+.42*r*sin(a);
        line(c,ink[0],4,0,20,x*.6+8,y*.54+6,x,y);
        line(c,ink[2],1.6,0,20,x*.6+8,y*.54+6,x,y);
        const h=(36+i%4*13)*sin(PI*unit((t-i*.021)*1.24));
        c.save();c.translate(x,y-h);c.rotate(a+t*4);
        poly(c,ink[0],-9,3,-6,-8,5,-9,12,1,5,9,-4,10);
        poly(c,ink[1],-9,3,-6,-8,5,-9,12,1,1,-3);
        poly(c,ink[3],-9,3,-6,-8,5,-9,-3,-5);
        c.restore();
      }
      spray(c,t,ink,small);break;
    }
    case 'void':case 'pulse':case 'gate':case 'vortex':{
      const gate=form==='gate',vortex=form==='vortex';
      if(gate)c.scale(.66,1.84);
      if(form!=='pulse')glow(c,0,0,96,72,ink[0],1);
      const radius=form==='pulse'?114*k:gate?73*k:96*(1-ease(t*.98)) + 18;
      const count=vortex?4:3;
      for(let i=0;i<count;i++){
        const a=i*tau/count+t*7;
        const p=vortex?[tones.fire,tones.ice,tones.storm,tones.earth][i]:ink;
        const r=radius*(1-.135*i*(vortex?0:1));
        arc(c,r,a,vortex?1.55:3,0,11,p,1-t*t);
        if(vortex)orb(c,r*cos(a),.48*r*sin(a),11,p);
      }
      spark(c,0,0,form==='pulse'?35*fade:46*t*t,.16,ink);break;
    }
    case 'souls':case 'orb':case 'orbit':case 'link':{
      const orbit=form==='orbit',link=form==='link';
      for(let i=0;i<(link?2:n);i++){
        const a=t*6+i*tau/n;
        const v=unit((t-i*.055)*1.6);
        if(!orbit&&(!v||v===1))continue;
        const u=link&&i?1-v:v;
        const x=orbit?cos(a)*53*k:(u-1)*d*cos(aim)+14*sin(PI*u)*sin(i*4);
        const y=orbit?sin(a)*23*k-37: (u-1)*d*sin(aim)-sin(PI*u)*(32+22*cos(i*7));
        if(!orbit)ribbon(c,-cos(aim)*d,-sin(aim)*d,x*.4,y-30,x,y,4,ink);
        orb(c,x,y,n===1&&!link?16:8,ink);
      }
      if(!orbit&&t>.48)spark(c,0,0,32*sin(PI*(t-.48)/.52),.35,ink);
      break;
    }
    default:return false;
  }
  return true;
}
