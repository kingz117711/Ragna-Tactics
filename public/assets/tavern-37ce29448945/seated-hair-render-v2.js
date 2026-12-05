// Exact seated, idle, and walking sprites. Only fixed data URLs from the checked-in bank enter
// this renderer; a character's selections never become network requests.
(() => {
 let requested=false;
 function loadBank(onReady){
  if(requested)return;
  requested=true;
  const script=document.createElement('script');
  script.src='./seated-hair-bank-v2.js?poses=3';
  script.addEventListener('load',onReady,{once:true});
  document.head.append(script);
 }
 const images=new WeakMap(), tiles=new Map();
 const image=(rec,onReady)=>{
  if(!images.has(rec)){
   const img=new Image();img.onload=onReady;img.src=rec.src;images.set(rec,img);
  }
  const img=images.get(rec);
  return img.complete&&img.naturalWidth>0?img:null;
 };
 globalThis.tavernSeatedHair=(selected,key,unit,face,row,onReady)=>{
  if(!Number.isInteger(unit.hairStyle)||unit.hairStyle<=0||!Number.isInteger(unit.hairDye)||unit.hairDye<0)return null;
  const bank=globalThis.tavernSeatedHairBank;
  if(!bank){loadBank(onReady);return null;}
  const body=bank.bodies[key],head=bank.heads[unit.sex+':'+unit.hairStyle];
  const colors=head?.dyes[unit.hairDye];
  if(!body||!colors||selected.data.sha256!==body.pin)return null;
  const i=body.rows[row*8+face];
  if(!Number.isInteger(i))return null;
  const id=[key,unit.hairStyle,unit.hairDye,unit.outfitDye,i].join(':');
  if(tiles.has(id))return tiles.get(id);
  const b=image(body,onReady),h=image(head,onReady);
  if(!b||!h)return null;
  const [w,height]=selected.data.tile, tile=document.createElement('canvas');
  tile.width=w;tile.height=height;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  const [bx,by,bw,bh,bl,bt]=body.tiles[i];
  ctx.drawImage(b,bx,by,bw,bh,bl,bt,bw,bh);
  const dyed=unit.outfitDye>0&&Object.hasOwn(body.dyes,unit.outfitDye);
  if(dyed){
   const rgb=new Map(body.colors.map((c,n)=>[Number(c),body.dyes[unit.outfitDye][n]]));
   const bitmap=ctx.getImageData(bl,bt,bw,bh),data=bitmap.data;
   for(let n=0;n<data.length;n+=4){
    if(!data[n+3])continue;
    const c=rgb.get((data[n]<<16)|(data[n+1]<<8)|data[n+2]);
    if(c===undefined)continue;
    data[n]=c>>>16;data[n+1]=(c>>>8)&255;data[n+2]=c&255;
   }
   ctx.putImageData(bitmap,bl,bt);
  }
  const index=body.headRefs?.[i]??i;
  const [hx,hy,hw,hh,hl,ht]=head.tiles[index],[ax,ay]=body.attach[i],[dx,dy]=head.attach[index];
  const headTile=document.createElement('canvas');headTile.width=hw;headTile.height=hh;
  const layer=headTile.getContext('2d',{willReadFrequently:true});
  layer.drawImage(h,hx,hy,hw,hh,0,0,hw,hh);
  const bitmap=layer.getImageData(0,0,hw,hh),data=bitmap.data;
  for(let j=0;j<data.length;j+=4){
   if(!data[j+3])continue;
   const rgba=colors[((data[j]<<8)|data[j+1])-1];
   if(rgba===undefined)return null;
   data[j]=rgba>>>24;data[j+1]=(rgba>>>16)&255;data[j+2]=(rgba>>>8)&255;data[j+3]=rgba&255;
  }
  layer.putImageData(bitmap,0,0);
  ctx.drawImage(headTile,ax+dx+hl,ay+dy+ht);
  if(tiles.size>=48)tiles.delete(tiles.keys().next().value);
  const result={tile,dyed};tiles.set(id,result);
  return result;
 };
})();
