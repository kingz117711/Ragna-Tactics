import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {FREE_ACCESSORIES,supportsWardrobeAccessory,accessoryLayerIds} from '../src/wardrobe.js';
import {tavernRoster} from '../src/tavern.js';
test('both models of GX and Ranger can wear all 98 same catalog entries as Priest',()=>{
 for(const job of ['guillotineCross','ranger'])for(const sex of ['m','f']){
  const id=job==='ranger'?4056:4059;
  const s=createGame(193),c=s.characters[0];Object.assign(c,{job,sex});
  assert.equal(Object.values(FREE_ACCESSORIES).reduce((sum,x)=>sum+Object.keys(x).length,0),98);
  for(const [slot,pieces] of Object.entries(FREE_ACCESSORIES))for(const piece of Object.keys(pieces)){
   assert.equal(supportsWardrobeAccessory(id,slot,piece),true);
   assert.equal(command(s,{type:'wardrobe-hair',ids:[c.id],appearance:{hairStyle:2,hairDye:0,accessories:{[slot]:piece}}}),null);
   assert.equal(tavernRoster([c])[0].accessories[0],piece);
  }
  const look={Head:'fireRedGiant',Face:'babyGloomUnderneath',Mouth:'auraOfTornado',Back:'dragonWing'};
  assert.equal(command(s,{type:'wardrobe-hair',ids:[c.id],appearance:{hairStyle:2,hairDye:0,accessories:look}}),null);
  const loaded=decodeSave(encodeSave(s)).state.characters[0];
  assert.deepEqual(loaded.appearance.accessories,look);
  assert.deepEqual(accessoryLayerIds(sex,loaded.appearance,id),Object.values(look).map(n=>'piece-'+n+'-'+sex));
 }
});
