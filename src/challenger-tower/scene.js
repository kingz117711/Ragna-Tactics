import {towerLayout,halls} from './layout.js';
import {sheet,materials} from './materials.js';
import {architecture} from './architecture.js';
import {groundLayer,span} from './pavement.js';

// Render the indexed field mesh once per room load, before its parapets.
// The independent terrain canvas never takes ownership of the game's GL state.
function bakeFloor(ctx,{texture,mesh}){
  const surface=document.createElement('canvas');
  surface.width=texture.width;surface.height=texture.height/2;
  const gl=surface.getContext('webgl2',{alpha:true,antialias:false,depth:false});
  if(!gl){ctx.drawImage(texture,-span/2,-span/4,span,span/2);return false;}
  const program=gl.createProgram();
  for(const [type,source] of [
    [gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 xyz;
      out vec2 uv;
      void main(){
        vec2 plane=vec2(xyz.x-xyz.y,xyz.x+xyz.y)*22.;
        uv=plane/${span}.+.5;
        gl_Position=vec4(plane.x,-plane.y+2.*xyz.z,0.,${span/2}.);
      }`],
    [gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      uniform sampler2D material;
      in vec2 uv;
      out vec4 color;
      void main(){color=texture(material,uv);}`]
  ]){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  for(const [kind,data] of [[gl.ARRAY_BUFFER,mesh.vertices],[gl.ELEMENT_ARRAY_BUFFER,mesh.indices]]){
    gl.bindBuffer(kind,gl.createBuffer());gl.bufferData(kind,data,gl.STATIC_DRAW);
  }
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0);
  ctx.drawImage(surface,-span/2,-span/4,span,span/2);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return true;
}

export async function createTowerScene(id){
  const layout=towerLayout(id),images=await materials(id);
  const floor=groundLayer(id,images);
  const c=sheet(2060,1250,1.5);
  const art=architecture(c,id,images);
  art.background();
  const webgl=bakeFloor(c,floor);
  art.foreground();
  const minimap=sheet(400,Math.round(400*600/1400));
  minimap.drawImage(c.canvas,(1030-700)*1.5,(625-300)*1.5,2100,900,-200,-86,400,172);
  return {id,name:halls[id].name,layout,mesh:floor.mesh,relief:floor.relief,webgl,minimap:minimap.canvas,
    // Invoke under the same field transform as units. Time is in seconds.
    draw(ctx,time=0,cleared=false){
      ctx.drawImage(c.canvas,-1030,-625,2060,1250);
      art.effects(ctx,time,cleared);
    }
  };
}
