import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {accessoryLayerIds} from '../src/wardrobe.js';

test('invalid or missing older hair fields do not drop independent saved accessories',()=>{
 const s=createGame(193);
 const [gx,ranger]=s.characters;
 Object.assign(gx,{job:'guillotineCross',sex:'m',appearance:{
  hairStyle:999,hairDye:0,accessories:{Head:'halo',Back:'wings',Face:'unknown',Weapon:'invalid'},
 }});
 Object.assign(ranger,{job:'ranger',sex:'f',appearance:{
  accessories:{Head:'catEars',Mouth:'flower',Back:'ribbonWings'},
 }});
 const loaded=decodeSave(encodeSave(s)).state;
 const [g,r]=loaded.characters;
 assert.deepEqual(g.appearance,{hairStyle:2,hairDye:0,accessories:{Head:'halo',Back:'wings'}});
 assert.deepEqual(r.appearance,{hairStyle:2,hairDye:0,accessories:{Head:'catEars',Mouth:'flower',Back:'ribbonWings'}});
 // The restored shared catalog fits these recognized saved pieces to both classes.
 assert.deepEqual(accessoryLayerIds('m',g.appearance,4059),['piece-halo-m','piece-wings-m']);
 assert.deepEqual(accessoryLayerIds('f',r.appearance,4056),['piece-catEars-f','piece-flower-f','piece-ribbonWings-f']);
 const reload=decodeSave(encodeSave(loaded)).state;
 assert.deepEqual(reload.characters.map(c=>c.appearance),loaded.characters.map(c=>c.appearance));
});

test('malformed legacy looks with no valid cosmetic IDs are ignored',()=>{
 const s=createGame(193);
 s.characters[0].appearance={hairStyle:999,hairDye:101,accessories:{Head:'unknown',Back:'halo'},outfitDye:999999};
 s.characters[1].appearance=null;
 const saved=decodeSave(encodeSave(s)).state;
 assert.equal(saved.characters[0].appearance,undefined);
 assert.equal(saved.characters[1].appearance,undefined);
});
