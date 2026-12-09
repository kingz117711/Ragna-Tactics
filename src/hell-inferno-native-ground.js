// Native STR component 728 (hell_in), not a replacement for the complete
// effect. The normal Renewal artwork remains on top and still paints if this
// optional atlas is unavailable. No gameplay events, sound, or life changes.
export const HELL_GROUND_ID='wl_hell_inferno';
export const HELL_GROUND_ASSET='/assets/renewal-native/hell-inferno-ground.webp';
const FRAME_COUNT=25,COLUMNS=5,TILE_W=180,TILE_H=150;
const lifetime=.95, fadeIn=.08, fadeOut=.22, retryDelay=2500;
let decoded=null,pending=false,retryAt=0;

export function nativeHellGroundIndex(age,{reduced=false}={}){
 if(!Number.isFinite(age)||age<0||age>=lifetime)return -1;
 // STR 60 fps, type 3, advances 1/6 texture per key and wraps. Fit
 // the component within the existing field lifetime; no time rescaling.
 return reduced?5:Math.floor(age*10)%FRAME_COUNT;
}
export function nativeHellGroundReady(now=performance.now()){
 if(decoded||pending||now<retryAt||typeof Image!=='function')return decoded;
 pending=true;
 const image=new Image();
 image.src=HELL_GROUND_ASSET;
 image.decode().then(()=>{
  if(image.naturalWidth===COLUMNS*TILE_W&&image.naturalHeight===COLUMNS*TILE_H)decoded=image;
 },()=>{}).finally(()=>{pending=false;if(!decoded)retryAt=now+retryDelay;});
 return decoded;
}
export function paintNativeHellGround(ctx,image,point,age,reduced=false){
 const idx=nativeHellGroundIndex(age,{reduced});
 if(idx<0||!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||
    !image||image.naturalWidth!==900||image.naturalHeight!==750)return false;
 const opacity=Math.min(1,age/fadeIn,(lifetime-age)/fadeOut)*(reduced?.18:.38);
 if(opacity<=0)return false;
 ctx.save();
 try{
  ctx.globalAlpha*=opacity;
  // The source is SRCALPHA + DESTALPHA. The battlefield is opaque,
  // so additive color over the backdrop is the appropriate field blend.
  ctx.globalCompositeOperation='lighter';
  ctx.drawImage(image,(idx%COLUMNS)*TILE_W,Math.floor(idx/COLUMNS)*TILE_H,TILE_W,TILE_H,
   point.x-60,point.y-50,120,100);
 }finally{ctx.restore();}
 return true;
}
