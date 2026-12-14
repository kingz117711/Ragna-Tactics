import {buildChamber} from './chambers.js';
import {stride} from './geometry.js';
import {palettes,TAU,random} from './materials.js';
import {vertex,fragment,postVertex,postFragment} from './lighting.js';

const rgb=color=>[color>>16,(color>>8)&255,color&255].map(v=>v/255);
function compile(gl,vs,fs){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const {name}=gl.getActiveUniform(program,i);
    uniform[name.split('[')[0]]=gl.getUniformLocation(program,name);
  }
  return {program,uniform};
}
function geometry(gl,mesh,ground){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  for(const [target,buffer] of [[gl.ARRAY_BUFFER,mesh.vertices],[gl.ELEMENT_ARRAY_BUFFER,mesh.indices]]){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,buffer,gl.STATIC_DRAW);
  }
  let start=0;
  (ground?[3]:[3,3,2,4,4]).forEach((count,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,count,gl.FLOAT,false,(ground?5:stride)*4,start*4);start+=count;
  });
  const count=mesh.indices.length;
  const type=mesh.indices instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
  return ()=>{gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,type,0);};
}
function texture(gl,unit,linear=true){
  gl.activeTexture(gl.TEXTURE0+unit);
  const t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);
  for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,linear?gl.LINEAR:gl.NEAREST);
  return t;
}
function target(gl,w,h,shadow=false){
  const frame=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  if(!shadow){
    texture(gl,4);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
  }else{gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);}
  const depth=texture(gl,shadow?2:5,shadow);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  if(shadow)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Tower framebuffer unavailable');
  return {frame,depth};
}
async function loadSurfaces(gl,images,play){
  const tiles=await Promise.all(['stone','brick','plank','metal','moss','lava'].map(async name=>{
    if(images[name])return images[name];
    const image=new Image();image.src='/assets/world-art/materials/'+name+'.webp';
    const decoded=image.decode().then(()=>image);
    if(!play)return decoded;
    let deadline;
    try{
      return await Promise.race([decoded,new Promise(r=>{deadline=setTimeout(()=>r(images.stone),2400);})]);
    }catch{return images.stone;}
    finally{clearTimeout(deadline);}
  }));
  // A transparent spray of leaves for the crossed canopy facets.
  if(images.foliage){
    const spray=document.createElement('canvas');spray.width=spray.height=512;
    const brush=spray.getContext('2d'),rand=random(817);
    for(let i=0;i<730;i++){
      const a=rand()*TAU,r=Math.sqrt(rand())*213;
      const x=256+r*Math.cos(a),y=256+r*Math.sin(a);
      const value=Math.round(176+rand()*65+(256-y)*.18);
      brush.fillStyle='rgb('+[value,value,value].join(',')+')';
      brush.beginPath();brush.ellipse(x,y,12+rand()*26,9+rand()*16,a,0,TAU);brush.fill();
    }
    tiles.push(spray);
  }
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d'),target=gl.TEXTURE_2D_ARRAY;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,gl.createTexture());
  gl.texStorage3D(target,10,gl.RGBA8,512,512,tiles.length);
  tiles.forEach((img,i)=>{
    ctx.clearRect(0,0,512,512);ctx.drawImage(img,0,0,512,512);
    gl.texSubImage3D(target,0,0,0,i,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,c);
  });
  gl.generateMipmap(target);
}
export async function towerGL(id,layout,floor,images,{play=false,renderWidth=null}={}){
  const canvas=document.createElement('canvas');
  canvas.width=renderWidth??(play?(window.innerWidth<850?800:1024):(window.innerWidth<850?960:1600));
  canvas.height=Math.round(canvas.width*940/1600);
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if(!gl)return null;
  let lost=false;
  canvas.addEventListener('webglcontextlost',()=>{lost=true;},{once:true});
  const dispose=()=>{lost=true;gl.getExtension('WEBGL_lose_context')?.loseContext();};
  try{
    const p=palettes[id],sky=rgb(parseInt(p.sky.slice(1),16));
    const shaders=compile(gl,vertex,fragment),u=shaders.uniform;
    await loadSurfaces(gl,{...images,foliage:id==='garden'},play);
    const model=buildChamber(id),lights=model.lights;
    const deck=geometry(gl,floor.mesh,true),structure=geometry(gl,model,false);
    const shadowSize=play?1024:2048;
    const shadow=target(gl,shadowSize,shadowSize,true);
    const visible=target(gl,canvas.width,canvas.height);
    texture(gl,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,floor.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    texture(gl,3,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,104,104,0,gl.RED,gl.UNSIGNED_BYTE,
      Uint8Array.from(layout.walk.join(''),cell=>cell==='.'?255:0));
    gl.uniform1i(u.maps,0);gl.uniform1i(u.pavement,1);gl.uniform1i(u.lightMap,2);gl.uniform1i(u.walk,3);
    gl.uniform3fv(u.sky,sky);gl.uniform3fv(u.warm,rgb(lights[0].color));
    gl.uniform3fv(u.torch,lights.flatMap(l=>l.position));
    const post=compile(gl,postVertex,postFragment);
    gl.uniform1i(post.uniform.image,4);gl.uniform1i(post.uniform.depths,5);
    gl.clearColor(...sky,1);
    function pass(frame,isShadow){
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
      gl.viewport(0,0,isShadow?shadowSize:canvas.width,isShadow?shadowSize:canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.uniform1i(u.shadowPass,isShadow);
      gl.uniform1i(u.ground,true);deck();
      gl.uniform1i(u.ground,false);structure();
    }
    let lastShadow=-1;
    function render(ctx,camera,t,open,mask){
      if(gl.isContextLost())throw Error('Tower graphics context lost');
      gl.useProgram(shaders.program);gl.enable(gl.DEPTH_TEST);
      gl.uniform4fv(u.basis,camera.basis);
      gl.uniform4f(u.view,camera.scale,camera.cy,camera.distance,0);
      gl.uniform1f(u.seconds,t);gl.uniform1f(u.ascent,open);gl.uniform1i(u.maskOn,mask);
      if(lastShadow!==open){
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);
        pass(shadow.frame,true);
        gl.bindTexture(gl.TEXTURE_2D,shadow.depth);
        lastShadow=open;
      }
      pass(visible.frame,false);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);
      gl.useProgram(post.program);gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES,0,3);
      ctx.drawImage(canvas,0,0,1600,940);
      atmosphere(ctx,camera,lights,t,id,open);
    }
    return {render,dispose,canvas,isLost:()=>lost};
  }catch(error){dispose();throw error;}
}

function atmosphere(ctx,camera,lights,t,id,open){
  ctx.save();ctx.globalCompositeOperation='lighter';
  const glow=(x,y,r,col)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col+'ec');g.addColorStop(.24,col+'69');g.addColorStop(1,col+'00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  };
  for(const {position,r,color} of lights){
    const {x,y,k}=camera.point(...position);
    const col='#'+color.toString(16).padStart(6,'0'),pulse=1+Math.sin(t*5+x*.02)*.08;
    glow(x,y,r*k*.92*pulse,col);glow(x,y-5,r*k*.32*pulse,col);
    for(let j=0;j<14;j++){
      const f=(j*.618+t*.69)%1;
      ctx.globalAlpha=1-f;
      ctx.fillStyle='#fff6c3';
      ctx.fillRect(x+Math.sin(j*11+t*2)*22*k,y-f*81*k,k*2.5,k*4);
    }
    ctx.globalAlpha=1;
  }
  if(open){
    const gate=camera.point(0,-677,198);
    glow(gate.x,gate.y,172*gate.k*open,'#69f7d9');
  }
  const petals=id==='garden';
  if(petals)ctx.globalCompositeOperation='source-over';
  for(let j=0;j<185;j++){
    const x=Math.sin(j*12.13)*787+Math.sin(j+t)*21,y=Math.cos(j*7.63)*607;
    const z=((j*33+t*(petals?-29:19))%490+490)%490-95;
    const q=camera.point(x,y,z);
    ctx.fillStyle=petals?'#ffa5c4db':palettes[id].glow+'ba';
    ctx.beginPath();ctx.ellipse(q.x,q.y,q.k*(petals?4.7:1.6),q.k*1.4,t+j*TAU/7,0,TAU);ctx.fill();
  }
  ctx.restore();
}
