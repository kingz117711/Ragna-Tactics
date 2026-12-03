// Walkable-space and art proxies to pick scenes for a visual review, not a
// rule forcing an outdoor town, dungeon corridor and boss room to match.
import {readFileSync} from 'node:fs';
import {MAPS} from '../src/data.js';
import {onFloor} from '../src/dungeon-navigation.js';
import {AUTHORED_WORLD_SCALE,scaleAuthoredArt} from '../src/authored-scale.js';
import {NATIVE_WORLD_EXPANSION,expandImportedArt,runtimeImportedFields} from '../src/native-world-scale.js';
import {prunePronteraCanopy,pronteraPropVisual,pronteraVisualProfile} from '../src/prontera-visuals.js';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const fmt=n=>Number(n.toFixed(2));
const quantile=(items,t)=>items.length?items.sort((a,b)=>a-b)[Math.floor((items.length-1)*t)]:null;

function walkRadius(id,place){
 const radii=Array.from({length:16},(_,i)=>{
  const a=i*Math.PI/8;let r=.5;
  while(r<14&&onFloor(id,{x:place.x+r*Math.cos(a),y:place.y+r*Math.sin(a)}))r+=.5;
  return r-.5;
 });
 return quantile(radii,.25);
}
function inspect(id,m){
 const field=runtimeImportedFields[id];
 let layout,props,signature;
 if(field){
  const scene=read('public/assets/imported-maps/'+id+'/scene.json');
  expandImportedArt(id,scene,new Float32Array());layout=scene.layout;
  props=prunePronteraCanopy(id,layout,scene.recipe.objects,NATIVE_WORLD_EXPANSION[id]);
 }else{
  const dir='public/assets/world-art/'+id+'/';
  const {layout:l,recipe:r}=scaleAuthoredArt(id,read(dir+'layout.json'),read(dir+'surface.json'));
  layout=l;props=r.objects;signature=r.signature;
 }
 const profile=pronteraVisualProfile(id);
 const scenery=props.flatMap(prop=>{
  const visual=pronteraPropVisual(profile,prop);
  if(visual?.hide) return [];
  const height=(prop.imageHeight??prop.height)*(visual?.scale?.y??1);
  return height>=60 && Number.isFinite(height)?[height]:[];
 });
 return {
  id,name:m.name??m.label,signature,
  sourceScale:field?.worldScale===undefined?null:fmt(field.worldScale*(NATIVE_WORLD_EXPANSION[id]??1)),
  multiplier:AUTHORED_WORLD_SCALE[id]??NATIVE_WORLD_EXPANSION[id]??1,
  width:fmt(m.bounds.x*2),depth:fmt(m.bounds.y*2),
  entryClearance:walkRadius(id,m.deploy),
  huntClearance:quantile(m.zones.map(z=>walkRadius(id,z)),.5),
  scenicHeightP75:quantile(scenery,.75)===null?null:fmt(quantile(scenery,.75)),
 };
}
const maps=Object.entries(MAPS).map(([id,m])=>inspect(id,m));
const reference=maps.find(m=>m.id==='orc-village');
for(const m of maps){
 m.sceneryProxyVsOrc=m.scenicHeightP75===null?null:fmt(m.scenicHeightP75/reference.scenicHeightP75);
 m.reviewFlags=[
  ...(m.sceneryProxyVsOrc===null?['no-tall-scenery-sample']:m.sceneryProxyVsOrc<.48?['short-scenery-sample']:m.sceneryProxyVsOrc>1.65?['oversized-scenery-sample']:[]),
  ...(m.huntClearance!==null&&m.huntClearance<1.25?['tight-hunt-anchor']:[]),
 ];
}
console.log(JSON.stringify({reference,counts:{total:maps.length,flagged:maps.filter(m=>m.reviewFlags.length).length},maps},null,2));
