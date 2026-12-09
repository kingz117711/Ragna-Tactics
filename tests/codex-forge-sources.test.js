import test from 'node:test';
import assert from 'node:assert/strict';
import {codexIndexPage} from '../src/codex-index.js';
import {EQUIPMENT,FORGE} from '../src/data.js';
const index=query=>codexIndexPage(query,'items',0,{obtainableOnly:true});
test('every craftable relic is discoverable from its real Insignias source',()=>{
 for(const id of Object.keys(FORGE)){
  const got=index(EQUIPMENT[id].name).entries.find(e=>e.id===id);
  assert.ok(got,id);
  assert.ok(got.sources.includes('Craft: Camp → Insignias'),id);
 }
});
test('recipe materials keep their saved ID and show a readable name and actual source',()=>{
 const mat=index('Dragon Canine').entries.find(e=>e.id==='Dragon_Canine');
 assert.equal(mat?.name,'Dragon Canine');
 assert.ok(mat.sources.some(s=>s.startsWith('Drop: Ferus')));
 const other=index('Oridecon').entries.find(e=>e.id==='oridecon');
 assert.ok(other?.sources.some(s=>s.includes('Nogg Caldera 2F')));
 assert.equal(index('Ironward').total,0,'paused pilot gear stays out of the public Index');
});
