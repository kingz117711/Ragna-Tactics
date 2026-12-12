import {glow,spark,tau,PI,sin,cos,ease,unit,poly,ring,ramp,ribbon} from './field-ink.js';

function leaf(c,x,y,a,r,p){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(0,0);
  c.bezierCurveTo(-r*.9,-r*.51,-r*.22,-r*.74,0,-r);
  c.quadraticCurveTo(r*.75,-r*.62,0,0);
  c.fillStyle=ramp(c,-r,0,p[3],p[2],p[1]);c.fill();
  poly(c,p[3],-1,0,0,-r*.85,1,0);c.restore();
}

export function nature(c,f){
  const {form,t,ink:p,small}=f;
  const k=ease(t*3);
  if(form==='bloom'||form==='thorns'){
    for(let i=0;i<(small?4:8);i++){
      const a=tau*i/8+t*.75;
      const x=cos(a)*87*k,y=sin(a)*31*k;
      ribbon(c,0,16,x*.71,y+26,x,y-28,8,p);
      for(let j=0;j<3;j++){
        const u=j*.33+.34;
        leaf(c,x*u,13+y*u-34*u*u,(j-1)*.93,26*k,p);
      }
      if(form==='bloom'){
        for(let j=0;j<5;j++)leaf(c,x,y-29,tau*j/5,14*k,p);
        spark(c,x,y-29,8,0,p);
      }else poly(c,p[2],x-6,y-17,x+4,y-63*k,x+3,y-24);
    }
  }else if(form==='petals'){
    for(let i=0;i<(small?9:27);i++){
      const a=i*2.4+5*t,r=k*(41+64*sin(i*5)**2);
      const x=cos(a)*r,y=sin(a)*r*.4-64*t*(i%3)+14;
      leaf(c,x,y,a*2,8+i%5*3,p);
      if(i%4===0)spark(c,x,y,5,0,p);
    }
  }else if(['spores','gas','splash'].includes(form)){
    const gas=form==='gas';
    if(form==='spores'&&!f.burst){
      for(let i=0;i<5;i++){
        const a=i*tau/5+3*t,r=52*(1-k)+11;
        const x=cos(a)*r,y=sin(a)*r*.61-12*k;
        glow(c,x,y,14,15,p[2],.94);
        ring(c,x,y,4,4,p[3],1.5);
      }
      return true;
    }
    if(form==='spores'){
      glow(c,0,0,94,51,p[1],.82);
      spark(c,0,0,38*(1-t)**2,.08,p);
      ring(c,0,14,91*k,36*k,p[2],1.7);
    }
    for(let i=0;i<(small?6:16);i++){
      const a=i*2.4,u=gas?(t+i*.21)%1:unit(t*1.28-i%4*.07);
      const r=(52+39*cos(i*7)**2)*(gas?k:ease(u*2));
      const x=cos(a)*r,y=sin(a)*r*.43+16-(gas?u*54:sin(PI*u)*(27+18*(i%5)));
      const w=(gas?33:form==='spores'?5+i%4:6)*sin(PI*u)+.16;
      glow(c,x,y,w*1.91,w*1.6,p[1],.92);
      glow(c,x,y,w,w,p[2],.56);
      if(gas)ring(c,x,y,w*.23,w*.23,p[3],1);
      else{
        c.beginPath();c.arc(x,y,w,0,tau);c.fillStyle=ramp(c,y-w,y+w,p[3],p[2],p[1]);c.fill();
        if(form==='spores')for(let j=0;j<6;j++){
          const b=j*PI/3+t;
          poly(c,p[2],x+w*cos(b-.28),y+w*sin(b-.28),x+w*1.46*cos(b),y+w*1.46*sin(b),x+w*cos(b+.28),y+w*sin(b+.28));
        }
        if(i%4===0)spark(c,x,y,w,.39,p);
      }
    }
  }else return false;
  return true;
}
