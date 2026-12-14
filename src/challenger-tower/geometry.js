// Flat shaded, indexed triangles. Build once per chamber. No runtime modeller.
import {TAU} from './materials.js';
export const material={stone:0,brick:1,wood:2,metal:3,moss:4,cloth:5,
  glow:6,water:7,lava:8,gate:9,polished:10,foliage:11};
export const stride=16;
export function builder(){
  const data=[],indices=[],lights=[];
  let origin=[0,0,1,0],motion=[0,0,0,0];
  function transform([x,y,z]){
    const [u,v,c,s]=origin;
    return [u+x*c-y*s,v+x*s+y*c,z];
  }
  function at(x,y,angle,fn){
    const old=origin,[a,b]=transform([x,y,0]);
    const t=angle+Math.atan2(old[3],old[2]);
    origin=[a,b,Math.cos(t),Math.sin(t)];fn();origin=old;
  }
  function spin(x,y,z,speed,fn){
    const old=motion;motion=[...transform([x,y,z]),speed];fn();motion=old;
  }
  function light(x,y,z,r,color){lights.push({position:transform([x,y,z]),r,color});}
  function face(pts,color,mat=0){
    const vertices=pts.map(transform),[a,b,d]=vertices;
    const [u,v,w]=b.map((n,i)=>n-a[i]),[j,k,l]=d.map((n,i)=>n-a[i]);
    const N=[v*l-w*k,w*j-u*l,u*k-v*j],len=Math.hypot(...N);
    if(len<.00001)return;
    const [nx,ny,nz]=N.map(n=>n/len);
    const top=Math.abs(nz)>.7,side=Math.abs(nx)>Math.abs(ny);
    const first=data.length/stride;
    for(const [i,[x,y,z]] of vertices.entries()){
      const tx=top?x:side?y:x,ty=top?y:-z;
      const [s,t]=mat===material.foliage?[[0,0],[1,0],[1,1],[0,1]][i]:[tx/218,ty/218];
      data.push(x,y,z,nx,ny,nz,s,t,((color>>16)&255)/255,((color>>8)&255)/255,
        (color&255)/255,mat,...motion);
    }
    for(let i=2;i<vertices.length;i++)indices.push(first,first+i-1,first+i);
  }
  // Extrude a counter-clockwise plan. The top can be inset for cornices.
  function extrude(lo,hi,color,mat=0){
    face(hi,color,mat);face([...lo].reverse(),color,mat);
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length;
      face([lo[i],lo[j],hi[j],hi[i]],color,mat);
    }
  }
  function box(x,y,z,w,d,h,color,mat=0,bevel=0){
    const ring=(r,a)=>[[x-w/2+r,y-d/2+r,a],[x+w/2-r,y-d/2+r,a],
      [x+w/2-r,y+d/2-r,a],[x-w/2+r,y+d/2-r,a]];
    extrude(ring(0,z),ring(0,z+h-bevel),color,mat);
    if(bevel)extrude(ring(0,z+h-bevel),ring(bevel,z+h),color,mat);
  }
  function drum(x,y,z,r,h,color,mat=0,top=r,n=12){
    const ring=(v,t)=>Array.from({length:n},(_,i)=>{
      const a=(i+.5)*TAU/n;return [x+v*Math.cos(a),y+v*Math.sin(a),t];
    });
    extrude(ring(r,z),ring(Math.max(0.15,top),z+h),color,mat);
  }
  // Rectangular section along an arbitrary 3D line. Used for ribs and rails.
  function beam(a,b,size,color,mat=0,depth=size){
    const [x,y,z]=b.map((v,i)=>v-a[i]),l=Math.hypot(x,y,z),h=Math.hypot(x,y);
    if(!l)return;
    const u=h?[-y/h,x/h,0]:[1,0,0],v=[-z*u[1]/l,z*u[0]/l,(x*u[1]-y*u[0])/l];
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([r,t])=>
      p.map((n,i)=>n+(r*u[i]*size+t*v[i]*depth)*.5));
    extrude(ring(a),ring(b),color,mat);
  }
  function hoop(x,y,z,r,w,d,col,mat=0,tilt=0,begin=0,end=TAU,n=48){
    const pt=a=>[x+Math.cos(a)*r,y+Math.sin(a)*r*Math.sin(tilt),z+Math.sin(a)*r*Math.cos(tilt)];
    for(let i=0;i<n;i++)beam(pt(begin+(end-begin)*i/n),pt(begin+(end-begin)*(i+1)/n),d,col,mat,w);
  }
  return {face,box,drum,beam,hoop,at,light,spin,finish:()=>({
    vertices:new Float32Array(data),indices:new Uint32Array(indices),lights
  })};
}
