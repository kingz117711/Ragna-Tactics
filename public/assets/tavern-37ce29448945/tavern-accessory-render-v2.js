// Accessory sprites never choose a remote URL: a single versioned bank and
// its pinned data images are reused for every outfit in the private room.
(() => {
 let requested=false,requestedSelected=false;
 const cosmeticMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const selectedNames=new Set(['angelWingEars','evilWingEars','majesticGoat','wanderingWolfHelm']);
 function getSelected(onReady){
  if(globalThis.tavernSelectedCostumes)return globalThis.tavernSelectedCostumes;
  if(!requestedSelected){
   requestedSelected=true;
   const script=document.createElement('script');
   script.src='./tavern-selected-costumes-v1.js';
   script.addEventListener('load',onReady,{once:true});
   document.head.append(script);
  }
  return null;
 }
 const batchNames=new Set(['newWaveSunglasses','himmelmezSword']);
 let requestedBatch=false;
 function getBatch(onReady){
  if(globalThis.tavernCostumeBatch1)return globalThis.tavernCostumeBatch1;
  if(!requestedBatch){
   requestedBatch=true;
   const script=document.createElement('script');
   script.src='./tavern-costumes-batch-1.js?v=2';
   script.addEventListener('load',onReady,{once:true});
   script.addEventListener('error',()=>{requestedBatch=false;},{once:true});
   document.head.append(script);
  }
  return null;
 }
 const fittedIds=Object.freeze({"assassinSkullMask":31118,"fourSoulDualSwords":480361,"twinEdge":480433,"samuraiTwinSword":480581,"dragonWing":480408,"wingsOfUriel":20509,"aliceDoll":19716,"afterlifeGuideCap":400749,"tenGallonFlameHat":19934,"droopingPo":400744,"droopingShifu":400747,"droopingTigress":400746,"droopingToothless":400914,"blueMoonLoliRuri":480393,"himmelmezSpear":480611,"guardianOfSunHelma":20443,"helmOfGalaxia":440018,"bigOrcHeroHelmet":31205,"batStole":31121,"shamansHat":401513,"eremesScarf":20405,"blackEremesScarf":31057,"auraOfTornado":31803,"darkAura":20132,"auraOfDownpour":20448,"shadowbender":420010,"lightAndDarkMaster":420152,"conOfSingapura":480469,"auraOfAntigravity":31885,"violetStarlight":410491,"charlestonAntenna":20318,"fireRedGiant":31978,"blackRabbitHeadband":20068,"crowTenguMask":20399,"servantsOfMorocc":20430,"blackHandOfDestiny":20247,"auraOfWisdom":31395,"bookOfSkulls":410201,"analyzeEye":20315,"babyGloomUnderneath":410289,"archangelMovingWings":480059});
 // This sandboxed classic script mirrors src/costume-collection.js. Only
 // these audited preview tracks consist of three back-to-back facing cycles.
 const facingCycleFirst=new Set([
  'auraOfTornado','darkAura','auraOfDownpour','shadowbender','lightAndDarkMaster',
  'conOfSingapura','auraOfAntigravity','violetStarlight','charlestonAntenna',
  'fireRedGiant','blackRabbitHeadband','crowTenguMask','servantsOfMorocc',
  'blackHandOfDestiny','auraOfWisdom','bookOfSkulls','analyzeEye',
  'babyGloomUnderneath','archangelMovingWings',
 ]);
 function phaseCount(name,face,count){
  if(name==='servantsOfMorocc'&&face!==0)return 1;
  return facingCycleFirst.has(name)&&(count===24||count===48)?count/3:count;
 }
 const requestedFitted=new Set();
 function getFitted(name,onReady){
  const value=globalThis.tavernFittedCostumes?.[name];
  if(value)return value;
  if(!requestedFitted.has(name)){
   requestedFitted.add(name);
   const script=document.createElement('script');
   script.src='./tavern-costume-'+fittedIds[name]+'.js?v=2';
   script.addEventListener('load',onReady,{once:true});
   script.addEventListener('error',()=>{requestedFitted.delete(name);script.remove();},{once:true});
   document.head.append(script);
  }
  return null;
 }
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
  const additions=unit.accessories.some(name=>selectedNames.has(name))?getSelected(onReady):null;
  if(!bank||bank.bodyPins[key]!==selected.data.sha256)return null;
  const batch=unit.accessories.some(name=>batchNames.has(name))?getBatch(onReady):null;
  const layers=[],names=[],stamps=[],frame=row*8+face;
  const cosmeticTime=cosmeticMotion?.matches?0:performance.now();
  for(const name of unit.accessories){
   if(globalThis.ragnaTavernClassicAccessoryFits?.items.includes(name)){
    const body=globalThis.tavernSeatedHairBank?.bodies?.[key];
    const pin=body?.pin===selected.data.sha256;
    const i=pin?body.rows[frame]:null;
    const fit=Number.isInteger(i)?globalThis.tavernNativeLook?.classicPiece(name,unit.sex,key,face,row,body.attach[i],cosmeticTime,onReady):null;
    if(!fit)continue;
    names.push(name);stamps.push(name+':'+fit.stamp);
    for(const layer of fit.layers)layers.push({img:fit.img,layer});
    continue;
   }
   const useSelected=selectedNames.has(name);
   const useBatch=batchNames.has(name);
   const useFitted=Object.hasOwn(fittedIds,name);
   const active=useFitted?getFitted(name,onReady):useBatch?batch:useSelected?additions:bank;
   if(!active||active.bodyPins[key]!==selected.data.sha256)continue;
   const rec=active.pieces[unit.sex+':'+name];
   const pinned=rec?.actors[key]?.[frame];
   const track=rec?.clock==='independent'?active.phaseTracks?.[pinned]:null;
   const i=rec?.clock==='independent'?(track?track[1][Math.floor(cosmeticTime/track[0])%phaseCount(name,face,track[1].length)]:null):pinned;
   if(!Number.isInteger(i))continue;
   const sheet=useFitted||useBatch||useSelected?active:rec;
   if(!images.has(sheet)){
    const img=new Image();img.onload=onReady;
    if(sheet.sharedAtlas){
     // The sandboxed Tavern's pixel compositor needs a CORS-approved copy
     // of this public, content-addressed sprite; share the field's atlas.
     if(!/^atlas-[a-f0-9]{20}\.png$/.test(sheet.sharedAtlas))continue;
     img.crossOrigin='anonymous';
     img.src='../cosmetic-wardrobe/'+sheet.sharedAtlas;
    }else img.src=sheet.src;
    images.set(sheet,img);
   }
   const img=images.get(sheet);
   if(!img.complete||!img.naturalWidth)continue;
   names.push(name); stamps.push(name+':'+i);
   for(const layer of active.layers[i])layers.push({img,layer});
  }
  if(!layers.length)return null;
  layers.sort((u,v)=>u.layer[7]-v.layer[7]);
  const bounds=layers.reduce(([l,t,r,b],{layer:[,,w,h,x,y]})=>
   [Math.min(l,x),Math.min(t,y),Math.max(r,x+w),Math.max(b,y+h)],[0,0,0,0]);
  return {names,bounds,cacheKey:stamps.join(','),stock:bank.stockHeads[unit.sex],draw(ctx,stage){
   for(const {img,layer:[x,y,w,h,dx,dy,z]} of stage===0?[...layers].reverse():layers){
    if(z===stage)ctx.drawImage(img,x,y,w,h,dx,dy,w,h);
   }
  }};
 };
})();
