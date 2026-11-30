// Authoring only. Supply a directory of original Poly Haven 1k glTF packages
// (model.gltf plus its referenced files), and the installed meshoptimizer module URL.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,basename} from 'node:path';
import {createHash} from 'node:crypto';
const [source,optimizer,out]=process.argv.slice(2);
const {MeshoptSimplifier:simplify}=await import(optimizer);
await simplify.ready; mkdirSync(out,{recursive:true});
const sources={}, models={};
for(const [id,meshes] of Object.entries({
  island_tree_02:[0],tree_small_02:[0],grass_medium_01:[0,3],fern_02:[0],rock_09:[0],rock_face_02:[0],rock_moss_set_02:[1,4]
})) {
 const folder=join(source,id),meta=JSON.parse(readFileSync(join(folder,'source.json'))).gltf['1k'].gltf;
 const raw=readFileSync(join(folder,'model.gltf')),doc=JSON.parse(raw), bin=readFileSync(join(folder,doc.buffers[0].uri));
 const digest=b=>createHash('sha256').update(b).digest('hex');
 sources[id]={url:meta.url,sha256:digest(raw),buffers:{[doc.buffers[0].uri]:digest(bin)},textures:{}};
 function array(i){
   const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],len={VEC3:3,VEC2:2,SCALAR:1}[a.type];
   const Type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
   if(v.byteStride && v.byteStride!==Type.BYTES_PER_ELEMENT*len) throw Error('Unsupported source stride');
   return new Type(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*len);
 }
 for(const m of meshes){
  const key=m?id+'-'+m:id, data=[],parts=[];let offset=0;
  const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
  const prim=doc.meshes[m].primitives;
  for(const p of prim) for(let k=0;k<3;k++){
    const a=doc.accessors[p.attributes.POSITION];min[k]=Math.min(min[k],a.min[k]);max[k]=Math.max(max[k],a.max[k]);
  }
  const span=Math.max(...max.map((n,i)=>n-min[i])),origin=[(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
  for(const p of prim){
   const pos=array(p.attributes.POSITION),norm=array(p.attributes.NORMAL),uv=array(p.attributes.TEXCOORD_0);
   let indices=Uint32Array.from(array(p.indices));const budget=id.includes('tree')?1500000:18000;
   if(indices.length>budget) {
     const [reduced]=simplify.simplify(indices,pos,3,budget,.015,['Permissive']);
     indices=reduced.length>budget*1.7?simplify.simplifySloppy(reduced,pos,3,null,budget,.035)[0]:reduced;
   }
   const [remap,count]=simplify.compactMesh(indices);
   const verts=new Float32Array(count*8);
   for(let i=0;i<remap.length;i++) if(remap[i]!==0xffffffff) {
     const j=remap[i]*8;
     for(let k=0;k<3;k++){verts[j+k]=(pos[i*3+k]-origin[k])/span;verts[j+3+k]=norm[i*3+k];}
     verts[j+6]=uv[i*2];verts[j+7]=uv[i*2+1];
   }
   const mat=doc.materials[p.material],info=mat.pbrMetallicRoughness.baseColorTexture;
   const path=doc.images[doc.textures[info.index].source].uri;
   sources[id].textures[path]={url:meta.include[path].url,sha256:digest(readFileSync(join(folder,path)))};
   parts.push({texture:basename(path).replace('.jpg','.webp'),vertices:count,indices:indices.length,offset});
   data.push(Buffer.from(verts.buffer),Buffer.from(indices.buffer,indices.byteOffset,indices.byteLength));offset+=verts.byteLength+indices.byteLength;
  }
  writeFileSync(join(out,key+'.bin'),Buffer.concat(data));models[key]=parts;
 }
}
writeFileSync(join(out,'catalog.json'),JSON.stringify(models,null,2)+'\n');
writeFileSync(join(out,'sources.json'),JSON.stringify(sources,null,2)+'\n');
