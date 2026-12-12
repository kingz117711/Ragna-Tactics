import {glow,cut,arc,spark,spray,PI,tau,sin,cos,ease,unit,poly,ring,line,ramp,mirror,ribbon} from './field-ink.js';
import {DOUBLE_STRAFE_TRAVEL,DOUBLE_STRAFE_HIT_GAP} from './double-strafe-timing.js';
import {isDoubleStrafe} from './multi-hit-presentation.js';

function shock(c,t,ink,small){
  const r=14+98*ease(t);
  for(let i=0;i<5;i++){
    const a=i*tau/5+t*.4;
    ring(c,0,0,r,r*.75,ink[2],5*(1-t)+.2,a,a+.98);
    ring(c,0,0,r-3,r*.75-2,ink[3],1.3,a+.13,a+.85);
  }
  spray(c,t,ink,small);
  spark(c,0,0,47*(1-t)**2,.28,ink);
}

function tiger(c,t,ink){
  const s=.43+.57*ease(t*4);
  c.scale(s,s);c.translate(0,-8);
  const p=ramp(c,-44,36,ink[3],ink[2],ink[1]);
  glow(c,0,0,98,91,ink[1],.86);
  mirror(c,()=>{
    poly(c,ink[0],0,-42,25,-35,49,-47,40,-9,54,14,35,9,38,22,15,39,0,50);
    poly(c,p,0,-39,27,-32,45,-42,36,-9,49,10,32,5,33,18,14,32,0,47);
    poly(c,ink[0],0,-32,19,-27,5,-26,19,-18,3,-21,0,-9);
    poly(c,ink[0],7,-5,37,-25,30,-7,13,2);
    poly(c,'#fff',11,-6,31,-17,23,-7);
    poly(c,ink[0],0,6,9,3,27,19,0,40);
    poly(c,ink[3],8,12,21,15,12,36);
    poly(c,ink[0],27,4,49,-2,34,5,20,9);
    spark(c,19,-9,8,.12,ink);
  });
}

function aimMark(c,t,ink,focus){
  const r=(focus?34:42)+39*(1-ease(t*3));
  c.save();c.rotate((1-ease(t*3))*.96+(focus?.78:0));
  for(let i=0;i<4;i++){
    c.rotate(PI/2);
    ring(c,0,0,r,r,ink[0],5,.09,1.48);
    ring(c,0,0,r,r,ink[2],3,.09,1.48);
    ring(c,0,0,r-5,r-5,ink[3],1,.26,1.31);
    poly(c,ink[3],r-17,0,r+6,-3,r+18,0,r+6,3);
  }
  c.restore();
  spark(c,0,0,8+19*unit(1-Math.abs(t-.31)*7),0,ink);
}

export function force(c,f){
  const {form,t,ink,small,aim,distance:d,count:n,id,age}=f;
  const open=ease(t*3),fade=1-t;
  switch(form){
    case 'mark':case 'focus':aimMark(c,t,ink,form==='focus');break;
    case 'cleave':case 'talon':case 'kick':{
      const kick=form==='kick';
      for(let i=0;i<n;i++){
        const p=unit((t-.065*i)*1.48);
        if(!p||p>=1)continue;
        const h=(kick?117:96)*(.35+.65*ease(p*4));
        const a=aim+(kick?-.9+p*1.7:form==='talon'?-.92:.88*(i?-1:1));
        cut(c,(i-(n-1)/2)*15,0,a,h,kick?82:form==='talon'?32:13,15*(1-p),ink,1-p*p);
        spark(c,cos(a)*(p-.34)*h,sin(a)*(p-.34)*h,19*(1-p),a,ink);
      }
      spray(c,t,ink,small);break;
    }
    case 'sweep':case 'spin':case 'wheel':{
      const spin=form==='spin',wheel=form==='wheel';
      if(wheel){c.rotate(aim);c.translate(-d*Math.abs(2*t-1)**2,0);c.scale(.65,1.24);}
      const count=wheel?3:spin?4:n;
      for(let i=0;i<count;i++){
        const u=unit((t-i*.044)*1.18);
        if(!u||u>=1)continue;
        const a=i*tau/count+(spin?14:wheel?11:6.6)*u;
        const r=(spin?76+16*i:wheel?71:134-i*21)*(.6+.4*open);
        c.save();c.translate(0,spin?28-i*20:0);
        arc(c,r,a,wheel?1.96:4.46,.19*sin(i*4),13-7*u,ink,1-u*u);
        if(!small)arc(c,r+7,a-.24,1.47,.19*sin(i*4),2,ink,fade);
        c.restore();
      }
      if(form==='sweep')cut(c,0,0,aim-.17,127*open,20,8*fade,ink,fade);
      spark(c,0,0,24*fade,.45,ink);break;
    }
    case 'rain':case 'bolts':{
      const rain=form==='rain';
      const step=rain?.6/n:.2;
      for(let i=0;i<(small?Math.min(6,n):n);i++){
        const u=rain?(t-i*step)/.34:(age-i*step)/.39;
        if(u<0||u>1)continue;
        const x=rain?sin(i*5)*82:sin(i*8)*12,y=rain?cos(i*7)*35:0;
        const v=unit(u/.72),h=139*(1-v);
        const dx=(id==='hundred_spear'?.21:.52);
        if(v<1){
          const tx=x-h*dx,ty=y-h;
          cut(c,tx,ty,Math.atan2(1,dx),49,0,rain?5:10,ink,1);
          if(rain){
            const reach=id==='hundred_spear'?37:17;
            c.save();c.translate(tx,ty);c.rotate(-Math.atan(dx));
            poly(c,ink[0],0,36,-6,36-reach,0,30-reach,6,36-reach);
            poly(c,ink[3],0,36,-5,36-reach,0,42-reach,5,36-reach);
            line(c,ink[3],1.3,0,32,0,-45);
            c.restore();
          }
        }
        if(v>.76)spark(c,x,y,19*unit((1-u)*3),.2,ink);
      }
      break;
    }
    case 'lance':case 'rush':case 'helix':case 'flight':case 'volley':case 'blast':{
      c.rotate(aim);
      const span=Math.max(60,d);
      if(form==='helix'){
        for(let i=0;i<9;i++){
          const p=(t*2+i/9)%1,r=7+p*24;
          ring(c,(p-1)*d,0,r*.39,r,ink[i%2+2],1.6,p*7,p*7+4.5);
        }
      }
      for(let i=0;i<n;i++){
        const double=isDoubleStrafe(id);
        const p=double?(age-i*DOUBLE_STRAFE_HIT_GAP)/DOUBLE_STRAFE_TRAVEL:(t-.55*i/n)*2.8;
        if(p<0||p>1.45)continue;
        const v=unit(p),off=(i-(n-1)/2)*13;
        const x=(v-1)*d,y=off*(1-v);
        const r=Math.min(110,span*.59)*(.4+.6*v);
        cut(c,x-r*.48,y,-off/span,r,0,n>1?5.7:10,ink,unit((1.45-p)*2.2));
        if(!small)cut(c,x-r*.65,y+6,-off/span,r*.77,4,1.6,ink,fade);
        if(v>.77)spark(c,0,0,26*unit(1.45-p),.15,ink);
      }
      if(form==='rush')mirror(c,()=>ribbon(c,-span,8,-span*.33,65,15,0,9*fade,ink));
      if(form==='blast'&&t>.22)shock(c,(t-.22)/.78,ink,small);
      break;
    }
    case 'gust':{
      c.rotate(aim);c.translate(-d*(1-unit(t*1.6)),0);
      ribbon(c,-52,-87,58,0,-52,87,11*fade,ink);
      for(let i=0;i<7;i++)spark(c,-50*cos(8*i)**2,78*sin(8*i),5*fade,.25,ink);
      break;
    }
    case 'burst':case 'combo':{
      for(let i=0;i<n;i++){
        const u=unit((t-.64*i/n)*2.8);
        if(!u||u>=1)continue;
        const a=i*2.4+t*.18;
        const r=form==='burst'?90*ease(u*2):21;
        const x=r*cos(a),y=r*sin(a)*.68;
        if(form==='burst')cut(c,x,y,a,46,0,6*(1-u),ink,1-u);
        else ring(c,x,y,32*u,32*u,ink[2],5*(1-u));
        spark(c,x,y,(form==='combo'?29:16)*(1-u),a,ink);
      }
      if(t>.56)shock(c,(t-.56)/.44,ink,true);
      break;
    }
    case 'tiger':case 'rupture':case 'impact':case 'forge':case 'detonate':{
      shock(c,t,ink,small);
      if(form==='tiger')tiger(c,t,ink);
      if(form==='rupture'||form==='forge'){
        for(let i=0;i<9;i++){
          const a=i*2.4,r=(54+67*sin(i*4)**2)*open;
          const x=cos(a)*r,y=sin(a)*r*.49+18;
          line(c,ink[0],4,0,18,x*.53,y*.38+6,x*.65-6,y*.71,x,y);
          line(c,ink[2],1.5,0,18,x*.53,y*.38+6,x*.65-6,y*.71,x,y);
        }
        cut(c,0,-38,1.56,88,0,19*fade,ink,fade);
      }
      if(form==='detonate')for(let i=0;i<n;i++){
        const x=n===1?0:sin(i*4)*54;
        glow(c,x,0,84*fade,92*fade,ink[2],.97);
        spark(c,x,-16,34*fade,i,ink);
      }
      break;
    }
    default:return false;
  }
  return true;
}
