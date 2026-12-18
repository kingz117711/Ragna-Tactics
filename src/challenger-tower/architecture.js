import {halls} from './layout.js';
import {paint,random,palettes,tint,TAU} from './materials.js';

// Anchored scenery uses field projection at the feet, vertical pixels above
// them. All tall scenery sits on the far side of the walkable outline.
export function architecture(c,id,images){
  const hall=halls[id],p=palettes[id],rng=random(hall.seed+51);
  const {rect,poly,disc,line,mist,gradient,radial,finish}=paint(c);
  const {ink,metal,glow,stone,rim,light,cloth,deep}=p;
  const garden=id==='garden',forge=id==='forge',library=id==='orrery',crown=id==='crown';
  const lights=[],falls=[],flames=[];
  const edges=hall.outline.map(([x,y])=>[x,y/2]);

  const dark='#100e1d';
  const marble=c.createPattern(images.stone,'repeat');
  function local(x,y,s,fn){
    c.save();c.translate(x,y);c.scale(s,s);fn();c.restore();
  }
  function grain(x,y,w,h,opacity=.26){
    c.save();c.globalCompositeOperation='overlay';c.globalAlpha=opacity;
    rect(x,y,w,h,marble);c.restore();
  }
  function wall(w,h){
    rect(0,-h,w,h,tint(ink,.73));
    const count=Math.ceil(w/69),bw=w/count;
    for(let j=0;j<Math.floor(h/26);j++)for(let i=0;i<=count;i++){
      const x=bw*(i-j%2*.5),y=-26*(j+1);
      rect(x,y,bw-2,24,tint(stone,.52+.26*rng()));
      rect(x,y,bw-2,1.8,'#f8efd633');
    }
    grain(0,-h,w,h,.44);
    rect(0,-h,w,h,gradient(0,-h,0,0,'#0808159e','#15102c12','#100e1dd1'));
    for(const y of [-8,-45,-h+14]){
      rect(0,y-8,w,13,ink);rect(0,y-8,w,3,metal);rect(0,y+4,w,2,dark);
    }
  }
  function moulding(y,w,h,col=stone){
    rect(-w/2,y,w,h,gradient(-w/2,0,w/2,0,tint(col,.44),tint(col,1.12),tint(col,.92),tint(col,.52)));
    rect(-w/2,y,w,Math.min(3,h*.27),'#fff3c75e');
    rect(-w/2,y+h-1,w,2,'#100c1880');
    poly([[-w/2,y],[0,y-w*.118],[w/2,y]],tint(col,1.1));
  }
  function jewel(x,y,r,color){
    poly([[x,y-r*1.5],[x+r,y],[x,y+r*1.5],[x-r,y]],color,metal,2);
    poly([[x,y-r*1.28],[x+r*.7,y],[x,y+r*.41]],'#fffae68a');
  }
  function column(x,y,h,w,cap=true){
    local(x,y,1,()=>{
      mist(0,-5,w*1.04,'#09071ca6',w*.35);
      moulding(-h,w*.72,h,stone);
      for(let j=-2;j<=2;j++){
        rect(w*j*.117,-h+33,w*.046,h-64,'#110d294d');
        rect(w*j*.117,-h+33,w*.014,h-64,'#fff2ce55');
      }
      grain(-w*.35,-h,w*.7,h);
      for(const [v,k,d,color] of [[-18,1,18,ink],[-24,1.08,8,metal],[-41,.88,17,stone],[-46,.92,5,metal],[-h+24,.82,8,metal],[-h+7,.92,18,stone],[-h,1.12,11,ink],[-h-5,1.17,6,metal]])
        moulding(v,w*k,d,color);
      if(h>112){
        moulding(-h*.53,w*.79,11,ink);
        jewel(0,-h*.53+5,w*.15,glow);
      }
      if(cap){
        poly([[-w*.4,-h-8],[0,-h-w*.87],[w*.4,-h-8]],ink,metal,2);
        poly([[0,-h-w*.87],[w*.4,-h-8],[0,-h-3]],tint(stone,.85));
        disc(0,-h-w*.87,w*.065,metal);
      }
    });
  }
  function arch(w,h){
    c.beginPath();c.moveTo(-w/2,0);c.lineTo(-w/2,-h+w*.66);
    c.quadraticCurveTo(-w*.5,-h+w*.3,0,-h);
    c.quadraticCurveTo(w*.5,-h+w*.3,w/2,-h+w*.66);
    c.lineTo(w/2,0);c.closePath();
  }
  function rose(x,y,r,n=12){
    local(x,y,r/65,()=>{
      disc(0,0,70,ink,metal,4);disc(0,0,61,cloth,rim,2);
      radial(n,i=>{
        c.beginPath();c.moveTo(0,-59);c.quadraticCurveTo(25,-41,0,-9);
        c.quadraticCurveTo(-25,-41,0,-59);
        finish(i%2?p.glow:light,ink,3);
        poly([[0,-53],[6,-40],[0,-22],[-6,-40]],i%2?light:p.sky);
      });
      disc(0,0,20,metal,ink,4);disc(0,0,12,light);
      mist(0,0,103,glow+'66');
    });
  }
  function lancet(x,y,w,h){
    local(x,y,1,()=>{
      arch(w+26,h+19);finish(ink,tint(stone,1.15),6);
      arch(w+11,h+9);finish(dark,metal,3);
      arch(w,h);finish(gradient(0,-h,0,0,p.sky,garden?'#92eadb':'#6785af',light),ink,4);
      c.save();c.clip();
      for(let i=-6;i<=6;i++){
        for(const s of [-1,1])line([[i*28,0],[i*28+s*h*.57,-h]],'#160e334f',1.7);
      }
      for(const s of [-1,1]){
        rect(w*.16*s-3,-h,6,h,ink);
        rect(-w/2,-h*.39,w,5,ink);
      }
      c.restore();rose(0,-h+w*.44,w*.28,8);
      rect(-w*.61,0,w*1.22,8,metal);
      mist(0,-h*.48,w*.9,light+'51',h*.78);
    });
  }
  function flag(x,y,s){
    local(x,y,s,()=>{
      rect(-43,-4,86,6,metal);
      for(const j of [-1,1])disc(j*43,-1,5,light);
      poly([[-36,0],[36,0],[36,118],[0,154],[-36,118]],gradient(-36,0,36,0,tint(cloth,.66),tint(cloth,1.24),tint(cloth,.8),cloth,tint(cloth,.47)),metal,3);
      line([[-29,1],[-29,114],[0,143],[29,114],[29,1]],metal,1.5);
      jewel(0,73,12,metal);
      for(const s of [-1,1])for(let j=0;j<3;j++)
        poly([[s*9,76+j*8],[s*23,50+j*11],[s*20,70+j*10]],light);
      disc(0,40,5,light);
    });
  }
  function brazier(x,y,s){
    local(x,y,s,()=>{
      column(0,0,67,42,false);
      poly([[-27,-78],[-18,-63],[18,-63],[27,-78]],ink,metal,3);
      disc(0,-78,27,glow,metal,3,8);
      mist(0,-94,65,glow+'82');
    });
    flames.push([x,y-78*s,s]);
  }
  function gear(x,y,r,angle=0){
    local(x,y,r/100,()=>{
      c.rotate(angle);disc(0,3,91,'#201624',ink,12);
      radial(20,()=>{rect(-8,-100,16,23,tint(metal,.72));rect(-8,-100,16,3,metal);});
      disc(0,0,83,dark,metal,6);disc(0,0,69,ink,tint(metal,.78),12);
      radial(8,()=>{
        rect(-8,-70,16,69,tint(metal,.73));rect(-8,-70,3,61,metal);
        disc(0,-75,3,dark);
      });
      disc(0,0,27,ink,metal,5);disc(0,0,17,glow);disc(0,0,10,light);
      mist(0,0,52,glow+'7f');
    });
  }
  function chain(x,y,dx,dy,n,sag){
    const at=t=>[x+t*dx,y+t*dy+4*t*(1-t)*sag];
    for(let i=0;i<n;i++){
      const [a,b]=at(i/n),[u,v]=at((i+1)/n);
      local((a+u)/2,(b+v)/2,1,()=>{
        c.rotate(Math.atan2(v-b,u-a));
        const r=Math.hypot(u-a,v-b)*.72;
        disc(0,0,r,null,dark,7,i%2?3:7);
        disc(0,-1,r,null,'#90604e',3,i%2?3:7);
      });
    }
  }
  function shelf(x,y,w,h){
    local(x,y,1,()=>{
      rect(-w/2,-h,w,h,dark);
      for(let j=1;j<=Math.floor(h/39);j++){
        const base=-(j-1)*39;
        for(let a=-w/2+7;a<w/2-13;){
          const d=5+rng()*7,b=18+16*rng();
          const col=['#614757','#355079','#785144','#386f6c','#98545c','#6c5692'][Math.floor(rng()*6)];
          rect(a,base-b,d,b,col);rect(a,base-b,d,1.5,metal);
          rect(a+1,base-9,d-2,3,metal);rect(a,base-b,1,b,'#ffeab440');
          a+=d+1;
        }
        rect(-w/2,base-3,w,8,'#482a33');rect(-w/2,base-4,w,2,metal);
      }
      for(const s of [-1,1])rect(s*w/2-6,-h,12,h,'#563541');
      rect(-w/2,-h,w,h,gradient(0,-h,0,0,'#24113045','#2e0e2412','#140e2ad1'));
    });
  }
  function tree(x,y,s){
    local(x,y,s,()=>{
      const leaf=(u,v,size)=>{
        for(let i=0;i<160;i++){
          const a=rng()*TAU,d=rng()*size,b=u+d*Math.cos(a),h=v+d*Math.sin(a)*.6;
          const level=.78-(h-v)/size*.55+rng()*.45;
          disc(b,h,2+rng()*11,tint('#db7992',level),null,0,3+7*rng());
        }
        for(let i=0;i<53;i++){
          const a=rng()*TAU,d=rng()*size;
          disc(u+d*Math.cos(a),v+d*Math.sin(a)*.54,2+rng()*3,'#ffe7d9bf',null,0,2.6);
        }
      };
      for(let j=0;j<7;j++){
        const u=-102+j*34,v=-184-rng()*85+Math.abs(u)*.46;
        const pts=[[0,0],[-16,-68],[u*.26,-124],[u*.79,v+36],[u,v]];
        line(pts,'#292533',14);line(pts,'#604044',7);
        leaf(u,v,47+rng()*27);
      }
      leaf(-31,-265,83);leaf(67,-240,68);
    });
  }
  function cataract(x,y,w,h,left,base,slope){
    const stream=gradient(x,0,x+w,0,'#386f86','#9affea','#48b7c6','#9affee','#357590');
    rect(x,y,w,h,stream);
    for(let j=0;j<62;j++){
      const a=rng()*w;
      rect(x+a,y,rng()*3+.4,h*(.25+rng()*.75),'#dffffb58');
    }
    for(let j=0;j<68;j++)disc(x+rng()*w,y+h-rng()*12,3+rng()*13,'#d4fff58a');
    mist(x+w/2,y+h,w,'#69ffefb8',45);
    falls.push([left+x,base+y,w,h,left,slope]);
  }
  function sky(){
    rect(-1150,-800,2300,1600,gradient(0,-650,0,550,deep,p.sky,deep,ink));
    if(!forge){
      for(let i=0;i<480;i++)disc(rng()*2200-1100,-rng()*700,1.2*rng(),light+'b8');
      for(let i=0;i<90;i++)mist(rng()*2200-1100,-500+rng()*300,60+rng()*176,light+'10',rng()*70+10);
    }
    if(crown){
      mist(0,-464,333,'#ff364ba1');
      radialSky();
    }
    if(garden)for(let i=0;i<2400;i++){
      const x=rng()*2100-1050,y=rng()*1200-600;
      line([[x,y],[x+rng()*90,y]],rng()<.2?'#b8eeff51':'#18466873',rng()*3);
    }
    if(forge){
      rect(-1050,-630,2100,960,gradient(0,-600,0,-300,deep,'#7c2730','#ff7530'));
      for(let i=0;i<115;i++){
        const x=rng()*2100-1050,y=-330-rng()*290;
        mist(x,y,45+rng()*145,rng()<.7?'#130c255c':'#f35e262c',25+rng()*65);
      }
      for(let i=0;i<470;i++){
        const x=rng()*2100-1050,y=-340-rng()*250;
        line([[x,y],[x+2,y-2-rng()*7]],rng()<.6?'#ffa63283':'#ffc88ad9',1+rng());
      }
    }
    for(let j=0;j<70;j++){
      const x=-1100+2200*rng(),y=-328+rng()*179,w=25+rng()*61,h=rng()*220;
      rect(x,y-h,w,710,tint(ink,.64+rng()*.29));
      if(forge){
        rect(x-4,y-h-9,w+8,12,deep);
        rect(x-3,y-h-12,w+6,3,glow);
        mist(x+w/2,y-h-14,w,'#f34a20a0');
      }else poly([[x,y-h],[x+w*.5,y-h-w],[x+w,y-h]],deep);
      for(let i=0;i<9;i++)rect(x+w*.4,y-h+12+i*24,6,12,glow+'47');
    }
    for(let s of [-1,1])for(let j=0;j<4;j++)column(s*(665+132*j),120+j*90,500,104);
  }
  function radialSky(){
    local(0,-458,1,()=>{
      radial(70,()=>poly([[-3,-77],[0,-90-rng()*142],[3,-77]],'#ffab693b'));
      disc(0,0,94,'#f34646',light,2);disc(0,0,85,'#180e20',light,6);
      disc(0,0,110,null,metal,1);disc(0,0,126,null,metal,1);
    });
  }
  function background(){
    sky();
    // Lower well and buttresses below the fighting surface.
    const outside=edges.map(([x,y])=>[x*1.06,y*1.06]);
    for(let i=0;i<outside.length;i++){
      const [a,b]=outside[i],[u,v]=outside[(i+1)%outside.length];
      if(u>=a)continue;
      poly([[a,b],[u,v],[u,v+400],[a,b+400]],gradient(a,b,a,b+262,tint(stone,.63),ink,deep),ink,2);
      for(let k=0;k<5;k++)line([[a,b+22*k],[u,v+22*k]],'#110d218c',2);
      const n=Math.max(1,Math.floor((a-u)/57));
      for(let k=0;k<n;k++){
        const t=(k+.5)/n,x=a+(u-a)*t,y=b+(v-b)*t;
        line([[x,y+42],[x,y+323]],ink,4);
        if(k%2)line([[x,y+70],[x,y+219]],glow+'7c',5);
      }
    }
    // Facades follow the far perimeter rather than a flat backdrop.
    for(let i=0;i<outside.length;i++){
      const [a,b]=outside[i],[u,v]=outside[(i+1)%outside.length];
      if(u-a<8)continue;
      const w=u-a,h=crown?102:garden?154:forge?204:253;
      c.save();c.transform(1,(v-b)/w,0,1,a,b);
      if(!crown||Math.abs(a+u)>380){
        c.save();c.beginPath();c.rect(0,-h,w,h);c.clip();wall(w,h);c.restore();
        const count=Math.max(1,Math.round(w/154));
        for(let j=0;j<count;j++){
          const x=(j+.5)*w/count;
          if(Math.abs(a+x)<113)continue;
          if(library)shelf(x,-15,w/count-10,h-34);
          else if(forge){
            rect(x-39,-167,78,145,dark);
            for(let k=-2;k<=2;k++)rect(x+14*k-3,-152,7,113,glow);
            gear(x,-96,52,.32);
          }else if(garden)cataract(x-w/count*.37,-h+29,w/count*.74,h-33,a,b,(v-b)/w);
          else if(!crown)lancet(x,-44,Math.min(w/count*.62,91),181);
          else flag(x,-134,.72);
        }
      }
      c.restore();
    }
    if(!crown){
      for(const s of [-1,1]){
        if(garden){tree(s*468,-188,1.14);tree(s*658,-94,.98);}
        else if(forge){
          for(let k=0;k<4;k++){
            const x=s*(430+k*51);
            rect(x-18,-510,36,422,gradient(x-18,0,x+18,0,ink,metal,stone,dark));
            for(let j=0;j<6;j++)rect(x-20,-480+j*67,40,7,ink);
          }
          gear(s*454,-279,123,.3);gear(s*608,-221,72);
        }
        else for(let j=0;j<3;j++){
          const x=s*(219+j*170);
          column(x,[-238,-214,-145][j],263,54);
          if(!library&&j===1)flag(x,-427,.91);
        }
      }
    }else{
      for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const x=(310+i*83)*s;
          column(x,-226+37*i,248-i*22,65);
          if(i%2===0)flag(x,-420+58*i,.85);
        }
        chain(139*s,-485,511*s,202,23,154);
      }
    }
    if(forge)for(const s of [-1,1])chain(90*s,-497,610*s,318,26,139);
    stairs(-1);gate();
    for(const s of [-1,1]){
      column(666*s,2,239,80);
      if(!garden)flag(666*s,-190,.86);
      if(library){shelf(s*756,78,101,413);column(813*s,110,442,52);}
      if(garden)cataract(s*714-41,-98,82,204);
      if(forge)gear(s*711,-48,91);
      if(!crown&&!forge)chain(651*s,-217,212*s,-182,14,84);
    }
  }
  function stairs(side){
    for(let i=side>0?0:12;i>=0&&i<=12;i+=side){
      const y=side*(221+9*i),w=112+i*2.5;
      rect(-w,y,w*2,12,tint(stone,.86-i*.022));
      rect(-w,y,w*2,3,rim);rect(-w,y+7,w*2,5,ink);
      if(!garden&&!forge){
        rect(-70,y,140,11,cloth);rect(-70,y+7,140,4,'#13092288');
        for(const s of [-1,1])rect(s*64,y,3,10,metal);
      }
      for(const s of [-1,1])mouldAt(s*w,y,24,12);
    }
  }
  function mouldAt(x,y,w,h){local(x,y,1,()=>moulding(0,w,h));}
  function gate(){
    if(library){
      local(0,-379,1,()=>{
        mist(0,0,213,'#8471ffd1');
        disc(0,0,144,p.sky,metal,7);
        for(let j=0;j<6;j++){
          c.rotate(TAU/12);
          disc(0,0,141,null,light,1.7,50);
          disc(0,-122,7,glow,metal,3);
        }
        radial(60,i=>rect(-1.5,-139,3,i%5?6:16,metal));
        disc(0,0,74,deep,metal,6);rose(0,0,63,10);
      });
    }else if(!crown){
      local(0,-316,1,()=>{
        arch(225,202);finish(ink,metal,8);
        arch(189,187);finish(gradient(0,-196,0,0,deep,p.sky,glow),rim,6);
        if(forge)gear(0,-82,74);
        else if(garden){
          disc(0,-78,70,deep,metal,7);disc(0,-78,63,glow,stone,5);
          mist(0,-76,91,'#ffffff9e');
        }else rose(0,-99,70,12);
      });
    }else{
      local(0,-316,1,()=>{
        for(const s of [-1,1])for(let i=0;i<6;i++){
          const x=s*(45+i*13),h=115-i*13;
          poly([[x,-35],[x+s*(42+i*10),-h-49],[x+s*24,-19]],ink,metal,3);
        }
        moulding(-34,136,30,ink);moulding(-41,147,9,metal);
        rect(-41,-120,82,99,cloth);jewel(0,-101,31,metal);jewel(0,-101,21,glow);
      });
    }
    for(const s of [-1,1]){
      column(s*126,-288,189,57);
      if(!garden)flag(s*130,-438,.7);
      brazier(s*147,-231,.88);
    }
  }
  function foreground(){
    // Cutaway lip. Keep the center of the near edge open for the entry stair.
    for(let i=0;i<edges.length;i++){
      const a=edges[i],b=edges[(i+1)%edges.length];
      if((a[1]+b[1])<12)continue;
      const n=Math.max(2,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/51));
      const pt=(t,y)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])+y];
      for(let j=0;j<n;j++){
        const t=j/n,u=(j+1)/n;
        if(Math.abs(pt((t+u)/2,0)[0])<106)continue;
        poly([pt(t,0),pt(u,0),pt(u,29),pt(t,29)],ink,dark,2);
        poly([pt(t,-10),pt(u,-10),pt(u,2),pt(t,2)],tint(stone,.77+.28*rng()),ink,1.5);
        line([pt(t,4),pt(u,4)],metal,2);
        if(j%2===0)jewel(...pt((t+u)/2,17),5,metal);
      }
    }
    stairs(1);
    for(const s of [-1,1]){
      brazier(s*154,274,.78);
      brazier(s*607,87,.86);
      column(s*472,242,66,77,false);
      if(garden){
        tree(s*791,339,1.42);
        for(let j=0;j<40;j++){
          const x=s*(449+rng()*131),y=238+rng()*33;
          poly([[x,y],[x-13,y-24],[x+9,y-4],[x+23,y-22],[x+8,y+3]],rng()>.5?'#436853':'#65935f');
        }
      }else if(forge){
        gear(s*561,303,116);gear(s*724,245,79);
        chain(s*488,192,s*339,27,19,132);
      }else if(library){
        shelf(s*664,356,254,180);
        column(s*530,367,180,54);
      }else{
        column(s*717,344,248,102);flag(s*717,157,1.17);
        chain(s*478,186,s*230,5,12,82);
      }
      for(const x of [268,375,548])lights.push([x*s,251-(x-268)*.22,glow]);
    }
    if(garden)for(const s of [-1,1])for(let i=0;i<19;i++){
      const u=s*(198+i*17),base=265-Math.max(0,Math.abs(u)-290)*.31;
      const n=4+Math.floor(8*rng());
      let last=[u,base];
      for(let j=0;j<n;j++){
        const x=u+5*Math.sin(i+j),y=base+j*9,d=j%2?1:-1;
        line([last,[x,y]],'#294635',2);
        poly([[x,y],[x+d*10,y-1],[x+d*14,y+11],[x+d*2,y+6]],j<4?'#689751':'#366758','#2a513b',.8);
        if(rng()<.17)disc(x,y,3,'#ffaab5');
        last=[x,y];
      }
    }
    grain(-1000,240,2000,343,.19);
  }
  function effects(ctx,t,open){
    const {mist,disc,line,poly}=paint(ctx);
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const [x,base,w,h,left,slope] of falls)for(let i=0;i<25;i++){
      const xx=x+(i*.38197%1)*w, y=base+(xx-left)*slope, v=(t*.74+i*.682)%1;
      line([[xx,y+v*h],[xx,y+Math.min(h,v*h+22)]],'#90f7ff59',1+i%3);
    }
    if(library)for(let i=0;i<4;i++){
      const a=t*.23+i*TAU/4;
      const x=Math.cos(a)*103,y=-379+Math.sin(a)*103;
      mist(x,y,18,'#9fb8ffba');disc(x,y,4,light);
    }
    if(forge)for(const s of [-1,1])for(let i=0;i<27;i++){
      const d=(i*.618+t*.25)%1,x=s*(453+(i%4)*52+16*Math.sin(t+i)*d);
      mist(x,-503-115*d,14+d*42,'#ffb49424',18+d*24);
    }
    for(const [x,y,color] of lights){
      mist(x,y,15,color+'52');disc(x,y,2.7,light);
    }
    for(const [x,y,s] of flames){
      const fire=garden?'#54ffd1':library?'#739dff':crown?'#ff2850':'#ff8422';
      mist(x,y-21,71*s,fire+'9e');
      for(let j=0;j<7;j++){
        const a=5*t+j*4+x,h=s*(32+Math.cos(a)*13+j*2);
        const u=x+(j-3)*5*s;
        ctx.beginPath();ctx.moveTo(u-9*s,y);
        ctx.bezierCurveTo(u-17*s,y-h*.53,u+6*s,y-h*.5,u+Math.sin(a*.7)*11,y-h);
        ctx.bezierCurveTo(u+5,y-h*.58,u+18*s,y-h*.33,u+6*s,y);
        ctx.fillStyle=fire+'b8';ctx.fill();
      }
      mist(x,y-11,28,light+'db');
    }
    if(!forge&&!crown){
      for(const s of [-1,1]){
        const x=s*(garden?372:314);
        poly([[x-38,-474],[x+18,-474],[x-s*333+140,123],[x-s*333-96,123]],'#ffecbf09');
      }
    }
    // Ascent opens visually only when the caller supplies a cleared state.
    const gate=open?'#60ffc4':glow;
    mist(0,-325,94,gate+(open?'aa':'40'));
    if(open){
      mist(0,-206,135,'#52eaba9e',43);
      for(let i=0;i<3;i++){
        const y=-204+i*16-8*Math.sin(3*t);
        line([[-24,y+10],[0,y],[24,y+10]],'#acffdf',4);
      }
      disc(0,-333,39,'#59dfd961',light,3,55);
      for(let i=0;i<24;i++){
        const a=i*TAU/24+t;disc(40*Math.cos(a),-333+55*Math.sin(a),2.5,light);
      }
    }
    for(let i=0;i<106;i++){
      const x=Math.sin(i*524.87)*823+16*Math.sin(t*.56+i*7);
      const y=((i*52.771+t*(garden?19:-16-i%16))%908+908)%908-505;
      if(Math.abs(x)<430&&Math.abs(y)<187)continue;
      const r=1.7+1.4*Math.sin(t*1.7+i);
      if(garden)disc(x,y,r+1,'#ffb0c7b5',null,0,r*.55);
      else{mist(x,y,r*4,glow+'60');disc(x,y,r*.67,light+'d0');}
    }
    ctx.restore();
  }
  return {background,foreground,effects};
}
