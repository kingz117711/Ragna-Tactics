import {glow,cut,arc,spark,PI,tau,sin,cos,ease,unit,poly,ring,line,ramp,mirror,ribbon,seal} from './field-ink.js';

function wings(c,t,p,small){
  const k=ease(t*3);
  const gold=ramp(c,-64,18,p[3],p[2],p[1]);
  mirror(c,()=>{
    c.scale(k*.84+.16,.9);
    c.rotate(.28-.54*k+.24*t*t);
    for(let i=0;i<(small?4:7);i++){
      const x=108-i*10,y=-56+i*12;
      c.beginPath();c.moveTo(0,5);
      c.quadraticCurveTo(x*.61,6,x,y);
      c.quadraticCurveTo(x-22,y+24,0,9);
      c.fillStyle=gold;c.fill();c.strokeStyle=p[3];c.lineWidth=1.45;c.stroke();
      ribbon(c,0,3,x*.54,5,x,y,1.4,p);
      if(i%2===0)spark(c,x,y,6*t,.21,p);
    }
    ribbon(c,2,0,24,-28,72,-34,7,p);
  });
}

function badge(c,t,p,form){
  const k=ease(t*4);
  c.scale(.55+.45*k,.6+.4*k);
  glow(c,0,0,72,65,p[1],.85);
  const rim=ramp(c,-38,32,p[3],p[2],p[3]);
  const face=ramp(c,-32,36,p[1],p[0],p[1]);
  if(form==='bell'){
    c.rotate(.28*sin(t*16)*(1-t));
    mirror(c,()=>{
      c.beginPath();c.moveTo(0,-27);c.bezierCurveTo(27,-26,14,1,33,12);
      c.lineTo(0,15);c.fillStyle=rim;c.fill();
      line(c,p[1],3,0,8,20,7);
      ring(c,0,16,8,6,p[3],4);
    });
    ring(c,0,-28,6,6,p[2],3);
    for(let i=0;i<3;i++){
      const r=18+79*((t+i/3)%1);ring(c,0,17,r,r*.32,p[3]+'bc',1.5);
    }
    return;
  }
  if(form==='crown'){
    mirror(c,()=>{
      poly(c,rim,0,-31,18,-6,43,-27,32,16,0,23);
      poly(c,face,0,-15,16,3,33,-14,27,10,0,16);
      spark(c,43,-27,9,.1,p);
    });
  }else{
    mirror(c,()=>{
      c.translate(23*(1-k),0);
      poly(c,rim,0,-37,19,-24,39,-23,31,12,0,41);
      poly(c,face,0,-31,18,-20,33,-18,26,9,0,34);
      poly(c,rim,0,17,24,-2,20,10,0,27);
      poly(c,p[3],0,-24,7,-6,0,9);
    });
  }
  spark(c,0,-6,8+19*unit(1-Math.abs(t-.24)*7),.01,p);
}

function music(c,t,p,form,small){
  if(form==='echo'){
    for(let i=0;i<3;i++){
      const u=(t+i/3)%1,r=15+77*u;
      ring(c,0,0,r,r*.78,p[2],3*(1-u)+.4);
      ring(c,0,0,r-4,r*.78-4,p[3],1);
    }
  }else for(let i=0;i<5;i++){
    const y=i*4-8+12*sin(t*6);
    c.beginPath();c.moveTo(-110,y+20);
    c.bezierCurveTo(-56,y-92*t,37,y+78*t,110,y-40);
    c.strokeStyle=i%2?p[3]:p[2];c.lineWidth=1.25;c.stroke();
    if(form==='strings')line(c,p[3],1.35,-56+i*28,-87,-43+i*23,y);
  }
  for(let j=0;j<(small?3:6);j++){
    const a=j*tau/6+t*3.7;
    const x=cos(a)*79,y=sin(a)*33-47*t;
    c.save();c.translate(x,y);c.rotate(.28*sin(a*3));
    glow(c,0,0,24,22,p[1],.93);
    c.fillStyle=p[3];c.beginPath();c.ellipse(0,0,7,4.6,-.48,0,tau);c.fill();
    c.fillRect(4,-23,2.5,23);poly(c,p[3],4,-23,16,-16,16,-10,5,-17);
    if(j%2===1)spark(c,9,-20,6,.15,p);
    c.restore();
  }
}

function heavens(c,t,p,form,count){
  const k=ease(t*3);
  if(form==='stars'){
    for(let j=0;j<count;j++){
      c.rotate(tau/count);
      let x=0,y=0;
      for(let i=0;i<7;i++){
        const a=i*2.68+t*.86,r=(55+22*sin(i*9))*k;
        const u=r*cos(a),v=.82*r*sin(a);
        if(i)line(c,p[2],1.3,x,y,u,v);
        spark(c,u,v,7+5*sin(i+t*6)**2,.8,p);
        x=u;y=v;
      }
    }
  }else if(form==='moon'){
    c.rotate(-.44+.5*t);
    const r=48*k+1;
    glow(c,0,0,r*1.9,r*1.9,p[1],.75);
    c.beginPath();c.arc(0,0,r,.33*PI,1.67*PI);
    c.bezierCurveTo(-r*.51,-r*.67,-r*.51,r*.67,r*cos(.33*PI),r*sin(.33*PI));
    c.fillStyle=ramp(c,-r,r,p[3],p[2],p[3]);c.fill();
    ring(c,0,0,r*.91,r*.91,p[3],1.5,.34*PI,1.66*PI);
    ring(c,0,0,r+9,r+9,p[2],1,.51*PI,1.44*PI);
    ring(c,0,0,r*.66,r*.66,p[1],1.4,.67*PI,1.33*PI);
    for(let i=0;i<5;i++)spark(c,-r*.58+3*sin(i),r*(i-2)*.27,3,.3,p);
    spark(c,19,0,17,.77,p);
    for(let i=0;i<6;i++)spark(c,63*cos(i+t),63*sin(i+t),4,.18,p);
  }else{
    const r=15+24*k;
    glow(c,0,0,108,108,p[1],.94);
    ring(c,0,0,r,r,p[2],5);ring(c,0,0,r-5,r-5,p[3],1.5);
    c.rotate(t);
    for(let i=0;i<16;i++){
      c.rotate(PI/8);
      poly(c,i%2?p[2]:p[3],r,-4,r+(i%2?15:39)*k,2,r,5);
    }
    ring(c,0,0,r*.68,r*.68,p[2],1.8);
    ring(c,0,0,r+22,r+22,p[3],.75);
    for(let i=0;i<4;i++){
      c.rotate(PI*.5);
      ribbon(c,0,-r,47,-30,22,30,7,p);
    }
    spark(c,0,0,29,.21,p);
  }
}

export function emblems(c,f){
  const {form,t,ink:p,count:n,small}=f;
  const k=ease(t*3.2),fade=1-t;
  switch(form){
    case 'crest':case 'bell':case 'crown':badge(c,t,p,form);break;
    case 'hymn':case 'strings':case 'echo':case 'dance':
      if(form==='dance')arc(c,102,t*9,4.1,.4,10,p,fade);
      music(c,t,p,form,small);break;
    case 'moon':case 'sun':case 'stars':heavens(c,t,p,form,n);break;
    case 'verdict':case 'cross':case 'sanctum':{
      const wide=form!=='verdict';
      seal(c,(wide?94:64)*k,t*.51,p,8);
      if(form==='sanctum'){
        for(let i=0;i<7;i++){
          const a=i*tau/7+t*.51;
          const x=cos(a)*84*k,y=sin(a)*37*k;
          cut(c,x,y-27,PI/2,51,0,6*fade,p,fade);
        }
      }else{
        c.translate(0,-25);
        glow(c,0,0,66,118,p[2],.73);
        c.translate(0,-19);
        const alloy=ramp(c,-60,82,p[2],p[3],p[2]);
        for(const len of [wide?55:44,wide?50:36,80,wide?50:36]){
          const h=len*k;
          poly(c,p[0]+'bf',-6,0,-6,-h*.67,-13,-h*.64,0,-h-4,13,-h*.64,6,-h*.67,6,0);
          poly(c,alloy,-5,0,-4,-h*.73,-10,-h*.69,0,-h,10,-h*.69,4,-h*.73,5,0);
          poly(c,p[1],-2,0,0,-h*.86,2,0);
          poly(c,p[3],-2,0,0,-h*.72,2,0);
          c.rotate(PI/2);
        }
        ring(c,0,0,24*k,24*k,p[2],2);
        ring(c,0,0,20*k,20*k,p[3],1);
        for(let i=0;i<4;i++){
          c.rotate(PI/2);poly(c,p[3],0,0,10,17,26,26,17,10);
        }
        spark(c,0,0,19,.8,p);
        c.translate(0,19);
        if(form==='verdict')cut(c,0,-37,PI/2,115,0,16*fade,p,fade);
      }
      break;
    }
    case 'wings':case 'feathers':case 'mend':case 'purify':{
      if(form==='wings'||form==='feathers')wings(c,t,p,small);
      else{
        for(let i=0;i<(small?4:9);i++){
          const a=i*2.4+t*4,h=(t+i*.34)%1;
          const x=cos(a)*(32+28*h),y=23-h*84+sin(a)*14;
          glow(c,x,y,19,18,p[2],.65);
          if(form==='purify')spark(c,x,y,8,.28,p);
          else{
            c.fillStyle=p[3];c.fillRect(x-2,y-8,4,16);c.fillRect(x-8,y-2,16,4);
          }
        }
        arc(c,61*k,t*9,4,.13,6,p,fade);
      }
      if(form==='wings')spark(c,0,0,19,.8,p);
      break;
    }
    case 'tarot':{
      for(let i=0;i<n;i++){
        c.save();c.rotate((i-(n-1)/2)*k*.64);c.translate(0,-25*k);
        c.scale(.18+.82*Math.abs(cos((1-k)*4)),1);
        for(const [w,col] of [[24,p[3]],[22,p[1]],[19,p[2]],[18,p[0]]]){
          c.fillStyle=col;c.fillRect(-w,-w*1.5,2*w,3*w);
        }
        for(let j=0;j<6;j++){
          c.rotate(PI/3);poly(c,p[2],0,-18,5,0,0,11,-5,0);
        }
        spark(c,0,0,10,.5,p);c.restore();
      }
      break;
    }
    case 'rampart':case 'rune':case 'snare':case 'break':{
      const upright=form==='rune'||form==='break';
      c.save();c.translate(0,upright?-4:15);
      if(upright)c.scale(.72,1.56);
      seal(c,72*k,t*.79,p,form==='snare'?4:6);c.restore();
      if(upright){
        c.rotate(t*.79);
        for(let i=0;i<6;i++){
          c.rotate(PI/3);const x=form==='break'?20+65*t*t:23*k;
          line(c,p[3],2.5,x,-10,x+7,0,x-5,7,x+9,7);
        }
        spark(c,0,0,18*fade,.8,p);
      }else for(let i=0;i<6;i++){
        const a=i*PI/3+t*.79,x=cos(a)*63*k,y=15+sin(a)*30*k;
        if(form==='rampart'){
          const h=65*k;
          poly(c,ramp(c,y-h,y,p[2]+'00',p[1]+'42',p[3]+'80'),x-16,y-h,x+16,y-h,x+16,y,x,y+9,x-16,y);
          line(c,p[3],1.7,x-16,y-h*.5,x-16,y,x,y+9,x+16,y,x+16,y-h*.5);
        }else ribbon(c,x,y,x*.76,-38,0,0,7,p);
      }
      break;
    }
    case 'gear':case 'coins':{
      if(form==='gear'){
        c.rotate(t*2.4);c.scale(k,k);
        for(let i=0;i<12;i++){
          c.rotate(PI/6);
          poly(c,p[2],33,-9,48,-6,48,6,33,9);
          if(i%2)line(c,p[3],4,11,0,35,0);
        }
        for(const r of [13,33]){
          ring(c,0,0,r,r,p[0],11);ring(c,0,0,r,r,p[2],8);ring(c,0,0,r-3,r-3,p[3],2);
        }
        spark(c,0,0,17,.32,p);
      }else for(let i=0;i<(small?5:12);i++){
        const x=cos(i*2.4)*91*k,y=sin(i*2.4)*23*k-300*t*fade+25*t;
        const r=1+7*Math.abs(sin(11*t+i));
        ring(c,x,y,r,9,p[1],6);ring(c,x,y,r,9,p[3],2.4);
        line(c,p[2],3,x,y-6,x,y+6);
        if(i%3===0)spark(c,x-4,y-7,8,.25,p);
      }
      break;
    }
    case 'paw':case 'jaw':case 'roar':{
      if(form==='paw'){
        glow(c,0,0,68,63,p[1],.83);
        for(let i=0;i<5;i++){
          const a=i*.68-1.02;
          c.fillStyle=p[3];c.beginPath();c.ellipse(i===4?0:34*sin(a),i===4?9:-34*cos(a),i===4?22:8,i===4?16:12,a,0,tau);c.fill();
        }
      }else if(form==='jaw')mirror(c,()=>{
        const y=49*(1-k);
        ribbon(c,48,-48-y,20,-6-y,16,14-y,14,p);
        ribbon(c,43,38+y,24,30+y,18,-6+y,10,p);
      });
      else for(let j=0;j<3;j++){
        const r=12+61*((j/3+t)%1);
        ring(c,0,0,r,r*.83,p[2],2);
      }
      spark(c,0,0,21*fade,.5,p);break;
    }
    default:return false;
  }
  return true;
}
