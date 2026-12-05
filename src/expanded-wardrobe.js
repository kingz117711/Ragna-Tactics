import proof from './wardrobe-expanded.json' with { type:'json' };
import choices from './wardrobe-hair-choices.json' with { type:'json' };
import {nativeHairSourceId} from './tactics-hair-dyes.js';

// The compiled proof binds the exact baked class atlas and routes to native ACT
// neck coordinates. If a future outfit changes, keep its original head instead.
export function hasExpandedWardrobe(job){
  return Boolean(proof.bodies['base-'+job+'-m']&&proof.bodies['base-'+job+'-f']);
}
export function expandedWardrobeModel(id){
  const match=/^hair-([mf])-(\d+-\d+)$/.exec(nativeHairSourceId(id));
  if(!match)return null;
  const [,sex,style]=match, model=proof.models[sex];
  if(style==='2-0'||model.variants[style])return {sex,style,model};
  return choices.supported[sex].includes(style) ? {sex,style,model:choices.expandedAssets[sex]} : null;
}
export function expandedWardrobeLayer({job,sex,record,body,route,frame,bodyIndex,look}){
  const pin=proof.bodies['base-'+job+'-'+sex];
  if(!pin||pin[0]!==record?.meta||pin[1]!==record?.image||!body?.metadata.headBaked||!look?.atlas)return null;
  const v=expandedWardrobeModel(look.id);
  if(!v||v.sex!==sex)return null;
  const model=look.model??v.model;
  const row=model.poses?.[model.variants?.[v.style]?.[route]?.[frame]];
  const head=body.metadata.poses[bodyIndex]?.filter(layer=>layer[7]==='head');
  if(!row||head?.length!==1)return null;
  const [u,v0,w,h,dx,dy]=row, baked=head[0];
  return {atlas:look.atlas,layer:[u,v0,w,h,baked[4]+dx,baked[5]+dy,baked[6],'head']};
}
