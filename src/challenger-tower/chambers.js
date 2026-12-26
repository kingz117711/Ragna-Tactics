import {halls} from './layout.js';
import {builder,material as M} from './geometry.js';
import {random,TAU} from './materials.js';

// Masonry, joinery and ornament are built in plan space. The fight plane is
// deliberately clear. Everything beyond the curb is non-traversable scenery.
const schemes={
  vesper:[0xb5a492,0x706576,0x74152c,0xffae4c,0x333151],
  garden:[0x899f89,0x506769,0x21655c,0x57ffe3,0x20404a],
  forge:[0x786059,0x443941,0x872e19,0xff631c,0x272331],
  orrery:[0x858099,0x473f63,0x3f3489,0x72d9ff,0x272145],
  crown:[0x776472,0x372c44,0x98163d,0xff365f,0x231b35]
};
export function buildChamber(id){
  const hall=halls[id],rng=random(hall.seed),model=builder();
  const {at,box,drum,beam,hoop,light,spin,face}=model;
  const [stone,shade,cloth,fire,deep]=schemes[id];
  const garden=id==='garden',forge=id==='forge',library=id==='orrery',crown=id==='crown';
  const gold=forge?0xc67e3f:0xe6b866,trim=0xa67a47,iron=0x39313b,bone=0xd9c6a9;
  const sides=[-1,1],half=Math.PI,metal=M.polished;
  const masonry=forge?M.metal:M.brick;
  function pillar(x,y,base,r,h,spire=false){
    box(x,y,base,r*2.66,r*2.66,15,shade,masonry,3);
    box(x,y,base+15,r*2.4,r*2.4,9,stone,0,2);
    drum(x,y,base+24,r*1.26,16,stone,0,r*.91);
    drum(x,y,base+40,r*.93,h-64,stone,forge?M.metal:0,r*.81);
    for(const [z,w,v,b] of [[39,1,7,gold],[46,.97,6,shade],[h-39,.93,6,trim],
      [h-32,1,10,shade],[h-22,1.05,13,stone],[h-9,1.23,9,gold]]){
      drum(x,y,base+z,r*w,v,b,b===gold?metal:0,r*(w+.045));
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      beam([x+Math.cos(a)*r*.91,y+Math.sin(a)*r*.91,base+52],
        [x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.8,base+h-40],r*.13,shade);
    }
    box(x,y,base+h,r*2.53,r*2.53,12,stone,0,3);
    if(spire){
      drum(x,y,base+h+12,r*1.33,r*2.72,deep,0,1,8);
      drum(x,y,base+h+r*2.38,r*.26,r*.84,gold,metal,1,8);
    }
  }
  function arch(x,y,z,r,w,d,col){
    for(let i=0;i<17;i++){
      const p=(a,v)=>[x+Math.cos(a)*v,y,z+Math.sin(a)*v];
      const a=(i+.5)*half/17,keystone=i===8,v=r+(keystone?3:0);
      beam(p(a-.091,v),p(a+.091,v),d+(keystone?12:0),keystone?gold:col,keystone?metal:0,keystone?w*1.6:w);
    }
    hoop(x,y+d/2,z,r-w*.5,5,6,trim,metal,0,0,half,24);
  }
  function pennant(x,y,z,w,h){
    beam([x-w*.67,y,z],[x+w*.67,y,z],6,gold,metal);
    for(let i=0;i<9;i++){
      const u=i/9,v=(i+1)/9;
      const pt=(a,t)=>[x+w*(a-.5),y+5*Math.sin(a*half*4),z-t];
      const tip=a=>h*(1-Math.abs(a-.5)*.39);
      face([pt(u,0),pt(v,0),pt(v,tip(v)),pt(u,tip(u))],i===0||i===8?gold:cloth,M.cloth);
    }
    const crest=(a,b)=>[x+a*w,y+8,z-b*h];
    for(const s of sides){
      beam(crest(0,.14),crest(.21*s,.39),4,gold,metal);
      beam(crest(.21*s,.39),crest(0,.66),4,gold,metal);
    }
    beam(crest(0,.26),crest(0,.54),6,bone);
  }
  function lamp(x,y,z,k=1){
    drum(x,y,z,23*k,14*k,shade,0,20*k,8);
    drum(x,y,z+14*k,14*k,34*k,iron,metal,9*k,8);
    drum(x,y,z+48*k,12*k,19*k,trim,metal,29*k);
    drum(x,y,z+67*k,29*k,5*k,gold,metal);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      drum(x+Math.sin(a)*25*k,y+Math.cos(a)*25*k,z+69*k,3*k,18*k,trim,metal,1);
    }
    drum(x,y,z+72*k,21*k,36*k,fire,M.glow,2,8);
    light(x,y,z+89*k,k*115,fire);
  }
  function railing(length,height,z=0){
    box(0,0,z,length,28,10,shade,0,2);
    box(0,0,z+height,length,20,7,stone,0,2);
    box(0,0,z+height+7,length,16,2,trim,metal);
    const n=Math.ceil(length/36);
    for(let i=0;i<n;i++){
      const x=length*((i+.5)/n-.5);
      drum(x,0,z+9,7,height-9,stone,0,4,6);
      drum(x,0,z+height*.55,6,7,trim,metal,8,6);
    }
  }
  // Rings below the main floor, with flying buttresses extending into the shaft.
  for(let i=0;i<28;i++){
    at(0,0,TAU*i/28,()=>{
      const h=(Math.cos(TAU*i/28)<.15?72:380)+rng()*245;
      box(0,-1310,-870,308,220,1190,shade,masonry);
      box(-116,-1040,-720,98,116,h+420,shade,masonry);
      drum(-116,-1040,h-300,76,167,deep,0,2,6);
      for(let j=0;j<3;j++){
        const z=-600+267*j;
        box(0,-1100,z,267,198,42,stone,masonry);
        hoop(0,-1075,z+134,99,29,48,stone,0,0,0,half,8);
        box(0,-1193,z+83,66,16,122,fire,M.glow);
      }
      beam([-116,-1040,-380],[-67,-618,-69],37,shade,masonry,63);
    });
  }
  // Exact curb along the authored outline, including recessed lower courses.
  const edge=hall.outline;
  for(let i=0;i<edge.length;i++){
    const [x,y]=edge[i],[u,v]=edge[(i+1)%edge.length];
    const cx=(x+u)/2,cy=(y+v)/2;
    at(cx,cy,Math.atan2(v-y,u-x),()=>{
      const len=Math.hypot(x-u,y-v);
      box(0,0,-735,len+12,52,732,shade,masonry);
      for(const z of [-314,-145,-56,-22])box(0,0,z,len+6,65,17,stone,0,3);
      box(0,0,-6,len+3,30,13,stone,0,3);
      box(0,12,5,len+2,4,3,gold,metal);
      const n=Math.max(1,Math.round(len/152));
      for(let j=0;j<n;j++){
        const t=len*((j+.5)/n-.5);
        box(t,-33,-688,24,25,661,stone,masonry);
        box(t,-51,-102,11,4,45,fire,M.glow);
      }
      if(cy>50&&Math.abs(cx)>193)railing(len,31);
      else if(Math.abs(cx)<50&&cy>0&&len>318){
        for(const s of sides)at(s*(len/4+70),0,0,()=>railing(len/2-142,31));
      }
    });
  }
  // Stair nosings, balusters and runner are independent surfaces at real heights.
  const lip=Math.max(...edge.map(v=>v[1]));
  for(const s of sides){
    const up=s===-1;
    for(let i=0;i<13;i++){
      const y=s*(lip+9+i*18),z=(up?i+1:-i)*8;
      box(0,y,z-48,284,20,48,stone,0,2);
      if(!garden&&!forge){
        box(0,y,z-10,187,19,12,cloth);
        for(const q of sides)box(q*89,y,z-8,4,19,11,gold,metal);
      }
      for(const q of sides){
        box(q*141,y,z-69,28,20,85,shade,masonry);
        if(i%4===0)box(q*141,y,z+10,27,28,46,stone,0,4);
      }
    }
    for(const q of sides)beam([q*141,s*lip,60],[q*141,s*(lip+232),up?164:-44],10,gold,metal);
  }
  for(const q of sides){
    lamp(q*171,-lip-3,5,1.12);lamp(q*171,lip,1,.75);
    lamp(q*635,-12,-1,.94);
  }
  // Raised sanctuary. The gate itself rises when an ascent is authorised.
  const back=-lip-270;
  box(0,back,-520,840,147,624,shade,masonry);
  box(0,back,102,838,148,10,stone,0,2);
  for(const s of sides){
    pillar(s*140,back+17,111,33,228,true);
    for(let i=0;i<4;i++){
      const x=s*(196+i*57),h=179+(3-i)*58;
      box(x,back-26,108,56,82,h,shade,masonry);
      drum(x,back-26,h+108,39,91,deep,0,1,6);
      box(x,back+16,149,13,7,h-54,fire,M.glow);
    }
    pennant(s*241,back+49,330,79,158);
  }
  arch(0,back+24,253,135,40,48,stone);
  for(const s of sides)box(s*103,back+31,110,8,14,149,gold,metal);
  hoop(0,back+35,253,104,8,9,fire,M.glow,0,0,half,34);
  box(0,back-42,108,211,8,187,fire,M.glow);
  for(let i=-7;i<=7;i++){
    const x=i*13,h=145+Math.sqrt(10000-x*x);
    box(x,back-15,111,13.1,14,h,deep,M.gate);
    box(x,back-5,111,2.7,8,h,trim,M.gate);
  }
  if(!library&&!crown){
    for(const z of [137,211,298])box(0,back+1,z,191,9,9,trim,M.gate);
    for(const r of [39,52])hoop(0,back+16,215,r,5,5,gold,M.gate);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      const pt=(r,b=0)=>[r*Math.cos(a+b),back+22,215+r*Math.sin(a+b)];
      face([pt(5),pt(19,-.23),pt(i%2?29:45),pt(19,.23)],gold,M.gate);
    }
  }
  // Individual room signatures sit behind or alongside the combat footprint.
  function drive(x,y,z,r,speed){
    spin(x,y,z,speed,()=>{
      hoop(x,y,z,r,21,35,trim,metal);
      hoop(x,y+20,z,r*.87,6,6,gold,metal);
      hoop(x,y,z,r*.27,22,42,iron,metal,0,0,TAU,20);
      for(let i=0;i<24;i++){
        const a=i*TAU/24,dx=Math.cos(a),dz=Math.sin(a);
        const pt=k=>[x+dx*r*k,y,z+dz*r*k];
        beam(pt(.97),pt(1.16),29,trim,metal,r*.12);
        if(i%3===0)beam(pt(.23),pt(.94),15,iron,M.metal,22);
      }
    });
  }
  function stacks(x,y,z,w){
    box(x,y-17,z,w,26,300,0x342239,M.wood);
    for(let i=0;i<6;i++){
      box(x,y,z+i*49,w,39,6,0x996643,M.wood);
      for(let v=7;v<w-10;){
        const d=6+rng()*9,h=23+rng()*19,u=x-w*.5+v;
        if(rng()>.09){
          const c=[0x774656,0x29505d,0x86623b,0x45284e,0x986448][Math.floor(rng()*5)];
          box(u,y+4,z+i*49+6,d,22,h,c,M.wood);
          box(u,y+16,z+i*49+h-4,d,2,2,gold,metal);
        }
        v+=d+1;
      }
    }
  }
  function tree(x,y,z,h){
    const wood=0x49302a;
    const trunk=[x-21,y,z+h*.45];
    beam([x,y,z],trunk,38,wood,M.wood);
    for(let j=0;j<10;j++){
      const a=j*2.4,l=57+rng()*113;
      const b=[x+Math.sin(a)*l,y+Math.cos(a)*l,z+h*(.96+rng()*.24)-l*.43];
      const elbow=[(b[0]+x)/2,(b[1]+y)/2,z+h*.58];
      beam(trunk,elbow,17,wood,M.wood);
      beam(elbow,b,9,wood,M.wood);
      for(let i=0;i<14;i++){
        const t=i*2.37,w=41*rng(),r=14+rng()*27;
        const u=b[0]+Math.sin(t)*w,v=b[1]+Math.cos(t)*w,k=b[2]+rng()*54;
        const leaf=[0xffc8d8,0xe286a2,0xffafbb,0xf77e98][i%4];
        for(let a=0;a<3;a++){
          const angle=a*TAU/3+i*.6,dx=Math.cos(angle),dy=Math.sin(angle);
          const pt=(s,t)=>[u+r*(dx*s-.65*dy*t),v+r*(dy*s+.65*dx*t),k+r*t*.74];
          face([pt(-1,1),pt(1,1),pt(1,-1),pt(-1,-1)],leaf,M.foliage);
        }
      }
    }
  }
  for(const s of sides){
    // Two flanking galleries turn into the room. Their arches expose the sky well.
    for(let j=0;j<3;j++){
      const x=s*[343,589,768][j],y=[-609,-417,-165][j];
      at(x,y,s*[.46,.88,1.26][j],()=>{
        const w=315,h=245+(j===0?55:0);
        box(0,0,-545,w+8,166,570,shade,masonry);
        box(0,0,25,w+17,183,16,stone,0,4);
        if(garden||forge){
          box(0,-64,-68,w,42,h+60,shade,masonry);
          const liquid=forge?M.lava:M.water;
          box(0,8,-570,forge?84:206,16,h+545,fire,liquid);
          box(0,-12,h-32,w,113,34,stone,masonry,5);
          for(const q of sides)pillar(q*121,21,41,24,h-46,true);
          if(forge){
            for(let k=-2;k<=2;k++){
              const high=h+rng()*189;
              drum(k*52,-75,h,22,high-h,iron,M.metal);
              drum(k*52,-75,high,27,11,trim,metal);
              drum(k*52,-75,high+11,20,3,fire,M.glow);
            }
          }
        }else{
          for(const q of sides)pillar(q*135,18,41,22,h-23,!library);
          arch(0,15,h-65,131,38,53,stone);
          if(library)stacks(0,-61,40,w-54);
          else for(let i=-2;i<=2;i++){
            const k=169-Math.abs(i)*24;
            box(i*39,-41,h-175,30,14,k,crown?0x812041:0xf6b46d,M.glow);
            drum(i*39,-41,h-175+k,17,46,crown?0x812041:0xf6b46d,M.glow,1,4);
          }
          box(0,0,h+83,w+22,166,24,shade,masonry,4);
          box(0,0,h+107,w+30,177,12,trim,metal);
          at(0,86,0,()=>railing(w,51,h+119));
          if(!library)pennant(0,69,h+99,76,147);
          if(!library)for(let b=-2;b<=2;b++){
            const u=b*39;
            for(const side of sides)for(let t=0;t<4;t++){
              const v=h-175+37*t;
              if(t===3&&Math.abs(b)===2)continue;
              beam([u,-28,v],[u+side*17,-28,v+18],2,iron);
              beam([u+side*17,-28,v+18],[u,-28,v+37],2,iron);
            }
          }
        }
        at(0,83,0,()=>railing(w,46,40));
      });
    }
    if(garden){
      tree(s*563,-425,44,s===1?314:267);
      tree(s*801,144,-93,222);
      for(let i=0;i<31;i++){
        const u=s*(182+rng()*408),v=-625+(Math.abs(u)-182)*.66;
        for(let j=0;j<3;j++){
          const z=258-20*j+Math.sin(i*7)*27,b=u+Math.sin(j*i)*12;
          face([[b-25,v,z+21],[b+25,v,z+21],[b+16,v+24,z-19],[b-16,v+24,z-19]],j?0x437245:0x6b9257,M.foliage);
        }
      }
      for(let i=0;i<67;i++){
        const x=s*(458+rng()*241),y=290-(Math.abs(x)-458)*.83;
        drum(x,y,-63,14+rng()*32,35+rng()*39,0x638545,M.moss,7,6);
      }
    }else if(forge){
      drive(s*489,-435,156,138,s*.18);
      drive(s*688,-271,93,82,-s*.29);
      drive(s*512,406,-120,110,-s*.22);
    }else if(library){
      at(s*532,-398,s*.65,()=>stacks(0,0,44,204));
    }else{
      pillar(s*545,-338,-45,38,316,true);
      pennant(s*545,-280,267,80,151);
    }
    // Near scenery is shorter and set back so the player can see the entire party.
    for(let j=0;j<3;j++){
      const x=s*(454+j*152),y=474-j*124,h=132+j*66;
      pillar(x,y,-170,39,h,true);
      if(j<2){
        for(let k=0;k<10;k++){
          const pt=i=>[x+s*15.2*i,y-12.4*i,-40+j*66+6.6*i-65*Math.sin(i*half/10)];
          beam(pt(k),pt(k+1),6,trim,metal);
        }
      }
    }
  }
  if(library||crown){
    const z=297,y=back+88;
    if(crown){
      for(let i=0;i<16;i++){
        const a=i*TAU/16;
        const pt=v=>[v*Math.cos(a),y,z+v*Math.sin(a)];
        beam(pt(79),pt(i%2?124:160),8,gold,metal,12);
        face([[0,y,z],pt(80),[80*Math.cos(a+TAU/16),y,z+80*Math.sin(a+TAU/16)]],0x241325);
      }
      hoop(0,y+2,z,82,11,10,fire,M.glow);
      hoop(0,y+8,z,95,3,3,gold,metal);
      hoop(0,y+8,z,70,2,3,trim,metal);
      spin(0,y,z,.19,()=>{
        for(let i=0;i<16;i++){
          const a=i*TAU/16;
          const p=(r,b=0)=>[r*Math.cos(a+b),y+13,z+r*Math.sin(a+b)];
          face([p(88),p(109,.11),p(i%2?120:148),p(109,-.11)],gold,metal);
          beam(p(55),p(67),4,fire,M.glow,3);
        }
      });
      for(const s of sides){
        const pt=(u,v)=>[u*s,y+21,z+v];
        beam(pt(0,38),pt(23,-5),6,gold,metal);
        beam(pt(23,-5),pt(0,-41),6,gold,metal);
        face([pt(0,28),pt(12,-4),pt(0,-30)],fire,M.glow);
      }
    }else{
      for(let j=0;j<3;j++)spin(0,y,z,(j%2?-.27:.23)*(1+j*.41),()=>{
        hoop(0,y,z,92+j*14,7,8,gold,metal,.24+j*.43);
        beam([0,y,z],[96+j*14,y,z],4,trim,metal);
        drum(92+j*14,y,z-8,10,16,fire,M.glow);
      });
      drum(0,y,z-26,14,26,fire,M.glow,31);
      drum(0,y,z,31,26,fire,M.glow,14);
    }
  }
  return model.finish();
}
