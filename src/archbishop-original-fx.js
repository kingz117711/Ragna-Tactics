// Native RO effect textures, drawn to match the captured client timing.
// This is the battlefield renderer's reconstruction, not an exported STR.
export const ARCHBISHOP_ART=Object.freeze({
 oratio:{url:'/assets/ro-skill-fx/oratio-circle.png',size:512,keyBlack:true},
 renovatio:{url:'/assets/ro-skill-fx/renovatio-beam.png',size:256,tint:'#ffe8b9'},
});
export const archbishopFieldKind=skillId=>skillId==='ab_oratio'?'oratio':skillId==='ab_renovatio'?'renovatio':null;
const limit=(x)=>Math.max(0,Math.min(1,x));
export function archbishopStatusFrame(kind,remaining,time,barY,reduced=false){
 if(!Number.isFinite(remaining)||remaining<=0||!Number.isFinite(time)||!Number.isFinite(barY))return null;
 if(kind==='oratio')return {kind,x:0,y:barY-34,angle:reduced?0:(time*.55)%(2*Math.PI),opacity:limit(remaining/.35)*(reduced?.38:.74)};
 if(kind==='renovatio'){
  const age=Math.max(0,10-remaining);
  if(age>=3.2)return null;
  // Original beam is diagonal, present early and fades fully around 3.2 s.
  return {kind,x:-3,y:barY+10,angle:-.43,opacity:limit(age/.16)*limit((3.2-age)/.55)*(reduced?.31:.62)};
 }
 return null;
}
// The original BMP drew additive black over the client framebuffer; on
// our transparent sprite canvas opaque black would darken the separate map.
export function keyOratioBlack(pixels){
 for(let i=0;i<pixels.length;i+=4){
  const power=Math.max(pixels[i],pixels[i+1],pixels[i+2])/255;
  pixels[i]=82;pixels[i+1]=255;pixels[i+2]=212;
  pixels[i+3]=Math.round(pixels[i+3]*power);
 }
}
function tintTexture(image,{size,tint,keyBlack},doc){
 const c=doc.createElement('canvas');c.width=c.height=size;
 const ctx=c.getContext('2d');
 if(!ctx)return image;
 ctx.drawImage(image,0,0);
 if(keyBlack){
  const frame=ctx.getImageData(0,0,size,size);
  keyOratioBlack(frame.data);
  ctx.putImageData(frame,0,0);
  return c;
 }
 ctx.globalCompositeOperation='multiply';
 ctx.fillStyle=tint;ctx.fillRect(0,0,size,size);
 ctx.globalCompositeOperation='destination-in';
 ctx.drawImage(image,0,0);
 return c;
}
export class ArchbishopOriginalFx {
 constructor(){this.images=new Map();this.textures=new Map();}
 ready(kind){return this.textures.has(kind);}
 texture(kind){
  if(this.textures.has(kind))return this.textures.get(kind);
  if(!ARCHBISHOP_ART[kind]||typeof globalThis.Image!=='function')return null;
  if(!this.images.has(kind)){
   const image=new Image();
   image.decoding='async';image.src=ARCHBISHOP_ART[kind].url;this.images.set(kind,image);
  }
  const image=this.images.get(kind),spec=ARCHBISHOP_ART[kind];
  if(!image.complete||image.naturalWidth!==spec.size||image.naturalHeight!==spec.size)return null;
  const texture=globalThis.document?tintTexture(image,spec,document):image;
  this.textures.set(kind,texture);return texture;
 }
 draw(ctx,frame){
  if(!frame||frame.opacity<=0)return false;
  const texture=this.texture(frame.kind);
  if(!texture)return false;
  ctx.save();
  try{
   ctx.translate(frame.x,frame.y);ctx.rotate(frame.angle);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=frame.opacity;
   if(frame.kind==='oratio')ctx.drawImage(texture,-46,-46,92,92);
   else {
    ctx.drawImage(texture,-14,-184,28,205);
    ctx.globalAlpha*=.46;
    ctx.drawImage(texture,-7,-193,14,220);
   }
  } finally {ctx.restore();}
  return true;
 }
}
