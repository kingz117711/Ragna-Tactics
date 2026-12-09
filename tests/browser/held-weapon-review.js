import {Sprites,attackRoute} from '../../src/sprites.js';
import {JOBS} from '../../src/data.js';
import pins from '../../scripts/verified-held-weapon-pins.json' with {type:'json'};

const json=async x=>(await fetch(x)).json();
const image=url=>new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=reject;a.src=url;});
const gear=Object.freeze({
  katar:'armory_weapon_katar_150', shuriken:'armory_weapon_huuma_150',
  bow:'armory_weapon_bow_150', instrument:'armory_weapon_instrument_150',
});
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
const width=142,height=129;
canvas.width=width*8; canvas.height=height*pins.routes.length;
ctx.font='11px system-ui'; ctx.imageSmoothingEnabled=false;
const sprites=new Sprites();
const index=await json('/assets/index.json');
sprites.index=index;
sprites.weaponRecords=new Map(Object.entries(index.classWardrobe).filter(([id])=>id.startsWith('weapon-')));
sprites.weaponLoads=new Map();
const isolated=document.createElement('canvas');isolated.width=width;isolated.height=height;
const sink=isolated.getContext('2d',{willReadFrequently:true});sink.imageSmoothingEnabled=false;
window.runHeldReview=async()=>{
 const proof=[];
 for(const [row,entry] of pins.routes.entries()){
  const {job,sex,family}=entry,key='base-'+job+'-'+sex, bodyRow=index.classWardrobe[key];
  const [metadata,atlas]=await Promise.all([json('/assets/wardrobe/classes/'+bodyRow.meta),image('/assets/wardrobe/classes/'+bodyRow.image)]);
  metadata.poses=metadata.poses.map(pose=>pose.map(id=>metadata.layers[id]));
  const body={metadata,atlas};
  sprites.assets.set(key,body);
  const weapon=await sprites.weapon(job,sex,family);
  const c={job:Object.keys(JOBS).find(name=>JOBS[name].native===job),sex,gear:{weapon:{itemId:gear[family]}}};
  if(sprites.weaponChoice(c,job)!==family)throw Error('Wrong family: '+job+sex);
  for(let d=0;d<8;d++){
   const route=attackRoute(body,'attack',d,sprites.equipped(c).kind,family,job,sex), frames=weapon.metadata.actions[route]?.frames;
   if(!frames?.length)throw Error('Wrong motion: '+job+sex+d);
   // Choose visible source frames (some native Katars intentionally disappear behind the body).
   const candidates=frames.flatMap((p,i)=>weapon.metadata.poses[p].length?[i]:[]);
   const rendered=[];
   for(const i of candidates){
    sink.clearRect(0,0,width,height);
    const at=(i+.1)*body.metadata.actions[route].delay;
    sink.save();sink.translate(width/2,104);
    sprites.hero(sink,c,at,'attack',d,1);
    sink.restore();
    const wet=sink.getImageData(0,0,width,height).data;
    sink.clearRect(0,0,width,height);
    const actual=sprites.assets.get('weapon-'+job+'-'+sex+'-'+family);
    sprites.assets.delete('weapon-'+job+'-'+sex+'-'+family);
    sink.save();sink.translate(width/2,104);
    sprites.hero(sink,c,at,'attack',d,1);
    sink.restore();
    sprites.assets.set('weapon-'+job+'-'+sex+'-'+family,actual);
    const dry=sink.getImageData(0,0,width,height).data;
    let changed=0;
    for(let j=0;j<wet.length;j+=4)if(wet[j]!==dry[j]||wet[j+1]!==dry[j+1]||wet[j+2]!==dry[j+2]||wet[j+3]!==dry[j+3])changed++;
    if(changed)rendered.push({i,changed});
   }
   if(!rendered.length)throw Error('No native weapon pixels visible: '+job+sex+d);
   const top=rendered.sort((a,b)=>b.changed-a.changed)[0];
   proof.push({job,sex,family,route,frames:rendered.length,changed:top.changed});
   const x=d*width,y=row*height;
   ctx.fillStyle=d%2?'#23384f':'#2b4160';ctx.fillRect(x+1,y+1,width-2,height-2);
   ctx.fillStyle='#eaf2fe';ctx.fillText(c.job+' '+sex+' '+d,x+6,y+120);
   ctx.save();ctx.translate(x+width/2,y+104);
   sprites.hero(ctx,c,(top.i+.1)*body.metadata.actions[route].delay,'attack',d,1);
   ctx.restore();
  }
 }
 return proof;
};
