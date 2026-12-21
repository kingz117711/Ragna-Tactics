import {halls} from './layout.js';
import {paint,random,palettes,sheet,tint,TAU} from './materials.js';
import {buildTerrainMesh} from '../terrain-mesh.js';

export const span=1408;
export function pavement(id,images,resolution=1.5){
  const p=palettes[id],hall=halls[id],rng=random(hall.seed);
  const c=sheet(span,span,resolution),{poly,rect,disc,mist,radial,line,gradient}=paint(c);
  const edge=k=>hall.outline.map(([x,y])=>[x*k,y*k]);
  const gold=p.metal, dark=p.ink, pale=p.light;
  poly(edge(1),p.joint);c.save();c.clip();
  const tile=id==='garden'?80:id==='forge'?115:92;
  c.save();c.rotate(id==='forge'?0:Math.PI/4);
  for(let j=-10;j<10;j++)for(let i=-10;i<10;i++){
    const x=i*tile,y=j*tile;
    const k=.88+rng()*.16;
    rect(x+1,y+1,tile-2,tile-2,tint(p.stone,k));
    line([[x+1,y+tile-2],[x+1,y+1],[x+tile-1,y+1]],'#fff3d251',1.6);
    line([[x+tile-2,y+1],[x+tile-2,y+tile-2],[x+2,y+tile-2]],'#18142355',2);
    if(id==='forge'){
      for(const dx of [9,tile-9])for(const dy of [9,tile-9]){
        disc(x+dx,y+dy,4,'#241927');disc(x+dx,y+dy-1,2.2,'#94857d');
      }
    }else if((i+j)%2===0){
      poly([[x-6,y],[x,y-6],[x+6,y],[x,y+6]],dark,gold,1);
    }
    if(rng()<.17){
      const v=x+rng()*tile;
      line([[v,y],[v-6,y+14],[v+5,y+19],[v+1,y+31]],'#2b203941',1.4);
    }
  }
  c.restore();
  // The entrance and north stair share a continuous carpet or material seam.
  if(['vesper','crown','orrery'].includes(id)){
    for(const [w,col] of [[106,dark],[101,gold],[98,p.cloth],[85,gold],[82,p.cloth]])
      rect(-w,-600,2*w,1200,col);
    for(let j=-24;j<=24;j++)for(const d of [-92,92])
      poly([[d,j*21-8],[d+5,j*21],[d,j*21+8],[d-5,j*21]],gold);
    for(let j=-4;j<=4;j++){
      const y=j*112;
      poly([[0,y-47],[62,y],[0,y+47],[-62,y]],null,'#ffd88969',2);
      poly([[0,y-23],[13,y],[0,y+23],[-13,y]],'#ffe3aa52');
    }
  }
  if(id==='forge'){
    for(const a of [-.55,.55]){
      c.save();c.rotate(a);
      for(const [w,col] of [[24,dark],[20,gold],[17,dark],[9,'#bc3817'],[4,'#ff9f32']])rect(-w,-900,w*2,1800,col);
      for(let i=-34;i<34;i++)rect(-16,i*25,32,7,dark);
      c.restore();
    }
  }
  for(const [k,w,col] of [[.977,34,dark],[.964,17,p.stone],[.979,3,gold],[.929,6,dark],[.919,2,gold],[.874,3,gold],[.863,5,dark]])
    poly(edge(k),null,col,w);
  // Worn perimeter mosaic, cut each strip at the actual chamber corners.
  edge(.895).forEach(([x,y],i,list)=>{
    const [a,b]=list[(i+1)%list.length],len=Math.hypot(b-y,a-x),n=Math.round(len/29);
    c.save();c.translate(x,y);c.rotate(Math.atan2(b-y,a-x));
    for(let j=0;j<n;j++){
      const v=(j+.5)*len/n;
      poly([[v-12,0],[v,-9],[v+12,0],[v,9]],j%4?dark:gold,p.rim,1);
      disc(v,0,2,j%4?gold:dark);
    }
    c.restore();
  });
  const n=id==='forge'?8:id==='garden'?6:id==='crown'?12:10;
  const r=id==='orrery'?302:id==='forge'?237:252;
  // Ground motifs deliberately use dull, unlit metals so enemy tells stay clear.
  disc(0,0,r+9,'#18102332',dark,4);
  disc(0,0,r,tint(p.stone,.84),gold,6);
  for(const [v,w,col] of [[r-21,36,dark],[r-5,2,pale],[r-37,3,gold],[r-43,2,dark],[r-64,2,gold],[r-69,2,dark]])
    disc(0,0,v,null,col,w);
  radial(n*4,i=>{
    c.save();c.translate(0,-r+21);
    if(i%4===0){
      poly([[-11,0],[0,-14],[11,0],[0,14]],gold);
      disc(0,0,4,p.cloth);
    }else if(id==='forge'){
      rect(-8,-30,16,35,tint(gold,.78));rect(-5,-29,11,2,p.rim);disc(0,-7,3,dark);
    }else{
      line([[-5,-6],[4,0],[-4,7]],gold,2);line([[4,-7],[4,7]],gold,1.8);
      disc(15,0,1.8,pale);
    }
    c.restore();
  });
  // Independent heraldry for each room.
  c.save();c.globalAlpha=.82;
  if(id==='garden'){
    radial(6,()=>{
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-109,-74,-52,-150,0,-199);
      c.bezierCurveTo(52,-150,109,-74,0,0);
      c.fillStyle='#45786a';c.fill();c.strokeStyle=p.rim;c.lineWidth=5;c.stroke();
      line([[0,-184],[0,-55]],gold,4);
      disc(61,-102,31,null,gold,3);
    });
  }else if(id==='orrery'){
    for(let j=0;j<4;j++){
      c.rotate(.785398);disc(0,0,248,null,gold,3,92);
      disc(0,-92,9,p.light,dark,4);disc(0,92,9,gold,dark,4);
    }
    radial(12,()=>{line([[0,-216],[0,-248]],p.rim,2);disc(0,-215,4,p.light);});
  }else if(id==='forge'){
    radial(8,()=>{poly([[-21,-156],[-21,-85],[21,-85],[21,-156]],dark,gold,4);disc(0,-131,6,gold);});
    disc(0,0,97,dark,gold,7);disc(0,0,72,p.stone,gold,4);
  }else{
    radial(n,i=>{
      const v=i%2===0?205:154;
      poly([[0,-v],[45,-61],[0,-20],[-45,-61]],dark,gold,3);
      poly([[0,-v+15],[0,-56],[-32,-69]],gold);
      poly([[0,-v+15],[29,-68],[0,-56]],p.cloth);
    });
    if(id==='crown')radial(3,()=>poly([[0,-220],[189,110],[-189,110]],null,p.rim,3));
  }
  disc(0,0,59,dark,gold,6);disc(0,0,45,p.stone,pale,2);
  radial(4,()=>poly([[0,-42],[10,0],[0,10],[-10,0]],gold,dark,2));
  c.restore();
  for(const [tex,alpha] of [[images.stone,.47],[images.accent,.34]]){
    c.save();c.globalAlpha=alpha;c.globalCompositeOperation='overlay';
    rect(-710,-710,1420,1420,c.createPattern(tex,'repeat'));c.restore();
  }
  const shade=gradient(-500,-380,450,470,'#1a182155','#efd59a14','#180d2548');
  rect(-730,-730,1460,1460,shade);
  for(let k=0;k<18;k++)poly(edge(1-k*.006),null,'#09081b0d',30);
  for(const s of [-1,1])for(const y of [-305,0,305]){
    mist(520*s,y,164,p.glow+'50');
    mist(616*s,y,88,'#06081b8c');
  }
  if(id==='garden'){
    for(let i=0;i<1250;i++){
      const a=rng()*TAU,d=.4+.62*Math.sqrt(rng()),x=Math.sin(a)*620*d,y=Math.cos(a)*465*d;
      if(i%4===0)mist(x,y,39,'#42601c32');
      else disc(x,y,1+rng()*4,rng()<.6?'#ffbfc8ba':'#b9d79094',null,0,1.6);
    }
  }
  c.restore();
  return c.canvas;
}

// A texture pass on the game's indexed height mesh. Relief is zero across
// the fighting plane. The anchored parapet hides the outer texture cut.
export function groundLayer(id,images,resolution){
  const texture=pavement(id,images,resolution);
  const relief={extent:[27,27],nx:2,ny:2,tenths:[0,0,0,0]};
  const mesh=buildTerrainMesh(relief);
  return {texture,mesh,relief};
}
