// Angle-indexed projections of isolated scanned models, baked by the model studio.
// World positions, pivots, lighting, shadows and actor depth are assigned by the field.
const root='/assets/world-objects/';
let catalog;
const images=new Map();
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
    result.set(obj.model+'/'+obj.turn+'/'+light,images.get(key));
  }
  return new Map(await Promise.all([...result].map(async ([key,record])=>[key,await record])));
}
