import manifest from './outfit-dye-options.json' with {type:'json'};

export const OUTFIT_DYES=Object.freeze(manifest.choices.map(row=>Object.freeze(row)));
const jobs=new Set(manifest.jobs),allowed=new Set(OUTFIT_DYES.map(([id])=>id));
export const supportsOutfitDye=job=>jobs.has(job);
export const outfitDye=(look,job)=>supportsOutfitDye(job)&&allowed.has(look?.outfitDye)?look.outfitDye:0;

let proof=null,inFlight=null,retryAt=0;
const palettes=new Map();
// A dyed unit or an opened fitting room loads the palette tables on demand.
export async function loadOutfitDyes(){
 if(proof)return;
 if(inFlight)return inFlight;
 if(Date.now()<retryAt)throw Error('Outfit palettes temporarily unavailable.');
 inFlight=import('./outfit-dye-tables.json',{with:{type:'json'}})
  .then(data=>{if(data.default.v!==1)throw Error('Invalid outfit tables');proof=data.default;})
  .catch(error=>{retryAt=Date.now()+4000;throw error;})
  .finally(()=>{inFlight=null;});
 return inFlight;
}
export function outfitPalette(job,sex,pin,dye){
 if(!dye||!allowed.has(dye)||!supportsOutfitDye(job))return null;
 if(!proof){
  if(!inFlight&&Date.now()>=retryAt)void loadOutfitDyes().catch(()=>{});
  return null;
 }
 const key='base-'+job+'-'+sex,row=proof.bodies[key];
 if(!row||pin!==row.image||!Object.hasOwn(row.variants,dye))return null;
 const cacheKey=key+':'+dye;
 if(!palettes.has(cacheKey))palettes.set(cacheKey,new Map(row.colors.map((c,i)=>[c,row.variants[dye][i]])));
 return palettes.get(cacheKey);
}
export function recolourOutfitPixels(pixels,palette){
 for(let i=0;i<pixels.length;i+=4){
  if(!pixels[i+3])continue;
  const v=palette.get((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
  if(v===undefined)continue;
  pixels[i]=v>>>16;pixels[i+1]=(v>>>8)&255;pixels[i+2]=v&255;
 }
}
