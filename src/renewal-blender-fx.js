// Original sprite sheets rendered in Blender. Mechanics, timing
// of the actual cast, damage UI, and sound are still taken from the game.
import routes from './renewal-blender-fx-catalog.json' with {type:'json'};
export const RENEWAL_BLENDER_FX = Object.freeze(routes);
const loaded=new Map();
export async function loadRenewalBlenderFx(id) {
  const cue=RENEWAL_BLENDER_FX[id];
  if(!cue||typeof Image!=='function')return null;
  if(!loaded.has(id)){
    const image=new Image();
    image.src='/assets/renewal-blender/'+cue.name+'.webp';
    loaded.set(id,image.decode().then(()=>image.naturalWidth===768&&image.naturalHeight===768?image:null)
      .catch(()=>null).then(result=>{if(!result)loaded.delete(id);return result;}));
  }
  return loaded.get(id);
}
export function drawRenewalBlenderFx(ctx,id,image,point,age,reduced=false,path=null) {
  if(!image||!point||age<0)return false;
  const {seconds,size,stage,span}=RENEWAL_BLENDER_FX[id];
  if(age>=seconds)return false;
  const frame=reduced?7:Math.min(15,Math.floor(age/seconds*16));
  // Source camera projects ground at y=109 inside a 192-pixel frame.
  ctx.save();
  ctx.globalAlpha=reduced ? Math.min(.85,age*7,(seconds-age)*3) : 1;
  const tile=[(frame%4)*192,Math.floor(frame/4)*192,192,192];
  if(stage==='line'&&path){
    const {from,to}=path,dx=to.x-from.x,dy=to.y-from.y;
    const stretch=Math.max(size,Math.hypot(dx,dy)/(span||.66));
    ctx.translate((from.x+to.x)/2,(from.y+to.y)/2);
    ctx.rotate(Math.atan2(dy,dx));
    ctx.drawImage(image,...tile,-stretch/2,-size*(109/192),stretch,size);
  }else{
    ctx.drawImage(image,...tile,point.x-size/2,point.y-size*(109/192),size,size);
  }
  ctx.restore();
  return true;
}
