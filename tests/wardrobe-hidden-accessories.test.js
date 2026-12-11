import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {accessoryLayerIds} from '../src/wardrobe.js';
import {JOBS} from '../src/data.js';

test('changing or clearing a fitted costume does not erase one hidden after promotion',()=>{
 const state=createGame(2),c=state.characters[0],ids=[c.id];
 Object.assign(c,{job:'highWizard',level:99,jobLevel:50,sex:'m'});
 const look=(s,accessories)=>command(s,{type:'wardrobe-hair',ids,appearance:{hairStyle:2,hairDye:0,accessories}});
 assert.equal(look(state,{Back:'wings'}),null);
 assert.equal(command(state,{type:'promote',ids,job:'warlock'}),null);
 assert.equal(command(state,{type:'wardrobe-hair',ids,appearance:{hairStyle:24,hairDye:0}}),null);
 assert.deepEqual(c.appearance.accessories,{Back:'wings'});
 assert.deepEqual(accessoryLayerIds(c.sex,c.appearance,JOBS[c.job].native),[]);
 const loaded=decodeSave(encodeSave(state)).state, saved=loaded.characters[0];
 assert.deepEqual(saved.appearance.accessories,{Back:'wings'});
 assert.match(look(loaded,{Back:'dragonWing'}),/not fitted/);
 assert.equal(look(loaded,{}),null);
 assert.deepEqual(saved.appearance.accessories,{Back:'wings'});
 assert.deepEqual(accessoryLayerIds(saved.sex,saved.appearance,JOBS[saved.job].native),[]);
});
