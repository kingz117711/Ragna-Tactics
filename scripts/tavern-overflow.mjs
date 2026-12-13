// The embedded Tavern room scene is generated art (>4 MB). Apply the small,
// reviewable renderer changes at build/serve time instead of editing the asset.
export const TAVERN_ROOM_URL = '/assets/tavern-37ce29448945/room.js';
export const TAVERN_ROOM_ASSET = TAVERN_ROOM_URL.slice(1);

const changes = [
  ["drawUnit state", ` let frame,img;
`, ` let frame,img,bodySize=null,origin=[0,0];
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

// The Hall shares the generated room's native pose, walking and depth compositor.
// Fail at build time if a replacement bundle changes the integration points.
export function prepareTavern(source) {
  source = rewriteTavernRoom(source);
  for (const [match, replacement] of [
    ['const gap=.26;', `const hall=globalThis.hearthHall;
if(hall){
 entrance.splice(0,2,...hall.entrance);
 seats.splice(0,seats.length,...hall.seats);
 obstacles.splice(0,obstacles.length,...hall.obstacles);
 Object.assign(world,hall.bounds);
}
const gap=.26;`],
    ['(z>=156+gap', '(!hall&&z>=156+gap'],
    ['z>160+gap', 'z>(hall?world.near:160)+gap'],
    ['for(let x=120;x<=140;x+=.4)', 'for(let x=hall?117.6:120;x<=(hall?142.4:140);x+=.4)'],
    // A seat's approach and pointer-selected destinations need not fall on
    // the 0.4-unit grid. Connect the final segment only if it is walkable.
    ['let end=nearby(want,(_,i,d)=>prev[i]>=0&&d<=nearRadius);', `let end=hall&&canWalk(want)?nearby(want,(p,i,d)=>prev[i]>=0&&d<.72&&lineClear(p,want)):-1;
 if(end<0)end=nearby(want,(_,i,d)=>prev[i]>=0&&d<=nearRadius);`],
    ['const order=[', 'const order=hall?.order??['],
    ['const fs=`#version', 'const fs=hall?.fragment??`#version'],
    ['const bytes=Uint8Array.from(atob(coords),c=>c.charCodeAt(0));', 'const bytes=coords instanceof Float32Array?coords:Uint8Array.from(atob(coords),c=>c.charCodeAt(0));'],
    ['const targets=[texture(),texture()];','const targets=[texture(),texture()];const resolve=hall?.createResolve(gl,compile);'],
    ['gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);', `if(resolve){resolve(targets[0]);gl.useProgram(program);}
  else gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);`],
    ['createOrbitRenderer(ASSETS)', 'createOrbitRenderer(hall?.model()??ASSETS)'],
    ['const defaultAngle=44, baseYaw=-2.58;', 'const defaultAngle=hall?29:44, baseYaw=hall ? -.105 : -2.58;'],
    ['angle=Math.max(34,', 'angle=Math.max(hall?16:34,'],
    ['view=cameraFor(camera);scene=', 'hall?.frame(camera,w,h,zoom);view=cameraFor(camera);scene='],
    ['if(userId)canvas.focus', 'hall?.select(userId);if(userId)canvas.focus'],
    ['if(userId&&!controlled()){userId=null;reset();}', 'if(userId&&!controlled()){userId=null;reset();hall?.select(null);}'],
    ['ctx.drawImage(scene,0,0);', `ctx.drawImage(scene,0,0);
 if(hall){
  hall.light(ctx,view,camera,depth,motion.matches?0:time);
  if(hall.portrait&&controlled()){
   const preview={...controlled(),seat:null,at:hall.stage,heading:hall.direction};
   drawUnit(preview,motion.matches?0:time);
   canvas.dataset.controlledName=preview.name;
   canvas.dataset.previewOutfit=preview.nativeOutfit??'';
   canvas.dataset.previewAccessories=preview.nativeAccessories??'';
   return;
  }
  if(canvas.dataset.previewOutfit!==undefined){
   delete canvas.dataset.previewOutfit;delete canvas.dataset.previewAccessories;
  }
  drawUnit({id:'host',name:'Innkeeper',job:'merchant',sex:'f',at:[134.3,164.55],heading:view.heading(0,1)},time);
 }`],
    ['const foot=project(where,seat?2+seat.h:2);', 'const foot=project(where,seat?2+seat.h:2);hall?.track(unit.id,foot,camera.scale);'],
    ['mark(unit.name,{x:foot.x,y:bodyY-5}', 'mark(unit.name,{x:foot.x,y:hall?foot.y-camera.scale*(seat?2.26:3.1):bodyY-5}'],
    // Skip transparent padding in the shared depth loop. It dominates the
    // enlarged accessory tiles and can never occlude another pixel.
    ['if(x+i<0||y+j<0||x+i>=w||y+j>=h)continue;', 'if(!buf[(j*fw+i)*4+3]||x+i<0||y+j<0||x+i>=w||y+j>=h)continue;'],
    ['time-lastAmbientPaint>=75', 'time-lastAmbientPaint>=(hall?50:75)'],
    ['if(timed||time-lastAmbientPaint>=100)', 'if(hall||timed||time-lastAmbientPaint>=100)'],
    ['if(depth){const im=letter', 'if(depth&&!hall?.portrait){const im=letter'],
    ['if(!ready||!controlled()||', 'if(hall?.portrait||!ready||!controlled()||'],
    ['if(!ready)return;\n if(holding.size', `if(!ready)return;
 if(hall?.portrait){
  if(repaint||(!motion.matches&&time-lastAmbientPaint>=100)){
   lastAmbientPaint=time;repaint=false;refreshControls();paint(time);
  }
  return;
 }
 if(holding.size`],
    ["canvas.addEventListener('wheel',e=>{", "canvas.addEventListener('wheel',e=>{if(hall?.portrait)return;"],
    ["if(e.button===2&&e.pointerType", "if(hall?.portrait)return; if(e.button===2&&e.pointerType"],
    ['if(e.button===0&&!cameraDrag)pointer=canvasPoint(e);', `if(e.button===0&&!cameraDrag){
  pointer=canvasPoint(e);hall?.startDrag(e,view,camera.scale*canvas.getBoundingClientRect().width/w);
 }`],
    ['if(cameraDrag?.id!==e.pointerId)return;', 'if(cameraDrag?.id!==e.pointerId){hall?.drag(e);return;}'],
    ['if(!ready||!pointer||e.button!==0)return;', 'if(hall?.endDrag(e)){pointer=null;return;} if(!ready||!pointer||e.button!==0)return;'],
    ['if(chosenSeat?.[1]<hit)', 'if(hall?.pick(end))return; if(chosenSeat?.[1]<hit)'],
    ['ready=true;updateRoster();reset();', `ready=true;updateRoster();reset();
  hall?.connect({
   ids:()=>people.map(u=>u.id),
   target:()=>userId?(active?[active.x,active.z]:player):null,
   reset:(pitch)=>{zoom=1;framing=[...origin];applyCamera(pitch??defaultAngle,0);},
   redraw:()=>applyCamera(),
   repaint:()=>{repaint=true;}
  });`],
    ['if(repaint){repaint=false;refreshControls();paint(time);}', 'if(repaint){repaint=false;refreshControls();paint(time);hall?.follow(view,w,h);}'],
  ]) {
    const index = source.indexOf(match);
    if (index < 0 || source.lastIndexOf(match) !== index) throw Error('Unexpected Tavern marker ' + match);
    source = source.slice(0,index) + replacement + source.slice(index + match.length);
  }
  return source;
}
