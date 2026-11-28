import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {ATLAS_REGIONS} from '../../src/atlas.js';
import {MAPS} from '../../src/data.js';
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
for (const entry of atlas) {
  const layout = await json(entry.id+'/layout.json');
  assert.equal(layout.id,entry.id);
  assert.deepEqual(layout.levels,[entry.min,entry.max]);
  if (MAPS[entry.id]) assert.deepEqual(layout.bounds,MAPS[entry.id].bounds);
  assert(layout.landmarks.length>=3 && layout.hunts.length>=2,entry.id);
  assert(layout.props.every(p=>props[p.id] && Number.isFinite(p.x+p.y+p.height)),entry.id);
  assert(layout.routes.every(route=>route.length>=2),entry.id);
  assert.equal(layout.relief.tenths.length,layout.relief.nx*layout.relief.ny);
  for (const mark of [...layout.landmarks,...layout.hunts,layout.entry,layout.exit]) {
    assert(Number.isFinite(elevation(layout.relief,mark.x,mark.y)),entry.id);
  }
  const d = layout.detail;
  assert(d.width>0 && d.height>0 && d.size===640 && d.gutter===1,entry.id);
  for (let row=0;row<Math.ceil(d.height/d.size);row++) {
    for (let col=0;col<Math.ceil(d.width/d.size);col++) {
      assert((await stat(new URL(entry.id+'/detail/'+col+'-'+row+'.webp',root))).size>200);
    }
  }
  for (const file of ['ground.webp','overview.webp','preview.webp']) {
    const bytes = await readFile(new URL(entry.id+'/'+file,root));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    if (file==='ground.webp') {
      const hash=createHash('sha256').update(bytes).digest('hex');
      assert(!images.has(hash),'Duplicate environment '+entry.id); images.add(hash);
    }
  }
}
console.log(atlas.length+' unique environment packages verified, '+Object.keys(MAPS).length+' live fields.');
