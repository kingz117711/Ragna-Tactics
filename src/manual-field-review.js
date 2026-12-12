// Field cursor and placement art decoded from the original RO client.
const root='/assets/manual-field-ui/';
let atlas,decal,magic;
export function primeManualFieldArt(){
 if(atlas)return;
 const load=name=>{const im=new Image();im.src=root+name;return im;};
 atlas=load('ro-native-cursor-atlas.png');decal=load('ro-native-ground.png');magic=load('ro-native-magic-target.png');
}
const ready=i=>i?.complete&&i.naturalWidth>0;
export const manualFieldCursorReady=()=>Boolean(ready(atlas));
const seq={default:[0,1,100],attack:[11,1,100],denied:[12,1,100],target:[13,20,50]};
export function reviewNativeCursor(ctx,point,kind,clock,reduce){
 if(!ready(atlas)||!point||!kind)return;
 const [first,count,delay]=seq[kind],offset=reduce?0:Math.floor(clock/delay)%count;
 ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.drawImage(atlas,(first+offset)*80,0,80,80,Math.round(point.x)-28,Math.round(point.y)-38,80,80);ctx.restore();
}
function floorPlane(ctx,renderer,point,radius){
 const mid=renderer.surface(point.x,point.y),a=renderer.surface(point.x+radius,point.y),b=renderer.surface(point.x,point.y+radius);
 ctx.transform(a.x-mid.x,a.y-mid.y,b.x-mid.x,b.y-mid.y,mid.x,mid.y);
}
export function reviewGroundArt(ctx,renderer,point,aoe,clock,reduce){
 if(!point)return;
 const sprite=aoe?magic:decal;if(!ready(sprite))return;
 ctx.save();floorPlane(ctx,renderer,point,aoe?.radius??.50);
 ctx.globalAlpha=aoe?(aoe.casting?.53:.34):1;
 if(aoe?.casting&&!reduce)ctx.rotate((clock/1000)*2.3);
 const correction=aoe?256/217:1;
 ctx.drawImage(sprite,-correction,-correction,2*correction,2*correction);
 ctx.restore();
}
