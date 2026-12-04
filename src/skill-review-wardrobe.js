import {JOBS} from './data.js';
import {Sprites} from './sprites.js';

const sprites=new Sprites(), loading=new Map();
let manifest;
const read=async url=>{
  const response=await fetch(url);
  if(!response.ok)throw Error('Wardrobe not available');
  return response.json();
};
async function fetchRecord(index,key){
  if(sprites.assets.has(key))return;
  if(loading.has(key))return loading.get(key);
  const base=index.wardrobe?.[key],record=base||index.classWardrobe?.[key];
  if(!record)return;
  const dir='/assets/wardrobe/'+(base?'':'classes/');
  const request=(async()=>{
    const atlas=new Image();atlas.decoding='async';atlas.src=dir+record.image;
    const [metadata]=await Promise.all([read(dir+record.meta),atlas.decode()]);
    if(metadata.layers)metadata.poses=metadata.poses.map(pose=>pose.map(i=>metadata.layers[i]));
    sprites.assets.set(key,{metadata,atlas});
  })().finally(()=>loading.delete(key));
  loading.set(key,request);
  return request;
}

// Preview only: load the selected class and the single hair atlas its idle
// pose needs, rather than initializing the entire 59-class combat wardrobe.
export async function previewWardrobe(job){
  if(!Object.hasOwn(JOBS,job))return null;
  try{
    const index=await (manifest??=read('/assets/index.json'));
    const sex='m',bodyKey=`base-${JOBS[job].native}-${sex}`;
    if(sprites.index!==index){
      // Use the lazy preview index on the same fields the game sprite loader
      // uses. Calling a non-existent initializer silently hid every caster.
      sprites.index=index;
      sprites.weaponRecords=new Map(Object.entries(index.classWardrobe||{}).filter(([key])=>key.startsWith('weapon-')));
      sprites.weaponLoads=new Map();
    }
    await fetchRecord(index,bodyKey);
    const body=sprites.assets.get(bodyKey);
    if(!body)return null;
    if(!body.metadata.headBaked)await fetchRecord(index,`hair-${sex}-2-0`);
    const c={job,sex}, native=JOBS[job].native;
    const family=sprites.weaponChoice(c,native);
    if(family)await sprites.weapon(native,sex,family).catch(()=>null);
    return (ctx,x,y,elapsed=null,motion='attack',direction=6)=>{
      ctx.save();
      try {
        ctx.translate(x,y);
        // requestAnimationFrame can report a tick from just before the click’s
        // performance.now(). A negative loop time would select idle frame -1.
        const ms=Number.isFinite(elapsed)?Math.max(0,elapsed*1000):0;
        const stance=elapsed===null?'idle':motion;
        if(!sprites.hero(ctx,c,ms,stance,direction,1.17)&&stance!=='idle')
          sprites.hero(ctx,c,0,'idle',direction,1.17);
      } finally {
        ctx.restore();
      }
    };
  }catch{return null;}
}
