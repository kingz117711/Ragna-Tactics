// These Ragna Tactics layouts are intentionally distinct from their catalog
// look-alikes. Keep their floor masks and prop identities, but use world-space
// cells, elevations and scenery sized relative to unchanged adventurers.
export const AUTHORED_WORLD_SCALE_VERSION = 1;
export const AUTHORED_WORLD_SCALE = Object.freeze({
  arena: 1.4,
  'prontera-culvert-2f': 1.5,
  'ant-hell-hive': 1.6,
  'orc-altar': 1.6,
  'biolabs-arcane': 1.45,
  'biolabs-vanguard': 1.45,
  'biolabs-crucible': 1.45,
});
const n=(value,scale)=>Math.round(value*scale*1e6)/1e6;
export const scalePoint=(p,s)=>p&&({...p,x:n(p.x,s),y:n(p.y,s)});
const vector=(a,s)=>a.map(x=>n(x,s));
function routes(list,s){return list.map(line=>line.map(p=>vector(p,s)));}
function prop(p,s){
 return {...scalePoint(p,s), authoredKey:p.id? p.id+':'+p.x+':'+p.y:undefined,
  ...(Number.isFinite(p.height)?{height:n(p.height,s)}:{}),
  ...(Number.isFinite(p.length)?{length:n(p.length,s)}:{}),
  ...(Number.isFinite(p.width)?{width:n(p.width,s)}:{})};
}
export function scaleAuthoredField(id,field){
 const s=AUTHORED_WORLD_SCALE[id];
 if(!s)return field;
 return {...field,bounds:scalePoint(field.bounds,s),deploy:scalePoint(field.deploy,s),
  zones:field.zones.map(p=>scalePoint(p,s)),road:routes(field.road,s),
  origin:[-n(field.bounds.x,s),-n(field.bounds.y,s)],step:s};
}
export function scaleAuthoredArt(id,layout,recipe){
 const s=AUTHORED_WORLD_SCALE[id];
 if(!s)return {layout,recipe};
 const relief={...recipe.relief,extent:vector(recipe.relief.extent,s),
  tenths:recipe.relief.tenths.map(h=>Math.round(h*s))};
 if(recipe.relief.origin){
  relief.origin=vector(recipe.relief.origin,s);
  relief.step=n(recipe.relief.step,s);
 }
 return {
  layout:{...layout,bounds:scalePoint(layout.bounds,s),entry:scalePoint(layout.entry,s),
   exit:scalePoint(layout.exit,s),rect:vector(layout.rect,s),routes:routes(layout.routes,s),
   hunts:layout.hunts.map(p=>scalePoint(p,s)),landmarks:layout.landmarks.map(p=>scalePoint(p,s)),
   props:layout.props.map(p=>prop(p,s)),relief},
  recipe:{...recipe,relief,objects:recipe.objects.map(p=>prop(p,s)),
   structures:recipe.structures.map(p=>prop(p,s))},
 };
}
