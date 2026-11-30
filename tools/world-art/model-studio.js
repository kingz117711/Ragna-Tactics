// Small scanned glTF meshes, lit in world space. With this game's fixed camera,
// only yaw and the biome light change a model's projection. Reuse that view so
// trees and rocks can interleave with the native actors in the foot-depth queue.
const ROOT='/assets/field-models/';
const assets=new Map(), textures=new Map();
let catalog,studio;
async function fetchOK(url) {
  const response=await fetch(url);if(!response.ok)throw Error(url+' '+response.status);return response;
}
async function geometry(id){
  catalog ||= fetchOK(ROOT+'catalog.json').then(r=>r.json());
  const [index,bytes]=await Promise.all([catalog,fetchOK(ROOT+id+'.bin').then(r=>r.arrayBuffer())]);
  const parts=[];
  for(const part of index[id]){
    if(!textures.has(part.texture)) textures.set(part.texture,(async()=>{
      const img=new Image();img.src=ROOT+part.texture;await img.decode();return img;
    })());
    parts.push({vertices:new Float32Array(bytes,part.offset,part.vertices*8),
      indices:new Uint32Array(bytes,part.offset+part.vertices*32,part.indices),
      img:await textures.get(part.texture),leaf:/leaves|grass/.test(part.texture)});
  }
  return parts;
}
function makeStudio(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false});
  if(!gl)return null;
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
    layout(location=0)in vec3 pos; layout(location=1)in vec3 norm;layout(location=2)in vec2 coords;
    uniform vec2 turn;uniform vec4 bounds;out vec2 uv;out vec3 normal;out float canopy;
    void main(){mat2 r=mat2(turn.x,turn.y,-turn.y,turn.x);vec2 pt=r*pos.xz;
      vec2 n=r*norm.xz;normal=vec3(n.x,norm.y,n.y);canopy=pos.y;uv=coords;
      vec2 iso=vec2((pt.x-pt.y)*.7071,(pt.x+pt.y)*.35355-pos.y*.866);
      gl_Position=vec4(((iso-bounds.xy)/bounds.zw*2.-1.)*vec2(1,-1),-(pt.x+pt.y+pos.y*.77)*.37,1.);}`],
    [gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;in vec2 uv;in vec3 normal;in float canopy;
    uniform sampler2D albedo;uniform bool leaf;uniform bool tree;uniform vec3 tint;out vec4 col;
    void main(){vec4 texel=texture(albedo,uv);vec3 c=texel.rgb;
      if(texel.a<.38)discard; if(tree && canopy<.045 && normalize(normal).y>.54)discard;
      vec3 n=normalize(normal);
      float sun=dot(n,normalize(vec3(-.45,.84,-.35)));
      float light=.76+.46*max(0.,sun)+.12*max(0.,n.y);
      if(leaf){light+=.28+.28*clamp(canopy+.15,0.,1.);c=c*vec3(1.09,1.2,.97)+vec3(.014,.025,.007);}
      col=vec4(c*tint*light,1.);}`]]) {
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const u=Object.fromEntries(['turn','bounds','tint','albedo','leaf','tree'].map(k=>[k,gl.getUniformLocation(p,k)]));
  return {canvas,gl,p,u,models:new WeakMap(),maps:new WeakMap()};
}
function upload(parts,s){
  if(s.models.has(parts))return s.models.get(parts);
  const {gl}=s;
  const buffers=parts.map(part=>{
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,part.vertices,gl.STATIC_DRAW);
    for(const [k,len,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
      gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,len,gl.FLOAT,false,32,offset);
    }
    const idx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,part.indices,gl.STATIC_DRAW);
    if(!s.maps.has(part.img)){
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,part.img);
      gl.generateMipmap(gl.TEXTURE_2D);s.maps.set(part.img,tex);
    }
    return {vao,n:part.indices.length,tex:s.maps.get(part.img),leaf:part.leaf};
  });
  s.models.set(parts,buffers);return buffers;
}
function renderView(parts,angle,id,light){
  studio ||= makeStudio();if(!studio)throw Error('WebGL model rendering unavailable');
  const {canvas,gl,p,u}=studio,c=Math.cos(angle),s=Math.sin(angle);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const {vertices:v} of parts)for(let i=0;i<v.length;i+=8){
    const x=c*v[i]-s*v[i+2],z=s*v[i]+c*v[i+2],px=(x-z)*.7071,py=(x+z)*.35355-v[i+1]*.866;
    left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
  }
  left-=.005;right+=.005;top-=.005;bottom+=.005;
  const w=right-left,h=bottom-top,res=id.includes('tree')?540:id.includes('face')?454:220;
  canvas.width=Math.ceil(res*w);canvas.height=Math.ceil(res*h);
  gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  gl.useProgram(p);gl.uniform2f(u.turn,c,s);gl.uniform4f(u.bounds,left,top,w,h);gl.uniform1i(u.albedo,0);gl.uniform1i(u.tree,id.includes('tree')?1:0);
  gl.uniform3fv(u.tint,light==='reef'?[.79,1.15,1.18]:light==='mine'?[1.08,.95,.84]:[1.13,1.12,1.02]);
  for(const part of upload(parts,studio)){
    gl.bindVertexArray(part.vao);gl.bindTexture(gl.TEXTURE_2D,part.tex);gl.uniform1i(u.leaf,part.leaf?1:0);gl.drawElements(gl.TRIANGLES,part.n,gl.UNSIGNED_INT,0);
  }
  const img=document.createElement('canvas');img.width=canvas.width;img.height=canvas.height;img.getContext('2d').drawImage(canvas,0,0);
  return {img,left,top,w,h};
}
const views=new Map();
export async function prepareModelViews(objects,light){
  const result=new Map();
  for(const obj of objects){
    if(!obj.model)continue;
    const key=obj.model+'/'+obj.turn+'/'+light;
    if(result.has(key))continue;
    if(!assets.has(obj.model))assets.set(obj.model,geometry(obj.model));
    if(!views.has(key))views.set(key,assets.get(obj.model).then(parts=>renderView(parts,obj.turn*Math.PI/4,obj.model,light)));
    result.set(key,views.get(key));
  }
  return new Map(await Promise.all([...result].map(async ([key,view])=>[key,await view])));
}
