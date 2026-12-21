import {towerFxAtlas} from './tower-fx-atlas.js';

// Exact approved Arrow Storm art flattened offline, so a Tower cast does not
// start a donor scene, redraw missed frames, or read back a live canvas.
let loading=null;
const samples=[];
export function warmTowerArrowStorm(){
  if(loading||typeof Image!=='function'||typeof createImageBitmap!=='function')return loading;
  loading=(async()=>{
    const image=new Image();
    image.fetchPriority='low';image.decoding='async';
    image.src=new URL('./baked/arrow-storm-fx.webp',import.meta.url).href;
    await image.decode();
    if(image.naturalWidth!==towerFxAtlas.w||image.naturalHeight!==towerFxAtlas.h)return;
    // A single HTML Image crop still incurred a late 450ms+ raster upload.
    // Slice decoded, immutable per-frame images while the lobby is waiting.
    // The draw loop never receives the large source atlas.
    const base=await createImageBitmap(image);
    try{
      for(let i=0;i<towerFxAtlas.frames.length;i++){
        const rect=towerFxAtlas.frames[i];
        if(rect){
          const [x,y,w,h]=rect;
          samples[i]=await createImageBitmap(base,x,y,w,h);
        }
        if(i%8===7)await new Promise(resolve=>setTimeout(resolve,0));
      }
    }finally{base.close();}
  })().catch(()=>{/* Keep the lightweight field fallback if prewarming fails. */});
  return loading;
}
export function isTowerArrowStorm(frame){return frame?.donor==='rg_storm'&&frame.anchor==='target'&&!frame.impactOnly;}
export function drawTowerArrowStorm(ctx,frame){
  if(!isTowerArrowStorm(frame))return false;
  if(frame.age>=towerFxAtlas.duration||frame.reduced&&frame.age>=.9)return true;
  const pose=frame.reduced?Math.min(.50,towerFxAtlas.duration*.5):frame.age;
  const i=Math.min(towerFxAtlas.frames.length-1,Math.floor(pose*towerFxAtlas.fps+1e-6));
  const sample=towerFxAtlas.frames[i];
  if(!sample)return true;
  const sprite=samples[i];
  if(!sprite){warmTowerArrowStorm();return false;}
  const [,,,,left,top,dw,dh]=sample;
  const z=Math.max(.44,Math.min(1.18,frame.zoom/.64));
  ctx.save();
  try{
    if(frame.reduced)ctx.globalAlpha*=Math.min(.65,Math.max(0,(.9-frame.age)*1.25));
    ctx.drawImage(sprite,frame.to.x+(left-440)*z,frame.to.y+(top-223)*z,dw*z,dh*z);
  }finally{ctx.restore();}
  return true;
}
