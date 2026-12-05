// Accessory sprites never choose a remote URL: a single versioned bank and
// its pinned data images are reused for every outfit in the private room.
(() => {
 let requested=false;
 const images=new WeakMap();
 function getBank(onReady){
  if(globalThis.tavernAccessoryBank)return globalThis.tavernAccessoryBank;
  if(!requested){
   requested=true;
   const script=document.createElement('script');
   script.src='./tavern-accessory-bank-v2.js';
   script.addEventListener('load',onReady,{once:true});
   document.head.append(script);
  }
  return null;
 }
 globalThis.tavernAccessories=(selected,key,unit,face,row,onReady)=>{
  if(!Array.isArray(unit.accessories)||!unit.accessories.length)return null;
  const bank=getBank(onReady);
  if(!bank||bank.bodyPins[key]!==selected.data.sha256)return null;
  const layers=[],names=[],frame=row*8+face;
  for(const name of unit.accessories){
   const rec=bank.pieces[unit.sex+':'+name];
   const i=rec?.actors[key]?.[frame];
   if(!Number.isInteger(i))continue;
   if(!images.has(rec)){
    const img=new Image();img.onload=onReady;img.src=rec.src;images.set(rec,img);
   }
   const img=images.get(rec);
   if(!img.complete||!img.naturalWidth)continue;
   names.push(name);
   for(const layer of bank.layers[i])layers.push({img,layer});
  }
  if(!layers.length)return null;
  layers.sort((u,v)=>u.layer[7]-v.layer[7]);
  return {names,stock:bank.stockHeads[unit.sex],draw(ctx,stage){
   for(const {img,layer:[x,y,w,h,dx,dy,z]} of stage===0?[...layers].reverse():layers){
    if(z===stage)ctx.drawImage(img,x,y,w,h,dx,dy,w,h);
   }
  }};
 };
})();
