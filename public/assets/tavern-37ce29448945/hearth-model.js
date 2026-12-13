// Local dimensions are in room units. The shared character bank uses floor y=2.
function buildHearthHall() {
  const vertices=[], lights=[], seats=[], obstacles=[];
  const oak=0x955137, walnut=0x552d28, dark=0x321d20, brass=0xd99a47, gold=0xffd684;
  const linen=0xffedbb, jade=0x157071, red=0xab2740, stone=0x83605a;
  const tau=2*Math.PI;
  let seed=135, cut=0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const ao=document.createElement('canvas');
  ao.width=ao.height=1024;
  const ink=ao.getContext('2d');
  ink.fillStyle='white';ink.fillRect(0,0,ao.width,ao.height);
  function shadow(x,z,w,d,strength=.7){
    ink.save();ink.translate(512+x*32,512+z*32);ink.scale(w*32,d*32);
    const shade=ink.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(0,0,0,'+strength+')');shade.addColorStop(1,'transparent');
    ink.fillStyle=shade;ink.fillRect(-1,-1,2,2);ink.restore();
  }
  function block(x,z,rx,rz){
    obstacles.push({x:130+x,z:170+z,rx,rz});
    shadow(x,z,rx*1.6+.6,rz*1.6+.6);
  }
  // RGB occupies the classic mesh's uv and brightness fields. Pack wall and
  // surface type into one integer to keep the shared vertex layout.
  function face(points,color,material=0,gain=1){
    const [a,b,c]=points;
    const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((v,i)=>v-a[i]);
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...n)||1;
    const data=[color>>16,(color>>8)&255,color&255].map(k=>k*gain/255).concat(n.map(k=>k/len),cut*10+material);
    for(const i of points.length===4?[0,1,2,0,2,3]:[0,1,2]){
      const [px,py,pz]=points[i];vertices.push(px+130,py+2,pz+170,...data);
    }
  }
  function box(x,y,z,w,h,d,color,mat=0,angle=0,gain=1){
    const co=Math.cos(angle),si=Math.sin(angle);
    const p=[];
    for(const j of [-1,1])for(const k of [-1,1])for(const i of [-1,1])
      p.push([x+(co*i*w-si*j*h)/2,y+(si*i*w+co*j*h)/2,z+k*d/2]);
    for(const ids of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]])
      face(ids.map(i=>p[i]),color,mat,gain);
  }
  function round(x,y,z,r,top,h,color,mat=0,sides=12){
    const ring=(i,b)=>[x+Math.cos(tau*i/sides)*(b?top:r),y+b*h,z+Math.sin(tau*i/sides)*(b?top:r)];
    for(let i=0;i<sides;i++){
      face([ring(i,0),ring(i+1,0),ring(i+1,1),ring(i,1)],color,mat);
      if(top)face([[x,y+h,z],ring(i,1),ring(i+1,1)],color,mat);
    }
  }
  function candle(x,y,z,h=.36){
    round(x,y,z,.15,.11,.055,brass,3);
    round(x,y+.055,z,.074,.07,h,linen);
    round(x,y+h+.05,z,.05,0,.18,0xffdf6f,4);
    lights.push([x,y+h+.13,z,.55,cut]);
  }
  function bottle(x,y,z,size=1){
    const col=[0x328778,0x7f2536,0x427886,0x63543d][Math.floor(rand()*4)];
    const r=.115*size;
    round(x,y,z,r,r,.36*size,col,3,8);
    round(x,y+.36*size,z,r,r*.42,.105*size,col,3,8);
    round(x,y+.46*size,z,r*.42,r*.42,.17*size,col,3,8);
    round(x,y+.62*size,z,r*.54,r*.54,.06*size,brass,3,8);
    round(x,y+.1*size,z,r*1.02,r*1.02,.145*size,linen,0,8);
  }
  function mug(x,y,z){
    round(x,y,z,.13,.15,.31,oak,1);
    for(const j of [.025,.25])round(x,y+j,z,.151,.151,.045,brass,3);
    round(x,y+.305,z,.14,.127,.023,linen);
    box(x+.17,y+.16,z,.09,.16,.055,brass,3);
  }
  function plant(x,y,z,r){
    round(x,y,z,r*.59,r*.86,r*1.2,0xb55c44);
    round(x,y+r*1.13,z,r*.95,r*.95,r*.17,brass,3);
    for(let i=0;i<22;i++){
      const a=i*2.4,dx=Math.cos(a)*r,dz=Math.sin(a)*r,h=y+r*(1.7+rand()*1.45);
      const p=[x,y+r,z],q=[x+dx*.8,h,z+dz*.8],t=[x+dx*1.5,h-r*.45,z+dz*1.5];
      for(const k of [-.27,.27]){
        const edge=[q[0]+k*dz,h-r*.31,q[2]-k*dx];
        face([p,q,edge],0x539558,0,1+k);face([q,t,edge],0x81b655,0,1+k);
      }
    }
  }
  function barrel(x,z,y=0){
    if(!y)block(x,z,.61,.61);
    for(const [h,b,t] of [[0,.51,.63],[.78,.63,.51]])round(x,y+h,z,b,t,.78,oak,1);
    for(const h of [.1,.39,1.12,1.41]){
      const r=h<.3||h>1.2?.56:.61;
      round(x,y+h,z,r,r,.09,0x604b42,3);
    }
    round(x,y+1.56,z,.47,.47,.02,walnut,1);
  }
  // Pegged oak boards and a woven carpet with a stepped diamond border.
  for(let i=-25;i<26;i++){
    for(let j=-4;j<=4;j++){
      const x=j*5.1+(i%3)*1.7,z=i*.56;
      box(x,-.084,z,5.087,.165,.548,oak,1,0,.72+rand()*.36);
      for(const dz of [-.14,.14])box(x-2.44,0,z+dz,.035,.004,.035,dark);
    }
  }
  for(const [k,color] of [[0,0x551e2c],[.12,brass],[.18,0x642336],[.52,brass],[.57,0x8c2839],[.68,0x9e3540]])
    box(0,.012+k*.022,1,10.5-k*2,.022,7.7-k*2,color,2);
  for(const s of [-1,1]){
    for(let i=-12;i<=12;i++)diamond(i*.4,1+3.52*s,.115);
    for(let i=-8;i<=8;i++)diamond(4.92*s,1+i*.4,.115);
  }
  function diamond(x,z,r){
    face([[x-r,.043,z],[x,.043,z-r],[x+r,.043,z],[x,.043,z+r]],gold);
  }
  // Indigo runner in the central aisle, with a gold woven border.
  for(const [w,c,y] of [[4.08,walnut,.009],[3.95,brass,.013],[3.82,0x173e53,.017],[3.38,brass,.021],[3.31,0x235063,.025]])
    box(0,y,8.94,w,.01,8.12,c,2);
  for(let i=0;i<20;i++)for(const j of [-1,1])diamond(j*1.81,5.16+.39*i,.082);
  for(let i=0;i<4;i++){
    const d=.86-i*.22;
    face([[-d,.04+i*.001,7.66],[0,.04+i*.001,7.66-d],[d,.04+i*.001,7.66],[0,.04+i*.001,7.66+d]],i%2?jade:brass);
  }
  // Cutaway half-timber walls. Each wall disappears from its outside view.
  function wall(side,sign){
    cut=side?(sign>0?1:2):(sign>0?3:4);
    const panel=(x,y,z,w,h,d,col,mat=1,gain=1)=>side?
      box(sign*(12.95-z),y,x,d,h,w,col,mat,0,gain):
      box(x,y,(sign===1?13:-7.25)-sign*z,w,h,d,col,mat,0,gain);
    panel(0,4,0,27,9,.24,0xbe8d6d,2);
    for(let i=-19;i<=19;i++)panel(i*.66,.94,.15,.64,1.88,.12,walnut,1,.9+rand()*.3);
    for(const y of [.14,1.86,5.85,7.7]){
      panel(0,y,.26,26,.26,.32,walnut);
      panel(0,y+.135,.32,26,.055,.3,oak);
    }
    for(let i=-4;i<=4;i++){
      const x=3.12*i;
      panel(x,4,.255,.31,8,.4,walnut);
      for(const y of [.45,1.95,5.5])panel(x,y,.275,.43,.12,.49,brass,3);
    }
  }
  for(const side of [false,true])for(const s of [1,-1])wall(side,s);
  cut=4;
  // Leaded glass framed with a peaked arch, gathered velvet and gold tiebacks.
  function windowBay(x){
    box(x,3.64,-6.91,2.56,4.12,.24,dark);
    box(x,3.65,-6.77,2.27,3.84,.08,0x87dcec,5);
    for(let i=-2;i<=2;i++)box(x+i*.48,3.65,-6.68,.046,3.85,.08,walnut);
    for(let i=-3;i<=3;i++)box(x,3.65+i*.55,-6.68,2.35,.046,.08,walnut);
    for(const s of [-1,1]){
      box(x+s*.65,5.4,-6.65,1.7,.19,.29,oak,1,-s*.67);
      for(let j=0;j<6;j++){
        const color=j%2?0x8c2240:0xb6374c;
        box(x+s*(1.01+j*.095),4.5,-6.43-j%2*.08,.14,2.81,.2,color,2,s*.13);
        box(x+s*(1.08+j*.085),2.19,-6.43-j%2*.08,.13,1.8,.2,color,2,-s*.14);
      }
      box(x+s*1.39,3.09,-6.4,.59,.18,.64,brass,3);
    }
    box(x,1.61,-6.63,2.94,.17,.7,oak,1);
    box(x,5.87,-6.41,3.18,.15,.27,brass,3);
  }
  windowBay(-.68);windowBay(8.24);windowBay(-9.22);
  // Pendant lamps are attached to the rear beams and disappear with that wall.
  function lantern(x,y,z){
    box(x,y+1.47,z,.045,2.28,.045,dark);
    round(x,y-.52,z,.14,.36,.18,brass,3,8);
    round(x,y-.34,z,.3,.3,.68,0xffaf4c,4,8);
    round(x,y+.34,z,.42,.18,.23,walnut,1,8);
    for(const h of [-.35,.33])round(x,y+h,z,.37,.37,.062,brass,3,8);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      box(x+.307*Math.cos(a),y,z+.307*Math.sin(a),.045,.68,.045,walnut);
    }
    lights.push([x,y,z+.34,1.46,cut]);
  }
  for(const x of [-7.24,1.26,7.03])lantern(x,4.24,-5.3);
  // Small illustrated inn signs flank the two window bays.
  for(const x of [-11.48,11.04]){
    box(x,3.58,-6.68,1.68,2.89,.22,walnut,1);
    box(x,3.58,-6.54,1.5,2.72,.12,brass,3);
    box(x,3.58,-6.45,1.36,2.56,.1,jade,2);
    for(const side of [-1,1])for(let j=0;j<4;j++)
      box(x+side*(.26+.054*j),3.26+.16*j,-6.37,.13,.32,.06,gold,3,side*.8);
    box(x,3.91,-6.37,.37,.37,.08,gold,3,.785);
    box(x,3.91,-6.29,.21,.21,.08,red,2,.785);
  }
  // Fireplace with voussoirs, a deep lintel, tiled hearth and crossed logs.
  const fireX=-4.8;
  block(fireX,-6.03,2.16,1.18);
  box(fireX,4,-6.55,4.35,8,1.25,0x422e32,2);
  for(let j=0;j<13;j++)for(let i=-2;i<=2;i++)
    box(fireX+i*.873,3.1+j*.42,-5.93,.855,.403,.23,stone,2,0,.84+rand()*.35);
  box(fireX,1.28,-5.87,3.3,2.53,.12,0x210f19);
  for(const s of [-1,1])for(let j=0;j<4;j++)
    box(fireX+s*1.79,j*.46+.23,-5.59,.82,.438,.94,stone,2,0,.85+rand()*.32);
  for(let i=-6;i<=6;i++){
    const a=i*.177;
    box(fireX+1.72*Math.sin(a),1.17+1.38*Math.cos(a),-5.58,.32,i===0?.93:.75,.94,0xb88a68,2,-a,.89+rand()*.27);
  }
  for(const [y,w,h,col] of [[.13,4.8,.26,stone],[3,4.65,.34,walnut],[3.21,4.9,.12,oak],[3.04,4.7,.045,brass]])
    box(fireX,y,-5.71,w,h,y<1?2.32:1.55,col,y<1?2:1);
  for(const a of [-.16,.12])box(fireX,.49,-5.28,2.43,.24,.5,walnut,1,a);
  box(fireX,.42,-4.81,2.48,.19,.21,0x512f28,1,-.046);
  for(const s of [-1,1]){
    box(fireX+1.17*s,.47,-4.76,.085,.49,.13,dark);
    box(fireX+1.17*s,.75,-4.76,.15,.15,.15,brass,3,.785);
  }
  for(let i=-4;i<=4;i++)round(fireX+i*.225,.28,-5.02,.17,.12,.18+rand()*.12,0xc84824,4,7);
  for(const s of [-1,1]){
    candle(fireX+s*1.6,3.27,-5.32,.61);candle(fireX+s*1.21,3.27,-5.32,.34);
    box(fireX+s*.42,4.67,-5.66,.13,2.45,.1,brass,3,s*.75);
  }
  for(const [r,col,z] of [[.82,brass,-5.5],[.72,jade,-5.4],[.37,gold,-5.32],[.21,red,-5.26]])
    box(fireX,4.64,z,r*1.4,r*1.4,.12,col,0,.785);
  // Apothecary shelves and a brass-railed bar.
  box(4.37,3.27,-6.73,5.04,4,.4,dark);
  for(let j=0;j<4;j++){
    const y=1.59+j*.94;
    box(4.37,y,-6.42,5.21,.14,.73,oak,1);
    for(let i=0;i<14;i++)if(rand()>.32)bottle(2.19+i*.335,y+.07,-6.32,.75+rand()*.41);
  }
  for(let j=0;j<4;j++)box(1.88+1.67*j,3.27,-6.33,.15,4.09,.53,walnut,1);
  cut=0;
  block(4.6,-4.1,3.22,.64);
  box(4.6,.82,-4.1,6.26,1.64,1.05,walnut,1);
  for(let i=0;i<19;i++)box(1.67+i*.325,.81,-3.56,.312,1.47,.09,oak,1,0,.69+rand()*.3);
  for(const y of [.17,1.5])box(4.6,y,-3.5,6.36,.11,.12,brass,3);
  box(4.6,1.7,-4.1,6.57,.2,1.43,oak,1);
  for(const x of [2,6.5,6.83,7.24])bottle(x,1.8,-4.02,1.1);
  for(const x of [3,3.45,5.36])mug(x,1.8,-3.74);
  candle(2.53,1.8,-4);candle(5.9,1.8,-4);
  for(const x of [-10.45,-9.09,10.38])barrel(x,-5.72);
  barrel(-9.77,-5.72,1.58);barrel(11.21,-4.43);
  for(const [x,z] of [[-11.5,-3.72],[-1.86,-5.72],[10.22,-4.32],[-11.34,4.85],[11.39,4.6],[-10.8,10.1],[10.75,10.17]]){
    plant(x,0,z,.62);block(x,z,.66,.66);
  }
  function stool(id,zone,x,z,dx,dz,h=.93){
    seats.push({id,zone,x:x+130,z:z+170,dx,dz,h,rx:.51,rz:.51});
    block(x,z,.51,.51);
    shadow(x,z,.79,.79,.65);
    for(const i of [-.31,.31])for(const j of [-.31,.31]){
      box(x+i,h/2,z+j,.15,h,.15,walnut,1);
      box(x+i,.18,z+j,.17,.1,.17,brass,3);
    }
    round(x,h-.23,z,.56,.56,.16,oak,1);
    const cloth=zone==='Bar'?0x993446:zone==='Feast'?jade:0x25606b;
    round(x,h-.07,z,.55,.49,.095,cloth,2,20);
    round(x,h-.115,z,.565,.565,.04,brass,3);
  }
  // Keep the stool directly behind the party available for manual use.
  for(const [i,x] of [3.78,2.16,5.4,7.02].entries())
    stool('bar-'+(i+1),'Bar',x,-2.52,0,-1,1.3);
  function table(x,z,w,d){
    block(x,z,w/2,d/2);
    for(const i of [-1,1])for(const j of [-1,1]){
      const a=x+i*(w/2-.31),b=z+j*(d/2-.3);
      shadow(a,b,.56,.56);
      box(a,.63,b,.23,1.26,.23,walnut,1);
      for(const y of [.15,1])box(a,y,b,.29,.12,.29,brass,3);
    }
    box(x,1.1,z,w-.21,.26,d-.2,walnut,1);
    box(x,1.21,z,w-.1,.06,d-.08,brass,3);
    for(let j=-2;j<=2;j++)box(x,1.34,z+j*d/5,w,.19,d/5-.014,oak,1,0,.94+rand()*.14);
  }
  const zTop=1.44;
  table(0,1,5.65,2.13);
  for(const [i,x] of [-1.95,1.95,0].entries())stool('table-a-'+(i+1),'Feast',x,-.87,0,1);
  for(const s of [-1,1]){
    stool(s<0?'table-a-4':'table-a-5','Feast',s*3.78,.58,-s,.91);
    stool(s<0?'table-a-6':'table-a-7','Feast',s*1.57,2.96,-s*.42,-1);
    // Leave a direct aisle on each side of the feast table. Each window
    // table has a clear approach from both the aisle and the outside wall.
    const x=s*8.19, z=.64, side=s<0?'west':'east';
    table(x,z,2.63,1.92);
    // Glazed bud vase and seasonal flowers at the window tables.
    round(x,1.44,z,.145,.19,.23,jade,3);
    round(x,1.67,z,.19,.09,.13,jade,3);
    for(let i=0;i<5;i++){
      const u=x+.14*Math.cos(i*2.4),v=z+.14*Math.sin(i*2.4);
      const h=1.94+i*.042;
      box((x+u)/2,(1.75+h)/2,v,.026,h-1.75,.033,0x598843,0,-(u-x)*2);
      round(u,h,v,.046,.124,.106,i%2?red:linen);
      round(u,h+.105,v,.075,.056,.038,brass);
    }
    candle(x-.43,zTop,z+.22,.52);
    mug(x+.83,zTop,z+.47);bottle(x-.86,zTop,z-.35);
    mug(x+.58,zTop,z-.52);
    for(const j of [-1,1])stool(side+'-'+(j+2),'Window',x,z+j*1.89,0,-j);
    stool(side+'-2','Window',x+s*2.18,z,-s,.3);

    const a=s*6.48, b=7.65;
    const zone=s<0?'Games':'Charts';
    table(a,b,4.28,2.02);
    for(const j of [-1,1]){
      for(const k of [-1,1]){
        const id=(j+1)+(k===1?2:1);
        stool(zone+'-'+id,zone,a+j*1.22,b+k*1.92,-j*.24,-k);
      }
      mug(a+j*1.7,zTop,b+j*.56);
    }
    candle(a+s*1.51,zTop,b-.22,.48);
    bottle(a-s*1.42,zTop,b+.25);
    if(s<0)gameBoard(a,b);
    else charts(a,b);
  }
  function gameBoard(x,z){
    box(x,1.477,z,1.64,.075,1.64,walnut,1);
    box(x,1.52,z,1.53,.024,1.53,brass,3);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const a=x+(i-3.5)*.18,b=z+(j-3.5)*.18;
      box(a,1.54,b,.181,.02,.181,(i+j)%2?0x5e3027:0xf5cb89);
      if((i+j)%2&&((j===0||j===7)||((i*7+j*13)%9<3)))
        round(a,1.55,b,.077,.068,.076,j<4?red:linen,0,8);
    }
  }
  function charts(x,z){
    box(x,1.46,z,1.84,.04,1.37,0xf5d195,2);
    for(const side of [-1,1])box(x+side*.9,1.53,z,.15,.17,1.48,0xe5b479,2);
    for(let i=0;i<17;i++){
      const a=x-.67+i*.074,b=z+.24*Math.sin(i*.44);
      round(a,1.48,b,.023,.023,.01,walnut,0,6);
      if(i%8===0)round(a,1.48,b,.065,.055,.028,red);
    }
    round(x+.48,1.48,z-.35,.2,.2,.056,brass,3);
    round(x+.48,1.54,z-.35,.16,.16,.012,jade);
    face([[x+.48,1.56,z-.49],[x+.42,1.56,z-.28],[x+.54,1.56,z-.28]],gold);
  }
  for(const [x,z] of [[-2.17,.78],[2.17,.78],[-1.37,1.5],[1.44,1.47]]){
    round(x,1.44,z,.31,.38,.06,linen);
    round(x,1.5,z,.28,.24,.05,0xc88c46);
    if(x<0){
      round(x,1.55,z,.27,.21,.14,0xe89039);
      round(x,1.69,z,.21,.13,.05,0xffb861);
      for(let j=-1;j<=1;j++)box(x+j*.11,1.741,z,.04,.012,.19,linen);
    }else{
      for(let j=0;j<5;j++){
        const a=x+.145*Math.cos(j*1.5),b=z+.145*Math.sin(j*1.5);
        const col=[red,0xb0c245,0xff8533,0xbb2433,0x792342][j];
        round(a,1.55,b,.075,.114,.103,col);
        round(a,1.65,b,.114,.065,.075,col);
      }
    }
  }
  for(const x of [-1.61,1.16,2.51,-2.57])mug(x,1.44,x*x>4?1.65:.34);
  box(0,1.45,1,1.28,.021,2.19,jade,2);
  for(const s of [-1,1]){
    box(.54*s,1.47,1,.05,.02,2.19,brass,3);
    box(0,1.08,1+1.086*s,1.28,.75,.04,jade,2);
    box(0,.79,1+1.09*s,1.28,.045,.056,brass,3);
    box(0,1.11,1+1.12*s,.29,.29,.03,brass,3,.785);
  }
  candle(0,1.48,1.25,.66);candle(.34,1.48,1.46,.29);
  bottle(-.36,1.48,.63,1.27);bottle(.28,1.48,.55);
  // Seat identifiers, independent of mesh construction order.
  const indices=seats.map((s,i)=>i).filter(i=>seats[i].id!=='bar-2');
  const feast=i=>seats[i].zone==='Feast';
  const order=[...indices.filter(feast).sort((a,b)=>seats[a].id.localeCompare(seats[b].id)),...indices.filter(i=>!feast(i))];
  const bounds={near:165,right:142.3,left:117.7,far:182.38};
  const entrance=[130,176.5];
  return {seats,obstacles,lights,order,bounds,entrance,meshes:[{coords:new Float32Array(vertices),tex:ao.toDataURL()}]};
}
