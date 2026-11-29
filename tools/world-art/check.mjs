import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {ATLAS_REGIONS} from '../../src/atlas.js';
import {MAPS} from '../../src/data.js';
import {buildTerrainMesh} from '../../src/terrain-mesh.js';
import {elevation} from '../../src/world-art.js';

const root = new URL('../../public/assets/world-art/', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path,root),'utf8'));
const atlas = ATLAS_REGIONS.flatMap(r=>r.destinations);
const catalog = await json('catalog.json');
assert.deepEqual(catalog.map(m=>m.id),atlas.map(m=>m.id));
const props = await json('props.json');
for (const [id,rec] of Object.entries(props)) {
  assert(rec.width>0 && rec.height>0, id);
  assert((await stat(new URL('props/'+id+'.webp',root))).size>150);
}
const images = new Set();
const views=await json('../world-objects/catalog.json');
for(const key of Object.keys(views))await stat(new URL('../world-objects/'+key+'.webp',root));
for (const entry of atlas) {
  const layout = await json(entry.id+'/layout.json');
  assert.equal(layout.id,entry.id);
  assert.deepEqual(layout.levels,[entry.min,entry.max]);
  assert(MAPS[entry.id],entry.id+' is missing a live encounter');
  assert.deepEqual(layout.bounds,MAPS[entry.id].bounds);
  assert(layout.landmarks.length>=3 && layout.hunts.length>=2,entry.id);
  assert(layout.props.every(p=>props[p.id] && Number.isFinite(p.x+p.y+p.height)),entry.id);
  assert(layout.routes.every(route=>route.length>=2),entry.id);
  assert.equal(layout.relief.tenths.length,layout.relief.nx*layout.relief.ny);
  for (const mark of [...layout.landmarks,...layout.hunts,layout.entry,layout.exit]) {
    assert(Number.isFinite(elevation(layout.relief,mark.x,mark.y)),entry.id);
  }
  const surface=await json(entry.id+'/surface.json');
  const [ex,ey]=surface.relief.extent,mesh=buildTerrainMesh(surface.relief);
  const extremes=[Infinity,-Infinity,Infinity,-Infinity];
  for(let i=0;i<mesh.vertices.length;i+=5){
    const x=mesh.vertices[i],y=mesh.vertices[i+1];
    assert(Math.abs(x)<=ex+.001 && Math.abs(y)<=ey+.001,entry.id+' outside material domain');
    extremes[0]=Math.min(extremes[0],x);extremes[1]=Math.max(extremes[1],x);
    extremes[2]=Math.min(extremes[2],y);extremes[3]=Math.max(extremes[3],y);
  }
  assert(extremes.every((v,i)=>Math.abs(v-[-ex,ex,-ey,ey][i])<.001));
  for(const dx of [-1,1])for(const dy of [-1,1]){
    const outer=surface.objects.filter(p=>p.x*dx>ex*.35 && p.y*dy>ey*.35 &&
      Math.max(Math.abs(p.x/ex),Math.abs(p.y/ey))>.77 && p.height>50);
    assert(outer.length>=5,entry.id+' sparse outer quadrant '+dx+','+dy);
  }
  assert.equal(surface.materials.length,6);
  assert(surface.objects.length>=3 && surface.relief.tenths.length===surface.relief.nx*surface.relief.ny);
  for (const id of surface.materials) await stat(new URL(id.includes('_')?'../world-materials/'+id+'.webp':'materials/'+id+'.webp',root));
  for (const p of surface.objects) {
    assert(Number.isFinite(p.x+p.y+p.height) && p.height>0,entry.id);
    if (p.model) assert(views[p.model+'-'+p.turn],entry.id+' '+p.model);
    else assert(props[p.id],entry.id+' '+p.id);
  }
  const bytes=await readFile(new URL(entry.id+'/surface-mask.png',root));
  assert.equal(bytes.toString('ascii',1,4),'PNG');
  const hash=createHash('sha256').update(bytes).digest('hex');
  assert(!images.has(hash),'Duplicate surface mask '+entry.id);images.add(hash);
  const card=await readFile(new URL(entry.id+'/preview.webp',root));
  assert.equal(card.toString('ascii',8,12),'WEBP');
}
console.log(atlas.length+' unique environment packages verified, '+Object.keys(MAPS).length+' live fields.');
