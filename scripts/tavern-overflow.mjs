// The embedded Tavern room scene is generated art (>4 MB). Apply the small,
// reviewable renderer changes at build/serve time instead of editing the asset.
export const TAVERN_ROOM_URL = '/assets/tavern-37ce29448945/room.js';
export const TAVERN_ROOM_ASSET = TAVERN_ROOM_URL.slice(1);

const changes = [
  ["drawUnit state", ` let frame=poseFrame(mode,face,unit.elapsed??0), img=actors;
`, ` let frame=poseFrame(mode,face,unit.elapsed??0), img=actors, bodySize=null, origin=[0,0];
`],
  ["composite frame", `  if(hair){
   frame=[0,0,tw,th];img=hair.tile;
`, `  if(hair){
   frame=[0,0,hair.tile.width,hair.tile.height];img=hair.tile;
   bodySize=[tw,th];origin=hair.origin??origin;
`],
  ["padded stamp and depth", ` const fw=Math.ceil(sw*scale),fh=Math.ceil(sh*scale);
 if(stamps.width!==fw||stamps.height!==fh){stamps.width=fw;stamps.height=fh;}else letter.clearRect(0,0,fw,fh);
 letter.imageSmoothingEnabled=false;
 letter.drawImage(img,sx,sy,sw,sh,0,0,fw,fh);
 const x=Math.round(foot.x-anchor[0]*scale),y=Math.round(foot.y-anchor[1]*scale);
 if(depth){const im=letter.getImageData(0,0,fw,fh),buf=im.data;
  const len=seat?Math.hypot(seat.dx,seat.dz):1;
  const forward=seat?(project([where[0]+seat.dx/len,where[1]+seat.dz/len],2+seat.h).near-foot.near):0;
  for(let j=0;j<fh;j++)for(let i=0;i<fw;i++){
   if(x+i<0||y+j<0||x+i>=w||y+j>=h)continue;
   const near=depth[(y+j)*w+x+i];
   const below=(j-anchor[1]*scale)/scale;
   // Keep foreground furniture occlusion, but don't test bent knees
   // and legs on the same depth plane as the sitter's hip.
   const bend=seat?forward*.55*Math.min(1,Math.max(0,(below+10)/20)):0;
   if(near!==255&&camera.depthMin+near*camera.depthStep>foot.near+(seat?.31:.18)+bend+(anchor[1]*scale-j)*Math.tan(camera.pitch)/camera.scale)
    buf[(j*fw+i)*4+3]=0;
  }
  letter.putImageData(im,0,0);
 }
`, ` const [bodyWidth,bodyHeight]=bodySize??[sw,sh];
 const bodyRasterW=Math.ceil(bodyWidth*scale),bodyRasterH=Math.ceil(bodyHeight*scale);
 const ratioX=bodyRasterW/bodyWidth,ratioY=bodyRasterH/bodyHeight;
 const padX=Math.ceil(origin[0]*ratioX),padY=Math.ceil(origin[1]*ratioY);
 const fw=padX+bodyRasterW+Math.ceil((sw-origin[0]-bodyWidth)*ratioX),fh=padY+bodyRasterH+Math.ceil((sh-origin[1]-bodyHeight)*ratioY);
 if(stamps.width!==fw||stamps.height!==fh){stamps.width=fw;stamps.height=fh;}else letter.clearRect(0,0,fw,fh);
 letter.imageSmoothingEnabled=false;
 letter.drawImage(img,sx,sy,sw,sh,padX-origin[0]*ratioX,padY-origin[1]*ratioY,sw===bodyWidth?bodyRasterW:sw*ratioX,sh===bodyHeight?bodyRasterH:sh*ratioY);
 const bodyX=Math.round(foot.x-anchor[0]*scale),bodyY=Math.round(foot.y-anchor[1]*scale);
 const x=bodyX-padX,y=bodyY-padY,depthPivot=anchor[1]*scale+padY;
 if(depth){const im=letter.getImageData(0,0,fw,fh),buf=im.data;
  const len=seat?Math.hypot(seat.dx,seat.dz):1;
  const forward=seat?(project([where[0]+seat.dx/len,where[1]+seat.dz/len],2+seat.h).near-foot.near):0;
  for(let j=0;j<fh;j++)for(let i=0;i<fw;i++){
   if(x+i<0||y+j<0||x+i>=w||y+j>=h)continue;
   const near=depth[(y+j)*w+x+i];
   const below=(j-depthPivot)/scale;
   // Keep foreground furniture occlusion, but don't test bent knees
   // and legs on the same depth plane as the sitter's hip.
   const bend=seat?forward*.55*Math.min(1,Math.max(0,(below+10)/20)):0;
   if(near!==255&&camera.depthMin+near*camera.depthStep>foot.near+(seat?.31:.18)+bend+(depthPivot-j)*Math.tan(camera.pitch)/camera.scale)
    buf[(j*fw+i)*4+3]=0;
  }
  letter.putImageData(im,0,0);
 }
`],
  ["fixed label and activity anchors", ` if(unit.self||(seat&&focus?.id===seat.id))mark(unit.name,{x:foot.x,y:y-5},unit.self);
 unit.banterAnchor={x:foot.x,y:y+Math.round(fh*.29)};
`, ` if(unit.self||(seat&&focus?.id===seat.id))mark(unit.name,{x:foot.x,y:bodyY-5},unit.self);
 unit.banterAnchor={x:foot.x,y:bodyY+Math.round(bodyRasterH*.29)};
`],
];

export function rewriteTavernRoom(source) {
  if (typeof source !== 'string') throw new TypeError('Tavern room source must be a UTF-8 string.');
  for (const [name, previous, next] of changes) {
    const start = source.indexOf(previous);
    if (start < 0 || source.indexOf(previous, start + previous.length) !== -1) {
      throw new Error(`Tavern overflow: expected exactly one renderer marker for ${name}.`);
    }
    source = source.slice(0, start) + next + source.slice(start + previous.length);
  }
  return source;
}
