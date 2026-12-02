import {prepareModelViews} from './field-models.js';
import { structureSprite } from './field-structures.js';
import { buildTerrainMesh } from './terrain-mesh.js';
import { elevation } from './elevation.js';
import importedFields from './imported-map-data.json' with {type:'json'};
import {environmentScale,environmentRect} from './map-presentation.js';

export { elevation };
const ROOT='/assets/world-art/';
const sharedImages=new Map();
async function image(url) {
  const img=new Image(); img.src=url; await img.decode(); return img;
}
function shared(url) {
  if(!sharedImages.has(url)) sharedImages.set(url,image(url).catch(err=>{sharedImages.delete(url);throw err;}));
  return sharedImages.get(url);
}
async function json(url) {
  const response=await fetch(url);
  if(!response.ok) throw Error('Unable to load '+url);
  return response.json();
}
export class FieldArt {
  constructor() { this.current=null;this.scenes=new Map(); }
  select(id) {
    if(this.current?.id===id) return this.current.ready;
    if(this.scenes.has(id)) {this.current=this.scenes.get(id);return this.current.ready;}
    if(importedFields[id])return this.selectImported(id);
    const root=ROOT+id+'/', scene={id,status:'loading'};
    this.current=scene; this.scenes.set(id,scene);
    if(this.scenes.size>3) this.scenes.delete(this.scenes.keys().next().value);
    scene.ready=Promise.all([json(root+'layout.json'),json(root+'surface.json'),image(root+'surface-mask.png')])
      .then(async ([layout,recipe,mask])=>{
        const [materials,images,buildingMaterials,views]=await Promise.all([
          Promise.all(recipe.materials.map(key=>shared((key.includes('_')?'/assets/world-materials/':ROOT+'materials/')+key+'.webp'))),
          Promise.all([...new Set(recipe.objects.filter(p=>p.id).map(p=>p.id))].map(async id=>[id,await shared(ROOT+'props/'+id+'.webp')])),
          Promise.all(Object.entries({wood:'plank',stone:'sandstone',rock:'stone',moss:'moss',iron:'metal'})
            .map(async ([name,key])=>[name,await shared(ROOT+'materials/'+key+'.webp')])),
          prepareModelViews(recipe.objects,recipe.mode)
        ]);
        layout.relief=recipe.relief;
        Object.assign(scene,{views,buildingMaterials:new Map(buildingMaterials),structures:new WeakMap(),layout,recipe,mask,materials,images:new Map(images),mesh:buildTerrainMesh(layout.relief),status:'ready'});
      }).catch(error=>{scene.status='fallback';scene.error=String(error);});
    return scene.ready;
  }
  get active(){return this.current?.status==='ready'?this.current:null;}
  selectImported(id){
    const root='/assets/imported-maps/'+id+'/',scene={id,imported:true,status:'loading'};
    this.current=scene;this.scenes.set(id,scene);
    if(this.scenes.size>3)this.scenes.delete(this.scenes.keys().next().value);
    scene.ready=json(root+'scene.json').then(async meta=>{
      const [response,groundImage,lightImage,tileImage,overview,sheets]=await Promise.all([
        fetch(root+'ground.bin'),image(root+'ground.webp'),image(root+'lighting.webp'),image(root+'tilecolor.png'),image(root+'overview.webp'),Promise.all(meta.sheets.map(name=>image(root+name)))
      ]);
      if(!response.ok)throw Error('Imported terrain is unavailable: '+id);
      const buffer=await response.arrayBuffer();
      if(buffer.byteLength!==meta.groundVertices*32)throw Error('Invalid imported ground buffer: '+id);
      const minimap=document.createElement('canvas');minimap.width=overview.width;minimap.height=overview.height;minimap.getContext('2d').drawImage(overview,0,0);
      Object.assign(scene,meta,{sheets,groundImage,lightImage,tileImage,minimap,importedGround:new Float32Array(buffer),status:'ready'});
      scene.layout.hunts=meta.layout.landmarks;
    }).catch(error=>{scene.status='fallback';scene.error=String(error);});
    return scene.ready;
  }
}

const silhouettes=new WeakMap();
function silhouette(img) {
  if(silhouettes.has(img)) return silhouettes.get(img);
  const c=document.createElement('canvas');c.width=96;c.height=Math.max(1,Math.round(96*img.height/img.width));
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height);
  ctx.globalCompositeOperation='source-in';ctx.fillStyle='#263024';ctx.fillRect(0,0,c.width,c.height);
  silhouettes.set(img,c);return c;
}
export function visibleProps(scene,surface,camera,width,height) {
  const z=camera.zoom,left=camera.x-width/(2*z),right=left+width/z;
  const top=camera.y-(height/2+20)/z,bottom=top+height/z;
  const cacheKey=[camera.x,camera.y,camera.zoom,width,height].join('/');
  if(scene.visible?.key===cacheKey)return scene.visible.props;
  const result=[];
  for(const prop of scene.recipe.objects) {
    if(prop.imported){
      const scale=environmentScale(scene.id);
      const relief=scene.layout.relief;
      const ix=Math.max(0,Math.min(relief.nx-1,Math.round((prop.x-relief.origin[0])/relief.step)));
      const iy=Math.max(0,Math.min(relief.ny-1,Math.round((prop.y-relief.origin[1])/relief.step)));
      const p={x:(prop.x-prop.y)*22*scale,y:((prop.x+prop.y)*11-relief.tenths[iy*relief.nx+ix]/10)*scale};
      const offset=prop.offset.map(value=>value*scale),w=prop.width*scale,h=prop.imageHeight*scale;
      const left=p.x+offset[0],top=p.y+offset[1];
      if(left+w<camera.x-width/(2*camera.zoom)||left>camera.x+width/(2*camera.zoom)||top+h<camera.y-height/(2*camera.zoom)-20||top>camera.y+height/(2*camera.zoom)+20)continue;
      result.push({prop,p,w,h,offset,img:scene.sheets[prop.sheet],position:prop,imported:true});continue;
    }
    const p=surface(prop.x,prop.y),size=prop.height;
    if(p.x+size<left || p.x-size>right || p.y+size*.6<top || p.y-size*1.3>bottom)continue;
    const model=prop.model?scene.views.get(prop.model+'/'+prop.turn+'/'+scene.recipe.mode):null;
    const img=model?.img ?? scene.images.get(prop.id);
    const h=model?model.h*size:size, w=model?model.w*size:h*img.width/img.height;
    const offset=model?[model.left*size,model.top*size]:[-w*.5,-h*.94];
    result.push({prop,img,p,w,h,offset,position:prop});
  }
  for(const object of scene.recipe.structures) {
    const p=surface(object.x,object.y), radius=object.length*45+35;
    if(p.x+radius<left || p.x-radius>right || p.y+radius<top || p.y-radius>bottom) continue;
    let sprite=scene.structures.get(object);
    if(!sprite) {sprite=structureSprite(object,scene.buildingMaterials);scene.structures.set(object,sprite);}
    result.push({prop:object,p,position:object,structure:sprite});
  }
  scene.visible={key:cacheKey,props:result};
  return result;
}
export function drawProp(ctx,{prop,img,p,w,h,offset,structure,imported},shadow=false) {
  if(imported){
    if(!shadow)ctx.drawImage(img,...prop.sourceRect,p.x+offset[0],p.y+offset[1],w,h);
    return;
  }
  if(structure) {
    if(!shadow) ctx.drawImage(structure.img,p.x+structure.left,p.y+structure.top);
    return;
  }
  ctx.save();ctx.translate(p.x,p.y);
  if(shadow) {ctx.globalAlpha=.22;ctx.transform(1,.04,-.54,-.25,0,0);img=silhouette(img);}
  if(prop.flip) ctx.scale(-1,1);
  ctx.drawImage(img,offset[0],offset[1],w,h);
  ctx.restore();
}


export function drawGroundDetails(ctx,scene,visible,camera,width,height,dpr) {
  // Camera-local stamp cache for static shadows, pebbles and grass. Tall props
  // remain in the actor depth queue. The terrain mesh and water draw separately.
  if(scene.details?.visible!==visible || scene.details.dpr!==dpr) {
    const img=scene.details?.img || document.createElement('canvas');
    const scale=Math.min(1.25,dpr);
    img.width=Math.max(1,Math.ceil(width*scale));img.height=Math.max(1,Math.ceil(height*scale));
    const paint=img.getContext('2d'),z=camera.zoom;
    paint.setTransform(scale*z,0,0,scale*z,(width/2-camera.x*z)*scale,(height/2+20-camera.y*z)*scale);
    const foreground=[];
    for(const item of visible) {
      if(item.prop.height>38)drawProp(paint,item,true);
      if((item.prop.height||0)>36 || item.structure)foreground.push(item);
      else drawProp(paint,item);
    }
    scene.details={visible,img,dpr,foreground};
  }
  const z=camera.zoom;
  ctx.drawImage(scene.details.img,camera.x-width/(2*z),camera.y-(height/2+20)/z,width/z,height/z);
  return scene.details.foreground;
}


export function decorateOverview(scene) {
  if(!scene.minimap || scene.overviewReady)return;
  const [x,y,w,h]=environmentRect(scene), img=scene.minimap;
  const ctx=img.getContext('2d'),scale=img.width/w;
  const camera={x:x+w/2,y:y+h/2+20/scale,zoom:scale};
  const project=(a,b)=>({x:(a-b)*22,y:(a+b)*11-elevation(scene.layout.relief,a,b)});
  const objects=visibleProps(scene,project,camera,img.width,img.height);
  ctx.save();ctx.setTransform(scale,0,0,img.height/h,-x*scale,-y*img.height/h);
  for(const item of objects)if(item.prop.height>70)drawProp(ctx,item,true);
  for(const item of objects.sort((a,b)=>a.prop.x+a.prop.y-b.prop.x-b.prop.y))drawProp(ctx,item);
  ctx.restore();scene.overviewReady=true;
}
