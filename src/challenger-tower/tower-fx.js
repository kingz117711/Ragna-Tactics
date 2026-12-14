import {towerFxAtlas} from './tower-fx-atlas.js';

// Exact approved Arrow Storm art flattened offline, so a Tower cast does not
// start a donor scene, redraw missed frames, or read back a live canvas.
let image=null,loaded=false,failed=false;
export function warmTowerArrowStorm(){
  if(image||failed||typeof Image!=='function')return;
  image=new Image();
  image.fetchPriority='low';image.decoding='async';
  image.src=new URL('./baked/arrow-storm-fx.webp',import.meta.url).href;
  const pending=image;
  void pending.decode().then(()=>{
    loaded=pending.naturalWidth===towerFxAtlas.w&&pending.naturalHeight===towerFxAtlas.h;
  },()=>{if(image===pending){image=null;failed=true;}});
}
export function isTowerArrowStorm(frame){return frame?.donor==='rg_storm'&&frame.anchor==='target'&&!frame.impactOnly;}
export function drawTowerArrowStorm(ctx,frame){
  if(!isTowerArrowStorm(frame))return false;
  if(frame.age>=towerFxAtlas.duration||frame.reduced&&frame.age>=.9)return true;
  if(!loaded){warmTowerArrowStorm();return false;}
  const pose=frame.reduced?Math.min(.50,towerFxAtlas.duration*.5):frame.age;
  const sample=towerFxAtlas.frames[Math.min(towerFxAtlas.frames.length-1,Math.floor(pose*towerFxAtlas.fps+1e-6))];
  if(!sample)return true;
  const [x,y,w,h,left,top,dw,dh]=sample;
  const z=Math.max(.44,Math.min(1.18,frame.zoom/.64));
  ctx.save();
  try{
    if(frame.reduced)ctx.globalAlpha*=Math.min(.65,Math.max(0,(.9-frame.age)*1.25));
    ctx.drawImage(image,x,y,w,h,frame.to.x+(left-440)*z,frame.to.y+(top-223)*z,dw*z,dh*z);
  }finally{ctx.restore();}
  return true;
}
