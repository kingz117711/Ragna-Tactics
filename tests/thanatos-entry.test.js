import assert from 'node:assert/strict';
import {test} from 'node:test';
import {thanatosEntryError,thanatosReadyParty} from '../src/thanatos-soul-seals.js';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {encodeSave} from '../src/persistence.js';

const party=()=>Array.from({length:5},(_,i)=>({id:'c'+(i+1),partyId:'same',hp:2,status:'camp'}));
test('Thanatos needs four standing adventurers from the selected leader’s party',()=>{
 for(const n of [1,2,3,4,5]){
  const crew=party().slice(0,n);
  assert.equal(thanatosReadyParty(crew,'c1'),n);
  assert.equal(Boolean(thanatosEntryError(crew,'c1')),n<4);
 }
 assert.match(thanatosEntryError(party(),'missing'),/0 ready/);
});
test('Down, retreating, and members of a different party do not fill a seal slot',()=>{
 const crew=party();
 for(const exclude of [{hp:0},{status:'down'},{status:'retreating'},{order:'retreat'},{partyId:null},{partyId:'other'}]){
  assert.equal(thanatosReadyParty([...crew.slice(0,3),{...crew[3],...exclude}],'c1'),3);
 }
 assert.equal(thanatosReadyParty(crew.map(c=>({...c,partyId:null})),'c1'),0);
});

test('Cloud roster projection cannot turn a legacy retreat order into an eligible seal-holder',()=>{
 const state=soloTestPartySave('thanatos');
 state.characters[4].mapId=null;
 state.characters[3].order='retreat'; // Legacy order with no matching status or cast.
 const envelope=()=>JSON.parse(encodeSave(state));
 const pinned=soloRoster(envelope(),'thanatos','c1');
 assert.match(thanatosEntryError(pinned.characters,pinned.leaderId),/3 ready/);
 assert.ok(!pinned.characters.some(c=>c.id==='c4'));
 state.characters[0].order='retreat';
 assert.throws(()=>soloRoster(envelope(),'thanatos','c1'),/standing adventurer/);
});
