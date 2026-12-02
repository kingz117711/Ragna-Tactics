// The game and the GPU use world-unit x/y and height in projected pixels.
// Each chunk owns a contiguous index range. Panning changes the visible ranges.
import { elevation } from './elevation.js';
import { ImportedTerrain } from './imported-terrain.js';

export function buildTerrainMesh(relief) {
  const vertices=[], indices=[], chunks=[];
  const [ex,ey]=relief.extent;
  // Cover exactly the registered material and elevation domain. A vertex outside
  // this rectangle would stretch the outermost mask texels into long stripes.
  const side=12, nx=Math.ceil(2*ex/1.5), ny=Math.ceil(2*ey/1.5);
  for(let cy=0;cy<ny;cy+=side) for(let cx=0;cx<nx;cx+=side) {
    const cols=Math.min(side,nx-cx), rows=Math.min(side,ny-cy);
    const first=indices.length, base=vertices.length/5;
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const x=ex*(2*(cx+i)/nx-1), y=ey*(2*(cy+j)/ny-1), h=elevation(relief,x,y);
      const sx=(x-y)*22, sy=(x+y)*11-h;
      left=Math.min(left,sx); right=Math.max(right,sx);
      top=Math.min(top,sy); bottom=Math.max(bottom,sy);
      vertices.push(x,y,h,(elevation(relief,x+.5,y)-elevation(relief,x-.5,y))/17,
        (elevation(relief,x,y+.5)-elevation(relief,x,y-.5))/17);
      if(i<cols && j<rows) {
        const a=base+j*(cols+1)+i,b=a+1,c=a+cols+1;
        indices.push(a,b,c,b,c+1,c);
      }
    }
    chunks.push({first,count:indices.length-first,left,right,top:top-12,bottom});
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),chunks};
}

function groundCover(scene) {
  const vertices=[];
  let seed=scene.recipe.seed;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(const clump of scene.recipe.objects) {
    if(!clump.model?.startsWith('grass_medium')) continue;
    for(let i=0;i<7;i++) {
      const x=clump.x+(rand()-.5)*.74,y=clump.y+(rand()-.5)*.74;
      const h=elevation(scene.layout.relief,x,y), tall=2.4+rand()*6.6;
      const w=.019+rand()*.026, tone=rand();
      vertices.push(x-w,y,h,0,tone,x+w,y,h,0,tone,x+w*2.3,y+.08,h+tall,1,tone);
    }
  }
  return new Float32Array(vertices);
}

const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in vec2 slope;
uniform vec4 camera;
uniform vec2 viewport;
uniform vec2 extent;
uniform int waterPass;
uniform int vegetation;
uniform float seconds;
out vec2 world;
out vec2 gradient;
out float height;
void main() {
  world=position.xy; gradient=slope; height=position.z;
  float z=waterPass==1 ? max(height+.12,-2.) : height;
  vec2 iso=vec2((world.x-world.y)*22.,(world.x+world.y)*11.-z);
  if(vegetation==1)iso.x+=slope.x*(1.2+1.35*sin(world.x*.68+world.y*.49+seconds*1.5));
  vec2 screen=(iso-camera.xy)*camera.z + vec2(camera.w,20.);
  gl_Position=vec4(screen*vec2(2.,-2.)/viewport,clamp(-(world.x+world.y+z*.04)/600.,-.99,.99),1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
in vec2 world;
in vec2 gradient;
in float height;
uniform sampler2DArray mats;
uniform sampler2D weights;
uniform vec2 extent;
uniform float seconds;
uniform float seed;
uniform int waterPass;
uniform int feature;
uniform bool grassy;
uniform int vegetation;
uniform int mode;
out vec4 color;
vec3 surface(int layer,vec2 uv) {
  return texture(mats,vec3(uv,float(layer))).rgb;
}
float wave(vec2 p,float t) {
  return sin(p.x*3.1+p.y*1.4+t*1.12+.6*sin(p.y*1.7-t*.7))+
         .48*sin(p.y*5.6-p.x*1.1-t*1.51);
}
void main() {
  if(vegetation==1) {
    vec3 stem=mode==1?vec3(.14,.37,.30):vec3(.22,.32,.11);
    vec3 tip=mode==1?vec3(.34,.55,.41):vec3(.53,.60,.26);
    color=vec4(mix(stem,tip,gradient.x)*(.8+.26*gradient.y),1.);return;
  }
  vec4 control=texture(weights,world/(2.*extent)+.5);
  vec3 mask=control.rgb;
  vec2 uv=world*.136;
  vec2 rotated=mat2(.80,-.60,.60,.80)*uv*.67+vec2(.17,.39);
  float broad=sin(world.x*.19+seed)*sin(world.y*.14+sin(world.x*.11));
  float patches=clamp(mask.b*.83+broad*.09+.08,0.,1.);
  float bank=clamp(mask.g*(1.-mask.r),0.,1.);
  if(waterPass==1) {
    if(bank<.19) discard;
    float ripple=wave(world,seconds);
    vec2 drift=vec2(seconds*.025,seconds*.013);
    vec3 flow=surface(5,uv*.78+drift+ripple*.017);
    vec3 shallow=vec3(.28,.61,.48), deep=vec3(.11,.41,.42);
    float depth=smoothstep(.32,.99,bank);
    vec3 water=mix(shallow,deep,depth)*(.78+.49*flow.g);
    float glint=smoothstep(1.21,1.48,ripple)*(.5+.5*sin(world.x*.6+world.y*.4));
    water+=vec3(.42,.48,.42)*glint*.28;
    float lip=(1.-smoothstep(.08,.26,abs(bank-.46)))*(.5+.5*ripple/1.48);
    water+=vec3(.16,.18,.13)*lip;
    color=vec4(water,smoothstep(.19,.84,bank)*.76); return;
  }
  vec3 ground=surface(0,uv);
  // Layered variation: low-frequency, low-opacity so the ground reads as one
  // material with worn patches instead of three textures fighting each other.
  ground=mix(ground,surface(1,rotated),smoothstep(.40,.78,patches)*.30);
  ground=mix(ground,surface(2,uv*1.43+.31),smoothstep(.58,.90,1.-patches)*.20);
  if(grassy) {
    float luma=dot(ground,vec3(.29,.58,.13));
    ground=mix(vec3(luma),ground,.83)*vec3(1.07,1.07,.91);
  }
  vec3 shore=surface(4,uv*1.28);
  ground=mix(ground,shore,smoothstep(.045,.48,bank)*.83);
  vec3 band=surface(5,rotated);
  if(feature==1) band=mix(shore,vec3(.28,.52,.45),.44+.09*wave(world,seconds));
  ground=mix(ground,band,smoothstep(.32,.9,bank));
  vec3 road=surface(3,uv*.86);
  if(grassy) {
    float grains=dot(road,vec3(.30,.55,.15));
    road=vec3(.76,.63,.43)*(.53+grains*.94);
    ground=mix(ground,vec3(.52,.53,.31)*(.68+.47*ground.g),smoothstep(.06,.73,mask.r)*.53);
  }
  float roadMask=smoothstep(.018,.96,mask.r);
  // Shoulder: bare earth fading out where feet leave the road.
  ground=mix(ground,road*.92,smoothstep(.02,.42,mask.r));
  ground=mix(ground,road,roadMask);
  vec3 n=normalize(vec3(-gradient,1.));
  float light=.80+.28*max(dot(n,normalize(vec3(-.56,-.62,.77))),0.);
  // Height shading: the raised scenic shoulders sink into shadow, the walkable
  // floor stays lit. Without this every map reads as a flat plate.
  float reliefTone=clamp(height/10.,-2.5,2.5);
  light*=1.0+0.055*reliefTone;
  ground*=light*(.96+.085*broad);
  if(feature==2) ground+=band*.18*bank;
  ground*=.56+.44*control.a;
  if(mode==1) {
    // Underwater light focuses on narrow caustic lines at two travelling scales.
    vec2 f=world*.89;
    float interference=sin(f.x*1.9+sin(f.y*1.3+seconds*.25))+
      .82*cos(f.y*2.45+sin(f.x*1.2-seconds*.34))+.49*sin(f.x*3.2-f.y*1.7+cos(f.y*1.9)+seconds*.4);
    float caustic=pow(max(0.,1.-abs(interference)*1.46),4.);
    float reefLuma=dot(ground,vec3(.28,.54,.18));
    vec3 shelfTint=mix(vec3(.74,.82,.68),vec3(.26,.61,.64),smoothstep(.18,.83,bank));
    ground=mix(ground*vec3(.86,1.08,1.15),shelfTint*(.49+.78*reefLuma),.56);
    ground+=vec3(.16,.22,.19)*caustic*(.37-.23*bank)*(.67+.26*broad);
  } else if(mode==2) {
    float warm=max(0.,sin(world.x*.22+world.y*.13));
    ground=ground*vec3(.80,.74,.74)+vec3(.079,.041,.014)*warm;
  } else if(mode==3) {
    ground*=vec3(.92,1.,.92);
  } else if(mode==4) {
    ground*=vec3(.94,.88,.82)*(.85+.13*mask.r+.08*broad);
  } else if(mode==5) {
    ground*=vec3(.76,.83,.86)*(.94+.08*broad);
  } else if(mode==6) {
    float l=dot(ground,vec3(.30,.55,.15));
    ground=mix(ground,vec3(.89,.70,.45)*(.46+l*.91),.48*(1.-bank));
  } else if(grassy) {
    ground*=.98+.035*sin(world.x*.54+sin(world.y*.28))*sin(world.y*.48);
  }
  color=vec4(ground,1.);
}`;

function program(gl) {
  const p=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  return p;
}

export class TerrainSurface {
  constructor(canvas) {
    this.canvas=canvas;
    this.gl=typeof WebGL2RenderingContext === 'undefined' ? null : canvas?.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false,depth:true});
    if(!this.gl) return;
    this.setup();
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.lost=true;this.active=null;});
    canvas.addEventListener('webglcontextrestored',()=>{this.setup();this.lost=false;});
  }
  setup() {
    const gl=this.gl;
    this.program=program(gl);
    this.u=Object.fromEntries(['camera','viewport','extent','seconds','seed','waterPass','vegetation','feature','grassy','mode','mats','weights']
      .map(name=>[name,gl.getUniformLocation(this.program,name)]));
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName=`${gl.getParameter(gl.RENDERER)||''} ${dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)||'':''}`;
    this.software=/SwiftShader|llvmpipe|Software/i.test(gpuName);
    this.active=null; this.lastKey=null;
    this.imported=new ImportedTerrain(gl);
  }
  bind(scene) {
    if(this.active===scene) return;
    const gl=this.gl;
    if(this.active) {
      gl.deleteBuffer(this.vertexBuffer); gl.deleteBuffer(this.indexBuffer);gl.deleteBuffer(this.coverBuffer);
      gl.deleteTexture(this.materials); gl.deleteTexture(this.weights);
    }
    const mesh=scene.mesh;
    this.vertexBuffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    for(const [i,n,offset] of [[0,3,0],[1,2,12]]) {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,20,offset);
    }
    this.indexBuffer=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    gl.activeTexture(gl.TEXTURE0);
    this.materials=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.materials);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,512,512,scene.materials.length);
    const tile=document.createElement('canvas'); tile.width=tile.height=512;
    const ctx=tile.getContext('2d');
    scene.materials.forEach((img,i)=>{
      ctx.drawImage(img,0,0,512,512);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY,axis,gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE1);
    this.weights=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.weights);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scene.mask);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    const cover=groundCover(scene);
    this.coverBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.coverBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,cover,gl.STATIC_DRAW);this.coverCount=cover.length/5;
    this.active=scene; this.lastKey=null;
  }
  render(scene,camera,width,height,dpr,time,shake=0) {
    if(!this.gl || this.lost || !width || !height) return false;
    if(scene.imported){
      this.lastKey=null;
      const result=this.imported.render(scene,camera,width,height,dpr,shake);
      this.visibleChunks=scene.groundVertices?1:0;
      return result;
    }
    this.imported.lastKey=null;
    this.bind(scene);
    if(!scene.minimap) {
      const [x,y,w,h]=scene.layout.rect;
      const scale=400/w,mh=Math.round(h*scale);
      this.paint(scene,{x:x+w/2,y:y+h/2+20/scale,zoom:scale},400,mh,1,0,0);
      scene.minimap=document.createElement('canvas'); scene.minimap.width=400; scene.minimap.height=mh;
      scene.minimap.getContext('2d').drawImage(this.canvas,0,0);
    }
    // A static camera over dry terrain costs no new GPU draw. Water updates on its own clock.
    // Pause ambient surface animation when a modal dialog covers the viewport or on CPU software rasterizers.
    const modalOpen=Boolean(this.canvas?.ownerDocument?.querySelector('dialog[open]'));
    const cadence=camera.zoom<.4?5:14;
    const animate=!this.software && !modalOpen && (['water','reef'].includes(scene.recipe.feature)||(this.coverCount && camera.zoom>.4));
    const t=animate?Math.floor(time*cadence)/cadence:0;
    const key=[camera.x,camera.y,camera.zoom,width,height,dpr,t,shake].join('/');
    if(this.lastKey!==key) { this.paint(scene,camera,width,height,dpr,t,shake); this.lastKey=key; }
    return true;
  }
  paint(scene,camera,width,height,dpr,time,shake) {
    const gl=this.gl, u=this.u, z=camera.zoom;
    const w=Math.max(1,Math.round(width*dpr)), h=Math.max(1,Math.round(height*dpr));
    if(this.canvas.width!==w || this.canvas.height!==h) {this.canvas.width=w;this.canvas.height=h;}
    gl.viewport(0,0,w,h); gl.clearColor(.19,.26,.23,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program); gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    // The imported pass shares this context and texture units with authored fields.
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.materials);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.weights);
    gl.uniform4f(u.camera,camera.x,camera.y,z,shake); gl.uniform2f(u.viewport,width,height);
    gl.uniform2fv(u.extent,scene.layout.relief.extent);
    gl.uniform1i(u.mats,0);gl.uniform1i(u.weights,1);
    gl.uniform1f(u.seconds,time);gl.uniform1f(u.seed,scene.recipe.seed);
    gl.uniform1i(u.mode,({reef:1,mine:2,sluice:3,hall:4,works:5,dunes:6})[scene.recipe.mode]||0);
    gl.uniform1i(u.grassy,scene.recipe.green?1:0);
    gl.uniform1i(u.feature,scene.recipe.feature==='water'?1:scene.recipe.feature==='lava'?2:0);
    const left=camera.x-(width/2+Math.abs(shake))/z, right=left+(width+2*Math.abs(shake))/z;
    const top=camera.y-(height/2+20)/z,bottom=top+height/z;
    const visible=scene.mesh.chunks.filter(c=>c.right>=left && c.left<=right && c.bottom>=top && c.top<=bottom);
    const draw=()=>{for(const c of visible) gl.drawElements(gl.TRIANGLES,c.count,gl.UNSIGNED_INT,c.first*4);};
    const attributes=buffer=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    };
    attributes(this.vertexBuffer);gl.uniform1i(u.vegetation,0);gl.uniform1i(u.waterPass,0);draw();
    if(scene.recipe.feature==='water') {
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(u.waterPass,1);draw();gl.disable(gl.BLEND);
    }
    if(this.coverCount && z>.35){
      gl.uniform1i(u.waterPass,0);gl.uniform1i(u.vegetation,1);
      attributes(this.coverBuffer);gl.drawArrays(gl.TRIANGLES,0,this.coverCount);
    }
    this.visibleChunks=visible.length;
  }
}
