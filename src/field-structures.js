// Geometry for the fixed-angle scene. Cache the projection of each small static
// structure after its first draw; its placement and occlusion stay in world space.
function box(faces,x,y,z,length,width,height,material) {
  const low=[[x-length/2,y-width/2,z],[x+length/2,y-width/2,z],
    [x+length/2,y+width/2,z],[x-length/2,y+width/2,z]];
  const high=low.map(([u,v,w])=>[u,v,w+height]);
  for(let i=0;i<4;i++){const j=(i+1)%4;faces.push({points:[low[i],low[j],high[j],high[i]],material});}
  faces.push({points:high,material});
}

function geometry({kind,length,seed}) {
  const f=[];
  if(kind==='boulder') {
    const ring=[], cap=[];
    for(let i=0;i<7;i++){
      const angle=i*Math.PI*2/7;
      const r=length*(.76+.21*Math.sin(i*2.45+seed));
      ring.push([Math.cos(angle)*r,Math.sin(angle)*r*.79,0]);
      cap.push([Math.cos(angle)*r*.67,Math.sin(angle)*r*.58,length*(.45+.14*Math.sin(i*1.7+seed))]);
    }
    for(let i=0;i<7;i++) {
      const j=(i+1)%7;
      f.push({points:[ring[i],ring[j],cap[j],cap[i]],material:'rock'});
      f.push({points:[cap[i],cap[j],[length*.09,0,length*.74]],material:'moss'});
    }
  } else if(kind==='fence') {
    for(const x of [-length/2,length/2]) box(f,x,0,0,.23,.26,1.66,'wood');
    for(const z of [.54,1.13]) box(f,0,0,z,length,.16,.21,'wood');
  } else if(kind==='track') {
    box(f,0,0,0,.32,1.86,.11,'wood');
    for(const y of [-.65,.65]) box(f,0,y,.11,length,.12,.11,'iron');
  } else if(kind==='pillar'){
    box(f,0,0,0,1.55,1.55,.36,'stone');
    box(f,0,0,.36,1.25,1.25,.35,'stone');
    for(let i=0;i<5;i++)box(f,0,0,.71+i*.7,.93,.93,.69,'stone');
    box(f,0,0,4.2,1.24,1.24,.37,'stone');box(f,0,0,4.57,1.53,1.53,.25,'stone');
  } else if(kind==='quay'){
    box(f,0,0,-.83,length,.72,1.55,'stone');
    box(f,0,0,.72,length,.83,.21,'stone');
  } else if(kind==='pit-frame'){
    for(const side of [-1,1]){
      box(f,side*length*.43,0,0,.51,.59,3.96,'wood');
      box(f,side*length*.43,0,.13,.57,.64,.21,'iron');
      box(f,side*length*.43,0,3.38,.57,.64,.22,'iron');
    }
    box(f,0,0,3.73,length+.71,.76,.59,'wood');
  } else if(kind==='stone-arch'){
    const radius=length*.5, thickness=.72, spring=2.45;
    for(const side of [-1,1]){
      const x=side*(radius+thickness*.5);
      for(let j=0;j<4;j++)box(f,x,0,j*spring/4,thickness,.96,spring/4-.025,'stone');
      box(f,x,0,spring-.2,thickness+.28,1.12,.21,'stone');
      box(f,x,0,0,thickness+.28,1.2,.25,'stone');
    }
    for(let i=0;i<11;i++){
      const a=i*Math.PI/11+.005,b=(i+1)*Math.PI/11-.005;
      const section=[[Math.cos(a)*radius,Math.sin(a)*radius+spring],[Math.cos(a)*(radius+thickness),Math.sin(a)*(radius+thickness)+spring],
        [Math.cos(b)*(radius+thickness),Math.sin(b)*(radius+thickness)+spring],[Math.cos(b)*radius,Math.sin(b)*radius+spring]];
      const near=section.map(([x,z])=>[x,.49,z]),far=section.map(([x,z])=>[x,-.49,z]);
      f.push({points:near,material:'stone'},{points:far,material:'stone'});
      for(let j=0;j<4;j++){const k=(j+1)%4;f.push({points:[near[j],near[k],far[k],far[j]],material:'stone'});}
    }
  } else if(kind==='parapet'){
    box(f,0,0,0,length,.62,.89,'stone');
    box(f,0,0,.89,length+.09,.72,.19,'stone');
    box(f,-length/2,0,0,.72,.78,1.39,'stone');
  }
  return f;
}

export function structureSprite(object,materials) {
  const cos=Math.cos(object.angle),sin=Math.sin(object.angle);
  const rotate=([a,b,z])=>[a*cos-b*sin,a*sin+b*cos,z];
  const project=([x,y,z])=>[(x-y)*22,(x+y)*11-z*22];
  const faces=geometry(object).map(f=>{
    const world=f.points.map(rotate),points=world.map(project);
    const depth=world.reduce((sum,p)=>sum+p[0]+p[1]+p[2]*.55,0)/world.length;
    const [a,b,c]=world, ab=b.map((n,i)=>n-a[i]),ac=c.map((n,i)=>n-a[i]);
    const nx=ab[1]*ac[2]-ab[2]*ac[1],ny=ab[2]*ac[0]-ab[0]*ac[2],nz=ab[0]*ac[1]-ab[1]*ac[0];
    const norm=Math.hypot(nx,ny,nz)||1;
    return {points,depth,material:f.material,light:(-.42*nx-.54*ny+.72*nz)/norm};
  }).sort((a,b)=>a.depth-b.depth);
  const all=faces.flatMap(f=>f.points);
  const left=Math.floor(Math.min(...all.map(p=>p[0])))-1,top=Math.floor(Math.min(...all.map(p=>p[1])))-1;
  const img=document.createElement('canvas');
  img.width=Math.ceil(Math.max(...all.map(p=>p[0])))-left+2;
  img.height=Math.ceil(Math.max(...all.map(p=>p[1])))-top+2;
  const ctx=img.getContext('2d');ctx.translate(-left,-top);
  for(const {points,material,light} of faces) {
    const [a,b,...rest]=points, d=points.at(-1);
    ctx.save();ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);for(const pt of rest)ctx.lineTo(...pt);
    ctx.closePath();ctx.clip();
    ctx.save();ctx.transform(b[0]-a[0],b[1]-a[1],d[0]-a[0],d[1]-a[1],...a);
    const tile=materials.get(material), span=material==='wood'?170:138;
    ctx.drawImage(tile,object.seed%90,object.seed%115,span,span,0,0,2,2);ctx.restore();
    ctx.fillStyle='rgba(28,33,27,'+Math.max(.02,.23-.23*light)+')';
    ctx.fillRect(left,top,img.width,img.height);ctx.restore();
  }
  return {img,left,top};
}
