// Angle-indexed projections of isolated scanned models, baked by the model studio.
// World positions, pivots, lighting, shadows and actor depth are assigned by the field.
const root='/assets/world-objects/';
let catalog;
const images=new Map(), litRocks=new Map();
async function view(key) {
  catalog ||= fetch(root+'catalog.json').then(r=>{if(!r.ok)throw Error('Object catalog unavailable');return r.json();});
  const records=await catalog;
  if(!records[key])throw Error('Unknown field object '+key);
  const img=new Image();img.src=root+key+'.webp';await img.decode();return {img,...records[key]};
}
export async function prepareModelViews(objects,light) {
  const result=new Map();
  for(const obj of objects) if(obj.model) {
    const key=obj.model+'-'+obj.turn;
    if(!images.has(key)) images.set(key,view(key).catch(error=>{images.delete(key);throw error;}));
    let projected=images.get(key);
    if(obj.model.startsWith('rock_') && (light==='reef' || light==='dunes')) {
      const variant=key+'/'+light;
      if(!litRocks.has(variant)) litRocks.set(variant,projected.then(record=>{
        const canvas=document.createElement('canvas');
        canvas.width=record.img.width; canvas.height=record.img.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(record.img,0,0);
        ctx.globalCompositeOperation='source-atop';
        ctx.fillStyle=light==='reef'?'rgba(43,138,144,.32)':'rgba(202,152,86,.32)';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        return {...record,img:canvas};
      }).catch(error=>{litRocks.delete(variant);throw error;}));
      projected=litRocks.get(variant);
    }
    result.set(obj.model+'/'+obj.turn+'/'+light,projected);
  }
  return new Map(await Promise.all([...result].map(async ([key,record])=>[key,await record])));
}
