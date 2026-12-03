import source from './imported-map-data.json' with {type:'json'};
import {scalePoint} from './authored-scale.js';

// Reviewed runtime world-coordinate factors over the existing verified builds.
// The floor grid, cell adjacency, door indices, and all source pixels stay the
// same. This is not camera zoom: both collision and drawn ground get wider.
export const NATIVE_WORLD_SCALE_VERSION=1;
export const NATIVE_WORLD_EXPANSION=Object.freeze({
 meadow:1.65,
 forest:1.65,
 'prontera-culvert':1.55,
 'labyrinth-outer':1.65,
 'labyrinth-2f':1.65,
 'prontera-culvert-4f':1.55,
 // Keep the starter fields proportional to each other.
 'meadow-east':1.65,
 // Older dungeons: widen the actual corridors without changing encounter reach.
 'byalan-abyss':1.12,
 'mjolnir-dead-pit':1.1,
 'sunken-ship':1.55,
 'sunken-captain':1.55,
 'pyramid-crypt':1.55,
 'sphinx-sanctum':1.55,
 'orc-crypt':1.55,
 'clock-basement':1.55,
 'glast-prison':1.55,
 'byalan-grotto':1.65,
 'byalan-dungeon':1.65,
 'mjolnir-shaft':1.65,
 'mjolnir-foundry':1.65,
 'payon-shrine':1.25,
 'payon-sanctum':1.65,
 'turtle-palace':1.65,
 'ant-hell':1.65,
 'ant-hell-2f':1.65,
 'pyramid-1f':1.65,
 'pyramid-dungeon':1.65,
 'sphinx-hall':1.4,
 'sphinx':1.65,
 'geffen-cellar':1.65,
 'geffen-dungeon':1.65,
 'geffen-nightmare':1.65,
 'orc-dungeon':1.65,
 'clock-belfry':1.65,
 'clock-tower':1.65,
 // Outdoor fields and town approaches need more breathing room around buildings.
 'forest-bamboo':1.85,
 'forest-ridge':1.85,
 'payon':1.85,
 'turtle-island':1.85,
 'orc-outpost':1.85,
 'orc-stronghold':1.85,
 'glast-churchyard':1.85,
 'sunken-quay':2,
 'turtle-shore':2,
 'morroc':2,
 'morroc-mesa':2,
 'morroc-oasis':2,
 'lair-badlands':2,
 'lair-dunes':2,
 'lair':2,
 'glast-heim':1.2,
 // Newer open fields use a smaller nudge; keep tested interior boss rooms as they are.
 'abyss-shore':1.2,
 'abyss-lake':1.2,
 'hugel-woods':1.2,
 'juno-field':1.2,
 'audhumbla-tundra':1.2,
});
const array=(a,k)=>a.map(v=>v*k);
export const runtimeImportedFields=Object.fromEntries(Object.entries(source).map(([id,m])=>{
 const k=NATIVE_WORLD_EXPANSION[id];if(!k)return [id,m];
 return [id,{...m,bounds:scalePoint(m.bounds,k),origin:array(m.origin,k),step:m.step*k,
   entry:scalePoint(m.entry,k),zones:m.zones.map(p=>scalePoint(p,k))}];
}));

export function expandImportedArt(id,scene,ground) {
 const k=NATIVE_WORLD_EXPANSION[id];if(!k)return;
 const {layout}=scene,relief=layout.relief;
 layout.rect=array(layout.rect,k);
 layout.relief={...relief,extent:array(relief.extent,k),origin:array(relief.origin,k),step:relief.step*k,
  tenths:relief.tenths.map(h=>Math.round(h*k))};
 layout.entry=scalePoint(layout.entry,k);
 layout.landmarks=layout.landmarks.map(p=>scalePoint(p,k));
 layout.routes=layout.routes.map(r=>r.map(p=>array(p,k)));
 if(scene.water)scene.water={...scene.water,height:scene.water.height*k};
 if(scene.portals)scene.portals=scene.portals.map(p=>({...p,at:scalePoint(p.at,k)}));
 scene.recipe.objects=scene.recipe.objects.map(p=>({...scalePoint(p,k),height:p.height*k,
  width:p.width*k,imageHeight:p.imageHeight*k,offset:array(p.offset,k)}));
 for(let i=0;i<ground.length;i+=8){ground[i]*=k;ground[i+1]*=k;ground[i+2]*=k;}
}
