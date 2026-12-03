// Imported triangle surfaces share the existing camera and height projection.
// Scenery is baked from source triangles and sorted with actors by the 2D renderer.
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 position;
layout(location=1)in vec2 texcoord;
layout(location=2)in float shade;
layout(location=3)in vec2 bakedUV;
uniform vec4 camera;
uniform vec2 viewport,extent,tileColorShift;
uniform float deckDepthBias;
out vec2 uv,lightUV,cellUV;out float light;
void main(){
 vec2 iso=vec2((position.x-position.y)*22.,(position.x+position.y)*11.-position.z);
 vec2 px=(iso-camera.xy)*camera.z+viewport*.5+vec2(camera.w,20.);
 gl_Position=vec4(px.x/viewport.x*2.-1.,1.-px.y/viewport.y*2.,-(position.x+position.y+position.z/22.)/1000.-deckDepthBias,1.);
 uv=vec2(texcoord.x,1.-texcoord.y);lightUV=vec2(bakedUV.x,1.-bakedUV.y);light=shade;cellUV=(position.xy+tileColorShift+extent)/(2.*extent);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D ground,lighting,tilecolor;
uniform bool waterPass;
uniform float waterOpacity;
in vec2 uv,lightUV,cellUV;in float light;out vec4 color;
void main(){
 if(waterPass){color=vec4(.09,.23,.22,waterOpacity);return;}
 vec4 base=texture(ground,uv),baked=texture(lighting,lightUV);
 float tint=texture(tilecolor,cellUV).r;
 // Preserve source tiles while using their native shadow alpha and cell color.
 vec3 c=base.rgb*(.82+.18*light)*(.70+.30*baked.a)*(.88+.12*tint);
 c+=baked.rgb*.13;
 color=vec4(c,1.);
}`;
function compile(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
export class ImportedTerrain {
 constructor(gl){
  this.gl=gl;const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  this.program=p;this.u=Object.fromEntries(['camera','viewport','extent','tileColorShift','ground','lighting','tilecolor','waterPass','waterOpacity','deckDepthBias'].map(k=>[k,gl.getUniformLocation(p,k)]));
 }
 bind(scene){
  if(this.active===scene)return;
  const gl=this.gl;
  if(this.active){gl.deleteVertexArray(this.vao);gl.deleteBuffer(this.buffer);gl.deleteVertexArray(this.waterVao);gl.deleteBuffer(this.waterBuffer);for(const t of this.textures)gl.deleteTexture(t);}
  this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,scene.importedGround,gl.STATIC_DRAW);
  for(const [i,n,offset]of [[0,3,0],[1,2,12],[2,1,20],[3,2,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);}
  const [ex,ey]=scene.renderExtent??scene.layout.relief.extent,wh=scene.water?.height??-10000;
  const water=new Float32Array([[-ex,-ey],[ex,-ey],[-ex,ey],[-ex,ey],[ex,-ey],[ex,ey]].flatMap(([x,y])=>[x,y,wh,0,0,1,0,0]));
  this.waterVao=gl.createVertexArray();gl.bindVertexArray(this.waterVao);this.waterBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.waterBuffer);gl.bufferData(gl.ARRAY_BUFFER,water,gl.STATIC_DRAW);
  for(const [i,n,offset]of [[0,3,0],[1,2,12],[2,1,20],[3,2,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);}
  this.textures=[scene.groundImage,scene.lightImage,scene.tileImage].map((img,i)=>{
   const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i===0?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
   if(i===0){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);}
   return t;
  });gl.bindVertexArray(null);this.active=scene;this.lastKey=null;
 }
 render(scene,camera,width,height,dpr,shake=0){
  this.bind(scene);const gl=this.gl,key=[camera.x,camera.y,camera.zoom,width,height,dpr,shake].join('/');
  if(key===this.lastKey)return true;
  const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));if(gl.canvas.width!==w||gl.canvas.height!==h){gl.canvas.width=w;gl.canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(.12,.17,.14,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  gl.useProgram(this.program);gl.bindVertexArray(this.vao);gl.uniform4f(this.u.camera,camera.x,camera.y,camera.zoom,shake);gl.uniform2f(this.u.viewport,width,height);gl.uniform2fv(this.u.extent,scene.layout.relief.extent);gl.uniform2fv(this.u.tileColorShift,scene.tileColorShift??[0,0]);
  for(const [i,key]of ['ground','lighting','tilecolor'].entries()){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,this.textures[i]);gl.uniform1i(this.u[key],i);}
  gl.uniform1f(this.u.deckDepthBias,0);
  const waterOpacity=scene.water?.opacity??1;
  if(scene.water && waterOpacity===1){
   gl.bindVertexArray(this.waterVao);gl.uniform1i(this.u.waterPass,1);
   gl.uniform1f(this.u.waterOpacity,1);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  gl.bindVertexArray(this.vao);gl.uniform1i(this.u.waterPass,0);
  const deck = scene.deckVertices || 0, native = scene.groundVertices-deck;
  gl.drawArrays(gl.TRIANGLES,0,native);
  if(deck){
   // Authored boardwalks stay visible over the bank they cross. Only
   // the draw order changes: this doesn't raise the mesh or actor feet.
   gl.uniform1f(this.u.deckDepthBias,scene.deckDepthBias || 0);
   gl.drawArrays(gl.TRIANGLES,native,deck);
  }
  if(scene.water && waterOpacity<1){
   // On ship decks, keep the submerged native planks visible; don't change legacy water.
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
   gl.bindVertexArray(this.waterVao);gl.uniform1i(this.u.waterPass,1);
   gl.uniform1f(this.u.waterOpacity,waterOpacity);gl.uniform1f(this.u.deckDepthBias,0);
   gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);gl.disable(gl.BLEND);
  }
  gl.bindVertexArray(null);this.lastKey=key;return true;
 }
}
