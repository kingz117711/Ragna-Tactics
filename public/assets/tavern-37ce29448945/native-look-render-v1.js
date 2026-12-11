/* Native actors use exact layered wardrobe frames, never generic stand-ins. */
(() => {
 const index=globalThis.ragnaTavernNativeLookIndex;
 const classic=globalThis.ragnaTavernClassicAccessoryFits;
 const cache=new Map(), dyedBody=new Map(), dyedHair=new Map(), headImages=new WeakMap();
 const bundles=globalThis.ragnaTavernSelectedAssets;
 const overImages=new Map(), selectedLoads=new Map(), completed=new Map();
 function bundle(type,key,onReady){
  const getter=()=>({heads:globalThis.ragnaTavernSelectedHeads,items:globalThis.ragnaTavernNativePieces,direct:globalThis.ragnaTavernDirectHeads})[type]?.[key];
  const value=getter();
  if(value)return value;
  const url=bundles?.[type]?.[key];
  const now=Date.now();
  if(!url||(selectedLoads.get(url)??0)>now)return null;
  const script=document.createElement('script');
  selectedLoads.set(url,Infinity);
  script.src='./'+url;
  const settle=()=>{
   selectedLoads.set(url,getter()?Infinity:Date.now()+5000);
   script.remove();onReady();
  };
  script.addEventListener('load',settle,{once:true});
  script.addEventListener('error',settle,{once:true});
  document.head.append(script);
  return null;
 }
 function accessory(asset,onReady){
  if(!asset)return null;
  const reference=asset.atlasPath||asset;
  if(!overImages.has(reference)){
   const image=new Image();image.onload=onReady;
   if(asset.atlasPath){
    if(!/^native-shared-[a-f0-9]{20}\.webp$/.test(asset.atlasPath))return null;
    image.crossOrigin='anonymous';image.src='./'+asset.atlasPath;
   }else image.src=asset.atlas;
   overImages.set(reference,image);
  }
  const image=overImages.get(reference);
  return image.complete&&image.naturalWidth?image:null;
 }
 const pending=new Set(), retryAt=new Map();
 const has=key=>Object.hasOwn(index,key)||Object.hasOwn(classic?.actors??{},key);
 function bodyTile(key,rectangle,dye,palette,image,coords){
  const id=[key,rectangle,dye].join('/');
  if(dyedBody.has(id))return dyedBody.get(id);
  const [x,y,w,h]=coords, tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,x,y,w,h,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h), p=pixels.data;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3])continue;
   const to=palette[(p[i]<<16)|(p[i+1]<<8)|p[i+2]];
   if(to===undefined)continue;
   p[i]=to>>>16;p[i+1]=(to>>>8)&255;p[i+2]=to&255;
  }
  ctx.putImageData(pixels,0,0);
  if(dyedBody.size>=160)dyedBody.delete(dyedBody.keys().next().value);
  dyedBody.set(id,tile);
  return tile;
 }
 function bankHead(key,hair,coords,onReady){
  const sex=key.split(':').at(-1),[style,dye]=hair.split(':');
  const rec=bundle('heads',sex+':'+style,onReady);
  if(!rec)return null;
  const [ref,ax,ay,z]=coords;
  const id=[sex,hair,ref].join('/');
  const [sx,sy,w,h,l,t]=rec.tiles[ref], [dx,dy]=rec.attach[ref];
  if(!headImages.has(rec)){
   const image=new Image();image.onload=onReady;image.src=rec.src;
   headImages.set(rec,image);
  }
  const image=headImages.get(rec);
  if(!image.complete||!image.naturalWidth)return null;
  if(!dyedHair.has(id)){
   const tile=document.createElement('canvas');tile.width=w;tile.height=h;
   const ctx=tile.getContext('2d',{willReadFrequently:true});
   const colors=rec.dyes[dye];
   ctx.drawImage(image,sx,sy,w,h,0,0,w,h);
   const pixels=ctx.getImageData(0,0,w,h),p=pixels.data;
   for(let i=0;i<p.length;i+=4){
    if(!p[i+3])continue;
    const rgba=colors[(p[i]<<8|p[i+1])-1];
    if(rgba===undefined)return null;
    p[i]=rgba>>>24;p[i+1]=(rgba>>>16)&255;p[i+2]=(rgba>>>8)&255;p[i+3]=rgba&255;
   }
   ctx.putImageData(pixels,0,0);
   if(dyedHair.size>=160)dyedHair.delete(dyedHair.keys().next().value);
   dyedHair.set(id,tile);
  }
  return [dyedHair.get(id),ax+l+dx,ay+t+dy,z];
 }
 function getData(key,onReady) {
  if(!Object.hasOwn(index,key))return null;
  const data=globalThis.ragnaTavernNativeLooks?.[key];
  if(data)return data;
  if(!pending.has(key)&&Date.now()>=(retryAt.get(key)||0)){
   pending.add(key);
   const script=document.createElement('script');
   script.src='./'+index[key].script;
   script.onload=onReady;
   script.onerror=()=>{pending.delete(key);retryAt.set(key,Date.now()+5000);script.remove();};
   document.head.append(script);
  }
  return null;
 }
 const hasTimed=(job,sex,pieces)=>Array.isArray(pieces)&&pieces.some(name=>
  (index[job+':'+sex]?.accessories.includes(name)&&bundles.items?.[name+'-'+sex]?.startsWith('native-timed-'))||
  (name==='blackThunder'&&has(job+':'+sex)));
 function recoveredTrack(sex,name,mode,d,i,time,onReady){
  const donor='guillotineCross:'+sex;
  const asset=bundle('items','recovery:'+name+'-'+sex,onReady),img=accessory(asset,onReady);
  const route=asset?.recoveryTracks?.[donor]?.[mode]?.[d];
  const j=Math.min(i,(route?.length??0)-1), track=route?.[j];
  const head=getData(donor,onReady)?.bankHead?.[mode]?.[d]?.[j];
  if(!img||!track||!head)return null;
  const [delay,frames]=track,phase=delay?Math.floor(Math.max(0,time??0)/delay)%frames.length:0;
  return {asset,img,head,phase,layers:frames[phase]};
 }
 function classicPiece(name,sex,key,face,row,head,time,onReady){
  const fit=classic?.actors[key]?.tracks[row*8+face];
  if(!fit||!classic.items.includes(name))return null;
  const [mode,i,dx,dy]=fit;
  if(name==='blackThunder'){
   const track=recoveredTrack(sex,name,mode,face,i,time,onReady);
   if(!track||!head)return null;
   return {stamp:track.phase,img:track.img,layers:track.layers.map(([r,x,y,z])=>
    [...track.asset.rectangles[r],x+head[0]-track.head[1],y+head[1]-track.head[2],z<10000?0:z<15000?1:2,z])};
  }
  const asset=bundle('items',name+'-'+sex,onReady),img=accessory(asset,onReady);
  const frames=asset?.actions?.['assassinCross:'+sex]?.[mode]?.[face];
  const j=Math.min(i,(frames?.length??0)-1),layers=frames?.[j];
  if(!img||!layers)return null;
  return {stamp:j,img,layers:layers.map(([r,x,y,z])=>
   [...asset.rectangles[r],x+dx,y+dy,z<10000?0:z<15000?1:2,z])};
 }
 function classicFrame(key,unit,mode,d,elapsed,onReady){
  if(!unit.accessories?.some(name=>classic.items.includes(name)))return null;
  const data=classic.actors[key],route=data.actions[mode]?.[d];
  if(!route)return null;
  const row=route.rows[(mode==='walk'?Math.floor((elapsed??0)/route.ms):0)%route.rows.length];
  const look=globalThis.tavernSeatedHair?.({data},key,{...unit,sex:key.at(-1)},d,row,onReady);
  if(!look)return null;
  return {tile:look.tile,anchor:data.anchor.map((v,i)=>v+look.origin[i]),pieces:look.pieces??[],
    hair:look.styled?unit.hairStyle+':'+unit.hairDye:'2:0',dye:look.dyed?unit.outfitDye:0};
 }
 function frame(key,unit,mode,direction,elapsed,onReady,cosmeticTime) {
  if(!has(key))return null;
  if(classic?.actors?.[key])return classicFrame(key,unit,mode,direction,elapsed,onReady);
  const data=getData(key,onReady);
  if(!data)return null;
  if(!cache.has(key)){
   const image=new Image(),canvas=document.createElement('canvas');
   [canvas.width,canvas.height]=data.tile;
   image.onload=onReady;
   image.src=data.atlas;
   cache.set(key,{image,canvas,ctx:canvas.getContext('2d')});
  }
  const ready=cache.get(key);
  const {image,canvas,ctx}=ready;
  if(!image.complete||!image.naturalWidth)return null;
  const action=data.actions[mode]?.[direction];
  if(!action)return null;
  const i=Math.floor(Math.max(0,elapsed)/action.delay)%action.frames.length;
  const components=action.frames[i];
  const config=index[key], sex=key.split(':').at(-1);
  const requested={
   pieces:config.accessories.filter(name=>unit.accessories?.includes(name)),
   dye:config.dyes.includes(unit.outfitDye)?unit.outfitDye:0,
   hair:unit.hairStyle+':'+unit.hairDye,
  };
  if(!config.hair.includes(requested.hair))requested.hair='2:0';
  const bankCoords=data.bankHead?.[mode]?.[direction]?.[i];
  function resolve(look){
   let waiting=false, nativeHead=null;
   const decals=[], pad=[0,0,0,0], phaseStamps=[];
   if(bankCoords&&config.bankHair.includes(look.hair)){
    nativeHead=bankHead(key,look.hair,bankCoords,onReady);
    waiting=!nativeHead;
   }
   const direct=config.directHair?.includes(look.hair);
   if(direct){
    const [style,dye]=look.hair.split(':');
    const asset=bundle('direct',sex+':'+style,onReady);
    const image=accessory(asset,onReady);
    // Direct donor packs store one native head tuple per frame, not the
    // list of layers used by accessories. Avoid treating its scalar entries
    // as layers and leave the last complete wardrobe look visible while loading.
    const layer=asset?.actions?.[key]?.[dye]?.[mode]?.[direction]?.[i];
    const rect=Array.isArray(layer)&&layer.length===4?asset.rectangles[layer[0]]:null;
    if(!image||!rect)waiting=true;
    else {
     const [,x,y,z]=layer;
     decals.push([image,x,y,z,false,rect]);
    }
   }
   if(config.selectedAssets)for(const name of look.pieces){
    const fit=config.recovery?.includes(name);
    const borrowed=(config.calibrated||config.borrowBlack)&&name==='blackThunder';
    const asset=bundle('items',(fit||borrowed?'recovery:':'')+name+'-'+sex,onReady);
    const image=accessory(asset,onReady);
    if(!image){waiting=true;continue;}
    asset.padding?.[key]?.forEach((amount,i)=>{pad[i]=Math.max(pad[i],amount);});
    if(fit||borrowed){
     const donorKey=borrowed?'guillotineCross:'+sex:key;
     const framesForView=asset.recoveryTracks?.[donorKey]?.[mode]?.[direction];
     const j=borrowed?Math.min(i,(framesForView?.length??0)-1):i;
     const track=framesForView?.[j];
     if(!track){waiting=true;continue;}
     let dx=0,dy=0;
     if(borrowed){
      const core=getData(donorKey,onReady)?.bankHead?.[mode]?.[direction]?.[j];
      if(!core||!bankCoords){waiting=true;continue;}
      dx=bankCoords[1]-core[1];dy=bankCoords[2]-core[2];
     }
     const [delay,frames]=track;
     const phase=delay?Math.floor(Math.max(0,cosmeticTime??0)/delay)%frames.length:0;
     phaseStamps.push(name+':'+phase);
     for(const [r,ox,oy,z] of frames[phase]){
      const x=ox+dx,y=oy+dy;
      const rect=asset.rectangles[r],[,,w,h]=rect;
      pad[0]=Math.max(pad[0],-x);pad[1]=Math.max(pad[1],-y);
      pad[2]=Math.max(pad[2],x+w-data.tile[0]);pad[3]=Math.max(pad[3],y+h-data.tile[1]);
      decals.push([image,x,y,z,false,rect]);
     }
    }else if(asset.phase){
     const [delay,frames]=(mode==='sit'&&asset.seatPhase||mode==='walk'&&asset.walkPhase||asset.phase)[direction];
     const phase=delay?Math.floor(Math.max(0,cosmeticTime??0)/delay)%frames.length:0;
     phaseStamps.push(name+':'+phase);
     if(!bankCoords){waiting=true;continue;}
     const [,hx,hy,headZ]=bankCoords;
     const bodyZ=Math.min(...components.body.map(l=>l[3]).filter(z=>z>0));
     for(const [r,x,y,z,seatStage] of frames[phase]){
      // Combat idle/walk uses the exact field layer depth. On a seat
      // preserve the independently witnessed room-relative layering.
      const layerZ=mode!=='sit'?z:seatStage===0?bodyZ-1:seatStage===1?headZ-1:30000;
      const rect=asset.rectangles[r],[,,w,h]=rect,u=hx+x,v=hy+y;
      if(config.calibrated){
       pad[0]=Math.max(pad[0],-u);pad[1]=Math.max(pad[1],-v);
       pad[2]=Math.max(pad[2],u+w-data.tile[0]);pad[3]=Math.max(pad[3],v+h-data.tile[1]);
      }
      decals.push([image,u,v,layerZ,false,rect]);
     }
    }else {
     const donorKey=asset.actions[key]?key:config.transferFrom;
     const route=asset.actions[donorKey]?.[mode]?.[direction];
     if(!route){waiting=true;continue;}
     const j=Math.min(i,route.length-1);
     let dx=0,dy=0;
     if(donorKey!==key){
      if(config.garments?.includes(name)){
       const rows=config.garmentShift?.[mode+direction];
       [dx,dy]=rows?.[Math.min(i,rows.length-1)]??[0,0];
      } else {
       const core=getData(donorKey,onReady)?.bankHead?.[mode]?.[direction]?.[j];
       if(!core||!bankCoords){waiting=true;continue;}
       dx=bankCoords[1]-core[1];dy=bankCoords[2]-core[2];
      }
     }
     for(const [r,x,y,z] of route[j]){
      const rect=asset.rectangles[r],[,,w,h]=rect;
      if(donorKey!==key){
       pad[0]=Math.max(pad[0],-x-dx);pad[1]=Math.max(pad[1],-y-dy);
       pad[2]=Math.max(pad[2],x+dx+w-data.tile[0]);pad[3]=Math.max(pad[3],y+dy+h-data.tile[1]);
      }
      decals.push([image,x+dx,y+dy,z,false,rect]);
     }
    }
   }
   return waiting?null:{nativeHead,direct,decals,pad,phaseStamps};
  }
  const owner=unit.id??null, previous=owner?completed.get(owner):null;
  let look=requested, values=resolve(look);
  if(!values){
   if(previous?.key!==key)return null;
   look=previous.look;
   values=resolve(look);
   if(!values)return null;
  }else if(owner)completed.set(owner,{key,look});
  const {nativeHead,direct,decals,pad,phaseStamps}=values;
  const [left,top,right,bottom]=pad;
  const anchor=[data.anchor[0]+left,data.anchor[1]+top];
  const {hair,dye,pieces}=look;
  const stamp=[mode,direction,i,hair,dye,...pieces,...phaseStamps].join('/');
  if(ready.stamp===stamp)return {tile:canvas,anchor,pieces,hair,dye};
  const layers=['body',...(nativeHead||direct?[]:[hair]),...(config.selectedAssets?[]:pieces)]
   .flatMap(name=>components[name].map(layer=>[...layer,name==='body']));
  if(nativeHead)layers.push([...nativeHead,false]);
  layers.push(...decals);
  layers.sort((a,b)=>a[3]-b[3]);
  const w=data.tile[0]+left+right,h=data.tile[1]+top+bottom;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  else ctx.clearRect(0,0,w,h);
  ctx.imageSmoothingEnabled=false;
  for(const [rect,u,v,,isBody,src] of layers){
   const dx=u+left,dy=v+top;
   if(src){const [x,y,w,h]=src;ctx.drawImage(rect,x,y,w,h,dx,dy,w,h);continue;}
   if(typeof rect!=='number'){ctx.drawImage(rect,dx,dy);continue;}
   const coords=data.rectangles[rect],[x,y,w,h]=coords;
   if(dye&&isBody)ctx.drawImage(bodyTile(key,rect,dye,data.dyes[dye],image,coords),dx,dy);
   else ctx.drawImage(image,x,y,w,h,dx,dy,w,h);
  }
  ready.stamp=stamp;
  return {tile:canvas,anchor,pieces,hair,dye};
 }
 globalThis.tavernNativeLook={has,frame,hasTimed,classicPiece};
})();
