import test from 'node:test';
import assert from 'node:assert/strict';
import {codexIndexPage} from '../src/codex-index.js';
import {createGame,activeFieldBuffs} from '../src/sim.js';
import {setSupportTimed,absorbPraefatio,tickSupportTimed} from '../src/support-ro-skills.js';

test('public-field Codex advertises both cards only when admission is open',()=>{
 for(const [id,map] of [['ferus','Abyss Dragon Hoard 3F'],['uzhas','Ice Titan’s Pillar 3F']]){
  assert.ok(!codexIndexPage(id,'cards').entries.some(row=>row.id===id));
  const row=codexIndexPage(id,'cards',0,{fieldCards:true,obtainableOnly:true}).entries.find(r=>r.id===id);
  assert.ok(row?.sources.some(s=>s.includes(map)),[id,row?.sources]);
 }
});
test('Praefatio shows actual remaining hits and disappears when spent, expired or on another map',()=>{
 const s=createGame(42),[priest,ally]=s.characters;
 priest.mapId=ally.mapId='meadow';
 setSupportTimed(ally,'angelus',{remaining:30});
 setSupportTimed(ally,'praefatio',{remaining:20,hp:100,hits:2});
 assert.equal(activeFieldBuffs(priest,s.time).length,0);
 assert.deepEqual(activeFieldBuffs(ally,s.time)[0],{id:'praefatio',kind:'skill',remaining:20,shieldHits:2});
 assert.equal(absorbPraefatio(ally,10),0);
 assert.equal(activeFieldBuffs(ally,s.time)[0].shieldHits,1);
 assert.equal(absorbPraefatio(ally,10),0);
 assert.ok(!activeFieldBuffs(ally,s.time).some(r=>r.id==='praefatio'));
 setSupportTimed(ally,'praefatio',{remaining:20,hp:100,hits:2});
 ally.mapId='forest';
 assert.ok(!activeFieldBuffs(ally,s.time).some(r=>r.id==='praefatio'));
 ally.mapId='meadow';
 tickSupportTimed(ally,21);
 assert.ok(!activeFieldBuffs(ally,s.time).some(r=>r.id==='praefatio'));
});
